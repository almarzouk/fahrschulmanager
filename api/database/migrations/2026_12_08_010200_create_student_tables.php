<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Online applications from the public form; the office accepts them into students.
        Schema::create('enrollments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('license_class_id')->constrained()->restrictOnDelete();
            $table->string('status', 20)->default('pending'); // pending, accepted, rejected
            $table->string('first_name');
            $table->string('last_name');
            $table->date('birth_date');
            $table->string('email');
            $table->string('phone', 40)->nullable();
            $table->string('street');
            $table->string('postal_code', 10);
            $table->string('city');
            $table->string('guardian_name')->nullable();
            $table->string('guardian_email')->nullable();
            $table->string('message', 1000)->nullable();
            $table->timestamp('privacy_accepted_at');
            $table->foreignId('decided_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('decided_at')->nullable();
            $table->string('decision_note')->nullable();
            $table->timestamps();
            $table->index(['school_id', 'status']);
        });

        Schema::create('students', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->foreignId('license_class_id')->constrained()->restrictOnDelete();
            $table->foreignId('instructor_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('enrollment_id')->nullable()->constrained()->nullOnDelete();
            $table->string('number', 20);
            $table->string('status', 20)->default('active'); // active, exam_ready, passed, paused, cancelled
            $table->string('first_name');
            $table->string('last_name');
            $table->date('birth_date');
            $table->string('email')->nullable();
            $table->string('phone', 40)->nullable();
            $table->string('street')->nullable();
            $table->string('postal_code', 10)->nullable();
            $table->string('city')->nullable();
            $table->string('transmission', 10)->default('manual');
            $table->foreignId('readiness_confirmed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('readiness_confirmed_at')->nullable();
            $table->timestamp('training_finished_at')->nullable();
            $table->timestamp('anonymized_at')->nullable();
            $table->timestamps();
            $table->unique(['school_id', 'number']);
            $table->index(['school_id', 'status']);
            $table->index(['school_id', 'last_name']);
        });

        Schema::create('guardians', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('email')->nullable();
            $table->string('phone', 40)->nullable();
            $table->timestamp('consent_given_at')->nullable();
            $table->timestamps();
        });

        Schema::create('training_contracts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('price_list_id')->nullable();
            $table->string('number', 30);
            $table->string('status', 20)->default('draft'); // draft, active, terminated
            $table->timestamp('signed_at')->nullable();
            $table->timestamp('activated_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['school_id', 'number']);
        });

        Schema::create('student_documents', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('type', 30); // eye_test, first_aid, photo, id_card
            $table->string('status', 20)->default('missing'); // missing, received, verified
            $table->date('received_on')->nullable();
            $table->date('valid_until')->nullable();
            $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['student_id', 'type']);
        });

        Schema::create('authority_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('student_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('status', 20)->default('not_submitted'); // not_submitted, submitted, approved, rejected
            $table->date('submitted_on')->nullable();
            $table->date('approved_on')->nullable();
            $table->string('authority')->nullable();
            $table->string('reference', 60)->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('authority_applications');
        Schema::dropIfExists('student_documents');
        Schema::dropIfExists('training_contracts');
        Schema::dropIfExists('guardians');
        Schema::dropIfExists('students');
        Schema::dropIfExists('enrollments');
    }
};
