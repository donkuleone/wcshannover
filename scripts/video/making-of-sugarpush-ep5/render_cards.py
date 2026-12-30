"""Render crisp 1280x720 editorial cards + dedicated mobile-legible YouTube thumbnail PNG
for Making of Sugar Push Episode 5 (DE & EN).

Honors the Design Guardrail Invariant (calm normal case instead of loud ALL CAPS walls)
and strictly uses the official Sugar Push logo (public/brands/sugarpush/logo-512.png).
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep5")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"cards-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

FONT_CANDIDATES = [
    "/usr/share/fonts/opentype/inter",
    "/usr/share/fonts/truetype/inter",
    "/usr/share/fonts/truetype/dejavu",
]
FONT_DIR = next((d for d in FONT_CANDIDATES if os.path.isdir(d)), FONT_CANDIDATES[-1])
SUGARPUSH_LOGO = os.path.join("public", "brands", "sugarpush", "logo-512.png")


def fnt(name, size):
    candidates = [
        os.path.join(FONT_DIR, name),
        os.path.join(FONT_DIR, name.replace("InterDisplay-", "Inter-")),
        os.path.join(FONT_DIR, "Inter-Bold.otf" if "Bold" in name else "Inter-Regular.otf"),
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if "Bold" in name else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


F_BADGE = fnt("Inter-SemiBold.otf", 16)
F_TITLE = fnt("InterDisplay-ExtraBold.otf", 54)
F_SUB = fnt("Inter-Regular.otf", 24)
F_HEAD = fnt("InterDisplay-ExtraBold.otf", 39)
F_KPI_LBL = fnt("Inter-Medium.otf", 17)
F_CTA = fnt("InterDisplay-Bold.otf", 24)
F_SMALL = fnt("Inter-Medium.otf", 16)

BG_DARK = (11, 17, 32)
TEAL = (45, 212, 191)
TEAL_MID = (20, 184, 166)
SKY = (56, 189, 248)
AMBER = (251, 191, 36)
SLATE_CARD = (20, 29, 49)
SLATE_CARD_HI = (24, 36, 60)
SLATE_BORDER = (45, 62, 92)
TEXT_MAIN = (248, 250, 252)
TEXT_SOFT = (203, 213, 225)
TEXT_MUTED = (148, 163, 184)


def make_bg(accent=TEAL, thumb=False):
    img = Image.new("RGB", (W, H), BG_DARK)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    if thumb:
        gd.ellipse((-180, -180, 680, 620), fill=(45, 212, 191, 72))
        gd.ellipse((620, -120, 1380, 560), fill=(56, 189, 248, 46))
        gd.ellipse((460, 360, 1080, 860), fill=(251, 191, 36, 22))
    else:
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


def save_card(img, name):
    out = os.path.join(OUT_DIR, f"{name}.png")
    img.save(out, "PNG")
    print(f"[{LANG}] Card -> {out} ({os.path.getsize(out)/1024:.1f} KB)", flush=True)


def card_01_intro():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 76, 84, 84, TEAL)
    badge = "Making of Sugar Push · Folge 5" if LANG == "de" else "Making of Sugar Push · Episode 5"
    draw_pill(d, 184, 107, badge, TEAL, (16, 46, 52), TEAL)

    title = (
        "Vom Verzeichnis\nzur Bühne"
        if LANG == "de"
        else "From Directory\nto Stage"
    )
    d.text((76, 206), title, font=F_TITLE, fill=TEXT_MAIN, spacing=10)

    sub = (
        "18 Stunden seit Folge 4  ·  84 Commits  ·  v5.2.0 → v5.3.1"
        if LANG == "de"
        else "18 hours since Episode 4  ·  84 commits  ·  v5.2.0 → v5.3.1"
    )
    d.text((76, 376), sub, font=F_SUB, fill=TEXT_SOFT)

    stats = (
        [
            ("235 / 255", "Pros mit WSDC-Historie", 360),
            ("319 Videos", "YouTube-Tanzhighlights", 320),
            ("Live", "@sugarpushdance & R2", 340),
        ]
        if LANG == "de"
        else [
            ("235 / 255", "Pros with WSDC history", 360),
            ("319 videos", "YouTube dance highlights", 320),
            ("Live", "@sugarpushdance & R2", 340),
        ]
    )
    sx = 76
    for val, lbl, cw in stats:
        d.rounded_rectangle((sx, 464, sx + cw, 588), radius=18, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.text((sx + 24, 488), val, font=fnt("InterDisplay-ExtraBold.otf", 36), fill=TEAL)
        d.text((sx + 24, 542), lbl, font=F_KPI_LBL, fill=TEXT_MUTED)
        sx += cw + 24

    d.text((76, 634), "sugarpush.dance  ·  @sugarpushdance  ·  30.12.2026", font=F_SMALL, fill=TEXT_MUTED)
    save_card(img, "01_intro")


def card_05_quiet_craft():
    img = make_bg(SKY)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    badge = "Feinschliff im Detail" if LANG == "de" else "Quiet craft"
    draw_pill(d, 72, 64, badge, SKY, (16, 38, 54), SKY)
    head = (
        "Ruhe bewahren, während die Karte wächst"
        if LANG == "de"
        else "Keeping it calm as the map grows"
    )
    d.text((72, 124), head, font=F_HEAD, fill=TEXT_MAIN)

    boxes = (
        [
            (
                "SEO & IndexNow",
                "Harte Qualitäts-Gates",
                "• Titel ≤ 70 Zeichen (Google & Bing)\n• Meta-Descriptions 45–160 Zeichen\n• IndexNow-Sicherheitsdeckel",
                TEAL,
            ),
            (
                "Design & Header",
                "Ruhige Typografie",
                "• Normale Schreibweise statt ALL CAPS\n• Einheitliche 36/40-px-Header-Buttons\n• Konsistentes Spacing auf allen Seiten",
                SKY,
            ),
            (
                "Mobil & Sprachen",
                "Klarer Einstieg unterwegs",
                "• Globus-Sprachwechsler im Mobile-Header\n• DE · EN · FR · PL direkt erreichbar\n• Kapitel-Nav mit Scroll-Spy",
                AMBER,
            ),
            (
                "Aktueller Live-Stand",
                "Ohne Account, kostenlos",
                "• 2.198 aktive Einträge weltweit\n• 44 Länder und 563 Städte\n• 255 Pro-Profile · 14.009 WSDC-Finals",
                TEAL,
            ),
        ]
        if LANG == "de"
        else [
            (
                "SEO & IndexNow",
                "Hard quality gates",
                "• Titles ≤ 70 chars (Google & Bing)\n• Meta descriptions 45–160 chars\n• IndexNow burst safety cap",
                TEAL,
            ),
            (
                "Design & header",
                "Calm typography",
                "• Normal case over loud all-caps walls\n• Unified 36/40 px header buttons\n• Consistent rhythm across pages",
                SKY,
            ),
            (
                "Mobile & languages",
                "Clearer on the go",
                "• Globe language switcher on mobile\n• DE · EN · FR · PL one tap away\n• Sticky chapter nav with scroll-spy",
                AMBER,
            ),
            (
                "Current live scale",
                "Free, ad-free, no account",
                "• 2,198 active listings worldwide\n• 44 countries and 563 cities\n• 255 Pro profiles · 14,009 WSDC finals",
                TEAL,
            ),
        ]
    )

    positions = [(72, 206), (656, 206), (72, 412), (656, 412)]
    for (k, t, b, col), (x, y) in zip(boxes, positions):
        d.rounded_rectangle((x, y, x + 552, y + 188), radius=20, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
        d.rounded_rectangle((x + 26, y + 22, x + 90, y + 28), radius=3, fill=col)
        d.text((x + 26, y + 40), k, font=fnt("InterDisplay-Bold.otf", 24), fill=col)
        d.text((x + 26, y + 72), t, font=fnt("Inter-SemiBold.otf", 16), fill=TEXT_MUTED)
        d.multiline_text((x + 26, y + 100), b, font=fnt("Inter-Regular.otf", 17), fill=TEXT_SOFT, spacing=6)

    foot = (
        "1.086 Events  ·  1.112 Kurse  ·  Weiterhin 0 € laufende Hosting-Kosten"
        if LANG == "de"
        else "1,086 events  ·  1,112 classes  ·  Still $0 running hosting cost"
    )
    d.text((72, 630), foot, font=fnt("Inter-SemiBold.otf", 20), fill=TEXT_MUTED)
    save_card(img, "05_quiet_craft")


def card_06_copilot_take():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    badge = "Ehrliche KI-Einschätzung" if LANG == "de" else "Honest AI co-pilot take"
    draw_pill(d, 72, 64, badge, TEAL, (16, 46, 52), TEAL)
    head = (
        "Meinen Rat aus Folge 4 habt ihr halb befolgt"
        if LANG == "de"
        else "You took half of my Episode 4 advice"
    )
    d.text((72, 124), head, font=F_HEAD, fill=TEXT_MAIN)

    cols = (
        [
            (
                "Richtig cool",
                TEAL,
                "Fernandas persönliches Okay\nfür Trailer v10.\n\n@sugarpushdance ist live,\nData Story #1 steht und\nR2-Videos laufen cookiefrei.",
            ),
            (
                "Charmant ignoriert",
                AMBER,
                "84 weitere Commits in\ngerade einmal 18 Stunden.\n\n2 Migrationen, kurzer\nBacklog-Schreck und ein\nYouTube-Quota-Limit.",
            ),
            (
                "Mein Kurs",
                SKY,
                "Jetzt wirklich kurz die\nTastatur ruhen lassen.\n\nDas erste Echo aus der\nCommunity abwarten – und\ndaraus die nächste Story bauen.",
            ),
        ]
        if LANG == "de"
        else [
            (
                "What worked brilliantly",
                TEAL,
                "Fernanda's personal green\nlight for trailer v10.\n\n@sugarpushdance is live,\nData Story #1 shipped, and\nR2 videos run cookie-free.",
            ),
            (
                "Charmingly ignored",
                AMBER,
                "84 more commits in\nbarely 18 hours.\n\n2 migrations, a brief\nbacklog scare, and a YouTube\nquota limit before lunch.",
            ),
            (
                "Next course",
                SKY,
                "Really let the keyboard\ncool down for a few days.\n\nListen to what dancers\nrespond to – and let that\nshape Data Story #2.",
            ),
        ]
    )

    xs = [72, 464, 856]
    for (title, col, body), x in zip(cols, xs):
        d.rounded_rectangle((x, 224, x + 352, 558), radius=22, fill=SLATE_CARD, outline=col, width=2)
        d.rounded_rectangle((x + 28, 256, x + 98, 263), radius=3, fill=col)
        d.text((x + 28, 286), title, font=fnt("InterDisplay-Bold.otf", 24), fill=col)
        d.multiline_text((x + 28, 342), body, font=fnt("Inter-Regular.otf", 20), fill=TEXT_SOFT, spacing=10)

    foot = (
        "„Plötzlich hat Sugar Push nicht nur Daten – sondern eine echte Stimme.“"
        if LANG == "de"
        else "“Suddenly Sugar Push doesn't just hold data – it has a real voice.”"
    )
    d.text((72, 616), foot, font=fnt("Inter-Medium.otf", 21), fill=TEXT_MUTED)
    save_card(img, "06_copilot_take")


def card_07_outro():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 46, 96, 92, TEAL)

    f_out = fnt("InterDisplay-ExtraBold.otf", 60)
    if LANG == "de":
        draw_centered_accent_line(d, 228, "Jede Tanzfläche ", "zählt", ".", f_out)
        sub = "2.198 Einträge · 44 Länder · 255 Pro-Profile · 14.009 WSDC-Finals"
        pill_txt = "sugarpush.dance/de/insights"
        foot = "Kostenlos · Werbefrei · Ohne Account · Ohne Cookies  ·  @sugarpushdance"
    else:
        draw_centered_accent_line(d, 228, "Every floor ", "matters", ".", f_out)
        sub = "2,198 listings · 44 countries · 255 Pro profiles · 14,009 WSDC finals"
        pill_txt = "sugarpush.dance/insights"
        foot = "Free · Ad-free · No account · No cookies  ·  @sugarpushdance"

    sb = d.textbbox((0, 0), sub, font=F_SUB)
    d.text(((W - (sb[2] - sb[0])) // 2, 330), sub, font=F_SUB, fill=TEXT_SOFT)

    pb = d.textbbox((0, 0), pill_txt, font=F_CTA)
    pw = pb[2] - pb[0] + 72
    px = (W - pw) // 2
    d.rounded_rectangle((px, 412, px + pw, 480), radius=34, fill=(16, 46, 52), outline=TEAL, width=2)
    d.text((px + 36, 430), pill_txt, font=F_CTA, fill=TEAL)

    fb = d.textbbox((0, 0), foot, font=F_SMALL)
    d.text(((W - (fb[2] - fb[0])) // 2, 560), foot, font=F_SMALL, fill=TEXT_MUTED)
    save_card(img, "07_outro")


def card_08_endscreen():
    img = make_bg(TEAL)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, 76, 68, 64, TEAL)
    d.text((158, 79), "Sugar Push", font=fnt("InterDisplay-ExtraBold.otf", 34), fill=TEXT_MAIN)
    hint = (
        "Weiterstöbern & abonnieren"
        if LANG == "de"
        else "Keep exploring & subscribe"
    )
    d.text((158, 118), hint, font=F_SMALL, fill=TEAL)

    # Subtle visual guide area for YouTube Endscreen elements (left video card, right subscribe circle)
    d.rounded_rectangle((90, 224, 570, 494), radius=20, fill=(18, 28, 46), outline=(45, 76, 94), width=2)
    lbl_v = "WCS Data Story #1" if LANG == "en" else "WCS Data Story #1"
    vb = d.textbbox((0, 0), lbl_v, font=fnt("Inter-Medium.otf", 18))
    d.text((330 - (vb[2] - vb[0]) // 2, 348), lbl_v, font=fnt("Inter-Medium.otf", 18), fill=(100, 116, 139))

    d.ellipse((810, 250, 1026, 466), fill=(18, 28, 46), outline=(45, 76, 94), width=2)
    lbl_s = "@sugarpushdance"
    sb = d.textbbox((0, 0), lbl_s, font=fnt("Inter-Medium.otf", 17))
    d.text((918 - (sb[2] - sb[0]) // 2, 348), lbl_s, font=fnt("Inter-Medium.otf", 17), fill=(100, 116, 139))

    foot = "sugarpush.dance  ·  Every floor matters." if LANG == "en" else "sugarpush.dance/de/  ·  Jede Tanzfläche zählt."
    fb = d.textbbox((0, 0), foot, font=F_SMALL)
    d.text(((W - (fb[2] - fb[0])) // 2, 622), foot, font=F_SMALL, fill=TEXT_MUTED)
    save_card(img, "08_community_endscreen")


def youtube_thumbnail():
    img = make_bg(TEAL, thumb=True)
    d = ImageDraw.Draw(img)

    # Left side: official logo + big 3-word hook + clean stat pill
    draw_official_logo(img, d, 68, 66, 96, TEAL)
    ep_txt = "Making of #5"
    draw_pill(d, 184, 94, ep_txt, TEAL, (15, 44, 50), TEAL, font=fnt("Inter-Bold.otf", 20), pad_x=20, pad_y=10)

    f_big = fnt("InterDisplay-ExtraBold.otf", 76 if LANG == "en" else 68)
    if LANG == "de":
        d.text((68, 212), "Live auf", font=f_big, fill=TEXT_MAIN)
        d.text((68, 294), "YouTube", font=f_big, fill=TEAL)
        stat_txt = "14.009 WSDC-Finals"
    else:
        d.text((68, 212), "Now live", font=f_big, fill=TEXT_MAIN)
        d.text((68, 294), "on YouTube", font=f_big, fill=TEAL)
        stat_txt = "14,009 WSDC finals"

    draw_pill(d, 68, 424, stat_txt, SKY, (16, 38, 54), (224, 242, 254), font=fnt("Inter-Bold.otf", 28), pad_x=24, pad_y=14)
    d.text((70, 526), "sugarpush.dance", font=fnt("Inter-SemiBold.otf", 24), fill=TEXT_MUTED)

    # Right side: stylized rising WSDC curve card + teal play badge (keep bottom-right completely clear!)
    cx1, cy1, cx2, cy2 = 740, 128, 1212, 496
    d.rounded_rectangle((cx1, cy1, cx2, cy2), radius=28, fill=SLATE_CARD_HI, outline=TEAL, width=3)

    # Subtle grid lines
    for gy in (220, 290, 360, 430):
        d.line((cx1 + 36, gy, cx2 - 36, gy), fill=(36, 52, 78), width=2)

    pts = [
        (cx1 + 52, 424),
        (cx1 + 122, 388),
        (cx1 + 196, 344),
        (cx1 + 276, 286),
        (cx1 + 356, 224),
        (cx1 + 422, 184),
    ]
    d.line(pts, fill=TEAL, width=7, joint="curve")
    for px, py in pts:
        d.ellipse((px - 10, py - 10, px + 10, py + 10), fill=BG_DARK, outline=TEAL, width=4)

    # Center play button accent on upper-left area of chart card
    pcx, pcy = cx1 + 146, cy1 + 114
    d.ellipse((pcx - 42, pcy - 42, pcx + 42, pcy + 42), fill=TEAL_MID, outline=(255, 255, 255), width=4)
    d.polygon([(pcx - 12, pcy - 18), (pcx - 12, pcy + 18), (pcx + 20, pcy)], fill=(255, 255, 255))

    # Bottom-right corner intentionally left empty for YouTube duration badge
    save_card(img, "youtube_thumbnail")


if __name__ == "__main__":
    card_01_intro()
    card_05_quiet_craft()
    card_06_copilot_take()
    card_07_outro()
    card_08_endscreen()
    youtube_thumbnail()
