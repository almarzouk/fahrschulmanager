<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Students\AcceptEnrollment;
use App\Actions\Students\ActivateContract;
use App\Exceptions\DomainRuleException;
use App\Http\Controllers\Controller;
use App\Http\Resources\InvoiceResource;
use App\Http\Resources\LessonResource;
use App\Http\Resources\StudentResource;
use App\Models\AccountEntry;
use App\Models\Enrollment;
use App\Models\Student;
use App\Services\AuditLogger;
use App\Services\Ledger;
use App\Services\StudentPrivacy;
use App\Services\StudentProgress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StudentController extends Controller
{
    public function index(Request $request): AnonymousResourceCollection
    {
        $request->validate([
            'q' => ['nullable', 'string', 'max:80'],
            'status' => ['nullable', 'in:active,exam_ready,passed,paused,cancelled'],
            'sort' => ['nullable', 'in:last_name,-last_name,number,-number,created_at,-created_at'],
        ]);
        $sort = $request->query('sort', 'last_name');
        $q = trim((string) $request->query('q'));

        $page = Student::with('licenseClass:id,code', 'instructor:id,first_name,last_name', 'branch:id,name')
            ->when($q !== '', fn ($w) => $w->where(fn ($w) => $w->where('last_name', 'like', "%$q%")
                ->orWhere('first_name', 'like', "%$q%")->orWhere('number', 'like', "%$q%")->orWhere('email', 'like', "%$q%")))
            ->when($request->query('status'), fn ($w, $s) => $w->where('status', $s))
            ->when($request->query('license_class_id'), fn ($w, $c) => $w->where('license_class_id', $c))
            ->when($request->query('instructor_id'), fn ($w, $i) => $w->where('instructor_id', $i))
            ->when($request->query('branch_id'), fn ($w, $b) => $w->where('branch_id', $b))
            ->orderBy(ltrim($sort, '-'), str_starts_with($sort, '-') ? 'desc' : 'asc')
            ->orderBy('id')
            ->paginate(min((int) $request->query('per_page', 25), 100));

        return StudentResource::collection($page);
    }

    public function store(Request $request, AcceptEnrollment $accept): JsonResponse
    {
        $school = $request->user()->school_id;
        $data = $request->validate([
            'branch_id' => ['required', Rule::exists('branches', 'id')->where('school_id', $school)],
            'license_class_id' => ['required', 'exists:license_classes,id'],
            'instructor_id' => ['nullable', Rule::exists('instructors', 'id')->where('school_id', $school)],
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'birth_date' => ['required', 'date', 'before:-15 years'],
            'email' => ['required', 'email:rfc', 'max:160'],
            'phone' => ['nullable', 'string', 'max:40'],
            'street' => ['required', 'string', 'max:120'],
            'postal_code' => ['required', 'regex:/^\d{5}$/'],
            'city' => ['required', 'string', 'max:80'],
            'guardian_name' => ['nullable', 'string', 'max:120'],
            'guardian_email' => ['nullable', 'email:rfc'],
        ]);

        $result = DB::transaction(function () use ($data, $accept) {
            $enrollment = Enrollment::create(collect($data)->except('instructor_id')->all() + [
                'email' => strtolower($data['email']), 'privacy_accepted_at' => now(), 'status' => 'pending',
            ]);

            return $accept->handle($enrollment, $data['instructor_id'] ?? null);
        });

        return response()->json(['data' => [
            'student_id' => $result['student']->id,
            'initial_password' => $result['initial_password'],
        ]], 201);
    }

    public function show(Request $request, Student $student, Ledger $ledger): JsonResponse
    {
        Gate::authorize('view', $student);
        $student->load('licenseClass', 'instructor', 'branch', 'guardian', 'contract', 'documents', 'authorityApplication');
        $finance = Gate::allows('viewFinance', $student);

        return response()->json(['data' => (new StudentResource($student))->toArray($request) + [
            'guardian' => $student->guardian,
            'contract' => $student->contract,
            'documents' => $student->documents,
            'authority_application' => $student->authorityApplication,
            'account' => $finance ? $ledger->summary($student) : null,
        ]]);
    }

    public function update(Request $request, Student $student, AuditLogger $audit): JsonResponse
    {
        Gate::authorize('manage', $student);
        $school = $request->user()->school_id;
        $data = $request->validate([
            'first_name' => ['sometimes', 'string', 'max:80'],
            'last_name' => ['sometimes', 'string', 'max:80'],
            'email' => ['sometimes', 'nullable', 'email:rfc'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'street' => ['sometimes', 'nullable', 'string', 'max:120'],
            'postal_code' => ['sometimes', 'nullable', 'regex:/^\d{5}$/'],
            'city' => ['sometimes', 'nullable', 'string', 'max:80'],
            'status' => ['sometimes', 'in:active,paused,cancelled'],
            'transmission' => ['sometimes', 'in:manual,automatic'],
            'instructor_id' => ['sometimes', 'nullable', Rule::exists('instructors', 'id')->where('school_id', $school)],
            'branch_id' => ['sometimes', Rule::exists('branches', 'id')->where('school_id', $school)],
        ]);
        $student->update($data);
        $audit->log('student.updated', $student, ['fields' => array_keys($data)]);

        return response()->json(['data' => new StudentResource($student->load('licenseClass', 'instructor', 'branch'))]);
    }

    public function progress(Student $student, StudentProgress $progress): JsonResponse
    {
        Gate::authorize('view', $student);

        return response()->json(['data' => $progress->for($student)]);
    }

    public function confirmReadiness(Request $request, Student $student, AuditLogger $audit): JsonResponse
    {
        Gate::authorize('confirmReadiness', $student);
        $confirm = $request->boolean('confirmed', true);
        $student->update([
            'readiness_confirmed_by' => $confirm ? $request->user()->id : null,
            'readiness_confirmed_at' => $confirm ? now() : null,
        ]);
        $audit->log('student.readiness_'.($confirm ? 'confirmed' : 'revoked'), $student);

        return response()->json(['data' => ['readiness_confirmed_at' => $student->readiness_confirmed_at]]);
    }

    public function lessons(Request $request, Student $student): AnonymousResourceCollection
    {
        Gate::authorize('view', $student);
        $page = $student->lessons()->with('lessonType', 'instructor', 'vehicle', 'signature', 'ratings')
            ->orderByDesc('starts_at')->paginate(min((int) $request->query('per_page', 50), 100));

        return LessonResource::collection($page);
    }

    public function account(Student $student, Ledger $ledger): JsonResponse
    {
        Gate::authorize('viewFinance', $student);

        return response()->json(['data' => [
            'summary' => $ledger->summary($student),
            'entries' => AccountEntry::where('student_id', $student->id)->orderByDesc('booked_on')->orderByDesc('id')->limit(200)
                ->get(['id', 'type', 'description', 'amount_cents', 'vat_rate_bp', 'booked_on', 'invoice_id']),
            'invoices' => InvoiceResource::collection($student->invoices()->with('dunningNotices')->orderByDesc('issued_on')->orderByDesc('id')->get()),
        ]]);
    }

    public function updateDocument(Request $request, Student $student, string $type, AuditLogger $audit): JsonResponse
    {
        Gate::authorize('manage', $student);
        $data = $request->validate([
            'status' => ['required', 'in:missing,received,verified'],
            'received_on' => ['nullable', 'date', 'before_or_equal:today'],
            'valid_until' => ['nullable', 'date'],
        ]);
        $doc = $student->documents()->where('type', $type)->firstOrFail();
        $doc->update($data + [
            'received_on' => $data['status'] === 'missing' ? null : ($data['received_on'] ?? now()->toDateString()),
            'verified_by' => $data['status'] === 'verified' ? $request->user()->id : null,
        ]);
        $audit->log('student.document_updated', $student, ['type' => $type, 'status' => $data['status']]);

        return response()->json(['data' => $doc]);
    }

    public function updateAuthority(Request $request, Student $student, AuditLogger $audit): JsonResponse
    {
        Gate::authorize('manage', $student);
        $data = $request->validate([
            'status' => ['required', 'in:not_submitted,submitted,approved,rejected'],
            'submitted_on' => ['nullable', 'date'],
            'approved_on' => ['nullable', 'date'],
            'authority' => ['nullable', 'string', 'max:120'],
            'reference' => ['nullable', 'string', 'max:60'],
        ]);
        $app = $student->authorityApplication()->firstOrCreate([]);
        $app->update($data);
        $audit->log('student.authority_updated', $student, ['status' => $data['status']]);

        return response()->json(['data' => $app]);
    }

    public function guardianConsent(Request $request, Student $student, AuditLogger $audit): JsonResponse
    {
        Gate::authorize('manage', $student);
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['nullable', 'email:rfc'],
            'phone' => ['nullable', 'string', 'max:40'],
            'consent' => ['required', 'boolean'],
        ]);
        $guardian = $student->guardian()->updateOrCreate([], [
            'name' => $data['name'], 'email' => $data['email'] ?? null, 'phone' => $data['phone'] ?? null,
            'consent_given_at' => $data['consent'] ? now() : null,
        ]);
        $audit->log('student.guardian_consent', $student, ['consent' => $data['consent']]);

        return response()->json(['data' => $guardian]);
    }

    public function activateContract(Student $student, ActivateContract $action): JsonResponse
    {
        Gate::authorize('manage', $student);
        $contract = $student->contract ?? throw new DomainRuleException('not_found', [], 404);

        return response()->json(['data' => $action->handle($contract)]);
    }

    public function export(Student $student, StudentPrivacy $privacy): JsonResponse
    {
        Gate::authorize('viewFinance', $student);

        return response()->json($privacy->export($student))
            ->header('Content-Disposition', 'attachment; filename="datenauskunft-'.$student->number.'.json"');
    }

    public function destroy(Student $student, StudentPrivacy $privacy): JsonResponse
    {
        Gate::authorize('manage', $student);
        $privacy->anonymize($student);

        return response()->json(null, 204);
    }
}
