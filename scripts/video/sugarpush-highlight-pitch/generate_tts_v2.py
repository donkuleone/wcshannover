import os, json, base64, urllib.request, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/sugarpush-highlight-pitch-v2")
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
    "Sehr ruhig, entspannt, unaufgeregt und trocken-sympathisch gesprochen, "
    "keine Hektik, natürliche Pausen, dezentes Schmunzeln bei den trockenen Pointen, "
    "im vorletzten Abschnitt warm und ehrlich. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Very calm, relaxed, unhurried, and dryly warm storytelling delivery. "
         "No hype, natural pauses, subtle understated smile on the dry punchlines, "
         "quietly sincere on the second-to-last beat. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_start",
        "tts_de": "Du dachtest, wir hätten am elften Dezember angefangen. <short pause> Es war der dreizehnte. Morgens um acht Uhr dreiundvierzig. Soviel zur gefühlten Zeit.",
        "tts_en": "You thought we started on December eleventh. <short pause> It was the thirteenth. Eight forty-three in the morning. So much for how time feels.",
        "de": "Du dachtest, wir hätten am 11. Dezember angefangen. Es war der 13. Morgens um 8:43 Uhr. Soviel zur gefühlten Zeit.",
        "en": "You thought we started on Dec 11. It was the 13th. Eight forty-three in the morning. So much for how time feels.",
        "pl": "Myślałeś, że zaczęliśmy 11 grudnia. To był 13 grudnia. O 8:43 rano. Tyle z poczucia czasu.",
        "fr": "Tu pensais qu'on avait commencé le 11 décembre. C'était le 13. À 8 h 43 du matin. Comme quoi, le temps est relatif.",
    },
    {
        "id": "02_one_file",
        "tts_de": "Der Plan war bescheiden: ein kleiner Terminkalender für Hannover. <short pause> Am Ende hatte eine einzige Datei über sechstausend Zeilen. Das passiert, wenn man nur noch schnell eine Kleinigkeit einbaut.",
        "tts_en": "The plan was modest: a small calendar for Hannover. <short pause> Somehow a single file ended up past six thousand lines. That happens when you just add one quick thing.",
        "de": "Der Plan war bescheiden: ein kleiner Kalender für Hannover. Am Ende hatte eine Datei über 6.000 Zeilen. Das passiert bei „nur noch schnell“.",
        "en": "The plan was modest: a small calendar for Hannover. A single file ended up past 6,000 lines. That happens when you just add one quick thing.",
        "pl": "Plan był skromny: mały kalendarz dla Hanoweru. Skończyło się na jednym pliku ponad 6 000 linii. Tak bywa z „jeszcze tylko drobiazgiem”.",
        "fr": "Le plan était modeste : un petit calendrier pour Hanovre. Un seul fichier a dépassé 6 000 lignes. Voilà ce qui arrive avec « juste un petit ajout ».",
    },
    {
        "id": "03_growth",
        "tts_de": "Fünfzehn Tage später stehen da über zwölfhundert Termine in fünfunddreißig Ländern. Vier Sprachen. Eine Weltkarte. Eine Pinnwand. <short pause> Ich weiß bis heute nicht genau, wann wir da falsch abgebogen sind.",
        "tts_en": "Fifteen days later, there are over twelve hundred listings across thirty-five countries. Four languages. A world map. A board. <short pause> I'm still not quite sure where we took a wrong turn.",
        "de": "15 Tage später: über 1.200 Termine in 35 Ländern. Vier Sprachen. Weltkarte. Pinnwand. Wann genau wir falsch abgebogen sind, weiß ich auch nicht.",
        "en": "15 days later: 1,200+ listings across 35 countries. Four languages. World map. Board. Still not sure where we took a wrong turn.",
        "pl": "15 dni później: ponad 1 200 wydarzeń w 35 krajach. Cztery języki. Mapa świata. Tablica. Nie wiem, gdzie dokładnie skręciliśmy nie tak.",
        "fr": "15 jours plus tard : plus de 1 200 événements dans 35 pays. Quatre langues. Carte du monde. Tableau. Je ne sais plus où on a raté le virage.",
    },
    {
        "id": "04_today",
        "tts_de": "Heute haben wir zwei neue Sprachen auf einmal eingebaut. Es war der Tag mit den meisten Fehlern bisher. Ein französisches Schild sprach plötzlich Deutsch. Und auf dem iPhone zoomte der Browser beim Tippen ungefragt ganz nah heran. <short pause> Vielleicht hätte man einfach eine Sprache nach der anderen machen sollen.",
        "tts_en": "Today we added two new languages at once. Easily the buggiest day so far. A French label suddenly spoke German. And on iPhone, the browser zoomed right in uninvited. <short pause> Turns out one language at a time might have been smarter.",
        "de": "Heute: zwei Sprachen auf einmal, unser fehlerreichster Tag. Ein französisches Schild sprach Deutsch, und das iPhone zoomte ungefragt ran. Eine nach der anderen wäre wohl klüger gewesen.",
        "en": "Today: two languages at once, easily our buggiest day. A French label spoke German, and iPhone zoomed in uninvited. One at a time might have been smarter.",
        "pl": "Dziś: dwa języki naraz, nasz najbardziej błędny dzień. Francuska etykieta mówiła po niemiecku, a iPhone sam robił zbliżenie. Może lepiej po jednym naraz.",
        "fr": "Aujourd'hui : deux langues d'un coup, notre journée la plus mouvementée. Un libellé français parlait allemand, et l'iPhone zoomait tout seul. Une à la fois aurait été plus sage.",
    },
    {
        "id": "05_core",
        "tts_de": "Aber ganz ruhig betrachtet: Keine Werbung, keine Tricks, kein Benutzerkonto. <short pause> Jemand sucht einen Ort zum Tanzen und findet ihn einfach. Mehr braucht es oft gar nicht.",
        "tts_en": "Stepping back, though: no ads, no tricks, no account required. <short pause> Someone looks for a place to dance and simply finds it. Often, that's all it takes.",
        "de": "Ganz ruhig betrachtet: Keine Werbung, keine Tricks, kein Benutzerkonto. Jemand sucht einen Ort zum Tanzen und findet ihn einfach. Mehr braucht es oft nicht.",
        "en": "Stepping back: no ads, no tricks, no account required. Someone looks for a place to dance and simply finds it. Often, that's all it takes.",
        "pl": "Patrząc spokojnie: zero reklam, zero sztuczek, bez konta. Ktoś szuka miejsca do tańca i po prostu je znajduje. Często nic więcej nie trzeba.",
        "fr": "À tête reposée : zéro pub, zéro piège, sans compte. Quelqu'un cherche où danser et trouve tout simplement. Souvent, ça suffit.",
    },
    {
        "id": "06_outro",
        "tts_de": "Zwölfhundert Änderungen in fünfzehn Tagen. Jetzt reicht's aber auch. <short pause> Geh mal wieder tanzen. Das Ding läuft auch ohne uns.",
        "tts_en": "Twelve hundred changes in fifteen days. That's enough for now. <short pause> Go dance. The site will survive without us.",
        "de": "1.200 Änderungen in 15 Tagen. Jetzt reicht's aber auch. Geh mal wieder tanzen. Das Ding läuft auch ohne uns.",
        "en": "1,200 changes in 15 days. That's enough for now. Go dance. The site will survive without us.",
        "pl": "1 200 zmian w 15 dni. Na razie wystarczy. Idź potańczyć. Strona poradzi sobie bez nas.",
        "fr": "1 200 modifications en 15 jours. Ça suffit pour aujourd'hui. Va danser. Le site s'en sortira sans nous.",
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
