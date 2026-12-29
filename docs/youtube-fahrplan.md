# YouTube-Kanal-Fahrplan – `@sugarpushdance`

Lebendes Planungs- & Qualitäts-Dokument für den offiziellen YouTube-Kanal **`Sugar Push – West Coast Swing`** ([youtube.com/@sugarpushdance](https://www.youtube.com/@sugarpushdance)).

> **Stand (28.12.2026):** Kanal angelegt & komplett gebrandet (Assets, Texte, Keywords unter [`docs/assets/youtube-sugarpush/`](./assets/youtube-sugarpush/README.md)). Nach dem Release von **`v5.0.0`** ist der richtige Zeitpunkt zum Start — **aber erst nach gezieltem Polish der Live-App-Szenen und einer Audio-Glitch-Prüfung**.

---

## 1. Kanal-Strategie & Trennung

* **Kein Redaktionsdruck:** Ziel sind **3–5 ruhige, zeitlose EN-Videos** (mit **4 Untertitelspuren**: `.en.vtt`, `.de.vtt`, `.pl.vtt`, `.fr.vtt`) statt wöchentlicher Upload-Pflicht.
* **EN als Haupt-Tonspur:** Bündelt Views, Suche & Signale auf einem Kanal; DE/FR/PL werden über die Untertitel abgedeckt.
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
| **Stufe 1 – Kanal-Start** | **#18 *YouTube-Debüt-Trailer v7* (Einheitliche Farben & Filter-Split-Picker, Dot-Cursor, Polen-Zoom, Zürich-Timeline, Mantra-Outro & 5,5-s-Feedback-Endkarte)** (EN, `1:43 Min.`) als **Kanal-Trailer** | Öffentlich | **v7 EN & DE fertig im Drive-Ordner `videos` (29.12.2026)** — alle 8 Live-Screencasts frisch auf dem neuesten Stand (einheitliche Kategoriefarben, dunkle aktive Regional-Filter, ausgegraute `Off`/`Aus`-Chips, Area-Split-Picker, `2.110` Events / `44` Länder) inkl. kurzem Einstieg über der Zürich-Filterleiste (`y=240`), pulsierendem Dot-Cursor & **5,5-s-Community-&-Feedback-Endkarte**, `0 €` TTS (`EN MP4: 1_kGE3Vm-JJ7InOqO49uzy4RZaEcybDQJ`, `EN Thumbnail: 1Mo94VpOCcdPXBcZdwmqooopE3u2nRrtM`, `v1`–`v6` archiviert) | Direkt auf `@sugarpushdance` hochladen + Custom-Thumbnail + 4 `.vtt`-Spuren + Endscreen-Abo-Button bei `1:37–1:43` (`docs/assets/youtube-sugarpush/README.md`) |
| **Stufe 2 – Vertrauen** | **`sameAs` (`JSON-LD`)** auf `https://www.youtube.com/@sugarpushdance` ergänzen | Repo / Build | Offen (sobald Stufe 1 live ist) | Direkt nach Veröffentlichung des Debüt-Trailers aktivieren |
| **Stufe 3 – Feature-Kurzclips** | Fokussierte 45–60-s-Walkthroughs: **1) Local Communities & Organizers** *(Flyer-Submit, kostenlose Event-Landingpage ohne eigene Website, Embed)*, **2) Community Pinboard** *(Tickets, Mitfahrgelegenheiten, Zimmer, Partner)*, **3) BPM Counter & Practice** | Öffentlich | Offen (1–2 Wochen nach Stufe 1) | Gleicher Smooth-Scroll-Screencast-Standard wie `#18` + 5,5-s-Endkarte (siehe §5) |
| **Stufe 4 – Behind the Scenes** | **#16 *Making of Sugar Push – Ep. 3 v3*** (`3:06 Min.`), **#14 *Swiss Army Knife*** (`1:44 Min.`, ohne Implementierungsdetails-Fokus im Hauptbereich) & **#15 *Letter from an AI*** (`1:19 Min.`) | Eigene Playlist (*„Behind the Scenes / Making of“*) oder initial *Nicht gelistet* | Im Drive (`#16`: `1Dryj7y4BbDMSPKxxxZuqENrUg2kZtxvV`, `#14`: `1xKDV15dAgO_j6vqDHy_XUVpSIiNUmWMP`, `#15`: `14yOkrE3aLycmrqBtUQ-rcW-ZfLDcMzXh`) | Bewusst getrennt vom Tänzer:innen-Hauptbereich; vor Veröffentlichung Audio/App-Szenen von `#16` & `#14` nachbessern |
| **Archiv / Alternative** | **#17 *One Floor at a Time*** (EN `1:47` / DE `1:44`) | Drive-Archiv | Im Drive (`1iNKD0hotvQsk7z-uQXau-9y4V7hbkQy3`) | Durch den Live-Screencast-Debüt-Trailer `#18` als Kanal-Trailer abgelöst |

* **★ Offizieller Mantra-Clip & Inspirations-Herzstück (`#14 Swiss Army Knife`, festgelegt 28.12.2026):** Video **#14** bringt das Motto und die Haltung von **`sugarpush.dance`** wie auch **`wcs-hannover.de`** auf den Punkt und dient als zentraler Kreativ-Kompass für alle künftigen Videos (insb. das emotionale **Signature-Outro + Tonspur** *„Whether down the street, every week, or traveling across the globe — Every floor matters. Welcome to Sugar Push.“* sowie das ruhige **Craft-Statement** *„High standards for speed and craft, with zero ads and zero noise.“*).
* **`v8` vorgemerkt — beschlossener Favorit *(29.12.2026 — noch nicht generiert, wartet auf Go)*:** `03_world_map` auf `2.000+` Events & Kurse / `40+` Länder (Variante A, `~0,5 s` längere globale Totale vor dem Polen-Zoom) + `05_calendar_and_pros` auf `200+` Pro-Profile inkl. Tanzhighlights statt Cookie-Banner + Pillar #2 in `06_holistic_payoff` auf `40+` + frische Screencasts (`home`, `map`, `calpro`); `02_home_walkthrough`-Text bleibt unverändert; **Option B (Website):** beim `v8`-Render zusätzlich eine Web-Fassung ohne `08_community_endscreen` (endet auf `07_outro`) für die Hero-Einbindung auf `sugarpush.dance` (`index.html`, Cloudflare R2) mitproduzieren; fertiger Skript-Stand (EN/DE/PL/FR) & Checkliste in [`docs/video-skripte.md`](./video-skripte.md).

---

## 4. Verbindlicher Produktions- & Polish-Standard *(Gold-Standard ab 28.12.2026)*

> **Vollständiges Playbook:** [`docs/video-skripte.md` – *Produktions-Standard für öffentliche & YouTube-Videos*](./video-skripte.md#produktions-standard-für-öffentliche--youtube-videos-live-screencast---qa-playbook-28122026) · **Referenz-Pipeline:** [`scripts/video/sugarpush-youtube-trailer/`](../scripts/video/sugarpush-youtube-trailer/) (`README.md`).

1. **Audio zuerst & 100 % glitchfrei abnehmen (+ WAV-Backup für Null-Euro-Re-Takes):** TTS ohne abschließendes `<short pause>` am Satzende erzeugen, automatisch auf `tail_rms`/`head_rms`/`cps` prüfen **und** jeden Einzel-Clip per `view_file` komplett abhören (liefert zugleich sekundengenaue Wort-Zeitstempel); Fehler gezielt per `--only=<id>` neu einsprechen; Mikro-Fades (`15 ms` In / `30 ms` Out) im Mix; abgenommene WAVs als ZIP im Drive sichern, damit UI-/Screencast-Updates danach **`0 €` TTS** kosten.
2. **Echte Live-Screencasts mit pulsierendem Marken-Dot-Cursor & vorab kuratierten Demo-Daten (`record_video_dir`, `1280×720`):** Analytics blockieren, passendes `locale` (`en-US`/`de-DE`, keine fremden Sprach-Banner), Lade-Flackern per exaktem `trim_start` wegschneiden, **verbindlichen runden Marken-Dot-Cursor („Product-Demo-Böppel“ in Markenfarbe + weißem Kontrastring, elastischer Klick-Impuls + Doppel-Puls-Welle, kein Desktop-Pfeil)** + Fokus-Halos + elementbasiertes Cubic-Ease-Smooth-Scrolling exakt auf die Wort-Zeitstempel takten. **Praxis-Checks vor dem Dreh:** kurze unbeschnittene Preis-Pills statt `…`-Freitexten, Zustands-UI immer im direkten **Kontrast** (z. B. konfliktfreier Einzeltermin direkt neben Konflikt-Box), echte ASCII-URL-Slugs (`home=zuerich`), Detailseiten immer bei `y = 0` starten, Leaflet-Zoom sanft in `mouse.wheel(0, -60)`-Einzelschritten.
3. **Visuelle Keyframe-Abnahme:** 3 Prüfbilder (`a_start`, `b_mid`, `c_end`) je Clip sichten; einzelne Szenen bei Bedarf per `--only=<scene>` nachjustieren.
4. **Broadcast, YouTube-Packaging & Reproduzierbarkeit:** Offizielles Marken-Logo, `-16 LUFS` EBU R128 (`ffprobe` + `ebur128`), Web-/iOS-Encoding (`H.264 High @ L3.1`, `-g 60`, `+faststart`), 4 `.vtt`-Spuren, **dediziertes mobil-lesbares `1280×720`-PNG-Thumbnail (`-thumbnail.png`, visuell geprüft)**, Keyword-Titel (`≤ 60 Z.`), klickbarer Link in Zeile 1–2 der Beschreibung, Auto-Bootstrap für das Musikbett, gedrosselter Drive-Upload (`sleep 2.5` + Retry bei 403) in den Standardordner **`videos`** (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`; ältere Stände/Voice-Model-Samples bleiben in `Google Voice Model`).
5. **Ruhige Community- & Abo-Einladung (Sugar-Push-Stil):** Kein lautes *„Smash subscribe“* und kein Unterbrechen des Flows mittendrin — stattdessen nach dem emotionalen *„Every floor matters. Welcome to Sugar Push.“*-Schlussakkord eine **ruhige 5,5-Sekunden-Endkarte** (`08_community_endscreen`) über dem ausklingenden Musikbett mit zeitloser Feedback-/Mitmach-Einladung (*„Missing an event, spotted a bug, or have an idea? Tell us anytime on sugarpush.dance or in the comments.“*) und freier rechter Fläche für YouTubes runden **`@sugarpushdance`-Abo-Button**; ergänzend ein freundlicher **angepinnter erster Kommentar** (`docs/assets/youtube-sugarpush/README.md`).
6. **Freigabe & Sync:** Erst nach finaler persönlicher Abnahme auf `@sugarpushdance` hochladen und in [`docs/video-skripte.md`](./video-skripte.md) abhaken.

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
