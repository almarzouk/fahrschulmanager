<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class LicenseClass extends Model
{
    protected $table = 'license_classes';

    protected $guarded = ['id'];

    public $timestamps = false;

    /**
     * @return HasMany<ClassRequirement, $this>
     */
    public function requirements(): HasMany
    {
        return $this->hasMany(ClassRequirement::class);
    }
}
