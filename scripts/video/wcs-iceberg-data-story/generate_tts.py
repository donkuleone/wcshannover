"""Generate Rolf's voice TTS clips (EN & DE) for WCS Data Story #2:
"The West Coast Swing Iceberg: 92% Happens Away From WSDC".

Uses:
- Model: models/gemini-3.8-flash-tts
- Voice: voice_r18fhqhrm44a ("Rolf (WCS Hannover / Sugar Push)")
- Endpoint: POST https://generativelanguage.googleapis.com/v1beta/interactions
- NO trailing <short pause> at the end of any segment (avoids end artifacts).
- ep5's improved trim_silence() (-55 dB tail + apad=pad_dur=0.22) so final syllables never clip.

Usage:
  python3 scripts/video/wcs-iceberg-data-story/generate_tts.py en
  python3 scripts/video/wcs-iceberg-data-story/generate_tts.py de
  python3 scripts/video/wcs-iceberg-data-story/generate_tts.py de --only=06_outro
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

BASE = os.environ.get("OUT_DIR", "videos/wcs-iceberg-data-story")
LANG = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else "en"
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
    "ohne Übertreibung, im natürlichen Erzähltempo einer ruhigen Daten-Reportage. "
    "Reines, natürliches Deutsch."
    if LANG == "de"
    else "Calm, soothing, genuinely enthusiastic, inspiring, and curious – "
         "warm and grounded without exaggeration, natural documentary pacing. "
         "Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_en": (
            "Hi, this is Rolf from Sugar Push. "
            "<short pause> "
            "When people picture West Coast Swing, they usually picture big weekend conventions, "
            "stage lights, and W-S-D-C finals. "
            "<short pause> "
            "So we looked at our entire global directory – two thousand one hundred ninety-eight active listings "
            "across forty-four countries – to see where the dance actually lives."
        ),
        "tts_de": (
            "Hi, hier ist Rolf von Sugar Push. "
            "<short pause> "
            "Wenn man an West Coast Swing denkt, hat man meistens große Wochenend-Festivals, "
            "Bühnenlicht und W-S-D-C-Finals vor Augen. "
            "<short pause> "
            "Also haben wir unser gesamtes Verzeichnis angeschaut – zweitausendeinhundertachtundneunzig aktive Einträge "
            "in vierundvierzig Ländern – um zu sehen, wo der Tanz wirklich stattfindet."
        ),
        "en": "Hi, this is Rolf from Sugar Push. When people picture West Coast Swing, they usually picture big weekend conventions and WSDC finals. So we checked all 2,198 active listings across 44 countries to see where the dance actually lives.",
        "de": "Hi, hier ist Rolf von Sugar Push. Bei West Coast Swing denken die meisten zuerst an große Festivals und WSDC-Finals. Also haben wir alle 2.198 aktiven Einträge in 44 Ländern angeschaut – um zu sehen, wo der Tanz wirklich lebt.",
        "pl": "Cześć, tu Rolf z Sugar Push. Gdy myślimy o West Coast Swing, zwykle widzimy duże festiwale i finały WSDC. Sprawdziliśmy więc wszystkie 2 198 aktywnych wpisów w 44 krajach, aby zobaczyć, gdzie naprawdę żyje ten taniec.",
        "fr": "Salut, c'est Rolf de Sugar Push. Quand on pense au West Coast Swing, on imagine surtout de grands festivals et des finales WSDC. Nous avons donc analysé les 2 198 entrées actives dans 44 pays pour voir où vit vraiment la danse.",
    },
    {
        "id": "02_live_map_iceberg",
        "tts_en": (
            "First, let's look at the map with only W-S-D-C Registry festivals switched on. "
            "<short pause> "
            "You see one hundred sixty-nine festivals across one hundred thirty cities. "
            "It looks like a vibrant global network. "
            "<short pause> "
            "Now watch what happens when we switch everything back on. "
            "<short pause> "
            "Suddenly, four hundred twenty-six more cities light up – "
            "more than three out of four cities on this map don't host a single W-S-D-C event at all."
        ),
        "tts_de": (
            "Schauen wir zuerst auf die Karte mit nur den W-S-D-C-Festivals eingeschaltet. "
            "<short pause> "
            "Du siehst einhundertneunundsechzig Festivals in einhundertdreißig Städten. "
            "Das wirkt schon wie ein starkes weltweites Netz. "
            "<short pause> "
            "Und jetzt schau, was passiert, wenn wir wieder alles einschalten. "
            "<short pause> "
            "Plötzlich leuchten vierhundertsechsundzwanzig weitere Städte auf – "
            "mehr als drei von vier Städten auf dieser Karte haben kein einziges W-S-D-C-Event."
        ),
        "en": "First, only WSDC Registry festivals are on: 169 festivals in 130 cities. Now watch what happens when we switch everything back on. Suddenly 426 more cities light up – over 3 out of 4 cities have zero WSDC events.",
        "de": "Zuerst nur WSDC-Festivals: 169 Festivals in 130 Städten. Und jetzt schalten wir wieder alles ein. Plötzlich leuchten 426 weitere Städte auf – mehr als 3 von 4 Städten haben kein einziges WSDC-Event.",
        "pl": "Najpierw tylko festiwale WSDC: 169 wydarzeń w 130 miastach. A teraz włączamy wszystko. Nagle rozbłyska 426 kolejnych miast – ponad 3 na 4 miasta nie mają żadnego wydarzenia WSDC.",
        "fr": "D'abord, seuls les festivals WSDC : 169 événements dans 130 villes. Maintenant, on rallume tout. Soudain, 426 villes de plus s'illuminent – plus de 3 villes sur 4 n'ont aucun événement WSDC.",
    },
    {
        "id": "03_iceberg_and_organizers",
        "tts_en": (
            "Here is the full iceberg in numbers. "
            "<short pause> "
            "W-S-D-C festivals make up just seven point seven percent of our listings. "
            "The other ninety-two point three percent happen quietly underneath: "
            "one thousand one hundred twelve weekly classes, seven hundred twenty-one local socials, "
            "one hundred two community workshops, and ninety-four regional Pro weekends. "
            "<short pause> "
            "Behind those floors stand seven hundred eight unique organizers, clubs, and schools – "
            "and seventy-three percent run just one or two listings. "
            "One hundred seventy-two socials are completely free or donation-based."
        ),
        "tts_de": (
            "Hier ist der ganze Eisberg in Zahlen. "
            "<short pause> "
            "W-S-D-C-Festivals machen gerade einmal sieben Komma sieben Prozent aller Einträge aus. "
            "Die anderen zweiundneunzig Komma drei Prozent passieren still darunter: "
            "eintausendeinhundertzwölf wöchentliche Kurse, siebenhunderteinundzwanzig lokale Socials, "
            "einhundertzwei Community-Workshops und vierundneunzig regionale Pro-Wochenenden. "
            "<short pause> "
            "Hinter diesen Flächen stehen siebenhundertacht einzelne Veranstalter, Vereine und Schulen – "
            "und dreiundsiebzig Prozent betreuen nur ein oder zwei Angebote. "
            "Einhundertzweiundsiebzig Socials sind kostenlos oder auf Spendenbasis."
        ),
        "en": "Here is the iceberg in numbers: WSDC festivals are just 7.7%. The other 92.3% are 1,112 weekly classes, 721 local socials, 102 workshops, and 94 Pro weekends. Behind them stand 708 organizers – 73% run just 1 or 2 listings, and 172 socials are free or donation-based.",
        "de": "Der Eisberg in Zahlen: WSDC-Festivals sind nur 7,7 %. Die anderen 92,3 % sind 1.112 wöchentliche Kurse, 721 Socials, 102 Workshops und 94 Pro-Wochenenden. Dahinter stehen 708 Veranstalter – 73 % mit nur 1–2 Angeboten, 172 Socials kostenlos oder auf Spendenbasis.",
        "pl": "Góra lodowa w liczbach: festiwale WSDC to tylko 7,7%. Pozostałe 92,3% to 1 112 cotygodniowych kursów, 721 lokalnych socials, 102 warsztaty i 94 weekendy z prosami. Stoi za tym 708 organizatorów – 73% prowadzi 1–2 wpisy, a 172 socials są darmowe lub za datek.",
        "fr": "L'iceberg en chiffres : les festivals WSDC ne représentent que 7,7 %. Les 92,3 % restants : 1 112 cours hebdomadaires, 721 soirées locales, 102 stages et 94 week-ends pros. Derrière, 708 organisateurs – 73 % n'ont qu'une ou deux entrées, et 172 soirées sont gratuites ou sur don.",
    },
    {
        "id": "04_midweek_and_actors",
        "tts_en": (
            "And when does all of that dancing actually happen? "
            "<short pause> "
            "Eighty-one percent of weekly class slots run Monday through Thursday, peaking on Wednesday nights. "
            "Not on big festival weekends, just ordinary evenings after work. "
            "<short pause> "
            "And it takes a whole ecosystem of people to keep a floor open: "
            "alongside one hundred eighty-nine All-Stars and Champions in our directory, "
            "sixty-six local and rising teachers hold regular rooms – "
            "plus judges, D-Jays, door hosts, and organizers finding venues week after week."
        ),
        "tts_de": (
            "Und wann wird eigentlich am meisten getanzt? "
            "<short pause> "
            "Einundachtzig Prozent der wöchentlichen Kurstermine laufen von Montag bis Donnerstag, "
            "mit dem Höhepunkt am Mittwochabend. "
            "Nicht auf großen Festival-Wochenenden, sondern ganz normal nach Feierabend. "
            "<short pause> "
            "Und damit eine Tanzfläche offen bleibt, braucht es ein ganzes Zusammenspiel: "
            "neben einhundertneunundachtzig All-Stars und Champions in unserem Verzeichnis "
            "halten sechsundsechzig lokale und aufstrebende Lehrende den Unterricht am Laufen – "
            "zusammen mit Judges, D-Jays, Kassen-Teams und Veranstaltern."
        ),
        "en": "81% of weekly class slots run Monday through Thursday, peaking on Wednesday nights – ordinary evenings after work. Alongside 189 All-Stars and Champions, 66 local and rising teachers keep rooms open, supported by judges, DJs, door hosts, and organizers.",
        "de": "81 % der wöchentlichen Kurstermine laufen Montag bis Donnerstag, mit Höhepunkt am Mittwochabend – ganz normal nach Feierabend. Neben 189 All-Stars und Champions tragen 66 lokale und aufstrebende Lehrende die Szene – mit Judges, DJs, Kassen-Teams und Veranstaltern.",
        "pl": "81% cotygodniowych kursów odbywa się od poniedziałku do czwartku, ze szczytem w środy – zwykłe wieczory po pracy. Obok 189 All-Starów i Championów działa 66 lokalnych nauczycieli, wspieranych przez sędziów, DJ-ów, wolontariuszy i organizatorów.",
        "fr": "81 % des créneaux de cours ont lieu du lundi au jeudi, avec un pic le mercredi soir. Aux côtés de 189 All-Stars et Champions, 66 professeurs locaux et émergents font vivre les salles – avec juges, DJ, accueil et organisateurs.",
    },
    {
        "id": "05_live_local_floors",
        "tts_en": (
            "Let's filter the map down to local socials and weekly classes only. "
            "<short pause> "
            "That's the quiet heartbeat of the community. "
            "<short pause> "
            "Pick a city with zero W-S-D-C festivals – like Tokyo – "
            "and you still find twenty-one local places to dance: fifteen weekly classes and six socials. "
            "Every single one of those rooms deserves to be easy to find."
        ),
        "tts_de": (
            "Filtern wir die Karte jetzt nur auf lokale Socials und wöchentliche Kurse. "
            "<short pause> "
            "Das ist der ruhige Herzschlag der Community. "
            "<short pause> "
            "Such dir eine Stadt ohne jedes W-S-D-C-Festival aus – zum Beispiel Tokyo – "
            "und du findest trotzdem einundzwanzig lokale Angebote: fünfzehn wöchentliche Kurse und sechs Socials. "
            "Jeder einzelne dieser Räume verdient es, leicht gefunden zu werden."
        ),
        "en": "Filter the map to local socials and weekly classes – the quiet heartbeat of WCS. Even in a city with zero WSDC festivals, like Tokyo, you still find 21 local places to dance: 15 weekly classes and 6 socials. Every one of those rooms deserves to be found.",
        "de": "Gefiltert auf lokale Socials und Kurse zeigt sich der ruhige Herzschlag von WCS. Selbst in einer Stadt ohne WSDC-Festival, wie Tokyo, gibt es 21 lokale Angebote: 15 Kurse und 6 Socials. Jeder dieser Räume verdient es, gefunden zu werden.",
        "pl": "Filtr na lokalne socials i kursy pokazuje ciche serce WCS. Nawet w mieście bez festiwalu WSDC, takim jak Tokio, znajdziesz 21 lokalnych miejsc: 15 kursów i 6 socials. Każda z tych sal zasługuje na to, by ją łatwo znaleźć.",
        "fr": "Filtrée sur les soirées locales et les cours, la carte révèle le cœur du WCS. Même sans festival WSDC, comme à Tokyo, il existe 21 rendez-vous locaux : 15 cours et 6 soirées. Chacune de ces salles mérite d'être visible.",
    },
    {
        "id": "06_outro",
        "tts_en": (
            "If you teach a Wednesday class, run the door at a monthly social, or organize a tiny workshop in your town – "
            "thank you. You are the ninety-two percent. "
            "<short pause> "
            "You can explore the full live map anytime at sugarpush dot dance – "
            "free, ad-free, and no account required. "
            "<short pause> "
            "Every floor matters. See you on the dance floor."
        ),
        "tts_de": (
            "Wenn du mittwochs einen Kurs gibst, bei einem monatlichen Social an der Kasse sitzt "
            "oder einen kleinen Workshop in deiner Stadt auf die Beine stellst – "
            "danke. Du bist Teil dieser zweiundneunzig Prozent. "
            "<short pause> "
            "Die komplette Live-Karte findest du jederzeit auf sugarpush Punkt dance – "
            "kostenlos, werbefrei und ohne Account. "
            "<short pause> "
            "Jede Tanzfläche zählt. Wir sehen uns auf der Tanzfläche."
        ),
        "en": "If you teach a Wednesday class, run the door at a social, or host a small workshop – thank you. You are the 92%. Explore the live map at sugarpush.dance – free, ad-free, no account required. Every floor matters. See you on the dance floor.",
        "de": "Ob du mittwochs unterrichtest, an der Kasse sitzt oder einen kleinen Workshop aufbaust – danke. Du bist Teil dieser 92 %. Die Live-Karte findest du auf sugarpush.dance – kostenlos, werbefrei, ohne Account. Jede Tanzfläche zählt. Wir sehen uns auf der Tanzfläche.",
        "pl": "Jeśli uczysz w środy, siedzisz w kasie na socialu albo organizujesz małe warsztaty – dziękujemy. To właśnie Wy tworzycie te 92%. Sprawdź mapę na sugarpush.dance – za darmo, bez reklam i bez konta. Każdy parkiet ma znaczenie. Do zobaczenia na parkiecie.",
        "fr": "Si vous donnez cours le mercredi, tenez la caisse ou organisez un petit stage – merci. Vous êtes les 92 %. Explorez la carte sur sugarpush.dance – gratuit, sans pub et sans compte. Chaque piste compte. À bientôt sur la piste.",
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
            print(f"  [attempt {attempt}] error: {e}", flush=True)
            if attempt == retries:
                raise
            time.sleep(min(25, 3 * attempt))


def extract_audio_b64(obj):
    if isinstance(obj, dict):
        if obj.get("type") == "audio" and obj.get("data"):
            return obj["data"], obj.get("mime_type", "audio/wav")
        for v in obj.values():
            got = extract_audio_b64(v)
            if got:
                return got
    elif isinstance(obj, list):
        for item in obj:
            got = extract_audio_b64(item)
            if got:
                return got
    return None


def wav_info(path):
    with wave.open(path, "rb") as wf:
        sr = wf.getframerate()
        n = wf.getnframes()
        raw = wf.readframes(n)
    samples = struct.unpack(f"<{len(raw)//2}h", raw)
    dur = n / float(sr)
    tail_n = min(len(samples), int(sr * 0.15))
    tail_rms = math.sqrt(sum((x / 32768.0) ** 2 for x in samples[-tail_n:]) / max(1, tail_n))
    return dur, tail_rms


def trim_silence(src, dst):
    subprocess.check_call([
        "ffmpeg", "-y", "-v", "error", "-i", src,
        "-af",
        "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-50dB,"
        "areverse,"
        "silenceremove=start_periods=1:start_duration=0.08:start_threshold=-55dB,"
        "areverse,"
        "apad=pad_dur=0.22",
        "-ac", "1", "-ar", "48000", "-sample_fmt", "s16",
        dst,
    ])


meta_path = os.path.join(OUT_DIR, "meta.json")
out_segments = []
for seg in SEGMENTS:
    sid = seg["id"]
    out_wav = os.path.join(OUT_DIR, f"{sid}.wav")
    need_gen = (
        (ONLY_IDS is not None and sid in ONLY_IDS)
        or (ONLY_IDS is None and (FORCE or not os.path.exists(out_wav)))
    )
    if need_gen:
        text = seg[f"tts_{LANG}"]
        print(f"[{LANG}] Generating {sid} ...", flush=True)
        resp = call_tts(text)
        got = extract_audio_b64(resp)
        if not got:
            raise RuntimeError(f"No audio returned for {sid}: {str(resp)[:300]}")
        b64, mime = got
        raw_bytes = base64.b64decode(b64)
        raw_ext = ".pcm" if "pcm" in mime or "l16" in mime else ".wav"
        raw_path = os.path.join(OUT_DIR, f"{sid}.raw{raw_ext}")
        with open(raw_path, "wb") as f:
            f.write(raw_bytes)
        if raw_ext == ".pcm":
            tmp_wav = os.path.join(OUT_DIR, f"{sid}.tmp.wav")
            subprocess.check_call([
                "ffmpeg", "-y", "-v", "error",
                "-f", "s16le", "-ar", "24000", "-ac", "1", "-i", raw_path,
                tmp_wav,
            ])
            trim_silence(tmp_wav, out_wav)
            os.remove(tmp_wav)
        else:
            trim_silence(raw_path, out_wav)
        os.remove(raw_path)
    dur, tail_rms = wav_info(out_wav)
    print(f"[{LANG}] {sid}: {dur:.2f}s (tail_rms={tail_rms:.4f})", flush=True)
    out_segments.append({
        "id": sid,
        "wav": out_wav,
        "duration": round(dur, 3),
        "tail_rms": round(tail_rms, 5),
        "en": seg["en"],
        "de": seg["de"],
        "pl": seg["pl"],
        "fr": seg["fr"],
    })

meta = {
    "lang": LANG,
    "voice": VOICE_ID,
    "model": "models/gemini-3.8-flash-tts",
    "generated_at": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
    "segments": out_segments,
}
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump(meta, f, ensure_ascii=False, indent=2)

total_speech = sum(s["duration"] for s in out_segments)
print(f"[{LANG}] Saved {meta_path} (total speech {total_speech:.2f}s)", flush=True)
