<?php

namespace App\Policies;

use App\Enums\Role;
use App\Models\Invoice;
use App\Models\User;

class InvoicePolicy
{
    public function view(User $user, Invoice $invoice): bool
    {
        return $user->school_id === $invoice->school_id
            && ($user->isStaff() || ($user->role === Role::Student && $invoice->student->user_id === $user->id));
    }
}
