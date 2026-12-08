<?php

namespace App\Support;

/**
 * Money is handled as integer cents. Prices are stored gross (as shown to
 * consumers, PAngV); net and VAT are derived per line with commercial rounding.
 */
final class Money
{
    /**
     * @return array{net: int, vat: int, gross: int}
     */
    public static function splitGross(int $grossCents, int $vatRateBp): array
    {
        if ($vatRateBp === 0) {
            return ['net' => $grossCents, 'vat' => 0, 'gross' => $grossCents];
        }
        $net = (int) round($grossCents * 10000 / (10000 + $vatRateBp));

        return ['net' => $net, 'vat' => $grossCents - $net, 'gross' => $grossCents];
    }

    public static function percentOf(int $cents, int $percent): int
    {
        return (int) round($cents * $percent / 100);
    }

    public static function format(int $cents): string
    {
        return number_format($cents / 100, 2, ',', '.').' €';
    }
}
