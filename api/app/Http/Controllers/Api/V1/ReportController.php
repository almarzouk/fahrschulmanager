<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\DrivingLesson;
use App\Models\Enrollment;
use App\Models\Exam;
use App\Models\Instructor;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\PriceList;
use App\Models\Student;
use App\Models\Vehicle;
use App\Services\Dunning;
use App\Services\LessonTrends;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportController extends Controller
{
    /**
     * Office start page: today's lessons, open tasks and warnings.
     */
    public function dashboard(Dunning $dunning): JsonResponse
    {
        $today = DrivingLesson::with('student:id,first_name,last_name', 'instructor:id,first_name,last_name,color', 'lessonType', 'vehicle:id,plate')
            ->whereDate('starts_at', today())->whereIn('status', ['booked', 'completed'])->orderBy('starts_at')->get();

        return response()->json(['data' => [
            'today' => [
                'lessons' => $today->count(),
                'completed' => $today->where('status', 'completed')->count(),
                'items' => $today->map(fn ($l) => [
                    'id' => $l->id, 'starts_at' => $l->starts_at->toIso8601String(), 'ends_at' => $l->ends_at->toIso8601String(),
                    'status' => $l->status, 'student' => $l->student->first_name.' '.$l->student->last_name,
                    'instructor' => $l->instructor->first_name.' '.$l->instructor->last_name, 'color' => $l->instructor->color,
                    'type' => $l->lessonType->name_de, 'type_en' => $l->lessonType->name_en, 'plate' => $l->vehicle?->plate,
                ]),
            ],
            'counts' => [
                'active_students' => Student::whereIn('status', ['active', 'exam_ready'])->count(),
                'pending_enrollments' => Enrollment::where('status', 'pending')->count(),
                'exams_next_14_days' => Exam::whereNull('result')->whereBetween('scheduled_at', [now(), now()->addDays(14)])->count(),
                'overdue_invoices' => $dunning->overdue()->count(),
                'open_cents' => (int) Invoice::where('kind', 'invoice')->where('status', 'open')->sum(DB::raw('gross_cents - paid_cents')),
                'unread_messages' => DB::table('messages')->where('school_id', request()->user()->school_id)->where('direction', 'to_office')->whereNull('read_at')->count(),
            ],
            'warnings' => [
                'hu_due' => Vehicle::where('is_active', true)->whereDate('hu_due_on', '<=', now()->addDays(30))->get(['id', 'plate', 'hu_due_on']),
                'absent_today' => Instructor::whereHas('absences', fn ($q) => $q->whereDate('starts_on', '<=', today())->whereDate('ends_on', '>=', today()))
                    ->get(['id', 'first_name', 'last_name']),
            ],
        ]]);
    }

    /**
     * Charts of the office start page: lessons, lost lessons and exam results over
     * time, utilisation of the last 28 days. No amounts of money (owner only, see kpis).
     */
    public function trends(Request $request, LessonTrends $trends): JsonResponse
    {
        $data = $request->validate([
            'weeks' => ['nullable', 'integer', 'between:4,52'],
            'branch_id' => ['nullable', 'integer'],
            'instructor_id' => ['nullable', 'integer'],
        ]);
        $filter = [(int) ($data['branch_id'] ?? 0) ?: null, (int) ($data['instructor_id'] ?? 0) ?: null];
        $weeks = (int) ($data['weeks'] ?? 12);

        return response()->json(['data' => [
            'weeks' => $trends->weekly($weeks, ...$filter),
            // All instructors of the branch, so the chosen one can be compared.
            'instructors' => $trends->utilization($filter[0]),
            'exams' => $trends->exams($weeks, ...$filter),
        ]]);
    }

    public function kpis(Request $request): JsonResponse
    {
        $year = (int) $request->query('year', now()->year);

        $passRates = Exam::whereYear('scheduled_at', $year)->whereIn('result', ['passed', 'failed'])
            ->selectRaw("type, SUM(result = 'passed') AS passed, COUNT(*) AS total")->groupBy('type')->toBase()->get()
            ->mapWithKeys(fn ($r) => [$r->type => ['passed' => (int) $r->passed, 'total' => (int) $r->total,
                'rate' => $r->total ? round($r->passed / $r->total * 100, 1) : null]]);

        $revenue = Payment::whereYear('paid_on', $year)
            ->selectRaw('MONTH(paid_on) AS m, SUM(amount_cents) AS cents')->groupBy('m')->pluck('cents', 'm');

        $from = now()->subDays(27)->startOfDay();
        $utilization = Instructor::where('is_active', true)->orderBy('last_name')->get()->map(function (Instructor $i) use ($from) {
            $minutes = (int) DrivingLesson::where('instructor_id', $i->id)->where('status', 'completed')
                ->whereBetween('starts_at', [$from, now()])->sum('minutes');
            $available = (int) $i->availability()->get()->sum(fn ($a) => (strtotime($a->ends_at) - strtotime($a->starts_at)) / 60) * 4;

            return ['id' => $i->id, 'name' => $i->first_name.' '.$i->last_name, 'color' => $i->color,
                'minutes' => $minutes, 'available_minutes' => $available,
                'rate' => $available ? round($minutes / $available * 100, 1) : 0];
        });

        return response()->json(['data' => [
            'year' => $year,
            'pass_rates' => $passRates,
            'revenue_by_month' => collect(range(1, 12))->map(fn ($m) => ['month' => $m, 'cents' => (int) ($revenue[$m] ?? 0)]),
            'utilization_28_days' => $utilization,
            'students_by_status' => Student::selectRaw('status, COUNT(*) AS n')->groupBy('status')->pluck('n', 'status'),
            'lessons_by_type' => DrivingLesson::where('driving_lessons.status', 'completed')->whereYear('starts_at', $year)
                ->join('lesson_types', 'lesson_types.id', '=', 'driving_lessons.lesson_type_id')
                ->selectRaw('lesson_types.code, COUNT(*) AS n')->groupBy('lesson_types.code')->pluck('n', 'code'),
        ]]);
    }

    /**
     * Prices and pass rates in a flat CSV, prepared for the publication duty
     * planned with the 2027 reform (Mobilithek). No automatic upload.
     */
    public function mobilithek(Request $request): StreamedResponse
    {
        $school = $request->user()->school;
        $year = (int) $request->query('year', now()->year - (now()->month < 3 ? 1 : 0));
        $rates = Exam::whereYear('scheduled_at', $year)->whereIn('result', ['passed', 'failed'])
            ->join('students', 'students.id', '=', 'exams.student_id')
            ->join('license_classes', 'license_classes.id', '=', 'students.license_class_id')
            ->selectRaw("license_classes.code, exams.type, SUM(exams.result = 'passed') AS passed, COUNT(*) AS total")
            ->groupBy('license_classes.code', 'exams.type')->toBase()->get();
        $lists = PriceList::with('items', 'licenseClass')->where('is_published', true)->whereDate('valid_from', '<=', now())
            ->orderByDesc('valid_from')->get()->unique('license_class_id');

        return response()->streamDownload(function () use ($school, $year, $rates, $lists) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['fahrschule', 'ort', 'jahr', 'klasse', 'art', 'schluessel', 'wert'], ';');
            foreach ($lists as $list) {
                foreach ($list->items as $item) {
                    fputcsv($out, [$school->name, $school->city, $year, $list->licenseClass->code, 'preis_eur', $item->key, number_format($item->amount_cents / 100, 2, ',', '')], ';');
                }
            }
            foreach ($rates as $r) {
                fputcsv($out, [$school->name, $school->city, $year, $r->code, 'bestehensquote_'.$r->type, 'prozent', $r->total ? number_format($r->passed / $r->total * 100, 1, ',', '') : ''], ';');
            }
            fclose($out);
        }, 'mobilithek-'.$school->slug.'-'.$year.'.csv', ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function audit(Request $request): JsonResponse
    {
        $page = AuditLog::with('user:id,name,role')
            ->when($request->query('action'), fn ($q, $a) => $q->where('action', 'like', $a.'%'))
            ->orderByDesc('id')->paginate(min((int) $request->query('per_page', 50), 100));

        return response()->json($page);
    }
}
