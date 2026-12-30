"""Record silky-smooth 1280x720 live Playwright screencasts for WCS Data Story #1.

Every clip:
- Blocks all analytics/Umami endpoints (never pollutes production stats)
- Uses matching locale (en-US / de-DE) and clean Light Mode contrast
- Automatically uses live https://sugarpush.dance if deployed, else falls back
  to a local HTTP server serving dist-sugarpush/ (byte-identical built assets)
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

BASE = os.environ.get("OUT_DIR", "videos/wsdc-progression-data-story")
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

# Exact choreography beat timings (seconds from clip start; tuned to match heard WAV beats)
BEATS = {
    "en": {
        "milestones": {
            "cohort": 1.0,
            "scroll_chart": 12.8,
            "dot_adv": 18.2,
            "dot_als": 22.2,
            "dot_chmp": 25.4,
            "click_mean": 28.4,
            "halo_svg": 30.0,
        },
        "steps": {
            "cards": [3.8, 6.2, 7.8, 9.4, 11.2],
        },
        "covid": {
            "click_2020": 6.8,
            "click_2021": 10.0,
            "click_2025": 13.8,
            "scroll_cards": 17.6,
            "halo_spanned": 21.2,
            "halo_precovid": 24.0,
            "halo_delta": 25.8,
        },
        "roles": {
            "card1": 2.8,
            "card2": 6.8,
            "ripple_60": 10.8,
            "card3": 17.8,
        },
        "method": {
            "bullet1": 1.0,
            "bullet2": 4.6,
            "scroll_cta": 7.8,
            "cta_halo": 9.4,
        },
    },
    "de": {
        "milestones": {
            "cohort": 1.0,
            "scroll_chart": 12.6,
            "dot_adv": 17.2,
            "dot_als": 21.2,
            "dot_chmp": 24.4,
            "click_mean": 27.0,
            "halo_svg": 28.8,
        },
        "steps": {
            "cards": [4.4, 7.4, 9.4, 11.8, 14.0],
        },
        "covid": {
            "click_2020": 7.8,
            "click_2021": 11.4,
            "click_2025": 15.2,
            "scroll_cards": 20.2,
            "halo_spanned": 23.0,
            "halo_precovid": 25.2,
            "halo_delta": 26.8,
        },
        "roles": {
            "card1": 3.0,
            "card2": 7.0,
            "ripple_60": 11.0,
            "card3": 18.6,
        },
        "method": {
            "bullet1": 1.0,
            "bullet2": 5.0,
            "scroll_cta": 8.0,
            "cta_halo": 9.6,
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


def halo_box(page, box, hold_ms=1100):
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


def section_top(page, selector, offset=78):
    y = page.evaluate(
        f"() => {{ const el = document.querySelector({json.dumps(selector)}); "
        f"return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - {offset})) : 0; }}"
    )
    return int(y)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def resolve_base_url():
    """Use live https://sugarpush.dance if deployed; else serve local dist-sugarpush/."""
    if not FORCE_LOCAL:
        probe_path = "/insights/wsdc-progression/" if LANG == "en" else "/de/insights/wsdc-progression/"
        try:
            req = urllib.request.Request(
                f"https://sugarpush.dance{probe_path}",
                headers={"User-Agent": "SugarPush-VideoRecorder/1.0"},
            )
            with urllib.request.urlopen(req, timeout=6) as resp:
                if resp.status == 200:
                    body = resp.read().decode("utf-8", errors="ignore")
                    if "wsdc-progression" in body:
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


def open_recorded_page(browser, url, pre_scroll_selector=None, pre_scroll_offset=80, wait_after_ms=900):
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
    page.wait_for_selector("#milestones svg circle", timeout=15000)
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
    path = "/insights/wsdc-progression/" if LANG == "en" else "/de/insights/wsdc-progression/"
    return f"{base_url}{path}"


def record_milestones(browser, base_url):
    b = BEATS[LANG]["milestones"]
    target_dur = DUR["02_overview_and_milestones"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, page_url(base_url), wait_after_ms=900)

    move_cursor(page, 620, 260, ms=220)

    # Beat 1: Highlight the 4th KPI card ("217" Pro cohort)
    wait_until(t0, b["cohort"])
    kpis = page.locator("#overview .grid > div")
    if kpis.count() >= 4:
        kb = kpis.nth(3).bounding_box()
        if kb:
            move_cursor(page, kb["x"] + kb["width"] / 2, kb["y"] + kb["height"] / 2, ms=650)
            halo_box(page, kb, hold_ms=3200)

    # Beat 2: Smooth scroll down to #milestones chart
    wait_until(t0, b["scroll_chart"])
    smooth_scroll(page, section_top(page, "#milestones", offset=96), ms=1050)

    # Beat 3: Trace median dots (ADV -> ALS -> CHMP)
    dots = page.locator("#milestones svg circle")
    for key_name, idx in [("dot_adv", 1), ("dot_als", 2), ("dot_chmp", 3)]:
        wait_until(t0, b[key_name])
        if dots.count() > idx:
            db = dots.nth(idx).bounding_box()
            if db:
                move_cursor(page, db["x"] + db["width"] / 2, db["y"] + db["height"] / 2, ms=600)

    # Beat 4: Click "Show arithmetic mean" / "Mittelwert einblenden"
    wait_until(t0, b["click_mean"])
    mean_btn = page.locator("#milestones button[aria-pressed]").first
    mb = mean_btn.bounding_box()
    if mb:
        move_cursor(page, mb["x"] + mb["width"] / 2, mb["y"] + mb["height"] / 2, ms=650)
        ripple_at(page, mb["x"] + mb["width"] / 2, mb["y"] + mb["height"] / 2)
        mean_btn.click()

    # Beat 5: Halo the SVG container so viewers notice the revealed mean diamonds
    wait_until(t0, b["halo_svg"])
    svg_el = page.locator("#milestones svg[role='img']").first
    sb = svg_el.bounding_box()
    if sb:
        halo_box(page, sb, hold_ms=3200)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "02_overview_and_milestones", trim, target_dur)


def record_steps(browser, base_url):
    b = BEATS[LANG]["steps"]
    target_dur = DUR["03_step_by_step"] + 0.70
    ctx, page, t0, trim = open_recorded_page(
        browser, page_url(base_url),
        pre_scroll_selector="#step-by-step", pre_scroll_offset=110, wait_after_ms=900,
    )
    cards = page.locator("#step-by-step .grid > div")
    move_cursor(page, 220, 320, ms=220)

    for idx, ts in enumerate(b["cards"]):
        wait_until(t0, ts)
        if cards.count() > idx:
            cb = cards.nth(idx).bounding_box()
            if cb:
                move_cursor(page, cb["x"] + cb["width"] / 2, cb["y"] + cb["height"] * 0.80, ms=550)
                halo_box(page, cb, hold_ms=1400 if idx == 4 else 950)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "03_step_by_step", trim, target_dur)


def record_covid(browser, base_url):
    b = BEATS[LANG]["covid"]
    target_dur = DUR["04_covid_dip"] + 0.70
    ctx, page, t0, trim = open_recorded_page(
        browser, page_url(base_url),
        pre_scroll_selector="#covid-impact", pre_scroll_offset=96, wait_after_ms=900,
    )
    bars = page.locator("#covid-impact svg g.cursor-pointer")
    count = bars.count()
    idx_2020 = 6 if count >= 13 else max(0, count - 7)
    idx_2021 = 7 if count >= 13 else max(0, count - 6)
    idx_2025 = 11 if count >= 13 else max(0, count - 2)

    move_cursor(page, 600, 320, ms=220)

    for key_name, idx in [("click_2020", idx_2020), ("click_2021", idx_2021), ("click_2025", idx_2025)]:
        wait_until(t0, b[key_name])
        if bars.count() > idx:
            rect = bars.nth(idx).locator("rect").first
            rb = rect.bounding_box()
            if rb:
                cx = rb["x"] + rb["width"] / 2
                cy = rb["y"] + max(12, rb["height"] * 0.45)
                move_cursor(page, cx, cy, ms=650)
                ripple_at(page, cx, cy)
                bars.nth(idx).click(force=True)

    wait_until(t0, b["scroll_cards"])
    cards_y = page.evaluate(
        "() => { const el = document.querySelector('#covid-impact .grid'); "
        "return el ? Math.max(0, Math.round(el.getBoundingClientRect().top + window.scrollY - 260)) : window.scrollY + 250; }"
    )
    smooth_scroll(page, int(cards_y), ms=950)

    cohort_cards = page.locator("#covid-impact .grid > div")
    wait_until(t0, b["halo_spanned"])
    if cohort_cards.count() >= 2:
        cb2 = cohort_cards.nth(1).bounding_box()
        if cb2:
            move_cursor(page, cb2["x"] + cb2["width"] * 0.65, cb2["y"] + cb2["height"] * 0.48, ms=550)
            halo_box(page, cb2, hold_ms=1900)

    wait_until(t0, b["halo_precovid"])
    if cohort_cards.count() >= 1:
        cb1 = cohort_cards.nth(0).bounding_box()
        if cb1:
            move_cursor(page, cb1["x"] + cb1["width"] * 0.65, cb1["y"] + cb1["height"] * 0.48, ms=550)
            halo_box(page, cb1, hold_ms=1500)

    wait_until(t0, b["halo_delta"])
    if cohort_cards.count() >= 2:
        cb2 = cohort_cards.nth(1).bounding_box()
        if cb2:
            # Park below-left of the +3.0 yrs / +3,0 J. badge so digits stay 100% readable
            move_cursor(page, cb2["x"] + cb2["width"] - 108, cb2["y"] + 46, ms=500)
            halo_box(page, cb2, hold_ms=2600)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "04_covid_dip", trim, target_dur)


def record_roles(browser, base_url):
    b = BEATS[LANG]["roles"]
    target_dur = DUR["05_roles_and_rules"] + 0.70
    ctx, page, t0, trim = open_recorded_page(
        browser, page_url(base_url),
        pre_scroll_selector="#roles-and-rules", pre_scroll_offset=96, wait_after_ms=900,
    )
    articles = page.locator("#roles-and-rules article")
    move_cursor(page, 260, 320, ms=220)

    wait_until(t0, b["card1"])
    if articles.count() >= 1:
        ab1 = articles.nth(0).bounding_box()
        if ab1:
            move_cursor(page, ab1["x"] + ab1["width"] / 2, ab1["y"] + ab1["height"] * 0.78, ms=600)
            halo_box(page, ab1, hold_ms=2900)

    wait_until(t0, b["card2"])
    if articles.count() >= 2:
        ab2 = articles.nth(1).bounding_box()
        if ab2:
            move_cursor(page, ab2["x"] + ab2["width"] / 2, ab2["y"] + ab2["height"] * 0.78, ms=650)
            halo_box(page, ab2, hold_ms=6000)

    wait_until(t0, b["ripple_60"])
    if articles.count() >= 2:
        box_60 = articles.nth(1).locator(".grid > div").nth(1).bounding_box()
        if box_60:
            # Pulse just below the big "60" numeral so it stays 100% legible
            move_cursor(page, box_60["x"] + box_60["width"] / 2, box_60["y"] + box_60["height"] * 0.86, ms=500)
            ripple_at(page, box_60["x"] + box_60["width"] / 2, box_60["y"] + box_60["height"] * 0.86)

    wait_until(t0, b["card3"])
    if articles.count() >= 3:
        ab3 = articles.nth(2).bounding_box()
        if ab3:
            move_cursor(page, ab3["x"] + ab3["width"] / 2, ab3["y"] + ab3["height"] * 0.78, ms=650)
            halo_box(page, ab3, hold_ms=3800)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "05_roles_and_rules", trim, target_dur)


def record_method(browser, base_url):
    b = BEATS[LANG]["method"]
    target_dur = DUR["06_honest_context"] + 0.70
    ctx, page, t0, trim = open_recorded_page(
        browser, page_url(base_url),
        pre_scroll_selector="#methodology", pre_scroll_offset=86, wait_after_ms=900,
    )
    items = page.locator("#methodology ul > li")
    move_cursor(page, 640, 260, ms=220)

    wait_until(t0, b["bullet1"])
    if items.count() >= 2:
        ib2 = items.nth(1).bounding_box()
        if ib2:
            move_cursor(page, ib2["x"] + ib2["width"] / 2, ib2["y"] + ib2["height"] / 2, ms=650)
            halo_box(page, ib2, hold_ms=2200)

    wait_until(t0, b["bullet2"])
    if items.count() >= 1:
        ib1 = items.nth(0).bounding_box()
        if ib1:
            move_cursor(page, ib1["x"] + ib1["width"] / 2, ib1["y"] + ib1["height"] / 2, ms=650)
            halo_box(page, ib1, hold_ms=1900)

    wait_until(t0, b["scroll_cta"])
    cta_y = page.evaluate(
        "() => { const m = document.querySelector('main'); return m ? Math.max(0, document.documentElement.scrollHeight - window.innerHeight - 140) : window.scrollY + 180; }"
    )
    smooth_scroll(page, int(cta_y), ms=900)

    wait_until(t0, b["cta_halo"])
    ctas = page.locator("main section").last
    cb = ctas.bounding_box()
    if cb:
        move_cursor(page, cb["x"] + cb["width"] * 0.82, cb["y"] + cb["height"] / 2, ms=650)
        halo_box(page, cb, hold_ms=3400)

    wait_until(t0, target_dur + 0.35)
    finalize_clip(ctx, page, "06_honest_context", trim, target_dur)


SCENES = {
    "milestones": record_milestones,
    "steps": record_steps,
    "covid": record_covid,
    "roles": record_roles,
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
