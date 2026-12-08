<?php

namespace App\Http\Middleware;

use App\Exceptions\DomainRuleException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Public demo accounts may look at everything but change nothing. Enforced
 * here in the backend for every write request, whatever the frontend shows.
 */
class DemoReadOnly
{
    private const ALLOWED = ['api/v1/auth/logout', 'api/v1/me/locale'];

    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        if ($user?->is_demo && ! $request->isMethodSafe() && ! in_array($request->path(), self::ALLOWED, true)) {
            throw new DomainRuleException('demo_read_only', [], 403);
        }

        return $next($request);
    }
}
