<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ClassRequirement extends Model
{
    protected $table = 'class_requirements';

    protected $guarded = ['id'];

    public $timestamps = false;

    /** @var array<string, string> */
    protected $casts = [
        'valid_from' => 'date:Y-m-d',
        'valid_until' => 'date:Y-m-d',
    ];

    /**
     * @return BelongsTo<LicenseClass, $this>
     */
    public function licenseClass(): BelongsTo
    {
        return $this->belongsTo(LicenseClass::class);
    }
}
