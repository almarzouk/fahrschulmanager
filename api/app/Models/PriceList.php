<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PriceList extends Model
{
    use BelongsToSchool;

    protected $table = 'price_lists';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'valid_from' => 'date:Y-m-d',
        'is_published' => 'boolean',
    ];

    /**
     * @return HasMany<PriceItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(PriceItem::class);
    }

    /**
     * @return BelongsTo<LicenseClass, $this>
     */
    public function licenseClass(): BelongsTo
    {
        return $this->belongsTo(LicenseClass::class);
    }
}
