<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        // Catch N+1 queries, silently discarded attributes and missing attributes early.
        Model::shouldBeStrict(! $this->app->isProduction());

        $disabled = (bool) config('fahrschule.throttle_disabled');
        $limit = fn (int $perMinute) => $disabled ? Limit::none() : Limit::perMinute($perMinute);

        RateLimiter::for('login', fn (Request $r) => [
            $limit(10)->by('login-ip:'.$r->ip()),
            $limit(5)->by('login-mail:'.strtolower((string) $r->input('email'))),
        ]);
        RateLimiter::for('enroll', fn (Request $r) => $limit(5)->by('enroll:'.$r->ip()));
        RateLimiter::for('public', fn (Request $r) => $limit(120)->by('public:'.$r->ip()));
        RateLimiter::for('api', fn (Request $r) => $limit(300)->by('api:'.($r->user()->id ?? $r->ip())));
    }
}
