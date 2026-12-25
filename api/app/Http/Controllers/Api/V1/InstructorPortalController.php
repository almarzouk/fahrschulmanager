<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Http\Resources\InstructorResource;
use App\Http\Resources\LessonResource;
use App\Http\Resources\StudentResource;
use App\Models\DrivingLesson;
use App\Models\Student;
use App\Models\TheorySession;
use App\Services\LessonTrends;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * The instructor's mobile view: own day, own students, own working hours.
 * Finance data is deliberately not available here.
 */
class InstructorPortalController extends Controller
{
    public function day(Request $request): JsonResponse
    {
        $instructor = $request->user()->instructor()->firstOrFail();
        $day = CarbonImmutable::parse($request->query('date', today()->toDateString()));
        $lessons = DrivingLesson::with('student', 'lessonType', 'vehicle', 'signature')
            ->where('instructor_id', $instructor->id)->whereDate('starts_at', $day)
            ->whereIn('status', ['booked', 'completed', 'late_cancelled'])->orderBy('starts_at')->get();
        $theory = TheorySession::with('topic')->withCount('attendance')->where('instructor_id', $instructor->id)
            ->whereDate('starts_at', $day)->orderBy('starts_at')->get();

        return response()->json(['data' => [
            'date' => $day->toDateString(),
            'minutes_planned' => (int) $lessons->whereIn('status', ['booked', 'completed'])->sum('minutes'),
            'daily_max_minutes' => $instructor->daily_max_minutes,
            'lessons' => LessonResource::collection($lessons),
            'theory' => $theory->map(fn ($t) => [
                'id' => $t->id, 'starts_at' => $t->starts_at->toIso8601String(), 'duration_minutes' => $t->duration_minutes,
                'topic' => $t->topic->title_de, 'topic_en' => $t->topic->title_en, 'attendees' => $t->attendance_count,
            ]),
        ]]);
    }

    /**
     * The seven days of a week in one answer, for the road of the start page.
     */
    public function week(Request $request): JsonResponse
    {
        $data = $request->validate(['date' => ['nullable', 'date']]);
        $instructor = $request->user()->instructor()->firstOrFail();
        $from = CarbonImmutable::parse($data['date'] ?? today()->toDateString())->startOfWeek();
        $to = $from->endOfWeek();
        $lessons = DrivingLesson::with('student', 'lessonType', 'vehicle')
            ->where('instructor_id', $instructor->id)->whereBetween('starts_at', [$from, $to])
            ->whereIn('status', ['booked', 'completed', 'late_cancelled'])->orderBy('starts_at')->get();
        $theory = TheorySession::with('topic')->withCount('attendance')->where('instructor_id', $instructor->id)
            ->whereBetween('starts_at', [$from, $to])->orderBy('starts_at')->get();
        $absences = $instructor->absences()->whereDate('starts_on', '<=', $to)->whereDate('ends_on', '>=', $from)->get();

        return response()->json(['data' => [
            'from' => $from->toDateString(),
            'to' => $to->toDateString(),
            'daily_max_minutes' => $instructor->daily_max_minutes,
            'lessons' => LessonResource::collection($lessons),
            'theory' => $theory->map(fn ($t) => [
                'id' => $t->id, 'starts_at' => $t->starts_at->toIso8601String(), 'ends_at' => $t->starts_at->copy()->addMinutes($t->duration_minutes)->toIso8601String(),
                'topic' => $t->topic->title_de, 'topic_en' => $t->topic->title_en, 'attendees' => $t->attendance_count, 'capacity' => $t->capacity,
            ]),
            'absences' => $absences->map(fn ($a) => [
                'id' => $a->id, 'starts_on' => $a->starts_on->toDateString(), 'ends_on' => $a->ends_on->toDateString(), 'reason' => $a->reason,
            ]),
        ]]);
    }

    /**
     * Own lessons per week, for the charts of the start page.
     */
    public function trends(Request $request, LessonTrends $trends): JsonResponse
    {
        $data = $request->validate(['weeks' => ['nullable', 'integer', 'between:4,52']]);
        $instructor = $request->user()->instructor()->firstOrFail();

        return response()->json(['data' => [
            'weeks' => $trends->weekly((int) ($data['weeks'] ?? 12), null, $instructor->id),
            'utilization' => $trends->utilization(null, $instructor->id)[0] ?? null,
        ]]);
    }

    public function students(Request $request): JsonResponse
    {
        $instructor = $request->user()->instructor()->firstOrFail();
        $students = Student::with('licenseClass')
            ->where(fn ($q) => $q->where('instructor_id', $instructor->id)
                ->orWhereIn('id', DrivingLesson::select('student_id')->where('instructor_id', $instructor->id)))
            ->whereIn('status', ['active', 'exam_ready'])
            ->orderBy('last_name')->get();

        return response()->json(['data' => StudentResource::collection($students)]);
    }

    public function me(Request $request): InstructorResource
    {
        return new InstructorResource($request->user()->instructor()->firstOrFail()->load('availability', 'absences', 'branch'));
    }
}
