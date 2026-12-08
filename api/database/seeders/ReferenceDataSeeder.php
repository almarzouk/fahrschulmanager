<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Global reference data: licence classes, lesson types, skills, theory topics
 * and the training requirements per class (FahrschAusbO, as dated data).
 */
class ReferenceDataSeeder extends Seeder
{
    public function run(): void
    {
        $classes = [
            ['B', 'Pkw', 'Car', 17, 1], ['BE', 'Pkw mit Anhänger', 'Car with trailer', 18, 2], ['B197', 'Pkw (Automatik-Prüfung, Schaltberechtigung)', 'Car (automatic test, manual entitlement)', 17, 3],
            ['A', 'Motorrad', 'Motorcycle', 24, 4], ['A2', 'Motorrad bis 35 kW', 'Motorcycle up to 35 kW', 18, 5], ['A1', 'Leichtkraftrad', 'Light motorcycle', 16, 6], ['AM', 'Kleinkraftrad', 'Moped', 15, 7],
        ];
        foreach ($classes as [$code, $de, $en, $age, $sort]) {
            DB::table('license_classes')->insert(['code' => $code, 'name_de' => $de, 'name_en' => $en, 'min_age' => $age, 'sort' => $sort]);
        }

        $types = [
            ['practice', 'Übungsfahrt', 'Practice lesson', 'practice'],
            ['overland', 'Überlandfahrt', 'Country road drive', 'overland'],
            ['highway', 'Autobahnfahrt', 'Motorway drive', 'highway'],
            ['night', 'Fahrt bei Dunkelheit', 'Night drive', 'night'],
            ['exam_prep', 'Prüfungsvorbereitung', 'Exam preparation', 'exam_prep'],
        ];
        foreach ($types as [$code, $de, $en, $price]) {
            DB::table('lesson_types')->insert(['code' => $code, 'name_de' => $de, 'name_en' => $en, 'default_minutes' => 45, 'price_key' => $price]);
        }

        $skills = [
            ['basics', 'controls', 'Bedienung und Sitzposition', 'Controls and seating'],
            ['basics', 'starting', 'Anfahren und Anhalten', 'Moving off and stopping'],
            ['basics', 'gears', 'Schalten', 'Gear changes'],
            ['basics', 'steering', 'Lenken und Spurhalten', 'Steering and lane keeping'],
            ['traffic', 'mirrors', 'Spiegel und Schulterblick', 'Mirrors and shoulder check'],
            ['traffic', 'right_of_way', 'Vorfahrt und Kreuzungen', 'Right of way and junctions'],
            ['traffic', 'roundabout', 'Kreisverkehr', 'Roundabouts'],
            ['traffic', 'lane_change', 'Fahrstreifenwechsel', 'Changing lanes'],
            ['traffic', 'pedestrians', 'Fußgänger und Radfahrer', 'Pedestrians and cyclists'],
            ['traffic', 'city', 'Fahren in der Stadt', 'City driving'],
            ['traffic', 'speed', 'Geschwindigkeit anpassen', 'Adapting speed'],
            ['traffic', 'anticipation', 'Vorausschauendes Fahren', 'Anticipation'],
            ['overland', 'curves', 'Kurventechnik', 'Cornering'],
            ['overland', 'overtaking', 'Überholen', 'Overtaking'],
            ['highway', 'merging', 'Auffahren und Einfädeln', 'Merging'],
            ['highway', 'highway_exit', 'Abfahren und Ausfädeln', 'Leaving the motorway'],
            ['night', 'lights', 'Beleuchtung und Blendung', 'Lights and glare'],
            ['manoeuvres', 'parallel_parking', 'Rückwärts einparken (längs)', 'Parallel parking'],
            ['manoeuvres', 'bay_parking', 'Einparken (quer)', 'Bay parking'],
            ['manoeuvres', 'turn_around', 'Umkehren', 'Turning around'],
            ['manoeuvres', 'emergency_brake', 'Gefahrbremsung', 'Emergency braking'],
            ['basics', 'eco', 'Umweltbewusstes Fahren', 'Eco-friendly driving'],
            ['basics', 'checks', 'Abfahrtkontrolle', 'Pre-drive checks'],
            ['traffic', 'independent', 'Selbstständiges Fahren', 'Independent driving'],
        ];
        foreach ($skills as $i => [$cat, $code, $de, $en]) {
            DB::table('skills')->insert(['category' => $cat, 'code' => $code, 'name_de' => $de, 'name_en' => $en, 'sort' => $i + 1]);
        }

        $basic = [
            'Persönliche Voraussetzungen' => 'Personal requirements',
            'Risikofaktor Mensch' => 'Human risk factors',
            'Rechtliche Rahmenbedingungen' => 'Legal framework',
            'Straßenverkehrssystem und seine Nutzung' => 'The road traffic system',
            'Vorfahrt und Verkehrsregelungen' => 'Right of way and traffic rules',
            'Verkehrszeichen und Verkehrseinrichtungen' => 'Traffic signs and devices',
            'Andere Verkehrsteilnehmer' => 'Other road users',
            'Geschwindigkeit, Abstand und umweltschonende Fahrweise' => 'Speed, distance and eco driving',
            'Verkehrsverhalten bei Fahrmanövern' => 'Behaviour during manoeuvres',
            'Ruhender Verkehr' => 'Stopping and parking',
            'Verhalten in besonderen Situationen, Folgen von Verstößen' => 'Special situations, consequences of violations',
            'Lebenslanges Lernen' => 'Lifelong learning',
        ];
        $n = 1;
        foreach ($basic as $de => $en) {
            DB::table('theory_topics')->insert(['kind' => 'basic', 'number' => $n++, 'license_class' => null, 'title_de' => $de, 'title_en' => $en]);
        }
        $class = [
            'B' => [['Technische Bedingungen, Personen- und Güterbeförderung', 'Vehicle technology, carrying passengers and goods'], ['Umweltschutz und Fahren mit Anhänger', 'Environmental protection and towing']],
            'A' => [['Technik und Ausrüstung', 'Technology and equipment'], ['Fahrphysik und Kurventechnik', 'Riding physics and cornering'], ['Gefahrenlehre für Motorradfahrer', 'Hazards for motorcyclists'], ['Fahren in der Gruppe und mit Sozius', 'Group riding and passengers']],
        ];
        foreach ($class as $code => $topics) {
            foreach ($topics as $i => [$de, $en]) {
                DB::table('theory_topics')->insert(['kind' => 'class', 'number' => $i + 1, 'license_class' => $code, 'title_de' => $de, 'title_en' => $en]);
            }
        }

        // FahrschAusbO § 4/§ 5 with Anlage 2 and 4, valid until the 2027 reform's ordinance takes effect.
        $req = [
            'B' => ['theory_basic' => 12, 'theory_class' => 2, 'overland' => 5, 'highway' => 4, 'night' => 3],
            'B197' => ['theory_basic' => 12, 'theory_class' => 2, 'overland' => 5, 'highway' => 4, 'night' => 3],
            'BE' => ['theory_class' => 0, 'overland' => 3, 'highway' => 1, 'night' => 1],
            'A' => ['theory_basic' => 12, 'theory_class' => 4, 'overland' => 5, 'highway' => 4, 'night' => 3],
            'A2' => ['theory_basic' => 12, 'theory_class' => 4, 'overland' => 5, 'highway' => 4, 'night' => 3],
            'A1' => ['theory_basic' => 12, 'theory_class' => 4, 'overland' => 5, 'highway' => 4, 'night' => 3],
            'AM' => ['theory_basic' => 12, 'theory_class' => 2],
        ];
        $ids = DB::table('license_classes')->pluck('id', 'code');
        foreach ($req as $code => $items) {
            foreach ($items as $key => $count) {
                if ($count === 0) {
                    continue;
                }
                DB::table('class_requirements')->insert([
                    'license_class_id' => $ids[$code], 'requirement' => $key, 'mode' => 'fixed', 'required_count' => $count,
                    'valid_from' => '2013-01-19', 'valid_until' => null, 'legal_basis' => 'FahrschAusbO § 4, § 5, Anlagen 2 und 4',
                ]);
            }
        }
    }
}
