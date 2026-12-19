# Cloudflare D1 – Live-Architektur (D1 als Single Source of Truth + Read-Only Sheet-Spiegel)

Seit **PR #11 (19.12.2026)** ist **Cloudflare D1 (`sugarpush-events`)** die alleinige *Single Source of Truth* für `wcs-hannover.de` und `sugarpush.dance`. Das Google Sheet (`Events`-Tab) dient als **automatischer Read-Only-Spiegel / Backup** (mit `warningOnly`-Schutz).

```text
Admin (/admin/) & Formulare (/api/submit) & 15 Automations (/api/admin/events)
        │
        ▼
  Cloudflare D1 (sugarpush-events)  ◄── Single Source of Truth
        │
        ├──▶ scripts/export-d1.mjs (--archive-past)  ──▶ public/data/events.json, sitemap.xml, stats-history.json
        │                                                └──▶ GitHub Pages (wcs-hannover.de) & Cloudflare Pages (sugarpush.dance)
        └──▶ scripts/sync-d1-to-sheet.mjs            ──▶ Code.gs (sync_snapshot_from_d1) ──▶ Google Sheet (Read-Only Mirror)
```

## Zentrale Dateien & Endpunkte

| Datei / Endpunkt | Zweck |
| :--- | :--- |
| `db/schema.sql` | SQLite/D1-Schema (`events`, `submissions`, `whatsapp_requests`, `sync_meta`, `sync_runs`, `event_changes`, `dataset_snapshots`; `sync_log` ist Legacy/ungenutzt) |
| `src/lib/d1.ts` | Mapping (`events.json` ↔ D1), SQL-Builder, Filter-Parser & CORS-Helper |
| `src/lib/d1Admin.ts` | Fail-Closed Auth (`Cf-Access-Jwt-Assertion` / `Authorization: Bearer $ADMIN_API_TOKEN`) & Validierung |
| `src/lib/d1Mirror.ts` | Sichtbarkeit, Sortierung, Export-Normalisierung & 34-Spalten-Mapping (`A–AH`) für den Sheet-Mirror |
| `scripts/export-d1.mjs` | Exportiert D1 → `public/data/events.json`, `sitemap.xml` & `stats-history.json` (inkl. `--archive-past`) |
| `scripts/sync-d1-to-sheet.mjs` | Spiegelt D1-Zeilen in Chunks (100 Zeilen/Chunk, optional `--include-whatsapp`) via `Code.gs` ins Sheet |
| `scripts/sync-d1.mjs` | Legacy-Skript aus der Hybrid-Phase (**nicht** mehr in `sync-events.yml` aktiv!) |
| `functions/api/events.ts` | Öffentliche Read-API `GET /api/events` |
| `functions/api/admin/events.ts` | Geschützte CRUD-API (`GET/POST/PUT/DELETE /api/admin/events`) |
| `db/migrations/004_sync_runs.sql` | Run-Analytics: `sync_runs` (je Lauf), `event_changes` (Änderungsprotokoll, dauerhaft), `dataset_snapshots` (wöchentlich) – vor Nutzung einmalig per `wrangler d1 execute` anwenden |
| `src/lib/runAnalytics.ts` | Diff/Klassifikation (`create/update/enrich/archive/reactivate/delete`), Snapshot-Aggregation, Ranking, Ampel „überfällig“, Sheet-Mapping (`RunLog`) |
| `functions/api/_runLog.ts` | Atomares Schreiben von Mutation + Protokoll (D1 `batch`), Run-Kontext (`X-Run-Id`), Stale-Run-Cleanup, Wochen-Snapshot |
| `functions/api/admin/runs.ts` / `runs/[id].ts` | `POST /api/admin/runs` (Lauf starten), `POST /api/admin/runs/<id>` (beenden, Zähler serverseitig), `GET` Liste/Detail |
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
3. **`src/lib/d1Mirror.ts`** aktualisieren (`SHEET_EVENT_HEADERS`, `normalizeExportEvent`, `mapEventToSheetRow`).
4. **`Code.gs`** (`EVENT_HEADERS`) aktualisieren und als neue Web-App-Version bereitstellen, damit der Read-Only-Mirror die neue Spalte übernimmt.
5. **`prompts/sheet_rules.md`** (neues JSON-Feld) & **`GEMINI.md`** synchron anpassen.
6. Tests & Dry-Runs ausführen (`npm test`, `npx tsc --noEmit`, `node scripts/export-d1.mjs --dry-run`).

## Lokal testen (ohne Cloudflare-Zugang)

```bash
node scripts/export-d1.mjs --input public/data/events.json --dry-run
node scripts/sync-d1-to-sheet.mjs --input public/data/events.json --dry-run
npm test
```
