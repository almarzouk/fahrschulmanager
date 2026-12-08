<?php

namespace App\Services;

use App\Models\AccountEntry;
use App\Models\Invoice;
use App\Models\Student;

/**
 * Applies a student's credits (payments, waivers) to open invoices, oldest
 * first. Credits not yet used stay on the account as prepaid balance.
 */
class Settlement
{
    public function allocate(Student $student): void
    {
        $credits = (int) -AccountEntry::where('student_id', $student->id)->where('amount_cents', '<', 0)->sum('amount_cents');
        $invoices = Invoice::where('student_id', $student->id)->where('kind', 'invoice')->where('status', '!=', 'cancelled')
            ->orderBy('issued_on')->orderBy('id')->lockForUpdate()->get();

        $available = $credits;
        foreach ($invoices as $invoice) {
            $paid = min($invoice->gross_cents, max(0, $available));
            $available -= $paid;
            $invoice->update([
                'paid_cents' => $paid,
                'status' => $paid >= $invoice->gross_cents ? 'paid' : 'open',
            ]);
        }
    }

    public function availableCredit(Student $student): int
    {
        $credits = (int) -AccountEntry::where('student_id', $student->id)->where('amount_cents', '<', 0)->sum('amount_cents');
        $allocated = (int) Invoice::where('student_id', $student->id)->where('kind', 'invoice')->where('status', '!=', 'cancelled')->sum('paid_cents');

        return max(0, $credits - $allocated);
    }
}
