# Data Insights Teil 3 – Global Map of Progression (`/insights/wcs-regions/`)

> **Status:** Greenfield-Mockup freigegeben — bereit für App-Umsetzung `/insights/wcs-regions/` (Stand 31.12.2026)  
> **Mockup-Referenz (DE/EN):** [`docs/assets/insights-mockups/data-insights-3-wcs-regions.html`](./assets/insights-mockups/data-insights-3-wcs-regions.html)  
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
   * **`68` Turniere** aus zwei öffentlichen Scoring-Systemen:
     * **`scoring.dance` (`53` Events):** `36` EU über **`20` Länder** (`15 small / 14 medium / 7 large`), `13` NA (`US` + `CA`), `4` APAC (`SG`, `KR`, `MY`, ohne `AU`/`NZ`) — Skript: [`scripts/fetch-scoring-funnels.mjs`](../scripts/fetch-scoring-funnels.mjs)
     * **`eepro.com` (`15` US-Events):** abdeckend über alle **4 US-Subregionen** (`US_EAST`, `US_SOUTH`, `US_MIDWEST`, `US_WEST`, inkl. kleiner & mittlerer Lückenfüller) — Skript: [`scripts/fetch-eepro-funnels.mjs`](../scripts/fetch-eepro-funnels.mjs)
   * *Hinweis zu Story #2:* [`NoviceDivisionPage.tsx`](../src/pages/NoviceDivisionPage.tsx) filtert strikt `ev.region === 'EU'` und übernimmt die erweiterten `36` EU-Events dynamisch (TL;DR-Text & SSG-Snapshot wurden synchron auf `36` Events / `20,1 %` L vs. `17,0 %` F aktualisiert).
   * *Datenfix `333`:* `Asia WCS Open 2026` wurde von `KR` auf `SG` (`2026-04-16`) korrigiert.
   * *Datenfix `BE`:* Belgien (`98` aktive Tänzer:innen) wird in `wsdcAnalytics.ts` / `wsdcCommunityInsights.ts` künftig deterministisch `EU` statt `OTHER` zugeordnet.

---

## 2. Bisherige Kernbefunde (verifiziert am 31.12.2026)

### 2.1 Kontinente & US-Subregionen (`NOV → INT`, bis `ADV`, bis `ALS`)

| Region | Aktive | `NOV → INT` (Mon. / Finals) | Bis `ADV` (Mon. / Finals) | Bis `ALS` (Mon. / Finals) |
| :--- | :---: | :---: | :---: | :---: |
| **Nordamerika (`NA`)** | `5.299` | **`15` / `5`** (`n = 3.464`) | `35` / `13` | `54` / `25` |
| **Europa (`EU`)** | `5.138` | **`18` / `5`** (`n = 1.965`) | `43` / `13` | `67` / `25` |
| **Asien-Pazifik (`APAC`)** | `714` | **`22` / `5`** (`n = 338`) | `53` / `12` | `83` / `27` |
| ↳ `US_SOUTH` | `1.581` | **`14` / `5`** (`n = 991`) | `32` / `13` | `52` / `25` |
| ↳ `US_WEST` | `2.222` | **`15` / `5`** (`n = 1.944`) | `37` / `13` | `58` / `25` |
| ↳ `US_EAST` | `1.137` | **`15` / `5`** (`n = 793`) | `39` / `13` | `60` / `25` |
| ↳ `US_MIDWEST` | `645` | **`18` / `5`** (`n = 388`) | `41` / `14` | `62` / `28` |

*Zentrale Beobachtung:* Überall braucht man im Median exakt **`5` Punkte-Finals** bis Intermediate (`12–14` bis Advanced, `25–28` bis All-Star). Die Unterschiede stecken in der **Kalenderzeit**, nicht in der Zahl der nötigen Finals.

### 2.2 Kontinental-Mitteleuropa vs. Inseln & Randlagen (`NOV → INT`)
* **Auf US-Niveau (`14–17 Mon.`):** Ungarn (`14`), USA (`14`), Deutschland (`15`), Polen (`16`), Frankreich (`17`).
* **Langsamer (`18–25 Mon.`):** Schweden (`18`), Norwegen (`18`), Russland (`19`), Australien (`20`), Großbritannien (`21`), Südkorea (`22`), Singapur (`23`), Kanada (`24`), Neuseeland (`24`), Finnland (`25`).

### 2.3 Vorrunden & Finalquoten (`68` Events, `2025–2026`)
*Formel: `Finalplätze ÷ Starter:innen in der Vorrunde × 100` — „Von 100 Starter:innen erreichen das Finale“.*

| Division | **EU (`36` Events, `20` Länder)** | **NA (`28` Events)** | **APAC (`4` Events\*)** | Unterschied EU vs. NA |
| :--- | :--- | :--- | :--- | :---: |
| **`NOV`** | Ø `143` · **`18,4 %`** *(~1 von 5,4)* | Ø `145` · **`19,1 %`** *(~1 von 5,2)* | Ø `129` · **`20,9 %`*** *(~1 von 4,8)* | **`0,7` Prozentpunkte** |
| **`INT`** | Ø `75` · **`29,4 %`** *(~3 von 10)* | Ø `91` · **`25,2 %`** *(~1 von 4)* | Ø `82` · **`26,8 %`*** *(~1 von 3,7)* | `4,2` Prozentpunkte |
| **`ADV`** | Ø `51` · **`35,3 %`** *(~1 von 2,8 · 34 Ev.)* | Ø `69` · **`28,8 %`** *(~3 von 10 · 27 Ev.)* | Ø `58` · **`35,2 %`*** *(~1 von 2,8)* | `6,5` Prozentpunkte |
| **`ALS`** | Ø `37` · **`43,5 %`** *(~4 von 9 · 24 Ev.)* | Ø `51` · **`36,2 %`** *(~1 von 2,8 · 21 Ev.)* | Ø `40` · **`42,0 %`*** *(~4 von 10 · 3 Ev.)* | `7,3` Prozentpunkte |
| **`CHMP`** | Ø `19` · **`66,7 %`** *(~2 von 3 · 7 Ev.)* | Ø `33` · **`50,3 %`** *(~1 von 2 · 9 Ev.)* | — | `16,4` Prozentpunkte |

*\*Asien-Einblick (`SG`, `KR`, `MY` — ohne `AU`/`NZ`, da australische/neuseeländische Turniere bislang kein einheitliches öffentliches HTML-Archiv haben).*

**Stratifiziert nach Event-Größe (`NOV` EU vs. NA, nach tatsächlichen Novice-Vorrunden-Starter:innen):**
* `small` (`< 120`): EU **`24,7 %`** (`n = 17`, Ø `98`) vs. NA **`27,6 %`** (`n = 13`, Ø `89`)
* `medium` (`120–179`): EU **`18,8 %`** (`n = 12`, Ø `144`) vs. NA **`19,9 %`** (`n = 7`, Ø `149`)
* `large` (`≥ 180`): EU **`12,2 %`** (`n = 7`, Ø `253`) vs. NA **`13,4 %`** (`n = 8`, Ø `231`)
* *Untere-Tier-Kante-Sweet-Spot für Story #5 (`31.12.2026`, `36` EU-Events, WSDC Chart 5 Jan. 2026):* Bereits ab `40–79`/Rolle liegt **Tier 4** an (`15/12/10/8/6` + `1` Pkt. bis Platz 12; **`24–30 %` Finalchance**). **Tier 5** (`80–129`/Rolle: `20/16/14/12/10` + **`2` Pkt.** bis Platz 15) und **Tier 6** (`130+`/Rolle: `25/22/18/15/12` + **`2` Pkt.** bis Platz 15) vergeben zwar höhere Punkte, senken die Finalchance aber auf **`9,6–14,9 %`**. Rechnerisch stark ist jeweils der untere Rand einer Stufe (~`40–55`/Rolle in Tier 4, ~`80–90`/Rolle in Tier 5). *Fairness-Leitplanke:* Öffentlich nur das Prinzip erklären (inkl. Hinweis *Feldstärke ≠ Feldgröße*), **keine** „Hier holst du leicht Punkte“-Event-Tippliste veröffentlichen.

**Innerhalb Europas (`NOV`, `36` Events nach Subregion — Einordnung für H4):**

| EU-Subregion | Länder | Events | Ø Novice-Starter:innen | Finalquote gesamt | Leader / Follower |
| :--- | :--- | :---: | :---: | :---: | :---: |
| **Zentraleuropa** | `DE, AT, FR, NL, BE, CH, PL, HU, CZ` | `18` | `149` | **`17,7 %`** *(~1 von 5,6)* | `18,8 %` / `16,7 %` |
| **Nordics** | `SE, NO, FI` | `6` | **`168`** | **`16,0 %`** *(~1 von 6,2)* | `18,6 %` / `14,1 %` |
| **UK & Irland** | `GB, IE` | `4` | `130` | **`19,7 %`** *(~1 von 5,1)* | `20,8 %` / `18,7 %` |
| **Süd- & Südosteuropa** | `ES, IT, PT, SI, BG, RO` | `8` | `120` | **`22,2 %`** *(~1 von 4,5)* | `25,0 %` / `19,9 %` |

*Hinweis Leader vs. Follower (`NOV`):* EU `54,2 %` Follower (`+18,2 %` Überschuss; Finalquote L **`20,1 %`** vs. F **`17,0 %`**) — nahezu identisch zu NA `54,5 %` Follower (`+19,8 %`; L **`21,0 %`** vs. F **`17,6 %`**). APAC (`n = 4`): `54,9 %` Follower (L `23,2 %` vs. F `19,0 %`).

*Stabilitäts-Check `12 → 36 EU` & `3 → 4 APAC` (`31.12.2026`):* Durch die 25 zusätzlichen Events (insb. 12 bisher fehlende EU-Länder) sank das mittlere EU-Novice-Feld von `Ø 163` auf `Ø 143` (`16,2 % → 18,4 %`, L `17,1 % → 20,1 %`, F `15,5 % → 17,0 %`), sodass EU und NA insgesamt praktisch gleichauf liegen (`0,7` Punkte Abstand). Im größenbereinigten Vergleich (`small` / `medium` / `large`) blieb das Muster stabil (`1–3` Punkte Differenz). In den höheren Divisionen (`INT`–`CHMP`) zeigen die kleineren europäischen Szenen nun spürbar höhere Finalquoten als NA (`+4,2` bis `+16,4` Punkte).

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
* **APAC-Vorrunden:** **`n = 4` Turniere** (`SG`, `KR`, `MY`, ohne `AU`/`NZ`) → ehrlich als *Asien-Einblick* kennzeichnen.
* **WSDC-Regel Newcomer → Novice:** Die Stoppuhr startet ab dem *ersten Novice-Punkt* (ohne vorherige Newcomer-Phase einzurechnen).
* **0-Punkte-Prelims:** Nicht in der offiziellen WSDC Registry enthalten (deshalb die ergänzende `68`-Event-Stichprobe aus `scoring.dance` und `eepro.com`).

---

## 6. Redaktionelle & UX-Entscheidungen aus dem Review
* **Greenfield-Editorial-Entscheidung (31.12.2026 — höchste Leser- & YouTube-Retention):** Der 4-Schritt-Aufbau ist **streng konzeptionell** — niemals starre, wörtliche Dashboard-Label-Boxen (*„Fragestellung:“*, *„Warum ist das wichtig?“*, *„Key Message:“*, *„TL;DR“*, *„H1–H8“*, *„Makroregion“*, *„Stratifiziert“*, *„Kohorte“*) im sichtbaren Text drucken. Referenz-Umsetzung (DE/EN, runtime-geprüft): [`docs/assets/insights-mockups/data-insights-3-wcs-regions.html`](./assets/insights-mockups/data-insights-3-wcs-regions.html).
* **Freigegebene 6-Beat-Seitenarchitektur (2-Ebenen-„Umgekehrte Pyramide“):**
  1. **Hero + Interaktive „Wo tanzt du?“-Szene-Auswahl (`16` Länder/Regionen)** + 3-Karten-Kurzfassung (60-Sekunden-Einstieg mit persönlichem Bezug).
  2. **Beat 1:** Eine gemeinsame sortierte Rangliste über USA, Europa & APAC (`Novice → Intermediate` / `Bis All-Star`).
  3. **Beat 2:** Kalender-Irrtum (`81` EU vs. `78` NA vs. `9` APAC) + visueller **„Koffer-Faktor“** (`2+ Länder`).
  4. **Beat 3:** Interaktives **`10×10`-Punkteraster** (*„Stell dir 100 Novice-Tänzer:innen auf der Fläche vor“*) über `68` Events mit Größen-Schalter (`Alle 64` · `Klein` · `Mittel` · `Groß`) + Kurz-Einblick höhere Divisionen & Skandinavien vs. Südeuropa.
  5. **Beat 4:** Ruhiger Links/Rechts-Kontrast **„3 Mythen, die platzen — und 3 Dinge, die wirklich zählen“** (ohne H-Nummern).
  6. **Beat 5 & 6:** Warmes 3-Punkte-Fazit für das nächste Tanzjahr + eingeklappte sortierbare 15-Länder-Tabelle & Methodik-Box (*„Für Zahlen-Fans“*).
* **Konkrete Alltagsantwort („Was kannst du selbst tun?“):**
  1. **Frequenz statt Wohnort:** Der größte Hebel neben besser Tanzen ist, wie oft du im Jahr antrittst (`US_SOUTH` `4,36` Finals/J. vs. `EU` `3,43` vs. `APAC` `2,55`).
  2. **Muss ich umziehen? Nein (in Zentraleuropa):** `HU 14`, `DE 15`, `PL 16`, `FR 17 Mon.` liegen auf US-Niveau (`14–15 Mon.`). In Randlagen, Nordics oder `APAC` fängt Reisen fehlende lokale Events auf.
  3. **Kleine vs. große Events:** Auf kleinen Events (`< 120` Novice) erreicht etwa **1 von 4** das Finale, auf großen (`≥ 180`) nur etwa **1 von 8**. Einzelne Mega-Events bringen mehr Punkte pro Finale — aber nicht schnelleren Aufstieg (`H8` widerlegt).
  4. **Mythen-Check:** *„In Europa ist Novice viel schwerer“* → widerlegt (`18,4 %` vs. `19,1 %`, nur `0,7` Punkte Abstand). *„US Midwest reist weniger“* → widerlegt (`28,3 %` außerhalb der Subregion, Spitzenwert in den USA!).
* **Prozentangaben immer alltagstauglich:** Statt nur „Finalquote“ immer *„Von 100 Starter:innen erreichen das Finale“* inkl. Alltagsverhältnis (`~1 von 5,4` vs. `~1 von 5,2`) und Rechenweg (`Finalplätze ÷ Starter:innen in der Vorrunde × 100`).
* **Keine mehrdeutigen Division-Spannen:** Immer die echte Differenz pro Division nennen (`NOV` **`0,7` Punkte**, `INT` `4,2`, `ADV` `6,5`, `ALS` `7,3` Punkte — *EU vs. NA*).
* **Keine unbewiesenen Reise-Behauptungen:** Erst auf Basis der H6-Messdaten aus dem R2-Snapshot Aussagen über Reisehäufigkeit treffen.
* **Mobile UX für Reiter/Tabs:** Tab-spezifische Einordnung direkt unter den Reitern platzieren (vor den langen Grafiken), damit sie beim Umschalten ohne Scrollen sichtbar ist.

---

## 7. Nächste Schritte beim Wiederaufsetzen (App-Umsetzung & Video)
- [ ] Optionaler letzter Feinschliff an Texten/Grafiken im archivierten Mockup [`docs/assets/insights-mockups/data-insights-3-wcs-regions.html`](./assets/insights-mockups/data-insights-3-wcs-regions.html)
- [ ] Live-Preact-Seite `src/pages/WcsRegionsPage.tsx` + Routing `/insights/wcs-regions/` (`EN`, `/de/insights/wcs-regions/`, `/fr/...`, `/pl/...`) — Daten dynamisch aus `wsdc-community-insights.json` & `wsdc-round-funnels.json` (`0` D1-Reads)
- [ ] Statischer SSG-HTML-Snapshot + JSON-LD in `src/lib/insightsSsg.ts` + SEO-Check in `scripts/check-seo-integrity.mjs` + Hub-Karte auf `/insights/`
- [ ] `1200×630` OG-Bilder per `npm run og:all` (beide Brands falls relevant) + Playwright-Smoke-Test
- [ ] Optional danach: YouTube **WCS Data Story #4** (direkt aus den 5 visuellen Beats des Mockups ableitbar: Szene-Picker → `81 vs. 78` → `10×10`-Punkteraster → 3 Mythen vs. 3 Treiber)
