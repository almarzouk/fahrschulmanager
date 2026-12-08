<?php

namespace Tests\Feature;

use App\Models\AppNotification;
use App\Models\DrivingLesson;
use App\Models\Enrollment;
use App\Models\Student;
use App\Services\Ledger;
use Tests\TestCase;

/**
 * The main journey from the plan, through the API: online application →
 * office accepts and activates the contract → student books → instructor
 * documents and signs → charged → invoice → student sees progress and invoice.
 */
class JourneyTest extends TestCase
{
    public function test_main_journey(): void
    {
        $branch = \DB::table('branches')->where('school_id', $this->school('alpha'))->value('id');
        $classB = \DB::table('license_classes')->where('code', 'B')->value('id');
        $this->postJson('/api/v1/public/schools/alpha/enrollments', [
            'branch_id' => $branch, 'license_class_id' => $classB, 'first_name' => 'Jana', 'last_name' => 'Journey',
            'birth_date' => now()->subYears(20)->toDateString(), 'email' => 'jana.journey@example.org', 'street' => 'Ring 5',
            'postal_code' => '04109', 'city' => 'Leipzig', 'privacy_accepted' => true,
        ])->assertCreated();
        $enrollment = Enrollment::withoutGlobalScopes()->where('email', 'jana.journey@example.org')->firstOrFail();

        $ida = $this->instructor('ida@alpha.test');
        $this->as('office@alpha.test');
        $accepted = $this->postJson("/api/v1/enrollments/{$enrollment->id}/accept", ['instructor_id' => $ida->id])->assertCreated()->json('data');
        $studentId = $accepted['student_id'];
        $this->postJson("/api/v1/students/{$studentId}/contract/activate")->assertOk()->assertJsonPath('data.status', 'active');
        $this->get("/api/v1/students/{$studentId}/contract.pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');

        // The student signs in with the initial password and books a free slot.
        $this->app['auth']->forgetGuards();
        $this->withHeader('Referer', 'http://localhost/')->postJson('/api/v1/auth/login', ['email' => 'jana.journey@example.org', 'password' => $accepted['initial_password']])->assertOk()
            ->assertJsonPath('data.role', 'student');
        $this->flushHeaders();
        $this->as('jana.journey@example.org');
        $slots = $this->getJson('/api/v1/portal/slots?from='.now()->addDay()->toDateString().'&to='.now()->addDays(10)->toDateString())->assertOk()->json('data');
        $this->assertNotEmpty($slots);
        $booked = $this->postJson('/api/v1/portal/bookings', ['starts_at' => $slots[0]['starts_at']])->assertCreated()->json('data');

        // Time passes: the lesson is about to start; the instructor documents it with a signature.
        DrivingLesson::whereKey($booked['id'])->update(['starts_at' => now()->subMinutes(50), 'ends_at' => now()->subMinutes(5)]);
        $this->as('ida@alpha.test');
        $day = $this->getJson('/api/v1/instructor/day')->assertOk()->json('data.lessons');
        $this->assertContains($booked['id'], array_column($day, 'id'));
        $this->postJson("/api/v1/lessons/{$booked['id']}/complete", [
            'notes' => 'Erste Fahrstunde, sehr gut.', 'ratings' => [['skill_id' => 1, 'rating' => 3], ['skill_id' => 2, 'rating' => 2]],
            'signer_name' => 'Jana Journey', 'signature_svg' => '<svg xmlns="http://www.w3.org/2000/svg"><path d="M1 1 L9 9"/></svg>',
        ])->assertOk();

        $this->as('office@alpha.test');
        $invoice = $this->postJson("/api/v1/students/{$studentId}/invoices")->assertCreated()->json('data');
        $this->assertCount(2, $invoice['lines']); // base fee and the lesson

        $this->as('jana.journey@example.org');
        $overview = $this->getJson('/api/v1/portal/overview')->assertOk()->json('data');
        $this->assertSame(1, $overview['progress']['lessons_completed']);
        $this->assertSame($invoice['gross_cents'], $overview['account']['balance']);
        $account = $this->getJson("/api/v1/students/{$studentId}/account")->assertOk()->json('data');
        $this->assertSame($invoice['number'], $account['invoices'][0]['number']);
        $this->get("/api/v1/invoices/{$invoice['id']}/pdf")->assertOk()->assertHeader('Content-Type', 'application/pdf');
        $this->get("/api/v1/students/{$studentId}/training-record.pdf")->assertOk();

        // DSGVO: export of own data.
        $this->getJson("/api/v1/students/{$studentId}/export")->assertOk()->assertJsonPath('person.last_name', 'Journey');
    }

    public function test_sick_instructor_lessons_move_to_colleague(): void
    {
        $this->as('office@alpha.test');
        $ida = $this->instructor('ida@alpha.test');
        $ivo = $this->instructor('ivo@alpha.test');
        $day = $this->nextWorkday(0, 0, 4);
        DrivingLesson::where('instructor_id', $ivo->id)->whereDate('starts_at', $day)->delete();
        $count = DrivingLesson::where('instructor_id', $ida->id)->whereDate('starts_at', $day)->where('status', 'booked')->count();
        if ($count === 0) {
            $s = $this->student();
            $this->postJson('/api/v1/lessons', ['student_id' => $s->id, 'instructor_id' => $ida->id, 'lesson_type' => 'practice', 'starts_at' => $day->setTime(20, 30)->toIso8601String()])->assertCreated();
            $count = 1;
        }
        $this->postJson("/api/v1/instructors/{$ida->id}/reassign", ['date' => $day->toDateString(), 'to_instructor_id' => $ivo->id])
            ->assertOk()->assertJsonPath('data.moved', $count);
        $this->assertSame(0, DrivingLesson::where('instructor_id', $ida->id)->whereDate('starts_at', $day)->where('status', 'booked')->count());
        $moved = DrivingLesson::where('instructor_id', $ivo->id)->whereDate('starts_at', $day)->with('student')->first();
        $this->assertTrue(AppNotification::where('user_id', $moved->student->user_id)->where('type', 'lesson_reassigned')->exists());
    }

    public function test_anonymisation_requires_settled_account(): void
    {
        $this->as('office@alpha.test');
        $s = Student::whereNotNull('user_id')->get()->first(fn ($s) => app(Ledger::class)->balance($s) !== 0);
        $this->deleteJson("/api/v1/students/{$s->id}")->assertStatus(422)->assertJsonPath('code', 'has_open_balance');
    }
}
