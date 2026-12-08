<?php

namespace App\Actions\Lessons;

use App\Exceptions\DomainRuleException;
use App\Models\AccountEntry;
use App\Models\DrivingLesson;
use App\Services\AuditLogger;
use App\Services\Ledger;
use App\Services\Settlement;
use Illuminate\Support\Facades\DB;

class WaiveLateFee
{
    public function __construct(private Ledger $ledger, private Settlement $settlement, private AuditLogger $audit) {}

    public function handle(DrivingLesson $lesson, string $reason): DrivingLesson
    {
        return DB::transaction(function () use ($lesson, $reason) {
            $lesson = DrivingLesson::whereKey($lesson->id)->lockForUpdate()->firstOrFail();
            if ($lesson->status !== 'late_cancelled' || $lesson->fee_waived) {
                throw new DomainRuleException('nothing_to_waive');
            }
            $fee = AccountEntry::where('source_type', 'lesson_late_cancel')->where('source_id', $lesson->id)->sum('amount_cents');
            if ($fee > 0) {
                $this->ledger->credit($lesson->student, 'waiver', (int) $fee, __('ledger.waiver', ['reason' => $reason]), [
                    'source_type' => 'lesson_waiver',
                    'source_id' => $lesson->id,
                ]);
            }
            $this->settlement->allocate($lesson->student);
            $lesson->update(['fee_waived' => true, 'waiver_reason' => $reason]);
            $this->audit->log('lesson.fee_waived', $lesson, ['reason' => $reason, 'amount_cents' => (int) $fee]);

            return $lesson;
        });
    }
}
