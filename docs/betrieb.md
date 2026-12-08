# Betrieb

## Container

`deploy/compose.yml` startet vier Container aus zwei Images:

| Dienst | Aufgabe |
| --- | --- |
| `api` | Laravel auf FrankenPHP, Port 8850 im internen Netz |
| `queue` | `php artisan queue:work` (Benachrichtigungen) |
| `scheduler` | `php artisan schedule:work` |
| `web` | Next.js standalone, Port 3850 im internen Netz |

Die Container laufen ohne Root-Rechte und hängen am externen Docker-Netz `edge`, in dem auch der gemeinsame Reverse-Proxy (Caddy) und die Datenbank laufen. Es werden keine Ports auf dem Host geöffnet.

## Einrichtung

1. Datenbank und eigenen Benutzer anlegen (utf8mb4).
2. `deploy/.env.example` nach `deploy/.env` kopieren und ausfüllen (`APP_KEY` mit `php artisan key:generate --show` erzeugen, `SEED_PRIVATE_PASSWORD` zufällig).
3. `docker compose -f deploy/compose.yml up -d --build`
4. `docker compose -f deploy/compose.yml exec api php artisan migrate --seed --force`
5. `deploy/fahrschulmanager.caddy` mit dem echten Hostnamen in die Caddy-Konfiguration aufnehmen und Caddy neu laden.

## Geplante Aufgaben

| Zeit (Europe/Berlin) | Befehl | Zweck |
| --- | --- | --- |
| alle 15 Minuten | `lessons:remind` | Erinnerung an Fahrstunden in den nächsten 24 Stunden |
| 06:30 | `dunning:run` | Mahnstufen für überfällige Rechnungen |
| täglich | `queue:prune-failed` | alte fehlgeschlagene Jobs löschen |
| 04:30 (nur mit `DEMO_MODE=true`) | `demo:reset --force` | Demo-Daten neu aufsetzen |

## Aktualisieren

```bash
git pull
docker compose -f deploy/compose.yml up -d --build
docker compose -f deploy/compose.yml exec api php artisan migrate --force
```

## Sicherheit

- HTTPS, HSTS, CSP, `X-Frame-Options: DENY` und weitere Header setzt Caddy; Next.js setzt sie zusätzlich.
- Passwörter mit Argon2id, Sessions verschlüsselt, Cookie `Secure`, `HttpOnly`, `SameSite=Lax`.
- Rate-Limits für Login, Anmeldung, öffentliche Endpunkte und die API.
- Audit-Protokoll für fachliche Änderungen.
