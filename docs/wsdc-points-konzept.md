# Design Doc: Automatisierte WSDC-Punkte & Turnierhistorie (`sugarpush.dance`)

> **Status:** Konzept / Living Doc (Entscheidungen `WSDC-E1` bis `WSDC-E9`)  
> **Stand:** 30.12.2026  
> **Scope:** Pro- & Trainer-Radar (`https://sugarpush.dance/pros/`) in Phase 1–3 · Optionale öffentliche WSDC-Punkte-Suche („Schweizer Taschenmesser“) in Phase 4 · Optionale WSDC-Aufstiegsanalyse & Pro-Insights (Level-zu-Level-Dauer)  
> **Verwandte Dokumente:** [`docs/backlog.md`](./backlog.md) · [`docs/cloudflare-d1.md`](./cloudflare-d1.md) · [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md) · [`GEMINI.md`](../GEMINI.md) · [`prompts/update_pro_profiles.txt`](../prompts/update_pro_profiles.txt) · [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md)

---

## 1. Ziel & Kontext

Im **Pro- & Trainer-Radar** (`https://sugarpush.dance/pros/`) pflegen wir aktuell **266 eindeutige Pros** (241 kuratierte Profile in `public/data/pro-profiles.json` + 25 weitere aus kommenden Terminen in `public/data/events.json`). Bisher fehlt eine automatisierte, verlässliche Anbindung an die **offizielle WSDC Points Registry** — `wsdcDivision` wird manuell/promptbasiert gepflegt (derzeit 195 gesetzt, 46 ohne Angabe), Punktzahlen und Turnierhistorien sind gar nicht vorhanden.

Ziele dieses Konzepts:
1. **Phase 1–3 (Pro-Radar):** Automatisierte, fehlersichere Synchronisation von **WSDC-ID, aktuellem Level (Leader/Follower getrennt), Punkteständen je Division und vollständiger Turnierhistorie** für alle aktiven Pros — `Static-First` ohne Live-Last auf D1 oder Cloudflare Workers.
2. **Phase 4 („Schweizer Taschenmesser“):** Eine eigenständige, optionale **öffentliche WSDC-Punkte-Suche** für beliebige Tänzer:innen (nicht nur Pros) mit Fortschrittsbalken zu den offiziellen WSDC-Aufstiegsgrenzen und optionaler Brücke zur Pinnwand.

### Produkt-Einordnung („Schweizer Taschenmesser“, 30.12.2026)

> *„Somit wird jetzt das Pro- und Trainerradar zu einem richtig krassen Killer-Feature und der Schweizer Taschenmesser-Gedanke für SugarPush wird noch deutlicher.“* (Rolf, 30.12.2026)

Die WSDC-Integration schließt die Lücke zwischen reinen Punkte-Datenbanken und Event-/Workshop-Kalendern: Auf `sugarpush.dance` entsteht ein geschlossener Kreislauf **Event → Lineup → Pro-Profil mit verifizierten WSDC-Punkten & Historie → nächstes Event** (in DE/EN/FR/PL, `Static-First`, ohne Account-Zwang). Mit der geplanten Phase 4 (öffentliche WSDC-Suche für beliebige Tänzer:innen per Edge-Proxy) schärft sich das „Schweizer Taschenmesser“-Profil weiter – bei klarer Abgrenzung gegen Multi-Dance-Feature-Bloat, aber ausdrücklich **ohne dogmatisches Tabu gegenüber einzelnen Anchor-Step-Funktionen**: Wenn weitere Features künftig dem holistischen Blick auf die West-Coast-Swing-Dimensionen dienen und daten-/wartungsseitig sauber tragbar sind, bleibt eine gezielte Übernahme bewusst offen (Rolf, 30.12.2026; Details siehe [`docs/sugarpush-vision.md`](./sugarpush-vision.md), §8.6 & §9).

**Einschätzung (KI-Co-Pilot, 30.12.2026):** Volle Zustimmung – Abgrenzung nur um der Abgrenzung willen wäre zu dogmatisch. Bewährte Ideen (wie WSDC-Punkte, Charts oder die Phase-4-Suche) lassen sich gezielt in unseren eigenen Event-/Pro-/Community-Kontext einbetten. Statt einer starren Tabu-Liste gelten für künftige Ideen aus der Anchor-Step-Welt drei pragmatische Prüffragen: (1) **Holistischer WCS-Mehrwert** für das Gesamtbild aus Events, Pros, Turnieren und Szene, (2) **Datenquelle & Wartbarkeit im 0-€-/Freizeit-Betrieb** (offene/strukturierte Quellen wie WSDC Registry, eigene D1-DB oder YouTube-Highlights vs. proprietäre Scoring-Portale wie EEPro/Scoring.dance oder manuelles Video-Tagging), und (3) **UX-Ruhe & Free-Tier-Grenzen** (schnell, ruhig, ohne Login- oder D1-Ballast).

---

## 2. Technische Quellenanalyse (live verifiziert am 30.12.2026)

Das Webformular auf `https://points.worldsdc.com/` nutzt im Browser ein Laravel-CSRF-`_token` und Session-Cookies. Live-Tests gegen die offiziellen Endpunkte zeigen jedoch, dass **kein `_token`, kein Cookie, kein API-Key und kein Captcha** erforderlich sind:

* **`https://points.worldsdc.com/robots.txt`:** `User-agent: *` mit leerem `Disallow:` — Abrufe sind nicht untersagt.
* **Endpunkt 1 – Namenssuche (Autocomplete):**
  ```text
  GET https://points.worldsdc.com/lookup2020/autocomplete?q=<ascii-name>
  ```
  * Antwortzeit: ~150–250 ms.
  * Beispielantwort: `[{"name":"Florian Gräbe (18678)","wscid":18678}]`.
  * **Wichtige Eigenheit (live geprüft):** Das Matching erwartet **ASCII-normalisierte** Namen ohne Umlaute/Akzente: `Florian Grabe` → Treffer, `Florian Gräbe` → `[]`. Vor jedem Lookup muss zwingend gefaltet werden (`NFD` + Diakritika entfernen, Sonderfälle `ø→o`, `ł→l`, `ß→ss`).
* **Endpunkt 2 – Vollständige Punkte & Turnierhistorie je WSDC-ID:**
  ```text
  POST https://points.worldsdc.com/lookup2020/find
  Content-Type: application/x-www-form-urlencoded
  Body: num=<wscid>
  ```
  * Liefert getrennt für **`leader`** und **`follower`**:
    * Offizielle WSDC-2020+-Einstufung (`dominate_role`, `dominate_required`, `dominate_allowed`, `dominate_role_highest_level`, `non_dominate_role_highest_level`, `recent_year`).
    * Alle Divisions (`CHMP`, `INV`, `ALS`, `ADV`, `INT`, `NOV`, `NEW`, `SOP`, `MAS`, `JRS`, `PRO`) mit `total_points`.
    * Die **komplette Event-Historie** (`competitions[]`: `event.id`, `event.name`, `event.location`, `event.date` z. B. `"December 2026"`, `result` `"1"`–`"5"`/`"F"`, `points`, `role`).
* **Messwerte realer Payloads:**
  * Beispiel Top-Champion Kyle Fitzgerald (`#7918`): ~39 KB roh → im kompakten Schema **6,3 KB roh / 1,5 KB gzip**.
* **Abgrenzung zu `anchorstep.dance`:**
  * Für WSDC-Punkte, Divisions und Punkteverlauf nutzt auch `anchorstep.dance` (`/dancers/<wscid>/stats`) diese offiziellen WSDC-ID-Daten.
  * **Grenze der WSDC Registry:** Dort stehen ausschließlich **punktende Jack-&-Jill-Ergebnisse**. Punktelose Prelims, Runden, Strictly-Ergebnisse und Partner:innen-Paarungen liegen dort **nicht** (diese stammen auf Plattformen wie Anchor Step aus Turnier-Scoring-Portalen wie EEPro/Scoring.dance und YouTube-Tagging).
* **Primary Role vs. Secondary Role (WSDC-Regel & API-Verhalten):**
  * `lookup2020/find` liefert explizit `dominate_role` / `short_dominate_role` (**Primary Role**) sowie `non_dominate_lookup` (automatische Einstufung der **Secondary Role**: WSDC empfiehlt 1 Division unter Primary, erlaubt bis zu 2 unter Primary — auch bei `0` Punkten in der Nebenrolle).
  * **Fachliche Konsequenz (Rolf, 30.12.2026):** Automatische Einstiegsrechte in der Nebenrolle ohne tatsächlich gesammelte Punkte haben keinen eigenständigen Aussagewert auf Pro-Profilen.
  * **Empirische Stichprobe auf unseren Pros (81 von 241 Profilen, 30.12.2026):**
    * **66/81 (81,5 %)** eindeutige Auto-Treffer (`0` ambiguous, `0` Fehler; 15 `not_found` wegen Kurznamen/Sonder-Slugs oder fehlendem Registry-Eintrag).
    * **Secondary-Role-Quote (eigene Punkte > 0):** **15/66 (22,7 %)** haben überhaupt Punkte in der Nebenrolle:
      * **7/66 (10,6 %)** auf Niveau `Advanced` oder höher (davon **3/66 = 4,5 %** `All-Star+`, z. B. Derek Leyva `ALS 80 / ALS 21`, Kyle FitzGerald `CHMP 15 / ALS 5`, Clément Turpain `ALS 60 / ADV 67`).
      * **8/66 (12,1 %)** nur in `Newcomer`/`Novice`/`Intermediate` (z. B. Rahel Greiner `ALS 9 / NEW 1`, Luisa Wang `ADV 12 / NOV 6`, Hélène Mickle `ALS 94 / INT 9`).
  * **Edge-Case `dominate_required` vs. `highest_level`:** Bei einzelnen Pros (z. B. Ariel Peck, Attila Kőbőri) liefert die Registry `dominate_required: "ALS"`, obwohl bereits 3–5 Punkte in `Champions` vorliegen. Der Parser in PR 1 muss beide Werte sauber trennen und in `wsdcSummary` sowohl die offizielle Pflicht-Division als auch die höchste Division mit Punkten abbilden.

---

## 3. Entscheidungs- & Diskussionsprotokoll (`WSDC-E1`–`WSDC-E9`)

| ID | Thema | Status | Festlegung / Offene Optionen |
| :--- | :--- | :--- | :--- |
| **`WSDC-E1`** | **Scope** | ✅ Entschieden (30.12.2026) | Start fokussiert auf das **Pro-Radar** (`https://sugarpush.dance/pros/`, aktuell 266 Pros). **Phase 4** als geplante Ausbaustufe für eine optionale allgemeine **WSDC-Punkte-Suche** („Schweizer Taschenmesser“), am 30.12.2026 geschärft (kombinierte Name-/ID-Suche, „Meine WSDC-ID“ lokal per `localStorage` ohne Login, Nebenrollen-Regelerklärer & Event-/Pro-Verzahnung; bewusst geparkt als Folgeprojekt nach den aktuellen Kern-Hausaufgaben). |
| **`WSDC-E2`** | **Visualisierung auf `/pros/<slug>/`** | ✅ Entschieden (30.12.2026) | Direkt in voller Form: **Division-Punkteübersicht** (getrennt nach Leader/Follower — **Secondary Role nur bei echten Punkten, `competitions.length > 0`**; siehe `WSDC-E6`) + leichtgewichtiger **Inline-SVG-Verlaufschart** (keine externe Chart-Library) + **ausklappbare Turnier-Tabelle** (lazy geladen) + Verknüpfung wiederkehrender Events zu kommenden Ausgaben in unserer DB. |
| **`WSDC-E3`** | **Übersichtskarten auf `/pros/`** | ✅ Entschieden (30.12.2026) | **`V2c` (ohne `+`)**: Ruhige Personen-Zeile direkt unter Name & Tagline mit Division-Badge, Punktzahl & Primary Role (`Leader`/`Follower`); bei vorhandenen eigenen Secondary-Role-Punkten (`> 0`) eine sauber linksbündige, leicht zurückgenommene 2. Zeile **ohne vorangestelltes `+`** (`[Division] X Pts · Rolle`). |
| **`WSDC-E4`** | **Auslieferungs-Architektur** | ✅ Entschieden (30.12.2026) | **Phase 1–3 (Pro-Radar) = Static-First:** Summary in `public/data/pro-profiles.json` (~+90 KB roh / ~20 KB gzip) + volle Historie in einer lazy-geladenen `public/data/pro-wsdc-history.json` mit deduplizierter Event-Tabelle (~500–800 KB roh / ~150–200 KB gzip; 0 Live-D1-Reads, 0 Worker-Calls).<br>**Phase 4 (allgemeine Suche für ~30.000 Tänzer:innen) = Edge-gecachter Proxy:** Cloudflare Pages Functions (`GET /api/wsdc-lookup`, `GET /api/wsdc-points?id=…`) mit `functions/api/_edgeCache.ts` (1–24 h Edge-Cache, 0 D1-Reads). |
| **`WSDC-E5`** | **Datenschutz, Korrektur & Opt-out** | ✅ Entschieden (30.12.2026) | Nutzt das bestehende `pro-edit-request`- & Tombstone-System (`removed = 1`) + neues Feld `hide_wsdc_points` in `pro_profiles`. Strikter Verwechslungsschutz: Auto-Accept nur bei exakt 1 übereinstimmendem ASCII-Treffer + Plausibilitätscheck, sonst `ambiguous` für Admin-Freigabe — niemals raten. |
| **`WSDC-E6`** | **Primary-/Secondary-Role-Regel** | ✅ Entschieden (30.12.2026) | Übersichtskarten (`/pros/`) zeigen immer die **Primary Role** (`dominate_role`) und gemäß `WSDC-E3` (`V2c`) eine dezente 2. Zeile für die **Secondary Role** ausschließlich bei eigenen Turnierpunkten (`> 0`). Keine Anzeige automatischer Einstiegsrechte (`non_dominate_lookup`) ohne Punkte — weder auf Karten noch auf Detailseiten. In Phase 4 (allgemeine WSDC-Suche) optional als ausklappbarer Regel-Hinweis zur Startberechtigung. |
| **`WSDC-E7`** | **Mindest-Division für Punkteanzeige im Pro-Radar** | ✅ Entschieden (30.12.2026) | **Option 1:** Alle verifizierten WSDC-Divisions anzeigen (auch `Intermediate`, `Novice`, `Newcomer`, konsistent zu `V2c`). Die bestehende Spalte `wsdc_division` bleibt für Top-3-Filter kompatibel (`Champion`/`All-Star`/`Advanced`). Die **Auto-Match-Grenze** liegt bei `≥ Advanced` in der Primary Role — Treffer unterhalb `Advanced` landen sicherheitshalber als `ambiguous`-Vorschlag zur Ein-Klick-Admin-Freigabe (Schutz vor Namensvettern). **Kuratierungs-Regel:** Kuratierte Vollprofile (`bioDe/En`, `taglineDe/En`, `videoHighlights`) nur ab WSDC `≥ Advanced` bzw. WSDC-/Pro-Event-Staff (`prompts/update_pro_profiles.txt`); lokale Coaches unterhalb `Advanced` erhalten ihre verifizierten WSDC-Punkte ohne KI-Bio und bleiben via `isProProfileIndexable()` sauber `noindex, follow`. |
| **`WSDC-E8`** | **Kuratierte Profiltexte vs. WSDC-Widget** | ✅ Entschieden (30.12.2026) | **Strikte redaktionelle Arbeitsteilung:** Keine flüchtigen WSDC-Punktzahlen, keine WSDC-IDs (`WSDC #…`) und keine schnell veraltenden „aktuell Division X“-Floskeln in `taglineDe/En` oder `bioDe/En` — all das steht bereits immer aktuell im Hero-Header & WSDC-Widget. Die Bios konzentrieren sich auf Hintergrund, Unterrichtsstil, Erfolge außerhalb von WSDC J&J (Classic/Showcase/Strictly/The Open/Hall of Fame), Rollen (Judge/MC/Studio) und zeitlose Einordnungen; `wsdcSummary` dient als Fakten-Leitplanke gegen Widersprüche. **Umgesetzt am 30.12.2026:** 18 Bestandsprofile in D1 bereinigt, 9 vorhandene FR/PL-Übersetzungen per `--slugs` nachgezogen sowie `prompts/update_pro_profiles.txt`, `prompts/sheet_rules.md` und alle 9 Pro-Event-Prompts aktualisiert. |
| **`WSDC-E9`** | **WSDC-Aufstiegsanalyse & Pro-Insights** | ✅ Umgesetzt (30.12.2026) | **Option A umgesetzt:** Eigener Hub **`/insights/`** + Data Story #1 **`/insights/wsdc-progression/`** (*„How Long Does It Take WCS Pros to Reach All-Star?“*) auf `sugarpush.dance` in **4 Sprachen (`EN`/`DE`/`FR`/`PL`)**, 100 % `Static-First` aus `public/data/pro-wsdc-history.json` (`0` D1-Reads, `0` Worker-Calls), inkl. Inline-SVG-Charts, vollem SSG-HTML, `CollectionPage`/`Article`+`BreadcrumbList` JSON-LD, `1200×630`-OG-Bildern (`insights.png`, `wsdc-progression.png`), SEO-Integrity-Gate & Smoke-Tests. Verlinkt im **Footer**, auf **`/pros/`** & **`/wsdc/`** (kein neuer Header-Menüpunkt). Details siehe § 8. |

---

## 4. Datenmodell & D1-Migration (`db/migrations/034_pro_wsdc_points.sql`)

Erweiterung der bestehenden Tabelle `pro_profiles` (`db/migrations/017_pro_profiles.sql`):

| Spalte | Typ | Bedeutung |
| :--- | :--- | :--- |
| `wsdc_id` | `INTEGER` (nullable) | `NULL` = noch ungeprüft · `0` = verifiziert „kein WSDC-Registry-Eintrag“ (verhindert endlose Wiederholungssuchen) · `> 0` = offizielle WSDC-ID |
| `wsdc_match_status` | `TEXT NOT NULL DEFAULT ''` | `''` \| `'auto_verified'` \| `'manual'` \| `'ambiguous'` \| `'not_found'` |
| `wsdc_candidates_json` | `TEXT NOT NULL DEFAULT '[]'` | JSON-Array von Kandidaten bei `'ambiguous'` für Ein-Klick-Admin-Freigabe |
| `wsdc_summary_json` | `TEXT NOT NULL DEFAULT ''` | Kompaktes JSON (~350 B/Pro): Primary/Secondary Role, `required`/`allowed`, Punktsummen je Rolle & Division, `recentYear`, `totalComps`, `syncedAt` |
| `wsdc_synced_at` | `TEXT NOT NULL DEFAULT ''` | ISO-Zeitstempel des letzten Abrufs |
| `hide_wsdc_points` | `INTEGER NOT NULL DEFAULT 0` | Opt-out-Flag (`1` = Punkte & Historie öffentlich ausblenden) |

### Statische Export-Dateien (`scripts/export-d1.mjs`)
1. **`public/data/pro-profiles.json`:** erhält pro Profil das optionale Feld `wsdcSummary` (nur wenn `hide_wsdc_points = 0` und `wsdc_id > 0`). Mehrgröße: ca. **+90 KB roh (~20 KB gzip)** → sofort verfügbar für `/pros/`, Filter und SSG (`src/lib/proSsg.ts`).
2. **`public/data/pro-wsdc-history.json`:** neue, **lazy-geladene** Datei (wird erst beim Öffnen einer Pro-Detailseite geladen, nicht auf `/pros/`). Kompakte Struktur mit deduplizierter Event-Lookup-Tabelle:
   ```json
   {
     "generatedAt": "2026-12-30T04:00:00Z",
     "events": { "238": ["Winter White", "Oslo, Norway"] },
     "pros": {
       "florian-graebe": {
         "id": 18678,
         "rows": [["2026-12", 238, "ADV", "L", "2", 8]]
       }
     }
   }
   ```
   Geschätzte Größe: **~500–800 KB roh / ~150–200 KB gzip** für ~270 Pros.
   *Skalierungspfad:* Ab > 1.500 Pros Umstellung auf 26 alphabetische Shards (`pro-wsdc-history-a.json` … `z.json`) oder direkt auf den Phase-4-Edge-Proxy ohne Frontend-Schemawechsel.

### D1- & Free-Tier-Bilanz (verbindliche Invariante aus `GEMINI.md`)
* **Öffentlicher Traffic (Phase 1–3):** **0 D1-Reads/Tag**, **0 Functions-Requests/Tag**.
* **Cloudflare Pages:** nur **+1 Datei** (Limit: 20.000 Dateien/Deploy, 25 MiB/Einzeldatei).
* **Wöchentlicher Sync:** 1× `SELECT` auf `pro_profiles` (~270 `rows_read`) + `batch`-`UPDATE` ausschließlich für echte Deltas (~5–30 `rows_written`/Woche).

---

## 5. 3-stufige Matching- & Sync-Pipeline

### Reine Logik (`src/lib/wsdcPoints.ts`)
Gemeinsame Helfer + Unit-Tests (Fixtures aus echten API-Antworten):
* ASCII-Normalisierung (`normalizeWsdcSearchName`) inkl. Sonderfällen `ø→o`, `ł→l`, `ß→ss` sowie deutsche `ae/oe/ue`-Variante (`normalizeWsdcGermanDigraphName`, z. B. *Katja Röß* → `katja roess`, *Bianca Schöttler* → `bianca schoettler`).
* Query-Builder (`buildWsdcAutocompleteQueries`) mit Klammerbereinigung und 2-Wort-Fallbacks für 3+-Wort-Namen (WSDC-Autocomplete-Eigenheit: z. B. *Maïna Vila Cobarsi* → `maina vila`) sowie exaktem Wortmengen-Abgleich (`findExactWsdcSuggestions`, auch für umgekehrte Reihenfolgen wie *Wee Tze Yi* ↔ *Tze Yi Wee* / *Benedetta Fighera* ↔ *Fighera Benedetta*).
* Parser & Kompakt-Serializer für `lookup2020/find` (Summary + deduplizierte Historie).
* Ableitung der aktuellen Hauptrollen-Division (`Champion` / `All-Star` / `Advanced`) zur automatischen Aktualisierung von `wsdc_division` (sofern nicht in `locked_fields` gesperrt).
* Offizielle WSDC-Schwellwerte (`NOV 16/30`, `INT 30/45`, `ADV 60/90`; bei `ALS`/`CHMP` kein Fortschrittsbalken).

### 3-Stufen-Matching („Im Zweifel niemals raten“)
1. **Bereits verknüpft (`wsdc_id > 0` mit `manual` oder `auto_verified`):** Kein Autocomplete mehr — direkt per `POST /lookup2020/find` aktualisieren. Zusätzlich `PRO_VERIFIED_WSDC_IDS` in `src/lib/pros.ts` für 5 verifizierte Fälle mit echten Namensvettern oder Bindestrich-/Tippfehler-Abweichungen (*Emily Huang* `#16071`, *Jessica McCurdy* `#1584`, *Matt Davis* `#10894`, *JP Masson* `#9229`, *Jean-Nicolas Winter* `#14904`); manuelles Admin-Flag `wsdc_id = 0` hat immer Vorrang.
2. **Automatische Erst-Zuordnung:**
   * Suche über `buildWsdcAutocompleteQueries()` inkl. Aliasen aus `PRO_ALIAS_DISPLAY_NAMES` und `PRO_WSDC_REGISTRY_ALIASES` (z. B. *Kenneth Rutland* → `Ken Rutland #12638`, *Nick King* → `Nicholas King #3961`, *Cameo McHenry* → `Cameo Cross #5748`, *Abi Vogels* → `Abigail Vogels #12720`, *Tren Veal* → `Trendlyon Veal #5372`); früher Abbruch bei erstem exakten Treffer.
   * **Auto-Accept (`auto_verified`) nur**, wenn **exakt 1** exakter Vor- & Nachnamens-Treffer (`findExactWsdcSuggestions`) vorliegt **und** die Plausibilität stimmt (z. B. mind. `ADV`/`ALS`/`CHMP` in einer Rolle oder konsistent mit dem bereits kuratierten `wsdcDivision`).
   * Alle anderen Fälle (0 Treffer, ≥ 2 Namensvettern, nur Teil-Matches ohne Alias, oder Level `< Advanced`) landen in `ambiguous` (inkl. Kandidatenliste) bzw. `not_found` — **keine automatische öffentliche Anzeige**.
3. **Admin-Freigabe (`src/components/AdminProProfiles.tsx` & `functions/api/admin/pro-profiles.ts`):**
   * Neues Feld `WSDC-ID` + Button „Bei WSDC prüfen“ (Live-Vorschau von Name & Divisionen vor dem Speichern).
   * Kandidatenliste für `ambiguous`-Fälle mit Ein-Klick-Bestätigung oder „Kein WSDC-Profil (`0`)“.
   * Respektiert `is_manual`, `locked_fields` und Tombstones (`removed = 1`).
   * Texte im Admin-UI zweisprachig (`ta()` + `ADMIN_EN` in `src/lib/adminI18n.en.ts`).

### Sync-Skript & GitHub Actions Workflow
* **`scripts/sync-wsdc-points.mjs`** (`--dry-run` / `--apply`):
  * Sequentiell (bzw. max. 2 parallel) mit ~400 ms Pause → ~270 Pros in ca. 2 Minuten.
  * Sprechender `User-Agent`: `SugarPushDance-ProSync/1.0 (+https://sugarpush.dance/pros/)`.
  * Abbruchschutz bei HTTP `429` / `5xx` / 5 Fehlern in Folge (bisheriger Datenstand bleibt unverändert).
  * Protokollierung in Run-Analytics (`source = wsdc_points`).
* **`.github/workflows/sync-wsdc-points.yml`:**
  * Zeitplan: **1× pro Woche** (Mittwoch 04:00 UTC, nachdem Ergebnisse von Wochenend-Events Mo–Mi eingetragen wurden) + manueller `workflow_dispatch`.
  * Commit & Deploy nur bei echten Änderungen (Delta-Check analog `scripts/export-d1.mjs`).
* **`prompts/update_pro_profiles.txt` *(✅ Umgesetzt am 30.12.2026)*:** Hinweis ergänzt, dass verifizierte `wsdc_id`-/`wsdcSummary`-Daten automatisch wöchentlich aktualisiert werden und nicht manuell überschrieben werden sollen, plus Arbeitsteilung Fließtext vs. WSDC-Widget (`WSDC-E8`).

---

## 6. Frontend, Mehrsprachigkeit (DE/EN/FR/PL) & SSG/SEO

### Pro-Detailseite (`src/pages/ProsPage.tsx`)
**Editorial Flow mit Sticky Jump-Bar (Konzept 1 + Soft-Pills Option 2, 30.12.2026):** `Hero → Sticky Jump-Bar → Über → Partner & Lineup → WSDC-Punkte & Turnierhistorie → Kommende Termine`. Klickbare Hero-WSDC-Badges sowie die unter dem Header haftende Jump-Bar (`sticky top-16 sm:top-20 z-30`, `data-pro-section-nav="true"`) im ruhigen **rahmenlosen Soft-Pill-Stil** (nur der aktive Abschnitt als gefüllte Marken-Pill konsistent zum restlichen Designsystem; `Über` · `Partner` · `WSDC-Punkte` ohne irreführende Karriere-Gesamtsumme · `Termine` mit leiser Zahl ohne Klammern) mit Live-Scrollspy springen direkt zu den vorhandenen Abschnitten; die Desktop-Seitenleiste *Reiseroute* weicht entsprechend nach unten aus (`lg:top-36`).

Abschnitt **„WSDC-Punkte & Turnierhistorie“** (alle 4 Sprachen `de`/`en`/`fr`/`pl`, Markenfarb-Inline-SVGs aus `src/lib/brandIcons.ts`, keine System-Emojis):
1. **Punkte-Überblick nach Rolle & Division** (sofort aus `wsdcSummary` sichtbar):
   * Kompakte Pill `WSDC #<id>` mit Ein-Klick-Kopieren der ID; offizieller Quellenlink `WSDC Points Registry ↗` (`points.worldsdc.com/lookup2020?q=<id>`, ID im Suchfeld vorausgefüllt) in der Fußzeile + Stand-Datum.
   * Getrennte Ansicht für **Leader** und **Follower** (**Primary Role** immer sichtbar; **Secondary Role** ausschließlich, wenn tatsächlich eigene Punkte (`competitions.length > 0`) vorliegen — keine Anzeige automatischer Einstiegsrechte ohne Turnierpunkte).
   * Kompakte Division-Karten (**Option C ohne Farbrahmen**, 30.12.2026): dezente Rollen-Gesamtsumme (`X Pts · Y Finals`) rechts in der Kopfzeile statt `Pflicht-Division`/`Required`-Jargon; alle Kacheln teilen denselben ruhigen Standard-Rahmen, die aktive/höchste Division-Kachel trägt das bekannte farbige Pill-Badge (`Champion`, `All-Star`, `Advanced`, `Intermediate`, `Novice`, `Newcomer`) aus der 6-Farben-Skala (`Invitational`, `Sophisticated`, `Masters`, `Juniors`, `Professional` als Zusatz-Pills).
   * Dezente Fortschrittsbalken für Divisions unterhalb All-Star (`NOV 16/30`, `INT 30/45`, `ADV 60/90`).
2. **Punkte-Historie** (lazy geladen aus `public/data/pro-wsdc-history.json`):
   * **Inline-SVG-Verlaufschart** (*„Cumulative Points Over Time“*, keine externe Chart-Library): In Einzelrollen (`Leader`, `Follower` und Single-Role-Pros) **Variante 4** auf linearer Monats-Zeitachse mit 6-farbigen vertikalen Meilenstein-Linien bis ans 2-reihig gestaffelte Kurz-Label (`NEW`–`CHMP`), Punkten auf der Kurve und interaktiven Datums-Pills (`MM/YYYY`) darunter; der `All`-Tab (Dual-Role) bleibt vorerst als Jahres-Summenkurve unverändert (Optionen `A1`–`A3` siehe unten).
   * **Ausklappbare Turnier-Tabelle:** neueste Ergebnisse zuerst, initial 8–10 Einträge mit „Alle X Ergebnisse anzeigen“ (`Monat/Jahr · Event · Division · Rolle · Platzierung · Punkte`). Bei aktivem Rollenfilter (`Leader`/`Follower`) auf Dual-Role-Profilen zeigt die Kopfzeile eine Rollen-Pill + `X von Y Ergebnissen`, und im geöffneten Bereich erscheint eine Filter-Hinweiszeile mit Ein-Klick-Reset (`Alle Y anzeigen`).
   * **Brücke zu unserem Event-Kalender:** Wiederkehrende Turniere (z. B. *Winter White*, *King Swing*, *Budafest*) werden — sofern bei uns gelistet — direkt auf die nächste Ausgabe verlinkt.
3. **Transparenz & Fairness:**
   * Quellenhinweis: *„Offizielle Daten der WSDC Points Registry (nur punktende Jack-&-Jill-Ergebnisse) · Stand: TT.MM.JJJJ“*.
   * Respektiert `hide_wsdc_points` sowie Korrektur-/Löschanträge über `pro-edit-request`.

### UX-Iterationen, Mockups & Design-Entscheidungen (30.12.2026)

Die interaktiven HTML-Mockups liegen als Conversation-Artefakte vor (`wsdc-pro-card-mockups.html`, `wsdc-pro-card-mockups-v2.html`, `wsdc-role-card-mockups.html`, `wsdc-chart-mockups.html`, `pro-page-layout-mockups.html`, `pro-jumpbar-mockups.html`). Hier sind alle bewerteten Optionen und finalen Festlegungen dauerhaft im Repo festgehalten:

| Bereich | Bewertete Optionen / Mockups | Entscheidung (30.12.2026) |
| :--- | :--- | :--- |
| **Übersichtskarten (`/pros/`)** (`WSDC-E3`) | v1: Ist-Zustand + Optionen **A–D** · v2: **`V2a`–`V2d`** auf realen Live-Daten (inkl. Secondary-Role-Stichprobe: 22,7 % mit eigenen Punkten) | **`V2c` (ohne `+`)** — ruhige Primary-Role-Zeile unter Name/Tagline, 2. Zeile ohne `+` nur bei echten Secondary-Role-Punkten (`> 0`). Medaillen-Icon wieder entfernt (zu unruhig). Profil-Header auf `/pros/<slug>/` konsistent im selben `V2c`-Stil zwischen Tagline und Termin-Zeile. |
| **WSDC-ID & Quellenlink** | **Option 1:** ruhige Copy-Pill `WSDC #<id>` oben (ohne `↗`) + ehrlicher Quellenlink `WSDC Points Registry ↗` (`points.worldsdc.com/lookup2020?q=<id>`, Feld vorbefüllt) in der Fußzeile · **Option 2:** Link direkt oben auf `?q=<id>` | **Option 1 umgesetzt** — `points.worldsdc.com` unterstützt keinen Auto-Submit-Deep-Link auf Profile; Kopieren oben + vorausgefüllter Quellenlink unten ist ehrlich und klar. |
| **6-Farben-Divisionsskala** | Bisher waren nur Top-3 farbig (`CHMP` Amber, `ALS` Teal, `ADV` Sky) und `NEW`/`NOV`/`INT` gemeinsam grau | **Einheitliche 6-Farben-Skala** (bewusst ohne Hannover-Pink) für Badges, Fortschrittsbalken und Chart-Meilensteine: **`NEW`** Slate (`#64748b`/`#94a3b8`) → **`NOV`** Emerald (`#059669`/`#34d399`) → **`INT`** Indigo (`#4f46e5`/`#818cf8`) → **`ADV`** Sky (`#0284c7`/`#38bdf8`) → **`ALS`** Teal (`#0d9488`/`#2dd4bf`) → **`CHMP`** Amber (`#d97706`/`#fbbf24`). |
| **Rollenkarten (`RoleCard`)** | `wsdc-role-card-mockups.html` (getestet an *Igor Pitangui*, *Florian Gräbe*, *Ariel Peck*): **Option A** (Division-Badge rechts in Kopfzeile, doppelte Info), **Option B** (farbig getönte aktive Kachel + linker Akzentstreifen), **Option C** (Gesamtsumme rechts + Pill-Badge & Farbrahmen in aktiver Kachel) | **Option C *ohne* farbige Umrandung umgesetzt** — `Pflicht-Division`/`Required` gestrichen (technischer Jargon, inkonsistent, schief bei Secondary Roles & Edge-Case *Ariel Peck*). Alle Divisions-Kacheln teilen denselben ruhigen Standard-Rahmen; allein das farbige Pill-Badge in der aktiven Kachel sorgt für Fokus und Wiedererkennung zum Hero-Header. |
| **Verlaufschart – Einzelrolle** (`Leader`, `Follower`, Single-Role-Pros) | `wsdc-chart-mockups.html` (getestet an *Igor Pitangui*, *Sara Mouchon* 2011–2012, *Kyle FitzGerald* 2010–2026, *Florian Gräbe*): **V1** (gestrichelte Linien + gestaffelte SVG-Labels ohne Pills), **V2** (farbig segmentierte Kurve nach Division + Pills darunter), **V3** (ruhige Marken-Kurve + gestrichelte Linien + interaktive Pills, ohne SVG-Labels), **V4** (Kombination aus V3 & V1) | **Variante 4 umgesetzt** — lineare Monats-Zeitachse (macht Pausen wie 2020–2021 sichtbar), ruhige Marken-Kurve, 6-farbige gestrichelte Meilenstein-Linien bis hoch ans automatisch 2-reihig gestaffelte Kurz-Label (`NEW`–`CHMP`), farbige Punkte auf der Kurve und interaktive Datums-Pills (`MM/YYYY`) darunter mit bidirektionalem Hover/Klick-Highlight. Überschrift in normaler Groß-/Kleinschreibung (*`Cumulative Points Over Time`*). |
| **Verlaufschart – `All`-Ansicht** (Dual-Role-Pros) | `wsdc-chart-mockups.html`: **A1** (Teal/Slate-Kurven + farbige Meilenstein-Punkte + Hover-Hilfslinie; ruhig, aber kleine Nebenrollen unten gequetscht), **A2** (Farbe = immer Division, Linienstil = Rolle durchgezogen/gestrichelt; konsistent, aber gemeinsame Y-Achse), **A3** (zwei synchronisierte Mini-Charts übereinander auf derselben linearen Zeitachse, *Small Multiples* mit eigener Y-Achse im V4-Stil — löst Farb-Kollision und Y-Achsen-Quetschung bei z. B. *Sara* `177 vs 14` / *Kyle* `243 vs 5`) | **Vorerst unverändert** (bisherige Jahres-Summenkurve bleibt aktiv). **`A1`–`A3` (Favorit: `A3`)** sind als optionale spätere Ausbaustufe in [`docs/backlog.md`](./backlog.md) vorgemerkt. |
| **Seitenaufbau & Jump-Bar (`/pros/<slug>/`)** | `pro-page-layout-mockups.html` (**Konzept 1:** Editorial Flow + Sticky Jump-Bar · **Konzept 2:** Tabs + Wert-Teaser · **Konzept 3:** 2-Spalten-Cockpit) & `pro-jumpbar-mockups.html` (**Option 1:** Unterstrich-Leiste · **Option 2:** Rahmenlose Soft-Pills · **Option 3:** Mit Divisions-Farbpunkt) | **Konzept 1 + Jump-Bar Option 2 (rahmenlose Soft-Pills) umgesetzt** — natürlicher Erzählfluss (`Hero → Über → Partner/Lineup → WSDC → Termine`) für freies mobiles Stöbern; aktiver Punkt konsistent zum Designsystem als gefüllte Brand-Pill, inaktive Punkte als ruhiger Text ohne Rahmen; `WSDC-Punkte` ohne irreführende Karriere-Gesamtsumme (Hero zeigt bereits die echte Division), `Termine` mit leiser Zahl ohne Klammern. |
| **Turnierhistorie – Rollenfilter-Anzeige** | Bei Dual-Role-Pros (z. B. *Igor Pitangui*) filtert der Chart-Umschalter `All | Leader | Follower` die Turniertabelle mit — ohne Hinweis wirkte es so, als fehlten frühere Divisionen | **Umgesetzt (30.12.2026)** — Filterung bleibt aktiv; sobald `Leader` oder `Follower` gewählt ist, zeigt `<summary>` eine Marken-Rollen-Pill + `X von Y Ergebnissen`, die geöffnete Tabelle eine dezente Filter-Hinweiszeile mit Ein-Klick-Reset (`Alle Y anzeigen`), der Aufklapp-Button nennt die aktive Rolle (z. B. `Alle 32 Follower-Ergebnisse anzeigen`). |

### SSG & SEO (`src/lib/proSsg.ts`)
* Die kompakte Division-/Punkte-Übersicht (`wsdcSummary`) wird als `<section data-wsdc-summary="true">` direkt ins **statische HTML** der Pro-Profilseiten gerendert (sichtbar für Crawler & Nutzer:innen), ohne die große Turnierhistorie ins HTML zu blähen — in derselben Reihenfolge wie die interaktive Seite (`Über → Schwerpunkte → Partner & Lineup → WSDC → Kommende Termine`). **Thin-Content-Schutz:** `isProProfileIndexable()` schneidet `<section data-wsdc-summary="true">` vor der 60-Wörter-Prüfung explizit heraus, damit reine WSDC-Zahlen allein keine bio-losen Trainer-Profile ungewollt auf `index, follow` heben.
* **Einheitliche Datenbasis ohne Kurse (Option A, 30.12.2026):** `isProEventVisible()` in `src/lib/pros.ts` schließt `kategorie: 'kurs'` (`courses.json`) zentral aus; `/pros/` lädt `includeCourses: false` (`1,75 MB` Ersparnis), `generateProProfilePages()` liest direkt `events.json`, und Kurs-Karten/-Seiten zeigen Trainernamen als reine Text-Chips ohne tote `/pros/`-Links. Dadurch arbeiten `/pros/`, SSG und `scripts/sync-wsdc-points.mjs` auf exakt derselben Event-Basis ohne Nur-Vornamen wie *Mel*.
* Bestehende SEO-Invariante (`scripts/check-seo-integrity.mjs`) bleibt unverändert erfüllt.

---

## 7. Ausbaustufe Phase 4 – Öffentliche WSDC-Punkte-Suche („Schweizer Taschenmesser“)

Für beliebige Tänzer:innen (ca. 30.000 Einträge in der WSDC Registry) ist ein vollständiges statisches Vorab-Exportieren weder sinnvoll noch fair gegenüber `points.worldsdc.com`. Deshalb arbeitet Phase 4 über einen **Edge-gecachten Proxy** (ohne D1):

* **Bewusste Abgrenzung & Leitplanke (30.12.2026):**
  * **Kein bloßer `points.worldsdc.com`-Klon & keine reine ID-Abfrage:** Kaum jemand kennt fremde WSDC-IDs auswendig; eine nackte ID-Eingabe mit Punktetabelle lohnt sich nicht gegenüber der offiziellen Quelle.
  * **Erstmalige Live-Upstream-Abhängigkeit:** Anders als das 100 % statische Pro-Radar in Phase 1–3 (`Static-First`) hängt die Live-Suche direkt an `points.worldsdc.com` (fällt oder ändert der Upstream-Endpunkt sich, pausiert nur diese Klinge).
  * **Kein Massen-SEO-Hebel:** ~30.000 fremde Tänzerprofile bleiben aus Datenschutz-, Thin-Content- und Cloudflare-Pages-Dateilimit-Gründen unindiziert (maximal *eine* Tool-Seite pro Sprache).
  * **Konsequenz & Priorisierung:** Die Klinge lohnt sich gezielt durch **Sugar-Push-Verzahnung**, bleibt **ruhig in der Navigation** (verlinkt aus `/wsdc/` und `/pros/`, kein neuer wuchtiger Hauptmenü-Punkt) und ist bewusst als **Folgeprojekt nach den aktuellen Kern-Hausaufgaben** geparkt (17 `ambiguous`-Pros, Pro-Sortierung nach Division, Hero-Trailer, Länderkennung bei Events, Automations-Sync).
* **Route (nur `sugarpush.dance`):** z. B. `/wsdc-points/` (EN) · `/de/wsdc-punkte/` (DE) sowie FR/PL-Pendants — inkl. `1200×630`-OG-Bildern via `npm run og:all` (`GEMINI.md`-Pflicht) und statischem Erklärtext (kein Thin Content im Index); Query-Parameter-Ansichten wie `?id=<wscid>` bleiben `noindex`.
* **Backend-Endpunkte (Cloudflare Pages Functions):**
  * `GET /api/wsdc-lookup?q=<name>` → `points.worldsdc.com/lookup2020/autocomplete` (ASCII-gefoldet, `withEdgeCache` aus `functions/api/_edgeCache.ts`, TTL z. B. **24 h**, `0 D1-Reads`).
  * `GET /api/wsdc-points?id=<wscid>` → `points.worldsdc.com/lookup2020/find` (`withEdgeCache`, TTL z. B. **1–6 h**, `0 D1-Reads`).
* **Features (inkl. Favorit von Rolf, 30.12.2026):**
  * **„Meine WSDC-ID“ lokal im Browser (`localStorage`, ohne Login, 0 D1-Reads — Favorit):** Einmal die eigene WSDC-ID merken → bei jedem späteren Besuch auf `sugarpush.dance` ohne Account sofort eigener Punktestand, Fortschritt zur nächsten Division und direkte Absprünge zu passenden kommenden WSDC-Events (optional später auch 2–3 gemerkte Freunde/Trainingspartner).
  * **Kombiniertes Suchfeld (Name *oder* WSDC-ID) + Umlaut-Toleranz & echte Deep-Links:** Nutzt den ASCII-/Digraph-Normalizer aus `src/lib/wsdcPoints.ts` (findet auch Umlaute/Akzente wie *Florian Gräbe*, wo `points.worldsdc.com` leer bleibt) und unterstützt direkt teilbare Links (`?id=<wscid>`, Parameter `noindex`).
  * **4-Sprachen-UX & Regel-Erklärer (DE/EN/FR/PL):** Wiederverwendung von getrennter Leader-/Follower-Ansicht, Division-Fortschrittsbalken (`NOV 16/30`, `INT 30/45`, `ADV 60/90`), V4-Verlaufschart und ausklappbarer Turniertabelle aus Phase 3 (`src/components/ProWsdcSection.tsx`), ergänzt um einen verständlichen Erklärer zur **Nebenrollen-Startberechtigung** (`non_dominate_lookup`: erlaubte vs. empfohlene Division statt roher Tabelle).
  * **Ökosystem-Verzahnung:** Wiederkehrende Turniere in der eigenen Historie verlinken direkt auf die nächste Ausgabe im Sugar-Push-Kalender; Treffer mit Profil im Pro-Radar zeigen einen Direktlink zu `/pros/<slug>/`; unter dem Punktestand ein kontextbezogener Absprung (*„Noch X Punkte bis `<nächste Division>` – nächste WSDC-Events ansehen“*); optional spätere **Brücke zur Pinnwand** (freiwilliger Lookup/Link zur WSDC-ID im `pairup`-Formular, `docs/backlog.md`).
* **Datenschutz / Fairness:** Keine Speicherung fremder oder eigener Tänzer:innen in D1 („Meine WSDC-ID“ bleibt rein clientseitig im `localStorage`, ohne Account), kein Bulk-Crawling, sauberes Edge-Caching schont `points.worldsdc.com`.

---

## 8. Ausbaustufe – WSDC-Aufstiegsanalyse & Pro-Insights (Level-zu-Level-Dauer)

Ergänzend zum Blick auf einzelne Pro-Profile (`§ 6`) und der optionalen Live-Suche (`§ 7`) beschreibt `WSDC-E9` eine **allgemeine, kondensierte Auswertung** aller bereits lokal vorliegenden Pro-Historien (`public/data/pro-wsdc-history.json`): Wie lange dauert der Weg von einer Division in die nächste (`NEW`/`NOV` → `INT` → `ADV` → `ALS` → `CHMP`), und wie viele punktende Finals liegen typischerweise dazwischen?

### Idee, Motivation & Community-Dynamik (Rolf, 30.12.2026)
* **Alleinstellung in der Szene:** Eine so konzentrierte, kondensierte und anschaulich visualisierte Auswertung dazu, wie lange Tänzer:innen im Durchschnitt bzw. Median von einem Level ins nächste brauchen, ist in der WCS-Szene bislang nicht bekannt. Das bietet hohes Potenzial als organischer **Link-/Share-Magnet** (Reddit, Facebook, Blogs), SEO-Beitrag und eigenständiges **YouTube-/Short-Video-Thema** — konkret verankert als Format-Säule *„Data Stories / Geschichten aus den Daten“* in [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md) (§ 6): Die ruhigen Daten-Clips machen diese tieferen Ansichten für die Szene erst aktiv entdeckbar und führen Besucher:innen ohne Werbe-Gefühl zum Weiterstöbern auf die interaktive Seite.
* **Pros als aktive Nutzer:innen & Multiplikatoren:** Pros sind nicht nur dargestellte Profile, sondern **selbst Nutzer:innen von `sugarpush.dance`**. Wenn sie ihre eigene Laufbahn (*„Wann bin ich eigentlich Advanced, All-Star oder Champion geworden?“*) transparent, schön visualisiert und im Kontext der gesamten Pro-Kohorte sehen, fördert das den Austausch der Pros untereinander über ihre Profile (Teilen, Vergleichen, organisches Wachstum und Profil-Feedback).

### Methodische Leitplanken (Abstimmung 30.12.2026)
* **Ehrlicher Stichproben-Rahmen (Pro ≠ Durchschnittstänzer:in):** `public/data/pro-wsdc-history.json` (Stand 30.12.2026: `217` Pros — `96` Champions, `90` All-Stars, `31` Advanced) bildet eine hochselektive internationale Pro-/Trainer-Kohorte ab (*Selection & Survivorship Bias*) und **nicht** „den durchschnittlichen Hobby-WCS-Tänzer“. Ein Bulk-Crawling der ~30.000 Registry-Profile für **öffentliche Einzelprofile oder D1** bleibt aus Fairness- und Datenschutzgründen ausgeschlossen *(Abgrenzung: Für einen schonenden, 100 % anonymen 14-Tage-Forschungs-Snapshot im privaten R2-Bucket ohne Namen — rein für aggregierte Zeitreihen & Data Stories — siehe das separate Living Doc [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md), `WCA-E1`–`WCA-E7`)*. Das Framing bleibt daher strikt ehrlich (z. B. *„Wie schnell schaffen es die Pros? Analyse von 217+ internationalen Pros“*) inklusive kompakter Methodik-Box.
* **Median + Interquartilsabstand (25.–75. Perzentil / IQR) vor Mittelwert:** Einzelne Ausreißer (15 Monate bis > 12 Jahre) ziehen den reinen Durchschnitt deutlich nach oben.
* **Saubere Kohorten-Bereinigung:** Auswertung in der **Primary Role** bei Einstieg in `NEW` oder `NOV` (`≥ 2008` für `ADV`/`ALS`/`CHMP`). Ausgeschlossen werden *Left-Censoring*-Fälle (`30` Pros, die vor digitaler Erfassung erst ab `INT`/`ADV`/`ALS`/`CHMP` in der Registry auftauchen) sowie historische Sonderfälle (`16` Legenden mit `CHMP`/`INV`-Punkten vor dem ersten `ALS`-Punkt).
* **Kontext-Faktoren explizit zeigen:**
  * **Corona-Knick (2020–2021):** Pandemiebedingte Turnierpause verzerrt Zeitfenster, die durch 2020–2021 laufen.
  * **WSDC-Regeländerung 2023:** Die Aufstiegsschwelle `ADV → ALS` wurde ab Januar 2023 von `45/60` (36-Monats-Fenster) auf `60/90` Punkte (lebenslang) angehoben — mit `2023` als Übergangsjahr für Bestandspunkte; ab `2024+` liegt jeder Aufstieg bei mindestens `60` Punkten *(Median bis 2023: `49` `ADV`-Punkte `n = 115` → ab `2024+`: `63` `ADV`-Punkte `n = 30`, `0` unter `60`)*.
  * **„Erster WSDC-Punkt“ ≠ „erster Tanztag“:** Die WSDC-Uhr startet erst mit dem ersten punktenden Finale — Trainingszeit und punktelose Prelims davor fehlen in der Registry.

### Empirische Live-Werte (`public/data/pro-wsdc-history.json`, `src/lib/wsdcInsights.ts`, Stand 30.12.2026, `217` Pros / `13.508` Finals / `308` Events)

| Meilenstein ab erstem WSDC-Punkt (`NEW`/`NOV`) | Stichprobe | **Median** | Typische Spanne (IQR, 25.–75. %) | Mittelwert | Punktende Finals davor (Median) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **→ Intermediate** *(alle `NEW`/`NOV`)* | `n = 185` | **1,0 J.** *(12 Mon.)* | 0,7 – 1,5 J. | 1,4 J. | **4** Finals |
| **→ Advanced** *(Start ≥ 2008)* | `n = 175` | **2,3 J.** *(28 Mon.)* | 1,7 – 3,8 J. | 3,1 J. | **11** Finals |
| **→ All-Star** *(Start ≥ 2008)* | `n = 145` | **4,4 J.** *(53 Mon.)* | 3,1 – 5,8 J. | 4,9 J. | **22** Finals |
| **→ Champion** *(Start ≥ 2008)* | `n = 61` | **7,3 J.** *(87 Mon.)* | 5,0 – 10,3 J. | 8,0 J. | **53** Finals |

*(Hinweis: „Punktende Finals davor“ nennt den Median über die jeweilige gesamte `NEW`/`NOV`-Kohorte; `leftCensoredExcluded = 31`, `legacyChmpBeforeAlsExcluded = 16`.)*

* **Stufe-zu-Stufe-Mediane (Primary Role, Startstufe ≥ 2008):** `NEW → NOV` **7 Mon.** (`n = 54`) · `NOV → INT` **10 Mon.** (`n = 174`) · `INT → ADV` **14 Mon.** (`n = 184`) · `ADV → ALS` **21 Mon.** (`n = 156`) · `ALS → CHMP` **39 Mon.** (`n = 73`).
* **Corona-Effekt (`NEW`/`NOV → ALS` & Jahresaktivität):** `2020`: **−77 %** (`189` Finals), `2021`: **−87 %** (`106` Finals) gegenüber `2019` (`829` Finals); Peak `2025`: **`1.415` Finals (+71 % vs. 2019)**. Pros, die `All-Star` bis März 2020 erreichten, lagen im Median bei **3,7 J.** (`44,5 Mon.`, `n = 92`); bei Zeitfenstern durch die Pandemie (Start `< 03/2020`, `ALS ≥ 07/2021`) sprang der Median auf **6,8 J.** (`81 Mon.`, `n = 41`, **`+3,0 J.`**).
* **Regeländerung 2023 (`ADV → ALS` `45/60 → 60/90` Punkte, ohne 36-Monats-Fenster, Übergangsjahr 2023):** Median der `ADV`-Punkte beim ersten `ALS`-Punkt sprang von **49 Pts** (bis 2023 inkl. Übergangsjahr, `n = 115`) auf **63 Pts** (ab `2024+`, `n = 30`, `0` unter `60`).
* **Leader vs. Follower nahezu gleichauf:** `ADV` Median **2,3 J.** (`28 Mon.`, `n = 82`) vs. **2,3 J.** (`28 Mon.`, `n = 93`) · `ALS` Median **4,3 J.** (`51 Mon.`, `n = 69`) vs. **4,5 J.** (`53,5 Mon.`, `n = 76`).
* **Dual-Role-Pros:** **23,0 %** (`50 / 217`) mit eigenen WSDC-Punkten in der Nebenrolle · **11,1 %** (`24 / 217`) sogar auf Niveau `Advanced` oder höher.

### Produkt-Entscheidung & Architektur *(✅ Umgesetzt am 30.12.2026)*
* **Option A umgesetzt (bewusst nicht unter `/data/insights/` wegen Repo-`data/`-Ordner & API-Anmutung):**
  * **Hub:** `https://sugarpush.dance/insights/` (`DE: /de/insights/`, `FR: /fr/insights/`, `PL: /pl/insights/`)
  * **Data Story #1:** `https://sugarpush.dance/insights/wsdc-progression/` (`DE: /de/insights/wsdc-progression/`, `FR: /fr/insights/wsdc-progression/`, `PL: /pl/insights/wsdc-progression/`)
  * **Positionierung:** Ruhiges, ehrliches Daten-Storytelling (*„Geschichten aus den Daten“*) statt Werbeteaser; stabile Abschnittsanker (`#overview`, `#milestones`, `#step-by-step`, `#covid-impact`, `#roles-and-rules`, `#methodology`) für künftige YouTube-Screencasts.
  * **Verlinkung (Header bewusst ruhig gehalten):** Footer-Tool-Link (`WCS Insights` / `Daten-Insights` / `Insights WCS` / `Analizy WCS`), kontextueller Hero-Banner auf `/pros/`, Outline-Pill auf `/wsdc/`, Breadcrumbs, statische Startseiten-/WSDC-Snapshots sowie `sitemap.xml` (4 Sprachen).
  * **SEO & Assets:** `src/lib/insightsSsg.ts` liefert volles statisches HTML + `CollectionPage`/`Article` + `BreadcrumbList` JSON-LD; `1200×630`-OG-Bilder (`insights.png`, `wsdc-progression.png`); harte Gates in `scripts/check-seo-integrity.mjs` & `tests/sugarpush-smoke.spec.ts`.
* **Option C (Synergie mit Phase 4):** Optionaler Pro-Median-Vergleichskorridor über der eigenen Verlaufskurve in Phase 4 („Meine WSDC-ID“) bleibt für später vorgemerkt.
* **Spätere Vertiefungs-Ideen:** Aufstieg in der Secondary Role, Saison-Peaks/Weltkarte, regionaler Vergleich (Europa vs. Nordamerika), Local Floors vs. WSDC.

### Architektur & Free-Tier-Bilanz
* **100 % Static-First:** Alle Kennzahlen werden direkt via [`src/lib/wsdcInsights.ts`](../src/lib/wsdcInsights.ts) beim Build (SSG) sowie im Browser aus `public/data/pro-wsdc-history.json` berechnet und aktualisieren sich damit automatisch mit dem wöchentlichen Sync — **`0` zusätzliche API-Calls an `points.worldsdc.com`**, **`0` D1-Reads**, **`0` Worker-Requests**.

---

## 9. Umsetzungs-Roadmap (PR 1–4 + optionale Ausbaustufen)

1. **Phase 1 – Core-Logik, Migration & Dry-Run-Abgleich *(✅ Umgesetzt auf `main` am 30.12.2026)*:**
   `db/migrations/034_pro_wsdc_points.sql`, `src/lib/wsdcPoints.ts` (+ Unit-Tests in `src/lib/wsdcPoints.test.ts` & `src/lib/proProfiles.test.ts`), `src/lib/pros.ts` (`wsdcSummary?` + `getProWsdcSearchAliases`), `src/lib/proProfiles.ts`, `scripts/sync-wsdc-points.mjs` (`--dry-run` Standard). **Initialer Live-Dry-Run (30.12.2026, 256 Pros, `0` Fehler):** `189` `auto_verified` (73,8 %) · `18` `ambiguous` · `47` `not_found` · `2` `skipped_single_name` (*Franzi*, *Marvin*). History-JSON: **`393,2 KB` roh / `65,5 KB` gzip** (`189` Pros, `305` Events). **Matcher-v2-Upgrade (30.12.2026, `0` Fehler):** `ae/oe/ue`-Digraphe, 2-Wort-Fallbacks, Wortreihenfolge, `PRO_WSDC_REGISTRY_ALIASES` & 5 `PRO_VERIFIED_WSDC_IDS` → **`217/256` `auto_verified` (+28; 84,8 % bzw. 85,4 % ohne 2 Nur-Vornamen)** · **`17` `ambiguous`** (`16` `below_auto_match_threshold` `INT`/`NOV`, `1` `partial_name_match`: Paar-Profil *Sean & Alyssa McKeever*) · **`20` `not_found`** · **`2` `skipped_single_name`**. **Manuelles Admin-Review abgeschlossen (30.12.2026, live in D1 bestätigt, `254` Profile):** `217` `auto_verified` · **`17` `manual`** · `20` `not_found` · **`0` `ambiguous`**.
2. **Phase 2 – Admin-Pflege & wöchentlicher Workflow *(✅ Umgesetzt auf `main` am 30.12.2026)*:**
   `functions/api/admin/wsdc-lookup.ts` (Admin-Live-Vorschau), WSDC-Erweiterung in `functions/api/admin/pro-profiles.ts` & `src/components/AdminProProfiles.tsx` (inkl. `ta()` + `ADMIN_EN`, `ambiguous`-Kandidatenliste mit Ein-Klick-Freigabe, `WSDC-ID`-Feld, Live-Check & `hideWsdcPoints`-Opt-out), `.github/workflows/sync-wsdc-points.yml` (Mittwoch 04:00 UTC + `workflow_dispatch`, ruft `sync-wsdc-points.mjs --apply` + `export-d1.mjs`).
3. **Phase 3 – Pro-Profil-UI & SSG *(✅ Umgesetzt auf `main` am 30.12.2026)*:**
   `src/components/ProWsdcSection.tsx` (Leader-/Follower-Karten, Fortschrittsbalken, lazy-geladener Inline-SVG-Verlaufschart aus `/data/pro-wsdc-history.json`, ausklappbare Turniertabelle mit Links zu kommenden Events, 4 Sprachen DE/EN/FR/PL), **`V2c` (ohne `+`)** auf Übersichtskarten in `src/pages/ProsPage.tsx` (zzgl. einheitlichem Kontinent-/Länder-Dropdown & Marken-SVG-Lupe `SEARCH_ICON_PATH` in `src/lib/brandIcons.ts`), kompakte `wsdcSummary`-SSG-Ausgabe in `src/lib/proSsg.ts` (aus Thin-Content-Wortzählung ausgenommen).
4. **PR 4 (Ausbaustufe) – Öffentliche WSDC-Punkte-Suche („Schweizer Taschenmesser“):**
   Edge-gecachter Proxy (`functions/api/wsdc-lookup.ts`, `functions/api/wsdc-points.ts`), kombinierte Name-/ID-Suche (DE/EN/FR/PL) mit Umlaut-Toleranz & `noindex`-Deep-Links, **„Meine WSDC-ID“** via `localStorage` (ohne Login), Nebenrollen-Regelerklärer (`non_dominate_lookup`), Event-/Pro-Brücken, OG-Bilder, SEO-Integrity-Check, optional Pinnwand-Verknüpfung.
5. **Ausbaustufe – WSDC-Aufstiegsanalyse & Pro-Insights (`WSDC-E9`) *(✅ Umgesetzt am 30.12.2026)*:**
   `src/lib/wsdcInsights.ts` (+ `src/lib/wsdcInsights.test.ts`), `src/lib/insightsSsg.ts`, `src/pages/InsightsHubPage.tsx` (`/insights/`) & `src/pages/WsdcProgressionPage.tsx` (`/insights/wsdc-progression/`) in 4 Sprachen (`EN`/`DE`/`FR`/`PL`), 100 % `Static-First` aus `public/data/pro-wsdc-history.json`, OG-Bilder `insights.png` & `wsdc-progression.png`, SEO-Integrity-Gate & Playwright-Smoke-Tests — Details siehe § 8.
6. **Ausbaustufe – Anonymisierte WSDC-Community-Analytics & Zeitreihen-Datenschatz (`WCA-E1`–`WCA-E7`, ✅ freigegeben am 30.12.2026):**
   Vollständiges Living Doc: [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md).
   * **Phase 0 *(✅ Umgesetzt am 31.12.2026)*:** **Option A** aktiv — **0 neue GitHub Secrets**; bestehendes `CLOUDFLARE_API_TOKEN` hat `Account → Workers R2 Storage: Edit`, privater Bucket **`wcs-private`** (`WEUR`, ohne Public URL) wird vom Sync-Skript automatisch per Cloudflare REST API angelegt.
   * **Phase 1 *(✅ Umgesetzt am 31.12.2026)*:** `src/lib/wsdcAnalytics.ts` (+ `wsdcAnalytics.test.ts`), `scripts/sync-wsdc-analytics.mjs` (Pure-Node Cloudflare-REST-API + `zlib`, `--dry-run`/`--local-dir`/`--check-r2`, Null-Namen-Filter + `assertSnapshotHasNoNames()`, Checkpoints alle `1.000` IDs, `429`/`403`-Schutz) & `.github/workflows/sync-wsdc-analytics.yml` (täglich 02:15 UTC + flexibles `workflow_dispatch`).
   * **Phase 2 *(✅ Umgesetzt am 31.12.2026)*:** `src/lib/wsdcCommunityInsights.ts` (+ `wsdcCommunityInsights.test.ts`), `scripts/build-wsdc-insights.mjs` & `mode=build-insights` → `public/data/wsdc-community-insights.json` (**reine Zählungen offen**, **Mediane ab `n ≥ 10`**, Novice Hell, Division-Stack `2012..heute`, US-Subregionen/Länder & Small- vs. Large-Event-Tiers).
   * **Phase 3 (Storytelling & Video):** Publikumstaugliches `/insights/novice-division/` in 4 Sprachen (Jahres-Slider, Alltagssprache statt `P90`/`IQR`-Jargon, OG-Bilder & SEO-Gate) → danach YouTube **Data Story #3**.

### Verifikations-Checkliste (für jeden PR)
* `npm run test:all` (Vitest + Build + Playwright) für beide Brands grün.
* SEO-Integrity (`scripts/check-seo-integrity.mjs`) grün — keine Thin-Content-Seiten, korrekte Titel/Meta-Budgets.
* D1-Query-Check: 0 öffentliche Live-Reads in Phase 1–3, 0 D1-Reads in Phase 4.
* Keine Hannover-Leaks in `dist-sugarpush/`.
* Doku-Sync in diesem Design Doc, `docs/backlog.md`, `docs/cloudflare-d1.md` und `GEMINI.md` im selben Commit.
