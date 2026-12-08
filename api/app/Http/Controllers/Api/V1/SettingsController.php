<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\BookingRule;
use App\Models\Branch;
use App\Models\PriceItem;
use App\Models\PriceList;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Owner-only settings: school profile, booking rules, price lists, branches, staff accounts.
 */
class SettingsController extends Controller
{
    public const PRICE_KEYS = ['base_fee', 'practice', 'overland', 'highway', 'night', 'exam_prep', 'theory_exam', 'practical_exam', 'learning_material'];

    public function school(Request $request): JsonResponse
    {
        return response()->json(['data' => $request->user()->school]);
    }

    public function updateSchool(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'legal_name' => ['sometimes', 'string', 'max:160'],
            'street' => ['sometimes', 'string', 'max:120'],
            'postal_code' => ['sometimes', 'regex:/^\d{5}$/'],
            'city' => ['sometimes', 'string', 'max:80'],
            'phone' => ['sometimes', 'nullable', 'string', 'max:40'],
            'email' => ['sometimes', 'email:rfc'],
            'tax_number' => ['sometimes', 'nullable', 'string', 'max:40'],
            'vat_id' => ['sometimes', 'nullable', 'regex:/^DE\d{9}$/'],
            'iban' => ['sometimes', 'nullable', 'regex:/^DE\d{20}$/'],
            'bic' => ['sometimes', 'nullable', 'string', 'max:11'],
        ]);
        $school = $request->user()->school;
        $school->update($data);
        $audit->log('settings.school', $school, ['fields' => array_keys($data)]);

        return response()->json(['data' => $school]);
    }

    public function bookingRules(): JsonResponse
    {
        return response()->json(['data' => BookingRule::firstOrFail()]);
    }

    public function updateBookingRules(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'cancel_deadline_hours' => ['sometimes', 'integer', 'between:0,168'],
            'late_cancel_fee_percent' => ['sometimes', 'integer', 'between:0,100'],
            'max_open_bookings' => ['sometimes', 'integer', 'between:1,20'],
            'booking_horizon_days' => ['sometimes', 'integer', 'between:1,90'],
            'min_lead_hours' => ['sometimes', 'integer', 'between:0,72'],
            'slot_minutes' => ['sometimes', 'integer', 'in:45,90'],
        ]);
        $rules = BookingRule::firstOrFail();
        $rules->update($data);
        $audit->log('settings.booking_rules', $rules, $data);

        return response()->json(['data' => $rules]);
    }

    public function priceLists(): JsonResponse
    {
        return response()->json(['data' => PriceList::with('items', 'licenseClass:id,code,name_de,name_en')
            ->orderBy('license_class_id')->orderByDesc('valid_from')->get()]);
    }

    /**
     * New prices are a new list with a start date; old lists stay for existing contracts.
     */
    public function storePriceList(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'license_class_id' => ['required', 'exists:license_classes,id'],
            'name' => ['required', 'string', 'max:120'],
            'valid_from' => ['required', 'date', 'after_or_equal:today'],
            'items' => ['required', 'array', 'min:1'],
            'items.*.key' => ['required', 'distinct', Rule::in(self::PRICE_KEYS)],
            'items.*.label_de' => ['required', 'string', 'max:120'],
            'items.*.label_en' => ['required', 'string', 'max:120'],
            'items.*.amount_cents' => ['required', 'integer', 'min:0', 'max:1000000'],
            'items.*.vat_rate_bp' => ['required', 'integer', 'in:0,700,1900'],
        ]);
        $list = DB::transaction(function () use ($data) {
            $list = PriceList::create(collect($data)->except('items')->all() + ['is_published' => true]);
            foreach ($data['items'] as $item) {
                PriceItem::create(['price_list_id' => $list->id] + $item);
            }

            return $list;
        });
        $audit->log('settings.price_list_created', $list);

        return response()->json(['data' => $list->load('items', 'licenseClass')], 201);
    }

    public function branches(): JsonResponse
    {
        return response()->json(['data' => Branch::orderBy('name')->get()]);
    }

    public function storeBranch(Request $request, AuditLogger $audit): JsonResponse
    {
        $branch = Branch::create($this->branchData($request, true));
        $audit->log('settings.branch_created', $branch);

        return response()->json(['data' => $branch], 201);
    }

    public function updateBranch(Request $request, Branch $branch, AuditLogger $audit): JsonResponse
    {
        $branch->update($data = $this->branchData($request, false));
        $audit->log('settings.branch_updated', $branch, ['fields' => array_keys($data)]);

        return response()->json(['data' => $branch]);
    }

    public function users(Request $request): JsonResponse
    {
        return response()->json(['data' => User::where('school_id', $request->user()->school_id)
            ->whereIn('role', [Role::Owner->value, Role::Office->value, Role::Instructor->value])
            ->orderBy('role')->orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'is_demo', 'is_active', 'last_login_at'])]);
    }

    public function storeUser(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email:rfc', 'unique:users,email'],
            'role' => ['required', 'in:owner,office'],
        ]);
        $password = Str::password(14, symbols: false);
        $user = User::create($data + ['school_id' => $request->user()->school_id, 'password' => $password, 'email' => strtolower($data['email'])]);
        $audit->log('settings.user_created', $user, ['role' => $data['role']]);

        return response()->json(['data' => $user->only(['id', 'name', 'email', 'role']), 'initial_password' => $password], 201);
    }

    public function updateUser(Request $request, User $user, AuditLogger $audit): JsonResponse
    {
        abort_unless($user->school_id === $request->user()->school_id && $user->role !== Role::Student, 404);
        $data = $request->validate([
            'is_active' => ['sometimes', 'boolean'],
            'role' => ['sometimes', 'in:owner,office'],
            'name' => ['sometimes', 'string', 'max:120'],
        ]);
        if ($user->id === $request->user()->id) {
            unset($data['is_active'], $data['role']); // nobody locks themself out
        }
        $user->update($data);
        $audit->log('settings.user_updated', $user, ['fields' => array_keys($data)]);

        return response()->json(['data' => $user->only(['id', 'name', 'email', 'role', 'is_active'])]);
    }

    /**
     * @return array<string, mixed>
     */
    private function branchData(Request $request, bool $creating): array
    {
        $req = $creating ? 'required' : 'sometimes';

        return $request->validate([
            'name' => [$req, 'string', 'max:120'],
            'street' => [$req, 'string', 'max:120'],
            'postal_code' => [$req, 'regex:/^\d{5}$/'],
            'city' => [$req, 'string', 'max:80'],
            'phone' => ['nullable', 'string', 'max:40'],
            'is_active' => ['sometimes', 'boolean'],
        ]);
    }
}
