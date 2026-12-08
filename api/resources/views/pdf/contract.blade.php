@php($eur = fn ($c) => number_format($c / 100, 2, ',', '.').' €')
@extends('pdf.layout', ['footer' => $student->school->legal_name.' · '.$student->school->street.' · '.$student->school->postal_code.' '.$student->school->city])
@section('title', 'Ausbildungsvertrag')
@section('content')
<h1>Ausbildungsvertrag {{ $contract?->number }}</h1>
<p>zwischen der Fahrschule <strong>{{ $student->school->legal_name }}</strong>, {{ $student->school->street }}, {{ $student->school->postal_code }} {{ $student->school->city }}
(Filiale {{ $student->branch->name }})<br>und <strong>{{ $student->first_name }} {{ $student->last_name }}</strong>, geboren am {{ $student->birth_date->format('d.m.Y') }},
{{ $student->street }}, {{ $student->postal_code }} {{ $student->city }} (Fahrschüler-Nr. {{ $student->number }}).</p>

<h2>§ 1 Gegenstand</h2>
<p>Die Fahrschule bildet den Fahrschüler für die Fahrerlaubnisklasse <strong>{{ $student->licenseClass->code }}</strong> ({{ $student->licenseClass->name_de }}) nach dem Fahrlehrergesetz und der Fahrschüler-Ausbildungsordnung aus. Theoretischer und praktischer Unterricht richten sich nach dem Ausbildungsplan der Fahrschule.</p>

<h2>§ 2 Entgelte</h2>
<p>Es gilt die ausgehängte Preisliste. Alle Preise inklusive gesetzlicher Umsatzsteuer.</p>
<table><thead><tr><th>Leistung</th><th class="right">Preis</th></tr></thead><tbody>
@foreach($prices as $item)<tr><td>{{ $item->label_de }}</td><td class="right">{{ $eur($item->amount_cents) }}</td></tr>@endforeach
</tbody></table>

<h2>§ 3 Absage von Fahrstunden</h2>
<p>Gebuchte Fahrstunden können bis 24 Stunden vor Beginn kostenfrei abgesagt werden. Bei späterer Absage wird eine Ausfallgebühr nach der Buchungsregel der Fahrschule berechnet, außer der Fahrschüler weist nach, dass ihn kein Verschulden trifft.</p>

<h2>§ 4 Datenschutz</h2>
<p>Die Fahrschule verarbeitet die Daten des Fahrschülers zur Durchführung der Ausbildung (Art. 6 Abs. 1 lit. b DSGVO) und zur Erfüllung gesetzlicher Pflichten (lit. c). Ausbildungsnachweise werden nach den gesetzlichen Fristen gelöscht.</p>

@if($student->guardian)
<h2>§ 5 Zustimmung der Erziehungsberechtigten</h2>
<p>Der Fahrschüler ist minderjährig. Erziehungsberechtigte Person: {{ $student->guardian->name }}.
Zustimmung erteilt: {{ $student->guardian->consent_given_at ? $student->guardian->consent_given_at->format('d.m.Y') : 'noch offen' }}.</p>
@endif

<table class="head" style="margin-top:14mm"><tr>
  <td style="width:50%">______________________________<br>Ort, Datum, Fahrschule</td>
  <td>______________________________<br>Fahrschüler{{ $student->guardian ? ' / Erziehungsberechtigte' : '' }}</td>
</tr></table>
<p class="small muted" style="margin-top:8mm">Status: {{ $contract?->status === 'active' ? 'aktiv seit '.$contract->activated_at?->format('d.m.Y') : 'Entwurf' }}. Demo-Dokument mit erfundenen Daten.</p>
@endsection
