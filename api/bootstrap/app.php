<?php

use App\Exceptions\DomainRuleException;
use App\Http\Middleware\DemoReadOnly;
use App\Http\Middleware\EnsureRole;
use App\Http\Middleware\Idempotency;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\SetTenant;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * Every API error is answered as RFC 9457 problem details:
 * { type, title, status, detail, code, errors? }.
 */
$problem = function (int $status, string $code, ?string $detail = null, array $extra = []) {
    return response()->json(array_merge([
        'type' => 'https://fahrschulmanager.example/problems/'.$code,
        'title' => __('rules.'.$code) !== 'rules.'.$code ? __('rules.'.$code) : $code,
        'status' => $status,
        'detail' => $detail ?? (__('rules.'.$code) !== 'rules.'.$code ? __('rules.'.$code) : null),
        'code' => $code,
    ], $extra), $status, ['Content-Type' => 'application/problem+json']);
};

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->statefulApi();
        $middleware->trustProxies(at: ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', '127.0.0.1']);
        $middleware->api(prepend: [SetLocale::class], append: [SecurityHeaders::class]);
        // Tenant must be known before route model binding, so bound models are tenant-scoped.
        $middleware->prependToPriorityList(before: SubstituteBindings::class, prepend: SetTenant::class);
        $middleware->alias([
            'tenant' => SetTenant::class,
            'role' => EnsureRole::class,
            'demo' => DemoReadOnly::class,
            'idempotent' => Idempotency::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) use ($problem): void {
        $exceptions->shouldRenderJsonWhen(fn (Request $request) => $request->is('api/*') || $request->expectsJson());
        $exceptions->dontReport([DomainRuleException::class]);

        $exceptions->render(fn (DomainRuleException $e) => $problem($e->status, $e->rule, $e->getMessage(), $e->extra));
        $exceptions->render(fn (ValidationException $e) => $problem(422, 'validation', null, ['errors' => $e->errors()]));
        $exceptions->render(fn (AuthenticationException $e) => $problem(401, 'unauthenticated'));
        $exceptions->render(fn (AuthorizationException|AccessDeniedHttpException $e) => $problem(403, 'forbidden'));
        $exceptions->render(fn (ModelNotFoundException|NotFoundHttpException $e) => $problem(404, 'not_found'));
        $exceptions->render(fn (ThrottleRequestsException $e) => $problem(429, 'too_many_requests'));
        $exceptions->render(function (Throwable $e, Request $request) use ($problem) {
            if (! $request->is('api/*') || config('app.debug')) {
                return null;
            }
            if ($e instanceof HttpExceptionInterface) {
                return $problem($e->getStatusCode(), 'http_'.$e->getStatusCode());
            }

            return $problem(500, 'server_error');
        });
    })->create();
