import json, os, shutil, sys, time
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-v2")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

meta_path = os.path.join(BASE, f"tts-{LANG}", "meta.json")
with open(meta_path, encoding="utf-8") as f:
    meta = json.load(f)
dur_of = {s["id"]: float(s["duration"]) for s in meta["segments"]}

rec_dir = os.path.join(BASE, f"clips-{LANG}")
if os.path.exists(rec_dir):
    shutil.rmtree(rec_dir)
os.makedirs(rec_dir, exist_ok=True)


def smooth_scroll(page, to_y, duration_ms=2200):
    page.evaluate(
        """({ toY, durationMs }) => new Promise((resolve) => {
            const startY = window.scrollY;
            const diff = toY - startY;
            const t0 = performance.now();
            const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
            const step = (now) => {
                const p = Math.min(1, (now - t0) / durationMs);
                window.scrollTo(0, startY + diff * ease(p));
                if (p < 1) requestAnimationFrame(step);
                else resolve();
            };
            requestAnimationFrame(step);
        })""",
        {"toY": to_y, "durationMs": duration_ms},
    )


def record_clip(browser, name, url, target_sec, action_fn=None):
    raw_dir = os.path.join(rec_dir, f"{name}_raw")
    os.makedirs(raw_dir, exist_ok=True)
    ctx = browser.new_context(
        viewport={"width": 1280, "height": 720},
        color_scheme="light",
        locale="de-DE" if LANG == "de" else "en-US",
        record_video_dir=raw_dir,
        record_video_size={"width": 1280, "height": 720},
    )
    page = ctx.new_page()
    # Prevent automated recordings from sending production analytics events
    page.route("**/*umami*", lambda route: route.abort())
    page.route("**/api/send*", lambda route: route.abort())
    page.add_init_script(
        """() => {
            try {
                localStorage.setItem('wcs-theme', 'light');
                localStorage.setItem('theme', 'light');
                localStorage.setItem('sugarpush-theme', 'light');
                localStorage.setItem('wcs-lang-hint-dismissed', '1');
            } catch {}
        }"""
    )
    page.goto(url, wait_until="networkidle", timeout=60000)
    page.wait_for_timeout(1600)
    page.evaluate(
        """() => {
            document.documentElement.classList.remove('dark');
            document.querySelectorAll('[data-lang-hint], #lang-hint-banner').forEach((el) => {
                el.style.display = 'none';
            });
        }"""
    )
    t0 = time.monotonic()
    if action_fn:
        action_fn(page)
    elapsed_so_far = time.monotonic() - t0
    rem = max(0.0, target_sec - elapsed_so_far)
    if rem > 0:
        page.wait_for_timeout(int(rem * 1000))
    recorded_sec = time.monotonic() - t0
    video_path = str(page.video.path())
    ctx.close()
    print(f"[{LANG}] Recorded {name}: {recorded_sec:.2f}s -> {video_path}", flush=True)
    return {"name": name, "url": url, "rawPath": video_path, "targetSec": target_sec, "recordedSec": recorded_sec}


def main():
    de = LANG == "de"
    urls = {
        "04_worldmap_live": "https://sugarpush.dance/de/weltkarte/" if de else "https://sugarpush.dance/world-map/",
        "06_fr_pl_live": "https://sugarpush.dance/pl/",
        "08_pros_and_cities": "https://sugarpush.dance/de/pros/" if de else "https://sugarpush.dance/pros/",
        "10_usps_brief": "https://sugarpush.dance/de/planer/" if de else "https://sugarpush.dance/planner/",
    }

    results = []
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
        )

        # 04: World map
        results.append(record_clip(
            browser, "04_worldmap_live", urls["04_worldmap_live"], dur_of["04_worldmap_live"] + 1.0,
            lambda page: (
                page.wait_for_timeout(2800),
                smooth_scroll(page, 260, 2400),
                page.wait_for_timeout(4500),
                smooth_scroll(page, 620, 2400),
                page.wait_for_timeout(3000),
            ),
        ))

        # 06: Poland live page (v5.0)
        results.append(record_clip(
            browser, "06_fr_pl_live", urls["06_fr_pl_live"], dur_of["06_fr_pl_live"] + 1.0,
            lambda page: (
                page.wait_for_timeout(2500),
                smooth_scroll(page, 540, 2400),
                page.wait_for_timeout(4000),
                smooth_scroll(page, 1080, 2400),
                page.wait_for_timeout(2800),
            ),
        ))

        # 08: Pros page (233 profiles + 2-click YouTube highlights)
        results.append(record_clip(
            browser, "08_pros_and_cities", urls["08_pros_and_cities"], dur_of["08_pros_and_cities"] + 1.0,
            lambda page: (
                page.wait_for_timeout(2600),
                smooth_scroll(page, 520, 2500),
                page.wait_for_timeout(4200),
                smooth_scroll(page, 1180, 2600),
                page.wait_for_timeout(4200),
                smooth_scroll(page, 1850, 2600),
                page.wait_for_timeout(3200),
            ),
        ))

        # 10: Planner + live subscribe modal
        def planner_action(page):
            page.wait_for_timeout(2400)
            smooth_scroll(page, 520, 2400)
            page.wait_for_timeout(3600)
            smooth_scroll(page, 0, 1800)
            page.wait_for_timeout(800)
            btn = page.locator("#kalender-hero-subscribe-btn")
            if btn.count() > 0:
                btn.click()
                page.wait_for_timeout(5500)

        results.append(record_clip(
            browser, "10_usps_brief", urls["10_usps_brief"], dur_of["10_usps_brief"] + 1.0,
            planner_action,
        ))

        browser.close()

    out_json = os.path.join(BASE, f"clips_meta_{LANG}.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)
    print(f"[{LANG}] ALL 4 LIVE CLIPS RECORDED -> {out_json}", flush=True)


if __name__ == "__main__":
    main()
