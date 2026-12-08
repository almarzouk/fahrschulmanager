<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;

class Branch extends Model
{
    use BelongsToSchool;

    protected $table = 'branches';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'is_active' => 'boolean',
    ];
}
