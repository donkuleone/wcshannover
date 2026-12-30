"""Render crisp 1280x720 editorial cards + mobile-legible YouTube thumbnail PNG
for WCS Data Story #2: "The West Coast Swing Iceberg: 92% Happens Away From WSDC".

Follows all Sugar Push invariants:
- Official Sugar Push logo (public/brands/sugarpush/logo-512.png)
- Calm normal-case labels (no reflex ALL CAPS; only established acronyms WSDC/WCS/DJs/EN · DE · FR · PL)
- Nordic Teal & Slate palette
- Bottom-right corner of YouTube thumbnail kept clear for YouTube duration badge
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1280, 720
BASE = os.environ.get("OUT_DIR", "videos/wcs-iceberg-data-story")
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
F_CTA = fnt("InterDisplay-Bold.otf", 24)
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
        gd.ellipse((620, -120, 1380, 560), fill=(56, 189, 248, 46))
        gd.ellipse((460, 340, 1100, 860), fill=(245, 158, 11, 22))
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
    draw_official_logo(img, d, 88, 92, 92)

    badge = (
        "WCS Data Story #2  ·  Global directory"
        if LANG == "en"
        else "WCS Data Story #2  ·  Weltweites Verzeichnis"
    )
    draw_pill(d, 204, 118, badge)

    f_t = fnt("InterDisplay-ExtraBold.otf", 54 if LANG == "en" else 50)
    if LANG == "en":
        d.text((88, 228), "The West Coast Swing Iceberg", font=f_t, fill=TEXT_MAIN)
        d.text((88, 294), "92% happens away from WSDC", font=f_t, fill=TEAL)
        sub = "2,198 active listings  ·  44 countries  ·  556 cities  ·  708 organizers"
        chips = ["7.7% WSDC tip", "1,112 weekly classes", "721 local socials", "81% Mon–Thu"]
    else:
        d.text((88, 228), "Der West-Coast-Swing-Eisberg", font=f_t, fill=TEXT_MAIN)
        d.text((88, 294), "92 % abseits von WSDC", font=f_t, fill=TEAL)
        sub = "2.198 aktive Einträge  ·  44 Länder  ·  556 Städte  ·  708 Veranstalter"
        chips = ["7,7 % WSDC-Spitze", "1.112 Kurse", "721 Socials", "81 % Mo–Do"]

    d.text((88, 386), sub, font=F_SUB, fill=TEXT_SOFT)

    cx = 88
    for c in chips:
        pw, _ = draw_pill(d, cx, 468, c, SLATE_BORDER, SLATE_CARD, (226, 232, 240), font=fnt("Inter-SemiBold.otf", 17))
        cx += pw + 14

    host_note = (
        "with Rolf  ·  sugarpush.dance/world-map"
        if LANG == "en"
        else "mit Rolf  ·  sugarpush.dance/de/weltkarte"
    )
    d.text((88, 608), host_note, font=F_SMALL, fill=TEAL)
    save(img, "01_intro")


def card_03_iceberg_and_organizers():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 68, 56, 48)
    pill_txt = "The full iceberg · 2,198 active listings" if LANG == "en" else "Der ganze Eisberg · 2.198 aktive Einträge"
    draw_pill(d, 130, 62, pill_txt)

    if LANG == "en":
        d.text((68, 128), "What actually holds the global WCS floor?", font=fnt("InterDisplay-ExtraBold.otf", 38), fill=TEXT_MAIN)
        rows = [
            ("WSDC Registry festivals", 169, "7.7%", AMBER, (112, 76, 24), "Visible tip"),
            ("Weekly classes", 1112, "50.6%", TEAL, (18, 92, 92), "Core rhythm"),
            ("Local socials", 721, "32.8%", SKY, (28, 86, 128), "Community heart"),
            ("Community workshops", 102, "4.6%", INDIGO, (58, 66, 138), "Local growth"),
            ("Regional Pro weekends", 94, "4.3%", (167, 139, 250), (74, 58, 122), "Bridge events"),
        ]
        kpis = [
            ("708", "Unique organizers", "Clubs, schools & local hosts"),
            ("73.2% (518)", "Run 1–2 listings", "Small, dedicated local teams"),
            ("172", "Free or donation socials", "Low-barrier entry floors"),
        ]
        foot = "Source: Sugar Push live directory snapshot · 44 countries · 556 normalized cities (130 WSDC · 426 non-WSDC)"
    else:
        d.text((68, 128), "Was trägt die weltweite WCS-Szene wirklich?", font=fnt("InterDisplay-ExtraBold.otf", 38), fill=TEXT_MAIN)
        rows = [
            ("WSDC-Registry-Festivals", 169, "7,7 %", AMBER, (112, 76, 24), "Sichtbare Spitze"),
            ("Wöchentliche Kurse", 1112, "50,6 %", TEAL, (18, 92, 92), "Kernrhythmus"),
            ("Lokale Socials", 721, "32,8 %", SKY, (28, 86, 128), "Community-Herz"),
            ("Community-Workshops", 102, "4,6 %", INDIGO, (58, 66, 138), "Wachstum vor Ort"),
            ("Regionale Pro-Wochenenden", 94, "4,3 %", (167, 139, 250), (74, 58, 122), "Brücken-Events"),
        ]
        kpis = [
            ("708", "Einzelne Veranstalter", "Vereine, Schulen & Gastgeber"),
            ("73,2 % (518)", "Mit 1–2 Angeboten", "Kleine, engagierte Teams"),
            ("172", "Kostenlos / auf Spende", "Niedrigschwellige Socials"),
        ]
        foot = "Quelle: Sugar-Push-Live-Datenstand · 44 Länder · 556 Städte (130 mit WSDC · 426 ohne WSDC)"

    # Panel for 5-row iceberg bar chart
    px0, py0, px1, py1 = 68, 196, 1212, 474
    d.rounded_rectangle((px0, py0, px1, py1), radius=20, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)

    label_x = px0 + 28
    bar_x0 = px0 + 314
    bar_max_w = 500
    val_x = bar_x0 + bar_max_w + 22
    y = py0 + 28
    max_val = 1150.0

    # Subtle waterline separator right below the WSDC tip row
    for idx, (label, count, pct, col, bg_col, note) in enumerate(rows):
        is_tip = idx == 0
        d.text((label_x, y + 6), label, font=fnt("Inter-SemiBold.otf", 18), fill=AMBER if is_tip else TEXT_MAIN)
        bw = max(24, int((count / max_val) * bar_max_w))
        d.rounded_rectangle((bar_x0, y + 6, bar_x0 + bar_max_w, y + 32), radius=13, fill=(14, 22, 38))
        d.rounded_rectangle((bar_x0, y + 6, bar_x0 + bw, y + 32), radius=13, fill=col)
        cnt_str = f"{count:,}" if LANG == "en" else f"{count:,}".replace(",", ".")
        d.text((val_x, y + 4), f"{cnt_str} ({pct})", font=fnt("InterDisplay-Bold.otf", 19), fill=col)
        d.text((val_x + 150, y + 9), note, font=fnt("Inter-Regular.otf", 14), fill=TEXT_MUTED)
        y += 46
        if idx == 0:
            line_y = y + 2
            d.line((px0 + 26, line_y, px1 - 26, line_y), fill=(56, 189, 248, 120), width=2)
            wl_txt = "Beneath the surface · 92.3% (2,029 listings)" if LANG == "en" else "Unter der Oberfläche · 92,3 % (2.029 Einträge)"
            wb = d.textbbox((0, 0), wl_txt, font=fnt("Inter-SemiBold.otf", 13))
            ww = wb[2] - wb[0] + 20
            d.rounded_rectangle((px1 - ww - 28, line_y - 11, px1 - 28, line_y + 11), radius=10, fill=(16, 40, 56), outline=SKY, width=1)
            d.text((px1 - ww - 18, line_y - 8), wl_txt, font=fnt("Inter-SemiBold.otf", 13), fill=SKY)
            y += 22

    # 3 Organizer KPI boxes
    box_w = 362
    gap = 29
    bx = 68
    by0, by1 = 498, 622
    for idx, (num, title, desc) in enumerate(kpis):
        accent = [TEAL, SKY, INDIGO][idx]
        d.rounded_rectangle((bx, by0, bx + box_w, by1), radius=18, fill=SLATE_CARD_HI, outline=SLATE_BORDER, width=2)
        d.rounded_rectangle((bx + 22, by0 + 20, bx + 28, by1 - 20), radius=3, fill=accent)
        d.text((bx + 44, by0 + 18), num, font=fnt("InterDisplay-ExtraBold.otf", 34), fill=accent)
        d.text((bx + 44, by0 + 62), title, font=fnt("Inter-SemiBold.otf", 18), fill=TEXT_MAIN)
        d.text((bx + 44, by0 + 88), desc, font=fnt("Inter-Regular.otf", 15), fill=TEXT_MUTED)
        bx += box_w + gap

    d.text((68, 646), foot, font=fnt("Inter-Medium.otf", 14), fill=TEXT_MUTED)
    save(img, "03_iceberg_and_organizers")


def card_04_midweek_and_actors():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 68, 56, 48)
    pill_txt = "When & who keeps floors open" if LANG == "en" else "Wann & wer die Tanzflächen trägt"
    draw_pill(d, 130, 62, pill_txt)

    if LANG == "en":
        d.text((68, 128), "81% of weekly classes run Mon–Thu", font=fnt("InterDisplay-ExtraBold.otf", 38), fill=TEXT_MAIN)
        left_title = "Weekly class day-slots (1,165 total)"
        left_sub = "945 of 1,165 slots run Monday to Thursday · peak on Wednesday"
        days = [("Mon", 218), ("Tue", 252), ("Wed", 277), ("Thu", 198), ("Fri", 69), ("Sat", 54), ("Sun", 97)]
        right_title = "Everyone behind the floor"
        roles = [
            ("All-Stars & Champions", "189 profiles", "91 All-Star · 98 Champion", SKY),
            ("Local & rising teachers", "66 profiles", "31 Adv · 9 Int · 7 Nov · 19 Local", TEAL),
            ("Judges & DJs", "Every room", "Shape the music & safe competition", INDIGO),
            ("Organizers & door hosts", "708 hosts", "Venues, promotion & warm welcomes", AMBER),
        ]
        foot = "Source: Sugar Push weekly classes (1,112 classes, 35 without weekday) & 255 educator profiles in Pro Radar"
    else:
        d.text((68, 128), "81 % der Kurse laufen Montag bis Donnerstag", font=fnt("InterDisplay-ExtraBold.otf", 36), fill=TEXT_MAIN)
        left_title = "Wöchentliche Kurstermine (1.165 gesamt)"
        left_sub = "945 von 1.165 Terminen Mo–Do · Höhepunkt am Mittwoch"
        days = [("Mo", 218), ("Di", 252), ("Mi", 277), ("Do", 198), ("Fr", 69), ("Sa", 54), ("So", 97)]
        right_title = "Wer die Tanzfläche trägt"
        roles = [
            ("All-Stars & Champions", "189 Profile", "91 All-Star · 98 Champion", SKY),
            ("Lokale & aufstrebende Lehrende", "66 Profile", "31 Adv · 9 Int · 7 Nov · 19 Lokal", TEAL),
            ("Judges & DJs", "Jeder Raum", "Musik & faire Turnierbegleitung", INDIGO),
            ("Veranstalter & Kassen-Teams", "708 Gastgeber", "Locations, Werbung & Ankommen", AMBER),
        ]
        foot = "Quelle: Sugar-Push-Kurse (1.112 Kurse, 35 ohne Wochentag) & 255 Profile im Pro-Radar"

    # Left card: 7 weekday vertical bars
    lx0, ly0, lx1, ly1 = 68, 198, 668, 616
    d.rounded_rectangle((lx0, ly0, lx1, ly1), radius=20, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
    d.text((lx0 + 30, ly0 + 24), left_title, font=fnt("Inter-SemiBold.otf", 20), fill=TEXT_MAIN)
    d.text((lx0 + 30, ly0 + 54), left_sub, font=fnt("Inter-Regular.otf", 15), fill=TEXT_MUTED)

    base_y = ly1 - 74
    max_h = 222
    bw = 54
    gap = 22
    sx = lx0 + 44
    for i, (day, val) in enumerate(days):
        is_wed = i == 2
        is_wkday = i < 4
        h = int((val / 295.0) * max_h)
        col = TEAL if is_wed else (SKY if is_wkday else (71, 85, 105))
        d.rounded_rectangle((sx, base_y - h, sx + bw, base_y), radius=10, fill=col)
        vb = d.textbbox((0, 0), str(val), font=fnt("InterDisplay-Bold.otf", 16))
        d.text((sx + (bw - (vb[2] - vb[0])) // 2, base_y - h - 24), str(val), font=fnt("InterDisplay-Bold.otf", 16), fill=TEAL if is_wed else TEXT_SOFT)
        db = d.textbbox((0, 0), day, font=fnt("Inter-SemiBold.otf", 16))
        d.text((sx + (bw - (db[2] - db[0])) // 2, base_y + 12), day, font=fnt("Inter-SemiBold.otf", 16), fill=TEAL if is_wed else TEXT_MUTED)
        sx += bw + gap

    # Mon–Thu bracket pill
    d.line((lx0 + 44, base_y + 44, lx0 + 44 + 4 * bw + 3 * gap, base_y + 44), fill=TEAL_MID, width=3)
    d.text((lx0 + 132, base_y + 50), "81% Mon–Thu" if LANG == "en" else "81 % Mo–Do", font=fnt("Inter-SemiBold.otf", 14), fill=TEAL)

    # Right card: 4 ecosystem role rows
    rx0, ry0, rx1, ry1 = 696, 198, 1212, 616
    d.rounded_rectangle((rx0, ry0, rx1, ry1), radius=20, fill=SLATE_CARD, outline=SLATE_BORDER, width=2)
    d.text((rx0 + 28, ry0 + 24), right_title, font=fnt("Inter-SemiBold.otf", 20), fill=TEXT_MAIN)

    ry = ry0 + 78
    for title, stat, detail, col in roles:
        d.rounded_rectangle((rx0 + 24, ry, rx1 - 24, ry + 72), radius=14, fill=SLATE_CARD_HI, outline=SLATE_BORDER, width=1)
        d.rounded_rectangle((rx0 + 38, ry + 16, rx0 + 44, ry + 56), radius=3, fill=col)
        d.text((rx0 + 58, ry + 14), title, font=fnt("Inter-SemiBold.otf", 18), fill=TEXT_MAIN)
        d.text((rx0 + 58, ry + 41), detail, font=fnt("Inter-Regular.otf", 14), fill=TEXT_MUTED)
        sb = d.textbbox((0, 0), stat, font=fnt("InterDisplay-Bold.otf", 18))
        d.text((rx1 - 40 - (sb[2] - sb[0]), ry + 24), stat, font=fnt("InterDisplay-Bold.otf", 18), fill=col)
        ry += 84

    d.text((68, 646), foot, font=fnt("Inter-Medium.otf", 14), fill=TEXT_MUTED)
    save(img, "04_midweek_and_actors")


def card_06_outro():
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)
    draw_official_logo(img, d, W // 2 - 46, 94, 92)

    f_out = fnt("InterDisplay-ExtraBold.otf", 60)
    if LANG == "en":
        draw_centered_accent_line(d, 224, "Every floor ", "matters", ".", f_out)
        sub = "Thank you to every teacher, DJ, judge, door host, and local organizer."
        pill_txt = "sugarpush.dance/world-map"
        foot = "Free · Ad-free · No account · No cookies  ·  EN · DE · FR · PL"
    else:
        draw_centered_accent_line(d, 224, "Jede Tanzfläche ", "zählt", ".", f_out)
        sub = "Danke an alle Lehrenden, DJs, Judges, Kassen-Teams und Veranstalter."
        pill_txt = "sugarpush.dance/de/weltkarte"
        foot = "Kostenlos · Werbefrei · Ohne Account · Ohne Cookies  ·  EN · DE · FR · PL"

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
    save(img, "06_outro")


def card_07_endscreen():
    """Calm 5.5s endscreen with right half clear for YouTube Subscribe & Video elements."""
    img = make_bg()
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((28, 28, W - 28, H - 28), radius=24, outline=(36, 56, 78), width=2)

    draw_official_logo(img, d, 84, 78, 64)
    draw_pill(d, 166, 94, "WCS Data Stories")

    if LANG == "en":
        f_h = fnt("InterDisplay-ExtraBold.otf", 44)
        d.text((84, 186), "Where is your local", font=f_h, fill=TEXT_MAIN)
        d.text((84, 242), "WCS floor?", font=f_h, fill=TEAL)
        sub = (
            "Tell us your city or Wednesday class below —\n"
            "or explore every room on the live map."
        )
        pills = ["Explore live map", "Submit a local event", "Next data story"]
        cta_url = "sugarpush.dance/world-map"
        foot = "Built calmly with the WCS community  ·  @sugarpushdance"
    else:
        f_h = fnt("InterDisplay-ExtraBold.otf", 42)
        d.text((84, 186), "Wo ist deine lokale", font=f_h, fill=TEXT_MAIN)
        d.text((84, 240), "WCS-Tanzfläche?", font=f_h, fill=TEAL)
        sub = (
            "Schreib deine Stadt oder deinen Kurs in die Kommentare —\n"
            "oder entdecke alle Räume auf der Live-Karte."
        )
        pills = ["Live-Karte öffnen", "Event melden", "Nächste Data Story"]
        cta_url = "sugarpush.dance/de/weltkarte"
        foot = "Ruhig gebaut mit der WCS-Community  ·  @sugarpushdance"

    d.multiline_text((84, 326), sub, font=fnt("Inter-Regular.otf", 22), fill=TEXT_SOFT, spacing=12)

    px = 84
    for ptxt in pills:
        pw, _ = draw_pill(
            d, px, 434, ptxt,
            border_col=SLATE_BORDER, bg_col=SLATE_CARD, text_col=TEXT_MAIN,
            font=fnt("Inter-SemiBold.otf", 17),
        )
        px += pw + 12

    draw_pill(
        d, 84, 514, cta_url,
        border_col=TEAL, bg_col=(16, 46, 52), text_col=TEAL,
        font=fnt("InterDisplay-Bold.otf", 22),
    )

    d.text((84, 624), foot, font=F_SMALL, fill=TEXT_MUTED)
    save(img, "07_community_endscreen")


def card_youtube_thumbnail():
    """Dedicated mobile-legible 1280x720 YouTube thumbnail (< 2 MB).

    - High contrast, official Sugar Push logo
    - Clear 3-word hook readable at 168x94 mobile size
    - Real-data iceberg bar panel above y=580 so bottom-right duration badge stays free
    """
    img = make_bg(thumb=True)
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((18, 18, W - 18, H - 18), radius=24, outline=(40, 68, 92), width=2)

    draw_official_logo(img, d, 58, 62, 74)
    draw_pill(d, 150, 81, "WCS Data Story #2", border_col=TEAL, bg_col=(14, 42, 50), text_col=TEAL, font=fnt("Inter-SemiBold.otf", 17))

    if LANG == "en":
        big_top = "92%"
        big_bot = "Beyond WSDC"
        sub_stats = "2,198 listings · 426 non-WSDC cities"
        panel_title = "Where WCS actually happens"
        bars = [
            ("WSDC tip", 7.7, AMBER),
            ("Classes", 50.6, TEAL),
            ("Socials", 32.8, SKY),
            ("Workshops", 4.6, INDIGO),
            ("Pro wknds", 4.3, (167, 139, 250)),
        ]
        bottom_note = "81% of weekly classes run Mon–Thu"
    else:
        big_top = "92 %"
        big_bot = "abseits WSDC"
        sub_stats = "2.198 Einträge · 426 Städte ohne WSDC"
        panel_title = "Wo WCS wirklich stattfindet"
        bars = [
            ("WSDC-Spitze", 7.7, AMBER),
            ("Kurse", 50.6, TEAL),
            ("Socials", 32.8, SKY),
            ("Workshops", 4.6, INDIGO),
            ("Pro-Wknds", 4.3, (167, 139, 250)),
        ]
        bottom_note = "81 % der Kurse laufen Montag–Donnerstag"

    d.text((54, 184), big_top, font=fnt("InterDisplay-ExtraBold.otf", 132), fill=TEAL)
    d.text((56, 336), big_bot, font=fnt("InterDisplay-ExtraBold.otf", 72), fill=TEXT_MAIN)

    d.rounded_rectangle((58, 438, 224, 448), radius=5, fill=AMBER)

    draw_pill(
        d, 58, 478, sub_stats,
        border_col=(56, 189, 248), bg_col=(16, 34, 54), text_col=(224, 242, 254),
        font=fnt("Inter-SemiBold.otf", 20), pad_x=20, pad_y=12,
    )

    thumb_url = "sugarpush.dance/world-map" if LANG == "en" else "sugarpush.dance/de/weltkarte"
    d.text((58, 622), thumb_url, font=fnt("Inter-SemiBold.otf", 22), fill=TEXT_MUTED)

    # Right panel kept strictly above y=580 (bottom-right free for duration badge)
    px0, py0, px1, py1 = 668, 72, 1222, 576
    d.rounded_rectangle((px0, py0, px1, py1), radius=26, fill=SLATE_CARD_HI, outline=(52, 78, 110), width=3)
    d.text((px0 + 30, py0 + 28), panel_title, font=fnt("Inter-SemiBold.otf", 20), fill=TEXT_MAIN)

    bar_x0 = px0 + 162
    bar_max_w = 286
    ry = py0 + 96
    for label, pct, col in bars:
        d.text((px0 + 30, ry + 2), label, font=fnt("Inter-SemiBold.otf", 18), fill=AMBER if col == AMBER else TEXT_SOFT)
        bw = max(24, int((pct / 54.0) * bar_max_w))
        d.rounded_rectangle((bar_x0, ry + 4, bar_x0 + bar_max_w, ry + 30), radius=13, fill=(14, 22, 38))
        d.rounded_rectangle((bar_x0, ry + 4, bar_x0 + bw, ry + 30), radius=13, fill=col)
        pct_str = f"{pct:.1f}%".replace(".", "," if LANG == "de" else ".")
        d.text((bar_x0 + bar_max_w + 14, ry + 2), pct_str, font=fnt("InterDisplay-Bold.otf", 18), fill=col)
        ry += 66

    d.line((px0 + 30, py1 - 76, px1 - 30, py1 - 76), fill=(44, 62, 90), width=2)
    d.text((px0 + 30, py1 - 52), bottom_note, font=fnt("Inter-SemiBold.otf", 17), fill=TEAL)

    save(img, "youtube_thumbnail")


if __name__ == "__main__":
    card_01_intro()
    card_03_iceberg_and_organizers()
    card_04_midweek_and_actors()
    card_06_outro()
    card_07_endscreen()
    card_youtube_thumbnail()
