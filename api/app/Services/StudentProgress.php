<?php

namespace App\Services;

use App\Models\DrivingLesson;
use App\Models\Skill;
use App\Models\SkillRating;
use App\Models\Student;
use App\Models\TheoryAttendance;

class StudentProgress
{
    public function __construct(private ExamReadiness $readiness) {}

    /**
     * @return array<string, mixed>
     */
    public function for(Student $student): array
    {
        $latest = SkillRating::where('student_id', $student->id)
            ->whereIn('id', SkillRating::selectRaw('MAX(id)')->where('student_id', $student->id)->groupBy('skill_id'))
            ->pluck('rating', 'skill_id');

        $skills = Skill::orderBy('sort')->get()->map(fn (Skill $s) => [
            'id' => $s->id, 'code' => $s->code, 'category' => $s->category,
            'name_de' => $s->name_de, 'name_en' => $s->name_en,
            'rating' => $latest[$s->id] ?? null,
        ]);

        $lessons = DrivingLesson::where('student_id', $student->id)->where('status', 'completed');
        $rated = $skills->whereNotNull('rating');

        return [
            'lessons_completed' => (clone $lessons)->count(),
            'minutes_completed' => (int) (clone $lessons)->sum('minutes'),
            'lessons_upcoming' => DrivingLesson::where('student_id', $student->id)->where('status', 'booked')->where('starts_at', '>', now())->count(),
            'theory_attended' => TheoryAttendance::where('student_id', $student->id)->where('status', 'attended')->count(),
            'skills' => $skills,
            'skill_score' => $skills->count() ? (int) round($rated->sum('rating') / ($skills->count() * 5) * 100) : 0,
            'readiness' => $this->readiness->check($student),
        ];
    }
}
