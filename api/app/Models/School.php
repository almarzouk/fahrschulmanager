<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class School extends Model
{
    protected $table = 'schools';

    protected $guarded = ['id'];

    /**
     * @return HasMany<Branch, $this>
     */
    public function branches(): HasMany
    {
        return $this->hasMany(Branch::class);
    }

    /**
     * @return HasOne<BookingRule, $this>
     */
    public function bookingRule(): HasOne
    {
        return $this->hasOne(BookingRule::class);
    }
}
