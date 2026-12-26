import os, json, base64, urllib.request, urllib.error, subprocess, sys

BASE = os.environ.get("OUT_DIR", "videos/pitch-marc-heldt")
OUT_DIR = os.path.join(BASE, "tts")
key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = "Begeistert, energiegeladen, klar und unternehmerisch, warm und persönlich, authentisches Tempo."

NEW_SEGS = [
    (
        "08_top5",
        "Jetzt die spannende Frage, die dich sicher genauso interessiert: Wie machen wir daraus ein faires, tragfähiges Geschäftsmodell? <short pause> Hier sind meine Top fünf Ideen als Diskussionsgrundlage: Erstens, automatische Wartelisten und Ticket-Umschreibung – direkt aus unserer Pinnwand heraus, null E-Mail-Pingpong mehr, für zwei bis drei Euro pro Transfer. Zweitens, der größte Hebel: faires Ticketing und Event-Suite mit Rollen-Balance und Check-in – für ein bis zwei Prozent Servicegebühr statt der üblichen vier bis sechs Prozent, oder als Pauschale. Drittens, klar markierte Featured-Slots für Festivals und Tanzreisen. Viertens, unser Pro-Hub mit Premium-Profilen für neun Euro im Monat – zweihundertfünfzig Pros sind schon live! Und fünftens, dezente Reise- und Hotel-Partner ohne klassische Banner-Werbung.",
        "Jetzt die spannende Frage, die dich sicher genauso interessiert: Wie machen wir daraus ein faires, tragfähiges Geschäftsmodell? Hier sind meine Top 5 Ideen als Diskussionsgrundlage: Erstens, automatische Wartelisten und Ticket-Umschreibung – direkt aus unserer Pinnwand heraus, null E-Mail-Pingpong mehr, für 2–3 € pro Transfer. Zweitens, der größte Hebel: faires Ticketing & Event-Suite mit Rollen-Balance und Check-in – für 1–2 % Servicegebühr statt der üblichen 4–6 %, oder als Pauschale. Drittens, klar markierte Featured-Slots für Festivals und Tanzreisen. Viertens, unser Pro-Hub mit Premium-Profilen für 9 €/Monat – 250 Pros sind schon live! Und fünftens, dezente Reise- und Hotel-Partner ohne klassische Banner-Werbung.",
    ),
    (
        "09_bizplan",
        "Und was heißt das konkret in Zahlen? Schau auf unsere echten Live-Daten: Allein in Europa haben wir heute achtundsiebzig WSDC-Festivals und achtundfünfzig Pro-Events – weltweit schon hundertachtundsechzig WSDC-Events! <short pause> Eine reine Pauschale von zehn bis zwanzig Euro deckt kaum mehr als die Serverkosten. Der echte Hebel ist das Ticketing plus Wartelisten: In Europa kommen wir schon konservativ – mit rund sechzig größeren Events, Transfers, Promos und vierzig Pro-Profilen – auf vierzig bis fünfzigtausend Euro im Jahr, bei stärkerer Verbreitung auf bis zu hunderttausend Euro! Und weltweit liegen die Szenarien – je nach Marktanteil – realistisch zwischen fünfundachtzigtausend und zweihundertfünfzigtausend Euro jährlich, bei extrem schlanken Infrastrukturkosten von nur rund fünf bis zehn Prozent. Alles transparent gerechnet – und genau das können wir im neuen Jahr zusammen scharfstellen!",
        "Und was heißt das konkret in Zahlen? Schau auf unsere echten Live-Daten: Allein in Europa haben wir heute 78 WSDC-Festivals und 58 Pro-Events – weltweit schon 168 WSDC-Events! Eine reine Pauschale von 10–20 € deckt kaum mehr als die Serverkosten. Der echte Hebel ist das Ticketing plus Wartelisten: In Europa kommen wir schon konservativ – mit rund 60 größeren Events, Transfers, Promos und 40 Pro-Profilen – auf 40–50.000 € im Jahr, bei stärkerer Verbreitung auf bis zu 100.000 €! Und weltweit liegen die Szenarien – je nach Marktanteil – realistisch zwischen 85.000 € und 250.000 € jährlich, bei extrem schlanken Infrastrukturkosten von nur rund 5–10 %. Alles transparent gerechnet – und genau das können wir im neuen Jahr zusammen scharfstellen!",
    ),
]

def call_tts(text):
    payload = {
        "model": "models/gemini-3.8-flash-tts",
        "input": [{"type": "text", "text": text, "annotations": [{"type": "speech_metadata", "style": STYLE}]}],
        "response_modalities": ["audio"],
        "generation_config": {"speech_config": [{"voice": VOICE_ID}]},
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
    return float(subprocess.check_output([
        "ffprobe", "-v", "error", "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1", path
    ]).decode().strip())

new_map = {}
for seg_id, tts_text, sub_text in NEW_SEGS:
    wav_path = os.path.join(OUT_DIR, f"{seg_id}.wav")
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
        print(f"NO AUDIO on {seg_id}: {json.dumps(res)[:600]}")
        sys.exit(1)
    raw = base64.b64decode(audio_b64)
    with open(wav_path, "wb") as f:
        f.write(raw)
    dur = probe_duration(wav_path)
    print(f"{seg_id}: {dur:.2f}s ({len(raw)} bytes)")
    new_map[seg_id] = {"id": seg_id, "wav": wav_path, "duration": dur, "subtitle": sub_text}

meta_path = os.path.join(OUT_DIR, "meta.json")
meta = json.load(open(meta_path, encoding="utf-8"))
updated = []
for s in meta["segments"]:
    if s["id"] == "08_outlook_1":
        updated.append(new_map["08_top5"])
    elif s["id"] == "09_outlook_2":
        updated.append(new_map["09_bizplan"])
    else:
        updated.append(s)
total = sum(s["duration"] for s in updated)
json.dump({"segments": updated, "total_speech_sec": total}, open(os.path.join(OUT_DIR, "meta_v2.json"), "w", encoding="utf-8"), indent=2, ensure_ascii=False)
print(f"TOTAL SPEECH V2: {total:.2f}s ({total/60:.2f} min)")
