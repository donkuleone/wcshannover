"""Record silky-smooth 1280x720 live Playwright screencasts for Making of Sugar Push Episode 5.

Every clip:
- Blocks all analytics/Umami endpoints (never pollutes production stats)
- Uses locale="de-DE" for DE and locale="en-US" for EN, Light Mode
- Injects the binding Sugar Push product-demo dot cursor (round teal/white dot that
  elastically presses & emits a dual teal pulse ripple on every click) + document-anchored halos
- Measures exact ready timestamp so ffmpeg trims away 100% of page-load frames
- Extracts 3 keyframes (a_start, b_mid, c_end) per clip for visual QA

Usage:
  python3 scripts/video/making-of-sugarpush-ep5/record_screencasts.py de
  python3 scripts/video/making-of-sugarpush-ep5/record_screencasts.py en --only=pro,insights
"""
import json
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep5")
LANG = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "de"
assert LANG in ("de", "en")

ONLY = None
for arg in sys.argv[1:]:
    if arg.startswith("--only="):
        ONLY = {x.strip() for x in arg.split("=", 1)[1].split(",") if x.strip()}

CLIP_DIR = os.path.join(BASE, f"clips-{LANG}")
RAW_DIR = os.path.join(CLIP_DIR, "raw")
KF_DIR = os.path.join(CLIP_DIR, "keyframes")
os.makedirs(RAW_DIR, exist_ok=True)
os.makedirs(KF_DIR, exist_ok=True)

meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))
DUR = {s["id"]: float(s["duration"]) for s in meta["segments"]}
GAP = 0.70

CURSOR_JS = r"""
() => {
  if (document.getElementById('sp-demo-cursor')) return;
  const style = document.createElement('style');
  style.textContent = `
    #sp-demo-cursor {
      position: fixed; left: 640px; top: 360px; width: 26px; height: 26px;
      border-radius: 9999px;
      z-index: 2147483647; pointer-events: none;
      transform: translate(-50%, -50%) scale(1);
      background: rgba(45, 212, 191, 0.24);
      border: 2.5px solid rgba(255, 255, 255, 0.96);
      box-shadow:
        0 0 0 2px rgba(13, 148, 136, 0.58),
        0 4px 14px rgba(15, 23, 42, 0.34);
      display: flex; align-items: center; justify-content: center;
      will-change: transform, left, top;
    }
    #sp-demo-cursor .sp-dot-core {
      width: 10px; height: 10px; border-radius: 9999px;
      background: radial-gradient(circle at 35% 35%, #5eead4 0%, #14b8a6 55%, #0d9488 100%);
      box-shadow: 0 0 8px rgba(45, 212, 191, 0.72);
      transition: transform 0.14s ease;
    }
    #sp-demo-cursor.sp-clicking {
      animation: spDotPulse 0.44s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes spDotPulse {
      0%   { transform: translate(-50%, -50%) scale(1); background: rgba(45, 212, 191, 0.24); }
      28%  { transform: translate(-50%, -50%) scale(0.72); background: rgba(45, 212, 191, 0.52); }
      64%  { transform: translate(-50%, -50%) scale(1.18); background: rgba(45, 212, 191, 0.34); }
      100% { transform: translate(-50%, -50%) scale(1); background: rgba(45, 212, 191, 0.24); }
    }
    .sp-demo-ripple {
      position: fixed; width: 26px; height: 26px; border-radius: 9999px;
      border: 3px solid #14b8a6; background: rgba(45, 212, 191, 0.26);
      box-shadow: 0 0 12px rgba(45, 212, 191, 0.45);
      z-index: 2147483646; pointer-events: none;
      transform: translate(-50%, -50%) scale(0.85);
      animation: spRipple 0.70s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .sp-demo-ripple-2 {
      position: fixed; width: 26px; height: 26px; border-radius: 9999px;
      border: 2px solid #2dd4bf; background: rgba(45, 212, 191, 0.10);
      z-index: 2147483645; pointer-events: none;
      transform: translate(-50%, -50%) scale(0.85);
      animation: spRipple2 0.64s cubic-bezier(0.16, 1, 0.3, 1) 0.13s forwards;
      opacity: 0;
    }
    @keyframes spRipple {
      0%   { opacity: 0.95; transform: translate(-50%, -50%) scale(0.85); }
      100% { opacity: 0;    transform: translate(-50%, -50%) scale(2.85); }
    }
    @keyframes spRipple2 {
      0%   { opacity: 0.78; transform: translate(-50%, -50%) scale(0.85); }
      100% { opacity: 0;    transform: translate(-50%, -50%) scale(2.35); }
    }
    .sp-demo-halo {
      position: absolute; border-radius: 14px;
      border: 2.5px solid #14b8a6;
      box-shadow: 0 0 0 4px rgba(45, 212, 191, 0.24);
      z-index: 2147483644; pointer-events: none;
      transition: opacity 0.22s ease;
    }
  `;
  document.head.appendChild(style);
  const cur = document.createElement('div');
  cur.id = 'sp-demo-cursor';
  cur.innerHTML = `<span class="sp-dot-core"></span>`;
  document.body.appendChild(cur);
  window.__spCur = { x: 640, y: 360 };
}
"""


def inject_cursor(page):
    page.evaluate(CURSOR_JS)


def move_cursor(page, tx, ty, ms=650):
    steps = max(12, int(ms / 22))
    pos = page.evaluate("() => window.__spCur || {x: 640, y: 360}")
    sx, sy = pos["x"], pos["y"]
    for i in range(1, steps + 1):
        u = i / steps
        e = u * u * (3 - 2 * u)
        cx = sx + (tx - sx) * e
        cy = sy + (ty - sy) * e
        page.evaluate(
            f"() => {{ const c = document.getElementById('sp-demo-cursor'); "
            f"if (c) {{ c.style.left = '{cx:.1f}px'; c.style.top = '{cy:.1f}px'; }} "
            f"window.__spCur = {{x: {cx:.1f}, y: {cy:.1f}}}; }}"
        )
        page.mouse.move(cx, cy)
        page.wait_for_timeout(max(10, int(ms / steps)))


def ripple_at(page, x, y):
    page.evaluate(f"""() => {{
      const c = document.getElementById('sp-demo-cursor');
      if (c) {{
        c.classList.remove('sp-clicking');
        void c.offsetWidth;
        c.classList.add('sp-clicking');
        setTimeout(() => c.classList.remove('sp-clicking'), 460);
      }}
      const r1 = document.createElement('div');
      r1.className = 'sp-demo-ripple';
      r1.style.left = '{x:.1f}px'; r1.style.top = '{y:.1f}px';
      document.body.appendChild(r1);
      const r2 = document.createElement('div');
      r2.className = 'sp-demo-ripple-2';
      r2.style.left = '{x:.1f}px'; r2.style.top = '{y:.1f}px';
      document.body.appendChild(r2);
      setTimeout(() => {{ r1.remove(); r2.remove(); }}, 850);
    }}""")


def clear_halos(page):
    page.evaluate("() => { document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove()); }")


def halo_box(page, box, pad=6):
    if not box:
        return
    vx, vy, w, h = box["x"] - pad, box["y"] - pad, box["width"] + pad * 2, box["height"] + pad * 2
    page.evaluate(f"""() => {{
      document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove());
      const h = document.createElement('div');
      h.className = 'sp-demo-halo';
      h.style.left = '{vx:.1f}px';
      h.style.top = '({vy:.1f} + window.scrollY)px';
      h.style.top = ({vy:.1f} + window.scrollY) + 'px';
      h.style.width = '{w:.1f}px';
      h.style.height = '{h:.1f}px';
      document.body.appendChild(h);
    }}""")


def smooth_scroll_to_y(page, target_y, ms=1200):
    target_y = max(0, float(target_y))
    start_y = page.evaluate("() => window.scrollY || 0")
    steps = max(20, int(ms / 24))
    for i in range(1, steps + 1):
        u = i / steps
        e = u * u * (3 - 2 * u)
        ny = start_y + (target_y - start_y) * e
        page.evaluate(f"window.scrollTo({{ top: {ny:.1f}, behavior: 'instant' }})")
        page.wait_for_timeout(max(12, int(ms / steps)))


def wait_until(t0, sec):
    rem = (t0 + sec) - time.monotonic()
    if rem > 0:
        time.sleep(rem)


def block_analytics(route):
    url = route.request.url
    if any(k in url for k in ("umami", "analytics", "/api/send", "cloud.umami.is", "plausible")):
        route.abort()
    else:
        route.continue_()


def finalize_clip(raw_webm, out_mp4, trim_start, target_dur):
    vf = (
        f"scale=1280:720:force_original_aspect_ratio=decrease,"
        f"pad=1280:720:(ow-iw)/2:(oh-ih)/2,fps=30,"
        f"tpad=stop_mode=clone:stop_duration=2.0,trim=0:{target_dur:.3f},setpts=PTS-STARTPTS,format=yuv420p"
    )
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "warning",
        "-ss", f"{max(0.0, trim_start):.3f}",
        "-i", raw_webm,
        "-vf", vf,
        "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-an",
        out_mp4,
    ])
    stem = os.path.splitext(os.path.basename(out_mp4))[0]
    for label, frac in (("a_start", 0.08), ("b_mid", 0.50), ("c_end", 0.88)):
        ts = max(0.1, target_dur * frac)
        kf = os.path.join(KF_DIR, f"{stem}_{label}.png")
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error",
            "-ss", f"{ts:.2f}", "-i", out_mp4,
            "-frames:v", "1", kf,
        ])
    print(f"[{LANG}] Recorded {out_mp4} (trim={trim_start:.2f}s, dur={target_dur:.2f}s)", flush=True)


def run_clip(name, seg_id, url, choreography):
    target_dur = DUR[seg_id] + GAP + 0.35
    out_mp4 = os.path.join(CLIP_DIR, f"{seg_id}.mp4")
    locale = "de-DE" if LANG == "de" else "en-US"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            device_scale_factor=1,
            locale=locale,
            color_scheme="light",
            record_video_dir=RAW_DIR,
            record_video_size={"width": 1280, "height": 720},
        )
        page = ctx.new_page()
        page.route("**/*", block_analytics)
        rec_t0 = time.monotonic()
        page.goto(url, wait_until="networkidle", timeout=45000)
        page.wait_for_timeout(1200)
        inject_cursor(page)
        page.wait_for_timeout(200)
        ready_t = time.monotonic() - rec_t0
        t0 = time.monotonic()
        choreography(page, t0, target_dur)
        wait_until(t0, target_dur + 0.6)
        raw_path = page.video.path()
        ctx.close()
        browser.close()
    finalize_clip(raw_path, out_mp4, ready_t, target_dur)


def clip_pro_radar_wsdc(page, t0, target_dur):
    # Start calmly at the top of Fernanda Dubiel's updated profile (Rome, Italy, WSDC #12089)
    move_cursor(page, 1080, 210, 600)
    wait_until(t0, 2.2)

    # Highlight WSDC pill / ID 12089 if visible
    pill = page.locator("button:has-text('12089'), a:has-text('12089'), span:has-text('12089')").first
    if pill.count() > 0:
        box = pill.bounding_box()
        if box and box["y"] < 660:
            halo_box(page, box, pad=6)
            move_cursor(page, min(1160, box["x"] + box["width"] + 24), box["y"] + box["height"] / 2, 700)
            ripple_at(page, box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            wait_until(t0, 6.0)
            clear_halos(page)

    # Smooth scroll to WSDC Points & Competition History section (sticky header offset >= 120px)
    wsdc_head = page.locator("h2:has-text('WSDC'), section:has-text('WSDC Points')").first
    if wsdc_head.count() > 0:
        hy = wsdc_head.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, hy - 130), 1300)
        wait_until(t0, 9.5)
        box = wsdc_head.bounding_box()
        if box:
            halo_box(page, {"x": box["x"], "y": max(90, box["y"]), "width": min(box["width"], 760), "height": box["height"]}, pad=8)
            move_cursor(page, 1080, 320, 700)
        wait_until(t0, 14.5)
        clear_halos(page)

    # Scroll slightly further to show the cumulative points SVG chart
    chart = page.locator("h3:has-text('Cumulative'), h3:has-text('Punkteverlauf'), h3:has-text('Punkte'), svg[role='img']").first
    if chart.count() > 0:
        cy = chart.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, cy - 135), 1150)
        move_cursor(page, 1120, 420, 700)
        wait_until(t0, 21.5)

    # Smooth scroll to YouTube Highlights section
    yt_head = page.locator("h2:has-text('YOUTUBE'), h2:has-text('YouTube'), h3:has-text('YOUTUBE'), h3:has-text('YouTube')").first
    if yt_head.count() > 0:
        yy = yt_head.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, yy - 135), 1350)
        wait_until(t0, 25.0)
        box = yt_head.bounding_box()
        if box:
            halo_box(page, {"x": box["x"], "y": max(90, box["y"]), "width": min(box["width"], 520), "height": box["height"]}, pad=8)
            move_cursor(page, 1020, 380, 650)
        wait_until(t0, target_dur - 1.0)
        clear_halos(page)


def clip_data_story_insights(page, t0, target_dur):
    # Hero + live update date
    move_cursor(page, 1090, 260, 600)
    wait_until(t0, 3.0)

    # Highlight H1 hero
    h1 = page.locator("h1").first
    if h1.count() > 0:
        box = h1.bounding_box()
        if box:
            halo_box(page, box, pad=8)
    wait_until(t0, 6.2)
    clear_halos(page)

    # Scroll to Milestones chart (sticky header clearance >= 135px)
    ms = page.locator("#milestones").first
    if ms.count() > 0:
        my = ms.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, my - 130), 1250)
        move_cursor(page, 1110, 330, 650)
        wait_until(t0, 12.2)

    # Scroll to Covid-19 dip section
    cv = page.locator("#covid-impact").first
    if cv.count() > 0:
        cy = cv.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, cy - 130), 1350)
        move_cursor(page, 1120, 390, 650)
        wait_until(t0, 17.5)

    # Gently scroll to methodology section for open transparency beat
    mt = page.locator("#methodology").first
    if mt.count() > 0:
        mty = mt.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, mty - 135), 1300)
        move_cursor(page, 1100, 350, 600)
        wait_until(t0, target_dur - 1.0)


def clip_youtube_and_r2(page, t0, target_dur):
    # Calm start on homepage hero
    move_cursor(page, 1080, 260, 600)
    wait_until(t0, 3.0)

    # Smooth scroll down to the native Cloudflare R2 teaser video section ("Sugar Push in under 2 minutes" / DE pendant)
    vid_head = page.locator("h2:has-text('2 minutes'), h2:has-text('2 Minuten'), h2:has-text('under 2'), h2:has-text('Video')").first
    if vid_head.count() > 0:
        vy = vid_head.evaluate("el => el.getBoundingClientRect().top + window.scrollY")
        smooth_scroll_to_y(page, max(0, vy - 120), 1500)
        wait_until(t0, 9.5)
        box = vid_head.bounding_box()
        if box:
            halo_box(page, {"x": box["x"], "y": max(90, box["y"]), "width": min(box["width"], 680), "height": box["height"] + 16}, pad=10)
            move_cursor(page, 980, min(520, box["y"] + 150), 750)
            ripple_at(page, 980, min(520, box["y"] + 150))
        wait_until(t0, 15.5)
        clear_halos(page)
        # Scroll slightly to show footer / "No cookies" / calm bottom framing
        smooth_scroll_to_y(page, max(0, vy + 180), 1300)
        move_cursor(page, 1080, 420, 650)
        wait_until(t0, target_dur - 1.0)
    else:
        # Fallback: scroll to lower section gracefully
        smooth_scroll_to_y(page, 1400, 1800)
        wait_until(t0, target_dur - 1.0)


JOBS = [
    (
        "pro",
        "02_pro_radar_wsdc",
        f"https://sugarpush.dance/{'de/' if LANG == 'de' else ''}pros/fernanda-dubiel/",
        clip_pro_radar_wsdc,
    ),
    (
        "insights",
        "03_data_story_insights",
        f"https://sugarpush.dance/{'de/' if LANG == 'de' else ''}insights/wsdc-progression/",
        clip_data_story_insights,
    ),
    (
        "r2",
        "04_youtube_and_r2",
        f"https://sugarpush.dance/{'de/' if LANG == 'de' else ''}",
        clip_youtube_and_r2,
    ),
]

for key, seg_id, url, fn in JOBS:
    if ONLY is not None and key not in ONLY and seg_id not in ONLY:
        continue
    print(f"[{LANG}] Recording {seg_id} from {url} ...", flush=True)
    run_clip(key, seg_id, url, fn)
