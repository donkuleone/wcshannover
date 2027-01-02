# WCS – Übersicht aller Automations

*Projekte: [wcs-hannover.de](https://www.wcs-hannover.de/) & [sugarpush.dance](https://sugarpush.dance/)  •  Repo: [donkuleone/wcshannover](https://github.com/donkuleone/wcshannover)  •  Stand: 02.01.2027  •  Ist-Zustand: 43 aktive Automations + 1 pausiert (44 Trigger gesamt, Remote)*

## 1. Überblick & Architektur

Für die automatisierte Pflege der Event- und Pro-Daten in **Cloudflare D1** (`https://sugarpush.dance/api/admin/events`, `Authorization: Bearer $ADMIN_API_TOKEN`, Lauf-Header `X-Run-Id`) sind **44 Antigravity-Automations** angelegt (**43 aktiv**, **1 pausiert**). Das frühere Google Sheet ist abgeschafft.

Jede Automation zieht zuerst den aktuellen Stand des Repositories (`git pull`), liest die gemeinsame Regelbasis `prompts/event_rules.md` sowie ihren eigenen Fokus-Prompt und protokolliert das Ergebnis serverseitig in Cloudflare D1 (`sync_runs` & `event_changes`, einsehbar im Admin-Tab [`/admin/?tab=automations`](https://sugarpush.dance/admin/?tab=automations)).

**Namenskonvention:** Alle Automations folgen einheitlich dem Schema **`WCS – <Thema> (<Rhythmus>)`**. Dieses Präfix steht verbindlich auch am Anfang jedes Trigger-Prompt-Texts (`WCS – <Thema> (<Rhythmus>): ...`), damit per API angelegte Automations (die in der UI zunächst nur eine ID als Namen tragen) direkt per Copy & Paste sprechend benannt werden können. *(Hinweis: Bei den älteren Legacy-Triggern läuft die Bereinigung von `WCS Hannover – ` / „Google Sheet“ separat gemäß `docs/backlog.md`.)*

**Standard-Einstellungen in Antigravity (Remote):**
* **Ausführungsort:** `Remote (Cloud)` — läuft zuverlässig unabhängig vom eigenen Rechner im Projekt `donkuleone/wcshannover`.
* **Konversationsmodus:** Neue Konversation pro Lauf (*New conversation each run*) — verhindert Kontext-Überlauf, isoliert Fehler pro Durchlauf und stellt `git pull` als *Single Source of Truth* sicher.
* **Modell:** **`Flash`** als Standard für die allermeisten Radare (bestes Verhältnis aus Regel-Treue, Tempo und Quota). **`Pro`** gezielt für komplexe Prüf-, Text- und Verifikationsaufgaben (z. B. `Datenqualität & Anreicherung`, `Pro-Radar Profile & Anreicherung`, optional `WSDC & Pro-Events`).

**Monitoring- & Sync-Quellen im Code (*Single Source of Truth*):**
* Erwartete Lauf-Intervalle (Überfällig-Ampel): `EXPECTED_RUN_INTERVAL_HOURS` in [`src/lib/runAnalytics.ts`](../src/lib/runAnalytics.ts)
* Länder-/Quellen-Abdeckung & Schedule-Status: `CRAWLER_SOURCES` in [`src/lib/coverageScope.ts`](../src/lib/coverageScope.ts)

---

## 2. Kern- & Legacy-Automations (Nr. 1–19, 18 aktiv + 1 pausiert)

| # | Status | Automation-Name | `source` | Prompt-Datei | Zeitplan (`Europe/Berlin`) | Intervall (Ampel) | Modell | Zweck |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | Aktiv | WCS – Regional-Radar (täglich) | `regional` | `prompts/update_regional.txt` | Täglich, 02:00 | 36 h | Flash | Kurse, Partys, Workshops & Festivals im 175-km-Radius (Luftlinie) um Hannover. |
| 2 | Aktiv | WCS – WSDC & Pro-Events | `wsdc_pro` | `prompts/update_wsdc_pro.txt` | Mo & Do, 03:00 | 8 Tage | Pro / Flash | Offizielle WSDC-Events in Europa sowie DE-weite Pro-Events (`> 175 km`). |
| 3 | Aktiv | WCS – Datenqualität & Anreicherung | `qa_enrichment` | `prompts/update_qa_enrichment.txt` | Di & Fr, 03:00 | 8 Tage | Pro | URL-Hygiene, Enddaten, Mitgliedschaft, Hotel, Lineups, Ticket-Status & **`last_verified_at`**-Abbau (40–60 Einträge/Lauf, quellen-gruppiert). |
| 4 | Aktiv | WCS – WSDC Global | `wsdc_global` | `prompts/update_wsdc_global.txt` | So, 05:00 | 32 Tage | Flash | Offizielle WSDC-Events außerhalb Europas inkl. Trainer-Lineups & `last_verified_at`. |
| 5 | Aktiv | WCS – Social-Radar DE-Nord-Ost | `socials_nord_ost` | `prompts/update_socials_nord_ost.txt` | Mo, 04:00 | 9 Tage | Flash | Offene WCS-Partys & Socials (`> 175 km`) in BE, BB, MV, SN, ST, SH-Nord, TH. |
| 6 | Aktiv | WCS – Social-Radar DE-West | `socials_west` | `prompts/update_socials_west.txt` | Di, 04:00 | 9 Tage | Flash | Offene WCS-Partys & Socials (`> 175 km`) in NRW, HE, RP, SL. |
| 7 | Aktiv | WCS – Social-Radar DE-Süd | `socials_sued` | `prompts/update_socials_sued.txt` | Mi, 04:00 | 9 Tage | Flash | Offene WCS-Partys & Socials (`> 175 km`) in BY und BW. |
| 8 | Aktiv | WCS – Social-Radar AT-CH | `socials_at_ch` | `prompts/update_socials_at_ch.txt` | Mi, 06:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in Österreich und der Schweiz. |
| 9 | Aktiv | WCS – Social-Radar NL | `socials_nl` | `prompts/update_socials_nl.txt` | Do, 04:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in den Niederlanden. |
| 10 | Aktiv | WCS – Social-Radar EU-West FR-BE-LU | `socials_eu_west_fr_be` | `prompts/update_socials_eu_west_fr_be.txt` | Fr, 04:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in FR, BE, LU. |
| 11 | Aktiv | WCS – Social-Radar EU-West UK-IE-ES-PT | `socials_eu_west_uk_es` | `prompts/update_socials_eu_west_uk_es.txt` | Fr, 06:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in GB, IE, ES, PT. |
| 12 | Aktiv | WCS – Social-Radar EU-Nord | `socials_eu_nord` | `prompts/update_socials_eu_nord.txt` | Sa, 04:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in SE, NO, FI, DK, IS. |
| 13 | Aktiv | WCS – Social-Radar EU-Ost | `socials_eu_ost` | `prompts/update_socials_eu_ost.txt` | Sa, 06:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in PL, CZ, HU, SK & Baltikum. |
| 14 | Aktiv | WCS – Social-Radar EU-Süd | `socials_eu_sued` | `prompts/update_socials_eu_sued.txt` | So, 06:00 | 9 Tage | Flash | Offene WCS-Partys & Socials in IT, SI, HR, RO, BG, GR. |
| 15 | Aktiv | WCS – Kurs-Radar DE (rotierend) | `courses_de` | `prompts/update_courses_de.txt` | Alle 2 Tage, 03:00 (`0 3 */2 * *`, Aufbauphase; später ggf. So `0 3 * * 0`) | 9 Tage | Flash | 1 rotierendes DE-Cluster/Woche (`> 175 km`) inkl. strukturierter Kursfelder. Trigger: `5f82cb78-d3a5-50df-8621-dd9acfe6dcfb`. |
| 16 | Aktiv | WCS – Pro-Radar Profile & Anreicherung | `pro_profiles` | `prompts/update_pro_profiles.txt` | Mi, 08:00 | 9 Tage | Pro | Pflegt 5–8 kuratierte Pro-/Trainer-Vollprofile in D1 (`pro_profiles`), respektiert `is_manual`/`locked_fields`/Tombstones (`WSDC-E8`). |
| 17 | **Pausiert** | WCS – Prompt-Feedback & Triage | `feedback_triage` | `prompts/update_feedback_triage.txt` | Pausiert seit 26.12.2026 | — | Pro | Triage läuft on-demand in Chat-Sessions direkt gegen D1 (`GET /api/admin/feedback?status=open`). |
| 18 | Aktiv | WCS – Weekly Top-1 Seeding-Worker | `seeding_weekly` | `prompts/update_seeding_weekly.txt` | Mo, 09:00 | 9 Tage | Flash | Wählt 1 priorisiertes EU-Land pro Woche (`events.json` + `seeding_cooldown.json`) und führt `<CC>-SEED` + `<CC>-ORGS` / `<CC>-CHECK` aus. |
| 19 | Aktiv | WCS – Europa-Rotation (wöchentlich) | `pro_dach_benelux`, `pro_eu_west`, `pro_eu_nord`, `pro_eu_ost_sued` | `prompts/update_pro_eu_rotation.txt` | Do, 07:00 (`0 7 * * 4`) | 35 Tage / Cluster | Flash | Least-Recently-Run-Dispatcher über 4 EU-Pro-Cluster (max. 10 Events/Lauf). Trigger: `6954ff4d-1e51-5e2a-a2f4-a9c3afc6a83b`. |
| 20 | Aktiv | WCS – Weltweit-Rotation (wöchentlich) | `pro_oceania`, `pro_asia`, `pro_na`, `pro_latam_other` | `prompts/update_pro_global_rotation.txt` | So, 09:00 (`0 9 * * 0`) | 35 Tage / Cluster | Flash | Dispatcher für globale Non-WSDC Pro-Events außerhalb Europas. Trigger: `c761b91a-bd74-53be-a565-3759e604c304`. |

---

## 3. Erweiterte Kurs- & Social-Radare (24 aktive Automations, aktiviert 29.–31.12.2026)

Alle 24 folgenden Quellen sind seit dem **31.12.2026** sowohl in `CRAWLER_SOURCES` (`scheduleStatus: 'active'`) als auch in `EXPECTED_RUN_INTERVAL_HOURS` hinterlegt.

### Kurs-Radare (16 Automations, Intervall 9 Tage)

| # | Status | `source` | Prompt-Datei | Region |
| :-- | :-- | :-- | :-- | :-- |
| 21 | Aktiv | `courses_at` | `prompts/update_courses_at.txt` | Österreich (`AT`), Deutschschweiz & Tessin (`CH`), Liechtenstein (`LI`) |
| 22 | Aktiv | `courses_benelux` | `prompts/update_courses_benelux.txt` | Benelux (`NL, BE, LU`) |
| 23 | Aktiv | `courses_pl` | `prompts/update_courses_pl.txt` | Polen (`PL`) |
| 24 | Aktiv | `courses_fr` | `prompts/update_courses_fr.txt` | Frankreich & Romandie (`FR, CH` Romandie) |
| 25 | Aktiv | `courses_uk` | `prompts/update_courses_uk.txt` | Vereinigtes Königreich & Irland (`GB, IE`) |
| 26 | Aktiv | `courses_eu_nord` | `prompts/update_courses_eu_nord.txt` | Nordeuropa (`SE, NO, FI, DK, IS`) |
| 27 | Aktiv | `courses_eu_ost` | `prompts/update_courses_eu_ost.txt` | Osteuropa & Baltikum |
| 28 | Aktiv | `courses_eu_sued` | `prompts/update_courses_eu_sued.txt` | Südeuropa |
| 29 | Aktiv | `courses_ca` | `prompts/update_courses_ca.txt` | Kanada (`CA`) |
| 30 | Aktiv | `courses_au_nz` | `prompts/update_courses_au_nz.txt` | Australien & Neuseeland (`AU, NZ`) |
| 31 | Aktiv | `courses_us_west` | `prompts/update_courses_us_west.txt` | USA West |
| 32 | Aktiv | `courses_us_northeast` | `prompts/update_courses_us_northeast.txt` | USA Northeast |
| 33 | Aktiv | `courses_us_midwest` | `prompts/update_courses_us_midwest.txt` | USA Midwest |
| 34 | Aktiv | `courses_us_south` | `prompts/update_courses_us_south.txt` | USA South |
| 35 | Aktiv | `courses_asia_east_sea` | `prompts/update_courses_asia_east_sea.txt` | Ost- & Südostasien |
| 36 | Aktiv | `courses_east_levant` | `prompts/update_courses_east_levant.txt` | Östliches Mittelmeer & Levante |

### Globale Social-Radare (8 Automations)

| # | Status | `source` | Prompt-Datei | Intervall (Ampel) | Region |
| :-- | :-- | :-- | :-- | :-- | :-- |
| 37 | Aktiv | `socials_ca` | `prompts/update_socials_ca.txt` | 5 Tage | Kanada (`CA`) |
| 38 | Aktiv | `socials_au_nz` | `prompts/update_socials_au_nz.txt` | 5 Tage | Australien & Neuseeland (`AU, NZ`) |
| 39 | Aktiv | `socials_us_west` | `prompts/update_socials_us_west.txt` | 5 Tage | USA West |
| 40 | Aktiv | `socials_us_northeast` | `prompts/update_socials_us_northeast.txt` | 9 Tage | USA Northeast |
| 41 | Aktiv | `socials_us_midwest` | `prompts/update_socials_us_midwest.txt` | 5 Tage | USA Midwest |
| 42 | Aktiv | `socials_us_south` | `prompts/update_socials_us_south.txt` | 5 Tage | USA South |
| 43 | Aktiv | `socials_asia_east_sea` | `prompts/update_socials_asia_east_sea.txt` | 5 Tage | Ost- & Südostasien |
| 44 | Aktiv | `socials_east_levant` | `prompts/update_socials_east_levant.txt` | 5 Tage | Östliches Mittelmeer & Levante |

---

## 4. Standard-Prompt-Muster (D1)

```text
WCS – <Thema> (<Rhythmus>): Dies ist ein geplanter Auftrag für Cloudflare D1 (Admin-API https://sugarpush.dance/api/admin/events). Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/event_rules.md und prompts/<update_datei>.txt und führe den Auftrag vollständig aus (inkl. POST /api/admin/runs mit source & X-Run-Id).
```

---

## 5. Ergänzende GitHub Actions & On-Demand-Vorlagen

* **On-Demand (keine Automation):** `prompts/update_socials_bundesland.txt` dient ausschließlich der manuellen Erstbefüllung einzelner Bundesländer, Kantone oder Regionen direkt im Chat.
* **GitHub Actions – Sync Events (alle 4 h, `:17 UTC`):** `.github/workflows/sync-events.yml` exportiert D1 → `public/data/events.json`, führt Übersetzungen (`scripts/translate-d1.mjs`) aus und baut beide Brands. **E-Mail-Policy:** Mailt sofort nur noch bei Fehlern.
* **GitHub Actions – Sync Pro YouTube Highlights (Do 08:15 UTC / 09:15 MEZ):** `.github/workflows/sync-pro-videos.yml` (`source = pro_videos`, Intervall 9 Tage in `EXPECTED_RUN_INTERVAL_HOURS`). Prüft per YouTube Data API v3 (`YOUTUBE_API_KEY` via `X-Goog-Api-Key`), respektiert `is_manual`, `locked_fields` und Tombstones. Design Doc: [`docs/pro-youtube-highlights-konzept.md`](./pro-youtube-highlights-konzept.md).
* **Kombinierter Wochenbericht (Fr 11:00 UTC):** `.github/workflows/weekly-runs-digest.yml` (`scripts/send-weekly-runs-digest.mjs`) sendet wöchentlich **eine** gemeinsame E-Mail aus Automation-Läufen der letzten 7 Tage und dem Datenstatistik-/Seeding-Report.
* **Datenbestand & Seeding-Dashboard (Web):** Intern (`noindex, nofollow`) unter `https://sugarpush.dance/admin/?tab=inventory`, `?tab=seeding` und `?tab=automations`.

*WCS Hannover & Sugar Push • Automations-Übersicht • Stand 02.01.2027*
