<?php

namespace App\Services;

use App\Models\BookingRule;
use App\Models\DrivingLesson;
use App\Models\Instructor;
use App\Models\TheorySession;
use Carbon\CarbonImmutable;

/**
 * Free bookable slots of one instructor, derived from weekly working hours
 * minus lessons, absences and theory classes, within the booking window.
 */
class SlotFinder
{
    /**
     * @return list<array{starts_at: string, ends_at: string}>
     */
    public function find(Instructor $instructor, CarbonImmutable $from, CarbonImmutable $to, BookingRule $rules): array
    {
        $earliest = CarbonImmutable::now()->addHours($rules->min_lead_hours);
        $latest = CarbonImmutable::now()->startOfDay()->addDays($rules->booking_horizon_days)->endOfDay();
        $from = $from->max($earliest->startOfDay());
        $to = $to->min($latest);
        if ($from->gt($to)) {
            return [];
        }

        $availability = $instructor->availability()->get()->groupBy('weekday');
        $absences = $instructor->absences()->whereDate('ends_on', '>=', $from)->whereDate('starts_on', '<=', $to)->get();
        $busy = DrivingLesson::where('instructor_id', $instructor->id)
            ->whereIn('status', BookingGuard::ACTIVE)
            ->whereBetween('starts_at', [$from->startOfDay(), $to->endOfDay()])
            ->get(['starts_at', 'ends_at', 'minutes']);
        $theory = TheorySession::where('instructor_id', $instructor->id)
            ->whereBetween('starts_at', [$from->startOfDay(), $to->endOfDay()])
            ->get(['starts_at', 'duration_minutes']);

        $slots = [];
        for ($day = $from->startOfDay(); $day->lte($to); $day = $day->addDay()) {
            if ($absences->contains(fn ($a) => $a->starts_on->lte($day) && $a->ends_on->gte($day))) {
                continue;
            }
            $dayMinutes = $busy->filter(fn ($l) => $l->starts_at->isSameDay($day))->sum('minutes');
            foreach ($availability->get($day->isoWeekday(), collect()) as $window) {
                $cursor = $day->setTimeFromTimeString($window->starts_at);
                $windowEnd = $day->setTimeFromTimeString($window->ends_at);
                while ($cursor->addMinutes($rules->slot_minutes)->lte($windowEnd)) {
                    $end = $cursor->addMinutes($rules->slot_minutes);
                    $clash = $busy->contains(fn ($l) => $l->starts_at->lt($end) && $l->ends_at->gt($cursor))
                        || $theory->contains(fn ($t) => $t->starts_at->lt($end) && $t->starts_at->copy()->addMinutes($t->duration_minutes)->gt($cursor));
                    if (! $clash && $cursor->gte($earliest) && $dayMinutes + $rules->slot_minutes <= $instructor->daily_max_minutes) {
                        $slots[] = ['starts_at' => $cursor->toIso8601String(), 'ends_at' => $end->toIso8601String()];
                    }
                    $cursor = $end;
                }
            }
        }

        return $slots;
    }
}
