<?php

namespace App\Http\Controllers\Api\V1;

use App\Actions\Finance\CancelInvoice;
use App\Actions\Finance\CreateInvoice;
use App\Actions\Finance\RecordPayment;
use App\Http\Controllers\Controller;
use App\Http\Resources\InvoiceResource;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\Student;
use App\Services\Dunning;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class FinanceController extends Controller
{
    public function invoices(Request $request): AnonymousResourceCollection
    {
        $request->validate(['status' => ['nullable', 'in:open,paid,cancelled,overdue']]);
        $q = trim((string) $request->query('q'));
        $page = Invoice::with('student:id,first_name,last_name,number', 'dunningNotices')
            ->when($request->query('status') === 'overdue', fn ($w) => $w->where('status', 'open')->whereDate('due_on', '<', now()))
            ->when(in_array($request->query('status'), ['open', 'paid', 'cancelled'], true), fn ($w) => $w->where('status', $request->query('status')))
            ->when($q !== '', fn ($w) => $w->where(fn ($w) => $w->where('number', 'like', "%$q%")
                ->orWhereHas('student', fn ($s) => $s->where('last_name', 'like', "%$q%"))))
            ->orderByDesc('issued_on')->orderByDesc('id')
            ->paginate(min((int) $request->query('per_page', 25), 100));

        return InvoiceResource::collection($page);
    }

    public function invoice(Invoice $invoice): InvoiceResource
    {
        Gate::authorize('view', $invoice);

        return new InvoiceResource($invoice->load('lines', 'student', 'dunningNotices'));
    }

    public function createInvoice(Student $student, CreateInvoice $create): JsonResponse
    {
        Gate::authorize('manage', $student);

        return response()->json(['data' => new InvoiceResource($create->handle($student)->load('lines', 'student'))], 201);
    }

    public function cancelInvoice(Request $request, Invoice $invoice, CancelInvoice $cancel): JsonResponse
    {
        $data = $request->validate(['reason' => ['required', 'string', 'min:5', 'max:255']]);

        return response()->json(['data' => new InvoiceResource($cancel->handle($invoice, $data['reason'])->load('lines', 'student'))], 201);
    }

    public function payments(Request $request): JsonResponse
    {
        $page = Payment::with('student:id,first_name,last_name,number', 'invoice:id,number')
            ->orderByDesc('paid_on')->orderByDesc('id')
            ->paginate(min((int) $request->query('per_page', 25), 100));

        return response()->json($page);
    }

    public function storePayment(Request $request, RecordPayment $record): JsonResponse
    {
        $school = $request->user()->school_id;
        $data = $request->validate([
            'student_id' => ['required', Rule::exists('students', 'id')->where('school_id', $school)],
            'invoice_id' => ['nullable', Rule::exists('invoices', 'id')->where('school_id', $school)->where('student_id', $request->input('student_id'))],
            'amount_cents' => ['required', 'integer', 'min:1', 'max:10000000'],
            'method' => ['required', 'in:transfer,cash,card'],
            'paid_on' => ['required', 'date', 'before_or_equal:today'],
            'reference' => ['nullable', 'string', 'max:120'],
        ]);
        $payment = $record->handle(Student::findOrFail($data['student_id']), $data['amount_cents'], $data['method'], $data['paid_on'], $data['invoice_id'] ?? null, $data['reference'] ?? null);

        return response()->json(['data' => $payment], 201);
    }

    public function dunning(Dunning $dunning): JsonResponse
    {
        return response()->json(['data' => InvoiceResource::collection($dunning->overdue()->load('student', 'dunningNotices'))]);
    }

    public function runDunning(Dunning $dunning): JsonResponse
    {
        return response()->json(['data' => ['sent' => $dunning->run()]]);
    }
}
