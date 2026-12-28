"""Capture crisp 1280x720 live screenshots for Making of Sugar Push Episode 3.

Every screenshot is strictly paired 1:1 with the narration segment that describes it
(Bild-Ton-Synchronitaets-Invariante, 28.12.2026).
"""
import os
import sys
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep3")
OUT_DIR = os.path.join(BASE, "captures")
os.makedirs(OUT_DIR, exist_ok=True)


def wait_clean(page, ms=1800):
    page.wait_for_load_state("networkidle", timeout=25000)
    page.wait_for_timeout(ms)


def capture(page, url, out_path, scroll_y=0):
    print(f"CAPTURING {url} -> {out_path}", flush=True)
    # Block analytics so automated captures NEVER pollute production Umami stats!
    page.goto(url, wait_until="domcontentloaded", timeout=30000)
    try:
        wait_clean(page, 2200)
    except Exception:
        page.wait_for_timeout(3000)
    if scroll_y:
        page.evaluate(f"window.scrollTo(0, {scroll_y})")
        page.wait_for_timeout(600)
    page.screenshot(path=out_path, full_page=False)
    print(f"SAVED {out_path} ({os.path.getsize(out_path)} bytes)", flush=True)


def main():
    pro_slug = os.environ.get("PRO_SLUG", "joshua-schubert")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            device_scale_factor=1,
            reduced_motion="reduce",
        )
        # Strict invariant: never send production tracking events from automated captures
        ctx.route("**/*umami*", lambda route: route.abort())
        ctx.route("**/*analytics*", lambda route: route.abort())
        ctx.route("**/cloud.umami.is/**", lambda route: route.abort())
        page = ctx.new_page()

        # 1. DE Events Timeline V3 (/de/events/)
        capture(page, "https://sugarpush.dance/de/events/", os.path.join(OUT_DIR, "03_timeline_v3_de.png"), scroll_y=560)
        # 2. EN Events Timeline V3 (/events/)
        capture(page, "https://sugarpush.dance/events/", os.path.join(OUT_DIR, "03_timeline_v3_en.png"), scroll_y=560)

        # 3. DE Pro profile with Travel Line
        capture(page, f"https://sugarpush.dance/de/pros/{pro_slug}/", os.path.join(OUT_DIR, "04_pros_travelline_de.png"), scroll_y=180)
        # 4. EN Pro profile with Travel Line
        capture(page, f"https://sugarpush.dance/pros/{pro_slug}/", os.path.join(OUT_DIR, "04_pros_travelline_en.png"), scroll_y=180)

        # 5. WCS Hannover Hero (DE & EN)
        capture(page, "https://www.wcs-hannover.de/", os.path.join(OUT_DIR, "05_hannover_hero_de.png"), scroll_y=0)
        capture(page, "https://www.wcs-hannover.de/en/", os.path.join(OUT_DIR, "05_hannover_hero_en.png"), scroll_y=0)

        # 6. Sugar Push Hero (DE & EN)
        capture(page, "https://sugarpush.dance/de/", os.path.join(OUT_DIR, "06_sugarpush_hero_de.png"), scroll_y=0)
        capture(page, "https://sugarpush.dance/", os.path.join(OUT_DIR, "06_sugarpush_hero_en.png"), scroll_y=0)

        browser.close()
    print("ALL CAPTURES DONE", flush=True)


if __name__ == "__main__":
    main()
