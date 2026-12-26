import os, json, base64, urllib.request, urllib.error, subprocess, sys

BASE = os.environ.get("OUT_DIR", "videos/calendar-feed-en")
OUT_DIR = os.path.join(BASE, "tts")
os.makedirs(OUT_DIR, exist_ok=True)

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = "Warm, friendly, natural English pace, clear and relaxed."

SEGMENTS = [
    (
        "01_intro",
        "Hi and welcome to Sugar Push! <short pause> In just over a minute, I will show you how to build your own dynamic calendar feed – perfect for yourself or for your local community.",
        "Hi and welcome to Sugar Push! In just over a minute, I will show you how to build your own dynamic calendar feed – perfect for yourself or for your local community.",
    ),
    (
        "02_planner",
        "On sugarpush.dance, you now find not only major festivals, but also socials and pro events across Europe. <short pause> And best of all: every filter in the event planner can be subscribed to as a live calendar.",
        "On sugarpush.dance, you now find not only major festivals, but also socials and pro events across Europe. And best of all: every filter in the event planner can be subscribed to as a live calendar.",
    ),
    (
        "03_zurich",
        "Let us take Zurich as an example. <short pause> I pick Zurich as my home city and set the radius to one hundred kilometers – right away, all matching socials and parties nearby appear in the planner.",
        "Let us take Zurich as an example. I pick Zurich as my home city and set the radius to 100 kilometers – right away, all matching socials and parties nearby appear in the planner.",
    ),
    (
        "04_pro_wsdc",
        "Pro events and WSDC events are also set to nearby, while regular classes stay hidden. <short pause> Scroll down the timeline and you instantly see eighty-three events: from local socials to big weekends close by.",
        "Pro events and WSDC events are also set to nearby, while regular classes stay hidden. Scroll down the timeline and you instantly see 83 events: from local socials to big weekends close by.",
    ),
    (
        "05_map",
        "Switch to the map view and you immediately see how far your radius reaches – across fourteen cities.",
        "Switch to the map view and you immediately see how far your radius reaches – across 14 cities.",
    ),
    (
        "06_modal",
        "One click on Subscribe to calendar – and your personal live selection appears right at the top. <short pause> Subscribe in Apple Calendar or Outlook, open it in Google Calendar, or copy the URL to share this exact calendar with your group.",
        "One click on “Subscribe to calendar” – and your personal live selection appears right at the top. Subscribe in Apple Calendar or Outlook, open it in Google Calendar, or copy the URL to share this exact calendar with your group.",
    ),
    (
        "07_outro",
        "New or updated events sync automatically. <short pause> Free and with no login required – give it a try on sugarpush.dance!",
        "New or updated events sync automatically. Free and with no login required – give it a try on sugarpush.dance!",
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
