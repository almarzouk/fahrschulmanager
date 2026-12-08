<?php

namespace App\Http\Resources;

use App\Models\DrivingLesson;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin DrivingLesson */
class LessonResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'starts_at' => $this->starts_at->toIso8601String(),
            'ends_at' => $this->ends_at->toIso8601String(),
            'minutes' => $this->minutes,
            'status' => $this->status,
            'booked_via' => $this->booked_via,
            'type' => $this->whenLoaded('lessonType', fn () => [
                'code' => $this->lessonType->code, 'name_de' => $this->lessonType->name_de, 'name_en' => $this->lessonType->name_en,
            ]),
            'student' => $this->whenLoaded('student', fn () => [
                'id' => $this->student->id, 'name' => $this->student->first_name.' '.$this->student->last_name,
                'number' => $this->student->number,
            ]),
            'instructor' => $this->whenLoaded('instructor', fn () => [
                'id' => $this->instructor->id, 'name' => $this->instructor->first_name.' '.$this->instructor->last_name,
                'color' => $this->instructor->color,
            ]),
            'vehicle' => $this->whenLoaded('vehicle', fn () => $this->vehicle ? [
                'id' => $this->vehicle->id, 'plate' => $this->vehicle->plate, 'name' => $this->vehicle->make.' '.$this->vehicle->model,
            ] : null),
            'instructor_notes' => $this->instructor_notes,
            'start_km' => $this->start_km,
            'end_km' => $this->end_km,
            'completed_at' => $this->completed_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'cancel_reason' => $this->cancel_reason,
            'fee_waived' => $this->fee_waived,
            'waiver_reason' => $this->waiver_reason,
            'locked' => $this->locked_at !== null,
            'signature' => $this->whenLoaded('signature', fn () => $this->signature ? [
                'signer_name' => $this->signature->signer_name,
                'signed_at' => $this->signature->signed_at->toIso8601String(),
                'svg' => $this->signature->signature_svg,
                'hash' => $this->signature->content_hash,
            ] : null),
            'ratings' => $this->whenLoaded('ratings', fn () => $this->ratings->map(fn ($r) => [
                'skill_id' => $r->skill_id, 'rating' => $r->rating,
            ])),
            'corrections' => $this->whenLoaded('corrections', fn () => $this->corrections->map(fn ($c) => [
                'field' => $c->field, 'old_value' => $c->old_value, 'new_value' => $c->new_value,
                'reason' => $c->reason, 'created_at' => $c->created_at?->toIso8601String(),
            ])),
        ];
    }
}
