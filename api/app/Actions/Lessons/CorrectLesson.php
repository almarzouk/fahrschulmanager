<?php

namespace App\Actions\Lessons;

use App\Exceptions\DomainRuleException;
use App\Models\DrivingLesson;
use App\Models\LessonCorrection;
use App\Services\AuditLogger;

/**
 * A signed lesson is never edited. A correction is stored as its own entry
 * next to the original, so the signed content stays verifiable.
 */
class CorrectLesson
{
    public const FIELDS = ['instructor_notes', 'start_km', 'end_km'];

    public function __construct(private AuditLogger $audit) {}

    public function handle(DrivingLesson $lesson, string $field, ?string $newValue, string $reason): LessonCorrection
    {
        if ($lesson->status !== 'completed') {
            throw new DomainRuleException('lesson_not_completed');
        }
        $correction = LessonCorrection::create([
            'driving_lesson_id' => $lesson->id,
            'user_id' => auth()->id(),
            'field' => $field,
            'old_value' => (string) $lesson->getAttribute($field),
            'new_value' => $newValue,
            'reason' => $reason,
            'created_at' => now(),
        ]);
        $this->audit->log('lesson.corrected', $lesson, ['field' => $field]);

        return $correction;
    }
}
