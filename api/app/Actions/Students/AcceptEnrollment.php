<?php

namespace App\Actions\Students;

use App\Enums\Role;
use App\Exceptions\DomainRuleException;
use App\Models\AuthorityApplication;
use App\Models\Enrollment;
use App\Models\Guardian;
use App\Models\Student;
use App\Models\StudentDocument;
use App\Models\TrainingContract;
use App\Models\User;
use App\Services\AuditLogger;
use App\Services\NumberGenerator;
use App\Services\PriceResolver;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * The office accepts an online application: creates the student, a portal
 * login, the draft training contract and the document checklist.
 */
class AcceptEnrollment
{
    public const DOCUMENT_TYPES = ['eye_test', 'first_aid', 'photo', 'id_card'];

    public function __construct(
        private NumberGenerator $numbers,
        private PriceResolver $prices,
        private AuditLogger $audit,
    ) {}

    /**
     * @return array{student: Student, initial_password: string}
     */
    public function handle(Enrollment $enrollment, ?int $instructorId = null): array
    {
        if ($enrollment->status !== 'pending') {
            throw new DomainRuleException('enrollment_decided');
        }
        if (User::where('email', $enrollment->email)->exists()) {
            throw new DomainRuleException('email_taken', [], 409);
        }

        return DB::transaction(function () use ($enrollment, $instructorId) {
            $password = Str::password(14, symbols: false);
            $user = User::create([
                'school_id' => $enrollment->school_id,
                'name' => $enrollment->first_name.' '.$enrollment->last_name,
                'email' => $enrollment->email,
                'role' => Role::Student,
                'password' => $password,
                'ical_token' => Str::random(48),
            ]);

            $student = Student::create([
                'school_id' => $enrollment->school_id,
                'branch_id' => $enrollment->branch_id,
                'user_id' => $user->id,
                'license_class_id' => $enrollment->license_class_id,
                'instructor_id' => $instructorId,
                'enrollment_id' => $enrollment->id,
                'number' => $this->numbers->next($enrollment->school_id, 'student'),
                'status' => 'active',
                'first_name' => $enrollment->first_name,
                'last_name' => $enrollment->last_name,
                'birth_date' => $enrollment->birth_date,
                'email' => $enrollment->email,
                'phone' => $enrollment->phone,
                'street' => $enrollment->street,
                'postal_code' => $enrollment->postal_code,
                'city' => $enrollment->city,
            ]);

            if ($enrollment->birth_date->age < 18) {
                Guardian::create([
                    'student_id' => $student->id,
                    'name' => $enrollment->guardian_name ?? '—',
                    'email' => $enrollment->guardian_email,
                ]);
            }
            foreach (self::DOCUMENT_TYPES as $type) {
                StudentDocument::create(['student_id' => $student->id, 'type' => $type, 'status' => 'missing']);
            }
            AuthorityApplication::create(['student_id' => $student->id]);
            TrainingContract::create([
                'school_id' => $enrollment->school_id,
                'student_id' => $student->id,
                'price_list_id' => $this->prices->currentList($enrollment->license_class_id)?->id,
                'number' => $this->numbers->next($enrollment->school_id, 'contract'),
                'status' => 'draft',
                'created_by' => auth()->id(),
            ]);

            $enrollment->update(['status' => 'accepted', 'decided_by' => auth()->id(), 'decided_at' => now()]);
            $this->audit->log('enrollment.accepted', $enrollment, ['student_id' => $student->id]);

            return ['student' => $student, 'initial_password' => $password];
        });
    }
}
