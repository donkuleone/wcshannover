# Pinnwand – Fachkonzept, WCS-Kontext & UX-Entscheidungen

Lebendes Dokument für die fachlichen Hintergründe, Benutzerperspektiven und Produktentscheidungen rund um die einheitliche Pinnwand (**„Warteliste & Tickets“ / „Waitlist & Tickets“**) auf `sugarpush.dance`.

> Stand: **24.12.2026** (Commit-Serie bis `5dd2708`).  
> Ergänzend: [`docs/fun-facts.md`](./fun-facts.md) · [`docs/backlog.md`](./backlog.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md)

---

## 1. Grundidee & Leitplanken

- **Heimat:** `sugarpush.dance` (Event-Detailseiten + Landingpages `/swap-board/`, `/ticket-swap/`, `/partner-search/`, DE-Spiegel).
- **Kein Account nötig:** Login-freier Flow per Double-Opt-In-Mail und persönlichem Magic-Link (`#board-manage=<token>`).
- **Datenschutz-First:** Keine Freitextfelder in öffentlichen Posts, keine Foto-Uploads, keine öffentliche E-Mail-Adresse, keine externe Avatar- oder Tracker-Abhängigkeit.
- **Reines schwarzes Brett:** Zahlung und Namensübertrag werden direkt zwischen den Tänzer:innen bzw. mit dem Veranstalter geklärt (max. Originalpreis, keine Haftung).

---

## 2. Fachlicher Kontext: West Coast Swing

Die Pinnwand bildet reale Situationen aus dem WCS-Event-Alltag ab:

### 2.1 Die zwei Kategorien & vier Kombinationen
- **`Ticket` (`ticket`)** – *Angebot (`offer`)* oder *Gesuch (`seek`)* für ein Event-Ticket.
  - **Ticket-Arten:**
    - `couple_part`: **Couple-Ticket (1 Teil frei)** – eine Person eines Paares fällt aus oder sucht die zweite Hälfte.
    - `couple_both`: **Couple-Ticket (beide Plätze)** – komplettes Paar-Ticket wird abgegeben/gesucht (Rollenauswahl wird ausgeblendet, `role = 'any'`).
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
- **Deterministische Inline-SVG-Avatare:** Rund (`40×40 px`), 2-Buchstaben-Monogramm + 5 dezente WCS-Hintergrundmuster + 6 Farbpaletten + Kontext-Eck-Badge (Ticket, Stern für `Strictly`, Musiknote für `hangout`, Haken für `registration`). 100 % offline, XSS-sicher, ohne DB-Spalte.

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
- **Auffälligkeit auf Event-Seiten:** Die Floating-Pill (`.board-sticky-nudge`) erscheint auf Mobile und ab `640px` (iPad/Desktop) **mittig unten**, solange die Pinnwand nicht im Viewport ist.

---

## 4. Bekannte nächste Schritte / Ideen zum Weiterdenken

- Redaktionelles Review der 160 Satzvorlagen nach erstem Live-Feedback.
- Optionale Filterung auf Pinnwand-Landingpages nach `pairup_purposes` (z. B. *nur Strictly* / *nur Anmeldung*).
- Altlasten in D1 optional bereinigen: 3 alte ungenutzte Freitexte in `board_posts.note` auf `''` setzen sowie fehlende Preis-/Währungsangaben zweier alter Ticket-Einträge prüfen.
- Langfristige Prüfung: AES-GCM-Verschlüsselung der gespeicherten E-Mail-Adressen in D1 (siehe [`docs/backlog.md`](./backlog.md)).
