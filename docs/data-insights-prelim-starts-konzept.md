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
   * Sofortiger Abbruch bei HTTP `403` / `429` (keine Retry-Stürme)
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

## 5. Umsetzungsschritt & Abnahmekriterien (wenn wir starten)

1. **Dry-Test auf `3` EU-Events** (kleine Generalprobe ohne volle Datenmenge): Wir lassen das Skript nur über **3 einzelne EU-Turniere** laufen (z. B. ein kleines, ein mittleres und ein großes `scoring.dance`-Event) und prüfen:
   * Werden alle Runden und Finalist:innen sauber erkannt (*Parsing-Quote*)?
   * Tauchen wirklich **0** Namen, Text-Snippets oder Hashes in den Logs auf?
   * Besteht die fertige Mini-Ausgabe die automatische `assertNoPii()`-Prüfung?
   * *(Erst wenn diese 3-Event-Generalprobe grün ist, geht es an den großen Lauf.)*
2. **Phase 1 — Einmaliger EU-Pilot-Lauf** über die `EU`-Events `2022–2026` auf `scoring.dance` (im Hintergrund, sequenziell, `>= 2000 ms` Pause).
3. **Qualitätsbericht prüfen:** Wie hoch war die verworfene Kollisions-/Mehrdeutigkeitsquote? Wenn `> 15 %` → Grenzen nachschärfen statt blind veröffentlichen.
4. **Phase 2 (optional) — Erweiterung um NA (`eepro.com` + `scoring.dance`):**
   * Vorab kurz prüfen, ob `eepro.com` dieselben vollständigen Vorrunden-Namenslisten ohne Login liefert.
   * Wenn ja, beide Portale im **selben In-Memory-Hash-Lauf** (selber Einmal-Salt, weiterhin *Zero PII at Rest*) zusammenführen (`120` gültige NA-Events `2022–2026`: `83` `eepro.com` + `37` `scoring.dance`).
   * **Heimatregions-Regel (`≥ 70 %`):** Jede anonyme Hash-Laufbahn zählt zur EU-Kohorte, wenn `≥ 70 %` ihrer Starts in Europa lagen — bzw. zur NA-Kohorte bei `≥ 70 %` NA-Starts. Einzelne Urlaubs-Trips verwässern die eigene Region so nicht, werden als Start aber trotzdem mitgezählt.
   * **Ehrliche Einordnung für NA:** Weil in Nordamerika neben `eepro.com` und `scoring.dance` weitere Tools fehlen, muss ein NA-Wert im Report immer offen als **Untergrenze** gekennzeichnet sein (*„mindestens X Starts allein bei den erfassten Turnieren“*).
5. **Erst danach** als neue Data Story (im Referenz-Aufbau von Report 3: [`src/pages/WcsRegionsPage.tsx`](../src/pages/WcsRegionsPage.tsx)) gestalten — ohne Statistik-Jargon, mit offener Einordnung als *„ehrliche Annäherung über Europa `2023–2026`“*.
