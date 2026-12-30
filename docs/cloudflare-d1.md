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
| `db/migrations/020_run_feedback.sql` | Automation-Feedback: `run_feedback` (max. 3 strukturierte Hinweise/Lauf via `POST /api/admin/feedback`, Triage im Tab `Analytics` & durch `feedback_triage`) |
| `scripts/apply-d1-migrations.mjs` + `.github/workflows/db-migrate.yml` | **Automatische Migrationen:** Jeder Push auf `main`, der `db/migrations/**` ändert, wendet neue Migrationen einmalig auf die Live-D1 an (Tracking-Tabelle `_migrations`; Baseline 001/002). Neue Migrationen als `NNN_name.sql` ablegen, Statements mit `;` am Zeilenende, keine Handarbeit mit `wrangler` nötig |`n| `src/lib/runAnalytics.ts` | Diff/Klassifikation (`create/update/enrich/archive/reactivate/delete`), Snapshot-Aggregation, Ranking, Ampel „überfällig“ |
| `functions/api/_runLog.ts` | Atomares Schreiben von Mutation + Protokoll (D1 `batch`), Run-Kontext (`X-Run-Id`), Stale-Run-Cleanup, Wochen-Snapshot |
| `functions/api/admin/runs.ts` / `runs/[id].ts` | `POST /api/admin/runs` (Lauf starten), `POST /api/admin/runs/<id>` (beenden, Zähler serverseitig), `GET` Liste/Detail |
| `functions/api/admin/report-email.ts` | `POST /api/admin/report-email { subject, text }` – E-Mail-Berichte aus GitHub Actions (Resend, Bearer `ADMIN_API_TOKEN`; Texte aus `src/lib/reportMail.ts`) |
| `functions/api/admin/analytics.ts` | `GET /api/admin/analytics?days=30` – Aggregationen für den Admin-Tab `Analytics` (`src/components/AdminAnalytics.tsx`) |
| `functions/api/health.ts` | `GET /api/health` (`eventCount` + `sync_meta`) |
| `db/migrations/003_event_edit_tokens.sql` / `005_trusted_senders.sql` | Magic-Edit-Links (`event_edit_tokens`: nur SHA-256-Hash) und Vertrauens-Whitelist (`trusted_senders`: `type` domain\|email, `level` trusted\|blocked, `revoked_at`) |
| `src/lib/editTokens.ts` / `src/lib/editTrust.ts` | Token-Erzeugung, editierbare Feld-Whitelist, Diff; Stufenlogik A/B/C, Vertrauensbewertung (Whitelist > Mail-Domain = Event-Website > ≥ 5 freigegebene Erst-Meldungen), Domain-Vorschläge |
| `src/lib/urlRisk.ts` | Offline-Phishing-Heuristik (Score; `suspicious` = nie live, immer Prüfung + Markierung im Admin-UI/Mail; Ergebnis in `payload.urlRisk` bzw. `diff[].risk`) |`n| `functions/api/edit-event.ts` | **Öffentlich, token-geschützt** (`X-Edit-Token`): `GET` Event + Vertrauensstatus, `POST` Direkt-Übernahme (Stufe A, B bei Vertrauen) + Prüfmeldung für den Rest |
| `functions/api/_editApply.ts` | Feldänderungen auf `events` anwenden (Protokoll-Quelle `edit_link`), Vertrauens-Lookup, Tages-Limit (`EDIT_LIVE_LIMIT_PER_DAY`, Standard 5) |
| `functions/api/admin/edit-tokens.ts` | `POST` `list`/`revoke`/`rotate` je Event |
| `functions/api/admin/edit-activity.ts` | `GET` Live-Übernahmen (`reviewed_by = auto:edit-link`), `POST` `revert`/`confirm` (Admin-Tab `?tab=edits`) |
| `db/migrations/006_author_admin_requests.sql`, `src/lib/heroRequest.ts`, `functions/api/_heroRequests.ts`, `functions/api/admin/hero-requests.ts` | **Community Hero** (technisch `author_admin`): `POST /api/edit-event { action: "request_hero" }` (token-geschützt, ab 1. freigegebener Meldung, Abkühlzeit 30 Tage nach Ablehnung), Admin `GET/POST /api/admin/hero-requests` (`approve` → `trusted_senders.level = admin` + Willkommens-Mail, `reject` + Mail); Hero: **alle Felder live** (A+B+C, Entfernen), Tageslimit `EDIT_HERO_LIVE_LIMIT_PER_DAY` (25); Phishing-Verdacht & Sperre gehen immer vor |`n| `db/migrations/007_email_verifications.sql`, `src/lib/heroPublish.ts`, `functions/api/_heroPublish.ts`, `functions/api/_publishSubmission.ts`, `functions/api/verify-submission.ts` | **Community Hero – neue Events direkt live (Phase 3):** `/api/submit` erkennt Heroes (`trusted_senders.level = admin`, kein Phishing-Verdacht) und mailt einen Bestätigungs-Link (`email_verifications`, nur SHA-256-Hash, 48 h); `POST /api/verify-submission { token }` (öffentlich) veröffentlicht nach Prüfung (Hero noch gültig, kein Duplikat, Tageslimit) über die gemeinsame Freigabe-Logik `approveSubmissionRecord` (`reviewed_by = auto:hero-publish`, `payload.autoPublished`); Revert = Archivieren im Admin-Tab |`n| `db/migrations/008_events_hero.sql`, `functions/api/_heroFlag.ts` | **Hero-Badge (Phase 4):** Spalte `events.hero` (bewusst nicht in `D1_EVENT_COLUMNS`, separat gepflegt und fehlertolerant): gesetzt bei Freischaltung (Hero-Anfrage/Stufe „Community Hero“), bei neuen Events von Heroes (`approveSubmissionRecord`, Phase 3) und rückwirkend für alle Events der Person; zurückgesetzt bei Entzug/Sperre (`syncHeroFlagForEmail`); Export als `hero: true` in `events.json` (`d1Mirror`, `mapD1RowToApiEvent`) |`n| `functions/api/admin/trusted-senders.ts` | `GET` (optional `?suggest=1` Domain-Vorschläge, `?authors=1` Autorenliste mit effektivem Vertrauensstatus für den Schalter im Admin-UI) / `POST` `add`/`revoke` der Vertrauens-Whitelist |

## Magic-Edit-Link – Trust first (Stand 19.12.2026)

* Nach der Freigabe einer Meldung mit Rückmelde-E-Mail enthält die Freigabe-Mail `https://…/melden/#edit=<token>` (32 Byte, nur SHA-256-Hash in D1, Hash-Fragment gegen Referrer-/Log-Leaks).
* **Stufen:** A (immer live): `ticket_status`, `uhrzeit`, `datum`, `endDatum` · B (live bei Vertrauen): `ort`, `preis`, `beschreibung`, `trainer`, `location_details`, `anmeldung_modus`, `wiederholung`, `inkl_party`, `Entfernen` (→ `status = archiv`) · C (immer Prüfung): `titel`, `kategorie`, `veranstalter`, `website`, `anmeldung`, `hotel_url`, `video_url`. Neue URLs/Domains in Freitext (z. B. `beschreibung`) gehen immer in die Prüfung.
* **Vertrauen:** Whitelist/Blocklist (`trusted_senders`) > Mail-Domain (kein Freemail) = Domain der Event-Website > ≥ `EDIT_TRUST_MIN_APPROVED` (Standard 5) freigegebene Erst-Meldungen pro E-Mail (Edits zählen nicht, Gmail-Aliase normalisiert). Vertrauen hängt am Token, nicht am Formular (Spoofing-Schutz).
* **Absagen:** Von nicht vertrauten Absendern sofort live als `Abgesagt (wird geprüft)` (Badge `danger`, JSON-LD `EventCancelled`), im Admin-Tab `Live-Änderungen & Vertrauen` per `Absage bestätigen` oder `Zurücknehmen`.
* **Sicherheitsnetze:** Info-Mail mit Diff bei jeder Live-Übernahme, Ein-Klick-Revert (`beforeSnapshot`/`diff` in `submissions.payload_json`, `autoApplied = true`), Tageslimit je Event, Token sperren/rotieren, Protokoll-Quelle `edit_link` im Run-Analytics.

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

### Pflicht-Variablen für die Access-Prüfung (seit 20.12.2026)

Die Admin-API vertraut **keinen** frei setzbaren `Cf-Access-*`-Headern mehr. Jede Pages-Umgebung, die `/api/admin/*` ausliefert, braucht:

| Variable | Wert |
| :--- | :--- |
| `CF_ACCESS_TEAM_DOMAIN` | Team-Domain, z. B. `twilight-bird-e438.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | AUD-Tag der Access-App dieser Domain (mehrere Tags per Komma) |

Fehlen sie, wird der Access-Login **abgelehnt** (fail-closed); nur der Bearer-Token funktioniert dann noch. Jede zusätzliche Domain mit Functions (z. B. `www.wcs-hannover.de` in Etappe 3) braucht eine eigene Access-App und ihren AUD-Tag in `CF_ACCESS_AUD`.

## Automatischer Sync nach manuellen Admin-Änderungen

Umgesetzt auf Branch `feat/admin-sync-dispatch` (Entscheidung vom 20.12.2026, nach Test-Events, die bis zum nächsten 4h-Sync im statischen `events.json` sichtbar blieben):

* **Auslöser (Automations ausgenommen):** Nach erfolgreichem `POST`, `PUT` oder `DELETE` auf `/api/admin/events` (sowie manuellen Freigaben in `submissions.ts`) löst `functions/api/_triggerSync.ts` (Logik in `src/lib/syncTrigger.ts`) per `context.waitUntil()` den bestehenden GitHub-`repository_dispatch`-Trigger (`event_type: sync-events`) aus. Schreibzugriffe mit `X-Run-Id` (Automations/Prompts), `api_unassigned` (Bearer-Token ohne Run-ID) sowie Hero-Auto-Publish lösen **keinen** Trigger aus und laufen weiter über den normalen 4h-Cron.
* **Debounce im Workflow (`.github/workflows/sync-events.yml`):** Eigener `debounce`-Job (`if: github.event_name == 'repository_dispatch'`, `sleep 120`) mit `concurrency: { group: sync-events-debounce, cancel-in-progress: true }`, damit schnelle Admin-Änderungen den Timer zurücksetzen und nur **ein** Export läuft. Der nachgelagerte `sync`-Job (`needs: debounce`) ist separat über `concurrency: { group: sync-events, cancel-in-progress: false }` geschützt, sodass ein laufender Export/Push niemals abgebrochen wird; `schedule` und `workflow_dispatch` überspringen `debounce` und laufen sofort. Kein zusätzlicher State in D1 nötig.
* **Fehlertoleranz:** Schlägt der Dispatch fehl, wird nur geloggt (`console.warn`); der Admin-Schreibzugriff bleibt erfolgreich, und der nächste 4h-Sync zieht den Stand nach.
* **Admin-UI:** Nach dem Löschen eines Events erscheint je nach `syncTriggered` der Hinweis, dass die Live-Seite in wenigen Minuten bzw. beim nächsten Sync aktualisiert wird (DE/EN über `ta()` / `ADMIN_EN`). Zusätzlich steht im Admin-Header ein Button **„Live-Sync starten“** (`POST /api/admin/sync`), mit dem der Export-Workflow jederzeit manuell ausgelöst werden kann.
* **Voraussetzung (Secret, nicht im Repo):** Fine-grained GitHub-Token (Name auf GitHub: `cloudflare-sync-dispatch`) als Cloudflare-Pages-Secret `GITHUB_DISPATCH_TOKEN` (Repository `donkuleone/wcshannover`, `Contents: Read and write`). Optionales Flag: `ENABLE_SYNC_TRIGGER` (`false`/`0` deaktiviert).


## Tabelle `pro_profiles` (Migration `017_pro_profiles.sql`, 23.12.2026)

Kuratierte Pro-/Trainer-Profile (Quelle der Wahrheit; `public/data/pro-profiles.json` ist nur noch Export-Artefakt, geschrieben von `scripts/export-d1.mjs` im `sync-events.yml`).

| Spalte | Bedeutung |
|---|---|
| `slug` (PK) | `buildProSlug(name)` |
| `name`, `home_base`, `wsdc_division` (`''`/`Champion`/`All-Star`/`Advanced`) | Stammdaten |
| `tagline_de/en`, `bio_de/en` | Texte |
| `teaching_focus`, `community_voices`, `sources` | JSON-Text |
| `updated_at` | ISO-Zeitstempel (nur bei Inhaltsänderung) |
| `is_manual` | 1 = automatisierte Läufe (Bearer-Token) überschreiben nichts; wird bei manuellen Admin-Edits standardmäßig gesetzt |
| `locked_fields` | kommagetrennte, einzeln gesperrte Felder (camelCase) |
| `removed` | Tombstone: nicht exportiert, vom Prompt nicht neu anlegbar (HTTP `409`) |
| `wsdc_id`, `wsdc_match_status`, `wsdc_candidates_json`, `wsdc_summary_json`, `wsdc_synced_at`, `hide_wsdc_points` | **Migration `034_pro_wsdc_points.sql` (30.12.2026):** WSDC-ID (`NULL` ungeprüft, `0` kein Eintrag, `>0` verifiziert), Match-Status (`auto_verified`/`manual`/`ambiguous`/`not_found`), Kandidaten-JSON, kompaktes Punkte-Summary (für `pro-profiles.json` & SSG), Sync-Zeitstempel und Opt-out-Schalter (`1` = öffentlich ausblenden) |
| `video_highlights`, `videos_synced_at` | **Migration `031_pro_video_highlights.sql` & `035_pro_videos_synced_at.sql` (30.12.2026):** JSON-Array der kuratierten YouTube-Highlights (`title`, `url`, `year?`, `kind?`, `duration?`) und eigener Sync-Zeitstempel für die Rotation durch `.github/workflows/sync-pro-videos.yml` (`source = pro_videos`, ohne `updated_at` zu verfälschen) |

Admin-API: `GET/POST/PUT/DELETE https://sugarpush.dance/api/admin/pro-profiles` (`DELETE ?slug=` = Tombstone, `&hard=1` = endgültig). Änderungen erscheinen im Run-Analytics-Protokoll (`event_changes.event_id = pro:<slug>`, `category = pro_profile`, Quelle `pro_profiles` bzw. `manual_admin`). Seed: `node scripts/import-pro-profiles.mjs --apply` (nur bei leerer Tabelle) oder `--sql-out`.


### Migration 019 – `site_settings` (23.12.2026)
Generische Key/Value-Tabelle (`key` PK, `value`, `updated_at`) für kleine Admin-Einstellungen. Erste Keys: `board_landing_invite_below` (Standard 1) und `board_landing_counter_min` (Standard 3) für die Pinnwand-Landingpages (1–50); Pflege im Admin-Board-Tab über `GET/PUT /api/admin/board-landing-settings`, öffentlich ausgeliefert via `GET /api/board?all=1` (`settings`). Lazy per `CREATE TABLE IF NOT EXISTS`.

### Migration 018 – `embed_stats_variant_daily` (23.12.2026)
Embed-Nutzung je Darstellungsform (`board`, `nudge`, `nudge:tickets`, `nudge:partners`) pro `(day, event_id, embed_host, variant)` mit `views`/`clicks`; wird zusätzlich zu `embed_stats_daily` von `POST /api/embed-ping` befüllt (lazy per `CREATE TABLE IF NOT EXISTS`) und im Admin-Board (`AdminEmbedStats`: Summen-Chips + Spalte „Darstellung“) ausgewertet. Weiterhin anonym, keine Cookies/IPs/Pfade.
