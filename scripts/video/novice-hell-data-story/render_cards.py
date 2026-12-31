"""Render crisp 1280x720 editorial cards (intro, outro, 5.5s community endscreen)
plus the dedicated mobile-legible YouTube thumbnail PNG for WCS Data Story #2 (Novice Hell).

Strictly uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png),
Nordic Teal & Slate brand palette, and normal-case labels per Design Guardrail.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/novice-hell-data-story")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"cards-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_DIR = "/usr/share/fonts/opentype/inter"
SUGARPUSH_LOGO = os.path.join("public", "brands", "sugarpush", "logo-512.png")


def fnt(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


F_BADGE = fnt("Inter-SemiBold.otf", 15)
F_SUB = fnt("Inter-Regular.otf", 22)
F_CTA = fnt("InterDisplay-Bold.otf", 23)
F_SMALL = fnt("Inter-Medium.otf", 16)

BG_DARK = (11, 17, 32)
TEAL = (45, 212, 191)
EMERALD = (52, 211, 153)
SKY = (56, 189, 248)
AMBER = (245, 158, 11)
SLATE_CARD = (20, 29, 49)
SLATE_CARD_HI = (24, 36, 60)
SLATE_BORDER = (45, 62, 92)
TEXT_MAIN = (248, 250, 252)
TEXT_MUTED = (148, 163, 184)
TEXT_SOFT = (203, 213, 225)


def make_bg(thumb=False):
    img = Image.new("RGB", (W, H), BG_DARK)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    if thumb:
        gd.ellipse((-200, -180, 680, 620), fill=(45, 212, 191, 68))
        gd.ellipse((620, -120, 1380, 560), fill=(52, 211, 153, 38))
        gd.ellipse((520, 340, 1120, 860), fill=(245, 158, 11, 26))
    else:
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


def draw_pill(draw, x, y, text, border_col=TEAL, bg_col=(15, 38, 46), text_col=TEAL, font=F_BADGE, pad_x=16, pad_y=9):
    bb = draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    pw, ph = tw + pad_x * 2, th + pad_y * 2
    draw.rounded_rectangle((x, y, x + pw, y + ph), radius=ph // 2, fill=bg_col, outline=border_col, width=2)
    draw.text((x + pad_x, y + pad_y - bb[1]), text, font=font, fill=text_col)
    return pw, ph


def draw_centered_accent_line(draw, y, prefix, accent, suffix, font, main_col=TEXT_MAIN, accent_col=TEAL):
    parts = [(prefix, main_col), (accent, accent_col), (suffix, main_col)]
    widths = []
    for txt, _ in parts:
        if txt:
            bb = draw.textbbox((0, 0), txt, font=font)
            widths.append(bb[2] - bb[0])
        else:
            widths.append(0)
    x = (W - sum(widths)) // 2
    for (txt, col), w in zip(parts, widths):
        if txt:
            draw.text((x, y), txt, font=font, fill=col)
            x += w


def save(img, name):
    out = os.path.join(OUT_DIR, f"{name}.png")
    img.save(out, "PNG")
    print(f"[{LANG}] Card -> {out} ({os.path.getsize(out)/1024:.1f} KB)", flush=True)


def card_01_intro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, 88, 96, 92)

    badge = (
        "WCS Data Story #2  ·  Full WSDC Registry"
        if LANG == "en"
        else "WCS Data Story #2  ·  Gesamte WSDC-Registry"
    )
    draw_pill(d, 204, 121, badge)

    f_t = fnt("InterDisplay-ExtraBold.otf", 54 if LANG == "en" else 52)
    if LANG == "en":
        d.text((88, 232), "Novice Hell:", font=f_t, fill=TEXT_MAIN)
        d.text((88, 298), "How Long Does Novice Really Take?", font=f_t, fill=TEAL)
        sub = "28,476 registered dancers  ·  202,931 scoring finals  ·  12-event EU prelim sample"
        chips = ["Rule of thirds", "Leader vs. Follower", "2015–2019 class", "Frequency effect"]
        host_note = "with Rolf  ·  sugarpush.dance/insights/novice-division"
    else:
        d.text((88, 232), "Novice Hell:", font=f_t, fill=TEXT_MAIN)
        d.text((88, 298), "Wie lange dauert Novice wirklich?", font=f_t, fill=TEAL)
        sub = "28.476 registrierte Tänzer  ·  202.931 Finals  ·  12-Event-Vorrunden-Stichprobe"
        chips = ["Drittel-Regel", "Leader vs. Follower", "Jahrgang 2015–2019", "Frequenz-Effekt"]
        host_note = "mit Rolf  ·  sugarpush.dance/de/insights/novice-division"

    d.text((88, 386), sub, font=F_SUB, fill=TEXT_SOFT)

    cx = 88
    for c in chips:
        pw, _ = draw_pill(d, cx, 466, c, SLATE_BORDER, SLATE_CARD, (226, 232, 240), font=fnt("Inter-SemiBold.otf", 17))
        cx += pw + 14

    d.text((88, 608), host_note, font=F_SMALL, fill=TEAL)
    save(img, "01_intro")


def card_08_outro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 46, 94, 92)

    f_out = fnt("InterDisplay-ExtraBold.otf", 62)
    if LANG == "en":
        draw_centered_accent_line(d, 224, "Every floor ", "matters", ".", f_out)
        sub = "You're not stuck — you're just in the biggest room in West Coast Swing."
        pill_txt = "sugarpush.dance/insights/novice-division"
        foot = "Free · Ad-free · Zero names · No cookies  ·  DE · EN · FR · PL"
    else:
        draw_centered_accent_line(d, 224, "Jede Tanzfläche ", "zählt", ".", f_out)
        sub = "Du steckst nicht fest — du bist einfach in der größten Division der Welt."
        pill_txt = "sugarpush.dance/de/insights/novice-division"
        foot = "Kostenlos · Werbefrei · Null Namen · Ohne Cookies  ·  DE · EN · FR · PL"

    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 330), sub, font=F_SUB, fill=TEXT_SOFT)

    pb = d.textbbox((0, 0), pill_txt, font=F_CTA)
    pw = pb[2] - pb[0] + 68
    ph = 64
    px = (W - pw) // 2
    py = 426
    d.rounded_rectangle((px, py, px + pw, py + ph), radius=ph // 2, fill=(16, 46, 52), outline=TEAL, width=2)
    ty = py + (ph - (pb[3] - pb[1])) // 2 - pb[1]
    d.text((px + 34, ty), pill_txt, font=F_CTA, fill=TEAL)

    cb = d.textbbox((0, 0), foot, font=F_SMALL)
    d.text(((W - (cb[2] - cb[0])) // 2, 608), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "08_outro")


def card_09_endscreen():
    """Calm 5.5s endscreen with right zone (x >= 900, y >= 210) clear for YouTube Subscribe button."""
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 84, 78, 64)
    draw_pill(d, 166, 94, "WCS Data Stories")

    if LANG == "en":
        f_h = fnt("InterDisplay-ExtraBold.otf", 44)
        d.text((84, 186), "How many prelims did", font=f_h, fill=TEXT_MAIN)
        d.text((84, 242), "your first point take?", font=f_h, fill=TEAL)
        sub = (
            "Share your story in the comments below —\n"
            "or explore every chart live anytime."
        )
        pills = ["Rule of thirds", "Open methodology", "More Data Stories"]
        cta_url = "sugarpush.dance/insights/novice-division"
        foot = "Built calmly with the WCS community  ·  More Data Stories coming soon (@sugarpushdance)"
    else:
        f_h = fnt("InterDisplay-ExtraBold.otf", 42)
        d.text((84, 186), "Wie viele Prelims bis zu", font=f_h, fill=TEXT_MAIN)
        d.text((84, 240), "deinem ersten Punkt?", font=f_h, fill=TEAL)
        sub = (
            "Erzähl deine Geschichte gerne in den Kommentaren —\n"
            "oder entdecke alle Diagramme jederzeit live."
        )
        pills = ["Drittel-Regel", "Offene Methodik", "Weitere Data Stories"]
        cta_url = "sugarpush.dance/de/insights/novice-division"
        foot = "Ruhig gebaut mit der WCS-Community  ·  Weitere Data Stories folgen (@sugarpushdance)"

    d.multiline_text((84, 326), sub, font=fnt("Inter-Regular.otf", 23), fill=TEXT_SOFT, spacing=12)

    px = 84
    for ptxt in pills:
        pw, _ = draw_pill(
            d, px, 434, ptxt,
            border_col=SLATE_BORDER, bg_col=SLATE_CARD, text_col=TEXT_MAIN,
            font=fnt("Inter-SemiBold.otf", 18),
        )
        px += pw + 14

    draw_pill(
        d, 84, 514, cta_url,
        border_col=TEAL, bg_col=(16, 46, 52), text_col=TEAL,
        font=fnt("InterDisplay-Bold.otf", 21),
    )

    d.text((84, 624), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "09_community_endscreen")


def card_youtube_thumbnail():
    """Dedicated mobile-legible 1280x720 YouTube thumbnail (< 2 MB).

    - High contrast, official Sugar Push logo
    - Massive 4-word hook readable at 168x94 mobile size
    - Real-data custom Rule of Thirds card (honest 0-100% scale)
    - Bottom-right corner (x > 1050, y > 600) strictly free for YouTube duration badge
    """
    img = make_bg(thumb=True)
    d = ImageDraw.Draw(img)

    d.rounded_rectangle((18, 18, W - 18, H - 18), radius=24, outline=(40, 68, 92), width=2)

    # Left column: Logo + pill + huge 2-line hook
    draw_official_logo(img, d, 58, 62, 74)
    draw_pill(
        d, 150, 81, "WCS Data Story #2",
        border_col=TEAL, bg_col=(14, 42, 50), text_col=TEAL, font=fnt("Inter-Bold.otf", 16),
    )

    if LANG == "en":
        big_top = "Novice Hell?"
        big_bot = "16 Months."
        sub_stats = "28,476 dancers · 5 finals"
        panel_title = "Rule of thirds · Novice to Intermediate"
        thirds = [
            ("Under 1 year", 32.2, "32.2%", EMERALD, (16, 78, 56), None),
            ("1–2 years", 33.6, "33.6%", TEAL, (18, 92, 86), "largest group"),
            ("Over 2 years", 34.1, "34.1%", AMBER, (112, 72, 18), "~1 in 5 over 3 yrs"),
        ]
        bottom_callout = "Leader vs. Follower: 16 vs. 16 mo"
    else:
        big_top = "Novice Hell?"
        big_bot = "16 Monate."
        sub_stats = "28.476 Tänzer · 5 Finals"
        panel_title = "Drittel-Regel · Novice nach Intermediate"
        thirds = [
            ("Unter 1 Jahr", 32.2, "32,2 %", EMERALD, (16, 78, 56), None),
            ("1–2 Jahre", 33.6, "33,6 %", TEAL, (18, 92, 86), "größte Gruppe"),
            ("Über 2 Jahre", 34.1, "34,1 %", AMBER, (112, 72, 18), "~jeder 5. > 3 J."),
        ]
        bottom_callout = "Leader vs. Follower: 16 vs. 16 Mon."

    d.text((56, 198), big_top, font=fnt("InterDisplay-ExtraBold.otf", 80), fill=TEAL)
    d.text((56, 294), big_bot, font=fnt("InterDisplay-ExtraBold.otf", 90), fill=TEXT_MAIN)

    d.rounded_rectangle((58, 418, 224, 428), radius=5, fill=AMBER)

    draw_pill(
        d, 58, 466, sub_stats,
        border_col=SKY, bg_col=(16, 34, 54), text_col=(224, 242, 254),
        font=fnt("Inter-Bold.otf", 20), pad_x=20, pad_y=12,
    )

    thumb_url = "sugarpush.dance/insights" if LANG == "en" else "sugarpush.dance/de/insights"
    d.text((58, 622), thumb_url, font=fnt("Inter-SemiBold.otf", 22), fill=TEXT_MUTED)

    # Right data card (kept strictly above y=600 so bottom-right duration badge stays clear)
    px0, py0, px1, py1 = 664, 68, 1224, 576
    d.rounded_rectangle((px0, py0, px1, py1), radius=26, fill=SLATE_CARD_HI, outline=(52, 78, 110), width=3)

    d.text((px0 + 34, py0 + 30), panel_title, font=fnt("Inter-SemiBold.otf", 17), fill=TEXT_SOFT)

    bar_x0 = px0 + 34
    bar_x1 = px1 - 34
    bar_w = bar_x1 - bar_x0

    row_y = py0 + 96
    for label, pct, pct_txt, col, bg_bar, note in thirds:
        # Label + optional note on left, percentage on right
        d.text((bar_x0, row_y), label, font=fnt("Inter-Bold.otf", 21), fill=TEXT_MAIN)
        if note:
            lb = d.textbbox((0, 0), label, font=fnt("Inter-Bold.otf", 21))
            d.text((bar_x0 + (lb[2] - lb[0]) + 10, row_y + 4), f"· {note}", font=fnt("Inter-Medium.otf", 15), fill=col)

        pb = d.textbbox((0, 0), pct_txt, font=fnt("InterDisplay-ExtraBold.otf", 25))
        d.text((bar_x1 - (pb[2] - pb[0]), row_y - 3), pct_txt, font=fnt("InterDisplay-ExtraBold.otf", 25), fill=col)

        # Honest 0-100% bar track with subtle 25/50/75% ticks
        ty0 = row_y + 38
        ty1 = ty0 + 26
        d.rounded_rectangle((bar_x0, ty0, bar_x1, ty1), radius=13, fill=(14, 22, 38), outline=(40, 56, 82), width=1)
        for frac in (0.25, 0.50, 0.75):
            gx = bar_x0 + int(bar_w * frac)
            d.line((gx, ty0 + 2, gx, ty1 - 2), fill=(52, 70, 98), width=1)
        fill_w = max(26, int((pct / 100.0) * bar_w))
        d.rounded_rectangle((bar_x0, ty0, bar_x0 + fill_w, ty1), radius=13, fill=col, outline=bg_bar, width=1)
        row_y += 102

    # Subtle 0-100% axis footer
    axis_y = py0 + 384
    for lbl, frac in [("0%", 0.0), ("50%", 0.5), ("100%", 1.0)]:
        tb = d.textbbox((0, 0), lbl, font=fnt("Inter-Medium.otf", 13))
        tw = tb[2] - tb[0]
        ax = bar_x0 + int((bar_w - tw) * frac)
        d.text((ax, axis_y), lbl, font=fnt("Inter-Medium.otf", 13), fill=TEXT_MUTED)

    # Bottom callout strip inside card
    cy0 = py0 + 422
    cy1 = py1 - 28
    d.rounded_rectangle((px0 + 34, cy0, px1 - 34, cy1), radius=16, fill=(15, 38, 46), outline=TEAL, width=2)
    cb = d.textbbox((0, 0), bottom_callout, font=fnt("Inter-Bold.otf", 20))
    cx = (px0 + px1 - (cb[2] - cb[0])) // 2
    cy = cy0 + ((cy1 - cy0) - (cb[3] - cb[1])) // 2 - cb[1]
    d.text((cx, cy), bottom_callout, font=fnt("Inter-Bold.otf", 20), fill=TEAL)

    save(img, "youtube_thumbnail")


if __name__ == "__main__":
    card_01_intro()
    card_08_outro()
    card_09_endscreen()
    card_youtube_thumbnail()
