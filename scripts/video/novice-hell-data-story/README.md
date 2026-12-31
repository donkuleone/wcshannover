# WCS Data Story #2 — Generator Pipeline (`novice-hell-data-story`)

Reproducible video pipeline for **Skript #23** (*Novice Hell: How Long Does Novice Really Take?*), aligned 1:1 with [`https://sugarpush.dance/insights/novice-division/`](https://sugarpush.dance/insights/novice-division/) (and `/de/insights/novice-division/`) and the binding 4-step Data Insights storytelling guardrails (`Question → Why it matters → Honest data → Key message`, zero stats jargon outside collapsible methodology, spoiler-free for Stories #4–#6).

## Deliverables (written to gitignored `videos/novice-hell-data-story/`)
- `sugarpush-novice-hell-v1-{en,de}.mp4` (`1280×720`, `30 fps`, `H.264 High@L3.1`, `yuv420p`, `-g 60`, `+faststart`, `AAC 48 kHz Stereo`, `-16 LUFS` EBU R128)
- `sugarpush-novice-hell-v1-{en,de}-thumbnail.png` (`1280×720` mobile-legible YouTube thumbnail `< 2 MB`, calm normal case, honest `0–100%` bar scale, bottom-right corner clear)
- `sugarpush-novice-hell-v1-{en,de}-poster.webp`
- `sugarpush-novice-hell-v1-{en,de}.{en,de,pl,fr}.vtt` (4 subtitle tracks per language)
- `sugarpush-novice-hell-v1-tts-backup.zip` (all 16 verified `.wav` clips + both `meta.json` files for `0 €` future re-takes)

## Full Build
```bash
# 1. Generate voiceover (requires GEMINI_TTS_RAW_KEY)
python3 scripts/video/novice-hell-data-story/generate_tts.py en
python3 scripts/video/novice-hell-data-story/generate_tts.py de

# 2. Render editorial cards & mobile-legible YouTube thumbnails
python3 scripts/video/novice-hell-data-story/render_cards.py en
python3 scripts/video/novice-hell-data-story/render_cards.py de

# 3. Record live Playwright screencasts (analytics blocked, local dist-sugarpush/ default)
python3 scripts/video/novice-hell-data-story/record_screencasts.py en
python3 scripts/video/novice-hell-data-story/record_screencasts.py de

# 4. Assemble Broadcast MP4s, 4-lang VTTs, posters & thumbnails
python3 scripts/video/novice-hell-data-story/build_final_broadcast.py en
python3 scripts/video/novice-hell-data-story/build_final_broadcast.py de
```

## Single-Segment / Single-Scene Re-Takes
```bash
python3 scripts/video/novice-hell-data-story/generate_tts.py en --only=05_steps_and_frequency --force
python3 scripts/video/novice-hell-data-story/record_screencasts.py en --only=steps_freq   # big_room|roles|mature|steps_freq|cohorts|method
python3 scripts/video/novice-hell-data-story/record_screencasts.py de --live --only=roles
```

## Key DOM Selectors Used
- `#overview-kpis > div` (index `0`: `64.2%` Novice share KPI)
- `#division-stack .space-y-3 > div` (index `0`: `NOV 67.6%` of 5 regular divisions)
- `#distribution .grid` (4 plain-language timing cards) & `#rule-of-thirds`
- `#roles-and-class`, `#roles-card .grid` (`16 vs. 16 mo`) & `#novice-prelims` (12-event EU `scoring.dance` sample)
- `#mature-class-card .space-y-2\.5 > div` (indices `0=graduated 46.2%`, `1=still active 7.5%`, `2=paused 46.4%`) & `#mature-class-card p.border-t`
- `#steps-card .space-y-3 > div` (indices `2=INT→ADV`, `3=ADV→ALS`, `4=ALS→CHMP`)
- `#frequency-card .space-y-3\.5 > div` (indices `0=low 40 mo`, `1=moderate 18 mo`, `2=high 9 mo`)
- `#cohorts tbody tr` (indices `1=2016–2019`, `2=2020–2021`, `4=2024–2025`) & `#cohorts .border-t`
- `#methodology-toggle`, `#methodology .border-t p` (indices `0=0-point prelims`, `3=Newcomer→Novice rule`), `#explore-more`
