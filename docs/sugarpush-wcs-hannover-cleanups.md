# Sugar Push – WCS-Hannover-Cleanups

Bestandsaufnahme aller Hannover-spezifischen Strings, Defaults, Exporte und Altlasten, die bei **Sugar Push** (`sugarpush.dance`, `VITE_BRAND=sugarpush`) aktuell noch auftauchen oder im Code aktiv sind.

*Stand: 22.12.2026 (nach Commit `148d492` – brand-aware Kalender-Abo-Feeds).*
*Prüfbasis: Quellcode (`src/`, `vite.config.ts`) sowie gebautes `dist-sugarpush/`.*

---

## 1. Direkt sichtbare UI-, Download- & Teilen-Leaks

- [ ] **Event-Karte (`src/components/EventMap.tsx`)**
  - Zeilen 616–628 & 697–709: Schnell-Zoom-Buttons heißen in Normalansicht und Vollbild fest **`Hannover`** und **`Region`**.
  - Zeilen 131–134 (`src/lib/i18n.ts` Z. 807 & 1348): Marker-Popup nutzt `map.popupFromHannover` (**`ca. {km} ab Hannover`** / **`approx. {km} from Hannover`**).
  - Zeilen 165, 224 & 253: Standard-Kartenmitte und Distanz-Fallback nutzen `HANNOVER_COORDS`.
- [ ] **Einzel-Event `.ics`-Export (`src/lib/calendar.ts`)**
  - Zeilen 160–163: Fest auf Hannover codiert: `PRODID:-//WCS Hannover & Region//Veranstaltungskalender//DE` und `UID:...@wcs-hannover.de`.
  - *Hinweis:* Die Kalender-Abo-Feeds (`src/lib/calendarFeeds.ts`) sind seit `148d492` bereits brand-aware; der Einzelexport fehlt noch.
- [ ] **Merklisten-Teilen & Multi-Event `.ics`-Export (`src/components/WatchlistToolbar.tsx`)**
  - Zeile 133: Web-Share-Titel `'Mein WCS-Jahr – Merkliste (wcs-hannover.de)'`.
  - Zeilen 170–171: `calendarName` ist fest `'Geteilte WCS-Merkliste (wcs-hannover.de)'` bzw. `'Mein WCS-Jahr (wcs-hannover.de)'`.
- [x] **BPM-Seite (`/bpm/`, `/de/bpm/`) (`src/pages/BpmPage.tsx` & `src/lib/i18n.ts`) – *Playlist vorerst OK***
  - `src/pages/BpmPage.tsx` Z. 125–141: Zeigt trotz `features.spotifyPlaylist: false` die Karte zur Hannover-Spotify-Playlist (`2zIRu8PJjS73QEYPZwy9LO`). **Entscheidung (22.12.2026):** Die Playlist selbst ist erstmal so in Ordnung und muss nicht geändert werden (nur prüfen, ob der Beschreibungstext in `src/lib/i18n.ts` Z. 847 & 1388 ggf. später noch neutralisiert wird).
  - `src/lib/i18n.ts` Z. 847 & 1388: `bpm.card.musicDesc` lautet *„Direkt aktuelle West-Coast-Swing-Songs aus Hannover anhören …“* / *„… curated by the Hannover community …“*.
- [ ] **Event-Meldeformular (`src/components/SubmitEventModal.tsx`)**
  - Zeilen 113, 581, 717 & 931: Standard-Stadt im State ist `'hannover'` (auch beim Toggle von „Sonstige Stadt“ und als Fallback-Label `'Hannover'`).
  - Zeile 2055 (`src/lib/i18n.ts` Z. 998): Placeholder `submit.evTitleLinkPlaceholder` lautet `'z. B. Sommer-Party in Hannover'`.
- [ ] **Netzwerk-Seite (`/network/`, `/de/netzwerk/`) (`src/lib/network.ts` & `src/lib/i18n.ts`)**
  - `src/lib/network.ts` Z. 36–63, 101–110 & 135–140: Wird für Sugar Push mitgebaut und enthält Rubrik *„Swing & Tanzszene in Hannover & Region“*, *„Hannover & Region“* sowie den Eintrag *„Swing Hannover“*.
  - `src/lib/i18n.ts` Z. 1100–1105 & 1642–1647: Einleitungs- und CTA-Texte referenzieren Hannover.
  - *Prüfen:* Soll `/network/` für Sugar Push komplett entfernt oder internationalisiert werden?
- [ ] **Filter- & Planer-Defaults (`src/lib/plannerFilter.ts` & `src/components/EventsFilterBar.tsx`)**
  - `src/lib/plannerFilter.ts` Z. 82 & 196–217: `homeCity` defaultet auf `'hannover'`; `Hannover` wird im Regional-Filter immer zuerst einsortiert.
  - `src/components/EventsFilterBar.tsx` Z. 727 & 754: `aria-label="Umkreis ab Hannover"`, `'Nur Hannover (0 km)'`, `` `Bis ${formatRadiusKm(km)} ab Hannover` `` (ggf. prüfen, ob die Komponente noch auf Sugar Push gerendert wird).
- [ ] **CSV-Export (`src/lib/csv.ts`)**
  - Zeile 67: Dateiname ist fest `'wcs-hannover-veranstaltungen.csv'` (im Admin-UI auch auf `sugarpush.dance`).

---

## 2. HTML-, SEO-, Meta- & `<noscript>`-Leaks in `dist-sugarpush/` *(bereinigt 22.12.2026 in `vite.config.ts`)*

Die Brand-Ersetzung in `vite.config.ts` (Z. 621–642) sowie `buildStaticRegionalHtmlSnapshot` wurden für Sugar Push vervollständigt:

- [x] **Startseiten** (`dist-sugarpush/index.html` & `dist-sugarpush/de/index.html`, Quelle: `vite.config.ts`)
  - `<noscript>` liefert für Sugar Push jetzt internationale Überschriften/Claims, lokalisierte Sugar-Push-Links (`/planner/`, `/de/planer/`, etc. ohne `/network/`) und WSDC-/Pro-Events statt Hannover-Lokalkursen. Verbleibend nur bewusste Referenzen (`sameAs`, Impressumsadresse, reales Pro-Event in Hannover).
- [x] **`dist-sugarpush/de/karte/index.html`** – **0 Treffer** (Title, Meta/OG/Twitter-Descriptions, `og:image:alt`, JSON-LD und `<noscript>` bereinigt; Links auf `/de/` korrigiert).
- [x] **`dist-sugarpush/de/kalender/index.html`** – **0 Treffer** (Meta/OG/Twitter-Descriptions, `og:image:alt` und JSON-LD bereinigt).
- [x] **`dist-sugarpush/de/planer/index.html`** – **0 Treffer** (Meta/OG/Twitter-Descriptions, `og:image:alt` und JSON-LD bereinigt).
- [x] **`dist-sugarpush/calendar/index.html`, `dist-sugarpush/map/index.html`, `dist-sugarpush/planner/index.html`** – **0 Treffer** (`<meta name="description">` auf `for Europe & beyond:` umgestellt).
- [x] **`dist-sugarpush/network/index.html` & `dist-sugarpush/de/netzwerk/index.html`** – Meta/OG/Twitter-Descriptions, `og:image:alt`, JSON-LD und Einleitungstext bereinigt. *(Der `<noscript>`-Eintrag „Swing Hannover“ hängt an der offenen Entscheidung zu `src/lib/network.ts` in Abschnitt 1.)*
- [ ] **`dist-sugarpush/admin/index.html` (`src/pages/AdminPage.tsx` Z. 193)**
  - `<title>`: `Admin & Freigabe (Intern) | Sugar Push / WCS Hannover` (intern, ggf. bewusst so).

---

## 3. Event-Detailseiten, Config & Fallbacks

- [ ] **Event-Detail-Template (`src/lib/eventPageTemplate.ts`)**
  - Zeilen 681 & 754: `communityBody` (DE/EN) fragt *„Joining from the Hannover area?“* / *„Aus der Region Hannover dabei?“*.
  - Zeile 887: Fallback-Meta-Description (DE) für Non-WSDC/Non-Pro-Events endet auf *„… für Hannover & Region.“*.
- [x] **Brand-Config Sugar Push (`src/brands/sugarpush/config.ts`) – *vorerst OK***
  - Zeilen 17–19: `spotifyPlaylistId` und `spotifyPlaylistUrl` enthalten noch die Hannover-Playlist (`2zIRu8PJjS73QEYPZwy9LO`), obwohl `features.spotifyPlaylist: false` ist. **Entscheidung (22.12.2026):** Die Playlist ist erstmal so in Ordnung und muss nicht geändert werden.
- [ ] **TeaserVideoModal Fallbacks (`src/components/TeaserVideoModal.tsx`)**
  - Zeilen 104–105, 263–264, 295–296, 400–401 & 438–439: Fallback-Titel und `aria-label`s lauten auf *„West Coast Swing Hannover …“*.
- [ ] **Daten-/Formular-Defaults**
  - `src/lib/forms.ts` Z. 278–279 & `src/lib/events.ts` Z. 438: `'hannover'` / `'Hannover'` als Fallback für `region` / `regionLabel`.
- [ ] **`src/lib/i18n.ts` (aktuell ggf. ungenutzt oder nur Hannover)**
  - `home.heroBadge` (Z. 858, 1399), `home.heroTitle` (Z. 859, 1400), `home.heroLead` (Z. 861, 1402)
  - `song.spotifyTitle` (Z. 903, 1444)
  - `bpm.card.orgsEyebrow` (Z. 1393: `Local Scene (Hannover)`), `bpm.card.orgsDesc` (Z. 855, 1396)
  - EN-Rechtshinweis (Z. 1474): *„… the German version on wcs-hannover.de is legally binding.“*

---

## 4. Bewusst / kein Bug (nicht entfernen)

* **Impressum:** `30659 Hannover` (Anschrift des Betreibers).
* **Spotify-Playlist (`2zIRu8PJjS73QEYPZwy9LO`):** **Entscheidung (22.12.2026):** Die Playlist bleibt vorerst so, wie sie ist, und muss nicht geändert werden.
* **Footer-Cross-Link:** `Built in Hannover · Local scene: wcs-hannover.de ↗` (`src/components/Footer.tsx` Z. 135–142) sowie `sameAs: ['https://www.wcs-hannover.de/']` im JSON-LD (`vite.config.ts` Z. 610).
* **Echte Event-Daten:** Erwähnungen von Hannover in den WSDC-/Event-Listen (z. B. `dist-sugarpush/wsdc/index.html`) stammen aus dem Datensatz.
* **Admin-Report-Mails / Sync / Stats:** `src/lib/reportMail.ts`, `src/lib/diff.ts`, `src/lib/stats.ts` und `src/pages/AdminPage.tsx` sind intern und referenzieren teils `WCS Hannover` / `donkuleone/wcshannover`.

---

## 5. Empfohlener Abschluss-Check nach der Bereinigung

- `tests/sugarpush-smoke.spec.ts` um entsprechende Negativ-Prüfungen auf `dist-sugarpush/` (u. a. Meta-Descriptions, `<noscript>`, `.ics`-Export, Event-Karte) erweitern.
- `npm run test:all` inkl. `npm run build:sugarpush` ausführen.
