<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Message;
use App\Models\Student;
use App\Services\Notifier;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

/**
 * One conversation per student between the office and the student.
 */
class MessageController extends Controller
{
    public function threads(): JsonResponse
    {
        $latest = Message::selectRaw('student_id, MAX(id) AS last_id')->groupBy('student_id');
        $threads = Message::joinSub($latest, 'l', fn ($j) => $j->on('messages.id', '=', 'l.last_id'))
            ->with('student:id,first_name,last_name,number')
            ->orderByDesc('messages.id')->limit(100)->get(['messages.*']);
        $unread = Message::where('direction', 'to_office')->whereNull('read_at')
            ->selectRaw('student_id, COUNT(*) AS n')->groupBy('student_id')->pluck('n', 'student_id');

        return response()->json(['data' => $threads->map(fn (Message $m) => [
            'student' => ['id' => $m->student->id, 'name' => $m->student->first_name.' '.$m->student->last_name, 'number' => $m->student->number],
            'last_message' => mb_strimwidth($m->body, 0, 120, '…'),
            'last_at' => $m->created_at?->toIso8601String(),
            'direction' => $m->direction,
            'unread' => (int) ($unread[$m->student_id] ?? 0),
        ])]);
    }

    public function index(Request $request, Student $student): JsonResponse
    {
        Gate::authorize('viewFinance', $student); // office or the student themself
        $mine = $request->user()->isStaff() ? 'to_office' : 'to_student';
        Message::where('student_id', $student->id)->where('direction', $mine)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(['data' => Message::with('sender:id,name')->where('student_id', $student->id)
            ->orderBy('id')->limit(300)->get()->map(fn (Message $m) => [
                'id' => $m->id, 'body' => $m->body, 'direction' => $m->direction,
                'sender' => $m->sender?->name, 'created_at' => $m->created_at?->toIso8601String(), 'read_at' => $m->read_at?->toIso8601String(),
            ])]);
    }

    public function store(Request $request, Student $student, Notifier $notifier): JsonResponse
    {
        Gate::authorize('viewFinance', $student);
        $data = $request->validate(['body' => ['required', 'string', 'min:1', 'max:2000']]);
        $fromOffice = $request->user()->isStaff();
        $message = Message::create([
            'school_id' => $student->school_id,
            'student_id' => $student->id,
            'sender_id' => $request->user()->id,
            'direction' => $fromOffice ? 'to_student' : 'to_office',
            'body' => $data['body'],
            'created_at' => now(),
        ]);
        if ($fromOffice) {
            $notifier->notify($student->user, 'message', __('notify.message_title'), mb_strimwidth($data['body'], 0, 140, '…'), '/portal/messages');
        }

        return response()->json(['data' => $message], 201);
    }
}
