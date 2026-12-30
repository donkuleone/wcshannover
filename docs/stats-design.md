# WCS Hannover – Datenstatistik (/stats/): Architektur, Design & Features

**Status: Live im Admin-Dashboard (`/admin/?tab=inventory` & `?tab=seeding`, Alias `?tab=stats`, beide Brands, Cloudflare Access)**  *•  Stand: 29.12.2026  •  Live-Dashboard:* [wcs-hannover.de/admin/?tab=inventory](https://www.wcs-hannover.de/admin/?tab=inventory) · [sugarpush.dance/admin/?tab=seeding](https://sugarpush.dance/admin/?tab=seeding)  *•  Repository:* [donkuleone/wcshannover](https://github.com/donkuleone/wcshannover)

## 1\. Ziel & Einordnung

Die interne Statistik-Seite unter `/stats/` ist das zentrale redaktionelle Steuerungs-Cockpit für die Datenbasis von West Coast Swing Hannover & Region. Sie ist bewusst nicht in der öffentlichen Navigation verlinkt, mit `noindex, nofollow` versehen und von der Sitemap ausgeschlossen. Ihr Zweck ist dreigeteilt: erstens liefert sie einen tagesaktuellen Bestandsüberblick nach Regionen, Ländern, Städten und Event-Typen; zweitens macht sie über den Europa-Seeding-Radar und [Actionable Seeding-Maßnahmen](https://docs.google.com/document/d/1t4A-DJrOl1UUs3FldeqX4O4wSNw26N80hBAjU0PLzN8/edit) konkrete Versorgungslücken sofort bearbeitbar; drittens macht die leichtgewichtige Zeitreihen-Historie Wachstum, Seeding-Erfolge und Datenqualität über Wochen und Monate hinweg messbar.

## 2\. Leitprinzipien & Architekturentscheidungen

Alle Entscheidungen für /stats/ folgen dem Grundsatz maximaler Wartbarkeit bei minimalem technischem Overhead. Die Seite läuft vollständig statisch auf GitHub Pages ohne eigene Backend-Datenbank, ohne externe Chart-Bibliotheken und ohne zusätzliche Runtime-Abfragen an Google Sheets.

**Goal – Statische Single Source of Truth:** Alle Live-Kennzahlen werden deterministisch im Browser aus public/data/events.json berechnet; historische Trends kommen aus der kompakten Zeitreihen-Datei public/data/stats-history.json.

**Goal – Zero-Dependency-Visualisierung:** Das Verlaufsdiagramm (StatsTimelineChart.tsx) ist eine schlanke Inline-SVG-Komponente ohne Chart.js oder Recharts – null Bundle-Ballast, volle Dark-Mode-Kontrolle und nahtlose Integration ins Soft-Navy/Pink-Design.

**Goal – Vorausschauende Datenerfassung (byCountry):** Jeder Tages-Snapshot speichert bereits heute eine kompakte Länder-Map (ISO-Code → \[total, socialsTotal\], ca. \+300 Bytes/Tag), sodass zukünftige Länder-Sparklines sofort auf lückenlose Verläufe zugreifen können.

**Non-Goal – Überladenes BI-Dashboard:** Bewusst kein Speichern ganzer events.json-Kopien (\~800 KB/Tag), kein separater Google-Sheet-History-Tab und vorerst keine 35 Länder-Sparklines im UI, solange die Historie noch jung ist.

**Architektur-Hinweis:** Da GitHub Pages nur den aktuellen dist/-Stand ausliefert, kann das Frontend nicht auf die Git-Historie von events.json zugreifen. Die Datei public/data/stats-history.json löst genau diese Lücke mit \~400–900 Bytes pro Tag (\~150–300 KB pro Jahr) und wird zugleich vom wöchentlichen E-Mail-Digest genutzt.

## 3\. Feature-Übersicht & Modul-Architektur

Die folgende Übersicht ordnet die Funktionsbausteine von /stats/ den jeweiligen Modulen, Skripten und Workflows im Repository zu. Alle Berechnungen sind durch Vitest-Unit-Tests abgesichert und im Playwright-Regressionstest verifiziert.

| Baustein | Datei / Modul | Funktionsumfang | Status |
| :---- | :---- | :---- | :---- |
| Kern-Aggregation & Seeding-Logik | src/lib/stats.ts | KPIs, 6-Kontinente-Aggregation (`continentCount`, `continents`), `computeEnrichmentSummary` inkl. `byContinent`-Qualitätsmatrix & `hygieneClean`, Kategorie-Breakdown, Länder-/Städte-Drilldown, Seeding-Hints, deterministische Maßnahmen-IDs (\<CC\>-SEED/CLUSTER/ORGS/CHECK), globaler Klartext-Report | Aktiv |
| Zeitreihen- & Delta-Logik | src/lib/statsHistory.ts | Tages-Snapshot-Aufbau inkl. byCountry, Tages-Upsert mit Change-Detection, Zeitraum-Filter (`7T`/`14T`/`30T`/`90T`/`Alle`), 7-Tage-Delta inkl. Fallback, `computeTimelineMomentumSummary` (Netto-Wachstum, Ø Tempo/Tag, Peak-Tag, stärkster Kategorie-/Kontinent-Treiber, tägliche Netto-Deltas) | Aktiv |
| Inline-SVG-Timeline | src/components/StatsTimelineChart.tsx | Greenfield **Wachstum & Dynamik**-Ansicht: 4 Momentum-Pulse-KPIs + 4 spezialisierte Zero-Dependency-SVG-Modi (`Wachstum & Wellen` Combo-Chart mit täglichen Netto-Delta-Balken + Bestandskurve, `Kategorie-Mix` Stacked Area `Absolut`/`Anteil %`, `Globalisierung` Stacked Area aller 6 Kontinente inkl. `Ohne Europa`-Zoom, `Globale Reichweite` Dual-Axis für Städte & Länder) | Aktiv |
| Dashboard-UI (`Bestand & Betrieb`: `?tab=inventory` & `?tab=seeding`, Alias `?tab=stats`) | `src/components/AdminStats.tsx` | Aufgeteilt in **Datenbestand** (Globaler Pulse-Banner inkl. 100-%-Kompositionsbalken & Kontinent-Filter-Pills, 5 eigenständige Kategorie-Karten, Kontinent × Kategorie Heatmap-Matrix, **Wachstum & Dynamik**-Timeline, 3-Zonen-Qualitäts-Cockpit: Basis-Hygiene- & 4-Sprachen-Ampel, priorisierte Anreicherungs-Hebel mit Kontinent-Schwerpunkten, Reifegrad-Matrix `Qualität nach Kontinent`) und **Seeding & Karte** (Crawler-Abdeckungskarte, EU-Seeding-Radar, Ländertabelle inkl. 90T-Δ, Sammel-Auswahl-Leiste mit Antigravity-Deep-Links); DE/EN via `ta()`, geschützt hinter Cloudflare Access; `/stats/` leitet per `301` weiter | Aktiv |
| Automatische Historisierung | scripts/sync-events.mjs & sync-events.yml | Schreibt bei jedem 4h-/Manuell-Sync den aktuellen Tages-Snapshot nach public/data/stats-history.json (max. 1 Eintrag pro Tag) | Aktiv |
| Git-Historien-Backfill | scripts/backfill-stats-history.mjs | Idempotentes Einmal-/Nachpflege-Skript: rekonstruiert vergangene Tages-Snapshots aus git log von public/data/events.json | Aktiv |
| Wochen-E-Mail-Digest | scripts/send-weekly-stats-report.mjs | Montags 07:00 UTC per Apps-Script-Webhook: Kompakt-Report inkl. Vorwochen-Delta (Δ 7T) und Schnellstart-IDs für Antigravity | Aktiv |

Durch die strikte Trennung in reine TypeScript-Logikmodule (src/lib/stats.ts und src/lib/statsHistory.ts) sowie dünne Präsentations- und CLI-Hüllen verwenden das Web-Dashboard, der Sync-Workflow und der wöchentliche E-Mail-Report exakt dieselben Kennzahlen-Definitionen – Abweichungen zwischen E-Mail und Live-Seite sind ausgeschlossen.

## 4\. Zeitreihen-Architektur (stats-history.json)

Die Historie folgt einem Daily-Rollup-Modell: Für jedes Datum (YYYY-MM-DD) existiert höchstens ein Snapshot. Laufen am selben Tag mehrere Syncs, wird der heutige Eintrag deterministisch überschrieben. Nur wenn sich der serialisierte Snapshot-Array tatsächlich ändert, wird die Datei neu geschrieben und vom GitHub-Actions-Workflow committet.

`{ "schemaVersion": 1, "updatedAt": "2026-12-18T13:47:00Z", "snapshots": [`  
  `{ "date": "2026-12-18", "totals": { "total": 531, "socialsTotal": 233, ... },`  
    `"scopes": { "regionalHannover": 156, "europe": 445, ... },`  
    `"coverage": { "countries": 31, "cities": 208, "euWithSocials": ..., "euNoSocials": ..., "euMissing": ... },`  
    `"quality": { "missingCoords": ..., "missingDescription": ..., "missingLinks": ... },`  
    `"byCountry": { "DE": [230, 88], "FR": [38, 22], "NL": [19, 14] } }`  
`] }`

Initialer Backfill-Stand (18.12.2026): Über scripts/backfill-stats-history.mjs wurden die ersten 5 verfügbaren Tage aus der Git-Historie von events.json rekonstruiert. Dabei wird das schnelle Wachstum durch die Europa-Social-Cluster unmittelbar sichtbar: von 162 aktiven Events (20 Socials, 18 Länder, 63 Städte) am 14.12.2026 auf 531 aktive Events (233 Socials, 31 Länder, 208 Städte) am 18.12.2026.

## 5\. UI-Verhalten: Delta-Badges & Zeitverlaufs-Chart

Die visuelle Integration auf /stats/ ist bewusst ruhig und funktional gehalten, sodass sie die bestehende Soft-Navy-Ästhetik ergänzt statt mit bunten Widgets zu überladen:

* Globaler Bestands-Explorer (Mockup B, seit 29.12.2026): Der oberste Block im Tab **Datenbestand** verzichtet bewusst auf die alte Hannover-Radius- (`≤ 175 km`) und DACH-Perspektive. Ein **Global Pulse Banner** zeigt den weltweiten Gesamtbestand (inkl. 7T-Delta-Badge), `Kontinente · Länder · Städte · % wiederkehrend`, einen **100-%-Kompositionsbalken** über die 6 überschneidungsfreien Hauptkategorien sowie klickbare **Kontinent-Filter-Pills**. Darunter stehen **5 eigenständige Kategorie-Karten** (`Kurse`, `Socials & Partys`, `WSDC-Festivals`, `Pro-Events`, `Workshops & Fest.`) und eine interaktive **Kontinent × Kategorie Heatmap-Matrix** (`Absolut` / `% je Kontinent`), deren Zeilen die 5 Karten live auf den jeweiligen Kontinent filtern und `0`-Zellen als globale Ausbau-Lücken hervorheben. Solange noch weniger als 7 Tage Historie vorliegen, greift beim 7T-Delta automatisch ein Fallback auf den ältesten verfügbaren Snapshot.  
* Farblogik mit Semantik: Wachstum bei Events, Städten und Socials wird in Emerald-Grün hervorgehoben; bei offenen EU-Seeding-Lücken ist dagegen ein Rückgang (negatives Delta) positiv und wird grün markiert.  
* Wachstum & Dynamik (Greenfield, seit 29.12.2026): Ersetzt den alten 5-Tab-Linienchart durch 4 Momentum-Pulse-KPIs (`Netto-Wachstum`, `Ø Tempo / Tag` inkl. Peak-Tag, `Stärkster Treiber` nach Kategorie & Kontinent, `Neue Reichweite`) sowie 4 spezialisierte Zero-Dependency-SVG-Ansichten: (1) **Wachstum & Wellen** (Combo-Chart: tägliche Netto-Delta-Balken + kumulative Bestandskurve), (2) **Kategorie-Mix** (gestapeltes Flächendiagramm über die 5 überschneidungsfreien Kategorien mit `Absolut` / `Anteil %`), (3) **Globalisierung** (gestapeltes Flächendiagramm über alle 6 Kontinente mit `Ohne Europa`-Zoom-Toggle gegen die EU-Skalierungsdominanz) und (4) **Globale Reichweite** (Dual-Axis für Städte links sowie Länder & Länder mit Socials rechts).  
* Qualitäts- & Anreicherungs-Cockpit (Greenfield, seit 29.12.2026; aktionsfähig seit 30.12.2026): Ersetzt die alte 15-Karten-Wand durch 3 signalstarke Zonen: (1) **Kompakter Basis-Hygiene- & 4-Sprachen-Ampel-Streifen** (`hygieneClean`-Grünstatus bei 0 harten Fehlern; `EN`/`DE`/`FR`/`PL` nach Ziel-Scope inkl. `source_lang`-Mix), (2) **Priorisierte Anreicherungs-Hebel** (6 Dimensionen automatisch aufsteigend nach niedrigster Quote sortiert, jeweils mit exakter Lückenzahl, klickbaren Kontinent-Schwerpunkt-Chips wie `NA · 120` oder `EU · 156` sowie direkten Aktions-Buttons `Offene ansehen` → gefilterter `Datenpflege`-Tab via `?missing=trainer|verified|course_fields|exact_coords` & `countries=...` bzw. `Pro-Profile öffnen`, `Prompt kopieren` und `In Antigravity öffnen ↗`) und (3) **Qualität nach Kontinent** (6-Zeilen-Reifegrad-Heatmap-Matrix für `Exakte Koords`, `Kursfelder`, `WSDC-Lineups`, `Pro-Lineups`, `Verifiziert`, synchron mit dem Kontinent-Filter oben).  
* Interaktion ohne Popover-Flackern: Beim Hovern oder Tippen auf einen Tag im SVG-Chart aktualisiert sich eine feste Detailzeile über der Kurve mit exaktem Datum, allen Serienwerten und dem Zeitraum-Delta – zuverlässig auf Desktop und Mobile.

## 6\. Bewusste Abgrenzung & nächster Ausbaupfad

Die aktuelle Ausbaustufe deckt den kompletten operativen Bedarf ab. Sobald 4 bis 8 Wochen Zeitreihen-Daten in stats-history.json gesammelt wurden, lassen sich folgende Erweiterungen ohne Schema-Bruch ergänzen:

1. Länder-Sparklines in der Ländertabelle: Da byCountry ab Tag 1 mitgeschrieben wird, können pro Land kleine Verlaufs-Indikatoren oder 30T-Deltas direkt in der Tabelle eingeblendet werden.  
2. Seeding-Wirkungsnachweis: Automatische Markierung von Weekly-Worker-Läufen (aus prompts/seeding\_cooldown.json) als dezente Marker im Zeitverlauf.  
3. Churn-Metrik (Neu vs. Abgelaufen): Optionales Mitschreiben der Sync-Zähler aus sync-events.mjs, um saisonale Schwankungen zwischen neuen und abgelaufenen Events zu erkennen.

*WCS Hannover & Region  •  Interne Architektur- & Feature-Dokumentation (/stats/)*  
