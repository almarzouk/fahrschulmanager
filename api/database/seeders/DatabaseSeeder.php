<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use RuntimeException;

/**
 * Synthetic demo data: two invented driving schools. Public demo accounts are
 * read-only (enforced in the backend). Private accounts use SEED_PRIVATE_PASSWORD
 * from the environment, which is never committed.
 */
class DatabaseSeeder extends Seeder
{
    public const DEMO_PASSWORD = 'Demo-Fahrschule-2026';

    public function run(): void
    {
        $private = (string) env('SEED_PRIVATE_PASSWORD', '');
        if (strlen($private) < 12) {
            throw new RuntimeException('SEED_PRIVATE_PASSWORD must be set (at least 12 characters).');
        }
        $demoHash = Hash::make(self::DEMO_PASSWORD);
        $privateHash = Hash::make($private);

        $this->call(ReferenceDataSeeder::class);

        $builder = new SchoolSeeder;
        $builder->build([
            'seed' => 2026,
            'slug' => 'gruenpfeil',
            'name' => 'Fahrschule Grünpfeil',
            'legal_name' => 'Fahrschule Grünpfeil GmbH',
            'street' => 'Karl-Liebknecht-Straße 112',
            'postal_code' => '04275',
            'city' => 'Leipzig',
            'phone' => '0341 555 0100',
            'email' => 'kontakt@gruenpfeil.example',
            'tax_number' => '231/123/45678',
            'vat_id' => 'DE999999999',
            'iban' => 'DE02120300000000202051',
            'color' => '#0f766e',
            'email_domain' => 'mail.example',
            'branches' => [
                ['Südvorstadt', 'Karl-Liebknecht-Straße 112', '04275'],
                ['Gohlis', 'Georg-Schumann-Straße 54', '04155'],
            ],
            'staff' => [
                ['owner', 'Martina Grün', 'inhaber@gruenpfeil.example', false],
                ['office', 'Sven Krause', 'buero@gruenpfeil.example', false],
                ['office', 'Leonie Vogel', 'anmeldung@gruenpfeil.example', false],
                ['owner', 'Demo Inhaberin', 'demo-inhaber@gruenpfeil.example', true],
                ['office', 'Demo Büro', 'demo-buero@gruenpfeil.example', true],
            ],
            'instructors' => [
                ['Jonas', 'Weber', 'demo-fahrlehrer@gruenpfeil.example', true, ['B', 'BE', 'B197'], 0],
                ['Lena', 'Hoffmann', 'fahrlehrer@gruenpfeil.example', false, ['B', 'BE', 'B197'], 0],
                ['Tobias', 'Richter', 't.richter@gruenpfeil.example', false, ['A', 'A2', 'A1', 'AM', 'B'], 0],
                ['Sarah', 'Neumann', 's.neumann@gruenpfeil.example', false, ['B', 'B197'], 1],
                ['Michael', 'Schulz', 'm.schulz@gruenpfeil.example', false, ['B', 'BE'], 1],
                ['Anna', 'Becker', 'a.becker@gruenpfeil.example', false, ['B', 'B197'], 0],
                ['Felix', 'Wagner', 'f.wagner@gruenpfeil.example', false, ['A', 'A2', 'A1', 'AM', 'B'], 1],
                ['Katrin', 'Lehmann', 'k.lehmann@gruenpfeil.example', false, ['B', 'B197', 'BE'], 1],
            ],
            'vehicles' => [
                ['L-GP 101', 'VW', 'Golf', 'manual', 'B', 0, 140],
                ['L-GP 102', 'VW', 'Golf', 'manual', 'B', 1, 21],
                ['L-GP 103', 'Opel', 'Corsa-e', 'automatic', 'B', 0, 300],
                ['L-GP 104', 'Skoda', 'Octavia', 'manual', 'B', 1, 200],
                ['L-GP 210', 'Yamaha', 'MT-07', 'manual', 'A2', 0, 180],
                ['L-GP 211', 'BMW', 'F 900 R', 'manual', 'A', 1, 90],
            ],
            'students' => 112,
            'student_accounts' => [
                ['demo-schueler@gruenpfeil.example', true, 'exam'],
                ['schueler@gruenpfeil.example', false, 'mid'],
            ],
            'pending_enrollments' => 6,
        ], $demoHash, $privateHash);

        // A second, small school: shows that tenants never see each other's data.
        (new SchoolSeeder)->build([
            'seed' => 4711,
            'slug' => 'elbblick',
            'name' => 'Fahrschule Elbblick',
            'legal_name' => 'Fahrschule Elbblick Inh. Paul Fischer e. K.',
            'street' => 'Königsbrücker Straße 30',
            'postal_code' => '01099',
            'city' => 'Dresden',
            'phone' => '0351 555 0200',
            'email' => 'kontakt@elbblick.example',
            'tax_number' => '202/987/65432',
            'vat_id' => null,
            'iban' => 'DE02500105170137075030',
            'color' => '#1d4ed8',
            'email_domain' => 'post.example',
            'branches' => [['Neustadt', 'Königsbrücker Straße 30', '01099']],
            'staff' => [
                ['owner', 'Paul Fischer', 'inhaber@elbblick.example', false],
                ['owner', 'Demo Inhaber Elbblick', 'demo-inhaber@elbblick.example', true],
            ],
            'instructors' => [
                ['Paul', 'Fischer', 'p.fischer@elbblick.example', false, ['B', 'BE', 'B197'], 0],
                ['Julia', 'Wolf', 'j.wolf@elbblick.example', false, ['B', 'A', 'A2', 'A1', 'AM'], 0],
            ],
            'vehicles' => [
                ['DD-EB 11', 'Toyota', 'Yaris', 'manual', 'B', 0, 160],
                ['DD-EB 12', 'Honda', 'CB500F', 'manual', 'A2', 0, 220],
            ],
            'students' => 14,
            'student_accounts' => [],
            'pending_enrollments' => 2,
        ], $demoHash, $privateHash);
    }
}
