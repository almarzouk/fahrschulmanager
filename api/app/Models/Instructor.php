<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Instructor extends Model
{
    use BelongsToSchool;

    protected $table = 'instructors';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'license_classes' => 'array',
        'is_active' => 'boolean',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return HasMany<InstructorAvailability, $this>
     */
    public function availability(): HasMany
    {
        return $this->hasMany(InstructorAvailability::class);
    }

    /**
     * @return HasMany<InstructorAbsence, $this>
     */
    public function absences(): HasMany
    {
        return $this->hasMany(InstructorAbsence::class);
    }

    /**
     * @return HasMany<DrivingLesson, $this>
     */
    public function lessons(): HasMany
    {
        return $this->hasMany(DrivingLesson::class);
    }

    /**
     * @return HasMany<Student, $this>
     */
    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }
}
