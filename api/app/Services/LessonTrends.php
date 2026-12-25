<?php

namespace App\Services;

use App\Models\DrivingLesson;
use App\Models\Exam;
use App\Models\Instructor;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Read-only weekly figures behind the charts of the start pages. All queries go
 * through the models, so the school scope applies like everywhere else.
 */
class LessonTrends
{
    public const LOST = ['cancelled', 'late_cancelled', 'no_show'];

    /**
     * Lessons per week, up to and including the current one: driven lessons by type
     * and lost lessons by reason. Weeks without lessons are part of the answer.
     *
     * @return list<array{week: string, minutes: int, types: array<string, int>, lost: array<string, int>}>
     */
    public function weekly(int $weeks, ?int $branchId = null, ?int $instructorId = null): array
    {
        $first = CarbonImmutable::now()->startOfWeek()->subWeeks($weeks - 1);
        $rows = DrivingLesson::query()
            ->join('lesson_types', 'lesson_types.id', '=', 'driving_lessons.lesson_type_id')
            ->whereBetween('driving_lessons.starts_at', [$first, now()])
            ->whereIn('driving_lessons.status', ['booked', 'completed', ...self::LOST])
            ->when($branchId, fn ($q, $id) => $q->where('driving_lessons.branch_id', $id))
            ->when($instructorId, fn ($q, $id) => $q->where('driving_lessons.instructor_id', $id))
            ->selectRaw('DATE(DATE_SUB(driving_lessons.starts_at, INTERVAL WEEKDAY(driving_lessons.starts_at) DAY)) AS week, driving_lessons.status, lesson_types.code, COUNT(*) AS n, SUM(driving_lessons.minutes) AS minutes')
            ->groupBy('week', 'driving_lessons.status', 'lesson_types.code')
            ->toBase()->get()->groupBy('week');

        $out = [];
        for ($i = 0; $i < $weeks; $i++) {
            $week = $first->addWeeks($i)->toDateString();
            /** @var Collection<int, \stdClass> $of */
            $of = $rows->get($week, collect());
            $driven = $of->whereNotIn('status', self::LOST);
            $out[] = [
                'week' => $week,
                'minutes' => (int) $driven->sum('minutes'),
                'types' => $driven->groupBy('code')->map(fn (Collection $r) => (int) $r->sum('n'))->all(),
                'lost' => $of->whereIn('status', self::LOST)->groupBy('status')->map(fn (Collection $r) => (int) $r->sum('n'))->all(),
            ];
        }

        return $out;
    }

    /**
     * Minutes driven in the last 28 days against the weekly working hours of the same span.
     * Counts completed lessons only, so the figures match the key figures of the owner.
     *
     * @return list<array{id: int, name: string, color: string, lessons: int, minutes: int, available_minutes: int, rate: float}>
     */
    public function utilization(?int $branchId = null, ?int $instructorId = null): array
    {
        $driven = DrivingLesson::where('status', 'completed')
            ->whereBetween('starts_at', [now()->subDays(27)->startOfDay(), now()])
            ->selectRaw('instructor_id, COUNT(*) AS n, SUM(minutes) AS minutes')
            ->groupBy('instructor_id')->toBase()->get()->keyBy('instructor_id');

        return Instructor::with('availability')->where('is_active', true)
            ->when($branchId, fn ($q, $id) => $q->where('branch_id', $id))
            ->when($instructorId, fn ($q, $id) => $q->whereKey($id))
            ->orderBy('last_name')->get()
            ->map(function (Instructor $i) use ($driven) {
                $minutes = (int) ($driven->get($i->id)->minutes ?? 0);
                $available = 4 * (int) $i->availability->sum(fn ($a) => (strtotime($a->ends_at) - strtotime($a->starts_at)) / 60);

                return [
                    'id' => $i->id, 'name' => $i->first_name.' '.$i->last_name, 'color' => $i->color,
                    'lessons' => (int) ($driven->get($i->id)->n ?? 0), 'minutes' => $minutes, 'available_minutes' => $available,
                    'rate' => $available ? round($minutes / $available * 100, 1) : 0.0,
                ];
            })->values()->all();
    }

    /**
     * Exam results per month since the first week shown, both exam types.
     *
     * @return list<array{month: string, theory: array{passed: int, failed: int}, practical: array{passed: int, failed: int}}>
     */
    public function exams(int $weeks, ?int $branchId = null, ?int $instructorId = null): array
    {
        $first = CarbonImmutable::now()->startOfWeek()->subWeeks($weeks - 1)->startOfMonth();
        $rows = Exam::whereIn('result', ['passed', 'failed'])->whereBetween('scheduled_at', [$first, now()])
            ->when($branchId, fn ($q, $id) => $q->whereHas('student', fn ($s) => $s->where('branch_id', $id)))
            ->when($instructorId, fn ($q, $id) => $q->whereHas('student', fn ($s) => $s->where('instructor_id', $id)))
            ->selectRaw("DATE_FORMAT(scheduled_at, '%Y-%m') AS month, type, result, COUNT(*) AS n")
            ->groupBy('month', 'type', 'result')->toBase()->get();
        $count = fn (string $month, string $type, string $result) => (int) $rows->where('month', $month)->where('type', $type)->where('result', $result)->sum('n');

        $out = [];
        for ($m = $first; $m->lte(now()); $m = $m->addMonth()) {
            $month = $m->format('Y-m');
            $out[] = [
                'month' => $month,
                'theory' => ['passed' => $count($month, 'theory', 'passed'), 'failed' => $count($month, 'theory', 'failed')],
                'practical' => ['passed' => $count($month, 'practical', 'passed'), 'failed' => $count($month, 'practical', 'failed')],
            ];
        }

        return $out;
    }
}
