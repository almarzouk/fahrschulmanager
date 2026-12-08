<?php

namespace App\Actions\Exams;

use App\Exceptions\DomainRuleException;
use App\Models\Exam;
use App\Services\AuditLogger;
use App\Services\Notifier;

class RecordExamResult
{
    public function __construct(private AuditLogger $audit, private Notifier $notifier) {}

    public function handle(Exam $exam, string $result, ?string $note): Exam
    {
        if ($exam->result !== null) {
            throw new DomainRuleException('exam_result_exists');
        }
        if ($exam->scheduled_at->isFuture() && $result !== 'absent') {
            throw new DomainRuleException('exam_in_future');
        }
        $exam->update(['result' => $result, 'note' => $note, 'result_recorded_at' => now()]);

        $student = $exam->student;
        if ($exam->type === 'practical') {
            $student->update($result === 'passed'
                ? ['status' => 'passed', 'training_finished_at' => now()]
                : ['status' => 'active']);
        }
        $this->notifier->notify($student->user, 'exam_result', __('notify.exam_result_title'), __('notify.exam_result_'.$result), '/portal');
        $this->audit->log('exam.result', $exam, ['result' => $result]);

        return $exam;
    }
}
