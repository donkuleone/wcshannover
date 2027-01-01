# WCS Hannover – Übersicht aller Automations

*Projekt: [wcs-hannover.de](https://www.wcs-hannover.de/)  •  Repo: [donkuleone/wcshannover](https://github.com/donkuleone/wcshannover)  •  Stand: 18.12.2026  •  Ist-Zustand: 14/14 Automations aktiv (Remote)*

## 1\. Überblick & Zielbild

Für die automatisierte Pflege des Google Sheets [WCS Region Hannover Events](https://docs.google.com/spreadsheets/d/1o-Ch6CUqoTkhTzzBKp9yQPDUae_hh8_sQsfkmf4Atv0/edit) sind insgesamt **14 geplante Antigravity-Automations** vorgesehen. Jede Automation zieht zuerst den aktuellen Stand des Repositories (`git pull`), liest die gemeinsame Regelbasis `prompts/sheet_rules.md` sowie ihren eigenen Fokus-Prompt und protokolliert das Ergebnis im Tabellenblatt `SyncLog`. Durch die zeitliche Entzerrung über alle Wochentage (Zeitzone `Europe/Berlin`) laufen alle Aufträge kollisionsfrei zueinander sowie zum 4-stündigen GitHub-Actions-Sync.

**Namenskonvention:** Alle Automations folgen einheitlich dem Schema **`WCS Hannover – <Thema> (<Rhythmus>)`**. Dieses Präfix steht verbindlich auch am Anfang jedes Trigger-Prompt-Texts („WCS Hannover – \<Thema\> (\<Rhythmus\>): ...“), damit per API angelegte Automations (die in der UI zunächst nur eine ID als Namen tragen) direkt per Copy & Paste sprechend benannt werden können. Alle 14 Automations sind im Automations-Tab als Remote-Jobs angelegt und aktiv (grün).

**Empfohlene Setup-Einstellungen in Antigravity (für alle 14 Automations):**

**• Ausführungsort: Remote (Cloud)** — läuft nachts zuverlässig unabhängig vom eigenen Rechner und hat direkten Zugriff auf `/home/antigravity/donkuleone/wcshannover` sowie die verbundenen Plugins (gsheets, github).

**• Konversationsmodus: Neue Konversation pro Lauf (New conversation each run)** — verhindert Kontext-Überlauf und unnötigen Token-Verbrauch, isoliert eventuelle Fehler pro Durchlauf und stellt sicher, dass jeder Lauf immer die aktuellen Regeln (git pull) sowie das Live-Sheet als Single Source of Truth nutzt.

**• Modell: Flash (Standard)** für den täglichen Regional-Radar, WSDC Global und alle 10 Social-Radar-Cluster (bestes Verhältnis aus Regel-Treue, Geschwindigkeit und Quota-Verbrauch). Für **Bestands-QA & Anreicherung** sowie optional **WSDC Europa & DE Pro-Events** (je 1×/Woche) empfiehlt sich **Pro** wegen der komplexen Prüf-, Text- und Verifikationsregeln. **Flash Lite** wird für diese 34-Spalten-Sheet-Workflows nicht empfohlen.

## 2\. Gesamtübersicht aller 14 Pflicht-Automations

Die folgende Tabelle listet den aktuellen Ist-Zustand aller 14 aktiven Remote-Automations inklusive Status, Namen, Prompt-Datei, realem Zeitplan (Europe/Berlin, laut Automations-UI) und fachlicher Zuständigkeit:

| \# | Status | Automation-Name | Prompt-Datei | Zeitplan (Europe/Berlin) | Was macht sie? (Klartext) |
| :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | Aktiv | WCS Hannover – Regional-Radar (täglich) · 02:00 | prompts/update\_regional.txt | Täglich, 02:00 (Remote) | Sucht täglich alle neuen & geänderten WCS-Kurse, Partys, Workshops und Festivals im 175-km-Radius um Hannover und hält sie aktuell. |
| 2 | Aktiv | WCS Hannover – WSDC & Pro-Events | prompts/update\_wsdc\_pro.txt | Mo & Do, 03:00 (Remote) | Pflegt alle offiziellen WSDC-Events in Europa sowie deutschlandweite Pro-Events (\> 175 km) mit Advanced+/All-Star/Champion-Gasttrainern. |
| 3 | Aktiv | WCS Hannover – Datenqualität & Anreicherung | prompts/update\_qa\_enrichment.txt | Di & Fr, 03:00 (Remote) | Prüft bestehende Einträge auf kaputte/Tracking-URLs, fehlende Enddaten, Mitgliedschafts-Infos, Zusatzspalten (Hotel, **globale WSDC-/Pro-Lineups**, Ticket-Status) und **`last_verified_at`**. **Verifizierungs-Abbau (seit 01.01.2027):** pro Lauf 40–60 Einträge ohne `lastVerifiedAt`, nach Quell-URL gruppiert, nächste 30 Tage zuerst. Zusätzlich setzt `POST /api/admin/events` bei Neuanlage mit `X-Run-Id` fehlendes `lastVerifiedAt`/`verifyStatus` automatisch (`applyAutoVerification`). |
| 4 | Aktiv | WCS Hannover – WSDC Global (1. & 15.) | prompts/update\_wsdc\_global.txt | So, 05:00 (wöchentlich, Remote) | Ruft alle offiziellen WSDC-Events außerhalb Europas direkt aus der WSDC-API ab und pflegt im Bestands-Pass **Trainer-Lineups** & **`last_verified_at`** nach. |
| 5 | Aktiv | WCS Hannover – Social-Radar DE-Nord-Ost (wöchentlich) | prompts/update\_socials\_nord\_ost.txt | Mo, 04:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials (\> 175 km) in Berlin, Brandenburg, MV, Sachsen, Sachsen-Anhalt, SH-Nord und Thüringen. |
| 6 | Aktiv | WCS Hannover – Social-Radar DE-West (wöchentlich) | prompts/update\_socials\_west.txt | Di, 04:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials (\> 175 km) in NRW (Rhein-Ruhr/Köln/Düsseldorf), Hessen (Rhein-Main), RLP und Saarland. |
| 7 | Aktiv | WCS Hannover – Social-Radar DE-Süd (wöchentlich) | prompts/update\_socials\_sued.txt | Mi, 04:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials (\> 175 km) in Bayern und Baden-Württemberg (z. B. München, Nürnberg, Stuttgart, Freiburg). |
| 8 | Aktiv | WCS Hannover – Social-Radar AT-CH (wöchentlich) | prompts/update\_socials\_at\_ch.txt | Mi, 06:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials in ganz Österreich (Wien, Graz, Linz, Salzburg etc.) und der Schweiz (Zürich, Basel, Bern etc.). |
| 9 | Aktiv | WCS Hannover – Social-Radar NL (wöchentlich) | prompts/update\_socials\_nl.txt | Do, 04:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials in den gesamten Niederlanden (Amsterdam, Utrecht, Rotterdam, Eindhoven, Den Haag etc.). |
| 10 | Aktiv | WCS Hannover – Social-Radar EU-West FR-BE-LU (wöchentlich) | prompts/update\_socials\_eu\_west\_fr\_be.txt | Fr, 04:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials in Frankreich, Belgien und Luxemburg (Paris, Lyon, Toulouse, Brüssel, Antwerpen etc.). |
| 11 | Aktiv | WCS Hannover – Social-Radar EU-West UK-IE-ES-PT (wöchentlich) | prompts/update\_socials\_eu\_west\_uk\_es.txt | Fr, 06:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials im Vereinigten Königreich, Irland, Spanien und Portugal (London, Dublin, Madrid, Barcelona, Lissabon etc.). |
| 12 | Aktiv | WCS Hannover – Social-Radar EU-Nord (wöchentlich) | prompts/update\_socials\_eu\_nord.txt | Sa, 04:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials in Nordeuropa / Skandinavien (Schweden, Norwegen, Dänemark, Finnland, Island). |
| 13 | Aktiv | WCS Hannover – Social-Radar EU-Ost (wöchentlich) | prompts/update\_socials\_eu\_ost.txt | Sa, 06:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials in Polen, Tschechien, Ungarn, der Slowakei und dem Baltikum (Warschau, Krakau, Prag, Budapest etc.). |
| 14 | Aktiv | WCS Hannover – Social-Radar EU-Süd (wöchentlich) | prompts/update\_socials\_eu\_sued.txt | So, 06:00 (Remote) | Sucht wöchentlich offene WCS-Partys & Socials in Italien, Slowenien, Kroatien, Rumänien, Bulgarien und Griechenland (Mailand, Rom, Ljubljana, Zagreb etc.). |
| 15 | Neu (Pilot) | WCS Hannover – Kurs-Radar DE (rotierend, wöchentlich) | prompts/update\_courses\_de.txt | So, 03:00 (Remote, Cron `0 3 * * 0`) | Pflegt 1 rotierendes DE-Cluster pro Woche (`> 175 km`: DE-Nord-Ost / DE-West / DE-Süd) inkl. strukturierter Kursfelder (§2b) & `source_lang = de`. |

Alle 15 Automations sind (bzw. werden mit #15) kollisionsfrei getaktet (mindestens 1–3 Stunden Puffer zwischen allen Läufen).

## 3\. Copy-&-Paste-Prompts für alle 14 Automations

Alle 14 Automations (alle 14 aktiv, Remote) verwenden dasselbe kompakte Prompt-Format. Kopiere für jede Automation den jeweiligen Namen, Cron-Ausdruck und grauen Prompt-Text direkt in das Prompt-Feld der Antigravity-Automations-UI:

Nr. 1 (Aktiv) — WCS Hannover – Regional-Radar (täglich) · 02:00  \|  Täglich, 02:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Regional-Radar (täglich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_regional.txt und führe den Auftrag vollständig aus.`

Nr. 2 (Aktiv) — WCS Hannover – WSDC & Pro-Events  \|  Mo & Do, 03:00 (Remote)  \|  Modell: Pro (oder Flash)

`WCS Hannover – WSDC Europa & DE Pro-Events (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_wsdc_pro.txt und führe den Auftrag vollständig aus.`

Nr. 3 (Aktiv) — WCS Hannover – Datenqualität & Anreicherung  \|  Di & Fr, 03:00 (Remote)  \|  Modell: Pro

`WCS Hannover – Bestands-QA & Anreicherung (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_qa_enrichment.txt und führe den Auftrag vollständig aus.`

Nr. 4 (Aktiv) — WCS Hannover – WSDC Global (1. & 15.)  \|  So, 05:00 (wöchentlich, Remote)  \|  Modell: Flash

`WCS Hannover – WSDC Global (1. & 15.): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_wsdc_global.txt und führe den Auftrag vollständig aus.`

Nr. 5 (Aktiv) — WCS Hannover – Social-Radar DE-Nord-Ost (wöchentlich)  \|  Mo, 04:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar DE-Nord-Ost (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_nord_ost.txt und führe den Auftrag vollständig aus.`

Nr. 6 (Aktiv) — WCS Hannover – Social-Radar DE-West (wöchentlich)  \|  Di, 04:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar DE-West (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_west.txt und führe den Auftrag vollständig aus.`

Nr. 7 (Aktiv) — WCS Hannover – Social-Radar DE-Süd (wöchentlich)  \|  Mi, 04:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar DE-Süd (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_sued.txt und führe den Auftrag vollständig aus.`

Nr. 8 (Aktiv) — WCS Hannover – Social-Radar AT-CH (wöchentlich)  \|  Mi, 06:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar AT-CH (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_at_ch.txt und führe den Auftrag vollständig aus.`

Nr. 9 (Aktiv) — WCS Hannover – Social-Radar NL (wöchentlich)  \|  Do, 04:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar NL (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_nl.txt und führe den Auftrag vollständig aus.`

Nr. 10 (Aktiv) — WCS Hannover – Social-Radar EU-West FR-BE-LU (wöchentlich)  \|  Fr, 04:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar EU-West FR-BE-LU (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_eu_west_fr_be.txt und führe den Auftrag vollständig aus.\n\nNr. 11 (Aktiv) — WCS Hannover – Social-Radar EU-West UK-IE-ES-PT (wöchentlich)  |  Fr, 06:00 (Remote)  |  Modell: Flash\n\nWCS Hannover – Social-Radar EU-West UK-IE-ES-PT (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_eu_west_uk_es.txt und führe den Auftrag vollständig aus.`

Nr. 12 (Aktiv) — WCS Hannover – Social-Radar EU-Nord (wöchentlich)  \|  Sa, 04:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar EU-Nord (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_eu_nord.txt und führe den Auftrag vollständig aus.`

Nr. 13 (Aktiv) — WCS Hannover – Social-Radar EU-Ost (wöchentlich)  \|  Sa, 06:00 (Remote)  \|  Modell: Flash\\n\\nWCS Hannover – Social-Radar EU-Ost (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet\_rules.md und prompts/update\_socials\_eu\_ost.txt und führe den Auftrag vollständig aus.\\n\\nNr. 14 (Aktiv) — WCS Hannover – Social-Radar EU-Süd (wöchentlich)  \|  So, 06:00 (Remote)  \|  Modell: Flash

`WCS Hannover – Social-Radar EU-Süd (wöchentlich): Dies ist ein geplanter Auftrag für das Google Sheet „WCS Region Hannover Events“. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_socials_eu_sued.txt und führe den Auftrag vollständig aus.`

## 4\. Ergänzende Jobs & On-Demand-Vorlagen

* **Nr. 16 (Aktiv, angelegt 22.12.2026, umgestellt auf D1 am 23.12.2026, Arbeitsteilung `YT-E5` & `WSDC-E8` am 30.12.2026) — WCS Hannover – Pro-Radar Profile & Anreicherung (wöchentlich) \\| Mi, 08:00 (Europe/Berlin) \\| Modell: Pro:** Pflegt pro Lauf 5–8 kuratierte Pro-/Trainer-Vollprofile (Prio 1: fehlende Profile mit den meisten Terminen, Prio 2: `updatedAtIso` älter als 180 Tage; **Fokus auf Bios, Taglines, `teachingFocus`, `communityVoices` & `sources`** — YouTube-`videoHighlights` laufen seit 30.12.2026 automatisch über `.github/workflows/sync-pro-videos.yml`). Die Profile liegen in **Cloudflare D1** (`pro_profiles`, Migration `017`); der Prompt schreibt per Admin-API `https://sugarpush.dance/api/admin/pro-profiles` (`Authorization: Bearer $ADMIN_API_TOKEN`, `X-Run-Id`), respektiert serverseitig erzwungene Schutzregeln (`is_manual`, `locked_fields`, Tombstone `removed` → HTTP `409`) und folgt der **WSDC-Widget-Arbeitsteilung (`WSDC-E8`, 30.12.2026)**: keine flüchtigen WSDC-IDs/Punktzahlen oder kurzlebigen „aktuell Division X“-Floskeln in Bios/Taglines, `wsdcSummary` dient als Fakten-Leitplanke. Am Ende stößt er `gh workflow run sync-events.yml` an (exportiert D1 → `public/data/pro-profiles.json` als Export-Artefakt, Commit, Deploy, Sync-Mail). Lauf-Protokoll in den Run-Analytics mit `source = pro_profiles` (erwartetes Intervall 9 Tage). Manuelle Pflege im Admin-Tab `https://sugarpush.dance/admin/?tab=pros`. Turnus: wöchentlich in der Aufbauphase, danach alle 2 Wochen bzw. monatlich. Steuerdatei: `prompts/update_pro_profiles.txt`. Prompt-Text: `WCS Hannover – Pro-Radar Profile & Anreicherung (wöchentlich): Dies ist ein geplanter Auftrag zur kuratierten Pflege der Pro- & Trainer-Profile für https://sugarpush.dance/pros/. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_pro_profiles.txt und führe den Auftrag vollständig aus (Schreiben per D1-Admin-API, Lauf-Protokoll mit source pro_profiles, am Ende gh workflow run sync-events.yml).`

* **GitHub Actions – Sync Pro YouTube Highlights (aktiv ab 30.12.2026, Do 08:15 UTC / 09:15 MEZ):** `.github/workflows/sync-pro-videos.yml` (`scripts/fetch-pro-youtube-highlights.mjs`, `source = pro_videos`, erwartetes Intervall 9 Tage in `EXPECTED_RUN_INTERVAL_HOURS`) prüft per YouTube Data API v3 (`YOUTUBE_API_KEY` via `X-Goog-Api-Key`-Header, graceful skip ohne Key) zuerst das günstige ~5-Unit-Voll-Audit und pflegt bis zu `75` Pros/Lauf (`max_quota = 8000`, `delay = 250 ms`, direkt nach dem 00:00-PT-Quota-Reset und sicher unter dem `Search Queries per day`-Limit; stoppt bei HTTP `429`/`403` Tageslimit sofort sauber) nach `YT-E1`–`YT-E6`: Prio 0 defekte Videos, Prio 1 Erst-Rollout (`videos_synced_at = ''`), Prio 2 Rotation (`> 90 Tage` mit Anti-Churn `≥ +25 %`). Respektiert `is_manual`, `locked_fields` und Tombstones, schreibt in `sync_runs`/`event_changes` und ruft bei Änderungen `export-d1.mjs` + `deploy.yml`. Design Doc: [`docs/pro-youtube-highlights-konzept.md`](./pro-youtube-highlights-konzept.md).

* **Nr. 17 (Pausiert am 26.12.2026, angelegt 24.12.2026) — WCS Hannover – Prompt-Feedback & Triage (wöchentlich) \| So, 18:00 (Europe/Berlin) \| Modell: Pro:** Automations-Feedback wird weiterhin zentral in D1 (`run_feedback`, Migration `020`) gesammelt und direkt oben im Admin-Tab `https://sugarpush.dance/admin/?tab=automations` (Alias `?tab=analytics`, mit `#<id>`-Referenz-Badge) angezeigt. Statt wöchentlicher automatischer PRs läuft die Triage ab dem 26.12.2026 **on-demand in gemeinsamen Chat-Sessions** direkt gegen D1 (`GET /api/admin/feedback?status=open`); `feedback_triage` wurde aus `EXPECTED_RUN_INTERVAL_HOURS` entfernt. Steuerdatei (derzeit pausiert): `prompts/update_feedback_triage.txt`.

* **Nr. 15 (Aktiv) — WCS Hannover – Weekly Top-1 Seeding-Worker (wöchentlich) \| Mo, 09:00 (Europe/Berlin):** Wählt anhand von public/data/events.json und prompts/seeding\_cooldown.json genau 1 priorisiertes europäisches Land pro Woche (Prio 1: 0 Socials → Prio 2: 1–2 Socials → Prio 3: 0 Events) und arbeitet es als Paket ab: Bei Prio 1/2 führt der Worker \<CC\>-SEED \+ \<CC\>-ORGS direkt ins Google Sheet aus, bei Prio 3 \<CC\>-CHECK \+ bei Treffern \<CC\>-SEED; neue Suchziele für \<CC\>-CLUSTER (prompts/update\_socials\_\*.txt) werden ausschließlich per Pull Request vorgeschlagen. Bei ≥ 1 neuem Event stößt er am Ende `gh workflow run sync-events.yml` an (Daten zeitnah live, Sync-Mail). Steuerdatei: prompts/update\_seeding\_weekly.txt.

Neben den oben genannten geplanten Antigravity-Automations gibt es drei weitere Komponenten im Gesamtsystem, für die ausdrücklich keine zusätzliche Antigravity-Automation angelegt werden muss:

* **On-Demand (keine Automation):** `prompts/update_socials_bundesland.txt` dient ausschließlich der manuellen Erstbefüllung einzelner Bundesländer, Kantone oder Regionen (z. B. Bayern, NRW, Wien, Paris) und wird nur bei Bedarf direkt im Chat gestartet.  
* **Nr. 18 (Aktiv, 24.12.2026; umgestellt auf 2×/Woche & Least-Recently-Run am 31.12.2026) — WCS [04 Pro EU] Europa-Rotation (2×/Woche) \| Mo & Do, 07:00 (`0 7 * * 1,4`, `Europe/Berlin`, Remote, Neue Konversation, Modell: Flash):** Statt 4 einzelne Automations anzulegen, rotiert der Dispatcher **`prompts/update_pro_eu_rotation.txt`** frequenzunabhängig per *Least-Recently-Run* (`GET /api/admin/runs`, Fallback `Math.floor(Date.now() / 604800000) % 4`) über alle 4 Cluster — jeder Cluster alle **2 Wochen**, max. 10 Events/Lauf, loggt unter der jeweiligen Cluster-`source`. Alle 4 `source`-Kennungen sind mit `24 * 18` Stunden Intervall in `EXPECTED_RUN_INTERVAL_HOURS` (`src/lib/runAnalytics.ts`) und `CRAWLER_SOURCES` (`src/lib/coverageScope.ts`) hinterlegt. Copy-&-Paste-Prompt: `WCS [04 Pro EU] Europa-Rotation (2×/Woche): Dies ist ein geplanter Auftrag zur rotierenden Pflege europäischer Non-WSDC Pro-Events in Cloudflare D1. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_pro_eu_rotation.txt und führe den laut Dispatcher zuständigen Cluster vollständig aus.` Einzel-Cluster-Dateien:
  * **`prompts/update_pro_dach_benelux.txt`** (`source = pro_dach_benelux`, `AT, CH, NL, BE, LU`)
  * **`prompts/update_pro_eu_west.txt`** (`source = pro_eu_west`, `FR, GB, IE, ES, PT`)
  * **`prompts/update_pro_eu_nord.txt`** (`source = pro_eu_nord`, `SE, NO, FI, DK, IS`)
  * **`prompts/update_pro_eu_ost_sued.txt`** (`source = pro_eu_ost_sued`, `PL, CZ, HU, SK, IT, SI, HR, EE, LV, LT, RO, BG, GR, BY, UA`)
* **Nr. 19 (Aktiv, 24.12.2026) — WCS [05 Pro Global] Weltweit-Rotation (wöchentlich) \| Jeden Sonntag, 09:00 (`Europe/Berlin`, `0 9 * * 0`, Remote, Neue Konversation, Modell: Flash):** Erweiterbarer Dispatcher **`prompts/update_pro_global_rotation.txt`** für Non-WSDC Pro-Events außerhalb Europas (gleiche `All-Star`/`Champion`/`2× Advanced+`-Definition, max. 8–10 Events/Lauf). **4 aktive Cluster (wöchentlich rotierend, jeder Cluster alle 4 Wochen, `24 * 35` h Intervall):** **`prompts/update_pro_oceania.txt`** (`pro_oceania`, `AU, NZ`), **`prompts/update_pro_asia.txt`** (`pro_asia`, `JP, KR, SG, TW, MY, TH, HK, ID, VN, PH`), **`prompts/update_pro_na.txt`** (`pro_na`, `US, CA`) und **`prompts/update_pro_latam_other.txt`** (`pro_latam_other`, `BR, AR, MX, CL, CO, IL, TR, AE, ZA`). Copy-&-Paste-Prompt: `WCS [05 Pro Global] Weltweit-Rotation (wöchentlich): Dies ist ein geplanter Auftrag zur Pflege globaler Non-WSDC Pro-Events außerhalb Europas in Cloudflare D1. Führe zuerst git pull im Repo /home/antigravity/donkuleone/wcshannover aus, lies dann prompts/sheet_rules.md und prompts/update_pro_global_rotation.txt und führe den aktiven Cluster vollständig aus.`
* **GitHub Actions Sync (bereits aktiv):** `.github/workflows/sync-events.yml` läuft automatisch alle 4 Stunden um :17 UTC sowie auf Zuruf (workflow\_dispatch / repository\_dispatch), synchronisiert D1 nach `public/data/events.json` und baut die Website neu. **E-Mail-Policy (seit 24.12.2026):** Keine Einzel-E-Mails mehr nach jedem Sync mit Änderungen — `sync-events.yml` mailt sofort **nur noch bei Fehlern**.  
* **Kombinierter Wochenbericht (Freitagmittag, aktiv seit 24.12.2026):** `.github/workflows/weekly-runs-digest.yml` (`scripts/send-weekly-runs-digest.mjs`) sendet jeden **Freitag um 11:00 UTC (12:00 MEZ / 13:00 MESZ)** **eine** gemeinsame E-Mail aus (1) allen Automation-Läufen der letzten 7 Tage (`GET /api/admin/runs?days=7&limit=500`, inkl. Fehlern & überfälligen Kurz-Intervall-Quellen) und (2) der vollständigen **Datenstatistik & dem Seeding-Report** (inkl. 7-Tage-Delta & Datenqualität). Trocken testbar per `workflow_dispatch` mit `dry_run` oder lokal via `node scripts/send-weekly-runs-digest.mjs --dry-run`.  
* **Datenbestand & Seeding-Dashboard (Web, bereits aktiv):** Das unverlinkte interne Dashboard (`noindex, nofollow`) ist jederzeit live abrufbar unter `https://www.wcs-hannover.de/admin/?tab=inventory` bzw. `?tab=seeding` (Alias `?tab=stats`). Der frühere separate Montags-Zeitplan in `.github/workflows/weekly-stats-report.yml` ist seit 24.12.2026 abgeschaltet (nur noch manuell per `workflow_dispatch` oder lokal via `npm run report:stats:dry`).

*WCS Hannover & Region • Automations-Übersicht • Stand 18.12.2026*  
