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

    protected function casts(): array
    {
        return [
            'valid_from' => 'date:Y-m-d',
            'is_published' => 'boolean',
        ];
    }

    public function items(): HasMany
    {
        return $this->hasMany(PriceItem::class);
    }

    public function licenseClass(): BelongsTo
    {
        return $this->belongsTo(LicenseClass::class);
    }
}
