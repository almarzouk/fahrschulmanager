<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TheoryAttendance extends Model
{
    protected $table = 'theory_attendance';

    protected $guarded = ['id'];

    /**
     * @return BelongsTo<TheorySession, $this>
     */
    public function session(): BelongsTo
    {
        return $this->belongsTo(TheorySession::class, 'theory_session_id');
    }

    /**
     * @return BelongsTo<Student, $this>
     */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}
