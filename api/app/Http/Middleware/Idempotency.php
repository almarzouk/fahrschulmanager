<?php

namespace App\Http\Middleware;

use App\Exceptions\DomainRuleException;
use App\Models\IdempotencyKey;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

/**
 * Idempotency-Key for money-moving requests: a retried request with the same
 * key returns the stored first response instead of booking twice.
 */
class Idempotency
{
    public function handle(Request $request, Closure $next): Response
    {
        $key = $request->header('Idempotency-Key');
        if (! $key || $request->isMethodSafe()) {
            return $next($request);
        }
        $key = substr($key, 0, 100);
        $hash = hash('sha256', $request->method().$request->path().json_encode($request->all()));
        $userId = $request->user()->id;

        $existing = IdempotencyKey::where('user_id', $userId)->where('key', $key)->first();
        if ($existing) {
            if ($existing->request_hash !== $hash) {
                throw new DomainRuleException('idempotency_conflict', [], 409);
            }

            return response($existing->response_body, $existing->status_code)
                ->header('Content-Type', 'application/json')
                ->header('Idempotent-Replayed', 'true');
        }

        $response = $next($request);
        if ($response->getStatusCode() < 500) {
            DB::table('idempotency_keys')->insertOrIgnore([
                'user_id' => $userId,
                'key' => $key,
                'request_hash' => $hash,
                'status_code' => $response->getStatusCode(),
                'response_body' => (string) $response->getContent(),
                'created_at' => now(),
            ]);
        }

        return $response;
    }
}
