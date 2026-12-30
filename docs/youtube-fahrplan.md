# YouTube-Kanal-Fahrplan – `@sugarpushdance`

Lebendes Planungs- & Qualitäts-Dokument für den offiziellen YouTube-Kanal **`Sugar Push – West Coast Swing`** ([youtube.com/@sugarpushdance](https://www.youtube.com/@sugarpushdance)).

> **Stand (28.12.2026):** Kanal angelegt & komplett gebrandet (Assets, Texte, Keywords unter [`docs/assets/youtube-sugarpush/`](./assets/youtube-sugarpush/README.md)). Nach dem Release von **`v5.0.0`** ist der richtige Zeitpunkt zum Start — **aber erst nach gezieltem Polish der Live-App-Szenen und einer Audio-Glitch-Prüfung**.

---

## 1. Kanal-Strategie & Trennung

* **Kein Redaktionsdruck:** Ziel sind **3–5 ruhige, zeitlose EN-Videos** (mit **4 Untertitelspuren**: `.en.vtt`, `.de.vtt`, `.pl.vtt`, `.fr.vtt`) statt wöchentlicher Upload-Pflicht.
* **4-Sprachen-Matrix (festgelegt am 30.12.2026 — EN + DE als Tonspur, FR + PL als Untertitel):**
  * **Audio-Tonspuren (`Multi-Language Audio`):** **EN** bleibt die Original-Hauptspur (bündelt Views, Suche & Signale). Sobald YouTube Stufe 3 (*Erweiterte Funktionen*) die Spalte *Audio / Synchronisierung (Dub)* freischaltet, laden wir zusätzlich eine **eigene deutsche Tonspur (`-de-dub-for-en.m4a`, exakt auf die EN-Timeline getaktet, `-16 LUFS` inkl. Musikbett, `0 €` TTS aus vorhandenen DE-WAV-Backups)** auf demselben Video hoch — authentisch zu Rolf („Built in Hannover“ + international) und abdeckend für den großen DACH-Markt.
  * **FR & PL:** Bewusst **keine** KI-Stimmklon-Tonspur (Authentizität + keine Muttersprachler-Audio-QA), stattdessen immer saubere `.fr.vtt`- und `.pl.vtt`-Untertitel (+ optional übersetzte Titel/Beschreibungen). Echte FR-/PL-Tonspuren erst, falls künftig Community-Heroes sie selbst einsprechen.
  * **YouTube Auto-Dubbing:** Im Studio bewusst **deaktiviert** lassen (bzw. auf manuelle Prüfung stellen), damit keine generische KI-Stimme WCS-/WSDC-Begriffe verfälscht.
* **Klare Trennung zwischen Teaser-Filmen und Making-ofs:**
  * **Öffentlich & prominent (Kanal-Trailer / Hauptbereich):** Evergreen-Teaser für Tänzer:innen (*„Was bringt mir Sugar Push?“*).
  * **Getrennt (eigene Playlist *„Behind the Scenes / Making of“* oder initial *Nicht gelistet*):** Making-of- und Tagebuchvideos für Veranstalter:innen, Partner und Tech-Neugierige.
* **SEO-Wirkung & `sameAs`:** Sobald **1–2 gepolishte Videos öffentlich** sind, `https://www.youtube.com/@sugarpushdance` in `sameAs` (`JSON-LD`) ergänzen (kein Backlink-Juice wegen `nofollow`, aber starkes Vertrauens- & Markensignal).

---

## 2. Verbindliche Polish- & QA-Checkliste vor dem Upload

*Feedback & Befund vom 28.12.2026 — Grundsubstanz (Stimme, Tonspur, Inhalt) passt bereits sehr gut, aber **bevor** Videos live auf den Kanal gehen, werden folgende Punkte nachpoliert:*

1. **Live-App-Szenen mit Scrollen & klarem Fokus:**
   * Reine Stand-Screenshots wirken in App-Passagen oft statisch oder zeigen nicht exakt den Bereich, über den gerade gesprochen wird.
   * **Nacharbeit:** App-Szenen künftig als **sanfte Screencast-Clips mit gezieltem Scrollen/Hervorheben** (oder passend zugeschnittenem Zoom-/Fokus-Bildausschnitt) aufnehmen, sodass das Auge immer exakt dem Gesprochenen folgt *(Bild-Ton-Synchronitäts-Invariante)*.
   * Aufgezeichnete Seiten mit **blockiertem Umami-/Analytics-Tracking** capturen.
2. **Sprachglitches / abgeschnittene Wörter & Sätze prüfen:**
   * Einzelne TTS-Clips können abrupt enden oder kleine Schnitt-/Silben-Glitches enthalten.
   * **Nacharbeit:**
     * Alle betroffenen Segmente **einzeln komplett durchhören** (insbesondere Satzanfang und -ende).
     * Fehlerhafte Segmente gezielt neu generieren (nicht das ganze Video).
     * Kleine **Tail-Pause** (`~0,25–0,40 s` Stille bzw. weicher Fade-Out) prüfen, damit kein Wort hart abgeschnitten wirkt.
3. **Verbindliche Video-Invarianten gegenprüfen:**
   * Rolfs Stimme (`voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts`), Broadcast **`-16 LUFS`** EBU R128.
   * Tonalität: **ruhig, beruhigend, begeistert, begeisternd und neugierig — ohne Übertreibung**.
   * **Echtes offizielles Sugar-Push-Logo** (`public/brands/sugarpush/logo-512.png`).
   * **Web-/iOS-Encoding:** `1280×720`, 30 fps, `H.264 High @ L3.1`, `yuv420p`, `-g 60`, `+faststart`, `AAC 48 kHz Stereo`.
   * **4 Untertitelspuren** (`.en.vtt`, `.de.vtt`, `.pl.vtt`, `.fr.vtt`).
   * **Making-ofs zusätzlich:** Ehrliche KI-Co-Piloten-Reflexion vor dem Abspann.
4. **YouTube-Startbasis & Upload-Texte (`✅` 28.12.2026, verbindlich für alle Versionen):**
   * **Dediziertes, mobil-lesbares Thumbnail (`1280×720` PNG `< 2 MB`):** Automatisch durch `render_cards.py` / `build_final_broadcast.py` erzeugt (`{OUT_PREFIX}-thumbnail.png`) — hoher Kontrast, max. 3–4 fette Wörter, echter Live-App-Blickfang (WCS-Weltkarte), offizielles Logo, rechte untere Ecke frei fürs Laufzeit-Badge.
   * **Titel (`≤ 60 Zeichen`, Keywords vorn) & erste 2 Beschreibungszeilen:** Klickbarer Link `https://sugarpush.dance/` und Kern-Keywords direkt in Zeile 1–2 oberhalb von *„…mehr“*; fertiges Copy-&-Paste-Kit in [`docs/assets/youtube-sugarpush/README.md`](./assets/youtube-sugarpush/README.md).
   * **Direkter Einstieg ohne Vorgeplänkel:** Hook ab Sekunde `0:00,6`, echte Live-App ab `0:08`.

---

## 3. Veröffentlichungs-Fahrplan (Stufen)

| Phase | Video / Aufgabe | Sichtbarkeit | Status | Offener Bedarf / Hinweise |
| :--- | :--- | :--- | :--- | :--- |
| **Stufe 1 – Kanal-Start** | **#18 *YouTube-Debüt-Trailer v10* (2.000+ / 40+ Länder, 200+ Pro-Profile + Fernanda Dubiel `Rome, Italy` inkl. WSDC Points & Chart, „No cookies“-Fußzeile, neue 2×2-Hero-Karten, Dot-Cursor & 5,5-s-Endkarte)** (EN, `1:46 Min.`) als **Kanal-Trailer** *(+ Option-B-Web-MP4s EN `1:41` / DE `1:44`)* | Öffentlich | **v10 EN & DE (+ Option-B-Web-MP4s & `v10`-TTS-Backup-ZIP) fertig im Drive-Ordner `videos` (30.12.2026)** — `05_calendar_and_pros` neu vertont (`W-S-D-C points history` / `W-S-D-C-Punktehistorie`) + 5-Beat-Walkthrough inkl. WSDC `#12089` RoleCard & 6-Farben-Chart (`behavior: 'instant'`), `EN MP4: 1Kmjlh4NHmPnRnJuyHeb--5pnZOAJQkW-`, `EN Web: 1paMUvbsriuuTPrF4zDtCESPAPxHa5nBL`, `EN Thumbnail: 19ReMfR3iI5Dkb-DHsJeIfR52CsowX-7W`, `TTS-ZIP: 19zMtJB8TM_IUUzh3p_xXVjQzg5GH3iQ0`, `v1`–`v9` archiviert | **Öffentlich & als Kanal-Trailer aktiv (30.12.2026)** unter [`youtu.be/XGo4N7nsulI`](https://youtu.be/XGo4N7nsulI) nach Fernandas Okay; noch offen: Abspanne bei beiden Videos & Kommentar anpinnen ([`youtube-upload.md`](../scripts/video/sugarpush-youtube-trailer/youtube-upload.md) · [Sammel-Doc](https://docs.google.com/document/d/1j7x9am88FdkZQAhWabSfcvTXVl5-N0DhlvDdNndwylI/edit)) |
| **Stufe 2 – Vertrauen** | **`sameAs` (`JSON-LD`)** auf `https://www.youtube.com/@sugarpushdance` ergänzen | Repo / Build | **Umgesetzt (29.12.2026)** | In `SUGARPUSH_BRAND_CONFIG.seo.sameAs` (`Organization`-JSON-LD auf `sugarpush.dance` `/` & `/de/`; `check-seo-live.mjs` prüft Allowlist, Pro-Profile bleiben frei von Marken-`sameAs`) |
| **Stufe 3 – Feature-Kurzclips** | Fokussierte 45–60-s-Walkthroughs: **1) Local Communities & Organizers** *(Flyer-Submit, kostenlose Event-Landingpage ohne eigene Website, Embed)*, **2) Community Pinboard** *(Tickets, Mitfahrgelegenheiten, Zimmer, Partner)*, **3) BPM Counter & Practice** | Öffentlich | Offen (1–2 Wochen nach Stufe 1) | Gleicher Smooth-Scroll-Screencast-Standard wie `#18` + 5,5-s-Endkarte (siehe §5) |
| **Stufe 3b – Data Stories** | **„Geschichten aus den Daten“** (60–180-s-Mini-Daten-Essays auf Basis echter Live-Daten von `sugarpush.dance`, z. B. *„How Long Does It Take WCS Pros to Reach All-Star?“* (`WSDC-E9`), *„The West Coast Swing Iceberg: 92% Happens Away From WSDC“*, *Weltkarte/Saison-Peaks*, *Dual-Role-Pros*) | Öffentlich (eigene Playlist *„WCS Data Stories“*) | **#20 Folge #1 `v1` live (`youtu.be/Uyj1_KLIoWI`) · #22 Folge #2 `v1` EN & DE fertig im Drive-Ordner `videos` (30.12.2026):** **#22 EN** `1-X8SR3uup8MNe9aqWnGOxkD7q8JDh_I7` (`2:57 / 12,33 MB / -16,3 LUFS`), **DE** `1uXlvAmsj1ax030jFSAKjEFz6uQeVBfPE` (`3:03 / 13,35 MB / -16,3 LUFS`), Thumbnails EN `15rcqAkboXpDisi-TR4pajTjz_OgaDwtZ` / DE `1YrKZDF1l-kVNU9lPLTwMXXO8wQh1l2k7`, TTS-ZIP `17MT4qdjNjEm6MrEjNd6nDJeNQmkKyyp-` | **#22 bereit zum Upload** ([`youtube-upload.md`](../scripts/video/wcs-iceberg-data-story/youtube-upload.md) · [Sammel-Doc](https://docs.google.com/document/d/1j7x9am88FdkZQAhWabSfcvTXVl5-N0DhlvDdNndwylI/edit), Playlist *„WCS Data Stories“*, Endscreen `2:51–2:57`); #20 Upload-Kit: [`youtube-upload.md`](../scripts/video/wsdc-progression-data-story/youtube-upload.md) |
| **Stufe 4 – Behind the Scenes** | **#16 *Making of Sugar Push – Ep. 3 v3*** (`3:06 Min.`), **#14 *Swiss Army Knife*** (`1:44 Min.`, ohne Implementierungsdetails-Fokus im Hauptbereich) & **#15 *Letter from an AI*** (`1:19 Min.`) | Eigene Playlist (*„Behind the Scenes / Making of“*) oder initial *Nicht gelistet* | Im Drive (`#16`: `1Dryj7y4BbDMSPKxxxZuqENrUg2kZtxvV`, `#14`: `1xKDV15dAgO_j6vqDHy_XUVpSIiNUmWMP`, `#15`: `14yOkrE3aLycmrqBtUQ-rcW-ZfLDcMzXh`) | Bewusst getrennt vom Tänzer:innen-Hauptbereich; vor Veröffentlichung Audio/App-Szenen von `#16` & `#14` nachbessern |
| **Archiv / Alternative** | **#17 *One Floor at a Time*** (EN `1:47` / DE `1:44`) | Drive-Archiv | Im Drive (`1iNKD0hotvQsk7z-uQXau-9y4V7hbkQy3`) | Durch den Live-Screencast-Debüt-Trailer `#18` als Kanal-Trailer abgelöst |

* **★ Offizieller Mantra-Clip & Inspirations-Herzstück (`#14 Swiss Army Knife`, festgelegt 28.12.2026):** Video **#14** bringt das Motto und die Haltung von **`sugarpush.dance`** wie auch **`wcs-hannover.de`** auf den Punkt und dient als zentraler Kreativ-Kompass für alle künftigen Videos (insb. das emotionale **Signature-Outro + Tonspur** *„Whether down the street, every week, or traveling across the globe — Every floor matters. Welcome to Sugar Push.“* sowie das ruhige **Craft-Statement** *„High standards for speed and craft, with zero ads and zero noise.“*).
* **Option B (Website-Fassung `v10`, fertig im Drive-Ordner `videos`, 30.12.2026):** EN (`1paMUvbsriuuTPrF4zDtCESPAPxHa5nBL`, `1:41 / 9,55 MB / -16,2 LUFS`) & DE (`1ryqij-CH1Ww9HyiYyuoql9sNfIBgE1yo`, `1:44 / 9,35 MB / -16,3 LUFS`) enden sauber auf `07_outro` ohne `08_community_endscreen` — bereit für Abnahme, R2-Upload (`sugarpush/videos/`) & Hero-Einbindung auf `sugarpush.dance` (`index.html`). Details siehe [`docs/video-skripte.md`](./video-skripte.md).

---

## 4. Verbindlicher Produktions- & Polish-Standard *(Gold-Standard ab 28.12.2026)*

> **Vollständiges Playbook:** [`docs/video-skripte.md` – *Produktions-Standard für öffentliche & YouTube-Videos*](./video-skripte.md#produktions-standard-für-öffentliche--youtube-videos-live-screencast---qa-playbook-28122026) · **Referenz-Pipeline:** [`scripts/video/sugarpush-youtube-trailer/`](../scripts/video/sugarpush-youtube-trailer/) (`README.md`).

1. **Audio zuerst & 100 % glitchfrei abnehmen (+ WAV-Backup für Null-Euro-Re-Takes):** TTS ohne abschließendes `<short pause>` am Satzende erzeugen, automatisch auf `tail_rms`/`head_rms`/`cps` prüfen **und** jeden Einzel-Clip per `view_file` komplett abhören (liefert zugleich sekundengenaue Wort-Zeitstempel); Fehler gezielt per `--only=<id>` neu einsprechen; Mikro-Fades (`15 ms` In / `30 ms` Out) im Mix; abgenommene WAVs als ZIP im Drive sichern, damit UI-/Screencast-Updates danach **`0 €` TTS** kosten.
2. **Echte Live-Screencasts mit pulsierendem Marken-Dot-Cursor & vorab kuratierten Demo-Daten (`record_video_dir`, `1280×720`):** Analytics blockieren, passendes `locale` (`en-US`/`de-DE`, keine fremden Sprach-Banner), Lade-Flackern per exaktem `trim_start` wegschneiden, **verbindlichen runden Marken-Dot-Cursor („Product-Demo-Böppel“ in Markenfarbe + weißem Kontrastring, elastischer Klick-Impuls + Doppel-Puls-Welle, kein Desktop-Pfeil)** + Fokus-Halos + elementbasiertes Cubic-Ease-Smooth-Scrolling exakt auf die Wort-Zeitstempel takten. **Praxis-Checks vor dem Dreh:** kurze unbeschnittene Preis-Pills statt `…`-Freitexten, Zustands-UI immer im direkten **Kontrast** (z. B. konfliktfreier Einzeltermin direkt neben Konflikt-Box), echte ASCII-URL-Slugs (`home=zuerich`), Detailseiten immer bei `y = 0` starten, Leaflet-Zoom sanft in `mouse.wheel(0, -60)`-Einzelschritten.
3. **Visuelle Keyframe-Abnahme:** 3 Prüfbilder (`a_start`, `b_mid`, `c_end`) je Clip sichten; einzelne Szenen bei Bedarf per `--only=<scene>` nachjustieren.
4. **Broadcast, YouTube-Packaging & Reproduzierbarkeit:** Offizielles Marken-Logo, `-16 LUFS` EBU R128 (`ffprobe` + `ebur128`), Web-/iOS-Encoding (`H.264 High @ L3.1`, `-g 60`, `+faststart`), 4 `.vtt`-Spuren, **dediziertes mobil-lesbares `1280×720`-PNG-Thumbnail (`-thumbnail.png`, visuell geprüft)**, Keyword-Titel (`≤ 60 Z.`), klickbarer Link in Zeile 1–2 der Beschreibung, Auto-Bootstrap für das Musikbett, gedrosselter Drive-Upload (`sleep 2.5` + Retry bei 403) in den Standardordner **`videos`** (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`; ältere Stände/Voice-Model-Samples bleiben in `Google Voice Model`).
5. **Ruhige Community- & Abo-Einladung (Sugar-Push-Stil):** Kein lautes *„Smash subscribe“* und kein Unterbrechen des Flows mittendrin — stattdessen nach dem emotionalen *„Every floor matters. Welcome to Sugar Push.“*-Schlussakkord eine **ruhige 5,5-Sekunden-Endkarte** (`08_community_endscreen`) über dem ausklingenden Musikbett mit zeitloser Feedback-/Mitmach-Einladung (*„Missing an event, spotted a bug, or have an idea? Tell us anytime on sugarpush.dance or in the comments.“*) und freier rechter Fläche für YouTubes runden **`@sugarpushdance`-Abo-Button**; ergänzend ein freundlicher **angepinnter erster Kommentar** (`docs/assets/youtube-sugarpush/README.md`).
6. **Upload-Anweisungen parallel pflegen (`30.12.2026`):** Für jedes neue Video **beide** Ablagen im selben Zug erstellen/aktualisieren: (a) **`scripts/video/<slug>/youtube-upload.md`** im Git-Repo (1-Klick-Copy-Blöcke auf GitHub) und (b) das zentrale Sammel-Google-Doc **[`Sugar Push – YouTube Upload-Cockpit (alle Videos)`](https://docs.google.com/document/d/1j7x9am88FdkZQAhWabSfcvTXVl5-N0DhlvDdNndwylI/edit)** im Drive-Ordner `videos/YouTube` (`14nyGgTTmw-baC76f0HhlnU3d_pVXwoL0`, neuestes Video oben). Erst nach finaler persönlicher Abnahme auf `@sugarpushdance` hochladen und in [`docs/video-skripte.md`](./video-skripte.md) abhaken.

---

## 5. Redaktions- & Themenauswahl-Kompass für Kanalvideos *(festgehalten am 29.12.2026)*

Warum der erste Debüt-Trailer (`#18`) bewusst **vier Kernfunktionen** tief zeigt und Themen wie **Pinnwand**, **Event-Meldung / Flyer-Upload**, **Event-Landingpages für Communities ohne eigene Website** und **BPM-Counter** für eigene Folgevideos aufhebt:

1. **Der 95-%-vs.-5-%-Zielgruppenfilter (Tänzer vs. Veranstalter):**
   * Rund **95 %** der Erstbesucher auf `@sugarpushdance` sind normale Tänzer:innen mit einer Frage: *„Was bringt mir das heute Abend oder für mein nächstes Tanz-Wochenende?“* Der Trailer beantwortet genau diese Alltags-Reise von *jetzt* nach *später*: **Heute Abend (`Near me` / Suche / 4 Sprachen)** → **Weitblick (Weltkarte, 35 Länder & Polen-Zoom)** → **Jahresplanung (Tourline mit Preisen, Konflikten & Details)** → **Langfristiger Nutzen (Kalender-Abo & Pro-Reiseroute)**.
   * **Veranstalter- & Community-Features** (*Event in 30 Sek. per Flyer melden*, *kostenlose Event-Landingpage statt eigener Website*, *Embed-Widget*) sprechen gezielt die ~5 % Organisatoren & Community-Leader an. Im Tänzer-Trailer kurz angerissen werden sie keiner Seite gerecht — in einem eigenen **60-Sekunden-Video *„Sugar Push for Local Communities & Organizers“*** wirken sie zehnmal überzeugender und lassen sich direkt an Organisatoren verschicken.
2. **„Echt zeigen“ statt Feature-Aufzählung (*Touch of Tutorial*):**
   * Echte Live-Bedienung (Mausbewegung, Klick, Scroll, Ergebnis erkennen) braucht **12–16 Sekunden pro Feature**. In ~1:40 Min. passen genau **4–5 echte Feature-Momente**, ohne hektisch zu werden. Noch mehr Themen im selben Clip würden jedes Feature auf 4–5 Sekunden schrumpfen und genau die ruhige Sugar-Push-Wirkung zerstören.
3. **Das „Voller Raum“-Prinzip (besonders wichtig bei der Pinnwand):**
   * Startseite, Weltkarte, Tourline und Pro-Profile sind sofort randvoll mit **1.200+ echten Terminen in 35 Ländern** — der erste Klick liefert 100 % des Versprechens.
   * Die **Pinnwand** (Tickets, Mitfahrgelegenheiten, Zimmer, Tanzpartner) lebt dagegen erst richtig mit wachsender Community-Aktivität. Zu prominent im allerersten Trailer beworben, könnte sie in noch dünn besetzten Regionen falsche Erwartungen wecken — sie glänzt viel stärker in einem eigenen, klaren Video (*„Fair ticket resale, rides & roommates“*).
4. **Dramaturgie & Stoff für gezielte Folgevideos (Stufe 3):**
   * Der Kanal-Trailer bleibt der zeitlose **Appetizer**. Daraus ergeben sich ganz organisch 3 starke, kurze Folgevideos:
     1. **For Local Communities & Organizers** *(Event per Flyer melden, kostenlose Event-Landingpages ohne eigene Website, Embed)*
     2. **Community Pinboard** *(Tickets fair weitergeben, Mitfahrgelegenheiten, Zimmer & Tanzpartner)*
     3. **BPM Counter & Practice Tools** *(für Social Dancer, Trainer:innen & DJs)*
5. **Zeitlose Community- & Support-Brücke schon ab Video #1 (`v5`-Endkarte):**
   * *„Wir fangen gerade erst an“* altert nach einigen Monaten und gehört in den **angepinnten Kommentar** (jederzeit anpassbar).
   * *„Missing an event, spotted a bug, or have an idea? Tell us anytime on sugarpush.dance or in the comments“* ist dagegen **100 % zeitlos**, menschlich, fördert echte YouTube-Kommentare und schlägt bereits im Debüt-Trailer elegant die Brücke zu **Event melden & Mitmachen** — ruhig platziert als **5,5-Sekunden-Endkarte** *nach* dem emotionalen *Every floor matters*-Schlussakkord, mit freier rechter Fläche für YouTubes Abonnieren-Button.

---

## 6. Format-Säule „Data Stories / Geschichten aus den Daten“ *(festgehalten am 30.12.2026)*

* **Idee (Rolf, 30.12.2026):** Auf Basis der eigenen Daten (WSDC-Pro-Historien, 2.000+ Events, Weltkarte) eigenständige, leicht verdauliche Geschichten in kurzen Clips (ca. 60–160 s) erzählen — das macht tiefere Auswertungen und Schätze auf `sugarpush.dance` aktiv entdeckbar, die Besucher:innen beim ersten Stöbern auf der Website sonst leicht übersehen.
* **Strategischer Hebel (*Pull* statt *Push*):** Reine Feature-Tutorials sprechen vor allem bestehende Nutzer:innen an (*Push*). Datengetriebene Fragen aus der Szene (*„Wie lange brauchen Pros eigentlich bis All-Star?“*) ziehen neue Zuschauer:innen organisch an (*Pull*), regen zum Teilen und Diskutieren an und verweisen völlig ohne Werbe-Gefühl über Zeile 1 direkt auf die interaktive Seite zum Weiterklicken. Das Format passt ideal zur ruhigen, begeisterten und neugierigen Sugar-Push-Tonalität.
* **Konkrete Episoden-Roadmap (Reihe *„WCS Data Stories“*):**
  1. ***„How Long Does It Take WCS Pros to Reach All-Star?“*** (`WSDC-E9`, [`docs/wsdc-points-konzept.md`](./wsdc-points-konzept.md) § 8) — **Seite live & Video #20 `v1` öffentlich auf YouTube ([`youtu.be/Uyj1_KLIoWI`](https://youtu.be/Uyj1_KLIoWI), 30.12.2026)!** Live-Seite: [`https://sugarpush.dance/insights/wsdc-progression/`](https://sugarpush.dance/insights/wsdc-progression/) (Hub: [`/insights/`](https://sugarpush.dance/insights/)) · **EN MP4:** `1sSAWN38gtFpEEPYntDn9TS6k-NE1fbcO` (`2:38 / 9,93 MB / -16,2 LUFS`), **DE MP4:** `1gsuEoD1tz93bMfypWCHfxkNDt6j2UwlM` (`2:42 / 10,30 MB / -16,2 LUFS`), **TTS-Backup:** `1fvGgbSLIFguvgd58fu-qxZCn1WT4_ILq` — Median `2,3 J.` bis `ADV`, `4,4 J.` bis `ALS`, `22` punktende Finals, Corona-Knick (`2020`: `−77 %`, `2021`: `−87 %`, Kohorten-Differenz `~+3,0 J.`), Regeländerung 2020 (`45 → 60` `ADV`-Punkte) & `23 %` Dual-Role-Pros.
  2. ***„The West Coast Swing Iceberg: 92% Happens Away From WSDC“*** — **Video #22 `v1` EN & DE fertig & geprüft im Drive-Ordner `videos` (30.12.2026)!** Zielseite: [`https://sugarpush.dance/world-map/`](https://sugarpush.dance/world-map/) (`/de/weltkarte/`) · **EN MP4:** `1-X8SR3uup8MNe9aqWnGOxkD7q8JDh_I7` (`2:57 / 12,33 MB / -16,3 LUFS`), **DE MP4:** `1uXlvAmsj1ax030jFSAKjEFz6uQeVBfPE` (`3:03 / 13,35 MB / -16,3 LUFS`), **TTS-Backup:** `17MT4qdjNjEm6MrEjNd6nDJeNQmkKyyp-` · Upload-Kit: [`youtube-upload.md`](../scripts/video/wcs-iceberg-data-story/youtube-upload.md) — `2.198` aktive Einträge (`44` Länder, `556` Städte): `7,7 %` WSDC (`169`) vs. **`92,3 %` lokal (`2.029`)** (`1.112` Kurse / `81,1 %` Mo–Do mit Mittwochs-Peak `277`, `721` Socials inkl. `172` kostenlos/Spende, `102` Workshops, `94` regionale Pro-Wochenenden), `426` Städte ohne jedes WSDC-Event (z. B. **Tokyo**: `21` lokale Floors, `0` WSDC), `708` Veranstalter (`73,2 %` mit `1–2` Angeboten) sowie `255` Lehrenden-Profile inkl. `66` lokaler/aufstrebender Trainer:innen, Judges, DJs & Kassen-Teams.
  3. ***(Top-Kandidat · Nächste geplante Data Story) „Novice Hell – Myth or Reality? How Long Does Novice Really Take?“*** — Vollständiges Architektur- & Datenschutzkonzept (`WCA-E1`–`WCA-E7`, privater R2-Snapshot `wcs-private` statt D1, 14-Tage-Einmal-Sync + rollierendes Update): [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md). Erste anonyme Vorschau-Stichprobe (`n = 575`, 30.12.2026): **`63,0 %`** Novice-Anteil, typische Mitte ab 1. Novice-Punkt bis `INT` nur **`12,0 Mon.`** (vs. `10,0 Mon.` Pros), aber `32,7 %` in `2015–2019` mit Median `2 Pts` inaktiv. **Publikumstaugliche Sprachregel:** kein Statistik-Jargon (`P90`/`IQR`) in UI oder Video, stattdessen Alltagssprache (*„Jeder Zweite“*, *„Jeder Zehnte“*) + Jahres-Slider (`2012–2026`). **Ehrliche Methodik-Leitplanke:** bewusst **kein** `scoring.dance`-Scraping; 0-Punkte-Prelims davor werden offen als blinder Fleck benannt und als Community-Frage am Videoende geöffnet.
  4. ***(Idee) „The Unsung Local Builders & Community Roles“*** — Würdigung der Menschen hinter den Kulissen jeder Szene: lokale Trainer:innen, Social-Organizer auf Location-Suche, Kassen- & Promo-Teams, DJs, Judges und langjährige lokale Social-/Division-Tänzer:innen (perspektivisch mit eigener `/insights/`-Deep-Content-Seite).
  5. ***(Idee) „When & Where Does the World Dance West Coast Swing?“*** — `2.198` Einträge über Weltkarte & Tourline: Saison-Peaks, europäische und globale Hotspots sowie die vollsten „Collision Weekends“ des Jahres.
  6. ***(Idee) „Leading & Following: How Many Pros Compete in Both Roles?“*** — rund `23 %` unserer Pros mit eigenen WSDC-Punkten in der Nebenrolle (ca. `11 %` sogar auf `ADV`/`ALS`-Niveau); zeigt ganz organisch Pro-Radar & Dual-Role-Charts.
  7. ***(Idee) „Regional Circuits vs. Global Crossings“*** — WSDC-Punkteströme und Brücken-Events zwischen Nordamerika, Europa, Asien-Pazifik und Lateinamerika.
  8. ***(Idee / Format-Zweig, 30.12.2026) „Local Community Spotlights – Zooming In on Hidden Dance Floors“*** — Gezielt in eine kleine, bisher kaum sichtbare lokale WCS-Community hineinzoomen: wie entwickeln sich dort Kurse, Socials und Workshops, wer hält den Floor am Laufen — und diese unscheinbare Szene plötzlich mit Herz, Ruhe und echter Wertschätzung ins Rampenlicht rücken (*„We do care“* / *Every floor matters* in Reinform; extrem starker organischer Teile-Impuls ohne Werbegefühl).
* **Verbindliche Leitplanken:**
  1. **Erst die echte Seite/Ansicht auf `sugarpush.dance`, dann das Video:** Sichert Bild-Ton-Synchronität (`§ 2` & `§ 4`) und liefert Zuschauer:innen hinter dem Link sofort das echte interaktive Erlebnis zum Weiterstöbern.
  2. **Weiterhin kein Upload-Druck:** Keine wöchentliche Pflicht, sondern gelegentliche zeitlose Evergreen-Folgen (in eigener Playlist *„WCS Data Stories“*).
  3. **Faires, transparentes Framing:** Stichprobe immer offen benennen (z. B. *„across 217 touring Pros“*, Pro-Kohorte ≠ Durchschnittstänzer:in) und positiv erzählen — keine bloßstellenden Vergleiche einzelner Personen.

