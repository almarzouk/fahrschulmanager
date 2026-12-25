<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Exams\RecordExamResult;
use App\Actions\Exams\RegisterExam;
use App\Http\Controllers\Controller;
use App\Models\Exam;
use App\Models\Student;
use App\Services\ExamReadiness;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class ExamController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $data = $request->validate(['month' => ['nullable', 'date_format:Y-m']]);
        $month = isset($data['month']) ? CarbonImmutable::createFromFormat('!Y-m', $data['month']) : null;
        $scope = $request->query('scope', 'upcoming');
        $exams = Exam::with('student:id,first_name,last_name,number,license_class_id', 'student.licenseClass:id,code', 'instructor:id,first_name,last_name')
            ->when($scope === 'upcoming', fn ($q) => $q->whereNull('result')->orderBy('scheduled_at'))
            ->when($scope === 'recent', fn ($q) => $q->whereNotNull('result')->orderByDesc('scheduled_at'))
            ->when($request->query('type'), fn ($q, $t) => $q->where('type', $t))
            ->when($month, fn ($q, $m) => $q->whereBetween('scheduled_at', [$m, $m->endOfMonth()]))
            ->paginate(min((int) $request->query('per_page', 25), 100));

        return response()->json($exams->through(fn (Exam $e) => $this->present($e)));
    }

    public function readiness(Student $student, ExamReadiness $readiness): JsonResponse
    {
        Gate::authorize('view', $student);

        return response()->json(['data' => $readiness->check($student)]);
    }

    public function store(Request $request, RegisterExam $register): JsonResponse
    {
        $school = $request->user()->school_id;
        $data = $request->validate([
            'student_id' => ['required', Rule::exists('students', 'id')->where('school_id', $school)],
            'type' => ['required', 'in:theory,practical'],
            'scheduled_at' => ['required', 'date', 'after:now'],
            'organization' => ['required', 'string', 'max:40'],
            'location' => ['nullable', 'string', 'max:160'],
            'instructor_id' => ['nullable', Rule::exists('instructors', 'id')->where('school_id', $school)],
        ]);
        $exam = $register->handle(Student::findOrFail($data['student_id']), $data['type'], CarbonImmutable::parse($data['scheduled_at']),
            $data['organization'], $data['location'] ?? null, $data['instructor_id'] ?? null);

        return response()->json(['data' => $this->present($exam->load('student.licenseClass', 'instructor'))], 201);
    }

    public function result(Request $request, Exam $exam, RecordExamResult $record): JsonResponse
    {
        $data = $request->validate(['result' => ['required', 'in:passed,failed,absent'], 'note' => ['nullable', 'string', 'max:255']]);

        return response()->json(['data' => $this->present($record->handle($exam, $data['result'], $data['note'] ?? null)->load('student.licenseClass', 'instructor'))]);
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Exam $e): array
    {
        return [
            'id' => $e->id,
            'type' => $e->type,
            'attempt' => $e->attempt,
            'scheduled_at' => $e->scheduled_at->toIso8601String(),
            'organization' => $e->organization,
            'location' => $e->location,
            'result' => $e->result,
            'note' => $e->note,
            'student' => ['id' => $e->student->id, 'name' => $e->student->first_name.' '.$e->student->last_name,
                'number' => $e->student->number, 'license_class' => $e->student->licenseClass?->code],
            'instructor' => $e->instructor ? ['id' => $e->instructor->id, 'name' => $e->instructor->first_name.' '.$e->instructor->last_name] : null,
        ];
    }
}
