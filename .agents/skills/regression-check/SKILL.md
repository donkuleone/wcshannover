---
name: regression-check
description: Prüft Änderungen an der WCS-Hannover-Website (v2: Vite/Preact in src/) per automatisierten Tests, Code-Review und Browser-Check systematisch auf Regressionen gegen GEMINI.md.
---

# Regression-Check für wcs-hannover.de

Führe diese Checkliste nach jeder Änderung an `src/`, `index.html` oder `public/` (oder vor einem Commit/Push) aus, um sicherzustellen, dass keine bestehenden Features oder Design-Invarianten kaputtgehen.

## 0. Automatisierte Tests (v2, zuerst ausführen)

`npm run test:all` – Vitest (Unit), Build (`tsc --noEmit && vite build`) und Playwright (`tests/regression.spec.ts`, Desktop + Mobil) müssen grün sein. Neue Invarianten aus `GEMINI.md` bei Bedarf als Playwright-/Vitest-Test ergänzen. Die folgenden manuellen Punkte gelten sinngemäß für die v2-Module unter `src/` (statt `index.html`) und werden mit `npm run preview` (Port 4173) geprüft.

## 1. Statischer Code- & Diff-Check (`git diff`)

Prüfe im Diff (`src/lib/config.ts`, `src/components/`, `index.html`):

1. **Sauberer Rahmen:** Beginnt `index.html` exakt mit `<!DOCTYPE html>` und endet mit `</html>` ohne Markdown-Backticks, und baut `npm run build` fehlerfrei?
2. **Feste IDs unverändert:** Sind `GOOGLE_SHEET_ID`, `GOOGLE_APPS_SCRIPT_URL`, `LOGO_FILE_ID`, `SPOTIFY_PLAYLIST_ID`, Umami Website-ID und die drei `localStorage`-Keys (`wcs-theme`, `wcs-geocode-cache-v1`, `wcs-apps-script-url`) unverändert?
3. **Impressum & Tabu-Liste:** Steht exakt `Rolf Kulemann` (ohne „h“) im Impressum? Wurde keiner der 11 Tabu-Punkte aus `GEMINI.md` versehentlich eingeführt?
4. **Tracking erhalten & mitdenken:** Sind alle `data-umami-event`-Attribute und `trackUmamiEvent()`-Aufrufe (insbesondere `BPM-Zähler öffnen`, `BPM gemessen` und alle Filter-Events) intakt, und wurden neue/geänderte Funktionen gemäß Abschnitt 5 von `GEMINI.md` mit sinnvollem Umami-Tracking versehen?

## 2. Lokaler Browser-Check (Desktop & Mobil)

Starte bei Bedarf einen lokalen statischen Server (z. B. `py -m http.server 8080` unter Windows bzw. `npm run preview`) und prüfe `http://localhost:8080` im Browser-Agent:

1. **Konsole:** Keine JavaScript-Fehler (`console.error` / uncaught exceptions) beim Laden, Filtern und Modal-Öffnen.
2. **Ladezustand & Live-Daten:** Beim Klick auf „Aktualisieren“ zeigen alle Sheet-Bereiche kurz `Lade...`, danach erscheinen echte Live-Events (Standardfilter: `Hannover`, WSDC-Modus: `Aus`).
3. **WSDC-3-Stufen-Filter (`Aus` / `+ Einblenden` / `Nur WSDC`) & WSDC-Raum (`DE` / `DACH` / `Europa`):**
   * Startzustand zeigt Hannover ohne WSDC-Events; regionale Städte-Pills bleiben frei von reinen Fern-WSDC-Städten; `#wsdc-mode-hint` ist ausgeblendet.
   * `+ Einblenden` öffnet die kompakte violette Kontext-Leiste (`#wsdc-mode-hint`) mit dem Raum-Filter (`#wsdc-region-control`: `DE` / `DACH` / `Europa` inkl. Live-Zählern, Default `DE`) und kurzem Hinweistext; mischt lokale Events mit den WSDC-Events des gewählten Raums (einzelnes violettes `★ WSDC-Festival`-Badge ohne doppeltes Kategorie-Badge, linker violetter Akzentbalken, Mehrtages-Punkte im Monatskalender). Wechsel zwischen `DE`, `DACH` und `Europa` aktualisiert Liste, Kalender, Karte und Zähler konsistent.
   * `Nur WSDC` zeigt ausschließlich WSDC-Events des gewählten Raums (inkl. Live-Zähler und Kalender-Sprung zum nächsten WSDC-Monat): Städte-Pills und mobiles Städte-Dropdown schalten dynamisch auf alphabetisch sortierte WSDC-Orte des gewählten Raums (und aktiven Umkreises) um (violett aktiv, getrennt vom lokalen `state.city` gespeichert, sodass beim Zurückwechseln auf `Aus`/`+ Einblenden` die lokale Stadt erhalten bleibt; auf Tablet/Desktop ab > 12 Orten über `#toggle-wsdc-cities-btn` auf-/zuklappbar, aktiver Ort bleibt auch eingeklappt sichtbar). Der Umkreisfilter (`#radius-filter`, kompakte Einträge inkl. `300`, `500` und `1.000 km`) bleibt auch in `Nur WSDC` aktiv (violetter Rahmen, filtert WSDC-Events, WSDC-Orte, Zähler und zeichnet einen violetten Radius-Kreis auf der Karte; Leerzustand bietet „Umkreis aufheben“), während nur der Kategoriefilter pausiert bleibt; Rückkehr über `Aus`, „Ausblenden“, Kategorie-Auswahl oder „Filter zurücksetzen“ (setzt auch `wsdcRegion` zurück auf `de`).
   * Event-Karte nutzt Fokus & Dimming + WSDC-Sync: Bei `WSDC: Aus` sind überregionale WSDC-Pins ausgeblendet und nicht passende regionale Orte blass gedimmt; bei `+ Einblenden` erscheinen violette WSDC-Pins des gewählten Raums zusätzlich (`★ WSDC (DE)`-Button); bei `Nur WSDC` zoomt die Karte auf den aktiven Umkreis-Kreis bzw. alle WSDC-Standorte des gewählten Raums (regionale Pins blass gedimmt) inkl. `★ WSDC-Festival`-Badge & Distanz ab Hannover im Popup. Im Karten-Popup stehen `Google Maps ↗`, `Route ↗` und das Auswahlmenü `Zum Kalender ▾` (`Apple Kalender (.ics)` / `Google Kalender ↗`, frei schwebend ohne Abschneiden) direkt pro Event (bei Sammelpins inkl. `ev.ort`, ohne pauschale Footer-Buttons). Bei aktivem Umkreisfilter erscheint ein Radius-Kreis ab Hannover (pink regional, violett in `Nur WSDC`), der `Karte`-Button an Event-Cards fokussiert den Standort per `flyTo()` + Popup, und `#map-expand-btn` öffnet/schließt die vergrößerte Kartenansicht (inkl. `Escape`). CSV-Export enthält 18 Spalten inkl. `enddatum`, `wsdc`, `website` und `anmeldung`; Mehrtages-Events werden aus `datum` + `enddatum` formatiert (inkl. mehrtägiger Kalender-Punkte), und Event-Links erscheinen in fester, gleichbleibender Hierarchie (`Quelle ↗` dezent, `Website ↗` konstant gerahmt auch ohne `anmeldung`, `Anmeldung ↗` als primärer CTA; identische URLs dedupliziert). Regionale Non-WSDC-Events mit `kategorie = festival` zeigen ein indigo-farbenes `Festival`-Badge.
4. **Soft-Navy Hellmodus & Dunkelmodus:**
   * Umschalter oben rechts wechselt sauber zwischen Soft-Navy-Hellmodus (kein grelles `#FFFFFF` auf Karten/Body, pinker Hero-Schimmer sichtbar) und Dunkelmodus.
   * Alle 4 BPM-Buttons zeigen die pinke EKG-Linie.
5. **Desktop-Layout (~1280 px):** Links Monatskalender + OpenStreetMap-Event-Karte (Fokus & Dimming, Pins sichtbar), rechts Veranstaltungsliste mit einheitlichem `Zum Kalender ▾`-Auswahlmenü (`Apple Kalender (.ics)` / `Google Kalender ↗`, auch im Hero-Highlight, im Karten-Popup und im vergrößerten Monatskalender; schließt bei Außenklick & `Escape`), den kompakten Geo-Pills `Google Maps ↗` und `Route ↗` im Hero-Highlight sowie `Karte`, `Maps ↗` und `Route ↗` an Event-Cards.
   * **Monatskalender-Vollbild (`#monatskalender` / `#calendar-expand-btn`):** Vergrößert analog zur Event-Karte auf Vollbild (inkl. Backdrop-Klick & `Escape`), trennt in einer zweizeiligen Kopfzeile `✕ Schließen` oben rechts diagonal von der Monatsnavigation `#calendar-fullscreen-nav` links (inkl. Tastatur-Blättern via `←`/`→`, konsistent zur Event-Karte `#map-fullscreen-controls`) und der Kategorie-Legende rechts, zeigt Event-Chips (Zeit + Titel, `+N weitere`) in den Tageszellen (`sm+`) bzw. farbige Balken + Zähler mobil (`< sm`), und öffnet beim Klick auf einen Tag `#calendar-day-details` mit Event-Infos, `Karte`, `Zum Kalender ▾`, Direktlinks und „In Liste filtern“ (Umami: `Kalender: Monat`, `Kalender: Vollbild`, `Kalender: Tag-Details`, `Kalender: In Liste filtern`).
   * **Hero-Städte-Pills (`#hero-city-pills`):** Kern-Orte (Hannover, Hildesheim, Braunschweig, Hameln, Garbsen, Gehrden) sichtbar, Rest alphabetisch hinter `#toggle-hero-cities-btn`; Zeilenbudget 3 Desktop / 2 mobil (Kern-Orte haben Vorrang, schmal bis 3 Zeilen); Filterleiste darunter zeigt weiterhin alle Städte (Playwright-Test „Hero-Städte-Pills“, Unit-Tests `src/lib/pillLayout.test.ts`; Umami `Hero-Filter: Weitere Orte`).
6. **Smartphone-Viewport (~390 px Breite):**
   * Kein horizontales Überlaufen (`scrollWidth <= clientWidth`), Header-Buttons inkl. Menü-Button bleiben komplett im Viewport.
   * Hinweisbox startet kompakt mit pinkem Balken links und klappt über „Mehr Infos & Korrekturen“ auf und wieder zu.
   * 3er-Tab-Leiste (`Liste` / `Kalender` / `Karte`) schaltet sauber um; beim Wechsel auf `Karte` rendert Leaflet ohne graue Kacheln (`invalidateSize()`).
7. **BPM-Zähler:** Modal öffnet sich, 4+ Klicks auf die Tap-Fläche berechnen einen plausiblen BPM-Wert samt WCS-Tempozone, „Zurücksetzen“ und `Escape` funktionieren.
8. **Standalone-SEO-Seiten & Feature-Showcase (v3 Paket 1):** `#feature-showcase` auf `/` verlinkt auf `/karte/`, `/kalender/` und `/bpm/`; alle drei Unterseiten laden ohne JS-Fehler und ohne horizontalen Überlauf mit eigenem Canonical-Link, funktionsfähigem BPM-Pad (`/bpm/`), großer Leaflet-Karte (`/karte/`) bzw. breitem Monatskalender + Tagesdetails (`/kalender/`).
9. **Statische regionale Detailseiten (v3 Paket 2):** Alle aktiven regionalen Angebote (bewusst ohne WSDC) verlinken aus Event-Cards auf `/events/<slug>/`: datierte Events als `DanceEvent` (`GeoCoordinates`, `startDate` mit Zeit/TZ, `offers`, Kalender-/Maps-Export), fortlaufende Kurse als `Course` (`/events/kurs-.../`) und fortlaufende Socials als `EventSeries` (`/events/laufend-.../`), alle in `sitemap.xml`; `public/404.html` fängt abgelaufene URLs sauber ab.
10. **OG-Bilder & SearchAction (v3 Paket 3):** Alle vier `1200×630`-OG-Bilder (`/og/home.png`, `/og/karte.png`, `/og/kalender.png`, `/og/bpm.png`) sind abrufbar und korrekt in `og:image`/`twitter:image` eingebunden; `index.html` enthält `WebSite` `SearchAction` auf `/?q={search_term_string}`.

## 3. Doku-Sync prüfen

Falls sich bewusst eine feste ID, ein Tracking-Event, das Sheet-Schema, ein Prüfpunkt oder eine Design-Invariante geändert hat, aktualisiere `GEMINI.md` sowie betroffene Skills unter `.agents/skills/` (inkl. dieser `SKILL.md`) direkt im selben Commit mit und erwähne die Änderung im Abschlussbericht.