<?php

namespace App\Actions\Lessons;

use App\Exceptions\DomainRuleException;
use App\Jobs\NotifyWaitlist;
use App\Models\BookingRule;
use App\Models\DrivingLesson;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\Ledger;
use App\Services\PriceResolver;
use App\Support\Money;
use Illuminate\Support\Facades\DB;

/**
 * Cancels a booked lesson. Inside the deadline it is free; after it the
 * school's late-cancellation fee is charged. Only the office can waive it.
 */
class CancelLesson
{
    public function __construct(private Ledger $ledger, private PriceResolver $prices, private AuditLogger $audit) {}

    public function handle(DrivingLesson $lesson, User $by, string $reason): DrivingLesson
    {
        return DB::transaction(function () use ($lesson, $by, $reason) {
            $lesson = DrivingLesson::whereKey($lesson->id)->lockForUpdate()->firstOrFail();
            if ($lesson->status !== 'booked') {
                throw new DomainRuleException('lesson_not_booked');
            }
            if ($lesson->starts_at->isPast()) {
                throw new DomainRuleException('lesson_started');
            }

            $rules = BookingRule::firstOrFail();
            $late = now()->addHours($rules->cancel_deadline_hours)->gt($lesson->starts_at);
            // Late rule applies to cancellations by the student. The office cancelling (e.g. sick instructor) is never late.
            $late = $late && $by->role->value === 'student';

            $lesson->update([
                'status' => $late ? 'late_cancelled' : 'cancelled',
                'cancelled_at' => now(),
                'cancelled_by' => $by->id,
                'cancel_reason' => $reason,
            ]);

            if ($late && $rules->late_cancel_fee_percent > 0) {
                $student = $lesson->student;
                $item = $this->prices->item($student->license_class_id, $lesson->lessonType->price_key, $lesson->starts_at);
                $fee = Money::percentOf((int) round($item->amount_cents * $lesson->minutes / 45), $rules->late_cancel_fee_percent);
                $this->ledger->charge($student, $fee, __('ledger.late_cancel', ['date' => $lesson->starts_at->format('d.m.Y H:i')]), [
                    'price_key' => 'late_cancel',
                    'vat_rate_bp' => $item->vat_rate_bp,
                    'source_type' => 'lesson_late_cancel',
                    'source_id' => $lesson->id,
                ]);
            }

            $this->audit->log($late ? 'lesson.late_cancelled' : 'lesson.cancelled', $lesson, ['reason' => $reason]);
            NotifyWaitlist::dispatch($lesson->id)->afterCommit();

            return $lesson;
        });
    }
}
