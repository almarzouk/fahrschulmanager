<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Students\AcceptEnrollment;
use App\Exceptions\DomainRuleException;
use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class EnrollmentController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $status = $request->query('status', 'pending');
        $page = Enrollment::with('licenseClass:id,code', 'branch:id,name')
            ->when($status !== 'all', fn ($q) => $q->where('status', $status))
            ->orderByDesc('created_at')
            ->paginate(min((int) $request->query('per_page', 20), 100));

        return response()->json($page);
    }

    public function show(Enrollment $enrollment): JsonResponse
    {
        return response()->json(['data' => $enrollment->load('licenseClass', 'branch')]);
    }

    public function accept(Request $request, Enrollment $enrollment, AcceptEnrollment $action): JsonResponse
    {
        $data = $request->validate(['instructor_id' => ['nullable', 'integer', Rule::exists('instructors', 'id')->where('school_id', $request->user()->school_id)]]);
        $result = $action->handle($enrollment, $data['instructor_id'] ?? null);

        return response()->json(['data' => [
            'student_id' => $result['student']->id,
            'student_number' => $result['student']->number,
            // Shown once to the office so it can be handed to the student; never stored in clear text.
            'initial_password' => $result['initial_password'],
        ]], 201);
    }

    public function reject(Request $request, Enrollment $enrollment, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate(['note' => ['required', 'string', 'max:255']]);
        if ($enrollment->status !== 'pending') {
            throw new DomainRuleException('enrollment_decided');
        }
        $enrollment->update(['status' => 'rejected', 'decision_note' => $data['note'], 'decided_by' => $request->user()->id, 'decided_at' => now()]);
        $audit->log('enrollment.rejected', $enrollment);

        return response()->json(['data' => $enrollment]);
    }
}
