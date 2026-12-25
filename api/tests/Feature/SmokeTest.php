<?php

namespace Tests\Feature;

use App\Models\Instructor;
use App\Models\Invoice;
use App\Models\Student;
use App\Models\TheorySession;
use App\Models\Vehicle;
use Tests\TestCase;

/**
 * Every read endpoint answers 200 for the role that may use it.
 */
class SmokeTest extends TestCase
{
    public function test_owner_and_office_read_endpoints(): void
    {
        $this->as('owner@alpha.test');
        $s = Student::firstOrFail();
        $i = Instructor::firstOrFail();
        $from = now()->startOfWeek()->toDateString();
        $to = now()->endOfWeek()->toDateString();
        foreach ([
            '/api/v1/me', '/api/v1/meta', '/api/v1/me/notifications', '/api/v1/me/ical', '/api/v1/dashboard', '/api/v1/dashboard/trends', '/api/v1/enrollments', '/api/v1/enrollments?status=all',
            '/api/v1/students', '/api/v1/students?q=a&status=active&sort=-number', "/api/v1/students/{$s->id}", "/api/v1/students/{$s->id}/progress",
            "/api/v1/students/{$s->id}/lessons", "/api/v1/students/{$s->id}/account", "/api/v1/students/{$s->id}/messages", "/api/v1/students/{$s->id}/exam-readiness",
            "/api/v1/calendar?from={$from}&to={$to}", '/api/v1/instructors', "/api/v1/instructors/{$i->id}", "/api/v1/instructors/{$i->id}/slots?from={$from}&to={$to}",
            '/api/v1/vehicles', '/api/v1/vehicles/'.Vehicle::firstOrFail()->id, '/api/v1/theory-sessions', '/api/v1/theory-sessions/'.TheorySession::firstOrFail()->id,
            '/api/v1/exams', '/api/v1/exams?scope=recent', '/api/v1/invoices', '/api/v1/invoices?status=overdue', '/api/v1/invoices/'.Invoice::firstOrFail()->id,
            '/api/v1/payments', '/api/v1/dunning', '/api/v1/message-threads', '/api/v1/reports/kpis', '/api/v1/audit-logs',
            '/api/v1/settings/school', '/api/v1/settings/booking-rules', '/api/v1/settings/price-lists', '/api/v1/settings/branches', '/api/v1/settings/users',
            '/api/v1/public/schools', '/api/v1/public/schools/alpha', '/api/v1/health',
        ] as $url) {
            $this->getJson($url)->assertOk();
        }
        $this->get('/api/v1/reports/mobilithek.csv')->assertOk();
        $this->get("/api/v1/instructors/{$i->id}/daily-record.pdf?date=".now()->subDay()->toDateString())->assertOk();
    }

    public function test_instructor_and_student_read_endpoints(): void
    {
        $this->as('ida@alpha.test');
        foreach (['/api/v1/instructor/day', '/api/v1/instructor/week', '/api/v1/instructor/trends', '/api/v1/instructor/students', '/api/v1/instructor/me'] as $url) {
            $this->getJson($url)->assertOk();
        }
        $student = $this->student();
        $this->as($this->studentUser($student)->email);
        foreach (['/api/v1/portal/overview', '/api/v1/portal/lessons', '/api/v1/portal/theory', '/api/v1/portal/documents', '/api/v1/portal/waitlist',
            '/api/v1/portal/slots?from='.now()->toDateString().'&to='.now()->addDays(7)->toDateString()] as $url) {
            $this->getJson($url)->assertOk();
        }
        $token = $this->user($this->studentUser($student)->email)->ical_token;
        $this->get("/api/v1/ical/{$token}.ics")->assertOk()->assertHeader('Content-Type', 'text/calendar; charset=utf-8');
    }
}
