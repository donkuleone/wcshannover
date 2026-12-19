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

