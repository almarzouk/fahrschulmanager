<?php

namespace App\Services;

use App\Models\AccountEntry;
use App\Models\Student;

/**
 * Student account ledger. Charges are positive, credits negative, so the
 * balance owed is the plain sum. A negative balance is prepaid credit.
 */
class Ledger
{
    public function balance(Student $student): int
    {
        return (int) AccountEntry::where('student_id', $student->id)->sum('amount_cents');
    }

    /**
     * @param  array<string, mixed>  $attrs
     */
    public function charge(Student $student, int $cents, string $description, array $attrs = []): AccountEntry
    {
        return AccountEntry::create([
            'school_id' => $student->school_id,
            'student_id' => $student->id,
            'type' => 'charge',
            'amount_cents' => $cents,
            'description' => $description,
            'booked_on' => now()->toDateString(),
            'created_by' => auth()->id(),
            'created_at' => now(),
        ] + $attrs);
    }

    /**
     * @param  array<string, mixed>  $attrs
     */
    public function credit(Student $student, string $type, int $cents, string $description, array $attrs = []): AccountEntry
    {
        return AccountEntry::create([
            'school_id' => $student->school_id,
            'student_id' => $student->id,
            'type' => $type,
            'amount_cents' => -abs($cents),
            'description' => $description,
            'booked_on' => now()->toDateString(),
            'created_by' => auth()->id(),
            'created_at' => now(),
        ] + $attrs);
    }

    /**
     * @return array{charged: int, credited: int, balance: int, unbilled: int}
     */
    public function summary(Student $student): array
    {
        $row = AccountEntry::where('student_id', $student->id)
            ->selectRaw('COALESCE(SUM(CASE WHEN amount_cents > 0 THEN amount_cents ELSE 0 END),0) AS charged')
            ->selectRaw('COALESCE(SUM(CASE WHEN amount_cents < 0 THEN -amount_cents ELSE 0 END),0) AS credited')
            ->selectRaw("COALESCE(SUM(CASE WHEN type = 'charge' AND invoice_id IS NULL THEN amount_cents ELSE 0 END),0) AS unbilled")
            ->toBase()->first();

        return [
            'charged' => (int) $row->charged,
            'credited' => (int) $row->credited,
            'balance' => (int) $row->charged - (int) $row->credited,
            'unbilled' => (int) $row->unbilled,
        ];
    }
}
