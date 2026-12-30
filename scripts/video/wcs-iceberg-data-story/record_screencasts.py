"""Record silky-smooth 1280x720 live Playwright screencasts for WCS Data Story #2:
"The West Coast Swing Iceberg: 92% Happens Away From WSDC".

Scenes:
- map_iceberg   -> /world-map/?types=wsdc&t=all&view=pins -> click All/Alle -> zoom Europe
- local_floors  -> /world-map/?types=social,course&t=all&view=pins -> sweep Socials/Classes -> search "Tokyo" -> halo 21

Every clip:
- Blocks all analytics/Umami endpoints (never pollutes production stats)
- Uses matching locale (en-US / de-DE) and clean Light Mode contrast
- Injects the binding Sugar Push product-demo dot cursor (round teal/white dot
  with dual teal pulse ripple and document-anchored focus halos)
- Records exact ready timestamp so ffmpeg trims away 100% of page-load frames
- Exports 3 verification keyframes (a_start, b_mid, c_end) per clip
"""
import functools
import http.server
import json
import os
import socketserver
import subprocess
import sys
import threading
import time
import urllib.request
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/wcs-iceberg-data-story")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

FORCE_LOCAL = "--local" in sys.argv
ONLY = None
for arg in sys.argv[2:]:
    if arg.startswith("--only="):
        ONLY = arg.split("=", 1)[1].strip()

CLIP_DIR = os.path.join(BASE, f"clips-{LANG}")
RAW_DIR = os.path.join(CLIP_DIR, "raw")
os.makedirs(RAW_DIR, exist_ok=True)

meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))
DUR = {s["id"]: float(s["duration"]) for s in meta["segments"]}

# Beat timings tuned to heard WAV timestamps (seconds from clip start)
BEATS = {
    "en": {
        "map_iceberg": {
            "halo_count_wsdc": 1.4,
            "tap_all": 14.5,
            "halo_count_all": 16.8,
            "zoom_europe": 20.0,
        },
        "local_floors": {
            "halo_socials": 1.4,
            "halo_classes": 3.2,
            "search_tokyo": 10.2,
            "halo_count": 13.4,
        },
    },
    "de": {
        "map_iceberg": {
            "halo_count_wsdc": 1.4,
            "tap_all": 14.8,
            "halo_count_all": 17.0,
            "zoom_europe": 20.2,
        },
        "local_floors": {
            "halo_socials": 1.4,
            "halo_classes": 3.2,
            "search_tokyo": 11.2,
            "halo_count": 14.0,
        },
    },
}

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
    }
    #sp-demo-cursor.sp-clicking {
      animation: spDotPulse 0.44s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes spDotPulse {
      0%   { transform: translate(-50%, -50%) scale(1); }
      28%  { transform: translate(-50%, -50%) scale(0.72); background: rgba(45, 212, 191, 0.52); }
      64%  { transform: translate(-50%, -50%) scale(1.18); background: rgba(45, 212, 191, 0.34); }
      100% { transform: translate(-50%, -50%) scale(1); }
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
      position: absolute; border-radius: 16px;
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


def halo_box(page, box, hold_ms=1400):
    if not box:
        return
    vx, vy, w, h = box["x"] - 4, box["y"] - 4, box["width"] + 8, box["height"] + 8
    page.evaluate(f"""() => {{
      document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove());
      const el = document.createElement('div');
      el.className = 'sp-demo-halo';
      el.style.left = ({vx:.1f} + window.scrollX) + 'px';
      el.style.top = ({vy:.1f} + window.scrollY) + 'px';
      el.style.width = '{w:.1f}px'; el.style.height = '{h:.1f}px';
      document.body.appendChild(el);
      setTimeout(() => {{ el.style.opacity = '0'; setTimeout(() => el.remove(), 240); }}, {hold_ms});
    }}""")


def wait_until(t_start, target_sec):
    rem = target_sec - (time.monotonic() - t_start)
    if rem > 0.02:
        time.sleep(rem)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def resolve_base_url():
    if not FORCE_LOCAL:
        probe_path = "/world-map/" if LANG == "en" else "/de/weltkarte/"
        try:
            req = urllib.request.Request(
                f"https://sugarpush.dance{probe_path}",
                headers={"User-Agent": "SugarPush-VideoRecorder/1.0"},
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                if resp.status == 200:
                    print(f"[{LANG}] Recording against LIVE https://sugarpush.dance", flush=True)
                    return "https://sugarpush.dance", None
        except Exception as e:
            print(f"[{LANG}] Live probe unavailable ({e}); using local dist-sugarpush/", flush=True)
    dist_dir = os.path.abspath("dist-sugarpush")
    if not os.path.isdir(dist_dir):
        raise SystemExit(f"dist-sugarpush/ not found at {dist_dir}")
    handler = functools.partial(QuietHandler, directory=dist_dir)
    httpd = socketserver.ThreadingTCPServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    print(f"[{LANG}] Recording against LOCAL http://127.0.0.1:{port} (dist-sugarpush/)", flush=True)
    return f"http://127.0.0.1:{port}", httpd


def open_map_page(browser, url, wait_after_ms=1400):
    ctx = browser.new_context(
        viewport={"width": 1280, "height": 720},
        device_scale_factor=1,
        locale="de-DE" if LANG == "de" else "en-US",
        record_video_dir=RAW_DIR,
        record_video_size={"width": 1280, "height": 720},
    )
    # Strict invariant: never pollute production Umami stats
    ctx.route("**/*umami*", lambda r: r.abort())
    ctx.route("**/*analytics*", lambda r: r.abort())
    ctx.route("**/cloud.umami.is/**", lambda r: r.abort())
    ctx.add_init_script("try { localStorage.setItem('wcs-theme', 'light'); } catch (e) {}")
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=35000)
    try:
        page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass
    page.wait_for_selector(".leaflet-container", timeout=15000)
    page.wait_for_timeout(wait_after_ms)
    inject_cursor(page)
    page.wait_for_timeout(150)
    t_ready = time.monotonic()
    trim_start = t_ready - t_ctx
    return ctx, page, t_ready, trim_start


def finalize_clip(ctx, page, clip_name, trim_start, target_dur):
    video = page.video
    page.close()
    ctx.close()
    raw_path = video.path()
    out_mp4 = os.path.join(CLIP_DIR, f"{clip_name}.mp4")
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "warning",
        "-ss", f"{trim_start:.3f}",
        "-i", raw_path,
        "-t", f"{target_dur:.3f}",
        "-vf", "scale=1280:720,fps=30,format=yuv420p",
        "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-an",
        out_mp4,
    ])
    kf_dir = os.path.join(CLIP_DIR, "keyframes")
    os.makedirs(kf_dir, exist_ok=True)
    for tag, ts in [("a_start", 0.6), ("b_mid", target_dur * 0.56), ("c_end", max(0.8, target_dur - 0.8))]:
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error",
            "-ss", f"{ts:.2f}", "-i", out_mp4, "-vframes", "1",
            os.path.join(kf_dir, f"{clip_name}_{tag}.png"),
        ])
    print(f"[{LANG}] CLIP READY -> {out_mp4} (trimmed {trim_start:.2f}s, len {target_dur:.2f}s)", flush=True)
    return out_mp4


def find_count_badge_box(page):
    pattern = "events" if LANG == "en" else "Events"
    return page.evaluate(f"""() => {{
      const els = Array.from(document.querySelectorAll('span, div, p'));
      for (const el of els) {{
        const txt = (el.textContent || '').trim();
        if (txt.includes('{pattern}') && txt.includes('·') && txt.length < 48 && el.children.length <= 2) {{
          const r = el.getBoundingClientRect();
          if (r.width > 40 && r.height > 12 && r.top < 220) {{
            return {{ x: r.x, y: r.y, width: r.width, height: r.height }};
          }}
        }}
      }}
      return null;
    }}""")


def record_map_iceberg(browser, base_url):
    b = BEATS[LANG]["map_iceberg"]
    target_dur = DUR["02_live_map_iceberg"] + 0.70
    prefix = "/world-map/" if LANG == "en" else "/de/weltkarte/"
    url = f"{base_url}{prefix}?types=wsdc&t=all&view=pins"
    ctx, page, t0, trim = open_map_page(browser, url, wait_after_ms=1600)

    move_cursor(page, 640, 340, ms=220)

    # Beat 1: Highlight the count badge showing only WSDC festivals
    wait_until(t0, b["halo_count_wsdc"])
    cbox = find_count_badge_box(page)
    if cbox:
        move_cursor(page, cbox["x"] + cbox["width"] / 2, cbox["y"] + cbox["height"] + 16, ms=600)
        halo_box(page, cbox, hold_ms=2600)

    # Beat 2: Tap "All (" / "Alle (" to light up the entire WCS iceberg
    wait_until(t0, b["tap_all"])
    all_label = "All (" if LANG == "en" else "Alle ("
    all_btn = page.get_by_role("button", name=all_label).first
    ab = all_btn.bounding_box()
    if ab:
        cx, cy = ab["x"] + ab["width"] / 2, ab["y"] + ab["height"] / 2
        move_cursor(page, cx, cy, ms=600)
        ripple_at(page, cx, cy)
        all_btn.click()

    # Beat 3: Highlight updated count badge (cursor parked cleanly below badge)
    wait_until(t0, b["halo_count_all"])
    cbox2 = find_count_badge_box(page)
    if cbox2:
        move_cursor(page, cbox2["x"] + cbox2["width"] / 2, cbox2["y"] + cbox2["height"] + 16, ms=550)
        halo_box(page, cbox2, hold_ms=2600)

    # Beat 4: Gentle zoom into Europe to reveal the dense grassroots network
    wait_until(t0, b["zoom_europe"])
    move_cursor(page, 695, 338, ms=700)
    for _ in range(4):
        page.mouse.wheel(0, -60)
        page.wait_for_timeout(420)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "02_live_map_iceberg", trim, target_dur)


def record_local_floors(browser, base_url):
    b = BEATS[LANG]["local_floors"]
    target_dur = DUR["05_live_local_floors"] + 0.70
    prefix = "/world-map/" if LANG == "en" else "/de/weltkarte/"
    url = f"{base_url}{prefix}?types=social,course&t=all&view=pins"
    ctx, page, t0, trim = open_map_page(browser, url, wait_after_ms=1600)

    move_cursor(page, 640, 340, ms=220)

    # Beat 1: Sweep Socials filter chip
    wait_until(t0, b["halo_socials"])
    soc_btn = page.get_by_role("button", name="Socials").first
    sb = soc_btn.bounding_box()
    if sb:
        move_cursor(page, sb["x"] + sb["width"] / 2, sb["y"] + sb["height"] / 2, ms=550)
        halo_box(page, sb, hold_ms=1500)

    # Beat 2: Sweep Classes / Kurse filter chip
    wait_until(t0, b["halo_classes"])
    cls_name = "Classes" if LANG == "en" else "Kurse"
    cls_btn = page.get_by_role("button", name=cls_name).first
    cb = cls_btn.bounding_box()
    if cb:
        move_cursor(page, cb["x"] + cb["width"] / 2, cb["y"] + cb["height"] / 2, ms=550)
        halo_box(page, cb, hold_ms=1500)

    # Beat 3: Search "Tokyo" (zero WSDC festivals, 21 local floors)
    wait_until(t0, b["search_tokyo"])
    search_input = page.locator('input[type="search"]').first
    ib = search_input.bounding_box()
    if ib:
        cx, cy = ib["x"] + ib["width"] * 0.45, ib["y"] + ib["height"] / 2
        move_cursor(page, cx, cy, ms=600)
        ripple_at(page, cx, cy)
        search_input.click()
        search_input.fill("Tokyo")
        page.wait_for_timeout(300)
        ib2 = search_input.bounding_box()
        if ib2:
            halo_box(page, ib2, hold_ms=1400)

    # Beat 4: Highlight the 21-result count badge
    wait_until(t0, b["halo_count"])
    cbox = find_count_badge_box(page)
    if cbox:
        move_cursor(page, cbox["x"] + cbox["width"] / 2, cbox["y"] + cbox["height"] + 16, ms=550)
        halo_box(page, cbox, hold_ms=3400)

    # Beat 5: Click the Clusters toggle or zoom out? Actually keep view clean on Europe/Asia world copy
    # and pan modestly right-to-left (keeps markers on primary Leaflet world copy)
    page.wait_for_timeout(600)
    move_cursor(page, 900, 390, ms=400)
    page.mouse.down()
    for step in range(1, 17):
        u = step / 16.0
        e = u * u * (3 - 2 * u)
        px = 900 - 300 * e
        py = 390
        page.mouse.move(px, py)
        page.evaluate(f"() => {{ const c = document.getElementById('sp-demo-cursor'); if (c) {{ c.style.left = '{px:.1f}px'; c.style.top = '{py:.1f}px'; }} window.__spCur = {{x: {px:.1f}, y: {py:.1f}}}; }}")
        page.wait_for_timeout(24)
    page.mouse.up()
    page.wait_for_timeout(600)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "05_live_local_floors", trim, target_dur)


SCENES = {
    "map_iceberg": record_map_iceberg,
    "local_floors": record_local_floors,
}


def main():
    base_url, httpd = resolve_base_url()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            try:
                if ONLY:
                    if ONLY not in SCENES:
                        raise SystemExit(f"Unknown scene '{ONLY}'. Choose from: {', '.join(SCENES)}")
                    SCENES[ONLY](browser, base_url)
                else:
                    for name, fn in SCENES.items():
                        fn(browser, base_url)
            finally:
                browser.close()
    finally:
        if httpd:
            httpd.shutdown()


if __name__ == "__main__":
    main()
