# FahrschulManager

Verwaltung für Fahrschulen in Deutschland: Online-Anmeldung, Schülerakte mit Unterlagen und Antrag bei der Führerscheinstelle, Fahrstundenplanung mit Buchungsregeln, digitale Unterschrift nach der Fahrstunde, Ausbildungsstand und Prüfungsreife, Theorieunterricht, Prüfungen, Rechnungen nach GoBD, Zahlungen und Mahnwesen. Mit Bereichen für Büro, Inhaber, Fahrlehrer (mobil) und Fahrschüler.

**Live-Demo:** https://fahrschulmanager.152-239-127-121.sslip.io (Demo-Umgebung, keine echten Daten, nächtlicher Reset um 04:30 Uhr)

| Rolle | E-Mail | Passwort |
| --- | --- | --- |
| Inhaberin | `demo-inhaber@gruenpfeil.example` | `Demo-Fahrschule-2026` |
| Büro | `demo-buero@gruenpfeil.example` | `Demo-Fahrschule-2026` |
| Fahrlehrer | `demo-fahrlehrer@gruenpfeil.example` | `Demo-Fahrschule-2026` |
| Fahrschüler | `demo-schueler@gruenpfeil.example` | `Demo-Fahrschule-2026` |
| Inhaber einer zweiten Fahrschule | `demo-inhaber@elbblick.example` | `Demo-Fahrschule-2026` |

Demo-Zugänge können alles ansehen, aber nichts ändern; das erzwingt die API. Auf der Login-Seite melden Knöpfe direkt mit einer Rolle an.

## Screenshots

| Desktop | |
| --- | --- |
| ![Übersicht Büro](docs/screenshots/desktop-buero.png) | ![Wochenkalender](docs/screenshots/desktop-kalender.png) |
| ![Schülerakte](docs/screenshots/desktop-schueler.png) | ![Rechnungen](docs/screenshots/desktop-rechnungen.png) |

| Mobil | | |
| --- | --- | --- |
| ![Fahrlehrer: Tagesplan](docs/screenshots/mobile-fahrlehrer.png) | ![Schülerportal](docs/screenshots/mobile-portal.png) | ![Fahrstunde buchen](docs/screenshots/mobile-buchen.png) |

## Funktionen

- **Anmeldung:** öffentliches Formular mit Preisliste, Pflichtangaben für Minderjährige (erziehungsberechtigte Person), Spam-Schutz; das Büro nimmt an, daraus entstehen Schülerakte, Zugang, Ausbildungsvertrag und Unterlagen-Checkliste (Sehtest, Erste Hilfe, Passbild, Ausweis).
- **Fahrstunden:** Wochenkalender je Filiale, freie Termine aus Arbeitszeiten, Abwesenheiten und Fahrzeugen. Keine Doppelbuchung von Fahrlehrer, Fahrzeug oder Schüler (Datenbanksperre), Tageshöchstzeit für Fahrlehrer, passendes Fahrzeug (Klasse, Schaltung) wird automatisch gewählt. Im Schülerportal gelten zusätzlich Vorlauf, Buchungshorizont, Arbeitszeiten und eine Höchstzahl offener Buchungen; ist nichts frei, gibt es eine Warteliste. Sonderfahrten (Überland, Autobahn, Nacht) als eigene Stundenarten.
- **Absage:** Schüler können bis zur Frist der Fahrschule kostenlos absagen, danach wird die eingestellte Ausfallgebühr fällig; nur das Büro kann sie erlassen, mit Begründung.
- **Nach der Fahrstunde:** Fahrlehrer erfassen Kilometer, Notizen und Bewertungen je Lernziel, der Schüler unterschreibt auf dem Handy. Unterschriebene Stunden sind unveränderlich, Korrekturen werden als eigener Eintrag mit Grund protokolliert.
- **Prüfungsreife:** Pflichtstunden je Klasse als datierte Regeln (Grundlage für die Reform 2027 ohne Codeänderung), Fortschritt Theorie und Praxis, Bestätigung der Reife durch den Fahrlehrer, Prüfungstermine und Ergebnisse, Bestehensquoten.
- **Geld:** Kontoauszug je Schüler (Buchungen, Zahlungen, Erlasse), Rechnungen mit fortlaufender Nummer, eingefrorener Empfängeranschrift und Storno per Gegenrechnung (GoBD), Zahlungen werden ältesten Rechnungen zuerst zugeordnet, Mahnstufen nach 7, 21 und 35 Tagen, Beträge in Cent.
- **Kommunikation:** Nachrichten zwischen Büro und Schüler, Erinnerung vor jeder Fahrstunde, Kalender-Abo (iCal) für Fahrlehrer und Schüler.
- **Auswertung:** Kennzahlen für die Inhaberin (Auslastung, Umsatz, offene Posten, Bestehensquoten), CSV-Export der Bestehensquoten für die mit der Reform geplante Veröffentlichung über die Mobilithek (ohne automatische Übermittlung), Audit-Protokoll.
- **Datenschutz:** Rollen nach Need-to-know (Fahrlehrer sehen nur ihre Schüler und keine Finanzen), Datenauskunft als JSON, Anonymisierung mit Aufbewahrung der Rechnungen, Impressum und Datenschutzerklärung.
- **Mandantenfähig:** jede Tabelle trägt `school_id`, ein globaler Scope filtert jede Abfrage; fremde Datensätze liefern 404.

## Technik

| Bereich | Stack |
| --- | --- |
| API | Laravel 13 (PHP 8.4), MySQL 8.4, Sanctum (SPA-Session mit httpOnly-Cookie), Policies, Actions, Datenbank-Queue und Scheduler, dompdf, Fehler nach RFC 9457 |
| Frontend | Next.js 16 (App Router), TypeScript, Tailwind CSS 4, shadcn/ui, TanStack Query, react-hook-form + zod, Deutsch und Englisch |
| Tests | PHPUnit gegen MySQL (Buchungsregeln, parallele Buchung, Absage, Prüfungsreife, Finanzen, Mandanten- und Rollentrennung), Larastan, Playwright (Hauptablauf, Zugriffsschutz) mit axe (WCAG 2.1 AA) auf Desktop und Mobil |
| Betrieb | Docker Compose (FrankenPHP, Node) hinter Caddy mit HTTPS, GitHub Actions |

Mehr dazu: [Architektur](docs/architektur.md), [Betrieb](docs/betrieb.md).

## Lokal starten

Voraussetzungen: PHP 8.4 oder neuer mit `pdo_mysql`, `gd`, `intl`; Composer; Node.js 24; MySQL 8.4 mit einer Datenbank für die App und einer für die Tests.

```bash
cd api
cp .env.example .env          # Datenbankzugang und SEED_PRIVATE_PASSWORD eintragen
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve --port=8850
```

```bash
cd frontend
npm install
NEXT_PUBLIC_DEMO_MODE=true npm run dev -- -p 3850
```

Dann http://localhost:3850 öffnen. Die nicht-Demo-Konten (zum Beispiel `buero@gruenpfeil.example`) nutzen das Passwort aus `SEED_PRIVATE_PASSWORD`.

## Tests

```bash
cd api && php artisan test && vendor/bin/phpstan analyse && vendor/bin/pint --test
cd frontend && npm run lint && npm run typecheck
E2E_PASSWORD=<SEED_PRIVATE_PASSWORD> npx playwright test   # API und Frontend müssen laufen, Datenbank frisch geseedet
```

## Hinweis

Alle Personen, Fahrschulen und Adressen sind erfunden. Die Anwendung ist ein Portfolio-Projekt und ersetzt keine rechtliche Prüfung der Fahrschüler-Ausbildungsordnung oder der GoBD.

## Lizenz

MIT, siehe [LICENSE](LICENSE).
