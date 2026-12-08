<?php

namespace App\Console\Commands;

use App\Models\DrivingLesson;
use App\Models\School;
use App\Services\Notifier;
use App\Support\Tenant;
use Illuminate\Console\Command;

/**
 * In-app reminder about 24 hours before each booked lesson; sent once.
 */
class SendLessonReminders extends Command
{
    protected $signature = 'lessons:remind';

    protected $description = 'Remind students of lessons starting in the next 24 hours';

    public function handle(Notifier $notifier): int
    {
        $sent = 0;
        foreach (School::all() as $school) {
            Tenant::run($school->id, function () use ($notifier, &$sent) {
                DrivingLesson::with('student.user', 'branch')
                    ->where('status', 'booked')->whereNull('reminded_at')
                    ->whereBetween('starts_at', [now(), now()->addDay()])
                    ->each(function (DrivingLesson $lesson) use ($notifier, &$sent) {
                        $user = $lesson->student?->user;
                        if ($user) {
                            app()->setLocale($user->locale ?? 'de');
                            $notifier->notify($user, 'reminder', __('notify.reminder_title'), __('notify.reminder_body', [
                                'date' => $lesson->starts_at->timezone('Europe/Berlin')->format('d.m.Y H:i'),
                                'place' => $lesson->branch->name ?? '',
                            ]), '/portal/termine');
                            $sent++;
                        }
                        $lesson->forceFill(['reminded_at' => now()])->save();
                    });
            });
        }
        $this->info("Reminders sent: $sent");

        return self::SUCCESS;
    }
}
