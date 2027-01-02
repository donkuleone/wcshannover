# Design Doc: Anonymisierte WSDC-Community-Analytics & Zeitreihen-Datenbasis („Unser Datenschatz“)

> **Status:** Living Doc / Konzept — **Backfill abgeschlossen, Phase 3 live & Video #23 `v1` EN/DE im Drive (31.12.2026)**  
> **Stand:** 31.12.2026  
> **Scope:** Aufbau einer 100 % anonymen, zeitreihenfähigen WSDC-Forschungsdatenbasis im privaten Cloudflare-R2-Bucket (`wcs-private`) als Fundament für publikumstaugliche **WCS Data Stories** auf `https://sugarpush.dance/insights/*` und YouTube ([`@sugarpushdance`](https://www.youtube.com/@sugarpushdance))  
> **Verwandte Dokumente:** [`docs/wsdc-points-konzept.md`](./wsdc-points-konzept.md) · [`docs/cloudflare-r2.md`](./cloudflare-r2.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md) · [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md) · [`docs/backlog.md`](./backlog.md) · [`GEMINI.md`](../GEMINI.md)

---

## 1. Vision & Strategische Einordnung („Unser Datenschatz“)

Mit unserer Strategie **„Geschichten aus den Daten“** (`Pull` statt `Push`) haben wir mit Data Story #1 (`youtu.be/Uyj1_KLIoWI`, `/insights/wsdc-progression/`) bereits gesehen, dass echte Community-Fragen organische Neugier wecken – ohne Werbegefühl.

Die bisherige Datenbasis (`public/data/pro-wsdc-history.json`, ~235 internationale Pros) deckt jedoch nur die **Pro-Spitze** ab (*Survivorship Bias*). Fragen, die **60–80 % der weltweiten Tänzer:innen** direkt betreffen – wie *„Wie lange bleibt man wirklich in Novice?“*, *„Wächst der Novice-Bauch seit Corona?“* oder *„Ist Europa anders als Nordamerika?“* –, lassen sich nur mit einem Blick über den **gesamten WSDC-Nummernkreis (`1` bis ca. `29.400+`)** ehrlich beantworten.

### Erste Validierung aus der Vorschau-Stichprobe (30.12.2026, `n = 575`)
Bereits eine kleine geschichtete Zufallsstichprobe (`600` IDs, `575` gültige Profile, `0` Rate-Limits, `±4,1 %` Fehlermarge) lieferte überraschende Muster:
* **`63,0 %`** aller registrierten Tänzer:innen (**`62,1 %`** der aktiven 2023–2026) stehen in **Novice**.
* Bei Aufsteiger:innen liegt die typische Mitte ab dem **1. Novice-Punkt bis Intermediate** bei nur **`12,0 Monaten`** (vs. `10,0 Monaten` bei unseren Pros) – praktisch gleichauf zwischen Leader (`11,5`), Follower (`12,0`), Europa (`12,0`) und Nordamerika (`12,0`).
* In der Kohorte **`2015–2019`** sind jedoch **`32,7 %`** mit einem Median von nur **`2 Punkten`** inaktiv geworden – und jeder Zehnte braucht über **`3,4 Jahre`**.

### Verifizierte Vollbestand-Erkenntnisse (31.12.2026, `n = 28.476`)
Nach dem erfolgreichen Komplett-Backfill (Welle 1 `run 52926845828` + Welle 2 `run 52931785961`, `0` Fehler, automatisch in Phase `rolling` bei `maxKnownId = 29.736`) hat `mode=build-insights` (`run 52936480703`, `1,3 s`) die erste vollständige Aggregat-Datei **`public/data/wsdc-community-insights.json`** (`20,6 KB`, Commit `3dbaf88`) erzeugt:
* **Snapshot- & Dateigrößen:** Privates R2-Objekt `wcs-private/wsdc-analytics/snapshot.json.gz` = **`965,8 KB` gezippt** / **`6,83 MB` ungezippt** (~7× Kompression) · **28.476** Tänzer:innen (`11.353` aktiv in den letzten 3 Jahren) · **202.931** Punkte-Finals · **367** Events.
* **Aktueller Division-Stack:** Newcomer `1.454` · **Novice `18.272` (`64,2 %`)** · Intermediate `4.627` · Advanced `2.798` · All-Star `1.129` · Champion `196`.
* **Novice → Intermediate („Novice Hell“, `n = 5.781` Aufsteiger:innen):** Median **`16 Monate`** & **`5` Punkte-Finals** (Mittelwert `23,5 Mon.`) · schnellstes Viertel ≤ **`9 Mon.`** · oberes Viertel **`29 Mon.`** · jeder Zehnte ≥ **`51 Mon.`** (`39,7 %` in ≤ 4 Finals; `19,2 %` über 3 Jahre). **Leader vs. Follower deckungsgleich:** beide Median `16 Mon.` (`n = 2.640` / `3.141`, über 3 J.: `20,1 %` vs. `18,5 %`).
* **Reife Kohorte `2015–2019` (`n = 4.480`):** **`46,2 %`** aufgestiegen · **`7,5 %`** weiterhin aktiv in Novice · **`46,4 %`** in Novice pausiert/aufgehört *(Median **`5 Punkte`** aus **`2 Finals`**)* — Leader (`45,8 %` / `7,8 %` / `46,4 %`) und Follower (`46,5 %` / `7,2 %` / `46,3 %`) nahezu identisch.
* **Startjahrgänge (Kontext beobachten!):** `2012–2015` Median **`18 Mon.`** (`19,3 %` > 3 J.) · `2016–2019` **`19 Mon.`** (`31,3 %` > 3 J., Pandemie-Pause) · `2020–2021` **`23 Mon.`** (`30,5 %` > 3 J.) · `2022–2023` **`15 Mon.`** · `2024–2025` **`11 Mon.`** *(junge Kohorten zeigen bislang nur die bereits Aufgestiegenen – Langsamere laufen noch)*.
* **Alle Divisions-Übergänge (Median-Dauer / Median-Finals):** `NEW→NOV` **12 Mon.** / 2 Finals (`n=4.732`) · `NOV→INT` **16 Mon.** / 5 (`n=5.742`) · `INT→ADV` **20 Mon.** / 9 (`n=2.461`) · `ADV→ALS` **26 Mon.** / 14 (`n=826`) · `ALS→CHMP` **40 Mon.** / 32,5 (`n=112`).
* **Dual-Role-Welle (`yearlyDivisionStack`):** `2012`: `1` Person (`0,0 %`) → `2019`: `32` (`0,7 %`) → `2022`: `200` (`6,3 %`) → `2025`: `608` (`9,5 %`) → `2026`: **`666` (`9,7 %`)** bei `6.868` aktiven Tänzer:innen!
* **Regionen & US-Subregionen (`NOV→INT` / bis `ALS`):** **Nordamerika** (`5.240` aktiv) `15` / `54 Mon.` · **Europa** (`5.136` aktiv — fast gleich groß!) `18` / `67 Mon.` · **APAC** (`713` aktiv) `22` / `86 Mon.`. In den USA: **US South** `14` / `52` · **US West** `15` / `58` · **US East** `15` / `60` · **US Midwest** `18` / `62 Mon.`. Top-Länder (`NOV→INT`): HU/US `14` · DE `15` · PL `16` · FR `17` · SE `18` · RU `19` · AU `20` · GB `21` · CA `24 Mon.`.
* **Frequenz vs. Event-Größe (`eventSizeAndFrequency`):**
  * **Turnier-Frequenz (`byFrequency`, Punkte-Finals/Jahr auf dem Weg `NOV→INT`):** Alle drei Gruppen brauchen im Median **`5` Punkte-Finals** — aber **selten** (`< 2,5`/J., Ø `1,6`, `n=1.389`) dauert **`40 Mon.`**, **normal** (`2,5–4,5`/J., Ø `3,4`, `n=1.450`) **`18 Mon.`** und **sehr häufig** (`≥ 4,5`/J., Ø `6,8`, `n=2.034`) nur **`9 Mon.`**. *(Analog bis `ALS`: `120` vs. `82` vs. `44 Mon.` bei `21–25` Finals.)*
  * **Event-Größe (`byAvgTier`, Ø-WSDC-Tier der Events):** In der aktuellen Schwellenwert-Definition (`≤ 2,2` small / `2,2–3,2` mixed / `> 3,2` large) landen **`96,2 %`** in `small` (Ø-Tier `1,40`) und nur **`3,8 %`** in `mixed` (Ø-Tier `2,46`); **vor Phase 3 nachkalibrieren**, falls Small- vs. Large-Tiers als eigene Grafik erscheinen sollen.

---

## 2. Warum Cloudflare R2 statt Cloudflare D1? (Architektur & Free-Tier-Bilanz)

| Kriterium | **Cloudflare R2 (`wcs-private`)** *(Empfehlung)* | **Cloudflare D1 (`sugarpush-events`)** |
| :--- | :--- | :--- |
| **Free-Tier-Schreiblimit** | **1 Mio. Class-A-Ops / Monat** → 1 nächtlicher Snapshot = **~30 Writes / Monat** (`< 0,003 %`) | **100.000 `rows_written` / Tag** → 29.400 Tänzer + ~220.000 Ergebniszeilen + Indizes sprengen das Tageslimit sofort |
| **Free-Tier-Leselimit** | **10 Mio. Class-B-Ops / Monat** → 1 Datei-Read pro Sync = **~30 Reads / Monat** | **5 Mio. `rows_read` / Tag** → jede Auswertungs-Query scannt leicht 200.000+ Zeilen |
| **Speicherbedarf** | **~3–5 MB** gezipptes JSON (aus **10 GB Free Tier** = `0,05 %`) | Bläht die produktive Event-DB unnötig um ~250.000+ Forschungszeilen auf |
| **Ad-hoc-SQL / Auswertung** | Lokal oder in GitHub Actions in **`< 1 Sek.`** in In-Memory SQLite / DuckDB / Python ladbar | Kostet live D1-Reads & Index-Pflege bei jeder neuen Frage |
| **Betriebs- & Datenschutz-Trennung** | Strikte Trennung: Produktive Event-/Pro-DB bleibt schlank; Forschungs-Snapshot liegt privat ohne Public URL (**1-Datei-Löschung** jederzeit möglich) | Vermischt operative App-Daten mit pseudonymisierten Forschungsdaten in derselben Datenbank |
| **Laufzeitkosten** | **0 €** (`0` D1-Reads, `0` D1-Writes, `0` Worker-Calls) | Risiko auf Limit-Überschreitung & Konflikt mit `D1-Query-Sparsamkeit` (`GEMINI.md`) |

**Fazit:** D1 ist unsere *Single Source of Truth* für sich häufig ändernde, einzeln abgefragte App-Daten (Events, Kurse, Übersetzungen, Pros, Pinnwand). Ein kompakter, nur nachts aktualisierter Forschungs-Datensatz für Batch-Auswertungen gehört architektonisch sauber als **einzelnes komprimiertes Objekt (`wcs-private/wsdc-analytics/snapshot.json.gz`)** in den **privaten Cloudflare-R2-Bucket (`wcs-private`)**.

---

## 3. Zwei-Schichten-Datenschutz & Fairness-Leitplanken

### 3.1 Strikter Zwei-Schichten-Aufbau (DSGVO-sauber)
1. **Null-Namen-Regel (hart im Sync-Skript):** `first_name` und `last_name` aus der WSDC-Antwort werden direkt im Arbeitsspeicher verworfen und **niemals** auf Disk, in Logs, nach R2 oder nach Git geschrieben.
2. **Schicht 1 – Privater Forschungs-Snapshot (`wcs-private`, nicht öffentlich):**
   * Enthält numerische `wsdc_id` ausschließlich als technischen Update-Schlüssel plus Rolle, Division und Event-Punkte-Tupel.
   * **Keine** Public URL, **kein** Commit ins öffentliche Git-Repository, **kein** Export in D1 oder API-Endpunkte.
3. **Schicht 2 – Öffentliche Aggregat-JSONs (`public/data/wsdc-community-insights.json`, ~50–100 KB):**
   * Ausschließlich fertig berechnete Summen, Jahrestrends, Verteilungen und Gruppen **ab Mindestgröße `k ≥ 15` Tänzer:innen**.
   * Keine Rückschlüsse auf Einzelpersonen möglich – 100 % anonym und `Static-First` beim Build ausgeliefert.

### 3.2 Fairness gegenüber `points.worldsdc.com`
Die frühere Selbstbeschränkung in [`docs/wsdc-points-konzept.md`](./wsdc-points-konzept.md) (§ 7 & § 8, *„kein Bulk-Crawling“*) gilt weiterhin für öffentliche Einzelprofile, Live-Suche und D1. Für diesen **privaten, rein aggregierten Forschungs-Snapshot** dokumentieren wir bewusst eine faire, schonende Ausbaustufe:
* **`robots.txt`:** Auf `https://points.worldsdc.com/robots.txt` ist `Disallow:` leer (Abrufe sind nicht untersagt).
* **Transparenter `User-Agent`:** `SugarPush-Community-Analytics/1.0 (+https://sugarpush.dance)` — keine Verschleierung.
* **Striktes Tempo-Limit:** Maximal **~1–2 Requests/Sekunde**, gedeckelt auf **~2.100 IDs pro nächtlichem Lauf** (≈ 20 Minuten einmal täglich).
* **Sofortiger Sicherheitsabbruch:** Bei HTTP `429`, `403` oder wiederholten `5xx` bricht der Lauf sofort mit sauberem Resume-Cursor ab (kein Retry-Sturm).
* **Optionale Transparenz (`WCA-E7`):** Freundliche kurze Info-Mail an den WSDC-Kontakt über das gemeinnützige, werbefreie Community-Forschungsprojekt.

### 3.3 Ehrliche Datengrenze (0-Punkte-Prelims & Newcomer-Regel)
Die offizielle WSDC Registry erfasst ausschließlich **punktende Jack-&-Jill-Finals**. Punktelose Prelims davor oder dazwischen sind nicht enthalten. Auf ein Scraping kommerzieller Scoring-Portale wie `scoring.dance` verzichten wir bewusst (lückenhafte Event-Abdeckung, fehleranfälliges Namens-Matching ohne WSDC-ID & keine öffentliche API). Diese Grenze wird in jeder Data Story offen benannt – und als ehrliche Community-Frage an die Zuschauer:innen zurückgegeben.

* **Optionale Zukunftsidee – Prelims & Semis über Kooperation (31.12.2026):** Teilnahme-Daten *vor* dem Finale würden eine enorme zusätzliche Dimension liefern (echter Aufwand hinter „5 Punkte-Finals“, Weiterkommen-Quote pro Division, „knapp vorbei“ / Alternates sowie Unterscheidung zwischen *selten unterwegs* und *oft gestartet ohne Punkte*). **Timing-Entscheidung:** Bewusst **noch nicht** sofort an `scoring.dance` herantreten — zuerst 2–3 starke, ehrliche Data Stories veröffentlichen, damit bei einer späteren, wertschätzenden Anfrage für eine kleine anonymisierte Auswertung schon konkrete Qualität sichtbar ist.

* **WSDC-Regel Newcomer → Novice (dokumentiert am 31.12.2026):** **Ohne** Newcomer-Punkt darf man bereits freiwillig in Novice starten; **sobald man mindestens 1 Newcomer-Punkt hat, *muss* man Novice tanzen.** Da unsere Novice→Intermediate-Stoppuhr in `src/lib/wsdcCommunityInsights.ts` aktuell ab dem **ersten *Novice*-Punkt** (`firstIdx.NOV`) läuft (nicht schon ab dem ersten *Newcomer*-Punkt `firstIdx.NEW`), kann die gefühlte Zeit in Novice für Tänzer:innen, die über Newcomer kamen, einige Monate länger sein als ausgewiesen *(vgl. `Newcomer → Novice` Median `12 Mon.`)*. In der Methodik-Box jeder Novice-Auswertung offen benennen.

### 3.4 Zurückhaltender 12-Event-Stichprobenplan (`scoring.dance`, 31.12.2026)
Um die echte Hürde **Prelim → Semi → Finale** (inkl. `Leader vs. Follower`-Feldgrößen) sauber zu messen, **ohne** `scoring.dance` zu belasten oder Namen zu speichern, ist ein einmaliges, besonders schonendes *Gentle Sampling* über genau **12 europäische WSDC-Events (`2025–2026`)** vorgesehen (`~100–120` Seitenabrufe gesamt).

**Fairness-Guardrails:**
* `robots.txt` vorab prüfen und bei `403` / `429` sofort abbrechen (kein Retry-Sturm).
* Einmalig, sequenziell, **1 Request alle `3–5 Sekunden`** (~8–10 Min. Laufzeit), kein Cron-Job.
* Ehrlicher `User-Agent`: `SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)`.
* **Zero PII:** Sofort im Arbeitsspeicher nur Zählwerte pro Runde/Division/Rolle extrahieren; **kein einziger Name** wird gespeichert.
* Sichtbare Quellenangabe & Backlink auf `scoring.dance` in jeder Auswertung.

**Ausgewählte 12-Event-Stichprobe (3 Größenklassen, 8 Länder):**
| Größenklasse | Event | Land | Datum | `scoring.dance`-ID | Starter:innen gesamt |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Klein | WCSParty 2026 | AT | 2026-09-17 | [`441`](https://scoring.dance/events/441/results/) | `223` |
| Klein | Swing Creation Hamburg | DE | 2026 | [`436`](https://scoring.dance/events/436/results/) | `227` |
| Klein | Swing Resolution 2026 | UK | 2026-01-23 | [`336`](https://scoring.dance/events/336/results/) | `227` |
| Klein | Swing of Music 2026 | AT | 2026-05-07 | [`409`](https://scoring.dance/events/409/results/) | `249` |
| Mittel | Neverland Swing 2025 | NL | 2025-06-26 | [`270`](https://scoring.dance/events/270/results/) | `266` |
| Mittel | Global Grand Prix WCS 2026 | FR | 2026-09-18 | [`428`](https://scoring.dance/events/428/results/) | `330` |
| Mittel | Santa Swing 2025 | PL | 2025-12-11 | [`328`](https://scoring.dance/events/328/results/) | `348` |
| Mittel | Spring Time Swing 2026 | DE | 2026-04-30 | [`383`](https://scoring.dance/events/383/results/) | `390` |
| Groß | French Open 2026 | FR | 2026-05-13 | [`391`](https://scoring.dance/events/391/results/) | `467` |
| Groß | UK WCS Championships 2025 | UK | 2025-03-27 | [`201`](https://scoring.dance/events/201/results/) | `468` |
| Groß | SwingVester 2025/26 | AT | 2025-12-31 | [`349`](https://scoring.dance/events/349/results/) | `649` |
| Groß | Budafest 2026 *(Ersatz: German Open 2026 [`425`](https://scoring.dance/events/425/results/), King Swing 2026 [`373`](https://scoring.dance/events/373/results/))* | HU | 2026-01-06 | [`354`](https://scoring.dance/events/354/results/) | laut Eventseite |

**Zukunftssicheres Zielformat (`public/data/wsdc-round-funnels.json`, skaliert von `12` → `500+` Events):**
```json
{
  "version": 1,
  "generatedAt": "2026-12-31T12:00:00Z",
  "source": "scoring.dance",
  "collectionMode": "gentle-sample-v1",
  "sampleScope": {
    "eventsCount": 12,
    "region": "EU",
    "yearRange": [2025, 2026]
  },
  "events": [
    {
      "sourceId": "354",
      "sourceUrl": "https://scoring.dance/events/354/results/",
      "name": "Budafest 2026",
      "countryCode": "HU",
      "date": "2026-01-06",
      "sizeBucket": "large",
      "totalEventDancers": null,
      "divisions": [
        {
          "division": "NOV",
          "roles": {
            "L": { "prelim": 0, "semi": 0, "final": 0, "alternates": null, "tier": null },
            "F": { "prelim": 0, "semi": 0, "final": 0, "alternates": null, "tier": null }
          }
        }
      ]
    }
  ]
}
```
*Wenn später nach einem Gespräch mit Andreas mehr Events dazukommen, bleibt das Schema unverändert — nur `collectionMode` wechselt auf `"partner-export-v1"` und `sampleScope` wächst mit.*

**Abgeschlossen – Vorher-/Nachher-Vergleich vor Corona (`31.12.2026`, `9` Events in `public/data/wsdc-round-funnels-historical.json`):**
* **`8` exakte Vergleichspaare (`2019/2020 → 2026`)** + *Bavarian Open 2019* (`23`): **`1.003` Novice-Starter:innen (`22,1 %` Finale) → `1.600` (`14,9 %` Finale) = `+59,5 %` Wachstum!** Besonders stark in den USA (*US Open* `+124 %`, *Capital Swing* `+102 %`, *DCSX* `+101 %`, *MADjam* `+79 %`, *ASC* `+58 %`, *Philly* `0 %`) gegenüber Europa (*Budafest* `256 → 349`, `+36 %`; *West in Lyon* `127 → 165`, `+30 %`). Sauber getrennt von `wsdc-round-funnels.json`, damit Story #2/#3 unverfälscht `2025–2026` bleiben.

**Erweiterung für Data Insights Teil 3 (`31.12.2026`, `79` Events):**
* `public/data/wsdc-round-funnels.json` umfasst inzwischen **`79` Zero-PII-Events (`2025–2026`)**: **`61`** aus `scoring.dance` (`43` EU über `20` Länder, `14` NA inkl. Ostkanada *BTO Open*, `4` APAC `SG/KR/MY`) plus **`18`** aus `eepro.com` (`17` US über alle 4 Subregionen + *Paris Swing Classic 2026* `FR`, [`scripts/fetch-eepro-funnels.mjs`](../scripts/fetch-eepro-funnels.mjs)). Vollständige Hypothesen-Matrix & Ergebnisse: [`docs/data-insights-3-wcs-regions.md`](./data-insights-3-wcs-regions.md).

---

## 4. Minimales Datenmodell (Zeitdimension als Kern)

Nur **zwei kompakte Strukturen** genügen, um nahezu jede historische und aktuelle Frage zur WCS-Welt zu beantworten:

```json
{
  "generatedAt": "2027-01-15T04:15:00Z",
  "maxId": 29510,
  "events": {
    "276": ["DE", "EU", "Hamburg, Germany", ""],
    "222": ["PL", "EU", "Gdansk, Pomorskie, Poland", ""],
    "501": ["US", "NA", "Burbank, CA, USA", "US_WEST"]
  },
  "dancers": {
    "18678": {
      "r": "L",
      "req": "ADV",
      "ry": 2026,
      "c": [
        [201903, 276, "NOV", "L", "4", 8],
        [201906, 222, "NOV", "L", "4", 8],
        [202403, 292, "INT", "L", "5", 6]
      ]
    }
  }
}
```

* **`events[eventId]`:** `[country_code, region (EU/NA/APAC/LATAM/OTHER), location_raw, usRegion (US_WEST/US_EAST/US_MIDWEST/US_SOUTH/"")]` — einmalig normalisiert, erlaubt sofortige Kontinent-, Länder- und US-Regionen-Auswertungen.
* **`dancers[id]`:**
  * `r`: Dominante Rolle (`"L"` / `"F"`)
  * `req`: Aktuelle Pflicht-Division (`NEW`/`NOV`/`INT`/`ADV`/`ALS`/`CHMP`)
  * `ry`: `recent_year` (steuert das smarte rollierende Update!)
  * `c`: Kompakte Liste **beider Rollen** (Primary + Secondary) als `[YYYYMM, eventId, division, role, result, points]`.

**Warum genau diese Struktur unser größter Schatz ist:**
Weil jedes Ergebnis einen Monats-Zeitstempel (`YYYYMM`) trägt, können wir den **exakten Division-Stack für jedes einzelne Kalenderjahr (`2010–2026`) rekonstruieren**: Welche Division hatte jede:r aktive Tänzer:in *damals* in 2015 vs. 2019 vs. 2022 vs. 2026?

---

## 5. Schonender Sync- & Update-Plan (14-Tage-Aufbau + Rollierendes Update)

### Phase A – Einmaliger Aufbau (~14 Nächte)
* **GitHub Action (nächtlicher `cron`):** lädt `snapshot.json.gz` + `state.json` (Resume-Cursor) aus `wcs-private`.
* Fragt **~2.100 IDs** in schonendem Tempo (`~1–2 Req/s`, ≈ 20 Min.) ab, verwirft sofort alle Namen, speichert den aktualisierten Snapshot zurück nach `wcs-private`.
* Nach **14 Nächten** liegt der komplette, anonyme Vollbestand (~29.400 IDs, ~3–5 MB gezippt) sauber vor.

### Phase B – Smartes rollierendes Update (nie wieder alle 29.400 auf einmal!)
| Gruppe | Anteil ca. | Update-Strategie | Dauer / Last |
| :--- | :---: | :--- | :--- |
| **Neue IDs** (`> max_id`) | ~200–400 / Monat | 1× wöchentlich ab `max_id + 1` aufwärts tasten, bis 20 leere IDs in Folge | ~2 Min. / Woche |
| **Aktive Tänzer:innen** (`ry >= aktuelles Jahr − 2`) | ~10.000–12.000 | Rollierende Tages-Scheibe (~1.000 aktive IDs / Nacht → Voll-Refresh alle ~2 Wochen) | < 10 Min. / Nacht |
| **Historisch Inaktive** (`ry < aktuelles Jahr − 2`) | ~55 % der Registry | Nur 1–2× pro Jahr in ruhigen Scheiben gegenprüfen (fängt Comebacks auf) | vernachlässigbar |

Die öffentlichen Aggregat-JSONs (`public/data/wsdc-community-insights.json`) werden anschließend monatlich (oder bei neuen Data Stories) per Build-Skript frisch berechnet.

---

## 6. Publikumstaugliches Storytelling (Kein Statistik-Jargon!)

> **Verbindliche Sprachregel für alle `/insights/*`-Seiten & YouTube-Videos:** Normale Tänzer:innen sollen sich sofort wiederfinden – keine Lehrbuch-Begriffe in Überschriften, KPI-Karten oder Sprechertexten!

| Technischer Begriff *(nur in ausklappbarer Methodik-Box)* | Publikumstaugliche Formulierung *(UI & Video)* |
| :--- | :--- |
| `P25` | **„Das schnellste Viertel schafft es in …“** |
| `Median` / `P50` | **„Jeder Zweite braucht etwa …“** *(die typische Mitte)* |
| `P75` | **„Für drei von vier dauert es bis zu …“** |
| `P90` | **„Jeder Zehnte braucht über …“** |
| `IQR` (Interquartilsabstand) | **„Die typische Spanne für die meisten“** |
| `Left-Censoring` | **„Tänzer:innen, die schon vor Beginn der digitalen Liste aktiv waren“** |
| `Margin of error` | *(entfällt beim Vollbestand weitgehend; bei Stichproben schlicht „ungefähre Schwankung“)* |

### Verbindlicher 4-Schritt-Aufbau (Guardrails für jeden Report & jede Kern-Box, 31.12.2026)
> *Wichtige Präzisierung (31.12.2026, Leser- & YouTube-Retention):* Die 4 Schritte sind ein **konzeptioneller Erzählbogen** — **niemals** als starre, wörtliche Template-Boxen (*„Fragestellung:“*, *„Warum ist das wichtig?“*, *„Key Message:“*, *„H1–H8“*, *„Makroregion“*, *„Stratifiziert“*) im sichtbaren Text ausgeben. Stattdessen natürlich und magazinartig schreiben (Referenz: [`docs/assets/insights-mockups/data-insights-3-wcs-regions.html`](./assets/insights-mockups/data-insights-3-wcs-regions.html)).
1. **Fragestellung:** Mit einer echten, verständlichen Frage aus der Community starten (*z. B. „Geht es in den USA wirklich schneller?“*).
2. **Warum ist das wichtig?** Kurz spürbar machen, *warum* wir genau diese Frage stellen (welches Gefühl, Gerücht oder welchen typischen Denkfehler wir prüfen).
3. **Ehrlicher Daten-Einblick:** Zahlen ruhig und sauber einordnen — ehrliche Skalen (z. B. `0–100 %` bei Anteilsbalken), keine irreführenden `0,0 %` bei noch unreifen Jahrgängen (`—*` mit Fußnote), zeitlich exakte Abgrenzung (z. B. Startjahrgang `2016–2019` vs. Event-Pause `2020–2021`) sowie griffige Merkhilfen (*„Drittel-Regel“*, *„fast jeder Fünfte“*).
4. **Key Message:** Jedes Kapitel schließt mit einem klaren, faktenbasierten, alltagstauglichen Merksatz, der die Frage direkt beantwortet; oben fasst ein kurzer 60-Sekunden-Einstieg das Gesamturteil zusammen.

### Verbindlicher 2-Ebenen-Seitenaufbau („Umgekehrte Pyramide“, 31.12.2026)
* **Ebene 1 — Oben: 60-Sekunden-Überblick für alle Tänzer:innen:**
  1. **Fragestellung & Warum ist das wichtig?** (2–3 Sätze: welches Gerücht oder Gefühl prüfen wir — und warum ist das für die eigene Planung relevant?)
  2. **Fazit auf einen Blick (TL;DR):** 4 kurze, ehrliche Kernantworten ohne Fachsprache.
  3. **Konkrete Stellschrauben & Mythen-Check („Was kannst du selbst tun?“):** klar und alltagstauglich beantworten (*z. B. Turnier-Frequenz, Umziehen/Reisen, kleine vs. große Events, welche Mythen stimmen / nicht stimmen*).
  4. **4 kompakte KPI-Karten + sauberer Übergang:** *„↓ Tiefer eintauchen: So leiten wir das aus den Daten her“* (mit Sprunglinks zu den Detail-Kapiteln).
* **Ebene 2 — Unten: Detaillierte Analyse & Herleitung für Neugierige & Daten-Fans:**
  * Interaktive Diagramme, Hypothesen-Checks, Vorrunden-Trichter, Ländertabellen und ganz unten die aufklappbare Methodik-Box.
  * **Mobile-UX-Regel für Reiter/Tabs:** Tab-spezifische **Key Message direkt unter den Reitern platzieren** (vor den Grafiken), damit die Einordnung beim Umschalten ohne Scrollen sichtbar ist.
  * **Referenz-Vorlage für künftige Reports *(Rolf-Freigabe 01.01.2027)*:** Der Aufbau und die ruhige, magazinartige Optik von **Report 3** ([`src/pages/WcsRegionsPage.tsx`](../src/pages/WcsRegionsPage.tsx) — persönlicher Einstieg / *„Wo tanzt du?“*, schlanke Erzähl-Beats mit starken Visuals wie `10×10`-Punkteraster & Balken, `Mythen vs. echte Treiber`, und erst ganz unten der **aufklappbare Daten-Deep-Dive + Methodik**) gelten ab sofort als **bevorzugte Stil-Referenz** für alle kommenden `/insights/*`-Reports.

### Verbindlicher 4-Story-Fahrplan (schlank geschnitten, 31.12.2026)
1. **Story #3 *(live auf `/insights/novice-division/`, EN/DE/FR/PL)* — „Novice Hell – Myth or Reality?“:** Bewusst **schlank & spoilerfrei** — `64,2 %` Novice, `16 Mon.` Median / `5 Finals`, Verteilung, **Leader = Follower (`16 vs. 16`)**, reife Kohorte `2015–2019` (`46,2 %` aufgestiegen, `7,5 %` aktiv, `46,4 %` pausiert), Startjahrgänge, kompakter Stufen-Vergleich & kurzer Frequenz-Impuls (`9 vs. 18 vs. 40 Mon.`). *(Ohne Regionen-Spoiler, ohne Dual-Role-Welle, ohne Jahres-Slider.)*
2. **Story #4 *(geplant)* — „Weltkarte des Fortschritts: US vs. Europa vs. APAC“** (`/insights/wcs-regions/`): Länder- & US-Subregionen-Split auf dem Vollbestand (`EU 5.136 ≈ NA 5.240`; `US South 14/52`, `US West 15/58`, `US East 15/60`, `US Midwest 18/62`, `EU 18/67`, `APAC 22/86 Mon.`) plus ehrlicher Hinweis zur Annäherung Heimatregion über Event-Orte.
3. **Story #5 *(geplant)* — „What Actually Moves You Up Faster (Besides Dancing Better)? — Levers & Myths Checked“** (`/insights/event-size/` o. Ä.): Umfasst den Vergleich **„überwiegend kleine Events“ vs. „mit großen Events im Mix“** als einen von 6 geprüften Hebeln & Mythen neben **Frequenz**, **Standort & Reisen**, **Rolle & Dual-Role**, **Newcomer-Umweg vs. direkter Novice-Start** sowie **Saison/Collision Weekends & Konstanz** (inkl. konsistentem Regel-Zeitfenster ab `2022`). **Untere-Tier-Kante-Sweet-Spot (`31.12.2026`, WSDC Chart 5 Jan. 2026):** **Tier 4** (`40–79`/Rolle: `15/12/10/8/6` + `1` Pkt. bis Platz 12; **`25–30 %` Finalchance**) vs. **Tier 5** (`80–129`/Rolle: `20/16/14/12/10` + **`2` Pkt.** bis Platz 15) & **Tier 6** (`130+`/Rolle: `25/22/18/15/12` + **`2` Pkt.**; **`10–14 %` Finalchance**) — rechnerisch stark jeweils am unteren Rand einer Stufe (`~40–55` bzw. `~80–90`/Rolle). Öffentlich nur das **Prinzip** erklären (inkl. *Feldstärke ≠ Feldgröße*), **keine** Event-Tippliste veröffentlichen.
4. **Story #6 *(geplant · Bonus-Schatz)* — „Die Dual-Role-Welle & die lebendige Pyramide (`2012–2026`)“:** Eigene schlanke Story mit dem interaktiven **Jahres-Slider (`2012–2026`)** und dem starken Aufhänger **`0,7 %` (2019) → `9,7 %` (2026)** Dual-Role-Anteil über alle aktiven Turniertänzer:innen! **Zusätzliche Prüffrage *(Community-Hinweis `r/WestCoastSwing`, 02.01.2027)*:** Haben erfahrene **Follower, die off-role in Novice leaden (`F→L`)**, tatsächlich einen deutlichen Vorteil, während **Leader off-role als Follower (`L→F`)** im Schnitt sogar *schlechter* abschneiden? *(Im `wsdc-prelim-starts.json` sind die Richtungen bisher nur gezählt: `FtoL 882` vs. `LtoF 624`; ein Richtungs-Split in `wsdc-dataset-b-aggregator.mjs` + im Voll-Snapshot aus R2 steht noch aus. Vorab-Stichprobe auf `pro-wsdc-history.json` ist mit `n = 9` vs. `n = 5` zu klein für eine Aussage.)*
5. **Option #7 *(neu möglich seit `375`-Event-Vollausbau, 01.01.2027)* — „Vor-/Nach-Corona-Special (`2019 → 2026`): War es früher wirklich einfacher?“:** Direkte Vergleichspaare (`EU` & `US`, u. a. *Budafest, Bavarian Open, German Open, Neverland, Warsaw Halloween, West in Lyon, MADjam, DCSX, Atlanta Swing Classic, US Open, Capital Swing* — **`25,8 % → 16,0 %`** Novice-Finalquote, **`+67,2 %`** Starter) plus die durchgehende **`2022–2026`-Kurve** (Boom bis `2025`, Plateau `2026`). Datenbasis liegt vollständig in [`public/data/wsdc-round-funnels-historical.json`](../public/data/wsdc-round-funnels-historical.json) + `wsdc-round-funnels.json`.
6. **Option #8 *(neu möglich, eigenständig oder als Teil von Story #5)* — „Saison- & Kalender-Analyse“:** Wann im Jahr sind die Felder am größten bzw. kleinsten, wo ballen sich *Collision Weekends*, und in welchen Monaten steigen die Chancen auf ein Finale? *(Langfristig als Kooperations-Option vorgemerkt: „Starts pro Person bis 5 Finals“ mit `scoring.dance` / Andreas & Marc Heldt — siehe [`docs/backlog.md`](./backlog.md).)*
7. **Option #9 *(Community-Request `r/WestCoastSwing`, 02.01.2027)* — „Still Competing, Zero Points — Der blinde Fleck der WSDC-Punktedaten“:** Verbindet die WSDC-Punktedaten mit dem Vorrunden-Datensatz (`public/data/wsdc-prelim-starts.json`, `2022–2026`), um die Gruppe sichtbar zu machen, die in reinen Punktestatistiken fehlt: **Wer tanzt aktiv weiter, ohne je ein Finale oder einen Punkt zu holen?** Erster Anhaltspunkt aus `retention2023to2024.all` (`n = 4.678` Novice-Starter:innen `2023–2024`): nur **`42,8 %`** haben bislang mindestens `1` Finale erreicht (~`57 %` sind noch ohne Punkt), trotzdem kamen **`69,0 %`** für einen `2.` Start und **`52,9 %`** für einen `3.` Start zurück (`prelimOut`: `70,3 %` / `54,8 %`). Klärt direkt die Frage aus dem Reddit-Thread zu Story #2, wie groß die *„aktiv, aber noch ohne Punkte“*-Gruppe wirklich ist — inkl. ehrlicher Abgrenzung, dass Vorrundendaten erst ab `2022` vorliegen (also nicht rückwirkend für `2015–2019`).

### Standard-Daten-Disclaimer: Zwei Zeitfenster (`2008–2026` vs. `2022–2026`, 02.01.2027)
Als verbindliche, alltagstaugliche Erklärung für **Data-Insight-Seiten (Methodik-Boxen / Disclaimer)** und **Community-Antworten (Reddit, YouTube, Socials)**:
* **WSDC-Punktedaten (Voll-Snapshot, `28.476` Tänzer:innen):** Reichen historisch bis **`2008`** zurück (Verläufe ab `2008`, Jahres-Pyramide ab `2012`, reife Kohorte `2015–2019`) — enthalten aber **nur Punkte-Finals** (keine `0`-Punkte-Vorrunden).
* **Vorrunden-Daten (`scoring.dance` + `eepro.com`, `354` Events EU + NA):** Bewusst nur **`2022–2026`** *(mit `2022` als Vorlaufjahr zur Filterung von Alt-Starter:innen → saubere Neu-Starter-Kohorten ab `2023`)*. **Grund:** Vor `2022` gab es deutlich mehr Lücken, wechselnde Scoring-Tools und die Corona-Pause `2020–2021`, die Zeitverläufe verzerren würden. Ab `2022` ist die Abdeckung praktisch lückenlos und die Bedingungen sind einheitlich.
* **Kurzform für Disclaimer & Kommentare:** *„Für langfristige Punkte-Finals nutzen wir die WSDC-Historie (inkl. vor Corona, ab 2008). Für 0-Punkte-Vorrunden und den heutigen Stand nutzen wir sauber 2022–2026 (354 Events in EU + NA), weil die Daten vor Corona zu lückenhaft waren und die Pause 2020–2021 die Zeitachsen verzerrt.“*

---

## 7. Entscheidungs- & Diskussionsprotokoll (`WCA-E1`–`WCA-E7`)

| ID | Thema | Status | Empfehlung / Festlegung |
| :--- | :--- | :--- | :--- |
| **`WCA-E1`** | **Speicherort Roh-Snapshot** | ✅ Entschieden (30.12.2026) | **Privater Cloudflare-R2-Bucket (`wcs-private`)** als `snapshot.json.gz` (~3–5 MB) statt D1 (`0` D1-Reads/Writes, kein Write-Limit-Risiko, saubere DSGVO-Trennung). |
| **`WCA-E2`** | **R2-Speicher & Token-Setup (0 neue Secrets)** | ✅ Entschieden & aktiv (31.12.2026): Option A | **0 neue GitHub Secrets** über die **Cloudflare REST API** (`/accounts/{id}/r2/buckets/{bucket}/objects/{key}`) mit den bereits vorhandenen Secrets `CLOUDFLARE_API_TOKEN` (`Account → Workers R2 Storage: Edit` aktiv seit 31.12.2026) + `CLOUDFLARE_ACCOUNT_ID`. **Option A live:** Privater Bucket **`wcs-private`** (`WEUR`, ohne Public Domain), vom Sync-Skript beim 1. Lauf automatisch per API angelegt — **0 neue Secrets, 0 manuelle Bucket-Klicks, 0 extra npm-Pakete**. *(Alternative Option B — verschlüsseltes `wcs-media` — wurde zugunsten von Option A nicht gewählt.)* |
| **`WCA-E3`** | **Initiales Sync-Tempo** | ✅ Entschieden (30.12.2026) | Schonend & flexibel: Standard-Cron **`2.500` IDs/Nacht** (`concurrency=3`, `delay_ms=200`) **oder** schneller Voll-Backfill in ~2–3 Std. via `workflow_dispatch` (`batch=10000`, Checkpoints alle `1.000` IDs), transparenter `User-Agent`, harter Abbruch bei `429`/`403`/`5xx`. |
| **`WCA-E4`** | **Update-Rhythmus nach Aufbau** | ✅ Entschieden (30.12.2026) | Smartes rollierendes Update: neue IDs wöchentlich, Aktive (~2 Jahre) rollierend alle ~2 Wochen, historisch Inaktive nur 1–2× pro Jahr. |
| **`WCA-E5`** | **Datenschutz & Stichproben-Untergrenze** | ✅ Aktualisiert (31.12.2026) | Strikte **Null-Namen-Regel** beim Fetch (+ `assertSnapshotHasNoNames()` vor jedem Write; 0 Einzel-IDs im öffentlichen JSON). **Reine Zählungen** (Länder, Jahres-Pyramide `NEW→CHMP`, Dual-Role) werden **offen gezeigt** (*Every floor matters*); **Median-/Zeit-Auswertungen** verlangen eine statistische Mindestgröße von **`n ≥ 10`**. |
| **`WCA-E6`** | **Erste Live-Auswertung** | ✅ Umgesetzt (31.12.2026) | Publikumstaugliches `/insights/novice-division/` (4 Sprachen, OG-Bilder, SEO-Gate, 12-Event-`scoring.dance`-Vorrunden, ohne Statistik-Jargon) + YouTube **WCS Data Story #2 (`#23`, `v1` EN & DE im Drive, [`youtube-upload.md`](../scripts/video/novice-hell-data-story/youtube-upload.md))**. |
| **`WCA-E7`** | **Transparenz gegenüber WSDC** | Optional (offen) | Kurze, freundliche Info-Mail an WSDC über das werbefreie Community-Datenprojekt mit Hinweis auf das schonende Tempo. |

---

## 8. Umsetzungs-Phasen (Roadmap)

### Phase 0 – Zero-New-Secrets Setup *(✅ Umgesetzt am 31.12.2026)*
* Auf dem bestehenden Cloudflare-API-Token (`GitHub Actions - Sugar Push Pages Deploy`) ist **`Account → Workers R2 Storage: Edit`** aktiv.
* **0 neue GitHub Secrets** (nutzt vorhandenes `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`), keine neuen D1-Datenbanken, keine Cloudflare-Pages-Änderungen, keine neuen npm-Pakete.
* Privater Bucket **`wcs-private`** (`WEUR`, ohne Public Domain) wird beim ersten Schreiblauf automatisch per REST API angelegt.

### Umsetzungsstand
1. **Phase 1 – Sync-Pipeline & Backfill *(✅ Umgesetzt am 31.12.2026)*:** [`src/lib/wsdcAnalytics.ts`](../src/lib/wsdcAnalytics.ts) (+ [`wsdcAnalytics.test.ts`](../src/lib/wsdcAnalytics.test.ts)), [`scripts/sync-wsdc-analytics.mjs`](../scripts/sync-wsdc-analytics.mjs) (Pure-Node Cloudflare-REST-API + `zlib`, `--dry-run`/`--local-dir`/`--check-r2`, Null-Namen-Filter, `assertSnapshotHasNoNames()`, Checkpoints alle `1.000` IDs, `429`/`403`-Schutz) & [`.github/workflows/sync-wsdc-analytics.yml`](../.github/workflows/sync-wsdc-analytics.yml) (täglich 02:15 UTC + flexibles `workflow_dispatch`).
2. **Phase 2 – Aggregations-Engine & Tests *(✅ Umgesetzt am 31.12.2026)*:** [`src/lib/wsdcCommunityInsights.ts`](../src/lib/wsdcCommunityInsights.ts) (+ [`wsdcCommunityInsights.test.ts`](../src/lib/wsdcCommunityInsights.test.ts)), [`scripts/build-wsdc-insights.mjs`](../scripts/build-wsdc-insights.mjs) & `mode=build-insights` in [`.github/workflows/sync-wsdc-analytics.yml`](../.github/workflows/sync-wsdc-analytics.yml) — erzeugt `public/data/wsdc-community-insights.json` (**reine Zählungen offen**, **Mediane ab `n ≥ 10`**, Null-Namen-/ID-Check via `assertInsightsPrivacyAndSampleFloor()`), inkl. Novice Hell, Division-Stack `2012..heute`, Länder-/US-Subregionen-Split und Small- vs. Large-Event-Tiers/Frequenz.
3. **Phase 3 – Publikumstaugliche Seite & Video *(✅ Umgesetzt am 31.12.2026)*:** [`/insights/novice-division/`](https://sugarpush.dance/insights/novice-division/) in 4 Sprachen (`EN`/`DE`/`FR`/`PL`, inkl. `npm run og:all`, SEO-Integrity-Check, 12-Event-`scoring.dance`-Vorrunden & Alltagssprache ohne Statistik-Jargon) live + YouTube **WCS Data Story #2 (`#23`, `v1` EN & DE fertig im Drive, [`youtube-upload.md`](../scripts/video/novice-hell-data-story/youtube-upload.md))**.
