<?php

use App\Http\Controllers\Api\V1\AuthController;
use App\Http\Controllers\Api\V1\DocumentController;
use App\Http\Controllers\Api\V1\EnrollmentController;
use App\Http\Controllers\Api\V1\ExamController;
use App\Http\Controllers\Api\V1\FinanceController;
use App\Http\Controllers\Api\V1\IcalController;
use App\Http\Controllers\Api\V1\InstructorController;
use App\Http\Controllers\Api\V1\InstructorPortalController;
use App\Http\Controllers\Api\V1\LessonController;
use App\Http\Controllers\Api\V1\MessageController;
use App\Http\Controllers\Api\V1\MetaController;
use App\Http\Controllers\Api\V1\PortalController;
use App\Http\Controllers\Api\V1\PublicController;
use App\Http\Controllers\Api\V1\ReportController;
use App\Http\Controllers\Api\V1\SettingsController;
use App\Http\Controllers\Api\V1\StudentController;
use App\Http\Controllers\Api\V1\TheoryController;
use App\Http\Controllers\Api\V1\VehicleController;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('health', [MetaController::class, 'health']);

    // Public: school profile, price list, online application, iCal feeds.
    Route::middleware('throttle:public')->group(function () {
        Route::get('public/schools', [PublicController::class, 'schools']);
        Route::get('public/schools/{slug}', [PublicController::class, 'school']);
        Route::get('ical/{token}.ics', [IcalController::class, 'feed']);
    });
    Route::post('public/schools/{slug}/enrollments', [PublicController::class, 'enroll'])->middleware('throttle:enroll');
    Route::post('auth/login', [AuthController::class, 'login'])->middleware('throttle:login');

    Route::middleware(['auth:sanctum', 'tenant', 'demo', 'throttle:api'])->group(function () {
        Route::post('auth/logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
        Route::patch('me/locale', [AuthController::class, 'locale']);
        Route::patch('me/password', [AuthController::class, 'password']);
        Route::get('me/ical', [AuthController::class, 'icalUrl']);
        Route::get('me/notifications', [MetaController::class, 'notifications']);
        Route::post('me/notifications/read', [MetaController::class, 'readNotifications']);
        Route::get('meta', [MetaController::class, 'meta']);

        // Shared by several roles; access decided per record by policies.
        Route::get('students/{student}/progress', [StudentController::class, 'progress']);
        Route::get('students/{student}/exam-readiness', [ExamController::class, 'readiness']);
        Route::post('students/{student}/confirm-readiness', [StudentController::class, 'confirmReadiness']);
        Route::get('students/{student}/lessons', [StudentController::class, 'lessons']);
        Route::get('students/{student}/training-record.pdf', [DocumentController::class, 'trainingRecord']);
        Route::get('students/{student}/contract.pdf', [DocumentController::class, 'contract']);
        Route::get('students/{student}/export', [StudentController::class, 'export']);
        Route::get('students/{student}/messages', [MessageController::class, 'index']);
        Route::post('students/{student}/messages', [MessageController::class, 'store']);
        Route::get('students/{student}/account', [StudentController::class, 'account']);
        Route::get('lessons/{lesson}', [LessonController::class, 'show']);
        Route::post('lessons/{lesson}/complete', [LessonController::class, 'complete']);
        Route::post('lessons/{lesson}/corrections', [LessonController::class, 'correct']);
        Route::get('invoices/{invoice}', [FinanceController::class, 'invoice']);
        Route::get('invoices/{invoice}/pdf', [DocumentController::class, 'invoice']);
        Route::get('instructors/{instructor}/daily-record.pdf', [DocumentController::class, 'dailyRecord']);

        // Office: owner and office staff.
        Route::middleware('role:owner,office')->group(function () {
            Route::get('dashboard', [ReportController::class, 'dashboard']);
            Route::get('dashboard/trends', [ReportController::class, 'trends']);

            Route::get('enrollments', [EnrollmentController::class, 'index']);
            Route::get('enrollments/{enrollment}', [EnrollmentController::class, 'show']);
            Route::post('enrollments/{enrollment}/accept', [EnrollmentController::class, 'accept']);
            Route::post('enrollments/{enrollment}/reject', [EnrollmentController::class, 'reject']);

            Route::get('students', [StudentController::class, 'index']);
            Route::post('students', [StudentController::class, 'store']);
            Route::get('students/{student}', [StudentController::class, 'show']);
            Route::patch('students/{student}', [StudentController::class, 'update']);
            Route::delete('students/{student}', [StudentController::class, 'destroy']);
            Route::patch('students/{student}/documents/{type}', [StudentController::class, 'updateDocument'])->whereIn('type', ['eye_test', 'first_aid', 'photo', 'id_card']);
            Route::patch('students/{student}/authority-application', [StudentController::class, 'updateAuthority']);
            Route::put('students/{student}/guardian', [StudentController::class, 'guardianConsent']);
            Route::post('students/{student}/contract/activate', [StudentController::class, 'activateContract']);
            Route::post('students/{student}/invoices', [FinanceController::class, 'createInvoice'])->middleware('idempotent');

            Route::get('calendar', [LessonController::class, 'calendar']);
            Route::post('lessons', [LessonController::class, 'store'])->middleware('idempotent');
            Route::post('lessons/{lesson}/cancel', [LessonController::class, 'cancel']);
            Route::post('lessons/{lesson}/waive-fee', [LessonController::class, 'waive']);
            Route::get('instructors/{instructor}/slots', [LessonController::class, 'slots']);

            Route::get('instructors', [InstructorController::class, 'index']);
            Route::get('instructors/{instructor}', [InstructorController::class, 'show']);
            Route::post('instructors/{instructor}/absences', [InstructorController::class, 'addAbsence']);
            Route::delete('absences/{absence}', [InstructorController::class, 'deleteAbsence']);
            Route::post('instructors/{instructor}/reassign', [InstructorController::class, 'reassign']);

            Route::get('vehicles', [VehicleController::class, 'index']);
            Route::get('vehicles/{vehicle}', [VehicleController::class, 'show']);
            Route::post('vehicles/{vehicle}/blocks', [VehicleController::class, 'block']);
            Route::delete('vehicle-blocks/{booking}', [VehicleController::class, 'unblock']);

            Route::get('theory-sessions', [TheoryController::class, 'index']);
            Route::post('theory-sessions', [TheoryController::class, 'store']);
            Route::get('theory-sessions/{session}', [TheoryController::class, 'show']);
            Route::post('theory-sessions/{session}/attendance', [TheoryController::class, 'attendance']);

            Route::get('exams', [ExamController::class, 'index']);
            Route::post('exams', [ExamController::class, 'store']);
            Route::post('exams/{exam}/result', [ExamController::class, 'result']);

            Route::get('invoices', [FinanceController::class, 'invoices']);
            Route::post('invoices/{invoice}/cancel', [FinanceController::class, 'cancelInvoice'])->middleware('idempotent');
            Route::get('payments', [FinanceController::class, 'payments']);
            Route::post('payments', [FinanceController::class, 'storePayment'])->middleware('idempotent');
            Route::get('dunning', [FinanceController::class, 'dunning']);
            Route::post('dunning/run', [FinanceController::class, 'runDunning']);

            Route::get('message-threads', [MessageController::class, 'threads']);
        });

        // Owner: settings, reports, audit trail.
        Route::middleware('role:owner')->group(function () {
            Route::get('reports/kpis', [ReportController::class, 'kpis']);
            Route::get('reports/mobilithek.csv', [ReportController::class, 'mobilithek']);
            Route::get('audit-logs', [ReportController::class, 'audit']);

            Route::get('settings/school', [SettingsController::class, 'school']);
            Route::patch('settings/school', [SettingsController::class, 'updateSchool']);
            Route::get('settings/booking-rules', [SettingsController::class, 'bookingRules']);
            Route::patch('settings/booking-rules', [SettingsController::class, 'updateBookingRules']);
            Route::get('settings/price-lists', [SettingsController::class, 'priceLists']);
            Route::post('settings/price-lists', [SettingsController::class, 'storePriceList']);
            Route::get('settings/branches', [SettingsController::class, 'branches']);
            Route::post('settings/branches', [SettingsController::class, 'storeBranch']);
            Route::patch('settings/branches/{branch}', [SettingsController::class, 'updateBranch']);
            Route::get('settings/users', [SettingsController::class, 'users']);
            Route::post('settings/users', [SettingsController::class, 'storeUser']);
            Route::patch('settings/users/{user}', [SettingsController::class, 'updateUser']);

            Route::post('instructors', [InstructorController::class, 'store']);
            Route::patch('instructors/{instructor}', [InstructorController::class, 'update']);
            Route::put('instructors/{instructor}/availability', [InstructorController::class, 'availability']);
            Route::post('vehicles', [VehicleController::class, 'store']);
            Route::patch('vehicles/{vehicle}', [VehicleController::class, 'update']);
        });

        // Instructor (mobile).
        Route::middleware('role:instructor')->prefix('instructor')->group(function () {
            Route::get('day', [InstructorPortalController::class, 'day']);
            Route::get('week', [InstructorPortalController::class, 'week']);
            Route::get('trends', [InstructorPortalController::class, 'trends']);
            Route::get('students', [InstructorPortalController::class, 'students']);
            Route::get('me', [InstructorPortalController::class, 'me']);
        });

        // Student portal.
        Route::middleware('role:student')->prefix('portal')->group(function () {
            Route::get('overview', [PortalController::class, 'overview']);
            Route::get('slots', [PortalController::class, 'slots']);
            Route::post('bookings', [PortalController::class, 'book'])->middleware('idempotent');
            Route::post('bookings/{lesson}/cancel', [PortalController::class, 'cancel']);
            Route::get('lessons', [PortalController::class, 'lessons']);
            Route::get('theory', [PortalController::class, 'theory']);
            Route::post('theory/{session}/register', [TheoryController::class, 'register']);
            Route::delete('theory/{session}/register', [TheoryController::class, 'unregister']);
            Route::get('documents', [PortalController::class, 'documents']);
            Route::get('waitlist', [PortalController::class, 'waitlistIndex']);
            Route::post('waitlist', [PortalController::class, 'waitlist']);
            Route::post('invoices/{invoice}/pay', [PortalController::class, 'pay'])->middleware('idempotent');
        });
    });
});
