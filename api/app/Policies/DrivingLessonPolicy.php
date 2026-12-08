<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\DrivingLesson;
use App\Models\User;

class DrivingLessonPolicy
{
    public function view(User $user, DrivingLesson $lesson): bool
    {
        if ($user->school_id !== $lesson->school_id) {
            return false;
        }

        return match ($user->role) {
            Role::Owner, Role::Office => true,
            Role::Instructor => $lesson->instructor_id === $user->instructor?->id,
            Role::Student => $lesson->student->user_id === $user->id,
        };
    }

    public function complete(User $user, DrivingLesson $lesson): bool
    {
        return $user->school_id === $lesson->school_id
            && ($user->isStaff() || ($user->role === Role::Instructor && $lesson->instructor_id === $user->instructor?->id));
    }

    public function cancel(User $user, DrivingLesson $lesson): bool
    {
        return $user->school_id === $lesson->school_id
            && ($user->isStaff() || ($user->role === Role::Student && $lesson->student->user_id === $user->id));
    }

    public function correct(User $user, DrivingLesson $lesson): bool
    {
        return $this->complete($user, $lesson);
    }
}
