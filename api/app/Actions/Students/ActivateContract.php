<?php

namespace App\Actions\Students;

use App\Exceptions\DomainRuleException;
use App\Models\TrainingContract;
use App\Services\AuditLogger;
use App\Services\Ledger;
use App\Services\PriceResolver;
use Illuminate\Support\Facades\DB;

/**
 * Activates the training contract and charges the base fee (Grundbetrag).
 * A minor's contract needs the guardian's consent first.
 */
class ActivateContract
{
    public function __construct(private Ledger $ledger, private PriceResolver $prices, private AuditLogger $audit) {}

    public function handle(TrainingContract $contract): TrainingContract
    {
        return DB::transaction(function () use ($contract) {
            $contract = TrainingContract::whereKey($contract->id)->lockForUpdate()->firstOrFail();
            if ($contract->status !== 'draft') {
                throw new DomainRuleException('contract_not_draft');
            }
            $student = $contract->student;
            if ($student->birth_date->age < 18 && ! $student->guardian?->consent_given_at) {
                throw new DomainRuleException('guardian_consent_missing');
            }
            $contract->update(['status' => 'active', 'signed_at' => $contract->signed_at ?? now(), 'activated_at' => now()]);

            $item = $this->prices->item($student->license_class_id, 'base_fee');
            $this->ledger->charge($student, $item->amount_cents, $item->label_de, [
                'price_key' => 'base_fee', 'vat_rate_bp' => $item->vat_rate_bp,
                'source_type' => 'contract', 'source_id' => $contract->id,
            ]);
            $this->audit->log('contract.activated', $contract);

            return $contract;
        });
    }
}
