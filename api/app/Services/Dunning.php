<?php

namespace App\Services;

use App\Models\DunningNotice;
use App\Models\Invoice;
use App\Support\Money;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Staged reminders for overdue invoices: friendly reminder after 7 days,
 * 1st dunning letter after 21, 2nd after 35. Fees are damages, so 0 % VAT.
 */
class Dunning
{
    /** @var array<int, array{days: int, fee: int}> */
    public const LEVELS = [
        1 => ['days' => 7, 'fee' => 0],
        2 => ['days' => 21, 'fee' => 500],
        3 => ['days' => 35, 'fee' => 500],
    ];

    public function __construct(private Ledger $ledger, private Notifier $notifier, private AuditLogger $audit) {}

    /**
     * @return Collection<int, Invoice>
     */
    public function overdue(): Collection
    {
        return Invoice::where('kind', 'invoice')->where('status', 'open')
            ->whereDate('due_on', '<', now()->subDays(self::LEVELS[1]['days'] - 1))
            ->with('dunningNotices', 'student.user')
            ->orderBy('due_on')->get();
    }

    public function run(): int
    {
        $sent = 0;
        foreach ($this->overdue() as $invoice) {
            $days = (int) $invoice->due_on->diffInDays(now());
            $current = (int) $invoice->dunningNotices->max('level');
            $next = $current + 1;
            if (! isset(self::LEVELS[$next]) || $days < self::LEVELS[$next]['days']) {
                continue;
            }
            DB::transaction(function () use ($invoice, $next) {
                $fee = self::LEVELS[$next]['fee'];
                DunningNotice::create(['invoice_id' => $invoice->id, 'level' => $next, 'fee_cents' => $fee, 'sent_at' => now()]);
                if ($fee > 0) {
                    $this->ledger->charge($invoice->student, $fee, __('ledger.dunning_fee', ['number' => $invoice->number]), [
                        'price_key' => 'dunning_fee', 'vat_rate_bp' => 0, 'source_type' => 'dunning', 'source_id' => $invoice->id,
                    ]);
                }
                $this->notifier->notify($invoice->student->user, 'dunning', __('notify.dunning_title'), __('notify.dunning_body', [
                    'number' => $invoice->number, 'due' => $invoice->due_on->format('d.m.Y'),
                    'amount' => Money::format($invoice->gross_cents - $invoice->paid_cents),
                ]), '/portal/account');
                $this->audit->log('invoice.dunning', $invoice, ['level' => $next]);
            });
            $sent++;
        }

        return $sent;
    }
}
