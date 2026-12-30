# WCS Data Story #2 — Generator Pipeline (`wcs-iceberg-data-story`)

Reproducible video pipeline for **Skript #22** (*The West Coast Swing Iceberg: 92% Happens Away From WSDC*), aligned 1:1 with the live world map on [`https://sugarpush.dance/world-map/`](https://sugarpush.dance/world-map/) (and [`https://sugarpush.dance/de/weltkarte/`](https://sugarpush.dance/de/weltkarte/)).

## Deliverables (written to gitignored `videos/wcs-iceberg-data-story/`)
- `sugarpush-wcs-iceberg-v1-{en,de}.mp4` (`1280×720`, `30 fps`, `H.264 High@L3.1`, `yuv420p`, `-g 60`, `+faststart`, `AAC 48 kHz Stereo`, `-16 LUFS` EBU R128)
- `sugarpush-wcs-iceberg-v1-{en,de}-thumbnail.png` (`1280×720` mobile-legible YouTube thumbnail `< 2 MB`, bottom-right corner clear)
- `sugarpush-wcs-iceberg-v1-{en,de}-poster.webp`
- `sugarpush-wcs-iceberg-v1-{en,de}.{en,de,pl,fr}.vtt` (4 subtitle tracks per language, 19 cues each)
- `sugarpush-wcs-iceberg-v1-tts-backup.zip` (all 12 verified `.wav` clips + 2 `meta.json` for `0 €` future re-takes)

## Full Build
```bash
# 1. Generate voiceover (requires GEMINI_TTS_RAW_KEY)
python3 scripts/video/wcs-iceberg-data-story/generate_tts.py en
python3 scripts/video/wcs-iceberg-data-story/generate_tts.py de

# 2. Render editorial cards & mobile-legible YouTube thumbnails
python3 scripts/video/wcs-iceberg-data-story/render_cards.py en
python3 scripts/video/wcs-iceberg-data-story/render_cards.py de

# 3. Record live Playwright screencasts (analytics blocked, auto local dist-sugarpush/ fallback)
python3 scripts/video/wcs-iceberg-data-story/record_screencasts.py en
python3 scripts/video/wcs-iceberg-data-story/record_screencasts.py de

# 4. Assemble Broadcast MP4s, 4-lang VTTs, posters & thumbnails
python3 scripts/video/wcs-iceberg-data-story/build_final_broadcast.py en
python3 scripts/video/wcs-iceberg-data-story/build_final_broadcast.py de
```

## Single-Segment / Single-Scene Re-Takes
```bash
python3 scripts/video/wcs-iceberg-data-story/generate_tts.py de --only=06_outro --force
python3 scripts/video/wcs-iceberg-data-story/record_screencasts.py en --only=local_floors   # iceberg|local_floors
python3 scripts/video/wcs-iceberg-data-story/render_cards.py de && python3 scripts/video/wcs-iceberg-data-story/build_final_broadcast.py de
```

## Key DOM Selectors & Routes Used
- **Routes:** EN `/world-map/`, DE `/de/weltkarte/` (`https://sugarpush.dance`)
- **Leaflet container:** `.leaflet-container`
- **Category & filter chips:** `WSDC` → `All` / `Alle` (iceberg contrast: `169` festivals vs. `2,177`/`2,198` active listings across `44` countries) and `Socials` + `Classes` / `Kurse`
- **Search input:** atomic `.fill("Tokyo")` (avoids dropped characters on controlled Preact re-renders) showing `21` local floors (`15` weekly classes + `6` socials, `0` WSDC festivals)
- **Cursor:** `#sp-demo-cursor` (round Sugar Push Teal dot cursor with white contrast ring & dual click ripple)
