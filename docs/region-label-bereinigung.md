# Bereinigung: Hartcodierte Kilometerangaben (`region_label` & `distance_km`)

Living Doc zur Planung, Impact-Analyse und schrittweisen Umsetzung des Backlog-Eintrags **„Datenqualität: `region_label` in D1 / `events.json` von Hannover-km bereinigen“** ([`docs/backlog.md`](file:///home/antigravity/donkuleone/wcshannover/docs/backlog.md#L216-L218)).

*Stand der Analyse: 24.12.2026 (Branch `main`).*
*Verbindliche Invariante:* [`GEMINI.md`](file:///home/antigravity/donkuleone/wcshannover/GEMINI.md) §1 („Keine fest verdrahteten Hannover-Entfernungen“).

---

## 1. Ausgangslage & Ist-Analyse (`public/data/events.json`)

Historisch war `wcs-hannover.de` das einzige Portal. In der Spalte `regionLabel` (heute D1 `events.region_label`) wurde der Anzeigetext inklusive Luftlinie ab Hannover gespeichert (z. B. `'Stuttgart · ~400 km'`, `'Budapest (HU) · ~860 km'`). Seit dem Multi-Brand-Betrieb mit **`sugarpush.dance`** müssen Komponenten diesen String immer wieder mühsam per [`formatCityDisplayName()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L250-L257) oder Regex auseinandernehmen.

### Messwerte aus `public/data/events.json` (Stand 24.12.2026)

| Kennzahl | Wert | Anteil | Bewertung |
| :--- | ---: | ---: | :--- |
| Gesamtanzahl Events | **777** | 100 % | Basis |
| `regionLabel` enthält `km`-Angabe | **775** | 99,7 % | Altlast; nur 2 globale WSDC-Events ohne `km` (`stlouis`, `stpetersburg`) |
| `regionLabel` enthält `(XX)`-Länderkürzel | **476** | 61,3 % | Redundant zu `countryCode` |
| `countryCode` fehlt oder weicht von `(XX)` ab | **0** | 0 % | `countryCode` ist bereits vollständig & konsistent |
| `distanceKm` (numerisch) vorhanden | **776** | 99,9 % | Deckt sich 1:1 mit `lat`/`lng` |
| `lat` & `lng` vorhanden | **776** | 99,9 % | 1 Event ohne Koordinaten (s. u.) |
| Ohne Koordinaten, aber mit `km` in `regionLabel` | **1** | 0,1 % | `lu-social-luxemburg-wcslux-social-20270625` (`distanceKm: null`, `countryCode: 'LU'`) |
| Abweichung `> 10 km` zwischen `regionLabel` und `distanceKm` | **7** | 0,9 % | Klassischer Drift (z. B. `ev-wsdc-swingin-bonn-apr27`: Text `~320 km` vs. real `255 km`; Luxemburg-Events `~395 km` vs. `380`/`408 km`) |

> **Befund:** Die Altlast besteht aus **drei getrennten Ebenen**, die man bewusst auseinanderhalten sollte:
> 1. **`· ~… km` in `region_label` (Textfeld)** → Sofortiger Bereinigungskandidat, sorgt für Drift & Frontend-Säuberungscode.
> 2. **`(XX)` in `region_label` (Textfeld)** → Ebenfalls redundant zu `country_code`, aber wegen Fallback-Regexes (`detectEventCountryCode`) separat zu entscheiden.
> 3. **`distance_km` (Zahlenspalte in D1 / `events.json`)** → Wird heute noch als **zentrale Geschäftsfeld-Variable** genutzt (Split-Indexing, `isRegionalEvent`, `classifyScope`, Sortierung). Sollte **nicht** blind im selben Schritt entfernt werden, sondern erst in einer nachgelagerten Phase durch Berechnung aus `lat`/`lng` ersetzt werden.

---

## 2. Ziel-Architektur („Reine Daten, dynamische Darstellung“)

* **D1 & `events.json` als saubere Datenquelle:**
  * `region`: normalisierter Stadt-Slug (z. B. `'stuttgart'`, `'budapest'`).
  * `region_label`: **reiner, menschenlesbarer Ortsname** ohne Kilometerangabe (z. B. `'Stuttgart'`, `'Budapest'`). Ob `(XX)` ebenfalls entfernt wird, siehe Entscheidung **E1** in Abschnitt 5.
  * `country_code`: ISO-2-Code (z. B. `'DE'`, `'HU'`), alleinige *Single Source of Truth* für das Land.
  * `lat`, `lng`, `coord_source`: einzige *Single Source of Truth* für Geo-Entfernungen.
* **Anzeige im Frontend:**
  * Ortsname: direkt `ev.regionLabel` (bzw. [`formatCityDisplayName()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L250-L257) als schlanker Fallback).
  * Länderkennung: explizit über `ev.countryCode` formatieren (Flagge/Code), wo gewünscht.
  * Entfernung: **ausschließlich** dynamisch aus einem expliziten Kontext (gewählte Heimatstadt, Browser-Standort, Hannover-Standard auf `wcs-hannover.de`) über `calculateHaversineKm` rendern — **niemals** durch Mutieren von `regionLabel`.

---

## 3. Vollständige Impact-Analyse

### 🔴 Kritisch (verhalten sich anders oder verlangen aktiven Umbau)

| Datei & Stelle | Aktuelle Nutzung | Risiko / Auswirkung bei Bereinigung | Empfohlene Maßnahme |
| :--- | :--- | :--- | :--- |
| [`src/components/EventCard.tsx:753-757`](file:///home/antigravity/donkuleone/wcshannover/src/components/EventCard.tsx#L753-L757) | Rendert `{event.regionLabel}` **direkt** ungefiltert. | **Gewollter Effekt auf `sugarpush.dance`:** kein `· ~… km` mehr. **Achtung `wcs-hannover.de`:** Dort verschwindet die `~… km`-Anzeige auf Event-Karten, falls sie nicht explizit wieder gerendert wird. | Siehe Entscheidung **E2**: Explizite Rendering-Funktion `formatEventCardLocation(event, distanceContext)` nutzen (bei aktivem Standort-/Hannover-Kontext `~… km` separat anhängen, auf Sugar Push ohne Kontext nur Stadt). |
| [`src/lib/plannerFilter.ts:246-281`](file:///home/antigravity/donkuleone/wcshannover/src/lib/plannerFilter.ts#L246-L281) | [`formatRegionLabelForDistance()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/plannerFilter.ts#L246-L260) und [`withHomeCityDistances()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/plannerFilter.ts#L266-L281) schreiben `· ~… km` **synthetisch zurück** in `ev.regionLabel`! | Solange `withHomeCityDistances()` das String-Feld überschreibt, entsteht das Problem im Planer künstlich neu. Tests in [`src/lib/plannerFilter.test.ts:578-651`](file:///home/antigravity/donkuleone/wcshannover/src/lib/plannerFilter.test.ts#L578-L651) asserten dieses Format. | `withHomeCityDistances()` nur noch `distanceKm` berechnen lassen; die UI zeigt `distanceKm` separat an (wie es [`YearTimeline.tsx:733-737`](file:///home/antigravity/donkuleone/wcshannover/src/components/YearTimeline.tsx#L733-L737) bereits tut). |
| [`src/lib/weekendDigest.ts:218-230`](file:///home/antigravity/donkuleone/wcshannover/src/lib/weekendDigest.ts#L218-L230) | `formatPlaceLabel()` nutzt `(ev.regionLabel \|\| '').trim()` direkt und vergleicht `firstPart.toLowerCase().includes(city.toLowerCase())`. | Positiv: Mit sauberem `regionLabel` funktioniert der Duplikat-Check gegen `ort` überhaupt erst zuverlässig (vorher enthielt `city` das `· ~… km`, wodurch der Check oft fehl schlug). | Auf [`formatCityDisplayName(ev.region, ev.regionLabel)`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L250-L257) umstellen und Tests gegenprüfen. |
| [`src/lib/geo.ts:259-283`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L259-L283) | [`extractDistanceKm()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L259-L283) parst `(\d+(?:[.,]\d+)?)\s*km` aus `regionLabel`, bevor es auf `coords` / `CITY_COORDS` zurückfällt. | Nach Bereinigung liefert der Regex nie mehr einen Treffer → fällt sauber auf `coords` → `CITY_COORDS` zurück (sogar **genauer**, da kein Drift!). | Regex-Zweig entfernen, sobald D1 bereinigt ist (und Legacy-Sheet-Import nicht mehr nötig ist). |
| [`src/lib/geo.ts:330-343`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L330-L343) | [`detectEventCountryCode()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts#L330-L343) extrahiert `\(([A-Z]{2})\)` aus `regionLabel` (als Fallback, falls `countryCode` leer oder pauschal `'DE'` ist). | **Nur relevant, falls `(XX)` ebenfalls entfernt wird (E1).** Im aktuellen Export ist `countryCode` bei 0/777 Events fehlend oder widersprüchlich; bei Neuanlagen via Formular/API muss `country_code` jedoch zuverlässig gesetzt sein. | Vor Entfernen von `(XX)` sicherstellen, dass `d1Admin.ts` / `d1Submit.ts` & alle Prompts `country_code` explizit setzen. |
| [`src/lib/filter.ts:43-62`](file:///home/antigravity/donkuleone/wcshannover/src/lib/filter.ts#L43-L62) | [`isRegionalEvent()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/filter.ts#L43-L62) hat einen Regex-Fallback auf `regionLabel`, falls `distanceKm === null`. | **Split-Indexing-Sensitiv!** Bei fehlendem `distanceKm` und fehlenden Koordinaten für ein **deutsches** Event `> 175 km` würde es ohne Regex-Fallback fälschlich als `regional` eingestuft. (Ausländische Events werden bereits durch Z. 59–60 `if (cc && cc !== 'DE') return false` abgefangen.) | 1. Fehlendes Event `lu-social-luxemburg-wcslux-social-20270625` geokodieren. 2. In `isRegionalEvent()` ggf. auf `CITY_COORDS[region]` zurückfallen, statt auf Text in `regionLabel`. |

### 🟡 Mittel (indirekte Effekte, Anzeigen & Schreibpfade)

| Datei & Stelle | Aktuelle Nutzung | Auswirkung & Maßnahme |
| :--- | :--- | :--- |
| [`src/lib/events.ts:490-493`](file:///home/antigravity/donkuleone/wcshannover/src/lib/events.ts#L490-L493) | Legacy-Parser baut `regionLabel` bei leerem Rohwert aktiv mit `` · ~${formatRadiusKm(distanceKm)} `` zusammen. | Suffix entfernen, damit auch der Legacy-Pfad nur den reinen Ortsnamen erzeugt. |
| [`src/components/HeroHighlights.tsx:856`](file:///home/antigravity/donkuleone/wcshannover/src/components/HeroHighlights.tsx#L856) | Zeigt `pinnedPartyEvent.distanceKm` im Label („Nächste Party im Umkreis · ~X km“). | Nutzt `distanceKm` (bereits ab aktivem `selectedCity`-Kontext aus `HeroSection.tsx:289` berechnet). Prüfen, ob bei `distanceKm` ohne Kontext ein Hannover-Leak auf Sugar Push entstehen kann. |
| [`src/components/YearTimeline.tsx:733-737`](file:///home/antigravity/donkuleone/wcshannover/src/components/YearTimeline.tsx#L733-L737) | Zeigt `· ~{formatRadiusKm(ev.distanceKm)}` neben `city`. | Vorbild-Pattern für `EventCard.tsx` — nutzt `distanceKm` statt String-Parsing. Für Sugar Push prüfen, ob `ev.distanceKm` nur bei explizitem Standortkontext gesetzt ist. |
| [`src/components/EventMap.tsx:132-135`](file:///home/antigravity/donkuleone/wcshannover/src/components/EventMap.tsx#L132-L135) | Zeigt `map.popupFromHannover` bereits **nur** für `ACTIVE_BRAND.id !== 'sugarpush'`. | Bereits sauber. |
| [`src/lib/landingPages.ts:414`](file:///home/antigravity/donkuleone/wcshannover/src/lib/landingPages.ts#L414) | Fallback `ev.ort \|\| ev.regionLabel` in statischen Landingpages. | Profitiert sofort von sauberem `regionLabel` (kein `· ~… km`-Leak bei fehlendem `ort`). |
| [`src/pages/WorldMapPage.tsx:390,916`](file:///home/antigravity/donkuleone/wcshannover/src/pages/WorldMapPage.tsx#L916) | Suchindex (`hay`) & Fallback `selectedEvent.ort \|\| selectedEvent.regionLabel`. | Profitiert sofort. |
| [`src/pages/ProsPage.tsx:739`](file:///home/antigravity/donkuleone/wcshannover/src/pages/ProsPage.tsx#L739) | Fallback `ev.ort \|\| ev.regionLabel`. | Profitiert sofort. |
| [`src/components/ChangeReportPanel.tsx:175`](file:///home/antigravity/donkuleone/wcshannover/src/components/ChangeReportPanel.tsx#L175) | Freitext-Suche im Änderungsmelde-Modal. | Unkritisch (niemand sucht sinnvoll nach `~400 km`). |
| [`src/lib/csv.ts:12,44`](file:///home/antigravity/donkuleone/wcshannover/src/lib/csv.ts#L12) | Exportiert `regionLabel` (Spalte) als CSV. | Profitiert von sauberem Ortsnamen. |
| [`src/lib/diff.ts:50,179`](file:///home/antigravity/donkuleone/wcshannover/src/lib/diff.ts#L179) | `formatEventShortLabel()` splittet bereits `.split('·')[0].trim()`. | Bleibt nach Bereinigung identisch. **Einmaliger großer Diff** bei der D1-Migration (ca. 775 Events ändern `regionLabel`). |
| [`src/lib/geocode.ts:68-77`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geocode.ts#L68-L77) | `extractCleanCityLabel()` strippt `· ~… km` und `(XX)`. | Bleibt abwärtskompatibel; kann später vereinfacht werden. |
| [`src/lib/d1Admin.ts:380`](file:///home/antigravity/donkuleone/wcshannover/src/lib/d1Admin.ts#L380) | Speichert `regionLabel` unverändert durch. | Optional: serverseitiges Normalisieren/Strippen von `· ~… km` beim Speichern (Guardrail gegen alte Prompts!). |

### ⚪ Infrastruktur, DB & Automations-Prompts

* **D1-Schema & Export:** [`db/schema.sql:19-20`](file:///home/antigravity/donkuleone/wcshannover/db/schema.sql#L19-L20), [`src/lib/d1.ts:180-181`](file:///home/antigravity/donkuleone/wcshannover/src/lib/d1.ts#L180-L181), [`src/lib/d1Mirror.ts:83-84`](file:///home/antigravity/donkuleone/wcshannover/src/lib/d1Mirror.ts#L83-L84), [`scripts/export-d1.mjs`](file:///home/antigravity/donkuleone/wcshannover/scripts/export-d1.mjs).
* **Admin-API & Analytics:** [`functions/api/admin/board.ts`](file:///home/antigravity/donkuleone/wcshannover/functions/api/admin/board.ts#L94), [`functions/api/admin/edit-tokens.ts`](file:///home/antigravity/donkuleone/wcshannover/functions/api/admin/edit-tokens.ts#L130), [`functions/api/_runLog.ts:122`](file:///home/antigravity/donkuleone/wcshannover/functions/api/_runLog.ts#L122), [`src/lib/runAnalytics.ts:24,26,114`](file:///home/antigravity/donkuleone/wcshannover/src/lib/runAnalytics.ts#L114).
  * **Wichtig:** `classifyScope()` in `runAnalytics.ts` und `isRegionalEvent()` in `filter.ts` / `seo.ts` nutzen **`distance_km`**, nicht `region_label`! Solange `distance_km` bestehen bleibt (bis Phase 3), sind Run-Analytics, SEO-Canonicals und Sitemaps 100 % stabil.
* **Geocoding:** [`scripts/geocode-d1.mjs`](file:///home/antigravity/donkuleone/wcshannover/scripts/geocode-d1.mjs) berechnet `distance_km` ab Hannover automatisch aus `lat`/`lng`.
* **Prompts (23 Dateien unter `prompts/`):**
  * Zentrale Regel: [`prompts/sheet_rules.md`](file:///home/antigravity/donkuleone/wcshannover/prompts/sheet_rules.md#L96) schreibt heute explizit `Stadt · ~XXX km` bzw. `Stadt (XX) · ~XXX km` vor.
  * Weitere betroffene Prompts: `update_wsdc_pro.txt`, `update_wsdc_global.txt`, `update_qa_enrichment.txt`, alle 7 `update_pro_*.txt`, alle 11 `update_socials_*.txt`.
  * **Ohne Prompt-Update** schreiben die Automations beim nächsten Lauf sofort wieder `· ~XXX km` in D1 zurück!

---

## 4. Phasenplan (kleine, sicher rollbare Schritte)

### Phase 0: Entscheidungen festzurren & Vorbedingung schließen
* Offene Entscheidungen **E1–E3** (Abschnitt 5) klären.
* Das einzige Event ohne Koordinaten geokodieren (`lu-social-luxemburg-wcslux-social-20270625`).

### Phase 1: Code & Prompts „write-clean“ machen *(vollständig umgesetzt 24.12.2026)*
* **Umgesetzt (24.12.2026):**
  * Neuer Helper [`cleanRegionLabel()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts) (entfernt `· ~… km`, `(~… km)` und nachgestelltes `(XX)`), mit Unit-Tests in [`src/lib/geo.test.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.test.ts).
  * Serverseitiger Schreib-Guardrail in [`src/lib/d1Admin.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/d1Admin.ts) (`regionLabel: cleanRegionLabel(...)`).
  * [`src/lib/events.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/events.ts) (Legacy-Parser) hängt kein `· ~… km` mehr an `regionLabel` an.
  * [`src/lib/plannerFilter.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/plannerFilter.ts) (`withHomeCityDistances`) überschreibt `regionLabel` nicht mehr mit Entfernungen; [`src/lib/plannerFilter.test.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/plannerFilter.test.ts) entsprechend angepasst.
  * [`src/components/EventCard.tsx`](file:///home/antigravity/donkuleone/wcshannover/src/components/EventCard.tsx) nutzt `cleanRegionLabel()` + neues Prop `showDistance` (Standard `ACTIVE_BRAND.id !== 'sugarpush'`; auf `sugarpush.dance` in [`src/pages/PlannerPage.tsx`](file:///home/antigravity/donkuleone/wcshannover/src/pages/PlannerPage.tsx) nur bei aktivem `homeCity`).
  * [`src/lib/weekendDigest.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/weekendDigest.ts) (`formatPlaceLabel`) nutzt `cleanRegionLabel()` + `formatCityDisplayName()`-Fallback.
  * [`prompts/sheet_rules.md`](file:///home/antigravity/donkuleone/wcshannover/prompts/sheet_rules.md) + alle 21 Einzel-Prompts (`update_wsdc_pro.txt`, `update_wsdc_global.txt`, 8× `update_pro_*.txt`, 11× `update_socials_*.txt`) auf reines `regionLabel` (ohne `· ~XXX km` und ohne `(XX)`) umgestellt.

### Phase 2: Einmalige D1-Bereinigung (`region_label`) *(vollständig umgesetzt 24.12.2026)*
* **Umgesetzt (24.12.2026, Run `5c554306-9470-41f1-91d8-6905f4ab7e64`):**
  * `lu-social-luxemburg-wcslux-social-20270625` per Nominatim exakt geokodiert: `lat: 49.607792`, `lng: 6.123132` (`5, Avenue Marie-Thérèse, Ville-Haute, Luxembourg`, `distanceKm: 398`, `coordSource: 'nominatim'`).
  * Alle **809 / 809 Zeilen** in Live-D1 (inkl. archiviert/Entwurf) via `PUT /api/admin/events` auf reines `region_label` bereinigt (**0 Fehler**, **0 fehlende `countryCode`**, **0 aktive Events ohne Koordinaten**).
  * Verifikation nach dem Lauf: `dirtyRegionLabel: 0`, `activeWithoutCoords: 0`.
  * Export angestoßen: `sync-events.yml` ([Run 51622216586](https://github.com/donkuleone/wcshannover/actions/runs/51622216586)).
* **Nebenfund (Datenqualität, *behoben 24.12.2026*):**
  * Alle 6 fehlgeokodierten Luxemburg-Einträge wurden exakt auf ihre Hausadressen korrigiert: 4× `lu-social-luxemburg-wcslux-practice-2027*` (`Youth Hostel Luxembourg City` → `49.613009, 6.137933`, `397 km`), `lu-pro-luxemburg-laszlo-judith-feb27` und das archivierte `lu-social-luxemburg-wcslux-practice-20261221` (`Centre Culturel Altrimenti` → `49.607792, 6.123132`, `398 km`).

### Phase 3: Legacy-Fallback-Code aufräumen & `distance_km`-Entkopplung
* **3a – Regex-Fallbacks aus `region_label` entfernen *(umgesetzt 24.12.2026)*:**
  * [`src/lib/geo.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts) (`extractDistanceKm`): Regex-Zweig `(\d+)\s*km` entfernt; Berechnung läuft ausschließlich über `hannover` → Koordinaten → `CITY_COORDS`.
  * [`src/lib/filter.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/filter.ts) (`isRegionalEvent`): Regex-Fallback auf `regionLabel` durch `CITY_COORDS[region]`-Fallback ersetzt.
  * [`src/lib/geo.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/geo.ts) (`detectEventCountryCode`): Regex `\(([A-Z]{2})\)` bewusst als Defense-in-Depth für künftige externe/manuelle Meldungen beibehalten.
* **3b – `distance_km` als Zahlenspalte langfristig entkoppeln:**
  * **Warum separat?** `distance_km` ist heute in D1 und `events.json` noch ein festes **Hannover-relatives Feld** und wird an zentralen Stellen als Geschäftsfeld-Variable verwendet:
    1. **Split-Indexing & SEO:** [`isRegionalEvent()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/filter.ts#L43-L62), [`isOverregionalProEvent()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/filter.ts#L31-L36), [`src/lib/seo.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/seo.ts), [`src/lib/share.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/share.ts), [`src/lib/landingPages.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/landingPages.ts).
    2. **Run-Analytics (SQL-Ebene):** [`classifyScope()`](file:///home/antigravity/donkuleone/wcshannover/src/lib/runAnalytics.ts#L110-L117) & [`functions/api/_runLog.ts:122`](file:///home/antigravity/donkuleone/wcshannover/functions/api/_runLog.ts#L122).
    3. **Sortierung & Statistiken:** [`src/lib/stats.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/stats.ts), [`src/lib/organizers.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/organizers.ts), [`src/lib/weekendDigest.ts`](file:///home/antigravity/donkuleone/wcshannover/src/lib/weekendDigest.ts).
    4. **UI-Komponenten mit Hannover-Anker:** [`src/components/YearTimeline.tsx:733`](file:///home/antigravity/donkuleone/wcshannover/src/components/YearTimeline.tsx#L733) und [`src/components/HeroHighlights.tsx:856`](file:///home/antigravity/donkuleone/wcshannover/src/components/HeroHighlights.tsx#L856) (beide nutzen `distanceKm` — auf `sugarpush.dance` prüfen, dass sie nie ohne expliziten Standortkontext angezeigt werden).
    5. **Geocoding-Skript:** [`scripts/geocode-d1.mjs`](file:///home/antigravity/donkuleone/wcshannover/scripts/geocode-d1.mjs) befüllt `distance_km` aktuell automatisch nach Koordinaten-Lookup.
  * **Zielbild für Phase 3b:**
    * Gemeinsamer Helper `getDistanceFromHannoverKm(ev)` (rein aus `lat`/`lng` bzw. `CITY_COORDS[region]`, mit explizitem Namen statt anonymem `distanceKm`).
    * `events.json` ohne redundantes `distanceKm`-Feld ausliefern (spart Bytes & vermeidet Drift).
    * D1-Spalte `distance_km` entweder als *derived cache* behalten (nur für SQL-Auswertungen in `_runLog.ts`) oder nach Umstellung von `classifyScope()` auf `lat`/`lng` per Migration droppen.

---

## 5. Entscheidungen

* **E1 – `(XX)`-Länderkürzel in `region_label` mit entfernen?** *(Entschieden 24.12.2026: **Option A — Ja**)*
  * `region_label` enthält nur noch den reinen Ortsnamen (`'Budapest'`, `'Stuttgart'`). `country_code` ist alleinige *Single Source of Truth* (0/777 Inkonsistenzen).
* **E2 – Entfernung auf `EventCard.tsx` für `wcs-hannover.de`?** *(Entschieden 24.12.2026: **Option A — Ja**)*
  * Auf `wcs-hannover.de` wird die Entfernung weiterhin explizit aus dem aktiven Standortkontext (Standard Hannover, im Planer gewählte `homeCity`) angezeigt. Auf `sugarpush.dance` wird ohne aktiven Standortkontext **keine** Entfernung angezeigt (im Planer nur bei gewählter `homeCity`).
* **E3 – `distance_km` (Zahlenspalte in D1 / `events.json`) behalten oder langfristig abschaffen?** *(Entschieden 24.12.2026: **In Phase 1–2 behalten**)*
  * Entkopplung erfolgt bewusst erst als separates Ticket in **Phase 3b** (s. o.), damit Split-Indexing, `classifyScope()` und `geocode-d1.mjs` stabil bleiben.

---

## 6. Diskussions- & Entscheidungsprotokoll

* **24.12.2026 (Initial):** Bestandsaufnahme & Impact-Analyse auf Branch `main` erstellt (`777` Events, `775`× `km` in `regionLabel`, `476`× `(XX)`, `0` `countryCode`-Inkonsistenzen, `1` Event ohne Koordinaten, `7` Drift-Fälle `> 10 km`). Dokument als Living Doc angelegt.
* **24.12.2026 (Entscheidung & Phase 1 Code):** Nutzer stimmt **E1 (Option A)**, **E2 (Option A)** und **E3 (Phase 1–2 behalten, später entkoppeln)** zu. Phase-1-Code (`cleanRegionLabel`, Guardrail in `d1Admin.ts`, `EventCard.tsx`, `plannerFilter.ts`, `events.ts`, `weekendDigest.ts`, Tests) umgesetzt und gepusht (`acdbba8`).
* **24.12.2026 (Phase 1 Prompts abgeschlossen):** `prompts/sheet_rules.md` sowie alle 21 Einzel-Prompts auf reines `regionLabel` (ohne `· ~XXX km` und ohne `(XX)`) umgestellt und gepusht (`8648a62`).
* **24.12.2026 (Phase 2 abgeschlossen):** `lu-social-luxemburg-wcslux-social-20270625` per Nominatim exakt geokodiert (`49.607792, 6.123132`, `398 km`) und alle `809/809` D1-Zeilen bereinigt (Run `5c554306-9470-41f1-91d8-6905f4ab7e64`, 0 Fehler). `sync-events.yml` angestoßen (Run `51622216586`). Nebenfund: 4× `lu-social-luxemburg-wcslux-practice-*` mit falschen Nominatim-Koordinaten (`48.794615, 8.486307`).
* **24.12.2026 (Phase 3a abgeschlossen):** Legacy-km-Regexes aus `extractDistanceKm()` (`geo.ts`) und `isRegionalEvent()` (`filter.ts`, jetzt `CITY_COORDS`-Fallback) entfernt; Tests & beide Brand-Builds grün. `detectEventCountryCode()` (`\(([A-Z]{2})\)`) bleibt bewusst als Defense-in-Depth. **Offen:** Phase 3b (`distance_km`-Entkopplung, bewusst als separates Ticket geparkt) + optionaler Nebenfund Luxemburg-Practice-Koordinaten.
* **24.12.2026 (Beobachtungsguide & Luxemburg-Fix):** Alle 6 fehlgeokodierten Luxemburg-Einträge in D1 korrigiert (`808f354`) und Beobachtungsguide (Abschnitt 7) ergänzt.

---

## 7. Beobachtungsguide (nächste 3–7 Tage)

Checkliste, worauf nach Abschluss von Phase 1–3a konkret zu achten ist, bevor **Phase 3b (`distance_km`-Entkopplung)** angegangen wird.

### Was aktiv prüfen?
1. **Sync-Workflows & Diff-Report (`sync-events.yml`)**
   * Der erste Export nach Phase 2/Luxemburg-Fix bringt **einmalig** einen großen Diff (`~775`× `regionLabel` + `6`× Luxemburg-Koordinaten).
   * **Ab dem 2. Lauf:** Es dürfen keine Massen-Diffs auf `regionLabel` mehr auftauchen. Falls doch, schreibt noch ein alter Prompt/Workflow unsaubere Strings (die der Guardrail zwar strippt, aber es lohnt sich die Quelle zu prüfen).
2. **Automations & Run-Analytics (`https://sugarpush.dance/admin/?tab=analytics`)**
   * Bei den nächsten 1–2 Läufen von *Regional*, *WSDC/Pro* und einem *Social-Cluster* kurz in die geänderten/neuen Events schauen:
     * Steht `regionLabel` als reiner Stadtname (kein `· ~… km`, kein `(XX)`)?
     * Ist `countryCode` bei **jedem** neuen Event korrekt gesetzt (insbesondere bei ausländischen Events)?
3. **UI-Spot-Check auf beiden Brands**
   * **`sugarpush.dance`:**
     * Startseite / Listen / Event-Karten: nur Ortsname, **keine** `~… km`.
     * Planer (`/planner/`): ohne `homeCity` keine Entfernung; **mit** gewählter `homeCity` dynamische Entfernung relativ zu dieser Stadt.
     * Event-Detailseiten, Weltkarte, Pros, Pinnwand: Ortsnamen sauber ohne `· ~… km` und ohne doppeltes `(HU), HU`.
   * **`wcs-hannover.de`:**
     * Event-Karten: zeigen weiterhin `Stadt · ~… km` (bzw. bei gewählter `homeCity` dynamisch neu berechnet).
     * Karte (`EventMap`): Popups zeigen weiterhin Entfernung ab Hannover.
     * Weekend-Digest (falls verschickt): Ortslabels sauber (z. B. `Hannover (SPOKUSA)` ohne `~… km`).

### Wo kann es konkret scheitern? (Risiken & Frühwarnzeichen)

| Risiko | Frühwarnzeichen | Warum es passiert | Sofortmaßnahme |
| :--- | :--- | :--- | :--- |
| **Fehlendes/falsches `countryCode` bei Neuanlagen** | Ein neues ausländisches Event erscheint als `DE` oder auf `wcs-hannover.de` | Da `(XX)` aus `region_label` entfernt wurde, greift die `(XX)`-Notbremse in `detectEventCountryCode()` nicht mehr, wenn das Formular/Prompt `countryCode` leer oder pauschal `'DE'` liefert. | Im Admin-UI `countryCode` korrigieren + prüfen, welches Formular/Prompt es weggelassen hat. |
| **Neues DE-Event `> 175 km` ohne Koordinaten & außerhalb `CITY_COORDS`** | Ein neues deutsches Event (z. B. kleine Stadt in Süddeutschland) landet kurz auf `wcs-hannover.de` | Ohne `regionLabel`-km-Regex fällt `isRegionalEvent()` bei `distanceKm === null` und unbekanntem Ort auf `DE` → `regional` zurück. | `geocode-d1.mjs` / Nominatim-Koordinaten ergänzen → sortiert sich beim nächsten Export sofort korrekt ein. |
| **`~… km` erscheint auf `sugarpush.dance`-Karten** | Entfernung steht doch in `EventCard` | Browser-Cache liefert noch altes Bundle aus, oder ein Aufrufer setzt `showDistance={true}` ohne aktiven Standortkontext. | Hard-Reload prüfen; falls reproduzierbar, Aufrufer von `<EventCard>` kontrollieren. |
| **Hannover-km in `YearTimeline` / `HeroHighlights`** | `~… km`-Anzeige wirkt auf Sugar Push zusammenhanglos | Diese beiden Komponenten lesen noch das numerische `distanceKm` (erst Teil von **Phase 3b**). | Für Phase 3b vormerken (oder vorziehen, falls es real auffällt). |
| **Fehlgeokodierte Orte durch Nominatim** | Unplausible km-Zahl oder Pin im falschen Land (wie bei Luxemburg-Practice) | Nominatim liefert bei mehrdeutigen Venue-Namen gelegentlich falsche Treffer. | Koordinaten im Admin-UI / `geocode-d1.mjs` korrigieren. |

### Go-Kriterium für Phase 3b (`distance_km`-Entkopplung)
Wenn **5–7 Tage** lang:
* alle 4h-Syncs ruhig laufen (keine unerwarteten `regionLabel`-Diffs),
* mindestens 1 Regional-, 1 WSDC/Pro- und 2–3 Social-Cluster-Läufe saubere `regionLabel` + `countryCode` liefern, und
* auf beiden Brands im UI keine Auffälligkeiten auftreten,

dann kann **Phase 3b** als eigenes, entspanntes Refactoring gestartet werden.
