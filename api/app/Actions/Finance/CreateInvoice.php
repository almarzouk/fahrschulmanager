<?php

namespace App\Actions\Finance;

use App\Exceptions\DomainRuleException;
use App\Models\AccountEntry;
use App\Models\Invoice;
use App\Models\InvoiceLine;
use App\Models\Student;
use App\Services\AuditLogger;
use App\Services\NumberGenerator;
use App\Services\Settlement;
use App\Support\Money;
use Illuminate\Support\Facades\DB;

/**
 * Bills all charges not yet invoiced. The recipient and every line are
 * frozen in the invoice (GoBD): later changes to the student never alter it.
 */
class CreateInvoice
{
    public function __construct(private NumberGenerator $numbers, private Settlement $settlement, private AuditLogger $audit) {}

    public function handle(Student $student, int $dueDays = 14): Invoice
    {
        return DB::transaction(function () use ($student, $dueDays) {
            Student::whereKey($student->id)->lockForUpdate()->first();
            $entries = AccountEntry::where('student_id', $student->id)->where('type', 'charge')->whereNull('invoice_id')
                ->orderBy('booked_on')->orderBy('id')->lockForUpdate()->get();
            if ($entries->isEmpty()) {
                throw new DomainRuleException('nothing_to_invoice');
            }

            $lines = $entries->map(function (AccountEntry $e) {
                $split = Money::splitGross($e->amount_cents, $e->vat_rate_bp);

                return [
                    'description' => $e->description,
                    'service_date' => $e->booked_on,
                    'quantity' => 1,
                    'unit_gross_cents' => $e->amount_cents,
                    'vat_rate_bp' => $e->vat_rate_bp,
                    'net_cents' => $split['net'],
                    'vat_cents' => $split['vat'],
                    'gross_cents' => $split['gross'],
                ];
            });

            $invoice = Invoice::create([
                'school_id' => $student->school_id,
                'student_id' => $student->id,
                'number' => $this->numbers->next($student->school_id, 'invoice'),
                'kind' => 'invoice',
                'status' => 'open',
                'issued_on' => now()->toDateString(),
                'due_on' => now()->addDays($dueDays)->toDateString(),
                'net_cents' => $lines->sum('net_cents'),
                'vat_cents' => $lines->sum('vat_cents'),
                'gross_cents' => $lines->sum('gross_cents'),
                'recipient' => [
                    'name' => $student->first_name.' '.$student->last_name,
                    'street' => $student->street,
                    'postal_code' => $student->postal_code,
                    'city' => $student->city,
                    'student_number' => $student->number,
                ],
                'created_by' => auth()->id(),
            ]);
            foreach ($lines as $line) {
                InvoiceLine::create(['invoice_id' => $invoice->id] + $line);
            }
            AccountEntry::whereIn('id', $entries->pluck('id'))->update(['invoice_id' => $invoice->id]);

            $this->settlement->allocate($student);
            $this->audit->log('invoice.created', $invoice, ['gross_cents' => $invoice->gross_cents]);

            return $invoice->fresh('lines');
        });
    }
}
