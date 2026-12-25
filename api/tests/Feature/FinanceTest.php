<?php

namespace Tests\Feature;

use App\Models\AccountEntry;
use App\Models\DrivingLesson;
use App\Models\Invoice;
use App\Models\LessonType;
use App\Models\Payment;
use App\Models\Student;
use App\Services\Ledger;
use App\Services\Settlement;
use Tests\TestCase;

class FinanceTest extends TestCase
{
    private function studentWithoutOpenCharges(): Student
    {
        $this->as('office@alpha.test');
        $s = $this->student();
        if (AccountEntry::where('student_id', $s->id)->where('type', 'charge')->whereNull('invoice_id')->exists()) {
            $this->postJson("/api/v1/students/{$s->id}/invoices")->assertCreated();
        }
        // Settle older invoices so new credits are not used for them first (FIFO).
        $open = (int) Invoice::where('student_id', $s->id)->where('status', 'open')->sum(\DB::raw('gross_cents - paid_cents'));
        if ($open > 0) {
            $this->postJson('/api/v1/payments', ['student_id' => $s->id, 'amount_cents' => $open, 'method' => 'cash', 'paid_on' => now()->toDateString()])->assertCreated();
        }
        // Some seeded students have a prepaid deposit (who does depends on the day of the seed). Use it up, or it would pay the next invoice by itself.
        $credit = app(Settlement::class)->availableCredit($s);
        if ($credit > 0) {
            app(Ledger::class)->charge($s, $credit, 'Guthaben verrechnet', ['vat_rate_bp' => 1900, 'price_key' => 'practice']);
            $this->postJson("/api/v1/students/{$s->id}/invoices")->assertCreated();
        }

        return $s;
    }

    public function test_completing_a_lesson_charges_it_and_locks_it(): void
    {
        $s = $this->studentWithoutOpenCharges();
        $ida = $this->instructor('ida@alpha.test');
        $at = now()->subMinutes(10)->startOfMinute();
        $lesson = DrivingLesson::create(['school_id' => $s->school_id, 'branch_id' => $s->branch_id, 'student_id' => $s->id, 'instructor_id' => $ida->id,
            'lesson_type_id' => LessonType::where('code', 'highway')->value('id'), 'starts_at' => $at, 'ends_at' => $at->copy()->addMinutes(45), 'minutes' => 45, 'status' => 'booked']);
        $before = app(Ledger::class)->balance($s);

        $this->as('ida@alpha.test');
        $this->postJson("/api/v1/lessons/{$lesson->id}/complete", [
            'notes' => 'Auffahren gut.', 'ratings' => [['skill_id' => 1, 'rating' => 4]],
            'signer_name' => 'Test Person', 'signature_svg' => '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0 L10 10"/></svg>',
        ])->assertOk()->assertJsonPath('data.status', 'completed')->assertJsonPath('data.locked', true);
        $this->assertSame($before + 8500, app(Ledger::class)->balance($s));

        // Signed lessons are not documented twice; corrections are separate entries.
        $this->postJson("/api/v1/lessons/{$lesson->id}/complete", ['signer_name' => 'x', 'signature_svg' => '<svg></svg>'])->assertStatus(422);
        $this->postJson("/api/v1/lessons/{$lesson->id}/corrections", ['field' => 'instructor_notes', 'new_value' => 'Auffahren sehr gut.', 'reason' => 'Tippfehler korrigiert'])->assertCreated();
        $this->assertSame('Auffahren gut.', $lesson->fresh()->instructor_notes);
    }

    public function test_signature_with_script_is_rejected(): void
    {
        $s = $this->student();
        $at = now()->subMinutes(5);
        $lesson = DrivingLesson::create(['school_id' => $s->school_id, 'branch_id' => $s->branch_id, 'student_id' => $s->id, 'instructor_id' => $this->instructor('ida@alpha.test')->id,
            'lesson_type_id' => LessonType::where('code', 'practice')->value('id'), 'starts_at' => $at, 'ends_at' => $at->copy()->addMinutes(45), 'minutes' => 45, 'status' => 'booked']);
        $this->as('ida@alpha.test');
        $this->postJson("/api/v1/lessons/{$lesson->id}/complete", ['signer_name' => 'X', 'signature_svg' => '<svg onload="alert(1)"></svg>'])->assertStatus(422);
    }

    public function test_invoice_payment_and_cancellation_follow_gobd(): void
    {
        $s = $this->studentWithoutOpenCharges();
        app(Ledger::class)->charge($s, 6500, 'Übungsfahrt', ['vat_rate_bp' => 1900, 'price_key' => 'practice']);
        app(Ledger::class)->charge($s, 9900, 'Prüfungsgebühr', ['vat_rate_bp' => 0, 'price_key' => 'theory_exam']);

        $invoice = $this->postJson("/api/v1/students/{$s->id}/invoices")->assertCreated()->json('data');
        $this->assertSame(16400, $invoice['gross_cents']);
        $this->assertSame(1038, $invoice['vat_cents']);
        $this->assertStringStartsWith('RE-'.now()->year.'-', $invoice['number']);
        $this->postJson("/api/v1/students/{$s->id}/invoices")->assertStatus(422)->assertJsonPath('code', 'nothing_to_invoice');

        // Pay with an idempotency key twice: only one payment is booked.
        $payload = ['student_id' => $s->id, 'invoice_id' => $invoice['id'], 'amount_cents' => $invoice['open_cents'], 'method' => 'transfer', 'paid_on' => now()->toDateString()];
        $this->withHeader('Idempotency-Key', 'pay-'.$invoice['id'])->postJson('/api/v1/payments', $payload)->assertCreated();
        $this->withHeader('Idempotency-Key', 'pay-'.$invoice['id'])->postJson('/api/v1/payments', $payload)->assertCreated()->assertHeader('Idempotent-Replayed', 'true');
        $this->assertSame(1, Payment::where('invoice_id', $invoice['id'])->count());
        $this->assertSame('paid', Invoice::find($invoice['id'])->status);

        $this->flushHeaders();

        // Cancelling creates a negative counter-invoice; the original stays unchanged.
        $storno = $this->postJson("/api/v1/invoices/{$invoice['id']}/cancel", ['reason' => 'Falscher Betrag'])->assertCreated()->json('data');
        $this->assertSame(-16400, $storno['gross_cents']);
        $this->assertSame('cancellation', $storno['kind']);
        $original = Invoice::find($invoice['id']);
        $this->assertSame('cancelled', $original->status);
        $this->assertSame(16400, $original->gross_cents);
        $this->assertSame(2, AccountEntry::where('student_id', $s->id)->where('type', 'charge')->whereNull('invoice_id')->count());

        // Re-invoicing uses the payment already made as credit.
        $again = $this->postJson("/api/v1/students/{$s->id}/invoices")->assertCreated()->json('data');
        $this->assertSame('paid', $again['status']);
    }

    public function test_dunning_runs_in_stages(): void
    {
        $s = $this->studentWithoutOpenCharges();
        app(Ledger::class)->charge($s, 6500, 'Übungsfahrt', ['vat_rate_bp' => 1900]);
        $id = $this->postJson("/api/v1/students/{$s->id}/invoices")->json('data.id');
        if (Invoice::find($id)->status === 'paid') {
            $this->markTestSkipped('Student had prepaid credit.');
        }
        Invoice::whereKey($id)->update(['due_on' => now()->subDays(25)->toDateString()]);
        $this->postJson('/api/v1/dunning/run')->assertOk();
        $this->assertSame(1, (int) Invoice::find($id)->dunningNotices()->max('level'));
        $this->postJson('/api/v1/dunning/run')->assertOk();
        $this->assertSame(2, (int) Invoice::find($id)->dunningNotices()->max('level'));
        $this->postJson('/api/v1/dunning/run')->assertOk();
        $this->assertSame(2, (int) Invoice::find($id)->dunningNotices()->max('level'), 'level 3 only after 35 days');
    }
}
