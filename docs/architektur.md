# Architektur

## Überblick

```
Browser ──HTTPS──> Caddy ──/api, /sanctum──> Laravel (FrankenPHP) ──> MySQL 8.4
                         └─────────────────> Next.js (standalone)
                                             Queue-Worker, Scheduler (gleiches Image)
```

Frontend und API laufen unter derselben Domain. Dadurch funktioniert Sanctum im SPA-Modus mit einem httpOnly-Session-Cookie und CSRF-Schutz (`XSRF-TOKEN`), ohne Tokens im Browser-Speicher.

## Backend

- **Versionierte API** unter `/api/v1`, Fehler als `application/problem+json` (RFC 9457) mit stabilem `code`, übersetzter Meldung und Feldfehlern.
- **Mandanten:** Jedes fachliche Modell nutzt den Trait `BelongsToSchool`. Ein globaler Scope filtert nach der Fahrschule der angemeldeten Person und setzt `school_id` beim Anlegen. Route-Model-Binding liefert für fremde Datensätze deshalb 404. Hintergrundjobs laufen pro Fahrschule über `Tenant::run()`.
- **Rollen und Rechte:** Rollen `owner`, `office`, `instructor`, `student`. Grobe Trennung über Middleware je Routengruppe, die Entscheidung pro Datensatz über Policies (zum Beispiel: Fahrlehrer sehen nur eigene Schüler, Schüler nur sich selbst).
- **Demo-Zugänge:** Middleware `DemoReadOnly` lehnt jede schreibende Anfrage eines Demo-Kontos mit 403 ab, unabhängig vom Frontend.
- **Fachlogik in Actions und Services:** zum Beispiel `BookLesson`, `CancelLesson`, `CompleteLesson`, `CreateInvoice`, `RecordPayment`; Regeln in `BookingGuard`, `ExamReadiness`, `Ledger`, `Settlement`, `Dunning`. Controller bleiben dünn.
- **Nebenläufigkeit:** Buchungen sperren Fahrlehrer, Schüler und Fahrzeug in fester Reihenfolge (`SELECT … FOR UPDATE`), damit parallele Anfragen keine Doppelbuchung erzeugen und keine Deadlocks entstehen. Nummernkreise (Rechnung, Vertrag, Schülernummer) sind lückenlos und gesperrt.
- **Idempotenz:** Buchung, Rechnung, Storno und Zahlung verlangen einen `Idempotency-Key`. Eine Wiederholung mit gleichem Schlüssel liefert die gespeicherte Antwort statt einer zweiten Buchung.
- **Geld:** Beträge sind ganze Cent, brutto, mit Steuersatz in Basispunkten. Ein Kontobuch je Schüler hält Belastungen und Gutschriften; Rechnungen fassen offene Belastungen zusammen. Ausgestellte Rechnungen ändern sich nie, Storno erzeugt eine Gegenrechnung.
- **Unterschrift:** Der Schüler unterschreibt als SVG-Pfad oder mit getipptem Namen. Gespeichert wird ein Hash über die Stundendaten; danach ist die Stunde gesperrt, Korrekturen sind eigene Einträge.
- **Regeln als Daten:** Pflichtstunden je Klasse stehen mit Gültigkeitszeitraum in `class_requirements`. Eine geänderte Ausbildungsordnung ist ein neuer Datensatz, keine Codeänderung.
- **Zeitzone:** gespeichert und gerechnet in Europe/Berlin.

## Frontend

- Next.js App Router, alle Fachseiten als Client-Komponenten mit TanStack Query; die Rechte prüft die API, das Frontend blendet nur aus.
- Jede Ansicht hat vier Zustände: laden, leer, Fehler mit „Erneut versuchen“ und „Kein Zugriff“.
- Formulare mit react-hook-form und zod; Feldfehler der API werden den Feldern zugeordnet.
- Deutsch und Englisch, Formatierung über `Intl` mit `de-DE` und Europe/Berlin, selbst gehostete Schrift (Sofia Sans Semi Condensed).
- Startseiten je Rolle: Büro und Inhaber sehen den Tag als Straße mit einer Spur je Fahrlehrer, Fahrlehrer ihre Woche, Fahrschüler den Weg zur Prüfung als Stationen (`components/road`). Filter stehen in der Adresse und überstehen das Neuladen.
- Diagramme sind eigene SVG-Bausteine ohne Bibliothek (`components/viz`): per Tastatur bedienbar, jedes auch „Als Tabelle“. Die Reihen liefern `GET /dashboard/trends`, `/instructor/week` und `/instructor/trends` (nur lesend, gleiche Rechte wie die Nachbarrouten); ein Klick führt zur gefilterten Liste.
- Barrierefreiheit: native Formularelemente, Skip-Link, sichtbarer Fokus, Kontrast nach WCAG 2.1 AA, axe-Prüfung in den E2E-Tests.

## Tests

- **PHPUnit** (MySQL): Buchungsregeln und Doppelbuchung, Absage mit und ohne Gebühr, Prüfungsreife, Rechnung, Storno, Zahlungszuordnung, Mahnstufen, Mandanten- und Rollentrennung, Demo-Schreibschutz.
- **Larastan** Stufe 5, **Pint** für den Stil.
- **Playwright:** Online-Anmeldung → Annahme im Büro → erster Login im Schülerportal; Buchung durch das Büro → Fahrstunde beim Fahrlehrer; Zugriffstests für alle Rollen und zwischen Fahrschulen; Startseiten mit Filtern, Tastatur, Zahlenabgleich mit der API und Fehlerzustand; axe auf allen Hauptseiten, Desktop und Mobil.
