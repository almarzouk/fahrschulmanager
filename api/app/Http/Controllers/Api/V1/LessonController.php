<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Lessons\BookLesson;
use App\Actions\Lessons\CancelLesson;
use App\Actions\Lessons\CompleteLesson;
use App\Actions\Lessons\CorrectLesson;
use App\Actions\Lessons\WaiveLateFee;
use App\Http\Controllers\Controller;
use App\Http\Resources\LessonResource;
use App\Models\BookingRule;
use App\Models\DrivingLesson;
use App\Models\Instructor;
use App\Models\InstructorAbsence;
use App\Models\Student;
use App\Models\TheorySession;
use App\Models\VehicleBooking;
use App\Services\SlotFinder;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class LessonController extends Controller
{
    /**
     * Calendar feed for the office: lessons, theory classes, absences and vehicle blocks.
     */
    public function calendar(Request $request): JsonResponse
    {
        $data = $request->validate([
            'from' => ['required', 'date'],
            'to' => ['required', 'date', 'after_or_equal:from'],
            'instructor_id' => ['nullable', 'integer'],
            'branch_id' => ['nullable', 'integer'],
        ]);
        $from = CarbonImmutable::parse($data['from'])->startOfDay();
        $to = CarbonImmutable::parse($data['to'])->endOfDay()->min($from->addDays(42));

        $lessons = DrivingLesson::with('lessonType', 'student', 'instructor', 'vehicle')
            ->whereBetween('starts_at', [$from, $to])
            ->whereIn('status', ['booked', 'completed', 'late_cancelled'])
            ->when($data['instructor_id'] ?? null, fn ($q, $i) => $q->where('instructor_id', $i))
            ->when($data['branch_id'] ?? null, fn ($q, $b) => $q->where('branch_id', $b))
            ->orderBy('starts_at')->get();

        $theory = TheorySession::with('topic', 'instructor')->withCount('attendance')
            ->whereBetween('starts_at', [$from, $to])
            ->when($data['instructor_id'] ?? null, fn ($q, $i) => $q->where('instructor_id', $i))
            ->when($data['branch_id'] ?? null, fn ($q, $b) => $q->where('branch_id', $b))
            ->orderBy('starts_at')->get();

        $absences = InstructorAbsence::whereHas('instructor')->with('instructor:id,first_name,last_name')
            ->whereDate('starts_on', '<=', $to)->whereDate('ends_on', '>=', $from)
            ->when($data['instructor_id'] ?? null, fn ($q, $i) => $q->where('instructor_id', $i))
            ->get();

        return response()->json(['data' => [
            'lessons' => LessonResource::collection($lessons),
            'theory' => $theory->map(fn ($t) => [
                'id' => $t->id, 'starts_at' => $t->starts_at->toIso8601String(),
                'ends_at' => $t->starts_at->copy()->addMinutes($t->duration_minutes)->toIso8601String(),
                'topic' => $t->topic->title_de, 'kind' => $t->topic->kind, 'number' => $t->topic->number,
                'instructor' => ['id' => $t->instructor->id, 'name' => $t->instructor->first_name.' '.$t->instructor->last_name],
                'attendees' => $t->attendance_count, 'capacity' => $t->capacity,
            ]),
            'absences' => $absences->map(fn ($a) => [
                'id' => $a->id, 'instructor_id' => $a->instructor_id,
                'instructor' => $a->instructor->first_name.' '.$a->instructor->last_name,
                'starts_on' => $a->starts_on->toDateString(), 'ends_on' => $a->ends_on->toDateString(), 'reason' => $a->reason,
            ]),
            'vehicle_blocks' => VehicleBooking::with('vehicle:id,plate')->where('starts_at', '<', $to)->where('ends_at', '>', $from)->get()
                ->map(fn ($b) => ['id' => $b->id, 'plate' => $b->vehicle->plate, 'starts_at' => $b->starts_at->toIso8601String(),
                    'ends_at' => $b->ends_at->toIso8601String(), 'kind' => $b->kind]),
        ]]);
    }

    public function store(Request $request, BookLesson $book): JsonResponse
    {
        $school = $request->user()->school_id;
        $data = $request->validate([
            'student_id' => ['required', Rule::exists('students', 'id')->where('school_id', $school)],
            'instructor_id' => ['required', Rule::exists('instructors', 'id')->where('school_id', $school)],
            'vehicle_id' => ['nullable', Rule::exists('vehicles', 'id')->where('school_id', $school)],
            'lesson_type' => ['required', 'exists:lesson_types,code'],
            'starts_at' => ['required', 'date'],
        ]);
        $lesson = $book->handle(
            Student::findOrFail($data['student_id']),
            (int) $data['instructor_id'],
            $data['lesson_type'],
            CarbonImmutable::parse($data['starts_at']),
            'office',
            $data['vehicle_id'] ?? null,
        );

        return response()->json(['data' => new LessonResource($lesson->load('lessonType', 'student', 'instructor', 'vehicle'))], 201);
    }

    public function show(DrivingLesson $lesson): JsonResponse
    {
        Gate::authorize('view', $lesson);

        return response()->json(['data' => new LessonResource($lesson->load('lessonType', 'student', 'instructor', 'vehicle', 'signature', 'ratings', 'corrections'))]);
    }

    public function cancel(Request $request, DrivingLesson $lesson, CancelLesson $cancel): JsonResponse
    {
        Gate::authorize('cancel', $lesson);
        $data = $request->validate(['reason' => ['required', 'string', 'max:255']]);

        return response()->json(['data' => new LessonResource($cancel->handle($lesson, $request->user(), $data['reason']))]);
    }

    public function waive(Request $request, DrivingLesson $lesson, WaiveLateFee $waive): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:255']]);

        return response()->json(['data' => new LessonResource($waive->handle($lesson, $data['reason']))]);
    }

    public function complete(Request $request, DrivingLesson $lesson, CompleteLesson $complete): JsonResponse
    {
        Gate::authorize('complete', $lesson);
        $data = $request->validate([
            'notes' => ['nullable', 'string', 'max:2000'],
            'start_km' => ['nullable', 'integer', 'min:0'],
            'end_km' => ['nullable', 'integer', 'gte:start_km'],
            'ratings' => ['nullable', 'array', 'max:40'],
            'ratings.*.skill_id' => ['required', 'integer', 'exists:skills,id', 'distinct'],
            'ratings.*.rating' => ['required', 'integer', 'between:1,5'],
            'signer_name' => ['required', 'string', 'max:120'],
            'signature_svg' => ['required', 'string', 'max:200000', 'starts_with:<svg', 'not_regex:/<script|on\w+\s*=|javascript:|<foreignObject/i'],
        ]);

        return response()->json(['data' => new LessonResource($complete->handle($lesson, $data)->load('lessonType', 'student', 'instructor', 'vehicle'))]);
    }

    public function correct(Request $request, DrivingLesson $lesson, CorrectLesson $correct): JsonResponse
    {
        Gate::authorize('correct', $lesson);
        $data = $request->validate([
            'field' => ['required', Rule::in(CorrectLesson::FIELDS)],
            'new_value' => ['nullable', 'string', 'max:2000'],
            'reason' => ['required', 'string', 'min:5', 'max:255'],
        ]);

        return response()->json(['data' => $correct->handle($lesson, $data['field'], $data['new_value'] ?? null, $data['reason'])], 201);
    }

    public function slots(Request $request, Instructor $instructor, SlotFinder $finder): JsonResponse
    {
        $data = $request->validate(['from' => ['required', 'date'], 'to' => ['required', 'date', 'after_or_equal:from']]);
        $from = CarbonImmutable::parse($data['from']);
        $to = CarbonImmutable::parse($data['to'])->endOfDay()->min($from->addDays(14));

        return response()->json(['data' => $finder->find($instructor, $from, $to, BookingRule::firstOrFail())]);
    }
}
