<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Vehicle extends Model
{
    use BelongsToSchool;

    protected $table = 'vehicles';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'hu_due_on' => 'date:Y-m-d',
        'is_active' => 'boolean',
    ];

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return HasMany<VehicleBooking, $this>
     */
    public function bookings(): HasMany
    {
        return $this->hasMany(VehicleBooking::class);
    }
}
