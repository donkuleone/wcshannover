"""Generate calm, curious, broadcast-ready TTS voiceover for 'One Floor at a Time' (DE & EN).

Honors all binding video invariants:
- Rolf's voice (voice_r18fhqhrm44a, models/gemini-3.8-flash-tts)
- Tone: calm, reassuring, genuinely enthusiastic & curious — never exaggerated
- 4 subtitle tracks (.de.vtt, .en.vtt, .pl.vtt, .fr.vtt)
"""
import os, json, base64, urllib.request, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/sugarpush-one-floor-at-a-time")
LANG = sys.argv[1] if len(sys.argv) > 1 else "de"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"tts-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Ruhig, warm, beruhigend und authentisch neugierig – mit leiser, spürbarer Begeisterung, "
    "aber ganz ohne Übertreibung. Natürliches, angenehmes Erzähltempo mit sanften Pausen. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Calm, warm, reassuring, and genuinely curious – with quiet, unmistakable enthusiasm, "
         "never exaggerated. Natural, unhurried pace with gentle pauses. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_de": "Wie findest du eigentlich deine nächste Tanzfläche? <short pause> Ob heute Abend gleich um die Ecke – oder drei Länder weiter auf einem Festival. Genau für diese Frage gibt es Sugar Push.",
        "tts_en": "How do you actually find your next dance floor? <short pause> Whether it's tonight around the corner – or three countries away at a festival. That quiet question is why Sugar Push exists.",
        "de": "Wie findest du eigentlich deine nächste Tanzfläche? Ob heute Abend um die Ecke oder drei Länder weiter – genau dafür gibt es Sugar Push.",
        "en": "How do you actually find your next dance floor? Whether tonight around the corner or three countries away – that's why Sugar Push exists.",
        "pl": "Jak właściwie znajdujesz swój następny parkiet? Dziś wieczorem za rogiem czy trzy kraje dalej – właśnie po to powstał Sugar Push.",
        "fr": "Comment trouves-tu ta prochaine piste de danse ? Ce soir au coin de la rue ou trois pays plus loin – c'est exactement pour ça que Sugar Push existe.",
    },
    {
        "id": "02_noise",
        "tts_de": "Früher bedeutete das oft: fünf Gruppen durchsuchen, Screenshots sammeln und hoffen, dass sich die Uhrzeit nicht geändert hat. <short pause> Wir wollten einen ruhigeren Ort. Ohne Hektik, ohne Lärm.",
        "tts_en": "It used to mean checking five social groups, saving screenshots, and hoping the time hadn't changed. <short pause> We wanted a calmer place. No rush, no noise.",
        "de": "Früher hieß das: fünf Gruppen durchsuchen, Screenshots sammeln, hoffen. Wir wollten einen ruhigeren Ort – ohne Hektik, ohne Lärm.",
        "en": "It used to mean five social groups, screenshots, and guesswork. We wanted a calmer place – no rush, no noise.",
        "pl": "Kiedyś oznaczało to pięć grup, zrzuty ekranu i domysły. Chcieliśmy spokojniejszego miejsca – bez pośpiechu i hałasu.",
        "fr": "Avant, c'était cinq groupes, des captures d'écran et des suppositions. Nous voulions un lieu plus calme – sans précipitation ni bruit.",
    },
    {
        "id": "03_hero_home",
        "tts_de": "Hier auf der Startseite siehst du sofort, was zählt: Stadt suchen, auf In meiner Nähe tippen oder direkt einen Kontinent wählen. <short pause> Kurse, Socials, Workshops und W-S-D-C-Festivals – übersichtlich in vier Sprachen.",
        "tts_en": "Right here on the homepage, everything stays simple: search your city, tap Near me, or pick a continent. <short pause> Regular classes, socials, workshops, and WSDC festivals – clearly laid out in four languages.",
        "de": "Auf der Startseite bleibt alles einfach: Stadt suchen, In meiner Nähe oder Kontinent wählen. Kurse, Socials, Workshops und WSDC-Festivals in 4 Sprachen.",
        "en": "On the homepage, everything stays simple: search your city, tap Near me, or pick a continent. Classes, socials, workshops, and WSDC festivals in 4 languages.",
        "pl": "Na stronie głównej wszystko jest proste: wyszukaj miasto, kliknij Blisko mnie lub wybierz kontynent. Kursy, socials, warsztaty i festiwale WSDC w 4 językach.",
        "fr": "Sur l'accueil, tout reste simple : cherche ta ville, appuie sur Près de moi ou choisis un continent. Cours, socials, stages et festivals WSDC en 4 langues.",
    },
    {
        "id": "04_world_map",
        "tts_de": "Und wenn du auf der Weltkarte herauszoomst, merkst du schnell, wie lebendig diese Gemeinschaft ist. <short pause> Über eintausendzweihundert aktive Termine in fünfunddreißig Ländern – vom kleinen Donnerstags-Social bis zum großen Wochenende.",
        "tts_en": "When you zoom out on the world map, you quickly feel how alive this community really is. <short pause> Over twelve hundred active listings across thirty-five countries – from cozy Thursday socials to big weekend festivals.",
        "de": "Zoomst du auf der Weltkarte heraus, siehst du, wie lebendig die Szene ist: über 1.200 aktive Termine in 35 Ländern.",
        "en": "Zoom out on the world map and see how alive the community is: over 1,200 active listings across 35 countries.",
        "pl": "Oddalając mapę świata, widać jak żywa jest ta społeczność: ponad 1 200 aktywnych wydarzeń w 35 krajach.",
        "fr": "En dézoomant sur la carte du monde, on voit combien cette communauté vit : plus de 1 200 événements actifs dans 35 pays.",
    },
    {
        "id": "05_events_timeline",
        "tts_de": "In der Event-Übersicht planst du dein Jahr ganz entspannt entlang der Tourline. <short pause> Preise stehen direkt dran, Überschneidungen leuchten dezent auf – und mit dem Umschalter wechselst du zwischen Kompakt und Details.",
        "tts_en": "In the Events timeline, you plan your year calmly along the Tourline rail. <short pause> Prices are right there, overlaps gently highlight – and one toggle switches between Compact and Details.",
        "de": "In der Event-Übersicht planst du entspannt entlang der Tourline: Preise direkt sichtbar, Überschneidungen markiert, plus Kompakt/Details-Umschalter.",
        "en": "In the Events timeline, plan calmly along the Tourline rail: prices visible, overlaps highlighted, plus a Compact/Details toggle.",
        "pl": "Na osi wydarzeń planujesz spokojnie wzdłuż linii Tourline: ceny widoczne, kolizje zaznaczone i przełącznik Kompakt/Szczegóły.",
        "fr": "Sur la frise des événements, planifie sereinement le long de la ligne Tourline : prix visibles, chevauchements signalés et mode Compact/Détails.",
    },
    {
        "id": "06_pros_board",
        "tts_de": "Und wenn dich bestimmte Trainerinnen oder Trainer neugierig machen, öffnest du ihr Profil. <short pause> Bio, Schwerpunkte, Zwei-Klick-Videos ohne Cookie-Banner – und daneben ihre nächste Reiseroute.",
        "tts_en": "And when certain teachers spark your curiosity, open their profile. <short pause> Bio, focus areas, two-click videos with no cookie banner – and right beside it, their upcoming travel route.",
        "de": "Neugierig auf bestimmte Trainer:innen? Im Profil findest du Bio, Schwerpunkte, 2-Klick-Videos ohne Cookie-Banner und ihre nächste Reiseroute.",
        "en": "Curious about a teacher? Their profile shows bio, focus areas, two-click videos with zero cookie banners, and their upcoming travel route.",
        "pl": "Ciekawią Cię konkretni instruktorzy? Na profilu znajdziesz bio, specjalizacje, filmy w 2 kliknięcia bez banerów cookies i ich trasę podróży.",
        "fr": "Curieux d'un prof ? Son profil réunit bio, spécialités, vidéos en 2 clics sans bandeau cookies et son prochain itinéraire.",
    },
    {
        "id": "07_outro",
        "tts_de": "Kostenlos, werbefrei und ohne Account-Zwang. <short pause> Einfach ein Werkzeug für Menschen, die gerne tanzen – und neugierig sind, wohin der nächste Song sie führt. Every floor matters. Wir sehen uns auf der Tanzfläche.",
        "tts_en": "Free, ad-free, and no account required. <short pause> Simply a calm tool for people who love to dance – and stay curious about where the next song leads. Every floor matters. See you on the dance floor.",
        "de": "Kostenlos, werbefrei, ohne Account-Zwang – für alle, die neugierig sind, wohin der nächste Song führt. Every floor matters.",
        "en": "Free, ad-free, no account needed – for everyone curious where the next song leads. Every floor matters.",
        "pl": "Za darmo, bez reklam i bez konta – dla wszystkich ciekawych, dokąd zaprowadzi kolejna piosenka. Every floor matters.",
        "fr": "Gratuit, sans pub et sans compte – pour tous ceux qui sont curieux de voir où mène la prochaine chanson. Every floor matters.",
    },
]


def call_tts(text, retries=5):
    payload = {
        "model": "models/gemini-3.8-flash-tts",
        "input": [{"type": "text", "text": text, "annotations": [{"type": "speech_metadata", "style": STYLE}]}],
        "response_modalities": ["audio"],
        "generation_config": {"speech_config": [{"voice": VOICE_ID}]},
    }
    data = json.dumps(payload).encode("utf-8")
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(
                URL,
                data=data,
                headers={"Content-Type": "application/json", "x-goog-api-key": key},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=180) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            wait_s = 12 * attempt if "429" in str(e) else 6
            print(f"[{LANG}] Attempt {attempt}/{retries} failed: {e} (wait {wait_s}s)", flush=True)
            if attempt == retries:
                raise
            time.sleep(wait_s)


def probe_duration(path):
    return float(
        subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", path,
        ]).decode().strip()
    )


meta_segs = []
for s in SEGMENTS:
    sid = s["id"]
    wav_path = os.path.join(OUT_DIR, f"{sid}.wav")
    if not FORCE and os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000:
        dur = probe_duration(wav_path)
        print(f"[{LANG}] SKIP (cached) {sid}: {dur:.2f}s", flush=True)
    else:
        res = call_tts(s[f"tts_{LANG}"])
        audio_b64 = None
        for o in res.get("outputs", []):
            if o.get("type") == "audio" and o.get("data"):
                audio_b64 = o["data"]
                break
        if not audio_b64:
            for step in res.get("steps", []):
                for c in step.get("content", []):
                    if c.get("data"):
                        audio_b64 = c["data"]
                        break
                if audio_b64:
                    break
        if not audio_b64:
            print(f"[{LANG}] NO AUDIO on {sid}: {json.dumps(res)[:600]}", flush=True)
            sys.exit(1)
        raw = base64.b64decode(audio_b64)
        with open(wav_path, "wb") as f:
            f.write(raw)
        dur = probe_duration(wav_path)
        print(f"[{LANG}] GENERATED {sid}: {dur:.2f}s ({len(raw)} bytes)", flush=True)

    meta_segs.append({
        "id": sid,
        "wav": wav_path,
        "duration": dur,
        "de": s["de"],
        "en": s["en"],
        "pl": s["pl"],
        "fr": s["fr"],
    })

total = sum(x["duration"] for x in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"[{LANG}] TOTAL SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
