<?php

namespace App\Actions\Lessons;

use App\Exceptions\DomainRuleException;
use App\Models\DrivingLesson;
use App\Models\LessonSignature;
use App\Models\SkillRating;
use App\Services\AuditLogger;
use App\Services\Ledger;
use App\Services\PriceResolver;
use Illuminate\Support\Facades\DB;

/**
 * Documents a lesson: notes, skill ratings and the student's signature.
 * Charges the lesson to the student's account and locks it; later changes
 * go through CorrectLesson as separate entries.
 */
class CompleteLesson
{
    public const EARLIEST_MINUTES_BEFORE_START = 30;

    public function __construct(private Ledger $ledger, private PriceResolver $prices, private AuditLogger $audit) {}

    /**
     * @param  array{notes?: ?string, start_km?: ?int, end_km?: ?int, ratings?: list<array{skill_id: int, rating: int}>, signer_name: string, signature_svg: string}  $data
     */
    public function handle(DrivingLesson $lesson, array $data): DrivingLesson
    {
        return DB::transaction(function () use ($lesson, $data) {
            $lesson = DrivingLesson::whereKey($lesson->id)->lockForUpdate()->firstOrFail();
            if ($lesson->status !== 'booked') {
                throw new DomainRuleException('lesson_not_booked');
            }
            if ($lesson->starts_at->gt(now()->addMinutes(self::EARLIEST_MINUTES_BEFORE_START))) {
                throw new DomainRuleException('lesson_not_started');
            }

            $lesson->update([
                'status' => 'completed',
                'instructor_notes' => $data['notes'] ?? null,
                'start_km' => $data['start_km'] ?? null,
                'end_km' => $data['end_km'] ?? null,
                'completed_at' => now(),
                'locked_at' => now(),
            ]);

            foreach ($data['ratings'] ?? [] as $r) {
                SkillRating::create([
                    'driving_lesson_id' => $lesson->id,
                    'student_id' => $lesson->student_id,
                    'skill_id' => $r['skill_id'],
                    'rating' => $r['rating'],
                    'created_at' => now(),
                ]);
            }

            $payload = json_encode([$lesson->id, $lesson->student_id, $lesson->starts_at->toIso8601String(), $lesson->minutes, $lesson->instructor_notes, $data['ratings'] ?? []]);
            LessonSignature::create([
                'driving_lesson_id' => $lesson->id,
                'signer_name' => $data['signer_name'],
                'signature_svg' => $data['signature_svg'],
                'content_hash' => hash('sha256', (string) $payload),
                'signed_at' => now(),
            ]);

            if ($lesson->end_km && $lesson->vehicle && $lesson->end_km > $lesson->vehicle->mileage_km) {
                $lesson->vehicle->update(['mileage_km' => $lesson->end_km]);
            }

            $student = $lesson->student;
            $type = $lesson->lessonType;
            $item = $this->prices->item($student->license_class_id, $type->price_key, $lesson->starts_at);
            $this->ledger->charge($student, (int) round($item->amount_cents * $lesson->minutes / 45), __('ledger.lesson', [
                'type' => $type->name_de, 'date' => $lesson->starts_at->format('d.m.Y'), 'minutes' => $lesson->minutes,
            ]), [
                'price_key' => $type->price_key,
                'vat_rate_bp' => $item->vat_rate_bp,
                'source_type' => 'lesson',
                'source_id' => $lesson->id,
                'booked_on' => $lesson->starts_at->toDateString(),
            ]);

            $this->audit->log('lesson.completed', $lesson);

            return $lesson->fresh(['signature', 'ratings']);
        });
    }
}
