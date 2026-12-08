<?php

use Illuminate\Support\Facades\Route;

Route::get('/', fn () => response()->json(['name' => 'FahrschulManager API', 'docs' => '/docs/api']));
