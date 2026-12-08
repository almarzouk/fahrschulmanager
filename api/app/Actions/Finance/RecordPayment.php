<?php

namespace App\Actions\Finance;

use App\Models\Payment;
use App\Models\Student;
use App\Services\AuditLogger;
use App\Services\Ledger;
use App\Services\Settlement;
use Illuminate\Support\Facades\DB;

class RecordPayment
{
    public function __construct(private Ledger $ledger, private Settlement $settlement, private AuditLogger $audit) {}

    public function handle(Student $student, int $amountCents, string $method, string $paidOn, ?int $invoiceId, ?string $reference): Payment
    {
        return DB::transaction(function () use ($student, $amountCents, $method, $paidOn, $invoiceId, $reference) {
            Student::whereKey($student->id)->lockForUpdate()->first();
            $payment = Payment::create([
                'school_id' => $student->school_id,
                'student_id' => $student->id,
                'invoice_id' => $invoiceId,
                'amount_cents' => $amountCents,
                'method' => $method,
                'paid_on' => $paidOn,
                'reference' => $reference,
                'created_by' => auth()->id(),
            ]);
            $this->ledger->credit($student, 'payment', $amountCents, __('ledger.payment', ['method' => __('ledger.method_'.$method)]), [
                'source_type' => 'payment', 'source_id' => $payment->id, 'booked_on' => $paidOn,
            ]);
            $this->settlement->allocate($student);
            $this->audit->log('payment.recorded', $payment, ['amount_cents' => $amountCents]);

            return $payment;
        });
    }
}
