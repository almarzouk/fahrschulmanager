<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('price_lists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('license_class_id')->constrained()->restrictOnDelete();
            $table->string('name');
            $table->date('valid_from');
            $table->boolean('is_published')->default(true);
            $table->timestamps();
            $table->index(['school_id', 'license_class_id', 'valid_from']);
        });

        Schema::create('price_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('price_list_id')->constrained()->cascadeOnDelete();
            $table->string('key', 30); // base_fee, practice, overland, highway, night, exam_prep, theory_exam, practical_exam, learning_material
            $table->string('label_de');
            $table->string('label_en');
            $table->unsignedInteger('amount_cents'); // gross
            $table->unsignedSmallInteger('vat_rate_bp')->default(1900); // basis points, 1900 = 19 %
            $table->unique(['price_list_id', 'key']);
        });

        // Ledger per student: positive = charge, negative = credit (payment, waiver).
        Schema::create('account_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20); // charge, payment, waiver, refund
            $table->string('price_key', 30)->nullable();
            $table->string('description');
            $table->integer('amount_cents');
            $table->unsignedSmallInteger('vat_rate_bp')->default(0);
            $table->string('source_type', 40)->nullable();
            $table->unsignedBigInteger('source_id')->nullable();
            $table->foreignId('invoice_id')->nullable();
            $table->date('booked_on');
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['student_id', 'booked_on']);
            $table->index(['source_type', 'source_id']);
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->string('number', 30);
            $table->string('kind', 15)->default('invoice'); // invoice, cancellation
            $table->foreignId('cancels_invoice_id')->nullable()->constrained('invoices')->nullOnDelete();
            $table->string('status', 15)->default('open'); // open, paid, cancelled
            $table->date('issued_on');
            $table->date('due_on');
            $table->integer('net_cents');
            $table->integer('vat_cents');
            $table->integer('gross_cents');
            $table->integer('paid_cents')->default(0);
            $table->json('recipient'); // frozen snapshot (GoBD: issued document never changes)
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['school_id', 'number']);
            $table->index(['school_id', 'status', 'due_on']);
        });

        Schema::table('account_entries', function (Blueprint $table) {
            $table->foreign('invoice_id')->references('id')->on('invoices')->nullOnDelete();
        });

        Schema::create('invoice_lines', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->string('description');
            $table->date('service_date')->nullable();
            $table->unsignedSmallInteger('quantity')->default(1);
            $table->integer('unit_gross_cents');
            $table->unsignedSmallInteger('vat_rate_bp');
            $table->integer('net_cents');
            $table->integer('vat_cents');
            $table->integer('gross_cents');
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->restrictOnDelete();
            $table->foreignId('invoice_id')->nullable()->constrained()->nullOnDelete();
            $table->unsignedInteger('amount_cents');
            $table->string('method', 20); // transfer, cash, card, online_simulated
            $table->date('paid_on');
            $table->string('reference')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['school_id', 'paid_on']);
        });

        Schema::create('dunning_notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('invoice_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('level'); // 1 Zahlungserinnerung, 2 1. Mahnung, 3 2. Mahnung
            $table->unsignedInteger('fee_cents')->default(0);
            $table->timestamp('sent_at');
            $table->unique(['invoice_id', 'level']);
        });

        Schema::create('messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained()->cascadeOnDelete();
            $table->foreignId('sender_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('direction', 15); // to_student, to_office
            $table->text('body');
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['student_id', 'created_at']);
            $table->index(['school_id', 'direction', 'read_at']);
        });

        Schema::create('notifications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 40);
            $table->string('title');
            $table->string('body', 1000)->nullable();
            $table->string('link')->nullable();
            $table->timestamp('read_at')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->index(['user_id', 'read_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notifications');
        Schema::dropIfExists('messages');
        Schema::dropIfExists('dunning_notices');
        Schema::dropIfExists('payments');
        Schema::dropIfExists('invoice_lines');
        Schema::table('account_entries', fn (Blueprint $table) => $table->dropForeign(['invoice_id']));
        Schema::dropIfExists('invoices');
        Schema::dropIfExists('account_entries');
        Schema::dropIfExists('price_items');
        Schema::dropIfExists('price_lists');
    }
};
