"""Render 1280x720 editorial & framed live-capture slides for Making of Sugar Push Ep. 3.

Uses real live screenshots captured by capture_live.py for every app segment so the
visuals always match the spoken narration 1:1 (Bild-Ton-Synchronitaets-Invariante).
"""
import os, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep3")
CAP_DIR = os.path.join(BASE, "captures")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"slides-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_DIR = "/usr/share/fonts/opentype/inter"


def fnt(name, size):
    path = os.path.join(FONT_DIR, name)
    return ImageFont.truetype(path, size)


F_BADGE = fnt("Inter-Bold.otf", 16)
F_TITLE = fnt("InterDisplay-ExtraBold.otf", 54)
F_SUB = fnt("Inter-Regular.otf", 24)
F_HEAD = fnt("InterDisplay-Bold.otf", 26)
F_KPI = fnt("InterDisplay-ExtraBold.otf", 44)
F_KPI_LBL = fnt("Inter-SemiBold.otf", 18)
F_CARD_T = fnt("InterDisplay-Bold.otf", 24)
F_CARD_B = fnt("Inter-Regular.otf", 19)
F_URL = fnt("Inter-SemiBold.otf", 15)
F_SMALL = fnt("Inter-Medium.otf", 16)

BG_DARK = (11, 17, 32)
TEAL = (45, 212, 191)
TEAL_DIM = (20, 184, 166)
PINK = (244, 63, 94)
SLATE_CARD = (20, 29, 49)
SLATE_BORDER = (45, 62, 92)
TEXT_MAIN = (248, 250, 252)
TEXT_MUTED = (148, 163, 184)


def make_bg(accent=TEAL):
    img = Image.new("RGB", (W, H), BG_DARK)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((-180, -240, 740, 480), fill=(accent[0], accent[1], accent[2], 38))
    gd.ellipse((740, 320, 1480, 960), fill=(56, 189, 248, 26))
    glow = glow.filter(ImageFilter.GaussianBlur(110))
    return Image.alpha_composite(img.convert("RGBA"), glow).convert("RGB")


def draw_brand_mark(draw, x, y, size, color=TEAL):
    draw.rounded_rectangle((x, y, x + size, y + size), radius=int(size * 0.24), fill=(15, 23, 42), outline=color, width=2)
    pad = size * 0.24
    pts = [
        (x + pad, y + size * 0.62),
        (x + size * 0.44, y + size * 0.62),
        (x + size * 0.56, y + size * 0.36),
        (x + size - pad, y + size * 0.36),
    ]
    draw.line(pts, fill=color, width=max(3, int(size * 0.085)), joint="curve")
    r = max(3, int(size * 0.075))
    draw.ellipse((x + pad - r, y + size * 0.62 - r, x + pad + r, y + size * 0.62 + r), fill=color)
    draw.ellipse((x + size - pad - r, y + size * 0.36 - r, x + size - pad + r, y + size * 0.36 + r), fill=color)


def draw_pill(draw, x, y, text, border_col=TEAL, bg_col=(15, 34, 46), text_col=TEAL, font=F_BADGE):
    bb = draw.textbbox((0, 0), text, font=font)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    pw, ph = tw + 28, th + 16
    draw.rounded_rectangle((x, y, x + pw, y + ph), radius=ph // 2, fill=bg_col, outline=border_col, width=2)
    draw.text((x + 14, y + 7 - bb[1]), text, font=font, fill=text_col)
    return pw, ph


def save_slide(img, name):
    out = os.path.join(OUT_DIR, f"{name}.png")
    img.save(out, "PNG")
    print(f"[{LANG}] Slide -> {out}", flush=True)


def slide_01_intro():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    # Subtle outer frame
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_brand_mark(d, 76, 86, 74, TEAL)
    badge = "VIDEOTAGEBUCH · FOLGE 3" if LANG == "de" else "VIDEO DIARY · EPISODE 3"
    draw_pill(d, 172, 102, badge, TEAL, (16, 46, 52), TEAL)

    title = "The Making of\nSugar Push"
    d.text((76, 204), title, font=F_TITLE, fill=TEXT_MAIN, spacing=10)

    sub = (
        "Die letzten 48 Stunden bis zur finalen Version 5.0.0"
        if LANG == "de"
        else "The last 48 hours to final version 5.0.0"
    )
    d.text((76, 368), sub, font=F_SUB, fill=(203, 213, 225))

    # 3 clean stat pills
    stats = (
        [("50", "Commits in 48h"), ("v5.0.0", "Finaler Release-Tag"), ("DE · EN · FR · PL", "4 Sprachen")]
        if LANG == "de"
        else [("50", "Commits in 48h"), ("v5.0.0", "Final Release Tag"), ("DE · EN · FR · PL", "4 Languages")]
    )
    sx = 76
    for val, lbl in stats:
        cw = 250 if val != "DE · EN · FR · PL" else 340
        d.rounded_rectangle((sx, 470, sx + cw, 594), radius=18, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.text((sx + 24, 492), val, font=F_KPI if len(val) < 10 else F_CARD_T, fill=TEAL)
        d.text((sx + 24, 548), lbl, font=F_KPI_LBL, fill=TEXT_MUTED)
        sx += cw + 24

    footer = "sugarpush.dance  ·  wcs-hannover.de  ·  28.12.2026"
    d.text((76, 636), footer, font=F_SMALL, fill=TEXT_MUTED)
    save_slide(img, "01_intro")


def slide_02_origin():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    badge = "WO WIR HERKOMMEN" if LANG == "de" else "WHERE WE CAME FROM"
    draw_pill(d, 72, 64, badge, TEAL, (16, 46, 52), TEAL)
    head = "In 16 Tagen vom Einzel-File zur Plattform" if LANG == "de" else "From one HTML file to a platform in 16 days"
    d.text((72, 128), head, font=fnt("InterDisplay-ExtraBold.otf", 40), fill=TEXT_MAIN)

    # Timeline connector bar
    d.line((180, 360, 1080, 360), fill=(45, 75, 92), width=6)

    nodes = (
        [
            ("13.12.2026", "Start", "1× index.html\nHannover\n~185 Termine", (148, 163, 184)),
            ("20.–26.12.", "Wachstum", "Vite · Preact · TS\nCloudflare D1\nsugarpush.dance", (56, 189, 248)),
            ("28.12.2026", "v5.0.0", "1.238 aktiv\n4 Sprachen\n0 € Free Tier", TEAL),
        ]
        if LANG == "de"
        else [
            ("Dec 13, 2026", "Start", "1× index.html\nHannover\n~185 listings", (148, 163, 184)),
            ("Dec 20–26", "Growth", "Vite · Preact · TS\nCloudflare D1\nsugarpush.dance", (56, 189, 248)),
            ("Dec 28, 2026", "v5.0.0", "1,238 active\n4 languages\n$0 free tier", TEAL),
        ]
    )
    xs = [72, 464, 856]
    for (date, title, body, col), x in zip(nodes, xs):
        d.rounded_rectangle((x, 224, x + 352, 540), radius=22, fill=SLATE_CARD, outline=col, width=3)
        d.text((x + 28, 256), date, font=F_SMALL, fill=col)
        d.text((x + 28, 290), title, font=F_KPI, fill=TEXT_MAIN)
        d.line((x + 28, 356, x + 324, 356), fill=(45, 62, 92), width=2)
        d.multiline_text((x + 28, 382), body, font=fnt("Inter-SemiBold.otf", 24), fill=(226, 232, 240), spacing=12)

    foot = (
        "758 Events + 480 Kurse  ·  Ohne Account-Zwang  ·  Werbefrei"
        if LANG == "de"
        else "758 Events + 480 Classes  ·  No accounts  ·  Ad-free"
    )
    d.text((72, 608), foot, font=F_SUB, fill=TEXT_MUTED)
    save_slide(img, "02_origin")


def framed_capture(seg_id, cap_file, badge, title, url_label, accent=TEAL):
    img = make_bg(accent)
    d = ImageDraw.Draw(img)

    # Top editorial bar
    pw, _ = draw_pill(d, 48, 22, badge, accent, (16, 36, 46) if accent == TEAL else (54, 18, 30), accent, font=fnt("Inter-Bold.otf", 14))
    d.text((48 + pw + 18, 24), title, font=F_HEAD, fill=TEXT_MAIN)

    # URL pill on the right
    ub = d.textbbox((0, 0), url_label, font=F_URL)
    uw = ub[2] - ub[0] + 28
    ux = W - 48 - uw
    d.rounded_rectangle((ux, 24, ux + uw, 56), radius=16, fill=(18, 27, 44), outline=SLATE_BORDER, width=1)
    d.text((ux + 14, 31 - ub[1]), url_label, font=F_URL, fill=TEXT_MUTED)

    # Live screenshot in rounded frame
    fw, fh = 1184, 606
    fx, fy = (W - fw) // 2, 82

    # Soft shadow
    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((fx - 2, fy + 6, fx + fw + 2, fy + fh + 10), radius=18, fill=(0, 0, 0, 150))
    shadow = shadow.filter(ImageFilter.GaussianBlur(14))
    img = Image.alpha_composite(img.convert("RGBA"), shadow).convert("RGB")
    d = ImageDraw.Draw(img)

    cap_path = os.path.join(CAP_DIR, cap_file)
    shot = Image.open(cap_path).convert("RGB")
    # Preserve aspect ratio nicely with cover/fit into (fw, fh)
    scale = max(fw / shot.width, fh / shot.height)
    nw, nh = int(shot.width * scale), int(shot.height * scale)
    shot = shot.resize((nw, nh), Image.LANCZOS)
    cx = (nw - fw) // 2
    shot = shot.crop((cx, 0, cx + fw, fh))

    mask = Image.new("L", (fw, fh), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, fw, fh), radius=16, fill=255)
    img.paste(shot, (fx, fy), mask)
    d.rounded_rectangle((fx, fy, fx + fw, fy + fh), radius=16, outline=accent, width=2)

    save_slide(img, seg_id)


def slide_07_consolidate_v5():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    badge = "MASCHINENRAUM · v5.0.0" if LANG == "de" else "UNDER THE HOOD · v5.0.0"
    draw_pill(d, 72, 64, badge, TEAL, (16, 46, 52), TEAL)
    head = "Aufgeräumt vor dem finalen Tag" if LANG == "de" else "Tidied up before tagging v5.0.0"
    d.text((72, 128), head, font=fnt("InterDisplay-ExtraBold.otf", 42), fill=TEXT_MAIN)

    cards = (
        [
            ("/planer/ → /events/", "301 in 4 Sprachen", "Doppelte Routen auf die\nkanonische URL gelegt –\nohne Redirect-Ketten."),
            ("No Thin Content", "Verbindliches CI-Gate", "Jede Sitemap-Seite liefert\nechten statischen HTML-\nInhalt direkt im Build."),
            ("Umami + v5.0.0", "Sauberer Abschluss", "Tracking auf allen Seiten\n& FR/PL aktiv, Previews\nbleiben komplett sauber."),
        ]
        if LANG == "de"
        else [
            ("/planner/ → /events/", "301 in 4 languages", "Duplicate routes merged\nto the canonical URL –\nzero redirect chains."),
            ("No Thin Content", "Binding CI gate", "Every sitemap URL ships\nreal static HTML content\ndirectly at build time."),
            ("Umami + v5.0.0", "Clean milestone", "Analytics active on all\npublic & FR/PL pages,\npreviews stay clean."),
        ]
    )
    xs = [72, 464, 856]
    for (k, t, b), x in zip(cards, xs):
        d.rounded_rectangle((x, 232, x + 352, 540), radius=22, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.rounded_rectangle((x + 28, 260, x + 104, 266), radius=3, fill=TEAL)
        d.text((x + 28, 286), k, font=fnt("InterDisplay-ExtraBold.otf", 27), fill=TEAL)
        d.text((x + 28, 342), t, font=fnt("InterDisplay-Bold.otf", 22), fill=TEXT_MAIN)
        d.multiline_text((x + 28, 396), b, font=fnt("Inter-Regular.otf", 19), fill=TEXT_MUTED, spacing=10)

    foot = (
        "Plus 3-Stufen-Plan für das 20.000-Dateien-Limit bei Cloudflare Pages"
        if LANG == "de"
        else "Plus a 3-stage scaling plan for the Cloudflare Pages 20,000-file limit"
    )
    d.text((72, 608), foot, font=F_SUB, fill=(203, 213, 225))
    save_slide(img, "07_consolidate_v5")


def slide_07b_copilot_take():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    badge = "EHRLICHE KI-EINSCHÄTZUNG" if LANG == "de" else "HONEST AI CO-PILOT TAKE"
    draw_pill(d, 72, 64, badge, TEAL, (16, 46, 52), TEAL)
    head = "Was cool war, was nicht – und wohin?" if LANG == "de" else "What was cool, what wasn't – and what's next?"
    d.text((72, 128), head, font=fnt("InterDisplay-ExtraBold.otf", 40), fill=TEXT_MAIN)

    AMBER = (251, 191, 36)
    SKY = (56, 189, 248)
    cards = (
        [
            ("Richtig cool", TEAL, "Weniger statt mehr:\n1 Timeline statt 2,\n/events/ statt /planer/\nund echte CI-Gates."),
            ("Nicht so cool", AMBER, "Wieder hohes Tempo:\n50 Commits parallel.\nKleine Feinschliffe\nbleiben für v5.0.1."),
            ("Unsere Richtung", SKY, "Nach v5.0.1 kurz\nPause beim Code:\nTänzer:innen, FR/PL\n& Veranstalter zuerst."),
        ]
        if LANG == "de"
        else [
            ("Really cool", TEAL, "Less instead of more:\n1 timeline instead of 2,\n/events/ over /planner/,\nand real CI gates."),
            ("Not so cool", AMBER, "Intense pace again:\n50 parallel commits.\nSmall polish items\nare queued for v5.0.1."),
            ("Where next", SKY, "After v5.0.1, ease off\nbig code changes:\ndancers, FR/PL & real\norganizers first."),
        ]
    )
    xs = [72, 464, 856]
    for (title, col, body), x in zip(cards, xs):
        d.rounded_rectangle((x, 236, x + 352, 540), radius=22, fill=SLATE_CARD, outline=col, width=3)
        d.text((x + 28, 272), title, font=fnt("InterDisplay-ExtraBold.otf", 28), fill=col)
        d.line((x + 28, 326, x + 324, 326), fill=(45, 62, 92), width=2)
        d.multiline_text((x + 28, 356), body, font=fnt("Inter-Medium.otf", 22), fill=(226, 232, 240), spacing=12)

    foot = (
        "Tagebuch-Reflexion · Antigravity Co-Pilot · 28.12.2026"
        if LANG == "de"
        else "Diary Reflection · Antigravity Co-Pilot · Dec 28, 2026"
    )
    d.text((72, 608), foot, font=F_SMALL, fill=TEXT_MUTED)
    save_slide(img, "07b_copilot_take")


def slide_08_outro():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_brand_mark(d, W // 2 - 42, 136, 84, TEAL)

    t = "Every floor matters."
    tb = d.textbbox((0, 0), t, font=F_TITLE)
    d.text(((W - (tb[2] - tb[0])) // 2, 264), t, font=F_TITLE, fill=TEXT_MAIN)

    sub = (
        "Als Nächstes: kleine Feinschliffe in v5.0.1 – und echte Tänzer:innen."
        if LANG == "de"
        else "Next up: small polish in v5.0.1 – and real dancers."
    )
    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 356), sub, font=F_SUB, fill=(203, 213, 225))

    pill_txt = "sugarpush.dance  ·  wcs-hannover.de"
    pb = d.textbbox((0, 0), pill_txt, font=F_HEAD)
    pw = pb[2] - pb[0] + 56
    px = (W - pw) // 2
    d.rounded_rectangle((px, 444, px + pw, 508), radius=32, fill=(16, 46, 52), outline=TEAL, width=2)
    d.text((px + 28, 458 - pb[1]), pill_txt, font=F_HEAD, fill=TEAL)

    c = "Making of Sugar Push · Episode 3 · 28.12.2026"
    cb = d.textbbox((0, 0), c, font=F_SMALL)
    d.text(((W - (cb[2] - cb[0])) // 2, 620), c, font=F_SMALL, fill=TEXT_MUTED)
    save_slide(img, "08_outro")


def main():
    slide_01_intro()
    slide_02_origin()
    if LANG == "de":
        framed_capture("03_timeline_v3", "03_timeline_v3_de.png", "LIVE APP", "Timeline V3 & Tourline", "sugarpush.dance/de/events/", TEAL)
        framed_capture("04_pros_travelline", "04_pros_travelline_de.png", "LIVE APP", "Pro-Profile & Travel Line", "sugarpush.dance/de/pros/", TEAL)
        framed_capture("05_hannover_hero", "05_hannover_hero_de.png", "LIVE APP", "WCS Hannover: Next Up & Highlights", "wcs-hannover.de", PINK)
        framed_capture("06_sugarpush_hero", "06_sugarpush_hero_en.png", "LIVE APP", "Sugar Push: Nähe-CTAs & Kontinente", "sugarpush.dance/", TEAL)
    else:
        framed_capture("03_timeline_v3", "03_timeline_v3_en.png", "LIVE APP", "Timeline V3 & Tourline", "sugarpush.dance/events/", TEAL)
        framed_capture("04_pros_travelline", "04_pros_travelline_en.png", "LIVE APP", "Pro Profiles & Travel Line", "sugarpush.dance/pros/", TEAL)
        framed_capture("05_hannover_hero", "05_hannover_hero_en.png", "LIVE APP", "WCS Hannover: Next Up & Highlights", "wcs-hannover.de/en/", PINK)
        framed_capture("06_sugarpush_hero", "06_sugarpush_hero_en.png", "LIVE APP", "Sugar Push: Near-Me & Continents", "sugarpush.dance/", TEAL)
    slide_07_consolidate_v5()
    slide_07b_copilot_take()
    slide_08_outro()


if __name__ == "__main__":
    main()
