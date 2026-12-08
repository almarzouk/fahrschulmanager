<?php

namespace App\Actions\Lessons;

use App\Exceptions\DomainRuleException;
use App\Models\BookingRule;
use App\Models\DrivingLesson;
use App\Models\Instructor;
use App\Models\LessonType;
use App\Models\Student;
use App\Models\Vehicle;
use App\Models\WaitlistEntry;
use App\Services\AuditLogger;
use App\Services\BookingGuard;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class BookLesson
{
    public function __construct(private BookingGuard $guard, private AuditLogger $audit) {}

    /**
     * @param  'office'|'portal'  $via  Portal bookings must also respect working hours, lead time, horizon and open-booking limit.
     */
    public function handle(
        Student $student,
        int $instructorId,
        string $lessonTypeCode,
        CarbonImmutable $start,
        string $via = 'office',
        ?int $vehicleId = null,
    ): DrivingLesson {
        if (! in_array($student->status, ['active', 'exam_ready'], true)) {
            throw new DomainRuleException('student_not_active');
        }
        $type = LessonType::where('code', $lessonTypeCode)->firstOrFail();
        $end = $start->addMinutes($type->default_minutes);
        if ($start->isPast()) {
            throw new DomainRuleException('in_past');
        }

        return DB::transaction(function () use ($student, $instructorId, $type, $start, $end, $via, $vehicleId) {
            // Fixed lock order (instructor → student → vehicle) avoids deadlocks.
            $instructor = Instructor::whereKey($instructorId)->lockForUpdate()->firstOrFail();
            $student = Student::whereKey($student->id)->lockForUpdate()->firstOrFail();

            if (! $instructor->is_active || ! in_array($student->licenseClass->code, $instructor->license_classes, true)) {
                throw new DomainRuleException('instructor_not_qualified');
            }

            if ($via === 'portal') {
                $rules = BookingRule::firstOrFail();
                if ($student->instructor_id !== $instructor->id) {
                    throw new DomainRuleException('not_own_instructor', [], 403);
                }
                if ($start->lt(now()->addHours($rules->min_lead_hours)) || $start->gt(now()->startOfDay()->addDays($rules->booking_horizon_days)->endOfDay())) {
                    throw new DomainRuleException('outside_booking_window');
                }
                if (! $this->guard->withinAvailability($instructor, $start, $end)) {
                    throw new DomainRuleException('outside_working_hours');
                }
                $open = DrivingLesson::where('student_id', $student->id)->where('status', 'booked')->where('starts_at', '>', now())->count();
                if ($open >= $rules->max_open_bookings) {
                    throw new DomainRuleException('max_open_bookings', ['max' => $rules->max_open_bookings]);
                }
            }

            $vehicle = $vehicleId
                ? Vehicle::whereKey($vehicleId)->lockForUpdate()->firstOrFail()
                : $this->guard->pickVehicle($instructor, $student, $start, $end);

            $this->guard->assertNoConflicts($instructor, $student, $vehicle, $start, $end);

            $lesson = DrivingLesson::create([
                'school_id' => $student->school_id,
                'branch_id' => $instructor->branch_id,
                'student_id' => $student->id,
                'instructor_id' => $instructor->id,
                'vehicle_id' => $vehicle?->id,
                'lesson_type_id' => $type->id,
                'starts_at' => $start,
                'ends_at' => $end,
                'minutes' => $type->default_minutes,
                'status' => 'booked',
                'booked_via' => $via,
            ]);

            WaitlistEntry::where('student_id', $student->id)->where('instructor_id', $instructor->id)
                ->whereDate('wanted_on', $start->toDateString())->delete();

            $this->audit->log('lesson.booked', $lesson, ['via' => $via]);

            return $lesson;
        });
    }
}
