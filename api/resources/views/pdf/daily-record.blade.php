@extends('pdf.layout', ['footer' => 'Tagesnachweis · '.$instructor->school->legal_name])
@section('title', 'Tagesnachweis')
@section('content')
<h1>Tagesnachweis {{ $day->format('d.m.Y') }}</h1>
<p>Fahrlehrer: <strong>{{ $instructor->first_name }} {{ $instructor->last_name }}</strong></p>
<table><thead><tr><th>Beginn</th><th>Ende</th><th>Fahrschüler</th><th>Art</th><th>Fahrzeug</th><th class="right">Min.</th></tr></thead><tbody>
@forelse($lessons as $l)
<tr><td>{{ $l->starts_at->format('H:i') }}</td><td>{{ $l->ends_at->format('H:i') }}</td><td>{{ $l->student->first_name }} {{ $l->student->last_name }}</td><td>{{ $l->lessonType->name_de }}</td><td>{{ $l->vehicle?->plate }}</td><td class="right">{{ $l->minutes }}</td></tr>
@empty
<tr><td colspan="6" class="muted">An diesem Tag wurden keine Fahrstunden dokumentiert.</td></tr>
@endforelse
</tbody></table>
<div class="box">Praktische Ausbildung gesamt: <strong>{{ $lessons->sum('minutes') }} Minuten</strong> (Höchstdauer laut Einstellung: {{ $instructor->daily_max_minutes }} Minuten)</div>
<table class="head" style="margin-top:14mm"><tr><td>______________________________<br>Unterschrift Fahrlehrer</td></tr></table>
@endsection
