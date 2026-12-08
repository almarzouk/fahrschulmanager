<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InstructorAvailability extends Model
{
    protected $table = 'instructor_availability';

    protected $guarded = ['id'];

    public $timestamps = false;

    public function instructor(): BelongsTo
    {
        return $this->belongsTo(Instructor::class);
    }
}
