<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AuthorityApplication extends Model
{
    protected $table = 'authority_applications';

    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'submitted_on' => 'date:Y-m-d',
            'approved_on' => 'date:Y-m-d',
        ];
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(Student::class);
    }
}
