<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class DunningNotice extends Model
{
    protected $table = 'dunning_notices';

    protected $guarded = ['id'];

    public $timestamps = false;

    /** @var array<string, string> */
    protected $casts = [
        'sent_at' => 'datetime',
    ];

    /**
     * @return BelongsTo<Invoice, $this>
     */
    public function invoice(): BelongsTo
    {
        return $this->belongsTo(Invoice::class);
    }
}
