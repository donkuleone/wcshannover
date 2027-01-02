# Konzept & Sicherheits-Leitplanken: Event-Starts bis zu den 5 Finals (`Zero PII at Rest`)

**Status:** Konzept & Guardrails (01.01.2027) — **noch nicht umgesetzt, noch kein Scraping gestartet.**
**Kernfrage:** *Wie viele echte Turnier-Starts (inkl. punkteloser Vorrunden) braucht eine typische Person in Novice, bis sie ihre ersten 5 Punkte-Finals geschafft hat?*

---

## 1. Zielbild & Zuschnitt (EU-Pilot `2023–2026`)
* **Warum nicht sofort weltweit?** Im WSDC-Register fehlen `0`-Punkte-Vorrunden komplett, und `scoring.dance` deckt Europa seit `2022/2023` praktisch lückenlos ab (**100 % aller `317` WSDC-Events `2018–2026`**), während Nordamerika/APAC Lücken über wechselnde Tools haben.
* **Sauberer Pilot-Rahmen:**
  * **Quelle:** nur `scoring.dance` (`EU`-Events, `2023–2026`, optional `2022` als Vorlauf zur Filterung von Alt-Starter:innen).
  * **Division im Fokus:** `Novice` (getrennt nach `Leader` & `Follower` — ggf. getrennt für *Dual-Role* prüfen).
  * **Saubere Kohorte („nicht abgeschnitten“):** Nur Verläufe zählen, deren **erster sichtbarer Start** in `2023–2025` liegt (kein Start im Vorlauf `2022` → dämpft Verzerrungen durch langjährige Tänzer:innen).
  * **Ehrliche Zielwerte (rein aggregiert):**
    * Verteilung der **Starts bis zum 1. Punkte-Finale** (`1`, `2–3`, `4–6`, `7+`)
    * Verteilung der **Starts bis zum 5. Punkte-Finale** (`5`, `6–8`, `9–12`, `13–20`, `20+`)
    * Typische Zahl (Median) + *„das schnellste Viertel“* / *„jeder Zweite“* / *„drei von vier“* in Alltagssprache
    * Gegenüberstellung **Leader vs. Follower** und **Häufigkeit (Starts pro Jahr)**

---

## 2. Technische Architektur: Flüchtiges In-Memory-Hashing (`Zero PII at Rest`)

```text
[scoring.dance HTML]
        │  (direkt in RAM, nie auf Festplatte gespeichert)
        ▼
  1. Name normalisieren (lowercase, Akzente/Doppelräume weg)
  2. Sofort HMAC-SHA256(ephemeralSalt, role + "|" + normName)
     → Klartext-Name wird noch in derselben Zeile verworfen
        │
        ▼
  3. Nur im RAM aggregieren (Map<hash, { events[], finals[], ... }>)
        │
        ▼
  4. Kollisions- & Plausibilitätsfilter (siehe Abschnitt 4)
        │
        ▼
  5. Nur reine Histogramme & Mediane berechnen (ab n ≥ 10 je Zelle)
        │
        ▼
[public/data/wsdc-prelim-starts.json]   ◄── 0 Namen · 0 IDs · 0 Hashes · 0 Salt
        │
        ▼
  Prozess endet → Salt & alle Hashes werden vollständig im RAM vernichtet
```

### Verbindliches JSON-Ausgabeformat (Beispiel)
```json
{
  "version": 1,
  "generatedAt": "2027-01-XX",
  "scope": "EU WSDC events on scoring.dance (2023–2026)",
  "cohort": { "eventsScanned": 0, "matchedStarts": 0, "graduatesCount": 0 },
  "noviceStartsToFirstFinal": {
    "buckets": { "1": 0, "2to3": 0, "4to6": 0, "7plus": 0 },
    "median": 0
  },
  "noviceStartsToFiveFinals": {
    "buckets": { "5": 0, "6to8": 0, "9to12": 0, "13to20": 0, "20plus": 0 },
    "median": 0,
    "byRole": { "L": { "n": 0, "median": 0 }, "F": { "n": 0, "median": 0 } }
  }
}
```

---

## 3. Verbindliche Sicherheits- & Datenschutz-Leitplanken

1. **Einmal-Salt nur im RAM:** `const salt = crypto.randomBytes(32);` — darf **niemals** aus einer Umgebungsvariable, einer Datei oder einem Secret stammen und **niemals** ausgegeben werden.
2. **Kein Rohdaten-Cache auf Disk:** Heruntergeladenes HTML wird **nie** in `/tmp`, ins Repo oder in R2 geschrieben — auch nicht zum Debuggen.
3. **Zero-Logging-Garantie:** `console.log` / `console.error` dürfen ausschließlich Event-IDs, Runden-Status (`OK`/`404`) und numerische Zähler ausgeben — **niemals** Namen, Zeilen-Snippets, HTML-Fragmente oder Hashes.
4. **Automatischer Sicherheits-Check vor dem Speichern (`assertNoPii()`):** Analog zu `assertSnapshotHasNoNames()` wird die fertige Ausgabe-JSON vor `fs.writeFile` programmatisch geprüft:
   * Keine Strings länger als `80` Zeichen außerhalb fester Metadaten (`scope`, `methodology`)
   * Keine Hex-Strings (`>= 16` Zeichen) → schließt versehentliche Hashes/Salts aus
   * Keine unerwarteten Objekt-Keys außerhalb der festen Allowlist
5. **Mindestgruppengröße (`k`-Anonymität):** Jede ausgewiesene Zelle/Kategorie benötigt **`n ≥ 10`** Personen. Einzelfall-Buckets oder Event-Namen mit Rückschluss auf einzelne Personen sind verboten.
6. **Kein Wiederverbinden mit anderen Datensätzen:** Die Auswertung wird bewusst **nicht** mit `wsdc-community-insights.json` oder Pro-Profilen verknüpft.
7. **Schonendes Scraping:**
   * Vorab `robots.txt` prüfen
   * Transparenter `User-Agent` (`SugarPushCommunityInsights/1.0 (+https://sugarpush.dance/about/)`)
   * Strikt sequenziell, `>= 2000 ms` Pause zwischen Requests
   * Sofortiger Abbruch bei HTTP `403`; bei HTTP `429` respektvolles Abkühlen (`Retry-After` oder gestaffelt `30 s` → `2 Min.` → `5 Min.`, Grundpause adaptive ×`1,5` bis max. `10 s`, Abbruch nach `3` Fehlversuchen — keine Retry-Stürme)
   * Einmaliger Forschungs-Lauf (kein häufiger Cron-Job)
8. **Transparenz & Option zur Kooperation:** Das fertige Skript ist so sauber und klein, dass die Methodik (und ggf. ein späteres Gegenprüfen gegen echte WSDC-IDs) jederzeit offen mit `scoring.dance` geteilt werden kann.

---

## 4. Datenqualitäts- & Plausibilitätsfilter (gegen Namens-Verzerrung)

Da auf `scoring.dance` keine WSDC-IDs in den Rundenlisten stehen, braucht die In-Memory-Auswertung klare Schutzregeln:

| Risiko | Auswirkung | Gegenmaßnahme im Pilot |
|---|---|---|
| **Doppelgänger** (*2 Personen, gleicher Name*) | Wirft zwei Karrieren zusammen → *zu viele Starts* | **Rolle im Hash** (`L`/`F`) + **Kollisions-Check**: taucht ein Hash bei 2 Events am selben Wochenende oder nach einem Aufstieg in `INT` plötzlich erneut in `NOV` auf → diesen Hash als *mehrdeutig* verwerfen & Zähler offen ausweisen |
| **Namenswechsel / Tippfehler** (*Heirat, Akzente, Bindestrich*) | Zerreißt 1 Karriere in 2 halbe → *zu wenige Starts* | Konservative Normalisierung (`NFD`-Akzente weg, Kleinschreibung, Mehrfach-Leerzeichen weg); **kein** aggressives Fuzzy-Matching (lieber sauber zählen als falsch raten) |
| **Abgeschnittener Anfang** (*Start vor `2023`*) | Zählt frühere Fehlversuche nicht mit | Vorlaufjahr `2022` nur zum **Ausschließen** nutzen: wer schon `2022` in `NOV` tanzte, fällt aus der Haupt-Kohorte |
| **Lücke außerhalb `scoring.dance`** (*Start in USA/APAC*) | Verpasst einzelne Auswärts-Events | Klar auf **EU-Events** begrenzen und im Report offen als *„untere Schätzung innerhalb von scoring.dance (EU)“* benennen |
| **Noch nicht fertig aufgestiegen** (*2025/2026 gestartet*) | Würde das Ergebnis verzerren | Getrennt ausweisen: *Aufgestiegene (`≥ 5 Finals`)* vs. *Überblick über noch laufende Serien* |

---

## 5. Festgelegter Fahrplan: **Ein gemeinsamer Gesamtlauf** (Stand: 01.01.2027)

Um `scoring.dance` und `eepro.com` **nicht doppelt** abzurufen (weil der Einmal-Salt nach jedem Lauf vernichtet wird), verzichten wir auf einen isolierten EU-Vorablauf und fahren stattdessen **genau einen kombinierten Gesamtlauf** (`354` gültige Events `2022–2026`):

1. **Dry-Tests *(abgeschlossen — beide `100 %` grün)*:**
   * **`scoring.dance`** (`330`, `268`, `318`): `30` Requests, **`74 / 74` Finalist:innen wiedergefunden (`100 %`)**, `0` Kollisionen, `assertNoPii(): PASSED`.
   * **`eepro.com`** (`madjam2026`, `michiganclassic2026`, `phillyswing2026`): `7` Requests, **`82 / 82` Finalist:innen wiedergefunden (`100 %`)**, `0` Klartext-Logs.
2. **Kombinierter Gesamtlauf (`scripts/fetch-prelim-starts.mjs` — `eepro.com` noch einbauen):**
   * **`scoring.dance`:** `229` EU + `37` NA + **`4` APAC (`2026`, nur Reise-Abgleich)** = **`270` Events**
   * **`eepro.com`:** `83` NA + `1` EU (`parisswingclassic2026`) = **`84` Events**
   * **Ein** frischer Einmal-Salt im RAM für alle `354` Events zusammen → jede Kontinent-Reise wird sauber mitgezählt.
   * **Heimatregions-Regel (`≥ 70 %`):** `≥ 70 %` EU-Starts → EU-Kohorte; `≥ 70 %` NA-Starts → NA-Kohorte (einzelne Urlaubs-Trips verwässern nichts).
   * **Ehrliche Einordnung:**
     * **EU** (`230` Events): Hauptwert (praktisch lückenlos auf `scoring.dance`; Abdeckungs-Vorbehalt siehe § 11).
     * **NA** (`120` Events): immer offen als **Untergrenze** markiert (*„mindestens X Starts allein bei den erfassten Turnieren“*).
     * **APAC** (`4` Events, nur `2026`): **kein** eigener Report-Wert (zu dünn), läuft nur als Reise-Abgleich mit.
3. **Getrennter Qualitätscheck am Laufende:** Kollisions-/Mehrdeutigkeitsquote getrennt für EU und NA prüfen. Liegt ein Block über `15 %`, wird er nicht blind veröffentlicht.
4. **Erst danach** als neue Data Story (im Referenz-Aufbau von Report 3: [`src/pages/WcsRegionsPage.tsx`](../src/pages/WcsRegionsPage.tsx)) gestalten — ohne Statistik-Jargon.

### Geschätzter Traffic & Laufzeit (`≥ 2000 ms` Pause pro Request)

| Quelle / Variante | Events (`2022–2026`) | Geschätzte Requests | Laufzeit bei `2 s` Pause |
|---|---:|---:|---:|
| **`eepro.com`** *(alle Divisionen in 2–3 Dateien)* | `84` | **`~171`** | **~6 Min.** |
| **`scoring.dance` — Vollausbau** *(`NOV` + `INT` + `ADV` + `ALS` + `CHMP`)* | `270` | **`~2.684`** | **~90–100 Min.** |
| **`scoring.dance` — schlank** *(nur `NOV prelim/final` + `INT prelim` für Kollision)* | `270` | **`~1.135`** | **~40–45 Min.** |
| **Gesamtlauf (beide Domains getrennt, parallel je 1 Req/2 s)** | **`354`** | **`~1.306` *(schlank)* / `~2.855` *(voll)*** | **~40–45 Min. *(schlank)* / ~90–100 Min. *(voll)*** |

> **Empfehlung:** Schlanke Variante (`NOV prelim/final` + `INT prelim`) spart **> 55 % Traffic & Zeit** auf `scoring.dance` (~40–45 Min. statt ~95 Min.), während `eepro.com` ohnehin komplett in ~6 Min. nebenher mitläuft.

---

## 6. Ergebnisse des kombinierten Vollausbau-Laufs (01.01.2027)

* **Ausgabedatei:** [`public/data/wsdc-prelim-starts.json`](../public/data/wsdc-prelim-starts.json) (**`3,7 KB`**, Commit `8dd8021`)
* **Datenschutz:** `assertNoPii(): PASSED` — `0` Namen, `0` IDs, `0` Hashes, `0` Salt gespeichert.
* **Umfang & Qualität:**
  * **`scoring.dance`:** `270` Events | `2.310` Runden-Seiten | `2.581` Requests | `33.566` Prelim- & `7.332` Final-Zeilen | **`finalistMatchPct = 98,8 %`**
  * **`eepro.com`:** `84` Events | `172` Dateien | `175` Requests | `11.867` Prelim- & `2.312` Final-Zeilen | **`finalistMatchPct = 99,6 %`**
  * **Kollisionsquote:** EU **`1,2 %`** (`gatePassed: true`, `0` Wochenend-Kollisionen, `81` `higherBeforeNov`) | NA **`1,0 %`** (`gatePassed: true`, `0` Wochenend-Kollisionen, `55` `higherBeforeNov`)
  * **Reise-Abgleich:** `448` `mixedTravelers` + `349` `APAC`-Treffer sauber aus den Regional-Schnitten herausgehalten.

### 6a. Echte Event-Starts in `Novice` *(Starter-Kohorte `2023–2025`, `2022` als Vorlauf ausgeschlossen)*

| Ziel | EU (`≥ 70 %` EU-Starts, Hauptwert) | NA (`≥ 70 %` NA-Starts, Untergrenze) |
|---|---:|---:|
| **Bis zum 1. Punkte-Finale** | **Median `2` Starts** *(`n = 1.549` — `1`: `535`, `2–3`: `506`, `4–6`: `336`, `7+`: `172`)* | **Median `2` Starts** *(`n = 1.307` — `1`: `615`, `2–3`: `452`, `4–6`: `190`, `7+`: `50`)* |
| **Bis zum 5. Punkte-Finale** | **Median `9` Starts** *(`n = 205` — **`L: 9`**, **`F: 10`**; `5`: `15`, `6–8`: `71`, `9–12`: `68`, `13–20`: `44`)* | **Median `9` Starts** *(`n = 39` — `L: 10`, `F: 8`; `6–8`: `14`, `9–12`: `14`)* |

### 6b. Heimvorteil vs. Auswärts (`INT` / `ADV` / `ALS` / `CHMP`, `≥ 60 %` Heimatregion)

| Division | Tänzer:innen | Zuhause (Final-Einzug) | Auswärts (Final-Einzug) | Differenz |
|---|---:|---:|---:|---:|
| **`INT`** | `345` | **`29,1 %`** *(`3.311` Starts)* | `23,6 %` *(`537` Starts)* | **`+5,5` Pkt.** |
| **`ADV`** | `306` | **`35,0 %`** *(`4.159` Starts)* | `25,9 %` *(`567` Starts)* | **`+9,1` Pkt.** |
| **`ALS`** | `219` | **`51,0 %`** *(`3.804` Starts)* | `42,9 %` *(`557` Starts)* | **`+8,1` Pkt.** |
| **`CHMP`** | `55` | `52,8 %` *(`485` Starts)* | **`66,2 %`** *(`130` Starts)* | **`−13,4` Pkt.** *(kleine Gruppe)* |

* **Einordnung (Guardrail):** In `INT`, `ADV` und `ALS` liegt die Final-Einzugsquote in der Heimatregion messbar über der Auswärtsquote (`+5,5` bis `+9,1` Prozentpunkte). In künftigen Data Stories sauber als **Korrelation** einordnen — ohne unbelegte Behauptungen zu Staff, Aussehen, Kleidung oder Charme.

### 6c. Hypothesen zum Heimvorteil vs. Auswärts-Effekt *(Diskussionsstand 01.01.2027)*

| Hypothese | Erklärung | Testbar ohne neues Scraping? |
|---|---|---|
| **H1 — Reise-Magneten (Event-Größe)** | Wer interkontinental fliegt, wählt überproportional große Prestige-Events (z. B. US Open, MADjam, Budafest, French Open, SNOW) mit härterer Konkurrenz für *alle*. | **Ja** (Feldgröße & Finalquote großer Reise-Events vs. Durchschnitt in `wsdc-round-funnels.json`) |
| **H2 — Strukturunterschied EU ↔ NA (Richtungs-Effekt)** | In unseren Funnel-Daten sind höhere Divisionen in der EU offener (`INT` `30,0 %` vs. `25,9 %`, `ADV` `37,2 %` vs. `30,7 %`, `ALS` `45,0 %` vs. `37,0 %`). Wenn mehr Europäer:innen in die USA fliegen als umgekehrt, wirkt die NA-Quote im Mix wie ein „Auswärts-Malus“. | **Teilweise** (über WSDC-Register-Auswertung *EU→NA* vs. *NA→EU* nachprüfbar; im aktuellen `homeVsAway`-Aggregat sind beide Richtungen zusammengezogen) |
| **H3 — `CHMP`-Ausnahme (`n = 55`)** | Kleine Stichprobe (`130` Auswärts-Starts) plus umgekehrter Struktur-Effekt: viele US-Champions reisen nach Europa, wo `CHMP`-Felder oft kleiner/offener sind (`65,7 %` EU vs. `53,8 %` NA Finalquote). | **Ja** (Strukturquote bereits in `wsdc-round-funnels.json` belegt) |
| **H4 — Reise-Belastung** | Jetlag, ungewohnte Musik, fremder Boden und weniger Schlaf nach Langstreckenflug drücken die Leistung. | **Nein** (nur als plausible Alltagserklärung nennen) |
| **H5 — Bekanntheit / Heim-Publikum / Staff (`Obsidian`-These)** | Heimische Tänzer:innen haben mehr Publikumsrückhalt oder sind der lokalen Jury vertrauter. | **Nein** (aus anonymen Ergebnislisten nicht beweis- oder widerlegbar) |

---

### 6d. Fachlicher Hintergrund: So werten Judges im Wettbewerb *(Schilderung aus der Community, festgehalten am 01.01.2027; verbindlich für alle Richter-Auswertungen & Stories)*

* **Gemeinsam auf der Fläche:** Die Judges stehen während der Runde gemeinsam auf bzw. mitten in der Tanzfläche und schauen sich die Paare live an.
* **Unabhängige, relative Bewertung per App:** Jeder Judge gibt seine Wertung für sich in einer App ab — relativ (Callbacks in der Vorrunde, Reihung im Finale). Die Judges sehen dabei nicht, wie die anderen werten.
* **Automatische Platzberechnung:** Die Platzierungen errechnet das System am Ende automatisch aus allen Einzelwertungen (Relative Placement / Skating). Einzelne Judges können deshalb **nicht bewusst „gegen das Panel“ werten** oder taktisch eine „klare Meinung“ setzen.
* **Nur kurze Momentaufnahmen:** Jeder Judge sieht jedes Paar nur für einen kurzen Moment. Je mehr Paare gleichzeitig auf der Fläche sind, desto mehr muss jeder Judge bewerten und desto eingeschränkter ist der Eindruck pro Paar. Dadurch entstehen zufällige Momentaufnahmen: Ein Fehler wird manchmal gar nicht gesehen — oder genau dann, wenn der Judge hinschaut (dasselbe gilt für starke Momente).
* **Chief Judge (nur bei Gleichstand sichtbar):** Der Chief Judge wertet im Hintergrund mit, erscheint in den veröffentlichten Ergebnislisten aber nur dann mit einem sichtbaren Eintrag, wenn es bei exakter Gleichbewertung (insbesondere an der Cut-Linie zur nächsten Runde) einen Gleichstand aufzulösen gilt. Seine Einträge werden deshalb **getrennt** erfasst (`chiefJudgeActive`, `chiefJudgeActiveCount`, `chiefJudgeActiveInFinal`) und nicht in Einigkeit oder Streuung der regulären Judges eingerechnet.
* **Konsequenz für Auswertung & Sprache:** Einigkeit im Panel ist echte, unabhängige Übereinstimmung; Abweichungen bedeuten „anders gesehen“ (Blickwinkel, Moment, Stil-Geschmack), **nie** Taktik oder Absicht. Feldgröße bzw. Paare pro Judge sind als Zufallsfaktor immer mitzudenken (→ § 7 Punkt 14, „Momentaufnahme“-Effekt).

## 7. Erweiterungs-Wünsche für den nächsten Lauf *(geplant z. B. in ~1 Woche; weiterhin `Zero PII at Rest`)*

**Grundprinzip:** Bei einem künftigen Lauf von [`scripts/fetch-prelim-starts.mjs`](../scripts/fetch-prelim-starts.mjs) nach Möglichkeit **alle sinnvollen anonymen Aggregate/Metadaten behalten** (nichts unnötig im RAM verwerfen, solange `assertNoPii()` grün und `n ≥ 10` eingehalten bleibt):

1. **Event-Größen-Split & Größen-Mix-Faktor (`small` / `medium` / `large`):**
   * **Nach Event-Typ:** *Starts bis zum 1. Finale* und *Starts bis zum 5. Finale* getrennt nach typischer Event-Größe ausweisen (*meist/nur kleine Events `≥ 60 %`*, *gemischt*, *meist/nur große Events `≥ 60 %`* — auf Basis von `sizeBucket` bzw. realer `NOV`-Vorrundengröße).
   * **Nach Tempo (Vergleichsfaktor):** Für *schnelle* (`1` Start bis 1. Finale / `5–8` Starts bis 5. Finale) vs. *langsamere* (`7+` / `13–20+` Starts) den jeweiligen Anteil an `small`-, `medium`- und `large`-Starts gegenüberstellen.
   * **Einordnung (Guardrail):** Als **Korrelation** kennzeichnen (bessere Einzel-Chance bei kleineren Feldern vs. Reiseverhalten erfahrener Tänzer:innen).
2. **Richtungs-Split bei `homeVsAway`:**
   * Zusätzlich zu `INT` / `ADV` / `ALS` / `CHMP` gesamt auch die Richtung **`EU → NA`** vs. **`NA → EU`** getrennt aggregieren (um **H2** direkt sauber zu prüfen).
3. **Weitere nützliche Aggregate (`n ≥ 10`):**
   * **Perzentile** (`P25`, `Median`, `P75`) zusätzlich zu Buckets (in Reports in Alltagssprache als *„schnellstes Viertel“*, *„jeder Zweite“*, *„drei von vier“*).
   * **Start-Frequenz-Buckets** (*`1–2` Starts/Jahr*, *`3–4`*, *`5+`*) vs. Starts bis zum 5. Finale.
   * **Einzel-Event-Verteilung** nach `Division × Rolle × Event-Größe` als direkte Plausibilitätsprüfung gegen `wsdc-round-funnels.json`.
4. **`scoring.dance` `roundId`-Caching (eingebaut am 01.01.2027):**
   * Reines Struktur-Mapping `eventId → [{ roundId, division, round }]` (0 PII) in `public/data/wsdc-scoring-round-ids.json`.
   * Beim **nächsten** Vollausbau-Lauf spart das direkt **`270` Event-Index-Requests** (`~2.311` statt `2.581` Requests bei vollem Funktionsumfang über alle 5 Divisionen).
5. **Weitere 0-Extra-Request-Verknüpfungen im selben RAM-Lauf (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
   * **Doppel-Rolle / Switcher (`Leader` & `Follower`):** Temporärer `name`-only-Hash ausschließlich im RAM (sofort verworfen) → Anteil der `NOV`-Doppelstarter:innen & Vergleich, ob Switcher weniger Starts bis zum 1. bzw. 5. Finale brauchen.
   * **Echte Dauer *ab dem 1. Start* (Monate + Starts nebeneinander):** Zusätzlich zu den Start-Zahlen auch vergangene **Kalendermonate** (`P25`/`Median`/`P75`) ab dem ersten sichtbaren `0`-Punkte-Start bis zum 1. bzw. 5. Finale ausgeben (schließt die Lücke des WSDC-Registers *vor* dem ersten Punkt).
   * **Abbruch-/Rückkehr-Kurve („Wer bleibt dran?“):** Anteil aller `2023–2024`-Erststarter:innen, die einen **2. Start**, einen **3. Start**, das **1. Finale** und das **5. Finale** erreichen.
   * **Pause-Effekt:** Final-Einzugsquote beim nächsten Event getrennt nach Abstand zum vorherigen Start (**`≤ 2 Mon.`**, **`3–6 Mon.`**, **`> 6 Mon.`**).
   * **EU-Subregionen (`Nordics`, `Central`, `UK/IE`, `South/SE`):** Gruppierung über `countryCode` aus `wsdc-round-funnels.json`, um zu prüfen, ob offenere Felder (z. B. `UK/IE`) sich auch in weniger Gesamt-Starts bis zu 5 Finals zeigen.
   * **`homeVsAway` inkl. Ø Feldgröße (H1-Test):** Für jede Division mitschreiben, ob die besuchten **Auswärts-Events im Schnitt größer** waren als die Heim-Events (prüft Hypothese **H1 *Reise-Magneten*** direkt im selben Lauf).
6. **Zusätzliche 0-Extra-Request-Story-Metriken (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
   * **Der „härteste Sprung“ (`NOV → INT` vs. `INT → ADV` vs. `ADV → ALS`):** Für alle drei Aufstiege messen, wie oft Aufsteiger:innen im **allerersten Start der neuen Division** direkt das Finale schaffen — plus bei `NOV → INT`, wie viele Events zwischen 5. `NOV`-Finale und 1. `INT`-Start liegen.
   * **Nach dem 1. Finale — Zufall oder Durchbruch?** Final-Einzugsquote direkt beim **nächsten** Turnier nach dem allerersten `NOV`-Finale (*Back-to-Back*-Quote vs. erneutes Vorrunden-Aus).
   * **Frühes Aus vs. Dranbleiben:** Rückkehrquote zum **2. und 3. Turnier** für `2023–2024`-Erststarter:innen, getrennt nach *„1. Start = Finale“* vs. *„1. Start = Vorrunden-Aus“*.
   * **Reise-Vielfalt in Europa (`1` Land vs. `2–3` Länder vs. `4+` Länder):** Wie viele verschiedene Länder bereisen `NOV`-Tänzer:innen bis zu den 5 Finals — und unterscheidet sich die benötigte Start-Zahl zwischen *Heim-Tänzer:innen* und *Vielreisenden*?
   * **Saison-Quartal (`Q1`–`Q4`):** Final-Einzugsquote nach Jahreszeit (*Winter / Frühjahr / Sommer / Herbst*).
   * **NA-Subregionen (`US East`, `South`, `Midwest`, `West`, `CA`):** Analog zu den EU-Subregionen über das bereits vorhandene Feld `usSubRegion` aus `wsdc-round-funnels.json`.
7. **Zusätzliche 0-Extra-Request-Dimensionen (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
   * **„Knapp vorbei als Alternate“ (`scoring.dance`-CSS-Klassen):** Anteil der `Alternate`-Platzierungen (`1–2` Plätze am Einzug vorbei) und Vergleich, ob *Alternates* beim **nächsten** Event deutlich öfter ins Finale kommen als klare Vorrunden-Abgänge.
   * **Anonyme Panel- & Judging-Metriken *(strikt ohne gespeicherte Richter-Namen oder Kürzel — keine Auswertung einzelner Judges; anonyme Laufzeit-IDs nur gemäß Punkt 13)*:**
     * *Paar-Einigkeit im Panel:* Wie oft geben zwei zufällige Judges im selben Panel dasselbe Urteil (`Yes` vs. `No`), getrennt nach `NOV`/`INT`/`ADV`/`ALS` und `prelim`/`final`?
     * *Ausreißer-Judge-Check:* Wie oft weicht ein einzelner Judge im Panel deutlich vom Panel-Schnitt ab (`> 20` Pkt.) — und wie oft hätte das überhaupt ein Weiterkommen verändert?
     * *Panel-Größe (`3` vs. `5` vs. `7` Judges):* Nimmt die Streuung bei größeren Panels messbar ab?
     * *„Einstimmig weiter“ vs. „Knapp drin“:* Anteil der `NOV`-Finalist:innen mit einstimmigem `Yes` in der Vorrunde vs. knapper Mehrheit / Tie-Break.
   * **„Feld-Härte“ (Neulinge vs. Wiederholungstäter):** Anteil eines typischen `NOV`-Feldes aus *allerersten Starts* vs. *erfahrenen `3+`-Starter:innen*.
   * **Richtung beim Rollenwechsel (`Leader → Follower` vs. `Follower → Leader`):** Ob häufiger Follower ins Leading oder Leader ins Following wechseln — und in welcher Rolle sie dabei zuerst ins Finale kommen.
8. **Final-Mechanik, Punkte-Strategie & Feld-Struktur (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
   * **Partner-Losglück im Finale:** Wie stark hängt der Final-Platz von der **eigenen Vorrunden-Stärke** (`Yes`-Quote) vs. der **Vorrunden-Stärke des zugelosten Partners** ab (`NOV`/`INT`/`ADV`/`ALS`)?
   * **Wer zieht wen im Finale (Leader vs. Follower)?** Bestimmt in `Novice` stärker die Vorrunden-Stärke des Leaders oder des Followers den Paar-Platz — und dreht sich das in `Advanced` / `All-Star` um?
   * **Vorrunden-Dominanz → Podium (`1.–3.`):** Wie oft landen Tänzer:innen mit einstimmigem Vorrunden-`Yes` wirklich auf dem Podium — und wie oft gewinnt jemand, der nur knapp ins Finale gerutscht ist?
   * **Die „Semi-Final-Falle“ (`Prelim → Semi → Final`):** Wie oft scheidet jemand trotz einstimmigem Vorrunden-`Yes` im Halbfinale noch aus?
   * **„Konstanz schlägt Platz 1“ vs. „Polarisierer“ (Skating-System):** Wie oft erreicht jemand das Podium ohne einen einzigen `1.` Platz — und wie schneiden „Polarisierer“ (gleichzeitig Top- und Schlussplätze im selben Finale) ab?
   * **Viele `1`-Punkt-Finals vs. großer Podium-Treffer (echte WSDC-Punkte im RAM):** Wie viele steigen über stetige `1`-Punkt-Finals auf vs. über Top-3-Treffer auf großen Events — und wer braucht weniger Gesamt-Starts?
   * **Follower-Überhang (`50/50` vs. `≥ 55 %` / `≥ 60 %` Follower):** Wie stark sinkt die persönliche Final-Chance bei starkem Rollen-Überhang (direkter Faktor für den **`WCS Season Planner`**)?
   * **Back-to-Back-Wochenenden (`≤ 14 Tage` Abstand):** Bringt das direkte Durchtanzen an zwei aufeinanderfolgenden Wochenenden einen „Warmgetanzt“-Vorteil oder drückt Reisemüdigkeit die Quote?
9. **Regel-Strategie, Kalender-Kollisionen & knappe Entscheidungen (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
   * **Sofort aufsteigen (`16–20 Pkt.`) vs. freiwillig bis `25–30 Pkt.` bleiben:** Wer schneidet beim **allerersten `Intermediate`-Start** besser ab — diejenigen, die sofort ab der Mindestgrenze wechseln, oder diejenigen, die `Novice` bis zur Pflichtgrenze ausreizen?
   * **Kollisions-Wochenenden (`1` Festival allein vs. `2–3` parallele Festivals in derselben Region):** Teilen sich Vielstarter:innen an Doppel-/Dreifach-Wochenenden auf, sodass Vorrunden kleiner und Final-Quoten höher ausfallen (direkter Faktor für den **`WCS Season Planner`**)?
   * **Echter Wert von `A1`/`A2`/`A3`-Stimmen in Prelims/Semis:** Wie oft gibt erst eine `Alternate`-Markierung eines Judges den Ausschlag im Tie-Break fürs Weiterkommen vs. reine Anzahl harter `Yes`-Stimmen?
   * **Hauchdünne Kanten im Finale („Um 1 Richterstimme entschieden“):** Anteil der Finals, bei denen Sieg (`1. vs. 2.`), Podium (`3. vs. 4.`) oder höhere Punktestufe (`5. vs. 6.`) durch eine einzige Richterstimme entschieden werden.
   * **Doppel-Start am *selben* Festival-Wochenende (beide Rollen parallel):** Schneiden Switcher an Wochenenden mit Start in beiden Rollen in ihrer Hauptrolle besser (*Flow*) oder schlechter (*geteilte Energie*) ab als an Ein-Rollen-Wochenenden?
10. **Turnier-Psychologie & Format-Effekte (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
    * **Normale Pechsträhnen bei späteren Aufsteigern:** Längste Serie an Vorrunden-Abschieden am Stück (*Max Dry Streak*) innerhalb der erfolgreich Aufgestiegenen (`≥ 5 Finals`).
    * **Das „allerletzte Ticket ins Finale“:** Wie oft landen Tänzer:innen, die auf dem letzten Callback-Platz gerade noch ins Finale rutschen, am Ende in den **Top 5 oder auf dem Podium**?
    * **„Kurz-vor-dem-Ziel“-Effekt:** Knickt die persönliche Final-Quote direkt vor dem Aufstieg (`4. → 5.` Finale bzw. `14–15` Punkte) durch Nervosität ein oder zieht sie weiter an?
    * **2 Runden (`Prelim → Final`) vs. 3 Runden (`Prelim → Semi → Final`) — *kontrolliert auf gleiche Feldgröße*:** Filtert ein Semifinale konstante Viel-Finalist:innen stärker nach oben als ein direkter Finaleinzug?
    * **Event-Pyramide („Breiten-Festival“ vs. „All-Star-Magnet“) — *kontrolliert auf gleiche `NOV`-Feldgröße*:** Sind gleich große `NOV`-Felder auf Events mit hoher `ADV`/`ALS`-Dichte messbar stärker mit erfahrenen `3+`-Novice-Reisenden besetzt (direkter Faktor für den **`WCS Season Planner`**)?
11. **Tanz-Dialekte, Nachrücker & All-Skate-Dichte (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
    * **„Gleicher Tanz-Dialekt“ im J&J-Finale *(kontrolliert auf Vorrunden-Stärke)*:** Schneiden zufällig zugeloste Final-Paare aus demselben Heimatland / derselben Subregion besser ab als länder- bzw. kontinentübergreifende Zufallspaare?
    * **Echte `Alternate`-Nachrücker ins Finale:** Wie oft rückt eine als `alternate` markierte Person durch Ausfälle real ins Finale nach — und wie oft holt sie dort Punkte oder Top-5?
    * **Überfüllte All-Skate-Finals (`≤ 10` Paare vs. `15+` Paare):** Steigt die Richter-Streuung pro Paar in sehr großen All-Skate-Finals messbar gegenüber kompakten `10er`-Finals?
    * **„Schnell-Durchmarschierer“ vs. „Spätzünder“ beim Sprung nach `Intermediate`:** Halten `5–7`-Start-Aufsteiger ihr Tempo in den ersten 3 `INT`-Starts, oder starten `12+`-Start-Aufsteiger dort mit stabilerem Fundament?
    * **„Turnier-Warmstarter“ vs. „Prelim-Sprinter“ (`Prelim → Semi → Final`):** Wie oft drehen Tänzer:innen, die in der ersten Vorrunde nur knapp weiterkamen, erst im Semifinale auf und landen am Ende noch auf dem Podium?
12. **Versteckte Profis, Nachbarländer, Paar-Balance, Chief-Judge-Spielraum & Final-Tempo (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
    * **„Versteckter Profi“ in `Novice`:** Wie viele `NOV`-Starter:innen tanzen am selben Wochenende/Saison in der anderen Rolle bereits `INT`/`ADV`/`ALS` (reiner Namens-Hash nur im RAM)? Deckt auch scheinbare „5-aus-5“-Newcomer auf — nur als Aggregat-Quote.
    * **Heimland vs. Nachbarland innerhalb der EU *(kontrolliert auf Event-Größe)*:** Trennt Szene-/Vertrautheitseffekt von Reise-/Jetlag-Effekt in § 6b.
    * **„Decke des Stärkeren“ vs. „Boden des Schwächeren“:** Bei Final-Paaren mit gleichem Vorrunden-Durchschnitt — bestimmt eher die stärkere oder die schwächere Hälfte die Platzierung?
    * **Chief-Judge-Spielraum (`10er` vs. `15er`-Finale bei gleicher Vorrundengröße):** Regionale Varianz der Finalgröße als Faktor „Finalchance“ für den **`WCS Season Planner`**.
    * **1. Finale = Podium vs. Platz 10+ als Tempo-Prädiktor:** Erreichen Tänzer:innen mit Podium im ersten Finale das Punkte-Ziel in messbar weniger Starts?
13. **Anonyme Richter-Dynamik & Saison-Timing (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
    * **Befund Kürzel-Stabilität (Stichprobe 01.01.2027):** 24 Rundenseiten aus 12 scoring.dance-Events, 238 Name↔Kürzel-Paare (Judge-Name aus dem `TITLE`-Tooltip der `<th>`-Köpfe, nur im RAM, gesalzen gehasht). Ergebnis: **120 von 120 Judges (100 %) tragen stets dasselbe Kürzel**, 0 wechselnde Kürzel. Aber: **20 von 98 Kürzeln (≈ 20 %) werden von mehreren Personen geteilt** → Kürzel allein sind nicht eindeutig; stabil wiedererkennbar ist nur die Kombination Tooltip-Name + Kürzel. Eventübergreifende Stabilität und Pro-Runden-Sonderfälle sind im Vollausbau noch mit größerem `n` zu bestätigen.
    * **Leitplanke (präzisiert):** Judges werden ausschließlich über eine **flüchtige, pro Lauf gesalzene Laufzeit-ID** (Hash aus Tooltip-Name + Kürzel) wiedererkannt; weder Namen, Kürzel noch Hashes werden gespeichert oder geloggt, keine Auswertung oder Veröffentlichung einzelner Judges — nur Aggregate mit `n ≥ 10`.
    * **Neue vs. erfahrene Richter:** Werten Judges in ihren ersten Einsätzen strenger oder breiter gestreut als routinierte Judges?
    * **Richter aus dem eigenen Land:** Schneiden Tänzer:innen besser ab, wenn mehr Judges aus ihrem Land im Panel sitzen *(nur falls das Judge-Land aus den Seiten ableitbar ist; feinere Matches wie Postleitzahl bewusst verworfen)*?
    * **Einig in der Vorrunde, uneinig im Finale:** Bleibt ein in der Vorrunde einiges Panel auch im Finale einig?
    * **Gleiches Panel am selben Wochenende:** Mehr Podien für Doppelstarter:innen (`NOV` + `INT`), wenn dieselben Judges beide Divisionen werten?
    * **Saisonverlauf:** Sind `NOV`-Felder im Herbst erfahrener (mehr `3+`-Finalisten) als im Frühjahr? Timing-Faktor für den **`WCS Season Planner`**.
14. **Richter-Erfahrung über Events & „Momentaufnahme“-Effekt (`n ≥ 10`, nur Aggregate über anonyme Laufzeit-IDs gemäß Punkt 13, *aufgenommen am 01.01.2027*):**
    * **Fachlicher Rahmen (verbindlich für die Interpretation):** Judges stehen gemeinsam auf der Fläche und werten **unabhängig voneinander per App relativ** (Callbacks bzw. Reihung), die Plätze berechnet das System automatisch. Es gibt daher **kein bewusstes „Gegen-das-Panel-Werten“** — Einigkeit ist echte unabhängige Übereinstimmung, Abweichung bedeutet „anders gesehen“ (Blickwinkel, Moment, Stil-Geschmack), nie Taktik. Jede Story muss das so formulieren.
    * **Erfahrung & Streuung:** (a) Liegen Judges mit `20+` Einsätzen näher am restlichen Panel als Judges mit `< 5` (Stufen `1–4` / `5–19` / `20+`)? (b) Lernkurve: durchschnittliche Panel-Nähe vom 1. bis 10. Einsatz. (c) Stabilität über Saisons (Verteilung der Drift, nie einzelne Judges).
    * **Panel-Zusammensetzung:** (a) Gemischte Panels (Neulinge + Routiniers) vs. reine Neulings-Panels. (b) „Eingespielte Paare“: Sind sich oft gemeinsam wertende Judges ähnlicher? (c) Überkontinentale Judges (z. B. NA-Judges auf EU-Events), nur falls Herkunft ableitbar.
    * **Einfluss auf Tänzer:innen:** (a) Wie oft entscheidet eine einzelne abweichende Stimme über den Finaleinzug? (b) Optional: Werten Judges in ihrer eigenen Tanzrolle anders (nur falls Judge-Rolle ableitbar). (c) Einigkeit Vorrunde (Callbacks) vs. Finale (Reihung) je Erfahrungsstufe.
    * **Auslastung:** (a) Sinkt die Panel-Nähe, je mehr Runden ein Judge am selben Wochenende schon gewertet hat? (b) Konzentration: Anteil aller Wertungen einer Region, der von den `10 %` einsatzstärksten Judges stammt (ohne Namen).
    * **„Momentaufnahme“-Effekt (Kern-Story):** Judges sehen jedes Paar nur kurz; je voller die Fläche, desto zufälliger, ob ein starker Moment oder ein Fehler gerade gesehen wird.
      * *„Wie viele Sekunden sieht dich ein Judge?“* — Illustrative Schätzung aus Runden-/Heat-Größe und üblicher Songlänge (klar als Modellrechnung gekennzeichnet).
      * *Augen pro Paar:* Verhältnis Panel-Größe zu Paaren auf der Fläche vs. Panel-Einigkeit.
      * *Lotterie-Zone:* Anteil der Callback-Entscheidungen mit `1` Stimme Vorsprung bzw. Rückstand in Abhängigkeit von der Feldgröße; wächst das „knappe Mittelfeld“ mit der Zahl der Paare?
      * *Zweite Chance:* Wie oft erreichen in **großen** Vorrunden ausgeschiedene Tänzer:innen beim nächsten Event ein Finale — verglichen mit Ausgeschiedenen aus **kleinen** Vorrunden (Hinweis auf Zufall statt Niveau)?
      * *Reproduzierbarkeit:* Schwanken die Ergebnisse derselben Person bei zwei zeitnahen Events stärker, wenn die Felder groß sind?
      * *Vorhersagekraft:* Sagt die Vorrunden-Stärke das Final-Ergebnis in großen Feldern schlechter voraus als in kleinen?
      * **Heat-Einteilung:** In den archivierten Ergebnissen von scoring.dance und eepro.com nicht enthalten (Prüfbefund → Punkt 15) → Rundengröße je Panel als Näherung, offen in der Methodik-Box benannt.
      * **Kernbotschaft & Nutzwert:** *„In großen Vorrunden bist du nicht schlechter — du wirst nur seltener gesehen.“* Ableitbarer Tipp für den **`WCS Season Planner`**: für die ersten Punkte gezielt kleinere Felder wählen.
      * **Verbindliche Sprachregel:** Alle Momentaufnahme-Stories folgen § 6d (unabhängige App-Wertung, Abweichung = „anders gesehen“, nie Taktik; Feldgröße als Zufallsfaktor).
15. **Getrennte Leader-/Follower-Panels & Rundengröße (`n ≥ 10`, *aufgenommen am 01.01.2027*):**
    * **Prüfbefund Heat-Verfügbarkeit (Stichprobe 01.01.2027):** In den archivierten Ergebnissen von *scoring.dance* (Events 330, 440, 480) und *eepro.com* (`madjam2026`) ist **keine Heat-Einteilung** enthalten; `sitemap.xml` von scoring.dance listet keine Heat-Seiten. Laut Community existieren Heat-Listen **nur temporär während des laufenden Events** und verschwinden, sobald die Ergebnislisten nach Event-Ende geschrieben werden. **Heat-basierte Auswertungen sind daher gestrichen**; Feldgröße wird ausschließlich über die Rundengröße je Panel abgebildet. Undokumentierte bzw. key-pflichtige APIs werden bewusst nicht genutzt.
    * **Befund:** *scoring.dance* zeigt in Vorrunden **zwei getrennte Tabellen mit unterschiedlichen Judges** (Leader- vs. Follower-Panel, Stichprobe je 4 Judges) plus einen als Chief Judge markierten Kopf ohne eigene Vorrunden-Stimme; eepro trennt Leader/Follower über eigene Dateien.
    * **Leader- vs. Follower-Panel:** Sieht das Follower-Panel bei Follower-Überhang mehr Personen pro Judge — und ist dort der Zufallsanteil (Lotterie-Zone, Reproduzierbarkeit) höher? Verbindet Punkt 8 mit dem Momentaufnahme-Effekt (Punkt 14).
    * **Alternate-Häufung in großen Runden:** Landen in großen Vorrunden mehr Tänzer:innen knapp auf `Alternate`-Plätzen?





---

## 8. Zwei-Datensatz-Strategie für die Round Funnels *(beschlossen am 01.01.2027; weiterhin strikt anonym, keine Pseudonymisierung)*

**Grundsatz:** Delta-Läufe über Personen hinweg erfordern Wiedererkennung (= Pseudonymisierung) und sind deshalb ausgeschlossen (`Zero PII at Rest`, Archiv-Option am 01.01.2027 verworfen). Stattdessen zwei getrennte, anonyme Datensätze mit unterschiedlichem Lebenszyklus:

| | **Datensatz A — Event-Ebene** | **Datensatz B — Verläufe** |
|---|---|---|
| Datei | [`wsdc-round-funnels.json`](../public/data/wsdc-round-funnels.json) (+ `-historical`) | [`wsdc-prelim-starts.json`](../public/data/wsdc-prelim-starts.json) |
| Lebenszyklus | **fortgeschrieben (Delta)**, quartalsweise via [`sync-round-funnels.yml`](../.github/workflows/sync-round-funnels.yml) | **jedes Mal komplett neu gebaut** (optional: abgeschlossene Jahrgänge einfrieren, nur offenes Zeitfenster neu abrufen) |
| Inhalt | nur Zählwerte/Verteilungen je Event × Division × Rolle × Runde; Verknüpfungen **nur innerhalb eines Events** (z. B. Startnummer Vorrunde → Finale), Ergebnis immer als Aggregat | Aggregate über Personen-Verläufe über mehrere Events (Namen nur im RAM, Salt pro Lauf, `n ≥ 10`) |
| Verboten | Zeilen je Person (auch mit Zufalls-ID), Startnummern, Reihenfolgen, Wertungsvektoren (`Y,Y,N,A1`), alles Event-übergreifend Verknüpfbare | Namen, Kürzel, Hashes auf Disk/Log |

* **Ein Abruf, zwei Ergebnisse:** Ein B-Vollauf frischt A im selben Durchgang mit auf (0 Extra-Requests).
* **Getrennte Prüfung:** `assertNoPii()` je Datei; für A zusätzlich Prüfung „keine Arrays auf Personen-Ebene“.
* **Backfill-Regel:** Neue A-Metriken fehlen bei bereits erfassten Events → A erhält `schemaVersion`/`parserVersion` je Event, damit gezielt nachgezogen werden kann. Deshalb A **von Anfang an großzügig** erfassen (Liste unten).
* **Zuordnung der § 7-Punkte (Faustregel):** Alles, was nur **innerhalb einer Runde oder eines Events** verknüpft (Rundengröße, Alternates, 1-Stimmen-Entscheidungen, Finalgröße/Chief-Judge-Spielraum, Panel-Einigkeit in der Runde, Leader- vs. Follower-Panel, Alternate-Nachrücker, Prelim→Semi→Final-Warmstarter, Finalstreuung) → **A**. Alles, was Personen oder Judges **über mehrere Events** verfolgt (Starts bis Finals, Heim/Auswärts, Zweite Chance, Reproduzierbarkeit, Lernkurven, Judge-Erfahrung, eingespielte Judge-Paare, versteckte Profis) → **B**.

### 8a. Zusätzliche Felder für Datensatz A (Kandidaten, *gesammelt am 01.01.2027*)

Heute enthält A je Event `countryCode`, `region`, `usSubRegion`, `date`, `sizeBucket`, `totalEventDancers` und je Division × Rolle `prelim`, `prelimCallbacks`, `prelimAlternates`, `semi`, `semiCallbacks`, `semiAlternates`, `final`, `tier`. Kandidaten zur Ergänzung:
*(Status: freigegeben am 01.01.2027.)*

1. **Event-Rahmen:** Anzahl Wettkampftage, Wochentag der Vorrunden/Finals, Edition des Events (aus eigener Historie ableitbar), vorhandene Divisionen inkl. `NEW`, `MAS`/`SOPH`, `JUN`, `Strictly`, `Routines`, `Pro-Am`, `Invitational` (reine Ja/Nein- bzw. Teilnehmerzahlen).
2. **Rundenstruktur:** Anzahl Runden je Division (inkl. Quarterfinal), Callback-Quote je Runde, Finalgröße vs. Vorrundengröße (Chief-Judge-Spielraum), Anzahl tatsächlich nachgerückter Alternates (innerhalb des Events verknüpft, nur als Zahl).
3. **Panel-Struktur je Runde (anonym, keine Kürzel):** Anzahl Judges je Rolle, getrennte vs. gemeinsame Leader-/Follower-Panels, Chief Judge vorhanden, Anteil der Judges, die am selben Event mehrere Divisionen werten (nur Quote).
4. **Wertungsverteilung Vorrunde:** Histogramm der Summen bzw. `Y-A-N`-Kombinationen, Anzahl einstimmiger `Yes`/`No`, Anzahl Entscheidungen mit 1 Stimme Abstand zur Cut-Linie, Punktgleichheiten an der Cut-Linie, Callback-Schwelle (Summe des letzten Weitergekommenen).
5. **Wertungsverteilung Finale:** Verteilung der Judge-Streuung je Paar (Spannweite der Plätze), Anzahl Paare mit Mehrheit schon beim 1. Platz, Anzahl Entscheidungen per Tie-Break, „Sieger ohne Mehrheit der 1. Plätze“ (Ja/Nein).
6. **Innerhalb-Event-Pfade (nur Aggregat):** Vorrunden-Perzentil-Bucket der späteren Finalist:innen bzw. Podiumsplätze, Anzahl Finalist:innen, die in der Vorrunde nur knapp bzw. als Alternate weiterkamen, Doppelstarter:innen (zwei Divisionen/Rollen am selben Event) als Zahl.
7. **Datenqualität & Nachvollziehbarkeit:** `fetchedAt`, `parserVersion`, `schemaVersion`, Parse-Status/Format-Variante, Anteil nicht parsebarer Zeilen — Voraussetzung für gezielten Backfill.

*(Freigegeben am 01.01.2027: alle 7 Kandidaten übernommen.)*

### 8b. Vollständige Zuordnung aller § 7-Ideen zu Datensatz A bzw. B *(01.01.2027)*

Alle Ideen aus § 7 (Punkte 1–15) bleiben dort im Detail beschrieben; hier nur die Zuordnung. **A** = Event-Ebene (Delta, Verknüpfung nur innerhalb eines Events) · **B** = Verläufe über mehrere Events (Neubau). Manche Ideen haben einen Teil in beiden Dateien.

**Datensatz A — Event-Ebene (`wsdc-round-funnels.json`):**
* § 3: Einzel-Event-Verteilung `Division × Rolle × Event-Größe`
* § 5 / § 6: EU- und NA-Subregionen (Feldstruktur), Saison-Quartal (Final-Einzugsquote je Event)
* § 7: Anteil „Knapp vorbei als Alternate“, Paar-Einigkeit im Panel, Ausreißer-Stimme, Panel-Größe, „Einstimmig weiter“ vs. „Knapp drin“
* § 8: Partner-Losglück, Wer zieht wen (Leader vs. Follower), Vorrunden-Dominanz → Podium, Semi-Final-Falle, Konstanz vs. Polarisierer, Follower-Überhang
* § 9: Kollisions-Wochenenden, Wert von `A1`/`A2`/`A3`, Hauchdünne Kanten im Finale
* § 10: Allerletztes Ticket ins Finale
* § 11: Alternate-Nachrücker, Überfüllte All-Skate-Finals, Turnier-Warmstarter
* § 12: Versteckter Profi *am selben Wochenende* (Quote), Decke des Stärkeren vs. Boden des Schwächeren, Chief-Judge-Spielraum
* § 13: Einig in der Vorrunde/uneinig im Finale, Gleiches Panel am selben Wochenende
* § 14: Einzelne abweichende Stimme entscheidet über Finaleinzug, Runden je Judge am selben Wochenende, Sekunden-Schätzung, Augen pro Paar, Lotterie-Zone, Vorhersagekraft Vorrunde → Finale
* § 15: Leader- vs. Follower-Panel, Alternate-Häufung in großen Runden
* § 8a: alle 7 zusätzlichen Feldgruppen

**Datensatz B — Verläufe (`wsdc-prelim-starts.json`):**
* § 1: Größen-Split nach Event-Typ, Größen-Mix nach Tempo
* § 2: Richtungs-Split `EU → NA` / `NA → EU`
* § 3: Perzentile, Start-Frequenz-Buckets
* § 5: Switcher, Echte Dauer ab 1. Start, „Wer bleibt dran?“, Pause-Effekt, EU-Subregionen (Tempo), `homeVsAway` inkl. Feldgröße
* § 6: Härtester Sprung, Nach dem 1. Finale, Frühes Aus vs. Dranbleiben, Reise-Vielfalt, NA-Subregionen (Tempo)
* § 7: Alternates beim nächsten Event, Feld-Härte, Richtung beim Rollenwechsel
* § 8: `1`-Punkt-Finals vs. Podium-Treffer, Back-to-Back-Wochenenden
* § 9: Sofort aufsteigen vs. bis `25–30` Pkt. bleiben, Doppel-Start beide Rollen (vs. Ein-Rollen-Wochenenden)
* § 10: Pechsträhnen, Kurz-vor-dem-Ziel, 2 vs. 3 Runden, Event-Pyramide (Zutat `ADV`/`ALS`-Dichte aus A)
* § 11: Gleicher Tanz-Dialekt (Heimatland aus Verlauf), Schnell- vs. Spät-Aufsteiger
* § 12: Versteckter Profi *über die Saison*, Heimland vs. Nachbarland, 1. Finale als Tempo-Prädiktor
* § 13: Neue vs. erfahrene Judges, Judges aus dem eigenen Land, Saisonverlauf der Feld-Erfahrung
* § 14: Erfahrung & Streuung (Stufen, Lernkurve, Drift), Panel-Zusammensetzung (gemischte Panels, eingespielte Paare, überkontinentale Judges), Wertung in eigener Tanzrolle, Einigkeit Vorrunde vs. Finale je Erfahrungsstufe, Konzentration Viel-Judges, Zweite Chance, Reproduzierbarkeit

**Infrastruktur:** § 4 `roundId`-Caching (0 PII, beiden Läufen dienlich).

### 8c. Kompletter Neuschrieb von A beim nächsten B-Lauf *(beschlossen am 01.01.2027)*

* Der nächste Vollausbau ruft die **Vereinigungsmenge** aller Events ab: die `2022–2026`-Events für B **plus** alle bisher in A geführten Events (inkl. `wsdc-round-funnels-historical.json`, davon `45` Events aus `2018–2021`). Damit wird **A komplett neu geschrieben** — einheitliches Schema für alle Events, keine Lücken, danach wieder Quartals-Delta.
* Zusätzliche Requests nur für die `2018–2021`-Events, die B selbst nicht braucht; alles andere ist 0 Extra-Request.
* **Sicherheitsnetz:** Vor dem Ersetzen alte vs. neue Basis-Zählwerte per [`scripts/check-funnel-drift.mjs`](../scripts/check-funnel-drift.mjs) vergleichen; Abweichungen erklären, bevor committet wird.
* **Ein Parser für beide Wege:** B-Lauf und Quartals-Delta-Job nutzen dasselbe Parser-/Schema-Modul, damit A nicht auseinanderläuft.

### 8d. Testaufbau & Probelauf *(01.01.2027)*

* **Gemeinsames Parser-Modul:** [`scripts/lib/wsdc-results-parser.mjs`](../scripts/lib/wsdc-results-parser.mjs) (`PARSER_VERSION 2.7.0`, Event-Schema `v2` — **Schema A & Parser-Ausgänge A/B/Judge-Panels komplett**) liest scoring.dance-Rundenseiten sowie eepro-Vorrunden- und Finaldateien, hasht Namen nur im RAM (Salt pro Lauf, nie gespeichert) und liefert drei Ausgänge:
  * **Datensatz A (`buildEventLevelRecord()`, nur Zählwerte je Event/Division/Rolle/Runde):** deckt alle auf scoring.dance/eepro tatsächlich vorhandenen Informationen ab — Event-Rahmen (optional aus Event-Metadaten: `daysCount`, `weekday`, `seasonQuarter`, `edition`, Land/Region sowie Event-Pyramide `advAlsCount`/`advAlsShare` und `collisionEventsCount`), Neben-Divisionen (plus kostenlose Starterzahlen `sideDivisionCounts` aus eepro-Dateien; auf scoring.dance nur Booleans ohne Extra-Requests), Rundenstruktur (`callbackRate`, `directToFinal`, `allSkateFinal`, `finalRatioVsPrelim`, `followerSurplus`/`followerToLeaderRatio`), Panel-Struktur (`samePanelBothRoles`, `sharedPanelJudges`, `distinctJudgesInRound`, `sharedPanelPrelimToSemi`/`Final`, `roundsPerJudgeMax`/`Mean`, `judgePanelCount`, `judgeYesRateSpread`, `avgYesPerJudge`, `chiefJudgeActive`/`chiefJudgeActiveCount`/`chiefJudgeActiveInFinal` getrennt vom regulären Panel), Vorrunden-Verteilungen (`voteCounts` Y/A1/A2/A3/N, `altVoteOutcomes`, `yanHistogram`, `sumHistogram`, `sumRange`, `missingSumRows`, `missingVotesCount`, `unanimousYes`/`No`, `loneDissent`, `minYcb`, `maxYOut`, `inLotteryZone`, `singleJudgeSwingCount`, `nearCutIn`/`Out`, `decidedByAltVotes`, `tiesAtCut`, `callbackThresholdSum`, `pairAgree`/`pairTotal`), Final-Verteilungen (`placementMatrix` offizieller Platz × Einzelnote als Roh-Zählmatrix, `spreadBuckets`, `spreadByPlaceGroup` top3/mid/bottom, `meanSpread`, `maxSpread`, `extremeOutlierMarks`, `polarizers`, `podiumWithoutFirst`, `couplesWithMajorityFirst`, `decidedByTieBreak`, `skatingVsMeanRankDiff`, `winnerDiffersByMean`, `winnerUnanimous`, `winnerMajorityFirsts`/`WithoutAnyFirst`/`winnerMajorityRank`, `headToHead` mit `margin`, `judgePairRhoSum`/`Count`), Innerhalb-Event-Pfade (`finalistsByFirstRound`/`podiumByFirstRound`, `unanimousOutInLaterRound`, `alternateCallups`, `altRankOutcomes` 1–3, `cbNoShows`, `bypassedPrelimCount`, `lastTicketToFinal`, `warmStartersToPodium`, `prelimToSemiRho`, `partnerMatrix`, `prelimToFinalRho`, `weakLinkPlaceRho`/`strongLinkPlaceRho`), neutrale Doppelstarts (`doubleStarters`, `bothRolesSameDivision`, `noviceAlsoInHigherDivision`, `crossDivOverlaps`) sowie Datenqualität (`source`, `totalRowsParsed`, `unparsedRows`, `unparsedPct`, `hasAnyVotes`/`Sums`/`Placements`). **Nicht auf den Ergebnisseiten vorhanden:** Heats (nur live), exakte Rundenzeiten/-dauern, Event-Tage/Wochentag (nur aus Event-Metadaten), offizielle WSDC-Punktestände und Heimatländer.
  * **Datensatz B (`extractPersonEventFeatures()` + `extractJudgeRoundRecords()`, nur im RAM, nie geschrieben):** `extractPersonEventFeatures()` liefert je Person & Event `nameKey` (rollenübergreifende Verknüpfung), `roundStates`/`roundYShares` für jede Runde (Chief Judge ausgeschlossen), `roundsCount`, `fieldSize`, `firstRoundAltRank`, `finalCouples`, `estimatedTier`/`estimatedPoints` (Näherung aus Platzierung & Feldgröße), `finalVoteSpread`, `partnerKey`/`partnerFirstRoundYShare`, `panelJudgeKeys` (`first`, `final`, **`byRound`** inkl. `quarter`/`semi`), `firstVotesByJudge`/`votesByJudgeByRound`/`finalMarksByJudge`/`chiefJudgeActiveByRound` (Einzelwertungen der regulären Judges im RAM für Zweite Chance/Reproduzierbarkeit/Judge-Erfahrung), `alsoStartedDivisions` (neutral) sowie `eventMeta` (inkl. `eventId`, `seasonQuarter`, `daysCount`, `weekday`, `edition`, `advAlsCount`/`advAlsShare`, `collisionEventsCount`). Ergänzend liefert `extractJudgeRoundRecords()` **deduplizierte** RAM-Panel-Einträge je `(division, round, role)` für Judge-Erfahrung, Lernkurven, Drift, gemischte Panels, eingespielte Judge-Paare, Auslastung und Leader- vs. Follower-Panels (ohne Doppelzählung je Tänzer:in, Chief Judge getrennt ausgewiesen).
  * **Anonymitäts-Schutz:** `assertEventLevelAnonymous()` bricht ab, sobald ein A-Datensatz Personenzeilen, Schlüssel, Hash-artige Tokens oder lange Freitexte enthält.
* **Tests:** [`scripts/lib/wsdc-results-parser.test.mjs`](../scripts/lib/wsdc-results-parser.test.mjs) mit rein synthetischen Fixtures (echte HTML-*Struktur*, erfundene Namen ohne Ziffern); `vitest.config.ts` schließt jetzt auch `scripts/**/*.test.mjs` ein. Echte Ergebnisseiten werden nie als Fixture abgelegt.
* **Probelauf mit 9 Requests** (scoring.dance Event `330`, Novice + Intermediate, Vorrunde/Halbfinale/Finale; eepro `madjam2026`, Leader-/Follower-Vorrunden + Finals) plus **2 Requests** zur Klärung der eepro-Alternates: `0` nicht lesbare Zeilen, Anonymitäts-Check bestanden, Basis-Zählwerte (Starter, Callbacks, Halbfinale, Finale) **exakt identisch** mit dem bestehenden `wsdc-round-funnels.json`.
* **eepro-Alternates:** eepro markiert Alternates in der Spalte `Alt` als `ALT1`/`ALT2`; diese Zeilen tragen im Probelauf zusätzlich das `X` in `Promote`. Das `X` bleibt das Callback-Signal (kompatibel mit dem Bestand), der Alternate-Rang wird getrennt gezählt (`alternates`, `alternatesMarkedPromoted`). Ob `X` + `ALTn` „nachgerückt“ oder nur „auf der Liste“ bedeutet, wird im Vollausbau automatisch über `altRankOutcomes` (Abgleich mit der Folgerunde) geklärt.
* **Doppelstarts neutral:** Statt eines Felds „versteckte Pros in Novice“ zählt A nur neutrale Fakten (`doubleStarters`, `bothRolesSameDivision`, `noviceAlsoInHigherDivision`). Fachlicher Hintergrund: **WSDC-Punkte gelten immer getrennt je Rolle** — jede Person hat als Leader und als Follower ein eigenes Punktekonto und damit eine eigene Division. Wer als Leader in Intermediate tanzt, kann als Follower ganz regulär in Novice starten. Doppelstarts werden daher nie als Auffälligkeit erzählt.
* **Ergänzende B-Ideen (01.01.2027, ohne Extra-Requests mit `extractPersonEventFeatures()` abbildbar):** *Event-Treue* (Wiederkehr im Folgejahr je Ergebnis), *Erstes Event* (Größe & Heim/Auswärts → Dranbleiben/Tempo), *Vorrunden-Zustimmung als Verlauf* (Lernkurve vor dem ersten Finale).
* **Runner-Anbindung (01.01.2027):** Gemeinsamer Metadaten-Helfer [`scripts/lib/wsdc-event-meta.mjs`](../scripts/lib/wsdc-event-meta.mjs) (Tests: [`wsdc-event-meta.test.mjs`](../scripts/lib/wsdc-event-meta.test.mjs)) berechnet `seasonQuarter`, `weekday`, `weekendKey`, `daysCount` (sobald `endDate` vorliegt), `edition`, `collisionEventsCount` und `advAlsCount`/`advAlsShare`. In Datei A ergänzen `finalSizeBucket` (`<=6`/`7-10`/`11-12`/`13-15`/`16+`) und `panelDelta` (`L - F` je Callback-Runde). Der reine RAM-Aggregator [`scripts/lib/wsdc-dataset-b-aggregator.mjs`](../scripts/lib/wsdc-dataset-b-aggregator.mjs) (Tests: [`wsdc-dataset-b-aggregator.test.mjs`](../scripts/lib/wsdc-dataset-b-aggregator.test.mjs)) setzt **alle ableitbaren B-Kohorten-Auswertungen** aus § 7, § 8b und § 8d unter `insights` um (inkl. `sizeMixBySpeed`, `euHomeVsNeighborBySize`, `sameDanceDialectFinals.byStrength`, **`firstAbroadEvent`**, **`timingEffects.comebackAfter12m`**, **`cohortByStartYear`** `2023–2025`, **`progressionJumps.intEntryByQuarter`**, **`momentumAndStrategy.afterFirstFinalByDiv`** (`NOV`/`INT`/`ADV`/`ALS`/`CHMP`), **`momentumAndStrategy.earlyYSharePredictorToFive`**, **`progressionJumps.fastClimber12mToIntFinal`**, **`fieldContext.longTenureInDiv`**, **`switchers.novStartsToFirstByOtherRole`** und **`switchers.dualWeekendNovVsHigherYShare`**; `n ≥ 10` pro Zelle). [`fetch-prelim-starts.mjs`](../scripts/fetch-prelim-starts.mjs) nutzt `wsdc-results-parser.mjs` (`v2.7.0`), `wsdc-event-meta.mjs` und `wsdc-dataset-b-aggregator.mjs` über alle Runden (`prelim`, `quarter`, `semi`, `final`) und alle 5 Divisionen; mit `--write-funnels` (bzw. `--include-historical-a`) werden auch die `2018–2021`-Events für den kompletten Dataset-A-Neuschrieb (`wsdc-round-funnels-v2.json`) mitgenommen, während Dataset B sauber bei `2022–2026` bleibt. [`fetch-scoring-funnels.mjs`](../scripts/fetch-scoring-funnels.mjs) und [`fetch-eepro-funnels.mjs`](../scripts/fetch-eepro-funnels.mjs) schreiben `eventFrame` bei jedem Lauf mit und unterstützen mit `--v2` denselben gemeinsamen Parser für `wsdc-round-funnels-v2.json`.
* **Vor dem Produktiv-Austausch von A:** Vollausbau abgeschlossen (`375` Events, Drift-Check `97,3 %` exakt bestanden); als schlanke Frontend-Zwischendatei wurde [`public/data/wsdc-round-funnels-summary.json`](../public/data/wsdc-round-funnels-summary.json) (**`872,2 KB`**) über [`scripts/build-round-funnel-summary.mjs`](../scripts/build-round-funnel-summary.mjs) erzeugt (inkl. `--check` Freshness-Gate).
* **Offene Erweiterung Switchers (`r/WestCoastSwing`, 02.01.2027):** `switchers.novStartsToFirstByOtherRole` (sowie `startsToFirstFinal` / `startsToFiveFinals` / `dualWeekendNovVsHigherYShare`) künftig nach **Richtung `F→L` vs. `L→F`** splitten (inkl. Vergleich gegen Single-Role `L` bzw. `F`), um die Community-Beobachtung zu prüfen, ob erfahrene Follower beim Off-Role-Leaden in Novice klar profitieren, während Leader beim Off-Role-Followen eher unter dem Schnitt liegen. *(Bisher in `wsdc-prelim-starts.json` nur `directionCounts: FtoL 882 / LtoF 624`; `novStartsToFirstByOtherRole` ist noch kombiniert.)*

---

## 9. Kernbefunde aus dem Vollausbau `v2.7.0` *(01.01.2027 — Story-Steinbruch für Data Insights & Videos)*

* **Laufdaten:** `1h 36m 14s`, `0` Fehler, **`0` `skippedRequests`** (`2.878` `scoring.dance`-Requests über `283` Events + `191` `eepro.com`-Requests über `92` Events = **`375` Events**), `assertNoPii(): PASSED`, `finalistMatchPct` **`98,8 %` / `99,6 %`**, `ambiguousPct` EU **`1,2 %`** / NA **`1,0 %`** (`gatePassed: true`).
* **Verarbeiteter Umfang:** **`101.969`** Personen-Event-Einträge im RAM · **`3.877`** Callback-Panels · **`1.462`** Final-Panels · **`1.556`** eindeutige Judges (RAM-Keys) · **`1.487`** Finals · **`15.564`** Final-Paare · **`102.697`** Vorrunden-Starts.
* **Dateigrößen:** [`wsdc-prelim-starts.json`](../public/data/wsdc-prelim-starts.json) **`24,9 KB`** · [`wsdc-round-funnels-v2.json`](../public/data/wsdc-round-funnels-v2.json) **`8,39 MB`** *(minifiziert, Archiv)* · [`wsdc-round-funnels-summary.json`](../public/data/wsdc-round-funnels-summary.json) **`872,2 KB`** *(Frontend)* · [`wsdc-scoring-round-ids.json`](../public/data/wsdc-scoring-round-ids.json) **`222,3 KB`** (`283` Events).
* **v1-vs.-v2-Drift-Check:** **`1.451 / 1.491` (`97,3 %`)** Divisionen exakt identisch; Hauptdivisions-Finalquoten innerhalb **`0,00–0,36` Prozentpunkte** (`EU NOV 21,5 % / 21,5 %`, `EU INT 31,8 % / 31,8 %`, `NA NOV 20,9 % / 21,0 %`).

### 9a. Highlights aus Datei A (`wsdc-round-funnels-v2.json`)
* **Hauchdünne Final-Kanten:** Über die Hälfte aller Siege (**`51,1 %`** bei Platz `1 vs. 2`), **`66,6 %`** der Podien (`3 vs. 4`) und **`69,3 %`** der höheren Punktestufen (`5 vs. 6`) werden durch **eine einzige Richterstimme** entschieden.
* **Skating-System in der Praxis:** Nur **`4,7 %`** aller Finals haben einen einstimmigen Sieger; in **`54` Finals (`3,6 %`)** gewinnt ein Paar **ohne einen einzigen 1. Platz** (`1.156` Podien ohne 1. Platz). In **`15,7 %`** aller Finals hätte der einfache Durchschnitt einen anderen Sieger ergeben.
* **Semi-Final-Falle:** Von **`15.704`** einstimmigen Vorrunden-`Yes` scheiden **`3.506` (`22,3 %` — fast jeder Vierte)** in einer späteren Runde trotzdem noch aus.
* **Vom letzten Ticket aufs Podium:** **`1.234` Mal** landete jemand vom allerletzten Callback-Platz (oder als Nachrücker) am Ende auf dem **Podium**; **`62`** belegte echte `Alternate`-Nachrücker.
* **Lotterie-Zone & `A1`/`A2`/`A3`:** **`16,6 %`** aller Vorrunden-Starts stehen in der engen Cut-Zone; **`5.432` Mal** gaben erst `Alternate`-Stimmen den Ausschlag.
* **Partner-Effekt im Finale:** Stärkere und schwächere Hälfte wiegen **exakt gleich schwer** (`strongLinkRho -0,220` vs. `weakLinkRho -0,219`); Podiumsquote `beide stark` **`32,7 %`** (`n=4.829`) vs. `beide knapp` **`13,6 %`** (`n=132`).

### 9b. Highlights aus Datei B (`wsdc-prelim-starts.json`)
* **Richter-Mythen widerlegt:** In Vorrunden (`16.976` Judge-Runden) ist die Panel-Übereinstimmung bei Neulingen (`1–4`), Mittelstufe (`5–19`) und Veteranen (`20+`) **identisch (`0,65`)**; auch `allRookie` (`64,1 %`), `mixed` (`64,3 %`) und `allVeteran` (`64,5 %`) liegen praktisch gleichauf. **Aber:** Die aktivsten **`10 %`** der Judges bestreiten **`50,3 %`** aller Wertungen.
* **Heimvorteil (EU vs. Interkontinental):** Innerhalb Europas gibt es **keinen** Landes-Heimvorteil (Nachbarland **`39,2 %`** vs. Heimatland **`37,1 %`** über alle Event-Größen). Interkontinental kippt es in **beiden** Richtungen (`EU→NA` `43,2 % → 39,2 %`, `NA→EU` `40,6 % → 35,3 %`) — direkt erklärt durch **H1 (Reise-Magneten)**: Auswärts-Events sind in `INT`/`ADV`/`ALS` deutlich größer (`ADV` Ø `44,1` vs. `35,0`), in `CHMP` dagegen kleiner (`11,5` vs. `15,4`).
* **Kein „Dialekt-Vorteil“ im Finale:** Zufallspaare aus **verschiedenen Ländern** landen im Schnitt **besser** (Ø Platz **`5,99`** vs. **`6,40`**), konsistent in allen Vorrunden-Stärkegruppen.
* **Doppel-Start am selben Wochenende:** Kostet in der Hauptrolle **`−7,4` Prozentpunkte** (**`35,3 %`** vs. **`42,7 %`**), gezielt in der höheren Division (`Yes`-Median `0,4` vs. `0,5`). Mehr **Follower wechseln ins Leading (`882`)** als umgekehrt (`624`).
* **Pause vs. Frequenz:** Back-to-Back (`≤ 14 Tage`) **`37,7 %`**, `≤ 2 Mon.` `35,6 %`, `3–6 Mon.` `29,9 %`, `> 6 Mon.` `24,5 %` — aber bei **≥ 12 Mon. Pause (`n=1.475`)** springt die Finalquote beim Comeback von **`18,8 %`** auf **`25,2 %`**.
* **Echte Dauer & Pechsträhnen:** Ab dem allerersten `0`-Punkte-Start dauert es im Median **`3,4 Mon.`** (`2` Starts) bis zum 1. Finale und **`17,3 Mon.`** (`9` Starts) bis zum 5. Finale. Selbst spätere Aufsteiger haben im Median **`2` Vorrunden-Aus am Stück** (`25 %` sogar **`4+`**).
* **Stärkste Früh-Indikatoren:**
  * Erste 3 `NOV`-Starts: `< 30 % Yes` → Median **`16` Starts** bis 5 Finals · `30–50 %` → **`12`** · `> 50 %` → **`8`**!
  * `Alternate` beim nächsten Event: **`29,8 %`** Finale vs. **`15,4 %`** nach klarem `OUT`.
  * Nach dem 4. Finale (`nearGraduation`): kein Nervositäts-Knick (**`66,3 %`** Erfolg).
  * `sizeMixBySpeed`: Schnelle (`1` Start) und Langsame (`7+` Starts) haben **fast denselben Event-Größen-Mix** (`small` `8,7 %` vs. `8,6 %`).
* **Aufstieg & Divisionen:**
  * Härtester Sprung beim 1. Start: `NOV→INT` **`22,4 %`** und `ADV→ALS` **`23,2 %`** fast gleich hart; `INT→ADV` **`27,4 %`**.
  * Schnell-Aufsteiger (`5–7` Starts) holen in den ersten 3 `INT`-Starts **`28,8 %`** Finals vs. **`10,6 %`** bei Spät-Aufsteigern (`12+`); im `Q1` startet `INT` härter (`16,6 %`) als im `Q2` (`27,1 %`).
  * Nach dem 1. Finale Back-to-Back extrem stabil: `NOV` `44,3 %`, `INT` `41,8 %`, `ADV` `42,4 %`, `ALS` `45,6 %`, erst `CHMP` **`56,3 %`**.
  * Dauerbrenner (`≥ 10` Starts): `NOV` `7,4 %`, `INT` `18,3 %`, `ADV` `30,4 %`, `ALS` `35,5 %` — überall mit positivem `Yes`-Trend (`+20` Pkt. in `NOV`, `+10` Pkt. in `INT`/`ADV`/`ALS`).
* **Reisen, Format & Retention:**
  * Erstes Auslands-Event in `NOV`: Median schon beim **2. Start** — bei `75 %` noch **vor** dem 1. Finale.
  * Erststarter-Retention (`2023–2024`, `n=4.678`): **`69,0 %`** machen einen 2. Start, **`42,8 %`** schaffen mindestens ein Finale; Erst-Aus schreckt nicht ab (`70,3 %` Rückkehr vs. `62,8 %` nach sofortigem Finale).
  * `2` vs. `3` Runden bei kleinen Feldern (`< 40`): Direkt-Finale liefert durchgängig höhere Finalquoten (`ALS`: **`46,7 %`** vs. **`36,5 %`**).
  * Herbst-Effekt: im `Q4` sind **`61,5 %`** eines `NOV`-Feldes erfahrene `3+`-Starter:innen (vs. `55,7 %` im `Q1`).


---

## 10. Datei-Landkarte: Wer lädt, wer erzeugt, wann *(01.01.2027)*

| Datei | Wer lädt sie | Wer erzeugt sie | Wann |
|---|---|---|---|
| [`pro-wsdc-history.json`](../public/data/pro-wsdc-history.json) | Report 1 (`WsdcProgressionPage.tsx`), Insights-Hub, Pro-Profile (`ProWsdcSection.tsx`) | [`sync-wsdc-points.yml`](../.github/workflows/sync-wsdc-points.yml) → `scripts/sync-wsdc-points.mjs` (WSDC Points Registry) | wöchentlich, mittwochs 04:00 UTC |
| [`wsdc-community-insights.json`](../public/data/wsdc-community-insights.json) | Novice-Report (`NoviceDivisionPage.tsx`), Admin-Panel | [`sync-wsdc-analytics.yml`](../.github/workflows/sync-wsdc-analytics.yml), Modus `build-insights` → `scripts/build-wsdc-insights.mjs`; der anonyme R2-Snapshot dahinter entsteht im selben Workflow jede Nacht 02:15 UTC | nur manuell ausgelöst |
| [`wsdc-round-funnels-summary.json`](../public/data/wsdc-round-funnels-summary.json) | Novice-Report, Report 3 (`WcsRegionsPage.tsx`), Admin-Panel, `check-funnel-drift.mjs` | `scripts/build-round-funnel-summary.mjs` (aus dem v2-Archiv) | im Quartals-Sync [`sync-round-funnels.yml`](../.github/workflows/sync-round-funnels.yml) (1. Jan/Apr/Jul/Okt, 04:30 UTC) und bei jedem `fetch-prelim-starts.mjs --write-funnels` |
| [`wsdc-round-funnels-v2.json`](../public/data/wsdc-round-funnels-v2.json) *(Archiv, minifiziert)* | niemand im Browser | Quartals-Sync (`fetch-scoring-funnels.mjs` / `fetch-eepro-funnels.mjs` mit `--v2`, `--only-missing`) und `fetch-prelim-starts.mjs --write-funnels` (Vollneuschrieb) | quartalsweise bzw. manuell |
| [`wsdc-prelim-starts.json`](../public/data/wsdc-prelim-starts.json) | noch keine Seite | `scripts/fetch-prelim-starts.mjs --combined` (Vollausbau, RAM-only) | manuell |
| `wsdc-round-funnels.json` / `-historical.json` *(v1)* | nur noch `sync-round-funnels.mjs` | `fetch-scoring-funnels.mjs` / `fetch-eepro-funnels.mjs` | quartalsweise (Sync-Workflow) |

* **Reihenfolge im Quartals-Sync:** neue Events abrufen (v1 + `--v2`) → Summary neu bauen (`--check`) → Drift-Check gegen die Summary → Baseline auffrischen → v1, v2, Summary und Baseline committen.
* **Offen:** `build-insights` für die Community-Aggregate hat keinen Zeitplan; das Konzept nennt „monatlich oder bei neuen Data Stories“.


---

## 11. Abdeckungs-Vorbehalt für Datei B *(01.01.2027)*

**„Lückenlos“ gilt nur für Events, die auf `scoring.dance` bzw. `eepro.com` liegen — nicht gegenüber allen WSDC-Events.** Viele Events nutzen andere Systeme (z. B. `worlddanceregistry.com`), früher und in den USA besonders häufig.

| Jahr | WSDC-Events in der Registry *(Untergrenze, nur aus unserer Pro-Historie `pro-wsdc-history.json`)* | Funnel-Events (`scoring.dance` + `eepro.com`) | Anteil *(Obergrenze)* |
|---|---:|---:|---:|
| 2019 | 131 | 13 | 10 % |
| 2020 | 29 | 3 | 10 % |
| 2021 | 18 | 5 | 28 % |
| 2022 | 76 | 28 | 37 % |
| 2023 | 102 | 41 | 40 % |
| 2024 | 122 | 70 | 57 % |
| 2025 | 147 | 97 | 66 % |
| 2026 | 151 | 118 | 78 % |

* **Lesart:** Die Registry-Spalte zählt nur Events, bei denen mindestens eine Person aus unserer Pro-Datenbank Punkte geholt hat. Die echte Zahl liegt höher, der tatsächliche Anteil der Funnel-Events also niedriger. Die Tabelle zeigt nur den **Trend**: Die Abdeckung wächst jedes Jahr.
* **Konsequenz für `cohortByStartYear` (Datei B):** Starts bis zum 5. Finale (Median `10` für 2023, `9` für 2024, `8` für 2025) sind zwischen den Jahrgängen **nicht sauber vergleichbar**, weil bei früheren Jahrgängen mehr Starts und Finals nicht erfasst wurden. Die Richtung der Verzerrung ist **nicht geprüft**. In Reports nie als „es wird schneller/langsamer“ erzählen, höchstens mit diesem Vorbehalt.
* **Konsequenz für Regionen:** Die NA-Kohorte bleibt als **Untergrenze** gekennzeichnet. Auch „EU = Hauptwert“ gilt nur für die auf `scoring.dance` erfassten Events (§ 5).
* **Offene Prüfung:** Abdeckung je Region (EU/NA) und je Jahr getrennt zählen, sobald die Registry-Events mit Land/Region versehen sind.
