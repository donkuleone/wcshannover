# Umsetzungskonzept: „Donnerstags-Ticker“ (1-Klick-WhatsApp-Digest)

*Stand: 21.12.2026 • MVP Variante A umgesetzt (`src/lib/weekendDigest.ts`, `src/components/WeekendDigestModal.tsx`, Integration in `src/App.tsx` & `src/pages/PlannerPage.tsx` für beide Brands) • Übernommen aus den Konzeptdokumenten (`UX-Verankerung`, `Top 2 Features`, `Umsetzungskonzept: Donnerstags-Ticker`)*

Ziel ist ein leichtgewichtiges, 100 % clientseitiges Feature, mit dem Tänzer:innen und Community Heroes die aktuellen Wochenend-Termine ihrer Region in **einem Klick** sauber formatiert für WhatsApp (oder Telegram/Signal) kopieren und teilen können.

### Praxis-Motivation / konkreter Eigenbedarf *(notiert am 21.12.2026)*
* **Direkter Nutzen für Community Heroes & Trainer:innen (inkl. Projektinitiator):** Der Initiator von `wcs-hannover.de` baut als Trainer und Community Hero die lokale West-Coast-Swing-Community in Hannover seit drei Jahren maßgeblich mit auf (über 300 Unterrichtsstunden, mehrere hundert Teilnehmende über die verschiedenen Angebote hinweg) und informiert die eigene WhatsApp-Gruppe regelmäßig über kommende Veranstaltungen.
* **Echtes Dogfooding:** Das Feature entsteht also nicht nur als theoretischer Growth-Loop, sondern löst einen konkreten, wiederkehrenden Pflege- und Kommunikationsbedarf direkt in der eigenen Praxis – und skaliert genauso für andere Community Heroes, Trainer:innen und Stadt-Hubs auf `sugarpush.dance`.

### Feedback & v2-Umsetzung *(21.12.2026, 🔥 Killer-Feature)*
* **Einzel-Links-Option behalten:** Der Schalter *„Einzel-Links je Event“* (Standard: aus, nur 1 Link am Ende) hat sich direkt bewährt – je nach Empfänger:in/Zielgruppe ist es sinnvoll, Termine direkt anklickbar zu verschicken.
* **Umgesetzt (v2):**
  * Teilen-/Export-Aktionen (`Kalender abonnieren`, `WhatsApp-Text`, `Filter-Link kopieren`) kompakt **direkt zwischen Hinweisbox und Filter** gebündelt (mobil normal umbrechend); neben der Überschrift bleibt nur der Verzeichnis-Link (*Anbieter & Konditionen* bzw. *Pro- & Trainer-Radar*).
  * Doppelten Kategoriefilter (`Nur Socials & Partys`) entfernt → **Single Source of Truth** ist der aktive Seitenfilter; stattdessen zeigt der Modal-Header eine ruhige 1-Zeilen-Kontextanzeige (*„Basis: Aktueller Seitenfilter (Ohne Kurse)“*).
  * Kompakte 1-Zeilen-Pills **`WE | 7 T. | 14 T. | 30 T.`** (EN: **`WE | 7d | 14d | 30d`**) mit dynamischem Event-Limit (`12 / 12 / 18 / 25`).
* **Umgesetzt (v2.1 – Favoriten-Integration, 21.12.2026):**
  * `feat/personal-watchlist` auf `main` gemergt (`localStorage`-Merkliste `wcs-saved-events-v1`, `?saved=id1,id2,...`-Share-Link, `WatchlistToolbar`).
  * **Quellen-Umschalter** im `WeekendDigestModal` (`Aktueller Filter` vs. `★ Favoriten (n)`, nur sichtbar wenn Favoriten gespeichert sind), neuer Zeitraum-Modus **`Alle`** (Standard bei Favoriten, Limit `40`), optionale 1-Zeilen-Einladung (*„Hey! Das sind meine vorgemerkten WCS-Termine – wer ist dabei? ✨“*) sowie Footer-Link direkt als `?saved=...`-Share-URL.
  * Zusätzlicher **`WhatsApp`**-Button direkt in der `WatchlistToolbar` (`App.tsx` & `PlannerPage.tsx`), Umami-Event `WhatsApp-Digest kopiert` um `source: 'filter' | 'watchlist'` ergänzt.
* **Datenqualität als Voraussetzung für den Digest *(28.12.2026)*:**
  * Der WhatsApp-Digest dient in der Praxis dazu, schnell und ohne Nachbearbeitung eine teilbare Übersicht für eine breite Community-WhatsApp-Gruppe (z. B. *nur Partys* oder *Partys & Workshops*) zu erstellen. Das funktioniert nur, wenn der Filter `party` zuverlässig **ausschließlich offen besuchbare Events** enthält.
  * **Festlegung:** In `kategorie = party` gehören nur Partys, Socials und Practice-Abende, zu denen externe Gäste / Nicht-Mitglieder regelmäßig ohne Mitgliedschaft oder gebuchten Kurs kommen können (kostenlos oder mit ausgewiesenem Einzeleintritt; Mitglieder dürfen frei oder ermäßigt rein). Nicht-öffentliche Kurs-Add-ons, Practice Lounges mit Sparten-/Monatsbeitrag und reine Mitglieder-Socials ohne Gäste-Einzeleintritt werden als **`sonstiges`** geführt (keine eigene Kategorie `practice`, solange das Volumen gering bleibt).
  * **Umgesetzt (28.12.2026, D1-Admin-API):** 6 Einträge von `party` auf `sonstiges` umgestellt (`kurs-hildesheim-bodscheller-uebung`, `kurs-bs-letsdance-practice-mo`, `kurs-bs-letsdance-practice-mi`, `dk-social-aarhus-wcs-aarhus-donnerstag`, `dk-social-kopenhagen-humanconnection-20270110`, `se-social-umea-wcs-socialtimme`); Regel in `prompts/sheet_rules.md` (§2 `kategorie`) ergänzt.
  * **Bekanntes UX-Detail (noch offen):** Rein wiederkehrende Events (`datum: ""`, `wiederholung`) sortiert die Event-Liste ans Ende, während `selectDigestEvents()` im WhatsApp-Modal jeden passenden Tag im Zeitfenster ausrollt (bei 14 T. / 30 T. ggf. 2–4× derselbe Eintrag).

---

## 1. UX- & Interaktions-Konzept

### Einstiegspunkt & UI-Verankerung (2 Varianten zur Entscheidung)

* **Variante A – Dezent / Progressive Disclosure (0 neue Menüpunkte):**
  * Button in der bestehenden Filter-/Aktionsleiste (Liste, Planer, Karte, Stadt-Landingpages wie `/events/hannover/`) neben *„Kalender abonnieren“*:
    * **DE:** `Wochenende für WhatsApp` (bzw. `Wochenende teilen`)
    * **EN:** `Copy weekend for WhatsApp`
  * Optional auf der Startseite (`/`) ein kleiner Icon-Link neben *„Alle Termine“*.
* **Variante B – Eye-Catching („Dieses Wochenende“-Spotlight):**
  * Dedizierte, ruhige aber kontraststarke Box direkt unter dem Hero auf `/` und den Stadt-Landingpages (`/events/hannover/`, `/events/berlin/`):
    * Grüner Live-Punkt (`●`), Titel (z. B. *„Dieses Wochenende in Hannover & Region“*), Badge (*„3 Socials · 1 Workshop“*).
    * 2–3 kompakte Terminzeilen (Tag, Uhrzeit, Titel, Ort).
    * Rechts ein smaragdgrüner WhatsApp-CTA-Button (**„Für WhatsApp-Gruppe kopieren“**).
    * **Kontext-Anpassung:** Do–Sa = *„Dieses Wochenende“*, Mo–Mi = automatisch *„Kommendes Wochenende“* (oder *„Nächste 7 Tage“*), damit die Box nie leer läuft.

> **Wichtig:** In beiden Varianten kein sofortiges „Blind-Kopieren“, sondern ein kompaktes **Vorschau-Modal** (analog zu `BpmModal.tsx`). Wer in einer WhatsApp-Gruppe mit 150+ Mitgliedern postet, möchte den Text vorher kurz sehen.

### Aufbau des Vorschau-Modals (`WeekendDigestModal.tsx`)

1. **Zeitraum-Toggle:**
   * `Dieses Wochenende` (Standard: Fr–So bzw. ab heute, falls schon Fr/Sa/So)
   * `Nächste 7 Tage` (praktisch unter der Woche für regelmäßige Kurse/Socials)
2. **Optionale Schalter:**
   * `[ ] Nur Socials & Partys` (Standard: richtet sich nach dem aktuell gesetzten Filter; 1-Klick-Fokus auf Partys)
   * `[ ] Einzel-Links je Event` (Standard: **aus** – siehe WhatsApp-Regel unten)
3. **Editierbare Text-Vorschau (`<textarea>`):**
   * Nutzer:innen können bei Bedarf einen persönlichen Satz ergänzen (z. B. *„Ich bin Samstag in Hannover dabei!“*).
4. **Primär-Aktionen:**
   * **„Text kopieren“** (`navigator.clipboard.writeText` + sofortiges Feedback *„Kopiert ✓“*)
   * **„Direkt teilen“** (nur sichtbar, wenn `navigator.share` unterstützt wird → öffnet mobiles Teilen-Menü für WhatsApp)
5. **Leerer Zustand (Edge Case):**
   * Bei 0 Terminen im aktuellen Filter zeigt das Modal zwei 1-Klick-Alternativen: *„Auf nächste 7 Tage erweitern“* oder *„Umkreis vergrößern“*.

---

## 2. WhatsApp-Formatierung (Praxis-Design)

### Entscheidende WhatsApp-Regel: Link-Preview-Hygiene

WhatsApp erzeugt automatisch eine große Vorschau-Karte für den **ersten Link** in einer Nachricht.

* Wenn jedes Event einen eigenen Link bekommt, zeigt WhatsApp eine zufällige Event-Vorschau statt der Übersicht – und die Nachricht wird extrem lang.
* **Deshalb als Standard:** Nur **ein einziger Link ganz am Ende** – entweder zur passenden **Stadt-Landingpage** (`getCityLandingPath()`) oder zur aktuell gefilterten Event-Übersicht. Das hält die Nachricht kompakt und liefert eine saubere OG-Vorschau unserer Plattform.

### Beispiel-Output: `wcs-hannover.de` (DE)

```text
🕺 *WCS Wochenende – Hannover & Region* (Fr 25.12. – So 27.12.)

*Freitag, 25.12.*
• 20:00 · *WCS Social Night* – Hannover (SPOKUSA) · Abendkasse

*Samstag, 26.12.*
• 14:00 · *Winter Workshop & Party* – Braunschweig · Pro-Workshop
• 20:30 · *West Coast Swing Party* – Garbsen (Kressler)

*Sonntag, 27.12.*
• 15:00 · *WCS Tanz-Tee & Practice* – Hannover

📍 Alle Details, Karte & Kalender-Export:
https://www.wcs-hannover.de/events/hannover/
```

### Beispiel-Output: `sugarpush.dance` (EN)

```text
🕺 *WCS Weekend – Berlin & Area* (Fri Dec 25 – Sun Dec 27)

*Friday, Dec 25*
• 20:00 · *Friday WCS Social* – Berlin · Door tickets

*Saturday, Dec 26*
• 19:30 · *Pre-Party Taster & Social* – Berlin

📍 Full details, map & calendar export:
https://sugarpush.dance/events/berlin/
```

---

## 3. Daten- & Zeitfenster-Logik (Edge Cases)

1. **Dynamisches Wochenend-Fenster (`resolveWeekendWindow`):**
   * **Montag bis Donnerstag:** Nächster **Freitag 00:00** bis **Sonntag 23:59** (lokale Zeit).
   * **Freitag bis Sonntag:** **Heute 00:00** bis **Sonntag 23:59** (damit am Samstag keine abgelaufenen Freitags-Partys mehr im Digest landen).
2. **Mehrtägige Events (Workshops / WSDC-Festivals):**
   * Ein Festival von Freitag bis Sonntag erscheint **nur einmal** am ersten relevanten Tag mit dem kompakten Zusatz `(Fr–So)` statt dreimal hintereinander.
3. **Wiederkehrende Termine (`wiederholung`):**
   * Nutzt direkt die im Frontend bereits aufgelösten Event-Instanzen für den Zielzeitraum (`eventOccursOnDate` / `getEventDatesInMonth`), sodass feste wöchentliche/monatliche Reihen sauber mit konkretem Datum erscheinen.
4. **Kürzung & Lesbarkeit:**
   * Maximal **12 Events** im Digest (sortiert nach Datum, Startzeit, Entfernung).
   * Bei mehr Treffern folgt am Ende eine ruhige Zeile: *„… und 5 weitere Termine im Kalender.“*
5. **Kompakte Zusatz-Infos (nur wenn vorhanden):**
   * Maximal ein kurzes Tag am Zeilenende (z. B. `WSDC`, `Pro`, `Ausverkauft` / `Sold out`, `Abendkasse`). Keine langen Beschreibungen, keine Adress-Blöcke.

---

## 4. Technische Architektur

### Neue Dateien

1. **`src/lib/weekendDigest.ts`** (reine, testbare TypeScript-Logik ohne Preact-Abhängigkeit)
   * `resolveWeekendWindow(now: Date, mode: 'weekend' | 'next7days'): { startIso: string; endIso: string }`
   * `selectDigestEvents(events: EventItem[], window, options: { maxItems?: number; partiesOnly?: boolean }): DigestGroup[]`
   * `buildDigestFooterUrl(brand: BrandConfig, locale: Locale, filterState): string` *(nutzt `getCityLandingPath()` als Favorit, sonst gefilterte `/events/`-URL)*
   * `formatWhatsAppDigest(groups: DigestGroup[], meta): string`
2. **`src/lib/weekendDigest.test.ts`** (Vitest Unit-Tests)
   * Alle Wochentage (Mo, Do, Fr, Sa, So) für `resolveWeekendWindow`.
   * Mehrtägige Events (keine Duplikate).
   * Kürzung bei > 12 Events.
   * DE- & EN-Formatierung sowie Brand-URLs (`wcs-hannover.de` vs. `sugarpush.dance`).
3. **`src/components/WeekendDigestModal.tsx`** (Preact + Tailwind v4)
   * Schlankes Modal analog zu `BpmModal.tsx` (Escape-Key, Backdrop-Click, mobile-freundlich).
   * Zeitraum-Toggle, optionaler Party-Filter, editierbare Vorschau, Copy-Button und `navigator.share`-Button.

### Minimale Anpassungen an bestehenden Dateien

* **Filter-/Aktionsleiste** (z. B. `EventsFilterBar.tsx` / Listen- & Kartenansicht): Button zum Öffnen von `WeekendDigestModal`, Übergabe der aktuell gefilterten Events und des aktiven Filter-Kontexts.
* **Analytics (`src/lib/analytics.ts`):**
  ```ts
  trackUmamiEvent('WhatsApp-Digest kopiert', { brand: ACTIVE_BRAND.id, mode, count, method: 'clipboard' | 'share' })
  ```

---

## 5. Umsetzungsplan (ca. 3–4 Stunden)

| Schritt | Aufgabe | Ergebnis |
| :--- | :--- | :--- |
| **1. Domänenlogik** | `src/lib/weekendDigest.ts` schreiben (Zeitfenster, Gruppierung, Formatierung DE/EN, Landingpage-Link) | Komplette Logik isoliert & typisiert |
| **2. Unit-Tests** | `src/lib/weekendDigest.test.ts` ergänzen & `npm test` ausführen | Datums- & Format-Edge-Cases abgesichert |
| **3. Modal-UI** | `src/components/WeekendDigestModal.tsx` bauen (Vorschau, Toggle, Copy & Mobile-Share) | Barrierefreie Komponente |
| **4. Integration** | Button in Filter-/Planer-Leiste (+ ggf. Spotlight-Box) einbinden + Umami-Event anhängen | Feature in beiden Brands live nutzbar |
| **5. Praxistest** | `npm run test:all` + Test-Post in der Hannover-WhatsApp-Gruppe am kommenden Donnerstag | Reales Community-Feedback |
