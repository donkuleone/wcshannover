# The Making of Sugar Push – Folge 4 (48-Stunden-Update)

Reproduzierbare Broadcast-Produktionspipeline für **Video #19** (`sugarpush-making-of-ep4-v1-{de,en}.mp4`, DE ~2:41 Min., EN ~2:34 Min., strikt ≤ 3:00 Min.).

## Invarianten & Standards
- **Stimme:** Rolfs eigene Stimme (`voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts`, `1,00×` natürliches Tempo, **ohne** `<short pause>` am Satzende).
- **Audio-Mastering:** Broadcast-Modus (`-16 LUFS` EBU R128, `highpass=85 Hz`, EQ, `acompressor`, `alimiter`, `15 ms`/`30 ms` Mikro-Fades, dezentes Stereo-Ambient-Musikbett `Fmaj9 → Cmaj9 → Am9 → G6sus4`).
- **Live-Screencasts:** `1280×720`, Analytics/Umami blockiert, passendes `locale` (`de-DE`/`en-US`), `trim_start` gegen Lade-Flackern, verbindlicher **pulsierender Sugar-Push-Teal-Dot-Cursor** (`#0d9488`/`#2dd4bf` mit Doppel-Puls-Wellen), dokumentverankerte Fokus-Halos (`position: absolute`).
- **Offizielles Logo:** `public/brands/sugarpush/logo-512.png`.
- **Encoding:** H.264 `High@L3.1`, `yuv420p`, `30 fps`, `-g 60 -keyint_min 60 -sc_threshold 0`, `-movflags +faststart`, AAC Stereo 48 kHz (128 kbit/s).
- **Upload-Ziel (Standard):** Google-Drive-Ordner **`videos`** (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`).

## Einzel-Rezepte
```bash
# 1. Einzelnen Sprachclip neu erzeugen (z. B. nach Textänderung)
python3 scripts/video/making-of-sugarpush-ep4/generate_tts.py de --only=04_filter_timeline
python3 scripts/video/making-of-sugarpush-ep4/generate_tts.py en --only=01_intro

# 2. Einzelnen Live-Screencast neu aufnehmen (map|home|timeline|pro)
python3 scripts/video/making-of-sugarpush-ep4/record_screencasts.py de --only=map
python3 scripts/video/making-of-sugarpush-ep4/record_screencasts.py en --only=pro

# 3. Editorial-Karten + YouTube-Thumbnail PNG neu rendern
python3 scripts/video/making-of-sugarpush-ep4/render_cards.py de
python3 scripts/video/making-of-sugarpush-ep4/render_cards.py en

# 4. Finales Broadcast-MP4 + 4× .vtt + Poster + Thumbnail bauen
python3 scripts/video/making-of-sugarpush-ep4/build_final_broadcast.py de
python3 scripts/video/making-of-sugarpush-ep4/build_final_broadcast.py en
```

Das Musikbett (`sugarpush-ambient-bed.wav`) wird beim Assemblieren automatisch über `scripts/video/making-of-sugarpush/make_music.py` erzeugt, falls es lokal fehlt.
Alle Google-Drive-IDs der aktuellen Version stehen in [`manifest-v1.json`](./manifest-v1.json).
