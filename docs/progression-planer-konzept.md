# WCS Season Planner (MVP) — Konzept & Iterations-Notizen

**Status:** Klickbares MVP-Mockup erstellt (01.01.2027) — **noch kein Produktiv-Code / noch nicht in der App verlinkt.**
**Mockup:** [`docs/assets/insights-mockups/progression-planer-mock.html`](./assets/insights-mockups/progression-planer-mock.html)
**Arbeits- & SEO-Name:** **`WCS Season Planner`** *(DE: **`WCS Saison-Planer`**)*
* **Ziel-URLs** *(bewusst getrennt vom 301-Redirect `/planner/` → `/events/`)*: `/season-planner/` (EN-Root auf `sugarpush.dance`) · `/de/saison-planer/`
* **`<title>`-Vorlagen:** EN `WCS Season Planner – Plan Your Next 12 Months | Sugar Push` *(58 Zeichen)* · DE `WCS Saison-Planer – Deine nächsten 12 Monate | Sugar Push` *(57 Zeichen)*
* **`meta description`-Vorlagen („Smart Progression“):**
  * EN: *Plan your next 12 months of West Coast Swing for smart progression — tailored to your travel radius, role, favorite countries, and real event data.* *(147 Zeichen)*
  * DE: *Plane deine nächsten 12 Monate West Coast Swing für Smart Progression — abgestimmt auf Umkreis, Rolle, Wunschländer und echte Turnier-Erfahrungswerte.* *(147 Zeichen)*

---

## 1. Produktidee & Alleinstellungsmerkmal
* Während reine Reiseplaner (wie `wcsfinder.com`) nur zeigen, *wo* Events stattfinden, verbindet der **Progression-Planer** auf `sugarpush.dance` drei vorhandene Datenschätze — **100 % client-seitig, 0 D1-Reads**:
  1. Live-Eventkalender (`public/data/events.json`)
  2. Reale Vorrunden-Quoten (`public/data/wsdc-round-funnels.json`, `375` gültige Events)
  3. Echte Event-Starts bis zu den 5 Finals (`public/data/wsdc-prelim-starts.json`: EU-Median **`2` Starts** bis 1. Finale, **`9` Starts** bis 5 Finals — `L: 9` · `F: 10`)

---

## 2. Definierte Parameter (MVP)
* **Startort** (dynamische Entfernungsberechnung via `calculateHaversineKm` aus `src/lib/geo.ts` — **keine** statischen Hannover-Entfernungen)
* **Reisebereitschaft / Umkreis** (z. B. `≤ 150 km`, `≤ 400 km`, `≤ 1.000 km`, `weltweit`)
* **Optionale Länder-Auswahl** (z. B. *„da war ich noch nie“*)
* **Rolle** (`Leader` / `Follower`) & **Division** (MVP: `Novice`, später erweiterbar)
* **Priorität** (*Zügig vorankommen / hohe Frequenz*, *Ausgewogener Mix inkl. Highlight*, *Möglichst kurze Wege*)
* **Optionales `+1 Highlight-Event`** (ein großes Flagship-Event außerhalb der kleinen Empfehlungen einplanen)
* **Parallele Wochenenden:** Laufen zwei empfehlenswerte Events gleichzeitig, werden **beide als wählbare Alternativen** gezeigt, statt eins still auszublenden.

---

## 3. Verbindliche Guardrails
* **Tonfall:** Niemals abwertend über kleine Szenen (*„leichte Punkte“*, *„schwache Konkurrenz“*), sondern positiv als **smartes Pacing & persönliche Event-Planung**.
* **Ehrliche Einordnung:** Alle Erwartungswerte (`~9 Starts`, `~Y Monate`) sind ausdrücklich **Orientierungswerte aus dem historischen Median**, keine Garantien.
* **Datensparsamkeit:** 100 % client-seitig auf bestehenden statischen JSON-Dateien (`0` zusätzliche D1-Reads, `0` PII; optionale Merkliste nur lokal via `localStorage`).

---

## 4. Offene Punkte für die nächste Iteration
1. **Echte Event-Daten anbinden** (statt Demo-Einträgen im Mockup direkt `events.json` filtern + mit `wsdc-round-funnels.json` für reale `NOV`-Größenklassen matchen).
2. **Design & Marken-Integration** (Hannover-Pink vs. Sugar-Push-Teal, mobile Darstellung prüfen, normale Groß-/Kleinschreibung ohne reflexhaftes ALL CAPS).
3. **Export / Merkliste:** Ausgewählte 12-Monats-Events optional per `localStorage` merken oder als einfache Kalender-Liste (`.ics`) exportieren.
4. **Spätere Verknüpfung mit dem nächsten `prelim-starts`-Lauf:** Sobald der `small / medium / large`-Split aus [`docs/data-insights-prelim-starts-konzept.md`](./data-insights-prelim-starts-konzept.md) § 7 vorliegt, kann die Zeit-Prognose noch präziser nach Event-Größen-Mix abgestuft werden.
5. **Erklär-Box „Warum ist dieser Planer smart?“ direkt auf der Seite:** Kurzer, alltagstauglicher Abschnitt unter dem Planer mit Links zu unseren Data-Insights-Reports (*Novice Division*, *WCS Regions*, *Starts bis zu den 5 Finals* — Datenbasis `354` Events `2022–2026`), damit sofort klar ist, dass die Empfehlungen auf echten Erfahrungswerten basieren.
6. **Eigenes Launch-/Erklärvideo:** Separates Video speziell zum **`WCS Season Planner`**, das zeigt, wie der Planer direkt aus unseren Data Insights entstanden ist und wie man sich damit in 2 Minuten seine nächsten 12 Monate zusammenstellt.
7. **Event-Größen-Stabilität & Raum-Deckelung *(Unschärfe offen benennen)*:** Ein Event, das im Vorjahr *kompakt* war, kann im Folgejahr wachsen — andere bleiben durch **Räumlichkeiten oder Kuratierung bewusst gedeckelt** (z. B. *Dutch Open* in Venray). **Lösungsansatz:**
   * Aus unseren vorhandenen Mehrjahresdaten (`wsdc-round-funnels-historical.json` + `wsdc-round-funnels.json`, `2018–2026`) eine einfache **Stabilitäts-Einstufung** ableiten (*„stabil kompakt“* vs. *„wachsend“* vs. *„stark schwankend“*).
   * Wo bekannt (optional), **Venue-/Cap-Hinweis** pflegen (*„erfahrungsgemäß limitiert“*), ohne falsche Sicherheit zu versprechen.
   * Im UI ehrlich formulieren: *„Einschätzung auf Basis der letzten Editionen — echte Teilnehmerzahlen variieren jährlich.“*
8. **Reise- & Kostenaufwand grob einschätzen *(schlank, ohne Live-Preis-APIs)*:** Keine komplexe Flug-/Hotel-/Airbnb-Suche bauen (zu wartungsintensiv, widerspricht 0-€-/API-Key-frei-Architektur). Stattdessen:
   * **Grobes Aufwands-Label aus der Entfernung** (dynamisch via `calculateHaversineKm`): z. B. `€` *(lokal/Tagesausflug, `≤ 150 km`)* · `€€` *(Bahn/Auto + Wochenende, `≤ 450 km`)* · `€€€` *(Kurzflug/weite Reise, `> 450 km`)*.
   * Optional ein einfacher Filter **Reiseart** (*egal* / *ohne Flug* / *nur lokal*) statt feingranularer Unterkunfts-Einstellungen.
9. **Division-Auswahl (`Novice` → `Intermediate` → `Advanced` → `All-Star`):** Passt ideal zum zeitlosen SEO-Namen **`WCS Season Planner`**.
   * **MVP:** Start mit **`Novice → Intermediate`** (stärkste Datenbasis aus `wsdc-prelim-starts.json`).
   * **Ausbaustufe 2:** Dropdown für **`Intermediate → Advanced`** und **`Advanced → All-Star`** direkt über die bereits vorhandenen Funnel-Quoten (`INT`, `ADV`, `ALS` in `wsdc-round-funnels.json`) und `wsdc-community-insights.json`.
