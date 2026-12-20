# WCS Hannover – To-Do

Offene manuelle Aufgaben rund um wcs-hannover.de und sugarpush.dance.

## Offen

- ☐ **GitHub Repository Secret `ADMIN_API_TOKEN` einrichten** (eingetragen am 19.12.2026)  
  - Wo: [GitHub → donkuleone/wcshannover → Settings → Secrets and variables → Actions](https://github.com/donkuleone/wcshannover/settings/secrets/actions) → *New repository secret*, Name `ADMIN_API_TOKEN`, Wert \= derselbe D1 Admin API Token wie in Cloudflare.  
  - Warum: Wird von den Workflows `sync-events.yml` (Sync-Bericht per E-Mail) und `weekly-stats-report.yml` (Wochen-Statistik per E-Mail) genutzt. Aktuell fehlt das Secret, deshalb werden die E-Mail-Berichte übersprungen.  
  - Hinweis: Als **Secret** (nicht als normale Variable) anlegen und den Token niemals ins Repo schreiben.

## Erledigt

- (noch nichts)