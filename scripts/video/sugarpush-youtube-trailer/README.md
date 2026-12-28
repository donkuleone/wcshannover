# Sugar Push – YouTube-Debüt-Trailer (`@sugarpushdance`)

Vollständig reproduzierbare Produktions-Pipeline für **Skript #18** (*90-Sekunden-Walkthrough & holistischer Ansatz*, EN `1:33` / DE `1:39`, Broadcast `-16 LUFS`, Web-/iOS-Encoding, 4 Untertitelspuren).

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
| `record_screencasts.py` | Echte `1280×720`-Playwright-Live-Screencasts (`record_video_dir`) mit blockiertem Umami/Analytics, passendem `locale` (`en-US`/`de-DE`), sichtbarem Mauszeiger, Klick-Ripples, Fokus-Halos, elementbasiertem Smooth-Scrolling & 3 Prüfbildern pro Clip (`keyframes/`). |
| `render_cards.py` | Editorial-Karten (`01_intro`, `06_holistic_payoff`, `07_outro`) mit offiziellem Sugar-Push-Logo (`public/brands/sugarpush/logo-512.png`). |
| `build_final_broadcast.py` | Broadcast-Mastering (`-16 LUFS` EBU R128, Mikro-Fade-In/Out gegen Klicks, geducktes Ambient-Musikbett), Zusammenbau der Live-Clips & Karten, 4 `.vtt`-Dateien, Poster-WebP und Web-/iOS-H.264-Export (`High@L3.1`, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo). |
| `manifest-v1.json` | Maschinenlesbares Snapshot-Manifest der abgenommenen `v1`-Fassung: exakte Segment-Dauern, Akustik-QA-Werte, sekundengenaue Wort-Sync-Cues sowie alle Google-Drive-IDs inkl. WAV-Backup-Archiv. |

## Geprüfte `v1`-Sprachclips auf einer frischen VM wiederherstellen
Damit beim späteren Nachbearbeiten einzelner Sätze (z. B. nur ein neues Outro für `v2`) nicht alle 14 bereits glitchfrei abgenommenen `.wav`-Takes neu generiert werden müssen, liegt das komplette `v1`-WAV-Archiv (`6,13 MB`) in Google Drive (`Google Voice Model`, ID `14o-ByT4s534AcduBa97d7iVQbGnTP9Vp`):

```bash
mkdir -p videos/sugarpush-youtube-trailer
gdrive readonly download 14o-ByT4s534AcduBa97d7iVQbGnTP9Vp --out /tmp/trailer-v1-tts.zip
unzip -o /tmp/trailer-v1-tts.zip -d videos/sugarpush-youtube-trailer/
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
Für eine neue Version (`v2`) einfach `OUT_PREFIX` in `build_final_broadcast.py` auf `sugarpush-youtube-trailer-v2-{LANG}` hochzählen.

### 4. Vollständiger Neubau ab Null
```bash
python3 scripts/video/sugarpush-youtube-trailer/generate_tts.py en
python3 scripts/video/sugarpush-youtube-trailer/render_cards.py en
python3 scripts/video/sugarpush-youtube-trailer/record_screencasts.py en
python3 scripts/video/sugarpush-youtube-trailer/build_final_broadcast.py en
```

## Verwendete Live-DOM-Selektoren (bei UI-Änderungen mitprüfen)
* **Startseite (`/` & `/de/`):** `Near me` / `In meiner Nähe`, Such-Input, `#hero-city-pills button[data-hero-pill="eu"]` (EN) bzw. `Berlin` (DE), `#lang-switcher-trigger`.
* **Weltkarte (`/world-map/` & `/de/weltkarte/`):** `All (` / `Alle (`, `Pins`.
* **Events-Timeline (`/events/` & `/de/events/`):** `Details` (Density-Toggle), Preis-Pill (`At the door` / `Abendkasse`), amber/orange Überschneidungs-Monats-Pill.
* **Kalender-Abo & Pro-Profil:** `Subscribe to calendar` / `Kalender abonnieren` (Modal mit `Apple` & `Google Calendar`), `/pros/thibault-ramirez/` (`/de/pros/thibault-ramirez/`).

Vollständiges Wort-für-Wort-Skript, Shot-List & Google-Drive-IDs: siehe [`docs/video-skripte.md`](../../../docs/video-skripte.md) (Skript #18).
