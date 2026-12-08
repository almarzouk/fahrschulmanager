<?php

namespace App\Services;

use App\Exceptions\DomainRuleException;
use App\Models\AccountEntry;
use App\Models\Message;
use App\Models\Student;
use App\Models\WaitlistEntry;
use Illuminate\Support\Facades\DB;

/**
 * DSGVO Art. 15 (access) and Art. 17 (erasure). Invoices stay untouched
 * because of the retention duty (§ 147 AO / GoBD, Art. 17 (3) b DSGVO);
 * everything else that identifies the person is removed.
 */
class StudentPrivacy
{
    public function __construct(private Ledger $ledger, private AuditLogger $audit) {}

    /**
     * @return array<string, mixed>
     */
    public function export(Student $student): array
    {
        $student->load('licenseClass', 'guardian', 'contract', 'documents', 'authorityApplication', 'exams',
            'lessons.lessonType', 'lessons.ratings.skill', 'theoryAttendance.session.topic', 'invoices.lines', 'payments');
        $this->audit->log('privacy.export', $student);

        return [
            'generated_at' => now()->toIso8601String(),
            'controller' => $student->school->only(['legal_name', 'street', 'postal_code', 'city', 'email']),
            'person' => $student->only(['number', 'first_name', 'last_name', 'birth_date', 'email', 'phone', 'street', 'postal_code', 'city', 'status']),
            'license_class' => $student->licenseClass->code,
            'guardian' => $student->guardian?->only(['name', 'email', 'phone', 'consent_given_at']),
            'contract' => $student->contract?->only(['number', 'status', 'signed_at', 'activated_at']),
            'documents' => $student->documents->map->only(['type', 'status', 'received_on', 'valid_until']),
            'authority_application' => $student->authorityApplication?->only(['status', 'submitted_on', 'approved_on', 'authority']),
            'lessons' => $student->lessons->map(fn ($l) => [
                'starts_at' => $l->starts_at->toIso8601String(), 'type' => $l->lessonType->name_de, 'status' => $l->status,
                'minutes' => $l->minutes, 'notes' => $l->instructor_notes,
                'ratings' => $l->ratings->map(fn ($r) => ['skill' => $r->skill->name_de, 'rating' => $r->rating]),
            ]),
            'theory' => $student->theoryAttendance->map(fn ($a) => [
                'date' => $a->session->starts_at->toIso8601String(), 'topic' => $a->session->topic->title_de, 'status' => $a->status,
            ]),
            'exams' => $student->exams->map->only(['type', 'attempt', 'scheduled_at', 'organization', 'result']),
            'account' => [
                'summary' => $this->ledger->summary($student),
                'entries' => AccountEntry::where('student_id', $student->id)->get(['type', 'description', 'amount_cents', 'booked_on']),
            ],
            'invoices' => $student->invoices->map->only(['number', 'issued_on', 'gross_cents', 'status']),
            'payments' => $student->payments->map->only(['amount_cents', 'method', 'paid_on']),
            'messages' => Message::where('student_id', $student->id)->get(['direction', 'body', 'created_at']),
        ];
    }

    public function anonymize(Student $student): void
    {
        if ($this->ledger->balance($student) !== 0) {
            throw new DomainRuleException('has_open_balance');
        }
        DB::transaction(function () use ($student) {
            Message::where('student_id', $student->id)->delete();
            WaitlistEntry::where('student_id', $student->id)->delete();
            $student->guardian()?->delete();
            $student->documents()->update(['received_on' => null, 'valid_until' => null]);
            $student->authorityApplication()?->update(['reference' => null]);
            $user = $student->user;
            $student->update([
                'first_name' => 'Gelöscht',
                'last_name' => '#'.$student->id,
                'birth_date' => $student->birth_date->startOfYear(),
                'email' => null, 'phone' => null, 'street' => null, 'postal_code' => null, 'city' => null,
                'user_id' => null,
                'status' => 'cancelled',
                'anonymized_at' => now(),
            ]);
            $user?->delete();
            $this->audit->log('privacy.anonymized', $student);
        });
    }
}
