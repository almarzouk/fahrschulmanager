<?php

namespace Tests\Feature;

use App\Models\Invoice;
use App\Models\Student;
use Tests\TestCase;

class SecurityTest extends TestCase
{
    public function test_login_rejects_wrong_password_and_returns_problem_details(): void
    {
        $this->postJson('/api/v1/auth/login', ['email' => 'owner@alpha.test', 'password' => 'falsch'])
            ->assertStatus(401)->assertHeader('Content-Type', 'application/problem+json')->assertJsonPath('code', 'invalid_credentials');
    }

    public function test_guest_gets_401(): void
    {
        $this->getJson('/api/v1/students')->assertStatus(401)->assertJsonPath('code', 'unauthenticated');
    }

    public function test_tenants_are_isolated(): void
    {
        $foreign = Student::withoutGlobalScopes()->where('school_id', $this->school('beta'))->firstOrFail();
        $this->as('owner@alpha.test');
        $this->getJson("/api/v1/students/{$foreign->id}")->assertNotFound();
        $this->getJson("/api/v1/students/{$foreign->id}/progress")->assertNotFound();
        $ids = collect($this->getJson('/api/v1/students?per_page=100')->json('data'))->pluck('id');
        $this->assertFalse($ids->contains($foreign->id));
        $foreignInvoice = Invoice::withoutGlobalScopes()->where('school_id', $this->school('beta'))->first();
        if ($foreignInvoice) {
            $this->getJson("/api/v1/invoices/{$foreignInvoice->id}/pdf")->assertNotFound();
        }
        // Validation rules are tenant-aware too: no booking with another school's student.
        $this->postJson('/api/v1/lessons', ['student_id' => $foreign->id, 'instructor_id' => $this->instructor('ida@alpha.test')->id,
            'lesson_type' => 'practice', 'starts_at' => now()->addDays(3)->toIso8601String()])->assertStatus(422);
    }

    public function test_student_sees_only_own_data(): void
    {
        $me = $this->student();
        $other = Student::where('school_id', $me->school_id)->where('id', '!=', $me->id)->firstOrFail();
        $this->as($this->studentUser($me)->email);
        $this->getJson("/api/v1/students/{$me->id}/progress")->assertOk();
        $this->getJson("/api/v1/students/{$other->id}/progress")->assertForbidden();
        $this->getJson("/api/v1/students/{$other->id}/account")->assertForbidden();
        $this->getJson("/api/v1/students/{$other->id}/messages")->assertForbidden();
        $this->getJson('/api/v1/students')->assertForbidden();
        $otherInvoice = Invoice::where('student_id', $other->id)->first();
        if ($otherInvoice) {
            $this->getJson("/api/v1/invoices/{$otherInvoice->id}")->assertForbidden();
        }
    }

    public function test_instructor_cannot_edit_prices_or_see_finances(): void
    {
        $this->as('ida@alpha.test');
        $this->getJson('/api/v1/settings/price-lists')->assertForbidden();
        $this->postJson('/api/v1/settings/price-lists', [])->assertForbidden();
        $this->getJson('/api/v1/invoices')->assertForbidden();
        $student = Student::where('instructor_id', $this->instructor('ida@alpha.test')->id)->firstOrFail();
        $this->getJson("/api/v1/students/{$student->id}/progress")->assertOk();
        $this->getJson("/api/v1/students/{$student->id}/account")->assertForbidden();
    }

    public function test_office_cannot_change_owner_settings(): void
    {
        $this->as('office@alpha.test');
        $this->patchJson('/api/v1/settings/booking-rules', ['max_open_bookings' => 9])->assertForbidden();
        $this->getJson('/api/v1/audit-logs')->assertForbidden();
    }

    public function test_demo_accounts_are_read_only_in_the_backend(): void
    {
        $this->as('demo@alpha.test');
        $this->getJson('/api/v1/students')->assertOk();
        $student = Student::firstOrFail();
        $this->patchJson("/api/v1/students/{$student->id}", ['phone' => '0'])->assertForbidden()->assertJsonPath('code', 'demo_read_only');
        $this->postJson('/api/v1/payments', [])->assertForbidden()->assertJsonPath('code', 'demo_read_only');
        $this->postJson('/api/v1/auth/logout')->assertNoContent();
    }

    public function test_public_enrollment_has_honeypot_and_minor_needs_guardian(): void
    {
        $base = ['branch_id' => \DB::table('branches')->where('school_id', $this->school('alpha'))->value('id'),
            'license_class_id' => \DB::table('license_classes')->where('code', 'B')->value('id'),
            'first_name' => 'Max', 'last_name' => 'Muster', 'birth_date' => now()->subYears(17)->subMonth()->toDateString(),
            'email' => 'max.muster@example.org', 'street' => 'Weg 2', 'postal_code' => '04109', 'city' => 'Leipzig', 'privacy_accepted' => true];
        $this->postJson('/api/v1/public/schools/alpha/enrollments', $base)->assertStatus(422)->assertJsonValidationErrors('guardian_name');
        $this->postJson('/api/v1/public/schools/alpha/enrollments', $base + ['guardian_name' => 'Eva Muster', 'website' => 'spam'])->assertStatus(422);
        $this->postJson('/api/v1/public/schools/alpha/enrollments', $base + ['guardian_name' => 'Eva Muster'])->assertCreated();
        $foreignBranch = \DB::table('branches')->where('school_id', $this->school('beta'))->value('id');
        $this->postJson('/api/v1/public/schools/alpha/enrollments', ['branch_id' => $foreignBranch] + $base + ['guardian_name' => 'Eva'])->assertStatus(422);
    }

    public function test_security_headers_are_set(): void
    {
        $this->as('owner@alpha.test');
        $this->getJson('/api/v1/me')->assertOk()->assertHeader('X-Content-Type-Options', 'nosniff')->assertHeader('X-Frame-Options', 'DENY');
    }
}
