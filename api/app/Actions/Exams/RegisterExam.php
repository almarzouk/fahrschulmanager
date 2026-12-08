<?php

namespace App\Actions\Exams;

use App\Exceptions\DomainRuleException;
use App\Models\Exam;
use App\Models\Student;
use App\Services\AuditLogger;
use App\Services\ExamReadiness;
use App\Services\Ledger;
use App\Services\PriceResolver;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class RegisterExam
{
    public function __construct(
        private ExamReadiness $readiness,
        private Ledger $ledger,
        private PriceResolver $prices,
        private AuditLogger $audit,
    ) {}

    /**
     * @param  'theory'|'practical'  $type
     */
    public function handle(Student $student, string $type, CarbonImmutable $at, string $organization, ?string $location, ?int $instructorId): Exam
    {
        return DB::transaction(function () use ($student, $type, $at, $organization, $location, $instructorId) {
            $student = Student::whereKey($student->id)->lockForUpdate()->firstOrFail();
            $check = $this->readiness->check($student, $at);
            if (! $check[$type === 'theory' ? 'ready_for_theory' : 'ready_for_practical']) {
                throw new DomainRuleException('not_exam_ready', [], 422, [
                    'missing' => collect($check['items'])->where('ok', false)->pluck('key')->values(),
                ]);
            }
            $previous = Exam::where('student_id', $student->id)->where('type', $type)->get();
            if ($previous->contains('result', 'passed')) {
                throw new DomainRuleException('exam_already_passed');
            }
            if ($previous->contains(fn ($e) => $e->result === null)) {
                throw new DomainRuleException('exam_pending');
            }

            $exam = Exam::create([
                'school_id' => $student->school_id,
                'student_id' => $student->id,
                'type' => $type,
                'attempt' => $previous->count() + 1,
                'scheduled_at' => $at,
                'organization' => $organization,
                'location' => $location,
                'instructor_id' => $instructorId,
            ]);

            $item = $this->prices->item($student->license_class_id, $type === 'theory' ? 'theory_exam' : 'practical_exam');
            $this->ledger->charge($student, $item->amount_cents, $item->label_de.' ('.$exam->attempt.'. Versuch)', [
                'price_key' => $item->key, 'vat_rate_bp' => $item->vat_rate_bp,
                'source_type' => 'exam', 'source_id' => $exam->id,
            ]);

            if ($type === 'practical') {
                $student->update(['status' => 'exam_ready']);
            }
            $this->audit->log('exam.registered', $exam, ['type' => $type]);

            return $exam;
        });
    }
}
