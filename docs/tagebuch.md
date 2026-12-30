# Projekt-Tagebuch – WCS Hannover & Sugar Push

Gemeinsames Living-Doc für Notizen, Meilensteine, Beobachtungen und kleine Realitätschecks rund um `wcs-hannover.de` und `sugarpush.dance`.

> **Datenschutz-Regel:** Keine E-Mail-Adressen, Namen privater Dritter oder sonstige personenbezogene Daten hier festhalten.

---

## 30.12.2026 – Warum wir kein Kalender sind: „We do care“ (Abgrenzung zu Event-Aggregatoren)

**Anlass / Gedanke (Rolf):**
- Im Kurzgespräch über Wettbewerb (u. a. `wcsfinder.com` und allgemeine All-Dance-Terminaggregatoren) wurde der Unterschied ganz klar greifbar: Ja, auch wir bündeln Termine für West Coast Swing — aber reine Aggregatoren listen am Ende einfach nur Daten auf. Das ist gut, das ist nützlich, aber es ist eben etwas anderes.
- Was **Sugar Push** wirklich unterscheidet:
  - **Kuratierter, WCS-spezifischer Charakter:** Pro-Profile mit WSDC-Akkreditierung & Punktehistorien, echte Szene-Sprache und unser tanzindividueller Kontext.
  - **Geschichten statt reiner Listen:** Videos, die wir über unsere Daten drehen (`Data Insights #1` — und da kommt noch mehr) sowie unsere transparenten Making-ofs.
  - **Künftige Local-Community-Spotlights („Reinzoomen“):** Die Idee, irgendwann gezielt in einzelne, völlig unscheinbare und unentdeckte lokale Communities hineinzuzoomen — zu beobachten, wie sich dort Kurse, Socials und Workshops entwickeln, und genau diese Szene auf einmal wertschätzend ins Rampenlicht zu rücken.
- **Kernhaltung:** *„Wir kümmern uns, we do care, und wir zoomen rein und wir schauen und wir wertschätzen. Und das machen die Aggregatoren halt nicht. Wir sind mit mehr Herz und Ruhe dabei.“*
- **Anker-Claim bleibt gesetzt:** *„Every floor matters – from your hometown to global events.“* wird ausdrücklich als richtig großartig und tragendes Herzstück bestätigt — unantastbar.
- **Achtsamkeit & Ruhe (Mindfulness) als Tonfall:** Der erste vereinheitlichte Hero-Text (*„Curated with care…“*, Commit `53f955c`) ist bereits live, aber beim Feinschliff kam noch ein wichtiger Impuls: **Achtsamkeit, Bewusstheit und Ruhe** (*„Thoughtfully curated“* / *„Achtsam kuratiert“* / *„A calm, thoughtfully curated space“*) noch bewusster in den Tonfall mitzunehmen (ohne ins Esoterische abzurutschen).

**Kommentar (KI-Co-Pilot):**
1. **Der eigentliche, unkopierbare Moat:** Technik, Filter und Event-Tabellen kann man nachbauen. Echte redaktionelle Zuwendung, eine ruhige eigene Stimme, WSDC-Tiefe und spürbare Wertschätzung kleiner lokaler Szenen lassen sich nicht automatisiert „herbeiscrapen“.
2. **Local-Community-Spotlights sind pures *Pull statt Push*:** Wenn eine kleine lokale Tanzszene, die sonst kaum jemand wahrnimmt, plötzlich ein liebevolles, ruhiges Portrait bekommt, teilt die ganze Stadt dieses Video aus echtem Stolz — null Werbegefühl, 100 % *Every floor matters*.
3. **Perfekte Klammer zur Hero-Überarbeitung:** Genau deshalb fühlt sich das blasse Wort *„Kalender“* im Hero auf `sugarpush.dance` inzwischen zu klein an — wir erzählen die ganze Szene.

*Querverweise:* [`docs/sugarpush-vision.md`](./sugarpush-vision.md) (§ 9) · [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md) (§ 6).

---

## 28.12.2026 – Finale Version `v5.0.0` fertiggestellt & getaggt

**Meilenstein:**
- Die finale Version **`v5.0.0`** ist erfolgreich abgeschlossen, auf `main` mit dem annotierten Tag `v5.0.0` markiert und gepusht (`b899cc3`).
- Direkt vor dem Tag wurde die doppelte Route `/planer/` (bzw. `/planner/`, `/de/planer/`, `/fr/planificateur/`, `/pl/planer/`) über alle vier Sprachen (**DE / EN / FR / PL**) sauber auf die kanonische URL **`/events/`** konsolidiert — inklusive 301-Redirects ohne Ketten, bereinigter Sitemap, zusammengeführtem Header-Dropdown (`Event-Planer` → `Alle Events & Termine`) und aktualisierter CI (Build, SEO-Integrity & Playwright grün).

**Nächster Plan (`v5.2.1`, ursprünglich als `v5.0.1` notiert, am 29.12.2026 auf `v5.1.1` und am 30.12.2026 nach `v5.2.0`-Tag auf `v5.2.1` umgehängt — festgehalten in [`docs/backlog.md`](./backlog.md)):**
- Offene Backlog-Items für den **Event-Planer (`/events/`)** und die **Timeline / Kompaktmodus** noch einmal gemeinsam durchgehen.
- **Buttons & Abgrenzung für Karte und Kalender** über alle Sprachen (DE / EN / FR / PL) prüfen — insbesondere das Nebeneinander von **WCS-Weltkarte** und **einfacher Event-Karte**.
- **Hero-Karten auf `wcs-hannover.de` (`HannoverHeroNextUp`)** reviewen: prüfen, ob gezielte Direktlinks (*in meiner Nähe*, *in der Region*, *in Deutschland*) analog zu `sugarpush.dance` sinnvoller sind — vor allem bei **WSDC** (Kennzahl weltweit ja, Verlinkung auf alle Events weltweit hinterfragen) und **Workshops & Pro**.

**Fazit / Stimmung:**
Grundsätzlich fühlt sich das Gesamtbild nach `v5.0.0` jetzt schon ziemlich rund und stimmig an.

---

## 28.12.2026 – Warum eigentlich kostenlos? *(Persönliche Reflexion)*

* **Motivation:** Ein echtes **Hobby- und Lernprojekt** aus Begeisterung für West Coast Swing und alle Facetten drumherum (holistischer Blick). Entstanden aus dem eigenen Bedarf als **Tänzer, Tanzlehrer, Partyorganisator und Planer** — ein All-in-One-Tool gegen das frühere händische Zusammensuchen (Partys, Überschneidungen, freie Termine für eigene Events) plus Faszination für die weltweite Verbreitung und noch weiße Flecken auf der Karte.
* **Ehrliche Kostenbilanz:** Der laufende Betrieb liegt praktisch vollständig im **Free Tier** (laufend eigentlich nur die **Domain**). Für die gemeinsame Entwicklung mit „Kumpel Antigravity“ floss aber durchaus etwas privates Lernbudget in die „Google AI Slot Machine“ (grob geschätzt ~300 €) — gut investiert für Lernkurve und Ergebnis.
* **Kommunikations-Bausteine (DE/EN):** Ausführlich festgehalten in [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) (*„Warum ist das eigentlich kostenlos?“*).

---

## 25.12.2026 – Erster Check der Pinnwand nach dem Livegang (Dänemark, Frankreich, USA?)

**Ausgangslage / Gefühl:**
Kurz nach dem Livegang der Pinnwand (und dem Gefühl, dass `sugarpush.dance` in der Suche noch kaum gefunden wird) sah es heute Morgen so aus, als gäbe es bereits erste Board-Einträge aus Dänemark, Frankreich und den USA – neben den eigenen deutschen Test-Einträgen.

**Live-Prüfung (`GET /api/admin/board` am 25.12.2026, ca. 06:45 UTC / 07:45 CET):**

- **Gesamtstand `board_posts`:** **10 aktive Einträge** (`0` pausiert, `0` gemeldet, `0` ausstehend, `0` entfernt/erledigt).
- **Verteilung nach Kategorie:** 5× `pairup:seek` (Partner:in gesucht), 2× `pairup:offer` (Partner:in angeboten), 3× `ticket:offer` (Ticket angeboten).
- **Verteilung nach Event:**
  - **9×** *D-TOWNSWING 2027 (WSDC Registry Event)* (Düsseldorf, 10.–13.06.2027)
  - **1×** *West Coast Swing Level 3 (Fortlaufend)* (Hannover, 12.01.2027)
- **Verteilung nach Sprache (`locale`):** 3× `de` (22.–23.12.2026), 7× `en` (24.12.2026 18:52 UTC bis 25.12.2026 00:19 UTC).
- **Übrige Admin-Queues:** `submissions`: 0, `pro-requests`: 0, `hero-requests`: 0, `edit-activity`: 0, `whatsapp`: 1.
- **Embed-Stats:** 1 interner Aufruf (`sugarpush.dance`, `ev-wsdc-dtownswing-jun27`, 24.12.2026 18:36 UTC), 0 externe Hosts.
- **Event-Datenbank:** 840 Events gesamt in D1 (`GET /api/admin/overview`).

| Zeitstempel (UTC) | Locale | Event | Typ | Rolle / Level | Anzeigename | Preis / Notiz |
|---|---|---|---|---|---|---|
| 2026-12-22 16:40 | `de` | D-TOWNSWING 2027 | `ticket:offer` (`couple_part`) | leader | Rolf | `67€`, Notiz vorhanden |
| 2026-12-22 16:43 | `de` | D-TOWNSWING 2027 | `pairup:seek` | follower | Smooth Push | – |
| 2026-12-23 12:41 | `de` | WCS Level 3 (Hannover) | `pairup:seek` | leader | Tina | – |
| 2026-12-24 18:52 | `en` | D-TOWNSWING 2027 | `ticket:offer` (`single`) | follower | Steady Tuck | `90`, deutsche Notiz vorhanden |
| 2026-12-24 19:01 | `en` | D-TOWNSWING 2027 | `pairup:offer` | follower / Novice | Susanne | deutsche Notiz vorhanden |
| 2026-12-24 21:05 | `en` | D-TOWNSWING 2027 | `pairup:seek` | leader / Novice | Playful Spark | – |
| 2026-12-24 21:14 | `en` | D-TOWNSWING 2027 | `ticket:offer` (`couple_part`) | leader | Elastic Whip | – |
| 2026-12-24 21:45 | `en` | D-TOWNSWING 2027 | `pairup:offer` | leader / Novice | Playful Coaster | – |
| 2026-12-24 23:00 | `en` | D-TOWNSWING 2027 | `pairup:seek` | leader / Newcomer | Dynamic Flow | – |
| 2026-12-25 00:19 | `en` | D-TOWNSWING 2027 | `pairup:seek` | leader / Advanced | Chill Swivel | – |

**Ergebnis / Realitätscheck:**
Alle **10 Einträge** stammen von **derselben einzelnen `@gmail.com`-Basisadresse** (`unique_emails: 1`, `distinct_base_gmail: 1`) – es handelt sich also sehr wahrscheinlich noch **ausschließlich um eigene Test-Einträge** (inkl. der 7 englischen Einträge vom 24./25.12.). Außerdem speichert `board_posts` gar kein Land bzw. keine Geo-IP-Information.

**Auflösung:**
- Der Eindruck mit **Dänemark, Frankreich und USA** kam von den **Mock-/Testdaten** (morgendlicher Fehlalarm 😄).
- Sobald die ersten *echten* externen Pinnwand-Einträge eintrudeln, gibt es hier das verdiente Jubiläums-Update. 🎉
