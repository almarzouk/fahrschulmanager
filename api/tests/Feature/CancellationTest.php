<?php

namespace Tests\Feature;

use App\Models\AccountEntry;
use App\Models\DrivingLesson;
use App\Models\LessonType;
use App\Models\Student;
use App\Services\Ledger;
use Tests\TestCase;

class CancellationTest extends TestCase
{
    private function lessonFor($student, $startsAt): DrivingLesson
    {
        return DrivingLesson::create([
            'school_id' => $student->school_id, 'branch_id' => $student->branch_id, 'student_id' => $student->id,
            'instructor_id' => $this->instructor('ida@alpha.test')->id, 'lesson_type_id' => LessonType::where('code', 'practice')->value('id'),
            'starts_at' => $startsAt, 'ends_at' => $startsAt->copy()->addMinutes(45), 'minutes' => 45, 'status' => 'booked',
        ]);
    }

    public function test_cancel_in_time_is_free_and_late_cancel_costs_a_fee(): void
    {
        $student = $this->student();
        $this->as($this->studentUser($student)->email);
        $ledger = app(Ledger::class);

        $early = $this->lessonFor($student, now()->addDays(3)->setTime(21, 0));
        $before = $ledger->balance($student);
        $this->postJson("/api/v1/portal/bookings/{$early->id}/cancel", ['reason' => 'Termin passt nicht'])->assertOk()->assertJsonPath('data.status', 'cancelled');
        $this->assertSame($before, $ledger->balance($student));

        $late = $this->lessonFor($student, now()->addHours(5)->startOfHour());
        $this->postJson("/api/v1/portal/bookings/{$late->id}/cancel", ['reason' => 'Krank'])->assertOk()->assertJsonPath('data.status', 'late_cancelled');
        $fee = AccountEntry::where('source_type', 'lesson_late_cancel')->where('source_id', $late->id)->value('amount_cents');
        $this->assertGreaterThan(0, $fee);
        $this->assertSame($before + $fee, $ledger->balance($student));

        // The student cannot waive their own fee; the office can, with a reason.
        $this->postJson("/api/v1/lessons/{$late->id}/waive-fee", ['reason' => 'Attest liegt vor'])->assertForbidden();
        $this->as('office@alpha.test');
        $this->postJson("/api/v1/lessons/{$late->id}/waive-fee", ['reason' => 'Attest liegt vor'])->assertOk()->assertJsonPath('data.fee_waived', true);
        $this->assertSame($before, $ledger->balance($student));
        $this->postJson("/api/v1/lessons/{$late->id}/waive-fee", ['reason' => 'Nochmal erlassen'])->assertStatus(422);
    }

    public function test_office_cancellation_is_never_late(): void
    {
        $student = $this->student();
        $lesson = $this->lessonFor($student, now()->addHours(2)->startOfHour());
        $this->as('office@alpha.test');
        $this->postJson("/api/v1/lessons/{$lesson->id}/cancel", ['reason' => 'Fahrlehrer krank'])->assertOk()->assertJsonPath('data.status', 'cancelled');
    }

    public function test_student_cannot_cancel_someone_elses_lesson(): void
    {
        $student = $this->student();
        $other = Student::where('id', '!=', $student->id)->whereNotNull('user_id')->firstOrFail();
        $lesson = $this->lessonFor($other, now()->addDays(3)->setTime(21, 0));
        $this->as($this->studentUser($student)->email);
        $this->postJson("/api/v1/portal/bookings/{$lesson->id}/cancel", ['reason' => 'x'])->assertForbidden();
    }
}
