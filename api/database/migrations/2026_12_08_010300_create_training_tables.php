<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Global reference data: theory topics (Grundstoff / Zusatzstoff).
        Schema::create('theory_topics', function (Blueprint $table) {
            $table->id();
            $table->string('kind', 10); // basic, class
            $table->unsignedTinyInteger('number');
            $table->string('license_class', 10)->nullable(); // only for kind=class
            $table->string('title_de');
            $table->string('title_en');
            $table->unique(['kind', 'license_class', 'number']);
        });

        Schema::create('theory_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('theory_topic_id')->constrained()->restrictOnDelete();
            $table->foreignId('instructor_id')->constrained()->restrictOnDelete();
            $table->dateTime('starts_at');
            $table->unsignedSmallInteger('duration_minutes')->default(90);
            $table->unsignedSmallInteger('capacity')->default(20);
            $table->timestamps();
            $table->index(['school_id', 'starts_at']);
        });

        Schema::create('theory_attendance', function (Blueprint $table) {
            $table->id();
            $table->foreignId('theory_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('status', 15)->default('registered'); // registered, attended, absent
            $table->timestamps();
            $table->unique(['theory_session_id', 'student_id']);
        });

        // Global reference data: types of practical lessons.
        Schema::create('lesson_types', function (Blueprint $table) {
            $table->id();
            $table->string('code', 20)->unique(); // practice, overland, highway, night, exam_prep
            $table->string('name_de');
            $table->string('name_en');
            $table->unsignedSmallInteger('default_minutes')->default(45);
            $table->string('price_key', 30);
        });

        // Requirements per class as dated data, so the 2027 reform needs no code change.
        Schema::create('class_requirements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('license_class_id')->constrained()->cascadeOnDelete();
            $table->string('requirement', 20); // theory_basic, theory_class, overland, highway, night
            $table->string('mode', 25)->default('fixed'); // fixed, instructor_judgement
            $table->unsignedSmallInteger('required_count')->default(0);
            $table->date('valid_from');
            $table->date('valid_until')->nullable();
            $table->string('legal_basis')->nullable();
            $table->index(['license_class_id', 'valid_from']);
        });

        Schema::create('driving_lessons', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('instructor_id')->constrained()->restrictOnDelete();
            $table->foreignId('vehicle_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('lesson_type_id')->constrained()->restrictOnDelete();
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->unsignedSmallInteger('minutes');
            $table->string('status', 20)->default('booked'); // booked, completed, cancelled, late_cancelled, no_show
            $table->string('booked_via', 10)->default('office'); // office, portal
            $table->text('instructor_notes')->nullable();
            $table->unsignedInteger('start_km')->nullable();
            $table->unsignedInteger('end_km')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('cancelled_at')->nullable();
            $table->string('cancel_reason')->nullable();
            $table->foreignId('cancelled_by')->nullable()->constrained('users')->nullOnDelete();
            $table->boolean('fee_waived')->default(false);
            $table->string('waiver_reason')->nullable();
            $table->timestamp('locked_at')->nullable();
            $table->timestamp('reminded_at')->nullable();
            $table->timestamps();
            $table->index(['instructor_id', 'starts_at']);
            $table->index(['student_id', 'starts_at']);
            $table->index(['vehicle_id', 'starts_at']);
            $table->index(['school_id', 'starts_at']);
        });

        Schema::create('lesson_signatures', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driving_lesson_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('signer_name');
            $table->mediumText('signature_svg');
            $table->string('content_hash', 64);
            $table->timestamp('signed_at');
        });

        // Signed lessons are immutable; a correction is a new entry.
        Schema::create('lesson_corrections', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driving_lesson_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('field', 40);
            $table->text('old_value')->nullable();
            $table->text('new_value')->nullable();
            $table->string('reason');
            $table->timestamp('created_at')->useCurrent();
        });

        Schema::create('skills', function (Blueprint $table) {
            $table->id();
            $table->string('category', 30); // basics, traffic, overland, highway, night, manoeuvres
            $table->string('code', 40)->unique();
            $table->string('name_de');
            $table->string('name_en');
            $table->unsignedSmallInteger('sort')->default(0);
        });

        Schema::create('skill_ratings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('driving_lesson_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('skill_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('rating'); // 1 (not yet) … 5 (exam-ready)
            $table->timestamp('created_at')->useCurrent();
            $table->unique(['driving_lesson_id', 'skill_id']);
            $table->index(['student_id', 'skill_id']);
        });

        Schema::create('waitlist_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('instructor_id')->constrained()->cascadeOnDelete();
            $table->date('wanted_on');
            $table->timestamp('notified_at')->nullable();
            $table->timestamps();
            $table->unique(['student_id', 'instructor_id', 'wanted_on']);
        });

        Schema::create('exams', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('type', 10); // theory, practical
            $table->unsignedTinyInteger('attempt');
            $table->dateTime('scheduled_at');
            $table->string('organization', 40)->default('TÜV');
            $table->string('location')->nullable();
            $table->foreignId('instructor_id')->nullable()->constrained()->nullOnDelete();
            $table->string('result', 10)->nullable(); // passed, failed, absent
            $table->timestamp('result_recorded_at')->nullable();
            $table->string('note')->nullable();
            $table->timestamps();
            $table->index(['school_id', 'scheduled_at']);
        });
    }

    public function down(): void
    {
        foreach (['exams', 'waitlist_entries', 'skill_ratings', 'skills', 'lesson_corrections', 'lesson_signatures',
            'driving_lessons', 'class_requirements', 'lesson_types', 'theory_attendance', 'theory_sessions', 'theory_topics'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
