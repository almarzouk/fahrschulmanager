<?php

namespace App\Models;

use App\Models\Concerns\BelongsToSchool;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Student extends Model
{
    use BelongsToSchool;

    protected $table = 'students';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'birth_date' => 'date:Y-m-d',
        'readiness_confirmed_at' => 'datetime',
        'training_finished_at' => 'datetime',
        'anonymized_at' => 'datetime',
    ];

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Branch, $this>
     */
    public function branch(): BelongsTo
    {
        return $this->belongsTo(Branch::class);
    }

    /**
     * @return BelongsTo<LicenseClass, $this>
     */
    public function licenseClass(): BelongsTo
    {
        return $this->belongsTo(LicenseClass::class);
    }

    /**
     * @return BelongsTo<Instructor, $this>
     */
    public function instructor(): BelongsTo
    {
        return $this->belongsTo(Instructor::class);
    }

    /**
     * @return HasOne<Guardian, $this>
     */
    public function guardian(): HasOne
    {
        return $this->hasOne(Guardian::class);
    }

    /**
     * @return HasOne<TrainingContract, $this>
     */
    public function contract(): HasOne
    {
        return $this->hasOne(TrainingContract::class);
    }

    /**
     * @return HasMany<StudentDocument, $this>
     */
    public function documents(): HasMany
    {
        return $this->hasMany(StudentDocument::class);
    }

    /**
     * @return HasOne<AuthorityApplication, $this>
     */
    public function authorityApplication(): HasOne
    {
        return $this->hasOne(AuthorityApplication::class);
    }

    /**
     * @return HasMany<DrivingLesson, $this>
     */
    public function lessons(): HasMany
    {
        return $this->hasMany(DrivingLesson::class);
    }

    /**
     * @return HasMany<TheoryAttendance, $this>
     */
    public function theoryAttendance(): HasMany
    {
        return $this->hasMany(TheoryAttendance::class);
    }

    /**
     * @return HasMany<Exam, $this>
     */
    public function exams(): HasMany
    {
        return $this->hasMany(Exam::class);
    }

    /**
     * @return HasMany<AccountEntry, $this>
     */
    public function accountEntries(): HasMany
    {
        return $this->hasMany(AccountEntry::class);
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    /**
     * @return HasMany<Payment, $this>
     */
    public function payments(): HasMany
    {
        return $this->hasMany(Payment::class);
    }

    /**
     * @return HasMany<Message, $this>
     */
    public function messages(): HasMany
    {
        return $this->hasMany(Message::class);
    }
}
