# Timeline-Redesign & Vereinheitlichung (Liste + Timeline)

**Status:** Umgesetzt am 28.12.2026 (`rail-alt-c-capsule` in Commit `f8a0eb8`, `unified-v3-compact-hybrid` + Entfernung der separaten Listenansicht in diesem Commit).  
**Gilt für:** beide Brands (`wcs-hannover.de` & `sugarpush.dance`), Light & Dark Mode, Desktop & Mobile.

Dieses Dokument hält alle diskutierten Varianten und Mockups dauerhaft fest, falls einzelne Ideen später (z. B. für eine Vergleichsansicht oder ein Redesign) erneut aufgegriffen werden sollen.

---

## Phase 1: Tourline-Schiene & Konfliktdarstellung

Ausgangspunkt war die ruhige **3-Spalten-Schiene** (*Upcoming Events*) auf der Pro-Detailseite (`src/pages/ProsPage.tsx`). Ziel: sofortiger Wiedererkennungswert und Ersatz des schweren amberfarbenen Kasten-Rahmens um Konflikt-Cluster durch eine visuelle Darstellung direkt auf der Schiene.

| Alternative | Konzept | Status | Mockup |
| --- | --- | --- | --- |
| **Alt. A: Parallele Amber-Weiche (Split-Rail)** | Schiene verzweigt sich geschwungen in zwei parallele Amber-Linien. | Verworfen (bei 3+ Events unruhiger) | ![Alt. A](assets/timeline-mockups/rail-alt-a-split.jpg) |
| **Alt. B: Side-by-Side Split-Karten (`vs`)** | Gerade Schiene mit Doppel-Knoten; auf Desktop liegen 2 parallele Events nebeneinander. | Zurückgestellt (ggf. für spätere „2 Events vergleichen“-Ansicht) | ![Alt. B](assets/timeline-mockups/rail-alt-b-side-by-side.jpg) |
| **Alt. C: U-Bahn-Kapsel (Transfer-Balken) + Tages-Pills** | Komplett gerade Achse; amberfarbene Pill-Kapsel umschließt Knotenpunkte paralleler Events; eigene Datumsangabe + Mini-Tages-Pills (`Fr Sa So`). | **Umgesetzt (`f8a0eb8`)** | ![Alt. C](assets/timeline-mockups/rail-alt-c-capsule.jpg) |

**Weitere Referenzen:**
- Desktop Dark Mode (`wcs-hannover.de` / Pink & Soft Navy): `docs/assets/timeline-mockups/rail-ref-dark-hannover.jpg`
- Mobile Konflikt-Ansicht (`sugarpush.dance`): `docs/assets/timeline-mockups/rail-ref-mobile.jpg`

---

## Phase 2: Vereinheitlichung von Liste & Timeline

**Problemstellung:** Zwei vertikale Event-Sichten (*Liste* vs. *Timeline*) verwirrten normale Nutzer:innen. Gleichzeitig fraß die horizontale Button-Leiste rechts in der ersten Timeline-Fassung zu viel Breite, wodurch Titel und Tages-Pills links gequetscht wurden.

**Produktentscheidung:** Es gibt künftig nur noch **drei klar unterscheidbare Ansichten**:
- **Timeline** (*wann & was*, Standardansicht auf Startseite, `/events/` und `/planer/`)
- **Karte** (*wo*)
- **Kalender** (*Monatsraster*)

Die separate **Listenansicht** entfällt in der UI (auf der Startseite, im Planer und als Tab; bestehende `/events/`-URLs sowie `?view=list` leiten sauber auf die Timeline-Ansicht um, um SEO/Split-Indexing-Regeln und Deep-Links nicht zu brechen).

| Vorschlag | Karten-Aufbau & Aktionen | Status | Mockup |
| --- | --- | --- | --- |
| **V1: Full-Width Card + Bottom Action Bar** | Volle Breite für Titel, Pros & 2-zeilige Beschreibung (`Show more ▾`), alle Buttons in eigener Fußzeile. | Dokumentiert | ![V1](assets/timeline-mockups/unified-v1-bottom-bar.jpg) |
| **V2: Corner Icons + `⋯`-Menü** | Oben rechts 3 dezente Icon-Buttons (`☆`, Kalender+, `⋯`), unten Preis links + einzelner Primär-Button (`Details →`). | Dokumentiert | ![V2](assets/timeline-mockups/unified-v2-corner-icons.jpg) |
| **V3: Kompakte Hybrid-Liste + Icon-Leiste** | Maximale Scan-Dichte (~4 Events pro Screen): Badges + Titel auf einer Zeile, Preis + `☆` rechts; Ort & Pros kompakt; 1-zeilige Kurzbeschreibung mit `Show more ▾` (klappt volle Beschreibung, Location-Tags, Highlight, Hotel/Video & Mitgliedschaft auf); schlanke Icon-Toolbar (Karte, Kalender, Website) + `Details →`. | **Umgesetzt** | ![V3](assets/timeline-mockups/unified-v3-compact-hybrid.jpg) |

---

## Technische Umsetzung (`V3`)

- **[`src/components/YearTimeline.tsx`](../src/components/YearTimeline.tsx):**
  - Kompakte Hybrid-Karte mit voller Breite für Titel, Metadaten, Pros und aufklappbarer Beschreibung (`line-clamp-1` → voll inkl. Location-Tags, Highlight, Registrierungsmodus, Mitgliedschaft, Hotel-/Video-Links).
  - Alle Aktionen 1-Klick erreichbar als schlanke Inline-SVG-Icon-Buttons (`currentColor`, keine System-Emojis) mit `title` und `aria-label` (Merken oben rechts, Karte/Kalender/Website unten rechts + `Details →`).
  - Pausen-Hinweise (`↓ 12d`) weiterhin nur bei Lücken `≥ 7` Tagen.
- **[`src/App.tsx`](../src/App.tsx):**
  - Listenansicht & Desktop-Tab `Liste / Timeline` entfernt; rechte Spalte zeigt immer direkt die vereinheitlichte `YearTimeline`.
  - Mobile-Umschalter behält den Knopf **`Timeline`** neben `Karte` und `Kalender`, damit Karte & Kalender auf kleineren Screens sauber umschalten.
- **[`src/pages/PlannerPage.tsx`](../src/pages/PlannerPage.tsx) & [`src/events-main.tsx`](../src/events-main.tsx):**
  - `planner-tab-list` entfernt (nur noch `Timeline | Karte | Kalender`).
  - `initialView` in `events-main.tsx` auf `'timeline'` umgestellt; `?view=list` wird automatisch auf `'timeline'` gemappt.
  - `/planer/` startet mit `defaultDensity="compact"` (Startseite/`/events/` mit `detailed`).

## Nachschärfung: Preis-Anzeige & Dichte-Umschalter (`Kompakt | Details`)

- **Preis-Fix (`src/components/YearTimeline.tsx`):** Die harte `<= 22`- bzw. `<= 14`-Zeichen-Sperre wurde entfernt, sodass Preise nie mehr ersatzlos verschwinden (auf Desktop/Mobile sicher abgeschnittene Pill mit vollem `title`, plus vollständige Preiszeile beim Aufklappen).
- **Dichte-Umschalter (`#timeline-density-control`):** Direkt in der ersten Zeile der Sticky-Leiste (Monats-Bubbles bleiben in der zweiten Zeile unverändert). Auswahl wird in `localStorage` (`wcs-timeline-density`) gespeichert und per Umami-Event `Timeline: Dichte` erfasst.
  - **`Kompakt` (Planung):** 1-zeilige Beschreibung (`line-clamp-1`), maximale Scan-Dichte für Termin- und Konfliktplanung.
  - **`Details` (Stöbern):** 2-zeilige Beschreibung (`line-clamp-2`), Highlight direkt sichtbar, voller Preis im Blick.

