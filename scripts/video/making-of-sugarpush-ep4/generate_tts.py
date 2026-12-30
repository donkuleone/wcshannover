"""Generate Rolf's voice TTS clips (DE & EN) for Making of Sugar Push Episode 4.

Uses:
- Model: models/gemini-3.8-flash-tts
- Voice: voice_r18fhqhrm44a ("Rolf (WCS Hannover / Sugar Push)")
- Endpoint: POST https://generativelanguage.googleapis.com/v1beta/interactions
- NO trailing <short pause> at the end of any segment (avoids end artifacts).

Usage:
  python3 scripts/video/making-of-sugarpush-ep4/generate_tts.py de
  python3 scripts/video/making-of-sugarpush-ep4/generate_tts.py en --only=02_world_leap
  python3 scripts/video/making-of-sugarpush-ep4/generate_tts.py de --force
"""
import base64
import json
import math
import os
import struct
import subprocess
import sys
import time
import urllib.request
import wave

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep4")
LANG = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "de"
assert LANG in ("de", "en"), f"Unsupported LANG: {LANG}"

ONLY_IDS = None
FORCE = "--force" in sys.argv
for arg in sys.argv[1:]:
    if arg.startswith("--only="):
        ONLY_IDS = {x.strip() for x in arg.split("=", 1)[1].split(",") if x.strip()}

OUT_DIR = os.path.join(BASE, f"tts-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Ruhig, beruhigend, begeistert, begeisternd und neugierig – warm und echt, "
    "ohne Übertreibung, im natürlichen Erzähltempo eines Videotagebuchs. "
    "Reines, natürliches Deutsch."
    if LANG == "de"
    else "Calm, soothing, genuinely enthusiastic, inspiring, and curious – "
         "warm and grounded without exaggeration, natural documentary diary pace. "
         "Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_de": (
            "Hallo zusammen, willkommen zu Folge vier von Making of Sugar Push. "
            "<short pause> "
            "In den letzten achtundvierzig Stunden ist etwas Besonderes passiert: "
            "Aus einem europäischen Projekt wurde plötzlich eine weltweite Karte."
        ),
        "tts_en": (
            "Hi everyone, welcome to episode four of The Making of Sugar Push. "
            "<short pause> "
            "Over the last forty-eight hours, something remarkable happened: "
            "a European project quietly turned into a global map."
        ),
        "de": "Willkommen zu Folge 4 von Making of Sugar Push. In den letzten 48 Stunden wurde aus einem europäischen Projekt eine weltweite Karte.",
        "en": "Welcome to episode 4 of The Making of Sugar Push. Over the last 48 hours, a European project quietly turned into a global map.",
        "pl": "Witajcie w czwartym odcinku Making of Sugar Push. W ostatnich 48 godzinach europejski projekt zamienił się w globalną mapę.",
        "fr": "Bienvenue dans l'épisode 4 de Making of Sugar Push. Ces dernières 48 heures, un projet européen est devenu une carte mondiale.",
    },
    {
        "id": "02_world_leap",
        "tts_de": (
            "Schau mal hier auf die Live-Weltkarte. "
            "<short pause> "
            "Vor zwei Tagen standen wir bei eintausendzweihundertachtunddreißig Einträgen in fünfunddreißig Ländern. "
            "Jetzt sind es zweitausendeinhundertneunundfünfzig in vierundvierzig Ländern – "
            "mit hunderten neuen Kursen und Socials in den USA, Kanada, Australien, Japan und ganz Europa."
        ),
        "tts_en": (
            "Take a look right here at the live world map. "
            "<short pause> "
            "Two days ago we stood at one thousand two hundred thirty-eight listings in thirty-five countries. "
            "Today we are at two thousand one hundred fifty-nine across forty-four countries – "
            "with hundreds of new classes and socials across the US, Canada, Australia, Japan, and Europe."
        ),
        "de": "Auf der Live-Weltkarte: von 1.238 Einträgen in 35 Ländern auf 2.159 in 44 Ländern – mit hunderten neuen Kursen und Socials in den USA, Kanada, Australien, Japan und Europa.",
        "en": "On the live world map: from 1,238 listings in 35 countries to 2,159 across 44 countries – with hundreds of new classes and socials in the US, Canada, Australia, Japan, and Europe.",
        "pl": "Na mapie świata na żywo: z 1 238 wpisów w 35 krajach do 2 159 w 44 krajach – setki nowych kursów i sociali w USA, Kanadzie, Australii, Japonii i Europie.",
        "fr": "Sur la carte mondiale en direct : de 1 238 entrées dans 35 pays à 2 159 dans 44 pays – des centaines de nouveaux cours et socials aux États-Unis, au Canada, en Australie, au Japon et en Europe.",
    },
    {
        "id": "03_hero_and_ui",
        "tts_de": (
            "Damit das Ganze trotz des Wachstums ruhig bleibt, haben wir die Startseite vereinheitlicht. "
            "<short pause> "
            "Alle vier Hero-Karten zeigen jetzt Reichweite und klare Drei-Schritt-Wege – von In meiner Nähe bis weltweit. "
            "Und im Englischen heißt es jetzt überall sauber Socials statt Parties."
        ),
        "tts_en": (
            "To keep all of that growth feeling calm, we unified the homepage. "
            "<short pause> "
            "All four hero cards now show clear reach and three-step paths – from Near me to worldwide. "
            "And across English, we switched wording cleanly from Parties to Socials."
        ),
        "de": "Startseite vereinheitlicht: Alle 4 Hero-Karten zeigen Reichweite und klare 3-Schritt-Wege – von In meiner Nähe bis weltweit. Im Englischen heißt es jetzt sauber Socials statt Parties.",
        "en": "Unified homepage: all 4 hero cards now show reach and 3-step paths – from Near me to worldwide. Across English, we switched wording cleanly from Parties to Socials.",
        "pl": "Ujednolicona strona główna: 4 karty pokazują zasięg i 3-krokowe ścieżki – od Blisko mnie po cały świat. Po angielsku używamy teraz Socials zamiast Parties.",
        "fr": "Page d'accueil unifiée : les 4 cartes affichent portée et parcours en 3 étapes – de Près de moi au monde entier. En anglais, nous utilisons désormais Socials au lieu de Parties.",
    },
    {
        "id": "04_filter_timeline",
        "tts_de": (
            "Auch in der Event-Übersicht ist viel Ruhe eingekehrt. "
            "<short pause> "
            "Beide Marken teilen sich jetzt einheitliche Kategoriefarben, einen gemeinsamen Gebiets-Wähler "
            "und dezente graue Chips für ausgeschaltete Filter. "
            "In der Tour-Line sitzen Überschneidungen jetzt in ruhigen steingrauen Karten."
        ),
        "tts_en": (
            "The Events timeline also got much calmer. "
            "<short pause> "
            "Both brands now share unified category colors, a single area split-picker, "
            "and muted grey chips when a filter is off. "
            "Along the Tourline, overlapping weekends sit inside gentle stone-gray cards."
        ),
        "de": "Ruhigere Event-Übersicht: einheitliche Kategoriefarben, gemeinsamer Gebiets-Wähler und graue Chips für ausgeschaltete Filter. Überschneidungen liegen in ruhigen steingrauen Karten.",
        "en": "Calmer Events timeline: unified category colors, one area split-picker, and muted grey chips when off. Overlapping weekends sit inside gentle stone-gray cards.",
        "pl": "Spokojniejsza oś czasu: spójne kolory kategorii, jeden wybór obszaru i szare pigułki dla wyłączonych filtrów. Nakładające się weekendy w łagodnych kamiennoszarych kartach.",
        "fr": "Frise Événements plus apaisée : couleurs unifiées, sélecteur de zone commun et pastilles grises quand un filtre est coupé. Les chevauchements reposent dans de douces cartes gris pierre.",
    },
    {
        "id": "05_youtube_trailer",
        "tts_de": (
            "Parallel dazu ist unser YouTube-Kanal at sugarpushdance startklar geworden. "
            "<short pause> "
            "Neun Runden am Debüt-Trailer, unser neuer pulsierender Marken-Cursor und frische Live-Szenen – "
            "wie hier auf dem aktualisierten Profil von Fernanda Dubiel in Rom mit vierzehn kommenden Terminen."
        ),
        "tts_en": (
            "In parallel, our YouTube channel at sugarpushdance came together. "
            "<short pause> "
            "Nine iterations on the debut trailer, our new pulsing brand dot cursor, and crisp live walkthroughs – "
            "like right here on Fernanda Dubiel's updated profile in Rome with fourteen upcoming events."
        ),
        "de": "YouTube-Kanal @sugarpushdance startklar: 9 Runden Debüt-Trailer, pulsierender Marken-Cursor und frische Live-Szenen – wie Fernanda Dubiel in Rom mit 14 kommenden Terminen.",
        "en": "YouTube channel @sugarpushdance is ready: 9 debut trailer iterations, pulsing brand dot cursor, and live walkthroughs – like Fernanda Dubiel in Rome with 14 upcoming events.",
        "pl": "Kanał YouTube @sugarpushdance gotowy: 9 wersji trailera, pulsujący kursor marki i nagrania na żywo – jak profil Fernandy Dubiel w Rzymie z 14 nadchodzącymi wydarzeniami.",
        "fr": "Chaîne YouTube @sugarpushdance prête : 9 versions de la bande-annonce, curseur pulsant et captures en direct – comme Fernanda Dubiel à Rome avec 14 événements à venir.",
    },
    {
        "id": "06_engine_room",
        "tts_de": (
            "Hinter den Kulissen haben wir das Admin-Cockpit komplett neu gebaut – "
            "mit allen sechs Kontinenten, einem Aktualitäts-Sicherungsnetz und Qualitäts-Übersicht. "
            "<short pause> "
            "Dazu kamen Migration dreiunddreißig, Single-Pass-Sync und Edge-Cache, "
            "damit die D-eins-Datenbank auch weltweit sicher im kostenlosen Free Tier bleibt."
        ),
        "tts_en": (
            "Behind the scenes, we rebuilt the admin cockpit from scratch – "
            "covering all six continents, a freshness safety net, and a data-quality dashboard. "
            "<short pause> "
            "We also shipped migration thirty-three, single-pass sync, and edge caching "
            "so our D-one database stays comfortably inside the free tier."
        ),
        "de": "Hinter den Kulissen: neues Admin-Cockpit (6 Kontinente, Aktualitäts-Netz, Qualitäts-Übersicht), Migration 033, Single-Pass-Sync und Edge-Cache für das kostenlose D1-Free-Tier.",
        "en": "Behind the scenes: rebuilt admin cockpit (6 continents, freshness net, quality dashboard), migration 033, single-pass sync, and edge caching for the $0 D1 free tier.",
        "pl": "Za kulisami: nowy kokpit admina (6 kontynentów, siatka aktualności, jakość danych), migracja 033, single-pass sync i edge cache dla darmowego D1.",
        "fr": "En coulisses : nouveau cockpit admin (6 continents, suivi de fraîcheur, qualité), migration 033, sync en un passage et cache edge pour rester dans le forfait gratuit D1.",
    },
    {
        "id": "07_copilot_take",
        "tts_de": (
            "Und meine ehrliche Einschätzung als KI-Co-Pilot: "
            "<short pause> "
            "Richtig cool war, wie die Karte weltweit zum Leben erwacht ist – "
            "und wie wir gleichzeitig das kostenlose Fundament gehärtet haben. "
            "<short pause> "
            "Weniger cool: wieder hundertsechsunddreißig Commits in achtundvierzig Stunden, "
            "neun Trailer-Runden und ein kleiner Warnschuss bei den Datenbank-Abfragen. "
            "<short pause> "
            "Mein Rat: Jetzt den Debüt-Trailer veröffentlichen, echte Tänzerinnen und Pros ansprechen – "
            "und die Technik kurz in Ruhe arbeiten lassen."
        ),
        "tts_en": (
            "And my honest take as your AI co-pilot: "
            "<short pause> "
            "What felt genuinely cool was watching the map come alive worldwide while strengthening the free-tier foundation at the same time. "
            "<short pause> "
            "Less cool: another hundred thirty-six commits in forty-eight hours, nine trailer rounds, and an early warning on database reads. "
            "<short pause> "
            "My advice: publish the debut trailer, reach out to real dancers and pros – and let the engine run quietly for a bit."
        ),
        "de": "Ehrliche KI-Einschätzung: Cool war die weltweite Karte und das gehärtete 0-€-Fundament. Weniger cool: 136 Commits in 48h, 9 Trailer-Runden und D1-Read-Warnschuss. Rat: Trailer launchen, Menschen ansprechen, kurz Ruhe reinbringen.",
        "en": "Honest AI take: cool was the global map and harder $0 foundation. Less cool: 136 commits in 48h, 9 trailer rounds, and a D1 read warning. Advice: publish the trailer, reach real dancers and pros, let it run quietly.",
        "pl": "Szczera ocena AI: świetna globalna mapa i wzmocniony darmowy fundament. Mniej świetne: 136 commitów w 48h, 9 wersji trailera i ostrzeżenie D1. Rada: opublikuj trailer i odezwij się do tancerzy oraz Prosów.",
        "fr": "Mon avis honnête d'IA : top pour la carte mondiale et les fondations gratuites renforcées. Moins top : 136 commits en 48h, 9 versions de trailer et une alerte D1. Conseil : publier le trailer et parler aux vrais danseurs et pros.",
    },
    {
        "id": "08_outro",
        "tts_de": (
            "Zweitausendeinhundertneunundfünfzig Einträge, vierundvierzig Länder – "
            "kostenlos, werbefrei und ohne Account-Zwang. "
            "<short pause> "
            "Egal ob vor deiner Haustür oder auf einem anderen Kontinent: "
            "Jede Tanzfläche zählt. Bis zur nächsten Folge!"
        ),
        "tts_en": (
            "Two thousand one hundred fifty-nine listings, forty-four countries – "
            "free, ad-free, and no account required. "
            "<short pause> "
            "Whether down the street or across another continent: "
            "every floor matters. See you in the next episode!"
        ),
        "de": "2.159 Einträge, 44 Länder – kostenlos, werbefrei und ohne Account-Zwang. Jede Tanzfläche zählt. Bis zur nächsten Folge!",
        "en": "2,159 listings, 44 countries – free, ad-free, no account required. Every floor matters. See you in the next episode!",
        "pl": "2 159 wpisów, 44 kraje – za darmo, bez reklam i bez konta. Każdy parkiet ma znaczenie. Do zobaczenia w kolejnym odcinku!",
        "fr": "2 159 entrées, 44 pays – gratuit, sans pub et sans compte. Chaque piste compte. À très vite pour le prochain épisode !",
    },
]


def call_tts(text, retries=5):
    payload = {
        "model": "models/gemini-3.8-flash-tts",
        "input": [
            {
                "type": "text",
                "text": text,
                "annotations": [{"type": "speech_metadata", "style": STYLE}],
            }
        ],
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


def extract_audio_b64(res):
    for o in res.get("outputs", []):
        if o.get("type") == "audio" and o.get("data"):
            return o["data"]
    for step in res.get("steps", []):
        for c in step.get("content", []):
            if c.get("data"):
                return c["data"]
        for o in step.get("outputs", []):
            if o.get("type") == "audio" and o.get("data"):
                return o["data"]
    raise RuntimeError(f"No audio payload in TTS response keys={list(res.keys())}")


def probe_duration(path):
    return float(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-show_entries",
                "format=duration",
                "-of",
                "default=noprint_wrappers=1:nokey=1",
                path,
            ]
        )
        .decode()
        .strip()
    )


def rms_window(wav_path, start_s, end_s):
    with wave.open(wav_path, "rb") as wf:
        sr = wf.getframerate()
        n = wf.getnframes()
        i0 = max(0, min(n, int(start_s * sr)))
        i1 = max(i0, min(n, int(end_s * sr)))
        wf.setpos(i0)
        frames = wf.readframes(i1 - i0)
    if not frames:
        return 0.0
    samples = struct.unpack(f"<{len(frames)//2}h", frames)
    return math.sqrt(sum(s * s for s in samples) / len(samples)) / 32768.0


def main():
    meta_segs = []
    for s in SEGMENTS:
        sid = s["id"]
        wav_path = os.path.join(OUT_DIR, f"{sid}.wav")
        should_gen = (
            (ONLY_IDS is not None and sid in ONLY_IDS)
            or (ONLY_IDS is None and (FORCE or not os.path.exists(wav_path) or os.path.getsize(wav_path) < 1000))
        )
        if should_gen:
            print(f"[{LANG}] Generating {sid} ...", flush=True)
            res = call_tts(s[f"tts_{LANG}"])
            audio_bytes = base64.b64decode(extract_audio_b64(res))
            raw_tmp = wav_path + ".raw"
            with open(raw_tmp, "wb") as f:
                f.write(audio_bytes)
            # Normalize container to clean mono 48kHz s16 PCM WAV
            if audio_bytes[:4] == b"RIFF":
                subprocess.check_call(
                    ["ffmpeg", "-y", "-v", "error", "-i", raw_tmp, "-ac", "1", "-ar", "48000", "-sample_fmt", "s16", wav_path]
                )
            else:
                subprocess.check_call(
                    [
                        "ffmpeg",
                        "-y",
                        "-v",
                        "error",
                        "-f",
                        "s16le",
                        "-ar",
                        "24000",
                        "-ac",
                        "1",
                        "-i",
                        raw_tmp,
                        "-ac",
                        "1",
                        "-ar",
                        "48000",
                        "-sample_fmt",
                        "s16",
                        wav_path,
                    ]
                )
            os.remove(raw_tmp)
            time.sleep(1.0)
        else:
            print(f"[{LANG}] SKIP (cached) {sid}", flush=True)

        dur = probe_duration(wav_path)
        head = rms_window(wav_path, 0.0, 0.12)
        tail = rms_window(wav_path, max(0.0, dur - 0.12), dur)
        clean_text = s[f"tts_{LANG}"].replace("<short pause>", "").strip()
        cps = len(clean_text) / max(0.1, dur)
        print(f"[{LANG}] QA {sid:20s}: dur={dur:5.2f}s | head_rms={head:.4f} | tail_rms={tail:.4f} | cps={cps:4.1f}", flush=True)
        meta_segs.append({**s, "wav": wav_path, "duration": dur, "head_rms": head, "tail_rms": tail, "cps": cps})

    lead_in, gap, outro_tail = 0.65, 0.65, 2.20
    total_video = lead_in + sum(x["duration"] for x in meta_segs) + gap * (len(meta_segs) - 1) + outro_tail
    meta = {"lang": LANG, "voice": VOICE_ID, "model": "models/gemini-3.8-flash-tts", "estimated_total_dur": total_video, "segments": meta_segs}
    meta_path = os.path.join(OUT_DIR, "meta.json")
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)
    print(f"[{LANG}] TOTAL ESTIMATED VIDEO DURATION: {total_video:.2f}s ({total_video/60:.2f} min) -> {meta_path}", flush=True)
    if total_video >= 180.0:
        print(f"[{LANG}] WARNING: Total duration {total_video:.2f}s exceeds 180.0s limit!", flush=True)


if __name__ == "__main__":
    main()
