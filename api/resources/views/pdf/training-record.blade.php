@extends('pdf.layout', ['footer' => 'Ausbildungsnachweis · '.$student->school->legal_name.' · erstellt am '.now()->format('d.m.Y H:i')])
@section('title', 'Ausbildungsnachweis')
@section('content')
<h1>Ausbildungsnachweis</h1>
<p><strong>{{ $student->first_name }} {{ $student->last_name }}</strong> · Nr. {{ $student->number }} · Klasse {{ $student->licenseClass->code }} · geboren {{ $student->birth_date->format('d.m.Y') }}</p>

<h2>Stand der Ausbildung</h2>
<table><thead><tr><th>Anforderung</th><th class="right">Soll</th><th class="right">Ist</th><th>Status</th></tr></thead><tbody>
@php($labels = ['theory_basic' => 'Theorie Grundstoff (Doppelstunden)', 'theory_class' => 'Theorie Zusatzstoff', 'overland' => 'Überlandfahrten', 'highway' => 'Autobahnfahrten', 'night' => 'Fahrten bei Dunkelheit', 'documents' => 'Unterlagen (Sehtest, Erste Hilfe, Foto)', 'authority' => 'Antrag Fahrerlaubnisbehörde genehmigt', 'theory_exam' => 'Theorieprüfung bestanden'])
@foreach($readiness['items'] as $item)
<tr><td>{{ $labels[$item['key']] ?? $item['key'] }}</td><td class="right">{{ $item['mode'] === 'instructor_judgement' ? 'nach Einschätzung' : $item['required'] }}</td><td class="right">{{ $item['done'] }}</td><td>{{ $item['ok'] ? 'erfüllt' : 'offen' }}</td></tr>
@endforeach
</tbody></table>

<h2>Theoretischer Unterricht</h2>
<table><thead><tr><th>Datum</th><th>Thema</th><th>Lehrer</th></tr></thead><tbody>
@forelse($theory as $a)
<tr><td>{{ $a->session->starts_at->format('d.m.Y') }}</td><td>{{ $a->session->topic->kind === 'basic' ? 'G' : 'Z' }}{{ $a->session->topic->number }} {{ $a->session->topic->title_de }}</td><td>{{ $a->session->instructor->last_name }}</td></tr>
@empty
<tr><td colspan="3" class="muted">Noch keine Teilnahme.</td></tr>
@endforelse
</tbody></table>

<h2>Praktischer Unterricht</h2>
<table><thead><tr><th>Datum</th><th>Zeit</th><th>Art</th><th class="right">Min.</th><th>Fahrlehrer</th><th>Unterschrift</th></tr></thead><tbody>
@forelse($lessons as $l)
<tr><td>{{ $l->starts_at->format('d.m.Y') }}</td><td>{{ $l->starts_at->format('H:i') }}–{{ $l->ends_at->format('H:i') }}</td><td>{{ $l->lessonType->name_de }}</td><td class="right">{{ $l->minutes }}</td><td>{{ $l->instructor->last_name }}</td><td>{{ $l->signature ? 'ja, '.$l->signature->signed_at->format('d.m.Y H:i') : '—' }}</td></tr>
@empty
<tr><td colspan="6" class="muted">Noch keine Fahrstunden.</td></tr>
@endforelse
</tbody></table>
<p class="small muted" style="margin-top:6mm">Summe praktische Ausbildung: {{ $lessons->sum('minutes') }} Minuten in {{ $lessons->count() }} Fahrstunden. Demo-Dokument mit erfundenen Daten.</p>
@endsection
