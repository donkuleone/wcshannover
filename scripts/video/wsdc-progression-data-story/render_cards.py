"""Render crisp 1280x720 editorial cards (intro, outro, 5.5s community endscreen)
plus the dedicated mobile-legible YouTube thumbnail PNG for WCS Data Story #1.

Strictly uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png)
and Nordic Teal & Slate brand palette.
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/wsdc-progression-data-story")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"cards-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_DIR = "/usr/share/fonts/opentype/inter"
SUGARPUSH_LOGO = os.path.join("public", "brands", "sugarpush", "logo-512.png")


def fnt(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


F_BADGE = fnt("Inter-Bold.otf", 15)
F_SUB = fnt("Inter-Regular.otf", 23)
F_CTA = fnt("InterDisplay-Bold.otf", 25)
F_SMALL = fnt("Inter-Medium.otf", 16)

BG_DARK = (11, 17, 32)
TEAL = (45, 212, 191)
TEAL_MID = (20, 184, 166)
SKY = (56, 189, 248)
INDIGO = (129, 140, 248)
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
        gd.ellipse((620, -120, 1380, 560), fill=(56, 189, 248, 44))
        gd.ellipse((500, 340, 1100, 860), fill=(245, 158, 11, 24))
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


def draw_pill(draw, x, y, text, border_col=TEAL, bg_col=(15, 38, 46), text_col=TEAL, font=F_BADGE, pad_x=15, pad_y=9):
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

    badge = "WCS DATA STORY #1  ·  WSDC POINTS REGISTRY"
    draw_pill(d, 204, 121, badge)

    f_t = fnt("InterDisplay-ExtraBold.otf", 54 if LANG == "en" else 52)
    if LANG == "en":
        d.text((88, 232), "How Long Do WCS Pros Take", font=f_t, fill=TEXT_MAIN)
        d.text((88, 298), "to Reach All-Star?", font=f_t, fill=TEAL)
        sub = "217 international touring Pros  ·  13,508 scoring finals  ·  308 WSDC events"
        chips = ["Milestones & Medians", "Step by Step", "Covid-19 Dip", "Roles & Rules"]
    else:
        d.text((88, 232), "Wie lange brauchen WCS-Pros", font=f_t, fill=TEXT_MAIN)
        d.text((88, 298), "bis All-Star?", font=f_t, fill=TEAL)
        sub = "217 internationale Pros  ·  13.508 punktende Finals  ·  308 WSDC-Events"
        chips = ["Meilensteine & Median", "Stufe für Stufe", "Corona-Knick", "Rollen & Regeln"]

    d.text((88, 386), sub, font=F_SUB, fill=TEXT_SOFT)

    cx = 88
    for c in chips:
        pw, _ = draw_pill(d, cx, 466, c, SLATE_BORDER, SLATE_CARD, (226, 232, 240), font=fnt("Inter-SemiBold.otf", 17))
        cx += pw + 14

    # Subtle personal host line
    host_note = (
        "with Rolf  ·  sugarpush.dance/insights/wsdc-progression"
        if LANG == "en"
        else "mit Rolf  ·  sugarpush.dance/de/insights/wsdc-progression"
    )
    d.text((88, 608), host_note, font=F_SMALL, fill=TEAL)
    save(img, "01_intro")


def card_07_outro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 46, 94, 92)

    f_out = fnt("InterDisplay-ExtraBold.otf", 62)
    if LANG == "en":
        draw_centered_accent_line(d, 224, "Every floor ", "matters", ".", f_out)
        sub = "Whether you dance for points, for music, or for a Friday night social."
        pill_txt = "sugarpush.dance/insights"
        foot = "Free · Ad-free · No account · No cookies  ·  DE · EN · FR · PL"
    else:
        draw_centered_accent_line(d, 224, "Jede Tanzfläche ", "zählt", ".", f_out)
        sub = "Egal ob für Punkte, für die Musik oder für ein Freitagabend-Social."
        pill_txt = "sugarpush.dance/de/insights"
        foot = "Kostenlos · Werbefrei · Ohne Account · Ohne Cookies  ·  DE · EN · FR · PL"

    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 330), sub, font=F_SUB, fill=TEXT_SOFT)

    pb = d.textbbox((0, 0), pill_txt, font=F_CTA)
    pw = pb[2] - pb[0] + 72
    ph = 64
    px = (W - pw) // 2
    py = 426
    d.rounded_rectangle((px, py, px + pw, py + ph), radius=ph // 2, fill=(16, 46, 52), outline=TEAL, width=2)
    ty = py + (ph - (pb[3] - pb[1])) // 2 - pb[1]
    d.text((px + 36, ty), pill_txt, font=F_CTA, fill=TEAL)

    cb = d.textbbox((0, 0), foot, font=F_SMALL)
    d.text(((W - (cb[2] - cb[0])) // 2, 608), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "07_outro")


def card_08_endscreen():
    """Calm 5.5s endscreen with right zone (x >= 900, y >= 210) clear for YouTube Subscribe button."""
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 84, 78, 64)
    draw_pill(d, 166, 94, "WCS DATA STORIES")

    if LANG == "en":
        f_h = fnt("InterDisplay-ExtraBold.otf", 44)
        d.text((84, 186), "Curious about another", font=f_h, fill=TEXT_MAIN)
        d.text((84, 242), "WCS data question?", font=f_h, fill=TEAL)
        sub = (
            "Drop your question in the comments below —\n"
            "or explore every interactive chart anytime."
        )
        pills = ["Explore the charts", "Browse 200+ Pros", "Suggest a data story"]
        cta_url = "sugarpush.dance/insights"
        foot = "Built calmly with the WCS community  ·  More Data Stories coming soon (@sugarpushdance)"
    else:
        f_h = fnt("InterDisplay-ExtraBold.otf", 42)
        d.text((84, 186), "Neugierig auf die nächste", font=f_h, fill=TEXT_MAIN)
        d.text((84, 240), "WCS-Datenfrage?", font=f_h, fill=TEAL)
        sub = (
            "Schreib deine Frage gerne in die Kommentare —\n"
            "oder entdecke alle interaktiven Diagramme direkt."
        )
        pills = ["Diagramme erkunden", "200+ Pros ansehen", "Idee vorschlagen"]
        cta_url = "sugarpush.dance/de/insights"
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
        font=fnt("InterDisplay-Bold.otf", 22),
    )

    d.text((84, 624), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "08_community_endscreen")


def card_youtube_thumbnail():
    """Dedicated mobile-legible 1280x720 YouTube thumbnail (< 2 MB).

    - High contrast, official Sugar Push logo
    - Massive 4-word hook readable at 168x94 mobile size
    - Real-data custom chart panel (division IQR range bars + Covid-dip mini spark)
    - Bottom-right corner (x > 1050, y > 600) strictly free for YouTube duration badge
    """
    img = make_bg(thumb=True)
    d = ImageDraw.Draw(img)

    # Subtle outer frame
    d.rounded_rectangle((18, 18, W - 18, H - 18), radius=24, outline=(40, 68, 92), width=2)

    # Left column: Logo + pill + huge 2-line hook
    draw_official_logo(img, d, 58, 62, 74)
    draw_pill(d, 150, 81, "WCS DATA STORY #1", border_col=TEAL, bg_col=(14, 42, 50), text_col=TEAL, font=fnt("Inter-Bold.otf", 16))

    if LANG == "en":
        big_top = "4.4 YEARS"
        big_bot = "TO ALL-STAR?"
        sub_stats = "217 PROS  ·  13,508 FINALS"
        panel_title = "MEDIAN FROM FIRST WSDC POINT"
        covid_label = "COVID DIP"
        peak_label = "2025 PEAK"
        unit = "y"
    else:
        big_top = "4,4 JAHRE"
        big_bot = "BIS ALL-STAR?"
        sub_stats = "217 PROS  ·  13.508 FINALS"
        panel_title = "MEDIAN AB ERSTEM WSDC-PUNKT"
        covid_label = "CORONA-KNICK"
        peak_label = "2025 REKORD"
        unit = "J."

    d.text((54, 198), big_top, font=fnt("InterDisplay-ExtraBold.otf", 104), fill=TEAL)
    d.text((56, 318), big_bot, font=fnt("InterDisplay-ExtraBold.otf", 72), fill=TEXT_MAIN)

    # Crisp accent bar
    d.rounded_rectangle((58, 428, 224, 438), radius=5, fill=AMBER)

    draw_pill(
        d, 58, 474, sub_stats,
        border_col=(56, 189, 248), bg_col=(16, 34, 54), text_col=(224, 242, 254),
        font=fnt("Inter-Bold.otf", 20), pad_x=20, pad_y=12,
    )

    d.text((58, 622), "sugarpush.dance/insights", font=fnt("Inter-SemiBold.otf", 22), fill=TEXT_MUTED)

    # Right column: Crisp real-data card (kept well above y=600 so bottom-right duration badge stays clear)
    px0, py0, px1, py1 = 668, 72, 1222, 578
    d.rounded_rectangle((px0, py0, px1, py1), radius=26, fill=SLATE_CARD_HI, outline=(52, 78, 110), width=3)

    d.text((px0 + 30, py0 + 28), panel_title, font=fnt("Inter-Bold.otf", 14), fill=TEXT_MUTED)

    # 4 exact division IQR bars (0..12 yrs scale)
    bars = [
        ("INT", 0.7, 1.0, 1.5, INDIGO, (64, 72, 148)),
        ("ADV", 1.7, 2.3, 3.8, SKY, (28, 92, 134)),
        ("ALS", 3.1, 4.4, 5.8, TEAL, (18, 96, 92)),
        ("CHMP", 5.0, 7.3, 10.3, AMBER, (124, 82, 22)),
    ]
    chart_x0 = px0 + 114
    chart_x1 = px1 - 92
    chart_w = chart_x1 - chart_x0

    # Grid lines
    for yr in (0, 3, 6, 9, 12):
        gx = chart_x0 + int((yr / 12.0) * chart_w)
        d.line((gx, py0 + 68, gx, py0 + 286), fill=(36, 52, 78), width=2)
        d.text((gx - 10, py0 + 294), f"{yr}{unit}", font=fnt("Inter-SemiBold.otf", 13), fill=TEXT_MUTED)

    row_y = py0 + 96
    for code, q25, med, q75, col, bg_bar in bars:
        is_als = code == "ALS"
        d.text((px0 + 30, row_y - 12), code, font=fnt("InterDisplay-ExtraBold.otf", 22 if is_als else 19), fill=TEAL if is_als else TEXT_MAIN)
        bx0 = chart_x0 + int((q25 / 12.0) * chart_w)
        bx1 = chart_x0 + int((q75 / 12.0) * chart_w)
        mx = chart_x0 + int((med / 12.0) * chart_w)
        bh = 26 if is_als else 20
        d.rounded_rectangle((bx0, row_y - bh // 2, bx1, row_y + bh // 2), radius=bh // 2, fill=bg_bar, outline=col, width=2)
        r = 12 if is_als else 9
        d.ellipse((mx - r, row_y - r, mx + r, row_y + r), fill=col, outline=BG_DARK, width=3)
        med_str = f"{med:.1f}".replace(".", "," if LANG == "de" else ".") + f" {unit}"
        d.text((px1 - 80, row_y - 12), med_str, font=fnt("InterDisplay-ExtraBold.otf", 20 if is_als else 17), fill=col)
        row_y += 56

    # Divider
    d.line((px0 + 28, py0 + 332, px1 - 28, py0 + 332), fill=(44, 62, 90), width=2)

    # Bottom mini bar chart: 2018..2025 annual finals showing Covid Dip -> Comeback Peak
    yearly = [
        ("18", 688, False),
        ("19", 829, False),
        ("20", 189, True),
        ("21", 106, True),
        ("22", 657, False),
        ("23", 1040, False),
        ("24", 1219, False),
        ("25", 1415, False),
    ]
    my_base = py1 - 36
    my_max_h = 92
    bw = 38
    gap = 20
    sx = px0 + 55
    for yr, val, is_cov in yearly:
        h = max(8, int((val / 1450.0) * my_max_h))
        col = AMBER if is_cov else (TEAL if yr == "25" else (45, 138, 136))
        d.rounded_rectangle((sx, my_base - h, sx + bw, my_base), radius=6, fill=col)
        d.text((sx + 9, my_base + 7), yr, font=fnt("Inter-Bold.otf", 13), fill=AMBER if is_cov else TEXT_MUTED)
        sx += bw + gap

    # Highlight badges inside mini chart (comfortably spaced)
    d.text((px0 + 55, py0 + 350), f"{covid_label}: −87%", font=fnt("Inter-ExtraBold.otf", 16), fill=AMBER)
    peak_txt = f"{peak_label}: 1,415" if LANG == "en" else f"{peak_label}: 1.415"
    pb_peak = d.textbbox((0, 0), peak_txt, font=fnt("Inter-ExtraBold.otf", 16))
    d.text((px1 - 55 - (pb_peak[2] - pb_peak[0]), py0 + 350), peak_txt, font=fnt("Inter-ExtraBold.otf", 16), fill=TEAL)

    save(img, "youtube_thumbnail")


if __name__ == "__main__":
    card_01_intro()
    card_07_outro()
    card_08_endscreen()
    card_youtube_thumbnail()
