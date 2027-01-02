# Ausweitung der Kursveranstaltungen auf ganz Deutschland & weitere EU-Länder

Stand: **26.12.2026** (Erst-Analyse auf Basis des aktuellen Bestands in `public/data/events.json` und `public/data/translations-en.json`).

> **Einordnung:** In [`docs/ideen-backlog.md`](./ideen-backlog.md) stehen deutschlandweite Dauerkurse bislang als *Explicit Non-Goal*. Dieses Dokument hält eine belastbare **Größen-, Volumen- und Aufwandsanalyse** fest, falls künftig eine schrittweise Ausweitung der Kursveranstaltungen (`kategorie: "kurs"`) auf ganz Deutschland und weitere EU-Länder geprüft wird. Sobald die konkrete Datendefinition (Felder pro Kurs) feststeht, wird diese Analyse entsprechend nachgeschärft.

---

## Kurz-Fazit

Technisch (Datenvolumen, D1-Speicher, Cloudflare Pages) sind EU-weite WCS-Kurse **gut beherrschbar** (+2,6–4,5 MB JSON roh, +0,6–1,0 MB gzip). **Der eigentliche Engpass ist nicht die Datenmenge, sondern die laufende Aktualität** – weil Kurse (anders als Festivals) häufiger Raum, Uhrzeit, Level oder Anmeldestatus ändern und oft nur in lokalen Tanzschul-Websites, Buchungs-Widgets oder Social Media stehen.

---

## 1. Gemessene Ist-Basis (aus dem Repo)

| Kennzahl | Ist-Wert (26.12.2026) |
|---|---|
| Events gesamt in `public/data/events.json` | **831** (489 Party, 201 Festival, **103 Kurs**, 36 Workshop, 2 Sonstiges) |
| Aktuelle Kurse (`kategorie: "kurs"`) | **103** – alle in DE innerhalb `≤ 155 km` um Hannover |
| Anbieter / Städte dieser 103 Kurse | **35 Anbieter** in **23 Städten** (Ø **~2,9 Kurse pro Anbieter**) |
| Dateigröße `events.json` | **1.258.558 B roh (~1,26 MB) / 283.933 B gzip (~284 KB)** (Ø **1.422 B roh / ~320 B gzip** je Kurs) |
| Dateigröße `translations-en.json` | **491.764 B roh (~492 KB) / 125.963 B gzip (~126 KB)** (Ø **~592 B roh / ~152 B gzip** je Eintrag) |
| **Gesamt pro Kurs (DE + EN)** | **~2.014 B roh / ~472 B gzip** |

---

## 2. Aufschlüsselung pro EU-27-Land & EU gesamt

*Annahmen:*
* Ein **Kurs** = eine laufende wöchentliche Kurs-Serie (z. B. „WCS Level 1 dienstags“), nicht jeder Einzeltermin.
* Die Schätzungen orientieren sich an unserer Ist-Dichte in DE-Nord/Mitte, den aktuellen Event-/Anbieter-Zahlen in `events.json` und der bekannten WCS-Szenedichte in Europa.
* **Erst-Aufwand (h):** Einmalige Zeit (rein manuell / halbautomatisch) für die Ersterfassung eines Landes – Anbieter finden, Kurspläne auslesen, Kurse mit Adresse/Uhrzeit/Level/Preis/Website anlegen, Geokodierung prüfen und Dubletten auflösen.
* **Pflege/Monat (h):** Laufender monatlicher Zeitaufwand (rein manuell), um den Bestand aktuell zu halten – also Anbieter-Websites turnusmäßig auf Änderungen prüfen (Ferienpausen, neue Starttermine, Preis-/Raum-/Uhrzeitänderungen, beendete Kurse archivieren) und Rückmeldungen einarbeiten.

| Land | Ist in `events.json` (Gesamt / Party / Fest.) | Gesch. Anbieter | Gesch. Kurse (Spanne) | Erst-Aufwand (h) | Pflege/Monat (h) |
|---|---:|---:|---:|---:|---:|
| **DE** – Deutschland | 300 (132 / 37)* | 220–300 | 650–1.050 | 60–110 | 18,0–35,0 |
| **FR** – Frankreich | 76 (58 / 17) | 130–190 | 400–700 | 45–80 | 14,0–26,0 |
| **SE** – Schweden | 40 (33 / 7) | 45–70 | 130–220 | 15–25 | 4,0–8,0 |
| **NL** – Niederlande | 26 (23 / 3) | 30–45 | 80–140 | 9–16 | 3,0–5,0 |
| **PL** – Polen | 22 (17 / 5) | 30–50 | 80–150 | 10–18 | 3,0–6,0 |
| **FI** – Finnland | 15 (12 / 3) | 20–35 | 60–110 | 7–13 | 2,0–4,0 |
| **BE** – Belgien | 23 (18 / 2) | 20–30 | 55–95 | 6–11 | 2,0–4,0 |
| **AT** – Österreich | 17 (13 / 4) | 18–28 | 50–90 | 6–10 | 2,0–3,5 |
| **ES** – Spanien | 16 (13 / 3) | 20–35 | 50–100 | 7–13 | 2,0–4,0 |
| **HU** – Ungarn | 14 (9 / 5) | 15–25 | 40–75 | 5–9 | 1,5–3,0 |
| **IT** – Italien | 10 (6 / 3) | 18–30 | 45–85 | 6–12 | 2,0–4,0 |
| **CZ** – Tschechien | 6 (4 / 2) | 12–20 | 30–55 | 4–7 | 1,0–2,5 |
| **DK** – Dänemark | 3 (3 / 0) | 10–18 | 25–50 | 3,5–6 | 1,0–2,0 |
| **PT** – Portugal | 5 (4 / 1) | 8–14 | 20–40 | 3–5 | 1,0–1,5 |
| **SI** – Slowenien | 5 (4 / 1) | 6–10 | 15–30 | 2–3,5 | 0,5–1,0 |
| **LU** – Luxemburg | 7 (6 / 0) | 4–6 | 10–20 | 1,5–2,5 | 0,5–1,0 |
| **RO** – Rumänien | 2 (2 / 0) | 6–12 | 15–30 | 2–4 | 0,5–1,5 |
| **BG** – Bulgarien | 3 (2 / 1) | 5–10 | 12–25 | 2–3,5 | 0,5–1,0 |
| **EE** – Estland | 1 (1 / 0) | 3–6 | 8–18 | 1,5–2,5 | 0,5–1,0 |
| **SK** – Slowakei | 0 (0 / 0) | 4–8 | 8–20 | 1,5–3 | 0,5–1,0 |
| **IE** – Irland | 1 (0 / 1) | 4–8 | 8–20 | 1,5–3 | 0,5–1,0 |
| **HR** – Kroatien | 0 (0 / 0) | 3–7 | 6–18 | 1–2,5 | 0,5–1,0 |
| **GR** – Griechenland | 0 (0 / 0) | 3–7 | 6–18 | 1–2,5 | 0,5–1,0 |
| **LV** – Lettland | 0 (0 / 0) | 2–5 | 4–12 | 1–2 | 0,2–0,5 |
| **LT** – Litauen | 0 (0 / 0) | 2–5 | 4–12 | 1–2 | 0,2–0,5 |
| **CY** – Zypern | 0 (0 / 0) | 1–3 | 2–6 | 0,5–1 | 0,1–0,3 |
| **MT** – Malta | 0 (0 / 0) | 1–2 | 2–6 | 0,5–1 | 0,1–0,3 |
| **Summe EU-27** | **592** *(ohne 103 Kurse: 489)* | **640–979** | **1.815–3.195** *(Ø ~2.505)* | **203,5–368,0 h** | **61,6–119,6 h/Monat** |

*\*Hinweis: Die 300 DE-Einträge enthalten bereits unsere 103 regionalen Kurse und 26 Workshops.*

### Nicht-EU-Kernmärkte in Europa (zur Einordnung)

Falls später auch Nicht-EU-Länder in Europa hinzukommen, bringen allein **CH** (77 Ist-Events), **GB** (46 Ist-Events) und **NO** (22 Ist-Events) noch einmal grob **+250–450 Kurse** (etwa ein weiteres „halbes Frankreich“).

---

## 3. Datenvolumen, Frontend & Infrastruktur

Ausgehend vom aktuellen `kurs`-Schema (1.422 B roh / ~320 B gzip pro Kurs; EN-Übersetzung 592 B roh / ~152 B gzip):

| Szenario | Zusätzl. Kurse | `events.json` Zuwachs | `translations-en.json` Zuwachs | SSG-Seiten `sugarpush.dance` (EN+DE) |
|---|---:|---:|---:|---:|
| **Nur DE gesamt** (Mittelwert) | ~850 | +1,21 MB roh (**+0,27 MB gzip**) | +0,50 MB roh (**+0,13 MB gzip**) | +1.700 Seiten |
| **EU-27 niedrig** | 1.815 | +2,58 MB roh (**+0,58 MB gzip**) | +1,07 MB roh (**+0,28 MB gzip**) | +3.630 Seiten |
| **EU-27 mittel** | 2.505 | +3,56 MB roh (**+0,80 MB gzip**) | +1,48 MB roh (**+0,38 MB gzip**) | +5.010 Seiten |
| **EU-27 hoch** | 3.195 | +4,54 MB roh (**+1,02 MB gzip**) | +1,89 MB roh (**+0,49 MB gzip**) | +6.390 Seiten |

### Technische Implikationen
* **Cloudflare D1:** Unkritisch (~3–8 MB zusätzlich inkl. Indizes und `event_translations`).
* **Frontend-Ladezeit (`events.json`):** Bei ~3.300–4.000 Einträgen wächst `events.json` auf **~4,8–5,8 MB roh (~1,1–1,3 MB gzip)**. Ab einer DE-weiten Ausweitung ist es sinnvoll, Kurse in eine eigene Datei (z. B. `courses.json` / Lazy Load) oder nach Region/Land zu splitten.
* **Cloudflare Pages 20.000-Dateien-Limit (Free):** Bei aktuell ~1.650 URLs in der `sugarpush.dance`-Sitemap lägen wir mit EU-27-Kursen (EN + DE) bei **~6.700–8.100 Dateien** – noch unter dem Limit, **solange jeder Kurs als Serie (1 Seite) statt als Einzeltermin angelegt wird**.
* **SEO / Split-Indexing:** Regionale Kurse (`≤ 175 km`) bleiben kanonisch bei `wcs-hannover.de`; überregionale DE-/EU-Kurse würden entsprechend auf `sugarpush.dance` liegen.

---

## 4. Manuell vs. KI-Automations (`prompts/` + D1-Admin-API)

* **Rein manuell (1 Person):**
  * *DE gesamt:* ~1,5–3 Arbeitswochen Vollzeit (60–110 h) für den Erstaufbau, danach ~0,5–1 Arbeitstag/Woche für Pflege.
  * *EU-27 gesamt:* ~5–9 Arbeitswochen Vollzeit (204–368 h) für den Erstaufbau, danach ~15–30 h/Woche (62–120 h/Monat).
* **Mit bestehenden KI-Radar-Automations + `translate-d1.mjs`:**
  * Reine Erfassung, D1-Import und EN-Übersetzung (Gemini Flash) sinken drastisch (Batch-Übersetzung für ~2.500 Kurse: wenige Minuten).
  * Der menschliche Restaufwand konzentriert sich auf: *Anbieter-Startliste finden, schwer lesbare Kurspläne (Bilder/PDFs/Widgets wie Eversports/Fitogram) prüfen, Dubletten auflösen und Stichproben-QA*. Das reduziert die laufende Pflegezeit realistisch um **ca. 60–75 %** (EU-27 laufend auf ca. **15–40 h/Monat**, verteilt über wöchentliche Länder-Cluster-Runs).

---

## 5. Radar-First-Strategie (minimaler Eigenaufwand)

Ziel ist ausdrücklich **keine manuelle Vollpflege**, sondern ein weitgehend **automatisierter Radar**. Freiwillige (z. B. *Community Heroes*) sollen optional und bei Bedarf Lücken schließen können.

* **Stärken des Radars:** HTML-Kurspläne in großen/mittelgroßen Städten sowie bei eigenständigen WCS-Crews/Vereinen lassen sich gut automatisch finden und aktualisieren (~65–80 % Erstabdeckung).
* **Grenzen:** Buchungs-Widgets in iframes (z. B. Eversports, Fitogram, DanceCloud), reine PDF-/Bild-Stundenpläne sowie Instagram/WhatsApp-Infos sind für reine Automationen schwer zuverlässig auszulesen.
* **Drei Bausteine gegen „Karteileichen“ ohne manuelle Nacharbeit:**
  1. **Anbieter-Registry statt blinder Suche bei jedem Lauf:** Jede Tanzschule/Crew bekommt einen festen Eintrag (URL, Land, Cluster, `last_checked_at`, Status wie `ok` / `widget_only` / `unreachable`).
  2. **Automatische Frische-/„Stale“-Logik:** Jeder Kurs führt ein `zuletzt_geprüft`-Datum. Im Frontend steht ein dezenter Hinweis (*„Zuletzt geprüft: Monat/Jahr“*). Ohne Bestätigung nach z. B. **90 Tagen** erscheint *„Bitte vorab beim Anbieter prüfen“*; nach **180 Tagen** wandert der Kurs automatisch ins Archiv.
  3. **Niedrigschwellige Community-Korrektur:** Ein kleiner Button direkt am Kurs (*„Stimmt etwas nicht? / Kurs aktualisieren“*) ermöglicht es Freiwilligen und Tänzer:innen, genau die 15–20 % Sonderfälle zu melden.
* **Empfohlene Rollout-Reihenfolge:** Erst als Pilot **DE-weit** (3 Cluster analog zu den Socials: Nord/Ost, West, Süd) starten, Trefferquote und Widget-Anteil über Run-Analytics (`sync_runs`, `run_feedback`) messen und erst danach schrittweise die starken EU-Länder (**FR, SE, NL, PL, AT, FI, BE**) ergänzen.

---

## 6. Update-Intervall & Machbarkeit (zusätzlich zu den bestehenden Automations)

Aktuell laufen bereits **14 aktive Automations** (siehe [`docs/automations.md`](./automations.md)), insgesamt ca. **23 Runs/Woche**.

Für Kurse gilt eine realistische Verarbeitungsgröße von **~15–25 Anbieter-URLs pro LLM-Radar-Run**. Daraus ergibt sich für den reinen Bestandscheck (ohne Initial-Seeding):

| Taktung | DE allein (~260 Anbieter) | EU-27 gesamt (~810 Anbieter) | Bewertung |
|---|---:|---:|---|
| **1×/Woche alle Anbieter (reiner LLM-Radar)** | ~12–15 Runs/Woche | **~40 Runs/Woche** *(zusätzlich!)* | Unverhältnismäßig: ~80–90 % Leerlauf, da Kurse sich meist nur quartals-/halbjahresweise ändern; erhöht zudem Block-/Rate-Limit-Risiko |
| **Alle 4 Wochen (reiner LLM-Radar)** | ~3–4 Runs/Woche | **~10 Runs/Woche** *(1–2/Nacht)* | Gut machbar als Ergänzung zum Bestand; in Wechselphasen (Jan, Sep) kurzzeitig auf 2 Wochen verdichtbar |
| **Wöchentlicher Hybrid-Check (empfohlen)** | 1 Skript-Lauf + **~1–2 LLM-Runs/Woche** | 1 Skript-Lauf + **~3–5 LLM-Runs/Woche** | **Wöchentliche Aktualität** bei minimalen Kosten/Quotas |

### Empfohlenes Modell: Wöchentlicher Hybrid-Check (Diff + LLM)
1. **Stufe 1 – Günstiges Skript (1×/Woche, ohne LLM):** Ruft alle bekannten Anbieter-URLs aus der Registry ab, bereinigt dynamische Seitenbestandteile (z. B. CSRF-Tokens/Timestamps) und vergleicht den Text-Hash mit der Vorwoche. Laufzeit: wenige Minuten, praktisch 0 Token-Kosten.
2. **Stufe 2 – Gezielter LLM-Radar:** Nur für die URLs mit echter Inhaltsänderung (typisch ~5–15 % pro Woche) sowie überfällige Anbieter (Sicherheitsnetz alle 6–8 Wochen) startet der LLM-Lauf und pflegt Änderungen atomar über die D1-Admin-API ein.
3. **Sonderfall Widgets/PDFs:** Werden automatisch mit `status: widget_only` markiert und nicht jede Woche vergeblich vom LLM geparst; sie laufen sauber über das `zuletzt_geprüft`-Signal und optionale Community-Meldungen.

---

## 7. Vorschlag für die Kurs-Felder (Schema-Entwurf)

### Ist-Befund in `public/data/events.json` (103 bestehende Kurse)
* **Zu 100 % befüllt:** `id`, `status`, `titel`, `kategorie`, `region`, `countryCode`, `ort`, `veranstalter`, `uhrzeit`, `preis`, `quelle`, `website`, `beschreibung`, `hinzugefuegt_am`, `lat`, `lng`, `coordSource` *(sowie `regionLabel`/`distanceKm` – Hinweis: künftig keine statischen Hannover-Entfernungen gemäß `GEMINI.md`)*.
* **Häufig befüllt:** `wiederholung` (83 %), `datum` (73 %), `mitgliedschaft` (60 %), `mitgliedschaftQuelle` (60 %), `endDatum` (49 %).
* **Selten befüllt:** `anmeldung` (7 %), `anmeldungModus` (7 %), `trainer` (5 %), `locationDetails` (2 %), `ticketStatus` (1 %).

### A. Empfohlene zusätzliche Pflicht-/Filterfelder (pro Kurs)
Diese Informationen stecken heute meist im Freitext (`titel`, `uhrzeit`, `beschreibung`) und sollten für DE/EU-weite Filter und automatische Pflege strukturiert vorliegen:

| Feld | Typ / Beispielwerte | Zweck |
|---|---|---|
| `wochentag` | `mon`..`sun` (oder Liste) | Filter „Kurse am Dienstag“ statt Freitext-Parsing |
| `startzeit` / `endzeit` | `"19:10"` / `"20:10"` | Klare Anzeige & Sortierung |
| `level` | `beginner`, `improver`, `intermediate`, `advanced`, `all_levels`, `practice` | Wichtigster Filter für Einsteiger & Tänzer:innen |
| `kursformat` | `laufend`, `kursreihe`, `schnupperkurs`, `probestunde` | Trennt wöchentliche Serien von zeitlich begrenzten Kursstarts |
| `einstieg` | `jederzeit`, `fester_start`, `probestunde`, `auf_anfrage` | Zeigt sofort, ob man laufend dazustoßen kann |
| `partner_noetig` | `rotation`, `egal`, `fester_partner`, `unbekannt` | Häufigste Rückfrage von Einsteigern |
| `sprache` | ISO-Code (`de`, `en`, `fr`, `sv`, …) | Essenziell bei EU-weiter Suche / Expats |

*Einordnung (unabhängig von einer DE/EU-Ausweitung):* Die Strukturierung lohnt sich **bereits für die 103 bestehenden Kurse** (echte Filter/Sortierung, einmalige DE/EN-Labels statt Freitext-Übersetzung, saubere Validierung in Admin-UI, Meldeformular & Prompts). Detailtexte wie ÖPNV, Parken oder Kündigungsfristen bleiben weiterhin sinnvoll im Freitext (`beschreibung`, `mitgliedschaft`).

### B. Radar- & Frische-Metadaten (pro Kurs)
| Feld | Typ / Beispielwerte | Zweck |
|---|---|---|
| `provider_id` | FK → `course_providers` | Verknüpft mehrere Kurse derselben Schule/Crew |
| `last_verified_at` | `YYYY-MM-DD` | Steuert Anzeige *„Zuletzt geprüft“*, 90-Tage-Hinweis & 180-Tage-Archiv |
| `verify_status` | `ok`, `stale`, `archived` | Maschinell lesbarer Aktualitätsstatus |

### C. Getrennte Anbieter-Registry (`course_providers`)
Pro Schule/Crew genau **1 Datensatz** (damit eine Schule mit 4 Kursen im Hybrid-Check nur 1× geprüft wird):
`provider_id`, `name`, `country_code`, `city`, `website`, `schedule_url`, `source_type` (`html` | `widget_only` | `pdf` | `social_only` | `manual`), `content_hash`, `last_checked_at`, `status` (`ok` | `changed` | `unreachable`).

*(Volumen-Auswirkung der neuen Felder: nur ca. **+150–250 B roh / ~40–60 B gzip pro Kurs** – insgesamt unkritisch.)*

---

## 8. Architektureinordnung & offene Punkte

* **Festlegung Crawling-Strategie & Sweet-Spot-Invariante (26.12.2026):**
  * **Leitprinzip:** Bewusst den **Sweet Spot zwischen Datenaktualität und Token-Verbrauch** suchen – kein blinder Voll-Scan aller Anbieter pro Woche per LLM.
  * **Vereinbarter Ansatz:** Anbieter-Registry (`course_providers`) verhindert Doppel-Checks; günstiges wöchentliches HTTP-/Hash-Check-Skript erkennt Änderungen ohne LLM; der LLM-Radar läuft gezielt nur für geänderte Seiten (plus Sicherheitsnetz alle 6–8 Wochen).
* **Entscheidungstendenz (`events` denormalisiert behalten):** Die zentrale `events`-Tabelle bleibt bewusst denormalisiert (eine Single Source of Truth für alle Kategorien inkl. `kurs`, kein unnötiger Join-/Umbau-Ballast). Wie der Export in JSON-Dateien gesplittet wird (z. B. später `courses.json` per Lazy Load), ist davon entkoppelt. **Einzige sinnvolle Normalisierung bei einem späteren Kurs-Radar:** die kleine Tabelle `course_providers` (URL, `content_hash`, `last_checked_at`, Status), damit ein Anbieter mit mehreren Kursen nur 1× geprüft wird.
* **Client-JSON-Split & Umgang mit dem „Welt“-Filter (Einschätzung 26.12.2026):**
  * *Reicht `events.json` + `courses.json` (+ bestehendes `pro-profiles.json`)?* **Ja.** Alle Nicht-Kurs-Events (`party`: 130 KB gzip, `festival`: 78 KB gzip, `workshop`: 16 KB gzip, `sonstiges`: 1 KB gzip) liegen zusammen nur bei **~226 KB gzip** – eine weitere Aufspaltung nach Kategorie bringt kaum Nutzen, erschwert aber Suche/Filter.
  * *Wichtiger Begleit-Split:* **`translations-en.json`** (heute 481 KB roh / 126 KB gzip) wächst linear mit. Bei Abspaltung von `courses.json` sollte deshalb konsequenterweise **`courses-translations-en.json`** (Lazy Load nur im EN-Modus) mit abgespalten werden.
  * *„Welt“-Filter bei Kursen (wenn nach Ländern geshardet wird):*
    1. **Standard (empfohlen):** Im „Welt“-Modus bleiben Events (Partys, Festivals, WSDC) voll geladen wie heute; für Kurse liefert eine winzige **`courses-summary.json`** (~2–5 KB) nur die **Zähler pro Land/Stadt**. Die eigentlichen Kursdaten (`courses/DE.json`, `courses/FR.json`, …) werden erst nachgeladen, sobald ein Land, eine Stadt oder ein Radius gewählt wird.
    2. **Einfache Übergangsstufe:** Solange `courses.json` unter ~300–400 KB gzip bleibt (z. B. DE-weit), reicht eine einzelne Datei per Lazy Load.
    3. **Optional später:** Echte weltweite Kurssuche über `GET /api/courses?...` (Cloudflare Pages Function gegen D1) statt Bulk-Download.
  * *UX-Konzept (wie Nutzer:innen das ohne Technik-Jargon verstehen):*
    1. **Keine stumme Ausblendung, sondern Inline-Kachel mit Länder-Chips:** Steht der Filter landesübergreifend/„Welt“, zeigt die Liste eine dezente Karte mit den Top-Ländern aus `courses-summary.json` (z. B. *„Wöchentliche Kurse findest du pro Land/Stadt – wähle z. B. DE (850), FR (550), SE (175)“*). Ein Klick lädt genau dieses Land.
    2. **Aktive Rückfrage beim Klick auf den `Kurse`-Filter:** Klickt jemand im „Welt“-Modus explizit auf `Kurse`, öffnet sich direkt eine kompakte Land-/Stadt-Auswahl (inkl. *„In meiner Nähe“*).
    3. **Auf der Karte:** Statt leerer Karte zeigt `courses-summary.json` klickbare Länder-Badges (`DE · 850`), die beim Klick reinzoomen und `courses/DE.json` nachladen.
    4. **Gemerktes Land / Standort (`localStorage`):** Wer einmal seine Stadt/sein Land gewählt hat, sieht beim nächsten Besuch automatisch seine Kurse; die Meldung erscheint nur beim bewussten Wechsel auf „Welt“.
    5. **Nutzerzentrierter Wortlaut:** Nie *„Dateigröße/JSON“* erwähnen, sondern den Nutzen betonen (*„Kurse sind regional nach Land/Stadt gegliedert“*).
    6. **Wechsel zwischen Land/Region und „Welt“ (z. B. `DE → Welt`):**
       * **Cache behalten, aber keine Mischdaten anzeigen:** Bereits geladene `courses/<CC>.json` bleiben im In-Memory-Cache (beim Zurückwechseln sofort ohne neuen Request da), werden in der länderübergreifenden „Welt“-Ansicht aber **nicht** zwischen internationale Events gemischt. Die Anzeige ist stets deterministisch nach Filter-Scope, nicht nach Cache-Zustand.
       * **Filter-Zähler:** Kommen im Welt-Modus immer aus `courses-summary.json` (Gesamt-/Ländersummen), nie nur aus dem zufälligen Cache.
       * **Aktiver `Kurse`-Filter beim Wechsel auf „Welt“:** Stand `Kurse` bzw. `Alle Kategorien` offen, zeigt die UI keine leere Liste, sondern die Inline-Kachel zur Länder-/Stadtwahl (bereits geladene Länder können dezent als sofort verfügbar markiert sein). Stand ein Nicht-Kurs-Filter (`Keine Kurse`, `Partys`, `Workshops`, `WSDC`) offen, erfolgt der Wechsel lautlos.
* [ ] Finale Auswahl der Kurs-Felder abstimmen (Pflicht vs. optional; Mehrfach-Levels vs. 1 Eintrag je Level).
* [ ] Schwellwerte für Stale-Hinweis (z. B. 90 Tage) und Auto-Archiv (z. B. 180 Tage) finalisieren.
* [ ] Pilot-Scope für DE-weiten Hybrid-Check festlegen (3 Cluster: Nord/Ost, West, Süd).

---

## 9. Empfohlener Umsetzungsplan & finalisierte Schritt-1-Spezifikation (26.12.2026)

* **Schritt 1 – D1-Schema, Backfill, Admin-UI & Prompts *(umgesetzt auf `main`, 26.12.2026)*:**
  * **Migration:** `db/migrations/027_course_fields.sql` erweitert die denormalisierte `events`-Tabelle um 10 optionale `TEXT NOT NULL DEFAULT ''`-Spalten:
    * `course_weekday` (`mon`..`sun`, kommagetrennt bei Mehrfachangaben)
    * `course_start_time` / `course_end_time` (`HH:MM`, z. B. `"19:10"` / `"20:10"`)
    * `course_level` (`beginner`, `improver`, `intermediate`, `advanced`, `all_levels`, `practice`, kommagetrennt bei Kombi-Kursen)
    * `course_format` (`laufend`, `kursreihe`, `schnupperkurs`, `probestunde`)
    * `course_entry` (`jederzeit`, `fester_start`, `probestunde`, `auf_anfrage`)
    * `course_partner` (`rotation`, `egal`, `fester_partner`, `unbekannt`)
    * `course_language` (ISO-Code, z. B. `de`, `en`, kommagetrennt bei zweisprachigen Kursen)
    * `last_verified_at` (`YYYY-MM-DD`)
    * `verify_status` (`ok`, `stale`, `archived`)
  * **Kombi-Kurse:** Kommagetrennte Enums pro Feld (z. B. `course_level = 'improver,intermediate'`) – die **103 bestehenden Kurs-Zeilen bleiben unverändert** (kein Auftrennen).
  * **Lieferumfang Schritt 1:** D1-Migration + `db/schema.sql`, Export-/TypeScript-Typen (`src/lib/types.ts`), DE/EN-Enum-Labels, Backfill der 103 bestehenden Kurse, Admin-API/Admin-UI-Felder + `prompts/event_rules.md` & `prompts/update_regional.txt`.
* **Schritt 2 – Eine `courses.json` + `courses-translations-en.json` *(umgesetzt auf `main`, 26.12.2026)*:** Export in `scripts/export-d1.mjs` (inkl. Allowlist-Fix in `src/lib/d1Mirror.ts` für alle 10 Kursfelder), `sync-events.yml`, zentraler Loader `loadCoursesPayload()` (`src/lib/d1Client.ts`, **Option A: paralleles Laden**), `loadCourseTranslationsForLocale()` (`src/lib/translations.ts`, nur EN), alle Frontend-Aufrufer (`VeranstalterPage`, `AdminHome`, `AdminStats`, `ChangeReportPanel`), Vite-SSG-Helpers (`vite.config.ts`) sowie `seed-preview-d1.mjs` & `send-weekly-runs-digest.mjs`.
* **Schritt 3 – Länder-Sharding (`courses/DE.json`, `courses/FR.json`, … + `courses-summary.json`) *(erst später bei echtem EU-Wachstum)*:** Bei aktuell **103 Kursen (22 KB gzip)** in nur **1 Land** wäre Länder-Sharding samt „Welt“-Filter-UX-Flow jetzt noch vorzeitige Optimierung. Dank `loadCourses()` später an genau einer Stelle nachziehbar.
* **Querverweis Mehrsprachigkeit / lokale Landessprachen:** Diskussion zu `source_lang` („Native-First“), EN als Brückensprache und clientseitigen UI-Sprachen (z. B. Polen) siehe [`docs/mehrsprachigkeit.md`](./mehrsprachigkeit.md) §9.

---

## 10. Pilot-Entscheidung: Deutschland (DE) – Stand 26.12.2026

* **Gewähltes Pilotland:** **Deutschland (`DE`)** – größter direkter Mehrwert, keine neue UI-Sprache nötig, sauberer Test für Anbieter-Registry, Hybrid-Check, Widget-Anteil und Lazy Loading.
* **Englische Beschreibungen (Expats in DE):** Ja – läuft automatisch über `scripts/translate-d1.mjs` (`DE → EN`) und landet sauber getrennt in `public/data/courses-translations-en.json`.
* **Lazy Loading (Option B):** Wird im Zuge des DE-Piloten getestet (`courses.json` + `courses-translations-en.json` über `loadCoursesPayload()` erst bei Bedarf nachladen statt parallel beim Erstaufruf).
* **Gebündelte Automation (statt 3 einzelner Trigger, analog Nutzerpräferenz):**
  * **`prompts/update_courses_de.txt`** (`source = courses_de`, wöchentlich So 03:00 `Europe/Berlin`, Cron `0 3 * * 0`) rotiert deterministisch per `ISO-Woche % 3` durch die 3 DE-Cluster `> 175 km` Luftlinie um Hannover:
    * `0` → **DE-Nord-Ost** (BE, BB, MV, SN, ST, SH-Nord, TH)
    * `1` → **DE-West** (NRW, HE, RP, SL)
    * `2` → **DE-Süd** (BY, BW)
  *(Region `≤ 175 km` bleibt exklusiv bei `prompts/update_regional.txt`.)*
* **Split-Indexing (verifiziert gegen `GEMINI.md`):** Kurse `≤ 175 km` bleiben kanonisch bei `www.wcs-hannover.de`; überregionale DE-Kurse (`> 175 km`) laufen kanonisch auf `sugarpush.dance`.
* **Status DE-Pilot-Setup:**
  * [x] Rotierender Prompt `prompts/update_courses_de.txt` angelegt + `prompts/event_rules.md` §5, `src/lib/runAnalytics.ts` (`EXPECTED_RUN_INTERVAL_HOURS`) und `docs/automations.md` synchron aktualisiert (26.12.2026).
  * [x] **Option B (Non-Blocking-Hintergrundladen für `courses.json` + `courses-translations-en.json`)** für **beide Brands** identisch in `src/lib/d1Client.ts`, `src/App.tsx` & `src/pages/PlannerPage.tsx` (`/karte/`, `/events/`, `/planer/`, `/kalender/`, `/wsdc/`) aktiviert (26.12.2026): Erst-Render wartet nur auf `events.json` (247 KB gzip), danach lädt `courses.json` (48,5 KB gzip) automatisch non-blocking im Hintergrund nach, sodass alle Filter-Zähler (`Kurse`, `Alle Kategorien`) und Filteroptionen (Stadt, Anbieter, Radius) sofort zur aktiven Filtereinstellung stimmen. Solange `coursesState !== 'loaded'`, blendet `PlannerFilterBar` (`coursesLoaded`) die Zähler auf `Kurse` und `Alle Kategorien` aus, um ein irreführendes `Kurse (0)` zu vermeiden. `WorldMapPage.tsx`, `VeranstalterPage.tsx` und `ProsPage.tsx` laden `courses.json` weiterhin parallel mit (`includeCourses: true`). Erst bei echtem EU-Wachstum (> 300 KB gzip) wird auf `courses-summary.json` + Länder-Sharding gewechselt.
  * [x] Automation #15 (`WCS Hannover – Kurs-Radar DE`, Trigger `5f82cb78-d3a5-50df-8621-dd9acfe6dcfb`) am 26.12.2026 angelegt *(Hinweis: Cron steht aktuell auf `0 3 */2 * *` statt `0 3 * * 0` — Prüfung in `docs/backlog.md` vermerkt)*.
  * [x] Initial-Seed für die 3 DE-Cluster abgeschlossen (**97 verifizierte Kurse gesamt**, `activeTotal: 928`, **201 Kurse** inkl. Region Hannover):
    * **DE-Nord-Ost (Batch 1 + 2: 22 Kurse** in Berlin, Leipzig & Dresden; Run 1 `39dce701-713a-478f-82a5-8cea7a4f8411`, Run 2 `62076235-aed5-4a47-91c5-c178ee014d82`, Feedback #10 `westcoastswing-dresden.de/tanzschulen`). Geocoding & QA-Check (`5039f3e2-62fb-4f0d-9c2c-75dadf8ec1a2`, `keine_aenderungen`, 22/22 mit `lat`/`lng`) abgeschlossen.
    * **DE-West (Batch 3 + 3b: 36 Kurse):** Frankfurt Tanzt (7×), Köln (7×: Weißhausstraße 4×, CSC 1×, Tanzraum 2×; Run `f0cf78fc-8284-4dce-98dc-12e1b9c3da92`), sowie Düsseldorf (Dresen 8×), Bonn (bonn tanzt 4×), Darmstadt (TU Darmstadt USZ 3×, EN), Wiesbaden (Weber 2×), Mainz (Manfred S 2×), Essen (Overrath 1×), Mülheim/Bochum (WCS Ruhrgebiet 2×).
    * **DE-Süd (Batch 4 + 4b: 39 Kurse):** München (CIRCULO 7×), Stuttgart (Tanzloft 5×), Nürnberg (Köpke 6×), Freiburg (Time 3×; Run `59e959ae-736c-40e5-9f75-42f3a06a4dc8`), sowie Karlsruhe (Tanzloft 5×), Mannheim (Tanzloft 4×), Augsburg (Hep Cat Club 5×), Regensburg (DANCEIMPERIAL 4×).
    * *Batch 3b + 4b Run:* `515683a2-d295-4a32-b562-86b37ad36a0b` (`created: 40`, inkl. `wiederholung` & `run_feedback` zu Heidelberg/`tjdance.de` & WCS Ruhrgebiet). `wiederholung`-Backfill für Batch 1–4: Run `1fb09289-1203-4ac5-9694-3873686a9f2b` (26/26 aktualisiert).
    * Übergabe an die rotierende Wochen-Automation #15 (`courses_de`, `prompts/update_courses_de.txt`) für den laufenden Betrieb.
