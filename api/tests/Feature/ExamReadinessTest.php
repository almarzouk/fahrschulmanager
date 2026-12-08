<?php

namespace Tests\Feature;

use App\Models\ClassRequirement;
use App\Models\DrivingLesson;
use App\Models\Exam;
use App\Models\LessonType;
use App\Models\Student;
use App\Models\TheoryAttendance;
use App\Models\TheorySession;
use App\Services\ExamReadiness;
use Tests\TestCase;

class ExamReadinessTest extends TestCase
{
    private function freshStudent(): Student
    {
        $this->as('office@alpha.test');
        $res = $this->postJson('/api/v1/students', [
            'branch_id' => \DB::table('branches')->where('school_id', $this->school('alpha'))->value('id'),
            'license_class_id' => \DB::table('license_classes')->where('code', 'B')->value('id'),
            'first_name' => 'Paula', 'last_name' => 'Prüfling', 'birth_date' => now()->subYears(19)->toDateString(),
            'email' => 'paula.pruefling@alpha.test', 'street' => 'Weg 1', 'postal_code' => '04109', 'city' => 'Leipzig',
        ])->assertCreated();

        return Student::findOrFail($res->json('data.student_id'));
    }

    private function addDrives(Student $s, string $type, int $n): void
    {
        for ($i = 0; $i < $n; $i++) {
            $at = now()->subDays(30 + $i)->setTime(6, 0)->addMinutes(rand(0, 3) * 15);
            DrivingLesson::create(['school_id' => $s->school_id, 'branch_id' => $s->branch_id, 'student_id' => $s->id,
                'instructor_id' => $this->instructor('ida@alpha.test')->id, 'lesson_type_id' => LessonType::where('code', $type)->value('id'),
                'starts_at' => $at, 'ends_at' => $at->copy()->addMinutes(45), 'minutes' => 45, 'status' => 'completed']);
        }
    }

    public function test_readiness_lists_what_is_missing_and_blocks_exam_registration(): void
    {
        $s = $this->freshStudent();
        $check = $this->getJson("/api/v1/students/{$s->id}/exam-readiness")->assertOk()->json('data');
        $this->assertFalse($check['ready_for_theory']);
        $this->assertFalse($check['ready_for_practical']);
        $missing = collect($check['items'])->where('ok', false)->pluck('key')->all();
        $this->assertContains('overland', $missing);
        $this->assertContains('documents', $missing);

        $this->postJson('/api/v1/exams', ['student_id' => $s->id, 'type' => 'practical', 'scheduled_at' => now()->addDays(10)->toIso8601String(), 'organization' => 'TÜV'])
            ->assertStatus(422)->assertJsonPath('code', 'not_exam_ready');
    }

    public function test_practical_exam_needs_all_special_drives_and_passed_theory(): void
    {
        $s = $this->freshStudent();
        $s->documents()->update(['status' => 'verified']);
        $s->authorityApplication()->update(['status' => 'approved']);
        // Theory attendance: all basic and class topics.
        $topics = \DB::table('theory_topics')->where('kind', 'basic')->orWhere('license_class', 'B')->pluck('id');
        foreach ($topics as $i => $topicId) {
            $session = TheorySession::create(['school_id' => $s->school_id, 'branch_id' => $s->branch_id, 'theory_topic_id' => $topicId,
                'instructor_id' => $this->instructor('ida@alpha.test')->id, 'starts_at' => now()->subDays(60 + $i)->setTime(5, 0)]);
            TheoryAttendance::create(['theory_session_id' => $session->id, 'student_id' => $s->id, 'status' => 'attended']);
        }
        $this->assertTrue(app(ExamReadiness::class)->check($s)['ready_for_theory']);
        $this->postJson('/api/v1/exams', ['student_id' => $s->id, 'type' => 'theory', 'scheduled_at' => now()->addDays(3)->toIso8601String(), 'organization' => 'TÜV'])->assertCreated();
        Exam::where('student_id', $s->id)->update(['scheduled_at' => now()->subDay(), 'result' => 'passed']);

        $this->addDrives($s, 'overland', 5);
        $this->addDrives($s, 'highway', 4);
        $this->addDrives($s, 'night', 2);
        $this->assertFalse(app(ExamReadiness::class)->check($s)['ready_for_practical']);
        $this->addDrives($s, 'night', 1);
        $this->assertTrue(app(ExamReadiness::class)->check($s)['ready_for_practical']);

        $exam = $this->postJson('/api/v1/exams', ['student_id' => $s->id, 'type' => 'practical', 'scheduled_at' => now()->addDays(5)->toIso8601String(), 'organization' => 'DEKRA'])
            ->assertCreated()->json('data');
        $this->assertSame(1, $exam['attempt']);
        $this->assertSame('exam_ready', $s->fresh()->status);
        // Result only after the date.
        $this->postJson("/api/v1/exams/{$exam['id']}/result", ['result' => 'passed'])->assertStatus(422)->assertJsonPath('code', 'exam_in_future');
        Exam::whereKey($exam['id'])->update(['scheduled_at' => now()->subHour()]);
        $this->postJson("/api/v1/exams/{$exam['id']}/result", ['result' => 'passed'])->assertOk();
        $this->assertSame('passed', $s->fresh()->status);
    }

    public function test_reform_rules_with_instructor_judgement_need_no_code_change(): void
    {
        $s = $this->freshStudent();
        $classId = $s->license_class_id;
        // The 2027 reform: special drives by instructor judgement instead of fixed numbers.
        ClassRequirement::where('license_class_id', $classId)->whereIn('requirement', ['overland', 'highway', 'night'])
            ->update(['valid_until' => now()->addYear()->subDay()->toDateString()]);
        foreach (['overland', 'highway', 'night'] as $key) {
            ClassRequirement::create(['license_class_id' => $classId, 'requirement' => $key, 'mode' => 'instructor_judgement',
                'required_count' => 0, 'valid_from' => now()->addYear()->toDateString(), 'legal_basis' => 'Reform 2027']);
        }
        $readiness = app(ExamReadiness::class);
        $later = now()->addYear()->addDay();
        $items = collect($readiness->check($s, $later)['items'])->keyBy('key');
        $this->assertSame('instructor_judgement', $items['overland']['mode']);
        $this->assertFalse($items['overland']['ok']);
        // Today's fixed rules still apply until the reform date.
        $this->assertSame('fixed', collect($readiness->check($s)['items'])->keyBy('key')['overland']['mode']);

        $this->as('ida@alpha.test');
        $s->update(['instructor_id' => $this->instructor('ida@alpha.test')->id]);
        $this->postJson("/api/v1/students/{$s->id}/confirm-readiness")->assertOk();
        $this->assertTrue(collect($readiness->check($s->fresh(), $later)['items'])->keyBy('key')['overland']['ok']);
    }
}
