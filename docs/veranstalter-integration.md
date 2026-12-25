# Veranstalter-Integration & Onboarding – Pinnwand (`sugarpush.dance`)

**Stand:** 22.12.2026   •   *Living Document*
**Bezug:** [Kommunikations- & Textvorlagen](./sugarpush-kommunikation.md) · [Backlog (Pinnwand-MVP)](./backlog.md#community--matching) · [Video-Skripte](./video-skripte.md)

---

## 1. Kernprinzip: Null Lock-in, 100 % Hoheit beim Veranstalter

Veranstalter geben ihre Warteliste oder Ticket-Umschreibung **nicht** ab. `sugarpush.dance` ist das ruhige, werbefreie schwarze Brett *neben* ihrem offiziellen Anmeldesystem:

* **Bezahlung & Namensänderung bleiben komplett beim Veranstalter.**
* **Kein Account-Zwang, keine Gebühren, kein Scraping.**
* **Entlastung statt Zusatzarbeit:** weniger verstreute „Suche Leader“-/`Ticket abzugeben`-Posts in WhatsApp/Facebook-Gruppen und weniger Einzel-Mails ans Orga-Team.

---

## 2. Der Onboarding-Workflow (2 Einstiege)

| Ausgangslage | Weg für den Veranstalter | Ergebnis |
| :--- | :--- | :--- |
| **A. Event existiert schon** *(Regelfall)* | 1. Persönliche Nachricht mit direktem Event-Link (`#board`).<br>2. Kurz prüfen, ob Datum, Ort & `ticket_status` stimmen.<br>3. Optional: Korrektur über „Änderung melden“ einreichen → nach Freigabe gibt es automatisch den persönlichen **Magic-Edit-Link** (und auf Wunsch den **Community-Hero**-Status). | Sofort nutzbar in < 2 Minuten. |
| **B. Event fehlt noch (mit Website)** | 1. Veranstalter trägt es über `https://sugarpush.dance/melden/` ein.<br>2. Nach Freigabe kommt der **Magic-Edit-Link** per Mail.<br>3. Ab dann pflegt der Veranstalter Status, Zeiten und Infos selbst – bei `Warteliste` / `Paarweise Anmeldung` wird die Pinnwand auf der Event-Seite automatisch hervorgehoben. | Eigene Event-Seite inkl. Pinnwand & Magic-Edit-Link. |
| **C. Kleiner Veranstalter ohne eigene Website** *(Neu, 22.12.2026)* | 1. Event über `https://sugarpush.dance/melden/` anlegen (Social, Workshop, kleine Party).<br>2. Die generierte **Event-Seite auf `sugarpush.dance`** dient direkt als schlanke **Mini-Event-Seite** (Ort, Karte, Zeiten, Preise, Beschreibung, Kalender-Export, saubere WhatsApp-/Social-Vorschau **und** Pinnwand `#board`).<br>3. Pflege über den **Magic-Edit-Link** (bzw. als **Community Hero** direkt live) – ein einziger Link zum Teilen in WhatsApp, Instagram oder Facebook. | Fertige, teilbare Event-Seite inkl. Selbstpflege – ganz ohne eigene Website. |

> **Tipp für den Erstkontakt:** Nicht mit Technik erschlagen. Erst einen einzelnen Event-Link senden („Schau mal, euer Event hat schon diese Seite“) + kurzes Teaser-Video (45–60 s).

---

## 3. Integrations-Optionen für Veranstalter (abgestuft nach Aufwand)

### Option 1 – Deep-Link zur Pinnwand *(sofort verfügbar, 0 € / 0 Code)*
Der einfachste und stärkste Weg. Veranstalter verlinken direkt auf den Anker `#board` ihrer Event-Seite:
* EN: `https://sugarpush.dance/events/<slug>/#board`
* DE: `https://sugarpush.dance/de/events/<slug>/#board`

**Wo sinnvoll einsetzen?**
* Auf der **Event-Website** (Button/Text neben *„Ausverkauft / Warteliste“* oder in den *FAQ → Ticketweitergabe*).
* Als **Textbaustein in der Wartelisten- & Bestätigungsmail** (*„Partner:in zum Anmelden gesucht oder Ticket weiterzugeben? Nutzt gern unsere Community-Pinnwand – Umschreibung bleibt bei uns.“*).
* In **Facebook-/WhatsApp-Gruppen & Instagram-Bio/Story** (angepinnter Hinweis statt chaotischer Kommentarspalten).

### Option 2 – „Ticket-Status selbst pflegen“ *(sofort verfügbar)*
Über den **Magic-Edit-Link** (`/melden/#edit=<token>`) setzt der Veranstalter `ticket_status` (z. B. *Warteliste Follower*, *Ausverkauft*) in 10 Sekunden selbst live.
* **Vorteil:** Auf der Event-Seite springt die Pinnwand automatisch in den aktiven Zustand (*„Auf der Warteliste?“*) und die Daten stimmen auch für alle Besucher:innen von `sugarpush.dance` und `wcs-hannover.de`.

### Option 3 – Live-Badge auf der eigenen Website *(Ausbaustufe bei Nachfrage)*
Die öffentliche API `GET https://sugarpush.dance/api/board?eventId=<id>` liefert bereits die aktiven Einträge als JSON. Daraus lässt sich mit ~15 Zeilen HTML/JS ein dezenter Button/Chip für die Veranstalter-Website bauen:
* Zeigt z. B. *„2 Tickets · 1 Partner auf sugarpush.dance ↗“* und versteckt sich automatisch bei 0 Einträgen (kein leeres Regal).
* **Umsetzungszeitpunkt:** Sobald der erste Veranstalter konkret nach einer Einbindung fragt.
* **Nudge-Modus `mode="nudge"` (umgesetzt 23.12.2026):** Dasselbe Embed (`/embed/board.js`, `<sugarpush-board>`), aber als schlanke 1-Zeilen-Variante direkt neben dem Anmelde-Button. Parameter: `show="all|tickets|partners"` (Standard `all`; Tickets = nur Angebote zur Weitergabe inkl. Rollen-Aufschlüsselung, Partner = Anmeldepartner-Gesuche), `min="<n>"` (Anzeige erst ab n relevanten Einträgen, Standard 1), `lang`, `theme`. Versteckt sich bei 0 relevanten Einträgen komplett. Tracking: `last_mode` = `nudge`, `nudge:tickets` oder `nudge:partners` (sichtbar in `AdminEmbedStats`; zusätzlich getrennte Zähler je Darstellungsform pro Domain/Event und gesamt über `embed_stats_variant_daily`). Beispiel: `<sugarpush-board event-id="…" event-url="…" mode="nudge" show="all"></sugarpush-board>`. Keine Preise/Namen im Chip, der Link führt zur Pinnwand (UTM `embed`/`board`). Noch offen: Deep-Link auf Unterbereich je `show`.

### Option 4 – Einbettbares Board-Widget: Web Component, JS-Snippet oder `<iframe>` *(Read-Only-MVP umgesetzt)*
Neben dem klassischen `<iframe>` gibt es deutlich elegantere, moderne Embed-Wege – alle nutzen dieselbe öffentliche Read-Only-API (`GET /api/board?eventId=<id>`, seit 22.12.2026 mit `Access-Control-Allow-Origin: *` **nur für `GET`**; `POST` bleibt strikt auf unsere eigenen Origins beschränkt). Interaktive Aktionen (*„Eintrag erstellen“*, *„Nachricht“*, *„Alle Einträge“*) führen direkt auf die Event-Seite auf `sugarpush.dance`.

* **A. Web Component mit Shadow DOM *(Standard, umgesetzt in `/embed/board.js`)*:**
  ```html
  <script src="https://sugarpush.dance/embed/board.js" async></script>
  <sugarpush-board
    event-id="ev-wsdc-dtownswing-jun27"
    event-url="https://sugarpush.dance/de/events/2027-06-10-d-townswing-2027-wsdc-registry-event-duesseldorf-xc8wmp/#board"
    lang="de"
    theme="auto"
    limit="3"
  ></sugarpush-board>
  ```
* **B. Klassisches `<div>` + JS-Loader *(ebenfalls in `/embed/board.js` umgesetzt)*:**
  ```html
  <div
    data-sugarpush-board
    data-event-id="ev-wsdc-dtownswing-jun27"
    data-event-url="https://sugarpush.dance/de/events/2027-06-10-d-townswing-2027-wsdc-registry-event-duesseldorf-xc8wmp/#board"
    data-lang="de"
    data-theme="auto"
    data-limit="3"
  ></div>
  <script src="https://sugarpush.dance/embed/board.js" async></script>
  ```
  * Beide Varianten nutzen **Shadow DOM** (CSS-isoliert, keine Konflikte mit WordPress/Webflow), unterstützen `lang` (`de|en`), `theme` (`auto|light|dark`), `limit` und `show-disclaimer`.
* **C. `<iframe>` *(optionaler Fallback für restriktive Baukästen)*:** Für Systeme (z. B. manche Wix-/Jimdo-Tarife), die fremdes JavaScript blockieren, aber `<iframe>` erlauben.
* **Öffentliche Integrations-Doku (DE/EN, nur `sugarpush.dance`, inkl. Snippet-Generator & Copy-Buttons):**
  * EN: `https://sugarpush.dance/for-organizers/`
  * DE: `https://sugarpush.dance/de/for-organizers/`
  * Verlinkt im Sugar-Push-Footer und im Veranstalter-Abschnitt von `https://sugarpush.dance/about/`.
* **Unverlinkte Mock-Testseiten (`noindex, nofollow`, D-TOWNSWING 2027):**
  * Seit 23.12.2026 ersetzt durch den **Embed-Baukasten** auf `https://sugarpush.dance/veranstalter/` (Live-Vorschau mit fiktiven Events *Midnight Swing* & *River City WCS*; die früheren Demo-Seiten `demo-dtownswing-*.html` entfielen).
  *(Beide enthalten oben einen Umschalter für „Beispieldaten simulieren“, Sprache und Theme.)*

### Option 5 – Kurzer Veranstalter-Hinweis auf dem Board *(kleine Idee, später)*
Ein optionales Hinweisfeld pro Event direkt über der Pinnwand (z. B. *„Umschreibung bis 3 Tage vor Event per Mail an tickets@…“*). Erhöht das Vertrauen für Tänzer:innen und spart dem Orga-Team Rückfragen.

---

## 4. Kurzes Teaser-Video für Veranstalter (45–60 s)

Ergänzend zu den bestehenden Skripten in [`docs/video-skripte.md`](./video-skripte.md) lohnt sich **ein** kurzes, ruhiges Erklärvideo direkt für Organisatoren:

* **0–10 s (Problem):** „Follower-Warteliste? Tickets, die über drei WhatsApp-Gruppen und DMs weitergegeben werden?“
* **10–25 s (Lösung zeigen):** Blick auf eine echte Event-Seite auf `sugarpush.dance` → Pinnwand `#board` (Ticket-Angebot + Anmeldepartner:in in einer Ansicht, kein Login).
* **25–40 s (Kontrolle & Datenschutz):** „Keine Gebühren, keine Werbung, keine E-Mail-Adressen öffentlich. Bezahlung und Umschreibung bleiben zu 100 % bei euch.“
* **40–55 s (Call-to-Action):** „Schickt einfach den Link zu eurer Event-Seite in eure Wartelisten-Mail oder FAQ – oder meldet euer Event kostenlos unter `sugarpush.dance/melden/` (*auch ohne eigene Website: die Event-Seite dient direkt als eure teilbare Mini-Landingpage*).“

* **Rücklinks auf die Pinnwand-Landingpages (umgesetzt 23.12.2026):** Der Link `Powered by sugarpush.dance` im Listen-Modus von `board.js` führt je nach `show` auf `/ticket-swap/` (`tickets`), `/partner-search/` (`partners`) oder `/swap-board/` (sonst), in der Sprache des Embeds (`lang`), mit `utm_source=embed&utm_medium=board&utm_content=powered-by`. So liefert jedes Embed dauerhaft einen thematisch passenden Backlink; Klick-Zählung und Admin-Sichtbarkeit (`AdminEmbedStats`) bleiben unverändert.

---

## 5. Konkreter Aktionsplan für die Ansprache

1. **Pinnwand selbst fertig testen** (erstellen, bestätigen, Nachricht-Relay, schließen, melden).
2. **2–3 vertraute Veranstalter** mit je einem konkreten Event-Link (`#board`) direkt anschreiben (Vorlagen in [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §2a/2b).
3. **Kurze Rückfragen stellen** (kein Pitch, echtes Feedback):
   * *Würdet ihr so einen Link in eure Wartelisten-Mail oder FAQ packen?*
   * *Fehlt euch eine Info (z. B. eigene Umschreibefrist)?*
   * *Wünscht ihr euch eher einen einfachen Link oder ein Live-Badge/Embed?*
4. **Erst nach diesem Feedback** entscheiden, ob Option 3 (Live-Badge), Option 4 (`<iframe>`) oder Option 5 (Transfer-Hinweis) gebaut wird.


## Embed-Baukasten auf `/veranstalter/` (23.12.2026)
Die Veranstalter-Seite ist ein Baukasten: **Format** (Link · E-Mail-Badge · Nudge · Pinnwand-Liste) → Einstellungen → Code (Web Component oder JS-Loader bzw. HTML/Bild-URL/Markdown beim E-Mail-Badge) mit **Live-Vorschau** (iframe `srcdoc`, Hell/Dunkel, Desktop/Mobil, Pop-up). Logik in `src/lib/organizerEmbed.ts`, UI in `src/components/EmbedBuilder.tsx`. Beispiele sind ausschließlich fiktiv (*Midnight Swing*, *River City WCS*, IDs `ev-midnight-swing`/`ev-river-city-wcs`). Im Abschnitt „So könnte es auf eurer Website aussehen“ (`src/components/OrganizerSiteMockups.tsx`) bieten beide Beispiel-Websites im Header – sowohl in der Karten-Vorschau als auch in der Großansicht – einen Umschalter zwischen **Liste**, **Nudge** und **Link** sowie bei **Liste**/**Nudge** zusätzlich den Inhaltsfilter **Alle / Tickets / Partner** (Standards: *Midnight Swing* → Link, *River City WCS* → Liste, Filter jeweils `all`; synchron zwischen Karte und Großansicht, inkl. Datenumschalter). Das Attribut `preview` (`data-preview`) in `board.js` unterdrückt Tracking-Pings und Klicks und nutzt `window.__SPB_PREVIEW_POSTS` statt der API; mit „Mit meiner Event-ID testen“ lädt die Vorschau echte Daten (ebenfalls ohne Ping).

### E-Mail-Badge (`GET /api/board-badge.png` & `.svg`, 25.12.2026)
* **Zweck:** Live-Zahlen als `<img>`-Badge in Gmail, Outlook, Apple Mail, Newsletter-Tools & CMS ohne JavaScript (Zero-Dependency Pure-TS 2×-Retina-PNG via `CompressionStream('deflate')` + eingebettetem 4-Bit-Font-Atlas in `src/lib/badgeFontAtlas.ts`, keine npm-Abhängigkeit in `functions/`).
* **Parameter:** `event-id=<id>`, `lang=de|en`, `theme=light|dark`, `show=all|tickets|partners`, `layout=1|2` (`1` = kompakte 1-Zeilen-Pill, `2` = 2-Zeilen-Karte mit Button), `empty=hint|hide` (`hide` = `1×1` transparentes Pixel bei 0 Einträgen).
* **Caching:** `public, max-age=300, stale-while-revalidate=600` (5 Min Cache für Mail-Proxys).
* **Code:** `src/lib/boardBadge.ts`, `functions/api/_boardBadgeQuery.ts`, `functions/api/board-badge.png.ts`, `functions/api/board-badge.svg.ts`. Atlas-Generator: `scripts/generate-badge-font-atlas.py`.
