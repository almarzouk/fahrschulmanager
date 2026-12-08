<?php

namespace App\Http\Resources;

use App\Models\Invoice;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Invoice */
class InvoiceResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $overdueDays = $this->status === 'open' && $this->due_on->isPast() ? (int) $this->due_on->diffInDays(now()) : 0;

        return [
            'id' => $this->id,
            'number' => $this->number,
            'kind' => $this->kind,
            'status' => $this->status,
            'issued_on' => $this->issued_on->toDateString(),
            'due_on' => $this->due_on->toDateString(),
            'overdue_days' => $overdueDays,
            'net_cents' => $this->net_cents,
            'vat_cents' => $this->vat_cents,
            'gross_cents' => $this->gross_cents,
            'paid_cents' => $this->paid_cents,
            'open_cents' => $this->kind === 'invoice' && $this->status !== 'cancelled' ? $this->gross_cents - $this->paid_cents : 0,
            'recipient' => $this->recipient,
            'cancels_invoice_id' => $this->cancels_invoice_id,
            'student' => $this->whenLoaded('student', fn () => [
                'id' => $this->student->id, 'name' => $this->student->first_name.' '.$this->student->last_name, 'number' => $this->student->number,
            ]),
            'lines' => $this->whenLoaded('lines', fn () => $this->lines->map(fn ($l) => [
                'description' => $l->description,
                'service_date' => $l->service_date?->toDateString(),
                'quantity' => $l->quantity,
                'vat_rate_bp' => $l->vat_rate_bp,
                'net_cents' => $l->net_cents,
                'vat_cents' => $l->vat_cents,
                'gross_cents' => $l->gross_cents,
            ])),
            'dunning_level' => $this->whenLoaded('dunningNotices', fn () => (int) $this->dunningNotices->max('level')),
        ];
    }
}
