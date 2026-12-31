# Design Doc: Anonymisierte WSDC-Community-Analytics & Zeitreihen-Datenbasis („Unser Datenschatz“)

> **Status:** Living Doc / Konzept — **Freigegeben am 30.12.2026 (`WCA-E1`–`WCA-E6` ✅; `WCA-E7` optional)**  
> **Stand:** 30.12.2026  
> **Scope:** Aufbau einer 100 % anonymen, zeitreihenfähigen WSDC-Forschungsdatenbasis im privaten Cloudflare-R2-Bucket (`wcs-private`) als Fundament für publikumstaugliche **WCS Data Stories** auf `https://sugarpush.dance/insights/*` und YouTube ([`@sugarpushdance`](https://www.youtube.com/@sugarpushdance))  
> **Verwandte Dokumente:** [`docs/wsdc-points-konzept.md`](./wsdc-points-konzept.md) · [`docs/cloudflare-r2.md`](./cloudflare-r2.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md) · [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md) · [`docs/backlog.md`](./backlog.md) · [`GEMINI.md`](../GEMINI.md)

---

## 1. Vision & Strategische Einordnung („Unser Datenschatz“)

Mit unserer Strategie **„Geschichten aus den Daten“** (`Pull` statt `Push`) haben wir mit Data Story #1 (`youtu.be/Uyj1_KLIoWI`, `/insights/wsdc-progression/`) bereits gesehen, dass echte Community-Fragen organische Neugier wecken – ohne Werbegefühl.

Die bisherige Datenbasis (`public/data/pro-wsdc-history.json`, ~235 internationale Pros) deckt jedoch nur die **Pro-Spitze** ab (*Survivorship Bias*). Fragen, die **60–80 % der weltweiten Tänzer:innen** direkt betreffen – wie *„Wie lange bleibt man wirklich in Novice?“*, *„Wächst der Novice-Bauch seit Corona?“* oder *„Ist Europa anders als Nordamerika?“* –, lassen sich nur mit einem Blick über den **gesamten WSDC-Nummernkreis (`1` bis ca. `29.400+`)** ehrlich beantworten.

### Erste Validierung aus der Vorschau-Stichprobe (30.12.2026, `n = 575`)
Bereits eine kleine geschichtete Zufallsstichprobe (`600` IDs, `575` gültige Profile, `0` Rate-Limits, `±4,1 %` Fehlermarge) lieferte überraschende Muster:
* **`63,0 %`** aller registrierten Tänzer:innen (**`62,1 %`** der aktiven 2023–2026) stehen in **Novice**.
* Bei Aufsteiger:innen liegt die typische Mitte ab dem **1. Novice-Punkt bis Intermediate** bei nur **`12,0 Monaten`** (vs. `10,0 Monaten` bei unseren Pros) – praktisch gleichauf zwischen Leader (`11,5`), Follower (`12,0`), Europa (`12,0`) und Nordamerika (`12,0`).
* In der Kohorte **`2015–2019`** sind jedoch **`32,7 %`** mit einem Median von nur **`2 Punkten`** inaktiv geworden – und jeder Zehnte braucht über **`3,4 Jahre`**.

Mit dem vollständigen, anonymen Zeitreihen-Datenschatz ersetzen wir Stichproben-Rauschen durch belastbare **Jahreskurven (`2010–2026`)**, Länder-/Kontinent-Schnitte und saubere Kohorten-Vergleiche.

---

## 2. Warum Cloudflare R2 statt Cloudflare D1? (Architektur & Free-Tier-Bilanz)

| Kriterium | **Cloudflare R2 (`wcs-private`)** *(Empfehlung)* | **Cloudflare D1 (`sugarpush-events`)** |
| :--- | :--- | :--- |
| **Free-Tier-Schreiblimit** | **1 Mio. Class-A-Ops / Monat** → 1 nächtlicher Snapshot = **~30 Writes / Monat** (`< 0,003 %`) | **100.000 `rows_written` / Tag** → 29.400 Tänzer + ~220.000 Ergebniszeilen + Indizes sprengen das Tageslimit sofort |
| **Free-Tier-Leselimit** | **10 Mio. Class-B-Ops / Monat** → 1 Datei-Read pro Sync = **~30 Reads / Monat** | **5 Mio. `rows_read` / Tag** → jede Auswertungs-Query scannt leicht 200.000+ Zeilen |
| **Speicherbedarf** | **~3–5 MB** gezipptes JSON (aus **10 GB Free Tier** = `0,05 %`) | Bläht die produktive Event-DB unnötig um ~250.000+ Forschungszeilen auf |
| **Ad-hoc-SQL / Auswertung** | Lokal oder in GitHub Actions in **`< 1 Sek.`** in In-Memory SQLite / DuckDB / Python ladbar | Kostet live D1-Reads & Index-Pflege bei jeder neuen Frage |
| **Betriebs- & Datenschutz-Trennung** | Strikte Trennung: Produktive Event-/Pro-DB bleibt schlank; Forschungs-Snapshot liegt privat ohne Public URL (**1-Datei-Löschung** jederzeit möglich) | Vermischt operative App-Daten mit pseudonymisierten Forschungsdaten in derselben Datenbank |
| **Laufzeitkosten** | **0 €** (`0` D1-Reads, `0` D1-Writes, `0` Worker-Calls) | Risiko auf Limit-Überschreitung & Konflikt mit `D1-Query-Sparsamkeit` (`GEMINI.md`) |

**Fazit:** D1 ist unsere *Single Source of Truth* für sich häufig ändernde, einzeln abgefragte App-Daten (Events, Kurse, Übersetzungen, Pros, Pinnwand). Ein kompakter, nur nachts aktualisierter Forschungs-Datensatz für Batch-Auswertungen gehört architektonisch sauber als **einzelnes komprimiertes Objekt (`wcs-private/wsdc-analytics/snapshot.json.gz`)** in den **privaten Cloudflare-R2-Bucket (`wcs-private`)**.

---

## 3. Zwei-Schichten-Datenschutz & Fairness-Leitplanken

### 3.1 Strikter Zwei-Schichten-Aufbau (DSGVO-sauber)
1. **Null-Namen-Regel (hart im Sync-Skript):** `first_name` und `last_name` aus der WSDC-Antwort werden direkt im Arbeitsspeicher verworfen und **niemals** auf Disk, in Logs, nach R2 oder nach Git geschrieben.
2. **Schicht 1 – Privater Forschungs-Snapshot (`wcs-private`, nicht öffentlich):**
   * Enthält numerische `wsdc_id` ausschließlich als technischen Update-Schlüssel plus Rolle, Division und Event-Punkte-Tupel.
   * **Keine** Public URL, **kein** Commit ins öffentliche Git-Repository, **kein** Export in D1 oder API-Endpunkte.
3. **Schicht 2 – Öffentliche Aggregat-JSONs (`public/data/wsdc-community-insights.json`, ~50–100 KB):**
   * Ausschließlich fertig berechnete Summen, Jahrestrends, Verteilungen und Gruppen **ab Mindestgröße `k ≥ 15` Tänzer:innen**.
   * Keine Rückschlüsse auf Einzelpersonen möglich – 100 % anonym und `Static-First` beim Build ausgeliefert.

### 3.2 Fairness gegenüber `points.worldsdc.com`
Die frühere Selbstbeschränkung in [`docs/wsdc-points-konzept.md`](./wsdc-points-konzept.md) (§ 7 & § 8, *„kein Bulk-Crawling“*) gilt weiterhin für öffentliche Einzelprofile, Live-Suche und D1. Für diesen **privaten, rein aggregierten Forschungs-Snapshot** dokumentieren wir bewusst eine faire, schonende Ausbaustufe:
* **`robots.txt`:** Auf `https://points.worldsdc.com/robots.txt` ist `Disallow:` leer (Abrufe sind nicht untersagt).
* **Transparenter `User-Agent`:** `SugarPush-Community-Analytics/1.0 (+https://sugarpush.dance)` — keine Verschleierung.
* **Striktes Tempo-Limit:** Maximal **~1–2 Requests/Sekunde**, gedeckelt auf **~2.100 IDs pro nächtlichem Lauf** (≈ 20 Minuten einmal täglich).
* **Sofortiger Sicherheitsabbruch:** Bei HTTP `429`, `403` oder wiederholten `5xx` bricht der Lauf sofort mit sauberem Resume-Cursor ab (kein Retry-Sturm).
* **Optionale Transparenz (`WCA-E7`):** Freundliche kurze Info-Mail an den WSDC-Kontakt über das gemeinnützige, werbefreie Community-Forschungsprojekt.

### 3.3 Ehrliche Datengrenze (0-Punkte-Prelims)
Die offizielle WSDC Registry erfasst ausschließlich **punktende Jack-&-Jill-Finals**. Punktelose Prelims davor oder dazwischen sind nicht enthalten. Auf ein Scraping kommerzieller Scoring-Portale wie `scoring.dance` verzichten wir bewusst (lückenhafte Event-Abdeckung & keine Forschungs-API). Diese Grenze wird in jeder Data Story offen benannt – und als ehrliche Community-Frage an die Zuschauer:innen zurückgegeben.

---

## 4. Minimales Datenmodell (Zeitdimension als Kern)

Nur **zwei kompakte Strukturen** genügen, um nahezu jede historische und aktuelle Frage zur WCS-Welt zu beantworten:

```json
{
  "generatedAt": "2027-01-15T04:15:00Z",
  "maxId": 29510,
  "events": {
    "276": ["DE", "EU", "Hamburg, Germany"],
    "222": ["PL", "EU", "Gdansk, Pomorskie, Poland"]
  },
  "dancers": {
    "18678": {
      "r": "L",
      "req": "ADV",
      "ry": 2026,
      "c": [
        [201903, 276, "NOV", "L", "4", 8],
        [201906, 222, "NOV", "L", "4", 8],
        [202403, 292, "INT", "L", "5", 6]
      ]
    }
  }
}
```

* **`events[eventId]`:** `[country_code, region (EU/NA/APAC/LATAM/OTHER), location_raw]` — einmalig normalisiert, erlaubt sofortige Kontinent- und Länder-Auswertungen.
* **`dancers[id]`:**
  * `r`: Dominante Rolle (`"L"` / `"F"`)
  * `req`: Aktuelle Pflicht-Division (`NEW`/`NOV`/`INT`/`ADV`/`ALS`/`CHMP`)
  * `ry`: `recent_year` (steuert das smarte rollierende Update!)
  * `c`: Kompakte Liste **beider Rollen** (Primary + Secondary) als `[YYYYMM, eventId, division, role, result, points]`.

**Warum genau diese Struktur unser größter Schatz ist:**
Weil jedes Ergebnis einen Monats-Zeitstempel (`YYYYMM`) trägt, können wir den **exakten Division-Stack für jedes einzelne Kalenderjahr (`2010–2026`) rekonstruieren**: Welche Division hatte jede:r aktive Tänzer:in *damals* in 2015 vs. 2019 vs. 2022 vs. 2026?

---

## 5. Schonender Sync- & Update-Plan (14-Tage-Aufbau + Rollierendes Update)

### Phase A – Einmaliger Aufbau (~14 Nächte)
* **GitHub Action (nächtlicher `cron`):** lädt `snapshot.json.gz` + `state.json` (Resume-Cursor) aus `wcs-private`.
* Fragt **~2.100 IDs** in schonendem Tempo (`~1–2 Req/s`, ≈ 20 Min.) ab, verwirft sofort alle Namen, speichert den aktualisierten Snapshot zurück nach `wcs-private`.
* Nach **14 Nächten** liegt der komplette, anonyme Vollbestand (~29.400 IDs, ~3–5 MB gezippt) sauber vor.

### Phase B – Smartes rollierendes Update (nie wieder alle 29.400 auf einmal!)
| Gruppe | Anteil ca. | Update-Strategie | Dauer / Last |
| :--- | :---: | :--- | :--- |
| **Neue IDs** (`> max_id`) | ~200–400 / Monat | 1× wöchentlich ab `max_id + 1` aufwärts tasten, bis 20 leere IDs in Folge | ~2 Min. / Woche |
| **Aktive Tänzer:innen** (`ry >= aktuelles Jahr − 2`) | ~10.000–12.000 | Rollierende Tages-Scheibe (~1.000 aktive IDs / Nacht → Voll-Refresh alle ~2 Wochen) | < 10 Min. / Nacht |
| **Historisch Inaktive** (`ry < aktuelles Jahr − 2`) | ~55 % der Registry | Nur 1–2× pro Jahr in ruhigen Scheiben gegenprüfen (fängt Comebacks auf) | vernachlässigbar |

Die öffentlichen Aggregat-JSONs (`public/data/wsdc-community-insights.json`) werden anschließend monatlich (oder bei neuen Data Stories) per Build-Skript frisch berechnet.

---

## 6. Publikumstaugliches Storytelling (Kein Statistik-Jargon!)

> **Verbindliche Sprachregel für alle `/insights/*`-Seiten & YouTube-Videos:** Normale Tänzer:innen sollen sich sofort wiederfinden – keine Lehrbuch-Begriffe in Überschriften, KPI-Karten oder Sprechertexten!

| Technischer Begriff *(nur in ausklappbarer Methodik-Box)* | Publikumstaugliche Formulierung *(UI & Video)* |
| :--- | :--- |
| `P25` | **„Das schnellste Viertel schafft es in …“** |
| `Median` / `P50` | **„Jeder Zweite braucht etwa …“** *(die typische Mitte)* |
| `P75` | **„Für drei von vier dauert es bis zu …“** |
| `P90` | **„Jeder Zehnte braucht über …“** |
| `IQR` (Interquartilsabstand) | **„Die typische Spanne für die meisten“** |
| `Left-Censoring` | **„Tänzer:innen, die schon vor Beginn der digitalen Liste aktiv waren“** |
| `Margin of error` | *(entfällt beim Vollbestand weitgehend; bei Stichproben schlicht „ungefähre Schwankung“)* |

### 5+ konkrete Data Stories aus demselben Datenfundament
1. **Der Novice-Stack & „Novice Hell“ im Zeitverlauf** *(Data Story #3, `/insights/novice-division/`)*: Wie groß ist Novice wirklich? Wächst der „Novice-Bauch“ über die Jahre? Dauert Novice heute wirklich länger als vor Corona? *(Bestätigt als **#1-Community-Frage auf `r/WestCoastSwing`**, 31.12.2026, `11 Upvotes` Top-Kommentar — inkl. konkretem Faktencheck zu **Leader vs. Follower** sowie **kleinen Events vs. Mega-Events** wie MADjam / The Open.)*
2. **🔥 Community-Request (`r/WestCoastSwing`, 31.12.2026): Länder-/US-Regionen-Split & „Small Events / Point-Chasing vs. Large Tiers“:** Direkt aus den ersten Reaktionen auf Data Story #1 entstanden — (a) Vergleich nach Heimatregion/Land (Europa vs. US West / East / Midwest / South vs. APAC, sauber angenähert über Event-Orte inkl. US-Bundesstaaten in `location_raw`), (b) Event-Größe (Tier 1–6 direkt aus `result` + `points` abgeleitet) & Turnier-Frequenz pro Jahr (*erreichen Vielstarter bei kleinen Events wirklich schneller All-Star als Tänzer:innen auf großen Tier-4/5-Events?*). Bleibt strikt sachlich bei belegbaren Registry-Daten (keine Judging-Spekulationen; blinder Fleck 0-Punkte-Prelims bleibt offen benannt).
3. **Die lebendige Divisions-Pyramide (`2012 → 2026`, mit Jahres-Slider!) & echte Flaschenhälse:** Vergleich aller Übergänge (`NEW→NOV`, `NOV→INT`, `INT→ADV`, `ADV→ALS`) über *alle* Tänzer:innen – wo verweilt man wirklich am längsten?
4. **Europa vs. Nordamerika & der globale WCS-Boom:** Wie hat sich die geografische Verteilung seit 2012 verschoben, und unterscheiden sich Regionen oder Rollen?
5. **Die Dual-Role-Welle:** Wie stark nimmt das Tanzen in beiden Rollen über alle Divisions hinweg zu (nicht nur bei Pros)?
6. **Turnier-Rhythmus & „Happy Social Dancers“:** Vielstarter vs. Gelegenheits-Starter – und warum es völlig normal ist, nach 1–3 Punkten einfach glücklich Social zu tanzen.

---

## 7. Entscheidungs- & Diskussionsprotokoll (`WCA-E1`–`WCA-E7`)

| ID | Thema | Status | Empfehlung / Festlegung |
| :--- | :--- | :--- | :--- |
| **`WCA-E1`** | **Speicherort Roh-Snapshot** | ✅ Entschieden (30.12.2026) | **Privater Cloudflare-R2-Bucket (`wcs-private`)** als `snapshot.json.gz` (~3–5 MB) statt D1 (`0` D1-Reads/Writes, kein Write-Limit-Risiko, saubere DSGVO-Trennung). |
| **`WCA-E2`** | **R2-Speicher & Token-Setup (0 neue Secrets)** | 🟡 Favorit: Option A (30.12.2026, finaler Check morgen) | **0 neue GitHub Secrets** über die **Cloudflare REST API** (`/accounts/{id}/r2/buckets/{bucket}/objects/{key}`) mit den bereits vorhandenen Secrets `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` (einmalige Prüfung im Cloudflare Dashboard: `Account → Workers R2 Storage: Edit` am bestehenden Token; keine S3-Keys, keine extra npm-Pakete). Klartext im öffentlichen `wcs-media` ist ausgeschlossen (öffentliches Git-Repo legt den Pfad offen + numerische `wsdc_id` ist DSGVO-pseudonymisiert). Zwei Optionen dokumentiert:<br>• **Option A (Favorit Rolf & Empfehlung):** Privater Bucket **`wcs-private`** (`WEUR`, ohne Public Domain), vom Sync-Skript beim 1. Lauf bei Bedarf automatisch per API angelegt — **0 neue Secrets, 0 manuelle Bucket-Klicks**, sauber privat, keine Key-Rotations-Abhängigkeit.<br>• **Option B (Alternative):** Bestehender Bucket **`wcs-media`** (z. B. `internal/wsdc-analytics.enc`), aber mit **AES-256-GCM** (`node:crypto`) verschlüsselt (Key per HKDF aus bestehendem GitHub Secret wie `ADMIN_API_TOKEN` abgeleitet) — **0 neue Buckets, 0 neue Secrets**, aber bei Secret-Rotation muss die Datei neu verschlüsselt werden. |
| **`WCA-E3`** | **Initiales Sync-Tempo** | ✅ Entschieden (30.12.2026) | **14 Nächte** à ~2.100 IDs (`~1–2 Req/s`, ≈ 20 Min./Nacht), transparenter `User-Agent`, harter Abbruch bei `429`/`403`/`5xx`. |
| **`WCA-E4`** | **Update-Rhythmus nach Aufbau** | ✅ Entschieden (30.12.2026) | Smartes rollierendes Update: neue IDs wöchentlich, Aktive (~2 Jahre) rollierend alle ~2 Wochen, historisch Inaktive nur 1–2× pro Jahr. |
| **`WCA-E5`** | **Datenschutz & Anonymisierung** | ✅ Entschieden (30.12.2026) | Strikte **Null-Namen-Regel** beim Fetch; öffentliche JSONs ausschließlich mit Aggregaten ab Mindestgruppe **`k ≥ 15`**. |
| **`WCA-E6`** | **Erste Live-Auswertung** | ✅ Entschieden (30.12.2026) | Publikumstaugliches `/insights/novice-division/` (4 Sprachen, OG-Bilder, SEO-Gate, Jahres-Slider ohne Statistik-Jargon) + YouTube Data Story #3. |
| **`WCA-E7`** | **Transparenz gegenüber WSDC** | Optional (offen) | Kurze, freundliche Info-Mail an WSDC über das werbefreie Community-Datenprojekt mit Hinweis auf das schonende Tempo. |

---

## 8. Umsetzungs-Phasen (Roadmap)

### Zero-New-Secrets Setup (~30 Sek., finaler Check morgen)
* **Einziger einmaliger Handgriff für beide Optionen:** Im Cloudflare Dashboard beim **bestehenden** `CLOUDFLARE_API_TOKEN` prüfen (und ggf. ergänzen), dass **`Account → Workers R2 Storage: Edit`** angehakt ist.
* **0 neue GitHub Secrets** (vorhanden: `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`), keine neuen D1-Datenbanken, keine Cloudflare-Pages-Änderungen, keine neuen npm-Pakete.
* **Warum nicht unverschlüsselt in `wcs-media`?** (1) Das GitHub-Repo `donkuleone/wcshannover` ist **öffentlich**, daher wäre jeder Dateipfad auf `https://media.sugarpush.dance/...` sofort sichtbar; (2) numerische `wsdc_id`s sind DSGVO-pseudonymisiert (auf `points.worldsdc.com` zum Klarnamen auflösbar).

| Aspekt | **Option A (Favorit & Empfehlung): `wcs-private` per Auto-Create** | **Option B (Alternative): `wcs-media` + AES-256-GCM** |
| :--- | :--- | :--- |
| **Neue GitHub Secrets** | **0** | **0** |
| **Manuelles Bucket-Anlegen** | **0 Klicks** (Skript legt `wcs-private` in `WEUR` ohne Public Domain selbst per API an) | **0 Klicks** (nutzt bestehenden Bucket `wcs-media`) |
| **Schutz trotz public Repo** | **Sauber privat** — ohne Token von außen nicht abrufbar | **Verschlüsselt** (`AES-256-GCM`, Key per HKDF aus bestehendem Secret z. B. `ADMIN_API_TOKEN`) |
| **Wartung** | Keine Besonderheiten; `wcs-private` steht wie in [`docs/cloudflare-r2.md`](./cloudflare-r2.md) vorgedacht bereit | Bei Rotation des genutzten Secrets muss die Datei einmal neu verschlüsselt werden |

### Sofort umsetzbar (auch schon vor dem Token-Check)
1. **Phase 1 – Sync-Pipeline & 14-Tage-Backfill:** `scripts/sync-wsdc-analytics.mjs` (inkl. `--dry-run`, `--local-dir`, Null-Namen-Filter, Resume-Cursor, `429`-Schutz & Pure-Node Cloudflare-REST-API + `zlib` R2-Client ohne S3-Keys/npm-Pakete) + `.github/workflows/sync-wsdc-analytics.yml` aufbauen; danach 14 Nächte ruhig laufen lassen.
2. **Phase 2 – Aggregations-Engine & Tests:** `scripts/build-wsdc-insights.mjs` berechnet aus dem R2-Snapshot die winzige, 100 % anonyme `public/data/wsdc-community-insights.json` (inkl. Vitest-Prüfung auf `k ≥ 15` und 0 Namen).
3. **Phase 3 – Publikumstaugliche Seite & Video:** `/insights/novice-division/` in 4 Sprachen (`EN`/`DE`/`FR`/`PL`) mit Jahres-Slider und Alltagssprache statt Statistik-Jargon bauen (inkl. `npm run og:all` & SEO-Integrity-Check) → danach YouTube **Data Story #3**.
