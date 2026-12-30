"""Render crisp 1280x720 editorial cards (intro, holistic payoff, outro, 5.5s community feedback endscreen)
plus the dedicated mobile-legible YouTube thumbnail PNG for the Sugar Push YouTube Debut Trailer.

Strictly uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png).
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/sugarpush-youtube-trailer")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"cards-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_DIR = "/usr/share/fonts/opentype/inter"
SUGARPUSH_LOGO = os.path.join("public", "brands", "sugarpush", "logo-512.png")


def fnt(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


F_BADGE = fnt("Inter-Bold.otf", 15)
F_TITLE = fnt("InterDisplay-ExtraBold.otf", 62)
F_HEAD = fnt("InterDisplay-ExtraBold.otf", 48)
F_SUB = fnt("Inter-Regular.otf", 24)
F_PILL = fnt("Inter-SemiBold.otf", 20)
F_CTA = fnt("InterDisplay-Bold.otf", 26)
F_SMALL = fnt("Inter-Medium.otf", 16)

BG_DARK = (11, 17, 32)
TEAL = (45, 212, 191)
SKY = (56, 189, 248)
SLATE_CARD = (20, 29, 49)
SLATE_BORDER = (45, 62, 92)
TEXT_MAIN = (248, 250, 252)
TEXT_MUTED = (148, 163, 184)


def make_bg():
    img = Image.new("RGB", (W, H), BG_DARK)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-220, -240, 720, 520), fill=(45, 212, 191, 44))
    gd.ellipse((740, 280, 1520, 960), fill=(56, 189, 248, 30))
    glow = glow.filter(ImageFilter.GaussianBlur(120))
    return Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")


def draw_official_logo(img, draw, x, y, size):
    logo = Image.open(SUGARPUSH_LOGO).convert("RGBA").resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size, size), radius=int(size * 0.22), fill=255)
    img.paste(logo.convert("RGB"), (x, y), mask)
    draw.rounded_rectangle((x, y, x + size, y + size), radius=int(size * 0.22), outline=TEAL, width=2)


def draw_pill(draw, x, y, text, border_col=TEAL, bg_col=(15, 38, 46), text_col=TEAL, font=F_BADGE):
    bb = draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    pw, ph = tw + 30, th + 18
    draw.rounded_rectangle((x, y, x + pw, y + ph), radius=ph // 2, fill=bg_col, outline=border_col, width=2)
    draw.text((x + 15, y + 8 - bb[1]), text, font=font, fill=text_col)
    return pw, ph


def save(img, name):
    out = os.path.join(OUT_DIR, f"{name}.png")
    img.save(out, "PNG")
    print(f"[{LANG}] Card -> {out}", flush=True)


def card_01_intro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, 88, 114, 96)
    badge = "WEST COAST SWING · WALKTHROUGH" if LANG == "en" else "WEST COAST SWING · KURZ-TOUR"
    draw_pill(d, 208, 140, badge)

    t = "Sugar Push"
    d.text((88, 252), t, font=fnt("InterDisplay-ExtraBold.otf", 76), fill=TEXT_MAIN)

    sub = (
        "Your calm home for West Coast Swing – from tonight's social to global festivals."
        if LANG == "en"
        else "Dein ruhiges Zuhause für West Coast Swing – von heute Abend bis weltweit."
    )
    d.text((88, 356), sub, font=F_SUB, fill=(203, 213, 225))

    # Subtle preview chips of the 4 live walkthrough stops
    chips = (
        ["Near me & Continents", "World Map", "Tourline & Details", "Calendar Sync & Pros"]
        if LANG == "en"
        else ["In meiner Nähe", "Weltkarte", "Tourline & Details", "Kalender-Abo & Pros"]
    )
    cx = 88
    for c in chips:
        pw, _ = draw_pill(d, cx, 444, c, SLATE_BORDER, SLATE_CARD, (226, 232, 240), font=fnt("Inter-SemiBold.otf", 17))
        cx += pw + 14

    foot = "sugarpush.dance  ·  DE · EN · FR · PL  ·  Every floor matters."
    d.text((88, 608), foot, font=F_SMALL, fill=TEAL)
    save(img, "01_intro")


def draw_centered_accent_line(draw, y, prefix, accent, suffix, font, main_col=TEXT_MAIN, accent_col=TEAL):
    parts = [(prefix, main_col), (accent, accent_col), (suffix, main_col)]
    widths = []
    for txt, _ in parts:
        if txt:
            bb = draw.textbbox((0, 0), txt, font=font)
            widths.append(bb[2] - bb[0])
        else:
            widths.append(0)
    total_w = sum(widths)
    x = (W - total_w) // 2
    for (txt, col), w in zip(parts, widths):
        if txt:
            draw.text((x, y), txt, font=font, fill=col)
            x += w


def card_06_holistic_payoff():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, 84, 78, 72)
    badge = "A HOLISTIC VIEW · SWISS ARMY KNIFE" if LANG == "en" else "HOLISTISCHER BLICK · SCHWEIZER TASCHENMESSER"
    draw_pill(d, 178, 94, badge)

    # Headline inspired by Mantra-Clip #14 ("Speed, craft, and zero ads.")
    f_big = fnt("InterDisplay-ExtraBold.otf", 54)
    line1 = "Speed, craft, and " if LANG == "en" else "Tempo, Sorgfalt und "
    accent1 = "zero ads." if LANG == "en" else "keine Werbung."
    d.text((84, 186), line1, font=f_big, fill=TEXT_MAIN)
    l1_w = d.textbbox((0, 0), line1, font=f_big)[2]
    d.text((84 + l1_w, 186), accent1, font=f_big, fill=TEAL)

    sub = (
        "Not just another calendar — a quiet Swiss Army knife for West Coast Swing.\n"
        "High standards for speed and craft, zero ads, and zero noise."
        if LANG == "en"
        else "Kein gewöhnlicher Kalender — ein ruhiges Schweizer Taschenmesser für West Coast Swing.\n"
             "Hoher Anspruch an Tempo und Sauberkeit, ganz ohne Hektik und ohne Werbung."
    )
    d.multiline_text((84, 272), sub, font=fnt("Inter-Regular.otf", 24), fill=(203, 213, 225), spacing=12)

    # 5 clean pillars across the bottom
    pillars = (
        [
            ("Search & Near Me", "4 languages"),
            ("World Map", "40+ countries"),
            ("Tourline", "Prices & overlaps"),
            ("Calendar Sync", "Apple & Google"),
            ("Pro Radar", "WSDC & routes"),
        ]
        if LANG == "en"
        else [
            ("Suche & Nähe", "4 Sprachen"),
            ("Weltkarte", "40+ Länder"),
            ("Tourline", "Preise & Konflikte"),
            ("Kalender-Abo", "Apple & Google"),
            ("Pro-Radar", "WSDC & Route"),
        ]
    )
    px = 84
    cw = 210
    for title, desc in pillars:
        d.rounded_rectangle((px, 434, px + cw, 558), radius=18, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.rounded_rectangle((px + 20, 456, px + 68, 461), radius=3, fill=TEAL)
        d.text((px + 20, 476), title, font=fnt("InterDisplay-Bold.otf", 19), fill=TEXT_MAIN)
        d.text((px + 20, 512), desc, font=fnt("Inter-Medium.otf", 16), fill=TEXT_MUTED)
        px += cw + 16

    foot = (
        "Pro-grade depth underneath · Simple to use in seconds"
        if LANG == "en"
        else "Profi-Tiefe unter der Haube · In Sekunden einfach zu bedienen"
    )
    d.text((84, 610), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "06_holistic_payoff")


def card_07_outro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 46, 86, 92)

    f_out = fnt("InterDisplay-ExtraBold.otf", 58)
    if LANG == "en":
        draw_centered_accent_line(d, 208, "Every floor ", "matters", ".", f_out)
        draw_centered_accent_line(d, 278, "Welcome to ", "Sugar Push", ".", f_out)
        sub = "Whether down the street every week or traveling across the globe."
        foot = "Free · Ad-free · No account · No cookies  ·  DE · EN · FR · PL"
    else:
        draw_centered_accent_line(d, 208, "Jede Tanzfläche ", "zählt", ".", f_out)
        draw_centered_accent_line(d, 278, "Willkommen bei ", "Sugar Push", ".", f_out)
        sub = "Ob jede Woche vor deiner Haustür oder auf Reisen um die Welt."
        foot = "Kostenlos · Werbefrei · Ohne Account · Ohne Cookies  ·  DE · EN · FR · PL"

    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 372), sub, font=F_SUB, fill=(203, 213, 225))

    pill_txt = "sugarpush.dance"
    pb = d.textbbox((0, 0), pill_txt, font=F_CTA)
    pw = pb[2] - pb[0] + 68
    ph = 64
    px = (W - pw) // 2
    py = 456
    d.rounded_rectangle((px, py, px + pw, py + ph), radius=ph // 2, fill=(16, 46, 52), outline=TEAL, width=2)
    ty = py + (ph - (pb[3] - pb[1])) // 2 - pb[1]
    d.text((px + 34, ty), pill_txt, font=F_CTA, fill=TEAL)

    cb = d.textbbox((0, 0), foot, font=F_SMALL)
    d.text(((W - (cb[2] - cb[0])) // 2, 608), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "07_outro")


def card_08_endscreen():
    """Calm 5.5s timeless community feedback & support endscreen.

    Keeps the right-hand zone (x >= 900, y >= 210) intentionally clean & airy
    so YouTube Studio's circular @sugarpushdance Subscribe endscreen element can
    sit there cleanly without covering a single word — while also looking balanced
    as a standalone MP4 in WhatsApp.
    """
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    # Top-left: official logo + calm badge
    draw_official_logo(img, d, 84, 78, 64)
    badge = "COMMUNITY & FEEDBACK" if LANG == "en" else "COMMUNITY & FEEDBACK"
    draw_pill(d, 166, 94, badge)

    if LANG == "en":
        f_h = fnt("InterDisplay-ExtraBold.otf", 46)
        d.text((84, 186), "Missing an event,", font=f_h, fill=TEXT_MAIN)
        d.text((84, 246), "spotted a bug, or have an idea?", font=f_h, fill=TEAL)
        sub = (
            "Tell us anytime on sugarpush.dance — or drop a note\n"
            "in the comments below. No account needed."
        )
        pills = ["Submit an event (free)", "Report a fix", "Share an idea"]
        cta_url = "sugarpush.dance/submit"
        foot = "Built together with the WCS community  ·  More short walkthroughs coming soon (@sugarpushdance)"
    else:
        f_h = fnt("InterDisplay-ExtraBold.otf", 42)
        d.text((84, 186), "Fehlt ein Termin, stimmt etwas nicht", font=f_h, fill=TEXT_MAIN)
        d.text((84, 242), "oder hast du eine Idee?", font=f_h, fill=TEAL)
        sub = (
            "Sag uns jederzeit Bescheid — direkt auf sugarpush.dance\n"
            "oder unten in den Kommentaren. Ganz ohne Account."
        )
        pills = ["Event melden (kostenlos)", "Fehler melden", "Idee teilen"]
        cta_url = "sugarpush.dance/de/melden"
        foot = "Gemeinsam mit der WCS-Community gebaut  ·  Weitere kurze Walkthroughs folgen (@sugarpushdance)"

    d.multiline_text((84, 326), sub, font=fnt("Inter-Regular.otf", 23), fill=(203, 213, 225), spacing=12)

    # 3 crisp action pills in the left/lower-left area (well clear of YouTube endscreen zone on the right)
    px = 84
    for ptxt in pills:
        pw, _ = draw_pill(
            d,
            px,
            436,
            ptxt,
            border_col=SLATE_BORDER,
            bg_col=SLATE_CARD,
            text_col=TEXT_MAIN,
            font=fnt("Inter-SemiBold.otf", 18),
        )
        px += pw + 14

    # Calm URL pill
    draw_pill(
        d,
        84,
        516,
        cta_url,
        border_col=TEAL,
        bg_col=(16, 46, 52),
        text_col=TEAL,
        font=fnt("InterDisplay-Bold.otf", 22),
    )

    d.text((84, 624), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "08_community_endscreen")


def ensure_map_bg():
    """Capture a crisp, cursor-free live WCS World Map (All + Pins) screenshot for the YouTube thumbnail."""
    bg_path = os.path.join(OUT_DIR, "map-bg.png")
    if os.path.exists(bg_path) and os.path.getsize(bg_path) > 40_000:
        return bg_path
    try:
        from playwright.sync_api import sync_playwright

        url = "https://sugarpush.dance/world-map/" if LANG == "en" else "https://sugarpush.dance/de/weltkarte/"
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            ctx = browser.new_context(
                viewport={"width": 1280, "height": 720},
                device_scale_factor=1,
                locale="de-DE" if LANG == "de" else "en-US",
            )
            # Never pollute production analytics
            ctx.route("**/*umami*", lambda r: r.abort())
            ctx.route("**/*analytics*", lambda r: r.abort())
            ctx.route("**/cloud.umami.is/**", lambda r: r.abort())
            page = ctx.new_page()
            page.goto(url, wait_until="domcontentloaded", timeout=35000)
            try:
                page.wait_for_load_state("networkidle", timeout=20000)
            except Exception:
                pass
            page.wait_for_timeout(1600)
            all_btn = page.get_by_role("button", name="All (" if LANG == "en" else "Alle (").first
            if all_btn.count():
                all_btn.click()
                page.wait_for_timeout(700)
            pins_btn = page.get_by_role("button", name="Pins", exact=True).first
            if pins_btn.count():
                pins_btn.click()
                page.wait_for_timeout(1400)
            page.screenshot(path=bg_path)
            ctx.close()
            browser.close()
        print(f"[{LANG}] Map BG -> {bg_path}", flush=True)
        return bg_path
    except Exception as e:
        print(f"[{LANG}] Map BG capture fallback ({e})", flush=True)
        fallback = os.path.join(BASE, f"clips-{LANG}", "keyframes", "03_world_map_c_end.png")
        return fallback if os.path.exists(fallback) else None


def card_youtube_thumbnail():
    """Render a dedicated, mobile-legible 1280x720 YouTube Thumbnail PNG (< 2 MB).

    Design rules (YouTube Gold Standard):
    - Left half: official Sugar Push logo, max 3-4 huge high-contrast words readable at 168x94 mobile size, 1 crisp pill
    - Right half: vibrant real live WCS World Map (All + Pins) inside a framed card for instant curiosity & contrast
    - Bottom-right corner kept clear of text (YouTube overlays the video duration badge there)
    """
    img = make_bg().convert("RGBA")

    # Right-side real World Map preview card (exact 1.23:1 crop: clean left padding on title/pills + US & Europe pins)
    map_bg_path = ensure_map_bg()
    if map_bg_path and os.path.exists(map_bg_path):
        raw_map = Image.open(map_bg_path).convert("RGB")
        # Crop cleanly starting at left margin (x=14) so 'WCS World Map' & 'All (1199)' never clip,
        # and spanning right through x=800 to capture both North America & all of Europe!
        cropped = raw_map.crop((14, 82, 800, 694))
        card_w, card_h = 646, 512
        card_img = cropped.resize((card_w, card_h), Image.LANCZOS).convert("RGBA")

        # Rounded card mask + crisp teal rim + soft ambient drop shadow
        card_x, card_y = 594, 104
        shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        sd = ImageDraw.Draw(shadow)
        sd.rounded_rectangle(
            (card_x - 8, card_y + 6, card_x + card_w + 14, card_y + card_h + 22),
            radius=28,
            fill=(0, 0, 0, 145),
        )
        shadow = shadow.filter(ImageFilter.GaussianBlur(24))
        img = Image.alpha_composite(img, shadow)

        mask = Image.new("L", (card_w, card_h), 0)
        ImageDraw.Draw(mask).rounded_rectangle((0, 0, card_w, card_h), radius=24, fill=255)
        card_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        card_layer.paste(card_img, (card_x, card_y), mask)
        img = Image.alpha_composite(img, card_layer)

        # Subtle dark-to-transparent edge fade on the very left of the card + crisp teal outline
        border_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        bd = ImageDraw.Draw(border_layer)
        bd.rounded_rectangle(
            (card_x, card_y, card_x + card_w, card_y + card_h),
            radius=24,
            outline=(45, 212, 191, 210),
            width=4,
        )
        img = Image.alpha_composite(img, border_layer)

    out_rgb = img.convert("RGB")
    d = ImageDraw.Draw(out_rgb)

    # Outer subtle frame
    d.rounded_rectangle((20, 20, W - 20, H - 20), radius=24, outline=(36, 56, 78), width=2)

    # Top-left: Official Sugar Push logo + brand label
    draw_official_logo(out_rgb, d, 64, 72, 76)
    d.text((158, 86), "SUGAR PUSH", font=fnt("InterDisplay-ExtraBold.otf", 26), fill=TEAL)
    d.text(
        (158, 120),
        "sugarpush.dance" if LANG == "en" else "sugarpush.dance · DE/EN",
        font=fnt("Inter-Medium.otf", 19),
        fill=TEXT_MUTED,
    )

    # Huge, ultra-legible 3-line hook (readable even at 168x94 mobile thumbnail size)
    f_huge_num = fnt("InterDisplay-ExtraBold.otf", 104)
    f_huge_txt = fnt("InterDisplay-ExtraBold.otf", 72 if LANG == "en" else 64)
    if LANG == "en":
        d.text((62, 194), "2,000+", font=f_huge_num, fill=TEAL)
        d.text((64, 314), "WCS Events", font=f_huge_txt, fill=TEXT_MAIN)
        d.text((64, 396), "on One Map", font=f_huge_txt, fill=TEXT_MAIN)
        pill_text = "40+ COUNTRIES · FREE · AD-FREE"
        sub_text = "Classes · Socials · Pro · WSDC"
    else:
        d.text((62, 194), "2.000+", font=f_huge_num, fill=TEAL)
        d.text((64, 316), "WCS-Termine", font=f_huge_txt, fill=TEXT_MAIN)
        d.text((64, 394), "auf einer Karte", font=f_huge_txt, fill=TEXT_MAIN)
        pill_text = "40+ LÄNDER · KOSTENLOS"
        sub_text = "Kurse · Socials · Pro · WSDC"

    # High-contrast pill + concise sub-strip (kept strictly in left column away from YT duration badge!)
    draw_pill(
        d,
        64,
        516,
        pill_text,
        border_col=TEAL,
        bg_col=(15, 44, 52),
        text_col=TEAL,
        font=fnt("Inter-Bold.otf", 22),
    )
    d.text((66, 594), sub_text, font=fnt("Inter-SemiBold.otf", 24), fill=(203, 213, 225))

    out = os.path.join(OUT_DIR, "youtube_thumbnail.png")
    out_rgb.save(out, "PNG", optimize=True)
    size_kb = os.path.getsize(out) / 1024
    print(f"[{LANG}] YouTube Thumbnail -> {out} ({size_kb:.1f} KB)", flush=True)


def main():
    card_01_intro()
    card_06_holistic_payoff()
    card_07_outro()
    card_08_endscreen()
    card_youtube_thumbnail()


if __name__ == "__main__":
    main()
