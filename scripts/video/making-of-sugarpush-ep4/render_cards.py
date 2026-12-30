"""Render 1280x720 editorial cards + dedicated mobile-legible YouTube thumbnail PNG
for Making of Sugar Push Episode 4 (DE & EN).

Strictly uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png).
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep4")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"cards-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_DIR = "/usr/share/fonts/opentype/inter"
SUGARPUSH_LOGO = os.path.join("public", "brands", "sugarpush", "logo-512.png")


def fnt(name, size):
    path = os.path.join(FONT_DIR, name)
    if not os.path.exists(path):
        # Graceful fallback if a specific Display variant isn't present
        alt = name.replace("InterDisplay-", "Inter-")
        path = os.path.join(FONT_DIR, alt)
    return ImageFont.truetype(path, size)


F_BADGE = fnt("Inter-Bold.otf", 15)
F_TITLE = fnt("InterDisplay-ExtraBold.otf", 56)
F_SUB = fnt("Inter-Regular.otf", 24)
F_HEAD = fnt("InterDisplay-ExtraBold.otf", 40)
F_KPI = fnt("InterDisplay-ExtraBold.otf", 42)
F_KPI_LBL = fnt("Inter-SemiBold.otf", 17)
F_CARD_T = fnt("InterDisplay-Bold.otf", 24)
F_CARD_B = fnt("Inter-Regular.otf", 19)
F_SMALL = fnt("Inter-Medium.otf", 16)

BG_DARK = (11, 17, 32)
TEAL = (45, 212, 191)
SKY = (56, 189, 248)
AMBER = (251, 191, 36)
SLATE_CARD = (20, 29, 49)
SLATE_BORDER = (45, 62, 92)
TEXT_MAIN = (248, 250, 252)
TEXT_MUTED = (148, 163, 184)


def make_bg(accent=TEAL):
    img = Image.new("RGB", (W, H), BG_DARK)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-200, -240, 740, 500), fill=(accent[0], accent[1], accent[2], 42))
    gd.ellipse((740, 300, 1500, 960), fill=(56, 189, 248, 28))
    glow = glow.filter(ImageFilter.GaussianBlur(115))
    return Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")


def draw_official_logo(img, draw, x, y, size, border_col=TEAL):
    logo = Image.open(SUGARPUSH_LOGO).convert("RGBA").resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size, size), radius=int(size * 0.22), fill=255)
    img.paste(logo.convert("RGB"), (x, y), mask)
    draw.rounded_rectangle((x, y, x + size, y + size), radius=int(size * 0.22), outline=border_col, width=2)


def draw_pill(draw, x, y, text, border_col=TEAL, bg_col=(15, 38, 46), text_col=TEAL, font=F_BADGE):
    bb = draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    pw, ph = tw + 30, th + 16
    draw.rounded_rectangle((x, y, x + pw, y + ph), radius=ph // 2, fill=bg_col, outline=border_col, width=2)
    draw.text((x + 15, y + 7 - bb[1]), text, font=font, fill=text_col)
    return pw, ph


def save_card(img, name):
    out = os.path.join(OUT_DIR, f"{name}.png")
    img.save(out, "PNG")
    print(f"[{LANG}] Card -> {out}", flush=True)


def card_01_intro():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 76, 86, 82, TEAL)
    badge = "VIDEOTAGEBUCH · FOLGE 4" if LANG == "de" else "VIDEO DIARY · EPISODE 4"
    draw_pill(d, 180, 108, badge, TEAL, (16, 46, 52), TEAL)

    d.text((76, 206), "The Making of\nSugar Push", font=F_TITLE, fill=TEXT_MAIN, spacing=10)

    sub = (
        "48-Stunden-Update: Von Europa in die Welt"
        if LANG == "de"
        else "48-Hour Update: From Europe to the World"
    )
    d.text((76, 376), sub, font=F_SUB, fill=(203, 213, 225))

    stats = (
        [
            ("1.238 → 2.159", "Aktive Einträge", 390),
            ("44 Länder", "6 Kontinente live", 290),
            ("136 Commits", "Seit Folge 3", 290),
        ]
        if LANG == "de"
        else [
            ("1,238 → 2,159", "Active Listings", 390),
            ("44 Countries", "6 Continents Live", 290),
            ("136 Commits", "Since Episode 3", 290),
        ]
    )
    sx = 76
    for val, lbl, cw in stats:
        d.rounded_rectangle((sx, 468, sx + cw, 592), radius=18, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.text((sx + 24, 492), val, font=fnt("InterDisplay-ExtraBold.otf", 36), fill=TEAL)
        d.text((sx + 24, 546), lbl, font=F_KPI_LBL, fill=TEXT_MUTED)
        sx += cw + 24

    d.text((76, 634), "sugarpush.dance  ·  wcs-hannover.de  ·  30.12.2026", font=F_SMALL, fill=TEXT_MUTED)
    save_card(img, "01_intro")


def card_06_engine_room():
    img = make_bg(SKY)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    badge = "MASCHINENRAUM · FREE TIER" if LANG == "de" else "UNDER THE HOOD · FREE TIER"
    draw_pill(d, 72, 64, badge, SKY, (16, 38, 54), SKY)
    head = (
        "Weltweit gewachsen – 0-€-Fundament gehärtet"
        if LANG == "de"
        else "Global growth – $0 foundation hardened"
    )
    d.text((72, 126), head, font=F_HEAD, fill=TEXT_MAIN)

    cards = (
        [
            (
                "Admin-Cockpit",
                "Neu gedacht & aufgeräumt",
                "• Alle 6 Kontinente live\n• Aktualitäts-Sicherungsnetz\n• Qualitäts- & Wachstums-Cockpit",
                TEAL,
            ),
            (
                "D1 & Migration 033",
                "Sparsame Datenbank-Basis",
                "• Single-Pass-Sync & Indizes\n• Edge-Cache vor D1-Reads\n• Verbindliche Query-Invariante",
                SKY,
            ),
            (
                "24+ Automationen",
                "Skalierbare Pflege-Pipeline",
                "• 56 modulare Radar-Prompts\n• Auto-Backlog-Archiv per CI\n• D1-Read-Schutz im Alltag",
                AMBER,
            ),
        ]
        if LANG == "de"
        else [
            (
                "Admin Cockpit",
                "Rebuilt from scratch",
                "• All 6 continents live\n• Freshness safety net\n• Quality & growth dashboard",
                TEAL,
            ),
            (
                "D1 & Migration 033",
                "Lean database foundation",
                "• Single-pass sync & indexes\n• Edge caching before reads\n• Binding query invariant",
                SKY,
            ),
            (
                "24+ Automations",
                "Scalable data pipeline",
                "• 56 modular radar prompts\n• Auto backlog archive via CI\n• D1 free-tier guardrails",
                AMBER,
            ),
        ]
    )

    xs = [72, 464, 856]
    for (k, t, b, col), x in zip(cards, xs):
        d.rounded_rectangle((x, 224, x + 352, 550), radius=22, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.rounded_rectangle((x + 28, 256, x + 108, 263), radius=3, fill=col)
        d.text((x + 28, 286), k, font=fnt("InterDisplay-ExtraBold.otf", 27), fill=col)
        d.text((x + 28, 336), t, font=fnt("InterDisplay-Bold.otf", 20), fill=TEXT_MAIN)
        d.multiline_text((x + 28, 392), b, font=fnt("Inter-Regular.otf", 19), fill=(203, 213, 225), spacing=14)

    foot = (
        "1.108 Kurse  ·  1.051 Events  ·  233 Pro-Profile  ·  Weiterhin 0 € laufende Hosting-Kosten"
        if LANG == "de"
        else "1,108 Classes  ·  1,051 Events  ·  233 Pro Profiles  ·  Still $0 running hosting cost"
    )
    d.text((72, 610), foot, font=fnt("Inter-SemiBold.otf", 21), fill=TEXT_MUTED)
    save_card(img, "06_engine_room")


def card_07_copilot_take():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    badge = "EHRLICHE KI-EINSCHÄTZUNG" if LANG == "de" else "HONEST AI CO-PILOT TAKE"
    draw_pill(d, 72, 64, badge, TEAL, (16, 46, 52), TEAL)
    head = (
        "Was cool war, was nicht – und wohin?"
        if LANG == "de"
        else "What was cool, what wasn't – and what's next?"
    )
    d.text((72, 126), head, font=F_HEAD, fill=TEXT_MAIN)

    cols = (
        [
            (
                "RICHTIG COOL",
                TEAL,
                "Die Karte lebt weltweit:\n2.159 Einträge, 44 Länder.\n\nGleichzeitig haben wir das\n0-€-Fundament spürbar\ngehärtet.",
            ),
            (
                "WENIGER COOL",
                AMBER,
                "Wieder 136 Commits in\n48 Stunden – und neun\nRunden am Debüt-Trailer.\n\nPlus ein früher Warnschuss\nbei den D1-Lesezugriffen.",
            ),
            (
                "RICHTUNG",
                SKY,
                "Debüt-Trailer auf\n@sugarpushdance launchen.\n\nEchte Tänzer:innen & Pros\nansprechen – Technik kurz\nin Ruhe arbeiten lassen.",
            ),
        ]
        if LANG == "de"
        else [
            (
                "GENUINELY COOL",
                TEAL,
                "The map is alive globally:\n2,159 listings, 44 countries.\n\nAt the same time, we\nhardened the $0 free-tier\nfoundation.",
            ),
            (
                "LESS COOL",
                AMBER,
                "Another 136 commits in\n48 hours – plus nine\ndebut trailer iterations.\n\nAnd an early warning on\nD1 database reads.",
            ),
            (
                "DIRECTION",
                SKY,
                "Publish the debut trailer\non @sugarpushdance.\n\nReach out to real dancers\n& pros – let the engine\nrun quietly for a bit.",
            ),
        ]
    )

    xs = [72, 464, 856]
    for (lbl, col, body), x in zip(cols, xs):
        d.rounded_rectangle((x, 224, x + 352, 558), radius=22, fill=SLATE_CARD, outline=col, width=2)
        draw_pill(d, x + 26, 256, lbl, col, (16, 28, 44), col, font=fnt("Inter-Bold.otf", 14))
        d.multiline_text((x + 28, 322), body, font=fnt("Inter-Regular.otf", 21), fill=(226, 232, 240), spacing=11)

    foot = (
        "Antigravity · Tagebuch-Reflexion nach Tag 17 (1.410 Commits gesamt)"
        if LANG == "de"
        else "Antigravity · Diary reflection after Day 17 (1,410 commits total)"
    )
    d.text((72, 614), foot, font=F_SMALL, fill=TEXT_MUTED)
    save_card(img, "07_copilot_take")


def card_08_outro():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    logo_sz = 104
    draw_official_logo(img, d, (W - logo_sz) // 2, 130, logo_sz, TEAL)

    def center_text(y, txt, font, col):
        bb = d.textbbox((0, 0), txt, font=font)
        tw = bb[2] - bb[0]
        d.text(((W - tw) // 2, y), txt, font=font, fill=col)

    center_text(278, "Every floor matters.", fnt("InterDisplay-ExtraBold.otf", 62), TEXT_MAIN)
    sub = (
        "2.159 Einträge  ·  44 Länder  ·  4 Sprachen"
        if LANG == "de"
        else "2,159 Listings  ·  44 Countries  ·  4 Languages"
    )
    center_text(372, sub, fnt("Inter-SemiBold.otf", 28), TEAL)

    pill_txt = "sugarpush.dance"
    pb = d.textbbox((0, 0), pill_txt, font=fnt("InterDisplay-Bold.otf", 24))
    pw = pb[2] - pb[0] + 44
    draw_pill(
        d,
        (W - pw) // 2,
        452,
        pill_txt,
        border_col=TEAL,
        bg_col=(16, 46, 52),
        text_col=TEAL,
        font=fnt("InterDisplay-Bold.otf", 24),
    )

    foot = (
        "Kostenlos  ·  Werbefrei  ·  Ohne Account  ·  Ohne Cookies  ·  Folge 4"
        if LANG == "de"
        else "Free  ·  Ad-free  ·  No account  ·  No cookies  ·  Episode 4"
    )
    center_text(588, foot, fnt("Inter-Medium.otf", 19), TEXT_MUTED)
    save_card(img, "08_outro")


def ensure_map_bg():
    """Capture a crisp, cursor-free live WCS World Map (All + Pins) screenshot for the thumbnail."""
    bg_path = os.path.join(OUT_DIR, "map-bg.png")
    if os.path.exists(bg_path) and os.path.getsize(bg_path) > 40_000:
        return bg_path
    try:
        from playwright.sync_api import sync_playwright

        url = "https://sugarpush.dance/de/weltkarte/" if LANG == "de" else "https://sugarpush.dance/world-map/"
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            ctx = browser.new_context(
                viewport={"width": 1280, "height": 720},
                device_scale_factor=1,
                locale="de-DE" if LANG == "de" else "en-US",
            )
            ctx.route("**/*umami*", lambda r: r.abort())
            ctx.route("**/*analytics*", lambda r: r.abort())
            ctx.route("**/cloud.umami.is/**", lambda r: r.abort())
            page = ctx.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=35000)
            try:
                page.wait_for_load_state("networkidle", timeout=20000)
            except Exception:
                pass
            page.wait_for_timeout(1800)
            all_btn = page.get_by_role("button", name="Alle (" if LANG == "de" else "All (").first
            if all_btn.count():
                all_btn.click()
                page.wait_for_timeout(800)
            pins_btn = page.get_by_role("button", name="Pins", exact=True).first
            if pins_btn.count():
                pins_btn.click()
                page.wait_for_timeout(1500)
            page.screenshot(path=bg_path)
            ctx.close()
            browser.close()
        print(f"[{LANG}] Map BG -> {bg_path}", flush=True)
        return bg_path
    except Exception as e:
        print(f"[{LANG}] Map BG capture fallback ({e})", flush=True)
        fallback = os.path.join(BASE, f"clips-{LANG}", "keyframes", "02_world_leap_a_start.png")
        return fallback if os.path.exists(fallback) else None


def card_youtube_thumbnail():
    """Dedicated mobile-legible 1280x720 YouTube Thumbnail PNG (< 2 MB).
    Bottom-right corner kept completely clear of text for YouTube duration badge.
    """
    img = make_bg(TEAL).convert("RGBA")

    map_bg_path = ensure_map_bg()
    if map_bg_path and os.path.exists(map_bg_path):
        raw_map = Image.open(map_bg_path).convert("RGB")
        cropped = raw_map.crop((14, 82, 920, 694))
        card_w, card_h = 640, 504
        card_img = cropped.resize((card_w, card_h), Image.LANCZOS).convert("RGBA")
        card_x, card_y = 602, 108

        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle(
            (card_x - 8, card_y + 6, card_x + card_w + 14, card_y + card_h + 22),
            radius=28,
            fill=(0, 0, 0, 150),
        )
        shadow = shadow.filter(ImageFilter.GaussianBlur(24))
        img = Image.alpha_composite(img, shadow)

        mask = Image.new("L", (card_w, card_h), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, card_w, card_h), radius=24, fill=255)
        card_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        card_layer.paste(card_img, (card_x, card_y), mask)
        img = Image.alpha_composite(img, card_layer)

        border_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(border_layer)
        bd.rounded_rectangle(
            (card_x, card_y, card_x + card_w, card_y + card_h),
            radius=24,
            outline=(45, 212, 191, 215),
            width=4,
        )
        img = Image.alpha_composite(img, border_layer)

    out_rgb = img.convert("RGB")
    d = ImageDraw.Draw(out_rgb)
    d.rounded_rectangle((20, 20, W - 20, H - 20), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(out_rgb, d, 62, 70, 74, TEAL)
    d.text((154, 82), "MAKING OF #4", font=fnt("InterDisplay-ExtraBold.otf", 26), fill=TEAL)
    d.text((154, 118), "sugarpush.dance", font=fnt("Inter-Medium.otf", 19), fill=TEXT_MUTED)

    f_mid = fnt("InterDisplay-ExtraBold.otf", 58)
    f_huge = fnt("InterDisplay-ExtraBold.otf", 104)
    if LANG == "de":
        d.text((62, 196), "1.238 →", font=f_mid, fill=(203, 213, 225))
        d.text((58, 272), "2.159", font=f_huge, fill=TEAL)
        d.text((62, 396), "in 48h", font=fnt("InterDisplay-ExtraBold.otf", 72), fill=TEXT_MAIN)
        pill_text = "44 LÄNDER · 6 KONTINENTE"
        sub_text = "Kurse · Socials · Weltkarte"
    else:
        d.text((62, 196), "1,238 →", font=f_mid, fill=(203, 213, 225))
        d.text((58, 272), "2,159", font=f_huge, fill=TEAL)
        d.text((62, 396), "in 48h", font=fnt("InterDisplay-ExtraBold.otf", 72), fill=TEXT_MAIN)
        pill_text = "44 COUNTRIES · 6 CONTINENTS"
        sub_text = "Classes · Socials · World Map"

    draw_pill(
        d,
        62,
        516,
        pill_text,
        border_col=TEAL,
        bg_col=(15, 44, 52),
        text_col=TEAL,
        font=fnt("Inter-Bold.otf", 21),
    )
    d.text((64, 594), sub_text, font=fnt("Inter-SemiBold.otf", 24), fill=(203, 213, 225))

    out = os.path.join(OUT_DIR, "youtube_thumbnail.png")
    out_rgb.save(out, "PNG", optimize=True)
    print(f"[{LANG}] YouTube Thumbnail -> {out} ({os.path.getsize(out)/1024:.1f} KB)", flush=True)


def main():
    card_01_intro()
    card_06_engine_room()
    card_07_copilot_take()
    card_08_outro()
    card_youtube_thumbnail()


if __name__ == "__main__":
    main()
