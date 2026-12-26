import os, json, base64, urllib.request, urllib.error, subprocess, sys

OUT_DIR = "os.path.join(os.environ.get("OUT_DIR", "videos/calendar-feed"), "tts")"
os.makedirs(OUT_DIR, exist_ok=True)

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = "Freundlich, locker, natürliches Tempo, klar verständlich, sympathisch."

# (id, tts_text, subtitle_text)
SEGMENTS = [
    (
        "01_intro",
        "Hallo und willkommen bei Sugar Push! <short pause> In gut einer Minute zeige ich dir, wie du dir deinen ganz eigenen, dynamischen Kalender-Feed zusammenstellst – ideal für dich selbst oder für deine lokale Community.",
        "Hallo und willkommen bei Sugar Push! In gut einer Minute zeige ich dir, wie du dir deinen ganz eigenen, dynamischen Kalender-Feed zusammenstellst – ideal für dich selbst oder für deine lokale Community.",
    ),
    (
        "02_planner",
        "Auf sugarpush.dance findest du jetzt nicht nur große Festivals, sondern auch Socials und Pro-Events in ganz Europa. <short pause> Und das Beste: Jeder Filter im Event-Planer lässt sich direkt als Live-Kalender abonnieren.",
        "Auf sugarpush.dance findest du jetzt nicht nur große Festivals, sondern auch Socials und Pro-Events in ganz Europa. Und das Beste: Jeder Filter im Event-Planer lässt sich direkt als Live-Kalender abonnieren.",
    ),
    (
        "03_zurich",
        "Nehmen wir als Beispiel einfach mal Zürich. <short pause> Ich wähle Zürich als Standort und stelle den Umkreis auf hundert Kilometer ein – schon landen alle passenden Socials und Partys aus der Umgebung direkt im Planer.",
        "Nehmen wir als Beispiel einfach mal Zürich. Ich wähle Zürich als Standort und stelle den Umkreis auf 100 Kilometer ein – schon landen alle passenden Socials und Partys aus der Umgebung direkt im Planer.",
    ),
    (
        "04_pro_wsdc",
        "Pro-Events und WSDC-Events stehen ebenfalls auf Region, Kurse bleiben ausgeblendet. <short pause> Mit einem Blick in die Timeline siehst du sofort dreiundachtzig Termine: von lokalen Socials bis zu großen Events in der Nähe.",
        "Pro-Events und WSDC-Events stehen ebenfalls auf Region, Kurse bleiben ausgeblendet. Mit einem Blick in die Timeline siehst du sofort 83 Termine: von lokalen Socials bis zu großen Events in der Nähe.",
    ),
    (
        "05_map",
        "In der Kartenansicht erkennst du auf einen Blick, wie weit dein gewählter Umkreis reicht – über vierzehn Städte hinweg.",
        "In der Kartenansicht erkennst du auf einen Blick, wie weit dein gewählter Umkreis reicht – über 14 Städte hinweg.",
    ),
    (
        "06_modal",
        "Jetzt ein Klick auf Kalender abonnieren – und ganz oben erscheint deine persönliche Live-Auswahl. <short pause> Abonniere sie direkt in Apple Kalender oder Outlook, öffne sie in Google Kalender, oder kopiere die URL, um genau diesen Kalender in deiner Gruppe zu teilen.",
        "Jetzt ein Klick auf „Kalender abonnieren“ – und ganz oben erscheint deine persönliche Live-Auswahl. Abonniere sie direkt in Apple Kalender oder Outlook, öffne sie in Google Kalender, oder kopiere die URL, um genau diesen Kalender in deiner Gruppe zu teilen.",
    ),
    (
        "07_outro",
        "Neue oder geänderte Termine aktualisieren sich ganz automatisch. <short pause> Kostenlos und ohne Login – probier es einfach aus auf sugarpush.dance!",
        "Neue oder geänderte Termine aktualisieren sich ganz automatisch. Kostenlos und ohne Login – probier es einfach aus auf sugarpush.dance!",
    ),
]

def call_tts(text):
    payload = {
        "model": "models/gemini-3.8-flash-tts",
        "input": [
            {
                "type": "text",
                "text": text,
                "annotations": [
                    {
                        "type": "speech_metadata",
                        "style": STYLE,
                    }
                ],
            }
        ],
        "response_modalities": ["audio"],
        "generation_config": {
            "speech_config": [
                {"voice": VOICE_ID}
            ]
        },
    }
    req = urllib.request.Request(
        URL,
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=120) as resp:
        return json.loads(resp.read().decode("utf-8"))

def probe_duration(path):
    out = subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ]).decode().strip()
    return float(out)

meta = []
total = 0.0
for seg_id, tts_text, sub_text in SEGMENTS:
    wav_path = os.path.join(OUT_DIR, f"{seg_id}.wav")
    try:
        res = call_tts(tts_text)
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        print(f"ERROR on {seg_id}: HTTP {e.code} {body[:600]}")
        sys.exit(1)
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
        print(f"NO AUDIO on {seg_id}: {json.dumps(res)[:600]}")
        sys.exit(1)
    raw = base64.b64decode(audio_b64)
    with open(wav_path, "wb") as f:
        f.write(raw)
    dur = probe_duration(wav_path)
    total += dur
    print(f"{seg_id}: {dur:.2f}s ({len(raw)} bytes)")
    meta.append({"id": seg_id, "wav": wav_path, "duration": dur, "subtitle": sub_text})

with open(os.path.join(OUT_DIR, "meta.json"), "w", encoding="utf-8") as f:
    json.dump({"segments": meta, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"TOTAL SPEECH: {total:.2f}s")
