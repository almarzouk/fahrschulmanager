<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Branch;
use App\Models\Enrollment;
use App\Models\LicenseClass;
use App\Models\PriceList;
use App\Models\School;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

/**
 * Unauthenticated endpoints: school profile with the published price list
 * (PAngV: the same gross prices as in the portal) and the online application.
 */
class PublicController extends Controller
{
    public function schools(): JsonResponse
    {
        return response()->json(['data' => School::orderBy('id')->get(['slug', 'name', 'city'])]);
    }

    public function school(string $slug): JsonResponse
    {
        $school = School::where('slug', $slug)->firstOrFail();
        $branches = Branch::withoutGlobalScopes()->where('school_id', $school->id)->where('is_active', true)->get(['id', 'name', 'street', 'postal_code', 'city', 'phone']);
        $lists = PriceList::withoutGlobalScopes()->where('school_id', $school->id)->where('is_published', true)
            ->whereDate('valid_from', '<=', now())->orderByDesc('valid_from')->with('items', 'licenseClass')->get()
            ->unique('license_class_id')->values();

        return response()->json(['data' => [
            'slug' => $school->slug,
            'name' => $school->name,
            'legal_name' => $school->legal_name,
            'street' => $school->street,
            'postal_code' => $school->postal_code,
            'city' => $school->city,
            'phone' => $school->phone,
            'email' => $school->email,
            'branches' => $branches,
            'license_classes' => LicenseClass::orderBy('sort')->get(['id', 'code', 'name_de', 'name_en', 'min_age']),
            'price_lists' => $lists->map(fn (PriceList $l) => [
                'license_class' => $l->licenseClass->code,
                'name' => $l->name,
                'valid_from' => $l->valid_from->toDateString(),
                'items' => $l->items->map(fn ($i) => $i->only(['key', 'label_de', 'label_en', 'amount_cents', 'vat_rate_bp'])),
            ]),
        ]]);
    }

    public function enroll(Request $request, string $slug): JsonResponse
    {
        $school = School::where('slug', $slug)->firstOrFail();
        $data = $request->validate([
            'branch_id' => ['required', 'integer', Rule::exists('branches', 'id')->where('school_id', $school->id)],
            'license_class_id' => ['required', 'integer', 'exists:license_classes,id'],
            'first_name' => ['required', 'string', 'max:80'],
            'last_name' => ['required', 'string', 'max:80'],
            'birth_date' => ['required', 'date', 'before:-15 years', 'after:-100 years'],
            'email' => ['required', 'email:rfc', 'max:160'],
            'phone' => ['nullable', 'string', 'max:40'],
            'street' => ['required', 'string', 'max:120'],
            'postal_code' => ['required', 'regex:/^\d{5}$/'],
            'city' => ['required', 'string', 'max:80'],
            'guardian_name' => ['nullable', 'string', 'max:120'],
            'guardian_email' => ['nullable', 'email:rfc', 'max:160'],
            'message' => ['nullable', 'string', 'max:1000'],
            'privacy_accepted' => ['accepted'],
            'website' => ['prohibited'], // honeypot
        ]);
        $class = LicenseClass::findOrFail($data['license_class_id']);
        if (Carbon::parse($data['birth_date'])->age < 18 && empty($data['guardian_name'])) {
            return response()->json([
                'type' => 'https://fahrschulmanager.example/problems/validation', 'title' => __('rules.validation'),
                'status' => 422, 'code' => 'validation',
                'errors' => ['guardian_name' => [__('validation.required', ['attribute' => __('validation.attributes.guardian_name')])]],
            ], 422, ['Content-Type' => 'application/problem+json']);
        }

        $enrollment = DB::transaction(fn () => Enrollment::withoutGlobalScopes()->create([
            'school_id' => $school->id,
            'branch_id' => $data['branch_id'],
            'license_class_id' => $class->id,
            'first_name' => $data['first_name'],
            'last_name' => $data['last_name'],
            'birth_date' => $data['birth_date'],
            'email' => strtolower($data['email']),
            'phone' => $data['phone'] ?? null,
            'street' => $data['street'],
            'postal_code' => $data['postal_code'],
            'city' => $data['city'],
            'guardian_name' => $data['guardian_name'] ?? null,
            'guardian_email' => $data['guardian_email'] ?? null,
            'message' => $data['message'] ?? null,
            'privacy_accepted_at' => now(),
            'status' => 'pending',
        ]));

        return response()->json(['data' => ['id' => $enrollment->id, 'status' => 'pending']], 201);
    }
}
