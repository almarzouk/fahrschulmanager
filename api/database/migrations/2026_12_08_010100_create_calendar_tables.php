<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Global reference data: license classes per FeV.
        Schema::create('license_classes', function (Blueprint $table) {
            $table->id();
            $table->string('code', 10)->unique();
            $table->string('name_de');
            $table->string('name_en');
            $table->unsignedTinyInteger('min_age');
            $table->unsignedSmallInteger('sort')->default(0);
        });

        Schema::create('instructors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $table->string('first_name');
            $table->string('last_name');
            $table->string('phone', 40)->nullable();
            $table->json('license_classes');
            $table->unsignedSmallInteger('daily_max_minutes')->default(495);
            $table->string('color', 7)->default('#0f766e');
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('instructor_availability', function (Blueprint $table) {
            $table->id();
            $table->foreignId('instructor_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('weekday'); // 1 = Monday … 7 = Sunday (ISO-8601)
            $table->time('starts_at');
            $table->time('ends_at');
            $table->index(['instructor_id', 'weekday']);
        });

        Schema::create('instructor_absences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('instructor_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            $table->date('ends_on');
            $table->string('reason', 20); // vacation, sick, training, other
            $table->string('note')->nullable();
            $table->timestamps();
            $table->index(['instructor_id', 'starts_on', 'ends_on']);
        });

        Schema::create('vehicles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('branch_id')->constrained()->restrictOnDelete();
            $table->string('plate', 15);
            $table->string('make');
            $table->string('model');
            $table->string('transmission', 10); // manual, automatic
            $table->string('license_class', 10);
            $table->date('hu_due_on')->nullable();
            $table->unsignedInteger('mileage_km')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->unique(['school_id', 'plate']);
        });

        Schema::create('vehicle_bookings', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('vehicle_id')->constrained()->cascadeOnDelete();
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            $table->string('kind', 20); // maintenance, hu, repair, other
            $table->string('note')->nullable();
            $table->unsignedInteger('cost_cents')->default(0);
            $table->timestamps();
            $table->index(['vehicle_id', 'starts_at']);
        });

        Schema::create('booking_rules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('cancel_deadline_hours')->default(24);
            $table->unsignedTinyInteger('late_cancel_fee_percent')->default(100);
            $table->unsignedTinyInteger('max_open_bookings')->default(3);
            $table->unsignedSmallInteger('booking_horizon_days')->default(28);
            $table->unsignedSmallInteger('min_lead_hours')->default(12);
            $table->unsignedSmallInteger('slot_minutes')->default(45);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('booking_rules');
        Schema::dropIfExists('vehicle_bookings');
        Schema::dropIfExists('vehicles');
        Schema::dropIfExists('instructor_absences');
        Schema::dropIfExists('instructor_availability');
        Schema::dropIfExists('instructors');
        Schema::dropIfExists('license_classes');
    }
};
