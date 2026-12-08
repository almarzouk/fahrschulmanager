<?php

namespace App\Http\Controllers\Api\V1;

use App\Exceptions\DomainRuleException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use App\Support\Tenant;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AuthController extends Controller
{
    public function login(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'max:200'],
        ]);
        if (! Auth::guard('web')->attempt(['email' => strtolower($data['email']), 'password' => $data['password']])) {
            throw new DomainRuleException('invalid_credentials', [], 401);
        }
        $user = Auth::guard('web')->user();
        if (! $user->is_active) {
            Auth::guard('web')->logout();
            throw new DomainRuleException('account_inactive', [], 403);
        }
        $request->session()->regenerate();
        $user->forceFill(['last_login_at' => now()])->save();
        Tenant::run($user->school_id, fn () => $audit->log('auth.login', $user));

        return response()->json(['data' => $this->present($user)]);
    }

    public function logout(Request $request): JsonResponse
    {
        Auth::guard('web')->logout();
        if ($request->hasSession()) {
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }

        return response()->json(null, 204);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->present($request->user())]);
    }

    public function locale(Request $request): JsonResponse
    {
        $data = $request->validate(['locale' => ['required', 'in:de,en']]);
        $request->user()->update(['locale' => $data['locale']]);

        return response()->json(['data' => $this->present($request->user())]);
    }

    public function password(Request $request, AuditLogger $audit): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', Password::min(10)->letters()->numbers()],
        ]);
        $request->user()->update(['password' => $data['password']]);
        $audit->log('auth.password_changed', $request->user());

        return response()->json(null, 204);
    }

    public function icalUrl(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user->ical_token) {
            $user->forceFill(['ical_token' => Str::random(48)])->save();
        }

        return response()->json(['data' => ['path' => '/api/v1/ical/'.$user->ical_token.'.ics']]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(User $user): array
    {
        $user->loadMissing('school', 'instructor', 'student');

        return [
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role->value,
            'is_demo' => $user->is_demo,
            'locale' => $user->locale,
            'school' => $user->school ? ['id' => $user->school->id, 'name' => $user->school->name, 'slug' => $user->school->slug] : null,
            'instructor_id' => $user->instructor?->id,
            'student_id' => $user->student?->id,
        ];
    }
}
