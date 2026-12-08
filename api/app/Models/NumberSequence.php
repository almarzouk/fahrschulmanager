<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;

class NumberSequence extends Model
{
    use BelongsToSchool;

    protected $table = 'number_sequences';

    protected $guarded = ['id'];

    public $timestamps = false;
}
