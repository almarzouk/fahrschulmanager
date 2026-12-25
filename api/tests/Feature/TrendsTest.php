<?php

namespace Tests\Feature;

use App\Models\DrivingLesson;
use App\Models\Exam;
use App\Models\LessonType;
use Tests\TestCase;

/**
 * The read-only figures behind the charts: right counts, right role, right school.
 */
class TrendsTest extends TestCase
{
    private function lesson(string $instructorEmail, string $status, string $type = 'highway', string $slug = 'alpha'): DrivingLesson
    {
        $instructor = $this->instructor($instructorEmail);
        $start = now()->subMinute();

        return DrivingLesson::withoutGlobalScopes()->create([
            'school_id' => $instructor->school_id, 'branch_id' => $instructor->branch_id, 'instructor_id' => $instructor->id,
            'student_id' => $this->student($slug)->id, 'lesson_type_id' => LessonType::where('code', $type)->value('id'),
            'starts_at' => $start, 'ends_at' => $start->copy()->addMinutes(45), 'minutes' => 45, 'status' => $status, 'booked_via' => 'office',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function thisWeek(string $query = ''): array
    {
        $weeks = $this->getJson("/api/v1/dashboard/trends?weeks=4{$query}")->assertOk()->json('data.weeks');
        $this->assertCount(4, $weeks);

        return end($weeks);
    }

    public function test_a_driven_and_a_lost_lesson_are_counted_apart(): void
    {
        $this->as('office@alpha.test');
        $before = $this->thisWeek();
        $this->lesson('ida@alpha.test', 'completed');
        $this->lesson('ida@alpha.test', 'late_cancelled');
        $after = $this->thisWeek();

        $this->assertSame(($before['types']['highway'] ?? 0) + 1, $after['types']['highway']);
        $this->assertSame(($before['lost']['late_cancelled'] ?? 0) + 1, $after['lost']['late_cancelled']);
        $this->assertSame($before['minutes'] + 45, $after['minutes']);
    }

    public function test_filters_and_school_scope(): void
    {
        $this->as('office@alpha.test');
        $ivo = $this->instructor('ivo@alpha.test')->id;
        $before = $this->thisWeek("&instructor_id={$ivo}");
        $this->lesson('ida@alpha.test', 'completed');
        $this->lesson('ben@beta.test', 'completed', 'highway', 'beta');
        $this->assertSame($before, $this->thisWeek("&instructor_id={$ivo}"));

        $names = collect($this->getJson('/api/v1/dashboard/trends')->json('data.instructors'))->pluck('name');
        $this->assertEqualsCanonicalizing(['Ida Instructor', 'Ivo Instructor'], $names->all());
        $this->getJson('/api/v1/dashboard/trends?weeks=500')->assertStatus(422);
    }

    public function test_only_office_roles_read_the_school_and_instructors_only_themselves(): void
    {
        $this->as($this->studentUser($this->student())->email);
        $this->getJson('/api/v1/dashboard/trends')->assertForbidden();
        $this->getJson('/api/v1/instructor/trends')->assertForbidden();

        $this->as('ivo@alpha.test');
        $this->getJson('/api/v1/dashboard/trends')->assertForbidden();
        $before = $this->getJson('/api/v1/instructor/trends?weeks=4')->assertOk()->json('data');
        $this->lesson('ida@alpha.test', 'completed');
        $this->assertSame($before, $this->getJson('/api/v1/instructor/trends?weeks=4')->json('data'));
        $this->assertSame('Ivo Instructor', $before['utilization']['name']);
    }

    public function test_instructor_week_holds_the_own_lessons_of_seven_days(): void
    {
        $mine = $this->lesson('ivo@alpha.test', 'booked');
        $other = $this->lesson('ida@alpha.test', 'booked');
        $this->as('ivo@alpha.test');
        $data = $this->getJson('/api/v1/instructor/week?date='.$mine->starts_at->toDateString())->assertOk()->json('data');
        $ids = collect($data['lessons'])->pluck('id');
        $this->assertTrue($ids->contains($mine->id));
        $this->assertFalse($ids->contains($other->id));
        $this->assertSame($mine->starts_at->copy()->startOfWeek()->toDateString(), $data['from']);
        $this->assertArrayHasKey('student', $data['lessons'][0]);
    }

    public function test_the_exam_list_holds_exactly_the_month_picked_in_the_chart(): void
    {
        $student = $this->student();
        $exam = fn (string $at) => Exam::withoutGlobalScopes()->create([
            'school_id' => $student->school_id, 'student_id' => $student->id, 'type' => 'theory', 'attempt' => 9,
            'scheduled_at' => $at, 'organization' => 'DEKRA', 'result' => 'failed',
        ])->id;
        $inside = [$exam('2020-02-01 00:00:00'), $exam('2020-02-29 18:30:00')];
        $exam('2020-01-31 23:59:00');
        $exam('2020-03-01 00:00:00');

        $this->as('office@alpha.test');
        $ids = collect($this->getJson('/api/v1/exams?scope=recent&type=theory&month=2020-02')->assertOk()->json('data'))->pluck('id');
        $this->assertEqualsCanonicalizing($inside, $ids->all());
        $this->getJson('/api/v1/exams?month=02.2020')->assertStatus(422);

        $this->as('owner@beta.test');
        $this->getJson('/api/v1/exams?scope=recent&month=2020-02')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_utilization_is_the_same_on_both_pages_of_the_owner(): void
    {
        $this->lesson('ida@alpha.test', 'booked');
        $this->as('owner@alpha.test');
        $pick = fn (string $url, string $key) => collect($this->getJson($url)->assertOk()->json($key))->pluck('minutes', 'id')->all();
        $this->assertSame($pick('/api/v1/reports/kpis', 'data.utilization_28_days'), $pick('/api/v1/dashboard/trends', 'data.instructors'));
    }
}
