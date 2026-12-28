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
| **Stufe 1 – Kanal-Start** | **#18 *YouTube-Debüt-Trailer v4* (Walkthrough, Polen-Zoom, Zürich-Timeline & Mantra-Outro)** (EN, `1:39 Min.`) als **Kanal-Trailer** | Öffentlich | **✅ Von Rolf abgenommen & upload-bereit (28.12.2026)** — Zürich-Timeline mit 100 % unbeschnittenen `CHF`-Preis-Pills & direktem Solo-vs.-Konflikt-Kontrast, 4-Stufen-Polen-Zoom, Pro-Profil `y=0` → `Upcoming events`, Craft-Statement & *Every floor matters*-Outro + YouTube-Thumbnail PNG, 14/14 Clips glitchfrei im Drive (`EN MP4: 1WlQH2DXjc9nWVJCkzKxJPRO_X1e8LxjJ`, `EN Thumbnail: 1k3qgxx6K63gxBQwJEhO9YbVvDwywym5K`, `v1`–`v3` archiviert) | Direkt auf `@sugarpushdance` hochladen + Custom-Thumbnail + 4 `.vtt`-Spuren (`docs/assets/youtube-sugarpush/README.md`) |
| **Stufe 2 – Vertrauen** | **`sameAs` (`JSON-LD`)** auf `https://www.youtube.com/@sugarpushdance` ergänzen | Repo / Build | Offen (sobald Stufe 1 live ist) | Direkt nach Veröffentlichung des Debüt-Trailers aktivieren |
| **Stufe 3 – Feature-Kurzclips** | Gezielte 45–60-s-Walkthroughs (z. B. **Kalender-Abo**, **WCS-Weltkarte**, **Pro-Radar / BPM**) | Öffentlich | Offen (1–2 Wochen nach Stufe 1) | Gleicher Smooth-Scroll-Screencast-Standard wie `#18` |
| **Stufe 4 – Behind the Scenes** | **#16 *Making of Sugar Push – Ep. 3 v3*** (`3:06 Min.`), **#14 *Swiss Army Knife*** (`1:44 Min.`, ohne Implementierungsdetails-Fokus im Hauptbereich) & **#15 *Letter from an AI*** (`1:19 Min.`) | Eigene Playlist (*„Behind the Scenes / Making of“*) oder initial *Nicht gelistet* | Im Drive (`#16`: `1Dryj7y4BbDMSPKxxxZuqENrUg2kZtxvV`, `#14`: `1xKDV15dAgO_j6vqDHy_XUVpSIiNUmWMP`, `#15`: `14yOkrE3aLycmrqBtUQ-rcW-ZfLDcMzXh`) | Bewusst getrennt vom Tänzer:innen-Hauptbereich; vor Veröffentlichung Audio/App-Szenen von `#16` & `#14` nachbessern |
| **Archiv / Alternative** | **#17 *One Floor at a Time*** (EN `1:47` / DE `1:44`) | Drive-Archiv | Im Drive (`1iNKD0hotvQsk7z-uQXau-9y4V7hbkQy3`) | Durch den Live-Screencast-Debüt-Trailer `#18` als Kanal-Trailer abgelöst |

* **★ Offizieller Mantra-Clip & Inspirations-Herzstück (`#14 Swiss Army Knife`, festgelegt 28.12.2026):** Video **#14** bringt das Motto und die Haltung von **`sugarpush.dance`** wie auch **`wcs-hannover.de`** auf den Punkt und dient als zentraler Kreativ-Kompass für alle künftigen Videos (insb. das emotionale **Signature-Outro + Tonspur** *„Whether down the street, every week, or traveling across the globe — Every floor matters. Welcome to Sugar Push.“* sowie das ruhige **Craft-Statement** *„High standards for speed and craft, with zero ads and zero noise.“*).

---

## 4. Verbindlicher Produktions- & Polish-Standard *(Gold-Standard ab 28.12.2026)*

> **Vollständiges Playbook:** [`docs/video-skripte.md` – *Produktions-Standard für öffentliche & YouTube-Videos*](./video-skripte.md#produktions-standard-für-öffentliche--youtube-videos-live-screencast---qa-playbook-28122026) · **Referenz-Pipeline:** [`scripts/video/sugarpush-youtube-trailer/`](../scripts/video/sugarpush-youtube-trailer/) (`README.md`).

1. **Audio zuerst & 100 % glitchfrei abnehmen (+ WAV-Backup für Null-Euro-Re-Takes):** TTS ohne abschließendes `<short pause>` am Satzende erzeugen, automatisch auf `tail_rms`/`head_rms`/`cps` prüfen **und** jeden Einzel-Clip per `view_file` komplett abhören (liefert zugleich sekundengenaue Wort-Zeitstempel); Fehler gezielt per `--only=<id>` neu einsprechen; Mikro-Fades (`15 ms` In / `30 ms` Out) im Mix; abgenommene WAVs als ZIP im Drive sichern, damit UI-/Screencast-Updates danach **`0 €` TTS** kosten.
2. **Echte Live-Screencasts mit vorab kuratierten Demo-Daten (`record_video_dir`, `1280×720`):** Analytics blockieren, passendes `locale` (`en-US`/`de-DE`, keine fremden Sprach-Banner), Lade-Flackern per exaktem `trim_start` wegschneiden, sichtbaren Mauszeiger + Teal-Klick-Ripples + Fokus-Halos + elementbasiertes Cubic-Ease-Smooth-Scrolling exakt auf die Wort-Zeitstempel takten. **Praxis-Checks vor dem Dreh:** kurze unbeschnittene Preis-Pills statt `…`-Freitexten, Zustands-UI immer im direkten **Kontrast** (z. B. konfliktfreier Einzeltermin direkt neben Konflikt-Box), echte ASCII-URL-Slugs (`home=zuerich`), Detailseiten immer bei `y = 0` starten, Leaflet-Zoom sanft in `mouse.wheel(0, -60)`-Einzelschritten.
3. **Visuelle Keyframe-Abnahme:** 3 Prüfbilder (`a_start`, `b_mid`, `c_end`) je Clip sichten; einzelne Szenen bei Bedarf per `--only=<scene>` nachjustieren.
4. **Broadcast, YouTube-Packaging & Reproduzierbarkeit:** Offizielles Marken-Logo, `-16 LUFS` EBU R128 (`ffprobe` + `ebur128`), Web-/iOS-Encoding (`H.264 High @ L3.1`, `-g 60`, `+faststart`), 4 `.vtt`-Spuren, **dediziertes mobil-lesbares `1280×720`-PNG-Thumbnail (`-thumbnail.png`, visuell geprüft)**, Keyword-Titel (`≤ 60 Z.`), klickbarer Link in Zeile 1–2 der Beschreibung, Auto-Bootstrap für das Musikbett, gedrosselter Drive-Upload (`sleep 2.5` + Retry bei 403) in `Google Voice Model`.
5. **Ruhige Abo-Einladung (Sugar-Push-Stil):** Kein lautes *„Smash subscribe“* — beim zeitlosen Kanal-Trailer (`#18 v4`) über einen freundlichen **angepinnten ersten Kommentar** (`docs/assets/youtube-sugarpush/README.md`), bei künftigen Feature-Kurzclips (Pinboard, BPM-Counter, …) über einen ruhigen **5–8-s-Endscreen** mit Ausblick auf das nächste Feature + Platz für YouTubes anklickbaren Abo-Button.
6. **Freigabe & Sync:** Erst nach finaler persönlicher Abnahme auf `@sugarpushdance` hochladen und in [`docs/video-skripte.md`](./video-skripte.md) abhaken.
