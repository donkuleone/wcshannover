# WCS Data Story #1 — Generator Pipeline (`wsdc-progression-data-story`)

Reproducible video pipeline for **Skript #20** (*How Long Does It Take WCS Pros to Reach All-Star?*), aligned 1:1 with [`https://sugarpush.dance/insights/wsdc-progression/`](https://sugarpush.dance/insights/wsdc-progression/) (and `/de/insights/wsdc-progression/`).

## Deliverables (written to gitignored `videos/wsdc-progression-data-story/`)
- `sugarpush-wsdc-progression-v1-{en,de}.mp4` (`1280×720`, `30 fps`, `H.264 High@L3.1`, `yuv420p`, `-g 60`, `+faststart`, `AAC 48 kHz Stereo`, `-16 LUFS` EBU R128)
- `sugarpush-wsdc-progression-v1-{en,de}-thumbnail.png` (`1280×720` mobile-legible YouTube thumbnail `< 2 MB`, bottom-right corner clear)
- `sugarpush-wsdc-progression-v1-{en,de}-poster.webp`
- `sugarpush-wsdc-progression-v1-{en,de}.{en,de,pl,fr}.vtt` (4 subtitle tracks per language)
- `sugarpush-wsdc-progression-v1-tts-backup.zip` (all 14 verified `.wav` clips + `meta.json` for `0 €` future re-takes)

## Full Build
```bash
# 1. Generate voiceover (requires GEMINI_TTS_RAW_KEY)
python3 scripts/video/wsdc-progression-data-story/generate_tts.py en
python3 scripts/video/wsdc-progression-data-story/generate_tts.py de

# 2. Render editorial cards & mobile-legible YouTube thumbnails
python3 scripts/video/wsdc-progression-data-story/render_cards.py en
python3 scripts/video/wsdc-progression-data-story/render_cards.py de

# 3. Record live Playwright screencasts (analytics blocked, auto local dist-sugarpush/ fallback)
python3 scripts/video/wsdc-progression-data-story/record_screencasts.py en
python3 scripts/video/wsdc-progression-data-story/record_screencasts.py de

# 4. Assemble Broadcast MP4s, 4-lang VTTs, posters & thumbnails
python3 scripts/video/wsdc-progression-data-story/build_final_broadcast.py en
python3 scripts/video/wsdc-progression-data-story/build_final_broadcast.py de
```

## Single-Segment / Single-Scene Re-Takes
```bash
python3 scripts/video/wsdc-progression-data-story/generate_tts.py en --only=04_covid_dip
python3 scripts/video/wsdc-progression-data-story/record_screencasts.py en --only=covid   # milestones|steps|covid|roles|method
python3 scripts/video/wsdc-progression-data-story/record_screencasts.py de --local --only=milestones
```

## Key DOM Selectors Used
- `#overview .grid > div` (index `3`: Pro cohort KPI card `217`)
- `#milestones svg circle` (indices `1=ADV`, `2=ALS`, `3=CHMP`), `#milestones button[aria-pressed]` (`Show arithmetic mean` / `Mittelwert einblenden`), `#milestones svg[role='img']`
- `#step-by-step .grid > div` (indices `0..4`: `NEW→NOV` through `ALS→CHMP`)
- `#covid-impact svg g.cursor-pointer` (indices `6=2020`, `7=2021`, `11=2025`), `#covid-impact .grid > div` (`0=Pre-Covid`, `1=Spanned pandemic`)
- `#roles-and-rules article` (`0=Leader vs. Follower`, `1=45→60 ADV Pts`, `2=Dual-Role Pros`)
- `#methodology ul > li`, `main section` (last: Explore Further CTAs)
