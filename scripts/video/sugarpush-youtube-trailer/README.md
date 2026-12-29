# Sugar Push – YouTube-Debüt-Trailer (`@sugarpushdance`)

Vollständig reproduzierbare Produktions-Pipeline für **Skript #18** (*Walkthrough, Craft, holistischer Ansatz, neue einheitliche Kategoriefarben & Area-Split-Picker, pulsierender Sugar-Push-Dot-Cursor & ruhige 5,5-s-Community-Endkarte*, **v7:** EN `1:43` / DE `1:46`, Broadcast `-16 LUFS`, Web-/iOS-Encoding, 4 Untertitelspuren, dediziertes YouTube-Thumbnail PNG).

## Voraussetzungen
* Python 3.12 + `Pillow` + `playwright` (`chromium`)
* `ffmpeg` & `ffprobe` + Inter-Fonts (`/usr/share/fonts/opentype/inter/`)
* Umgebungsvariable `GEMINI_TTS_RAW_KEY` (nur bei Neuvertonung; vorhandene `.wav`-Clips werden automatisch gecacht)
* Offizielles Logo: `public/brands/sugarpush/logo-512.png`
* Musikbett wird bei Bedarf automatisch über `scripts/video/making-of-sugarpush/make_music.py` erzeugt

## Dateien & Rollen

| Datei | Aufgabe |
| :--- | :--- |
| `generate_tts.py` | Sprechertexte (EN/DE), TTS-`style`-Regieanweisung (Rolfs Stimme `voice_r18fhqhrm44a`), 4 Untertitelspuren (`.en`/`.de`/`.pl`/`.fr`) & automatischer Akustik-QA-Check (`tail_rms`, `head_rms`, Sprechtempo `cps`). |
| `record_screencasts.py` | Echte `1280×720`-Playwright-Live-Screencasts (`record_video_dir`) mit blockiertem Umami/Analytics, passendem `locale` (`en-US`/`de-DE`), **verbindlichem rundem Sugar-Push-Dot-Cursor („Böppel“, `#0d9488`/`#2dd4bf` + weißer Kontrastring, elastischer Klick-Impuls & Doppel-Puls-Wellen statt Desktop-Pfeil)**, Fokus-Halos, 4-Stufen-Polen-Zoom auf der Weltkarte, **kurzem Einstieg über der neuen einheitlichen Zürich-Filterleiste (`y=240`) + Zürich-Timeline** mit unbeschnittenen `CHF`-Preisen & Einzel-/Konflikt-Kontrast, elementbasiertem Smooth-Scrolling & 3 Prüfbildern pro Clip (`keyframes/`). |
| `render_cards.py` | Editorial-Karten (`01_intro`, `06_holistic_payoff` mit Craft-Statement *„Speed, craft, and zero ads.“*, `07_outro` mit Mantra-Clip-Outro *„Every floor matters. Welcome to Sugar Push.“*, **`08_community_endscreen`** mit ruhiger 5,5-s-Feedback-/Mitmach-Einladung & freier rechter Zone für YouTubes Abo-Button) **plus dediziertes mobil-lesbares YouTube-Thumbnail (`youtube_thumbnail.png`, `1280×720` PNG `< 2 MB` mit Live-Weltkarte `2,000+` / `44 COUNTRIES` & offiziellem Logo `public/brands/sugarpush/logo-512.png`)**. |
| `build_final_broadcast.py` | Broadcast-Mastering (`-16 LUFS` EBU R128, Mikro-Fade-In/Out gegen Klicks, geducktes Ambient-Musikbett mit `1,60 s` Outro-Nachhall + `5,50 s` Community-Endscreen), Zusammenbau der Live-Clips & Karten, 4 `.vtt`-Dateien, Poster-WebP, **automatischer Export von `{OUT_PREFIX}-thumbnail.png`** und Web-/iOS-H.264-Export (`High@L3.1`, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo). |
| `manifest-v7.json` | Maschinenlesbares Snapshot-Manifest der aktuellen `v7`-Fassung (`manifest-v1.json`..`v6.json` bleiben als Historie erhalten): exakte Segment-Dauern, Endscreen-Fenster, Cursor-Standard, Akustik-QA-Werte, sekundengenaue Wort-Sync-Cues sowie alle Google-Drive-IDs im neuen Ordner `videos` (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`) inkl. YouTube-Thumbnails & WAV-Backup-Archiv. |

## Geprüfte `v2`–`v7`-Sprachclips auf einer frischen VM wiederherstellen
Damit beim späteren Nachbearbeiten einzelner Sätze nicht alle 14 bereits glitchfrei abgenommenen `.wav`-Takes neu generiert werden müssen, liegt das komplette WAV-Archiv (`6,34 MB`, unverändert für `v2`–`v7`) in Google Drive (Alt-Ablage `Google Voice Model`, ID `1FwOtYJkkDke05La53svOaFRS4s8AHSpc`; neue Video-Uploads ab `v7` liegen im Standardordner **`videos`**, ID `1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`; `v1`-Archiv: `14o-ByT4s534AcduBa97d7iVQbGnTP9Vp`):

```bash
mkdir -p videos/sugarpush-youtube-trailer
gdrive readonly download 1FwOtYJkkDke05La53svOaFRS4s8AHSpc --out /tmp/trailer-v2-tts.zip
unzip -o /tmp/trailer-v2-tts.zip -d videos/sugarpush-youtube-trailer/
```
Danach reicht `--only=<segment_id>`, um gezielt nur geänderte Segmente neu einzusprechen.

## Schnelle Bearbeitungs-Rezepte

### 1. Nur einen einzelnen Sprachclip neu einsprechen (z. B. nach Textänderung oder Glitch)
```bash
python3 scripts/video/sugarpush-youtube-trailer/generate_tts.py en --only=04_timeline_tutorial
# oder für Deutsch:
python3 scripts/video/sugarpush-youtube-trailer/generate_tts.py de --only=02_home_walkthrough
```
*(Alle übrigen `.wav`-Dateien bleiben aus dem Cache erhalten.)*

### 2. Nur eine einzelne Live-App-Szene neu aufnehmen
Unterstützte Targets: `--only=home`, `--only=map`, `--only=timeline`, `--only=calpro`.
```bash
python3 scripts/video/sugarpush-youtube-trailer/record_screencasts.py en --only=map
python3 scripts/video/sugarpush-youtube-trailer/record_screencasts.py de --only=timeline
```
Danach die 3 erzeugten Prüfbilder unter `videos/sugarpush-youtube-trailer/clips-<lang>/keyframes/` sichten.

### 3. Karten neu rendern & finales Broadcast-Video neu bauen
```bash
python3 scripts/video/sugarpush-youtube-trailer/render_cards.py en
python3 scripts/video/sugarpush-youtube-trailer/build_final_broadcast.py en
```
Für eine neue Version (`v8`) einfach `OUT_PREFIX` in `build_final_broadcast.py` auf `sugarpush-youtube-trailer-v8-{LANG}` hochzählen.

### 4. Vollständiger Neubau ab Null
```bash
python3 scripts/video/sugarpush-youtube-trailer/generate_tts.py en
python3 scripts/video/sugarpush-youtube-trailer/render_cards.py en
python3 scripts/video/sugarpush-youtube-trailer/record_screencasts.py en
python3 scripts/video/sugarpush-youtube-trailer/build_final_broadcast.py en
```

## Verwendete Live-DOM-Selektoren (bei UI-Änderungen mitprüfen)
* **Startseite (`/` & `/de/`):** `Near me` / `In meiner Nähe`, Such-Input, `#hero-city-pills button[data-hero-pill="eu"]` (EN) bzw. `Berlin` (DE), Smooth-Scroll `y=265`, `#lang-switcher-trigger`.
* **Weltkarte (`/world-map/` & `/de/weltkarte/`):** `All (` / `Alle (`, `Pins`, anschließend 4 sanfte Zoom-Schritte (`mouse.wheel(0, -60)`) auf Mitteleuropa / Polen `(715, 342)`.
* **Events-Timeline (`/events/?home=zuerich&reg=100&pro=country&wsdc=country` & `/de/events/...`):** Start bei `y=240` über der neuen einheitlichen Zürich-Filterleiste (`100 km`, `CH`-Split-Picker), sanfter Scroll zur Tourline, Live-Klick auf `Jan 27`, kurze unbeschnittene `CHF`-Preis-Pills (`find_visible_badge_box(page, "CHF")`), ruhige Stone-Gray-Konflikt-Header (`find_visible_badge_box(page, "parallel")`) im direkten Kontrast zu Einzelterminen (`31 Dec`, `3 Jan`), Density-Toggle `Details`.
* **Kalender-Abo & Pro-Profil:** `Subscribe to calendar` / `Kalender abonnieren` (Modal mit `Apple` & `Google Calendar`), `/pros/thibault-ramirez/` (`/de/pros/thibault-ramirez/`) ab `y=0` bis `Upcoming events` / `Kommende Termine` (dynamisch gemessen).

Vollständiges Wort-für-Wort-Skript, Shot-List & Google-Drive-IDs: siehe [`docs/video-skripte.md`](../../../docs/video-skripte.md) (Skript #18). Kanal-Fahrplan & Themenauswahl-Kompass: siehe [`docs/youtube-fahrplan.md`](../../../docs/youtube-fahrplan.md).
