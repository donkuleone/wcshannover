"""Generate calm, curious, glitch-checked TTS voiceover for the Sugar Push YouTube Debut Trailer.

Honors all binding video invariants:
- Rolf's voice (voice_r18fhqhrm44a, models/gemini-3.8-flash-tts)
- Tone: calm, reassuring, genuinely enthusiastic & curious — never exaggerated
- Acoustic QA on every generated WAV (trailing RMS clip check + speaking-rate sanity check)
- 4 subtitle tracks (.en.vtt, .de.vtt, .pl.vtt, .fr.vtt)
"""
import os, json, base64, urllib.request, subprocess, sys, time, wave, struct, math

BASE = os.environ.get("OUT_DIR", "videos/sugarpush-youtube-trailer")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"tts-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv
ONLY_IDS = {a.split("=", 1)[1] for a in sys.argv[2:] if a.startswith("--only=")}

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Ruhig, beruhigend, warm und authentisch neugierig – mit leiser, echter Begeisterung, "
    "ganz ohne Übertreibung. Klares, angenehmes Erzähltempo, jedes Satzende sauber aussprechen. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Calm, reassuring, warm, and genuinely curious – with quiet, unmistakable enthusiasm, "
         "never exaggerated. Clear, unhurried pace, finishing every sentence cleanly. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_en": "Want to dance West Coast Swing tonight – or plan a trip months ahead? <short pause> Here is a calm look at Sugar Push.",
        "tts_de": "Du möchtest heute Abend West Coast Swing tanzen – oder eine Reise Monate voraus planen? <short pause> Hier ist ein ruhiger Blick auf Sugar Push.",
        "en": "Want to dance West Coast Swing tonight – or plan a trip months ahead? Here is a calm look at Sugar Push.",
        "de": "Du möchtest heute Abend West Coast Swing tanzen – oder eine Reise Monate voraus planen? Hier ist ein ruhiger Blick auf Sugar Push.",
        "pl": "Chcesz zatańczyć West Coast Swing dziś wieczorem albo zaplanować wyjazd z wyprzedzeniem? Oto spokojne spojrzenie na Sugar Push.",
        "fr": "Envie de danser le West Coast Swing ce soir ou de préparer un voyage des mois à l'avance ? Voici un aperçu serein de Sugar Push.",
    },
    {
        "id": "02_home_walkthrough",
        "tts_en": "Start right on the homepage. Tap Near me, search any city, or pick a continent like Europe. <short pause> Regular classes, socials, Pro workshops, and W-S-D-C festivals all sit side by side – in four languages.",
        "tts_de": "Starte direkt auf der Startseite. Tippe auf In meiner Nähe, suche eine Stadt oder wähle zum Beispiel Berlin. <short pause> Reguläre Kurse, Socials, Pro-Workshops und W-S-D-C-Festivals liegen übersichtlich nebeneinander – in vier Sprachen.",
        "en": "Start right on the homepage: tap Near me, search any city, or pick a continent like Europe. Classes, socials, Pro workshops, and WSDC festivals side by side – in 4 languages.",
        "de": "Starte auf der Startseite: In meiner Nähe, Stadt suchen oder direkt Berlin wählen. Kurse, Socials, Pro-Workshops & WSDC-Festivals nebeneinander – in 4 Sprachen.",
        "pl": "Zacznij na stronie głównej: Blisko mnie, szukaj miasta lub wybierz kontynent. Kursy, socials, warsztaty Pro i festiwale WSDC obok siebie – w 4 językach.",
        "fr": "Commence sur l'accueil : Près de moi, recherche de ville ou choix d'un continent. Cours, socials, stages Pro et festivals WSDC réunis – en 4 langues.",
    },
    {
        "id": "03_world_map",
        "tts_en": "Switch to the world map, tap All, and you immediately feel how alive this community is – <short pause> over two thousand active events and classes across more than forty countries.",
        "tts_de": "Wechselst du auf die Weltkarte und tippst auf Alle, spürst du sofort, wie lebendig diese Gemeinschaft ist – <short pause> über zweitausend aktive Termine und Kurse in über vierzig Ländern.",
        "en": "Switch to the world map, tap All, and see how alive this community is – over 2,000 active events and classes across 40+ countries.",
        "de": "Auf der Weltkarte auf Alle tippen – sofort siehst du, wie lebendig die Szene ist: über 2.000 aktive Termine und Kurse in über 40 Ländern.",
        "pl": "Przejdź na mapę świata, kliknij Wszystkie i zobacz żywą społeczność – ponad 2 000 aktywnych wydarzeń i kursów w ponad 40 krajach.",
        "fr": "Passe sur la carte du monde, clique sur Tous et découvre une scène bien vivante – plus de 2 000 événements et cours dans plus de 40 pays.",
    },
    {
        "id": "04_timeline_tutorial",
        "tts_en": "In the Events timeline, you plan your season calmly along the Tourline. <short pause> Prices are visible right away, overlapping weekends highlight gently – and one click on Details opens the full view whenever you want more.",
        "tts_de": "In der Events-Timeline planst du dein Jahr ganz entspannt entlang der Tourline. <short pause> Preise sind sofort sichtbar, Überschneidungen werden dezent markiert – und ein Klick auf Details öffnet die volle Ansicht, wann immer du mehr wissen willst.",
        "en": "In the Events timeline, plan your season calmly along the Tourline. Prices are visible right away, overlaps highlight gently, and one click on Details opens the full view.",
        "de": "In der Events-Timeline planst du entspannt entlang der Tourline: Preise sofort sichtbar, Überschneidungen markiert und ein Klick auf Details öffnet die volle Ansicht.",
        "pl": "Na osi wydarzeń planujesz spokojnie wzdłuż Tourline: ceny widoczne od razu, kolizje zaznaczone, a jedno kliknięcie Szczegóły otwiera pełny widok.",
        "fr": "Sur la frise des événements, planifie sereinement le long de la Tourline : prix visibles, chevauchements signalés et un clic sur Détails ouvre la vue complète.",
    },
    {
        "id": "05_calendar_and_pros",
        "tts_en": "Subscribe once to keep your local scene synced in Apple or Google Calendar. <short pause> Or explore over two hundred pro profiles – with teaching focus, dance highlights, W-S-D-C points history, travel routes, and upcoming events.",
        "tts_de": "Abonniere deinen persönlichen Kalender-Feed einmalig für Apple oder Google. <short pause> Oder entdecke über zweihundert Pro-Profile – mit Schwerpunkten, Tanzvideos, W-S-D-C-Punktehistorie, Reiseroute und kommenden Terminen.",
        "en": "Subscribe once for Apple or Google Calendar – or explore 200+ pro profiles with teaching focus, dance highlights, WSDC points history, travel routes, and upcoming events.",
        "de": "Einmal für Apple- oder Google-Kalender abonnieren – oder 200+ Pro-Profile mit Schwerpunkten, Tanzvideos, WSDC-Punktehistorie, Reiseroute und kommenden Terminen entdecken.",
        "pl": "Zasubskrybuj raz kalendarz Apple lub Google – albo odkryj ponad 200 profili instruktorów ze specjalizacjami, filmami tanecznymi, historią punktów WSDC, trasą i kolejnymi terminami.",
        "fr": "Abonne-toi une fois à Apple ou Google Calendar – ou explore plus de 200 profils pros avec spécialités, vidéos de danse, historique de points WSDC, itinéraire et prochains événements.",
    },
    {
        "id": "06_holistic_payoff",
        "tts_en": "Sugar Push isn't just another West Coast Swing calendar. <short pause> It's a holistic view of the dance – a quiet Swiss Army knife built with high standards for speed and craft, zero ads, and zero noise.",
        "tts_de": "Sugar Push ist nicht einfach noch ein weiterer Kalender für West Coast Swing. <short pause> Es ist ein holistischer Blick auf diesen Tanz – ein ruhiges Schweizer Taschenmesser mit hohem Anspruch an Tempo und Sauberkeit, ganz ohne Hektik und ohne Werbung.",
        "en": "Sugar Push isn't just another West Coast Swing calendar. It's a holistic view – a quiet Swiss Army knife built with high standards for speed and craft, zero ads, and zero noise.",
        "de": "Sugar Push ist kein gewöhnlicher Kalender für West Coast Swing, sondern ein holistischer Blick – ein ruhiges Schweizer Taschenmesser mit hohem Anspruch an Tempo und Sauberkeit, ohne Werbung.",
        "pl": "Sugar Push to nie tylko kolejny kalendarz West Coast Swing. To holistyczne spojrzenie – spokojny szwajcarski scyzoryk z wysokim standardem szybkości i dbałości, bez reklam.",
        "fr": "Sugar Push n'est pas juste un autre calendrier de West Coast Swing. C'est une vision holistique – un couteau suisse serein, rapide, soigné et sans publicité.",
    },
    {
        "id": "07_outro",
        "tts_en": "Free, ad-free, and no account required. <short pause> Whether you dance down the street every week or travel across the globe: every floor matters. <short pause> Welcome to Sugar Push.",
        "tts_de": "Kostenlos, werbefrei und ohne Account-Zwang. <short pause> Egal, ob du jede Woche vor deiner Haustür tanzt oder einmal um die Welt reist: Jede Tanzfläche zählt. <short pause> Willkommen bei Sugar Push.",
        "en": "Free, ad-free, and no account required. Whether you dance down the street every week or travel across the globe: every floor matters. Welcome to Sugar Push.",
        "de": "Kostenlos, werbefrei und ohne Account-Zwang. Ob jede Woche vor deiner Haustür oder um die Welt: Jede Tanzfläche zählt. Willkommen bei Sugar Push.",
        "pl": "Za darmo, bez reklam i bez konta. Czy tańczysz co tydzień blisko domu, czy podróżujesz po świecie: liczy się każdy parkiet. Witaj w Sugar Push.",
        "fr": "Gratuit, sans pub et sans compte. Près de chez toi chaque semaine ou à l'autre bout du monde : chaque piste compte. Bienvenue sur Sugar Push.",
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


def inspect_wav(path, text):
    """Acoustic QA check to detect clipped endings or anomalous speaking speed."""
    with wave.open(path, "rb") as wf:
        sr = wf.getframerate()
        n = wf.getnframes()
        ch = wf.getnchannels()
        frames = wf.readframes(n)
    samples = struct.unpack(f"<{len(frames)//2}h", frames)
    mono = [s / 32768.0 for s in (samples[0::ch] if ch > 1 else samples)]
    dur = len(mono) / sr
    # Trailing 80ms RMS (should be near-silent if sentence finished cleanly)
    tail_n = max(1, int(sr * 0.08))
    tail = mono[-tail_n:]
    tail_rms = math.sqrt(sum(x * x for x in tail) / len(tail))
    # Leading 40ms RMS
    head_n = max(1, int(sr * 0.04))
    head = mono[:head_n]
    head_rms = math.sqrt(sum(x * x for x in head) / len(head))
    # Clean char count (excluding <short pause>)
    clean_text = text.replace("<short pause>", "").strip()
    cps = len(clean_text) / max(dur, 0.1)
    ok = (tail_rms < 0.035) and (head_rms < 0.05) and (7.5 <= cps <= 19.5)
    return {"dur": dur, "tail_rms": round(tail_rms, 4), "head_rms": round(head_rms, 4), "cps": round(cps, 2), "ok": ok}


meta_segs = []
for s in SEGMENTS:
    sid = s["id"]
    wav_path = os.path.join(OUT_DIR, f"{sid}.wav")
    text = s[f"tts_{LANG}"]
    must_gen = FORCE or (sid in ONLY_IDS) or not (os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000)
    if not must_gen:
        qa = inspect_wav(wav_path, text)
        print(f"[{LANG}] SKIP (cached) {sid}: {qa['dur']:.2f}s | tail_rms={qa['tail_rms']} | cps={qa['cps']} | ok={qa['ok']}", flush=True)
    else:
        for qa_try in range(1, 4):
            res = call_tts(text)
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
            qa = inspect_wav(wav_path, text)
            print(f"[{LANG}] GENERATED {sid} (try {qa_try}): {qa['dur']:.2f}s | tail_rms={qa['tail_rms']} | head_rms={qa['head_rms']} | cps={qa['cps']} | ok={qa['ok']}", flush=True)
            if qa["ok"]:
                break
            print(f"[{LANG}] QA flagged {sid} (possible clip/glitch), retrying...", flush=True)
            time.sleep(3)

    meta_segs.append({
        "id": sid,
        "wav": wav_path,
        "duration": qa["dur"],
        "qa": qa,
        "en": s["en"],
        "de": s["de"],
        "pl": s["pl"],
        "fr": s["fr"],
    })

total = sum(x["duration"] for x in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"[{LANG}] TOTAL SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
