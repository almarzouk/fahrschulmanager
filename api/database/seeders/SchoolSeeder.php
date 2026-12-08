<?php

namespace Database\Seeders;

use App\Actions\Finance\CreateInvoice;
use App\Actions\Finance\RecordPayment;
use App\Models\Student;
use App\Services\Dunning;
use App\Support\Tenant;
use Carbon\Carbon;
use Carbon\CarbonImmutable;
use Faker\Factory as Faker;
use Faker\Generator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Builds one synthetic driving school with a realistic history relative to
 * today: students in every stage, signed lessons, theory classes, exams,
 * invoices with payments and reminders, and a full calendar for two weeks.
 * All names and addresses are invented (Faker, fixed seed).
 */
class SchoolSeeder
{
    private Generator $faker;

    private CarbonImmutable $now;

    /** @var array<string, int> */
    private array $classIds;

    /** @var array<string, int> */
    private array $typeIds;

    /** @var array<string, true> */
    private array $busy = [];

    private int $schoolId;

    private string $city = 'Leipzig';

    private string $plz = '04';

    /** @var list<array<string, mixed>> */
    private array $instructors = [];

    /** @var array<int, list<array{int, string, string}>> */
    private array $availability = [];

    private const PRICES = [
        'car' => ['base_fee' => 39900, 'practice' => 6500, 'overland' => 8500, 'highway' => 8500, 'night' => 8500, 'exam_prep' => 7000, 'theory_exam' => 9900, 'practical_exam' => 24900, 'learning_material' => 8900],
        'bike' => ['base_fee' => 44900, 'practice' => 7500, 'overland' => 9500, 'highway' => 9500, 'night' => 9500, 'exam_prep' => 8000, 'theory_exam' => 9900, 'practical_exam' => 27900, 'learning_material' => 8900],
        'moped' => ['base_fee' => 24900, 'practice' => 5500, 'overland' => 5500, 'highway' => 5500, 'night' => 5500, 'exam_prep' => 5500, 'theory_exam' => 9900, 'practical_exam' => 17900, 'learning_material' => 6900],
    ];

    private const PRICE_LABELS = [
        'base_fee' => ['Grundbetrag (Verwaltung, Theorieunterricht)', 'Base fee (administration, theory classes)'],
        'practice' => ['Übungsfahrt (45 Min.)', 'Practice lesson (45 min)'],
        'overland' => ['Überlandfahrt (45 Min.)', 'Country road drive (45 min)'],
        'highway' => ['Autobahnfahrt (45 Min.)', 'Motorway drive (45 min)'],
        'night' => ['Fahrt bei Dunkelheit (45 Min.)', 'Night drive (45 min)'],
        'exam_prep' => ['Prüfungsvorbereitung (45 Min.)', 'Exam preparation (45 min)'],
        'theory_exam' => ['Vorstellung zur theoretischen Prüfung', 'Theory exam presentation'],
        'practical_exam' => ['Vorstellung zur praktischen Prüfung', 'Practical exam presentation'],
        'learning_material' => ['Lernmaterial und Lern-App', 'Learning material and app'],
    ];

    /**
     * @param  array<string, mixed>  $cfg
     * @return array<string, mixed> ids of seeded demo/private records
     */
    public function build(array $cfg, string $demoHash, string $privateHash): array
    {
        $this->faker = Faker::create('de_DE');
        $this->faker->seed($cfg['seed']);
        mt_srand($cfg['seed']);
        $this->now = CarbonImmutable::now();
        $this->classIds = DB::table('license_classes')->pluck('id', 'code')->all();
        $this->typeIds = DB::table('lesson_types')->pluck('id', 'code')->all();
        $this->busy = [];
        $this->instructors = [];
        $this->availability = [];
        $this->city = $cfg['city'];
        $this->plz = substr($cfg['postal_code'], 0, 2);

        $this->schoolId = DB::table('schools')->insertGetId([
            'slug' => $cfg['slug'], 'name' => $cfg['name'], 'legal_name' => $cfg['legal_name'],
            'street' => $cfg['street'], 'postal_code' => $cfg['postal_code'], 'city' => $cfg['city'],
            'phone' => $cfg['phone'], 'email' => $cfg['email'], 'tax_number' => $cfg['tax_number'],
            'vat_id' => $cfg['vat_id'], 'iban' => $cfg['iban'], 'bic' => 'TESTDEFFXXX',
            'primary_color' => $cfg['color'], 'created_at' => $this->now->subYear(), 'updated_at' => $this->now,
        ]);

        return Tenant::run($this->schoolId, function () use ($cfg, $demoHash, $privateHash) {
            return $this->seedSchool($cfg, $demoHash, $privateHash);
        });
    }

    /**
     * @param  array<string, mixed>  $cfg
     * @return array<string, mixed>
     */
    private function seedSchool(array $cfg, string $demoHash, string $privateHash): array
    {
        $ts = ['created_at' => $this->now->subYear(), 'updated_at' => $this->now];
        $branchIds = [];
        foreach ($cfg['branches'] as $b) {
            $branchIds[] = DB::table('branches')->insertGetId(['school_id' => $this->schoolId, 'name' => $b[0], 'street' => $b[1],
                'postal_code' => $b[2], 'city' => $cfg['city'], 'phone' => $cfg['phone'], 'is_active' => true] + $ts);
        }
        DB::table('booking_rules')->insert(['school_id' => $this->schoolId, 'cancel_deadline_hours' => 24, 'late_cancel_fee_percent' => 100,
            'max_open_bookings' => 3, 'booking_horizon_days' => 28, 'min_lead_hours' => 12, 'slot_minutes' => 45] + $ts);

        $this->seedPriceLists();

        // Staff accounts.
        $accounts = [];
        foreach ($cfg['staff'] as [$role, $name, $email, $demo]) {
            $accounts[$email] = DB::table('users')->insertGetId([
                'school_id' => $this->schoolId, 'name' => $name, 'email' => $email, 'role' => $role, 'is_demo' => $demo,
                'password' => $demo ? $demoHash : $privateHash, 'locale' => 'de', 'email_verified_at' => $this->now,
            ] + $ts);
        }

        // Instructors.
        $colors = ['#0f766e', '#1d4ed8', '#b45309', '#7c3aed', '#be123c', '#047857', '#0369a1', '#a16207', '#4338ca', '#9d174d'];
        foreach ($cfg['instructors'] as $i => [$first, $last, $email, $demo, $classes, $branchIdx]) {
            $userId = DB::table('users')->insertGetId([
                'school_id' => $this->schoolId, 'name' => "$first $last", 'email' => $email, 'role' => 'instructor', 'is_demo' => $demo,
                'password' => $demo ? $demoHash : $privateHash, 'locale' => 'de', 'ical_token' => Str::random(48), 'email_verified_at' => $this->now,
            ] + $ts);
            $id = DB::table('instructors')->insertGetId([
                'school_id' => $this->schoolId, 'branch_id' => $branchIds[$branchIdx], 'user_id' => $userId,
                'first_name' => $first, 'last_name' => $last, 'phone' => '0341 '.mt_rand(100000, 999999),
                'license_classes' => json_encode($classes), 'daily_max_minutes' => 495, 'color' => $colors[$i % count($colors)], 'is_active' => true,
            ] + $ts);
            $this->instructors[] = ['id' => $id, 'branch_id' => $branchIds[$branchIdx], 'classes' => $classes, 'user_id' => $userId, 'email' => $email];
            $windows = [[1, '08:00', '12:30'], [1, '13:30', '18:00'], [2, '08:00', '12:30'], [2, '13:30', '18:00'], [3, '08:00', '12:30'], [3, '13:30', '18:00'],
                [4, '08:00', '12:30'], [4, '13:30', '18:00'], [5, '08:00', '12:30'], [5, '13:30', '16:15']];
            if ($i % 3 === 0) {
                $windows[] = [6, '09:00', '12:45'];
            }
            if ($i % 4 === 1) { // some start later and work evenings (night drives in winter)
                $windows = array_map(fn ($w) => $w[1] === '08:00' ? [$w[0], '10:15', '13:15'] : [$w[0], '14:00', '19:15'], $windows);
            }
            foreach ($windows as [$wd, $from, $to]) {
                DB::table('instructor_availability')->insert(['instructor_id' => $id, 'weekday' => $wd, 'starts_at' => $from, 'ends_at' => $to]);
            }
            $this->availability[$id] = $windows;
        }

        // Absences: one vacation in the coming weeks, one past sick day.
        $vacation = $this->instructors[min(2, count($this->instructors) - 1)];
        DB::table('instructor_absences')->insert(['instructor_id' => $vacation['id'], 'starts_on' => $this->now->addDays(9)->toDateString(),
            'ends_on' => $this->now->addDays(12)->toDateString(), 'reason' => 'vacation', 'note' => 'Urlaub'] + $ts);
        DB::table('instructor_absences')->insert(['instructor_id' => $this->instructors[0]['id'], 'starts_on' => $this->now->subDays(23)->toDateString(),
            'ends_on' => $this->now->subDays(23)->toDateString(), 'reason' => 'sick', 'note' => null] + $ts);
        $absent = [$vacation['id'] => [$this->now->addDays(9)->startOfDay(), $this->now->addDays(12)->endOfDay()],
            $this->instructors[0]['id'] => [$this->now->subDays(23)->startOfDay(), $this->now->subDays(23)->endOfDay()]];

        // Vehicles.
        $vehicleIds = [];
        foreach ($cfg['vehicles'] as [$plate, $make, $model, $trans, $class, $branchIdx, $huDays]) {
            $vehicleIds[] = ['id' => DB::table('vehicles')->insertGetId([
                'school_id' => $this->schoolId, 'branch_id' => $branchIds[$branchIdx], 'plate' => $plate, 'make' => $make, 'model' => $model,
                'transmission' => $trans, 'license_class' => $class, 'hu_due_on' => $this->now->addDays($huDays)->toDateString(),
                'mileage_km' => mt_rand(18000, 96000), 'is_active' => true,
            ] + $ts), 'branch_id' => $branchIds[$branchIdx], 'class' => $class, 'transmission' => $trans];
        }
        if ($vehicleIds) {
            DB::table('vehicle_bookings')->insert([
                ['school_id' => $this->schoolId, 'vehicle_id' => $vehicleIds[0]['id'], 'starts_at' => $this->now->subDays(40)->setTime(8, 0), 'ends_at' => $this->now->subDays(40)->setTime(12, 0),
                    'kind' => 'maintenance', 'note' => 'Inspektion und Ölwechsel', 'cost_cents' => 38950] + $ts,
                ['school_id' => $this->schoolId, 'vehicle_id' => $vehicleIds[count($vehicleIds) - 1]['id'], 'starts_at' => $this->now->addDays(6)->setTime(7, 30), 'ends_at' => $this->now->addDays(6)->setTime(10, 0),
                    'kind' => 'hu', 'note' => 'Hauptuntersuchung', 'cost_cents' => 14900] + $ts,
            ]);
        }

        // Theory classes: Tuesday and Thursday evenings per branch, topics rotating.
        $sessions = $this->seedTheorySessions($branchIds);

        // Students.
        $students = [];
        for ($n = 1; $n <= $cfg['students']; $n++) {
            $students[] = $this->seedStudent($n, $branchIds, $privateHash, $cfg['email_domain']);
        }

        // Link demo and private student accounts to existing students with rich history.
        $result = ['school_id' => $this->schoolId];
        foreach ($cfg['student_accounts'] as [$email, $demo, $stage]) {
            $pick = collect($students)->first(fn ($s) => $s['stage'] === $stage && ! isset($s['linked']) && in_array($s['class'], ['B', 'B197'], true));
            $students[array_search($pick, $students, true)]['linked'] = true;
            DB::table('users')->where('id', $pick['user_id'])->update(['email' => $email, 'is_demo' => $demo, 'password' => $demo ? $demoHash : $privateHash]);
            DB::table('students')->where('id', $pick['id'])->update(['email' => $email]);
            $result[$email] = $pick['id'];
        }

        // Keep the number ranges in step with the seeded numbers.
        foreach (collect($students)->groupBy(fn ($s) => $s['start']->year) as $year => $group) {
            foreach (['student', 'contract'] as $type) {
                DB::table('number_sequences')->insert(['school_id' => $this->schoolId, 'type' => $type, 'year' => $year, 'last_number' => count($students)]);
            }
        }

        foreach ($students as &$s) {
            $this->seedHistory($s, $vehicleIds, $absent);
        }
        unset($s);
        $this->seedAttendance($students, $sessions);
        $this->seedExams($students);
        $this->seedFuture($students, $vehicleIds, $absent);
        $this->seedFinance($students);
        $this->seedEnrollments($branchIds, $cfg['pending_enrollments'], $cfg['email_domain']);
        $this->seedMessages($students, $accounts);

        return $result;
    }

    private function seedPriceLists(): void
    {
        $groups = ['B' => 'car', 'B197' => 'car', 'BE' => 'car', 'A' => 'bike', 'A2' => 'bike', 'A1' => 'bike', 'AM' => 'moped'];
        foreach ($groups as $code => $group) {
            foreach ([[$this->now->subYear()->startOfYear(), 0.94, 'Preisliste '.$this->now->subYear()->year], [$this->now->startOfYear(), 1.0, 'Preisliste '.$this->now->year]] as [$from, $factor, $name]) {
                $listId = DB::table('price_lists')->insertGetId(['school_id' => $this->schoolId, 'license_class_id' => $this->classIds[$code],
                    'name' => "$name Klasse $code", 'valid_from' => $from->toDateString(), 'is_published' => true, 'created_at' => $from, 'updated_at' => $from]);
                foreach (self::PRICES[$group] as $key => $cents) {
                    if ($code === 'BE' && $key === 'night') {
                        $cents = 9500;
                    }
                    DB::table('price_items')->insert(['price_list_id' => $listId, 'key' => $key, 'label_de' => self::PRICE_LABELS[$key][0],
                        'label_en' => self::PRICE_LABELS[$key][1], 'amount_cents' => (int) (round($cents * $factor / 100) * 100), 'vat_rate_bp' => 1900]);
                }
            }
        }
    }

    /**
     * @param  list<int>  $branchIds
     * @return list<array<string, mixed>>
     */
    private function seedTheorySessions(array $branchIds): array
    {
        $topics = DB::table('theory_topics')->where(fn ($q) => $q->where('kind', 'basic')->orWhereIn('license_class', ['B', 'A']))->orderBy('kind')->orderBy('number')->get()->values();
        $basic = $topics->where('kind', 'basic')->values();
        $classB = $topics->where('license_class', 'B')->values();
        $classA = $topics->where('license_class', 'A')->values();
        $cycle = [...$basic->all(), ...$classB->all()];
        $sessions = [];
        foreach ($branchIds as $bIdx => $branchId) {
            $teachers = array_values(array_filter($this->instructors, fn ($i) => $i['branch_id'] === $branchId));
            if (! $teachers) {
                $teachers = $this->instructors;
            }
            $k = $bIdx * 5;
            for ($day = $this->now->subMonths(9)->startOfWeek(); $day->lte($this->now->addWeeks(3)); $day = $day->addDay()) {
                if (! in_array($day->isoWeekday(), [2, 4], true)) {
                    continue;
                }
                $topic = $cycle[$k % count($cycle)];
                $k++;
                $start = $day->setTime(18, 30);
                $teacher = $teachers[$k % count($teachers)];
                $sessions[] = ['id' => DB::table('theory_sessions')->insertGetId([
                    'school_id' => $this->schoolId, 'branch_id' => $branchId, 'theory_topic_id' => $topic->id, 'instructor_id' => $teacher['id'],
                    'starts_at' => $start, 'duration_minutes' => 90, 'capacity' => 24, 'created_at' => $start->subWeeks(2), 'updated_at' => $start,
                ]), 'branch_id' => $branchId, 'topic_id' => $topic->id, 'kind' => $topic->kind, 'class' => $topic->license_class, 'starts_at' => $start];
                $this->busy['i'.$teacher['id'].'|'.$start->format('Y-m-d H:i')] = true;
                // Motorcycle class topics on Mondays, every second week.
                if ($day->isoWeekday() === 2 && $k % 2 === 0) {
                    $topicA = $classA[intdiv($k, 2) % $classA->count()];
                    $startA = $day->subDay()->setTime(18, 30);
                    $sessions[] = ['id' => DB::table('theory_sessions')->insertGetId([
                        'school_id' => $this->schoolId, 'branch_id' => $branchId, 'theory_topic_id' => $topicA->id, 'instructor_id' => $teacher['id'],
                        'starts_at' => $startA, 'duration_minutes' => 90, 'capacity' => 16, 'created_at' => $startA->subWeeks(2), 'updated_at' => $startA,
                    ]), 'branch_id' => $branchId, 'topic_id' => $topicA->id, 'kind' => 'class', 'class' => 'A', 'starts_at' => $startA];
                }
            }
        }

        return $sessions;
    }

    /**
     * @param  list<int>  $branchIds
     * @return array<string, mixed>
     */
    private function seedStudent(int $n, array $branchIds, string $privateHash, string $domain): array
    {
        $f = $this->faker;
        $roll = mt_rand(1, 100);
        $class = match (true) {
            $roll <= 68 => 'B', $roll <= 76 => 'B197', $roll <= 84 => 'A2', $roll <= 88 => 'A', $roll <= 93 => 'A1', $roll <= 97 => 'BE', default => 'AM',
        };
        $roll = mt_rand(1, 100);
        $stage = match (true) {
            $roll <= 12 => 'new', $roll <= 32 => 'early', $roll <= 57 => 'mid', $roll <= 74 => 'exam', $roll <= 93 => 'passed', $roll <= 97 => 'paused', default => 'cancelled',
        };
        [$minDays, $maxDays] = match ($stage) {
            'new' => [3, 20], 'early' => [21, 60], 'mid' => [55, 120], 'exam' => [100, 190], 'passed' => [160, 270], default => [60, 200],
        };
        $start = $this->now->subDays(mt_rand($minDays, $maxDays))->setTime(mt_rand(9, 17), mt_rand(0, 59));
        $minAge = ['B' => 17, 'B197' => 17, 'BE' => 18, 'A' => 24, 'A2' => 18, 'A1' => 16, 'AM' => 15][$class];
        $age = $minAge + (mt_rand(1, 100) <= 55 ? 0 : mt_rand(1, 14));
        $birth = $start->subYears($age)->subDays(mt_rand(30, 330));
        $male = mt_rand(0, 1) === 1;
        $first = $male ? $f->firstNameMale() : $f->firstNameFemale();
        $last = $f->lastName();
        $email = Str::slug($first.'.'.$last, '.').$n.'@'.$domain;
        $branchId = $branchIds[$n % count($branchIds)];
        $qualified = array_values(array_filter($this->instructors, fn ($i) => in_array($class, $i['classes'], true) && $i['branch_id'] === $branchId));
        if (! $qualified) {
            $qualified = array_values(array_filter($this->instructors, fn ($i) => in_array($class, $i['classes'], true)));
        }
        $instructor = $qualified[mt_rand(0, count($qualified) - 1)];
        $finished = $stage === 'passed' ? $start->addDays(mt_rand(120, max(121, $start->diffInDays($this->now) - 5))) : null;
        if ($finished && $finished->gt($this->now->subDays(3))) {
            $finished = $this->now->subDays(mt_rand(3, 20));
        }
        $status = match ($stage) {
            'passed' => 'passed', 'paused' => 'paused', 'cancelled' => 'cancelled', 'exam' => 'active', default => 'active'
        };

        $userId = DB::table('users')->insertGetId([
            'school_id' => $this->schoolId, 'name' => "$first $last", 'email' => $email, 'role' => 'student', 'is_demo' => false,
            'password' => $privateHash, 'locale' => 'de', 'ical_token' => Str::random(48), 'email_verified_at' => $start,
            'is_active' => ! in_array($stage, ['cancelled'], true), 'created_at' => $start, 'updated_at' => $start,
        ]);
        $number = sprintf('FS-%d-%04d', $start->year, $n);
        $id = DB::table('students')->insertGetId([
            'school_id' => $this->schoolId, 'branch_id' => $branchId, 'user_id' => $userId, 'license_class_id' => $this->classIds[$class],
            'instructor_id' => $instructor['id'], 'number' => $number, 'status' => $status,
            'first_name' => $first, 'last_name' => $last, 'birth_date' => $birth->toDateString(), 'email' => $email,
            'phone' => '01'.mt_rand(51, 79).' '.mt_rand(1000000, 9999999), 'street' => $f->streetName().' '.mt_rand(1, 140),
            'postal_code' => $this->plz.mt_rand(103, 357), 'city' => $this->city, 'transmission' => $class === 'B197' ? 'automatic' : (mt_rand(1, 10) === 1 ? 'automatic' : 'manual'),
            'training_finished_at' => $finished, 'created_at' => $start, 'updated_at' => $start,
        ]);
        $isMinor = $birth->age < 18;
        if ($birth->diffInYears($start) < 18 || $isMinor) {
            DB::table('guardians')->insert(['student_id' => $id, 'name' => $f->firstName().' '.$last, 'email' => 'eltern.'.Str::slug($last).$n.'@'.$domain,
                'phone' => '0341 '.mt_rand(100000, 999999), 'consent_given_at' => $start->addDays(2), 'created_at' => $start, 'updated_at' => $start]);
        }
        $docsReady = in_array($stage, ['mid', 'exam', 'passed'], true) || ($stage === 'early' && mt_rand(0, 1));
        foreach (['eye_test', 'first_aid', 'photo', 'id_card'] as $type) {
            $state = $docsReady ? 'verified' : (mt_rand(1, 3) === 1 ? 'received' : 'missing');
            DB::table('student_documents')->insert(['student_id' => $id, 'type' => $type, 'status' => $state,
                'received_on' => $state === 'missing' ? null : $start->addDays(mt_rand(1, 20))->min($this->now)->toDateString(),
                'valid_until' => $type === 'eye_test' && $state !== 'missing' ? $start->addYears(2)->toDateString() : null,
                'created_at' => $start, 'updated_at' => $start]);
        }
        $authority = match ($stage) {
            'new' => 'not_submitted', 'early' => mt_rand(0, 1) ? 'submitted' : 'not_submitted', default => 'approved'
        };
        DB::table('authority_applications')->insert(['student_id' => $id, 'status' => $authority,
            'submitted_on' => $authority !== 'not_submitted' ? $start->addDays(10)->min($this->now)->toDateString() : null,
            'approved_on' => $authority === 'approved' ? $start->addDays(38)->min($this->now)->toDateString() : null,
            'authority' => $authority !== 'not_submitted' ? 'Fahrerlaubnisbehörde Stadt '.$this->city : null,
            'reference' => $authority === 'approved' ? 'FE-'.mt_rand(100000, 999999) : null, 'created_at' => $start, 'updated_at' => $start]);
        $priceList = DB::table('price_lists')->where('school_id', $this->schoolId)->where('license_class_id', $this->classIds[$class])
            ->whereDate('valid_from', '<=', $start)->orderByDesc('valid_from')->first();
        $contractId = DB::table('training_contracts')->insertGetId(['school_id' => $this->schoolId, 'student_id' => $id, 'price_list_id' => $priceList?->id,
            'number' => sprintf('AV-%d-%04d', $start->year, $n), 'status' => $stage === 'new' && mt_rand(0, 1) ? 'draft' : 'active',
            'signed_at' => $start->addDay(), 'activated_at' => $start->addDay(), 'created_at' => $start, 'updated_at' => $start]);
        $contract = DB::table('training_contracts')->find($contractId);
        if ($contract->status === 'active') {
            $this->charge($id, 'base_fee', $class, $start->addDay(), 'contract', $contractId);
            $this->charge($id, 'learning_material', $class, $start->addDay(), 'contract', $contractId);
        }

        return ['id' => $id, 'user_id' => $userId, 'class' => $class, 'stage' => $stage, 'start' => $start, 'finished' => $finished,
            'branch_id' => $branchId, 'instructor' => $instructor, 'transmission' => $class === 'B197' ? 'automatic' : 'manual', 'lessons' => 0,
            'special' => ['overland' => 0, 'highway' => 0, 'night' => 0]];
    }

    /**
     * Past lessons with ratings and signatures.
     *
     * @param  array<string, mixed>  $s
     * @param  list<array<string, mixed>>  $vehicles
     * @param  array<int, array{CarbonImmutable, CarbonImmutable}>  $absent
     */
    private function seedHistory(array &$s, array $vehicles, array $absent): void
    {
        $count = match ($s['stage']) {
            'new' => mt_rand(0, 1), 'early' => mt_rand(3, 8), 'mid' => mt_rand(9, 18), 'exam' => mt_rand(22, 32),
            'passed' => mt_rand(26, 38), 'paused' => mt_rand(4, 10), default => mt_rand(1, 5)
        };
        $needsSpecial = in_array($s['class'], ['B', 'B197', 'A', 'A2', 'A1', 'BE'], true);
        $specialPlan = [];
        if ($needsSpecial) {
            $full = $s['class'] === 'BE' ? ['overland' => 3, 'highway' => 1, 'night' => 1] : ['overland' => 5, 'highway' => 4, 'night' => 3];
            $s['ready'] = in_array($s['stage'], ['passed'], true) || ($s['stage'] === 'exam' && mt_rand(1, 100) <= 60);
            foreach ($full as $k => $v) {
                $specialPlan[$k] = $s['ready'] ? $v : match ($s['stage']) {
                    'exam' => mt_rand(1, $v), 'mid' => mt_rand(0, intdiv($v, 2)), default => 0
                };
            }
        }
        $end = ($s['finished'] ?? $this->now)->subDay();
        $from = $s['start']->addDays(7);
        if ($from->gte($end)) {
            return;
        }
        $types = [];
        foreach ($specialPlan as $k => $v) {
            $types = array_merge($types, array_fill(0, $v, $k));
        }
        $practice = max(0, $count - count($types));
        $types = array_merge(array_fill(0, $practice, 'practice'), $types);
        // Special drives come later in the training; exam prep at the very end.
        if (in_array($s['stage'], ['exam', 'passed'], true)) {
            $types[] = 'exam_prep';
            $types[] = 'exam_prep';
        }
        $total = count($types);
        $span = max(1, $from->diffInDays($end));
        $skills = DB::table('skills')->orderBy('sort')->pluck('id')->all();
        $fleet = collect($vehicles)->filter(fn ($v) => $v['class'] === $this->vehicleClass($s['class']))
            ->sortBy(fn ($v) => ($v['branch_id'] === $s['instructor']['branch_id'] ? 0 : 2) + ($v['transmission'] === $s['transmission'] ? 0 : 1))->values();

        foreach ($types as $idx => $type) {
            $day = $from->addDays((int) round($span * ($idx + 0.5) / max(1, $total)) + mt_rand(-2, 2))->min($end)->max($from);
            $slot = $this->findSlot($s['instructor']['id'], $s['id'], $day, $absent, $type === 'night');
            if (! $slot) {
                continue;
            }
            $lessonStatus = mt_rand(1, 100) <= 4 ? 'cancelled' : (mt_rand(1, 100) <= 2 ? 'late_cancelled' : 'completed');
            $vehicle = $fleet->first(fn ($v) => $this->vehicleFree($v['id'], $slot));
            if ($vehicle && $lessonStatus === 'completed') {
                $this->occupyVehicle($vehicle['id'], $slot);
            }
            $lessonId = $this->insertLesson($s, $type, $slot, $lessonStatus, $vehicle['id'] ?? null);
            if ($lessonStatus === 'completed') {
                $progress = ($idx + 1) / max(1, $total);
                $chosen = array_rand(array_flip($skills), mt_rand(3, 5));
                foreach ((array) $chosen as $skillId) {
                    DB::table('skill_ratings')->insert(['driving_lesson_id' => $lessonId, 'student_id' => $s['id'], 'skill_id' => $skillId,
                        'rating' => max(1, min(5, (int) round(1 + 4 * $progress + mt_rand(-1, 1) * 0.6))), 'created_at' => $slot]);
                }
                DB::table('lesson_signatures')->insert(['driving_lesson_id' => $lessonId, 'signer_name' => DB::table('students')->where('id', $s['id'])->value('first_name').' '.DB::table('students')->where('id', $s['id'])->value('last_name'),
                    'signature_svg' => $this->signatureSvg(), 'content_hash' => hash('sha256', 'seed-'.$lessonId), 'signed_at' => $slot->addMinutes(45)]);
                $this->charge($s['id'], $type, $s['class'], $slot, 'lesson', $lessonId);
                $s['lessons']++;
                if (isset($s['special'][$type])) {
                    $s['special'][$type]++;
                }
            } elseif ($lessonStatus === 'late_cancelled') {
                $this->charge($s['id'], $type, $s['class'], $slot, 'lesson_late_cancel', $lessonId, 'Ausfallgebühr für kurzfristige Absage, Termin '.$slot->format('d.m.Y H:i'));
            }
        }
    }

    /** Vehicles are tracked on a 15-minute grid, because instructors' slot grids are offset. */
    private function vehicleFree(int $vehicleId, CarbonImmutable $t): bool
    {
        foreach ([0, 15, 30] as $m) {
            if (isset($this->busy['v'.$vehicleId.'|'.$t->addMinutes($m)->format('Y-m-d H:i')])) {
                return false;
            }
        }

        return true;
    }

    private function occupyVehicle(int $vehicleId, CarbonImmutable $t): void
    {
        foreach ([0, 15, 30] as $m) {
            $this->busy['v'.$vehicleId.'|'.$t->addMinutes($m)->format('Y-m-d H:i')] = true;
        }
    }

    private function vehicleClass(string $class): string
    {
        return in_array($class, ['B', 'BE', 'B197'], true) ? 'B' : $class;
    }

    /**
     * @param  array<int, array{CarbonImmutable, CarbonImmutable}>  $absent
     */
    private function findSlot(int $instructorId, int $studentId, CarbonImmutable $day, array $absent, bool $late = false): ?CarbonImmutable
    {
        for ($try = 0; $try < 14; $try++) {
            $d = $day->addDays($try % 2 === 0 ? intdiv($try, 2) : -intdiv($try + 1, 2));
            if (isset($absent[$instructorId]) && $d->between($absent[$instructorId][0], $absent[$instructorId][1])) {
                continue;
            }
            $windows = array_values(array_filter($this->availability[$instructorId], fn ($w) => $w[0] === $d->isoWeekday()));
            if (! $windows || isset($this->busy['s'.$studentId.'|'.$d->toDateString()])) {
                continue;
            }
            $candidates = [];
            foreach ($windows as [, $from, $to]) {
                for ($t = $d->setTimeFromTimeString($from); $t->addMinutes(45)->lte($d->setTimeFromTimeString($to)); $t = $t->addMinutes(45)) {
                    $candidates[] = $t;
                }
            }
            if ($late) {
                $candidates = array_reverse($candidates);
            } else {
                shuffle($candidates);
            }
            foreach ($candidates as $t) {
                $key = 'i'.$instructorId.'|'.$t->format('Y-m-d H:i');
                if (! isset($this->busy[$key]) && ! $this->theoryClash($instructorId, $t)) {
                    $this->busy[$key] = true;
                    $this->busy['s'.$studentId.'|'.$d->toDateString()] = true;

                    return $t;
                }
            }
        }

        return null;
    }

    private function theoryClash(int $instructorId, CarbonImmutable $t): bool
    {
        // Theory classes start 18:30; lessons are only generated inside working hours ending by 19:15.
        return $t->format('H:i') >= '17:45' && isset($this->busy['i'.$instructorId.'|'.$t->format('Y-m-d').' 18:30']);
    }

    /**
     * @param  array<string, mixed>  $s
     */
    private function insertLesson(array $s, string $type, CarbonImmutable $start, string $status, ?int $vehicleId, string $via = 'office'): int
    {
        $end = $start->addMinutes(45);

        return DB::table('driving_lessons')->insertGetId([
            'school_id' => $this->schoolId, 'branch_id' => $s['instructor']['branch_id'], 'student_id' => $s['id'], 'instructor_id' => $s['instructor']['id'],
            'vehicle_id' => $vehicleId, 'lesson_type_id' => $this->typeIds[$type], 'starts_at' => $start, 'ends_at' => $end, 'minutes' => 45,
            'status' => $status, 'booked_via' => $via,
            'instructor_notes' => $status === 'completed' ? $this->note($type) : null,
            'start_km' => null, 'end_km' => null,
            'completed_at' => $status === 'completed' ? $end : null, 'locked_at' => $status === 'completed' ? $end : null,
            'cancelled_at' => in_array($status, ['cancelled', 'late_cancelled'], true) ? $start->subHours($status === 'late_cancelled' ? 3 : 50) : null,
            'cancel_reason' => in_array($status, ['cancelled', 'late_cancelled'], true) ? ($status === 'late_cancelled' ? 'Krank gemeldet' : 'Termin verschoben') : null,
            'created_at' => $start->subDays(mt_rand(2, 14)), 'updated_at' => $end,
        ]);
    }

    private function note(string $type): string
    {
        $notes = [
            'practice' => ['Anfahren am Berg sicher, Schulterblick beim Abbiegen noch vergessen.', 'Kreisverkehr gut, Geschwindigkeit in der 30-Zone beachten.', 'Spurwechsel ruhig und sauber, Abstand halten üben.', 'Einparken längs zweimal geübt, beim zweiten Mal gut.', 'Rechts vor links an zwei Stellen übersehen, nächste Stunde wiederholen.', 'Sicher in der Innenstadt, Fußgängerüberwege vorbildlich.'],
            'overland' => ['Kurven vorausschauend angefahren, Überholen auf der B2 geübt.', 'Gute Geschwindigkeitsanpassung auf Landstraßen, Wildwechsel besprochen.'],
            'highway' => ['Auffahren auf die A14 souverän, Spurwechsel mit Blinker und Schulterblick.', 'Richtgeschwindigkeit eingehalten, Ausfädeln früher vorbereiten.'],
            'night' => ['Fernlicht richtig eingesetzt, Blendung durch Gegenverkehr besprochen.', 'Nachtfahrt ruhig, Geschwindigkeit an Sichtweite angepasst.'],
            'exam_prep' => ['Prüfungsstrecke gefahren, Grundfahraufgaben sicher.', 'Simulierte Prüfung: bereit, nur Ausfädeln noch etwas spät.'],
        ];

        return $notes[$type][array_rand($notes[$type])];
    }

    private function signatureSvg(): string
    {
        $p = 'M10 40';
        for ($i = 0; $i < 6; $i++) {
            $p .= ' Q'.(20 + $i * 25).' '.mt_rand(5, 25).' '.(30 + $i * 25).' '.mt_rand(25, 50);
        }

        return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 60"><path d="'.$p.'" fill="none" stroke="#111827" stroke-width="2"/></svg>';
    }

    private function charge(int $studentId, string $key, string $class, CarbonImmutable $on, string $sourceType, int $sourceId, ?string $description = null): void
    {
        $item = DB::table('price_items')->join('price_lists', 'price_lists.id', '=', 'price_items.price_list_id')
            ->where('price_lists.school_id', $this->schoolId)->where('price_lists.license_class_id', $this->classIds[$class])
            ->whereDate('price_lists.valid_from', '<=', $on)->where('price_items.key', $key)
            ->orderByDesc('price_lists.valid_from')->select('price_items.*')->first();
        $type = DB::table('lesson_types')->where('price_key', $key)->value('name_de');
        DB::table('account_entries')->insert([
            'school_id' => $this->schoolId, 'student_id' => $studentId, 'type' => 'charge', 'price_key' => $key,
            'description' => $description ?? ($type ? $type.' am '.$on->format('d.m.Y').' (45 Min.)' : $item->label_de),
            'amount_cents' => $item->amount_cents, 'vat_rate_bp' => $item->vat_rate_bp,
            'source_type' => $sourceType, 'source_id' => $sourceId, 'booked_on' => $on->toDateString(), 'created_at' => $on,
        ]);
    }

    /**
     * @param  list<array<string, mixed>>  $students
     * @param  list<array<string, mixed>>  $sessions
     */
    private function seedAttendance(array $students, array $sessions): void
    {
        $byBranch = collect($sessions)->groupBy('branch_id');
        $rows = [];
        foreach ($students as $s) {
            $topicClass = in_array($s['class'], ['A', 'A2', 'A1'], true) ? 'A' : ($s['class'] === 'AM' ? 'none' : 'B');
            $limit = ($s['finished'] ?? $this->now);
            $prob = match ($s['stage']) {
                'new' => 35, 'early' => 55, 'mid' => 65, default => 92
            };
            $seen = [];
            foreach ($byBranch[$s['branch_id']] ?? [] as $session) {
                if ($session['starts_at']->lt($s['start']) || isset($seen[$session['topic_id']])) {
                    continue;
                }
                if ($session['kind'] === 'class' && $session['class'] !== $topicClass) {
                    continue;
                }
                if ($s['class'] === 'BE' && $session['kind'] === 'basic') {
                    continue; // extension class: no basic topics
                }
                $past = $session['starts_at']->lt($this->now);
                if ($past && $session['starts_at']->lt($limit) && mt_rand(1, 100) <= $prob) {
                    $rows[] = ['theory_session_id' => $session['id'], 'student_id' => $s['id'], 'status' => 'attended', 'created_at' => $session['starts_at'], 'updated_at' => $session['starts_at']];
                    $seen[$session['topic_id']] = true;
                } elseif (! $past && in_array($s['stage'], ['new', 'early', 'mid'], true) && mt_rand(1, 100) <= 30) {
                    $rows[] = ['theory_session_id' => $session['id'], 'student_id' => $s['id'], 'status' => 'registered', 'created_at' => $this->now, 'updated_at' => $this->now];
                    $seen[$session['topic_id']] = true;
                }
            }
        }
        foreach (array_chunk($rows, 500) as $chunk) {
            DB::table('theory_attendance')->insert($chunk);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $students
     */
    private function seedExams(array $students): void
    {
        foreach ($students as $s) {
            if (! in_array($s['stage'], ['exam', 'passed'], true)) {
                continue;
            }
            $finish = $s['finished'] ?? $this->now;
            $theoryAt = $s['start']->addDays(max(40, (int) ($s['start']->diffInDays($finish) * 0.55)))->setTime(mt_rand(8, 14), 0);
            if ($theoryAt->gt($this->now->subDays(2))) {
                $theoryAt = $this->now->subDays(mt_rand(3, 10))->setTime(10, 0);
            }
            $failFirst = mt_rand(1, 100) <= 22;
            $attempt = 1;
            if ($failFirst) {
                $this->exam($s, 'theory', $attempt++, $theoryAt->subDays(21), 'failed');
            }
            $this->exam($s, 'theory', $attempt, $theoryAt, 'passed');

            if ($s['stage'] === 'passed') {
                $failPractical = mt_rand(1, 100) <= 28;
                $att = 1;
                if ($failPractical) {
                    $this->exam($s, 'practical', $att++, $finish->subDays(18)->setTime(9, 30), 'failed');
                }
                $this->exam($s, 'practical', $att, $finish->setTime(mt_rand(8, 13), 0), 'passed');
            } elseif (! empty($s['ready']) && mt_rand(1, 100) <= 70) {
                $at = $this->now->addDays(mt_rand(2, 20))->setTime(mt_rand(8, 13), 0);
                $this->exam($s, 'practical', 1, $at, null);
                DB::table('students')->where('id', $s['id'])->update(['status' => 'exam_ready']);
            }
        }
    }

    /**
     * @param  array<string, mixed>  $s
     */
    private function exam(array $s, string $type, int $attempt, CarbonImmutable $at, ?string $result): void
    {
        $id = DB::table('exams')->insertGetId([
            'school_id' => $this->schoolId, 'student_id' => $s['id'], 'type' => $type, 'attempt' => $attempt, 'scheduled_at' => $at,
            'organization' => mt_rand(0, 3) ? 'DEKRA' : 'TÜV SÜD', 'location' => $type === 'theory' ? 'Prüfstelle '.$this->city : 'Prüfstelle '.$this->city.', Treffpunkt Fahrschule',
            'instructor_id' => $type === 'practical' ? $s['instructor']['id'] : null, 'result' => $result,
            'result_recorded_at' => $result ? $at->addHours(2) : null, 'created_at' => $at->subWeeks(3), 'updated_at' => $at,
        ]);
        $this->charge($s['id'], $type === 'theory' ? 'theory_exam' : 'practical_exam', $s['class'], $at->subWeeks(3)->max($s['start']), 'exam', $id,
            ($type === 'theory' ? 'Vorstellung zur theoretischen Prüfung' : 'Vorstellung zur praktischen Prüfung').' ('.$attempt.'. Versuch)');
    }

    /**
     * Two weeks of calendar: today's past slots completed, the rest booked.
     *
     * @param  list<array<string, mixed>>  $students
     * @param  list<array<string, mixed>>  $vehicles
     * @param  array<int, array{CarbonImmutable, CarbonImmutable}>  $absent
     */
    private function seedFuture(array $students, array $vehicles, array $absent): void
    {
        $active = array_values(array_filter($students, fn ($s) => in_array($s['stage'], ['early', 'mid', 'exam', 'new'], true)));
        $open = [];
        foreach ($this->instructors as $instructor) {
            $mine = array_values(array_filter($active, fn ($s) => $s['instructor']['id'] === $instructor['id']));
            if (! $mine) {
                continue;
            }
            $k = 0;
            for ($d = $this->now->startOfDay(); $d->lte($this->now->addDays(14)); $d = $d->addDay()) {
                if (isset($absent[$instructor['id']]) && $d->between($absent[$instructor['id']][0], $absent[$instructor['id']][1])) {
                    continue;
                }
                foreach ($this->availability[$instructor['id']] as [$wd, $from, $to]) {
                    if ($wd !== $d->isoWeekday()) {
                        continue;
                    }
                    for ($t = $d->setTimeFromTimeString($from); $t->addMinutes(45)->lte($d->setTimeFromTimeString($to)); $t = $t->addMinutes(45)) {
                        if (mt_rand(1, 100) > 72 || isset($this->busy['i'.$instructor['id'].'|'.$t->format('Y-m-d H:i')]) || $this->theoryClash($instructor['id'], $t)) {
                            continue;
                        }
                        for ($tries = 0; $tries < count($mine); $tries++) {
                            $s = $mine[$k++ % count($mine)];
                            $openCount = $open[$s['id']] ?? 0;
                            if (isset($this->busy['s'.$s['id'].'|'.$d->toDateString()]) || ($t->isFuture() && $openCount >= 3)) {
                                continue;
                            }
                            $type = $this->nextType($s);
                            $status = $t->addMinutes(45)->lte($this->now) ? 'completed' : 'booked';
                            $vehicle = collect($vehicles)->first(fn ($v) => $v['branch_id'] === $instructor['branch_id'] && $v['class'] === $this->vehicleClass($s['class'])
                                && $this->vehicleFree($v['id'], $t));
                            if ($vehicle) {
                                $this->occupyVehicle($vehicle['id'], $t);
                            }
                            $id = $this->insertLesson($s, $type, $t, $status, $vehicle['id'] ?? null, mt_rand(0, 1) ? 'portal' : 'office');
                            if ($status === 'completed') {
                                DB::table('lesson_signatures')->insert(['driving_lesson_id' => $id, 'signer_name' => 'Fahrschüler', 'signature_svg' => $this->signatureSvg(),
                                    'content_hash' => hash('sha256', 'seed-'.$id), 'signed_at' => $t->addMinutes(45)]);
                                $this->charge($s['id'], $type, $s['class'], $t, 'lesson', $id);
                            } else {
                                $open[$s['id']] = $openCount + 1;
                            }
                            $this->busy['i'.$instructor['id'].'|'.$t->format('Y-m-d H:i')] = true;
                            $this->busy['s'.$s['id'].'|'.$d->toDateString()] = true;
                            break;
                        }
                    }
                }
            }
        }
    }

    /**
     * @param  array<string, mixed>  $s
     */
    private function nextType(array $s): string
    {
        if ($s['stage'] === 'exam' && $s['class'] !== 'AM') {
            $full = $s['class'] === 'BE' ? ['overland' => 3, 'highway' => 1, 'night' => 1] : ['overland' => 5, 'highway' => 4, 'night' => 3];
            foreach ($full as $k => $v) {
                if ($s['special'][$k] < $v && mt_rand(0, 1)) {
                    return $k;
                }
            }

            return mt_rand(0, 2) ? 'practice' : 'exam_prep';
        }

        return 'practice';
    }

    /**
     * Monthly invoices through the real actions, with payments and reminders.
     *
     * @param  list<array<string, mixed>>  $students
     */
    private function seedFinance(array $students): void
    {
        $createInvoice = app(CreateInvoice::class);
        $recordPayment = app(RecordPayment::class);
        $earliest = collect($students)->min(fn ($s) => $s['start'])->startOfMonth();
        $events = [];
        for ($m = $earliest; $m->lt($this->now->startOfMonth()); $m = $m->addMonth()) {
            $events[] = $m->endOfMonth()->setTime(16, 0);
        }
        try {
            foreach ($events as $monthEnd) {
                $this->travel($monthEnd);
                foreach ($students as $s) {
                    if ($s['start']->gt($monthEnd)) {
                        continue;
                    }
                    $model = Student::find($s['id']);
                    $hasOpen = DB::table('account_entries')->where('student_id', $s['id'])->where('type', 'charge')->whereNull('invoice_id')
                        ->whereDate('booked_on', '<=', $monthEnd)->exists();
                    if (! $hasOpen) {
                        continue;
                    }
                    // Only bill charges of this month or earlier: move later ones out temporarily.
                    $later = DB::table('account_entries')->where('student_id', $s['id'])->whereNull('invoice_id')->whereDate('booked_on', '>', $monthEnd)->pluck('id');
                    DB::table('account_entries')->whereIn('id', $later)->update(['type' => 'charge_later']);
                    $invoice = $createInvoice->handle($model);
                    DB::table('account_entries')->whereIn('id', $later)->update(['type' => 'charge']);

                    $behaviour = mt_rand(1, 100);
                    $payDays = mt_rand(3, 12);
                    $payAt = $monthEnd->addDays($payDays);
                    $isLastMonth = $monthEnd->gte($this->now->subMonth()->startOfMonth());
                    if ($behaviour <= 9 && $monthEnd->lt($this->now->subDays(20))) {
                        continue; // stays open → overdue
                    }
                    if ($payAt->gte($this->now) || ($isLastMonth && $behaviour <= 30)) {
                        continue; // not yet paid
                    }
                    $this->travel($payAt->setTime(10, 0));
                    $recordPayment->handle($model, $invoice->gross_cents, mt_rand(1, 10) <= 8 ? 'transfer' : (mt_rand(0, 1) ? 'cash' : 'card'),
                        $payAt->toDateString(), $invoice->id, $invoice->number);
                    $this->travel($monthEnd);
                }
            }
            // Some students prepay a package.
            $this->travel($this->now->subDays(5));
            foreach (array_slice(array_values(array_filter($students, fn ($s) => $s['stage'] === 'early')), 0, 6) as $s) {
                $recordPayment->handle(Student::find($s['id']), 50000, 'transfer', $this->now->subDays(5)->toDateString(), null, 'Vorauszahlung Fahrstundenpaket');
            }
            // Reminders in stages, as if the daily job had been running.
            foreach ([28, 14, 0] as $ago) {
                $this->travel($this->now->subDays($ago)->setTime(6, 0));
                app(Dunning::class)->run();
            }
        } finally {
            Carbon::setTestNow();
            CarbonImmutable::setTestNow();
        }
    }

    private function travel(CarbonImmutable $to): void
    {
        Carbon::setTestNow($to);
        CarbonImmutable::setTestNow($to);
    }

    /**
     * @param  list<int>  $branchIds
     */
    private function seedEnrollments(array $branchIds, int $count, string $domain): void
    {
        for ($i = 0; $i < $count; $i++) {
            $f = $this->faker;
            $first = $f->firstName();
            $last = $f->lastName();
            $minor = $i % 3 === 0;
            $at = $this->now->subHours(mt_rand(2, 120));
            DB::table('enrollments')->insert([
                'school_id' => $this->schoolId, 'branch_id' => $branchIds[$i % count($branchIds)], 'license_class_id' => $this->classIds[$i % 4 === 3 ? 'A2' : 'B'],
                'status' => 'pending', 'first_name' => $first, 'last_name' => $last,
                'birth_date' => $this->now->subYears($minor ? 17 : mt_rand(18, 32))->subDays(mt_rand(10, 300))->toDateString(),
                'email' => Str::slug("$first.$last", '.').'.anmeldung'.$i.'@'.$domain, 'phone' => '0176 '.mt_rand(1000000, 9999999),
                'street' => $f->streetName().' '.mt_rand(1, 90), 'postal_code' => $this->plz.mt_rand(103, 357), 'city' => $this->city,
                'guardian_name' => $minor ? $f->firstName().' '.$last : null, 'guardian_email' => $minor ? 'eltern.'.Str::slug($last).$i.'@'.$domain : null,
                'message' => $i % 2 ? 'Ich hätte gerne Fahrstunden nachmittags nach der Schule.' : null,
                'privacy_accepted_at' => $at, 'created_at' => $at, 'updated_at' => $at,
            ]);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $students
     * @param  array<string, int>  $accounts
     */
    private function seedMessages(array $students, array $accounts): void
    {
        $office = collect($accounts)->first();
        $pairs = [
            ['Hallo, kann ich meine Fahrstunde am Donnerstag auf 16 Uhr verschieben?', 'Hallo! Ja, das passt. Ich habe den Termin umgebucht.'],
            ['Wann ist der nächste Erste-Hilfe-Kurs, den ihr empfehlen könnt?', 'Am Samstag beim DRK in der Südvorstadt. Bring die Bescheinigung danach einfach mit.'],
            ['Ich habe meinen Sehtest gemacht. Reicht ein Foto davon?', 'Bitte bring das Original im Büro vorbei, wir scannen es ein.'],
            ['Kann ich die Rechnung auch in zwei Raten zahlen?', 'Ja, das ist möglich. Bitte überweise die erste Hälfte bis Monatsende.'],
            ['Wie viele Sonderfahrten fehlen mir noch?', 'Dir fehlen noch zwei Autobahnfahrten und eine Nachtfahrt. Im Portal siehst du den Stand unter „Fortschritt“.'],
        ];
        $pick = array_values(array_filter($students, fn ($s) => in_array($s['stage'], ['early', 'mid', 'exam'], true)));
        foreach (array_slice($pick, 0, 28) as $i => $s) {
            [$q, $a] = $pairs[$i % count($pairs)];
            $at = $this->now->subDays(mt_rand(0, 30))->subHours(mt_rand(1, 8));
            DB::table('messages')->insert(['school_id' => $this->schoolId, 'student_id' => $s['id'], 'sender_id' => $s['user_id'], 'direction' => 'to_office',
                'body' => $q, 'read_at' => $i % 4 === 0 ? null : $at->addHour(), 'created_at' => $at]);
            if ($i % 4 !== 0) {
                DB::table('messages')->insert(['school_id' => $this->schoolId, 'student_id' => $s['id'], 'sender_id' => $office, 'direction' => 'to_student',
                    'body' => $a, 'read_at' => $i % 3 === 0 ? null : $at->addHours(5), 'created_at' => $at->addHours(2)]);
            }
        }
    }
}
