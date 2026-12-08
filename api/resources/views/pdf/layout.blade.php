<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<title>@yield('title')</title>
<style>
  @page { margin: 22mm 18mm 20mm 18mm; }
  body { font-family: DejaVu Sans, sans-serif; font-size: 9.5pt; color: #1f2937; }
  h1 { font-size: 15pt; margin: 0 0 4mm; color: #0f766e; }
  h2 { font-size: 11pt; margin: 6mm 0 2mm; color: #0f766e; }
  .muted { color: #6b7280; }
  .small { font-size: 8pt; }
  table { width: 100%; border-collapse: collapse; }
  th { text-align: left; font-weight: bold; border-bottom: 1px solid #0f766e; padding: 1.5mm 1mm; font-size: 8.5pt; }
  td { border-bottom: 1px solid #e5e7eb; padding: 1.5mm 1mm; vertical-align: top; }
  .right { text-align: right; }
  .head td { border: none; padding: 0; }
  .box { border: 1px solid #d1d5db; padding: 3mm; margin-top: 3mm; }
  .footer { position: fixed; bottom: -12mm; left: 0; right: 0; font-size: 7.5pt; color: #6b7280; text-align: center; }
  .sig { height: 14mm; }
</style>
</head>
<body>
<div class="footer">{{ $footer ?? '' }}</div>
@yield('content')
</body>
</html>
