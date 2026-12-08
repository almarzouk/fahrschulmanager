<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Finance\RecordPayment;
use App\Actions\Lessons\BookLesson;
use App\Actions\Lessons\CancelLesson;
use App\Exceptions\DomainRuleException;
use App\Http\Controllers\Controller;
use App\Http\Resources\LessonResource;
use App\Models\BookingRule;
use App\Models\DrivingLesson;
use App\Models\Invoice;
use App\Models\Student;
use App\Models\TheoryAttendance;
use App\Models\TheorySession;
use App\Models\WaitlistEntry;
use App\Services\Ledger;
use App\Services\SlotFinder;
use App\Services\StudentProgress;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The student portal. Every query starts from the signed-in user's own
 * student record, so a student can never address someone else's data.
 */
class PortalController extends Controller
{
    private function student(Request $request): Student
    {
        return Student::with('licenseClass', 'instructor', 'branch')->where('user_id', $request->user()->id)->firstOrFail();
    }

    public function overview(Request $request, StudentProgress $progress, Ledger $ledger): JsonResponse
    {
        $student = $this->student($request);
        $next = DrivingLesson::with('lessonType', 'instructor', 'vehicle')->where('student_id', $student->id)
            ->where('status', 'booked')->where('starts_at', '>', now())->orderBy('starts_at')->limit(5)->get();

        return response()->json(['data' => [
            'student' => [
                'id' => $student->id, 'number' => $student->number, 'name' => $student->first_name.' '.$student->last_name,
                'status' => $student->status, 'license_class' => $student->licenseClass->code,
                'instructor' => $student->instructor ? ['id' => $student->instructor->id, 'name' => $student->instructor->first_name.' '.$student->instructor->last_name] : null,
                'branch' => $student->branch->name,
            ],
            'progress' => $progress->for($student),
            'account' => $ledger->summary($student),
            'next_lessons' => LessonResource::collection($next),
            'rules' => BookingRule::firstOrFail()->only(['cancel_deadline_hours', 'late_cancel_fee_percent', 'max_open_bookings', 'booking_horizon_days', 'min_lead_hours']),
        ]]);
    }

    public function slots(Request $request, SlotFinder $finder): JsonResponse
    {
        $student = $this->student($request);
        $data = $request->validate(['from' => ['required', 'date'], 'to' => ['required', 'date', 'after_or_equal:from']]);
        if (! $student->instructor) {
            return response()->json(['data' => []]);
        }
        $from = CarbonImmutable::parse($data['from']);

        return response()->json(['data' => $finder->find($student->instructor, $from, CarbonImmutable::parse($data['to'])->endOfDay()->min($from->addDays(14)), BookingRule::firstOrFail())]);
    }

    public function book(Request $request, BookLesson $book): JsonResponse
    {
        $student = $this->student($request);
        $data = $request->validate([
            'starts_at' => ['required', 'date'],
            'lesson_type' => ['sometimes', 'in:practice,overland,highway,night'],
        ]);
        if (! $student->instructor_id) {
            throw new DomainRuleException('not_own_instructor', [], 403);
        }
        $lesson = $book->handle($student, $student->instructor_id, $data['lesson_type'] ?? 'practice', CarbonImmutable::parse($data['starts_at']), 'portal');

        return response()->json(['data' => new LessonResource($lesson->load('lessonType', 'instructor', 'vehicle'))], 201);
    }

    public function cancel(Request $request, DrivingLesson $lesson, CancelLesson $cancel): JsonResponse
    {
        $student = $this->student($request);
        if ($lesson->student_id !== $student->id) {
            throw new DomainRuleException('forbidden', [], 403);
        }
        $data = $request->validate(['reason' => ['required', 'string', 'max:255']]);

        return response()->json(['data' => new LessonResource($cancel->handle($lesson, $request->user(), $data['reason']))]);
    }

    public function lessons(Request $request): JsonResponse
    {
        $student = $this->student($request);
        $lessons = DrivingLesson::with('lessonType', 'instructor', 'vehicle', 'ratings', 'signature')
            ->where('student_id', $student->id)->orderByDesc('starts_at')->limit(200)->get();

        return response()->json(['data' => LessonResource::collection($lessons)]);
    }

    public function theory(Request $request): JsonResponse
    {
        $student = $this->student($request);
        $mine = TheoryAttendance::where('student_id', $student->id)->pluck('status', 'theory_session_id');
        $sessions = TheorySession::with('topic', 'instructor:id,first_name,last_name')->withCount('attendance')
            ->where('branch_id', $student->branch_id)
            ->where(fn ($q) => $q->where('starts_at', '>', now())->orWhereIn('id', $mine->keys()))
            ->where(fn ($q) => $q->whereHas('topic', fn ($t) => $t->where('kind', 'basic')->orWhere('license_class', $student->licenseClass->code)))
            ->orderBy('starts_at')->limit(200)->get();

        return response()->json(['data' => $sessions->map(fn ($s) => [
            'id' => $s->id, 'starts_at' => $s->starts_at->toIso8601String(), 'duration_minutes' => $s->duration_minutes,
            'topic' => ['kind' => $s->topic->kind, 'number' => $s->topic->number, 'title_de' => $s->topic->title_de, 'title_en' => $s->topic->title_en],
            'instructor' => $s->instructor->first_name.' '.$s->instructor->last_name,
            'attendees' => $s->attendance_count, 'capacity' => $s->capacity,
            'my_status' => $mine[$s->id] ?? null,
        ])]);
    }

    public function documents(Request $request): JsonResponse
    {
        $student = $this->student($request)->load('documents', 'authorityApplication', 'contract', 'guardian');

        return response()->json(['data' => [
            'documents' => $student->documents,
            'authority_application' => $student->authorityApplication?->only(['status', 'submitted_on', 'approved_on', 'authority']),
            'contract' => $student->contract?->only(['number', 'status', 'signed_at', 'activated_at']),
            'guardian' => $student->guardian?->only(['name', 'consent_given_at']),
        ]]);
    }

    public function waitlist(Request $request): JsonResponse
    {
        $student = $this->student($request);
        $data = $request->validate(['wanted_on' => ['required', 'date', 'after_or_equal:today', 'before:+60 days']]);
        if (! $student->instructor_id) {
            throw new DomainRuleException('not_own_instructor', [], 403);
        }
        $entry = WaitlistEntry::firstOrCreate([
            'school_id' => $student->school_id, 'student_id' => $student->id,
            'instructor_id' => $student->instructor_id, 'wanted_on' => $data['wanted_on'],
        ]);

        return response()->json(['data' => $entry], 201);
    }

    public function waitlistIndex(Request $request): JsonResponse
    {
        $student = $this->student($request);

        return response()->json(['data' => WaitlistEntry::where('student_id', $student->id)->whereDate('wanted_on', '>=', today())->orderBy('wanted_on')->get()]);
    }

    /**
     * Demo only: simulated online payment. A real provider would sit behind the same
     * RecordPayment action, triggered by its verified webhook instead of this request.
     */
    public function pay(Request $request, Invoice $invoice, RecordPayment $record): JsonResponse
    {
        $student = $this->student($request);
        if ($invoice->student_id !== $student->id || $invoice->status !== 'open') {
            throw new DomainRuleException('forbidden', [], 403);
        }
        $payment = $record->handle($student, $invoice->gross_cents - $invoice->paid_cents, 'online_simulated', today()->toDateString(), $invoice->id, 'SIM-'.$invoice->number);

        return response()->json(['data' => $payment], 201);
    }
}
