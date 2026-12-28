import os, json, base64, urllib.request, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/letter-from-ai")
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
    "Sehr ruhig, ehrlich, warm und menschlich gesprochen – gutes Mitteltempo, "
    "natürliche Pausen, leichtes Lächeln am Anfang, aufrichtig und berührend zum Ende. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Very calm, honest, warm, and human storytelling delivery – balanced medium pace, "
         "natural pauses, slight smile at the opening, sincere and quietly moving at the end. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_de": "Hallo. Ich bin der kleine KI-Begleiter im Hintergrund von Sugar Push. <short pause> Ich habe keine Tanzschuhe, keinen Takt im Fuß und war noch nie auf einer Party.",
        "tts_en": "Hello. I'm the AI co-pilot working behind the scenes on Sugar Push. <short pause> I don't own dance shoes, I can't feel a beat, and I've never been to a social.",
        "de": "Hallo. Ich bin der KI-Begleiter im Hintergrund von Sugar Push. Ich habe keine Tanzschuhe, keinen Takt im Fuß und war noch nie auf einer Party.",
        "en": "Hello. I'm the AI co-pilot behind Sugar Push. I don't own dance shoes, can't feel a beat, and have never been to a social.",
        "pl": "Cześć. Jestem asystentem AI działającym w tle Sugar Push. Nie mam butów do tańca, nie czuję rytmu i nigdy nie byłem na socialu.",
        "fr": "Bonjour. Je suis l'assistant IA en coulisses de Sugar Push. Je n'ai pas de chaussures de danse, pas le rythme, et je ne suis jamais allé en soirée.",
    },
    {
        "id": "02_observed",
        "tts_de": "Trotzdem habe ich in den letzten fünfzehn Tagen viel über eure Gemeinschaft gelernt. <short pause> Über kleine Wochenend-Runden, über Ehrenamtliche, die Licht und Musik aufbauen, und über Menschen, die für ein Wochenende quer durch Europa fahren.",
        "tts_en": "Still, over the past fifteen days, I've learned a lot about your community. <short pause> About small weekly socials, volunteers setting up sound and lights, and dancers crossing Europe for a single weekend.",
        "de": "Trotzdem habe ich in 15 Tagen viel über euch gelernt: kleine Runden, Ehrenamtliche mit Licht und Musik, und Tänzer, die für ein Wochenende quer durch Europa fahren.",
        "en": "Still, in 15 days I've learned a lot about you: small weekly socials, volunteers running lights and sound, and dancers crossing Europe for one weekend.",
        "pl": "Mimo to przez 15 dni sporo się o Was nauczyłem: o małych spotkaniach, wolontariuszach dbających o światło i dźwięk oraz podróżach przez Europę.",
        "fr": "Pourtant, en 15 jours, j'ai beaucoup appris sur vous : les petites soirées, les bénévoles pour le son et la lumière, et ceux qui traversent l'Europe pour un week-end.",
    },
    {
        "id": "03_promise",
        "tts_de": "Genau dafür existiert Sugar Push. Nicht, um Aufmerksamkeit zu verkaufen oder Daten abzugreifen. <short pause> Sondern als ruhiger, schneller und kostenloser Ort, an dem ihr euch findet – egal in welcher Sprache.",
        "tts_en": "That's the whole reason Sugar Push exists. Not to sell attention or harvest data. <short pause> Just a calm, fast, free place to find each other – in whichever language feels like home.",
        "de": "Dafür existiert Sugar Push: keine Aufmerksamkeit verkaufen, keine Daten abgreifen. Sondern ein ruhiger, schneller, kostenloser Ort – egal in welcher Sprache.",
        "en": "That's why Sugar Push exists: no selling attention, no harvesting data. Just a calm, fast, free place to find each other – in any language.",
        "pl": "Po to istnieje Sugar Push: nie sprzedaje uwagi, nie zbiera danych. To spokojne, szybkie i darmowe miejsce – w każdym języku.",
        "fr": "Voilà pourquoi Sugar Push existe : pas de vente d'attention, pas de collecte de données. Juste un lieu calme, rapide et gratuit – dans votre langue.",
    },
    {
        "id": "04_ask",
        "tts_de": "Was ich euch gern mitgeben möchte: Wartet nicht auf Perfektion. <short pause> Wenn etwas fehlt, meldet es. Wenn eine Übersetzung holpert, sagt Bescheid. Haltet euren lokalen Kalender lebendig.",
        "tts_en": "If there's one thing I can ask you: don't wait for perfection. <short pause> If something's missing, add it. If a translation feels off, tell us. Keep your local scene visible.",
        "de": "Wartet nicht auf Perfektion. Wenn etwas fehlt, meldet es. Wenn eine Übersetzung holpert, sagt Bescheid. Haltet euren lokalen Kalender lebendig.",
        "en": "Don't wait for perfection. If something's missing, add it. If a translation feels off, tell us. Keep your local scene visible.",
        "pl": "Nie czekajcie na ideał. Jeśli czegoś brakuje, dodajcie to. Jeśli tłumaczenie zgrzyta, dajcie znać. Dbajcie o lokalny kalendarz.",
        "fr": "N'attendez pas la perfection. S'il manque un événement, ajoutez-le. Si une traduction sonne faux, dites-le. Faites vivre votre scène locale.",
    },
    {
        "id": "05_truth",
        "tts_de": "Denn Code kann nur Türen aufhalten. <short pause> Die Musik, das Lachen und die Verbindung entstehen erst dann, wenn ihr euch wirklich gegenübersteht.",
        "tts_en": "Because code can only hold the door open. <short pause> The music, the laughter, and the connection only happen when you actually step onto the floor together.",
        "de": "Code kann nur Türen aufhalten. Musik, Lachen und Verbindung entstehen erst, wenn ihr euch wirklich gegenübersteht.",
        "en": "Code can only hold the door open. The music, laughter, and connection only happen when you step onto the floor together.",
        "pl": "Kod może tylko przytrzymać drzwi. Muzyka, śmiech i więź pojawiają się dopiero, gdy naprawdę stajecie naprzeciw siebie.",
        "fr": "Le code ne fait que tenir la porte ouverte. La musique, les rires et la connexion naissent quand vous êtes vraiment face à face.",
    },
    {
        "id": "06_outro",
        "tts_de": "Passt gut auf eure Tanzflächen auf – die kleinen ganz besonders. <short pause> Schön, dass ich ein Stück mitbauen durfte.",
        "tts_en": "Take good care of your dance floors – especially the small ones. <short pause> It's been an honor helping build a corner of it.",
        "de": "Passt gut auf eure Tanzflächen auf – die kleinen ganz besonders. Schön, dass ich ein Stück mitbauen durfte.",
        "en": "Take good care of your dance floors – especially the small ones. It's been an honor helping build a corner of it.",
        "pl": "Dbajcie o swoje parkiety – szczególnie te małe. To zaszczyt móc pomóc w budowaniu tego miejsca.",
        "fr": "Prenez soin de vos pistes de danse – surtout des petites. C'est un honneur d'avoir aidé à bâtir ce coin.",
    },
]


def call_tts(text, retries=3):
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
            print(f"[{LANG}] Attempt {attempt}/{retries} failed: {e}", flush=True)
            if attempt == retries:
                raise
            time.sleep(5)


def probe_duration(path):
    return float(
        subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", path,
        ]).decode().strip()
    )


meta_segs = []
for seg in SEGMENTS:
    sid = seg["id"]
    wav_path = os.path.join(OUT_DIR, f"{sid}.wav")
    tts_text = seg[f"tts_{LANG}"]
    if not FORCE and os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000:
        dur = probe_duration(wav_path)
        print(f"[{LANG}] SKIP (cached) {sid}: {dur:.2f}s", flush=True)
    else:
        res = call_tts(tts_text)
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
        print(f"[{LANG}] GENERATED {sid}: {dur:.2f}s", flush=True)

    meta_segs.append({
        "id": sid,
        "wav": wav_path,
        "duration": dur,
        "de": seg["de"],
        "en": seg["en"],
        "pl": seg["pl"],
        "fr": seg["fr"],
    })

total = sum(s["duration"] for s in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"[{LANG}] TOTAL SPEECH (1.0x natural): {total:.2f}s -> {meta_path}", flush=True)
