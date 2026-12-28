"""Render crisp 1280x720 editorial title, holistic-payoff & outro cards for the YouTube Debut Trailer.

Strictly uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png).
Rendered at 1408x792 (1.10x oversample) so ffmpeg can apply a silky subtle zoompan motion.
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
        "Your calm West Coast Swing calendar – from tonight's social to global festivals."
        if LANG == "en"
        else "Dein ruhiger West-Coast-Swing-Kalender – von heute Abend bis weltweit."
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


def card_06_holistic_payoff():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, 84, 88, 76)
    badge = "A HOLISTIC VIEW" if LANG == "en" else "HOLISTISCHER ANSATZ"
    draw_pill(d, 182, 106, badge)

    head = (
        "Not just another calendar."
        if LANG == "en"
        else "Kein gewöhnlicher Kalender."
    )
    d.text((84, 206), head, font=F_TITLE, fill=TEXT_MAIN)

    sub = (
        "A quiet Swiss Army knife for West Coast Swing –\npro-grade depth underneath, simple to use in seconds."
        if LANG == "en"
        else "Ein ruhiges Schweizer Taschenmesser für West Coast Swing –\nProfi-Tiefe unter der Haube, in Sekunden einfach zu bedienen."
    )
    d.multiline_text((84, 298), sub, font=fnt("Inter-Regular.otf", 26), fill=(203, 213, 225), spacing=12)

    # 5 clean pillars across the bottom
    pillars = (
        [
            ("Search & Near Me", "4 languages"),
            ("World Map", "35 countries"),
            ("Tourline", "Prices & overlaps"),
            ("Calendar Sync", "Apple & Google"),
            ("Pro Radar", "Travel Line"),
        ]
        if LANG == "en"
        else [
            ("Suche & Nähe", "4 Sprachen"),
            ("Weltkarte", "35 Länder"),
            ("Tourline", "Preise & Konflikte"),
            ("Kalender-Abo", "Apple & Google"),
            ("Pro-Radar", "Reiseroute"),
        ]
    )
    px = 84
    cw = 210
    for title, desc in pillars:
        d.rounded_rectangle((px, 444, px + cw, 564), radius=18, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.rounded_rectangle((px + 20, 466, px + 68, 471), radius=3, fill=TEAL)
        d.text((px + 20, 486), title, font=fnt("InterDisplay-Bold.otf", 19), fill=TEXT_MAIN)
        d.text((px + 20, 520), desc, font=fnt("Inter-Medium.otf", 16), fill=TEXT_MUTED)
        px += cw + 16

    save(img, "06_holistic_payoff")


def card_07_outro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 50, 122, 100)

    t = "Every floor matters."
    tb = d.textbbox((0, 0), t, font=F_TITLE)
    d.text(((W - (tb[2] - tb[0])) // 2, 260), t, font=F_TITLE, fill=TEXT_MAIN)

    sub = (
        "Free · Ad-free · No account required"
        if LANG == "en"
        else "Kostenlos · Werbefrei · Ohne Account-Zwang"
    )
    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 356), sub, font=F_SUB, fill=(203, 213, 225))

    pill_txt = "sugarpush.dance"
    pb = d.textbbox((0, 0), pill_txt, font=F_CTA)
    pw = pb[2] - pb[0] + 68
    ph = 66
    px = (W - pw) // 2
    py = 444
    d.rounded_rectangle((px, py, px + pw, py + ph), radius=ph // 2, fill=(16, 46, 52), outline=TEAL, width=2)
    ty = py + (ph - (pb[3] - pb[1])) // 2 - pb[1]
    d.text((px + 34, ty), pill_txt, font=F_CTA, fill=TEAL)

    c = "DE · EN · FR · PL  ·  You are West Coast Swing"
    cb = d.textbbox((0, 0), c, font=F_SMALL)
    d.text(((W - (cb[2] - cb[0])) // 2, 616), c, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "07_outro")


def main():
    card_01_intro()
    card_06_holistic_payoff()
    card_07_outro()


if __name__ == "__main__":
    main()
