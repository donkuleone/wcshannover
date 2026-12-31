"""Record silky-smooth 1280x720 live Playwright screencasts for WCS Data Story #2 (Novice Hell).

Every clip:
- Blocks all analytics/Umami endpoints (never pollutes production stats)
- Uses matching locale (en-US / de-DE) and clean Light Mode contrast
- Defaults to freshly built local dist-sugarpush/, or probes live if --live is passed
  (and verifies both #division-stack and #novice-prelims are present)
- Waits until BOTH wsdc-community-insights.json and wsdc-round-funnels.json finish loading
- Injects the binding Sugar Push product-demo dot cursor (round teal/white dot
  that elastically presses & emits a dual teal pulse ripple on every click)
- Uses document-anchored focus halos and behavior: 'instant' rAF smooth scrolling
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

BASE = os.environ.get("OUT_DIR", "videos/novice-hell-data-story")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

USE_LIVE = "--live" in sys.argv
ONLY = None
for arg in sys.argv[2:]:
    if arg.startswith("--only="):
        ONLY = arg.split("=", 1)[1].strip()

CLIP_DIR = os.path.join(BASE, f"clips-{LANG}")
RAW_DIR = os.path.join(CLIP_DIR, "raw")
os.makedirs(RAW_DIR, exist_ok=True)

meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))
DUR = {s["id"]: float(s["duration"]) for s in meta["segments"]}

# Exact choreography beat timings (seconds from clip start; tuned to heard WAV beats)
BEATS = {
    "en": {
        "big_room": {
            "kpi_novice": 1.8,
            "scroll_stack": 7.0,
            "halo_stack_nov": 10.6,
            "scroll_dist": 20.2,
            "halo_dist_kpis": 23.0,
            "scroll_thirds": 28.4,
            "halo_thirds": 30.4,
        },
        "roles": {
            "halo_roles": 5.0,
            "halo_leader_follower": 10.2,
            "scroll_prelims": 18.8,
            "halo_prelims": 23.0,
            "halo_key": 37.5,
        },
        "mature": {
            "halo_card": 1.8,
            "trace_grad": 18.2,
            "trace_stop": 21.8,
            "trace_active": 25.8,
            "halo_takeaway": 30.4,
        },
        "steps_freq": {
            "halo_steps": 5.4,
            "trace_steps": [8.6, 10.2, 12.0],
            "halo_freq": 13.8,
            "trace_low": 20.8,
            "trace_mod": 24.8,
            "trace_high": 27.6,
        },
        "cohorts": {
            "halo_2016": 7.2,
            "halo_2020": 16.8,
            "point_2024": 21.4,
            "halo_takeaway": 24.8,
        },
        "method": {
            "click_toggle": 0.8,
            "halo_p1": 2.6,
            "halo_p4": 6.2,
            "scroll_cta": 11.2,
            "halo_cta": 12.5,
        },
    },
    "de": {
        "big_room": {
            "kpi_novice": 1.8,
            "scroll_stack": 7.8,
            "halo_stack_nov": 11.5,
            "scroll_dist": 20.2,
            "halo_dist_kpis": 23.0,
            "scroll_thirds": 28.5,
            "halo_thirds": 30.4,
        },
        "roles": {
            "halo_roles": 5.2,
            "halo_leader_follower": 10.5,
            "scroll_prelims": 19.2,
            "halo_prelims": 23.2,
            "halo_key": 37.2,
        },
        "mature": {
            "halo_card": 1.8,
            "trace_grad": 20.0,
            "trace_stop": 23.0,
            "trace_active": 27.6,
            "halo_takeaway": 31.6,
        },
        "steps_freq": {
            "halo_steps": 5.2,
            "trace_steps": [8.8, 10.8, 12.6],
            "halo_freq": 14.3,
            "trace_low": 22.0,
            "trace_mod": 26.2,
            "trace_high": 28.8,
        },
        "cohorts": {
            "halo_2016": 6.4,
            "halo_2020": 17.5,
            "point_2024": 22.2,
            "halo_takeaway": 26.0,
        },
        "method": {
            "click_toggle": 0.8,
            "halo_p1": 2.6,
            "halo_p4": 6.2,
            "scroll_cta": 11.8,
            "halo_cta": 13.1,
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
      transition: transform 0.14s ease;
    }
    #sp-demo-cursor.sp-clicking {
      animation: spDotPulse 0.44s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes spDotPulse {
      0%   {
        transform: translate(-50%, -50%) scale(1);
        background: rgba(45, 212, 191, 0.24);
        box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.58), 0 4px 14px rgba(15, 23, 42, 0.34);
      }
      28%  {
        transform: translate(-50%, -50%) scale(0.72);
        background: rgba(45, 212, 191, 0.52);
        box-shadow: 0 0 0 4px rgba(45, 212, 191, 0.72), 0 2px 10px rgba(13, 148, 136, 0.55);
      }
      64%  {
        transform: translate(-50%, -50%) scale(1.18);
        background: rgba(45, 212, 191, 0.34);
        box-shadow: 0 0 0 3px rgba(45, 212, 191, 0.45), 0 4px 16px rgba(13, 148, 136, 0.40);
      }
      100% {
        transform: translate(-50%, -50%) scale(1);
        background: rgba(45, 212, 191, 0.24);
        box-shadow: 0 0 0 2px rgba(13, 148, 136, 0.58), 0 4px 14px rgba(15, 23, 42, 0.34);
      }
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


def clear_halos(page):
    page.evaluate("() => { document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove()); }")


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


def smooth_scroll(page, target_y, ms=1000):
    clear_halos(page)
    page.evaluate(f"""() => new Promise(resolve => {{
      const start = window.scrollY;
      const delta = {target_y} - start;
      const t0 = performance.now();
      const dur = {ms};
      function step(now) {{
        const u = Math.min(1, (now - t0) / dur);
        const e = u < 0.5 ? 4*u*u*u : 1 - Math.pow(-2*u + 2, 3) / 2;
        window.scrollTo({{ top: start + delta * e, left: 0, behavior: 'instant' }});
        if (u < 1) requestAnimationFrame(step);
        else resolve();
      }}
      requestAnimationFrame(step);
    }})""")


def wait_until(t_start, target_sec):
    rem = target_sec - (time.monotonic() - t_start)
    if rem > 0.02:
        time.sleep(rem)


def section_top(page, selector, offset=72):
    y = page.evaluate(
        f"() => {{ const el = document.querySelector({json.dumps(selector)}); "
        f"return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - {offset})) : 0; }}"
    )
    return int(y)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def resolve_base_url():
    """Default to freshly built dist-sugarpush/; use live only when --live and DOM IDs exist."""
    if USE_LIVE:
        probe_path = "/insights/novice-division/" if LANG == "en" else "/de/insights/novice-division/"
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


def open_recorded_page(browser, url, pre_scroll_selector=None, pre_scroll_offset=68, wait_after_ms=900):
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
    # Crisp Light Mode for consistent visual clarity against Teal dot cursor
    ctx.add_init_script("try { localStorage.setItem('wcs-theme', 'light'); } catch (e) {}")
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=35000)
    try:
        page.wait_for_load_state("networkidle", timeout=20000)
    except Exception:
        pass
    # Strictly wait for BOTH async JSON payloads to render
    page.wait_for_selector("#division-stack", timeout=15000)
    page.wait_for_selector("#novice-prelims", timeout=15000)
    page.wait_for_timeout(wait_after_ms)
    if pre_scroll_selector:
        y = section_top(page, pre_scroll_selector, offset=pre_scroll_offset)
        page.evaluate(f"() => window.scrollTo({{ top: {y}, left: 0, behavior: 'instant' }})")
        page.wait_for_timeout(350)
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
    for tag, ts in [("a_start", 0.6), ("b_mid", target_dur * 0.52), ("c_end", max(0.8, target_dur - 0.8))]:
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error",
            "-ss", f"{ts:.2f}", "-i", out_mp4, "-vframes", "1",
            os.path.join(kf_dir, f"{clip_name}_{tag}.png"),
        ])
    print(f"[{LANG}] CLIP READY -> {out_mp4} (trimmed {trim_start:.2f}s, len {target_dur:.2f}s)", flush=True)
    return out_mp4


def page_url(base_url):
    path = "/insights/novice-division/" if LANG == "en" else "/de/insights/novice-division/"
    return f"{base_url}{path}"


def record_big_room(browser, base_url):
    b = BEATS[LANG]["big_room"]
    target_dur = DUR["02_big_room_and_thirds"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), pre_scroll_selector="#overview-kpis", pre_scroll_offset=84)
    move_cursor(page, 620, 260, ms=220)

    # Beat 1: Halo 64.2% Novice share KPI
    wait_until(t0, b["kpi_novice"])
    kpi0 = page.locator("#overview-kpis > div").first
    kb = kpi0.bounding_box()
    if kb:
        move_cursor(page, kb["x"] + kb["width"] / 2, kb["y"] + kb["height"] * 0.82, ms=600)
        halo_box(page, kb, hold_ms=3200)

    # Beat 2: Smooth scroll to 5-division bar chart (#division-stack)
    wait_until(t0, b["scroll_stack"])
    smooth_scroll(page, section_top(page, "#division-stack", offset=68), ms=950)

    wait_until(t0, b["halo_stack_nov"])
    nov_bar = page.locator("#division-stack .space-y-3 > div").first
    nb = nov_bar.bounding_box()
    if nb:
        move_cursor(page, nb["x"] + nb["width"] * 0.42, nb["y"] + nb["height"] / 2, ms=600)
        halo_box(page, nb, hold_ms=4200)

    # Beat 3: Smooth scroll to #distribution (16 mo, 5 finals)
    wait_until(t0, b["scroll_dist"])
    smooth_scroll(page, section_top(page, "#distribution", offset=64), ms=1000)

    wait_until(t0, b["halo_dist_kpis"])
    dist_grid = page.locator("#distribution .grid").first
    db = dist_grid.bounding_box()
    if db:
        move_cursor(page, db["x"] + db["width"] * 0.37, db["y"] + db["height"] * 0.80, ms=550)
        halo_box(page, db, hold_ms=3600)

    # Beat 4: Frame & halo #rule-of-thirds
    wait_until(t0, b["scroll_thirds"])
    ty = page.evaluate(
        "() => { const el = document.getElementById('rule-of-thirds'); "
        "return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - 260)) : window.scrollY + 280; }"
    )
    smooth_scroll(page, int(ty), ms=900)

    wait_until(t0, b["halo_thirds"])
    thirds_el = page.locator("#rule-of-thirds").first
    tb = thirds_el.bounding_box()
    if tb:
        move_cursor(page, tb["x"] + tb["width"] * 0.50, tb["y"] + tb["height"] * 0.62, ms=550)
        halo_box(page, tb, hold_ms=7000)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "02_big_room_and_thirds", trim, target_dur)


def record_roles(browser, base_url):
    b = BEATS[LANG]["roles"]
    target_dur = DUR["03_roles_and_prelims"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), pre_scroll_selector="#roles-and-class", pre_scroll_offset=64)
    move_cursor(page, 300, 260, ms=220)

    wait_until(t0, b["halo_roles"])
    rc = page.locator("#roles-card").first.bounding_box()
    if rc:
        move_cursor(page, rc["x"] + rc["width"] * 0.50, rc["y"] + 210, ms=600)
        halo_box(page, rc, hold_ms=3000)

    wait_until(t0, b["halo_leader_follower"])
    tiles = page.locator("#roles-card .grid").first.bounding_box()
    if tiles:
        move_cursor(page, tiles["x"] + tiles["width"] * 0.50, tiles["y"] + tiles["height"] * 0.78, ms=600)
        halo_box(page, tiles, hold_ms=4200)

    wait_until(t0, b["scroll_prelims"])
    py = page.evaluate(
        "() => { const el = document.getElementById('novice-prelims'); "
        "return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - 220)) : window.scrollY + 180; }"
    )
    smooth_scroll(page, int(py), ms=850)

    wait_until(t0, b["halo_prelims"])
    pr = page.locator("#novice-prelims").first.bounding_box()
    if pr:
        move_cursor(page, pr["x"] + pr["width"] * 0.35, pr["y"] + pr["height"] * 0.56, ms=600)
        halo_box(page, pr, hold_ms=6500)

    wait_until(t0, b["halo_key"])
    pr2 = page.locator("#novice-prelims").first.bounding_box()
    if pr2:
        move_cursor(page, pr2["x"] + pr2["width"] * 0.60, pr2["y"] + pr2["height"] * 0.84, ms=550)
        halo_box(page, pr2, hold_ms=4500)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "03_roles_and_prelims", trim, target_dur)


def record_mature(browser, base_url):
    b = BEATS[LANG]["mature"]
    target_dur = DUR["04_other_half_2015_2019"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), pre_scroll_selector="#roles-and-class", pre_scroll_offset=64)
    move_cursor(page, 940, 260, ms=220)

    wait_until(t0, b["halo_card"])
    mc = page.locator("#mature-class-card").first.bounding_box()
    if mc:
        move_cursor(page, mc["x"] + mc["width"] * 0.50, mc["y"] + 150, ms=600)
        halo_box(page, mc, hold_ms=5200)

    rows = page.locator("#mature-class-card .space-y-2\\.5 > div")
    for key_name, idx in [("trace_grad", 0), ("trace_stop", 2), ("trace_active", 1)]:
        wait_until(t0, b[key_name])
        if rows.count() > idx:
            rb = rows.nth(idx).bounding_box()
            if rb:
                move_cursor(page, rb["x"] + rb["width"] * 0.62, rb["y"] + rb["height"] / 2, ms=600)
                halo_box(page, rb, hold_ms=2600)

    wait_until(t0, b["halo_takeaway"])
    tk = page.locator("#mature-class-card p.border-t").first.bounding_box()
    if tk:
        move_cursor(page, tk["x"] + tk["width"] * 0.50, tk["y"] + tk["height"] * 0.72, ms=550)
        halo_box(page, tk, hold_ms=3800)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "04_other_half_2015_2019", trim, target_dur)


def record_steps_freq(browser, base_url):
    b = BEATS[LANG]["steps_freq"]
    target_dur = DUR["05_steps_and_frequency"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), pre_scroll_selector="#steps-and-frequency", pre_scroll_offset=86)
    move_cursor(page, 320, 260, ms=220)

    wait_until(t0, b["halo_steps"])
    sc = page.locator("#steps-card").first.bounding_box()
    if sc:
        move_cursor(page, sc["x"] + sc["width"] * 0.50, sc["y"] + 160, ms=600)
        halo_box(page, sc, hold_ms=2600)

    step_rows = page.locator("#steps-card .space-y-3 > div")
    for idx, ts in zip([2, 3, 4], b["trace_steps"]):
        wait_until(t0, ts)
        if step_rows.count() > idx:
            sb = step_rows.nth(idx).bounding_box()
            if sb:
                move_cursor(page, sb["x"] + sb["width"] * 0.55, sb["y"] + sb["height"] / 2, ms=500)
                halo_box(page, sb, hold_ms=1300)

    wait_until(t0, b["halo_freq"])
    fc = page.locator("#frequency-card").first.bounding_box()
    if fc:
        move_cursor(page, fc["x"] + fc["width"] * 0.50, fc["y"] + 150, ms=650)
        halo_box(page, fc, hold_ms=4200)

    freq_rows = page.locator("#frequency-card .space-y-3\\.5 > div")
    for key_name, idx in [("trace_low", 0), ("trace_mod", 1), ("trace_high", 2)]:
        wait_until(t0, b[key_name])
        if freq_rows.count() > idx:
            fb = freq_rows.nth(idx).bounding_box()
            if fb:
                move_cursor(page, fb["x"] + fb["width"] * 0.65, fb["y"] + fb["height"] / 2, ms=550)
                halo_box(page, fb, hold_ms=2400)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "05_steps_and_frequency", trim, target_dur)


def record_cohorts(browser, base_url):
    b = BEATS[LANG]["cohorts"]
    target_dur = DUR["06_longer_today_cohorts"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), pre_scroll_selector="#cohorts", pre_scroll_offset=76)
    move_cursor(page, 620, 220, ms=220)

    rows = page.locator("#cohorts tbody tr")
    wait_until(t0, b["halo_2016"])
    if rows.count() >= 2:
        rb = rows.nth(1).bounding_box()
        if rb:
            move_cursor(page, rb["x"] + rb["width"] * 0.72, rb["y"] + rb["height"] / 2, ms=600)
            halo_box(page, rb, hold_ms=3400)

    wait_until(t0, b["halo_2020"])
    if rows.count() >= 3:
        rb = rows.nth(2).bounding_box()
        if rb:
            move_cursor(page, rb["x"] + rb["width"] * 0.72, rb["y"] + rb["height"] / 2, ms=600)
            halo_box(page, rb, hold_ms=3200)

    wait_until(t0, b["point_2024"])
    if rows.count() >= 5:
        rb = rows.nth(4).bounding_box()
        if rb:
            move_cursor(page, rb["x"] + rb["width"] * 0.90, rb["y"] + rb["height"] / 2, ms=600)
            halo_box(page, rb, hold_ms=2200)

    wait_until(t0, b["halo_takeaway"])
    tk = page.locator("#cohorts .border-t").first.bounding_box()
    if tk:
        move_cursor(page, tk["x"] + tk["width"] * 0.50, tk["y"] + tk["height"] * 0.50, ms=550)
        halo_box(page, tk, hold_ms=4200)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "06_longer_today_cohorts", trim, target_dur)


def record_method(browser, base_url):
    b = BEATS[LANG]["method"]
    target_dur = DUR["07_honest_limits"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), pre_scroll_selector="#methodology", pre_scroll_offset=110)
    move_cursor(page, 640, 260, ms=220)

    # Beat 1: Click #methodology-toggle to expand live!
    wait_until(t0, b["click_toggle"])
    btn = page.locator("#methodology-toggle").first
    bb = btn.bounding_box()
    if bb:
        cx, cy = bb["x"] + bb["width"] * 0.85, bb["y"] + bb["height"] / 2
        move_cursor(page, cx, cy, ms=600)
        ripple_at(page, cx, cy)
        btn.click()
        page.wait_for_timeout(250)

    # Beat 2: Halo bullet #1 (0-point prelims) & bullet #4 (Newcomer -> Novice rule)
    paras = page.locator("#methodology .border-t p")
    wait_until(t0, b["halo_p1"])
    if paras.count() >= 1:
        p1 = paras.nth(0).bounding_box()
        if p1:
            move_cursor(page, p1["x"] + p1["width"] * 0.50, p1["y"] + p1["height"] / 2, ms=500)
            halo_box(page, p1, hold_ms=2600)

    wait_until(t0, b["halo_p4"])
    if paras.count() >= 4:
        p4 = paras.nth(3).bounding_box()
        if p4:
            move_cursor(page, p4["x"] + p4["width"] * 0.50, p4["y"] + p4["height"] / 2, ms=500)
            halo_box(page, p4, hold_ms=3200)

    # Beat 3: Scroll to #explore-more footer links
    wait_until(t0, b["scroll_cta"])
    cta_y = page.evaluate(
        "() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight - 100)"
    )
    smooth_scroll(page, int(cta_y), ms=750)

    wait_until(t0, b["halo_cta"])
    cta = page.locator("#explore-more").first.bounding_box()
    if cta:
        move_cursor(page, cta["x"] + cta["width"] * 0.50, cta["y"] + cta["height"] / 2, ms=500)
        halo_box(page, cta, hold_ms=3200)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "07_honest_limits", trim, target_dur)


SCENES = {
    "big_room": record_big_room,
    "roles": record_roles,
    "mature": record_mature,
    "steps_freq": record_steps_freq,
    "cohorts": record_cohorts,
    "method": record_method,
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
