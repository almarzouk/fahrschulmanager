<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuthorityApplication extends Model
{
    protected $table = 'authority_applications';

    protected $guarded = ['id'];

    /** @var array<string, string> */
    protected $casts = [
        'submitted_on' => 'date:Y-m-d',
        'approved_on' => 'date:Y-m-d',
    ];

    /**
     * @return BelongsTo<Student, $this>
     */
    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}
