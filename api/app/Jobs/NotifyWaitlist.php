<?php

namespace App\Jobs;

use App\Models\DrivingLesson;
use App\Models\WaitlistEntry;
use App\Services\Notifier;
use App\Support\Tenant;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * A slot became free: tell the students waiting for that instructor and day.
 */
class NotifyWaitlist implements ShouldQueue
{
    use Queueable;

    public function __construct(public int $lessonId) {}

    public function handle(Notifier $notifier): void
    {
        $lesson = DrivingLesson::withoutGlobalScopes()->find($this->lessonId);
        if (! $lesson) {
            return;
        }
        Tenant::run($lesson->school_id, function () use ($lesson, $notifier) {
            $entries = WaitlistEntry::where('instructor_id', $lesson->instructor_id)
                ->whereDate('wanted_on', $lesson->starts_at->toDateString())
                ->whereNull('notified_at')
                ->with('student.user')
                ->get();
            foreach ($entries as $entry) {
                $notifier->notify(
                    $entry->student->user,
                    'waitlist_slot',
                    __('notify.waitlist_title'),
                    __('notify.waitlist_body', ['date' => $lesson->starts_at->format('d.m.Y H:i')]),
                    '/portal/book',
                );
                $entry->update(['notified_at' => now()]);
            }
        });
    }
}
