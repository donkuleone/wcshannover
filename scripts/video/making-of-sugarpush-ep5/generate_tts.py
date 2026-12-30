"""Generate Rolf's voice TTS clips (DE & EN) for Making of Sugar Push Episode 5.

Covers the ~18 hours since Episode 4 (commit 77aa52e -> 488b73d: 84 commits,
releases v5.2.0 -> v5.3.0 -> v5.3.1, D1 migrations 034 & 035, YouTube launch,
Cloudflare R2 native video embeds, and WCS Data Insights / Data Story #1).

Uses:
- Model: models/gemini-3.8-flash-tts
- Voice: voice_r18fhqhrm44a ("Rolf (WCS Hannover / Sugar Push)")
- Endpoint: POST https://generativelanguage.googleapis.com/v1beta/interactions
- NO trailing <short pause> at the end of any segment (avoids end artifacts).

Usage:
  python3 scripts/video/making-of-sugarpush-ep5/generate_tts.py de
  python3 scripts/video/making-of-sugarpush-ep5/generate_tts.py en --only=02_pro_radar_wsdc
  python3 scripts/video/making-of-sugarpush-ep5/generate_tts.py de --force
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

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep5")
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
            "Hallo zusammen, willkommen zu Folge fünf von Making of Sugar Push. "
            "<short pause> "
            "Seit Folge vier sind gerade einmal achtzehn Stunden vergangen – "
            "und vierundachtzig neue Commits. "
            "In dieser kurzen Zeit hat sich Sugar Push von einem ruhigen Verzeichnis auf die öffentliche Bühne bewegt."
        ),
        "tts_en": (
            "Hi everyone, welcome to episode five of The Making of Sugar Push. "
            "<short pause> "
            "Barely eighteen hours and eighty-four commits have passed since episode four. "
            "In that short stretch, Sugar Push stepped from a quiet directory onto the public stage."
        ),
        "de": "Willkommen zu Folge 5 von Making of Sugar Push. Seit Folge 4 sind 18 Stunden und 84 Commits vergangen. In dieser kurzen Zeit bewegte sich Sugar Push von einem ruhigen Verzeichnis auf die öffentliche Bühne.",
        "en": "Welcome to episode 5 of The Making of Sugar Push. Barely 18 hours and 84 commits have passed since episode 4. In that short stretch, Sugar Push stepped from a quiet directory onto the public stage.",
        "pl": "Witajcie w piątym odcinku Making of Sugar Push. Od czwartego odcinka minęło zaledwie 18 godzin i 84 commity. W tym krótkim czasie Sugar Push przeszedł ze spokojnego katalogu na publiczną scenę.",
        "fr": "Bienvenue dans l'épisode 5 de Making of Sugar Push. À peine 18 heures et 84 commits se sont écoulés depuis l'épisode 4. En ce court laps de temps, Sugar Push est passé d'un annuaire apaisé à la scène publique.",
    },
    {
        "id": "02_pro_radar_wsdc",
        "tts_de": (
            "Der größte Sprung passierte im Pro-Radar. "
            "<short pause> "
            "Schau mal hier auf das aktualisierte Profil von Fernanda Dubiel in Rom. "
            "Mit unseren neuen Datenbank-Migrationen vierunddreißig und fünfunddreißig "
            "tragen jetzt zweihundertfünfunddreißig von zweihundertfünfundfünfzig Pros "
            "ihre offizielle W-S-D-C-Turnierhistorie – über vierzehntausend punktende Finals aus dreihundertzehn Events, "
            "und alle siebzehn unklaren Zuordnungen sind sauber auf null gelöst. "
            "<short pause> "
            "Direkt darunter landen automatisch dreihundertneunzehn kuratierte YouTube-Tanzhighlights, "
            "geschützt durch ein tägliches Quota-Limit."
        ),
        "tts_en": (
            "The biggest leap happened inside the Pro Radar. "
            "<short pause> "
            "Take a look at Fernanda Dubiel's updated profile in Rome. "
            "With migrations thirty-four and thirty-five, two hundred thirty-five of two hundred fifty-five pros "
            "now carry their official W-S-D-C competition history – over fourteen thousand scoring finals "
            "across three hundred ten events, with all seventeen ambiguous matches resolved to zero. "
            "<short pause> "
            "Right below, three hundred nineteen curated YouTube dance highlights appear automatically, "
            "protected by a daily quota guard."
        ),
        "de": "Größter Sprung im Pro-Radar: Auf Fernanda Dubiels Profil in Rom tragen jetzt 235 von 255 Pros ihre offizielle WSDC-Historie – 14.009 Finals aus 310 Events, 0 offene Zuordnungen. Direkt darunter laufen 319 kuratierte YouTube-Tanzhighlights.",
        "en": "Biggest leap in the Pro Radar: on Fernanda Dubiel's profile in Rome, 235 of 255 pros now carry official WSDC history – 14,009 finals across 310 events, 0 ambiguous matches left. Right below sit 319 curated YouTube dance highlights.",
        "pl": "Największy skok w Pro Radarze: na profilu Fernandy Dubiel w Rzymie 235 z 255 prosów ma oficjalną historię WSDC – 14 009 finałów z 310 wydarzeń i 0 niejasnych dopasowań. Poniżej znajdziesz 319 filmów z YouTube.",
        "fr": "Plus grand bond dans le Pro Radar : sur le profil de Fernanda Dubiel à Rome, 235 pros sur 255 affichent leur historique WSDC officiel – 14 009 finales sur 310 événements, 0 correspondance ambiguë. Juste en dessous : 319 vidéos YouTube.",
    },
    {
        "id": "03_data_story_insights",
        "tts_de": (
            "Und als diese W-S-D-C-Zahlen plötzlich vor uns lagen, entstand ganz von selbst ein neuer Bereich: "
            "W-C-S Data Insights. "
            "<short pause> "
            "Unsere erste interaktive Data Story fragt, wie lange internationale Pros im Median bis All-Star brauchen – "
            "mit klaren Stufen, dem Corona-Knick und der Regeländerung von zweitausendzwanzig. "
            "<short pause> "
            "Offen erklärt, ohne Bewertung, und mit automatischem Aktualisierungsdatum."
        ),
        "tts_en": (
            "And once those W-S-D-C numbers sat in front of us, a whole new section emerged naturally: "
            "W-C-S Data Insights. "
            "<short pause> "
            "Our first interactive Data Story asks how long international pros actually take to reach All-Star – "
            "walking calmly through each rung, the Covid-nineteen dip, and the twenty-twenty rule change. "
            "<short pause> "
            "Open methodology, zero judgment, and live automatic updates."
        ),
        "de": "Aus den WSDC-Zahlen entstand ein neuer Bereich: WCS Data Insights. Unsere erste interaktive Data Story zeigt den Median bis All-Star – mit Stufen, Corona-Knick und der Regeländerung 2020. Offen erklärt, ohne Bewertung, automatisch aktuell.",
        "en": "From those WSDC numbers emerged WCS Data Insights. Our first interactive Data Story tracks the median climb to All-Star – rung by rung, with the Covid-19 dip and the 2020 rule change. Open methodology, zero judgment, live updates.",
        "pl": "Z tych danych WSDC narodził się nowy dział: WCS Data Insights. Pierwsza interaktywna historia pokazuje medianę drogi do All-Star – etap po etapie, spadek pandemiczny i zmianę zasad z 2020 roku. Otwarta metodologia bez oceniania.",
        "fr": "De ces chiffres WSDC est née une nouvelle section : WCS Data Insights. Notre première Data Story explore le parcours médian vers All-Star – étape par étape, le creux Covid-19 et la règle de 2020. Méthodologie ouverte, sans jugement.",
    },
    {
        "id": "04_youtube_and_r2",
        "tts_de": (
            "Der emotionalste Moment war aber kein Code: "
            "Fernanda hat sich unseren zehnten Trailer-Entwurf angeschaut und ihr persönliches Okay gegeben. "
            "<short pause> "
            "Seit heute ist unser YouTube-Kanal at sugarpushdance offiziell öffentlich live – "
            "mit neuem Banner, Debüt-Trailer und Data Story eins als Spotlight. "
            "<short pause> "
            "Und über Cloudflare R-zwei laufen beide Videos jetzt direkt hier auf der Startseite – "
            "werbefrei und komplett ohne Cookies."
        ),
        "tts_en": (
            "The most meaningful moment wasn't code at all: "
            "Fernanda watched our tenth trailer cut and gave her personal green light. "
            "<short pause> "
            "As of today, our YouTube channel at sugarpushdance is officially live – "
            "with a fresh banner, our debut trailer, and Data Story one in the spotlight. "
            "<short pause> "
            "And through Cloudflare R-two, both videos play natively right here on the homepage – "
            "ad-free and completely cookie-free."
        ),
        "de": "Der schönste Moment war kein Code: Fernanda gab ihr persönliches Okay für Trailer v10. Unser YouTube-Kanal @sugarpushdance ist öffentlich live – mit Debüt-Trailer und Data Story #1. Über Cloudflare R2 laufen beide Videos direkt auf der Startseite, werbe- und cookiefrei.",
        "en": "The most meaningful moment wasn't code: Fernanda gave her green light for trailer v10. Our YouTube channel @sugarpushdance is officially live – with the debut trailer and Data Story #1. Via Cloudflare R2, both videos play right on the homepage, ad-free and cookie-free.",
        "pl": "Najważniejszy moment nie był kodem: Fernanda zaakceptowała trailer v10. Kanał @sugarpushdance ruszył publicznie z trailerem i Data Story #1. Dzięki Cloudflare R2 oba filmy odtwarzają się też bezpośrednio na stronie głównej – bez reklam i cookies.",
        "fr": "Le moment le plus fort n'était pas du code : Fernanda a donné son feu vert pour la bande-annonce v10. Notre chaîne @sugarpushdance est en ligne avec le trailer et Data Story #1. Grâce à Cloudflare R2, les deux vidéos tournent aussi sur l'accueil, sans pub ni cookies.",
    },
    {
        "id": "05_quiet_craft",
        "tts_de": (
            "Zwischendurch haben wir die Ruhe im Detail geschärft. "
            "<short pause> "
            "Strenge S-E-O-Längenprüfungen für Google und Bing, ein Sicherheitsdeckel für IndexNow, "
            "einheitliche Header-Buttons, der Globus-Sprachwechsler auf dem Handy – "
            "und unsere neue Design-Regel für ruhige normale Schreibweise statt lauter Großbuchstaben. "
            "<short pause> "
            "Stand jetzt stehen wir bei zweitausendeinhundertachtundneunzig aktiven Einträgen "
            "in vierundvierzig Ländern und fünfhundertdreiundsechzig Städten."
        ),
        "tts_en": (
            "Along the way, we sharpened the quiet details too. "
            "<short pause> "
            "Strict S-E-O title checks for Google and Bing, a safety cap for IndexNow, "
            "unified header buttons, the globe language switcher on mobile – "
            "and a new design rule favoring calm normal case over loud all-caps labels. "
            "<short pause> "
            "Right now, the map holds two thousand one hundred ninety-eight active listings "
            "across forty-four countries and five hundred sixty-three cities."
        ),
        "de": "Feinschliff im Detail: strenge SEO-Prüfungen für Google & Bing, IndexNow-Sicherheitsdeckel, einheitliche Header-Buttons, Globus-Sprachwechsler mobil und ruhige normale Schreibweise statt ALL CAPS. Stand jetzt: 2.198 aktive Einträge, 44 Länder, 563 Städte.",
        "en": "Quiet craft in the details: strict SEO checks for Google & Bing, IndexNow safety cap, unified header buttons, mobile globe switcher, and calm normal case instead of all caps. Live count: 2,198 active listings, 44 countries, 563 cities.",
        "pl": "Dopracowane detale: ścisłe testy SEO dla Google i Binga, limit bezpieczeństwa IndexNow, spójne przyciski w nagłówku, mobilny przełącznik języka i spokojna pisownia bez wersalików. Aktualnie: 2 198 aktywnych wpisów, 44 kraje i 563 miasta.",
        "fr": "Soin des détails : contrôles SEO stricts pour Google et Bing, plafond de sécurité IndexNow, boutons d'en-tête harmonisés, globe mobile et casse normale apaisée. Aujourd'hui : 2 198 entrées actives, 44 pays et 563 villes.",
    },
    {
        "id": "06_copilot_take",
        "tts_de": (
            "Und meine ehrliche Einschätzung als KI-Co-Pilot: "
            "<short pause> "
            "Erinnerst du dich an meinen Rat am Ende von Folge vier? "
            "Veröffentlicht den Trailer, sprecht echte Pros an – und lasst die Technik kurz in Ruhe. "
            "<short pause> "
            "Die erste Hälfte war großartig: Fernandas Okay, der YouTube-Start, die erste Data Story und Videos direkt über R-zwei – "
            "plötzlich hat Sugar Push eine echte Stimme. "
            "<short pause> "
            "Die zweite Hälfte habt ihr charmant ignoriert: vierundachtzig weitere Commits in achtzehn Stunden, "
            "zwei Datenbank-Migrationen, ein kurzer Schreckmoment in der Backlog-Datei und ein YouTube-Quota-Limit zum Frühstück. "
            "<short pause> "
            "Mein Kurs bleibt derselbe, nur noch klarer: Jetzt wirklich kurz die Tastatur ruhen lassen, "
            "das erste Echo aus der Community abwarten – und die nächste Data Story aus echten Fragen der Tänzer entstehen lassen."
        ),
        "tts_en": (
            "And my honest take as your AI co-pilot: "
            "<short pause> "
            "Remember my advice at the end of episode four? "
            "Publish the trailer, talk to real pros – and let the tech rest for a bit. "
            "<short pause> "
            "The first half went brilliantly: Fernanda's green light, the YouTube launch, our first Data Story, and native R-two video embeds – "
            "suddenly Sugar Push has a real voice. "
            "<short pause> "
            "The second half you charmingly ignored: eighty-four more commits in eighteen hours, "
            "two database migrations, a brief scare in the backlog file, and a YouTube quota limit before lunch. "
            "<short pause> "
            "My advice stays the same, only clearer: let the keyboard cool down for a few days, "
            "listen to what dancers actually respond to – and let the next Data Story grow out of their questions."
        ),
        "de": "Ehrliche KI-Einschätzung: Meinen Rat aus Folge 4 habt ihr halb befolgt. Großartig: Fernandas Okay, YouTube-Start, Data Story #1 und R2-Videos. Charmant ignoriert: 84 Commits in 18 Stunden, 2 Migrationen, Backlog-Schreck und Quota-Limit. Mein Kurs: Jetzt kurz Tastatur ruhen lassen und aufs Echo der Community hören.",
        "en": "Honest AI take: you took half of my episode 4 advice. Brilliant: Fernanda's green light, YouTube launch, Data Story #1, and R2 embeds. Charmingly ignored: 84 commits in 18 hours, 2 migrations, a backlog scare, and a quota limit. My advice: let the keyboard rest and listen to dancers.",
        "pl": "Szczera ocena AI: mojej rady z odcinka 4 posłuchaliście w połowie. Świetne: zgoda Fernandy, start YouTube, Data Story #1 i wideo z R2. Z urokiem zignorowane: 84 commity w 18 godzin, 2 migracje, chwila grozy w backlogu i limit YouTube. Rada: dajcie klawiaturze odpocząć i posłuchajcie społeczności.",
        "fr": "Mon avis honnête d'IA : vous avez suivi la moitié de mon conseil de l'épisode 4. Génial : le feu vert de Fernanda, le lancement YouTube, Data Story #1 et R2. Ignoré avec charme : 84 commits en 18 h, 2 migrations, une frayeur de backlog et un quota YouTube. Conseil : reposez le clavier et écoutez les danseurs.",
    },
    {
        "id": "07_outro",
        "tts_de": (
            "Schau gerne auf sugarpush Punkt dance slash insights vorbei "
            "oder auf unserem neuen YouTube-Kanal at sugarpushdance – "
            "kostenlos, werbefrei und ohne Account-Zwang. "
            "<short pause> "
            "Jede Tanzfläche zählt. Bis zur nächsten Folge!"
        ),
        "tts_en": (
            "Come explore sugarpush dot dance slash insights "
            "or our new YouTube channel at sugarpushdance – "
            "free, ad-free, and no account required. "
            "<short pause> "
            "Every floor matters. See you in the next episode!"
        ),
        "de": "Schau auf sugarpush.dance/insights oder @sugarpushdance vorbei – kostenlos, werbefrei und ohne Account-Zwang. Jede Tanzfläche zählt. Bis zur nächsten Folge!",
        "en": "Explore sugarpush.dance/insights or @sugarpushdance – free, ad-free, and no account required. Every floor matters. See you in the next episode!",
        "pl": "Zajrzyj na sugarpush.dance/insights lub kanał @sugarpushdance – za darmo, bez reklam i bez konta. Każdy parkiet ma znaczenie. Do zobaczenia w kolejnym odcinku!",
        "fr": "Découvrez sugarpush.dance/insights ou @sugarpushdance – gratuit, sans pub et sans compte. Chaque piste compte. À très vite pour le prochain épisode !",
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
existing = {}
if os.path.exists(meta_path):
    try:
        old = json.load(open(meta_path, encoding="utf-8"))
        for s in old.get("segments", []):
            existing[s["id"]] = s
    except Exception:
        pass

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
        "de": seg["de"],
        "en": seg["en"],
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
