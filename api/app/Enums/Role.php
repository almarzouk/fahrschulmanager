<?php

namespace App\Enums;

enum Role: string
{
    case Owner = 'owner';
    case Office = 'office';
    case Instructor = 'instructor';
    case Student = 'student';

    public function isStaff(): bool
    {
        return in_array($this, [self::Owner, self::Office], true);
    }
}
