# Pinnwand – Manueller Live-Testplan

Praktische Checkliste für manuelle End-to-End-Tests der Pinnwand (**„Warteliste & Tickets“ / „Waitlist & Tickets“**) auf dem Live-System (`https://sugarpush.dance`). Fokus: Lebenszyklus von Einträgen, **Anfrage-Zähler (`message_count`)**, **Erledigt-Nudge ab der 3. Anfrage**, **E-Mail-Varianten (DE/EN, Plain-Text + HTML)**, **Datenschutz/Nicht-Veröffentlichung** und **Statistik-Erhalt beim Löschen**.

> Stand: **25.12.2026**  
> Ergänzend: [`docs/pinnwand-fachkonzept.md`](./pinnwand-fachkonzept.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md)

---

## 0. Voraussetzungen & Rate-Limit-Fallen vermeiden

### 0.1 Test-E-Mails (Alias-Trick)
Für den Test eines Eintrags mit mehreren Anfragen brauchst du **1 Ersteller:in** und **mindestens 4 unterschiedliche Absender:innen-Adressen**. Mit Gmail-Plus-Adressen landet alles im selben Postfach:
- Ersteller:in: `deinname+board-poster@gmail.com`
- Absender 1: `deinname+board-s1@gmail.com`
- Absender 2: `deinname+board-s2@gmail.com`
- Absender 3: `deinname+board-s3@gmail.com`
- Absender 4: `deinname+board-s4@gmail.com`

*(Optional für DE- & EN-Mail-Test: einen zweiten Test-Eintrag auf `/de/events/...` mit `deinname+board-poster-de@gmail.com` anlegen.)*

### 0.2 Aktive Standard-Rate-Limits (`functions/api/_boardRateLimit.ts`)
| Aktion | Default-Limit | Bedeutung beim Live-Test |
| :--- | :---: | :--- |
| Neuen Eintrag anlegen | `2 / E-Mail / Stunde` | Pro Test-E-Mail max. 2 Posts/Std. |
| Neuen Eintrag anlegen | `5 / IP / Tag` | Bei vielen Tests andere Adresse/Tag einplanen |
| Nachricht an **denselben** Eintrag | **`1 / Absender-E-Mail / Post / Tag`** | **Wichtig:** Für jede Anfrage eine **eigene** Absender-Adresse (`+s1` … `+s4`) nutzen, sonst kommt `429`! |
| Nachrichten an denselben Eintrag | `8 / Post / Tag` | Reicht problemlos für Testfälle 1–4 |
| Nachrichten gesamt | `10 / IP / Stunde` | DE + EN zusammen im Auge behalten (4 + 4 = 8) |

> **Vorab-Check:** Sicherstellen, dass Migration `db/migrations/026_board_message_count.sql` auf der produktiven D1-Datenbank ausgeführt wurde.

---

## 1. Testblock A – Eintrag anlegen & Double-Opt-In (Basis-Zustand herstellen)

- [ ] **A1 · Event & Sprache wählen:** Eine aktive Test-Event-Seite auf `sugarpush.dance` öffnen (EN: `/events/<slug>/#board` oder DE: `/de/events/<slug>/#board`).
- [ ] **A2 · Bewusste Pflichtauswahl prüfen:** Modal öffnen (`+ Eintrag` / `+ Post`). Weder `Ticket`/`Partner:in` noch `Angebot`/`Gesuch` sind vorausgewählt; `Rolle` bleibt bei `Ticket` immer sichtbar (auch bei `couple_both`).
- [ ] **A3 · Eintrag anlegen:** Mit `deinname+board-poster@gmail.com` einen `Ticket` + `Angebot` (oder `Gesuch`) Eintrag anlegen.
- [ ] **A4 · Bestätigungs-Mail prüfen:**
  - Mail in passender Sprache (DE/EN) kommt an.
  - Plain-Text **und** HTML sauber lesbar (kein gebrochenes Layout, keine rohen Platzhalter).
  - Bestätigungslink (`#board-confirm=...`) klicken.
- [ ] **A5 · Live-Sichtbarkeit & Magic-Link-Mail:**
  - Eintrag erscheint sofort hervorgehoben im Board.
  - Zweite Mail (*„Dein Pinnwand-Eintrag ist live“* / *„Your board post is live“*) kommt an und enthält die 3 Links (`Bearbeiten`, `Als vergeben / erledigt markieren`, `Endgültig löschen`).
  - **Notiere dir die `post.id`** (z. B. `bp_...` aus D1 oder DevTools → Network → `GET /api/board?eventId=...`).

---

## 2. Testblock B – Anfrage-Zähler (`message_count`) & Nicht-Zähl-Fälle

- [ ] **B1 · Nur Klick auf „Nachricht“ darf NICHT zählen:**
  - Auf der Karte auf **„Nachricht“ / „Send a message“** klicken, Formular öffnen, aber **ohne Absenden schließen**.
  - **Erwartung (D1):** `message_count` bleibt `0`, `last_message_at` bleibt `NULL`.
- [ ] **B2 · Validierungsfehler darf NICHT zählen:**
  - Modal öffnen, ungültige E-Mail oder leere Nachricht absenden → Fehlermeldung im UI (`400`).
  - **Erwartung (D1):** `message_count` bleibt `0`.
- [ ] **B3 · 1. Anfrage senden (`+s1`):**
  - Mit `deinname+board-s1@gmail.com` eine echte Nachricht absenden → Erfolgsmeldung.
  - **Erwartung Mail (Postfach Ersteller:in):**
    - Weiterleitungs-Mail kommt in der **Sprache des Eintrags** an (nicht der Sprache des Absenders!).
    - **Plain-Text & HTML:** **Kein** Hinweis *„Du hast schon … Anfragen erhalten“* / *„You've already received … inquiries“*.
    - Die 3 Verwalten-Buttons (`Als vergeben / erledigt markieren`, `Eintrag bearbeiten`, `Endgültig löschen`) sind sichtbar.
    - `Reply-To` zeigt auf `deinname+board-s1@gmail.com`.
  - **Erwartung (D1):** `message_count = 1`, `last_message_at` ist gesetzt (UTC ISO).
- [ ] **B4 · Doppelter Versand derselben Absender-E-Mail (`+s1`):**
  - Direkt noch einmal mit `deinname+board-s1@gmail.com` an denselben Eintrag senden.
  - **Erwartung:** `429` (Rate-Limit: 1 Nachricht pro Absender/Post/Tag), **keine** zweite Mail, `message_count` bleibt **`1`**.
- [ ] **B5 · 2. Anfrage senden (`+s2`):**
  - Mit `deinname+board-s2@gmail.com` senden.
  - **Erwartung Mail:** Weiterhin **kein** Erledigt-Nudge (weder in Plain-Text noch in HTML).
  - **Erwartung (D1):** `message_count = 2`.
- [ ] **B6 · 3. Anfrage senden (`+s3`) – Schwelle für Nudge:**
  - Mit `deinname+board-s3@gmail.com` senden.
  - **Erwartung Mail (Plain-Text & HTML):** Direkt **über** den Verwalten-Buttons erscheint der Hinweis:
    - **DE:** *„Du hast schon 3 Anfragen zu diesem Eintrag erhalten. Falls es geklappt hat oder du genug Antworten hast, markiere ihn gern mit einem Klick als erledigt – dann bekommst du keine weiteren Nachrichten mehr.“*
    - **EN:** *„You've already received 3 inquiries for this post. If it worked out or you have enough replies, feel free to mark it as done in one click so you won't receive further messages.“*
  - **Erwartung (D1):** `message_count = 3`, `last_message_at` wurde aktualisiert.
- [ ] **B7 · 4. Anfrage senden (`+s4`) – Zähler läuft weiter:**
  - Mit `deinname+board-s4@gmail.com` senden.
  - **Erwartung Mail:** Nudge zeigt **`4`** (*„schon 4 Anfragen“* / *„4 inquiries“*).
  - **Erwartung (D1):** `message_count = 4`.
- [ ] **B8 · HTML-Escaping im Mail-Body prüfen (optional, Quick-Check):**
  - In einer der Nachrichten z. B. `<b>Test</b> & <img src=x>` mitschicken.
  - **Erwartung:** Im HTML der E-Mail als reiner Text sichtbar, **nicht** fett formatiert oder als Bild interpretiert.

### Abkürzung (falls du nicht 4 echte Mails schicken willst)
In D1 kannst du den Zähler vor einer einzigen Test-Mail direkt auf `2` setzen, dann löst schon die nächste Mail die 3.-Anfrage-Schwelle aus:
```sql
UPDATE board_posts SET message_count = 2 WHERE id = 'bp_DEINE_TEST_ID';
```

---

## 3. Testblock C – Datenschutz & strikte Nicht-Veröffentlichung

- [ ] **C1 · Öffentliche Event-API prüfen:**
  - `https://sugarpush.dance/api/board?eventId=<eventId>` öffnen.
  - **Erwartung:** Im JSON des Test-Eintrags existieren **weder** `messageCount`/`message_count` **noch** `lastMessageAt`/`last_message_at` (auch keine `email` oder Token-Hashes).
- [ ] **C2 · Öffentliche All-Posts-API prüfen:**
  - `https://sugarpush.dance/api/board?all=1` öffnen.
  - **Erwartung:** Ebenfalls **kein** `messageCount`/`lastMessageAt`.
- [ ] **C3 · Karte im Browser prüfen (Event-Seite & `/swap-board/`):**
  - Seite neu laden (inkl. Hard-Reload).
  - **Erwartung:** Auf der Karte steht **keine** Anfragezahl (weder `0` noch `3` oder `4`).

---

## 4. Testblock D – Abschluss (`done` / `delete`) & Statistik-Erhalt

- [ ] **D1 · Vorher-Stand in D1 notieren:**
  ```sql
  SELECT id, event_id, board_type, direction, message_count, last_message_at
  FROM board_posts
  WHERE id = 'bp_DEINE_TEST_ID';

  SELECT * FROM board_stats_event WHERE event_id = 'DEINE_EVENT_ID';
  SELECT * FROM board_stats_monthly WHERE month = strftime('%Y-%m', 'now');
  ```
- [ ] **D2 · Per Klick aus der 3./4. Relay-Mail abschließen:**
  - In der Weiterleitungs-Mail auf **„Als vergeben / erledigt markieren“** klicken (`#board-manage=...&do=done`) und bestätigen.
- [ ] **D3 · Ergebnis im UI prüfen:**
  - Eintrag verschwindet sofort aus dem Board (auch nach Reload).
- [ ] **D4 · Ergebnis in D1 prüfen:**
  - `board_posts`: Test-Eintrag wurde per Hard Delete entfernt (`0` Zeilen).
  - `board_stats_event`: `post_count + 1`, `done_count + 1`, **`message_count + 4`** (entspricht dem Stand vor dem Löschen).
  - `board_stats_monthly` (mit `outcome = 'done'`): `post_count + 1`, **`message_count + 4`**.
- [ ] **D5 · Negativ-Check nach Abschluss:**
  - Eine weitere Anfrage an die alte `postId` (falls noch offen) darf nicht mehr zugestellt werden (`404 Post not found or no longer active`).

*(Optional für `delete` ohne Erfolgsmeldung: Zweiten Test-Eintrag über „Endgültig löschen“ entfernen → `done_count` steigt **nicht**, `message_count` wird in `board_stats_event` und `board_stats_monthly` mit `outcome = 'deleted'` dennoch sauber aufsummiert.)*

---

## 5. Testblock E – DE & EN Sprach-Matrix (Kurzcheck)

- [ ] **E1 · DE-Eintrag + EN-Absender:** Eintrag auf `/de/events/<slug>/` erstellen, Nachricht über `/events/<slug>/` absenden → Weiterleitungs-Mail inkl. Nudge (ab #3) kommt auf **Deutsch**.
- [ ] **E2 · EN-Eintrag + DE-Absender:** Eintrag auf `/events/<slug>/` erstellen, Nachricht über `/de/events/<slug>/` absenden → Weiterleitungs-Mail inkl. Nudge (ab #3) kommt auf **Englisch**.

---

## 6. Nützliche D1-Abfragen (Copy & Paste)

```sql
-- Aktive Test-Einträge & aktuellen Zähler prüfen
SELECT id, event_id, board_type, direction, locale, message_count, last_message_at, created_at
FROM board_posts
WHERE email_normalized LIKE '%+board-%'
ORDER BY created_at DESC;

-- Zähler nach dem Hard Delete in der Monats-/Event-Statistik prüfen
SELECT month, board_type, direction, outcome, post_count, report_count, message_count
FROM board_stats_monthly
ORDER BY month DESC
LIMIT 20;

SELECT event_id, board_type, direction, post_count, done_count, report_count, message_count
FROM board_stats_event
WHERE event_id = 'DEINE_EVENT_ID';
```

*(Hinweis: Wenn du reine Test-Läufe anschließend auch aus den anonymen Statistik-Tabellen entfernen willst, `board_stats_event` / `board_stats_monthly` nur gezielt korrigieren – nicht die gesamte Tabelle leeren.)*
