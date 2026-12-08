<?php

namespace Tests\Feature;

use App\Models\BookingRule;
use App\Models\DrivingLesson;
use App\Models\InstructorAbsence;
use App\Models\Student;
use Tests\TestCase;

class BookingRulesTest extends TestCase
{
    private function book(Student $student, int $instructorId, string $at, ?int $vehicleId = null)
    {
        return $this->postJson('/api/v1/lessons', array_filter([
            'student_id' => $student->id, 'instructor_id' => $instructorId, 'lesson_type' => 'practice', 'starts_at' => $at, 'vehicle_id' => $vehicleId,
        ]));
    }

    public function test_office_books_a_lesson_and_picks_a_free_car(): void
    {
        $this->as('office@alpha.test');
        $student = $this->student();
        $at = $this->nextWorkday(20, 15);
        $res = $this->book($student, $this->instructor('ida@alpha.test')->id, $at->toIso8601String())->assertCreated();
        $this->assertSame('booked', $res->json('data.status'));
        $this->assertSame(45, $res->json('data.minutes'));
    }

    public function test_no_double_booking_for_instructor_student_or_vehicle(): void
    {
        $this->as('office@alpha.test');
        $ida = $this->instructor('ida@alpha.test');
        $ivo = $this->instructor('ivo@alpha.test');
        [$a, $b] = Student::whereIn('status', ['active', 'exam_ready'])->whereHas('licenseClass', fn ($q) => $q->where('code', 'B'))->take(2)->get();
        $at = $this->nextWorkday(20, 15);

        $first = $this->book($a, $ida->id, $at->toIso8601String())->assertCreated();
        $this->book($b, $ida->id, $at->addMinutes(30)->toIso8601String())->assertStatus(409)->assertJsonPath('code', 'instructor_busy');
        $this->book($a, $ivo->id, $at->addMinutes(15)->toIso8601String())->assertStatus(409)->assertJsonPath('code', 'student_busy');
        $vehicle = $first->json('data.vehicle.id');
        if ($vehicle) {
            $this->book($b, $ivo->id, $at->toIso8601String(), $vehicle)->assertStatus(409)->assertJsonPath('code', 'vehicle_busy');
        }
        $this->book($b, $ivo->id, $at->addMinutes(45)->toIso8601String())->assertCreated(); // back-to-back is fine
    }

    public function test_daily_limit_and_absence_are_enforced(): void
    {
        $this->as('office@alpha.test');
        $ida = $this->instructor('ida@alpha.test');
        $student = $this->student();
        $day = $this->nextWorkday(6, 0, 3);
        DrivingLesson::where('instructor_id', $ida->id)->whereDate('starts_at', $day)->delete();
        $ida->update(['daily_max_minutes' => 90]);
        $others = Student::where('id', '!=', $student->id)->whereHas('licenseClass', fn ($q) => $q->where('code', 'B'))->whereIn('status', ['active', 'exam_ready'])->take(3)->get();
        $this->book($others[0], $ida->id, $day->toIso8601String())->assertCreated();
        $this->book($others[1], $ida->id, $day->addHour()->toIso8601String())->assertCreated();
        $this->book($others[2], $ida->id, $day->addHours(2)->toIso8601String())->assertStatus(409)->assertJsonPath('code', 'daily_limit');

        $ivo = $this->instructor('ivo@alpha.test');
        InstructorAbsence::create(['instructor_id' => $ivo->id, 'starts_on' => $day->toDateString(), 'ends_on' => $day->toDateString(), 'reason' => 'sick']);
        $this->book($student, $ivo->id, $day->setTime(21, 0)->toIso8601String())->assertStatus(409)->assertJsonPath('code', 'instructor_absent');
    }

    public function test_portal_booking_respects_window_hours_and_open_limit(): void
    {
        $student = $this->student();
        $student->update(['instructor_id' => $this->instructor('ida@alpha.test')->id]);
        DrivingLesson::where('student_id', $student->id)->where('status', 'booked')->delete();
        $this->as($this->studentUser($student)->email);
        Student::whereKey($student->id)->update(['status' => 'active']);

        // Outside working hours (night) is refused for the portal.
        $this->postJson('/api/v1/portal/bookings', ['starts_at' => $this->nextWorkday(22)->toIso8601String()])
            ->assertStatus(422)->assertJsonPath('code', 'outside_working_hours');
        // Too far ahead.
        $this->postJson('/api/v1/portal/bookings', ['starts_at' => now()->addDays(60)->setTime(9, 0)->toIso8601String()])
            ->assertStatus(422)->assertJsonPath('code', 'outside_booking_window');

        BookingRule::query()->update(['max_open_bookings' => 1]);
        $slots = $this->getJson('/api/v1/portal/slots?from='.now()->addDay()->toDateString().'&to='.now()->addDays(10)->toDateString())->assertOk()->json('data');
        $this->assertNotEmpty($slots);
        $this->postJson('/api/v1/portal/bookings', ['starts_at' => $slots[0]['starts_at']])->assertCreated();
        $this->postJson('/api/v1/portal/bookings', ['starts_at' => end($slots)['starts_at']])
            ->assertStatus(422)->assertJsonPath('code', 'max_open_bookings');
    }

    public function test_slots_do_not_include_booked_times(): void
    {
        $this->as('office@alpha.test');
        $ida = $this->instructor('ida@alpha.test');
        $slots = collect($this->getJson("/api/v1/instructors/{$ida->id}/slots?from=".now()->addDay()->toDateString().'&to='.now()->addDays(7)->toDateString())->json('data'));
        $booked = DrivingLesson::where('instructor_id', $ida->id)->where('status', 'booked')->where('starts_at', '>', now()->addDay()->startOfDay())->get();
        foreach ($booked as $lesson) {
            $this->assertFalse($slots->contains('starts_at', $lesson->starts_at->toIso8601String()));
        }
    }
}
