<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\DrivingLesson;
use App\Models\Student;
use App\Models\User;

/**
 * Role + ownership: office sees all students of its school (tenant scope),
 * an instructor only the students they teach, a student only themself.
 */
class StudentPolicy
{
    public function view(User $user, Student $student): bool
    {
        if ($user->school_id !== $student->school_id) {
            return false;
        }

        return match ($user->role) {
            Role::Owner, Role::Office => true,
            Role::Instructor => $this->teaches($user, $student),
            Role::Student => $student->user_id === $user->id,
        };
    }

    public function viewFinance(User $user, Student $student): bool
    {
        return $user->school_id === $student->school_id
            && ($user->isStaff() || ($user->role === Role::Student && $student->user_id === $user->id));
    }

    public function confirmReadiness(User $user, Student $student): bool
    {
        return $user->school_id === $student->school_id
            && ($user->isStaff() || ($user->role === Role::Instructor && $this->teaches($user, $student)));
    }

    public function manage(User $user, Student $student): bool
    {
        return $user->school_id === $student->school_id && $user->isStaff();
    }

    private function teaches(User $user, Student $student): bool
    {
        $instructorId = $user->instructor?->id;
        if (! $instructorId) {
            return false;
        }

        return $student->instructor_id === $instructorId
            || DrivingLesson::where('student_id', $student->id)->where('instructor_id', $instructorId)->exists();
    }
}
