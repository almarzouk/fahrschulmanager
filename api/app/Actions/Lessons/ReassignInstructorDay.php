<?php

namespace App\Actions\Lessons;

use App\Exceptions\DomainRuleException;
use App\Models\DrivingLesson;
use App\Models\Instructor;
use App\Services\AuditLogger;
use App\Services\BookingGuard;
use App\Services\Notifier;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

/**
 * Instructor falls ill: move that day's open lessons to a colleague. All or
 * nothing: if any lesson clashes, nothing is moved and the clash is reported.
 */
class ReassignInstructorDay
{
    public function __construct(private BookingGuard $guard, private Notifier $notifier, private AuditLogger $audit) {}

    /**
     * @return array{moved: int}
     */
    public function handle(Instructor $from, Instructor $to, CarbonImmutable $day): array
    {
        if ($from->id === $to->id) {
            throw new DomainRuleException('same_instructor');
        }

        return DB::transaction(function () use ($from, $to, $day) {
            [$first, $second] = $from->id < $to->id ? [$from, $to] : [$to, $from];
            Instructor::whereKey($first->id)->lockForUpdate()->first();
            Instructor::whereKey($second->id)->lockForUpdate()->first();

            $lessons = DrivingLesson::where('instructor_id', $from->id)
                ->whereDate('starts_at', $day->toDateString())
                ->where('status', 'booked')
                ->orderBy('starts_at')
                ->with('student.licenseClass', 'student.user')
                ->get();

            foreach ($lessons as $lesson) {
                if (! in_array($lesson->student->licenseClass->code, $to->license_classes, true)) {
                    throw new DomainRuleException('instructor_not_qualified');
                }
                $this->guard->assertNoConflicts($to, null, null, $lesson->starts_at, $lesson->ends_at, $lesson->id);
                $lesson->update(['instructor_id' => $to->id, 'branch_id' => $to->branch_id]);
            }

            foreach ($lessons as $lesson) {
                $this->notifier->notify(
                    $lesson->student->user,
                    'lesson_reassigned',
                    __('notify.reassigned_title'),
                    __('notify.reassigned_body', [
                        'date' => $lesson->starts_at->format('d.m.Y H:i'),
                        'name' => $to->first_name.' '.$to->last_name,
                    ]),
                    '/portal/lessons',
                );
            }
            $this->audit->log('instructor.day_reassigned', $from, ['to' => $to->id, 'day' => $day->toDateString(), 'moved' => $lessons->count()]);

            return ['moved' => $lessons->count()];
        });
    }
}
