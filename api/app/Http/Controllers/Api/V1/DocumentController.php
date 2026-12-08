<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\DrivingLesson;
use App\Models\Instructor;
use App\Models\Invoice;
use App\Models\Student;
use App\Models\TheoryAttendance;
use App\Services\ExamReadiness;
use App\Services\PriceResolver;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Gate;

/**
 * PDF documents rendered from Blade views. Generated on request: they are
 * small, and the data they show is already final (signed lessons, issued invoices).
 */
class DocumentController extends Controller
{
    public function contract(Student $student, PriceResolver $prices): Response
    {
        Gate::authorize('viewFinance', $student);
        $student->load('school', 'licenseClass', 'guardian', 'contract.priceList.items', 'branch');
        $list = $student->contract?->priceList ?? $prices->currentList($student->license_class_id);

        return $this->pdf('pdf.contract', ['student' => $student, 'contract' => $student->contract, 'prices' => $list?->items ?? collect()],
            'Ausbildungsvertrag-'.$student->number.'.pdf');
    }

    public function invoice(Invoice $invoice): Response
    {
        Gate::authorize('view', $invoice);
        $invoice->load('lines', 'school', 'cancels');

        return $this->pdf('pdf.invoice', ['invoice' => $invoice, 'school' => $invoice->school], $invoice->number.'.pdf');
    }

    /**
     * Ausbildungsnachweis: every completed lesson with type, duration, instructor and signature status.
     */
    public function trainingRecord(Student $student, ExamReadiness $readiness): Response
    {
        Gate::authorize('view', $student);
        $student->load('school', 'licenseClass');
        $lessons = DrivingLesson::with('lessonType', 'instructor', 'signature')->where('student_id', $student->id)
            ->where('status', 'completed')->orderBy('starts_at')->get();
        $theory = TheoryAttendance::with('session.topic', 'session.instructor')->where('student_id', $student->id)
            ->where('status', 'attended')->get()->sortBy(fn ($a) => $a->session->starts_at);

        return $this->pdf('pdf.training-record', [
            'student' => $student, 'lessons' => $lessons, 'theory' => $theory, 'readiness' => $readiness->check($student),
        ], 'Ausbildungsnachweis-'.$student->number.'.pdf');
    }

    /**
     * Tagesnachweis of one instructor for one day.
     */
    public function dailyRecord(Request $request, Instructor $instructor): Response
    {
        $user = $request->user();
        abort_unless($user->isStaff() || $user->instructor?->id === $instructor->id, 403);
        $day = CarbonImmutable::parse($request->query('date', today()->toDateString()));
        $lessons = DrivingLesson::with('student', 'lessonType', 'vehicle')->where('instructor_id', $instructor->id)
            ->whereDate('starts_at', $day)->where('status', 'completed')->orderBy('starts_at')->get();

        return $this->pdf('pdf.daily-record', ['instructor' => $instructor->load('school'), 'day' => $day, 'lessons' => $lessons],
            'Tagesnachweis-'.$instructor->last_name.'-'.$day->toDateString().'.pdf');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function pdf(string $view, array $data, string $filename): Response
    {
        return Pdf::loadView($view, $data)->setPaper('a4')->download($filename);
    }
}
