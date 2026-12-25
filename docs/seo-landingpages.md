# SEO-Konzept: Statische Stadt- & Länder-Landingpages (Split-Indexing)

Dieses Dokument beschreibt das schlanke, datenbasierte Landingpage-Konzept für **`https://www.wcs-hannover.de/`** und **`https://sugarpush.dance/`**.

## Ziele

1. **Dauerhafte Longtail-Einstiegsseiten** für orts- und länderbezogene Suchanfragen (z. B. *„West Coast Swing Hamburg“*, *„WCS Berlin“*, *„WSDC events Germany“*, *„WCS festivals France“*).
2. **Kein Link-Rauschen:** Liste, Filter und Suche bleiben das primäre Werkzeug für Benutzer. Die Hauptnavigation und die Startseite werden **nicht** erweitert.
3. **Keine Orphan Pages:** Jede generierte Landingpage ist über genau zwei ruhige interne Stellen erreichbar.
4. **Strikte Split-Indexing-Trennung:** Keine Domain konkurriert mit der anderen um dieselbe Stadt oder dasselbe Land.

## Zuständigkeit pro Brand

### `https://www.wcs-hannover.de/` (regional `≤ 175 km`)

* **Städte-Landingpages:** Nur regionale Non-WSDC-Städte (`≤ 175 km`), mindestens **5** aktive Events, gedeckelt auf die **Top 15** (z. B. `/events/hamburg/`, `/events/bielefeld/`, `/events/bremen/`, `/events/hannover/`, `/events/muenster/`, `/events/braunschweig/`, `/events/garbsen/`, `/events/guetersloh/`, `/events/hildesheim/`, `/events/neustadt/`, `/events/gehrden/` + englische Pendants unter `/en/events/<stadt>/`).
* **WSDC-Länderseiten:** **Keine** auf `wcs-hannover.de`.

### `https://sugarpush.dance/` (überregional `> 175 km` & WSDC weltweit)

* **WSDC-Länderseiten:** Alle Länder mit mindestens **4** aktiven WSDC-Events (EN-Root `/wsdc/<en-slug>/`, DE `/de/wsdc/<de-slug>/`, `x-default` = EN).
* **Überregionale Städte-Landingpages:** Nur nicht-regionale Städte (`> 175 km` oder WSDC), mindestens **7** aktive Events, gedeckelt auf die **Top 10** (EN-Root `/events/<stadt>/`, DE `/de/events/<stadt>/`, `x-default` = EN).
* **Regionale Hannover-Städte (`≤ 175 km`):** **Keine** auf `sugarpush.dance`.
* **Kein `/en/`-Pfad** in `dist-sugarpush/sitemap.xml`, keine `wcs-hannover.de`-URLs, keine `/veranstalter/`-Links.

## Interne Verlinkung (minimal)

* **Header / Hauptnavigation:** 0 neue Links.
* **Startseite / interaktive Filter:** Unverändert.
* **Unterhalb der Event-Liste auf `/events/` & `/wsdc/` (statischer HTML-Snapshot):** Eine kompakte Zeile mit Chips (*„Nach Stadt:“* bzw. *„WSDC nach Land:“*).
* **Event-Detailseiten (`/events/<slug>/`):** Genau **1** dezenter Link unter *„Weitere Termine“* (z. B. *„Alle Termine in Hamburg →“* bzw. *„Alle WSDC-Events in Frankreich →“*), sofern für die Stadt/das Land eine Landingpage existiert.

## Technische Umsetzung

* **Single Source of Truth:** `src/lib/landingPages.ts`
  * Auswahlregeln: `selectCityLandingPages()`, `selectWsdcCountryLandingPages()`
  * Pfad-Helfer: `getCityLandingPath()`, `getWsdcCountryLandingPath()`
  * HTML-Generator: `renderLandingPageHtml()` (inkl. `CollectionPage`, `BreadcrumbList`, `ItemList`, `canonical` und wechselseitigem `hreflang`)
* **Build-Integration:** `vite.config.ts` (`generateLandingPages()` + ruhige Linkzeile in den statischen `/events/`- und `/wsdc/`-Snapshots).
* **Sitemap-Integration:** `src/lib/seo.ts` (`buildSitemapXml()` nimmt pro Brand ausschließlich die eigenen Landingpages auf).
* **Slug-Sicherheit:** Event-Detailseiten beginnen immer mit `YYYY-MM-DD-`, `kurs-` oder `laufend-`; Stadt-Landingpages sind reine Orts-Slugs (z. B. `hamburg`, `berlin`), sodass es keine Pfadkollisionen gibt.
* **Filter-CTAs auf Landingpages:** Alle 4 Planer-Ansichten (`Liste`, `Timeline`, `Monatskalender`, `Event-Karte`) übernehmen den passenden Filter per Query-Parameter und tragen `rel="nofollow"`, um unnötiges Parameter-Crawling zu vermeiden.

## Umgesetzter Länderfilter

* **Echter Länderfilter (`country=<CC>`) im interaktiven Planer:** In `plannerFilter.ts` und `PlannerFilterBar.tsx` umgesetzt (nur sichtbar, sobald mehr als 1 Land im aktuellen Filter-Set vorhanden ist). WSDC-Länderseiten verlinken auf `?wsdc=all&reg=off&pro=off&country=<CC>` für alle 4 Ansichten (`Liste`, `Timeline`, `Monatskalender`, `Event-Karte`).
