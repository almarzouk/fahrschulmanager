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

    /** @var array<string, string> */
    protected $casts = [
        'issued_on' => 'date:Y-m-d',
        'due_on' => 'date:Y-m-d',
        'recipient' => 'array',
    ];

    /**
     * @return BelongsTo<Student, $this>
     */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /**
     * @return HasMany<InvoiceLine, $this>
     */
    public function lines(): HasMany
    {
        return $this->hasMany(InvoiceLine::class);
    }

    /**
     * @return HasMany<Payment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * @return HasMany<DunningNotice, $this>
     */
    public function dunningNotices(): HasMany
    {
        return $this->hasMany(DunningNotice::class);
    }

    /**
     * @return BelongsTo<Invoice, $this>
     */
    public function cancels(): BelongsTo
    {
        return $this->belongsTo(Invoice::class, 'cancels_invoice_id');
    }
}
