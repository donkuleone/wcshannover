# Cloudflare D1 – Live-Architektur (D1 als Single Source of Truth)

Seit **PR #11 (19.12.2026)** ist **Cloudflare D1 (`sugarpush-events`)** die alleinige *Single Source of Truth* für `wcs-hannover.de` und `sugarpush.dance`. Das frühere Google Sheet (inkl. Apps Script `Code.gs`) wurde im Dezember 2026 **vollständig entfernt**; ein Datei-Export (CSV/Excel/Google Sheets) ist als Download im Admin-Dashboard geplant (siehe `docs/backlog.md`).

```text
Admin (/admin/) & Formulare (/api/submit) & 15 Automations (/api/admin/events)
        │
        ▼
  Cloudflare D1 (sugarpush-events)  ◄── Single Source of Truth
        │
        └──▶ scripts/export-d1.mjs (--archive-past)  ──▶ public/data/events.json, sitemap.xml, stats-history.json
                                                         └──▶ GitHub Pages (wcs-hannover.de) & Cloudflare Pages (sugarpush.dance)
```

## Zentrale Dateien & Endpunkte

| Datei / Endpunkt | Zweck |
| :--- | :--- |
| `db/schema.sql` | SQLite/D1-Schema (`events`, `submissions`, `whatsapp_requests`, `sync_meta`, `sync_runs`, `event_changes`, `dataset_snapshots`; `sync_log` ist Legacy/ungenutzt) |
| `src/lib/d1.ts` | Mapping (`events.json` ↔ D1), SQL-Builder, Filter-Parser & CORS-Helper |
| `src/lib/d1Admin.ts` | Fail-Closed Auth (`Cf-Access-Jwt-Assertion` / `Authorization: Bearer $ADMIN_API_TOKEN`) & Validierung |
| `src/lib/d1Mirror.ts` | Sichtbarkeit, Sortierung \& Export-Normalisierung für `events.json` |
| `scripts/export-d1.mjs` | Exportiert D1 → `public/data/events.json`, `sitemap.xml` & `stats-history.json` (inkl. `--archive-past`) |
| `functions/api/events.ts` | Öffentliche Read-API `GET /api/events` |
| `functions/api/admin/events.ts` | Geschützte CRUD-API (`GET/POST/PUT/DELETE /api/admin/events`) |
| `db/migrations/004_sync_runs.sql` | Run-Analytics: `sync_runs` (je Lauf), `event_changes` (Änderungsprotokoll, dauerhaft), `dataset_snapshots` (wöchentlich) – wird automatisch angewendet (s. u.) |
| `scripts/apply-d1-migrations.mjs` + `.github/workflows/db-migrate.yml` | **Automatische Migrationen:** Jeder Push auf `main`, der `db/migrations/**` ändert, wendet neue Migrationen einmalig auf die Live-D1 an (Tracking-Tabelle `_migrations`; Baseline 001/002). Neue Migrationen als `NNN_name.sql` ablegen, Statements mit `;` am Zeilenende, keine Handarbeit mit `wrangler` nötig |`n| `src/lib/runAnalytics.ts` | Diff/Klassifikation (`create/update/enrich/archive/reactivate/delete`), Snapshot-Aggregation, Ranking, Ampel „überfällig“ |
| `functions/api/_runLog.ts` | Atomares Schreiben von Mutation + Protokoll (D1 `batch`), Run-Kontext (`X-Run-Id`), Stale-Run-Cleanup, Wochen-Snapshot |
| `functions/api/admin/runs.ts` / `runs/[id].ts` | `POST /api/admin/runs` (Lauf starten), `POST /api/admin/runs/<id>` (beenden, Zähler serverseitig), `GET` Liste/Detail |
| `functions/api/admin/report-email.ts` | `POST /api/admin/report-email { subject, text }` – E-Mail-Berichte aus GitHub Actions (Resend, Bearer `ADMIN_API_TOKEN`; Texte aus `src/lib/reportMail.ts`) |
| `functions/api/admin/analytics.ts` | `GET /api/admin/analytics?days=30` – Aggregationen für den Admin-Tab `Analytics` (`src/components/AdminAnalytics.tsx`) |
| `functions/api/health.ts` | `GET /api/health` (`eventCount` + `sync_meta`) |

## Sicherheit & Cloudflare Zero Trust

* `/admin/` und `/api/admin/*` liegen hinter **Cloudflare Access** (`sugarpush.dance`, Policy `Admin Allow`).
* Für die 15 geplanten Automations existiert in derselben Access-App ein **Public Path Override** für `/api/admin/events` (und `/api/admin/events/`).
* Der Endpunkt `/api/admin/events` selbst prüft per `requireAdmin()` **strict fail-closed**:
  * ohne Token / JWT → `HTTP 401`
  * mit gültigem `Authorization: Bearer $ADMIN_API_TOKEN` → `HTTP 200` / `201`
* `/admin/` und alle anderen `/api/admin/*`-Routen liefern ohne Cloudflare-Access-Login weiterhin `HTTP 302` → Login.

## Checkliste bei Änderungen am Datenmodell (neue Spalte/Feld)

1. **`db/schema.sql`** erweitern + einmalig `ALTER TABLE events ADD COLUMN ...;` auf der Live-D1 ausführen.
2. **`src/lib/d1.ts`** aktualisieren (`D1_EVENT_COLUMNS`, `D1EventRow`, `D1ApiEvent`, `mapEventToD1Row`, `mapD1RowToApiEvent`).
3. **`src/lib/d1Mirror.ts`** aktualisieren (`normalizeExportEvent`, Sichtbarkeit/Sortierung).
4. **`prompts/sheet_rules.md`** (neues JSON-Feld) & **`GEMINI.md`** synchron anpassen.
5. Tests & Dry-Runs ausführen (`npm test`, `npx tsc --noEmit`, `node scripts/export-d1.mjs --dry-run`).

## Lokal testen (ohne Cloudflare-Zugang)

```bash
node scripts/export-d1.mjs --input public/data/events.json --dry-run
npm test
```
