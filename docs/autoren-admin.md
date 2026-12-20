# Design Doc: Community Hero (technisch: uthor_admin, früher Arbeitstitel 

* **Status:** Idee festgelegt (19.12.2026) · **Phase 1 + 2 umgesetzt (20.12.2026):** Antrag im Bearbeitungsmodus, Admin-Freigabe (`?tab=edits`), vierte Stufe „Community Hero“ in der Autorenauswahl, alle Felder live (außer Phishing-Verdacht/Sperre), Willkommens-/Absage-Mail DE/EN. **Phase 3 umgesetzt (20.12.2026):** Neue Meldungen eines Community Heroes gehen nach Klick auf einen Bestätigungs-Link (Double-Opt-in, 48 h gültig, `/melden/#verify=<token>`, `POST /api/verify-submission`) direkt live – außer bei Phishing-Verdacht, Duplikat (gleiches Datum + ähnlicher Titel/Ort) oder Tageslimit (`HERO_NEW_EVENTS_PER_DAY`, Standard 10); dann bleibt die Meldung in der Admin-Prüfung. Zurücknehmen (Event archivieren) im Admin-Tab `?tab=edits`. **Phase 4 umgesetzt (20.12.2026):** anonymes Badge „🦸 Hero“ (`events.hero`, Migration `008`) auf Event-Card (hinter „Mehr anzeigen“) und Detailseite, rückwirkend für alle Events der Person, zurückgesetzt bei Entzug/Sperre. **Offen:** Stufe 2 (Heroes-Seite + „Danke“-Button) und weiterer Wertschätzungs-Ausbau (`docs/community-heroes.md`).
* **Geltungsbereich:** `https://www.wcs-hannover.de/` & `https://sugarpush.dance/`
* **Zugehörige Dokumente:** [docs/backlog.md](./backlog.md) (Magic-Edit-Link, Trust first) · [docs/cloudflare-d1.md](./cloudflare-d1.md) · [docs/killer-features.md](./killer-features.md)
* **Lebendes Dokument:** Neue Entscheidungen im Abschnitt [Entscheidungsprotokoll](#6-entscheidungsprotokoll) mitschreiben.

---

## 1. Idee & Nutzen

Verlässliche Freiwillige können **Autoren-Admin-Status beantragen**. Nach manueller Freigabe durch Rolf gehen ihre Meldungen und Änderungen **sofort live** – ohne Einzelprüfung. Das skaliert den Prüfaufwand, ohne blind zu vertrauen: Rolf sieht **vor** der Freigabe einen Menschen mit Namen, danach bleiben Revert, Info-Mail, Tageslimit und Widerruf aktiv.

```text
Unbekannt ──► Vertraut (automatisch / Schalter) ──► Autoren-Admin (Antrag + Freigabe durch Rolf)
 A live         A + B live                              A + B + C live, neue Events direkt live
```

## 2. Entscheidungen (Rolf, 19.12.2026)

| # | Thema | Entscheidung |
| :--- | :--- | :--- |
| 1 | **Schwelle** | Beantragung ab der **ersten freigegebenen Meldung** (Token existiert erst ab Freigabe). Keine feste Mindestanzahl. |
| 2 | **Neue Events** | Autoren-Admins dürfen **neue Events direkt live** stellen. |
| 3 | **Geltungsbereich** | **Nicht** auf Events der eigenen E-Mail beschränkt: Viele Freiwillige organisieren Events **für beliebige Vereine** (ohne Mitgliedschaft, ohne Vereins-Mail). Autoren-Admins dürfen **alle Events bekannt geben, die sie bekannt geben wollen** – der Status hängt **an der Person (E-Mail), nicht am Veranstalter/Verein**. |
| 4 | **Ablauf** | Kein Ablauf; nur manueller Widerruf. |
| 5 | **Badge** | Öffentliches Badge **„Hero“** (anonym, rückwirkend) an Events von Community Heroes (siehe 4.4; umgesetzt 20.12.2026). |
| 6 | **Name** | **Community Hero / Heroes (kurz Hero)** – entschieden 20.12.2026; intern `author_admin`. Badge-Text z. B. `🦸 Von Community Hero gepflegt`. |

**Abgeleitete Konsequenzen des erweiterten Geltungsbereichs:**
* Neue Meldungen laufen über `/melden/` ohne Token → Identität nur über die E-Mail-Adresse ⇒ **Mail-Bestätigung (Double-Opt-in) ist Pflicht**, sonst könnte jemand die Adresse eines Autoren-Admins fälschen.
* Fremdveranstalter-Events: `veranstalter` bleibt Freitext (keine Prüfung gegen die Mail-Domain). Missbrauchsschutz daher über **Duplikat-Erkennung, Tageslimit, Revert, Widerruf** (siehe 4.3).
* **Bearbeiten fremder Events** (Events anderer Autor:innen): bewusst **nicht Teil des MVP**. Autoren-Admins bearbeiten Events, für die sie einen Edit-Link haben (eigene Erst-Meldungen). Option für später: „Event übernehmen/bearbeiten“ für beliebige Events (siehe Offene Fragen).

## 3. Datenmodell

| Änderung | Details |
| :--- | :--- |
| `trusted_senders.level` | Neuer Wert **`admin`** (neben `trusted`/`blocked`); bestehende Tabelle (Migration `005`), keine Schemaänderung nötig. Rangfolge: `blocked` > `admin` > `trusted` > automatisch. |
| **Migration `006_author_admin.sql`** | `author_admin_requests` (`id`, `email_normalized`, `email`, `name`, `organisation`, `website`, `message`, `status` pending\|approved\|rejected, `source_event_id`, `created_at`, `decided_at`, `decided_by`, `decision_note`), Index auf `(status, created_at)` und `(email_normalized, created_at)`. |
| | `email_verifications` (`token_hash` PK, `submission_id`, `email_normalized`, `expires_at`, `verified_at`, `created_at`) für das Double-Opt-in neuer Events. |
| | `events.verified_author` (`INTEGER NOT NULL DEFAULT 0`) – Badge-Flag (siehe 4.4); folgt der Checkliste „neue Spalte/Feld“ in `docs/cloudflare-d1.md`. |
| `submissions` | Auto-Veröffentlichung als `approved` mit `reviewed_by = auto:author-admin` (analog `auto:edit-link`), `payload.autoPublished = true`. |

## 4. Umsetzungsplan

### 4.1 Phase 1 – Antrag stellen & freigeben *(Kern, ~½ Tag)*
1. Migration `006` (siehe oben), `db/schema.sql` ergänzen (Migrationen laufen automatisch über `db-migrate.yml`).
2. **Server:** `POST /api/edit-event` um Aktion `request_admin` erweitern (token-geschützt): prüft ≥ 1 freigegebene Erst-Meldung, kein offener Antrag, noch nicht `admin`, nicht `blocked`, Abkühlzeit 30 Tage nach Ablehnung; speichert Antrag (Name Pflicht, Organisation/Website/Nachricht optional, E-Mail aus Token, Event-Liste wird serverseitig abgeleitet). `GET /api/edit-event` liefert `meta.canRequestAdmin` und `meta.adminRequestStatus`.
3. **Admin-API:** `GET/POST /api/admin/author-admin-requests` (`approve`/`reject` + Begründung). Freigabe schreibt `trusted_senders (type=email, level=admin)`, versendet Entscheidungs-Mail (Resend, neue Vorlage in `src/lib/d1Notify.ts`), Run-Analytics-Quelle `manual_admin`.
4. **UI:** In `EditEventPanel.tsx` Button + kleines Formular „Autoren-Admin-Status beantragen“ (DE/EN, Datenschutzhinweis); in `AdminEditActivity.tsx` Bereich **Admin-Anfragen** (Badge mit Anzahl offener Anfragen im Tab-Titel), Autoren-Liste um Stufe `Autoren-Admin` erweitern (Auswahl statt reinem Schalter: *Automatisch · Vertraut · Autoren-Admin · Gesperrt*).
5. **Tests:** Vitest für Antragsregeln (Voraussetzungen, Abkühlzeit), Rangfolge `blocked > admin > trusted`.

### 4.2 Phase 2 – Alle Änderungen live *(~2 h)*
* `src/lib/editTrust.ts`: `TrustDecision.level` (`'admin' | 'trusted' | 'none'`), `planEditApplication` gibt für `admin` **alle** Felder (A + B + C) und `Entfernen` live frei; neue URLs in Freitext ebenfalls live (Revert + Info-Mail sind das Sicherheitsnetz; URL-Änderungen im Feed hervorheben).
* `functions/api/_editApply.ts` / `edit-event.ts` reichen den Level durch; Tageslimit bleibt (`EDIT_LIVE_LIMIT_PER_DAY`), für Autoren-Admins höherer Wert konfigurierbar.
* Tests: Plan-Matrix je Level.

### 4.3 Phase 3 – Neue Events direkt live (mit Double-Opt-in) *(~½–1 Tag)*
1. **Freigabe-Logik extrahieren:** Die Approve-Logik aus `functions/api/admin/submissions.ts` (Normalisieren, Upsert, Edit-Token, Mail) in einen Helper (`functions/api/_publishSubmission.ts`) auslagern; Admin-Freigabe und Auto-Veröffentlichung teilen sich denselben Code.
2. **`/api/submit`:** Bei `submitterEmail` eines Autoren-Admins (nicht `blocked`) wird die Meldung **nicht sofort** veröffentlicht, sondern eine **Bestätigungs-Mail** gesendet (`/melden/#verify=<token>`, nur SHA-256-Hash in `email_verifications`, 24 h gültig). Die Seite bestätigt per **POST** (Mail-Scanner lösen keine GET-Links aus). Erst danach `publishSubmission(... reviewer: 'auto:author-admin')`.
3. **Schutzmaßnahmen:** Duplikat-Check (gleiches `datum` + ähnlicher Titel/Ort → statt Live-Schaltung Prüfung), Tageslimit neue Events je Autor:in (z. B. 10), Pflichtfelder wie beim normalen Formular, Kategorie-/Datumsvalidierung; bei Auffälligkeit Fallback auf normalen Prüf-Workflow.
4. **Revert für Veröffentlichungen:** `edit-activity` kennt `autoPublished` → `Zurücknehmen` archiviert das Event (`status = archiv`) und sperrt optional den Edit-Token; Info-Mail an Rolf bei jeder Auto-Veröffentlichung.
5. Tests: Verifizierungs-Token (Ablauf, Einmalnutzung), Duplikat-Erkennung, Limit.

### 4.4 Phase 4 – Öffentliches Badge „Hero“ *(~2–3 h, umgesetzt 20.12.2026)*
* **Entscheidungen (Rolf, 20.12.2026):** Badge-Text schlicht **„Hero“** (🦸 Hero, DE/EN), **anonym** (kein Name), **rückwirkend** für alle Events der Person. Heroes-Seite und „Danke“-Button sind **separate Stufe 2** (`docs/community-heroes.md`).
* **Datenmodell:** Spalte `events.hero` (`INTEGER NOT NULL DEFAULT 0`, Migration `008`). Das Flag wird **bewusst nicht in `D1_EVENT_COLUMNS`** geführt (generischer Upsert/Sync), sondern separat per `UPDATE events SET hero = ?` gepflegt und fehlertolerant behandelt – so können Deployment und Migration in beliebiger Reihenfolge laufen, ohne dass Schreibzugriffe auf `events` scheitern.
* **Pflege des Flags:** gesetzt für alle Events, deren freigegebene Erst-Meldung von der Hero-E-Mail stammt, bei (a) Freischaltung (Admin-Freigabe der Anfrage oder Stufe „Community Hero“ in der Autorenauswahl), (b) direkter Veröffentlichung durch einen Hero (Phase 3), (c) Admin-Freigabe einer neuen Meldung eines Heroes; **zurückgesetzt** bei Entzug, Sperre oder Wechsel auf eine andere Stufe.
* **Datenfluss:** D1 → `scripts/export-d1.mjs` → `events.json` (`hero: true`) → `d1Mirror`/Typen → Event-Card (hinter „Mehr anzeigen“) & statische Detailseite (neben dem Veranstalter), Tooltip erklärt die Rolle; keine Änderung an Karte/Timeline. Auf der Website erscheint das Badge nach dem nächsten Daten-Sync (alle 4 h).
* **Wortwahl:** bewusst nicht „verifiziert“ (siehe Hinweis zu Fremdveranstalter-Events); Tooltip: *„Dieses Event wird von einem Community Hero betreut – Änderungen gehen direkt live.“*
### 4.5 Phase 5 – Doku & Rollout *(~1 h)*
* `GEMINI.md` (Abschnitt Magic-Edit-Link & Trust first, Rollen/Stufen), `docs/cloudflare-d1.md`, `docs/backlog.md`-Status, `.agents/skills/regression-check/SKILL.md`, Prompt-/Run-Analytics-Quellen (`prompts/sheet_rules.md` §5 falls neue Quelle).
* Rollout: Phase 1+2 zuerst (geringes Risiko), Phase 3 danach separat testen (Double-Opt-in), Phase 4 zuletzt.

## 5. Risiken & Gegenmaßnahmen

| Risiko | Gegenmaßnahme |
| :--- | :--- |
| Geteilter Edit-Link → Antrag durch Dritte | Name Pflicht, Freigabe nur durch Rolf, Rückfrage per Mail möglich |
| Phishing-/Spam-URLs live (Stufe C) | **Automatische Phishing-Heuristik (`src/lib/urlRisk.ts`, umgesetzt 19.12.2026): Verdacht geht immer in die Prüfung – auch für Autoren-Admins – und wird markiert**; zusätzlich Revert, Info-Mail mit Diff, Tageslimit, Widerruf mit einem Klick |
| Gefälschte Absender-E-Mail bei neuen Events | Pflicht-Double-Opt-in per Bestätigungs-Mail |
| Event-Flut / Duplikate durch Fremd-Veranstalter-Meldungen | Duplikat-Erkennung, Tageslimit, Revert (Archiv) |
| Falsche Zuordnung `veranstalter` (Verein weiß nichts davon) | Vereine können Meldung über Whitelist-Domain/Edit-Link korrigieren; Revert/Widerruf bei Beschwerde |
| Datenschutz (Name/E-Mail im Antrag) | Datensparsamkeit, Hinweis im Formular, Löschung erledigter Anfragen nach 90 Tagen |

## 6. Entscheidungsprotokoll

| Datum | Thema | Ergebnis |
| :--- | :--- | :--- |
| **19.12.2026** | Idee & Stufenmodell | Autoren-Admin als dritte Vertrauensstufe (nach Antrag + Freigabe) festgelegt. |
| **19.12.2026** | Schwelle / neue Events / Ablauf / Badge | Beantragung ab 1. freigegebener Meldung; neue Events direkt live; kein Ablauf; öffentliches Badge: ja. |
| **19.12.2026** | **Geltungsbereich erweitert** | Status gilt **personenbezogen für alle Events**, die die Person bekannt geben will – nicht nur für Events der eigenen E-Mail/des eigenen Vereins (Freiwillige organisieren für beliebige Vereine). Double-Opt-in für neue Events wird dadurch Pflicht. |

### Offene Fragen
1. ~~Rollenname~~ → **entschieden: Community Hero** (20.12.2026).
2. Dürfen Autoren-Admins künftig auch **bestehende Events anderer** bearbeiten (z. B. über „Event übernehmen“ im Admin-Feed/Suche)? MVP: nein.
3. Höhe der Tageslimits (Änderungen/Event, neue Events/Autor:in).
4. Badge-Platzierung (Card + Detailseite vs. zusätzlich Karte/Timeline).
