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

    protected function casts(): array
    {
        return [
            'license_classes' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    public function availability(): HasMany
    {
        return $this->hasMany(InstructorAvailability::class);
    }

    public function absences(): HasMany
    {
        return $this->hasMany(InstructorAbsence::class);
    }

    public function lessons(): HasMany
    {
        return $this->hasMany(DrivingLesson::class);
    }

    public function students(): HasMany
    {
        return $this->hasMany(Student::class);
    }
}
