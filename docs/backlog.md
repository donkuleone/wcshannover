# Backlog – WCS Hannover & Sugar Push

Offene Punkte zum späteren Anschauen und Priorisieren.

## Content & Datenqualität

* **Dopplung zwischen `highlight` („Besonderheit“) und `beschreibung` prüfen:**
  * Beispiel: *Hamburg Christmas Swing* — Inhalte aus der Besonderheit wiederholen sich teilweise in der Beschreibung.
  * Ziel: Bei Gelegenheit redaktionell schärfen (entweder klare Arbeitsteilung: `beschreibung` = Überblick/Infos, `highlight` = echtes Einzel-Highlight — oder Doppelung in Prompts/`prompts/sheet_rules.md` klarer abgrenzen).

## Onboarding, Video & Reichweite

* **Teaser-Video („Kurz-Tour“) nativ per HTML5 auf `wcs-hannover.de` einbinden — *Umgesetzt (19.12.2026)*:**
  * Live über Cloudflare R2 (`https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v1.mp4` + `.webp` + `.en.vtt`), eingebunden als Hero-Pill (`#open-teaser-video-hero`), HTML5-Video-Modal (`#teaser-video-modal`) und Zweit-Anker (`#kurz-tour`) über `#geschichte` (nur `wcs-hannover.de`, Details in `docs/cloudflare-r2.md`).
* **Eigenen Kurzclip für Veranstalter & kleine Communities prüfen (~45–60 s):**
  * Fokus auf Killer-Feature #1 aus `docs/killer-features.md`: kostenlose Reichweite + eigene, teilbare Event-Detailseite auch ohne eigene Website (inkl. Flyer-Drag-&-Drop & Konfliktplanung).

## Event-Meldung & Veranstalter-Self-Service

* **Magic-Edit-Link zum Nachbearbeiten eigener Event-Meldungen (ohne Login):**
  * **Ziel:** Melder:innen, die ihre E-Mail-Adresse (`submitterEmail`) angeben, erhalten per E-Mail einen persönlichen Link, über den sie **genau dieses eine Event** jederzeit selbst nachbearbeiten können (z. B. geänderte Uhrzeit, Preis, Ticket-Status, Zusatzinfos oder kurzfristige Absage) – ohne Account, Passwort oder Mail-Ping-Pong.
  * **Favorisierter Ablauf (Prüf-Workflow):** Bearbeitung funktioniert im Prinzip wie ein erneutes Einsenden: Das bestehende Meldeformular (`/melden/`) öffnet sich vorausgefüllt für dieses Event und legt beim Absenden eine Änderungsmeldung in der Admin-Warteschlange an (**Status wieder auf „Prüfen“** mit Vorher/Nachher-Diff im Admin-UI statt unkontrolliertem Direkt-Überschreiben redaktioneller Felder/Übersetzungen).
  * **Technik-Skizze (Cloudflare D1 & Resend):**
    * Kryptografischer Zufalls-Token (32 Bytes, Base64URL) statt rein zustandslos signiertem Link; in D1 nur der SHA-256-Hash in einer Tabelle `event_edit_tokens` (`token_hash`, `submission_id`, `published_event_id`, `expires_at`, `revoked_at`) – dadurch im Admin-UI einzeln sperrbar und zeitlich begrenzt (z. B. Ablauf 14 Tage nach `end_datum` bzw. 12 Monate bei wiederkehrenden Kursen).
    * Token über Hash-Fragment oder sofortiges `history.replaceState` vor Referrer-/Log-Leaks schützen; niemals in `events.json` oder öffentliche APIs exportieren.
    * Nur melder-relevante Felder editierbar (keine internen/redaktionellen Felder wie `wsdc`, `pro`, Koordinaten oder `event_translations`); optional eigener Button für kurzfristige Absage/Verschiebung.
  * **Offene Entscheidungen (später klären):**
    1. **Versandzeitpunkt der Mail:** Erst in der Freigabe-Mail (`functions/api/admin/submissions.ts`, 0 % Mail-Bombing-Risiko) oder schon direkt nach dem Einsenden (`functions/api/submit.ts`, dann zwingend mit D1-Rate-Limit)?
    2. **Prüf-Modus:** Immer komplett über Admin-Diff freigeben (Tendenz) oder ausgewählte zeitkritische Felder (z. B. `ticket_status`, `uhrzeit`, Absage) optional direkt live schalten?
    3. **Verhalten vor Erst-Freigabe:** Darf der Link solange `status = 'pending'` ist die eigene offene Meldung direkt aktualisieren?
    4. **Umgang mit bestehenden Events / QA-Automations:** Markierung von Veranstalter-Änderungen, damit automatisierte Recherche-/QA-Läufe bewusste Korrekturen nicht überschreiben, und klarer Hinweis im UI auf die Build-/Prüf-Verzögerung.


## Admin-Konsole & Betrieb

* **Run-Analytics-Dashboard im Admin-UI (`/admin/`, beide Portale) – *Umgesetzt (19.12.2026, Branch `feat/run-analytics`, Phasen 1–5)*:** Admin-Tab `Analytics` (`https://sugarpush.dance/admin/?tab=analytics`), Details in `GEMINI.md` (Run-Analytics) und `docs/cloudflare-d1.md`. **Offen/Ausrollen:** Migration `004_sync_runs.sql` auf D1 anwenden, `Code.gs` neu deployen (Tab `RunLog`), Prompts/Automations auf Lauf-Start/-Ende umstellen (siehe `prompts/sheet_rules.md`), Token-Werte nur falls die Automation-Umgebung sie liefert. Nicht umgesetzt: Verdichtung zu `daily_stats` (Notbremse erst bei > 500 MB relevant). Ursprüngliche Idee:
  * **Ziel:** Transparenz über die automatisierten Crawl-/Recherche-Läufe (`prompts/update_*.txt`): *Welcher Lauf hat wann wie viele Events neu angelegt, geändert, archiviert/gelöscht oder angereichert – und lohnt sich der Lauf?* Dazu eine **Zeithistorie** (Trends über Wochen/Monate) und Datenqualitäts-Kennzahlen.
  * **Ist-Stand:** Pro Lauf wird heute genau eine Zeile in das Google-Sheet-Tab `SyncLog` geschrieben (`zeitpunkt`, `quelle`, `status`, `neu`, `geaendert`, `entfernt_archiv`, `aktiv_gesamt`, Freitext, Link; siehe `prompts/sheet_rules.md` §5). Das ist von Hand befüllt (vom LLM gezählt), nicht abfragbar und nicht im Admin-UI sichtbar. `functions/api/admin/overview.ts` liefert nur Momentaufnahmen (Event-Anzahl, offene Meldungen, `sync_meta`).
  * **Empfehlung: Zählen im Backend, nicht im Prompt.** Die Zahlen sollten **nicht** vom LLM selbst gemeldet werden (Zählfehler, vergessene Läufe), sondern von der Admin-API, die ohnehin jede Mutation sieht (`POST/PUT/DELETE /api/admin/events`). Der Prompt liefert nur Kontext (Lauf-ID, Quelle) und schließt den Lauf ab.
  * **Datenmodell (D1, neue Migration `004_sync_runs.sql`):**
    * `sync_runs` – ein Datensatz je Lauf: `run_id` (UUID), `source` (z. B. `regional`, `wsdc_pro`, `socials_eu_ost`, `qa_enrichment`, `seeding_weekly`), `started_at`, `finished_at`, `status` (`running|ok|keine_aenderungen|fehler`), `counts_*` (`created`, `updated`, `deleted`, `archived`, `reactivated`, `enriched`, `noinfo`, `skipped`, `errors`), `active_total_after`, `summary` (Kurztext), `workflow_run_url`, `model`/`duration_ms` (optional), `cost_estimate` (optional, falls ermittelbar).
    * `event_changes` – Änderungsprotokoll (Audit-Trail) je Mutation: `id`, `run_id` (nullable → manuelle Admin-Edits/Einreichungen auch erfasst), `event_id`, `action` (`create|update|delete|archive`), `fields_changed` (JSON-Liste), `old_hash`/`new_hash` bzw. kompakter Diff, `country`, `category`, `distance_class` (`regional|pro|wsdc|social_eu`), `at`.
    * `dataset_snapshots` – täglicher Schnappschuss (vom 4h-Sync oder Cron): `date`, `active_total`, Aufschlüsselung nach Land/Kategorie/Typ (`wsdc`, `pro`, `social`), Anteil mit `beschreibung`/`trainer`/`lat,lng`/`website` (Vollständigkeitsquoten), Zahl `noinfo`, Zahl abgelaufener/veralteter Events (`last_verified` ggf. als neues Feld).
  * **Datenfluss (Vorschlag, in dieser Reihenfolge):**
    1. Prompt startet mit `POST /api/admin/runs` `{ source }` → erhält `run_id`.
    2. Alle Event-Writes des Laufs senden Header `X-Run-Id: <run_id>`; `functions/api/admin/events.ts` schreibt `event_changes` im selben D1-`batch()` wie die Mutation (kein Drift möglich).
    3. Prompt beendet mit `POST /api/admin/runs/<run_id>/finish` `{ status, summary, workflow_run_url }`; die Zähler aggregiert das Backend aus `event_changes` (Fallback: Timeout-Job markiert hängende `running`-Läufe als `fehler`).
    4. Der bisherige `SyncLog`-Sheet-Eintrag entfällt später oder wird als Read-Only-Spiegel aus `sync_runs` erzeugt (analog zu `sync-d1-to-sheet.mjs`) – bis dahin Parallelbetrieb.
    5. Nicht-Prompt-Quellen (Admin-UI-Edits, freigegebene Meldungen, Magic-Edit-Links) laufen mit festen Pseudo-Quellen (`manual_admin`, `submission`, `edit_link`) ebenfalls in `event_changes` → Vergleich „Crawler vs. Community“.
  * **Darstellungen (neuer Admin-Tab „Analytics“, Chart-Bibliothek leichtgewichtig, z. B. inline SVG oder `uPlot`; kein schweres Framework):**
    1. **KPI-Kacheln (letzte 7/30 Tage):** Neue Events, Änderungen, Löschungen/Archivierungen, Fehlerläufe, aktive Events gesamt, Ø Vollständigkeit.
    2. **Lauf-Tabelle** (sortier-/filterbar nach Quelle, Status, Zeitraum) mit Zeile je Lauf: Dauer, `+neu / ~geändert / −entfernt`, Link zum Workflow-Run und Aufklappen auf die konkreten Events (`event_changes`).
    3. **Ertrag pro Prompt (Ranking):** Ø neue/geänderte Events pro Lauf und „Leerlauf-Quote“ (Anteil Läufe mit 0 Änderungen) → zeigt, welche Automations sich lohnen bzw. seltener laufen können.
    4. **Zeitreihe (gestapelt):** Neu/Geändert/Entfernt pro Tag/Woche, filterbar nach Quelle, Land, Kategorie.
    5. **Bestandsverlauf:** Aktive Events über die Zeit (Linie), getrennt nach Typ (regional, Pro, WSDC, Socials) und Marke (Hannover vs. Sugar Push).
    6. **Länder-/Seeding-Heatmap:** Events und Socials je Land über die Zeit – direkt verknüpft mit den Seeding-IDs aus `/stats/` (z. B. *„AT-SEED“ hat +4 Socials gebracht*), prüft die Wirksamkeit des Weekly Top-1 Seeding-Workers.
    7. **Datenqualität:** Vollständigkeitsquoten (Beschreibung, Koordinaten, Trainer, Website), Anteil `noinfo`, Events mit totem/abgelaufenem Link, Lücken-Liste „Handlungsbedarf“.
    8. **Community/Redaktion (optional):** Eingänge vs. Freigaben/Ablehnungen, Durchlaufzeit Meldung → live, Übersetzungs-Abdeckung (DE/EN).
    9. **Fehler-/Gesundheitsansicht:** Fehlgeschlagene oder ausgebliebene Läufe (erwartete Frequenz je Automation vs. letzter Lauf → Ampel „überfällig“).
    10. **Beide Marken:** Da D1 gemeinsam genutzt wird, ein Marken-/Region-Filter (`wcs-hannover.de` ≤ 175 km vs. `sugarpush.dance` > 175 km) statt zweier getrennter Dashboards.
  * **Weitere sinnvolle Erfassungsfelder (bei Bedarf):** Token-/Kostenverbrauch je Lauf, Anzahl besuchter Quell-URLs und Fehlerquote beim Abruf, Trefferquote „Kandidaten gefunden → übernommen“, Dubletten-Funde, Anzahl Übersetzungen (`translate-d1.mjs`) je Sync.
  * **Kommentar / Bewertung:**
    * *Hoher Nutzen bei überschaubarem Aufwand*, weil Admin-API, D1, Sync-Workflow und Admin-UI bereits existieren – im Kern fehlen zwei Tabellen, ein Header und eine Tab-Ansicht.
    * Der wichtigste Designentscheid ist **serverseitiges Zählen via `run_id`** statt Selbstauskunft der Prompts: robust, auch bei abgebrochenen Läufen, und liefert gratis den feinen Audit-Trail (Wer/Was/Wann), der auch für Rollbacks und das Magic-Edit-Konfliktkonzept (Markierung von Veranstalter-Änderungen gegenüber QA-Läufen) nützlich ist.
    * **Historie nicht rückwirkend:** Ältere Läufe existieren nur im `SyncLog`-Blatt; ein einmaliger Import (`scripts/`) kann sie als grobe `sync_runs` (ohne `event_changes`) übernehmen, damit die Zeitreihe nicht bei null beginnt.
    * **Stolpersteine:** (a) Batch-Schreibvorgänge des Prompts müssen den `X-Run-Id`-Header zuverlässig setzen → in `prompts/sheet_rules.md` verbindlich und per Fallback `run_id = NULL` (= „unbekannt/manuell“) abfangen; (b) Datenschutz: `event_changes` enthält nur Event-Daten, keine E-Mail-Adressen aus Meldungen; (c) Speicherwachstum: `event_changes` nach z. B. 12 Monaten zu Tagesaggregaten verdichten; (d) Prompts laufen als Cloud-Automations – der Endpunkt muss mit dem vorhandenen `ADMIN_API_TOKEN` erreichbar sein (heute bereits der Fall).
  * **Entscheidungen (19.12.2026):**
    1. **`SyncLog` im Sheet:** bleibt als **Read-Only-Spiegel** (befüllt aus `sync_runs`, analog `sync-d1-to-sheet.mjs`); keine manuelle Pflege mehr durch die Prompts, sobald Phase 2 steht.
    2. **Detailtiefe `event_changes` (schlank, „Speicher-sparsam“):** nur `event_id`, `action`, Liste der geänderten **Feldnamen**, Land/Kategorie/Typ und Zeitpunkt – **kein** Vorher/Nachher-Text (kein Rollback über dieses Log; dafür gibt es Git-Historie von `events.json` und D1-Backups). **Lange Historie gewünscht → `event_changes` und `sync_runs` bleiben dauerhaft (kein automatisches Löschen).** Größenordnung: ca. 150–250 Bytes je Änderung, bei grob 20–100 Änderungen/Tag ≈ 3–8 MB pro Jahr, d. h. auch nach 10 Jahren < 100 MB bei 5 GB D1-Free-Limit. Nur als Notbremse: Überschreitet die Tabelle z. B. 500 MB, werden die ältesten Details zu Tagesaggregaten (`daily_stats`: Datum × Quelle × Aktion × Zähler) verdichtet – Dashboard-Zeitreihen bleiben dadurch lückenlos.
    3. **Token-/Kosten-Tracking:** Aufnahme als **optionale, nullable Felder** (`tokens_in`, `tokens_out`, `model`, `cost_estimate`) im `finish`-Aufruf. *Einschränkung:* Der Prompt-Lauf selbst kennt seinen Token-Verbrauch in der Regel nicht; die Werte erscheinen nur, wenn die Automation-Umgebung sie bereitstellt (vorab im ersten Lauf prüfen). Ohne Werte bleibt die Spalte leer und das Dashboard blendet sie aus. Laufdauer, besuchte URLs und Fehlerquote sind dagegen immer verfügbar und dienen als Ersatz-Kennzahl für den „Aufwand“ eines Laufs.
    4. **Chart-Technik (Erläuterung):** Gemeint ist nur, *womit* die Diagramme im Browser gezeichnet werden – das hat **nichts mit Datenbank-Speicher** zu tun. **Entscheidung: selbstgebautes inline SVG** in Preact (Balken/Linien), keine Chart-Bibliothek → keine neue Abhängigkeit, kein zusätzlicher Bundle-Ballast, passt zum „kein CDN“-Prinzip; nur im Admin-Chunk geladen, nicht auf den öffentlichen Seiten.
    5. **Dashboard soll nicht erschlagen:** Standardansicht = nur 4 KPI-Kacheln + eine Zeitreihe + Lauf-Tabelle der letzten 14 Tage; alle weiteren Ansichten (Ranking, Heatmap, Datenqualität, Community) einklappbar bzw. als Unter-Tabs, standardmäßig zu. `dataset_snapshots` nur wöchentlich (statt täglich) und nur aggregierte Zahlen → minimaler Speicher.
  * **Implementierungsfahrplan:**
    * **Phase 0 – Vorbereitung (0,5 Tag):** Entscheidungen oben treffen, KPI-Liste final festlegen, `prompts/update_*.txt`-Inventar mit stabilen `source`-Kennungen anlegen.
    * **Phase 1 – Fundament (1–1,5 Tage):** Migration `004_sync_runs.sql` (`sync_runs`, `event_changes`), Endpunkte `POST /api/admin/runs` und `.../finish`, `events.ts` schreibt `event_changes` (inkl. `X-Run-Id`, Pseudo-Quellen für manuelle Edits/Einreichungen); Vitest für Zähllogik. Sync-Workflow exportiert nichts Öffentliches (nur Admin).
    * **Phase 2 – Prompts anbinden (0,5–1 Tag):** `prompts/sheet_rules.md` §5 umstellen (Run starten/beenden statt manueller SyncLog-Zahlen, Sheet-SyncLog zunächst parallel); Einzel-Prompts und Weekly-Seeding-Worker anpassen; Doku-Sync in `GEMINI.md`, Design Doc und *Übersicht aller Automations*.
    * **Phase 3 – MVP-Dashboard (1–2 Tage):** `GET /api/admin/analytics?from&to&source` (Aggregationen in SQL), neuer Admin-Tab mit KPI-Kacheln, Lauf-Tabelle (inkl. Drill-down) und Zeitreihe Neu/Geändert/Entfernt; Playwright-Smoke-Test.
    * **Phase 4 – Bestand & Qualität (1 Tag):** `dataset_snapshots` (täglich im 4h-Sync), Bestandsverlauf, Vollständigkeitsquoten, Länder-Heatmap/Seeding-Wirkung, Backfill aus altem `SyncLog`.
    * **Phase 5 – Betrieb & Feinschliff (0,5–1 Tag):** Ampel „überfällig“ je Automation, Ertrags-Ranking, Aufbewahrungs-/Verdichtungsjob, optional Kosten-Tracking und Spiegel `sync_runs` → Sheet `SyncLog`; Living-Doc-Pflege (`docs/cloudflare-d1.md`).
    * **Gesamtaufwand grob:** ca. 4–6 Arbeitstage; nach Phase 3 bereits produktiv nutzbar (MVP).