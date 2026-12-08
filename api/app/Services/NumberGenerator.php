<?php

namespace App\Services;

use App\Models\NumberSequence;
use Illuminate\Support\Facades\DB;

/**
 * Gapless, per-school number ranges (GoBD for invoices). The row is locked
 * so two parallel requests can never get the same number.
 */
class NumberGenerator
{
    private const FORMATS = [
        'invoice' => 'RE-%d-%05d',
        'contract' => 'AV-%d-%04d',
        'student' => 'FS-%d-%04d',
    ];

    public function next(int $schoolId, string $type, ?int $year = null): string
    {
        $year ??= (int) now()->format('Y');

        return DB::transaction(function () use ($schoolId, $type, $year) {
            $seq = NumberSequence::withoutGlobalScopes()
                ->where(['school_id' => $schoolId, 'type' => $type, 'year' => $year])
                ->lockForUpdate()
                ->first();
            if (! $seq) {
                NumberSequence::withoutGlobalScopes()->insertOrIgnore([
                    'school_id' => $schoolId, 'type' => $type, 'year' => $year, 'last_number' => 0,
                ]);
                $seq = NumberSequence::withoutGlobalScopes()
                    ->where(['school_id' => $schoolId, 'type' => $type, 'year' => $year])
                    ->lockForUpdate()
                    ->firstOrFail();
            }
            $seq->increment('last_number');

            return sprintf(self::FORMATS[$type], $year, $seq->last_number);
        });
    }
}
