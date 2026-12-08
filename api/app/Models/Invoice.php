<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Invoice extends Model
{
    use BelongsToSchool;

    protected $table = 'invoices';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'issued_on' => 'date:Y-m-d',
            'due_on' => 'date:Y-m-d',
            'recipient' => 'array',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    public function lines(): HasMany
    {
        return $this->hasMany(InvoiceLine::class);
    }

    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    public function dunningNotices(): HasMany
    {
        return $this->hasMany(DunningNotice::class);
    }

    public function cancels(): BelongsTo
    {
        return $this->belongsTo(Invoice::class, 'cancels_invoice_id');
    }
}
