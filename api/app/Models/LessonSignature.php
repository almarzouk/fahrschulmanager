<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class LessonSignature extends Model
{
    protected $table = 'lesson_signatures';

    protected $guarded = ['id'];

    public $timestamps = false;

    /** @var array<string, string> */
    protected $casts = [
        'signed_at' => 'datetime',
    ];

    /**
     * @return BelongsTo<DrivingLesson, $this>
     */
    public function lesson(): BelongsTo
    {
        return $this->belongsTo(DrivingLesson::class, 'driving_lesson_id');
    }
}
