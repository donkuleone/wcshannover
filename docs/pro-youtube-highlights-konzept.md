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

| ID | Thema | Status | Festlegung |
| :--- | :--- | :--- | :--- |
| **`YT-E1`** | **Scope & Berechtigung** | ✅ Entschieden (30.12.2026) | Analog `WSDC-E7`: nur Pros mit vollständigen Namen (≥ 2 Wörter) und WSDC-/Pro-Event-Staff-Status oder verifizierter WSDC-Division `≥ Advanced` (keine Video-Suche für lokale Coaches unterhalb `Advanced` / unaufgelöste Nur-Vornamen). |
| **`YT-E2`** | **Anzeige zusätzlicher Metadaten in `ProVideoHighlightCard`** | ✅ Entschieden (30.12.2026) | **Art, Jahr und statische Videolänge** anzeigen (z. B. `Neu · 2026 · 3:24`), aber bewusst **keine Likes/Views** im Frontend (veralten zwischen Syncs). Typ & Validierung (`duration?: string`) seit Phase 1 vorhanden; UI-Ausgabe folgt in Phase 2/3. |
| **`YT-E3`** | **Such-Strategie pro Pro** | ✅ Entschieden (30.12.2026) | Adaptiv **1–2 `search.list`-Calls**: erst 1× Relevanz (`maxResults=25`), 2. gezielte Suche (`publishedAfter` für `recent` bzw. `order=viewCount` für `classic`) nur bei leerem/schwachem Slot (~126–160 Units/Pro im Live-Test). |
| **`YT-E4`** | **Umgang mit den 287 Bestands-Videos** | ✅ Entschieden (30.12.2026) | Erst **Voll-Audit** (`--audit-only`, real **5 Units** für 222 eindeutige IDs). Beim **Erst-Rollout** alle berechtigten Profile nach neuer Scoring-Formel **frisch auswählen** (außer `is_manual = 1` oder `'videoHighlights'` in `locked_fields`). Im späteren wöchentlichen Dauerbetrieb (sobald `videos_synced_at` gesetzt ist) schützt die **Anti-Churn-Hysterese** (`≥ +25 %`, `recent > 24 Monate` oder defekt). |
| **`YT-E5`** | **Betrieb & Arbeitsteilung mit `prompts/update_pro_profiles.txt`** | ✅ Entschieden (30.12.2026) | Eigene wöchentliche GitHub Action `.github/workflows/sync-pro-videos.yml` (analog `sync-wsdc-points.yml`); `prompts/update_pro_profiles.txt` konzentriert sich künftig auf Bios/Texte/`teachingFocus`/`communityVoices`/`sources`. |
| **`YT-E6`** | **D1-Spalte `videos_synced_at` & Run-Log-Source** | ✅ Entschieden (30.12.2026) | Kleine Migration `db/migrations/035_pro_videos_synced_at.sql` (`videos_synced_at TEXT NOT NULL DEFAULT ''`) für deterministische Rotation der ältesten Profile + eigene Run-Log-Quelle `source = pro_videos` (`EXPECTED_RUN_INTERVAL_HOURS`). |

---

## 5. Infrastruktur & Secret-Verwaltung (`YOUTUBE_API_KEY`)

**Wichtige Sicherheitsregel:** Niemals einen echten API-Key ins Git-Repository, in dieses Dokument oder in den Chat kopieren.

| Ort | Erforderlich? | Variablenname / Typ | Einrichtung & Hinweis |
| :--- | :--- | :--- | :--- |
| **Google Cloud Console** | **Ja (einmalig)** | API-Key für **YouTube Data API v3** | Projekt in https://console.cloud.google.com/ öffnen → *APIs & Services → Library* → **YouTube Data API v3** aktivieren → *Credentials → Create Credentials → API key* → **API restrictions streng auf `YouTube Data API v3` beschränken** (*Application restrictions* auf `None`, da GitHub Actions & Antigravity wechselnde IPs nutzen). 0 € Free Tier, kein Billing nötig. **✅ Eingerichtet (30.12.2026).** |
| **GitHub Actions Secrets** | **Ja (für Produktion)** | Secret `YOUTUBE_API_KEY` | Repo `donkuleone/wcshannover` → *Settings → Secrets and variables → Actions → New repository secret* (oder `gh secret set YOUTUBE_API_KEY --repo donkuleone/wcshannover`). **✅ Hinterlegt (30.12.2026).** |
| **Antigravity (Dry-Runs)** | Optional (für Tests im Chat) | `raw_secret` `YOUTUBE_API_KEY` | Über die sichere Antigravity-Credential-Karte speichern. Bewusst `raw_secret` (analog `GEMINI_TTS_RAW_KEY`), da die YouTube Data API v3 `X-Goog-Api-Key` statt `Authorization: Bearer` erwartet. **✅ Hinterlegt (30.12.2026).** |
| **Cloudflare Pages** | **Nein (bewusst weglassen!)** | — | Frontend & Pages Functions bleiben 100 % API-Key-frei und ohne Cookie-Banner. |
| **Lokal (Entwicklung)** | Optional | `.env.local` (in `.gitignore`) | Nur für lokale `--audit-only`-/Dry-Run-Tests; niemals committen. |

---

## 6. Umsetzungs-Roadmap (Phasen 1–3)

1. **Phase 1 – Reine Logik, Audit & Dry-Run-Review *(✅ Umgesetzt am 30.12.2026)*:**
   * `ProVideoHighlight.duration?: string` (`src/lib/pros.ts`, Format-Validierung `/^\d{1,2}:\d{2}(?::\d{2})?$/` in `src/lib/proProfiles.ts` + Test).
   * `src/lib/proYoutube.ts` (erasable TS: HTML-Entities, ISO-8601-Dauer-Parser, Event-Jahr-Erkennung gegen Reuploads, `YT-E1`, ASCII-/Digraph-/Paar-Namens-Matching, WCS-/Negativ-Filter, Dual-Scoring, Anti-Duplikat-/Kontrast-Auswahl, adaptive 2. Suche & Audit) + `src/lib/proYoutube.test.ts`.
   * `scripts/fetch-pro-youtube-highlights.mjs` (`--audit-only`, `--dry-run`, `--slugs=`, `--limit=`, `--max-quota=`, strikt `X-Goog-Api-Key`-Header) + npm-Skripte `audit:pro-videos` & `sync:pro-videos:dry`.
   * **Live-Audit aller 287 Bestands-Videos (30.12.2026, 222 eindeutige IDs, `5` Quota-Units!):**
     * Status: `284 ok` · `2 too_long` (`maddy-skinner` & `zac-skinner`: *Interview – Asia WCS Open 2019*, `17:06`) · `1 too_short` (`wiltrud-schneider`: *Portrait*, `0:24`, SD). **`0` tote / private / nicht-einbettbare Videos.**
     * Hinweise: `49× classic_is_recent_year` (2025/2026), `27× recent_older_than_24m`, `5× missing_wcs_context`, `4× pro_name_missing`, `2× pro_name_not_in_title`, `1× sd_quality`. Median: **2.154 Views / 36 Likes** (`0` ausgeblendete Likes).
   * **Live-Dry-Run an 16 Beispiel-Pros (30.12.2026, `2.017` Quota-Units gesamt, `20× search.list` + `17× videos.list`, Ø `126 Units/Pro`):**
     * Starke Qualitäts-Sprünge u. a.: *Emeline Rochefeuille* (`classic` 14k → **43,0 Mio. Views / 307k Likes** *Macarena*), *Thibault Ramirez* (19k → **3,43 Mio. Views** *Global Grand Prix 2022*), *Ben Morris* (14k → **2,08 Mio. Views** *TAP 2021*), *Maxime Zzaoui* (5k → **651k Views** *Budafest 2020*), *Maddy Skinner* (`17:06`-Interview ersetzt durch *Budafest 2025 1st Place* + *The Open 2024*), *Bruno Lineker* (`0` → `2` Videos), *Florian Gräbe* (`1` → `2` Videos).
     * **Konkrete Feintuning-Funde vor Phase 2:**
       1. `WCS_CONTEXT_RE` um `the open` und `rising star` ergänzen (verhindert Fehlmarkierung von *The Open 2025/2026*).
       2. `curated.name` in die Alias-Liste aufnehmen (z. B. `conny-ibrakovic` → *Conny Leban-Ibrakovic*; `kenneth-rutland` ↔ *KP Rutland*; Tipp-/Schreibvarianten wie *Maina Villa Cobarsi*).
       3. `alias_fallback` nicht erst bei `eligibleCount === 0`, sondern bereits bei `eligibleCount <= 2` auslösen (hätte bei `abi-vogels` nach `"Abigail Vogels"` gesucht).
       4. `prelims` / `heat` stark abwerten oder ausschließen (verhindert `0L/117V`-Prelim-Heat-Treffer).
       5. Gewicht bei ausgeblendetem `likeCount` leicht senken (derzeit `0.90 * log10(views)` etwas großzügiger als sichtbare Likes, z. B. `~0.78`).
2. **Phase 2 – Feintuning, D1-Sync & Wochenbetrieb *(✅ Umgesetzt am 30.12.2026)*:**
   * **Alle 5 Feintunings + 2 Format-Fixes eingebaut:** (1) `WCS_CONTEXT_RE` mit `the open` (Tanz-Kontext-Lookahead, kein Golf-False-Positive), `rising star`, `classic division`, `showcase division`, `cabaret division`, `swing classic`, `j j`, `improv`; (2) `buildProYouTubeAliases()` mit `curatedName` + Bindestrich-Split (`Conny Leban-Ibrakovic`) + `PRO_YOUTUBE_EXTRA_ALIASES` (`kenneth-rutland ↔ KP Rutland`, `alex-glover → Alexander Glover`, `maina-vila-cobarsi → Maina Villa Cobarsi`); (3) `alias_fallback` bereits ab `eligibleCount <= 2`; (4) `prelims`/`preliminary`/`heat N`/`all skate` hart ausgeschlossen; (5) Hidden-`likeCount`-Gewicht auf `0.78` gedrosselt; plus `J&J` & `Strictly … Paris Swing Classic` sauber als `improv` klassifiziert.
   * **6-Pro-Verifikations-Dry-Run (30.12.2026, `807` Units, Ø `135`/Pro, `0` Fehler):**
     * *Abi Vogels*: `1/2` (`Prelims Heat 1`) → **`21/27 eligible`** (*Invitational JnJ Shakedown Swing 2025* `4:00` + *Improv 2017* `3:42`).
     * *Alyssa McKeever*: **1st Place Classic *The Open* 2025** (`932k V / 11.261 L`, `choreo`) + **Champions Strictly *Summer Hummer* 2025 „GREASE“** (`446k V / 4.174 L`, `improv`).
     * *Thibault Ramirez*: *West In Lyon 2026 J&J* sauber als `improv` + *Global Grand Prix 2022* (`3,43 Mio. V`).
     * *Bryn Anderson*: *The Open 2025* (`531k V`, `choreo`) + *Paris Swing Classic 2024 Invitational J&J* (`66k V`, `improv`).
     * *Fernanda Dubiel*: *AWCSO 2025* (`256k V`, `improv`) + *Jordan Frisbee Winter White 2025* (`15k V`, `improv`).
     * *Conny Ibrakovic*: `alias_fallback` (`"Conny Leban-Ibrakovic"`) lief sauber, `0/25` → behält Bestand ohne Raten (`kept_healthy_on_empty_search`).
   * **Infrastruktur & Betrieb:** Migration [`db/migrations/035_pro_videos_synced_at.sql`](../db/migrations/035_pro_videos_synced_at.sql) (`YT-E6`), `decideVideoHighlightUpdate()` (`YT-E4` Erst-Rollout vs. Anti-Churn `≥ +25 %`), `--apply`-Modus inkl. Prio-0-Defekt-Audit, Single-Pass-D1-Lesen, Schutzregeln & `sync_runs`/`event_changes` (`source = pro_videos`), `EXPECTED_RUN_INTERVAL_HOURS.pro_videos = 24 * 9`, [`.github/workflows/sync-pro-videos.yml`](../.github/workflows/sync-pro-videos.yml) (`YT-E5`, Do 08:15 UTC / 09:15 MEZ, direkt nach 00:00-PT-Quota-Reset; Defaults `75` Pros / `8000` Units, `250 ms` Pause, sauberer Sofort-Stopp bei HTTP `429`/`403` `Search Queries per day` / `quotaExceeded`) sowie Sync von `prompts/update_pro_profiles.txt`, `prompts/sheet_rules.md`, `docs/automations.md` und `docs/cloudflare-d1.md`.
   * **Erst-Rollout Welle 1 live (30.12.2026, Run `#52737222592`, Commit `00959c0`):** `32` Pros synchronisiert (`24` aktualisiert, `8` unverändert), `withVids` **`211 → 230`**, `twoVids` **`76 → 89`**, beide `17:06`-Interviews (*Maddy* & *Zac Skinner*) repariert. Aufgedeckte Google-API-Eigenheit: `search.list` ist zusätzlich über `Search Queries per day` (`429 rateLimitExceeded`, ~80–86 Suchen/Tag) gedeckelt → sauberes Sofort-Stop-Handling (`DAILY_QUOTA_EXCEEDED`) + `max_quota=8000` ergänzt.
3. **Phase 3 – UI-Feintuning & Admin-Hinweis *(✅ Basis umgesetzt am 30.12.2026)*:**
   * Gemäß `YT-E2` zeigt `ProVideoHighlightCard` (`src/pages/ProsPage.tsx`) ab sofort die statische Videolänge (`Neu · 2026 · 3:24` / `Recent · 2026 · 3:24`, DE/EN/FR/PL) — abgesichert per Playwright-2-Klick-Datenschutztest (`0` YouTube-Requests vor Klick).
   * Admin-UI (`AdminProProfiles.tsx` + `adminI18n.en.ts`): zeigt `videosSyncedAt` dezent neben `YouTube-Highlights (JSON)`. *(Optional später: separates Warn-Badge für defekte gesperrte/manuelle Videos.)*

### Verifikations-Checkliste (für jeden Umsetzungs-PR)

* `npm run test:all` (Vitest + Build + Playwright) für beide Brands grün.
* `scripts/check-seo-integrity.mjs` grün.
* Datenschutz-Check in Playwright: **0 Requests** an `youtube.com` / `youtube-nocookie.com` / `googleapis.com` vor dem Klick auf `ProVideoHighlightCard`.
* D1-Bilanz prüfen: 0 öffentliche Live-Reads, nur Delta-Writes beim Sync.
* `YOUTUBE_API_KEY` ausschließlich per Header `X-Goog-Api-Key` (kein `?key=` in URLs, kein Secret in Logs/Commits).
* Doku-Sync in diesem Design Doc, `docs/backlog.md`, `docs/betriebskonzept.md`, `docs/automations.md` und `GEMINI.md` im selben Commit.
