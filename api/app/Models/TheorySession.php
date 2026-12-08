<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TheorySession extends Model
{
    use BelongsToSchool;

    protected $table = 'theory_sessions';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'starts_at' => 'datetime',
    ];

    /**
     * @return BelongsTo<TheoryTopic, $this>
     */
    public function topic(): BelongsTo
    {
        return $this->belongsTo(TheoryTopic::class, 'theory_topic_id');
    }

    /**
     * @return BelongsTo<Instructor, $this>
     */
    public function instructor(): BelongsTo
    {
        return $this->belongsTo(Instructor::class);
    }

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return HasMany<TheoryAttendance, $this>
     */
    public function attendance(): HasMany
    {
        return $this->hasMany(TheoryAttendance::class);
    }
}
