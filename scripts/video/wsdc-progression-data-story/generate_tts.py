"""Generate calm, curious, glitch-checked TTS voiceover for WCS Data Story #1.

Aligns 1:1 with https://sugarpush.dance/insights/wsdc-progression/
and honors all binding video invariants:
- Rolf's voice (voice_r18fhqhrm44a, models/gemini-3.8-flash-tts)
- Tone: calm, reassuring, genuinely enthusiastic & curious — never exaggerated
- Acoustic QA on every generated WAV (trailing RMS clip check + speaking-rate sanity check)
- No trailing <short pause> at segment ends
- 4 subtitle tracks (.en.vtt, .de.vtt, .pl.vtt, .fr.vtt)
"""
import base64
import json
import math
import os
import struct
import sys
import time
import urllib.request
import wave

BASE = os.environ.get("OUT_DIR", "videos/wsdc-progression-data-story")
LANG = sys.argv[1] if len(sys.argv) > 1 else "en"
assert LANG in ("de", "en")

OUT_DIR = os.path.join(BASE, f"tts-{LANG}")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv
ONLY_IDS = {a.split("=", 1)[1] for a in sys.argv[2:] if a.startswith("--only=")}

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Ruhig, beruhigend, warm und authentisch neugierig – mit leiser, echter Begeisterung, "
    "ganz ohne Übertreibung. Klares, angenehmes Erzähltempo, jedes Satzende sauber aussprechen. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Calm, reassuring, warm, and genuinely curious – with quiet, unmistakable enthusiasm, "
         "never exaggerated. Clear, unhurried pace, finishing every sentence cleanly. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_en": (
            "Hi, this is Rolf from Sugar Push. <short pause> "
            "Have you ever wondered how long West Coast Swing pros actually take to reach All-Star? "
            "Today I want to show you what the real W-S-D-C numbers say."
        ),
        "tts_de": (
            "Hi, hier ist Rolf von Sugar Push. <short pause> "
            "Hast du dich schon mal gefragt, wie lange West-Coast-Swing-Pros eigentlich bis All-Star brauchen? "
            "Heute zeige ich dir, was die echten W-S-D-C-Zahlen sagen."
        ),
        "en": "Hi, this is Rolf from Sugar Push. Have you ever wondered how long West Coast Swing pros actually take to reach All-Star? Today I want to show you what the real WSDC numbers say.",
        "de": "Hi, hier ist Rolf von Sugar Push. Hast du dich schon mal gefragt, wie lange West-Coast-Swing-Pros eigentlich bis All-Star brauchen? Heute zeige ich dir, was die echten WSDC-Zahlen sagen.",
        "pl": "Cześć, tu Rolf z Sugar Push. Zastanawiałeś się kiedyś, ile czasu zajmuje Prosom West Coast Swing droga do All-Star? Dziś pokażę Ci, co mówią prawdziwe dane WSDC.",
        "fr": "Salut, c'est Rolf de Sugar Push. T'es-tu déjà demandé combien de temps il faut aux Pros de West Coast Swing pour atteindre All-Star ? Aujourd'hui, voyons ce que disent les vrais chiffres WSDC.",
    },
    {
        "id": "02_overview_and_milestones",
        "tts_en": (
            "We looked at two hundred seventeen international touring pros and more than thirteen thousand scoring finals. <short pause> "
            "Honest framing first: this is an active pro cohort, not the average hobby dancer. <short pause> "
            "From their very first W-S-D-C point, the median climb takes two point three years and eleven finals to Advanced, "
            "four point four years and twenty-two finals to All-Star, and seven point three years to Champion. <short pause> "
            "Toggle the arithmetic mean, and you see how a few long journeys pull the average right while the median stays grounded."
        ),
        "tts_de": (
            "Wir haben zweihundertsiebzehn internationale Pros und über dreizehntausend punktende Finals ausgewertet. <short pause> "
            "Ganz ehrlich vorweg: Das ist eine aktive Pro-Kohorte, nicht der durchschnittliche Hobby-Tänzer. <short pause> "
            "Ab dem allerersten W-S-D-C-Punkt dauert es im Median zwei Komma drei Jahre und elf Finals bis Advanced, "
            "vier Komma vier Jahre und zweiundzwanzig Finals bis All-Star und sieben Komma drei Jahre bis Champion. <short pause> "
            "Blendest du den Mittelwert ein, siehst du sofort, wie einzelne lange Wege den Schnitt nach rechts ziehen."
        ),
        "en": "We looked at 217 international touring pros and 13,508 scoring finals. Honest framing first: this is an active pro cohort, not the average hobby dancer. From their first WSDC point, the median takes 2.3 years and 11 finals to Advanced, 4.4 years and 22 finals to All-Star, and 7.3 years to Champion. Toggle the arithmetic mean, and you see how a few long journeys pull the average right while the median stays grounded.",
        "de": "Wir haben 217 internationale Pros und 13.508 punktende Finals ausgewertet. Ganz ehrlich vorweg: Das ist eine aktive Pro-Kohorte, nicht der durchschnittliche Hobby-Tänzer. Ab dem ersten WSDC-Punkt dauert es im Median 2,3 Jahre (11 Finals) bis Advanced, 4,4 Jahre (22 Finals) bis All-Star und 7,3 Jahre bis Champion. Blendest du den Mittelwert ein, ziehen einzelne lange Wege den Schnitt nach rechts.",
        "pl": "Przeanalizowaliśmy 217 międzynarodowych Prosów i 13 508 punktowanych finałów. Uczciwie na start: to aktywna kohorta Pro, nie przeciętny tancerz rekreacyjny. Od pierwszego punktu WSDC mediana wynosi 2,3 roku (11 finałów) do Advanced, 4,4 roku (22 finały) do All-Star i 7,3 roku do Champion. Gdy włączysz średnią arytmetyczną, zobaczysz, jak kilka długich karier przesuwa ją w prawo.",
        "fr": "Nous avons analysé 217 Pros internationaux et 13 508 finales primées. En toute transparence : c'est une cohorte Pro active, pas le danseur amateur moyen. Depuis le premier point WSDC, la médiane est de 2,3 ans (11 finales) vers Advanced, 4,4 ans (22 finales) vers All-Star et 7,3 ans vers Champion. En affichant la moyenne arithmétique, on voit comment quelques longs parcours la tirent vers la droite.",
    },
    {
        "id": "03_step_by_step",
        "tts_en": (
            "Look step by step and a clear rhythm appears: seven months from Newcomer to Novice, ten to Intermediate, "
            "fourteen to Advanced, twenty-one to All-Star, and thirty-nine months to Champion. <short pause> "
            "Every rung asks for a little more patience."
        ),
        "tts_de": (
            "Schaut man Stufe für Stufe, zeigt sich ein klarer Rhythmus: sieben Monate von Newcomer bis Novice, "
            "zehn bis Intermediate, vierzehn bis Advanced, einundzwanzig bis All-Star und neununddreißig Monate bis Champion. <short pause> "
            "Jede Stufe braucht etwas mehr Geduld."
        ),
        "en": "Look step by step and a clear rhythm appears: 7 months from Newcomer to Novice, 10 to Intermediate, 14 to Advanced, 21 to All-Star, and 39 months to Champion. Every rung asks for a little more patience.",
        "de": "Stufe für Stufe zeigt sich ein klarer Rhythmus: 7 Monate von Newcomer bis Novice, 10 bis Intermediate, 14 bis Advanced, 21 bis All-Star und 39 Monate bis Champion. Jede Stufe braucht etwas mehr Geduld.",
        "pl": "Krok po kroku widać wyraźny rytm: 7 miesięcy z Newcomer do Novice, 10 do Intermediate, 14 do Advanced, 21 do All-Star i 39 miesięcy do Champion. Każdy szczebel wymaga trochę więcej cierpliwości.",
        "fr": "Étape par étape, un rythme clair se dessine : 7 mois de Newcomer à Novice, 10 à Intermediate, 14 à Advanced, 21 à All-Star et 39 mois à Champion. Chaque marche demande un peu plus de patience.",
    },
    {
        "id": "04_covid_dip",
        "tts_en": (
            "Then something unmistakable shows up in the timeline: the Covid pause. <short pause> "
            "Scoring finals dropped seventy-seven percent in twenty twenty and eighty-seven percent in twenty twenty-one, "
            "before climbing to a new peak of over fourteen hundred finals in twenty twenty-five. <short pause> "
            "For pros whose climb crossed the pandemic, reaching All-Star took six point eight years instead of three point seven – "
            "nearly three extra years on the clock."
        ),
        "tts_de": (
            "Und dann taucht etwas Unverkennbares in den Daten auf: der Corona-Knick. <short pause> "
            "Die punktenden Finals brachen zweitausendzwanzig um siebenundsiebzig Prozent ein und zweitausendeinundzwanzig um siebenundachtzig Prozent, "
            "bevor sie zweitausendfünfundzwanzig einen neuen Rekord von über vierzehnhundert Finals erreichten. <short pause> "
            "Wer mitten durch die Pandemie aufstieg, brauchte sechs Komma acht Jahre bis All-Star statt drei Komma sieben – fast drei zusätzliche Jahre."
        ),
        "en": "Then something unmistakable shows up: the Covid pause. Scoring finals dropped 77% in 2020 and 87% in 2021, before hitting a new peak of 1,415 finals in 2025. For pros whose climb crossed the pandemic, All-Star took 6.8 years instead of 3.7 – nearly three extra years.",
        "de": "Dann zeigt sich etwas Unverkennbares: der Corona-Knick. Die Finals brachen 2020 um 77 % und 2021 um 87 % ein, bevor sie 2025 mit 1.415 Finals einen neuen Rekord erreichten. Wer durch die Pandemie aufstieg, brauchte 6,8 Jahre bis All-Star statt 3,7 – fast drei Jahre extra.",
        "pl": "Potem widać wyraźny spadek: przerwę covidową. Finały spadły o 77% w 2020 i 87% w 2021 roku, zanim w 2025 osiągnęły rekord 1 415 finałów. Dla osób awansujących w trakcie pandemii All-Star zajęło 6,8 roku zamiast 3,7 – prawie trzy lata dłużej.",
        "fr": "Puis un creux évident apparaît : la pause Covid. Les finales ont chuté de 77 % en 2020 et 87 % en 2021, avant d'atteindre un pic de 1 415 finales en 2025. Pour les parcours traversant la pandémie, All-Star a pris 6,8 ans au lieu de 3,7 – près de trois ans de plus.",
    },
    {
        "id": "05_roles_and_rules",
        "tts_en": (
            "Three quieter patterns stood out too. <short pause> "
            "Leaders and Followers move up at virtually the same pace. <short pause> "
            "When the W-S-D-C raised the All-Star threshold from forty-five to sixty points in twenty twenty-three, "
            "the median jumped right alongside it from forty-nine to sixty-three. <short pause> "
            "And twenty-three percent of these pros hold official points in their secondary role too."
        ),
        "tts_de": (
            "Drei ruhigere Muster sind uns ebenfalls aufgefallen. <short pause> "
            "Leader und Follower steigen praktisch gleich schnell auf. <short pause> "
            "Als die W-S-D-C die All-Star-Schwelle zweitausenddreiundzwanzig von fünfundvierzig auf sechzig Punkte anhob, "
            "sprang der Median direkt von neunundvierzig auf dreiundsechzig mit. <short pause> "
            "Und dreiundzwanzig Prozent dieser Pros sammeln auch offizielle Punkte in ihrer Nebenrolle."
        ),
        "en": "Three quieter patterns stood out too. Leaders and Followers move up at virtually the same pace. When the WSDC raised the All-Star threshold from 45 to 60 points in 2023, the median jumped from 49 to 63. And 23% of these pros hold official points in their secondary role too.",
        "de": "Drei ruhigere Muster fielen ebenfalls auf: Leader und Follower steigen praktisch gleich schnell auf. Als die WSDC 2023 die All-Star-Schwelle von 45 auf 60 Punkte anhob, sprang der Median von 49 auf 63 mit. Und 23 % sammeln auch offizielle Punkte in ihrer Nebenrolle.",
        "pl": "Wyróżniają się też trzy spokojniejsze wzorce: Leaderzy i Followerzy awansują w niemal identycznym tempie. Gdy w 2023 r. WSDC podniosła próg All-Star z 45 do 60 punktów, mediana skoczyła z 49 do 63. A 23% tych Prosów ma też oficjalne punkty w drugiej roli.",
        "fr": "Trois tendances plus discrètes ressortent aussi : Leaders et Followers progressent quasiment au même rythme. Quand la WSDC a relevé le seuil All-Star de 45 à 60 points en 2023, la médiane est passée de 49 à 63. Et 23 % de ces Pros ont aussi des points dans leur second rôle.",
    },
    {
        "id": "06_honest_context",
        "tts_en": (
            "Remember, your first W-S-D-C point is not your first dance class, and every journey moves at its own pace. <short pause> "
            "You can explore every chart, our open methodology, and individual pro timelines right now on sugarpush dot dance slash insights."
        ),
        "tts_de": (
            "Vergiss nicht: Dein erster W-S-D-C-Punkt ist nicht dein erster Tanzkurs, und jeder Weg hat sein eigenes Tempo. <short pause> "
            "Alle Diagramme, die offene Methodik und einzelne Pro-Kurven kannst du dir jetzt selbst ansehen auf sugarpush Punkt dance slash insights."
        ),
        "en": "Remember, your first WSDC point is not your first dance class, and every journey moves at its own pace. Explore every chart, our open methodology, and individual pro timelines at sugarpush.dance/insights.",
        "de": "Vergiss nicht: Dein erster WSDC-Punkt ist nicht dein erster Tanzkurs, und jeder Weg hat sein eigenes Tempo. Alle Diagramme, die Methodik und einzelne Pro-Kurven findest du auf sugarpush.dance/insights.",
        "pl": "Pamiętaj: pierwszy punkt WSDC to nie pierwsze zajęcia, a każda droga ma swoje tempo. Wszystkie wykresy, metodologię i profile Prosów znajdziesz na sugarpush.dance/insights.",
        "fr": "Rappelle-toi : le premier point WSDC n'est pas le premier cours, et chaque parcours a son rythme. Explore tous les graphiques, la méthodologie et les courbes Pros sur sugarpush.dance/insights.",
    },
    {
        "id": "07_outro",
        "tts_en": (
            "Whether you dance for points, for music, or simply for the joy of a Friday night social: every floor matters. <short pause> "
            "Thanks for watching, and see you on the floor."
        ),
        "tts_de": (
            "Egal ob du für Punkte tanzt, für die Musik oder einfach für die Freude an einem Freitagabend-Social: Jede Tanzfläche zählt. <short pause> "
            "Danke fürs Zuschauen, und wir sehen uns auf der Tanzfläche."
        ),
        "en": "Whether you dance for points, for music, or simply for the joy of a Friday night social: every floor matters. Thanks for watching, and see you on the floor.",
        "de": "Egal ob du für Punkte tanzt, für die Musik oder einfach für die Freude an einem Freitagabend-Social: Jede Tanzfläche zählt. Danke fürs Zuschauen, und wir sehen uns auf der Tanzfläche.",
        "pl": "Czy tańczysz dla punktów, dla muzyki, czy po prostu dla radości z piątkowego socialu: liczy się każdy parkiet. Dzięki za oglądanie i do zobaczenia na parkiecie.",
        "fr": "Que tu danses pour les points, pour la musique ou pour la joie d'une soirée du vendredi : chaque piste compte. Merci d'avoir regardé, et à bientôt sur la piste.",
    },
]


def call_tts(text, retries=5):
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
            wait_s = 12 * attempt if "429" in str(e) else 6
            print(f"[{LANG}] Attempt {attempt}/{retries} failed: {e} (wait {wait_s}s)", flush=True)
            if attempt == retries:
                raise
            time.sleep(wait_s)


def inspect_wav(path, text):
    """Acoustic QA check to detect clipped endings or anomalous speaking speed."""
    with wave.open(path, "rb") as wf:
        sr = wf.getframerate()
        n = wf.getnframes()
        ch = wf.getnchannels()
        frames = wf.readframes(n)
    samples = struct.unpack(f"<{len(frames)//2}h", frames)
    mono = [s / 32768.0 for s in (samples[0::ch] if ch > 1 else samples)]
    dur = len(mono) / sr
    tail_n = max(1, int(sr * 0.08))
    tail = mono[-tail_n:]
    tail_rms = math.sqrt(sum(x * x for x in tail) / len(tail))
    head_n = max(1, int(sr * 0.04))
    head = mono[:head_n]
    head_rms = math.sqrt(sum(x * x for x in head) / len(head))
    clean_text = text.replace("<short pause>", "").strip()
    cps = len(clean_text) / max(dur, 0.1)
    ok = (tail_rms < 0.035) and (head_rms < 0.05) and (7.5 <= cps <= 19.5)
    return {"dur": dur, "tail_rms": round(tail_rms, 4), "head_rms": round(head_rms, 4), "cps": round(cps, 2), "ok": ok}


meta_segs = []
for s in SEGMENTS:
    sid = s["id"]
    wav_path = os.path.join(OUT_DIR, f"{sid}.wav")
    text = s[f"tts_{LANG}"]
    must_gen = FORCE or (sid in ONLY_IDS) or not (os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000)
    if not must_gen:
        qa = inspect_wav(wav_path, text)
        print(f"[{LANG}] SKIP (cached) {sid}: {qa['dur']:.2f}s | tail_rms={qa['tail_rms']} | cps={qa['cps']} | ok={qa['ok']}", flush=True)
    else:
        for qa_try in range(1, 4):
            res = call_tts(text)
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
            qa = inspect_wav(wav_path, text)
            print(f"[{LANG}] GENERATED {sid} (try {qa_try}): {qa['dur']:.2f}s | tail_rms={qa['tail_rms']} | head_rms={qa['head_rms']} | cps={qa['cps']} | ok={qa['ok']}", flush=True)
            if qa["ok"]:
                break
            print(f"[{LANG}] QA flagged {sid} (possible clip/glitch), retrying...", flush=True)
            time.sleep(3)

    meta_segs.append({
        "id": sid,
        "wav": wav_path,
        "duration": qa["dur"],
        "qa": qa,
        "en": s["en"],
        "de": s["de"],
        "pl": s["pl"],
        "fr": s["fr"],
    })

total = sum(x["duration"] for x in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"[{LANG}] TOTAL SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
