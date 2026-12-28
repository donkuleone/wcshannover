"""Capture crisp 1280x720 live screenshots for 'One Floor at a Time' (DE & EN).

Blocks all analytics/Umami requests so automated captures never pollute production stats.
"""
import os
from playwright.sync_api import sync_playwright

BASE = os.environ.get("OUT_DIR", "videos/sugarpush-one-floor-at-a-time")
OUT_DIR = os.path.join(BASE, "captures")
os.makedirs(OUT_DIR, exist_ok=True)


def capture(page, url, out_path, scroll_y=0, wait_ms=2600):
    print(f"CAPTURING {url} -> {out_path}", flush=True)
    page.goto(url, wait_until="domcontentloaded", timeout=30000)
    try:
        page.wait_for_load_state("networkidle", timeout=22000)
    except Exception:
        pass
    page.wait_for_timeout(wait_ms)
    if scroll_y:
        page.evaluate(f"window.scrollTo(0, {scroll_y})")
        page.wait_for_timeout(600)
    page.screenshot(path=out_path, full_page=False)
    print(f"SAVED {out_path} ({os.path.getsize(out_path)} bytes)", flush=True)


def main():
    pro_slug = os.environ.get("PRO_SLUG", "thibault-ramirez")
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        ctx = browser.new_context(
            viewport={"width": 1280, "height": 720},
            device_scale_factor=1,
            reduced_motion="reduce",
        )
        ctx.route("**/*umami*", lambda route: route.abort())
        ctx.route("**/*analytics*", lambda route: route.abort())
        ctx.route("**/cloud.umami.is/**", lambda route: route.abort())
        page = ctx.new_page()

        # Hero homepages
        capture(page, "https://sugarpush.dance/de/", os.path.join(OUT_DIR, "03_hero_de.png"), scroll_y=0)
        capture(page, "https://sugarpush.dance/", os.path.join(OUT_DIR, "03_hero_en.png"), scroll_y=0)

        # World Map (give Leaflet tiles extra time to render cleanly)
        capture(page, "https://sugarpush.dance/de/weltkarte/", os.path.join(OUT_DIR, "04_world_map_de.png"), scroll_y=0, wait_ms=3500)
        capture(page, "https://sugarpush.dance/world-map/", os.path.join(OUT_DIR, "04_world_map_en.png"), scroll_y=0, wait_ms=3500)

        # Events Timeline V3 (scrolled right onto Tourline cards + Compact/Details toggle)
        capture(page, "https://sugarpush.dance/de/events/", os.path.join(OUT_DIR, "05_events_de.png"), scroll_y=560)
        capture(page, "https://sugarpush.dance/events/", os.path.join(OUT_DIR, "05_events_en.png"), scroll_y=560)

        # Pro profile with Bio + YouTube highlights + Travel Line
        capture(page, f"https://sugarpush.dance/de/pros/{pro_slug}/", os.path.join(OUT_DIR, "06_pros_de.png"), scroll_y=180)
        capture(page, f"https://sugarpush.dance/pros/{pro_slug}/", os.path.join(OUT_DIR, "06_pros_en.png"), scroll_y=180)

        browser.close()
    print("ALL CAPTURES DONE", flush=True)


if __name__ == "__main__":
    main()
