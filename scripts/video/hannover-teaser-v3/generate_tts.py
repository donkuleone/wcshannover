import os, json, base64, urllib.request, urllib.error, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/hannover-teaser-v3")
OUT_DIR = os.path.join(BASE, "tts")
os.makedirs(OUT_DIR, exist_ok=True)

FORCE = "--force" in sys.argv
ONLY = None
if "--only" in sys.argv:
    idx = sys.argv.index("--only")
    if idx + 1 < len(sys.argv):
        ONLY = set(sys.argv[idx + 1].split(","))

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = "Freundlich, locker, dynamisches natürliches Tempo, klar verständlich, sympathisch."

# Exact 8 verbatim German segments from wcs-hannover-teaser-v2.mp4
# (id, slot_start, slot_end, tts_text, sub_de, sub_en, style_override)
SEGMENTS = [
    (
        "01_intro",
        1.05,
        12.90,
        "Du tanzt West Coast Swing – oder willst die Szene in Hannover und Europa auf einen Blick sehen? <short pause> Schau auf wcs-hannover.de: dein zentraler Treffpunkt für deinen Tanzkalender.",
        "Du tanzt West Coast Swing – oder willst die Szene in Hannover und Europa auf einen Blick sehen? Schau auf wcs-hannover.de: dein zentraler Treffpunkt für deinen Tanzkalender.",
        "Do you dance West Coast Swing – or want to see the scene in Hannover and Europe at a glance? Check out wcs-hannover.de: the central community hub for planning your dance calendar.",
        None,
    ),
    (
        "02_local",
        13.45,
        26.85,
        "Finde alles aus deiner lokalen Szene an einem Ort: wöchentliche Kurse, offene Socials, Workshops und Partys. <short pause> Filtere in Sekunden nach Kategorie und Entfernung – oder entdecke alles direkt auf der interaktiven Karte.",
        "Finde alles aus deiner lokalen Szene an einem Ort: wöchentliche Kurse, offene Socials, Workshops und Partys. Filtere in Sekunden nach Kategorie und Entfernung – oder entdecke alles direkt auf der interaktiven Karte.",
        "Find everything from your local scene in one place: weekly classes, open socials, workshops and parties. Filter in seconds by category, distance, or explore directly on the interactive event map.",
        None,
    ),
    (
        "03_wsdc_pro",
        27.35,
        40.85,
        "Lust weiterzureisen? Schalte deutschlandweite Pro-Events und offizielle W-S-D-C-Festivals in ganz Europa – oder sogar weltweit – dazu. <short pause> Inklusive Pro-Lineup, Ticketstatus und direktem Anmeldelink.",
        "Lust weiterzureisen? Schalte deutschlandweite Pro-Events und offizielle WSDC-Festivals in ganz Europa – oder sogar weltweit – dazu. Inklusive Pro-Lineup, Ticketstatus und direktem Anmeldelink.",
        "Ready to travel further? Enable nationwide Pro Events and official WSDC festivals across Europe – or even worldwide. Including full Pro lineups, ticket status badges, and direct registration links.",
        None,
    ),
    (
        "04_timeline",
        41.35,
        55.20,
        "Für deine Jahresplanung hilft die Timeline mit automatischer Konflikterkennung. <short pause> Ein Klick auf Nur Konflikte zeigt konkurrierende Festivals, Workshops und Partys – praktisch für Tänzerinnen, Tänzer und Veranstalter.",
        "Für deine Jahresplanung hilft die Timeline mit automatischer Konflikterkennung. Ein Klick auf „Nur Konflikte“ zeigt konkurrierende Festivals, Workshops und Partys – praktisch für Tänzerinnen, Tänzer und Veranstalter.",
        'For your yearly planning, use the timeline with automatic overlap detection. One click on "Overlaps only" highlights competing festivals, workshops and parties – great for dancers and organizers.',
        None,
    ),
    (
        "05_submit_flyer",
        55.85,
        73.30,
        "Du organisierst selbst ein Event oder hast einen neuen Termin entdeckt? <short pause> Öffne Veranstaltung melden und teil den Formularlink direkt in deiner Tanzgruppe – oder zieh einfach deinen Flyer rein. Alle Infos werden automatisch ausgelesen und in der Live-Vorschau angezeigt.",
        "Du organisierst selbst ein Event oder hast einen neuen Termin entdeckt? Öffne „Veranstaltung melden“ und teil den Formularlink direkt in deiner Tanzgruppe – oder zieh einfach deinen Flyer rein. Alle Infos werden automatisch ausgelesen und in der Live-Vorschau angezeigt.",
        'Organizing an event or spotted a new date? Open "Submit event" and share the form link right in your dance group – or simply drag & drop your event flyer. All details are extracted automatically and shown in the live preview.',
        None,
    ),
    (
        "06_bilingual",
        73.60,
        87.20,
        "Auch für internationale Gäste ideal: Oben rechts jederzeit zwischen Deutsch und Englisch wechseln. <short pause> Nicht nur die Oberfläche schaltet um – auch lokale Eventbeschreibungen und Highlights in Hannover sind komplett übersetzt.",
        "Auch für internationale Gäste ideal: Oben rechts jederzeit zwischen Deutsch und Englisch wechseln. Nicht nur die Oberfläche schaltet um – auch lokale Eventbeschreibungen und Highlights in Hannover sind komplett übersetzt.",
        "Great for international guests too: switch between German and English anytime in the top right. Not only the interface switches – even local Hannover event descriptions and highlights are fully translated.",
        None,
    ),
    (
        "07_extras",
        88.00,
        100.55,
        "Dazu praktische Alltags-Extras: Gefilterte Kalender direkt aufs Handy abonnieren, lokale Vereine und Tanzschulen vergleichen – oder deine Lieblingssongs live mit dem integrierten BPM-Zähler messen.",
        "Dazu praktische Alltags-Extras: Gefilterte Kalender direkt aufs Handy abonnieren, lokale Vereine und Tanzschulen vergleichen – oder deine Lieblingssongs live mit dem integrierten BPM-Zähler messen.",
        "Plus handy everyday extras: subscribe filtered calendars straight to your phone, compare local clubs and schools – or measure your favorite tracks live with the built-in BPM counter.",
        None,
    ),
    (
        "08_outro",
        100.75,
        111.50,
        "Kostenlos, werbefrei und von der Community für die Community. <short pause> Jetzt ausprobieren auf wcs-hannover.de. Wir sehen uns auf der Tanzfläche!",
        "Kostenlos, werbefrei und von der Community für die Community. Jetzt ausprobieren auf wcs-hannover.de. Wir sehen uns auf der Tanzfläche!",
        "Free, ad-free, and built by the community for the community. Try it now at wcs-hannover.de – see you on the dance floor!",
        None,
    ),
]


def call_tts(text, style):
    payload = {
        "model": "models/gemini-3.8-flash-tts",
        "input": [
            {
                "type": "text",
                "text": text,
                "annotations": [
                    {
                        "type": "speech_metadata",
                        "style": style,
                    }
                ],
            }
        ],
        "response_modalities": ["audio"],
        "generation_config": {
            "speech_config": [{"voice": VOICE_ID}]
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
        "-of", "default=noprint_wrappers=1:nokey=1", path,
    ]).decode().strip()
    return float(out)


def trim_silence(src_path, dst_path):
    """Trim leading and trailing pure silence (<-48 dB) while keeping tiny padding."""
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", src_path,
        "-af",
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:"
        "detection=peak,areverse,"
        "silenceremove=start_periods=1:start_duration=0.02:start_threshold=-48dB:"
        "detection=peak,areverse,"
        "apad=pad_dur=0.04",
        "-ac", "1", "-ar", "48000", "-sample_fmt", "s16", dst_path,
    ])


meta = []
total = 0.0
for seg_id, slot_start, slot_end, tts_text, sub_de, sub_en, style_ovr in SEGMENTS:
    raw_wav = os.path.join(OUT_DIR, f"{seg_id}.raw.wav")
    clean_wav = os.path.join(OUT_DIR, f"{seg_id}.wav")
    slot_dur = slot_end - slot_start
    should_gen = (
        (ONLY is None and (FORCE or not os.path.exists(clean_wav)))
        or (ONLY is not None and seg_id in ONLY)
    )
    if should_gen:
        style = style_ovr or STYLE
        print(f"Generating {seg_id} (slot {slot_dur:.2f}s)...", flush=True)
        for attempt in range(3):
            try:
                res = call_tts(tts_text, style)
                break
            except urllib.error.HTTPError as e:
                body = e.read().decode("utf-8", errors="replace")
                print(f"  HTTP {e.code} on {seg_id} (attempt {attempt + 1}): {body[:400]}", flush=True)
                if e.code in (429, 500, 502, 503, 504) and attempt < 2:
                    time.sleep(3 * (attempt + 1))
                    continue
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
            print(f"NO AUDIO on {seg_id}: {json.dumps(res)[:600]}", flush=True)
            sys.exit(1)
        raw = base64.b64decode(audio_b64)
        with open(raw_wav, "wb") as f:
            f.write(raw)
        trim_silence(raw_wav, clean_wav)
        time.sleep(0.6)
    elif not os.path.exists(clean_wav):
        print(f"MISSING {clean_wav}", flush=True)
        sys.exit(1)

    dur = probe_duration(clean_wav)
    ratio = dur / slot_dur
    total += dur
    flag = "OK" if ratio <= 1.0 else (f"SLIGHT_FAST ({ratio:.2f}x)" if ratio <= 1.12 else f"TOO_LONG ({ratio:.2f}x)")
    print(f"  {seg_id}: speech={dur:.2f}s  slot={slot_dur:.2f}s [{slot_start:.2f}-{slot_end:.2f}]  ratio={ratio:.2f}x  [{flag}]", flush=True)
    meta.append({
        "id": seg_id,
        "wav": clean_wav,
        "duration": dur,
        "slot_start": slot_start,
        "slot_end": slot_end,
        "sub_de": sub_de,
        "sub_en": sub_en,
    })

meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"voice_id": VOICE_ID, "segments": meta, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"TOTAL SPEECH: {total:.2f}s -> saved {meta_path}")
