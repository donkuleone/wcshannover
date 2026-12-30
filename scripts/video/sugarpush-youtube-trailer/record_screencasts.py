"""Record silky-smooth 1280x720 live Playwright screencasts timed 1:1 to spoken narration.

Every clip:
- Blocks all analytics/Umami endpoints (never pollutes production stats)
- Injects the binding Sugar Push product-demo dot cursor (round teal/white dot that
  elastically presses & emits a dual teal pulse ripple on every click) + focus halo
- Uses dynamic DOM bounding boxes (never blind pixel coordinates)
- Uses 60fps cubic ease-in-out cursor motion and smooth scrolling
- Records exact ready timestamp so ffmpeg trims away 100% of page-load frames
"""
import json, os, sys, time, subprocess
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/sugarpush-youtube-trailer")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

CLIP_DIR = os.path.join(BASE, f"clips-{LANG}")
RAW_DIR = os.path.join(CLIP_DIR, "raw")
os.makedirs(RAW_DIR, exist_ok=True)

meta = json.load(open(os.path.join(BASE, f"tts-{LANG}", "meta.json"), encoding="utf-8"))
DUR = {s["id"]: float(s["duration"]) for s in meta["segments"]}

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
        e = u * u * (3 - 2 * u)  # smoothstep cubic
        cx = sx + (tx - sx) * e
        cy = sy + (ty - sy) * e
        page.evaluate(f"() => {{ const c = document.getElementById('sp-demo-cursor'); if (c) {{ c.style.left = '{cx:.1f}px'; c.style.top = '{cy:.1f}px'; }} window.__spCur = {{x: {cx:.1f}, y: {cy:.1f}}}; }}")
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


def halo_box(page, box, hold_ms=950):
    if not box:
        return
    vx, vy, w, h = box["x"] - 4, box["y"] - 4, box["width"] + 8, box["height"] + 8
    page.evaluate(f"""() => {{
      document.querySelectorAll('.sp-demo-halo').forEach(el => el.remove());
      const el = document.createElement('div');
      el.className = 'sp-demo-halo';
      el.style.left = '{vx:.1f}' * 1 + window.scrollX + 'px';
      el.style.top = '{vy:.1f}' * 1 + window.scrollY + 'px';
      el.style.width = '{w:.1f}px'; el.style.height = '{h:.1f}px';
      document.body.appendChild(el);
      setTimeout(() => {{ el.style.opacity = '0'; setTimeout(() => el.remove(), 240); }}, {hold_ms});
    }}""")


def smooth_scroll(page, target_y, ms=1100):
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


def open_recorded_page(browser, url, pre_scroll_fn=None, wait_after_ms=1600):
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
    t_ctx = time.monotonic()
    page = ctx.new_page()
    page.goto(url, wait_until="domcontentloaded", timeout=35000)
    try:
        page.wait_for_load_state("networkidle", timeout=22000)
    except Exception:
        pass
    page.wait_for_timeout(wait_after_ms)
    if pre_scroll_fn:
        pre_scroll_fn(page)
        page.wait_for_timeout(400)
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
    # Trim exact loading lead-in & transcode cleanly to 30fps 1280x720 H.264
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "warning",
        "-ss", f"{trim_start:.3f}",
        "-i", raw_path,
        "-t", f"{target_dur:.3f}",
        "-vf", "scale=1280:720,fps=30,format=yuv420p",
        "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-an",
        out_mp4,
    ])
    # Extract 3 verification keyframes (start+0.6s, mid, end-0.8s)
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


def record_home(browser):
    url = "https://sugarpush.dance/" if LANG == "en" else "https://sugarpush.dance/de/"
    target_dur = DUR["02_home_walkthrough"] + 0.70  # matches GAP padding in builder
    ctx, page, t0, trim = open_recorded_page(browser, url, wait_after_ms=1600)

    # Start calmly near center-left
    move_cursor(page, 620, 310, ms=250)

    # Beat 1: "Tap Near me" (~2.0s EN / ~2.5s DE)
    wait_until(t0, 1.5 if LANG == "en" else 2.0)
    near_btn = page.get_by_role("button", name="Near me" if LANG == "en" else "In meiner Nähe").first
    nb = near_btn.bounding_box()
    if nb:
        move_cursor(page, nb["x"] + nb["width"] / 2, nb["y"] + nb["height"] / 2, ms=650)
        ripple_at(page, nb["x"] + nb["width"] / 2, nb["y"] + nb["height"] / 2)
        halo_box(page, nb, hold_ms=900)

    # Beat 2: "search any city" (~3.3s EN / ~4.4s DE)
    wait_until(t0, 3.1 if LANG == "en" else 4.0)
    inp = page.locator("input[type='search'], input[placeholder*='city'], input[placeholder*='Stadt']").first
    ib = inp.bounding_box()
    if ib:
        move_cursor(page, ib["x"] + 240, ib["y"] + ib["height"] / 2, ms=600)
        halo_box(page, ib, hold_ms=950)

    # Beat 3: "pick a continent like Europe" / "wähle zum Beispiel Berlin" (~5.2s EN / ~6.0s DE)
    wait_until(t0, 4.9 if LANG == "en" else 5.8)
    pill = (
        page.locator('#hero-city-pills button[data-hero-pill="eu"]').first
        if LANG == "en"
        else page.locator("#hero-city-pills").get_by_role("button", name="Berlin", exact=True).first
    )
    pb = pill.bounding_box()
    if pb:
        move_cursor(page, pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2, ms=600)
        ripple_at(page, pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2)
        halo_box(page, pb, hold_ms=1100)

    # Beat 4: Smooth scroll down so ALL 4 category cards sit cleanly in frame (~6.8s EN / ~7.8s DE)
    wait_until(t0, 6.7 if LANG == "en" else 7.8)
    smooth_scroll(page, 265, ms=950)

    # Sweep gracefully across the 4 cards: Classes -> Socials -> Pro -> WSDC
    wait_until(t0, 7.9 if LANG == "en" else 9.0)
    move_cursor(page, 320, 285, ms=550)   # Classes (top-left)
    wait_until(t0, 9.0 if LANG == "en" else 10.3)
    move_cursor(page, 940, 285, ms=550)   # Socials (top-right)
    wait_until(t0, 10.1 if LANG == "en" else 11.6)
    move_cursor(page, 320, 460, ms=550)   # Pro Workshops (bottom-left)
    wait_until(t0, 11.4 if LANG == "en" else 13.0)
    move_cursor(page, 940, 460, ms=550)   # WSDC Festivals (bottom-right)

    # Beat 5: "in four languages" (~13.5s EN / ~15.8s DE) -> open #lang-switcher-trigger!
    wait_until(t0, max(12.8, target_dur - 3.0))
    lbtn = page.locator("#lang-switcher-trigger").first
    lb = lbtn.bounding_box()
    if lb:
        move_cursor(page, lb["x"] + lb["width"] / 2, lb["y"] + lb["height"] / 2, ms=650)
        ripple_at(page, lb["x"] + lb["width"] / 2, lb["y"] + lb["height"] / 2)
        lbtn.click()

    wait_until(t0, target_dur + 0.5)
    return finalize_clip(ctx, page, "02_home_walkthrough", trim, target_dur)


def record_world_map(browser):
    url = "https://sugarpush.dance/world-map/" if LANG == "en" else "https://sugarpush.dance/de/weltkarte/"
    target_dur = DUR["03_world_map"] + 0.70
    ctx, page, t0, trim = open_recorded_page(browser, url, wait_after_ms=2600)

    move_cursor(page, 420, 320, ms=250)

    # Beat 1: "tap All" / "tippst auf Alle" (~1.8s)
    wait_until(t0, 1.2)
    all_btn = page.get_by_role("button", name="All (" if LANG == "en" else "Alle (").first
    ab = all_btn.bounding_box()
    if ab:
        move_cursor(page, ab["x"] + ab["width"] / 2, ab["y"] + ab["height"] / 2, ms=600)
        ripple_at(page, ab["x"] + ab["width"] / 2, ab["y"] + ab["height"] / 2)
        all_btn.click()
        halo_box(page, ab, hold_ms=900)

    # Beat 2: Switch to individual Pins right while saying "how alive this community is" (~4.2s)
    wait_until(t0, 4.1)
    pins_btn = page.get_by_role("button", name="Pins", exact=True).first
    pb = pins_btn.bounding_box()
    if pb:
        move_cursor(page, pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2, ms=600)
        ripple_at(page, pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2)
        pins_btn.click()
        halo_box(page, pb, hold_ms=850)

    # Beat 3: Hold full global world map ~0.5s longer so the 600+ pins outside Europe breathe,
    # then glide to Central Europe / Poland (Warsaw–Krakow axis) and zoom smoothly in 4 gentle steps.
    wait_until(t0, 6.4 if LANG == "en" else 6.3)
    move_cursor(page, 715, 342, ms=850)
    zoom_starts = [7.6, 8.6, 9.6, 10.6] if LANG == "en" else [7.4, 8.35, 9.3, 10.25]
    for zt in zoom_starts:
        wait_until(t0, zt)
        page.mouse.wheel(0, -60)

    wait_until(t0, target_dur + 0.5)
    return finalize_clip(ctx, page, "03_world_map", trim, target_dur)


def find_visible_badge_box(page, needle, max_w=380, max_h=48, min_y=120, max_y=670):
    """Find the tightest visible badge/pill containing needle inside the viewport."""
    return page.evaluate(
        """({needle, maxW, maxH, minY, maxY}) => {
          const els = Array.from(document.querySelectorAll('span, div, p, a, button'));
          let best = null;
          for (const el of els) {
            const txt = (el.textContent || '').trim();
            if (!txt || !txt.includes(needle) || txt.length > 90) continue;
            const r = el.getBoundingClientRect();
            if (r.width <= 12 || r.height <= 8) continue;
            if (r.width > maxW || r.height > maxH) continue;
            if (r.top < minY || r.bottom > maxY) continue;
            const area = r.width * r.height;
            if (!best || area < best.area) {
              best = { x: r.left, y: r.top, width: r.width, height: r.height, area };
            }
          }
          return best;
        }""",
        {"needle": needle, "maxW": max_w, "maxH": max_h, "minY": min_y, "maxY": max_y},
    )


def record_timeline(browser):
    # Zurich regional + country Pro/WSDC view:
    # - Crisp, short, 100% unclipped numeric price pills ('Door tickets · CHF 10', 'CHF 20', 'CHF 5')
    # - Crystal-clear visual contrast between SOLO standalone cards (28 Dec, 31 Dec, 3 Jan)
    #   and grouped stone-gray conflict cards (2 Jan 2 parallel, 8 Jan 2 parallel)!
    url = (
        "https://sugarpush.dance/events/?home=zuerich&reg=100&pro=country&wsdc=country"
        if LANG == "en"
        else "https://sugarpush.dance/de/events/?home=zuerich&reg=100&pro=country&wsdc=country"
    )
    target_dur = DUR["04_timeline_tutorial"] + 0.70

    timeline_y_holder = {"y": 573}

    def scroll_to_timeline(page):
        det = page.get_by_role("button", name="Details", exact=True).first
        box = det.bounding_box()
        timeline_y_holder["y"] = max(480, int(box["y"] - 115)) if box else 573
        page.evaluate("window.scrollTo(0, 240)")

    ctx, page, t0, trim = open_recorded_page(browser, url, pre_scroll_fn=scroll_to_timeline, wait_after_ms=1800)

    # Beat 1: Brief opening over the new unified filter bar (Zürich 100 km + Pro/WSDC CH split-pickers),
    # then smoothly glide down into the Tourline rail past solo 31 Dec into 2 Jan (2 parallel)
    move_cursor(page, 420, 275, ms=250)
    wait_until(t0, 1.3 if LANG == "en" else 1.2)
    smooth_scroll(page, timeline_y_holder["y"], ms=1050)
    move_cursor(page, 128, 310, ms=300)
    move_cursor(page, 128, 610, ms=1200)

    # Beat 2: "Prices are visible right away" (~4.8s EN / ~4.4s DE)
    # Click 'Jan 27' so 3 crisp unclipped price pills (CHF 10, CHF 20, CHF 5) + grouped-vs-solo contrast pop into view!
    wait_until(t0, 4.6 if LANG == "en" else 4.2)
    jan_btn = page.locator("button").filter(has_text="Jan 27").first
    jb = jan_btn.bounding_box() if jan_btn.count() else None
    if jb:
        move_cursor(page, jb["x"] + jb["width"] / 2, jb["y"] + jb["height"] / 2, ms=500)
        ripple_at(page, jb["x"] + jb["width"] / 2, jb["y"] + jb["height"] / 2)
        jan_btn.click()
        page.wait_for_timeout(250)
    pb = find_visible_badge_box(page, "CHF", max_w=280, max_h=44)
    if pb:
        move_cursor(page, pb["x"] + pb["width"] / 2, pb["y"] + pb["height"] / 2, ms=550)
        halo_box(page, pb, hold_ms=1100)

    # Beat 3: "overlapping weekends highlight gently" (~7.6s EN / ~6.6s DE)
    # Highlight the grouped '2 parallel' conflict box AND scroll gently so SOLO (3 Jan CHF 5) sits right next to
    # the next grouped '2 parallel' conflict box (8 Jan CHF 10) — unmistakable visual contrast!
    wait_until(t0, 7.5 if LANG == "en" else 6.5)
    cb = find_visible_badge_box(page, "parallel", max_w=420, max_h=44)
    if cb:
        move_cursor(page, cb["x"] + min(140, cb["width"] / 2), cb["y"] + cb["height"] / 2, ms=500)
        halo_box(page, cb, hold_ms=850)
    wait_until(t0, 8.7 if LANG == "en" else 7.6)
    cur_y = page.evaluate("window.scrollY")
    smooth_scroll(page, cur_y + 290, ms=1400)

    # Beat 4: "and one click on Details opens the full view" (~10.9s EN / ~9.6s DE)
    wait_until(t0, 10.9 if LANG == "en" else 9.6)
    det_btn = page.get_by_role("button", name="Details", exact=True).first
    db = det_btn.bounding_box()
    if db:
        move_cursor(page, db["x"] + db["width"] / 2, db["y"] + db["height"] / 2, ms=600)
        ripple_at(page, db["x"] + db["width"] / 2, db["y"] + db["height"] / 2)
        det_btn.click()
        page.wait_for_timeout(120)
        db_after = det_btn.bounding_box() if det_btn.count() else None
        if db_after:
            halo_box(page, db_after, hold_ms=700)

    # Beat 5: Smoothly glide down along the newly expanded cards (still showing solo + parallel contrast!)
    wait_until(t0, 12.5 if LANG == "en" else 11.2)
    cur_y = page.evaluate("window.scrollY")
    smooth_scroll(page, cur_y + 240, ms=2200)

    wait_until(t0, target_dur + 0.5)
    return finalize_clip(ctx, page, "04_timeline_tutorial", trim, target_dur)


def record_calendar_and_pros(browser):
    total_win = DUR["05_calendar_and_pros"] + 0.70
    # Split cleanly right at the spoken <short pause> verified via RMS scan + audio QA (v10):
    # EN pause 5.05-5.65s (mid 5.35s) + 0.35s lead = 5.70s
    # DE pause 4.50-5.05s (mid 4.78s) + 0.35s lead = 5.13s
    dur_cal = 5.70 if LANG == "en" else 5.13
    dur_pro = total_win - dur_cal + 0.35  # +0.35s overlap for clean xfade

    # Part A: Subscribe to calendar modal
    url_ev = "https://sugarpush.dance/events/" if LANG == "en" else "https://sugarpush.dance/de/events/"
    ctx_a, page_a, t0_a, trim_a = open_recorded_page(browser, url_ev, wait_after_ms=1600)
    move_cursor(page_a, 820, 220, ms=250)
    wait_until(t0_a, 0.45)
    sub_btn = page_a.get_by_role("button", name="Subscribe to calendar" if LANG == "en" else "Kalender abonnieren").first
    sb = sub_btn.bounding_box()
    if sb:
        move_cursor(page_a, sb["x"] + sb["width"] / 2, sb["y"] + sb["height"] / 2, ms=550)
        ripple_at(page_a, sb["x"] + sb["width"] / 2, sb["y"] + sb["height"] / 2)
        sub_btn.click()
    page_a.wait_for_timeout(500)
    # Find Apple / Google Calendar links inside opened modal and smoothly highlight them
    apple_el = page_a.locator("a, button").filter(has_text="Apple").first
    ab = apple_el.bounding_box() if apple_el.count() else None
    if ab:
        if ab["y"] > 560:
            page_a.evaluate("() => { const m = document.querySelector('[role=\"dialog\"], .overflow-y-auto'); if (m) m.scrollTop += 160; }")
            page_a.wait_for_timeout(280)
            ab = apple_el.bounding_box()
        if ab:
            move_cursor(page_a, ab["x"] + ab["width"] / 2, ab["y"] + ab["height"] / 2, ms=600)
            halo_box(page_a, ab, hold_ms=900)
    wait_until(t0_a, 3.2 if LANG == "en" else 3.0)
    gcal_el = page_a.locator("a, button").filter(has_text="Google Calendar").first
    gb = gcal_el.bounding_box() if gcal_el.count() else None
    if gb:
        move_cursor(page_a, gb["x"] + gb["width"] / 2, gb["y"] + gb["height"] / 2, ms=600)
        halo_box(page_a, gb, hold_ms=1050)
    wait_until(t0_a, dur_cal + 0.4)
    clip_a = finalize_clip(ctx_a, page_a, "05a_calendar", trim_a, dur_cal)

    # Part B: Pro Profile (Fernanda Dubiel, Rome, Italy) — 5-beat Editorial Flow synced to v10 TTS:
    # 1) y=0 header + Champion + Rome, Italy + Jump-Bar
    # 2) Teaching Focus & 2-click YouTube dance highlights
    # 3) #pro-wsdc RoleCard (WSDC #12089, Follower 303 Pts) -> 6-color Cumulative Points chart
    # 4) Sticky Travel route on right while scrolling into Upcoming events
    # 5) Upcoming events (14) cards + sticky Travel route
    url_pro = "https://sugarpush.dance/pros/fernanda-dubiel/" if LANG == "en" else "https://sugarpush.dance/de/pros/fernanda-dubiel/"
    ctx_b, page_b, t0_b, trim_b = open_recorded_page(browser, url_pro, pre_scroll_fn=None, wait_after_ms=1800)

    offsets = page_b.evaluate("""() => {
      const wsdcEl = document.querySelector('#pro-wsdc');
      const chartH3 = wsdcEl ? wsdcEl.querySelector('h3') : null;
      const eventsEl = document.querySelector('#pro-events') || Array.from(document.querySelectorAll('h2, h3')).find(h => /upcoming events|kommende termine/i.test(h.textContent || ''));
      const wsdc_y = wsdcEl ? Math.max(1150, Math.round(wsdcEl.getBoundingClientRect().top + window.scrollY - 76)) : 1235;
      const wsdc_chart_y = chartH3 ? Math.max(wsdc_y + 260, Math.round(chartH3.getBoundingClientRect().top + window.scrollY - 125)) : 1554;
      const upcoming_y = eventsEl ? Math.max(1950, Math.round(eventsEl.getBoundingClientRect().top + window.scrollY - 120)) : 2019;
      return { wsdc_y, wsdc_chart_y, upcoming_y };
    }""")
    wsdc_y = offsets["wsdc_y"]
    wsdc_chart_y = offsets["wsdc_chart_y"]
    upcoming_y = offsets["upcoming_y"]

    # Beat 1 (y=0): Header (Fernanda Dubiel, Champion, Rome/Rom, Jump-Bar)
    move_cursor(page_b, 380, 215, ms=250)
    wait_until(t0_b, 2.55 if LANG == "en" else 2.65)

    # Beat 2 ("teaching focus, dance highlights" / "Schwerpunkten, Tanzvideos")
    smooth_scroll(page_b, 460, ms=800)
    wait_until(t0_b, 3.60 if LANG == "en" else 3.70)
    move_cursor(page_b, 430, 215, ms=400)  # Teaching Focus chips
    wait_until(t0_b, 5.00 if LANG == "en" else 5.05)
    move_cursor(page_b, 430, 440, ms=450)  # 2-click YouTube highlight cards

    # Beat 3 ("W-S-D-C points history" / "W-S-D-C-Punktehistorie")
    wait_until(t0_b, 6.15 if LANG == "en" else 6.15)
    smooth_scroll(page_b, wsdc_y, ms=850)
    move_cursor(page_b, 360, 255, ms=380)  # Follower · 303 Pts RoleCard + WSDC #12089
    wait_until(t0_b, 7.60 if LANG == "en" else 7.55)
    smooth_scroll(page_b, wsdc_chart_y, ms=650)
    move_cursor(page_b, 490, 340, ms=600)  # Glide calmly along 6-color Cumulative Points curve

    # Beat 4 ("travel routes" / "Reiseroute")
    wait_until(t0_b, 9.25 if LANG == "en" else 9.05)
    move_cursor(page_b, 920, 285, ms=380)  # Sticky Travel route on right
    smooth_scroll(page_b, upcoming_y, ms=900)

    # Beat 5 ("upcoming events" / "kommenden Terminen")
    wait_until(t0_b, 10.65 if LANG == "en" else 10.45)
    move_cursor(page_b, 420, 300, ms=400)
    wait_until(t0_b, min(dur_pro - 0.50, 11.45 if LANG == "en" else 11.20))
    move_cursor(page_b, 420, 480, ms=420)

    wait_until(t0_b, dur_pro + 0.4)
    clip_b = finalize_clip(ctx_b, page_b, "05b_pros", trim_b, dur_pro)

    # Extract extra beat verification keyframes from 05b_pros (highlights, wsdc_card, wsdc_chart, upcoming)
    kf_dir = os.path.join(CLIP_DIR, "keyframes")
    extra_kfs = [
        ("highlights", 5.65 if LANG == "en" else 5.60),
        ("wsdc_card", 7.35 if LANG == "en" else 7.30),
        ("wsdc_chart", 8.95 if LANG == "en" else 8.80),
        ("upcoming", max(1.0, dur_pro - 0.65)),
    ]
    for tag, ts in extra_kfs:
        subprocess.check_call([
            "ffmpeg", "-y", "-v", "error",
            "-ss", f"{min(ts, dur_pro - 0.1):.2f}", "-i", clip_b, "-vframes", "1",
            os.path.join(kf_dir, f"05b_pros_{tag}.png"),
        ])

    # Combine 05a + 05b with a smooth 0.35s crossfade right at the spoken pause!
    out_05 = os.path.join(CLIP_DIR, "05_calendar_and_pros.mp4")
    offset = max(0.5, dur_cal - 0.35)
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "warning",
        "-i", clip_a, "-i", clip_b,
        "-filter_complex", f"[0:v][1:v]xfade=transition=fade:duration=0.35:offset={offset:.3f},format=yuv420p[v]",
        "-map", "[v]", "-t", f"{total_win:.3f}",
        "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-an",
        out_05,
    ])
    print(f"[{LANG}] COMBINED 05 -> {out_05} ({total_win:.2f}s, xfade @ {offset:.2f}s, wsdc_y={wsdc_y}, chart_y={wsdc_chart_y}, upcoming_y={upcoming_y})", flush=True)
    return out_05


def main():
    only = next((a.split("=", 1)[1] for a in sys.argv[2:] if a.startswith("--only=")), None)
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        if only in (None, "home"):
            record_home(browser)
        if only in (None, "map"):
            record_world_map(browser)
        if only in (None, "timeline"):
            record_timeline(browser)
        if only in (None, "calpro"):
            record_calendar_and_pros(browser)
        browser.close()
    print(f"[{LANG}] ALL LIVE SCREENCASTS DONE!", flush=True)


if __name__ == "__main__":
    main()
