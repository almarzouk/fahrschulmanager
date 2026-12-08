<?php

namespace App\Http\Resources;

use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Student */
class StudentResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        $staff = $request->user()?->isStaff() || $request->user()?->id === $this->user_id;

        return [
            'id' => $this->id,
            'number' => $this->number,
            'status' => $this->status,
            'first_name' => $this->first_name,
            'last_name' => $this->last_name,
            'full_name' => $this->first_name.' '.$this->last_name,
            'birth_date' => $this->birth_date?->toDateString(),
            'is_minor' => $this->birth_date?->age < 18,
            'license_class' => $this->whenLoaded('licenseClass', fn () => $this->licenseClass->code),
            'license_class_id' => $this->license_class_id,
            'transmission' => $this->transmission,
            'branch' => $this->whenLoaded('branch', fn () => ['id' => $this->branch->id, 'name' => $this->branch->name]),
            'instructor' => $this->whenLoaded('instructor', fn () => $this->instructor ? [
                'id' => $this->instructor->id, 'name' => $this->instructor->first_name.' '.$this->instructor->last_name,
            ] : null),
            // Contact data only for the office and the student themself (data minimisation).
            'email' => $this->when($staff, $this->email),
            'phone' => $this->when($staff, $this->phone),
            'street' => $this->when($staff, $this->street),
            'postal_code' => $this->when($staff, $this->postal_code),
            'city' => $this->when($staff, $this->city),
            'readiness_confirmed_at' => $this->readiness_confirmed_at?->toIso8601String(),
            'training_finished_at' => $this->training_finished_at?->toIso8601String(),
            'anonymized' => $this->anonymized_at !== null,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
