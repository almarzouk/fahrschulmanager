<?php

namespace App\Http\Resources;

use App\Models\Instructor;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Instructor */
class InstructorResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->first_name.' '.$this->last_name,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'phone' => $this->when($request->user()?->isStaff(), $this->phone),
            'email' => $this->whenLoaded('user', fn () => $this->user->email),
            'license_classes' => $this->license_classes,
            'daily_max_minutes' => $this->daily_max_minutes,
            'color' => $this->color,
            'is_active' => $this->is_active,
            'branch' => $this->whenLoaded('branch', fn () => ['id' => $this->branch->id, 'name' => $this->branch->name]),
            'availability' => $this->whenLoaded('availability', fn () => $this->availability->sortBy(['weekday', 'starts_at'])->values()->map(fn ($a) => [
                'weekday' => $a->weekday, 'starts_at' => substr($a->starts_at, 0, 5), 'ends_at' => substr($a->ends_at, 0, 5),
            ])),
            'absences' => $this->whenLoaded('absences', fn () => $this->absences->sortBy('starts_on')->values()->map(fn ($a) => [
                'id' => $a->id, 'starts_on' => $a->starts_on->toDateString(), 'ends_on' => $a->ends_on->toDateString(),
                'reason' => $a->reason, 'note' => $a->note,
            ])),
            'students_count' => $this->whenCounted('students'),
        ];
    }
}
