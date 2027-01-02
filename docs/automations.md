# WCS – Übersicht aller Automations

*Projekte: [wcs-hannover.de](https://www.wcs-hannover.de/) & [sugarpush.dance](https://sugarpush.dance/)  •  Repo: [donkuleone/wcshannover](https://github.com/donkuleone/wcshannover)  •  Stand: 02.01.2027  •  Ist-Zustand: 28 aktive Trigger (davon 1 temporär bis 06.01.2027) + 1 pausiert (29 Trigger gesamt, Remote)*

## 1. Überblick & Architektur (3 Säulen ab 02.01.2027)

Der interne Arbeitsname für diese gesamte Datenbeschaffungs-Architektur lautet **Radar- und Maintenance-Pipeline** (Kurzform: **Event-Pipeline**).

Statt getrennter Social- und Kurs-Trigger (bei denen **184 von 375 Kurs-Domains** doppelt geprüft wurden) sind die Automations in **drei klare Säulen** gegliedert:

1. **Bestandspflege (`maintain_*`, 18 Trigger, wöchentlich, 0 Websuchen):**
   Jeder Cluster lädt alle eindeutigen bereits bekannten Veranstalter-URLs (Events **und** Kurse zusammen) aus **Cloudflare D1**, prüft jede Domain **einmal** live (`curl`/Browser) und aktualisiert bestehende sowie neue Termine auf derselben Website. **Kein Doppel-Abruf, keine Websuche.**
2. **Non-WSDC Discovery-Radar (`radar_non_wsdc`, 1 Trigger, wöchentlich rotierend):**
   Sucht ausschließlich nach **neuen** Veranstaltern, Tanzschulen und Community-Kalendern (4 Makroregionen via `isoWeek % 4` → 1×/Monat pro Region). Sobald eine neue Quelle in D1 steht, übernimmt sie automatisch die wöchentliche Bestandspflege.
3. **Spezial-Jobs (8 aktive Trigger + 1 pausiert + 1 temporärer Rollout):**
   `regional` (≤ 175 km Hannover, täglich), `wsdc_pro`, `wsdc_global`, `qa_enrichment`, `pro_profiles`, `pro_eu_rotation`, `pro_global_rotation`, `seeding_weekly`, `feedback_triage` (pausiert) sowie der temporäre Erst-Rollout für `sync-pro-videos.yml` (bis 06.01.2027).

**1-Datei-Standard & Namenskonvention:**
Alle Automations ziehen ausschließlich **eine** Prompt-Datei (`prompts/<DATEI>`) nach aktuellem `git pull`; diese referenziert intern verbindlich `prompts/event_rules.md`. Zeile 1 jedes Trigger-Prompts ist der sprechende Titel im Schema **`WCS – <Kurztitel>`** (damit die Antigravity-UI ihn direkt sauber anzeigt).

**Monitoring- & Sync-Quellen im Code (*Single Source of Truth*):**
* Erwartete Lauf-Intervalle (Überfällig-Ampel): `EXPECTED_RUN_INTERVAL_HOURS` in [`src/lib/runAnalytics.ts`](../src/lib/runAnalytics.ts)
* Länder-/Quellen-Abdeckung & Schedule-Status: `CRAWLER_SOURCES` in [`src/lib/coverageScope.ts`](../src/lib/coverageScope.ts)

---

## 2. Säule 1 – Wöchentliche Bestandspflege (18 Trigger, 0 Websuchen)

| # | Titel | `source` | Prompt-Datei | Cron (`Europe/Berlin`) | Intervall | Trigger-ID |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 1 | WCS – Bestandspflege DE-Nord-Ost | `maintain_de_nord_ost` | `prompts/maintain_de_nord_ost.txt` | `0 4 * * 1` (Mo, 04:00) | 9 Tage | `61c73fd2-4354-5673-b24b-5230d005b9b1` |
| 2 | WCS – Bestandspflege DE-West | `maintain_de_west` | `prompts/maintain_de_west.txt` | `0 4 * * 2` (Di, 04:00) | 9 Tage | `27b32cc9-93d1-575b-bc70-f8e1c1ab8c76` |
| 3 | WCS – Bestandspflege DE-Süd | `maintain_de_sued` | `prompts/maintain_de_sued.txt` | `0 4 * * 3` (Mi, 04:00) | 9 Tage | `a02a0239-e061-577d-a6ce-136d13961f6e` |
| 4 | WCS – Bestandspflege AT/CH/LI | `maintain_at_ch_li` | `prompts/maintain_at_ch_li.txt` | `0 4 * * 4` (Do, 04:00) | 9 Tage | `64de45f6-64fb-5daf-835f-382c8d15c70f` |
| 5 | WCS – Bestandspflege Benelux | `maintain_benelux` | `prompts/maintain_benelux.txt` | `0 4 * * 5` (Fr, 04:00) | 9 Tage | `7e77f817-591d-5793-9d89-1fb2020f720f` |
| 6 | WCS – Bestandspflege Frankreich | `maintain_fr` | `prompts/maintain_fr.txt` | `30 5 * * 1` (Mo, 05:30) | 9 Tage | `a326bdc8-8da9-5d97-860b-1f9055c567db` |
| 7 | WCS – Bestandspflege UK & Irland | `maintain_gb_ie` | `prompts/maintain_gb_ie.txt` | `30 5 * * 2` (Di, 05:30) | 9 Tage | `929b3506-9df8-5971-b8da-b93b31ce84ac` |
| 8 | WCS – Bestandspflege Polen | `maintain_pl` | `prompts/maintain_pl.txt` | `30 5 * * 3` (Mi, 05:30) | 9 Tage | `2eb65207-bae5-58a9-b6e1-9f1342e9eefb` |
| 9 | WCS – Bestandspflege Nordeuropa | `maintain_eu_nord` | `prompts/maintain_eu_nord.txt` | `30 5 * * 4` (Do, 05:30) | 9 Tage | `d1c76ac8-3f47-5ed2-a1aa-84d43e1f3e5a` |
| 10 | WCS – Bestandspflege Osteuropa | `maintain_eu_ost` | `prompts/maintain_eu_ost.txt` | `30 5 * * 5` (Fr, 05:30) | 9 Tage | `f29d06f3-b1e1-5a42-99ac-3a2d19e23ec7` |
| 11 | WCS – Bestandspflege Südeuropa | `maintain_eu_sued` | `prompts/maintain_eu_sued.txt` | `0 4 * * 6` (Sa, 04:00) | 9 Tage | `5c91b90a-78a0-5d1a-8f95-49e96849fe14` |
| 12 | WCS – Bestandspflege Kanada | `maintain_ca` | `prompts/maintain_ca.txt` | `0 6 * * 6` (Sa, 06:00) | 9 Tage | `0096b69a-555a-5266-93dd-334f36acb623` |
| 13 | WCS – Bestandspflege AU & NZ | `maintain_au_nz` | `prompts/maintain_au_nz.txt` | `0 6 * * 0` (So, 06:00) | 9 Tage | `d529d797-66dc-5fa5-b89f-5e22d952766f` |
| 14 | WCS – Bestandspflege Asien & Levante | `maintain_asia_east_sea_levant` | `prompts/maintain_asia_east_sea_levant.txt` | `30 7 * * 0` (So, 07:30) | 9 Tage | `c133761a-2085-5205-b42f-b3941c604517` |
| 15 | WCS – Bestandspflege USA West | `maintain_us_west` | `prompts/maintain_us_west.txt` | `0 11 * * 1` (Mo, 11:00) | 9 Tage | `39b78114-fb5a-510d-a7fc-9d93ee04ca57` |
| 16 | WCS – Bestandspflege USA Northeast | `maintain_us_northeast` | `prompts/maintain_us_northeast.txt` | `0 11 * * 2` (Di, 11:00) | 9 Tage | `f696cab7-e6bc-5957-9442-06bc7c07e405` |
| 17 | WCS – Bestandspflege USA Midwest | `maintain_us_midwest` | `prompts/maintain_us_midwest.txt` | `0 11 * * 3` (Mi, 11:00) | 9 Tage | `285996bf-d0ac-5bbe-8d20-ac19e3f9b584` |
| 18 | WCS – Bestandspflege USA South | `maintain_us_south` | `prompts/maintain_us_south.txt` | `0 11 * * 4` (Do, 11:00) | 9 Tage | `e01eda75-ada5-5dc9-8ea5-73baf6fc928c` |

---

## 3. Säule 2 – Discovery-Radar (1 Trigger, rotierend)

| # | Titel | `source` | Prompt-Datei | Cron (`Europe/Berlin`) | Intervall | Trigger-ID |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 19 | WCS – Non-WSDC Discovery-Radar | `radar_non_wsdc` | `prompts/radar_non_wsdc.txt` | `0 8 * * *` (Täglich, 08:00) | 48 h | `4bc8358d-1de3-53ed-a9d8-3253cc9b898b` |

---

## 4. Säule 3 – Spezial-Jobs (8 aktiv + 1 pausiert + 1 temporär)

| # | Status | Titel | `source` | Prompt-Datei | Zeitplan (`Europe/Berlin`) | Intervall | Modell | Trigger-ID |
| :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- | :-- |
| 20 | Aktiv | WCS – Regional-Radar (täglich) | `regional` | `prompts/update_regional.txt` | Täglich, 02:00 (`0 2 * * *`) | 36 h | Flash | `0f0ca2dd-d00e-5f3d-892c-3ec2bd4c5daa` |
| 21 | Aktiv | WCS – WSDC & Pro-Events | `wsdc_pro` | `prompts/update_wsdc_pro.txt` | Mo & Do, 03:00 (`0 3 * * 1,4`) | 8 Tage | Pro / Flash | `48e855f8-85dc-59b5-a35c-456fb5aafd5c` |
| 22 | Aktiv | WCS – Datenqualität & Anreicherung | `qa_enrichment` | `prompts/update_qa_enrichment.txt` | Di & Fr, 03:00 (`0 3 * * 2,5`) | 8 Tage | Pro | `ede8aeaf-946c-54af-9673-a04d2d24cc21` |
| 23 | Aktiv | WCS – WSDC Global | `wsdc_global` | `prompts/update_wsdc_global.txt` | So, 05:00 (`0 5 * * 0`) | 32 Tage | Flash | `4b844658-5363-510c-89e5-6673db59548e` |
| 24 | Aktiv | WCS – Pro-Radar Profile & Anreicherung | `pro_profiles` | `prompts/update_pro_profiles.txt` | Mi, 08:00 (`0 8 * * 3`) | 9 Tage | Pro | `48102781-5d3f-5e53-b99f-bc7ffe740f8a` |
| 25 | Aktiv | WCS – Europa-Rotation (wöchentlich) | `pro_dach_benelux`, `pro_eu_west`, `pro_eu_nord`, `pro_eu_ost_sued` | `prompts/update_pro_eu_rotation.txt` | Do, 07:00 (`0 7 * * 4`) | 35 Tage / Cluster | Flash | `6954ff4d-1e51-5e2a-a2f4-a9c3afc6a83b` |
| 26 | Aktiv | WCS – Weltweit-Rotation (wöchentlich) | `pro_oceania`, `pro_asia`, `pro_na`, `pro_latam_other` | `prompts/update_pro_global_rotation.txt` | So, 09:00 (`0 9 * * 0`) | 35 Tage / Cluster | Flash | `c761b91a-bd74-53be-a565-3759e604c304` |
| 27 | Aktiv | WCS – Weekly Top-1 Seeding-Worker | `seeding_weekly` | `prompts/update_seeding_weekly.txt` | Mo, 09:00 (`0 9 * * 1`) | 9 Tage | Flash | `dfafeaa1-d2b9-5079-be70-1d09d518d77f` |
| 28 | **Pausiert** | WCS – Prompt-Feedback & Triage | `feedback_triage` | `prompts/update_feedback_triage.txt` | Fr, 09:00 (`0 9 * * 5`, pausiert) | — | Pro | `d92e1417-cac9-4866-94ac-d2c6c650b098` |
| 29 | Temporär | Pro-YouTube-Highlights Erst-Rollout | `pro_videos` | `.github/workflows/sync-pro-videos.yml` | Täglich bis 06.01.2027 (`30 9 * * *`) | 9 Tage | Flash | `0d1f010c-109b-5776-b38a-2c3adcedec75` |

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
