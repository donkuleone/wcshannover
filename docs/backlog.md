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
  * **Team- & Orga-Sharing (Kernnutzen / Pitch-Winkel):** Der Link in der Bestätigungsmail lässt sich bewusst **einfach im Social-/Orga-Team teilen und ablegen** (z. B. als Bookmark, im Vereins-Chat oder in den Gruppen-Notizen). So können mehrere Personen dasselbe Event gemeinsam und systematisch pflegen – ganz ohne geteilte Passwörter oder Benutzerverwaltung. *Wichtiges Sicherheitsprinzip:* Weil der Link als teilbarer Bearer-Token funktioniert, federt der Prüf-Workflow (Admin-Diff statt blindem Direkt-Überschreiben) Fehlbedienungen oder geleakte Links ab; im Admin-UI bleibt der Token jederzeit widerruf- bzw. rotierbar.
  * **Favorisierter Ablauf (Prüf-Workflow):** Bearbeitung funktioniert im Prinzip wie ein erneutes Einsenden: Das bestehende Meldeformular (`/melden/`) öffnet sich vorausgefüllt für dieses Event und legt beim Absenden eine Änderungsmeldung in der Admin-Warteschlange an (**Status wieder auf „Prüfen“** mit Vorher/Nachher-Diff im Admin-UI statt unkontrolliertem Direkt-Überschreiben redaktioneller Felder/Übersetzungen).
  * **Technik-Skizze (Cloudflare D1 & Resend):**
    * Kryptografischer Zufalls-Token (32 Bytes, Base64URL) statt rein zustandslos signiertem Link; in D1 nur der SHA-256-Hash in einer Tabelle `event_edit_tokens` (`token_hash`, `submission_id`, `published_event_id`, `expires_at`, `revoked_at`) – dadurch im Admin-UI einzeln sperrbar (z. B. bei Team-Wechsel oder Leak) und zeitlich begrenzt (z. B. Ablauf 14 Tage nach `end_datum` bzw. 12 Monate bei wiederkehrenden Kursen).
    * Token über Hash-Fragment oder sofortiges `history.replaceState` vor Referrer-/Log-Leaks schützen; niemals in `events.json` oder öffentliche APIs exportieren.
    * Nur melder-relevante Felder editierbar (keine internen/redaktionellen Felder wie `wsdc`, `pro`, Koordinaten oder `event_translations`); optional eigener Button für kurzfristige Absage/Verschiebung.
  * **Offene Entscheidungen & Umsetzungs-Hinweise (später klären):**
    1. **Versandzeitpunkt der Mail:** Erst in der Freigabe-Mail (`functions/api/admin/submissions.ts`, 0 % Mail-Bombing-Risiko) oder schon direkt nach dem Einsenden (`functions/api/submit.ts`, dann zwingend mit D1-Rate-Limit)?
    2. **Prüf-Modus:** Immer komplett über Admin-Diff freigeben (Tendenz) oder ausgewählte zeitkritische Felder (z. B. `ticket_status`, `uhrzeit`, Absage) optional direkt live schalten?
    3. **Verhalten vor Erst-Freigabe:** Darf der Link solange `status = 'pending'` ist die eigene offene Meldung direkt aktualisieren?
    4. **Umgang mit bestehenden Events / QA-Automations:** Markierung von Veranstalter-Änderungen, damit automatisierte Recherche-/QA-Läufe bewusste Korrekturen nicht überschreiben, und klarer Hinweis im UI auf die Build-/Prüf-Verzögerung.
    5. **Optionaler Absender-Hinweis bei Team-Nutzung:** Bei Änderungsmeldungen freiwilliges Feld „Wer reicht die Änderung ein?“ (z. B. Vorname), damit im Admin-Diff und bei Rückfragen klar ist, wer aus dem Orga-Team die Änderung geschickt hat – ohne den Ablauf schwerfälliger zu machen.
    6. **Token-Hygiene bei Team-Wechsel / Leak (Admin-UI):** Einfacher Button „Link sperren / neu erzeugen“ (`revoked_at` in `event_edit_tokens`), damit ein geteilter Link bei Bedarf sofort rotiert werden kann; außerdem kein direktes Löschen oder ungesichertes Überschreiben von Live-Daten über den geteilten Link.
    7. **Vertrauens-Signale / späteres Auto-Approve (Idee für Ausbaustufe, Schritt 2):** Prüfen, ob bestimmte Quick Actions (z. B. `ticket_status`) oder wiederkehrend vertrauenswürdige Bearbeiter:innen/Orga-Teams künftig auch ohne vorherigen Admin-Prüfschritt direkt live schalten dürfen.
       * **Leitprinzip (Rolf, 19.12.2026): *Trust first* – lieber ausprobieren als von vornherein zu restriktiv.** Missbrauchsrisiko wird bewusst akzeptiert, solange es nachträglich sichtbar und per Klick rückgängig zu machen ist.
       * **Vertrauens-Kriterium (Annahme, Startwert):** Ein:e Melder:in gilt als vertrauenswürdig ab **5 freigegebenen Erst-Meldungen** (Schwellwert konfigurierbar, später ggf. 10) – ohne zwischenzeitliche Ablehnung/Revert.
       * **Technische Prüfung (ohne neue Pflicht-Tabelle):** Zählen über `submissions` per normalisierter `submitterEmail` (`lower(trim())`, optional Gmail-Punkt/`+`-Alias entfernen): `status = 'approved'`, `payload.isEdit` nicht gesetzt, **distinct `published_event_id`** (kein Hochzählen durch Mehrfach-Änderungen am selben Event). Abfrage z. B. `json_extract(payload_json, '$.submitterEmail')`; bei Bedarf später eigene Tabelle `trusted_submitters` (`email_hash`, `approved_count`, `trusted_since`, `revoked_at`) bzw. Admin-Flag „vertraut“ manuell setzen/entziehen.
       * **Wo Vertrauen greift:** Vertrauen wird an den **Magic-Edit-Token** gekoppelt (Zugriff auf das Postfach ist implizit bewiesen, da der Token nur per E-Mail an `submitterEmail` ging) – **nicht** an Erst-Meldungen allein über das Formular, weil dort jede:r eine fremde, bereits „vertraute“ E-Mail-Adresse eintragen könnte (Spoofing). Erst-Meldungen bleiben im Prüf-Workflow (ggf. später Double-Opt-in per Bestätigungsmail).
       * **Abgestufte Felder (Vorschlag):**
         * *Stufe A – immer direkt live (auch ohne Vertrauen, geringes Risiko):* die Quick-Actions **`Ausverkauft`, `Warteliste` und `Abgesagt`** (`ticket_status`) sowie `uhrzeit`. **Entscheidung 19.12.2026:** Kurzfristige Absagen sind zeitkritisch (niemand soll umsonst anreisen). Daher gehen sie sofort live, auf Card/Detailseite mit sichtbarem Hinweis-Badge (z. B. „Abgesagt – wird geprüft“), und bleiben im Admin-Feed zur nachträglichen Kontrolle markiert (Ein-Klick-Revert via `beforeSnapshot`). Eine fälschliche Absage richtet weniger Schaden an als ein unbemerkt abgesagtes, aber als stattfindend angezeigtes Event.
         * *Stufe B – direkt live bei vertrauenswürdigen Melder:innen:* `datum`/`endDatum`, `ort`, `preis`, `beschreibung`, `trainer`, `location_details`, `anmeldung_modus`.
         * *Stufe C – immer Prüfung durch Admin:* **`Entfernen beantragen`/`delete_request`** (endgültiges Archivieren ist keine Eilsache – die zeitkritische Variante deckt `Abgesagt` ab; Entscheidung 19.12.2026), **alle URL-Felder** (`website`, `anmeldung`, `hotel_url`, `video_url` – Phishing-/Spam-Risiko), `titel`, `kategorie`, `veranstalter`, interne Felder.
       * **Sicherheitsnetze („Trust, but verify“):** (1) Bei jeder Direkt-Übernahme **Info-Mail/Admin-Feed mit Diff** (nachträgliche Kontrolle statt Vorab-Freigabe); (2) **Ein-Klick-Revert** über den bereits gespeicherten `beforeSnapshot` der Änderungsmeldung; (3) **Rate-Limit** (z. B. max. 5 Direkt-Änderungen/Event/Tag); (4) Vertrauen im Admin-UI **jederzeit entziehbar**, Token-Sperre/-Rotation wie bisher; (5) Direkt-Änderungen im Run-Analytics-Protokoll als eigene Quelle (`edit_link`) sichtbar; (6) Markierung für QA-Automations, damit bewusste Veranstalter-Korrekturen nicht überschrieben werden (siehe Punkt 4).
       * **Weitere Vertrauens-Signale (Ideen):**
         * **Domain-Abgleich (automatisch ableitbar, kein Raten nötig):** E-Mail-Domain der Melder:in stimmt mit der Domain der `website` des Events bzw. anderer Events desselben `veranstalter` überein (z. B. `info@kressler.de` ↔ `kressler.de`). Die Zuordnung Veranstalter ↔ Domain lässt sich aus `public/data/events.json` ableiten (Stand 19.12.2026: ~299 verschiedene Website-Domains; häufigste u. a. `wcszh.ch`, `kressler.de`, `tanzschule-wichtrup.de`, `weissenberg.de`, `hamburg-dance-academy.de`, `dance-dates.de`). Freemail-Domains (`gmail.com`, `gmx.de`, `web.de`, `outlook.com` …) zählen **nicht** als Domain-Signal.
         * **Admin-Whitelist** für bekannte Vereine/Tanzschulen (Sofort-Vertrauen ohne Mindestanzahl), z. B. Tabelle `trusted_senders` (`type` = `domain`|`email`, `value`, `note`, `created_at`, `revoked_at`) mit Pflege im Admin-UI; Startliste als Vorschlag aus den Veranstalter-Domains generierbar und dann von Rolf bestätigt.
         * **Freiwillige ohne Vereinsadresse** (typischer Fall in der Community) laufen über den Weg *Mindestanzahl freigegebener Meldungen* (Startwert 5) bzw. manuelles „vertraut“-Flag durch Admin.
         * Langjähriger Token ohne Beanstandung.
       * **Hinweis zur Nomenklatur:** Dieses Thema gehört zum *Stufenplan Schritt 2 (Feinschliff)*; **Paket 3** bleibt der dauerhafte Event-Flyer über R2.
    * **Stufenplan (festgelegt 19.12.2026):**
      * **Schritt 1 – MVP (Branch `feat/magic-edit-link`):** D1-Migration `003_event_edit_tokens.sql`, Token-Erzeugung in der Freigabe-Mail (`functions/api/admin/submissions.ts`), `GET/POST /api/edit-event`, vorausgefüllter Bearbeitungs-Modus unter `/melden/#edit=<token>` mit Quick-Action-Leiste (`Ausverkauft`, `Warteliste`, `Event abgesagt`, `Termin verschieben`, `Entfernen beantragen`) + optionalem Feld „Wer reicht die Änderung ein?“, sowie im Admin-UI ein Vorher/Nachher-Diff und **`Link sperren / neu erzeugen`**.
      * **Schritt 2 – Feinschliff aus der Praxis:** Ggf. eigene visuelle Darstellung für `Abgesagt`-Status auf Event-Cards/Detailseiten sowie Entscheidung über Vertrauen/Auto-Approve für ausgewählte Quick Actions.
      * **Schritt 3 – Eigenes Paket: Dauerhafter Event-Flyer über R2 (`wcs-media`):** Bewusst getrennt vom Magic-Edit-MVP. R2-Binding in Cloudflare Pages, WebP-Upload (`events/<id>/flyer-v1.webp`), neues Feld `flyer_url` in D1. **Wichtige UX-Anforderung:** Nutzer:innen müssen explizit wählen können, ob der hochgeladene Flyer **nur zur automatischen Datenübernahme** dient oder **auch öffentlich in der Event-Card / Detailseite angezeigt** werden soll.
    * **Bewertung / Produkt-Einordnung:** Pragmatisch starkes Feature für lose Social-Orga-Teams (kein Account-/Passwort-Overhead, stattdessen Bookmark/Notiz im Team-Chat). Der eigentliche Sicherheits-Joker ist die Kombination aus **Admin-Diff** und **widerrufbarem Token** – dadurch bleibt der Link alltagstauglich teilbar, ohne unbemerkte Live-Änderungen zu riskieren. Auch als Pitch-Winkel deutlich stärker über den Alltagsnutzen (*„Euer Event-Link fürs ganze Orga-Team – gemeinsam aktuell halten, ohne Account“*) als über die Technik (*„Magic Link“*) zu kommunizieren.

## Community & Matching

* **Anmeldepartner-Suche / „Pair Up“ für Events (ohne Login im MVP):**
  * **Problem & Ziel:** Bei vielen WCS-Workshops, Pro-Events und WSDC-Festivals sind Follower-Plätze früh auf der Warteliste oder nur noch über **paarweise Anmeldung** verfügbar. Oft suchen Follower eine:n Leader:in zur gemeinsamen Anmeldung – seltener auch umgekehrt. Umgekehrt gibt es erfahrene Leader:innen (oder Follower), die wissen, dass Plätze knapp sind, und sich **aktiv als Anmeldepartner:in anbieten**.
  * **Namensvorschläge (DE / EN):**
    * **DE:** *Anmeldepartner-Suche* (klar abgegrenzt von Dating/Dauer-Tanzpartner), *Partner-Suche* (kurz), *Zusammen anmelden*
    * **EN (`sugarpush.dance`):** *Registration Partner*, *Pair Up* (Subtitle: *„Find a Leader/Follower to register together“*)
    * **Status-Labels im Eintrag:** *Suche Leader*, *Suche Follower*, *Biete mich als Leader an*, *Biete mich als Follower an*
  * **Architektur-Empfehlung: MVP ohne Benutzersystem (Cloudflare D1 & Resend):**
    * Ein klassischer Account-Zwang erzeugt bei einem typischen Einmal-Bedarf (ein konkretes Event) zu hohe Reibung und birgt ein Cold-Start-Risiko. Das bewährte Muster aus dem Magic-Edit-Link lässt sich direkt wiederverwenden:
      1. **Eintrag ohne Login:** Event-ID, Richtung/Rolle, Vorname/Anzeigename, optional WSDC-Division/Level (z. B. *Newcomer / Novice / Intermediate / All-Star*), kurzer Freitext (z. B. Pass-Art, Anreise) sowie **private E-Mail-Adresse** (niemals öffentlich).
      2. **Double-Opt-In & Magic-Link:** Bestätigungsmail gegen Fake-Einträge + persönlicher Token-Link (SHA-256-Hash in D1) zum Bearbeiten oder sofortigen Markieren als *„Gefunden / erledigt“*.
      3. **Anonymer Erstkontakt (E-Mail-Relay):** Interessierte senden eine kurze Nachricht über ein Formular; die Backend-Function leitet sie per Resend weiter, sodass keine E-Mail-Adressen öffentlich gescrapt werden können.
      4. **Automatische Hygiene:** Automatischer Ablauf nach Event-`enddatum`, Rate-Limit pro IP/E-Mail sowie ein einfacher „Melden“-Link gegen Missbrauch.
  * **Wann wäre ein echtes User-System erst nötig?**
    * Erst bei *Cross-Event*-Funktionen wie In-App-Chat, Push-Benachrichtigungen für neue Matches, dauerhaftem Tänzerprofil, verifizierter WSDC-ID oder Merklisten/Favoriten.
  * **Anbindung an bestehende Felder:**
    * Besonders stark direkt bei Events mit `ticket_status` = `Warteliste Follower`, `Warteliste Leader` oder `anmeldung_modus` = `Paarweise Anmeldung` einblendbar.
    * **Status:** Priorisierung bestätigt (19.12.2026) – **vor** der Fahrgemeinschaftssuche umsetzen; D1-Struktur/UI idealerweise direkt modular anlegen (`board_type: pairup | ride`), damit Mitfahrgelegenheiten später mit geringem Zusatzaufwand zugeschaltet werden können.
  * **Offene Entscheidungen (später klären):**
    1. **Scope:** Erst auf `wcs-hannover.de` (z. B. regionale Workshops/Pro-Events) oder direkt auf beiden Brands (inkl. WSDC-Festivals auf `sugarpush.dance`)?
    2. **Verifizierung / Level-Angabe:** Freitext, Dropdown für WSDC-Division oder optionaler Link zu `points.worldsdc.com`?
    3. **Kontakt-Weitergabe:** E-Mail sofort per `Reply-To` teilen oder erst nach expliziter Rückantwort (Double-Blind-Relay)?
    4. **Abgrenzung zu Event-Kommentaren / WhatsApp:** Klare Fokus-Regel, dass es ausschließlich um die gemeinsame Anmeldung für das konkrete Event geht (kein allgemeines Profil-/Dating-Board).

* **Fahrgemeinschaftssuche / Mitfahrgelegenheiten für Events *(mittlere Priorität, nach „Pair Up“ – abgestimmt 19.12.2026)*:**
  * **Problem & Ziel:** Tänzer:innen fahren regelmäßig zu regionalen Socials, Workshops oder überregionalen WSDC-/Pro-Events – oft allein im Auto, obwohl andere aus derselben Stadt/Ecke ebenfalls dorthin wollen. Gesucht wird ein einfaches Matching für *„Biete Fahrt“* und *„Suche Fahrt“* direkt am jeweiligen Event.
  * **Einordnung gegenüber allgemeinen Apps (z. B. BlaBlaCar) & WhatsApp-Gruppen:**
    * **Pro spezialisierte Event-Plattform:**
      * *Konkreter Event-Bezug statt generischer Strecke:* Ziel, Datum und typische Rückfahrtzeiten (oft spät nachts nach dem Social) stehen durch das Event schon fest.
      * *Vertrauen & Szene-Kontext:* Mit anderen WCS-Tänzer:innen zu fahren hat eine deutlich geringere Hemmschwelle als mit völlig Fremden.
      * *Schließt Lücke zwischen BlaBlaCar & WhatsApp:* Für regionale Strecken (`≤ 175 km`) ist BlaBlaCar meist zu umständlich/gebührenpflichtig; in WhatsApp-Gruppen gehen Mitfahranfragen dagegen schnell im Chat unter.
      * *Organische Integration:* Auf den Event-Detailseiten passt das Feature direkt in den bestehenden Bereich *„Anreise & Übernachtung“*.
    * **Kontra / Risiken:**
      * *Starkes Cold-Start-/Liquiditätsproblem:* Höhere Hürde als bei der Anmeldepartner-Suche – neben dem Event müssen auch *Startort/Korridor*, *Richtung/Zeiten* und *freie Plätze* zusammenpassen.
      * *Region vs. international:* Auf `wcs-hannover.de` (Startpunkt Hannover & Umland zu Events in HB/HH/B/Bielefeld etc.) ist die Trefferwahrscheinlichkeit am größten; weltweit auf `sugarpush.dance` verpufft die Masse durch zu große Streuung.
      * *Kurzfristige Änderungen & Abgrenzung:* Pläne ändern sich häufig; rechtlich/redaktionell muss klar sein, dass es nur ein unverbindliches Community-Board (ohne Vermittlungsgebühr/Haftung, private Spritkosten-Teilung) ist.
  * **Bewertung & empfohlener Ansatz:**
    * Gute, alltagsnahe Ergänzung, **prioritär aber hinter der Anmeldepartner-Suche (`Pair Up`)**. Beide Ideen teilen sich praktisch dieselbe login-freie MVP-Architektur (Cloudflare D1 + Resend).
    * **Architektur-Empfehlung (wie „Pair Up“, ohne Login):**
      1. Eintrag pro `event_id`: Typ (*Biete Fahrt* / *Suche Fahrt*), Startort (Stadt/PLZ), optional Korridor/Zwischenstopps, Hin-/Rückfahrt, freie Plätze, optional kurzer Hinweis (z. B. *Sprit teilen*, Gepäck), Vorname + private E-Mail.
      2. Double-Opt-In + Magic-Link (SHA-256-Hash in D1) zum Bearbeiten oder schnellen Schließen (*„Auto voll / erledigt“*).
      3. Anonymer Erstkontakt per Resend-E-Mail-Relay (keine Mail-Adressen/Telefonnummern öffentlich).
      4. Automatischer Ablauf nach Event-`enddatum` + Rate-Limit & Melden-Link.
    * **Technik-Synergie:** Falls *Pair Up* zuerst umgesetzt wird, die D1-Struktur/UI direkt modular halten (z. B. `board_type`: `pairup` | `ride`), damit Fahrgemeinschaften später mit wenig Zusatzaufwand zugeschaltet werden können.
  * **Offene Entscheidungen (später klären):**
    1. **Scope:** Erst nur ab/für `wcs-hannover.de` (regional + beliebte Fernziele wie HH/B/HB) oder direkt für beide Brands?
    2. **Verfügbarkeits-Handling:** Reicht *„Auto voll / erledigt“* per Magic-Link oder brauchen Fahrer:innen einen einfachen Zähler für freie Plätze?
    3. **Rechtlicher Hinweis:** Kurzer Standard-Disclaimer (*unverbindliches Community-Schwarzes-Brett, Absprache & Kostenbeteiligung privat*).
    4. **Umkreis-Matching (Ausbaustufe):** Reicht im MVP die Anzeige pro Event (sortiert/gefiltert nach Startort) oder braucht es eine einfache Geo-Entfernung zwischen Startorten?

* **Judges-Vermittlung für Veranstalter *(niedrige Priorität / Parkplatz-Idee)*:**
  * **Grobe Idee:** Einfache Vermittlung/Übersicht, wenn Veranstalter für Competitions/Jack & Jills noch **Judges** suchen – bzw. erfahrene Tänzer:innen/Judges sich für bestimmte Termine oder Regionen anbieten können.
  * **Einordnung:** Läuft in der WCS-Szene in der Regel bereits über bestehende Kanäle/Plattformen; daher bewusst mit **niedriger Priorität** nur grob festgehalten. Erst wieder aufgreifen, falls tatsächlich eine Lücke sichtbar wird (und dann vorher prüfen, welche Lösungen es schon gibt).



## Admin-Konsole & Betrieb

* **Run-Analytics-Dashboard im Admin-UI (`/admin/`, beide Portale) – *Umgesetzt (19.12.2026, Branch `feat/run-analytics`, Phasen 1–5)*:** Admin-Tab `Analytics` (`https://sugarpush.dance/admin/?tab=analytics`), Details in `GEMINI.md` (Run-Analytics) und `docs/cloudflare-d1.md`. **Nachtrag (19.12.2026): Das Google Sheet inkl. `SyncLog`-/`RunLog`-Spiegel und `Code.gs` wurde komplett entfernt** – die Entscheidungen unten zum Sheet-Spiegel sind damit überholt. **Offen/Ausrollen:** Migration `004_sync_runs.sql` auf D1 anwenden, GitHub-Secret `ADMIN_API_TOKEN` für E-Mail-Berichte setzen, Prompts/Automations auf Lauf-Start/-Ende umstellen (siehe `prompts/sheet_rules.md`), Token-Werte nur falls die Automation-Umgebung sie liefert. Nicht umgesetzt: Verdichtung zu `daily_stats` (Notbremse erst bei > 500 MB relevant). Ursprüngliche Idee:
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
    1. **`SyncLog` im Sheet:** *(überholt – Sheet entfernt)* war als **Read-Only-Spiegel** (befüllt aus `sync_runs`, analog `sync-d1-to-sheet.mjs`); keine manuelle Pflege mehr durch die Prompts, sobald Phase 2 steht.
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
* **Daten-Export im Admin-Dashboard (CSV / Excel / Google Sheets) – Idee (19.12.2026, noch nicht umgesetzt):**
  * **Hintergrund:** Das Google Sheet `WCS Region Hannover Events` (inkl. Apps Script `Code.gs`, `SyncLog`/`RunLog`-Spiegel, `scripts/sync-d1-to-sheet.mjs`) wurde am 19.12.2026 vollständig aus der Codebasis entfernt; D1 ist die einzige Datenquelle. Wer Daten in Tabellenform braucht, soll sie künftig on demand aus dem Admin-Dashboard herunterladen.
  * **Ziel:** Neuer Bereich/Button im Admin-UI (`/admin/`, ggf. Tab „Export“) mit Download von (a) **Events** (alle Status oder gefiltert, Spalten A–AH wie im früheren Sheet-Schema), (b) **Lauf-Historie** (`sync_runs`, optional `event_changes`), (c) **WhatsApp-Anfragen** und (d) **Wochen-Schnappschüsse** (`dataset_snapshots`).
  * **Formate:** **CSV** (UTF-8 mit BOM, `;`-getrennt für deutsches Excel; bestehende Logik aus `src/lib/csv.ts` wiederverwendbar) als MVP; **Excel (`.xlsx`)** per leichtgewichtigem Writer im Browser bzw. in einer Pages Function; **Google Sheets** entweder per CSV-Import-Anleitung (kein API-Key nötig) oder optional später per Google-Sheets-API/Drive-Upload (würde einen OAuth-/Service-Account-Schlüssel erfordern → bewusst nachrangig).
  * **Technik-Skizze:** `GET /api/admin/export?type=events|runs|changes|whatsapp|snapshots&format=csv|xlsx&status=...` (geschützt wie alle Admin-Endpunkte, Streaming-Antwort mit `Content-Disposition: attachment`), Formel-Injection-Schutz für Zellen mit führendem `=`, `+`, `-`, `@`; Admin-UI nur Download-Buttons + Filter. Kein zusätzlicher Speicherverbrauch (Export wird live erzeugt, nichts gespeichert).
  * **Aufwand grob:** CSV-MVP ca. 0,5 Tag, Excel +0,5 Tag.