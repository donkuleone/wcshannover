# WCS – Übersicht aller Automations

*Projekte: [wcs-hannover.de](https://www.wcs-hannover.de/) & [sugarpush.dance](https://sugarpush.dance/)  •  Repo: [donkuleone/wcshannover](https://github.com/donkuleone/wcshannover)  •  Stand: 02.01.2027  •  Ziel-Zustand: 27 aktive Automations + 1 pausiert (28 Trigger gesamt, Remote)*

## 1. Überblick & Architektur (3 Säulen ab 02.01.2027)

Statt getrennter Social- und Kurs-Trigger (bei denen **184 von 375 Kurs-Domains** doppelt geprüft wurden) sind die Automations in **drei klare Säulen** gegliedert:

1. **Bestandspflege (`maintain_*`, 18 Trigger, wöchentlich, 0 Websuchen):**
   Jeder Cluster lädt alle eindeutigen bereits bekannten Veranstalter-URLs (Events **und** Kurse zusammen) aus **Cloudflare D1**, prüft jede Domain **einmal** live (`curl`/Browser) und aktualisiert bestehende sowie neue Termine auf derselben Website. **Kein Doppel-Abruf, keine Websuche.**
2. **Non-WSDC Discovery-Radar (`radar_non_wsdc`, 1 Trigger, wöchentlich rotierend):**
   Sucht ausschließlich nach **neuen** Veranstaltern, Tanzschulen und Community-Kalendern (4 Makroregionen via `isoWeek % 4` → 1×/Monat pro Region). Sobald eine neue Quelle in D1 steht, übernimmt sie automatisch die wöchentliche Bestandspflege.
3. **Spezial-Jobs (8 aktive Trigger + 1 pausiert):**
   `regional` (≤ 175 km Hannover, täglich), `wsdc_pro`, `wsdc_global`, `qa_enrichment`, `pro_profiles`, `pro_eu_rotation`, `pro_global_rotation`, `seeding_weekly` (sowie `feedback_triage`, pausiert).

**1-Datei-Standard & Namenskonvention:**
Alle Automations ziehen ausschließlich **eine** Prompt-Datei (`prompts/<DATEI>`) nach aktuellem `git pull`; diese referenziert intern verbindlich `prompts/event_rules.md`. Zeile 1 jedes Trigger-Prompts ist der sprechende Titel im Schema **`WCS – <Kurztitel>`** (damit die Antigravity-UI ihn direkt sauber anzeigt).

**Monitoring- & Sync-Quellen im Code (*Single Source of Truth*):**
* Erwartete Lauf-Intervalle (Überfällig-Ampel): `EXPECTED_RUN_INTERVAL_HOURS` in [`src/lib/runAnalytics.ts`](../src/lib/runAnalytics.ts)
* Länder-/Quellen-Abdeckung & Schedule-Status: `CRAWLER_SOURCES` in [`src/lib/coverageScope.ts`](../src/lib/coverageScope.ts)

---

## 2. Säule 1 – Wöchentliche Bestandspflege (18 Trigger, 0 Websuchen)

| # | Titel | `source` | Prompt-Datei | Cron (`Europe/Berlin`) | Intervall | Länder / Bereich |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | WCS – Bestandspflege DE-Nord-Ost | `maintain_de_nord_ost` | `prompts/maintain_de_nord_ost.txt` | `0 4 * * 1` (Mo, 04:00) | 9 Tage | `DE > 175 km`: BE, BB, MV, SN, ST-Ost, SH-Nord, TH |
| 2 | WCS – Bestandspflege DE-West | `maintain_de_west` | `prompts/maintain_de_west.txt` | `0 4 * * 2` (Di, 04:00) | 9 Tage | `DE > 175 km`: NRW, HE, RP, SL |
| 3 | WCS – Bestandspflege DE-Süd | `maintain_de_sued` | `prompts/maintain_de_sued.txt` | `0 4 * * 3` (Mi, 04:00) | 9 Tage | `DE > 175 km`: BY, BW |
| 4 | WCS – Bestandspflege AT/CH/LI | `maintain_at_ch_li` | `prompts/maintain_at_ch_li.txt` | `0 4 * * 4` (Do, 04:00) | 9 Tage | `AT, CH, LI` |
| 5 | WCS – Bestandspflege Benelux | `maintain_benelux` | `prompts/maintain_benelux.txt` | `0 4 * * 5` (Fr, 04:00) | 9 Tage | `NL, BE, LU` |
| 6 | WCS – Bestandspflege Frankreich | `maintain_fr` | `prompts/maintain_fr.txt` | `30 5 * * 1` (Mo, 05:30) | 9 Tage | `FR` |
| 7 | WCS – Bestandspflege UK & Irland | `maintain_gb_ie` | `prompts/maintain_gb_ie.txt` | `30 5 * * 2` (Di, 05:30) | 9 Tage | `GB, IE` |
| 8 | WCS – Bestandspflege Polen | `maintain_pl` | `prompts/maintain_pl.txt` | `30 5 * * 3` (Mi, 05:30) | 9 Tage | `PL` |
| 9 | WCS – Bestandspflege Nordeuropa | `maintain_eu_nord` | `prompts/maintain_eu_nord.txt` | `30 5 * * 4` (Do, 05:30) | 9 Tage | `SE, NO, FI, DK, IS` |
| 10 | WCS – Bestandspflege Osteuropa | `maintain_eu_ost` | `prompts/maintain_eu_ost.txt` | `30 5 * * 5` (Fr, 05:30) | 9 Tage | `CZ, HU, SK, EE, LV, LT, UA, BY, MD` |
| 11 | WCS – Bestandspflege Südeuropa | `maintain_eu_sued` | `prompts/maintain_eu_sued.txt` | `0 4 * * 6` (Sa, 04:00) | 9 Tage | `IT, ES, PT, SI, HR, RO, BG, GR, RS, BA, ME, MK, AL, MT` |
| 12 | WCS – Bestandspflege Kanada | `maintain_ca` | `prompts/maintain_ca.txt` | `0 6 * * 6` (Sa, 06:00) | 9 Tage | `CA` |
| 13 | WCS – Bestandspflege AU & NZ | `maintain_au_nz` | `prompts/maintain_au_nz.txt` | `0 6 * * 0` (So, 06:00) | 9 Tage | `AU, NZ` |
| 14 | WCS – Bestandspflege Asien & Levante | `maintain_asia_east_sea_levant` | `prompts/maintain_asia_east_sea_levant.txt` | `30 7 * * 0` (So, 07:30) | 9 Tage | `JP, KR, SG, TW, HK, MY, TH, ID, VN, PH, TR, IL, AE, CY, GE, AM` |
| 15 | WCS – Bestandspflege USA West | `maintain_us_west` | `prompts/maintain_us_west.txt` | `0 11 * * 1` (Mo, 11:00) | 9 Tage | `US` West |
| 16 | WCS – Bestandspflege USA Northeast | `maintain_us_northeast` | `prompts/maintain_us_northeast.txt` | `0 11 * * 2` (Di, 11:00) | 9 Tage | `US` Northeast |
| 17 | WCS – Bestandspflege USA Midwest | `maintain_us_midwest` | `prompts/maintain_us_midwest.txt` | `0 11 * * 3` (Mi, 11:00) | 9 Tage | `US` Midwest |
| 18 | WCS – Bestandspflege USA South | `maintain_us_south` | `prompts/maintain_us_south.txt` | `0 11 * * 4` (Do, 11:00) | 9 Tage | `US` South |

---

## 3. Säule 2 – Discovery-Radar (1 Trigger, rotierend)

| # | Titel | `source` | Prompt-Datei | Cron (`Europe/Berlin`) | Intervall | Zweck |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 19 | WCS – Non-WSDC Discovery-Radar | `radar_non_wsdc` | `prompts/radar_non_wsdc.txt` | `0 8 * * 6` (Sa, 08:00) | 9 Tage | 4-Wochen-Rotation (`isoWeek % 4`: DACH, übriges EU, Nordamerika, AU/NZ+Asien+Levante). Nur neue Quellen. |

---

## 4. Säule 3 – Spezial-Jobs (8 aktiv + 1 pausiert)

| # | Status | Titel | `source` | Prompt-Datei | Zeitplan (`Europe/Berlin`) | Intervall | Modell | Zweck |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 20 | Aktiv | WCS – Regional-Radar (täglich) | `regional` | `prompts/update_regional.txt` | Täglich, 02:00 (`0 2 * * *`) | 36 h | Flash | Kurse, Partys, Workshops & Festivals im 175-km-Radius um Hannover. |
| 21 | Aktiv | WCS – WSDC & Pro-Events | `wsdc_pro` | `prompts/update_wsdc_pro.txt` | Mo & Do, 03:00 (`0 3 * * 1,4`) | 8 Tage | Pro / Flash | Offizielle WSDC-Events in Europa sowie DE-weite Pro-Events (`> 175 km`). |
| 22 | Aktiv | WCS – Datenqualität & Anreicherung | `qa_enrichment` | `prompts/update_qa_enrichment.txt` | Di & Fr, 03:00 (`0 3 * * 2,5`) | 8 Tage | Pro | URL-Hygiene, Enddaten, Mitgliedschaft, Hotel, Lineups, Ticket-Status & `last_verified_at`-Abbau. |
| 23 | Aktiv | WCS – WSDC Global | `wsdc_global` | `prompts/update_wsdc_global.txt` | So, 05:00 (`0 5 * * 0`) | 32 Tage | Flash | Offizielle WSDC-Events außerhalb Europas inkl. Trainer-Lineups. |
| 24 | Aktiv | WCS – Pro-Radar Profile & Anreicherung | `pro_profiles` | `prompts/update_pro_profiles.txt` | Mi, 08:00 (`0 8 * * 3`) | 9 Tage | Pro | Kuratierte Pro-/Trainer-Vollprofile in D1 (`pro_profiles`). |
| 25 | Aktiv | WCS – Europa-Rotation (wöchentlich) | `pro_dach_benelux`, `pro_eu_west`, `pro_eu_nord`, `pro_eu_ost_sued` | `prompts/update_pro_eu_rotation.txt` | Do, 07:00 (`0 7 * * 4`) | 35 Tage / Cluster | Flash | Dispatcher für Non-WSDC Pro-Events in Europa. Trigger: `6954ff4d-1e51-5e2a-a2f4-a9c3afc6a83b`. |
| 26 | Aktiv | WCS – Weltweit-Rotation (wöchentlich) | `pro_oceania`, `pro_asia`, `pro_na`, `pro_latam_other` | `prompts/update_pro_global_rotation.txt` | So, 09:00 (`0 9 * * 0`) | 35 Tage / Cluster | Flash | Dispatcher für globale Non-WSDC Pro-Events außerhalb Europas. Trigger: `c761b91a-bd74-53be-a565-3759e604c304`. |
| 27 | Aktiv | WCS – Weekly Top-1 Seeding-Worker | `seeding_weekly` | `prompts/update_seeding_weekly.txt` | Mo, 09:00 (`0 9 * * 1`) | 9 Tage | Flash | Optional: priorisierte Erstbefüllung einzelner EU-Länder. |
| 28 | **Pausiert** | WCS – Prompt-Feedback & Triage | `feedback_triage` | `prompts/update_feedback_triage.txt` | Pausiert seit 26.12.2026 | — | Pro | Triage läuft on-demand in Chat-Sessions direkt gegen D1. |

---

## 5. Standard-Prompt-Muster (1-Datei-Einstieg)

```text
WCS – <Kurztitel>
Führe im Repository donkuleone/wcshannover (nach aktuellem git pull) die Datei prompts/<DATEI> vollständig aus. Halte alle darin referenzierten Regeln und die Lauf-Protokollierung ein.
```

---

## 6. Ergänzende GitHub Actions & On-Demand-Vorlagen

* **On-Demand (keine Automation):** `prompts/update_socials_bundesland.txt` dient der manuellen Erstbefüllung einzelner Bundesländer/Kantone/Regionen im Chat.
* **Legacy-Prompt-Dateien (`prompts/update_socials_*.txt`, `prompts/update_courses_*.txt`):** Durch die 18 `prompts/maintain_*.txt`-Dateien abgelöst (vorerst noch im Repo als Referenz erhalten).
* **GitHub Actions – Sync Events (alle 4 h, `:17 UTC`):** `.github/workflows/sync-events.yml` exportiert D1 → `public/data/events.json`, führt Übersetzungen (`scripts/translate-d1.mjs`) aus und baut beide Brands.
* **GitHub Actions – Sync Pro YouTube Highlights (Do 08:15 UTC / 09:15 MEZ):** `.github/workflows/sync-pro-videos.yml` (`source = pro_videos`, Intervall 9 Tage).
* **Kombinierter Wochenbericht (Fr 11:00 UTC):** `.github/workflows/weekly-runs-digest.yml` (`scripts/send-weekly-runs-digest.mjs`).
* **Datenbestand & Seeding-Dashboard (Web):** Intern (`noindex, nofollow`) unter `https://sugarpush.dance/admin/?tab=inventory`, `?tab=seeding` und `?tab=automations`.

*WCS Hannover & Sugar Push • Automations-Übersicht • Stand 02.01.2027*
