# Sugar Push – WCS-Hannover-Cleanups

Bestandsaufnahme aller Hannover-spezifischen Strings, Defaults, Exporte und Altlasten, die bei **Sugar Push** (`sugarpush.dance`, `VITE_BRAND=sugarpush`) aktuell noch auftauchen oder im Code aktiv sind.

*Stand: 22.12.2026 (nach Commit `148d492` – brand-aware Kalender-Abo-Feeds).*
*Prüfbasis: Quellcode (`src/`, `vite.config.ts`) sowie gebautes `dist-sugarpush/`.*

---

## 1. Direkt sichtbare UI-, Download- & Teilen-Leaks

- [x] **Event-Karte (`src/components/EventMap.tsx`)** *(bereinigt 22.12.2026; `minZoom`/`fitBounds` vereinheitlicht 26.12.2026)*
  - Sugar Push startet jetzt auf Europa (`[50.5, 10.5]`, Zoom `4`), zeigt in Normal- und Vollbildansicht **`Europa / Europe`** und **`Welt / World`** statt `Hannover` / `Region` und blendet `ca. {km} ab Hannover` im Marker-Popup aus.
  - `minZoom` (`1` auf breiten Karten, `0` auf schmalen `< 520 px` Karten), `worldCopyJump: true` und das Einpassen aller aktiven Filter-Bubbles (`fitBounds` inkl. Vollbild-Wechsel) sind jetzt für **beide Brands** (`wcs-hannover.de` & `sugarpush.dance`) identisch vereinheitlicht.
- [x] **Einzel-Event `.ics`-Export (`src/lib/calendar.ts`)** *(bereinigt 22.12.2026)*
  - `PRODID` und `UID`-Domain sind jetzt brand-aware (`-//Sugar Push//West Coast Swing Event Calendar//EN` & `@sugarpush.dance` vs. `@wcs-hannover.de`).
- [x] **Merklisten-Teilen & Multi-Event `.ics`-Export (`src/components/WatchlistToolbar.tsx`)** *(bereinigt 22.12.2026)*
  - Web-Share-Titel/Text und `calendarName` sind jetzt brand- und sprachabhängig (`ACTIVE_BRAND.domain`, DE/EN).
- [x] **BPM-Seite (`/bpm/`, `/de/bpm/`) (`src/pages/BpmPage.tsx` & `src/lib/i18n.ts`)** *(bereinigt 22.12.2026)*
  - `src/pages/BpmPage.tsx` Z. 125–141: Die Spotify-Playlist (`2zIRu8PJjS73QEYPZwy9LO`) bleibt vorerst unverändert (**Entscheidung 22.12.2026**).
  - `src/lib/i18n.ts` Z. 847 & 1388: `bpm.card.musicDesc` (DE/EN) wurde neutralisiert (ohne „aus Hannover“ / „Hannover community“).
- [x] **Event-Meldeformular (`src/components/SubmitEventModal.tsx`)** *(bereinigt 22.12.2026)*
  - Standard-Stadt, Rückwechsel aus „Sonstige Stadt“ und Fallback-Label nutzen jetzt `DEFAULT_SUBMIT_CITY` / `DEFAULT_SUBMIT_CITY_LABEL` (`berlin`/`Berlin` für Sugar Push, `hannover`/`Hannover` für Hannover).
  - Placeholder für Link-Meldungen zeigt auf Sugar Push `e.g. Summer Social in Berlin` / `z. B. Sommer-Party in Berlin`.
- [x] **Netzwerk-Seite (`/network/`, `/de/netzwerk/`)** *(entfernt 22.12.2026)*
  - Für Sugar Push komplett aus Build (`vite.config.ts`), Footer-Links (`src/lib/config.ts`, `src/lib/eventPageTemplate.ts`, `<noscript>`-Footer) und `sitemap.xml` (`src/lib/seo.ts`) entfernt; `tests/sugarpush-smoke.spec.ts` prüft jetzt auf Abwesenheit.
- [x] **Filter- & Planer-Defaults (`src/lib/plannerFilter.ts` & `src/components/EventsFilterBar.tsx`)** *(bereinigt 22.12.2026)*
  - `DEFAULT_PLANNER_FILTER.homeCity` nutzt auf Sugar Push jetzt `'berlin'` (statt `'hannover'`); `getPlannerHomeCityOptions()` sortiert auf Sugar Push rein alphabetisch.
  - `EventsFilterBar.tsx`: `aria-label` und Radius-Labels sind für Sugar Push neutralisiert.
- [x] **CSV-Export (`src/lib/csv.ts`)** *(bereinigt 22.12.2026)*
  - Dateiname lautet jetzt neutral `'wcs-events.csv'`.

---

## 2. HTML-, SEO-, Meta- & `<noscript>`-Leaks in `dist-sugarpush/` *(bereinigt 22.12.2026 in `vite.config.ts`)*

Die Brand-Ersetzung in `vite.config.ts` (Z. 621–642) sowie `buildStaticRegionalHtmlSnapshot` wurden für Sugar Push vervollständigt:

- [x] **Startseiten** (`dist-sugarpush/index.html` & `dist-sugarpush/de/index.html`, Quelle: `vite.config.ts`)
  - `<noscript>` liefert für Sugar Push jetzt internationale Überschriften/Claims, lokalisierte Sugar-Push-Links (`/planner/`, `/de/planer/`, etc. ohne `/network/`) und WSDC-/Pro-Events statt Hannover-Lokalkursen. Verbleibend nur bewusste Referenzen (`sameAs`, Impressumsadresse, reales Pro-Event in Hannover).
- [x] **`dist-sugarpush/de/karte/index.html`** – **0 Treffer** (Title, Meta/OG/Twitter-Descriptions, `og:image:alt`, JSON-LD und `<noscript>` bereinigt; Links auf `/de/` korrigiert).
- [x] **`dist-sugarpush/de/kalender/index.html`** – **0 Treffer** (Meta/OG/Twitter-Descriptions, `og:image:alt` und JSON-LD bereinigt).
- [x] **`dist-sugarpush/de/planer/index.html`** – **0 Treffer** (Meta/OG/Twitter-Descriptions, `og:image:alt` und JSON-LD bereinigt).
- [x] **`dist-sugarpush/calendar/index.html`, `dist-sugarpush/map/index.html`, `dist-sugarpush/planner/index.html`** – **0 Treffer** (`<meta name="description">` auf `for Europe & beyond:` umgestellt).
- [x] **`dist-sugarpush/network/index.html` & `dist-sugarpush/de/netzwerk/index.html`** – Für Sugar Push inzwischen vollständig entfernt (siehe Abschnitt 1).
- [x] **`dist-sugarpush/admin/index.html` (`src/pages/AdminPage.tsx` Z. 193)** *(bereinigt 22.12.2026)*
  - `document.title` ist auf Sugar Push jetzt `'Admin & Freigabe (Intern) | Sugar Push'` (Hannover behält `'Admin & Freigabe (Intern) | Sugar Push / WCS Hannover'`).

---

## 3. Event-Detailseiten, Config & Fallbacks

- [x] **Event-Detail-Template (`src/lib/eventPageTemplate.ts`)** *(bereinigt 22.12.2026)*
  - `communityBody` (DE/EN) und die Fallback-Meta-Description (DE) für Non-WSDC/Non-Pro-Events sind jetzt brand-aware (für Sugar Push neutral ohne „Hannover & Region“).
- [x] **Brand-Config Sugar Push (`src/brands/sugarpush/config.ts`) – *vorerst OK***
  - Zeilen 17–19: `spotifyPlaylistId` und `spotifyPlaylistUrl` enthalten noch die Hannover-Playlist (`2zIRu8PJjS73QEYPZwy9LO`), obwohl `features.spotifyPlaylist: false` ist. **Entscheidung (22.12.2026):** Die Playlist ist erstmal so in Ordnung und muss nicht geändert werden.
- [x] **TeaserVideoModal Fallbacks (`src/components/TeaserVideoModal.tsx`)** *(bereinigt 22.12.2026)*
  - Fallback-Titel, `alt`-Texte und Überschriften nutzen jetzt `ACTIVE_BRAND.title` statt festem *„West Coast Swing Hannover …“*.
- [x] **Daten-/Formular-Defaults** *(bereinigt 22.12.2026)*
  - `src/lib/forms.ts` & `src/lib/events.ts`: Fallbacks nutzen auf Sugar Push jetzt `'sonstige'` / `''` statt `'hannover'` / `'Hannover'`.
- [x] **`src/lib/i18n.ts`** *(bereinigt 22.12.2026)*
  - `song.spotifyTitle` (DE/EN) und `imprint.legalNoticeEn` neutralisiert (ohne `WCS Hannover` / `wcs-hannover.de`).
  - Die übrigen ungenutzten Keys (`home.heroBadge`, `home.heroTitle`, `home.heroLead`, `bpm.card.orgsEyebrow`, `bpm.card.orgsDesc`) werden auf Sugar Push nicht gerendert und bleiben für `wcs-hannover.de` erhalten.

---

## 4. Bewusst / kein Bug (nicht entfernen)

* **Impressum:** `30659 Hannover` (Anschrift des Betreibers).
* **Spotify-Playlist (`2zIRu8PJjS73QEYPZwy9LO`):** **Entscheidung (22.12.2026):** Die Playlist bleibt vorerst so, wie sie ist, und muss nicht geändert werden.
* **Footer-Cross-Link:** `Built in Hannover · Local scene: wcs-hannover.de ↗` (`src/components/Footer.tsx` Z. 135–142) sowie `sameAs: ['https://www.wcs-hannover.de/']` im JSON-LD (`vite.config.ts` Z. 610).
* **Echte Event-Daten:** Erwähnungen von Hannover in den WSDC-/Event-Listen (z. B. `dist-sugarpush/wsdc/index.html`) stammen aus dem Datensatz.
* **Admin-Report-Mails / Sync / Stats:** `src/lib/reportMail.ts`, `src/lib/diff.ts`, `src/lib/stats.ts` und `src/pages/AdminPage.tsx` sind intern und referenzieren teils `WCS Hannover` / `donkuleone/wcshannover`.

---

## 5. Abschluss-Check *(umgesetzt 22.12.2026)*

- [x] `tests/sugarpush-smoke.spec.ts` um Negativ-Prüfungen auf `dist-sugarpush/` (Sitemap ohne `/network/`, Meta/`<noscript>` ohne Hannover-Leaks auf Unterseiten & Startseiten) erweitert.
- [x] Vitest + beide Builds (`dist-sugarpush` & `dist`) ausgeführt.
