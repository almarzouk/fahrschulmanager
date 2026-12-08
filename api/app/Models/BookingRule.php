<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;

class BookingRule extends Model
{
    use BelongsToSchool;

    protected $table = 'booking_rules';

    protected $guarded = ['id'];
}
