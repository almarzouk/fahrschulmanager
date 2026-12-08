<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TheoryAttendance extends Model
{
    protected $table = 'theory_attendance';

    protected $guarded = ['id'];

    public function session(): BelongsTo
    {
        return $this->belongsTo(TheorySession::class, 'theory_session_id');
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}
