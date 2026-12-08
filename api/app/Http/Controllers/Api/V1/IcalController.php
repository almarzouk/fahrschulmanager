<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\DrivingLesson;
use App\Models\User;
use App\Support\Tenant;
use Illuminate\Http\Response;

/**
 * Read-only iCal feed per user, addressed by a long random token so calendar
 * apps can subscribe without a session. Holds no names of other students.
 */
class IcalController extends Controller
{
    public function feed(string $token): Response
    {
        abort_unless(strlen($token) >= 32, 404);
        $user = User::where('ical_token', $token)->where('is_active', true)->firstOrFail();

        return Tenant::run($user->school_id, function () use ($user) {
            $query = DrivingLesson::with('lessonType', 'student', 'instructor', 'branch')
                ->where('status', 'booked')->where('starts_at', '>', now()->subDays(7))->where('starts_at', '<', now()->addDays(60));
            if ($user->role === Role::Instructor) {
                $query->where('instructor_id', $user->instructor?->id ?? 0);
            } elseif ($user->role === Role::Student) {
                $query->where('student_id', $user->student?->id ?? 0);
            } else {
                abort(404);
            }

            $lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//FahrschulManager//DE', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Fahrstunden'];
            foreach ($query->orderBy('starts_at')->get() as $l) {
                $summary = $user->role === Role::Instructor
                    ? $l->lessonType->name_de.': '.$l->student->first_name.' '.mb_substr($l->student->last_name, 0, 1).'.'
                    : $l->lessonType->name_de.' mit '.$l->instructor->first_name.' '.$l->instructor->last_name;
                $lines[] = 'BEGIN:VEVENT';
                $lines[] = 'UID:lesson-'.$l->id.'@fahrschulmanager';
                $lines[] = 'DTSTAMP:'.now()->utc()->format('Ymd\THis\Z');
                $lines[] = 'DTSTART:'.$l->starts_at->copy()->utc()->format('Ymd\THis\Z');
                $lines[] = 'DTEND:'.$l->ends_at->copy()->utc()->format('Ymd\THis\Z');
                $lines[] = 'SUMMARY:'.addcslashes($summary, ',;\\');
                $lines[] = 'LOCATION:'.addcslashes($l->branch->street.', '.$l->branch->city, ',;\\');
                $lines[] = 'END:VEVENT';
            }
            $lines[] = 'END:VCALENDAR';

            return response(implode("\r\n", $lines)."\r\n", 200, ['Content-Type' => 'text/calendar; charset=utf-8']);
        });
    }
}
