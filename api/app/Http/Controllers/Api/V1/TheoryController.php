<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\DomainRuleException;
use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Models\TheoryAttendance;
use App\Models\TheorySession;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class TheoryController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $from = $request->date('from') ?? now()->startOfWeek();
        $to = $request->date('to') ?? $from->copy()->addWeeks(4);
        $sessions = TheorySession::with('topic', 'instructor:id,first_name,last_name', 'branch:id,name')->withCount('attendance')
            ->whereBetween('starts_at', [$from->startOfDay(), $to->endOfDay()])
            ->when($request->query('branch_id'), fn ($q, $b) => $q->where('branch_id', $b))
            ->orderBy('starts_at')->get();

        return response()->json(['data' => $sessions->map(fn ($s) => $this->present($s))]);
    }

    public function show(TheorySession $session): JsonResponse
    {
        $session->load('topic', 'instructor:id,first_name,last_name', 'branch:id,name', 'attendance.student:id,first_name,last_name,number');

        return response()->json(['data' => $this->present($session) + [
            'attendance' => $session->attendance->map(fn ($a) => [
                'student_id' => $a->student_id,
                'name' => $a->student->first_name.' '.$a->student->last_name,
                'number' => $a->student->number,
                'status' => $a->status,
            ])->sortBy('name')->values(),
        ]]);
    }

    public function store(Request $request, AuditLogger $audit): JsonResponse
    {
        $school = $request->user()->school_id;
        $data = $request->validate([
            'branch_id' => ['required', Rule::exists('branches', 'id')->where('school_id', $school)],
            'theory_topic_id' => ['required', 'exists:theory_topics,id'],
            'instructor_id' => ['required', Rule::exists('instructors', 'id')->where('school_id', $school)],
            'starts_at' => ['required', 'date', 'after:now'],
            'duration_minutes' => ['sometimes', 'integer', 'between:45,180'],
            'capacity' => ['sometimes', 'integer', 'between:1,60'],
        ]);
        $session = TheorySession::create($data);
        $audit->log('theory.created', $session);

        return response()->json(['data' => $this->present($session->load('topic', 'instructor', 'branch'))], 201);
    }

    /**
     * Records attendance for the whole class in one go.
     */
    public function attendance(Request $request, TheorySession $session, AuditLogger $audit): JsonResponse
    {
        $school = $request->user()->school_id;
        $data = $request->validate([
            'entries' => ['required', 'array', 'max:80'],
            'entries.*.student_id' => ['required', 'distinct', Rule::exists('students', 'id')->where('school_id', $school)],
            'entries.*.status' => ['required', 'in:registered,attended,absent'],
        ]);
        DB::transaction(function () use ($session, $data) {
            foreach ($data['entries'] as $e) {
                TheoryAttendance::updateOrCreate(
                    ['theory_session_id' => $session->id, 'student_id' => $e['student_id']],
                    ['status' => $e['status']],
                );
            }
        });
        $audit->log('theory.attendance', $session, ['count' => count($data['entries'])]);

        return $this->show($session);
    }

    /**
     * Student registers for a theory class from the portal.
     */
    public function register(Request $request, TheorySession $session): JsonResponse
    {
        $student = Student::where('user_id', $request->user()->id)->firstOrFail();
        DB::transaction(function () use ($session, $student) {
            $locked = TheorySession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            if ($locked->starts_at->isPast()) {
                throw new DomainRuleException('in_past');
            }
            if (TheoryAttendance::where('theory_session_id', $locked->id)->count() >= $locked->capacity) {
                throw new DomainRuleException('theory_full', [], 409);
            }
            TheoryAttendance::firstOrCreate(['theory_session_id' => $locked->id, 'student_id' => $student->id], ['status' => 'registered']);
        });

        return response()->json(['data' => ['registered' => true]], 201);
    }

    public function unregister(Request $request, TheorySession $session): JsonResponse
    {
        $student = Student::where('user_id', $request->user()->id)->firstOrFail();
        if ($session->starts_at->isPast()) {
            throw new DomainRuleException('in_past');
        }
        TheoryAttendance::where('theory_session_id', $session->id)->where('student_id', $student->id)->where('status', 'registered')->delete();

        return response()->json(null, 204);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(TheorySession $s): array
    {
        return [
            'id' => $s->id,
            'starts_at' => $s->starts_at->toIso8601String(),
            'duration_minutes' => $s->duration_minutes,
            'capacity' => $s->capacity,
            'attendees' => $s->attendance_count ?? $s->attendance()->count(),
            'topic' => ['id' => $s->topic->id, 'kind' => $s->topic->kind, 'number' => $s->topic->number,
                'title_de' => $s->topic->title_de, 'title_en' => $s->topic->title_en, 'license_class' => $s->topic->license_class],
            'instructor' => ['id' => $s->instructor->id, 'name' => $s->instructor->first_name.' '.$s->instructor->last_name],
            'branch' => ['id' => $s->branch->id, 'name' => $s->branch->name],
        ];
    }
}
