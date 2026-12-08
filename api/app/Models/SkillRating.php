<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SkillRating extends Model
{
    protected $table = 'skill_ratings';

    protected $guarded = ['id'];

    public $timestamps = false;

    /** @var array<string, string> */
    protected $casts = [
        'created_at' => 'datetime',
    ];

    /**
     * @return BelongsTo<Skill, $this>
     */
    public function skill(): BelongsTo
    {
        return $this->belongsTo(Skill::class);
    }

    /**
     * @return BelongsTo<DrivingLesson, $this>
     */
    public function lesson(): BelongsTo
    {
        return $this->belongsTo(DrivingLesson::class, 'driving_lesson_id');
    }
}
