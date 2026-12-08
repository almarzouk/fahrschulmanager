<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AppNotification;
use App\Models\Branch;
use App\Models\Instructor;
use App\Models\LessonType;
use App\Models\LicenseClass;
use App\Models\Skill;
use App\Models\TheoryTopic;
use App\Models\Vehicle;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MetaController extends Controller
{
    public function meta(Request $request): JsonResponse
    {
        $staffOrInstructor = $request->user()->role->value !== 'student';

        return response()->json(['data' => [
            'license_classes' => LicenseClass::orderBy('sort')->get(),
            'lesson_types' => LessonType::orderBy('id')->get(),
            'skills' => Skill::orderBy('sort')->get(),
            'theory_topics' => TheoryTopic::orderBy('kind')->orderBy('number')->get(),
            'branches' => Branch::orderBy('name')->get(['id', 'name', 'city']),
            'instructors' => $staffOrInstructor
                ? Instructor::where('is_active', true)->orderBy('last_name')->get(['id', 'first_name', 'last_name', 'color', 'branch_id', 'license_classes'])
                : [],
            'vehicles' => $staffOrInstructor ? Vehicle::where('is_active', true)->orderBy('plate')->get(['id', 'plate', 'make', 'model', 'branch_id', 'license_class', 'transmission']) : [],
        ]]);
    }

    public function notifications(Request $request): JsonResponse
    {
        $items = AppNotification::where('user_id', $request->user()->id)->orderByDesc('id')->limit(30)->get();

        return response()->json([
            'data' => $items,
            'meta' => ['unread' => AppNotification::where('user_id', $request->user()->id)->whereNull('read_at')->count()],
        ]);
    }

    public function readNotifications(Request $request): JsonResponse
    {
        AppNotification::where('user_id', $request->user()->id)->whereNull('read_at')->update(['read_at' => now()]);

        return response()->json(null, 204);
    }

    public function health(): JsonResponse
    {
        DB::select('SELECT 1');

        return response()->json(['status' => 'ok', 'time' => now()->toIso8601String()]);
    }
}
