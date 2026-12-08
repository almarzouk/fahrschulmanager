@php($eur = fn ($c) => number_format($c / 100, 2, ',', '.').' €')
@extends('pdf.layout', ['footer' => $school->legal_name.' · '.$school->street.' · '.$school->postal_code.' '.$school->city.' · Steuer-Nr. '.$school->tax_number.' · IBAN '.$school->iban])
@section('title', $invoice->number)
@section('content')
<table class="head"><tr>
  <td>
    <div class="small muted">{{ $school->legal_name }} · {{ $school->street }} · {{ $school->postal_code }} {{ $school->city }}</div>
    <div style="margin-top:3mm">
      {{ $invoice->recipient['name'] }}<br>
      {{ $invoice->recipient['street'] }}<br>
      {{ $invoice->recipient['postal_code'] }} {{ $invoice->recipient['city'] }}
    </div>
  </td>
  <td class="right">
    <strong>{{ $school->name }}</strong><br>
    {{ $school->phone }}<br>{{ $school->email }}
  </td>
</tr></table>

<h1 style="margin-top:12mm">{{ $invoice->kind === 'cancellation' ? 'Stornorechnung' : 'Rechnung' }} {{ $invoice->number }}</h1>
<table class="head"><tr>
  <td>Rechnungsdatum: {{ $invoice->issued_on->format('d.m.Y') }}<br>Kundennummer: {{ $invoice->recipient['student_number'] ?? '' }}</td>
  <td class="right">@if($invoice->kind === 'invoice')Fällig bis: {{ $invoice->due_on->format('d.m.Y') }}@else Storno zu Rechnung {{ $invoice->cancels?->number }}@endif</td>
</tr></table>

<table style="margin-top:6mm">
  <thead><tr><th>Leistung</th><th>Datum</th><th class="right">USt.</th><th class="right">Netto</th><th class="right">Brutto</th></tr></thead>
  <tbody>
  @foreach($invoice->lines as $line)
    <tr>
      <td>{{ $line->description }}</td>
      <td>{{ $line->service_date?->format('d.m.Y') }}</td>
      <td class="right">{{ number_format($line->vat_rate_bp / 100, 0) }} %</td>
      <td class="right">{{ $eur($line->net_cents) }}</td>
      <td class="right">{{ $eur($line->gross_cents) }}</td>
    </tr>
  @endforeach
  </tbody>
</table>
<table style="margin-top:4mm; width:60%; margin-left:40%">
  <tr><td>Summe netto</td><td class="right">{{ $eur($invoice->net_cents) }}</td></tr>
  @foreach($invoice->lines->groupBy('vat_rate_bp') as $rate => $lines)
    @if($rate > 0)<tr><td>Umsatzsteuer {{ number_format($rate / 100, 0) }} %</td><td class="right">{{ $eur($lines->sum('vat_cents')) }}</td></tr>@endif
  @endforeach
  <tr><td><strong>Gesamtbetrag</strong></td><td class="right"><strong>{{ $eur($invoice->gross_cents) }}</strong></td></tr>
  @if($invoice->paid_cents > 0)
    <tr><td>Bereits bezahlt / verrechnet</td><td class="right">{{ $eur($invoice->paid_cents) }}</td></tr>
    <tr><td><strong>Offen</strong></td><td class="right"><strong>{{ $eur($invoice->gross_cents - $invoice->paid_cents) }}</strong></td></tr>
  @endif
</table>
<p style="margin-top:8mm">
  @if($invoice->kind === 'invoice')
    Bitte überweise den offenen Betrag bis {{ $invoice->due_on->format('d.m.Y') }} auf {{ $school->iban }} ({{ $school->bic }}) mit dem Verwendungszweck {{ $invoice->number }}.
  @endif
  Leistungszeitraum entsprechend den angegebenen Daten. Prüfungsgebühren der Prüforganisation werden als durchlaufender Posten ohne Umsatzsteuer weitergegeben.
</p>
<p class="small muted">Demo-Dokument mit erfundenen Daten. Keine echte Rechnung.</p>
@endsection
