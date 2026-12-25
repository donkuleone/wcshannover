# Pinnwand – Fachkonzept, WCS-Kontext & UX-Entscheidungen

Lebendes Dokument für die fachlichen Hintergründe, Benutzerperspektiven und Produktentscheidungen rund um die einheitliche Pinnwand (**„Warteliste & Tickets“ / „Waitlist & Tickets“**) auf `sugarpush.dance`.

> Stand: **25.12.2026** (Commit-Serie bis `5dd2708`, ergänzt um §9 Pinnwand-Matching).  
> Ergänzend: [`docs/pinnwand-testplan.md`](./pinnwand-testplan.md) · [`docs/fun-facts.md`](./fun-facts.md) · [`docs/backlog.md`](./backlog.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md)

---

## 1. Grundidee & Leitplanken

- **Heimat:** `sugarpush.dance` (Event-Detailseiten + Landingpages `/swap-board/`, `/ticket-swap/`, `/partner-search/`, DE-Spiegel).
- **Kein Account nötig:** Login-freier Flow per Double-Opt-In-Mail und persönlichem Magic-Link (`#board-manage=<token>`).
- **Datenschutz-First:** Keine Freitextfelder in öffentlichen Posts, keine Foto-Uploads, keine öffentliche E-Mail-Adresse, keine externe Avatar- oder Tracker-Abhängigkeit.
- **Reines schwarzes Brett:** Zahlung und Namensübertrag werden direkt zwischen den Tänzer:innen bzw. mit dem Veranstalter geklärt (keine Zahlungsabwicklung, keine Haftung).
- **Kein Face-Value-Zwang / keine Preisgarantie *(verbindliche Invariante, 25.12.2026)*:** Wir haben **keinen Face-Value-Zwang** (keine Originalpreis-Regel) und können diesen technisch wie organisatorisch **nicht sicherstellen**. Auf der Webpage dürfen deshalb **keine** schriftlichen Zusicherungen oder Regeln zu *„Face Value“* / *„Originalpreis“* gemacht werden.

---

## 2. Fachlicher Kontext: West Coast Swing

Die Pinnwand bildet reale Situationen aus dem WCS-Event-Alltag ab:

### 2.1 Die zwei Kategorien & vier Kombinationen
- **`Ticket` (`ticket`)** – *Angebot (`offer`)* oder *Gesuch (`seek`)* für ein Event-Ticket.
  - **Ticket-Arten:**
    - `couple_part`: **Couple-Ticket (1 Teil frei)** – eine Person eines Paares fällt aus oder sucht die zweite Hälfte.
    - `couple_both`: **Couple-Ticket (beide Plätze)** – komplettes Paar-Ticket wird abgegeben/gesucht (bisher wurde die Rollenauswahl ausgeblendet, `role = 'any'`; überarbeitete fachliche Sicht für Gesuche & Angebote siehe Abschnitt 7.3).
    - `single`: **Einzelticket / Full Pass**.
    - `party`: **Party Pass**.
  - **Preis:** Ganzzahliges Pflichtfeld (`0` erlaubt, keine Dezimaltrennzeichen wegen Locale-Unterschieden) + Währungsauswahl (Standard `EUR`, 10 Währungen). Wird beim Erstellen automatisch sinnvoll aus dem Event-Preisfeld vorgeschlagen (`extractDefaultBoardPrice`).

- **`Partner:in` (`pairup`)** – *Angebot (`offer`)* oder *Gesuch (`seek`)* für eine:n Tanz- bzw. Anmeldepartner:in.
  - **Die drei realen Motivationen (`pairup_purposes`, Mehrfachauswahl!):**
    1. **`registration` (Anmeldung / Warteliste):** Viele WCS-Events achten auf ein ausgeglichenes Leader/Follower-Verhältnis. Wer ohne Partnerperson in der Gegenrolle bucht, landet oft auf der Warteliste. Hier geht es rein um die gemeinsame Anmeldung.
    2. **`strictly` (Strictly-Competition):** Bei Strictly Swing meldet man sich fest als Paar für die Competition an – unabhängig von der Event-Anmeldung (beide haben ihr Ticket oft schon).
    3. **`hangout` (Social & Anschluss):** Viele Tänzer:innen reisen allein zu Wochenenden an und freuen sich einfach über Kontakte zum Social-Tanzen, Quatschen und Abhängen (vgl. [`docs/fun-facts.md`](./fun-facts.md)).
  - **Normalfall Mehrfachauswahl:** In der Praxis treffen oft mehrere Zwecke gleichzeitig zu (z. B. *Anmeldung + Strictly* oder *Anmeldung + Social & Anschluss*). Deshalb 3 Toggle-Chips (mind. 1 muss aktiv sein, Default `registration`). Speicherung sortiert & kommagetrennt in D1 (`pairup_purposes`).

### 2.2 WSDC-Skill-Level
- Nach offiziellen WSDC-Regeln ist **jede Person ohne Novice-Punkte automatisch `Newcomer`** (`Newcomer`, `Novice`, `Intermediate`, `Advanced`, `All Star`, `Champion`).
- Deshalb ist **`Newcomer` als Default vorausgewählt**. Die Option `Keine Angabe` / `Not specified` bleibt bewusst als Ausweichmöglichkeit erhalten (z. B. für offene Gesuche oder ältere Bestandsdaten).
- Auf den Karten wird das Level ohne überflüssiges `Level:`-Präfix angezeigt (`Name · Novice · vor …`).

---

## 3. Benutzerperspektive & UX-Entscheidungen

### 3.1 Bewusste Pflichtauswahl statt blinder Defaults
Erfahrung aus der echten Nutzung: Wenn Kategorie, Richtung, Ticket-Art und Rolle vorausgewählt sind, werden Einträge schnell versehentlich falsch abgeschickt und müssen erst umständlich über die E-Mail korrigiert werden.
- Beim Öffnen des Erstell-Modals sind **weder `Ticket`/`Partner:in` noch `Angebot`/`Gesuch` vorausgewählt**.
- Die Detailfelder erscheinen erst, sobald beides bewusst gewählt wurde (**Progressive Disclosure** – wirkt ruhiger und führt klar durch das Formular).
- **`Ticket-Art *`** und **`Rolle *`** (außer bei `couple_both`) starten leer auf `Bitte wählen …` / `Please select …` und werden sowohl im Frontend als auch in den API-Validatoren (`validateNewBoardPost`, `validateEditBoardPost`) als Pflicht geprüft.
- **Sinnvolle Hilfs-Defaults bleiben erhalten:** `WSDC-Level = Newcomer`, vorgeschlagener Event-Preis, gewürfelter Alias und gewürfelte Satzvorschau.
- **Bearbeiten-Formular (`#bm-edit-form`):** Zeigt immer die bereits gespeicherten Werte an.

### 3.2 Kein Freitext – aber persönlich, klar & transparent
- **Warum kein Freitextfeld?** Verhindert versehentliche Veröffentlichung personenbezogener Daten (Telefonnummer, E-Mail) und reduziert Moderationsrisiken (Hate-Text, Spam).
- **WCS-Fantasienamen (`24 × 24 = 576` Kombinationen):** Vornamens-/Alias-Feld wird mit einem charmanten WCS-Namen vorbelegt (z. B. *Playful Coaster*, *Smooth Whip*, *Electric Frame*), per Markenfarben-Würfelbutton neu würfelbar.
- **160 abwechslungsreiche Satzvorlagen (`BOARD_SUMMARY_TEMPLATES`):** Je 20 DE/EN-Varianten pro Kategorie und Richtung.
  - **Natürliche Sprache ohne Klammern:**
    - `pairup`: Level direkt vor der Rolle (`Novice Leader`), Zweck am Satzende (*„… for Strictly.“*, *„… für Anmeldung & Strictly.“*).
    - `ticket`: Rolle direkt im Ticket-Ausdruck (`a Leader ticket`, `1 Leader-Platz eines Couple-Tickets`, `1 Follower Party Pass`).
  - **Read-only-Live-Vorschau + Würfelbutton (`summary_variant`):** Nutzer:innen sollen vor dem Absenden genau sehen, welcher Text veröffentlicht wird – und können bei Bedarf eine andere Formulierung würfeln. `NULL` in D1 fällt deterministisch auf einen FNV-1a-Hash aus `post.id` zurück.
- **Deterministische Inline-SVG-Avatare (100 kuratierte Motive, siehe Abschnitt 6):** Rund (`44×44 px` auf `40×40`-ViewBox), thematisch passendes Duotone-Motiv aus `src/lib/boardAvatars.ts` statt 2-Buchstaben-Monogramm + 5 dezente Hintergrundmuster + 6 Farbpaletten + Kontext-Eck-Badge (Ticket, Stern für `Strictly`, Musiknote für `hangout`, Haken für `registration`). 100 % offline, XSS-sicher, ohne DB-Spalte.

### 3.3 Datenschutzhinweis ohne Modal-Überladung
- Statt längerem Fließtext im Erstell-Modal liegt direkt neben `E-Mail (bleibt privat) *` ein dezentes, **klick-/tippbares Info-Icon** in Markenfarbe (`INFO_ICON_SVG`).
- Ein Klick klappt die kompakte Box auf (funktioniert auf Desktop & Touch): Zweck der E-Mail, automatische Löschung nach Event-Ende bzw. **30-Tage-Fallback** bei Events ohne Enddatum (verlängerbar per Erinnerungs-Mail), jederzeit sofort löschbar.

### 3.4 Lebenszyklus, Statistiken & Sofort-Feedback
- **Double-Opt-In + sofortige Sichtbarkeit:** Nach Klick auf den Bestätigungslink liefert `POST /api/board-action { action: 'confirm' }` das aktivierte öffentliche `post`-Objekt direkt mit; der Eintrag erscheint sofort hervorgehoben (`highlightedPostId`) im Board, und `loadPosts(true)` umgeht den 30s-HTTP-Cache (`?_=<timestamp>` + `Cache-Control: no-store`) auch nach `edit`, `done` und `delete`.
- **Abschluss-Optionen:**
  - `Mark as taken / done` → Hard-Delete mit anonymer Erfolgs-Zählung (`done_count` in `board_stats_event`).
  - `Delete permanently` → Hard-Delete ohne Erfolgs-Zählung.
  - `Keep active` (über Erinnerungs-Mail) → setzt den 30-Tage-Timer zurück.
  - Alle ausgehenden Mails (DE/EN) stets als **Plain-Text + HTML** (`src/lib/mailHtml.ts`).
  - Die **Double-Opt-In-Mail** (`buildBoardConfirmEmail`) enthält den **vollständigen Pinnwand-Eintrag** (veröffentlichte Satzvorschau `formatBoardPostSummary` + alle strukturierten Detailfelder wie Alias, Kategorie/Richtung, Rolle, Ticket-Art/Preis bzw. WSDC-Level/Zweck), damit Nutzer:innen vor dem Bestätigen alles prüfen können.
- **Auffälligkeit auf Event-Seiten:** Die Floating-Pill (`.board-sticky-nudge`) erscheint auf Mobile und ab `640px` (iPad/Desktop) **mittig unten**, solange die Pinnwand nicht im Viewport ist.

---

## 4. Bekannte nächste Schritte / Ideen zum Weiterdenken

- Redaktionelles Review der 160 Satzvorlagen nach erstem Live-Feedback.
- Zweite Filterebene & WCS-kompatibles Rollen-Matching (siehe Abschnitt 5).
- Ticket-Art bei Ticket-Gesuchen (`ticket` + `seek`): Mehrfachauswahl / „Egal, Hauptsache passend“ statt Einzelauswahl (siehe Abschnitt 7).
- Anfrage-Zähler (`message_count`): Stufe 1 (still mitzählen & in Statistik erhalten) und Stufe 2 (Erledigt-Nudge ab der 3. Anfrage in der Weiterleitungs-Mail) umgesetzt; Stufe 3 (öffentliche Anzeige) bewusst noch offen (siehe Abschnitt 8).
- Zweistufiges Pinnwand-Matching: **Stufe 1 umgesetzt (25.12.2026)** (Variante A, max. 3 Treffer, still bei 0 Treffern) **+ Matches in der Freischaltungsmail umgesetzt (25.12.2026)**; separate Match-Alert-Mails an bestehende Einträge (Stufe 2) bewusst **zurückgestellt** (siehe Abschnitt 9).
- Altlasten in D1 optional bereinigen: 3 alte ungenutzte Freitexte in `board_posts.note` auf `''` setzen sowie fehlende Preis-/Währungsangaben zweier alter Ticket-Einträge prüfen.
- Langfristige Prüfung: AES-GCM-Verschlüsselung der gespeicherten E-Mail-Adressen in D1 (siehe [`docs/backlog.md`](./backlog.md)).

---

## 5. Konzept-Vorschläge: Zweite Filterebene & „Ich tanze …“-Matching

*(Diskutiert am 24.12.2026 – noch nicht umgesetzt)*

### 5.1 Das fachliche Kernproblem (WCS-Denkweise vs. Datenbank-Filter)
Wer auf der Pinnwand stöbert, denkt nicht in rohen DB-Spalten (`direction = 'seek' AND role = 'leader'`), sondern **aus der eigenen Rolle heraus**:

> **„Ich möchte auf diesem Event _Leader_ tanzen.“**  
> Dann sind **kompatible Treffer** nicht einfach alle Einträge mit `role = 'leader'`, sondern:
> - **`pairup` · `seek` · `leader`** (*„Sucht eine:n Leader“*)
> - **oder `pairup` · `offer` · `follower`** (*„Bietet sich als Follower an“*)
> - **oder `role = 'any'`** (*Switch / egal*)

Analog für **„Ich tanze _Follower_“**:
- **`pairup` · `seek` · `follower`** (*„Sucht eine:n Follower“*)
- **oder `pairup` · `offer` · `leader`** (*„Bietet sich als Leader an“*)
- **oder `role = 'any'`** (*Switch / egal*)

Gerade auf der **Pinnwand-Landingpage** (`/swap-board/`, `/partner-search/`, DE-Spiegel) ist dieses Stöbern zentral – auf der **Event-Detailseite** wird es erst ab einer größeren Eintragszahl relevant (z. B. `> 5` Einträge).

---

### 5.2 Drei Umsetzungsvorschläge

#### Vorschlag A – Kontext-abhängige zweite Pill-Reihe (Progressive Disclosure) *(Empfohlen für Landingpage)*
- **1. Ebene (bestehend):** `Alle` | `Tickets` | `Partner:in`
- **2. Ebene (erscheint nur, wenn `Tickets` oder `Partner:in` aktiv ist):**
  - Bei **`Partner:in`**:
    - Zweck-Pills: `Alle` | `Anmeldung` | `Strictly` | `Social & Anschluss`
    - Kompatibilitäts-Umschalter: `Ich tanze: Egal | Leader | Follower`
    - Optional: WSDC-Level-Dropdown (`Alle Level`, `Newcomer` … `Champion`)
  - Bei **`Tickets`**:
    - Richtung-Pills: `Alle` | `Angebote` | `Gesuche`
    - Ticket-Art / Rolle: `Leader` | `Follower` | `Couple (beide)` | `Party Pass`
- **Vorteil:** Sehr aufgeräumt, solange `Alle` gewählt ist; volle Power, sobald man gezielt stöbert. URL-Query-Params (`?type=pairup&purpose=strictly&iDance=leader`) bleiben teilbar.

#### Vorschlag B – „Match-Modus“ als ein prominenter Satz-Filter (Zero-Brain-UX)
Statt abstrakter Einzel-Filter baut man einen natürlich lesbaren Mini-Filter über der Liste:
> **„Ich suche:** `[Strictly-Partner ▾]` **und tanze** `[Leader ▾]` **“**
- **Vorteil:** Extrem einsteigerfreundlich, löst die `seek`/`offer`-Umkehrung komplett unsichtbar im Hintergrund, wirkt wie ein persönlicher Assistent.
- **Nachteil:** Weniger flexibel, wenn jemand bewusst z. B. *alle Angebote* durchschauen möchte (lässt sich aber gut als Schnell-Toggle ergänzen).

#### Vorschlag C – Schwellenwert-Filter für Event-Detailseiten (schlank & ruhig)
- Auf der **Event-Detailseite** (`boardEmbed.ts`) bleiben die bestehenden 1.-Ebene-Pills (`Alle | Tickets | Partner`), solange nur wenige Einträge da sind.
- **Erst ab z. B. `≥ 6` Einträgen im aktiven Tab** blendet sich dezent eine kompakte Filter-Zeile (oder ein `Filtern`-Toggle) mit **`Zweck`** (`Anmeldung`, `Strictly`, `Social`) und **`Ich tanze: Leader / Follower`** ein.
- **Vorteil:** Kleine Events bleiben ultra-ruhig und übersichtlich; große Festival-Pinnwände mit 20+ Einträgen bleiben trotzdem blitzschnell filterbar.

---

### 5.3 Empfehlung für den Start
- **Landingpage:** **Vorschlag A** (2. Pill-Reihe mit **„Ich tanze: Leader / Follower“** statt rohem Rollen-Filter!) – sofort intuitiv, teilbar per URL und deckt Ticket- wie Partner-Stöbern ab.
- **Event-Detailseite:** **Vorschlag C** (dieselbe Logik, aber erst sichtbar ab ca. 6 passenden Einträgen).
- **Einheitliche Match-Funktion:** Die Kompatibilitätslogik (`matchesBoardFilters(post, filters)`) als *Single Source of Truth* in `src/lib/board.ts` kapseln und mit Unit-Tests absichern.

---

### 5.4 Umsetzungsstand (25.12.2026)
- Alle drei Vorschläge (**A**: Kontext-abhängige 2. Pill-Reihe, **B**: Satz-Filter / Match-Modus, **C**: Schwellenwert-Filter ab ≥ 6 Einträgen) wurden am 24.12.2026 als interaktiver Screen-Mock durchgespielt.
- **Landingpage umgesetzt (25.12.2026):** `src/pages/BoardLandingPage.tsx` und `src/lib/boardLanding.ts` behalten die bestehende Dreifachstruktur (`/swap-board/`, `/ticket-swap/`, `/partner-search/` + DE-Spiegel) als Presets bei und ergänzen:
  - Hero-Texte & **Motivations-Kacheln** (`Ticket`, `Warteliste`, `Strictly`, `Social & Anschluss`, auf `/partner-search/` nur die 3 Partner-Zwecke, auf `/ticket-swap/` Ticket-Richtungsfilter `Alle | Angebote | Gesuche`).
  - **Smart-Match-Filter „Ich tanze: Egal | Leader | Follower“** (`matchesBoardLandingIDance`, dreht `seek`/`offer` für `pairup` automatisch um, inkl. kurzer aktiver Erklärung).
  - **Vertrauen-&-Datenschutz-Leiste** (`Kein Account & kein Freitext`, `E-Mail bleibt 100 % privat`, `Auto-Löschung & 1-Klick-Erledigt`) direkt unter den Einträgen.
  - **Markenkonformes Inline-SVG-Icon** im Leerzustand (ersetzt das frühere `🌙`-Emoji).
- **Event-Detailseite (`boardEmbed.ts`):** Schwellenwert-Filter ab ≥ 6 Einträgen bleibt weiterhin als Option offen.

### 5.5 Feedback aus Live-Review (25.12.2026) – Mehrfachauswahl, Kompaktheit & Abgrenzung
1. **Mehrfachauswahl ist Pflicht:** Tänzer:innen haben oft **mehrere Motivationen gleichzeitig** – z. B. *Warteliste / gemeinsame Anmeldung* **und** *Strictly-Partner:in*. Das Ziel ist dann, im Idealfall **eine Person zu finden, die beides sucht/anbietet**, um alles in einem Schritt abzuwickeln. Eine reine Einzelauswahl (1 aktive Kachel) bildet diesen realen Anwendungsfall nicht ab.
   - *Produktidee:* Mehrfach wählbare Toggle-Chips; bei ≥ 2 gewählten Zwecken entweder **beide Treffer zuerst sortieren** (*„Volltreffer / 2 von 2“* oben) oder zwischen *„Alle gewählten“* (streng) und *„Mind. eins“* (offen) umschaltbar machen.
2. **Kompaktere Ansicht gewünscht:** Die 4 großen Kacheln unter dem Hero nehmen zu viel vertikalen Platz ein (die eigentlichen Einträge rutschen zu weit nach unten). Die Filterung soll deutlich platzsparender sein.
3. **Abgrenzung „Ticket“ vs. „Anmeldung / Warteliste“ klären:** Fachlich überlappt sich *„Register together“* (ich bin auf der Warteliste und brauche noch ein Ticket) mit *„Ticket suchen“*. Die Landingpage sollte diese beiden Ebenen widerspruchsfrei benennen und nicht wie völlig getrennte Welten darstellen.
4. **Nächster Schritt:** Drei neue, kompakte Mock-Vorschläge mit Mehrfachauswahl vergleichen und anschließend final entscheiden.

### 5.6 Nachgeschärfte Richtung (25.12.2026) – Kompakt (Vorschlag C) + Länderfilter
- **Grundrichtung bestätigt:** Kompakte Werkzeugleiste nach Vorbild **Vorschlag C** (keine großen Kacheln).
- **Pflichtelemente:**
  - **Mehrfachauswahl** bei den Zwecken (`Anmeldung`, `Strictly`, `Social`) inkl. Kombi-Erkennung (*Beste zuerst* / *Nur alle*).
  - **Smart Matching** (*„Ich tanze: Egal | Leader | Follower“*), Rollen **ausgeschrieben** (keine `L`/`F`-Abkürzungen).
  - **Länderfilter (`Weltweit` / Land)** sichtbar in der Filterleiste integriert; ein zusätzlicher Stadtfilter ist aktuell nicht nötig (Land reicht außerhalb der USA in der Regel aus).
- **Umgesetzt (25.12.2026 – Vorschlag C2 + Länder-Schnellchips):**
  - Große 4er-Kacheln entfernt; zweizeilige kompakte Werkzeugleiste (`src/pages/BoardLandingPage.tsx`): Zeile 1 **`Was:`** (Bereichsumschalter `Alle | Tickets | Partnersuche` + Mehrfach-Zweck-Chips `Anmeldung`, `Strictly`, `Social` bzw. auf `/ticket-swap/` `Alle | Abgeben | Gesucht` + `Link teilen`), Zeile 2 **`Wo:`** (Länder-Dropdown `Weltweit` + ausgeschriebenes **`Ich tanze: Egal | Leader | Follower`** + `Zurücksetzen`).
  - **Mehrfachauswahl & Volltreffer-Ranking (`src/lib/boardLanding.ts`):** Ab ≥ 2 gewählten Zwecken erscheint der Umschalter **`Beste zuerst`** (sortiert Kombi-Treffer nach oben, zeigt `x/x`-Badge & hebt Treffer-Chips hervor) vs. **`Nur alle (x/x)`**; teilbar über `?purposes=...&match=strict&iDance=...`.
  - **Länder-Schnellchips:** Schmale Mikro-Zeile direkt unter der Werkzeugleiste mit `Alle` + bis zu 6 anklickbaren Länder-Badges (`DE (x)`, …) synchron zum Dropdown.
  - **Weicher Preset-Wechsel & Geolocation-Pin (25.12.2026):** Klick auf `Alle | Tickets | Partner` wechselt client-seitig via `history.pushState` (+ `popstate`, aktualisiertes `<link rel="canonical">`) ohne Page-Reload/Daten-Refetch; Hero-Überschrift bleibt an der Einstiegs-URL (`initialPreset`), die **Hero-CTA-Buttons** (`Offer a ticket` / `Find a partner`) aktualisieren sich aber live passend zum gewählten Preset. Direkter 1-Klick-**Marken-Pin-Button** (`[data-board-geo-btn]`) neben dem Länder-Dropdown löst *„In meiner Nähe“* aus (Option bleibt zusätzlich im `<select>`).
  - **Fokus ohne WSDC-Zusatzsektion & Smart-Match-Pills (25.12.2026):** Bei gewähltem Land/Umkreis wird die globale WSDC-Sektion inkl. Checkbox *„WSDC weltweit mitzeigen“* vorerst ausgeblendet (zeigt sauber nur das gewählte Land). Die beiden Pills **`Beste zuerst` / `Nur komplette Treffer`** (bzw. `Nur alle (x/x)` bei ≥ 2 Zwecken) sitzen direkt in der Smart-Match-Hinweiszeile und erscheinen sobald `Ich tanze` (`Leader`/`Follower`), `Im Level` (`?level=…`) **oder** ≥ 2 Zwecke aktiv sind.
  - **WSDC-Level-Filter unter „Ich tanze:“ *(umgesetzt am 25.12.2026)*:** Direkt unter `Ich tanze: Egal | Leader | Follower` (`I dance: Any | Leader | Follower`) steht das Dropdown **`Im Level:` / `In level:`** (`Alle Level` / `All levels` + alle 6 `WSDC_LEVELS`, teilbar via `?level=…`). Im Standard-Modus *`Beste zuerst`* werden exakte Level-Treffer nach oben sortiert, `Newcomer` sieht auch `Novice` und Einträge ohne Level bleiben sichtbar; bei *`Nur exakte Treffer`* werden nur exakt passende Level angezeigt (`ticket`-Einträge bleiben sichtbar).
- **MVP-Abgrenzung Strictly & Kurse (25.12.2026):**
  - **Strictly** ist über `pairup_purposes` (`strictly`, kombinierbar mit `registration` / `hangout`) und die neue Landingpage-Mehrfachauswahl bereits vollständig abgedeckt.
  - **Kurse / Workshops:** Keine eigene Kategorie/Zweck-Erweiterung im MVP nötig – Tänzer:innen können dafür pragmatisch `Partner` + `Gesuch` (`Request`) + `Anmeldung` (`for registration`) nutzen. Eine eigene Kurs- bzw. Trainer-Kategorie (`board_type: trainer`) bleibt als spätere Ausbaustufe im Backlog.

---

## 6. Pinnwand-Avatare (100 kuratierte Inline-SVG-Motive, 24.12.2026)

### 6.1 Entscheidung & Begründung
Statt der früheren 2-Buchstaben-Monogramme nutzt die Pinnwand **100 kuratierte, thematisch passende Inline-SVG-Motive** (Option A). Bewusst **keine** Live-Generierung über die Gemini API pro Eintrag:
- **Kein Freitext:** Öffentliche Einträge bestehen ausschließlich aus strukturierten Feldern + einer der 20 Satzvorlagen (`summary_variant`). Ein Live-LLM-Aufruf pro Eintrag wäre unnötige Latenz und API-Kosten.
- **Stil-Konsistenz & Lesbarkeit:** Ein einheitliches `24×24`-Icon-Set (feste Strichstärke `1.8`, runde Abschlüsse, Duotone über `palette.accent` + `currentColor`) wirkt wie aus einem Guss und bleibt bei `44×44 px` klar erkennbar.
- **Sicherheit & Performance:** Keine fremden/ungeprüften LLM-SVGs in `innerHTML` / `dangerouslySetInnerHTML` (0 XSS-Risiko), 0 ms Latenz, 0 API-Kosten, keine D1-Migration. Rohgröße aller 100 Motive: **~19,4 KB** (Gzip/Brotli ca. **3–4 KB**).

### 6.2 Architektur (*Single Source of Truth*)
- **Motiv-Bibliothek:** `src/lib/boardAvatars.ts` (`BOARD_AVATAR_MOTIFS`, `BOARD_AVATAR_POOLS`, `BOARD_AVATAR_POOL_SVGS`, `getBoardAvatarPool`).
- **Renderer (synchron über beide Oberflächen):**
  - Preact-Landingpage (`src/pages/BoardLandingPage.tsx`): `renderBoardAvatarSvg` in `src/lib/board.ts` (`w-11 h-11` / `44×44 px`).
  - Statische Event-Seiten: `boardAvatarSvg` in `src/lib/boardEmbed.ts` (bettet `BOARD_AVATAR_POOL_SVGS` via `JSON.stringify` ein; `.board-avatar-wrap` / `.board-avatar-svg` auf `2.75rem`).
- **Deterministische Auswahl:** Pool wird aus `boardType`, `ticketKind` bzw. `pairupPurposes` bestimmt; innerhalb des Pools wird per Hash über `post.id` + `summaryVariant` gewählt. Kombiniert mit **6 Farbpaletten** (`BOARD_AVATAR_PALETTES`), **5 Hintergrundmustern** (`dots`, `waves`, `slot`, `stripes`, `sparks`) und dem **Kontext-Eck-Badge**.
- **Tests:** `src/lib/board.test.ts` prüft u. a. exakt 100 eindeutige IDs, Pool-Routing, Determinismus, aufgelöste `{{A}}`-Platzhalter und XSS-Freiheit.

### 6.3 Die 7 thematischen Pools (Summe: 100)
| Pool | Anzahl | Einsatz |
| :--- | :---: | :--- |
| `single` | 15 | Einzelticket & Pässe (`single-*`) |
| `couple_part` | 12 | Halbes Couple-Ticket / „+1“-Suche (`cp-*`) |
| `couple_both` | 12 | Komplettes Doppelticket (`cb-*`) |
| `party` | 16 | Party, Social Dancing & Musik (`party-*`) |
| `strictly` | 15 | Strictly, Competition & Technik (`str-*`) |
| `hangout` | 15 | Hangout, Community & Anreise (`hang-*`) |
| `registration` | 15 | Anmeldung, Connect & WCS-Flow (`reg-*`) |

### 6.4 Pflege & späterer Austausch einzelner Motive
Wenn später Motive durchgegangen oder ersetzt werden sollen:
1. Gewünschte Motiv-IDs (z. B. `hang-pizza`, `str-bowtie`) oder ganze Pools benennen.
2. Einträge direkt in `src/lib/boardAvatars.ts` anpassen/ersetzen (einheitliches `24×24`-Raster, `stroke-width="1.8"`, `{{A}}` für `palette.accent`, keine `<script>`/`on*`/`href`-Attribute, IDs eindeutig halten, Gesamtanzahl mit `board.test.ts` abstimmen).
3. `src/lib/board.ts` und `src/lib/boardEmbed.ts` ziehen Änderungen automatisch ohne weitere Code-Anpassung nach.
4. Anschließend `npm run test:all` ausführen (und bei Bedarf neue HTML-Vorschau generieren).

---

## 7. Fachliche Anforderung: Ticket-Art bei Ticket-Gesuchen (`ticket` + `seek`)

*(Aufgenommen & umgesetzt am 24.12.2026 – Option 2)*

### 7.1 Problembeschreibung (Sicht der Ticket-Suchenden)
Im Erstell-Dialog (`BoardPostModal.tsx` und `boardEmbed.ts`) sowie im Bearbeiten-Formular (`#bm-edit-form`) waren **Ticket-Art** (`ticketKind`) und **Rolle** (`role`) ursprünglich für **Angebot (`offer`)** und **Gesuch (`seek`)** identisch als **Einzelauswahl-Pflichtfelder** modelliert (`couple_part`, `couple_both`, `single`, `party`).

- **Bei Angeboten (`ticket` + `offer`)** passt das exakt: Wer ein Ticket abgibt, hat genau **einen** konkreten Ticket-Typ (z. B. *1 Follower-Platz eines Couple-Tickets* oder *1 Single / Full Pass*).
- **Bei Gesuchen (`ticket` + `seek`)** bildet eine Einzelauswahl die WCS-Realität nicht sauber ab: Wer ein Ticket für die eigene Rolle sucht (besonders als **Follower**, häufig aber auch als **Leader**), sucht oft **nicht genau einen bestimmten Ticket-Typ**, sondern **jedes Ticket, das auf die eigene Rolle passt** – also z. B.:
  - ein **Einzelticket / Full Pass** (`single`) in der passenden Rolle,
  - den **freien Platz eines Couple-Tickets** (`couple_part`) in der passenden Rolle,
  - oder – je nach Wunsch – auch einen **Party Pass** (`party`).
- **Folgen der bisherigen Einschränkung:**
  - Suchende mussten sich künstlich auf *einen* Typ festlegen und riskierten, passende Angebote zu verpassen (oder legten mehrere doppelte Einträge an).
  - **`couple_both` ist ein Sonderfall:** Diese Option steht für *beide Plätze* eines Paares und blendet die Rollenauswahl bewusst aus (`role = 'any'`). Sie darf bei einem Einzel-Gesuch mit fester Rolle nicht versehentlich mit *„ein passender Platz“* vermischt werden.
  - **Preis-Feld:** Ein einzelner Pflichtpreis (`price`) ist bei einem offenen Gesuch weniger treffend als ein **Max.-Budget** (`bis 145 €` / `up to 145 €`).

### 7.2 Getroffene Entscheidungen & Umsetzung
- **Option 2 (Toggle-Chips bei `ticket` + `seek`, ohne Vorauswahl, ohne extra Shortcut):**
  - Bei **`ticket` + `offer`** bleibt es bei der klaren **Einzelauswahl** (`<select>`).
  - Bei **`ticket` + `seek`** erscheinen **Toggle-Chips** (`couple_part`, `single`, `party`, Mehrfachauswahl, mind. 1 aktiv).
- **Sonderfall `couple_both` (Variante A):** Eigener **exklusiver Chip** mit gestricheltem Rand im selben Feld, optisch durch einen Trennstrich abgesetzt. Aktiviert man `couple_both`, werden die anderen Chips abgewählt und das Feld **Rolle** ausgeblendet (`role = 'any'`). Umgekehrt wählt jeder andere Chip `couple_both` ab und zeigt die Rolle wieder.
- **D1-Speicherformat (ohne Migration):** Rückwärtskompatible kommagetrennte Speicherung in der bestehenden Spalte `board_posts.ticket_kind` (sortiert via `normalizeBoardTicketKinds` / `serializeBoardTicketKinds`, analog `pairup_purposes`). Alle bestehenden Einzelwert-Einträge bleiben unverändert gültig.
- **Max.-Budget bei `seek`:** Label lautet *„Max. Budget *“* / *„Max budget *“* (bei `offer` unverändert *„Preis (max. Originalpreis) *“*); in der Satzvorschau steht *„bis {price}“* / *„up to {price}“* statt *„für {price}“* / *„for {price}“*.
- **Satzvorlagen & Avatar-Pool:** `formatBoardPostSummary` (und Spiegel in `boardEmbed.ts`) formulieren alle Kombinationen von `couple_part`, `single`, `party` natürlich in DE/EN. `getBoardAvatarPool` nutzt die Priorität `couple_both` > `single` > `couple_part` > `party`.

### 7.3 Nachgeschärfte fachliche Sicht: `couple_both` & Rollenauswahl *(umgesetzt am 25.12.2026)*
Erkenntnis aus dem Live-Test der ersten Umsetzung (`d37d0c9` / `c9fc545`):

1. **`couple_both` bei Ticket-Gesuchen (`ticket` + `seek`) nicht exklusiv:**
   - **Fachliche Begründung:** Wer als *Leader* oder *Follower* unbedingt auf ein Event möchte, entscheidet ggf. selbst, im Zweifel auch ein **komplettes Couple-Ticket (beide Plätze)** zu nehmen (z. B. um den zweiten Platz selbst weiterzugeben).
   - **Folge:** Es gibt keinen Grund, `couple_both` künstlich von den anderen Optionen abzugrenzen. Alle vier Ticket-Arten (`couple_part`, `single`, `party`, `couple_both`) sollen bei `seek` **gleichberechtigte, frei kombinierbare Multi-Select-Chips** sein – ohne Exklusivität, Trennstrich oder gestrichelten Rand.
2. **Rollenauswahl bei Kategorie `Ticket` immer sichtbar (`offer` und `seek`):**
   - **Bisheriges Verhalten:** Durch `hideRole` (`effectiveTicketKind === 'couple_both'`) verschwand das Feld **Rolle** beim Klick auf `couple_both` automatisch und wurde intern auf `any` gesetzt. Das wirkte beim Testen verwirrend, als gäbe es bei Ticket-Gesuchen gar keine Rollenauswahl mehr.
   - **Zielbild:** Sobald die Kategorie **`Ticket`** gewählt ist – **egal ob `Offer` oder `Request`** – bleibt das Pflichtfeld **Rolle** immer sichtbar und auswählbar (`Leader`, `Follower`, `Egal / Switch`). Bei einem *kompletten* Couple-Ticket als Angebot kann man bewusst `Egal / Switch` wählen; bei einem Gesuch behält man die eigene Rolle bei (auch wenn `couple_both` allein oder kombiniert aktiv ist).
3. **Konsequenzen für Logik & Texte (bei Umsetzung):**
   - `normalizeBoardTicketKinds` darf `couple_both` nicht mehr exklusiv zurückgeben, sondern behandelt alle 4 Optionen gleichberechtigt in fester Reihenfolge.
   - `hideRole`-Sonderregel in `BoardPostModal.tsx`, `boardEmbed.ts` (`syncComposerStep`, `syncEditFields`, `submit`), `validateNewBoardPost` und `validateEditBoardPost` entfernen.
   - `formatBoardPostSummary` (DE/EN in `board.ts` und `boardEmbed.ts`) für alle Kombinationen inklusive `couple_both` erweitern (saubere Aufzählung statt Einzel-Sonderfall).
   - `src/lib/board.test.ts` und `tests/board-landing.spec.ts` entsprechend anpassen.

---

## 8. Bewertung & Konzept: Anfrage-Zähler (`message_count`) auf Pinnwand-Einträgen

*(Diskutiert & **Stufe 1 + 2 umgesetzt** am 25.12.2026 – Stufe 3 bewusst noch offen)*

### 8.1 Ausgangsidee
Sobald jemand auf einem Pinnwand-Eintrag auf **„Nachricht“ / „Send a message“** klickt bzw. eine Anfrage abschickt, könnte gezählt werden, wie viele Anfragen dieser Eintrag bereits erhalten hat. Die Zahl könnte öffentlich neben dem Alter des Eintrags (Stunden/Tage) angezeigt werden, damit Besucher:innen besser einschätzen können, ob ein älterer Eintrag mit vielen Anfragen möglicherweise noch aktuell ist.

### 8.2 Produkt- & UX-Bewertung

**Stärken / Chancen:**
- **Erwartungsmanagement (v. a. bei begehrten Tickets):** Bei einem älteren Ticket-Angebot mit vielen Anfragen erkennen Interessent:innen schneller, dass es wahrscheinlich schon vergeben oder schlicht vergessen wurde zu löschen.
- **Lebendigkeits-Signal (Social Proof):** Reaktionen zeigen neuen Besucher:innen, dass die Pinnwand aktiv genutzt wird.
- **Wertvolles internes Signal:** In Kombination mit `post_count` und `done_count` zeigt `message_count` erstmals echte Nachfrage (bekommen Einträge überhaupt Antworten?).

**Risiken / Gegenargumente bei öffentlicher Anzeige:**
- **„Tot-Effekt“ bei `0` Anfragen (Cold Start):** Ein Eintrag mit `vor 4 Tagen · 0 Anfragen` wirkt schnell wie „will niemand“ (bei `pairup` potenziell unangenehm/demotivierend) oder „Pinnwand ist inaktiv“.
- **Falsche Schlussfolgerungen je nach Kategorie:**
  - **`ticket` + `offer`:** Viele Anfragen heißen nicht automatisch „vergeben“ (Preis/Rückfragen/Absagen), können Interessent:innen aber vorschnell abschrecken.
  - **`pairup` (insb. `hangout` & `strictly`):** Eine Anfragezahl ist hier fachlich irreführend bis kontraproduktiv – bei *Social & Anschluss* freut sich jemand auch über die 5. Nachricht, bei *Strictly* heißt Kontakt nicht automatisch Match.
  - **Wurzelproblem wird nur symptomatisch adressiert:** Die Kombination *„alt + viele Anfragen“* signalisiert indirekt *„wahrscheinlich eine Leiche“* und senkt das Vertrauen in die Aktualität, statt erledigte Einträge schneller zu bereinigen.
- **Komfort-/Privatsphäregefühl:** In der überschaubaren WCS-Szene möchten manche Ersteller:innen nicht, dass öffentlich sichtbar ist, wie oft sie kontaktiert wurden.

### 8.3 Technische Zähl-Regel
- **Nicht** den bloßen Klick auf *„Nachricht“* zählen (Modal öffnen = Neugier, Fehlklicks, Abbrüche).
- **Ausschließlich erfolgreich versendete Nachrichten** im Backend zählen (`POST /api/board-action`, `action === 'message'`, erst nach `sendResendEmail(...) === true`). Honeypot-Treffer und Rate-Limit-Fehler (`429`) fallen so automatisch raus.
- D1-Migration `db/migrations/026_board_message_count.sql`: `message_count INTEGER NOT NULL DEFAULT 0` und `last_message_at TEXT` auf `board_posts` sowie `message_count INTEGER NOT NULL DEFAULT 0` auf `board_stats_monthly` und `board_stats_event`. Keine Speicherung von Absender-E-Mails oder Nachrichteninhalten – datenschutzkonform nach Abschnitt 1.

### 8.4 Abgestufte Empfehlung
1. **Stufe 1 – Still mitzählen *(umgesetzt am 25.12.2026)*:** `message_count` und `last_message_at` serverseitig erfassen und bei `done` / `delete` in den anonymen Statistik-Tabellen (`board_stats_monthly`, `board_stats_event`) erhalten – **ohne öffentliche Anzeige**.
2. **Stufe 2 – Ursache lösen statt Symptom anzeigen *(umgesetzt am 25.12.2026)*:** Den Zähler direkt als **Nudge an die Ersteller:in** in der Weiterleitungs-Mail (`buildBoardMessageEmail`, DE/EN, Plain-Text + HTML) ab der 3. Anfrage (`BOARD_MESSAGE_NUDGE_THRESHOLD = 3`) nutzen.
3. **Stufe 3 – Öffentliche Anzeige nur zurückhaltend testen *(offen, optional nach ersten echten Daten)*:**
   - **Keine `0` anzeigen** (erst ab z. B. `≥ 1` oder `≥ 3`).
   - **Bewusst eingrenzen auf `ticket` + `offer`** (nicht bei `pairup`/`hangout`).
   - **Ruhig/grob formulieren** (z. B. `3+ Anfragen` bzw. erst bei älteren Ticket-Angeboten ab z. B. 7 Tagen & `≥ 3` Anfragen: *„Schon mehrere Anfragen“*), statt als exakten Live-Counter neben jeder Karte.

### 8.5 Umgesetztes Verhalten (Stufe 1 & 2, 25.12.2026)
- **Zählung (`functions/api/board-action.ts`, `action: 'message'`):**
  - Liest den bisherigen `message_count` aus `board_posts` und berechnet `nextMessageCount = Number(row.message_count || 0) + 1`.
  - Übergibt `messageCount: nextMessageCount` an `buildBoardMessageEmail(...)`.
  - Erhöht **erst nach `sendResendEmail(...) === true`** atomar in D1: `message_count = message_count + 1`, `last_message_at = now`, `updated_at = now`. Bei Honeypot, Validierungsfehler, Rate-Limit (`429`) oder Versandfehler (`502`) wird **nicht** hochgezählt.
- **Erhalt in der Statistik (`action: 'done' | 'delete'`):**
  - Vor dem Hard Delete wird `message_count` zusammen mit `report_count` in `board_stats_monthly` und `board_stats_event` aufsummiert.
- **Strikte Nicht-Veröffentlichung:**
  - `GET /api/board` und `BoardPostPublic` bleiben unverändert – weder `message_count` noch `last_message_at` werden öffentlich ausgeliefert oder auf Karten angezeigt.
- **Erledigt-Nudge in der Weiterleitungs-Mail (`src/lib/board.ts`):**
  - Konstante `BOARD_MESSAGE_NUDGE_THRESHOLD = 3` (unter 3 Anfragen erscheint kein Zusatztext).
  - Ab der 3. erfolgreich zugestellten Anfrage steht der Hinweis in **Plain-Text und HTML** direkt über den Verwalten-Buttons (`manageLinks`) bzw. über dem Postfach-Suchhinweis:
    - **DE:** *„Du hast schon {n} Anfragen zu diesem Eintrag erhalten. Falls es geklappt hat oder du genug Antworten hast, markiere ihn gern mit einem Klick als erledigt – dann bekommst du keine weiteren Nachrichten mehr.“*
    - **EN:** *„You've already received {n} inquiries for this post. If it worked out or you have enough replies, feel free to mark it as done in one click so you won't receive further messages.“*
- **Rollout-Hinweis:** Vor dem Live-Einsatz des Codes die D1-Migration `db/migrations/026_board_message_count.sql` auf der produktiven Datenbank ausführen.
- **Tests:** Abgesichert durch Unit-Test in `src/lib/board.test.ts` (DE/EN, Text + HTML, Schwelle `2` vs. `3`/`4`).

---

## 9. Bewertung & Konzept: Zweistufiges Pinnwand-Matching (Live-Vorschläge + Match-Alert per E-Mail)

*(Aufgenommen & bewertet am 25.12.2026 – **Stufe 1 + Matches in der Freischaltungsmail umgesetzt am 25.12.2026**, separate Match-Alert-Mails zurückgestellt)*

### 9.1 Ausgangsidee
Wenn eine Person einen neuen Pinnwand-Eintrag anlegt (z. B. *Ticket-Gesuch* oder *Angebot als Tanzpartner:in*), gibt es häufig bereits passende Gegenstücke für dasselbe Event – die aber in der Liste leicht übersehen werden. Der Vorschlag besteht aus zwei Stufen:

1. **Stufe 1 – Live-Vorschläge während der Erstellung:** Bereits beim Ausfüllen des Erstell-Dialogs erscheinen Hinweise auf passende bestehende Einträge (*„Hey, hier gibt es schon Einträge, die zu deinem Anliegen passen könnten“*).
2. **Stufe 2 – Match-Alert-Mail an bestehende Gegenstücke:** Erstellt die Person ihren Eintrag trotzdem (z. B. weil sie die Vorschläge nicht anklickt oder selbst sichtbar sein möchte), erhalten die passenden bereits angelegten Einträge eine kurze E-Mail mit dem Hinweis, dass gerade ein passendes Gegenstück eingestellt wurde.

### 9.2 Produkt- & UX-Bewertung

**Gesamtfazit:** Sehr sinnvolle, nutzerzentrierte Ergänzung – beide Stufen greifen sauber ineinander. **Stufe 1** ist ein sofortiger Quick-Win mit minimalem Risiko; **Stufe 2** (proaktive Mail an bestehende Einträge) wurde am 25.12.2026 bewusst **zurückgestellt**, weil Stufe 1 den Hauptfall bereits abfängt und der einzige verbleibende Randfall (zwei Personen legen nahezu zeitgleich passende Einträge an) pragmatisch direkt über die **Freischaltungs-/Bestätigungsmail** (`buildBoardManageEmail`) abgedeckt wird.

| Kriterium | Stufe 1: Live-Vorschläge im Modal | Stufe 1b: Matches in Freischaltungsmail | Stufe 2: Separate Match-Alert-Mail *(zurückgestellt)* |
| :--- | :--- | :--- | :--- |
| **Nutzen für Erstellende** | Sofortkontakt ohne Umweg über DOI-Mail & Wartezeit; verhindert doppelte Einträge. | Fängt parallele Erstellungen oder übersprungene Hinweise ab – ohne Zusatz-Mail. | Erhöht die Chance auf schnelle Rückmeldungen nach der Freischaltung. |
| **Nutzen für Wartende** | Indirekt (werden schneller angeschrieben). | Indirekt, ohne E-Mail-Rauschen. | Sehr hoch: kein aktives Nachsehen nötig. |
| **Risiko / Nebenwirkungen** | Gering – erst ab Grundauswahl, nicht blockierend. | Minimal – nur in der ohnehin versendeten Live-Mail, wenn ≥ 1 Match existiert. | E-Mail-Flut bei vielen Gesuchen, Cooldown/Opt-out-Logik nötig. |
| **Datenschutz & D1-Aufwand** | 100 % unkritisch (`BoardPostPublic`), keine D1-Migration. | 100 % unkritisch (andere E-Mail, keine fremde Adresse), keine D1-Migration. | Kleine D1-Erweiterung für Cooldown/Opt-out sinnvoll. |
| **Status** | **✅ Umgesetzt (25.12.2026)** | **✅ Umgesetzt (25.12.2026)** | **Zurückgestellt / optional später** |

### 9.3 Gemeinsame Match-Logik (*Single Source of Truth*)
Alle Matching-Stufen nutzen dieselbe reine Hilfsfunktion in `src/lib/board.ts` (`findMatchingBoardPosts(draft, existingPosts, maxResults = 3)` – konsequent abgestimmt auf die Rollenlogik aus §5/`matchesBoardLandingIDance` und `normalizeBoardTicketKinds` / `normalizeBoardPairupPurposes`):

- **Harte Grundregeln:**
  - Selbes Event (`eventId`), nur `status === 'active'`.
  - Gegensätzliche Richtung (`offer` ↔ `seek`).
  - Kein Selbst-Match (gleiche E-Mail-Adresse serverseitig per `LOWER(email) != LOWER(?)` ausschließen).
- **`ticket` ↔ `ticket`:**
  - Mindestens eine Überschneidung in `ticketKind` (berücksichtigt Multi-Select bei `seek` vs. Einzelauswahl bei `offer`).
  - Kompatible `role` (`leader`, `follower`, `any` passt zu beiden Rollen).
  - **Preis / Budget bewusst ausgeklammert *(Entscheidung 25.12.2026)*:** Der Preis wird beim Matching erstmal **gar nicht** berücksichtigt – Preisverhandlungen klären die Beteiligten direkt untereinander.
- **`pairup` ↔ `pairup`:**
  - Mindestens ein gemeinsamer Zweck in `pairupPurposes` (`registration`, `strictly`, `hangout` – bewusst **„Hangout“** statt „Social“, da „Social“ im WCS-Kontext oft synonym für Tanzparty steht).
  - Komplementäre Zielrolle (`draft.role === post.role`, oder eine Seite ist `any`; da `seek + leader` einen Leader sucht und `offer + leader` sich als Leader anbietet).
  - **WSDC-Level (`evaluatePairupLevelMatch`, *entschieden & umgesetzt am 25.12.2026*):**
    - **Harter Ausschluss nur bei reinem `strictly`-Match** (wenn `strictly` der *einzige* gemeinsame Zweck ist). Für `registration` (Event-Registrierung) und `hangout` ist das WSDC-Level unerheblich – dort bleibt es nur ein weiches Ranking-Kriterium.
    - **`offer = Newcomer` & `seek = Novice`:** Erlaubt (`'newcomer_in_novice'`), aber **niederpriorisiert** (mit dezentem Badge `Newcomer → Novice`), weil Newcomer in Novice starten dürfen.
    - **Umgekehrt (`offer = Novice` & `seek = Newcomer`):** **Kein Match** (`'incompatible'`) – wer bereits einen Novice-Punkt hat, darf nicht mehr in Newcomer starten.
    - **Ab `Novice` aufwärts:** Nur **exakte Übereinstimmung** (`Novice ↔ Novice`, `Intermediate ↔ Intermediate`, `Advanced ↔ Advanced`, `All Star ↔ All Star`, `Champion ↔ Champion`).
    - **`Keine Angabe` (`""`):** Kein harter Ausschluss (`'unspecified'`), aber im Ranking hinter exakten Matches.
- **Sortierung & Limit:** Zuerst nach meisten Überschneidungen (`overlapCount`), danach Level-Match-Rang (`exact` → `newcomer_in_novice` → `unspecified` → `incompatible` bei Nicht-`strictly`), danach Level-Abstand (`pairup`), danach FIFO (`createdAt ASC`). Hart auf **höchstens 3 Treffer** (`BOARD_LIVE_MATCH_MAX_RESULTS = 3`) begrenzt.
- **Cross-Match (`pairup`/`registration` ↔ `ticket`/`offer`):** Fachlich gelegentlich interessant, im MVP aber bewusst **noch nicht** aktivieren, um Fehlalarme gering zu halten.

### 9.4 Verbindliche Leitplanken & Umsetzung

#### Stufe 1 – Live-Vorschläge beim Erstellen (`BoardPostModal.tsx` & `boardEmbed.ts`) *(✅ umgesetzt am 25.12.2026 – Variante A)*
- **Erst nach vollständiger Grundauswahl anzeigen (Progressive Disclosure) *(bestätigt, 25.12.2026)*:** Erst sobald Event, Kategorie (`ticket`/`pairup`), Richtung (`offer`/`seek`), Rolle sowie mind. 1 Ticket-Art (`ticket`) bzw. Zweck (`pairup`) gewählt sind.
- **Variante A – Einheitliches Kartenformat, max. 3 Treffer *(entschieden & umgesetzt, 25.12.2026)*:** Zeigt den **1 besten Treffer** vollständig (Alias, Badge inkl. `Newcomer → Novice` bei niederpriorisiertem Strictly-Match, kompletter Satz ohne Abschneiden, Meta-Zeile, Button *„Ansehen“* bzw. *„Schreiben“* direkt via `openMsg`). Bis zu **2 weitere Treffer** (also insgesamt **höchstens 3**) klappen im exakt identischen Kartenformat aus.
- **Still bei 0 Treffern *(entschieden & umgesetzt, 25.12.2026)*:** Keine „0 Treffer“-Box (0 % UI-Rauschen).
- **Zweisprachig (DE/EN):** Nutzt die bestehende Satzvorschau und das Marken-Icon `SPARKLE_ICON_SVG` (`src/lib/brandIcons.ts`).

#### Stufe 1b – Passende Treffer in der Freischaltungsmail (`functions/api/board-action.ts` & `buildBoardManageEmail`) *(✅ umgesetzt am 25.12.2026)*
- Enthält oben den **vollständigen freigeschalteten Eintrag** (Satzvorschau `formatBoardPostSummary` + strukturierte Detailfelder über `buildBoardPostEmailDetails`, *Single Source of Truth* zusammen mit der Double-Opt-In-Mail).
- Beim erstmaligen Übergang **`pending → active`** (`action === 'confirm'`) sucht das Backend andere aktive Einträge desselben Events (`id != ? AND LOWER(email) != LOWER(?)`) über `findMatchingBoardPosts` (max. 3 Treffer, ohne Preis-Filter, inkl. WSDC-Strictly-Regel).
- Gibt es mind. 1 Treffer, erscheinen die strukturierten Satzvorschauen (`formatBoardPostSummary`) **mit Match-Kriterien-Badges** (z. B. gemeinsame Zwecke `1/2 Zwecke`, `Newcomer → Novice`, exaktes Level bzw. gemeinsame Ticket-Arten – damit sofort klar ist, *warum* gematcht wurde) und **zweier Direktlinks pro Match** (*„Zum Eintrag“* → `#board-post=<id>` zum Springen & Hervorheben, *„Nachricht schreiben“* → `#board-reply=<id>` öffnet direkt das Nachrichten-Modal) plus Button zur Event-Pinnwand (`#board`) direkt in der bestehenden Bestätigungsmail (**DE/EN, Plain-Text + HTML**).
- Bei `0` Treffern entfällt der Match-Block vollständig. Keine Zusatz-Mail, keine D1-Migration, fehlertolerantes `try/catch`.

#### Stufe 2 – Separate Match-Alert-Mail an bestehende Einträge *(zurückgestellt am 25.12.2026)*
- Vorerst **nicht nötig**, da Stufe 1 + Stufe 1b bereits den Großteil abfangen. Falls später doch gewünscht, gelten die bereits abgestimmten Leitplanken: Trigger erst nach DOI (`pending → active`), kein Preis-Filter, 1-Klick-Opt-out/Erledigt, keine fremden E-Mail-Adressen, und Schutz vor „Ansturm“-Effekt (z. B. Sofort-Cap 3–5).

### 9.5 Umsetzungsstand
1. **Schritt 1 *(✅ umgesetzt am 25.12.2026)*:** Gemeinsame Matching-Funktion `findMatchingBoardPosts` (`BOARD_LIVE_MATCH_MAX_RESULTS = 3`) + `evaluatePairupLevelMatch` + Unit-Tests in `src/lib/board.ts` / `src/lib/board.test.ts`.
2. **Schritt 2 *(✅ umgesetzt am 25.12.2026)*:** **Stufe 1** (Variante A, einheitliches Kartenformat, max. 3 Treffer, still bei 0 Treffern, inkl. `Newcomer → Novice`-Badge) in `BoardPostModal.tsx` (über `BoardLandingPage.tsx`) und `boardEmbed.ts` (DE & EN).
3. **Schritt 3 *(✅ umgesetzt am 25.12.2026)*:** **Stufe 1b** – passende Treffer (max. 3) direkt in `buildBoardManageEmail` (DE/EN, Text + HTML) beim Freischalten (`action === 'confirm'`).
4. **Schritt 4 *(zurückgestellt)*:** Separate Match-Alert-Mail an bestehende Einträge (Stufe 2) nur bei realem Bedarf nachziehen.

### 9.6 Entscheidungs- & Diskussionsprotokoll
- **25.12.2026 (Rolf):**
  - *Bestätigt & umgesetzt:* Stufe 1 als **Variante A** (1 bester Treffer direkt + Aufklapper, **einheitliches Kartenformat** ohne Abschneiden, **höchstens 3 Treffer**, still bei 0 Treffern, erst nach vollständiger Grundauswahl, ruhig & nicht blockierend).
  - *Entschieden:* **Preis/Budget wird beim Matching komplett ausgeklammert** (klären die Beteiligten untereinander).
  - *Entschieden & umgesetzt:* **Stufe 2 (separate Match-Alert-Mails an bestehende Einträge) bewusst zurückgestellt**, da Stufe 1 den Großteil abfängt. Für den unwahrscheinlichen Parallel-Fall werden stattdessen passende Gegenstücke (max. 3) **direkt in der Freischaltungs-/Bestätigungsmail** (`buildBoardManageEmail`) aufgeführt.
  - *Entschieden & umgesetzt:* **WSDC-Level-Matching nur bei reinem `strictly`-Match hart filtern** (`Newcomer` darf als `offer` in `seek = Novice` starten, aber niederpriorisiert; umgekehrt gesperrt; ab `Novice` nur exakte Übereinstimmung). Für `registration` und **`hangout`** (nicht „Social“!) bleibt das Level unerheblich.

