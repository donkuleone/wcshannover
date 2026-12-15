# GEMINI.md – Projekt-Leitplanken für wcs-hannover.de

Verbindliche Architektur-Regeln, feste IDs, Schnittstellen und Tabus für **West Coast Swing Hannover & Region** (`https://www.wcs-hannover.de/`).
Der aktuelle Quellcode auf Branch `v2` (Vite + Preact + TypeScript, siehe Abschnitt 7) ist die maßgebliche technische *Single Source of Truth*; die Legacy-Single-File-Version (`index.html` auf `main`, Tag `v1-live-backup`) gilt nur bis zum Go-Live. Diese Datei definiert alle stabilen Invarianten, die bei Änderungen **nicht** gebrochen werden dürfen. Alle Aussagen zu `index.html`, `loadEventsFromGoogleSheet` o. Ä. in den Abschnitten 1–6 gelten sinngemäß für die entsprechenden v2-Module (Abschnitt 7).

---

## 1. Architektur & Arbeitsweise
* **Architektur (v2):** Vite 6 + Preact + TypeScript + Tailwind CSS v4, Leaflet lokal gebündelt (kein Play-CDN). Build via `npm run build` (`tsc --noEmit && vite build`) nach `dist/`. (Das frühere Single-File-/Zero-Build-Prinzip gilt nur für das Legacy-v1 auf `main`.)
* **Gezielte, vollständige Edits:** Immer minimale, saubere Diffs anwenden. Niemals Platzhalter wie `// ...` verwenden. Vor jedem Commit `npm run test:all` (Vitest + Build + Playwright) ausführen.
* **Nur API-Key-freie Dienste:** Google Fonts (`Inter`, `Plus Jakarta Sans`), Leaflet 1.9.4 (lokal gebündelt), OpenStreetMap (`tile.openstreetmap.org`), Nominatim (`nominatim.openstreetmap.org`).
* **Doku-Sync im selben Commit:** Wenn sich feste IDs, das Sheet-Datenmodell, Tracking-Events, Prüfpunkte oder bewusste Design-/Architektur-Entscheidungen ändern (z. B. lokales Hosting von Leaflet unter `assets/leaflet/`), diese `GEMINI.md` sowie betroffene Skills unter `.agents/skills/` (insbesondere `.agents/skills/regression-check/SKILL.md`) direkt im selben Commit automatisch mitaktualisieren.
* **Sheet-Update-Prompt (`update_events_prompt.txt`):** Der Prompt für die regelmäßige Recherche-/Update-Aktion des Google Sheets liegt versioniert in `update_events_prompt.txt`. Bei jeder Bitte um ein Prompt-Update (oder wenn sich das Sheet-Schema bzw. Spaltenregeln ändern) immer direkt die aktuelle Version in `update_events_prompt.txt` schreiben, damit sie mitversioniert wird.
* **Google-Sheet-Änderungen direkt mitpflegen (`gsheets`):** Wenn Erweiterungen der Anwendung Änderungen am Google Sheet `WCS Region Hannover Events` bedingen (z. B. neue/umorganisierte Spalten, geänderte Dropdown-Werte oder bedingte Formatierungen), immer kurz nachfragen und die Änderungen nach Freigabe direkt über das `gsheets`-Plugin im Live-Sheet mitumsetzen.

---

## 2. Feste URLs & Ressourcen-IDs (nicht verändern!)
* **Live-Domain (Canonical):** `https://www.wcs-hannover.de/`
* **Google Sheet:** `WCS Region Hannover Events` · ID: `1o-Ch6CUqoTkhTzzBKp9yQPDUae_hh8_sQsfkmf4Atv0` · Primär-Tab: `Events`
* **Google Apps Script Web-App-URL:** `https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec`
* **Logo (Google Drive):** ID `1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP` · Primär-URL: `https://lh3.googleusercontent.com/d/1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP` (mehrstufiger Fallback inkl. Inline-SVG erhalten)
* **Facebook-Gruppe:** `https://www.facebook.com/groups/wcshannover`
* **Spreadshop:** `https://wcshannover.myspreadshop.de`
* **Spotify-Playlist:** ID `2zIRu8PJjS73QEYPZwy9LO` · URL: `https://open.spotify.com/playlist/2zIRu8PJjS73QEYPZwy9LO?si=8BQKosc-TpiXTQK4BP0AYg&utm_source=copy-link&pi=QsrQ3DWKQS61e`
* **Umami Analytics (cookie-frei):** Skript `https://cloud.umami.is/script.js` · Website-ID: `966cde02-2075-4589-9dbb-56fde42b4f52`

---

## 3. Datenmodell, Formulare & Browser-Storage
* **Lese-Fallback-Kette (`loadEventsFromGoogleSheet`):** Apps Script (`doGet`) → GViz JSON/CSV → Export-/Pub-CSV → JSONP → Diagnose-UI erhalten.
* **Tabellenblatt `Events` (18 Spalten A–R + 4 technische Spalten S–V (`land`, `lat`, `lng`, `wiederholung`; v2), CSV-Export weiterhin nur A–R, auch für CSV-Export `wcs-hannover-veranstaltungen.csv` mit UTF-8-BOM):**
  `status`, `datum`, `enddatum`, `uhrzeit`, `titel`, `kategorie`, `region`, `regionLabel`, `ort`, `veranstalter`, `preis`, `quelle`, `beschreibung`, `id`, `hinzugefuegt_am`, `wsdc`, `website`, `anmeldung`
  * **Sichtbarkeitsregel (strikt):** Nur Zeilen mit `status === 'aktiv'` (case-insensitive) anzeigen; vergangene Termine (`(endDatum || datum) < today`) automatisch ausblenden. Mehrtages-Events nutzen primär die eigene ISO-Spalte `enddatum` (Spalte C, `YYYY-MM-DD`, mit Fallback auf Datumsangaben in `uhrzeit`) und werden über `formatEventDateDisplay()` einheitlich formatiert (z. B. `Do 10.12. – Mo 14.12.2026`).
  * **Kategorien (`kategorie`, Spalte F):** `party`, `kurs`, `workshop`, `festival` (für WSDC-Events & große Mehrtages-Festivals/Weekender; Parser akzeptiert tolerant `convention`/`weekender`/`wsdc`/`event` → `festival`) und `sonstiges`. Die Filter-Tabs bleiben schlank bei `Alle Kategorien`, `Partys`, `Kurse`, `Workshops`, `Sonstiges` (regionale Non-WSDC-Festivals erscheinen unter `Alle Kategorien` und `Workshops`). Bei WSDC-Events (`wsdc = ja`) ersetzt ein einzelnes violettes Badge `★ WSDC-Festival` das reguläre Kategorie-Badge auf Event-Cards und im Karten-Popup.
  * **WSDC-Spalte (`wsdc`, Spalte P):** Kennzeichnet offizielle WSDC-Events (World Swing Dance Council, Werte `ja` oder leer; Parser akzeptiert tolerant `ja`/`yes`/`true`/`1`/`x`/`wsdc`).
  * **Direktlinks (`website` Spalte Q, `anmeldung` Spalte R) & feste Link-Hierarchie (`getEventLinks`):** Alle drei Link-Typen erscheinen in fester, gleichbleibender Optik und Reihenfolge (`Quelle ↗` dezent, `Website ↗` fester gerahmter Sekundär-Button, `Anmeldung ↗` prominenter Primär-CTA) in Liste, Hero-Highlights und Karten-Popup (sowie im Kalender-Export). Die Farbe von `Website ↗` bleibt dabei immer konstant – auch wenn kein `anmeldung`-Link existiert. Identische URLs werden dedupliziert (`anmeldung` gegen `website`, `quelle` gegen `website`/`anmeldung`). Dynamisches JSON-LD nutzt `website || anmeldung || quelle`.
  * **Dropdowns & Farbcodierung im Sheet (`strict: false` / Warnmodus):** `Events` Spalte A `status` (`aktiv`, `prüfen`, `archiv`, `noinfo`), Spalte F `kategorie` (`party`, `kurs`, `workshop`, `festival`, `sonstiges`), Spalte P `wsdc` (`ja`); `Whatsapp` Spalte A `status` (`offen`, `eingeladen`, `erledigt`) – jeweils inkl. abgestimmter bedingter Formatierung (Pastell-Hintergrund + dunkle Schrift passend zu den Website-Farben).
  * **Sortierung:** Datierte Termine aufsteigend nach `datum` (dann `titel` DE), danach laufende Angebote ohne Datum alphabetisch nach `titel`.
* **Tabellenblatt `WhatsApp` (6 Spalten A–F):** `status`, `eingegangen_am`, `name`, `mobilnummer`, `verein_level`, `nachricht`
* **Formular-POST-Payloads (`postToWebApp`, `Content-Type: text/plain;charset=utf-8`, Antwort `{ ok: true }`):**
  1. Event melden (`#submit-event-form`): `{ title, club, level, date, endDate, schedule, city, regionLabel, location, price, trainers, website, registration, url, description }` *(ohne `action` → speichert mit Status `prüfen` in `Events` + E-Mail; bewusst **keine** WSDC-Auswahl im Melde-Formular; bei `city = 'sonstige'` wird ein eigenes Stadtname-Pflichtfeld eingeblendet; `url` dient als abwärtskompatibler Fallback und wird in `Code.gs` nur in `quelle` geschrieben, wenn abweichend von `website`/`registration`)*
  2. WhatsApp-Beitritt (`#whatsapp-join-form`): `{ action: 'whatsapp_join', sheet: 'WhatsApp', name, phone, club, note }`
  3. Kontakt (`#contact-form`): `{ action: 'contact_message', name, email, subject, message }`
  *(Hinweis zu `Code.gs`: Deployments in Apps Script immer über „Bereitstellungen verwalten → Neue Version“ aktualisieren, damit die Web-App-URL stabil bleibt.)*
* **`localStorage`-Keys (nicht umbenennen):** `wcs-theme`, `wcs-geocode-cache-v1`, `wcs-apps-script-url`

---

## 4. Verbindliche Design-, UX- & Inhalts-Invarianten
* **Marke & Farben (Soft-Navy-Hellmodus + Dunkelmodus):**
  * Titel `West Coast Swing Hannover & Region`, Claim `learn global. share local.`, Schriften `Inter` & `Plus Jakarta Sans`.
  * Erweiterte `wcsNavy`-Palette: `50: #f2f5fa`, `100: #e2e8f3`, `150: #d8e1f0`, `200: #c8d3e4`, `300: #b0c0d8`, `500: #4c5c79`, `700: #212f50`, `800: #161E31`, `900: #0F1524`, `950: #090D17`. Akzent `wcsPink`: `#E83E8C` (`500`).
  * **Soft-Navy-Hellmodus komplett:** Seitenhintergrund `bg-wcsNavy-100`, Hero & Geschichte `bg-wcsNavy-150`, Karten/Header/Footer/Filter/Kalender/Modals in gebrochenem `bg-wcsNavy-50` mit `border-wcsNavy-200` (kein grelles `#FFFFFF` auf Flächen; **nur die drei Logo-Kacheln** bleiben bewusst `bg-white`).
  * **Hero-Schimmer:** Pinker Hintergrund-Glow oben links im Hellmodus mit gültiger Tailwind-Transparenz `bg-wcsPink-500/25` (Dunkelmodus: `dark:bg-wcsPink-500/20`).
* **Kategorie- & WSDC-Farben (Badges, Kalender-Punkte & Karten-Marker einheitlich):** Party `#E83E8C`, Kurs `#0ea5e9`, Workshop `#f59e0b`, Festival `#4f46e5` (`indigo-600`), Sonstiges `#10b981`, WSDC `#7c3aed` (`violet-600`).
* **Navigation (exakte Reihenfolge):** `Veranstaltungen`, `Geschichte`, `Impressum & Kontakt`, `Shop` (externer Link).
* **Mobiler Header-Fix (KRITISCH):** Untertitel mobil gekürzt auf `Hannover & Region` (`· learn global. share local.` erst ab `sm:`), Markenbereich `min-w-0 flex-1` mit `truncate`, rechte Bedienleiste `shrink-0`, globales `overflow-x: clip` (erhält `position: sticky`).
* **Hinweisbox im Veranstaltungsbereich:** Gestraffter Hinweis zur teilautomatisierten Datenerfassung mit linkem Pink-Akzentbalken (`border-l-4 border-l-wcsPink-500`), Inline-Button `#open-submit-modal-notice`; auf Smartphones (`< sm`) kompakt mit Aufklapp-Button `#toggle-content-notice-btn` („Mehr Infos & Korrekturen“ / „Weniger anzeigen“, `setContentNoticeOpen()`), ab `sm:` direkt vollständig inline sichtbar.
* **Standard-Filter beim Seitenstart & WSDC-Steuerung:** Stadt = `hannover` (in Highlights und Veranstaltungsbereich), Umkreis = unbegrenzt (`Alle Entfernungen`, kompakte Optionen `0`, `20`, `40`, `70`, `100`, `300`, `500`, `1.000 km` ab Hannover mit `CITY_COORDS`-Haversine-Fallback für alle DACH-/Europa-Orte), Kategorie = `all`, WSDC-Modus = `off` (`Aus`), WSDC-Raum = `de` (`DE`). 3-Stufen-Steuerung (`#wsdc-mode-control`: `Aus` / `+ Einblenden` / `Nur WSDC`) direkt neben den Kategorie-Tabs; bei aktivem WSDC-Modus (`+ Einblenden` oder `Nur WSDC`) erscheint die kompakte violette Kontext-Leiste (`#wsdc-mode-hint`) mit dem WSDC-Raum-Filter (`#wsdc-region-control`: `DE` / `DACH` / `Europa` inkl. Live-Zählern, Ländererkennung via `detectEventCountryCode()` aus `regionLabel`/`ort`/`region`), kurzem Status-Text und „Ausblenden“-Button. In `+ Einblenden` (Planungs-Modus) erscheinen alle WSDC-Events des gewählten Raums unabhängig von Stadt/Umkreis/Kategorie als Overlay inkl. Mehrtages-Markierung im Monatskalender, einzelnem violettem `★ WSDC-Festival`-Badge und linkem Akzentbalken. In `Nur WSDC` schalten die Städte-Pills und das mobile Städte-Dropdown dynamisch auf alle WSDC-Orte des gewählten Raums (und ggf. Umkreises) um (alphabetisch sortiert, violetter Aktiv-Stil, getrennt vom lokalen `state.city` gespeichert als `state.wsdcCity`, Default `all` = `Alle WSDC-Orte`; auf Tablet/Desktop ab > 12 Orten einklappbar via `#toggle-wsdc-cities-btn`, wobei ein weiter hinten ausgewählter Ort auch eingeklappt sichtbar bleibt); der Umkreisfilter (`#radius-filter`) bleibt auch in `Nur WSDC` voll aktiv (inkl. violettem Rahmen, Live-Zählern und „Umkreis aufheben“-Button im Leerzustand), während nur der Kategoriefilter pausiert bleibt. Regionale Städte-Pills (in `Aus`/`+ Einblenden`) und Hero-Highlights berücksichtigen nur reguläre (nicht-WSDC) Events. „Filter zurücksetzen“ öffnet auf `all` (Alle Städte), `wsdcCity = 'all'`, `wsdcRegion = 'de'`, `maxRadius = null` und `wsdcMode = 'off'`.
* **Einheitlicher Ladezustand (`Lade...`):** Beim Start und beim Klick auf „Aktualisieren“ zeigen **alle** Sheet-abhängigen Bereiche (Status-Badge, Highlights, Städte-Dropdown/-Pills, Vereins-Dropdown, Kalender, Karte inkl. `#map-loading-overlay`, Trefferzeile & Liste) einheitlich `Lade...`.
* **Responsive Ansicht:** Mobil (`< lg`) 3er-Tab-Leiste (`Liste` / `Kalender` / `Karte`) + kompaktes Städte-Dropdown + einklappbares „Mehr Filter“; Desktop (`lg+`) 2-Spalten-Layout (Kalender + Event-Karte links, Liste rechts).
* **Event-Karte (Fokus & Dimming + WSDC-Sync):** Leaflet + OpenStreetMap (`minZoom: 4`) mit Filter-Fokus & Dimming: zur aktuellen Auswahl passende Events leuchten in voller Kategorie-/WSDC-Farbe ganz vorne (`zIndexOffset`), übrige Orte erscheinen als kleine, blass gedimmte, weiterhin klickbare Pins im Hintergrund. Bei `WSDC: Aus` bleiben überregionale WSDC-Pins ausgeblendet; bei `+ Einblenden` und `Nur WSDC` erscheinen WSDC-Pins des gewählten WSDC-Raums (`DE` / `DACH` / `Europa`) in Violett `#7c3aed` (`★`) inkl. `★ WSDC-Festival`-Badge im Popup, und bei `Nur WSDC` zoomt die Karte automatisch auf den aktiven Umkreis-Kreis bzw. alle WSDC-Standorte des gewählten Raums (regionale Pins blass gedimmt im Hintergrund). Weitere Features: automatischer Umkreis-Kreis (`L.circle`) ab Hannover bei aktivem Umkreisfilter (pink `#E83E8C` regional, violett `#7c3aed` in `Nur WSDC`), Luftlinien-Distanz ab Hannover (`>= 10 km`) im Popup, pro-Event-Aktionen `Google Maps ↗`, `Route ↗` und `Zum Kalender ▾` direkt an jeder Event-Zeile im Karten-Popup (bei Sammelpins inkl. `ev.ort`, ohne pauschale Footer-Buttons) sowie kompakte Geo-Pills (`Karte`, `Maps ↗`, `Route ↗`) an jeder Event-Card in der Liste, Desktop-Hover-Highlight, kontextabhängige Schnell-Zoom-Buttons sowie Vollbild-Vergrößerung (`#map-expand-btn` / `Escape`). Hellmodus-Kacheln dezent gedimmt (`brightness(0.93) contrast(0.96) saturate(0.88)`), Dunkelmodus via CSS-Invert-Filter auf `.leaflet-tile-pane`; Popups/Controls im Soft-Navy-Stil. 103 Sofort-Städte (`CITY_COORDS`, Region + DACH + europäische WSDC-Hubs) + Nominatim-Hintergrund-Geocoding (1,1 s Rate-Limit, Browser-Cache).
* **Kalender-Auswahlmenü (`Zum Kalender ▾`):** Einheitlicher Button `Zum Kalender` mit globalem, viewport-sicherem Auswahlmenü (`#calendar-export-menu`, `fixed z-[80]`) für `Apple Kalender (.ics)` (iPhone, Mac & Outlook) und `Google Kalender ↗` an jeder Event-Card in der Liste, im Hero-Highlight und an jeder Event-Zeile im Karten-Popup (schließt automatisch bei Auswahl, Außenklick, Scroll, Kartenbewegung/Popup-Schließen und `Escape`).
* **BPM-Zähler & Button-Design:** Alle 4 BPM-Buttons im Soft-Navy-Hell-/Dunkelmodus mit **pinker EKG-Linie** (`text-wcsPink-500`). Tap-Tempo über `pointerdown` + Leertaste, gleitender Mittelwert (8 Intervalle / 9 Taps), 180 ms Entprellung, Auto-Reset nach 2,5 s.
* **Spotify:** Datenschutzfreundlicher **2-Klick-Player** (folgt Light/Dark-Mode).
* **Impressum (§ 5 DDG & § 18 Abs. 2 MStV):** Ein zusammengefasster Block mit exakt **Rolf Kulemann** *(ohne „h“!)*, **Passweg 3, 30659 Hannover** (ohne Vereins-/Community-Zusatz, keine öffentliche E-Mail/Telefonnummer).
* **SEO & Strukturdaten:** Canonical + OG/Twitter + statisches JSON-LD (`WebSite`, `["Organization", "DanceGroup"]`) + dynamisches JSON-LD (`ItemList` bis 25 `DanceEvent`-Einträge). `sitemap.xml` enthält als One-Pager nur `https://www.wcs-hannover.de/`.

---

## 5. Umami-Tracking-Events (`trackUmamiEvent()`)
**Verbindliche Regel für alle künftigen Änderungen:** Bei jeder neuen Funktion, interaktiven Steuerung oder UI-Änderung grundsätzlich sinnvolles, datensparsames Umami-Tracking (über `trackUmamiEvent()` oder `data-umami-event`) mitdenken, umsetzen (bei Texteingaben entprellt) und hier dokumentieren. Bestehende Event-Namen und Properties nicht ohne Rücksprache umbenennen:
* **Shop:** `Shop (Navigation)`, `Shop (Mobil-Menü)`, `Shop (Hero)`, `Shop (Footer)`
* **BPM-Zähler:** `BPM-Zähler öffnen` (`{ position: 'Header' | 'Mobil-Menü' | 'Hero' | 'Musik-Karte' }`), `BPM gemessen` (ab 4 Taps, einmal pro Song, `{ bpm, zone, eingabe: 'Touch/Maus' | 'Leertaste' }`)
* **Community & Musik:** `WhatsApp-Beitritt öffnen`, `WhatsApp-Beitritt senden`, `Facebook-Gruppe`, `Spotify-Playlist`, `Spotify-Playlist (Geschichte)`, `Spotify-Player laden`
* **Karte:** `Google Maps (Kartenübersicht)`, `Google Maps (Pin)` (`{ wsdc: 'ja' | 'nein' }`), `Google Maps (Liste)` (`{ wsdc: 'ja' | 'nein' }`), `Google Maps (Route)` (`{ bereich: 'Karte' | 'Liste', wsdc: 'ja' | 'nein' }`), `Karte: Event fokussieren` (`{ titel, wsdc: 'ja' | 'nein' }`), `Karte: Vollbild` (`{ status: 'öffnen' | 'schließen' }`), `Karte: Ansicht` (`{ aktion: 'Region' | 'Hannover' | 'WSDC' }`)
* **Filter & Ansicht:** `WSDC-Filter` (`{ modus: 'off' | 'include' | 'only' }`), `WSDC-Raum` (`{ raum: 'de' | 'dach' | 'eu', modus: 'include' | 'only' }`), `Filter: Kategorie` (`{ kategorie }`), `Filter: Stadt` (`{ stadt, quelle: 'Pill' | 'Dropdown' }`), `Filter: Umkreis` (`{ umkreis, modus: 'off' | 'include' | 'only' }`), `Filter: Verein` (`{ verein }`), `Filter: Suche` (900 ms entprellt ab 2 Zeichen, `{ suchbegriff }`), `Filter: Kalender-Tag` (`{ datum }`), `Filter: Zurücksetzen`, `Hero-Filter: Stadt` (`{ stadt }`), `Hero: Blättern` (`{ richtung: 'weiter' | 'zurück' }`), `Mobil-Ansicht` (`{ ansicht: 'list' | 'calendar' | 'map' }`), `Seitenleiste-Ansicht` (`{ ansicht: 'calendar' | 'map' }`)
* **Export & Formulare:** `Kalender-Export (.ics)` (`{ titel, bereich: 'Liste' | 'Highlight' | 'Karte', wsdc: 'ja' | 'nein' }`), `Kalender-Export (Google)` (`{ titel, bereich: 'Liste' | 'Highlight' | 'Karte', wsdc: 'ja' | 'nein' }`), `CSV-Export` (`{ anzahl }`), `Veranstaltung melden`, `Kontaktformular senden`
* **Event-Links:** `Event-Link` (`{ typ: 'anmeldung' | 'website' | 'quelle', bereich: 'Liste' | 'Highlight' | 'Karte', wsdc: 'ja' | 'nein' }`)

---

## 6. Explizite Tabu-Liste (NICHT wieder einbauen!)
1. Einsteiger-FAQ-Bereich (inkl. Links und `FAQPage`-JSON-LD)
2. Bereich „Lokale Tanzszene / WCS in Hannover“ (`#hannover`)
3. Hinweisbox „Community-Austausch & spontane Treffs“ unter der Event-Liste
4. Filter „Tanzlevel“
5. Schwarzer BPM-Button oder weißes Sinuswellen-Icon → immer Hell-/Dunkelmodus mit pinker EKG-Linie
6. CARTO-Kartenkacheln → ausschließlich `tile.openstreetmap.org`
7. Statische / hardcodierte Beispiel-Events im Code
8. Öffentlicher WhatsApp-Einladungslink → Beitritt nur über `#whatsapp-modal`
9. Doppelte Impressums-Blöcke, Zusatz „West Coast Swing Community Hannover“ oder Schreibweise „Kuhlemann“ mit „h“
10. Rückfall auf grelles `bg-white` für Body oder Karten im Hellmodus (nur die Logo-Kacheln bleiben weiß)
11. WSDC-Auswahl/Checkbox im „Veranstaltung melden“-Formular (`#submit-event-modal`) → WSDC-Events werden nicht über das öffentliche Melde-Formular eingereicht

---

## 7. v2-Architektur, Tests & Betrieb (Branch `v2`)
* **Struktur:** `index.html` (Vite-Entry) · `src/main.tsx`, `src/App.tsx` · `src/components/` (Header, Footer, HeroSection, EventsFilterBar, MonthCalendar, EventCard, CalendarExportMenu, EventMap, HistorySection, ImpressumSection, SubmitEventModal, WhatsAppModal, BpmModal, WcsLogo) · `src/lib/` (types, config, events, filter, urlState, geo, calendar, csv, forms, analytics, theme; je mit `*.test.ts`) · `public/` (CNAME, robots.txt, sitemap.xml, Google-Verifikation, `data/events.json`) · `scripts/sync-events.mjs` · `Code.gs` (Apps Script, 22 Spalten).
* **Datenfluss:** Google Sheet → Apps Script `doGet` (`{ ok, rows }`) → `scripts/sync-events.mjs` (Geocoding via Nominatim, Cache `data/geocode-cache.json`, Fallback `CITY_COORDS`) → `public/data/events.json` → Frontend. GitHub-Workflow `.github/workflows/sync-events.yml` (alle 4 h, manuell, oder `repository_dispatch: sync-events` via Apps-Script-Menü `triggerGitHubEventsSync()`; benötigt Script-Property `GITHUB_SYNC_TOKEN`). Quelle überschreibbar über Repo-Variable `EVENTS_SOURCE_URL` (Staging-Sheet: `1TSrEBU-tJ8zASPN_MDBWx9zRodBW2AmYsgQFLWWMkPc`). Formulare (POST-Payloads aus Abschnitt 3) gehen weiterhin direkt an das Apps Script.
* **Neue Sheet-Spalten (S–V, Staging; im Live-Sheet erst zum Go-Live nach Freigabe):** `land` (ISO-2), `lat`, `lng` (als Text mit `'`-Präfix wegen de_DE-Locale; Parser akzeptiert Komma-Dezimal, lehnt Mehrfachpunkte ab), `wiederholung`.
* **Tests:** `npm test` (Vitest, `src/**/*.test.ts`), `npm run test:e2e` (Playwright, Projekte `desktop` 1280×900 und `mobile` 375×812, `tests/regression.spec.ts`: Soft-Navy-Hintergrund, Dark-Mode, Nav-Reihenfolge, Impressum, Tabu-Checks, WSDC-Deep-Link, Karte/Vollbild/Escape, Kalender-Menü, BPM, Melde-Formular ohne WSDC), `npm run test:all` für alles.
* **CI/Deploy:** `.github/workflows/deploy.yml` (Tests + Build bei jedem Push; GitHub-Pages-Deploy nur bei Push auf `main`, Pages-Quelle dann „GitHub Actions“). Vorschau: Cloudflare Pages auf Branch `v2` (Build `npm run build`, Output `dist`, Node 22 via `.node-version`).
* **Go-Live-Regel:** `main` bleibt bis zur ausdrücklichen Freigabe unangetastet; Rollback über Tag `v1-live-backup` (`10eeb00`).
