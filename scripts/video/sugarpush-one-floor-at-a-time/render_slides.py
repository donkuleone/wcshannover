"""Render 1280x720 calm editorial & framed live-capture slides for 'One Floor at a Time'.

Uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png) and 1:1 matched
live captures so every spoken line corresponds directly to what is on screen.
"""
import os, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/sugarpush-one-floor-at-a-time")
CAP_DIR = os.path.join(BASE, "captures")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"slides-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_DIR = "/usr/share/fonts/opentype/inter"
SUGARPUSH_LOGO = os.path.join("public", "brands", "sugarpush", "logo-512.png")


def fnt(name, size):
    return ImageFont.truetype(os.path.join(FONT_DIR, name), size)


F_BADGE = fnt("Inter-Bold.otf", 15)
F_TITLE = fnt("InterDisplay-ExtraBold.otf", 56)
F_SUB = fnt("Inter-Regular.otf", 24)
F_HEAD = fnt("InterDisplay-Bold.otf", 25)
F_URL = fnt("Inter-SemiBold.otf", 15)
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
    gd.ellipse((-220, -240, 720, 500), fill=(45, 212, 191, 40))
    gd.ellipse((740, 300, 1520, 980), fill=(56, 189, 248, 28))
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
    pw, ph = tw + 28, th + 16
    draw.rounded_rectangle((x, y, x + pw, y + ph), radius=ph // 2, fill=bg_col, outline=border_col, width=2)
    draw.text((x + 14, y + 7 - bb[1]), text, font=font, fill=text_col)
    return pw, ph


def save(img, name):
    out = os.path.join(OUT_DIR, f"{name}.png")
    img.save(out, "PNG")
    print(f"[{LANG}] Slide -> {out}", flush=True)


def slide_01_intro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, 84, 110, 92)
    badge = "SUGAR PUSH · KURZFILM" if LANG == "de" else "SUGAR PUSH · SHORT FILM"
    draw_pill(d, 200, 134, badge)

    t = "One Floor\nat a Time."
    d.text((84, 248), t, font=fnt("InterDisplay-ExtraBold.otf", 68), fill=TEXT_MAIN, spacing=8)

    sub = (
        "Wie du deine nächste Tanzfläche findest – ruhig, klar und ohne Lärm."
        if LANG == "de"
        else "How you find your next dance floor – calm, clear, and without the noise."
    )
    d.text((84, 444), sub, font=F_SUB, fill=(203, 213, 225))

    foot = "sugarpush.dance  ·  Every floor matters."
    d.text((84, 608), foot, font=F_SMALL, fill=TEAL)
    save(img, "01_intro")


def slide_02_noise():
    img = make_bg()
    d = ImageDraw.Draw(img)
    badge = "DIE IDEE" if LANG == "de" else "THE IDEA"
    draw_pill(d, 80, 72, badge)
    head = "Weniger Suchen. Mehr Tanzen." if LANG == "de" else "Less searching. More dancing."
    d.text((80, 140), head, font=fnt("InterDisplay-ExtraBold.otf", 48), fill=TEXT_MAIN)

    left_title = "Früher" if LANG == "de" else "Before"
    left_body = (
        "Fünf Gruppen durchsuchen\nScreenshots im Handy verlieren\nUhrzeiten raten & verpassen"
        if LANG == "de"
        else "Checking five social groups\nScreenshots lost in your phone\nGuessing times & missing out"
    )
    right_title = "Mit Sugar Push" if LANG == "de" else "With Sugar Push"
    right_body = (
        "Ein ruhiger, aktueller Ort\nKein Feed, kein Lärm, keine Werbung\nDirekt bereit für den nächsten Song"
        if LANG == "de"
        else "One calm, up-to-date place\nNo feed, no noise, no ads\nReady for your next song"
    )

    # Left card
    d.rounded_rectangle((80, 256, 616, 536), radius=24, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
    d.text((116, 294), left_title, font=fnt("InterDisplay-Bold.otf", 30), fill=TEXT_MUTED)
    d.line((116, 346, 580, 346), fill=SLATE_BORDER, width=2)
    d.multiline_text((116, 378), left_body, font=fnt("Inter-Regular.otf", 24), fill=(148, 163, 184), spacing=18)

    # Right card
    d.rounded_rectangle((664, 256, 1200, 536), radius=24, fill=(14, 34, 46), outline=TEAL, width=3)
    d.text((700, 294), right_title, font=fnt("InterDisplay-Bold.otf", 30), fill=TEAL)
    d.line((700, 346, 1164, 346), fill=(35, 92, 92), width=2)
    d.multiline_text((700, 378), right_body, font=fnt("Inter-SemiBold.otf", 24), fill=TEXT_MAIN, spacing=18)

    d.text((80, 608), "DE · EN · FR · PL", font=F_SMALL, fill=TEXT_MUTED)
    save(img, "02_noise")


def framed_capture(seg_id, cap_file, badge, title, url_label):
    img = make_bg()
    d = ImageDraw.Draw(img)
    pw, _ = draw_pill(d, 48, 22, badge, font=fnt("Inter-Bold.otf", 14))
    d.text((48 + pw + 18, 24), title, font=F_HEAD, fill=TEXT_MAIN)

    ub = d.textbbox((0, 0), url_label, font=F_URL)
    uw = ub[2] - ub[0] + 28
    ux = W - 48 - uw
    d.rounded_rectangle((ux, 24, ux + uw, 56), radius=16, fill=(18, 27, 44), outline=SLATE_BORDER, width=1)
    d.text((ux + 14, 31 - ub[1]), url_label, font=F_URL, fill=TEXT_MUTED)

    fw, fh = 1184, 606
    fx, fy = (W - fw) // 2, 82

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle((fx - 2, fy + 6, fx + fw + 2, fy + fh + 10), radius=18, fill=(0, 0, 0, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
    d = ImageDraw.Draw(img)

    shot = Image.open(os.path.join(CAP_DIR, cap_file)).convert("RGB")
    scale = max(fw / shot.width, fh / shot.height)
    nw, nh = int(shot.width * scale), int(shot.height * scale)
    shot = shot.resize((nw, nh), Image.LANCZOS)
    cx = (nw - fw) // 2
    shot = shot.crop((cx, 0, cx + fw, fh))

    mask = Image.new("L", (fw, fh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, fw, fh), radius=16, fill=255)
    img.paste(shot, (fx, fy), mask)
    d.rounded_rectangle((fx, fy, fx + fw, fy + fh), radius=16, outline=TEAL, width=2)
    save(img, seg_id)


def slide_07_outro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 48, 128, 96)

    t = "Every floor matters."
    tb = d.textbbox((0, 0), t, font=F_TITLE)
    d.text(((W - (tb[2] - tb[0])) // 2, 266), t, font=F_TITLE, fill=TEXT_MAIN)

    sub = (
        "Kostenlos · Werbefrei · Ohne Account-Zwang"
        if LANG == "de"
        else "Free · Ad-free · No account required"
    )
    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 358), sub, font=F_SUB, fill=(203, 213, 225))

    pill_txt = "sugarpush.dance"
    pb = d.textbbox((0, 0), pill_txt, font=F_HEAD)
    pw = pb[2] - pb[0] + 64
    px = (W - pw) // 2
    d.rounded_rectangle((px, 444, px + pw, 508), radius=32, fill=(16, 46, 52), outline=TEAL, width=2)
    d.text((px + 32, 458 - pb[1]), pill_txt, font=F_HEAD, fill=TEAL)

    c = "DE · EN · FR · PL  ·  One Floor at a Time"
    cb = d.textbbox((0, 0), c, font=F_SMALL)
    d.text(((W - (cb[2] - cb[0])) // 2, 616), c, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "07_outro")


def main():
    slide_01_intro()
    slide_02_noise()
    if LANG == "de":
        framed_capture("03_hero_home", "03_hero_de.png", "STARTSEITE", "Suche, Nähe & vier Sprachen", "sugarpush.dance/de/")
        framed_capture("04_world_map", "04_world_map_de.png", "WELTKARTE", "1.200+ Termine in 35 Ländern", "sugarpush.dance/de/weltkarte/")
        framed_capture("05_events_timeline", "05_events_de.png", "TIMELINE", "Tourline, Preise & Kompakt/Details", "sugarpush.dance/de/events/")
        framed_capture("06_pros_board", "06_pros_de.png", "PRO-RADAR", "Trainer-Profile & Reiseroute", "sugarpush.dance/de/pros/")
    else:
        framed_capture("03_hero_home", "03_hero_en.png", "HOMEPAGE", "Search, Near me & four languages", "sugarpush.dance/")
        framed_capture("04_world_map", "04_world_map_en.png", "WORLD MAP", "1,200+ listings across 35 countries", "sugarpush.dance/world-map/")
        framed_capture("05_events_timeline", "05_events_en.png", "TIMELINE", "Tourline, prices & Compact/Details", "sugarpush.dance/events/")
        framed_capture("06_pros_board", "06_pros_en.png", "PRO RADAR", "Pro profiles & travel route", "sugarpush.dance/pros/")
    slide_07_outro()


if __name__ == "__main__":
    main()
