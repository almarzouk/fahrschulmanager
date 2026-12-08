<?php

namespace App\Http\Middleware;

use App\Exceptions\DomainRuleException;
use App\Support\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SetTenant
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if (! $user->is_active) {
            throw new DomainRuleException('account_inactive', [], 403);
        }
        Tenant::set($user->school_id);
        app()->setLocale($user->locale ?: 'de');

        try {
            return $next($request);
        } finally {
            Tenant::set(null);
        }
    }
}
