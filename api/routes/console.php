<?php

use Illuminate\Support\Facades\Schedule;

Schedule::command('lessons:remind')->everyFifteenMinutes()->withoutOverlapping();
Schedule::command('dunning:run')->dailyAt('06:30')->timezone('Europe/Berlin')->withoutOverlapping();
Schedule::command('queue:prune-failed --hours=168')->daily();

// Nightly demo reset; the time differs from the other demos on the same server.
Schedule::command('demo:reset --force')->dailyAt(config('fahrschule.demo_reset_at'))->timezone('Europe/Berlin')
    ->when(fn () => config('fahrschule.demo_mode'))->withoutOverlapping();
