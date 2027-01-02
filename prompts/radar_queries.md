# Bewährte Suchqueries, Negativ-Filter & Watch-Hinweise für `radar_non_wsdc.txt`

*Single Source of Truth für landessprachliche Websuchen im wöchentlichen Discovery-Radar (`prompts/radar_non_wsdc.txt`). Extrahiert aus den bisherigen `prompts/update_courses_*.txt` und `prompts/update_socials_*.txt` (Stand 02.01.2027).*

> **Regel:** Diese Datei enthält **nur** Suchmuster, Ausschlüsse und Hinweise auf schwer erreichbare Quellen (Login/Bot-Check/Social-Media-Kanäle) — **keine** bekannten Standard-Domains (die prüft bereits wöchentlich `prompts/maintain_*.txt`).

---

## Rotation `0` — DACH (`DE > 175 km`, `AT`, `CH`, `LI`)
* **Standard-Queries (DE):**
  * `"West Coast Swing" (Kurs OR Tanzkurs OR Workshop OR Social OR Party) <Stadt> 2027`
  * `"WCS" (Practice OR Tanzabend OR "Open Floor") <Stadt> -Salsa -Lindy -Bachata`
* **Regional-Abgrenzung:** Alles `≤ 175 km` Luftlinie um Hannover gehört ausschließlich in `prompts/update_regional.txt`.
* **CH (Romandie / Tessin):** Zusätzlich FR- und IT-Begriffe nutzen (`cours`, `soirée`, `corso`, `serata`).
* **Erkenntnisse (02.01.2027):** `LI` (Liechtenstein) und `CH` Tessin/Lugano aktuell `[kleiner_markt]`. SPA/JS-Kandidaten nur bei Bedarf per Live-Browser prüfen: `wcs-vevey.ch`, `tanzzentrum-bodensee.com` (Dornbirn).

---

## Rotation `1` — Übriges Europa
* **Frankreich (`FR`):**
  * `"West Coast Swing" (cours OR école OR planning OR inscription OR soirée) <Stadt>`
* **Polen (`PL`):**
  * `"West Coast Swing" (kurs OR zajęcia OR grafik OR szkoła tańca OR impreza) <Stadt>`
  * Kleinere Städte beobachten (z. B. Toruń, Bydgoszcz, Nowy Sącz, Lublin, Rzeszów).
* **Niederlande / Belgien (`NL`, `BE`, `LU`):**
  * `"West Coast Swing" (les OR cursus OR dansschool OR social OR party) <Stadt>`
* **UK & Irland (`GB`, `IE`):**
  * `"West Coast Swing" (classes OR lessons OR social OR freestyle OR workshop) <Stadt>`
* **Nordeuropa (`SE`, `NO`, `FI`, `DK`, `IS`):**
  * `SE/NO/DK`: `"West Coast Swing" (kurs OR kurser OR dans OR social OR "fri dans") <Stadt>` (in DK auch `site:allevents.in/<stadt> "West Coast Swing"` gegenprüfen).
  * `FI`: `"West Coast Swing" (tanssikurssi OR kurssit OR tanssi OR ilta) <Stadt>`.
* **Osteuropa & Baltikum (`CZ`, `HU`, `SK`, `EE`, `LV`, `LT`, `UA`, `BY`, `MD`):**
  * `UA`: `"West Coast Swing" OR "Вест Кост Свінг" (Київ OR Львів OR Одеса OR Дніпро) 2027` (Telegram-Watch: `https://t.me/s/openairskyiv`; Achtung: „Bliss Point“ ist Kizomba, kein WCS!).
  * `MD`: `"West Coast Swing" (Chișinău OR Chisinau OR Moldova OR Кишинев)`.
  * `CZ/SK/HU`: `"West Coast Swing" (kurz OR tanfolyam OR tančírna OR party OR social) <Stadt>`.
* **Südeuropa (`IT`, `ES`, `PT`, `SI`, `HR`, `RO`, `BG`, `GR`, Balkan):**
  * `IT`: `"West Coast Swing" (corso OR lezioni OR scuola OR serata OR social) <Stadt>`
  * `ES`: `"West Coast Swing" (clases OR escuela OR fiesta OR social OR taller) <Stadt>`
  * `PT`: `"West Coast Swing" (aulas OR escola OR festa OR social) <Stadt>`
  * `GR` (Athen): Immer `-Georgia -UGA -"Athens, GA"` anhängen, sonst dominieren US-Treffer!
* **Erkenntnisse (02.01.2027):** `IE` (Dublin/Cork/Galway) & `PT` (Porto) stark Meetup/Reddit-lastig (`[social_only]`); `HR` (Zagreb) & `BG` (Plovdiv/Varna) außerhalb Split/Sofia aktuell `[kleiner_markt]`. watch: `wcsbir.com` (GB Birmingham → `passport.dance/book/wcsbir`), `wcsmalaga.es` (→ `taplink.cc/wcsmalaga`).

---

## Rotation `2` — Nordamerika (`US`, `CA`)
* **Standard-Queries:**
  * `"West Coast Swing" (classes OR lessons OR "social dance" OR weekly OR monthly) "<Stadt>" 2027`
  * `"WCS" (dance OR social OR beginner) "<Stadt>" -golf -PGA -NBA -NFL -NHL -Grizzlies -Flyers -Knicks -Lindy -Ballroom`
  * Bei **Memphis, TN** zusätzlich `-Florida -FL` anhängen.
* **Kanada (`CA`):**
  * Québec zusätzlich französisch: `"West Coast Swing" (cours OR soirée OR inscription) (Montréal OR Québec OR Sherbrooke)`.
  * *Hinweis:* `swingsherbrooke.com` hat oft SiteGround-Bot-Check (über Sekundärquellen prüfen).
* **USA (`US`):**
  * Fokus auf kleinere Städte & neue monatliche Social-Serien außerhalb der großen bekannten WSDC-Hubs.
* **Erkenntnisse (02.01.2027):** Buffalo (`NY`) sowie Regina, St. John's & Kingston (`CA`) aktuell `[kleiner_markt]` (Spillover Toronto/Guelph). `zeffy.com` (z. B. Steamboat Swings CO) liefert Cloudflare-Challenge bei `curl`.

---

## Rotation `3` — Ozeanien, Asien & Levante
* **Australien & Neuseeland (`AU`, `NZ`):**
  * `"West Coast Swing" (classes OR social OR party OR weekly) <Stadt> 2027`
  * **Community-Verzeichnisse:** `https://aussiewcs.com/` & `https://nzwcs.com/` *(Stand 02.01.2027: `simplyadelaidewcs.com.au` 403, `magneticdance.com.au` 404).*
* **Japan (`JP`):**
  * Immer **alle 4 Katakana-Schreibweisen** nutzen:
    `("ウエストコーストスウィング" OR "ウエストコーストスイング" OR "ウェストコーストスウィング" OR "ウェストコーストスイング") (レッスン OR 教室 OR 体験 OR パーティー OR ソーシャル) -ゴルフ -PGA`
  * Bekannte alte/inaktive Fallen ignorieren (`adc.caoco.net` Stand 2020, `jsdcwest.jimdofree.com` kein WCS, `arthurmurraytokyo.com` hinter Login, `Sudo Dance Creation` kein WCS). *Encoding-Hinweis:* `mambohompo.shisyou.com` nutzt Shift_JIS.
* **Südkorea (`KR`):**
  * `"웨스트코스트스윙" (수업 OR 강습 OR 클래스 OR 입문 OR 소셜 OR 파티) 2027`
  * Community-Verzeichnisse (oft Naver/Login): `https://swingdance365.com/ko/c/allstarwcs`, `https://swingdance365.com/ko/c/westiekorea`, `https://linktr.ee/SwingUniverse` (nur anlegen, wenn Adresse/Tag/Uhrzeit öffentlich verifizierbar sind!).
* **Taiwan & Hongkong (`TW`, `HK`):**
  * `("西岸搖擺" OR "West Coast Swing") ("Hong Kong" OR "香港" OR "Taiwan" OR "台灣" OR "Taipei" OR "台北") (class OR course OR 課程 OR 班 OR social) 2027 -PGA -pole -cruise -Danville`
  * *Hinweis:* *Arthur Murray Taiwan* nur aufnehmen, wenn konkrete buchbare Gruppenkurstermine öffentlich sichtbar sind. `HK`, `TH`, `VN`, `PH` aktuell stark `[social_only]`/`[rauschen]` (oft Monats-PNGs auf Social Media).
* **Israel (`IL`):**
  * `"ווסט קוסט סווינג" (תל אביב OR חיפה OR ירושלים OR מסיבה OR סושיאל OR סדנה) -site:bailaspot.com`
* **Türkei (`TR`) & Levante/Kaukasus:**
  * `"West Coast Swing" (İstanbul OR Ankara OR İzmir) (ders OR parti OR social OR workshop OR festival)` *(veraltete 1997-Seite `ee.bilkent.edu.tr/~dance/schedule/workshop.html` ignorieren).*
  * *Stand 02.01.2027:* `TR`, `CY`, `GE`, `AE` aktuell `[kleiner_markt]` / `[social_only]`; `AM` (Yerevan) ist über `wcs.am` erschlossen.

---

*Pflege: Neue wirksame Suchbegriffe, Negativ-Filter oder Bot-Check-Hinweise aus `POST /api/admin/feedback` (`prompt_gap` / `tool_hint`) hier ergänzen.*
