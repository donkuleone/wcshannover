# Data Insights Teil 3 – Global Map of Progression (`/insights/wcs-regions/`)

> **Status:** Entwurf / Hypothesen-Prüfung (vor App-Einbau, Stand 31.12.2026)  
> **Zielroute (geplant):** `https://sugarpush.dance/insights/wcs-regions/` (`DE` `/de/insights/wcs-regions/`, `FR`, `PL`)  
> **Verwandte Dokumente:** [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md) · [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md) · [`GEMINI.md`](../GEMINI.md)

---

## 1. Datenbasis & Quellen (Zero PII)

1. **WSDC-Vollbestand (`public/data/wsdc-community-insights.json`, aus privatem R2-Snapshot `wcs-private/wsdc-analytics/snapshot.json.gz`):**
   * `28.476` anonymisierte Tänzer:innen-Profile (`11.353` aktiv in den letzten 3 Jahren)
   * `202.931` Punkte-Finals · `367` Events · **keine Namen gespeichert**
   * Mindestgruppengröße für Mediane/Verteilungen: `n >= 10` (`assertInsightsPrivacyAndSampleFloor`)
2. **Aktiver WSDC-Eventkalender (`public/data/events.json`, inkl. GPS-Koordinaten):**
   * `169` aktive WSDC-Events: **`81` EU** (über 20+ Länder) · **`78` NA** (`70` USA + `8` Kanada) · **`9` APAC** · `1` Sonstige
3. **Vorrunden-Stichprobe `2025–2026` (`public/data/wsdc-round-funnels.json`, Zero PII):**
   * **`43` Turniere** aus zwei öffentlichen Scoring-Systemen:
     * **`scoring.dance` (`28` Events):** `12` EU (`4 small / 4 medium / 4 large`), `13` NA (`US` + `CA`), `3` APAC (`SG`, `KR`, `MY`) — Skript: [`scripts/fetch-scoring-funnels.mjs`](../scripts/fetch-scoring-funnels.mjs)
     * **`eepro.com` (`15` US-Events):** abdeckend über alle **4 US-Subregionen** (`US_EAST`, `US_SOUTH`, `US_MIDWEST`, `US_WEST`, inkl. kleiner & mittlerer Lückenfüller) — Skript: [`scripts/fetch-eepro-funnels.mjs`](../scripts/fetch-eepro-funnels.mjs)
   * *Hinweis zu Story #2:* [`NoviceDivisionPage.tsx`](../src/pages/NoviceDivisionPage.tsx) filtert strikt `ev.region === 'EU'` und bleibt durch die ergänzten NA-/APAC-Events unverändert.
   * *Datenfix `333`:* `Asia WCS Open 2026` wurde von `KR` auf `SG` (`2026-04-16`) korrigiert.
   * *Datenfix `BE`:* Belgien (`98` aktive Tänzer:innen) wird in `wsdcAnalytics.ts` / `wsdcCommunityInsights.ts` künftig deterministisch `EU` statt `OTHER` zugeordnet.

---

## 2. Bisherige Kernbefunde (verifiziert am 31.12.2026)

### 2.1 Kontinente & US-Subregionen (`NOV → INT`, bis `ADV`, bis `ALS`)

| Region | Aktive | `NOV → INT` (Mon. / Finals) | Bis `ADV` (Mon. / Finals) | Bis `ALS` (Mon. / Finals) |
| :--- | :---: | :---: | :---: | :---: |
| **Nordamerika (`NA`)** | `5.240` | **`15` / `5`** (`n = 3.395`) | `35` / `13` | `54` / `25` |
| **Europa (`EU`)** | `5.136` | **`18` / `5`** (`n = 2.021`) | `43` / `13` | `67` / `25` |
| **Asien-Pazifik (`APAC`)** | `713` | **`22` / `5`** (`n = 341`) | `53` / `12` | `86` / `27` |
| ↳ `US_SOUTH` | `1.581` | **`14` / `5`** (`n = 991`) | `32` / `13` | `52` / `25` |
| ↳ `US_WEST` | `2.222` | **`15` / `5`** (`n = 1.944`) | `37` / `13` | `58` / `25` |
| ↳ `US_EAST` | `1.137` | **`15` / `5`** (`n = 793`) | `39` / `13` | `60` / `25` |
| ↳ `US_MIDWEST` | `645` | **`18` / `5`** (`n = 388`) | `41` / `14` | `62` / `28` |

*Zentrale Beobachtung:* Überall braucht man im Median exakt **`5` Punkte-Finals** bis Intermediate (`12–14` bis Advanced, `25–28` bis All-Star). Die Unterschiede stecken in der **Kalenderzeit**, nicht in der Zahl der nötigen Finals.

### 2.2 Kontinental-Mitteleuropa vs. Inseln & Randlagen (`NOV → INT`)
* **Auf US-Niveau (`14–17 Mon.`):** Ungarn (`14`), USA (`14`), Deutschland (`15`), Polen (`16`), Frankreich (`17`).
* **Langsamer (`18–25 Mon.`):** Schweden (`18`), Norwegen (`18`), Russland (`19`), Australien (`20`), Großbritannien (`21`), Südkorea (`22`), Singapur (`23`), Kanada (`24`), Neuseeland (`24`), Finnland (`25`).

### 2.3 Vorrunden & Finalquoten (`43` Events, `2025–2026`)
*Formel: `Finalplätze ÷ Starter:innen in der Vorrunde × 100` — „Von 100 Starter:innen erreichen das Finale“.*

| Division | **EU (`12` Events)** | **NA (`28` Events)** | **APAC (`3` Events\*)** | Unterschied EU vs. NA |
| :--- | :--- | :--- | :--- | :---: |
| **`NOV`** | Ø `163` · **`16,2 %`** *(~1 von 6)* | Ø `145` · **`19,1 %`** *(~1 von 5)* | Ø `146` · **`19,2 %`*** *(~1 von 5)* | **`2,9` Prozentpunkte** |
| **`INT`** | Ø `85` · **`27,0 %`** *(~1 von 4)* | Ø `91` · **`25,2 %`** *(~1 von 4)* | Ø `94` · **`24,2 %`*** *(~1 von 4)* | `1,8` Prozentpunkte |
| **`ADV`** | Ø `63` · **`30,4 %`** *(~3 von 10)* | Ø `69` · **`28,8 %`** *(~3 von 10)* | Ø `68` · **`33,5 %`*** *(~1 von 3)* | `1,6` Prozentpunkte |
| **`ALS`** | Ø `53` · **`35,8 %`** *(~1 von 3)* | Ø `51` · **`36,2 %`** *(~1 von 3)* | Ø `40` · **`42,0 %`*** *(~4 von 10)* | `0,4` Prozentpunkte |
| **`CHMP`** | Ø `21` · **`64,2 %`** *(~2 von 3 · 5 Ev.)* | Ø `33` · **`50,3 %`** *(~1 von 2 · 9 Ev.)* | — | `13,9` Prozentpunkte |

**Stratifiziert nach Event-Größe (`NOV` EU vs. NA, nach Novice-Prelims):**
* `small` (`< 120`): EU **`23,8 %`** (`n = 5`, Ø `101`) vs. NA **`27,6 %`** (`n = 13`, Ø `89`)
* `medium` (`120–179`): EU **`17,3 %`** (`n = 4`, Ø `148`) vs. NA **`19,9 %`** (`n = 7`, Ø `149`)
* `large` (`≥ 180`): EU **`11,1 %`** (`n = 3`, Ø `288`) vs. NA **`13,4 %`** (`n = 8`, Ø `231`)

*Hinweis:* In `NOV` starten mehr Follower als Leader — NA `54,5 %` Follower (Finalquote L `21,0 %` vs. F `17,6 %`), EU `52,6 %` Follower (L `17,1 %` vs. F `15,5 %`).

---

## 3. Hypothesen-Matrix (H1–H8)

| # | Hypothese | Status | Beleg / Ergebnis |
| :--- | :--- | :---: | :--- |
| **H1** | Höhere **Event-Dichte pro Kopf** (`Events / 1.000 Aktive`) macht den Aufstieg schneller | **Widerlegt** | `r = -0,047` über 15 Länder. Kanada hat `22,4` Events/1.000 Aktive und braucht **`24 Mon.`**; USA (`14,2`) liegt bei **`14 Mon.`**. |
| **H2** | **Engere Vorrunden** bremsen den Aufstieg | **Widerlegt** | `US_SOUTH` hat die engsten NA-Novice-Vorrunden (`16,1 %`, Ø `177`) und ist trotzdem weltweit am schnellsten (`14 Mon.`). `US_MIDWEST` (`21,4 %`) und `CA` (`30,3 %`) sind leichter und langsamer (`18` / `24 Mon.`). |
| **H3** | **Geografische Reichweite & Ganzjahres-Kalender** beschleunigen den Aufstieg | **Stark belegt** | Über 15 Länder: eigene Events `r = -0,618`, aktive Monate `r = -0,610`, log-Distanz zum 5. Event `r = +0,552`. `DE` (`112 km`, `11/12` Mon.), `US_EAST` (`128 km`, `11/12`), `US_SOUTH` (`415 km`, `11/12`) vs. `US_MIDWEST` (`7` Events, `7/12` Mon.), `CA` (`8` Events, `6/12` Mon.), `APAC` (`6.293 km` bis 5. Event / `NZ` `8.525 km`). |
| **H4** | **Kontinental-Mitteleuropa** liegt auf US-Niveau; **Inseln & Randlagen** ziehen EU hoch | **Belegt** | `HU 14`, `DE 15`, `PL 16`, `FR 17` vs. `SE 18`, `NO 18`, `RU 19`, `GB 21` (Insel), `FI 25` (Randlage). |
| **H5** | **Echte Turnier-Frequenz (`Finals / Jahr`)** unterscheidet schnelle & langsame Regionen | **Stark belegt** | Perfekte Rangfolge: `US_SOUTH` **`4,36`** (`14 Mon.`) · `US_WEST`/`EAST` **`4,00`** (`15`) · `US_MIDWEST` **`3,80`** (`18`) · `EU` **`3,43`** (`18`) · `APAC` **`2,55`** (`22`). |
| **H6** | **Echtes Reiseverhalten** (`Auslandsanteil` / `Subregions-Wechsel`) unterscheidet die Regionen | **Überraschend / nuanciert** | **Widerlegt für US Midwest:** Midwest reist **am meisten** in den USA (**`28,3 %`** außerhalb der Subregion vs. `US_WEST` nur **`11,2 %`**)! **Weltweit:** `EU` **`42,8 %`** Ausland (`79,6 %` in ≥ 2 Ländern) & `CA` **`44,5 %`** vs. `USA` nur **`4,5 %`** (`12,8 %` in ≥ 2 Ländern). |
| **H7** | **Corona- & Jahrgangs-Effekt (`2012–2015` vs. `2022–2025`)** verzerrt den Ländervergleich | **Stark belegt** | `EU` hat deutlich höheren `2016–2021`-Anteil (**`37,4 %`** vs. `NA` **`27,7 %`**). Vor Corona `NA 15` vs. `EU 20 Mon.`; ab `2022` nur noch `NA 11` vs. `EU 13 Mon.` (`US_MIDWEST` sogar **`10 Mon.`**!). `APAC` bleibt selbst ab `2022` langsamer (`19 Mon.`). *(Hinweis: junge Kohorten zeigen bislang nur die bereits Aufgestiegenen.)* |
| **H8** | **Punkte pro Finale / Anteil großer Events (Tier 4+ bei Top-5)** beschleunigt den Aufstieg | **Widerlegt** | Genau umgekehrt: `EU` holt **mehr** Ø-Punkte/Finale (`4,90` vs. `NA 4,71`) & **mehr Großevent-Anteil** unter Top-5 (**`63,7 %`** vs. `NA 46,9 %`), `APAC` sogar **`5,14`** (`SG 5,98`) — und beide sind trotzdem langsamer. Entscheidend ist die **Frequenz**, nicht einzelne Mega-Events. |

---

## 4. H5–H8-Auswertung (R2-Vollbestand, `n = 28.476`, `run 53013972663`)

*Bugfix bestätigt:* `BE` (`98` aktive Tänzer:innen) wird jetzt korrekt unter **`EU`** geführt.

### 4.1 Makroregionen & US-Subregionen (`drivers` auf `NOV → INT`)

| Region | `n` (`NOV→INT`) | Finals/J. (Med.) | Aktive F./akt. J. | Ausland % | ≥ 2 Länder % | Andere US-Subreg. | `2016–21`-Anteil | `2012–15` / `2022–25` | Ø Pkt/Finale | Top-5 Großevents % |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **`NA`** | `3.464` | **`4,24`** | `2,32` | `5,3 %` | `14,2 %` | `18,2 %` | `27,7 %` | `15` / **`11` Mon.** | `4,71` | `46,9 %` |
| **`EU`** | `1.965` | **`3,43`** | `2,10` | **`42,8 %`** | **`79,6 %`** | — | **`37,4 %`** | `20` / **`13` Mon.** | `4,90` | **`63,7 %`** |
| **`APAC`** | `338` | **`2,55`** | `1,79` | `31,0 %` | `65,4 %` | — | `32,0 %` | `24,5` / **`19` Mon.** | **`5,14`** | `45,5 %` |
| ↳ `US_SOUTH` | `991` | **`4,36`** | `2,41` | `3,8 %` | `8,9 %` | `23,6 %` | `28,3 %` | `15` / `10` Mon. | `4,74` | `44,3 %` |
| ↳ `US_WEST` | `1.944` | `4,00` | **`2,85`** | `14,9 %` | `31,3 %` | **`11,2 %`** | `29,6 %` | `16` / `12` Mon. | `4,79` | `53,3 %` |
| ↳ `US_EAST` | `793` | `4,00` | `2,44` | `17,6 %` | `38,3 %` | `20,7 %` | `28,5 %` | `15` / `12` Mon. | `4,67` | `42,6 %` |
| ↳ `US_MIDWEST` | `388` | `3,80` | **`1,98`** | `6,8 %` | `15,7 %` | **`28,3 %`** | `28,9 %` | `18` / **`10` Mon.** | `4,63` | `45,8 %` |

### 4.2 Auffällige Länder-Befunde
* **Starke Reiseländer in Europa (`≥ 2 Länder`):** Polen (`95,7 %` / `61,0 %` Ausland), Norwegen (`96,0 %` / `53,6 %`), Ungarn (`91,3 %` / `56,1 %`), Finnland (`88,5 %` / `49,2 %`), Deutschland (`87,7 %` / `47,7 %`).
* **Kontrast USA:** Nur **`4,5 %`** der US-Finals liegen im Ausland (**`12,8 %`** in ≥ 2 Ländern).
* **Australien (`AU`) vs. Singapur (`SG`)/Südkorea (`KR`):** `AU` bleibt meist im eigenen Land (`18,4 %` Ausland), `SG` (`53,1 %`) und `KR` (`50,2 %`) müssen für die Hälfte ihrer Finals über Landesgrenzen fliegen – und brauchen deshalb im Schnitt weniger verschiedene Turniere (`3,55–3,56` vs. `4,79` in den USA), aber mit deutlich höheren Ø-Punkten pro Finale (`5,40–5,98`).
* **Kanada (`CA`):** Im `2012–2015`-Jahrgang `41 Mon.` (`n = 18`), ab `2022` nur noch **`12 Mon.`** (`n = 25`) — bei **`44,5 %`** Auslandsanteil (`84,1 %` in ≥ 2 Ländern).

---

## 5. Ehrliche Datengrenzen & offene Fragen
* **Nicht messbar:** Einkommen, Reisebudget, Ticketpreise im internationalen Vergleich und Urlaubstage sind weder in der WSDC Registry noch vollständig in `events.json` enthalten → offen als Community-Frage lassen, nicht spekulieren.
* **APAC-Vorrunden:** Erst `n = 3` Turniere (`SG`, `KR`, `MY`) → nur als erster Einblick kennzeichnen.
* **WSDC-Regel Newcomer → Novice:** Die Stoppuhr startet ab dem *ersten Novice-Punkt* (ohne vorherige Newcomer-Phase einzurechnen).
* **0-Punkte-Prelims:** Nicht in der offiziellen WSDC Registry enthalten (deshalb die ergänzende 43-Event-Stichprobe aus `scoring.dance` und `eepro.com`).

---

## 6. Redaktionelle & UX-Entscheidungen aus dem Review
* **Prozentangaben immer alltagstauglich:** Statt nur „Finalquote“ immer *„Von 100 Starter:innen erreichen das Finale“* inkl. Alltagsverhältnis (`~1 von 6` vs. `~1 von 5`) und Rechenweg (`Finalplätze ÷ Starter:innen in der Vorrunde × 100`).
* **Keine mehrdeutigen Division-Spannen:** Nie `(25–36 %)` als scheinbare Differenz zwischen EU und NA schreiben — immer die echte Differenz pro Division nennen (`INT 27 vs. 25 %`, `ADV 30 vs. 29 %`, `ALS 36 vs. 36 %` = **`0,4–1,8 Prozentpunkte`** vs. `NOV` **`2,9 Punkte`**).
* **Keine unbewiesenen Reise-Behauptungen:** Erst auf Basis der H6-Messdaten aus dem R2-Snapshot Aussagen über Reisehäufigkeit treffen.
* **Fester 4-Schritt-Aufbau ohne Statistik-Jargon:** Fragestellung → Warum ist das wichtig? → Daten-Einblick → Key Message (technische Details ausschließlich in der aufklappbaren Methodik-Box).
* **Mobile UX für Reiter/Tabs:** Tab-spezifische **Key Message direkt unter den Reitern platzieren** (vor den langen Balkengrafiken), damit die Einordnung beim Umschalten ohne Scrollen sofort sichtbar ist.
