<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TheoryTopic extends Model
{
    protected $table = 'theory_topics';

    protected $guarded = ['id'];

    public $timestamps = false;
}
