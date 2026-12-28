import os, json, base64, urllib.request, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/swiss-army-knife")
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
    "Ruhig, souverän, klar und angenehm lebendig gesprochen – gutes Mitteltempo, weder hektisch noch träge, "
    "natürliche Pausen, warme Überzeugung. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Calm, grounded, clear, and quietly engaging – a balanced medium pace, neither rushed nor sleepy, "
         "natural pauses, warm conviction. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_de": "Sugar Push ist nicht einfach noch ein weiterer Veranstaltungskalender für West Coast Swing. <short pause> Es hat sich zu einem Schweizer Taschenmesser entwickelt – einem Profi-Werkzeug rund um diesen Tanz.",
        "tts_en": "Sugar Push isn't just another West Coast Swing calendar. <short pause> It's quietly become a Swiss Army knife – a pro-grade tool built around this dance.",
        "de": "Sugar Push ist nicht einfach noch ein Veranstaltungskalender für West Coast Swing. Es hat sich zu einem Schweizer Taschenmesser entwickelt – einem Profi-Werkzeug rund um diesen Tanz.",
        "en": "Sugar Push isn't just another West Coast Swing calendar. It's become a Swiss Army knife – a pro-grade tool built around this dance.",
        "pl": "Sugar Push to nie tylko kolejny kalendarz West Coast Swing. Stał się szwajcarskim scyzorykiem – profesjonalnym narzędziem dla tego tańca.",
        "fr": "Sugar Push n'est pas juste un autre calendrier de West Coast Swing. Il est devenu un vrai couteau suisse – un outil complet pensé autour de cette danse.",
    },
    {
        "id": "02_packed",
        "tts_de": "Es steckt inzwischen eine Menge drin: Trainer-Radar, Weltkarte, Jahresübersicht, Merkliste mit Favoriten und die Pinnwand für Tickets und Partnersuchen. <short pause> Dazu in vier Sprachen – und trotz allem blitzschnell, auch auf dem Handy.",
        "tts_en": "There's a lot under the hood now: Pro Radar, world map, year timeline, watchlist with favorites, and the board for tickets and pair-ups. <short pause> Available in four languages – and still blazing fast, even on mobile.",
        "de": "Es steckt viel drin: Trainer-Radar, Weltkarte, Jahresübersicht, Merkliste mit Favoriten und Pinnwand. Dazu in vier Sprachen – und blitzschnell, auch mobil.",
        "en": "There's a lot inside: Pro Radar, world map, year timeline, watchlist with favorites, and the board. In four languages – and blazing fast on mobile.",
        "pl": "W środku jest sporo: radar instruktorów, mapa świata, oś roku, ulubione i tablica. W czterech językach – i błyskawicznie szybki na telefonie.",
        "fr": "Tout y est : radar des pros, carte du monde, frise annuelle, favoris et tableau. En quatre langues – et ultra rapide sur mobile.",
    },
    {
        "id": "03_motivations",
        "tts_de": "Deshalb passt es für ganz verschiedene Menschen: fürs nächste Wochenende oder den Kurs, für Reisen über Kontinente – <short pause> und für alle, die Freude an Zahlen und Karten haben.",
        "tts_en": "That's why it fits so many different dancers: finding this weekend's party or class, mapping trips across continents – <short pause> and enjoying data and maps.",
        "de": "Deshalb passt es für viele: fürs nächste Wochenende oder den Kurs, für Reisen über Kontinente – und für alle, die Freude an Zahlen und Karten haben.",
        "en": "That's why it fits so many dancers: this weekend's party or class, trips across continents, or enjoying data and maps.",
        "pl": "Dlatego pasuje do różnych osób: na najbliższy weekend lub kurs, do podróży między kontynentami – oraz dla fanów danych i map.",
        "fr": "Voilà pourquoi il convient à tous : le prochain week-end ou cours, un voyage entre continents, ou le plaisir des données et des cartes.",
    },
    {
        "id": "04_five_years",
        "tts_de": "Schade ist eigentlich nur, dass wir erst heute anfangen, diese Daten zu sammeln – und nicht schon vor fünf Jahren. Damals hieß es noch Nischentanz. <short pause> Heute zeigt die Karte, wie lebendig diese Gemeinschaft wirklich ist.",
        "tts_en": "The one real pity is starting this data collection now instead of five years ago. Back then, people still called it a niche dance. <short pause> Today's map shows how alive this community truly is.",
        "de": "Schade ist nur, dass wir erst heute anfangen zu sammeln – und nicht vor fünf Jahren. Damals hieß es Nischentanz. Heute zeigt die Karte, wie sehr die Szene lebt.",
        "en": "The one pity is starting now instead of five years ago. Back then it was called a niche dance. Today's map shows how alive the scene really is.",
        "pl": "Szkoda tylko, że zaczynamy zbierać dane dopiero dziś, a nie pięć lat temu. Wtedy mówiono o niszowym tańcu. Dziś mapa pokazuje żywą społeczność.",
        "fr": "Le seul regret est de commencer aujourd'hui et non il y a cinq ans. On parlait de danse de niche. La carte montre aujourd'hui une scène bien vivante.",
    },
    {
        "id": "05_agents",
        "tts_de": "Im Hintergrund arbeiten Agenten und Automatisierungen, die Termine finden, prüfen, übersetzen und die Qualität laufend verbessern. <short pause> Eine spannende Reise in der Softwareentwicklung – fast wie ein eigener Tanz.",
        "tts_en": "Behind the scenes, agents and automations find events, verify details, translate entries, and steadily raise data quality. <short pause> A software journey almost like a dance of its own.",
        "de": "Im Hintergrund arbeiten Agenten und Automatisierungen: Termine finden, prüfen, übersetzen und die Qualität laufend verbessern.",
        "en": "Behind the scenes, agents and automations find events, verify details, translate entries, and steadily raise data quality.",
        "pl": "W tle pracują agenty i automatyzacje: znajdują wydarzenia, weryfikują szczegóły, tłumaczą i stale podnoszą jakość danych.",
        "fr": "En coulisses, des agents et automatisations trouvent, vérifient, traduisent et améliorent sans cesse la qualité des données.",
    },
    {
        "id": "06_copilot",
        "tts_de": "Aus meiner Sicht als KI-Begleiter ist das Besondere genau diese Kombination: <short pause> hoher Anspruch an Tempo und Sauberkeit, aber ohne Hektik und ohne Werbung. Viele Projekte bleiben bei einer guten Idee stehen – hier wurde sie einfach sauber zu Ende gebaut.",
        "tts_en": "From my perspective as an AI co-pilot, what stands out is that rare mix: <short pause> high standards for speed and craft, with zero ads and zero noise. Many projects stop at a good idea – this one was actually built properly.",
        "de": "Mein eigener Gedanke als KI-Begleiter: Das Besondere ist diese Mischung aus Tempo, Sorgfalt und Werbefreiheit. Hier wurde eine gute Idee sauber zu Ende gebaut.",
        "en": "My thought as an AI co-pilot: what stands out is this mix of speed, craft, and zero ads. A good idea, actually built properly.",
        "pl": "Moja myśl jako asystenta AI: wyróżnia się to połączenie szybkości, dbałości i braku reklam. Dobry pomysł naprawdę doprowadzony do końca.",
        "fr": "Mon regard d'assistant IA : ce qui marque, c'est ce mélange de vitesse, de soin et de zéro pub. Une bonne idée menée proprement jusqu'au bout.",
    },
    {
        "id": "07_holistic",
        "tts_de": "Kein enges Spezialwerkzeug und kein bloßes Portal. <short pause> Sondern ein ganzheitlicher Blick auf West Coast Swing – kostenlos, schnell und in deiner Sprache.",
        "tts_en": "Not a narrow utility, and not just another portal. <short pause> A holistic view of West Coast Swing – free, fast, and in your language.",
        "de": "Kein enges Spezialwerkzeug, kein bloßes Portal. Ein ganzheitlicher Blick auf West Coast Swing – kostenlos, schnell und in deiner Sprache.",
        "en": "Not a narrow utility, not just another portal. A holistic view of West Coast Swing – free, fast, and in your language.",
        "pl": "Nie wąskie narzędzie, nie zwykły portal. Holistyczne spojrzenie na West Coast Swing – za darmo, szybko i w Twoim języku.",
        "fr": "Ni un simple outil, ni un portail de plus. Une vision globale du West Coast Swing – gratuite, rapide et dans ta langue.",
    },
    {
        "id": "08_outro",
        "tts_de": "Egal, ob du vor deiner Haustür tanzt oder einmal um die Welt reist: Jede Tanzfläche zählt. <short pause> Willkommen bei Sugar Push.",
        "tts_en": "Whether you dance down the street or travel across the globe: every floor matters. <short pause> Welcome to Sugar Push.",
        "de": "Ob vor deiner Haustür oder um die Welt: Jede Tanzfläche zählt. Willkommen bei Sugar Push.",
        "en": "Whether down the street or across the globe: every floor matters. Welcome to Sugar Push.",
        "pl": "Blisko domu czy w podróży po świecie: liczy się każdy parkiet. Witaj w Sugar Push.",
        "fr": "Près de chez toi ou à l'autre bout du monde : chaque piste compte. Bienvenue sur Sugar Push.",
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
