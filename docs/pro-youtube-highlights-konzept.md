# Design Doc: Automatisierte YouTube-Video-Highlights im Pro-Radar (`sugarpush.dance`)

> **Status:** Konzept / Living Doc (Entscheidungen `YT-E1` bis `YT-E6`)  
> **Stand:** 30.12.2026  
> **Scope:** Kuratierte YouTube-Highlights (`videoHighlights`) auf Pro-Detailseiten (`https://sugarpush.dance/pros/<slug>/`, DE/EN/FR/PL)  
> **Verwandte Dokumente:** [`docs/backlog.md`](./backlog.md) · [`docs/betriebskonzept.md`](./betriebskonzept.md) · [`docs/wsdc-points-konzept.md`](./wsdc-points-konzept.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md) · [`GEMINI.md`](../GEMINI.md) · [`prompts/update_pro_profiles.txt`](../prompts/update_pro_profiles.txt)

---

## 1. Ziel, Ausgangslage & Ist-Analyse (Stand 30.12.2026)

Auf jeder kuratierten Pro-Detailseite (`/pros/<slug>/`, DE/EN/FR/PL) sollen **1–2 qualitativ hochwertige, einbettbare Tanzvideos** (`1× recent` + `1× classic`) sichtbar sein, damit Tänzer:innen in wenigen Sekunden Stil, Musikalität und Unterrichtsniveau einschätzen können — **ohne Cookie-Banner**, **ohne Frontend-API-Key** und dauerhaft im **0-€-Free-Tier**.

Die bestehende 2-Klick-Karte (`ProVideoHighlightCard` in [`src/pages/ProsPage.tsx`](../src/pages/ProsPage.tsx)) und die D1-Spalte `pro_profiles.video_highlights` ([`db/migrations/031_pro_video_highlights.sql`](../db/migrations/031_pro_video_highlights.sql)) sind bereits produktiv.

### Reale Kennzahlen aus `public/data/pro-profiles.json` (30.12.2026)

| Kennzahl | Ist-Wert |
| :--- | ---: |
| Kuratierte Profile gesamt | **254** |
| Profile **mit** mindestens 1 Video | **211** |
| Profile **ohne** Video | **43** *(davon **30** bereits mit fertiger Bio)* |
| Profile mit genau 1 Video | **135** |
| Profile mit 2 Videos (`recent` + `classic`) | **76** |
| Videos gesamt (`videoHighlights`) | **287** *(`201× recent`, `86× classic`, `0` Shorts-URLs, `0` fehlende Jahre/Kinds)* |

### Jahresverteilung der bestehenden Videos

* **`recent` (201):** `2026` (118) · `2025` (56) · `2024` (18) · `2023` (8) · `2022` (1)
* **`classic` (86):** `2026` (28) · `2025` (23) · `2024` (8) · `2023` (6) · `2022` (7) · `2021` (1) · `2020` (4) · `2019` (3) · `2018` (3) · `2013` (1) · `2012` (1) · `2005` (1)

### Konkrete Defizite ohne YouTube Data API (`prompts/update_pro_profiles.txt` + `oembed`)

1. **`oembed` liefert keine Qualitäts- oder Einbettungsdaten:** `https://www.youtube.com/oembed` prüft lediglich HTTP `200` und Titel/Autor — weder `viewCount`, `likeCount`, `publishedAt`, `duration`, `definition` noch `status.embeddable` stehen zur Verfügung.
2. **Verwischte `classic`- und `recent`-Einordnung:** **51 von 86 `classic`-Videos (59 %)** stammen aus **2025/2026** (oft schlicht der zweite gefundene Link statt eines echten All-Time-Highlights), und **9 `recent`-Videos** stammen noch aus **2022/2023**.
3. **Stumme Einbettungsfehler:** Videos mit deaktiviertem Embedding fallen erst auf, wenn Nutzer:innen in `ProVideoHighlightCard` auf *„Video laden (YouTube)“* klicken und der Player eine Fehlermeldung zeigt.
4. **Hoher manueller Aufwand:** 135 Profile stehen noch bei nur 1 Video, 30 Profile mit fertiger Bio haben gar kein Video.

---

## 2. Technische Architektur, Free-Tier-Budget, Datenschutz & D1-Bilanz

### YouTube Data API v3 (0 € Free Tier = 10.000 Quota-Units/Tag, hart gedeckelt)

Alle Abrufe laufen **ausschließlich serverseitig bzw. offline** in einem Node-Skript (`scripts/fetch-pro-youtube-highlights.mjs`, optional via GitHub Action `.github/workflows/sync-pro-videos.yml`):

1. **Kandidaten-Suche:**
   ```text
   GET https://www.googleapis.com/youtube/v3/search
       ?part=snippet&type=video&videoEmbeddable=true&maxResults=25&order=relevance&q=<query>
   ```
   * Kosten: **100 Quota-Units** pro Aufruf.
2. **Metadaten- & Qualitätsprüfung (Batch):**
   ```text
   GET https://www.googleapis.com/youtube/v3/videos
       ?part=snippet,contentDetails,statistics,status&id=<id1,id2,...,id50>
   ```
   * Kosten: **1 Quota-Unit** pro Aufruf für **bis zu 50 Video-IDs**.
3. **Authentifizierung (verbindlich):**
   * Immer über den HTTP-Header **`X-Goog-Api-Key: $YOUTUBE_API_KEY`** senden — **niemals** als `?key=...`-Query-Parameter in URLs (verhindert Secret-Leaks in Fehlerlogs und Proxy-Traces).
   * **Kein** `Authorization: Bearer`, da YouTube API-Keys nicht als OAuth-Bearer-Tokens akzeptiert werden.

### Quota-Rechnung (0 € Free Tier)

| Anwendungsfall | API-Calls | Quota-Units | Anteil am Tageslimit (10.000) |
| :--- | :--- | ---: | ---: |
| **Voll-Audit aller 287 Bestands-Videos** | 6× `videos.list` | **6 Units** | **0,06 %** |
| **Discovery pro Pro (adaptiv)** | 1. Call `search.list` (`order=relevance`, `maxResults=25`) + 1× `videos.list`; 2. `search.list` (`publishedAfter` oder `order=viewCount`) **nur**, wenn ein Slot leer/schwach bleibt | **Ø ~130–160 Units** | ~1,3–1,6 % |
| **Erst-Backfill (~250 Pros)** | Etappenweise (`--limit=40`, 4–6 Tages-/Manuell-Läufe) | ~5.200–6.400 Units/Lauf | ~52–64 % (mit Sicherheits-Puffer) |
| **Laufender Wochenbetrieb** | Rotation (z. B. 40 Pros/Woche + komplettes 6-Unit-Bestands-Audit) | **~5.000–6.500 Units/Woche** | **0 €**, bequem im Free Tier |

### Datenschutz, Cookie-Banner & Multi-Brand

* **Kein Cookie-Banner nötig:** Solange `YOUTUBE_API_KEY` ausschließlich offline / in GitHub Actions läuft und im Browser weiterhin nur unsere lokale 2-Klick-Vorschaukachel (`youtube-nocookie.com` erst nach Klick) gerendert wird, fließt beim Seitenaufruf kein Traffic an Google/YouTube.
* **Cloudflare Pages bleibt API-Key-frei:** `YOUTUBE_API_KEY` wird ausdrücklich **nicht** in Cloudflare Pages oder Pages Functions hinterlegt.

### D1-Query-Sparsamkeit & Free-Tier-Bilanz (`GEMINI.md`)

* **Öffentlicher Traffic:** **0 D1-Reads/Tag**, **0 Workers/Functions-Requests/Tag**.
* **Cloudflare Pages:** **0 zusätzliche Dateien** (nutzt bestehendes Feld `videoHighlights` in `public/data/pro-profiles.json`).
* **Wöchentlicher Sync:** 1× `SELECT` auf `pro_profiles` (~260 `rows_read`) + `batch`-`UPDATE` ausschließlich für echte Deltas (~5–40 `rows_written`/Woche).

---

## 3. Auswahl-, Filter- & Scoring-Kriterien

### 3.1 Harte Ausschlusskriterien (Gate-Filter)

Ein Kandidat wird **sofort verworfen**, wenn eine dieser Bedingungen verletzt ist:

1. **Verfügbarkeit & Einbettbarkeit:** `status.privacyStatus === 'public'`, `status.uploadStatus === 'processed'` und `status.embeddable === true`.
2. **Videolänge (`contentDetails.duration`):**
   * **`< 75 s` ausschließen** (filtert zuverlässig Shorts, 15-s-Teaser und Reels).
   * **`> 600 s` (10 Min.) ausschließen** (filtert 45-Min.-Komplettfinals, Podcasts, Interviews und lange Klassenmitschnitte).
   * **Sweet Spot:** **90–360 s (1:30–6:00 Min.)** — ideal für Pro-Show, Routine, Strictly- oder J&J-Runde.
3. **Namens- & WCS-Kontext-Prüfung:**
   * ASCII-Faltung analog [`src/lib/wsdcPoints.ts`](../src/lib/wsdcPoints.ts) + Aliase aus `PRO_ALIAS_DISPLAY_NAMES` ([`src/lib/pros.ts`](../src/lib/pros.ts)).
   * **Voller Vor- und Nachname** im Videotitel (bevorzugt) oder eindeutig in Titel + Beschreibung.
   * Mindestens **1 WCS-Kontextsignal** (`West Coast Swing`, `WCS`, `Jack & Jill`, `J&J`, `Strictly`, `ProShow`, `Invitational`, `WSDC` oder bekannte Eventnamen).
4. **Negativ-Filter (Titel):**
   * **Harte Ausschlüsse:** `interview`, `podcast`, `livestream`, `live stream`, `awards`, `award ceremony`, `audio only`, `reaction`, `promo`, `trailer`, `#shorts`.
   * **Starke Abwertung (nur Fallback):** `recap`, `workshop recap`, `tutorial`, `lesson`, `drill`.
5. **Auflösung (`contentDetails.definition === 'hd'`):**
   * Bei **`recent`** stark bevorzugt (SD-Handyaufnahmen klar nach hinten).
   * Bei älteren **`classic`-Videos** (vor ca. `2014`) milder gewichtet, damit legendäre ältere Routines nicht verloren gehen.

### 3.2 Scoring-Formel (`recent` vs. `classic`) & Diversität

1. **Engagement-Basis (mit Fallback bei ausgeblendeten Likes):**
   * Standard (wenn `statistics.likeCount` vorhanden):
     ```text
     engagement = 0.60 * log10(likes + 1) + 0.40 * log10(views + 1) + ratioBonus
     ```
     mit gedeckeltem Like-zu-View-Ratio-Bonus ab `views >= 300` (belohnt echte Qualitäts-Clips gegenüber reinen Klick-Zufällen).
   * **Fallback** (wenn ein Kanal `likeCount` ausblendet, `likeCount === undefined`): saubere Bewertung ausschließlich über `log10(views + 1)` ohne Null-Strafe.
2. **Format-Multiplikator:**
   * **Boost:** `Invitational`, `Champion`, `All-Star`, `ProShow`, `Classic`, `Showcase`, `Cabaret`, `Routine`, `Strictly`, `Jack & Jill` / `J&J`, `Finals`, `1st Place`.
   * **Malus:** `Recap`, `Workshop`, `Tutorial`, `Lesson`, `Drill`.
3. **Optionaler Vertrauenskanal-Bonus:**
   * Leichter Bonus (kein harter Ausschluss anderer Kanäle) für etablierte WCS-Event- und Video-Kanäle mit verlässlich sauberem Audio und ruhiger Kameraführung — z. B. *Budafest*, *French Open WCS*, *US Open Swing Dance Championships*, *German Open WCS*, *Bavarian Open*, *Swingtacular*, *West Coast Swing Videos*, *WCS Hungary*, *Global WCS*.
4. **Slot-Logik:**
   * **Slot 1 (`kind: "recent"`):** Veröffentlichungsdatum innerhalb der **letzten 24 Monate** (bevorzugt 12–18 Monate) mit Frische-/Velocity-Gewichtung (Likes/Views relativ zum Alter), damit ganz neue Spitzenauftritte fair gegen 2 Jahre alte Videos abschneiden.
   * **Slot 2 (`kind: "classic"`):** **All-Time-Top-Treffer**, bevorzugt **älter als 18–24 Monate** (oder mindestens `≥ 2×` stärkere All-Time-Traktion als Slot 1), damit *Klassiker* wirklich einen ikonischen Auftritt zeigt.
5. **Diversität & Anti-Duplikat zwischen beiden Slots:**
   * Nie dieselbe `videoId`.
   * Nie dieselbe **Event + Jahr**-Kombination (verhindert zwei verschiedene Handy-Perspektiven derselben Show, z. B. *Budafest 2026*).
   * **Format-Kontrast-Bonus:** Ist Slot 1 eine choreografierte **ProShow / Routine** mit festem Partner, erhält ein improvisiertes **Jack & Jill / Invitational / Strictly** (anderer Partner, echtes Social-Feeling) für Slot 2 einen Bonus — und umgekehrt.

### 3.3 Schutzregeln & Anti-Churn

* **Server-/Redaktionsschutz:** Tombstones (`removed = 1`), `is_manual = 1` und gesperrte Felder (`locked_fields` enthält `videoHighlights`) werden niemals überschrieben.
* **Kuratierungsschwelle (`WSDC-E7`):** Automatische Video-Suche läuft analog `prompts/update_pro_profiles.txt` nur für Pros mit WSDC-/Pro-Event-Staff-Status oder verifizierter WSDC-Division **`≥ Advanced`**.
* **Audit-Warnung bei gesperrten Defekten:** Ist ein manuell gepflegtes oder gesperrtes Video privat/gelöscht oder `embeddable === false`, schreibt der Audit-Report eine deutliche Warnung (ohne automatisches Überschreiben).
* **Anti-Churn-Hysterese:** Ein gesundes Bestands-Video wird nur ersetzt, wenn:
  1. der Slot leer oder defekt (tot / nicht einbettbar) ist,
  2. ein `recent`-Video älter als **24 Monate** geworden ist, oder
  3. ein neuer Kandidat den bisherigen Score um mindestens **+25 %** übertrifft.

---

## 4. Entscheidungs- & Diskussionsprotokoll (`YT-E1`–`YT-E6`)

| ID | Thema | Status | Empfehlung / Offene Optionen |
| :--- | :--- | :--- | :--- |
| **`YT-E1`** | **Scope & Berechtigung** | 🟡 Offen | **Empfehlung:** Analog `WSDC-E7` nur für Pros mit WSDC-/Pro-Event-Staff-Status oder verifizierter WSDC-Division `≥ Advanced` (keine Video-Suche für lokale Coaches unterhalb `Advanced` / unaufgelöste Nur-Vornamen). |
| **`YT-E2`** | **Anzeige zusätzlicher Metadaten in `ProVideoHighlightCard`** | 🟡 Offen | Option A: schlicht belassen (`Neu · 2026`). Option B (**Empfehlung prüfen**): statische **Videolänge** dezent ergänzen (`Neu · 2026 · 3:24`), da sie im Gegensatz zu Likes/Views nicht veraltet. Likes/Views bewusst **nicht** im Frontend anzeigen. |
| **`YT-E3`** | **Such-Strategie pro Pro** | 🟡 Offen | **Empfehlung:** Adaptiv **1–2 `search.list`-Calls** (1. Call `order=relevance`, 2. Call `publishedAfter` oder `order=viewCount` nur bei leerem/schwachem Slot) → ~130–160 Units/Pro statt pauschal 200 Units. |
| **`YT-E4`** | **Umgang mit den 287 Bestands-Videos** | 🟡 Offen | **Empfehlung:** Erst **6-Unit-Voll-Audit** (`--audit-only`) gegen `embeddable`, Verfügbarkeit, Laufzeit und echte Likes/Views; danach Ersetzungen nur bei Defekt, `recent > 24 Monate` oder Score **≥ +25 %** (Anti-Churn). |
| **`YT-E5`** | **Betrieb & Arbeitsteilung mit `prompts/update_pro_profiles.txt`** | 🟡 Offen | **Empfehlung:** Eigene wöchentliche GitHub Action `.github/workflows/sync-pro-videos.yml` (analog `sync-wsdc-points.yml`); `prompts/update_pro_profiles.txt` kümmert sich künftig nur noch um Texte, `teachingFocus`, `communityVoices` und `sources` (bzw. Fallback, falls kein Key gesetzt ist). |
| **`YT-E6`** | **D1-Spalte `videos_synced_at` & Run-Log-Source** | 🟡 Offen | **Empfehlung:** Optionale Migration `db/migrations/035_pro_videos_synced_at.sql` (`videos_synced_at TEXT NOT NULL DEFAULT ''`) für deterministische Rotation der ältesten Profile + eigene Run-Log-Quelle `source = pro_videos` (`EXPECTED_RUN_INTERVAL_HOURS`). |

---

## 5. Infrastruktur & Secret-Verwaltung (`YOUTUBE_API_KEY`)

**Wichtige Sicherheitsregel:** Niemals einen echten API-Key ins Git-Repository, in dieses Dokument oder in den Chat kopieren.

| Ort | Erforderlich? | Variablenname / Typ | Einrichtung & Hinweis |
| :--- | :--- | :--- | :--- |
| **Google Cloud Console** | **Ja (einmalig)** | API-Key für **YouTube Data API v3** | Projekt in https://console.cloud.google.com/ öffnen → *APIs & Services → Library* → **YouTube Data API v3** aktivieren → *Credentials → Create Credentials → API key* → **API restrictions streng auf `YouTube Data API v3` beschränken** (*Application restrictions* auf `None`, da GitHub Actions & Antigravity wechselnde IPs nutzen). 0 € Free Tier, kein Billing nötig. |
| **GitHub Actions Secrets** | **Ja (für Produktion)** | Secret `YOUTUBE_API_KEY` | Repo `donkuleone/wcshannover` → *Settings → Secrets and variables → Actions → New repository secret* (oder `gh secret set YOUTUBE_API_KEY --repo donkuleone/wcshannover`). |
| **Antigravity (Dry-Runs)** | Optional (für Tests im Chat) | `raw_secret` `YOUTUBE_API_KEY` | Über die sichere Antigravity-Credential-Karte speichern. Bewusst `raw_secret` (analog `GEMINI_TTS_RAW_KEY`), da die YouTube Data API v3 `X-Goog-Api-Key` statt `Authorization: Bearer` erwartet. |
| **Cloudflare Pages** | **Nein (bewusst weglassen!)** | — | Frontend & Pages Functions bleiben 100 % API-Key-frei und ohne Cookie-Banner. |
| **Lokal (Entwicklung)** | Optional | `.env.local` (in `.gitignore`) | Nur für lokale `--audit-only`-/Dry-Run-Tests; niemals committen. |

---

## 6. Umsetzungs-Roadmap (Phasen 1–3)

1. **Phase 1 – Reine Logik, Audit & Dry-Run-Review:**
   * `src/lib/proYoutube.ts` (ISO-8601-Dauer-Parser, ASCII-Namensabgleich, WCS-/Negativ-Filter, Scoring-Formel, Anti-Duplikat-/Kontrast-Logik, Anti-Churn-Vergleich) + Unit-Tests (`src/lib/proYoutube.test.ts`).
   * `scripts/fetch-pro-youtube-highlights.mjs` mit `--audit-only`, `--dry-run` (Standard), `--slug=<slug>` und `--limit=<n>`.
   * Gemeinsamer Review des Dry-Run-Reports an **15–20 bekannten Pros** (inkl. 6-Unit-Bestands-Audit), um Schwellwerte und Gewichte feinzujustieren, bevor irgendetwas in D1 geschrieben wird.
2. **Phase 2 – D1-Sync & Wochenbetrieb:**
   * Optional nach `YT-E6`: Migration `db/migrations/035_pro_videos_synced_at.sql`.
   * `--apply`-Modus gegen D1 inkl. Schutzregeln (`is_manual`, `locked_fields`, `removed = 1`) und Run-Log (`source = pro_videos`).
   * `.github/workflows/sync-pro-videos.yml` (analog `sync-wsdc-points.yml`, inkl. graceful skip falls `YOUTUBE_API_KEY` nicht gesetzt ist) + Update von `prompts/update_pro_profiles.txt`, `src/lib/runAnalytics.ts` und `docs/automations.md`.
3. **Phase 3 – Optionales UI-Feintuning:**
   * Gemäß `YT-E2` ggf. dezente Laufzeit-Anzeige (`Neu · 2026 · 3:24`) in `ProVideoHighlightCard` + `duration`-Feld in `ProVideoHighlight` (`src/lib/pros.ts`, `src/lib/proProfiles.ts`).
   * Optional: Warn-Badge im Admin-Tab `?tab=pros` für gesperrte/manuelle Videos, die im Audit als tot oder nicht einbettbar auffallen.

### Verifikations-Checkliste (für jeden Umsetzungs-PR)

* `npm run test:all` (Vitest + Build + Playwright) für beide Brands grün.
* `scripts/check-seo-integrity.mjs` grün.
* Datenschutz-Check in Playwright: **0 Requests** an `youtube.com` / `youtube-nocookie.com` / `googleapis.com` vor dem Klick auf `ProVideoHighlightCard`.
* D1-Bilanz prüfen: 0 öffentliche Live-Reads, nur Delta-Writes beim Sync.
* `YOUTUBE_API_KEY` ausschließlich per Header `X-Goog-Api-Key` (kein `?key=` in URLs, kein Secret in Logs/Commits).
* Doku-Sync in diesem Design Doc, `docs/backlog.md`, `docs/betriebskonzept.md`, `docs/automations.md` und `GEMINI.md` im selben Commit.
