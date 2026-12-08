<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;

/**
 * Rebuilds the demo database from scratch every night so that changes made
 * with the private accounts do not pile up. Runs only when DEMO_MODE is on.
 */
class DemoReset extends Command
{
    protected $signature = 'demo:reset {--force : Required, the command wipes the database}';

    protected $description = 'Reset the demo database to the synthetic seed data';

    public function handle(): int
    {
        if (! config('fahrschule.demo_mode')) {
            $this->error('DEMO_MODE is off; refusing to reset.');

            return self::FAILURE;
        }
        if (! $this->option('force')) {
            $this->error('Pass --force to confirm.');

            return self::FAILURE;
        }
        $started = microtime(true);
        Artisan::call('migrate:fresh', ['--force' => true, '--seed' => true], $this->output);
        Cache::flush();
        $this->info(sprintf('Demo data reset in %.1f s.', microtime(true) - $started));

        return self::SUCCESS;
    }
}
