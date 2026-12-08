<?php

namespace App\Support;

/**
 * Holds the school (tenant) of the current request. Set by the
 * SetTenant middleware after authentication, and by console commands
 * that work on one school at a time.
 */
final class Tenant
{
    private static ?int $schoolId = null;

    public static function set(?int $schoolId): void
    {
        self::$schoolId = $schoolId;
    }

    public static function id(): ?int
    {
        return self::$schoolId;
    }

    /**
     * Run a callback for one school and restore the previous tenant afterwards.
     *
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T
     */
    public static function run(int $schoolId, callable $callback): mixed
    {
        $previous = self::$schoolId;
        self::$schoolId = $schoolId;
        try {
            return $callback();
        } finally {
            self::$schoolId = $previous;
        }
    }
}
