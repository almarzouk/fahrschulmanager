<?php

namespace App\Actions\Finance;

use App\Exceptions\DomainRuleException;
use App\Models\AccountEntry;
use App\Models\Invoice;
use App\Models\InvoiceLine;
use App\Services\AuditLogger;
use App\Services\NumberGenerator;
use App\Services\Settlement;
use Illuminate\Support\Facades\DB;

/**
 * GoBD: an issued invoice is never edited or deleted. It is reversed by a
 * cancellation invoice with negative amounts and its own number; the charges
 * return to "not invoiced" so a corrected invoice can be issued.
 */
class CancelInvoice
{
    public function __construct(private NumberGenerator $numbers, private Settlement $settlement, private AuditLogger $audit) {}

    public function handle(Invoice $invoice, string $reason): Invoice
    {
        return DB::transaction(function () use ($invoice, $reason) {
            $invoice = Invoice::whereKey($invoice->id)->lockForUpdate()->firstOrFail();
            if ($invoice->kind !== 'invoice' || $invoice->status === 'cancelled') {
                throw new DomainRuleException('invoice_not_cancellable');
            }
            $storno = Invoice::create([
                'school_id' => $invoice->school_id,
                'student_id' => $invoice->student_id,
                'number' => $this->numbers->next($invoice->school_id, 'invoice'),
                'kind' => 'cancellation',
                'cancels_invoice_id' => $invoice->id,
                'status' => 'paid',
                'issued_on' => now()->toDateString(),
                'due_on' => now()->toDateString(),
                'net_cents' => -$invoice->net_cents,
                'vat_cents' => -$invoice->vat_cents,
                'gross_cents' => -$invoice->gross_cents,
                'paid_cents' => 0,
                'recipient' => $invoice->recipient,
                'created_by' => auth()->id(),
            ]);
            foreach ($invoice->lines as $line) {
                InvoiceLine::create([
                    'invoice_id' => $storno->id,
                    'description' => 'Storno: '.$line->description,
                    'service_date' => $line->service_date,
                    'quantity' => $line->quantity,
                    'unit_gross_cents' => -$line->unit_gross_cents,
                    'vat_rate_bp' => $line->vat_rate_bp,
                    'net_cents' => -$line->net_cents,
                    'vat_cents' => -$line->vat_cents,
                    'gross_cents' => -$line->gross_cents,
                ]);
            }
            $invoice->update(['status' => 'cancelled', 'paid_cents' => 0]);
            AccountEntry::where('invoice_id', $invoice->id)->update(['invoice_id' => null]);
            $this->settlement->allocate($invoice->student);
            $this->audit->log('invoice.cancelled', $invoice, ['reason' => $reason, 'cancellation_id' => $storno->id]);

            return $storno;
        });
    }
}
