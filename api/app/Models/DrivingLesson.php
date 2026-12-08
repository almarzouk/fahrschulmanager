<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class DrivingLesson extends Model
{
    use BelongsToSchool;

    protected $table = 'driving_lessons';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'starts_at' => 'datetime',
        'ends_at' => 'datetime',
        'completed_at' => 'datetime',
        'cancelled_at' => 'datetime',
        'locked_at' => 'datetime',
        'reminded_at' => 'datetime',
        'fee_waived' => 'boolean',
    ];

    /**
     * @return BelongsTo<Student, $this>
     */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }

    /**
     * @return BelongsTo<Instructor, $this>
     */
    public function instructor(): BelongsTo
    {
        return $this->belongsTo(Instructor::class);
    }

    /**
     * @return BelongsTo<Vehicle, $this>
     */
    public function vehicle(): BelongsTo
    {
        return $this->belongsTo(Vehicle::class);
    }

    /**
     * @return BelongsTo<LessonType, $this>
     */
    public function lessonType(): BelongsTo
    {
        return $this->belongsTo(LessonType::class);
    }

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return HasOne<LessonSignature, $this>
     */
    public function signature(): HasOne
    {
        return $this->hasOne(LessonSignature::class);
    }

    /**
     * @return HasMany<SkillRating, $this>
     */
    public function ratings(): HasMany
    {
        return $this->hasMany(SkillRating::class);
    }

    /**
     * @return HasMany<LessonCorrection, $this>
     */
    public function corrections(): HasMany
    {
        return $this->hasMany(LessonCorrection::class);
    }
}
