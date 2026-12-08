<?php

namespace App\Services;

use App\Models\ClassRequirement;
use App\Models\DrivingLesson;
use App\Models\Exam;
use App\Models\Student;
use App\Models\TheoryAttendance;
use Carbon\CarbonInterface;
use Illuminate\Support\Collection;

/**
 * Works out what a student still lacks before each exam. Requirements are
 * dated data (class_requirements), so today's fixed numbers and the 2027
 * reform's "instructor judgement" both work without code changes.
 */
class ExamReadiness
{
    public const PRACTICAL_KEYS = ['overland', 'highway', 'night'];

    public const THEORY_KEYS = ['theory_basic', 'theory_class'];

    public const REQUIRED_DOCUMENTS = ['eye_test', 'first_aid', 'photo'];

    /**
     * @return Collection<int, ClassRequirement>
     */
    public function rulesFor(int $licenseClassId, CarbonInterface $on): Collection
    {
        return ClassRequirement::where('license_class_id', $licenseClassId)
            ->whereDate('valid_from', '<=', $on->toDateString())
            ->where(fn ($q) => $q->whereNull('valid_until')->orWhereDate('valid_until', '>=', $on->toDateString()))
            ->get();
    }

    /**
     * @return array{ready_for_theory: bool, ready_for_practical: bool, theory_passed: bool, items: list<array<string, mixed>>}
     */
    public function check(Student $student, ?CarbonInterface $on = null): array
    {
        $on ??= now();
        $rules = $this->rulesFor($student->license_class_id, $on);

        $theory = TheoryAttendance::where('theory_attendance.student_id', $student->id)
            ->where('theory_attendance.status', 'attended')
            ->join('theory_sessions', 'theory_sessions.id', '=', 'theory_attendance.theory_session_id')
            ->join('theory_topics', 'theory_topics.id', '=', 'theory_sessions.theory_topic_id')
            ->selectRaw('theory_topics.kind, COUNT(DISTINCT theory_topics.id) AS n')
            ->groupBy('theory_topics.kind')
            ->pluck('n', 'kind');

        $drives = DrivingLesson::where('driving_lessons.student_id', $student->id)
            ->where('driving_lessons.status', 'completed')
            ->join('lesson_types', 'lesson_types.id', '=', 'driving_lessons.lesson_type_id')
            ->selectRaw('lesson_types.code, COUNT(*) AS n')
            ->groupBy('lesson_types.code')
            ->pluck('n', 'code');

        $done = [
            'theory_basic' => (int) ($theory['basic'] ?? 0),
            'theory_class' => (int) ($theory['class'] ?? 0),
            'overland' => (int) ($drives['overland'] ?? 0),
            'highway' => (int) ($drives['highway'] ?? 0),
            'night' => (int) ($drives['night'] ?? 0),
        ];

        $items = [];
        foreach ($rules as $rule) {
            $count = $done[$rule->requirement] ?? 0;
            $ok = $rule->mode === 'instructor_judgement'
                ? $student->readiness_confirmed_at !== null
                : $count >= $rule->required_count;
            $items[] = [
                'key' => $rule->requirement,
                'mode' => $rule->mode,
                'required' => $rule->mode === 'fixed' ? $rule->required_count : null,
                'done' => $count,
                'ok' => $ok,
            ];
        }

        $docs = $student->documents()->whereIn('type', self::REQUIRED_DOCUMENTS)->whereIn('status', ['received', 'verified'])->count();
        $items[] = ['key' => 'documents', 'mode' => 'fixed', 'required' => count(self::REQUIRED_DOCUMENTS), 'done' => $docs, 'ok' => $docs >= count(self::REQUIRED_DOCUMENTS)];

        $authorityOk = $student->authorityApplication?->status === 'approved';
        $items[] = ['key' => 'authority', 'mode' => 'fixed', 'required' => 1, 'done' => $authorityOk ? 1 : 0, 'ok' => $authorityOk];

        $theoryPassed = Exam::where('student_id', $student->id)->where('type', 'theory')->where('result', 'passed')->exists();
        $items[] = ['key' => 'theory_exam', 'mode' => 'fixed', 'required' => 1, 'done' => $theoryPassed ? 1 : 0, 'ok' => $theoryPassed];

        $byKey = collect($items)->keyBy('key');
        $okAll = fn (array $keys) => collect($keys)->every(fn ($k) => ! $byKey->has($k) || $byKey[$k]['ok']);

        return [
            'ready_for_theory' => $okAll([...self::THEORY_KEYS, 'documents', 'authority']),
            'ready_for_practical' => $okAll([...self::THEORY_KEYS, ...self::PRACTICAL_KEYS, 'documents', 'authority', 'theory_exam']),
            'theory_passed' => $theoryPassed,
            'items' => $items,
        ];
    }
}
