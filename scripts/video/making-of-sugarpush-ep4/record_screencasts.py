"""Record silky-smooth 1280x720 live Playwright screencasts for Making of Sugar Push Episode 4.

Every clip:
- Blocks all analytics/Umami endpoints (never pollutes production stats)
- Uses locale="de-DE" for DE and locale="en-US" for EN
- Injects the binding Sugar Push product-demo dot cursor (round teal/white dot that
  elastically presses & emits a dual teal pulse ripple on every click) + document-anchored halo
- Measures exact ready timestamp so ffmpeg trims away 100% of page-load frames
- Extracts 3 keyframes (a_start, b_mid, c_end) per clip for visual QA

Usage:
  python3 scripts/video/making-of-sugarpush-ep4/record_screencasts.py de
  python3 scripts/video/making-of-sugarpush-ep4/record_screencasts.py en --only=map,pro
"""
import json
import os
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep4")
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
GAP = 0.65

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
      position: absolute; border-radius: 12px;
      border: 2.5px solid #2dd4bf;
      box-shadow: 0 0 0 4px rgba(45, 212, 191, 0.22);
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
    page.evaluate(
        f"""() => {{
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
    }}"""
    )


def clear_halos(page):
    page.evaluate("() => { document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove()); }")


def halo_box(page, box, hold_ms=1100):
    if not box:
        return
    vx, vy, w, h = box["x"] - 4, box["y"] - 4, box["width"] + 8, box["height"] + 8
    page.evaluate(
        f"""() => {{
      document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove());
      const el = document.createElement('div');
      el.className = 'sp-demo-halo';
      el.style.left = ({vx:.1f} + window.scrollX) + 'px';
      el.style.top = ({vy:.1f} + window.scrollY) + 'px';
      el.style.width = '{w:.1f}px'; el.style.height = '{h:.1f}px';
      document.body.appendChild(el);
      setTimeout(() => {{ el.style.opacity = '0'; setTimeout(() => el.remove(), 240); }}, {hold_ms});
    }}"""
    )


def smooth_scroll(page, target_y, ms=1200):
    clear_halos(page)
    page.evaluate(
        f"""() => new Promise(resolve => {{
      const start = window.scrollY;
      const delta = {target_y} - start;
      const t0 = performance.now();
      function step(now) {{
        const u = Math.min(1, (now - t0) / {ms});
        const e = u < 0.5 ? 4*u*u*u : 1 - Math.pow(-2*u + 2, 3) / 2;
        window.scrollTo(0, start + delta * e);
        if (u < 1) requestAnimationFrame(step); else resolve();
      }}
      requestAnimationFrame(step);
    }})"""
    )


def wait_until(t0, target_sec):
    rem = (t0 + target_sec) - time.monotonic()
    if rem > 0:
        time.sleep(rem)


def click_loc(page, loc, hold_ms=450, halo=True, move_ms=650):
    box = loc.bounding_box()
    if not box:
        return None
    tx = box["x"] + box["width"] / 2
    ty = box["y"] + box["height"] / 2
    move_cursor(page, tx, ty, ms=move_ms)
    if halo:
        halo_box(page, box, hold_ms=max(700, hold_ms + 300))
    ripple_at(page, tx, ty)
    loc.click()
    if hold_ms > 0:
        page.wait_for_timeout(hold_ms)
    return box


def open_ctx(browser, raw_subdir):
    d = os.path.join(RAW_DIR, raw_subdir)
    os.makedirs(d, exist_ok=True)
    ctx = browser.new_context(
        viewport={"width": 1280, "height": 720},
        device_scale_factor=1,
        locale="de-DE" if LANG == "de" else "en-US",
        record_video_dir=d,
        record_video_size={"width": 1280, "height": 720},
    )
    ctx.route("**/*umami*", lambda r: r.abort())
    ctx.route("**/*analytics*", lambda r: r.abort())
    ctx.route("**/cloud.umami.is/**", lambda r: r.abort())
    return ctx


def finalize_clip(seg_id, webm_path, trim_start, win_dur):
    out_mp4 = os.path.join(CLIP_DIR, f"{seg_id}.mp4")
    subprocess.check_call(
        [
            "ffmpeg",
            "-y",
            "-v",
            "warning",
            "-ss",
            f"{max(0.0, trim_start):.3f}",
            "-i",
            webm_path,
            "-t",
            f"{win_dur:.3f}",
            "-vf",
            "scale=1280:720,fps=30,format=yuv420p",
            "-c:v",
            "libx264",
            "-preset",
            "fast",
            "-crf",
            "20",
            "-an",
            out_mp4,
        ]
    )
    dur = float(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                out_mp4,
            ]
        )
        .decode()
        .strip()
    )
    print(f"[{LANG}] Saved {out_mp4} (trim={trim_start:.2f}s, dur={dur:.2f}s / target={win_dur:.2f}s)", flush=True)
    # Extract 3 keyframes for visual QA
    for label, frac in (("a_start", 0.08), ("b_mid", 0.50), ("c_end", 0.90)):
        ts = max(0.0, min(dur - 0.1, dur * frac))
        kf = os.path.join(KF_DIR, f"{seg_id}_{label}.png")
        subprocess.check_call(
            ["ffmpeg", "-y", "-v", "error", "-ss", f"{ts:.3f}", "-i", out_mp4, "-frames:v", "1", kf]
        )


def rec_world_map(browser):
    seg_id = "02_world_leap"
    win_dur = DUR[seg_id] + GAP
    url = "https://sugarpush.dance/de/weltkarte/" if LANG == "de" else "https://sugarpush.dance/world-map/"
    ctx = open_ctx(browser, seg_id)
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=40000)
    try:
        page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass
    page.wait_for_timeout(1600)
    inject_cursor(page)
    t_ready = time.monotonic()
    t0 = t_ready

    # Click All / Alle to reveal full global dataset
    all_btn = page.get_by_role("button", name="Alle (" if LANG == "de" else "All (").first
    if all_btn.count():
        wait_until(t0, 0.8)
        click_loc(page, all_btn, hold_ms=500, move_ms=650)

    # Switch to Pins view so Americas, Europe, Asia, Australia sparkle
    pins_btn = page.get_by_role("button", name="Pins", exact=True).first
    if pins_btn.count():
        wait_until(t0, 3.0)
        click_loc(page, pins_btn, hold_ms=500, move_ms=600)

    # Hold wide global view cleanly during the "1,238 -> 2,159 / 44 countries" beat
    move_cursor(page, 640, 355, ms=900)
    wait_until(t0, win_dur * 0.56)

    # Gentle 3-step zoom over North Atlantic / Europe (60px = 1 Leaflet zoom level)
    for i in range(3):
        page.mouse.move(660, 320)
        page.mouse.wheel(0, -60)
        page.wait_for_timeout(1050)

    wait_until(t0, win_dur + 0.4)
    webm = page.video.path()
    ctx.close()
    finalize_clip(seg_id, webm, t_ready - t_ctx, win_dur)


def rec_hero(browser):
    seg_id = "03_hero_and_ui"
    win_dur = DUR[seg_id] + GAP
    url = "https://sugarpush.dance/de/" if LANG == "de" else "https://sugarpush.dance/"
    ctx = open_ctx(browser, seg_id)
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=40000)
    try:
        page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass
    page.wait_for_timeout(1400)
    inject_cursor(page)
    t_ready = time.monotonic()
    t0 = t_ready

    # Gently scroll so all 4 unified 2x2 hero cards sit cleanly inside 1280x720
    wait_until(t0, 1.8)
    smooth_scroll(page, 210, ms=1200)

    # Move across hero cards & halo Near me / Socials
    move_cursor(page, 380, 330, ms=850)
    near_btn = page.get_by_role("button", name="In meiner Nähe" if LANG == "de" else "Near me").first
    if near_btn.count():
        box = near_btn.bounding_box()
        if box:
            move_cursor(page, box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, ms=700)
            halo_box(page, box, hold_ms=1400)
    wait_until(t0, win_dur * 0.48)

    # Move smoothly to the right column (Socials / Workshops card)
    move_cursor(page, 880, 360, ms=900)
    socials_heading = page.locator("h2, h3, a, button").filter(has_text="Socials").first
    if socials_heading.count():
        sbox = socials_heading.bounding_box()
        if sbox and 60 < sbox["y"] < 660:
            move_cursor(page, sbox["x"] + sbox["width"] / 2, sbox["y"] + sbox["height"] / 2, ms=650)
            halo_box(page, sbox, hold_ms=1400)

    wait_until(t0, win_dur * 0.78)
    # Glance at top-right language switcher (without navigating away)
    lang_btn = page.locator("#lang-switcher-trigger").first
    if lang_btn.count():
        smooth_scroll(page, 0, ms=900)
        lbox = lang_btn.bounding_box()
        if lbox:
            move_cursor(page, lbox["x"] + lbox["width"] / 2, lbox["y"] + lbox["height"] / 2, ms=700)
            halo_box(page, lbox, hold_ms=1300)

    wait_until(t0, win_dur + 0.4)
    webm = page.video.path()
    ctx.close()
    finalize_clip(seg_id, webm, t_ready - t_ctx, win_dur)


def rec_timeline(browser):
    seg_id = "04_filter_timeline"
    win_dur = DUR[seg_id] + GAP
    url = (
        "https://sugarpush.dance/de/events/?home=zuerich&reg=100&pro=country&wsdc=country"
        if LANG == "de"
        else "https://sugarpush.dance/events/?home=zuerich&reg=100&pro=country&wsdc=country"
    )
    ctx = open_ctx(browser, seg_id)
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=40000)
    try:
        page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass
    page.wait_for_timeout(1800)
    page.evaluate("() => window.scrollTo(0, 190)")
    page.wait_for_timeout(300)
    inject_cursor(page)
    t_ready = time.monotonic()
    t0 = t_ready

    # Glide over unified filter bar (area split-picker & category chips)
    move_cursor(page, 310, 175, ms=800)
    wait_until(t0, 3.2)
    move_cursor(page, 560, 175, ms=900)
    wait_until(t0, 5.8)
    move_cursor(page, 820, 175, ms=900)

    # Smooth-scroll down to Tourline rail & calm stone-gray grouped conflict cards
    wait_until(t0, win_dur * 0.48)
    smooth_scroll(page, 540, ms=1350)
    move_cursor(page, 480, 390, ms=800)
    wait_until(t0, win_dur * 0.78)
    smooth_scroll(page, 760, ms=1100)

    wait_until(t0, win_dur + 0.4)
    webm = page.video.path()
    ctx.close()
    finalize_clip(seg_id, webm, t_ready - t_ctx, win_dur)


def rec_pro(browser):
    seg_id = "05_youtube_trailer"
    win_dur = DUR[seg_id] + GAP
    url = (
        "https://sugarpush.dance/de/pros/fernanda-dubiel/"
        if LANG == "de"
        else "https://sugarpush.dance/pros/fernanda-dubiel/"
    )
    ctx = open_ctx(browser, seg_id)
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=40000)
    try:
        page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass
    page.wait_for_timeout(1500)
    page.evaluate("() => window.scrollTo(0, 0)")
    inject_cursor(page)
    t_ready = time.monotonic()
    t0 = t_ready

    # Start cleanly at y=0 (Fernanda Dubiel header, Rome, Italy, 14 upcoming events)
    move_cursor(page, 420, 260, ms=850)
    wait_until(t0, win_dur * 0.34)

    # Smooth-scroll over teaching focus & 2-click YouTube highlights
    smooth_scroll(page, 420, ms=1300)
    move_cursor(page, 620, 360, ms=800)
    wait_until(t0, win_dur * 0.68)

    # Smooth-scroll further to sticky Travel Route + Upcoming events (14)
    smooth_scroll(page, 860, ms=1300)
    move_cursor(page, 460, 410, ms=750)

    wait_until(t0, win_dur + 0.4)
    webm = page.video.path()
    ctx.close()
    finalize_clip(seg_id, webm, t_ready - t_ctx, win_dur)


def main():
    jobs = [
        ("map", rec_world_map),
        ("home", rec_hero),
        ("timeline", rec_timeline),
        ("pro", rec_pro),
    ]
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        for key, fn in jobs:
            if ONLY is not None and key not in ONLY:
                continue
            print(f"[{LANG}] Recording {key} ...", flush=True)
            fn(browser)
        browser.close()


if __name__ == "__main__":
    main()
