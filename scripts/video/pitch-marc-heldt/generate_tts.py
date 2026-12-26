import os, json, base64, urllib.request, urllib.error, subprocess, sys

BASE = os.environ.get("OUT_DIR", "videos/pitch-marc-heldt")
OUT_DIR = os.path.join(BASE, "tts")
os.makedirs(OUT_DIR, exist_ok=True)

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = "Begeistert, energiegeladen, warm und persönlich, zügiges aber klares Sprechtempo, authentisch und überzeugend."

SEGMENTS = [
    (
        "01_intro",
        "Hallo Marc! Schön, dass du dir kurz Zeit nimmst. <short pause> Du hast Interesse bekundet, bei Sugar Push vielleicht sogar als Partner einzusteigen – und genau dafür habe ich dir dieses kurze Video gemacht: mit Energie, mit echten Live-Zahlen und mit einem Ausblick, wohin wir das zusammen bringen können!",
        "Hallo Marc! Schön, dass du dir kurz Zeit nimmst. Du hast Interesse bekundet, bei Sugar Push vielleicht sogar als Partner einzusteigen – und genau dafür habe ich dir dieses kurze Video gemacht: mit Energie, mit echten Live-Zahlen und mit einem Ausblick, wohin wir das zusammen bringen können!",
    ),
    (
        "02_why_marc",
        "Warum spreche ich überhaupt mit dir? Ganz einfach: Wenn man in Deutschland, in der DACH-Region und weit darüber hinaus auf West Coast Swing schaut, kommt man an dir nicht vorbei. <short pause> Seit zweitausendzehn, als einer der ersten Europäer mit GSDTA- und Global-PDIA-Master-Zertifizierung, hast du über den ADTV, über deine Tanzschule und deine Events diesen Tanz hier mit aufgebaut. Und als US Open Champion zweitausenddreiundzwanzig stehst du selbst auf den größten Bühnen der Welt.",
        "Warum spreche ich überhaupt mit dir? Ganz einfach: Wenn man in Deutschland, in der DACH-Region und weit darüber hinaus auf West Coast Swing schaut, kommt man an dir nicht vorbei. Seit 2010, als einer der ersten Europäer mit GSDTA- und Global-PDIA-Master-Zertifizierung, hast du über den ADTV, über deine Tanzschule und deine Events diesen Tanz hier mit aufgebaut. Und als US Open Champion 2023 stehst du selbst auf den größten Bühnen der Welt.",
    ),
    (
        "03_map",
        "Und das sieht man direkt in unseren Daten! <short pause> Auf sugarpush.dance haben wir heute achthunderteinunddreißig aktive Events in vierunddreißig Ländern – davon dreihundert allein in Deutschland, siebenundsiebzig in der Schweiz, dazu Österreich, Frankreich, Großbritannien und ganz Europa. Überall da, wo West Coast Swing bei uns boomt, steckt auch deine Aufbauarbeit drin.",
        "Und das sieht man direkt in unseren Daten! Auf sugarpush.dance haben wir heute 831 aktive Events in 34 Ländern – davon 300 allein in Deutschland, 77 in der Schweiz, dazu Österreich, Frankreich, Großbritannien und ganz Europa. Überall da, wo West Coast Swing bei uns boomt, steckt auch deine Aufbauarbeit drin.",
    ),
    (
        "04_overview",
        "Sugar Push bringt all das an einem einzigen, ruhigen und werbefreien Ort zusammen: fast fünfhundert Socials und Partys, über sechzig Pro-Events und hundertachtundsechzig WSDC-Festivals weltweit – ohne Account-Zwang, zweisprachig auf Deutsch und Englisch, von Tänzern für Tänzer.",
        "Sugar Push bringt all das an einem einzigen, ruhigen und werbefreien Ort zusammen: fast 500 Socials und Partys, über 60 Pro-Events und 168 WSDC-Festivals weltweit – ohne Account-Zwang, zweisprachig auf Deutsch und Englisch, von Tänzern für Tänzer.",
    ),
    (
        "05_profile",
        "Schau dir an, wie das für dich persönlich aussieht: Du hast längst dein eigenes Pro-Profil auf Sugar Push – mit deinen Events von Dee-Town-Swing und dem OsterSwingDing in Düsseldorf über dein Workshopfestival bis hin zu deinen Wochenenden in Hannover, Hameln und Leipzig.",
        "Schau dir an, wie das für dich persönlich aussieht: Du hast längst dein eigenes Pro-Profil auf Sugar Push – mit deinen Events von D-TOWNSWING und dem OsterSwingDing in Düsseldorf über dein Workshopfestival bis hin zu deinen Wochenenden in Hannover, Hameln und Leipzig.",
    ),
    (
        "06_planner",
        "Für Tänzerinnen und Tänzer machen wir die Jahresplanung super leicht: Im Event-Planer filtern sie mit einem Klick nach ihrem Standort, Umkreis, Pro-Events oder WSDC-Festivals – sehen Überschneidungen sofort in der Timeline und abonnieren sich genau diese Auswahl als dynamischen Live-Kalender direkt in Apple, Google oder Outlook.",
        "Für Tänzerinnen und Tänzer machen wir die Jahresplanung super leicht: Im Event-Planer filtern sie mit einem Klick nach ihrem Standort, Umkreis, Pro-Events oder WSDC-Festivals – sehen Überschneidungen sofort in der Timeline und abonnieren sich genau diese Auswahl als dynamischen Live-Kalender direkt in Apple, Google oder Outlook.",
    ),
    (
        "07_organizers",
        "Und für Veranstalter – wie dich bei Dee-Town-Swing – läuft auf jeder Event-Seite unsere ruhige Pinnwand für Tickets und Partner-Suchen. Mit dem Baukasten bindest du genau dieses Live-Board per Ein-Klick-Snippet direkt in deine eigene Website ein – als volle Liste, kompakten Nudge oder einfachen Link.",
        "Und für Veranstalter – wie dich bei D-TOWNSWING – läuft auf jeder Event-Seite unsere ruhige Pinnwand für Tickets und Partner-Suchen. Mit dem Baukasten bindest du genau dieses Live-Board per Ein-Klick-Snippet direkt in deine eigene Website ein – als volle Liste, kompakten Nudge oder einfachen Link.",
    ),
    (
        "08_outlook_1",
        "Jetzt eine ehrliche Frage, die wir im neuen Jahr zusammen weiterdenken können: Wie kann man Sugar Push langfristig tragen – und damit auch fair Geld verdienen? <short pause> Das hier ist bewusst erst mal ein Ausblick und eine Ideensammlung: Erstens, Ticketverkäufe direkt über die Plattform oder eine kleine, faire Beteiligung pro Ticket. Zweitens – direkt an unsere Pinnwand anknüpfend – echte automatische Wartelisten! Heute müssen Teilnehmende sich nach einer Einigung ja trotzdem noch per E-Mail beim Veranstalter melden, um das Ticket umschreiben zu lassen. Stell dir vor, genau das baut sich künftig automatisch auf und wieder ab – deutlich weniger manueller Aufwand!",
        "Jetzt eine ehrliche Frage, die wir im neuen Jahr zusammen weiterdenken können: Wie kann man Sugar Push langfristig tragen – und damit auch fair Geld verdienen? Das hier ist bewusst erst mal ein Ausblick und eine Ideensammlung: Erstens, Ticketverkäufe direkt über die Plattform oder eine kleine, faire Beteiligung pro Ticket. Zweitens – direkt an unsere Pinnwand anknüpfend – echte automatische Wartelisten! Heute müssen Teilnehmende sich nach einer Einigung ja trotzdem noch per E-Mail beim Veranstalter melden, um das Ticket umschreiben zu lassen. Stell dir vor, genau das baut sich künftig automatisch auf und wieder ab – deutlich weniger manueller Aufwand!",
    ),
    (
        "09_outlook_2",
        "Und drittens: Je mehr echte Arbeit wir Veranstaltern abnehmen – von der Verwaltung über Rollen-Balance bis zur automatischen Umschreibung – desto selbstverständlicher wird ein schlankes, faires Preismodell: zum Beispiel zehn bis zwanzig Euro pro größerer Veranstaltung, um das komplette Event sauber über Sugar Push zu managen. Alles noch offen, alles gemeinsam ausarbeitbar!",
        "Und drittens: Je mehr echte Arbeit wir Veranstaltern abnehmen – von der Verwaltung über Rollen-Balance bis zur automatischen Umschreibung – desto selbstverständlicher wird ein schlankes, faires Preismodell: zum Beispiel 10 bis 20 Euro pro größerer Veranstaltung, um das komplette Event sauber über Sugar Push zu managen. Alles noch offen, alles gemeinsam ausarbeitbar!",
    ),
    (
        "10_outro",
        "Stell dir vor, was passiert, wenn deine Reichweite, dein Netzwerk und deine Erfahrung auf diese Plattform treffen! <short pause> Ich habe richtig Lust drauf, das gemeinsam groß zu machen. Mach deine aktuellen Termine erst mal entspannt fertig – und im neuen Jahr sprechen wir in Ruhe darüber, wie eine Partnerschaft konkret aussehen kann. Bis ganz bald, Marc!",
        "Stell dir vor, was passiert, wenn deine Reichweite, dein Netzwerk und deine Erfahrung auf diese Plattform treffen! Ich habe richtig Lust drauf, das gemeinsam groß zu machen. Mach deine aktuellen Termine erst mal entspannt fertig – und im neuen Jahr sprechen wir in Ruhe darüber, wie eine Partnerschaft konkret aussehen kann. Bis ganz bald, Marc!",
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
