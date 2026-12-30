# Sugar Push (`sugarpush.dance`) – Design-Dokument: Hero-Redesign & Startfilter (EN / FR / PL)

**Status:** Entwurf / In Diskussion (Living Document)  
**Stand:** 27.12.2026  
**Plattform:** `sugarpush.dance` (`/`, `/fr/`, `/pl/`, perspektivisch `/de/`)  
**Abgrenzung:** `wcs-hannover.de` bleibt **unverändert** beim bewährten lokalen Hannover-Highlights-Karussell.  
**Interaktive Mockups:** [`docs/assets/hero-mockups/sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html) (direkt im Browser öffnen: Konzepte A–D + Ist-Zustand, EN/FR/PL, Desktop/Mobil 390px, Hell/Dunkel)

> **Living-Doc-Zweck:** Dieses Dokument sammelt Diagnose, Datenbasis, Hero-Konzepte, Mockups, Vor-/Nachteile und offene Entscheidungen (`HERO-E1`–`HERO-E6`). Neue Entscheidungen und Iterationen werden hier laufend fortgeschrieben.

---

## 1. Ausgangslage & ehrliche Diagnose (Ist-Zustand)

Das aktuelle Highlights-Karussell in [`src/components/HeroSection.tsx`](../src/components/HeroSection.tsx) stammt historisch aus `wcs-hannover.de`. Dort funktioniert es gut, weil der **Ort feststeht** (*Hannover & Region*) und jede:r sofort wissen will: *„Wo kann ich diese Woche tanzen?“*

Auf `sugarpush.dance` erzeugt dasselbe Muster dagegen **vier konkrete Brüche**:

1. **Unbekannter Standort, falsches Default-Signal:**
   * Auf `/`, `/fr/` und `/pl/` startet die Box identisch mit **„WSDC Europe“** ([`HeroSection.tsx`](../src/components/HeroSection.tsx), [`src/lib/sugarpushHighlights.ts`](../src/lib/sugarpushHighlights.ts)).
   * Wer aus Lyon, Paris, Warschau oder Krakau kommt, sieht zuerst fremde WSDC-Festivals – und **kein einziges Signal**, dass wir bereits **280 Angebote im frankophonen Raum** (davon 231 in FR) bzw. **109 Angebote in Polen** führen.
2. **Doppelung & vertikale Schwere:**
   * Das Karussell nimmt auf Mobil fast einen kompletten Bildschirm (`68–79 svh`, Sektion `min-h-[calc(100svh-...)]`) ein, zeigt im Grunde dieselben Event-Karten wie direkt darunter in `#veranstaltungen` – nur in einem schmalen 1–2er-Blätterfenster – und schiebt die eigentliche interaktive Liste/Timeline weit nach unten.
3. **Versteckter Default-Filter-Bug in der Liste darunter:**
   * In `DEFAULT_PLANNER_FILTER` ([`src/lib/plannerFilter.ts`](../src/lib/plannerFilter.ts)) steht für Sugar Push aktuell pauschal `homeCity: 'berlin'` + `regionalScope: 'local'`.
   * Erstbesucher:innen ohne `localStorage` auf `/`, `/fr/` oder `/pl/` bekommen unten in der Liste also standardmäßig **Berlin (+15 km)** vorgefiltert.
4. **Größter lokaler Datenschatz ist standardmäßig unsichtbar:**
   * In FR (64 %) und PL (69 %) sind **regelmäßige Kurse** der zahlenmäßig größte Teil des Bestands – in der Liste unten sind Kurse aber per Default ausgeblendet (`NO_KURS_CATEGORIES`), damit sie die Event-Timeline nicht fluten. Ohne sichtbaren Einstieg im Hero merken viele Besucher:innen gar nicht, dass diese Kurse existieren.

---

## 2. Datenbasis (Stand 27.12.2026)

Quelle: `public/data/events.json` + `public/data/courses.json` (aktive, nicht abgelaufene Einträge):

| Scope / Seite | Gesamt aktiv | Städte | Kurse (`kurs`) | Socials (`party`) | Workshops | Festivals ges. (davon WSDC) | Pro (ohne WSDC) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Global EN (`/`)** | **1.219** | 35 Länder | 471 | 485 | — | 169 WSDC | 63 |
| **Frankophoner Raum (`/fr/`)** *(FR + Romandie + Wallonie/Brüssel; davon 231 allein in FR)* | **280** | ~71 | **180** *(64 %)* | **72** | 7 | 19 (**14 WSDC**) | 9 |
| **Polen (`/pl/`)** | **109** | ~26 | **75** *(69 %)* | **17** | 8 | 5 (**4 WSDC**) | 1 |

*(Für `/de/` auf `sugarpush.dance` gilt dasselbe Prinzip perspektivisch für den DACH-Raum.)*

**Reale Beispiel-Termine (Stand 27.12.2026, auch in den interaktiven Mockups genutzt):**
* **WSDC Europe:** *New Years Swing Fling* (London, GB, 30.12.–03.01.), *SwingVester* (Wels, AT, 30.12.–04.01.), *Westie Gala* (Stockholm, SE, 31.12.–04.01.), *BudaFest Open WCS* (Budapest, HU, 05.01.–10.01.)
* **WSDC Global:** *UCWDC Country Dance Worlds* (Dallas, US, 28.12.–03.01.), *Floorplay Swing Vacation* (Orlando, US, 30.12.–03.01.), *Spotlight New Year's* (Nashville, US, 30.12.–03.01.)
* **FR:** *Soirée West New Year Swing* (Bordeaux, 31.12.), *West 2Move – 100% WCS* (Viry-Châtillon, 31.12.), *Push Ton West* (Toulouse, 02.01.), *New Year Swing – WCS & Shag* (Fabrègues, 02.01.)
* **PL:** *Crossover Social Party (WCS-Floor)* (Poznań, 27.12.), *West Coast Swing Praktis z Asią i Olo* (Wrocław, 29.12.), *Neonowe preparty · WCS Practice* (Toruń, 30.12.), *Mały Praktis WCS – Poznań Tańczy Westa* (Poznań, 31.12.)

---

## 3. Anfangsfilter-Konzept (ohne Stadt zu raten)

**Grundregel (Prioritätskette):**

`URL-Query-Parameter` **>** `gespeicherter localStorage-Standort` **>** `sprach-/raumbezogener Default`

Statt pauschal `homeCity: 'berlin'` zu setzen, sollte der Default ohne explizite Nutzerwahl **auf Raum-/Sprach-Ebene** starten:

| Seite | Vorgeschlagener Anfangsfilter für `#veranstaltungen` | Begründung |
| :--- | :--- | :--- |
| **`/` (EN, Global)** | `WSDC: Alle` · `Pro: Alle` (oder `Europa`) · `Socials: Aus` bis Stadt/`Near me` gewählt wird | Globaler Überblick (232 Top-Events) ohne Berlin-Zwang; prominenter `Pick your city / Near me`-Einstieg direkt im Hero |
| **`/fr/` (FR)** | **Frankreich & Frankophonie** (`FR` + Romandie + Wallonie/Brüssel), ohne Stadt-Zwang, ohne Kurse (`100` Events + 1-Klick-Toggle auf `180` Kurse) + optional `WSDC Europa` | Füllt Liste & Karte sinnvoll über den gesamten frankophonen Raum, ohne eine Stadt vorzuschreiben |
| **`/pl/` (PL)** | **Ganz Polen (`PL`)**, ohne Stadt-Zwang, ohne Kurse (`34` Events + 1-Klick-Toggle auf `75` Kurse) + optional `WSDC Europa` | Extrem übersichtlicher Landesüberblick; niemand aus Krakau oder Danzig bekommt Warschau oder Berlin aufgezwungen |
| **`/de/` (DE, optional analog)** | **DACH-Raum** ohne Stadt-Zwang (+ optional `WSDC Europa`) | Konsistentes Prinzip über alle `sugarpush.dance`-Sprachseiten hinweg |

**Datenhygiene-Hinweis für Stadt-Chips:** Im aktuellen Bestand existieren vereinzelte Schreibvarianten doppelt (z. B. `Nantes`/`nantes`, `Poznań`/`poznan`, `Liège`/`liege`). Beim Erzeugen der Top-Städte-Chips müssen Städte über `normalizeKey()` sauber dedupliziert werden, damit jede Stadt genau einmal erscheint.

---

## 4. Die Hero-Konzepte (`A+B`, `A`–`D`) + Ist-Zustand

Alle Konzepte lassen `wcs-hannover.de` unberührt und ersetzen ausschließlich den Sugar-Push-Hero durch **eine gemeinsame, sprach-parametrisierte Komponente**. Zum direkten Ausprobieren: [`sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html).

### Hybrid `A + B`: „Abholen & Zahlen“ – Ruhige 2×2-Karten + Live-Daten-Vertrauen *(aktuelle Empfehlung)*

Verbindet die ruhige, aufgeräumte 2×2-Struktur aus **`B`** mit den vertrauensbildenden Live-Zahlen und der entspannten Suche aus **`A`**. Standard-Tab im interaktiven Mockup (`?concept=AB` bzw. `?concept=A+B`).

* **Aufbau:**
  1. Echte Hero-Logo-Kachel (`Logo.tsx`) + `Sugar Push – You are West Coast Swing` + lokalisierter Claim & 1-Satz-Intention.
  2. Schlanke, offene Suchzeile + **`In meiner Nähe`** + dezente Top-Städte-/Region-Pills (ohne schweren verschachtelten Rahmen).
  3. **Großzügiges 2×2-Karten-Grid** (1-spaltig auf Mobil 390 px) mit **großer Live-Zahl** als Vertrauens-Anker:
     * **EN (`/`):** `Regular Classes` *(`in X cities · Y countries`, `Near me →` · `50 km` · `All`)* · `Socials & Parties` *(`in X cities · Y countries`, `Near me →` · `In my region` · `All`)* · `Pro Events & Workshops` *(`in X cities · Y countries`, `Explore →` · `In my country` · `My continent`)* · `WSDC Festivals` *(`in X cities · Y countries`, `Explore →` · `In my country` · `My continent`)* *(Weltkarte bleibt über den Utility-Link `World Map ↗` erreichbar; `In my country` fällt bei 0 Treffern automatisch auf den eigenen Kontinent bzw. `all` zurück)*.
     * **DE (`/de/`):** `Reguläre Kurse` *(`in X Städten`, `In meiner Nähe →` · `50 km` · `Alle`)* · `Socials & Partys` *(`in X Städten`, `In meiner Nähe →` · `Region` · `Alle`)* · `Pro-Events & Workshops` *(`in X Städten · Y weltweit`, `In DE →` · `Europa` · `Weltweit`)* · `WSDC Festivals` *(`in X Städten · Y weltweit`, `In DE →` · `Europa` · `Weltweit`)*.
     * **FR (`/fr/`):** `Cours réguliers` *(`dans X villes`, `Près de moi →` · `50 km` · `Tous`)* · `Socials & Soirées` *(`dans X villes`, `Près de moi →` · `Région` · `Tous`)* · `Stages Pro & Workshops` *(`dans X villes · Y monde`, `En France →` · `Europe` · `Monde`)* · `Festivals WSDC` *(`dans X villes · Y monde`, `En France →` · `Europe` · `Monde`)*.
     * **PL (`/pl/`):** `Kursy regularne` *(`w X miastach`, `W pobliżu →` · `50 km` · `Wszystkie`)* · `Socials i imprezy` *(`w X miastach`, `W pobliżu →` · `Region` · `Wszystkie`)* · `Warsztaty i Pro` *(`w X miastach · Y na świecie`, `W Polsce →` · `Europa` · `Świat`)* · `Festiwale WSDC` *(`w X miastach · Y na świecie`, `W Polsce →` · `Europa` · `Świat`)*.
  4. Ruhige Utility-Zeile darunter (`Tickets & Partner`, `Pro-Radar`, `Kalender-Abo`, `BPM Counter`, `Zufallssong`, `Weltkarte`).
* **Vorteile:** Stärkstes Vertrauens-Signal für Erstbesucher:innen, vermeidet das gedrängte „too much“-Gefühl von `C` und `D`, macht Kurse in 1 Klick sichtbar und löst das Standort-Problem entspannt.
* **Nachteile:** Etwas höher als `A` oder `D` (~470 px Desktop / ~560 px Mobil) durch bewusst großzügige Abstände; noch keine konkreten Event-Titel vor dem Scrollen in `#veranstaltungen`.

---

### Konzept A: „Command Center“ – Live-Zahlen + Sofort-Einstieg

Das Event-Karussell entfällt komplett. Stattdessen zeigt der Hero eine kompakte Such-/Orientierungsbox mit klickbaren Live-Zahlen und Top-Städten bzw. Regionen.

```text
[Logo]  Sugar Push – You are West Coast Swing
        Claim + kurzer 1-Zeiler

┌──────────────────────────────────────────────────────────────────────┐
│  [ Stadt oder Land suchen… ]                  [ In meiner Nähe ]     │
│  Quick-Städte (FR/PL): Toute la zone FR · Paris · Lyon · Nantes · … │
├──────────────────┬──────────────────┬──────────────────┬─────────────┤
│  180 Cours       │  72 Socials      │  14 WSDC & 9 Pro │  169 WSDC   │
│  in 71 Städten → │  FR, CH & BE →   │  Zone FR →       │  Weltweit →  │
└──────────────────┴──────────────────┴──────────────────┴─────────────┘
```

* **Differenzierung:**
  * **EN (`/`):** Globale KPI-Kacheln (`169 WSDC Festivals` · `63 Pro Events` · `485 Socials` · `471 Regular Classes`). Quick-Hubs statt Städten: `Worldwide (1,219)`, `Europe`, `North America`, `World Map ↗`.
  * **FR (`/fr/`):** `180 Cours` · `72 Socials` · `14 WSDC & 9 Pro` · `169 WSDC Monde`. Quick-Städte: `Toute la zone FR`, `Paris`, `Lyon`, `Nantes`, `Lille`, `Rennes`, `Genève`, `Bruxelles`.
  * **PL (`/pl/`):** `75 Kursów` · `17 Socials` · `8 Warsztatów (+1 Pro)` · `4 WSDC w PL`. Quick-Städte: `Cała Polska`, `Warszawa`, `Kraków`, `Wrocław`, `Trójmiasto`, `Poznań`, `Łódź`.
* **Interaktion:** Jeder Klick auf eine Zahlen-Kachel oder Stadt-Pill stellt den Filter in `#veranstaltungen` live um (z. B. Klick auf `75 Kursów` → Kategorie `Kurse` + `PL`) und scrollt sanft zur Liste.
* **Vorteile:**
  * Keine Doppelung mehr zur Event-Liste direkt darunter – die Kalender-/Karten-Ansicht rückt spürbar nach oben.
  * Macht den größten lokalen Bestand endlich sichtbar (180 FR-Kurse / 75 PL-Kurse nur 1 Klick entfernt).
  * Löst das Problem des unbekannten Standorts spielerisch über Suchfeld, `In meiner Nähe` und Stadt-/Region-Pills.
  * Klares, ruhiges Produkt-Design mit internationaler Wirkung.
* **Nachteile:**
  * Im ersten Bildschirm stehen noch keine konkreten Event-Titel (Zahlen & Städte statt *„French Open 2027“*).
  * Erfordert eine kleine Such-/Städte-Auswahl-Logik sowie die Normalisierung doppelter Städtenamen.

---

### Konzept B: „4 Türen“ – Aufgabenorientierte Intent-Karten

Vier prägnante Karten (2×2 auf Desktop, 1-spaltig auf Mobil) ersetzen Button-Reihe und Karussell.

* **EN (`/`, global):**
  1. *WSDC & Global Festivals* (`169 WSDC · 63 Pro events`)
  2. *Socials & Classes Nearby* (`956 socials & classes · 35 countries`)
  3. *Pro & Teacher Radar* → `/pros/`
  4. *Tickets & Partner Swap* → `/swap/`
* **FR (`/fr/`) & PL (`/pl/`, lokal gedreht):**
  1. *Soirées & Socials* / *Socials i warsztaty*
  2. *Cours réguliers* / *Kursy regularne* (macht die 180 / 75 Kurse prominent sichtbar!)
  3. *Festivals WSDC & Pro*
  4. *Billets & Partenaires* / *Bilety i partnerzy*
* **Vorteile:**
  * Kommuniziert das gesamte Ökosystem von Sugar Push (Kalender, Kurse, Pro-Radar, faire Pinnwand) auf einen Blick.
  * Räumt die überladene Hero-Button-Leiste auf (`BPM Counter`, `Zufallssong`, `Kalender-Abo`, `Weltkarte` wandern in eine dezente Utility-Zeile).
  * Sehr einsteigerfreundlich für Erstbesucher:innen.
* **Nachteile:**
  * Weniger direkter Stadt-Einstieg als Konzept A (1 Klick mehr für gezielte Stadtsuche).
  * Auf EN global kein sofortiger Regionen-Umschalter im Hero.

---

### Konzept C: „Schlanker Live-Puls“ (Hybrid: Live-Stats + 3-Zeilen-Vorschau)

Der Mittelweg: Links kompakte Live-Stat-Pills & Städte, rechts eine ultrakompakte **3-Zeilen-„Next Up“-Liste** (nur Datum · Titel · Stadt · Badge, ohne langen Beschreibungstext oder Google-Maps-Buttons im Hero).

```text
Links (60%):                             Rechts (40%):
[Logo] Sugar Push                        ┌─ NÄCHSTE TERMINE (Tabs) ─────────────┐
Claim & 1-Zeiler                         │ [Polska (34)] [WSDC Europa] [Nähe]   │
                                         │                                      │
[75 Kursów] [17 Socials] [8 Warsztatów]  │ 27 gru  Crossover Social · Poznań    │
[4 WSDC w PL]                            │ 29 gru  WCS Praktis · Wrocław        │
                                         │ 30 gru  Neonowe preparty · Toruń     │
Städte: Cała Polska · Warszawa · …       │ Przeglądaj wydarzenia (34) ↓         │
                                         └──────────────────────────────────────┘
```

* **Differenzierung:** Default-Tab ist sprachabhängig (**EN:** `WSDC Europe`, **FR:** `Zone FR (100)`, **PL:** `Polska (34)`). Sobald ein Standort geteilt wird, schaltet das Panel nahtlos auf `In meiner Nähe` um.
* **Vorteile:**
  * Verbindet Zahlen/Relevanz mit echtem *„Hier ist wirklich was los!“*-Gefühl durch echte Termine.
  * Zeigt auf `/fr/` und `/pl/` oben endlich sofort französische bzw. polnische Events.
* **Nachteile:**
  * Höhere visuelle Dichte als Konzept A oder D, vor allem auf schmalen Smartphones (~390 px).
  * Geringe Rest-Doppelung zur Liste darunter (3 Termine erscheinen zweimal).

---

### Konzept D: „Ultra-Kompakt“ (Utility-First)

Kein `min-h-[100svh]`-Hero mehr, sondern nur ein schlankes Kopfband (~235 px Desktop / ~310 px Mobil): Logo + Claim + kompakte Tool-Buttons, darunter eine einzelne Zeile mit `In meiner Nähe`, klickbaren Live-Zahlen-Pills und Top-Städten. Direkt darunter beginnen Filter, Karte und Liste **noch im ersten Viewport**.

* **Vorteile:**
  * Schnellster Weg zum eigentlichen Nutzen – null Scroll-Widerstand auf Desktop und Mobil.
  * Null Redundanz, geringster Umsetzungs- und Pflegeaufwand.
* **Nachteile:**
  * Weniger Marken-Bühne / Storytelling-Wirkung beim allerersten Besuch (dafür gibt es aber `/about/` und die Kurz-Tour).
  * Auf kleinen Bildschirmen wirkt der Einstieg deutlich nüchterner als Konzept A oder C.

---

### Referenz: Ist-Zustand (Heute)

* **Hero-Höhe:** ~690 px (Desktop) / ~760 px (Mobil, fast voller Bildschirm).
* **Karussell:** Großes 1–2er-Blätter-Karussell, startet überall mit `WSDC Europe`.
* **Liste darunter:** Pauschal `Berlin (+15 km)` als Default für alle Erstbesucher:innen.
* **Kurse:** Im Hero nicht verlinkt, in der Liste per `NO_KURS_CATEGORIES` versteckt.

---

## 5. Direkte Vergleichsmatrix

| Konzept | Hero-Höhe (Desktop / Mobil) | Kurse sichtbar? | Standort-Problem gelöst? | Event-Vorschau im Hero? | Doppelung zur Liste | Aufwand |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A · Command Center** *(Empf.)* | ~420 px / ~480 px | Ja (prominente Kachel) | Ja (Suche + Pills + Near me) | Nein (erst in Liste) | Keine | Mittel |
| **B · 4 Türen (Intent)** | ~430 px / ~510 px | Ja (eigene Tür auf FR/PL) | Teilweise (via Tür + Near me) | Nein (erst in Liste) | Keine | Gering–Mittel |
| **C · Live-Puls (Hybrid)** | ~400 px / ~560 px | Ja (kompakter Stat-Pill) | Ja (Pills + Near-me-Tab) | Ja (3 kompakte Zeilen) | Gering (3 Zeilen) | Mittel |
| **D · Ultra-Kompakt** | ~235 px / ~310 px | Ja (in Stat-Bar) | Ja (Quick-Bar + Liste sichtbar) | Direkt in der echten Liste | Keine | Gering |
| **Ist-Zustand (Heute)** | ~690 px / ~760 px | Nein (versteckt) | Nein (Default: Berlin) | Ja (schweres Karussell) | Hoch | — |

---

## 6. Aktuelle Empfehlung (Sweet Spot) – *aktualisiert nach Erst-Review am 27.12.2026*

> **Richtungsschwenk (`A + B` statt `A + D`):** Im ersten Review der Mockups zeigte sich ein klares Muster für ein **junges, noch nicht allgemein bekanntes Portal**: **Erst abholen & Vertrauen aufbauen, danach verdichten.** `C` und `D` wirken dafür im ersten Augenblick zu gedrängt („too much“), während **`A`** durch die sichtbaren Live-Zahlen sofort Vertrauen in den Datenbestand weckt und **`B`** am Desktop am aufgeräumtesten wirkt.

1. **Das volle `min-h-[100svh]`-Blätter-Karussell auf `sugarpush.dance` verabschieden** (auf `wcs-hannover.de` bleibt es unverändert!).
2. **Neuer Favorit: Hybrid `A + B` (Aufgeräumte 4er-Struktur aus `B` + Vertrauen durch Live-Zahlen & Suche aus `A`):**
   * **Große, ruhige 2×2-Karten (Desktop) bzw. 2×2-/1-spaltig (Mobil)** wie in **`B`** – keine überladene Button-Leiste im Hero (`BPM Counter`, `Zufallssong`, `Kalender-Abo` dezent in eine kleine Utility-Zeile).
   * **Prominente Live-Zahlen als Vertrauens-Anker** aus **`A`** direkt in jeder Kachel (z. B. `/pl/`: **`75` Kurse**, **`17` Socials**, **`8` Workshops**, **`4` WSDC in PL / 169 weltweit**).
   * **Schlanke Suchzeile + `In meiner Nähe`** (plus dezente Top-Städte-Pills) aus **`A`** – entspannt statt gedrängt.
3. **`C` & `D` vorerst zurückstellen:** Für den Erstbesuch auf einem neuen Portal zu dicht; `D` bleibt höchstens eine spätere Idee für wiederkehrende Power-User.
4. **Zwingend gekoppelt mit dem Startfilter-Fix in [`src/lib/plannerFilter.ts`](../src/lib/plannerFilter.ts):**
   * Kein pauschales `berlin` mehr auf Sugar Push!
   * `/` → Global (WSDC + Pro), `/fr/` → FR + Romandie + Wallonie/Brüssel, `/pl/` → Ganz Polen (jeweils mit 1-Klick-Einstieg für die Kurse).
5. **Doppelte Stadtnamen beim Bauen der Quick-Chips über `normalizeKey()` deduplizieren.**

---

## 7. Technische Leitplanken & Invarianten (`GEMINI.md`)

Bei der späteren Implementierung unbedingt beachten:

* **Einheitliche Komponente:** Eine einzige, sprach- und datenparametrisierte Sugar-Push-Hero-Komponente (kein 3-fach-Code für EN/FR/PL). `wcs-hannover.de` bleibt 100 % unverändert.
* **Keine statischen Hannover-Entfernungen:** Für Ortsnamen ohne Berechnungskontext immer `formatCityDisplayName()` nutzen; Kilometerangaben nur dynamisch bei explizitem Standort via `calculateHaversineKm`.
* **Markenfarbene Inline-SVGs:** Keine System-Emojis als Icons; alle neuen Icons als Inline-SVG mit `currentColor`.
* **i18n & Tests:** Alle neuen Texte direkt für DE/EN/FR/PL pflegen (`src/lib/i18n*.ts`); vor dem Commit `npm run test:all` + Sugar-Push-Build prüfen.
* **SEO & Split-Indexing:** Reine Hero-/Filter-UX-Änderung ändert weder URLs noch `hreflang`, Canonicals oder `sitemap.xml` – bestehendes Split-Indexing bleibt unangetastet.
* **Analytics:** Neue Klick-Pfade sauber mit Umami-Events versehen (weiterhin doppelt abgesichert gegen Previews/Tests).
* **Performance & Free-Tier:** Reine clientseitige Aggregation über die bereits geladenen `events.json` / `courses.json` in $O(N)$ – keine zusätzlichen API-Calls oder statischen Dateien.

---

## 8. Co-Creation-Strategie (Polen zuerst, dann Frankreich)

### 8.1 Grundsatz & Ziel
Statt `sugarpush.dance/pl/` und `/fr/` rein zentral aus Deutschland heraus zu entwerfen (höhere Akzeptanzbarrieren in den lokalen Szenen), binden wir die Communitys **von Anfang an per Co-Creation** ein – im Einklang mit der Leitidee der [**Community Heroes**](./community-heroes.md) (*Wertschätzung & Mitgestaltung statt zentraler Vorgabe*).

* **Reihenfolge & Priorisierung:** Erst **Polen (`PL`)**, danach analog **Frankreich (`FR`)** (inkl. Romandie & Wallonie/Brüssel).
  * *Warum Polen zuerst sinnvoll ist:* (1) Kleinere, enger vernetzte Szene (~35 Veranstalter:innen / 109 Einträge vs. 280+ Einträge in ~71 Städten in FR/Romandie/Wallonie) → die richtigen „Connectors“ sind schneller erreichbar und Wirkung ist rasch sichtbar. (2) Sehr hohe **Englisch-Akzeptanz** und starke **DE–PL-Überschneidung** (Berlin, Breslau, Posen, Warschau, Budapest) → deutlich geringere Sprachhürde in Co-Creation-Gesprächen. (3) In Frankreich ist die Szene älter, größer und stärker in regionale Vereine/Kalender fragmentiert → etwas höhere Skepsis gegenüber „noch einer Plattform“ plus stärkere Erwartung nach nativem Französisch.
  * *Vorbehalt für Frankreich:* Da FR rund 2,5× mehr Einträge hat (größter Kontinentaleuropa-Hotspot außerhalb DACH/Benelux), sollte Polen als **schneller 2–3-Wochen-Co-Creation-Pilot** dienen. Danach lässt sich Frankreich direkt mit einem **echten Praxisbeispiel** ansprechen (*„Polnische Tänzer:innen haben das bereits mitgestaltet!“*), was die Skepsis dort spürbar senkt.
* **Ziel:** Mindestens **1–2 aktive Ansprechpersonen** pro Land gewinnen, die:
  1. mitentscheiden, welches Hero-Konzept (`A`–`D` oder Kombination) in ihrem Land am besten funktioniert (Polen darf dabei bewusst anders ticken als Frankreich),
  2. Texte, Tonalität und lokalen WCS-Slang gegenlesen,
  3. eigene Ideen für ihre Community einbringen.

### 8.2 Pragmatischer 2-Stufen-Weg statt 4× Produktivcode
* **Abwägung:** Alle 3–4 Hero-Konzepte sofort vollständig in der produktiven Preact-App mit sichtbarem Umschalter zu bauen, erzeugt unnötigen Ballast (3–4× UI-Code, Übersetzungskeys in DE/EN/FR/PL, Tests, CSS) für Varianten, von denen am Ende die meisten wieder verworfen werden.
* **Stufe 1 (jetzt, 0 Code-Ballast):** Für die erste 5-Minuten-Feedback-Runde nutzen wir das bestehende interaktive HTML-Mockup ([`sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html)) — seit 27.12.2026 **vollständig zweisprachig (Standard: `EN`, Umschalter `EN | DE`)** und per Query-Param steuerbar (z. B. `?ui=en&page=pl` für Polen oder `?ui=en&page=fr` für Frankreich).
* **Stufe 2 (nur bei Bedarf):** Falls ein echtes Live-Klickgefühl nötig ist, werden **höchstens die 2 Favoriten** temporär hinter einem **versteckten Query-Parameter** (z. B. `?hero=a` / `?hero=c`, ohne sichtbaren Umschalter für normale Gäste) getestet. Nach der Entscheidung wird die unterlegene Variante wieder entfernt.

### 8.3 Outreach-Kanäle (Ranking für Polen)
1. **Platz 1 – Direkte, wertschätzende 1:1-Ansprache (stärkster Hebel):** Im aktuellen Bestand sind bereits **35 polnische Veranstalter:innen & Tanzschulen** erfasst (u. a. *Skalski Dance School*, *Dance Fusion*, *West Coast Swing Poznań*, *Dance Fever / WCS Wrocław Love*, *Warsaw Salsa Club*, *Latin Dance Academy*). Eine kurze DM (Instagram/Facebook) mit Mehrwert (*„Eure Events & Kurse sind schon kostenlos gelistet – stimmt alles? Lust, die polnische Seite mitzugestalten?“*) erzielt die höchste Antwortrate. Neben großen Studios gezielt auch **engagierte Social-Tänzer:innen / Praktis-Hosts** ansprechen.
2. **Platz 2 – Polnische WCS-Facebook-Gruppen & Instagram:** In Europa (insb. PL und FR) läuft die WCS-Szene überwiegend über Facebook-Gruppen und Instagram – Aufruf dort als offene Einladung statt als „Launch-Ankündigung“.
3. **Platz 3 – Persönliches Festival-/DACH-PL-Netzwerk:** Kontakte über gemeinsame Events (z. B. Berlin, Breslau, Posen, Budapest).
4. **Nebenkanal – Reddit:** Auf `r/WestCoastSwing` dominiert stark Nordamerika; für europäische Lokalszenen höchstens optional, nicht als Hauptkanal.

### 8.4 Format-Empfehlung: Kurzes Video + knapper Text
* **Empfehlung:** Ein **45–60 Sekunden langes, lockeres Handy-/Screen-Video** (kein Hochglanz) bricht die „fremdes Tool aus Deutschland“-Barriere deutlich stärker als ein reiner Textpost – kombiniert mit einem kurzen, ehrlichen Begleittext (3–4 Sätze + Link).
* **Ausgearbeitetes Video-Skript & Outreach-Vorlagen (PL + EN):** siehe [`docs/video-skripte.md`](./video-skripte.md) (**Skript #12: Co-Creation-Einladung Polen**).
* **Sprache:** Video auf **Englisch** (+ idealerweise **polnische Untertitel**); Begleittext auf **Polnisch** mit kleinem EN-Hinweis.

---

## 9. Offene Entscheidungen & Diskussionsprotokoll

### Offene Entscheidungen (`HERO-E1`–`HERO-E6`)

| ID | Frage | Optionen | Aktueller Vorschlag | Status |
| :--- | :--- | :--- | :--- | :--- |
| **`HERO-E1`** | Welches Hero-Konzept setzen wir auf `sugarpush.dance` um? | `A` / `B` / `A+B` (`C` & `D` zurückgestellt) | **Hybrid `A + B`** (aufgeräumte 4er-Struktur aus `B` + Live-Zahlen & Suche aus `A`), in PL-Co-Creation gegen `A`/`B` testen | In Co-Creation (Polen zuerst) |
| **`HERO-E2`** | Wie lauten die Default-Startfilter ohne `localStorage`/URL-Param? | `/`: Global WSDC+Pro vs. alle; `/fr/`: FR; `/pl/`: PL; `/de/`: DE | **Umgesetzt (29.12.2026):** `homeCity: ''` ohne geratene Stadt auf Sugar Push + sprachisolierter `localStorage`-Key (`wcs-home-city-v1:<locale>`) + einheitlicher Split-Pill Mittel-Picker (`AreaScopeSplitPill`) für beide Brands (`wcs-hannover.de` bleibt fest auf `Hannover`). | Umgesetzt ✓ |
| **`HERO-E3`** | Wie verhält sich der Klick auf die Kurse-Kachel/Pill? | (a) Schaltet Kategorie auf `['kurs']`, (b) schaltet Kurse zusätzlich ein, (c) eigene `/courses/`-Ansicht | **(a)** `['kurs']` im aktiven Raumfilter + sanftes Scrollen | Offen |
| **`HERO-E4`** | Welche sekundären Tool-Buttons bleiben prominent im Hero? | `Tickets & Partner`, `Pro Radar`, `Kalender-Abo`, `BPM Counter`, `Zufallssong`, `Weltkarte`, `Quick Tour` | Primär `Browse` + `Near me`; restliche kompakt in Utility-Zeile; `Quick Tour` (`v8`, Option B) soll `About the project →` im Hero ersetzen, sobald `v8` final ist | Offen |
| **`HERO-E5`** | Wie werden Top-Städte-Chips auf `/fr/` und `/pl/` gewählt? | Statisch kuratiert vs. dynamisch Top-N nach Anzahl (dedupliziert via `normalizeKey()`) | Dynamisch Top-6/7 dedupliziert + „Alle“ | Offen |
| **`HERO-E6`** | Brauchen wir echte Event-Titel im Hero (Desktop/Mobil)? | Nein (`A`/`B`/`A+B`) vs. 3-Zeilen-„Next Up“-Liste (`C`) | **Tendenz Nein** (nach Erst-Review: `C` wirkt zu dicht; erst abholen, dann Liste unten) | Tendenz geklärt (Co-Creation abwarten) |

### Diskussions- & Änderungsprotokoll

* **27.12.2026 (Initial):** Erstentwurf angelegt auf Basis der Analyse von `HeroSection.tsx`, `sugarpushHighlights.ts`, `plannerFilter.ts` und dem Live-Datenstand (`events.json` + `courses.json`). Interaktive HTML-Mockups für Konzepte A–D + Ist-Zustand (EN/FR/PL, Desktop/Mobil, Hell/Dunkel) unter [`docs/assets/hero-mockups/sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html) versioniert.
* **27.12.2026 (Co-Creation):** Neue **§8 Co-Creation-Strategie** ergänzt (Polen zuerst, dann Frankreich; 2-Stufen-Ansatz statt 4× Produktivcode; Outreach-Kanal-Ranking mit 35 bereits erfassten PL-Veranstalter:innen; 45–60s-Video + kurzer Text in EN/PL). `HERO-E1` auf *In Co-Creation (Polen zuerst)* gesetzt.
* **27.12.2026 (EN-Mockup & Outreach):** Mockup [`sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html) auf `EN` (Standard) + `DE`-Umschalter sowie Query-Params (`?ui=en&page=pl`) erweitert; **Skript #12** inkl. PL/EN-Outreach-Vorlagen in [`docs/video-skripte.md`](./video-skripte.md) angelegt; Priorisierungs-Begründung Polen → Frankreich in §8.1 festgehalten.
* **27.12.2026 (Echtes Logo & Claim):** Platzhalter-Icon im Mockup durch das echte Live-Logo aus [`src/brands/sugarpush/Logo.tsx`](../src/brands/sugarpush/Logo.tsx) (Header- und Hero-Variante) ersetzt; **Claim-Regel:** Die Marken-Tagline *„You are West Coast Swing“* bleibt international auf Englisch, während der funktionale Claim (*„Every floor matters…“*) und die 1-Satz-Beschreibung der Seiten-Intention in FR/PL lokalisiert erscheinen.
* **27.12.2026 (Erst-Review Rolf → Richtungsschwenk auf `A + B`):** Lose Erstbewertung der Mockups: **`A`** gefällt durch aufgelockerte Anmutung und sichtbare Live-Zahlen (Vertrauens-Anker für unseren starken Datenbestand zum Portalstart); **`B`** wirkt am Desktop am aufgeräumtesten (aber noch etwas zu abstrakt beim Thema Datenstärke); **`C` & `D`** fühlen sich im ersten Moment als „too much“ an und holen neue Besucher:innen zu wenig ab. **Konsequenz:** Empfehlung in §6 von `A + D` auf **`A + B`** gedreht (`C` & `D` vorerst zurückgestellt); für die PL-Co-Creation lässt sich das Feedback dadurch gezielter auf `A` / `B` / `A+B` fokussieren.
* **27.12.2026 (Hybrid `A + B` im Mockup):** Neues Konzept **`A+B · Abholen & Zahlen`** (`id: 'AB'`, `?concept=AB` / `?concept=A+B`) als **Standard-Tab** inkl. `abCards` für EN/FR/PL, ruhiger Suchzeile + `Near me`, großzügigen 2×2-Karten mit großen Live-Zahlen, Vergleichsmatrix-Zeile und `Empfehlung`-Badge in [`sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html) (und im Antigravity-Artifact) eingebaut; §4 & §5 im Design-Doc synchron ergänzt.
* **27.12.2026 (Ehrliche EN-Kartenabdeckung):** Da die 471 regulären Kurse aktuell in genau 5 Ländern liegen (`DE: 216`, `FR: 153`, `PL: 75`, `CH: 16`, `BE: 11`), nutzt die 4. Kachel auf **EN global (`/`)** in Hybrid `A+B` jetzt **`35 Countries on World Map`** mit ehrlichem Untertitel *„+ 471 classes in DE, FR, PL, CH & BE“*; im EN-Stat-Block von `A`/`C`/`D` lautet der Untertitel ebenfalls ehrlich `DE, FR, PL, CH & BE` statt *„Weekly series“*. Auf `/fr/` und `/pl/` bleiben Kurse Kachel #1.
* **27.12.2026 (Umsetzung Hybrid `A + B` auf `sugarpush.dance`):** Neues reines Datenmodul [`src/lib/sugarpushHero.ts`](../src/lib/sugarpushHero.ts) (+ [`sugarpushHero.test.ts`](../src/lib/sugarpushHero.test.ts)) und neue Komponente [`src/components/SugarPushHeroAB.tsx`](../src/components/SugarPushHeroAB.tsx) implementiert und über [`HeroSection.tsx`](../src/components/HeroSection.tsx) ausschließlich für `sugarpush.dance` (`/`, `/fr/`, `/pl/`, `/de/`) aktiviert (`wcs-hannover.de` 100 % unverändert). Gleichzeitig wurde der pauschale Berlin-Startfilter in [`src/App.tsx`](../src/App.tsx) durch den sprach-/raumbezogenen Default ersetzt (`/` → Global WSDC+Pro, `/fr/` → `FR`, `/pl/` → `PL`, `/de/` → `DE`; `localStorage` & URL-Query behalten Vorrang). *(Co-Creation-Validierung mit Polen & Frankreich läuft weiter, um den neuen Live-Stand gemeinsam nachzuschärfen.)*
* **27.12.2026 (Backlog-Vermerk – Absprung-Filter prüfen):** Im [`docs/backlog.md`](./backlog.md) wurde ergänzt, die Filtereinstellungen der Absprungpunkte im neuen Sugar-Push-Hero (`A+B` auf `/`, `/fr/`, `/pl/`, `/de/`) gezielt zu überprüfen, da sie teilweise seltsam oder diskutabel gesetzt wirken (zusätzlich zu `HERO-E2`/`HERO-E3`).
* **28.12.2026 (EN-Kacheln an DE/FR/PL angeglichen):** Im globalen EN-Hero (`/` in [`src/components/SugarPushHeroAB.tsx`](../src/components/SugarPushHeroAB.tsx)) wurden die ersten beiden 2×2-Kacheln analog zu DE/FR/PL ausgerichtet: `Regular Classes` (`Classes near me →` · `Radius (50 km)` · `All (n)`, weiterhin mit ehrlicher Länderliste `in DE, FR, PL, CH & BE`, ersetzt die redundante `world-map`-Kachel, da `World Map ↗` bereits als Utility-Link vorhanden ist) und `Socials & Parties` (`Socials near me →` · `In my region`). Bei fehlendem `scopeCountry` (EN global) nutzt `handleAllCourses`/`applyCategoryFallbackCountry` jetzt `regionalScope: 'all'` statt `'country'`.
* **28.12.2026 (EN-Quick-Hubs: Dynamische Kontinente statt nur `Europe`):** In [`src/lib/sugarpushHero.ts`](../src/lib/sugarpushHero.ts) (`activeContinents`), [`src/components/SugarPushHeroAB.tsx`](../src/components/SugarPushHeroAB.tsx), [`src/components/HeroSection.tsx`](../src/components/HeroSection.tsx) und [`src/App.tsx`](../src/App.tsx) (`activeCountry`) werden auf EN (`/`) jetzt alle Kontinente mit > 0 Nicht-Kurs-Events (`Europe`, `North America`, `Asia`, `Oceania`, `South America`, ggf. `Africa`) als gleichberechtigte Quick-Hub-Pills angezeigt. Klicks setzen `reg=all`, `pro=all`, `wsdc=all`, `cats=no-kurs` und `country=continent:<code>` (bzw. `all` bei `All`, umbenannt von `Worldwide (n)`), sodass Filterleiste (`PlannerFilterBar`), URL und aktiver Pill-Zustand synchron reflektiert werden.
* **29.12.2026 (Vorschlag 2 – Einheitlicher Split-Pill Mittel-Picker für beide Brands & Leak-Fixes):** [`AreaScopeSplitPill.tsx`](../src/components/AreaScopeSplitPill.tsx) in [`PlannerFilterBar.tsx`](../src/components/PlannerFilterBar.tsx) ersetzt die frühere Brand-Sonderlogik (`DE`/`DACH` vs. `country`/`continent`). Gleichzeitig wurden alle 4 Ursachen-Leaks behoben: (1) `App.tsx` reicht `defaultFilter` + sprachisolierten `localStorage`-Key (`wcs-home-city-v1:<locale>`) immer an `readPlannerFilterWithStoredHome()` durch; (2) `PlannerPage.tsx` & `wsdc-main.tsx` nutzen `getDefaultPlannerFilterForBrand()` / `getWsdcDefaultScopeForBrand()`; (3) kein heimliches `london`/`berlin`/`paris`/`warschau` mehr auf Sugar Push (`homeCity: ''` als ehrlicher Default, EN Global zeigt `Area ▾` + `World`, `wcs-hannover.de` bleibt fest auf `Hannover`); (4) `warschau`-Koordinaten-Alias + FR/PL-Kontinent- und Ländernamen in `geo.ts`/`i18n.ts` ergänzt. `HERO-E2` damit abgeschlossen.
* **29.12.2026 (Teaser-Video `v8`, Option B statt „About the project →“ vorgemerkt):** Vorgesehen ist, den Inline-Link *„About the project →“* / *„Über das Projekt →“* im Sugar-Push-Hero durch die bereits vorbereitete **`▶ Quick Tour`**-Pill (`#open-teaser-video-hero`) zu ersetzen (`/about/` bleibt in Header & Footer fest verlinkt, optional dezent im Modal-Footer). Eingebunden wird die **Option-B-Web-Fassung** von **`v8`** (EN & DE ohne YouTube-Endkarte `08_community_endscreen`, endet sauber auf `07_outro`, 100 % cookie-frei über Cloudflare R2 `https://media.sugarpush.dance/sugarpush/videos/`, DE/EN-Tonspur + 4 `.vtt`-Spuren `.en`/`.de`/`.fr`/`.pl`), sobald `v8` final vorliegt.
* **29.12.2026 (Vorschlag 1 + Bonus-Feinschliff – Einheitliche 2×2-Hero-Karten über EN/DE/FR/PL):** In [`src/lib/sugarpushHero.ts`](../src/lib/sugarpushHero.ts) und [`src/components/SugarPushHeroAB.tsx`](../src/components/SugarPushHeroAB.tsx) wurde die unbegrenzte 38-Länder-ISO-Liste auf `Regular Classes` durch eine einheitliche, kategoriescharfe Reichweiten-Formel ersetzt (`in X cities · Y countries` auf EN bzw. `in X Städten` / `dans X villes` / `w X miastach`, jeweils mit globalem Vergleich bei Pro/WSDC). Gleichzeitig wurden (1) die bisherigen Zähler-Unschärfen korrigiert (DE-Kurse: echte Kurs-Städte statt aller Event-Städte; EN-Socials: echte Social-Länder statt aller Länder; PL-Workshops/Pro ohne Doppelzählung von `workshop`+`pro`), (2) überladene Titel wie `WSDC in DE · 169 weltweit` / `WSDC & 6 Pro (FR)` / `Kursów WCS` vereinheitlicht, (3) alle 4 Kacheln auf Desktop **und** Mobil (390 px, `hidden lg:inline` entfernt) auf 3 kurze, symmetrische Links ohne Titel-Wiederholung oder geklammerte Zahl umgestellt (inkl. `All`/`Alle`/`Tous`/`Wszystkie` bei Socials via `handleAllSocials()`), und (4) auf EN global `In my country` + `My continent` bei Pro und WSDC ergänzt (`resolveProOrWsdcAreaScopeWithFallback()` mit automatischem 0-Treffer-Fallback auf den eigenen Kontinent bzw. `all`).
* **30.12.2026 (Einheitlicher Hero-Leitspruch „#1“ über EN/DE/FR/PL — ohne „Kalender“ & ohne feste Länderzahl):** Der Hero-Lead-Text in [`src/components/SugarPushHeroAB.tsx`](../src/components/SugarPushHeroAB.tsx) wurde über alle 4 Sprachen auf den finalen Feinschliff **#1** vereinheitlicht (*„Thoughtfully curated for the West Coast Swing community…“* / *„Achtsam kuratiert…“* / *„Pensé avec soin…“* / *„Starannie i z sercem tworzone…“*) — bewusst **ohne** das Wort *Kalender/Calendar* und **ohne** harte Länderzahl (die Live-Zahlen stehen direkt in den 4 Karten darunter). Synchron nachgezogen: Startseiten-Meta- & OG-Descriptions in [`src/brands/sugarpush/config.ts`](../src/brands/sugarpush/config.ts), Pre-Hydration-`<h1>` & Lead/Meta in [`vite.config.ts`](../vite.config.ts) & [`src/lib/multilangPages.ts`](../src/lib/multilangPages.ts) sowie die neu generierten Sugar-Push-OG-Bilder (`home.png`, `fr.png`, `pl.png`) via [`scripts/generate-sugarpush-og-images.mjs`](../scripts/generate-sugarpush-og-images.mjs). `wcs-hannover.de` bleibt unverändert.

