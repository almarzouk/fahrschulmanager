<?php

namespace App\Http\Middleware;

use App\Exceptions\DomainRuleException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        if (! in_array($request->user()?->role->value, $roles, true)) {
            throw new DomainRuleException('forbidden', [], 403);
        }

        return $next($request);
    }
}
