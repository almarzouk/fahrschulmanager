<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\DrivingLesson;
use App\Models\Vehicle;
use App\Models\VehicleBooking;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class VehicleController extends Controller
{
    public function index(): JsonResponse
    {
        $vehicles = Vehicle::with('branch:id,name')->orderBy('plate')->get()->map(fn (Vehicle $v) => $v->toArray() + [
            'hu_due_in_days' => $v->hu_due_on ? (int) now()->startOfDay()->diffInDays($v->hu_due_on, false) : null,
            'lessons_this_month' => DrivingLesson::where('vehicle_id', $v->id)->where('status', 'completed')
                ->whereBetween('starts_at', [now()->startOfMonth(), now()->endOfMonth()])->count(),
            'cost_this_year_cents' => (int) VehicleBooking::where('vehicle_id', $v->id)->whereYear('starts_at', now()->year)->sum('cost_cents'),
        ]);

        return response()->json(['data' => $vehicles]);
    }

    public function show(Vehicle $vehicle): JsonResponse
    {
        return response()->json(['data' => $vehicle->load('branch:id,name')->toArray() + [
            'bookings' => $vehicle->bookings()->orderByDesc('starts_at')->limit(50)->get(),
        ]]);
    }

    public function store(Request $request, AuditLogger $audit): JsonResponse
    {
        $vehicle = Vehicle::create($this->validated($request, true));
        $audit->log('vehicle.created', $vehicle);

        return response()->json(['data' => $vehicle], 201);
    }

    public function update(Request $request, Vehicle $vehicle, AuditLogger $audit): JsonResponse
    {
        $vehicle->update($data = $this->validated($request, false, $vehicle));
        $audit->log('vehicle.updated', $vehicle, ['fields' => array_keys($data)]);

        return response()->json(['data' => $vehicle]);
    }

    public function block(Request $request, Vehicle $vehicle, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after:starts_at'],
            'kind' => ['required', 'in:maintenance,hu,repair,other'],
            'note' => ['nullable', 'string', 'max:255'],
            'cost_cents' => ['nullable', 'integer', 'min:0', 'max:10000000'],
        ]);
        $clash = DrivingLesson::where('vehicle_id', $vehicle->id)->where('status', 'booked')
            ->where('starts_at', '<', $data['ends_at'])->where('ends_at', '>', $data['starts_at'])->count();
        $booking = $vehicle->bookings()->create($data + ['school_id' => $vehicle->school_id, 'cost_cents' => $data['cost_cents'] ?? 0]);
        $audit->log('vehicle.blocked', $vehicle, ['kind' => $data['kind']]);

        return response()->json(['data' => $booking, 'meta' => ['affected_lessons' => $clash]], 201);
    }

    public function unblock(VehicleBooking $booking, AuditLogger $audit): JsonResponse
    {
        $booking->delete();
        $audit->log('vehicle.unblocked', $booking);

        return response()->json(null, 204);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, bool $creating, ?Vehicle $vehicle = null): array
    {
        $school = $request->user()->school_id;
        $req = $creating ? 'required' : 'sometimes';

        return $request->validate([
            'branch_id' => [$req, Rule::exists('branches', 'id')->where('school_id', $school)],
            'plate' => [$req, 'string', 'max:15', Rule::unique('vehicles')->where('school_id', $school)->ignore($vehicle?->id)],
            'make' => [$req, 'string', 'max:60'],
            'model' => [$req, 'string', 'max:60'],
            'transmission' => [$req, 'in:manual,automatic'],
            'license_class' => [$req, 'exists:license_classes,code'],
            'hu_due_on' => ['nullable', 'date'],
            'mileage_km' => ['sometimes', 'integer', 'min:0'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
