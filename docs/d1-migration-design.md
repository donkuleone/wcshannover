# WCS Hannover – Design Doc: Datenbank-Migration (Google Sheet → Cloudflare D1)

**Status: Live & verifiziert (531 Events in Cloudflare D1, API HTTP 200\)**   \|   **Stand:** 19.12.2026   \|   **Scope:** wcs-hannover.de & sugarpush.dance

## 1\. Zielsetzung & Ausgangslage

Insbesondere für die Plattform sugarpush.dance entsteht ein deutlicher Mehrwert, wenn künftig nicht nur überregionale Socials und WSDC-/Pro-Festivals, sondern auch lokale Events und regelmäßige Kurse kleinerer West-Coast-Swing-Communities abgebildet werden. Gerade kleinere Szenen haben oft nicht die Zeit oder Expertise, frühzeitig eine eigene Plattform aufzubauen – durch eine gemeinsame, durchsuchbare Datenbasis finden Zugezogene und Einsteiger schneller Anschluss.

**Kosten-Leitplanke (verbindlich):** Das Projekt läuft aktuell vollständig privat als Community-/Prestige-Projekt (Domains und Google-Abo werden bereits privat getragen). Eine Datenbank-Lösung darf daher keine zusätzlichen laufenden Kosten verursachen – Ziel sind dauerhaft 0 € im Free Tier ohne Risiko einer Kostenfalle.

## 2\. Aktuelles Setup & tatsächlicher Engpass

Aktuell dient das Google Sheet „WCS Region Hannover Events“ (34 Spalten A–AH) als Single Source of Truth. Eine GitHub-Actions-Pipeline (scripts/sync-events.mjs) lädt die Daten, geocodet neue Adressen einmalig und schreibt eine statische public/data/events.json. Im Deployment (deploy.yml) wird wcs-hannover.de auf GitHub Pages und sugarpush.dance bereits auf Cloudflare Pages ausgeliefert; die GitHub Secrets CLOUDFLARE\_API\_TOKEN und CLOUDFLARE\_ACCOUNT\_ID sind dafür schon hinterlegt.

* **Kein Lese-Engpass:** Die aktuelle public/data/events.json ist lediglich 775 KB groß. Für öffentliche Besucher skaliert der statische Build problemlos noch auf ein Vielfaches (tausende Events und Kurse).  
* **Eigentlicher Engpass (Pflege & Struktur):** Ein einzelnes 34-spaltiges Sheet wird bei vielen kleineren Städten/Kursen zunehmend unübersichtlich. Es fehlen echte Relationen (z. B. Communities, Venues, Kurse, Events), strenge Datentypen und eine schnelle API für externe Abfragen oder spätere Self-Service-Einreichungen.  
* **Non-Goal für Schritt 1:** Kein Wegzug von wcs-hannover.de von GitHub Pages und kein sofortiger Neubau einer eigenen Admin-Oberfläche mit Passwort-Verwaltung.

## 3\. Vergleich der Datenbank- & Pflege-Optionen

Im Rahmen der Analyse wurden vier Betriebsmodelle hinsichtlich laufender Kosten, Server-Aufwand, Pflegekomfort und Passung zur bestehenden Cloudflare-/GitHub-Infrastruktur verglichen:

| Option | Kosten | Server nötig? | Pflege-UI / Freigabe | Bewertung / Knackpunkt |
| :---- | :---- | :---- | :---- | :---- |
| A: Status quo (Google Sheet → JSON) | 0 € | Nein | Google Sheet (sofort verfügbar) | Für den aktuellen Umfang sehr robust; bei starkem Wachstum wird das breite Sheet unhandlich. |
| B: Hybrid (Sheet → D1 \+ API) | 0 € (Paid: \$5/Mo) | Nein (Edge/Serverless) | Google Sheet bleibt 100 % Pflege- & Freigabe-UI | Empfohlene Wahl: Alle Vorteile von D1 ohne Verlust der bequemen Sheet-Freigabe. |
| C: Cloudflare D1 \+ eigene /admin/-Maske | 0 € (Paid: \$5/Mo) | Nein (Edge/Serverless) | Eigene UI \+ Cloudflare Access (bis 50 Nutzer frei) | Bester Langfrist-Ausbau für Self-Service kleinerer Communities; höherer Einmal-Aufwand. |
| D: Supabase (Postgres \+ Studio) | 0 € (Pro: \$25/Mo) | Nein | Tabellen-UI & Auth out of the box | Zusätzlicher Anbieter; Free-Projekte pausieren nach 7 Tagen Inaktivität; Pro deutlich teurer. |

Die Gegenüberstellung zeigt: Wer bereits bei Cloudflare ist, fährt mit Cloudflare D1 sowohl technisch als auch preislich am saubersten. Ein Wechsel zu Supabase oder einem selbst gehosteten Tool (z. B. NocoDB/Baserow) bringt einen zusätzlichen Anbieter oder Hosting-Aufwand ohne echten Vorteil für den aktuellen Bedarf.

## 4\. Cloudflare D1: Kosten & Free-Tier-Limits (Stand Ende 2026\)

Cloudflare D1 ist Cloudflares verwaltete, serverlose SQL-Datenbank (SQLite-Basis) ohne eigenen Server. Die folgende Übersicht fasst die relevanten Limits des Workers-Free-Tarifs sowie des ersten Paid-Tarifs zusammen:

| Ressource | Workers Free (\$0) | Workers Paid (\$5/Monat) | Einordnung für WCS / Sugar Push |
| :---- | :---- | :---- | :---- |
| D1 Speicher | 5 GB gesamt (bis 10 DBs) | 5 GB inkl., danach \$0,75/GB | events.json ist aktuell 0,77 MB → massig Luft |
| D1 Row Reads | 5 Mio. / Tag | 25 Mrd. / Monat inkl. | Bei statischem Build nahezu 0 Reads durch Besucher |
| D1 Row Writes | 100.000 / Tag | 50 Mio. / Monat inkl. | Sync läuft nur alle 4 Std. / bei Änderungen |
| Workers / Pages Functions | 100.000 Requests / Tag (10 ms CPU) | 10 Mio. Requests / Monat inkl. | Für Mini-API & Formulare mehr als ausreichend |
| Limit-Verhalten | Hartes Cap (Fehler statt Rechnung) | Nutzungsbasiert ab Inklusivvolumen | Keine versteckte Kostenfalle seit Sept. 2026 |

Seit September 2026 setzt Cloudflare die täglichen D1-Free-Tier-Limits strikt durch: Werden sie überschritten, geben Queries einen Fehler zurück statt Kosten zu erzeugen. Damit ist das Free Tier für ein privat finanziertes Community-Projekt vollständig risikofrei.

## 5\. Architektur: Zugriff von GitHub Pages & Cloudflare Pages auf D1

Ein häufiges Missverständnis ist, dass eine auf GitHub Pages gehostete Website (wcs-hannover.de) nicht mit einer Cloudflare-D1-Datenbank sprechen kann. Tatsächlich lassen sich beide Websites über zwei klar getrennte Wege sicher anbinden:

`Google Sheet (Pflege & Freigabe)  ──▶  GitHub Actions (sync-events.mjs)  ──▶  public/data/events.json`  
                                               `│ (sync-d1.mjs + API-Token)`  
                                               `▼`  
                                         **`Cloudflare D1 (0 €)`**  
                                               `│ (internes D1-Binding)`  
`GitHub Pages (wcs-hannover.de) ──┐             ▼`  
`Cloudflare Pages (sugarpush)   ──┴─ fetch()+CORS ─▶ Cloudflare Worker / Pages Function (/api/*)`

* **Weg 1 – Build / Sync in GitHub Actions:** Das Sync-Script schreibt über die Cloudflare D1 HTTP-API (oder wrangler d1 execute) mit den GitHub Secrets CLOUDFLARE\_API\_TOKEN und CLOUDFLARE\_ACCOUNT\_ID direkt in D1. Normale Seitenbesucher treffen weiter auf statische HTML-/JSON-Dateien (schnell, SEO-optimal, praktisch 0 D1-Reads).  
* **Weg 2 – Live aus dem Browser (API):** Der Browser erhält niemals das Cloudflare-API-Token. Stattdessen greift eine schlanke Cloudflare Pages Function bzw. ein Worker über ein internes D1-Binding auf die Datenbank zu und erlaubt per CORS gezielt Zugriffe von https\://www\.wcs-hannover.de und https\://sugarpush.dance (analog zur bisherigen Google Apps Script Web-App-URL).

## 6\. Pflege, Freigabe-Workflow & Entscheidung

**Getroffene Entscheidung (18.12.2026):** Wir starten risikofrei auf einem eigenen Feature-Branch (feat/cloudflare-d1-hybrid) mit dem Google-Sheet-Hybrid-Modell. Das Google Sheet bleibt ausdrücklich die gewohnte, bequeme Oberfläche zur händischen Prüfung und Freigabe eingegangener Formular-Veranstaltungen (status \= prüfen → aktiv). Cloudflare D1 wird parallel als strukturierte Datenbank und lesende REST-API aufgebaut.

Der große Vorteil dieses Vorgehens ist die Umkehrbarkeit: main, wcs-hannover.de und sugarpush.dance bleiben während der Erprobung vollständig unberührt. Sollte künftig Bedarf für eine eigene /admin/-Pflegemaske bestehen (z. B. wenn kleinere Communities oder Helfer direkt selbst Termine einreichen und pflegen sollen), lässt sich diese ohne eigenes Passwort-System direkt hinter Cloudflare Access (Zero Trust, Free Plan bis 50 Nutzer kostenlos via E-Mail-Einmalcode oder Google-Login) ergänzen.

## 7\. Implementierungsstand & geplanter Branch-Umfang

Die folgende Tabelle dokumentiert den aktuellen Umsetzungsstand der einzelnen Bausteine für den Feature-Branch feat/cloudflare-d1-hybrid:

| Baustein | Datei / Ort | Beschreibung | Status |
| :---- | :---- | :---- | :---- |
| Architektur & Kostenprüfung | Dieses Design Doc | Optionenvergleich, D1-Free-Tier-Limits, Sicherheitskonzept | Abgeschlossen |
| Feature-Branch & PR | PR #8 (merged → main) | Commit fbc5e95 \+ Fix 911abf0 (mehrzeiliges SQL-Batching) | Live & gemerged |
| SQL-Schema | db/schema.sql | SQLite/D1-Schema inkl. Indizes & sync\_meta (automatisch angewendet) | Live & aktiv |
| D1-Sync-Script | scripts/sync-d1.mjs | Idempotenter Sync aus events.json nach D1 (531 Events / 535 Statements) | Live & verifiziert |
| Lesende API (CORS) | https\://sugarpush.dance/api/\* | GET /api/events, /api/events/:id, /api/health (HTTP 200\) | Live & verifiziert |
| Konfig & Setup-Doku | wrangler.toml.example, docs/cloudflare-d1.md | D1-Binding-Vorlage (ohne Platzhalter-UUID im Live-Deploy) & Anleitung | Abgeschlossen |
| CI-Integration | .github/workflows/sync-events.yml | Läuft automatisch bei jedem 4h-Sync / Dispatch nach D1 | Live & grün |
| Unit-Tests | src/lib/d1.test.ts | 8 Vitest-Tests (180/180 gesamt) \+ tsc strict OK | Abgeschlossen & grün |
| Cloudflare-Ressource | sugarpush-events (D1) \+ Pages Binding DB | D1-DB angelegt, Secret CLOUDFLARE\_D1\_DATABASE\_ID & Binding DB aktiv | Abgeschlossen |
| Optionale /admin/-UI | Spätere Ausbaustufe | Freigabe-Maske hinter Cloudflare Access (erst bei Bedarf / Self-Service) | Zurückgestellt |

## 8\. Einmalige Checkliste bei Cloudflare (0 €)

Sobald der Feature-Branch steht, sind folgende einmalige Schritte im Cloudflare-Dashboard bzw. GitHub-Repository nötig, um die Datenbank live zu verbinden:

- [ ] In Cloudflare unter Storage & Databases → D1 eine neue Datenbank anlegen (z. B. sugarpush-events, Free Tier 0 €).  
- [ ] Im bestehenden CLOUDFLARE\_API\_TOKEN die Berechtigung D1 → Edit sicherstellen (bzw. ein eigenes Token anlegen).  
- [ ] Die neue database\_id als GitHub Repository Secret CLOUDFLARE\_D1\_DATABASE\_ID hinterlegen.  
- [ ] Im Cloudflare-Pages-Projekt von sugarpush.dance das D1-Binding DB auf die neue Datenbank setzen.  
- [ ] Schema initial anwenden und ersten Sync-Lauf (dry-run → live) prüfen.

*WCS Hannover & Sugar Push • Architektur- & Entscheidungsdokumentation • Stand: 19.12.2026*

## 9\. Migrationsplan: Vollständiger Umstieg auf Cloudflare

Der Google-Sheet-Hybrid ist bewusst nur das risikofreie Sprungbrett. Da D1 und die Pages-Function-API bereits live laufen, folgt die vollständige Migration weg vom Google Sheet in fünf klar abgegrenzten Phasen – weiterhin komplett im 0-€-Free-Tier:

| Phase | Ziel | Konkrete Änderungen | Status |
| :---- | :---- | :---- | :---- |
| Phase 1: Mirror & Read-API | D1 als echte Datenbank live aufbauen | db/schema.sql, scripts/sync-d1.mjs, /api/events, /api/events/:id, /api/health, CI-Sync alle 4 Std. | Live & verifiziert |
| Phase 2: Frontend-Pilot | Erste echte D1-Lesezugriffe im Produktivbetrieb testen | src/lib/d1Client.ts (mit Fallback), ?source=d1 Live-Modus in App.tsx, Live-Health-Badge auf /stats/ | Live & verifiziert |
| Phase 3: Write-API & /admin/ | Freigabe & Pflege direkt auf Cloudflare ermöglichen | Geschützte POST/PUT/DELETE-Routen (/api/admin/\*) \+ schlanke /admin/-Pflegemaske (Warteschlange prüfen → aktiv) hinter Cloudflare Access (Free bis 50 Nutzer) | Live & geschützt (PR #9) |
| Phase 4: Formulare & Prompts | Schreibwege vom Google Sheet auf D1 umstellen | Event- & WhatsApp-Formulare über POST /api/submit direkt nach D1 \+ WhatsApp-Tab in /admin/ (Live, PR #10); Prompts auf D1-API umgestellt (19.12.2026); contact\_message ebenfalls auf /api/submit \+ Resend umgestellt (19.12.2026) | Live & verifiziert (19.12.2026) |
| Phase 5: Sheet-Ablösung | D1 als alleinige Single Source of Truth | Google Sheet nur noch als optionaler Read-Only-Export/Backup; Code.gs abschalten; D1-Export (export-d1.mjs) erzeugt events.json; Read-Only Sheet-Mirror via Code.gs (PR #11, 19.12.2026) | Live & verifiziert (PR #11) |

**Wichtige Voraussetzungen vor Phase 5 (Tabellen & Funktionen aus Code.gs ersetzen):** Neben dem Events-Tab müssen vor der endgültigen Abschaltung des Sheets drei Nebentabs sauber nach D1 umziehen: submissions/pending (Meldeformular-Warteschlange), whatsapp\_requests (Tab WhatsApp) und sync\_log (Tab SyncLog). Das Archiv-Tab wird durch ein status='archiv' Feld bzw. eine archiv-Spalte in D1 ersetzt.

* **Warum statische Builds trotz Voll-Migration bleiben sollten:** Auch wenn D1 die alleinige Single Source of Truth wird, erzeugt GitHub Actions / Pages weiterhin statische HTML-Seiten und events.json aus D1 – so bleiben SEO, Ladezeit und der 0-€-Free-Tier dauerhaft unangetastet.  
* **Strategisches Zielbild:** Ein zentrales Backend für wcs-hannover.de, sugarpush.dance, künftige kleinere Community-Admins (mit eigener Anmeldung via Cloudflare Access) und alle Automations – komplett ohne Google-Apps-Script-Abhängigkeit.

**Architektur-Prinzip (verbindlich, 18.12.2026):** Automatischer Fallback für alle öffentlichen Lese-Pfade beibehalten. Wo es fachlich sinnvoll ist (z. B. Event-Liste, Karte, Planer, Statistiken), fällt jeder Live-Zugriff auf die Cloudflare-D1-API bei Netzwerk-, Timeout- oder 5xx-Fehlern (sowie bei ausgeschöpftem Free-Tier-Tageslimit) automatisch und nahtlos auf die statische public/data/events.json zurück. Bei schreibenden Aktionen (Admin-Freigaben, Formulare) gilt stattdessen: kein stiller Fallback, sondern klare Fehlermeldung mit Retry-Hinweis.

**Erledigt (Cloudflare Access Zero Trust, 18.12.2026):** Für Phase 3 (/admin/ & /api/admin/\*) noch im Cloudflare-Dashboard unter Zero Trust → Access → Applications den Schutz für sugarpush.dance/admin\* und sugarpush.dance/api/admin/\* aktivieren (Free Plan bis 50 Nutzer, Login per E-Mail-Einmalcode oder Google-Account). Bis dahin blockt die API fail-closed mit HTTP 401\. Hinweis: Cloudflare Email Routing für Phase 4 ist bereits eingerichtet.

## 10\. Offene To-Dos / Erinnerungen

- [ ] **\[Morgen, 19.12.2026\] Resend für E-Mail-Benachrichtigungen einrichten (0 €):** Account auf resend.com anlegen → Domain sugarpush.dance per DNS in Cloudflare verifizieren → API-Key (re\_...) erstellen → im Cloudflare-Pages-Projekt die Production-Variablen RESEND\_API\_KEY (Secret) und NOTIFY\_EMAIL\_TO (private E-Mail) eintragen → einmal „Retry deployment“ ausführen.  
- [ ] **\[Danach – Rest Phase 4\]** Kontaktformular (contact\_message) von Code.gs auf POST /api/submit \+ Resend umstellen (sobald Resend live ist) und eine Test-Meldung \+ WhatsApp-Testanfrage inkl. Direktlink prüfen.  
- [ ] **\[ERLEDIGT 19.12.2026 – Phase 5: D1 Live \+ Read-Only Sheet-Mirror\]** events.json-Build direkt aus D1 speisen, prompts/sheet\_rules.md & Automations auf D1-API (ADMIN\_API\_TOKEN) umstellen, optionales Read-Only-Backup anlegen und Code.gs abschalten.

## 11\. D1-`rows_read`-Optimierung & Edge-Cache (29.12.2026)

Nach einem intensiven globalen Seeding-Tag (125 Crawler-Läufe, 40× `sync-events.yml`, 87 % des täglichen Free-Tier-Limits von 5 Mio. `rows_read`) wurde ein gezieltes Sparpaket ausgerollt:

* **Single-Pass `scripts/translate-d1.mjs --langs de,en,fr,pl`:** Lädt `events` und `event_translations` nur noch **1× statt 4×** pro Sync; legt Tabelle/Index per `CREATE TABLE/INDEX IF NOT EXISTS` nur noch im `no such table`-Fehlerfall an.
* **Single-Pass `scripts/export-d1.mjs`:** Ermittelt abgelaufene Events (`findExpiredEventIds`) direkt im Speicher aus dem einen `fetchAllEventsFromD1`-Ergebnis statt eines zweiten Full-Table-Scans.
* **Gefiltertes `scripts/geocode-d1.mjs`:** Filtert bereits im SQL auf `status = 'aktiv' AND (lat IS NULL OR lng IS NULL OR (lat = 0 AND lng = 0) OR distance_km IS NULL OR distance_km < 0)` (und nutzt `--via-admin-api` mit `skipCount=1`).
* **Debounce in `.github/workflows/sync-events.yml`:** Bündelt neben `repository_dispatch` nun auch `workflow_dispatch`-Wellen über `sleep 120` + `cancel-in-progress: true` (optionales Input `immediate: true` zum Überspringen).
* **Migration `033_d1_read_optimization_indexes.sql` (auch in `db/schema.sql`):**
  * `idx_sync_runs_status_started ON sync_runs (status, started_at)`
  * `idx_events_needs_geocode ON events (status, datum, id) WHERE status = 'aktiv' AND (lat IS NULL OR lng IS NULL OR distance_km IS NULL)`
  * `idx_board_posts_active_end ON board_posts (status, event_end_date, created_at DESC)`
* **API-Entlastung:**
  * In-Isolate-Cache (`runId → source`, max. 200 Einträge) in `functions/api/_runLog.ts`.
  * Optionales `?skipCount=1` in `GET /api/admin/events` und `GET /api/events` (überspringt `SELECT COUNT(*)` bei Paginierung).
  * **Cloudflare Edge-Cache (`functions/api/_edgeCache.ts`, `caches.default`)** auf öffentlichen GET-Endpunkten: `/api/board` (60 s, bypass bei `?_`), `/api/health` (60 s), `/api/events` (300 s), `/api/feed.ics` (3600 s). CORS-Header (`Access-Control-Allow-Origin`, `Vary: Origin`) werden pro Request frisch gesetzt.
* **Verbindliche Invariante (29.12.2026, gespiegelt in `GEMINI.md`):** Bei **jeder** Änderung – nicht nur in der Web-App und Pages Functions (`functions/api/*`), sondern auch in **allen GitHub Actions (`.github/workflows/*`), Sync-/Batch-Skripten (`scripts/*`), Admin-Endpunkten und Automations/Prompts (`prompts/*`)** – immer aktiv hinterfragen und optimieren, wie so wenig D1-Queries und `rows_read`/`rows_written` wie möglich entstehen (statisch & Cache zuerst, Single-Pass statt Full-Table-Scans, `?skipCount=1` in Batch-Skripten, passende/partielle Indizes, Debounce & D1-`batch`, keine unnötigen DDL-Statements pro Lauf, kurze tägliche Read/Write-Abschätzung vorab).

