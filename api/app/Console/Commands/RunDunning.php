<?php

namespace App\Console\Commands;

use App\Models\School;
use App\Services\Dunning;
use App\Support\Tenant;
use Illuminate\Console\Command;

class RunDunning extends Command
{
    protected $signature = 'dunning:run';

    protected $description = 'Create due dunning notices for every school';

    public function handle(Dunning $dunning): int
    {
        $total = 0;
        foreach (School::all() as $school) {
            $total += Tenant::run($school->id, fn () => $dunning->run());
        }
        $this->info("Dunning notices: $total");

        return self::SUCCESS;
    }
}
