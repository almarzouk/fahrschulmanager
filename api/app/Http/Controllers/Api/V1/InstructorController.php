<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Lessons\ReassignInstructorDay;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\InstructorResource;
use App\Models\Instructor;
use App\Models\InstructorAbsence;
use App\Models\InstructorAvailability;
use App\Models\User;
use App\Services\AuditLogger;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class InstructorController extends Controller
{
    public function index(): AnonymousResourceCollection
    {
        return InstructorResource::collection(
            Instructor::with('branch', 'user')->withCount('students')->orderBy('last_name')->get()
        );
    }

    public function show(Instructor $instructor): InstructorResource
    {
        return new InstructorResource($instructor->load('branch', 'user', 'availability', 'absences')->loadCount('students'));
    }

    public function store(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $this->validated($request, true);
        $password = Str::password(14, symbols: false);
        $instructor = DB::transaction(function () use ($data, $password, $request) {
            $user = User::create([
                'school_id' => $request->user()->school_id,
                'name' => $data['first_name'].' '.$data['last_name'],
                'email' => strtolower($data['email']),
                'role' => Role::Instructor,
                'password' => $password,
                'ical_token' => Str::random(48),
            ]);

            return Instructor::create(collect($data)->except('email')->all() + ['user_id' => $user->id]);
        });
        $audit->log('instructor.created', $instructor);

        return response()->json(['data' => new InstructorResource($instructor->load('branch', 'user')), 'initial_password' => $password], 201);
    }

    public function update(Request $request, Instructor $instructor, AuditLogger $audit): InstructorResource
    {
        $data = $this->validated($request, false);
        $instructor->update(collect($data)->except('email')->all());
        $audit->log('instructor.updated', $instructor, ['fields' => array_keys($data)]);

        return new InstructorResource($instructor->load('branch', 'user'));
    }

    public function availability(Request $request, Instructor $instructor, AuditLogger $audit): InstructorResource
    {
        $data = $request->validate([
            'slots' => ['present', 'array', 'max:21'],
            'slots.*.weekday' => ['required', 'integer', 'between:1,7'],
            'slots.*.starts_at' => ['required', 'date_format:H:i'],
            'slots.*.ends_at' => ['required', 'date_format:H:i', 'after:slots.*.starts_at'],
        ]);
        DB::transaction(function () use ($instructor, $data) {
            $instructor->availability()->delete();
            foreach ($data['slots'] as $slot) {
                InstructorAvailability::create(['instructor_id' => $instructor->id] + $slot);
            }
        });
        $audit->log('instructor.availability_updated', $instructor);

        return new InstructorResource($instructor->load('availability', 'absences', 'branch'));
    }

    public function addAbsence(Request $request, Instructor $instructor, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'starts_on' => ['required', 'date'],
            'ends_on' => ['required', 'date', 'after_or_equal:starts_on'],
            'reason' => ['required', 'in:vacation,sick,training,other'],
            'note' => ['nullable', 'string', 'max:255'],
        ]);
        $absence = $instructor->absences()->create($data);
        $audit->log('instructor.absence_added', $instructor, ['reason' => $data['reason']]);

        return response()->json(['data' => $absence], 201);
    }

    public function deleteAbsence(InstructorAbsence $absence, AuditLogger $audit): JsonResponse
    {
        abort_unless(Instructor::whereKey($absence->instructor_id)->exists(), 404); // tenant check via scoped Instructor
        $absence->delete();
        $audit->log('instructor.absence_removed', $absence);

        return response()->json(null, 204);
    }

    public function reassign(Request $request, Instructor $instructor, ReassignInstructorDay $action): JsonResponse
    {
        $data = $request->validate([
            'date' => ['required', 'date', 'after_or_equal:today'],
            'to_instructor_id' => ['required', Rule::exists('instructors', 'id')->where('school_id', $request->user()->school_id)],
        ]);

        return response()->json(['data' => $action->handle($instructor, Instructor::findOrFail($data['to_instructor_id']), CarbonImmutable::parse($data['date']))]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validated(Request $request, bool $creating): array
    {
        $school = $request->user()->school_id;
        $req = $creating ? 'required' : 'sometimes';

        return $request->validate([
            'first_name' => [$req, 'string', 'max:80'],
            'last_name' => [$req, 'string', 'max:80'],
            'email' => [$creating ? 'required' : 'prohibited', 'email:rfc', 'unique:users,email'],
            'phone' => ['nullable', 'string', 'max:40'],
            'branch_id' => [$req, Rule::exists('branches', 'id')->where('school_id', $school)],
            'license_classes' => [$req, 'array', 'min:1'],
            'license_classes.*' => ['string', 'exists:license_classes,code'],
            'daily_max_minutes' => ['sometimes', 'integer', 'between:45,600'],
            'color' => ['sometimes', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
