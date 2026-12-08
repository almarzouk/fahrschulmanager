<?php

namespace App\Services;

use App\Exceptions\DomainRuleException;
use App\Models\DrivingLesson;
use App\Models\Instructor;
use App\Models\Student;
use App\Models\TheorySession;
use App\Models\Vehicle;
use App\Models\VehicleBooking;
use Carbon\CarbonInterface;

/**
 * Every check that keeps the calendar consistent. Callers run these inside a
 * transaction after locking the instructor, student and vehicle rows, so two
 * parallel bookings for the same person or car are serialised.
 */
class BookingGuard
{
    public const ACTIVE = ['booked', 'completed'];

    public function assertNoConflicts(
        Instructor $instructor,
        ?Student $student,
        ?Vehicle $vehicle,
        CarbonInterface $start,
        CarbonInterface $end,
        ?int $ignoreLessonId = null,
    ): void {
        $overlap = fn ($q) => $q->where('starts_at', '<', $end)->where('ends_at', '>', $start)
            ->whereIn('status', self::ACTIVE)
            ->when($ignoreLessonId, fn ($q) => $q->where('id', '!=', $ignoreLessonId));

        if (DrivingLesson::where('instructor_id', $instructor->id)->where($overlap)->exists()) {
            throw new DomainRuleException('instructor_busy', [], 409);
        }
        if ($student && DrivingLesson::where('student_id', $student->id)->where($overlap)->exists()) {
            throw new DomainRuleException('student_busy', [], 409);
        }
        if ($vehicle) {
            if (DrivingLesson::where('vehicle_id', $vehicle->id)->where($overlap)->exists()) {
                throw new DomainRuleException('vehicle_busy', [], 409);
            }
            if (VehicleBooking::where('vehicle_id', $vehicle->id)->where('starts_at', '<', $end)->where('ends_at', '>', $start)->exists()) {
                throw new DomainRuleException('vehicle_blocked', [], 409);
            }
        }
        $absent = $instructor->absences()
            ->whereDate('starts_on', '<=', $start->toDateString())
            ->whereDate('ends_on', '>=', $start->toDateString())
            ->exists();
        if ($absent) {
            throw new DomainRuleException('instructor_absent', [], 409);
        }
        $theory = TheorySession::where('instructor_id', $instructor->id)
            ->where('starts_at', '<', $end)
            ->whereRaw('DATE_ADD(starts_at, INTERVAL duration_minutes MINUTE) > ?', [$start])
            ->exists();
        if ($theory) {
            throw new DomainRuleException('instructor_busy', [], 409);
        }
        $this->assertDailyLimit($instructor, $start, (int) $start->diffInMinutes($end), $ignoreLessonId);
    }

    public function assertDailyLimit(Instructor $instructor, CarbonInterface $day, int $addMinutes, ?int $ignoreLessonId = null): void
    {
        $used = (int) DrivingLesson::where('instructor_id', $instructor->id)
            ->whereDate('starts_at', $day->toDateString())
            ->whereIn('status', self::ACTIVE)
            ->when($ignoreLessonId, fn ($q) => $q->where('id', '!=', $ignoreLessonId))
            ->sum('minutes');
        if ($used + $addMinutes > $instructor->daily_max_minutes) {
            throw new DomainRuleException('daily_limit', ['max' => $instructor->daily_max_minutes, 'used' => $used], 409);
        }
    }

    public function withinAvailability(Instructor $instructor, CarbonInterface $start, CarbonInterface $end): bool
    {
        return $instructor->availability()
            ->where('weekday', $start->isoWeekday())
            ->where('starts_at', '<=', $start->format('H:i:s'))
            ->where('ends_at', '>=', $end->format('H:i:s'))
            ->exists();
    }

    /**
     * Pick a free, matching car of the instructor's branch, or null.
     */
    public function pickVehicle(Instructor $instructor, Student $student, CarbonInterface $start, CarbonInterface $end): ?Vehicle
    {
        $class = $student->licenseClass->code;
        $base = in_array($class, ['BE', 'B197'], true) ? 'B' : $class;

        return Vehicle::where('branch_id', $instructor->branch_id)
            ->where('is_active', true)
            ->where('license_class', $base)
            ->when($student->transmission === 'manual', fn ($q) => $q->where('transmission', 'manual'))
            ->whereDoesntHave('bookings', fn ($q) => $q->where('starts_at', '<', $end)->where('ends_at', '>', $start))
            ->whereNotIn('id', DrivingLesson::query()->select('vehicle_id')->whereNotNull('vehicle_id')
                ->where('starts_at', '<', $end)->where('ends_at', '>', $start)->whereIn('status', self::ACTIVE))
            ->orderBy('id')
            ->first();
    }
}
