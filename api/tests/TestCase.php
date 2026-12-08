<?php

namespace Tests;

use App\Enums\Role;
use App\Models\Instructor;
use App\Models\Student;
use App\Models\User;
use App\Support\Tenant;
use Carbon\CarbonImmutable;
use Database\Seeders\ReferenceDataSeeder;
use Database\Seeders\SchoolSeeder;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Hash;

/**
 * The test database (real MySQL) is built once per run with two small
 * synthetic schools; every test then runs inside a rolled-back transaction.
 */
abstract class TestCase extends BaseTestCase
{
    use DatabaseTransactions;

    public const PASSWORD = 'Test-Private-Passwort-1';

    private static bool $seeded = false;

    /**
     * Seed before the per-test transaction starts (DDL would commit it otherwise).
     */
    protected function setUpTraits()
    {
        $this->seedOnce();

        return parent::setUpTraits();
    }

    protected function setUp(): void
    {
        parent::setUp();
        Tenant::set(null);
    }

    private function seedOnce(): void
    {
        if (! self::$seeded) {
            Artisan::call('migrate:fresh', ['--force' => true]);
            (new ReferenceDataSeeder)->run();
            $hash = Hash::make(self::PASSWORD);
            $base = fn (array $cfg) => $cfg + [
                'legal_name' => $cfg['name'].' GmbH', 'street' => 'Teststraße 1', 'phone' => '0341 1', 'tax_number' => '1/2/3',
                'vat_id' => null, 'iban' => 'DE02120300000000202051', 'color' => '#0f766e', 'email_domain' => $cfg['slug'].'.test',
                'pending_enrollments' => 2, 'student_accounts' => [],
            ];
            (new SchoolSeeder)->build($base([
                'seed' => 1, 'slug' => 'alpha', 'name' => 'Fahrschule Alpha', 'postal_code' => '04109', 'city' => 'Leipzig',
                'email' => 'kontakt@alpha.test', 'branches' => [['Mitte', 'Markt 1', '04109']],
                'staff' => [['owner', 'Olga Owner', 'owner@alpha.test', false], ['office', 'Otto Office', 'office@alpha.test', false], ['office', 'Demo Office', 'demo@alpha.test', true]],
                'instructors' => [['Ida', 'Instructor', 'ida@alpha.test', false, ['B', 'BE', 'B197', 'A', 'A2', 'A1', 'AM'], 0], ['Ivo', 'Instructor', 'ivo@alpha.test', false, ['B', 'BE', 'B197', 'A', 'A2', 'A1', 'AM'], 0]],
                'vehicles' => [['L-A 1', 'VW', 'Golf', 'manual', 'B', 0, 100], ['L-A 2', 'VW', 'Polo', 'automatic', 'B', 0, 100]],
                'students' => 12,
            ]), $hash, $hash);
            (new SchoolSeeder)->build($base([
                'seed' => 2, 'slug' => 'beta', 'name' => 'Fahrschule Beta', 'postal_code' => '01099', 'city' => 'Dresden',
                'email' => 'kontakt@beta.test', 'branches' => [['Neustadt', 'Hauptstraße 1', '01099']],
                'staff' => [['owner', 'Bea Owner', 'owner@beta.test', false]],
                'instructors' => [['Ben', 'Instructor', 'ben@beta.test', false, ['B', 'BE', 'B197', 'A', 'A2', 'A1', 'AM'], 0]],
                'vehicles' => [['DD-B 1', 'Opel', 'Corsa', 'manual', 'B', 0, 100]],
                'students' => 4,
            ]), $hash, $hash);
            self::$seeded = true;
        }
    }

    protected function user(string $email): User
    {
        return User::where('email', $email)->firstOrFail();
    }

    protected function as(string $email): static
    {
        $user = $this->user($email);
        Tenant::set($user->school_id);

        return $this->actingAs($user);
    }

    protected function school(string $slug): int
    {
        return (int) \DB::table('schools')->where('slug', $slug)->value('id');
    }

    /**
     * An active class-B student of the school with a portal account.
     */
    protected function student(string $slug = 'alpha', string $class = 'B'): Student
    {
        return Student::withoutGlobalScopes()->where('school_id', $this->school($slug))
            ->whereIn('status', ['active', 'exam_ready'])->whereNotNull('user_id')
            ->whereHas('licenseClass', fn ($q) => $q->where('code', $class))
            ->orderBy('id')->firstOrFail();
    }

    protected function instructor(string $email): Instructor
    {
        return Instructor::withoutGlobalScopes()->where('user_id', $this->user($email)->id)->firstOrFail();
    }

    protected function studentUser(Student $student): User
    {
        return User::findOrFail($student->user_id);
    }

    /**
     * Next working day (Mon–Fri) at the given time, at least two days ahead.
     */
    protected function nextWorkday(int $hour, int $minute = 0, int $offset = 2): CarbonImmutable
    {
        $d = now()->toImmutable()->addDays($offset);
        while ($d->isWeekend()) {
            $d = $d->addDay();
        }

        return $d->setTime($hour, $minute);
    }

    protected function roleOf(string $email): Role
    {
        return $this->user($email)->role;
    }
}
