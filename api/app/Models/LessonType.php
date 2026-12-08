<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LessonType extends Model
{
    protected $table = 'lesson_types';

    protected $guarded = ['id'];

    public $timestamps = false;
}
