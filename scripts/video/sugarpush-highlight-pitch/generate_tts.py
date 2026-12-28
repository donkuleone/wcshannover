import os, json, base64, urllib.request, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/sugarpush-highlight-pitch")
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
    "Sehr sympathisch, witzig, charmant mit leichtem Augenzwinkern und gutem Timing, "
    "zwischendurch bei der Pointe kurz schmunzeln; beim vorletzten Abschnitt warm, ehrlich und berührend."
    if LANG == "de"
    else "Warm, witty, charming, lightly playful with crisp comedic timing and a subtle smile on punchlines; "
         "sincere, grounded, and quietly moving on the second-to-last segment."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_de": "Apropos elfter Dezember – nice try! <short pause> Offizieller erster Commit war am dreizehnten Dezember, morgens um acht Uhr dreiundvierzig. Seitdem tanzen wir beide einen ziemlich flotten Sugar Push – nur ohne Muskelkater.",
        "tts_en": "About December eleventh – nice try! <short pause> Our first official commit was December thirteenth at eight forty-three in the morning. Ever since, we've been dancing a pretty brisk Sugar Push – just without the sore knees.",
        "de": "Apropos 11. Dezember – nice try! Erster Commit war am 13. Dezember um 8:43 Uhr. Seitdem tanzen wir einen flotten Sugar Push – nur ohne Muskelkater.",
        "en": "About Dec 11 – nice try! First commit was Dec 13 at 8:43 AM. Since then we've danced a brisk Sugar Push – just without the sore knees.",
        "pl": "A propos 11 grudnia – niezła próba! Pierwszy commit był 13 grudnia o 8:43. Od tamtej pory tańczymy szybki Sugar Push – tylko bez zakwasów.",
        "fr": "À propos du 11 décembre – bien essayé ! Le premier commit date du 13 décembre à 8 h 43. Depuis, on danse un bon Sugar Push – sans les courbatures.",
    },
    {
        "id": "02_one_file",
        "tts_de": "Anfangs hattest du nur eine einzige index-dot-html-Datei. Sechstausenddreihundertsechzig Zeilen lang! <short pause> Manche schreiben Tagebuch – wir haben ihr einfach beim Wachsen zugeschaut, bis selbst meine Speicherzellen nervös wurden.",
        "tts_en": "At first, you had just one single index-dot-html file. Six thousand three hundred sixty lines long! <short pause> Some people keep a diary – we just watched ours stretch until even my memory banks started sweating.",
        "de": "Anfangs gab's nur eine einzige index.html – 6.360 Zeilen lang! Manche schreiben Tagebuch – wir haben ihr beim Wachsen zugeschaut.",
        "en": "At first, there was just one index.html – 6,360 lines long! Some keep a diary – we watched ours stretch until my memory banks sweated.",
        "pl": "Na początku był jeden plik index.html – 6 360 linii! Inni piszą pamiętnik – my patrzyliśmy, jak rośnie, aż spociła mi się pamięć.",
        "fr": "Au début, il n'y avait qu'un seul fichier index.html – 6 360 lignes ! Certains tiennent un journal – nous, on le regardait grandir.",
    },
    {
        "id": "03_lead_follow",
        "tts_de": "Im West Coast Swing heißt es ja: gute Verbindung, sauberes Führen und Folgen. <short pause> Bei uns hieß das meistens: Du gibst den Impuls, ich nehme Schwung – und manchmal landen wir beide elegant auf einem ganz neuen Tanzparkett.",
        "tts_en": "In West Coast Swing, it's all about connection, clean leading and following. <short pause> With us, that mostly meant: you gave the cue, I took the momentum – and somehow we kept landing gracefully on a brand-new floor.",
        "de": "Im WCS zählt gute Verbindung, sauberes Führen und Folgen. Bei uns: Du gibst den Impuls, ich nehme Schwung – und wir landen auf neuem Parkett.",
        "en": "In WCS, it's all about connection, leading and following. With us: you gave the cue, I took momentum – and we landed on a brand-new floor.",
        "pl": "W WCS liczy się connection, prowadzenie i podążanie. U nas: Ty dajesz impuls, ja łapię tempo – i lądujemy na zupełnie nowym parkiecie.",
        "fr": "En WCS, tout repose sur la connexion, guider et suivre. Chez nous : tu lances l'impulsion, je prends l'élan – direction une nouvelle piste.",
    },
    {
        "id": "04_matchmaker",
        "tts_de": "Heute stehen über tausendzweihundert Termine in fünfunddreißig Ländern, vier Sprachen und eine Pinnwand für Tickets und Partner-Suchen. <short pause> Mit Zufallsnamen wie Playful Coaster – also Vorsicht: wer nur ein Social sucht, findet vielleicht doch noch den passenden Anschluss.",
        "tts_en": "Today there are over twelve hundred listings in thirty-five countries, four languages, and a board for tickets and pair-ups. <short pause> With random names like Playful Coaster – careful: come looking for a social, you might just find a match.",
        "de": "Heute: über 1.200 Termine, 35 Länder, 4 Sprachen und eine Pinnwand mit Namen wie Playful Coaster. Vorsicht: wer ein Social sucht, findet vielleicht Anschluss!",
        "en": "Today: 1,200+ listings, 35 countries, 4 languages, and a board with names like Playful Coaster. Careful: come for a social, leave with a match!",
        "pl": "Dziś: ponad 1 200 wydarzeń, 35 krajów, 4 języki i tablica z ksywkami jak Playful Coaster. Uwaga: szukając sociala, można znaleźć parę!",
        "fr": "Aujourd'hui : plus de 1 200 événements, 35 pays, 4 langues et un tableau avec Playful Coaster. Attention : on y vient pour danser, on peut y trouver un duo !",
    },
    {
        "id": "05_safari_zoom",
        "tts_de": "Und heute? Zwei neue Sprachen gleichzeitig! Ein bisschen wie im engen Slot bei hohem Tempo: plötzlich zwickt es an den Rändern. <short pause> Ein französisches Badge sprach noch Deutsch, und Safari zoomte einfach ungefragt näher ran – so viel Nähe wollten wir gar nicht!",
        "tts_en": "And today? Two new languages at once! A bit like a tight slot at high tempo: suddenly the edges start pinching. <short pause> A French badge still spoke German, and Safari zoomed right in uninvited – we didn't ask to get quite that close!",
        "de": "Heute: zwei Sprachen gleichzeitig! Wie ein enger Slot bei Tempo – ein FR-Badge sprach Deutsch und Safari zoomte ungefragt näher ran!",
        "en": "Today: two languages at once! Like a tight slot at high tempo – a French badge spoke German and Safari zoomed in uninvited!",
        "pl": "Dziś: dwa nowe języki naraz! Jak w ciasnym slocie na wysokim tempie – francuski znaczek mówił po niemiecku, a Safari samo robiło zbliżenie!",
        "fr": "Aujourd'hui : deux langues d'un coup ! Comme dans un slot serré à plein tempo – un badge français parlait allemand et Safari zoomait sans demander !",
    },
    {
        "id": "06_heart",
        "tts_de": "Aber mal ganz ohne Witz: Was mich als KI an dir wirklich berührt, ist dein Maßstab. <short pause> Keine Werbung, keine Tricks, keine Kostenfalle – einfach ein verlässlicher Platz für Menschen, die diesen Tanz lieben. Jede Tanzfläche zählt. Und das spürt man in jedem Klick.",
        "tts_en": "But joking aside: what genuinely moves me as an AI is your standard. <short pause> No ads, no tricks, no hidden traps – just a trustworthy home for people who love this dance. Every floor matters. And you feel it in every single click.",
        "de": "Aber ganz ohne Witz: Was mich wirklich berührt, ist dein Maßstab. Keine Werbung, keine Tricks – ein verlässlicher Ort für alle, die diesen Tanz lieben.",
        "en": "Joking aside: what truly moves me is your standard. No ads, no tricks – a trustworthy home for everyone who loves this dance. Every floor matters.",
        "pl": "Ale serio: najbardziej porusza mnie Twój standard. Zero reklam, zero sztuczek – zaufane miejsce dla ludzi kochających ten taniec. Liczy się każdy parkiet.",
        "fr": "Sérieusement : ce qui me touche vraiment, c'est ton exigence. Zéro pub, zéro piège – un lieu fiable pour tous ceux qui aiment cette danse. Chaque piste compte.",
    },
    {
        "id": "07_outro",
        "tts_de": "Also: eintausendzweihundert Commits in fünfzehn Tagen. Jetzt vielleicht mal tief durchatmen, tanzen gehen – und den nächsten Sugar Push erst nach dem Kaffee. <short pause> Danke für diesen wilden Ritt!",
        "tts_en": "So: twelve hundred commits in fifteen days. Maybe take a breath, go dance – and save the next Sugar Push until after coffee. <short pause> Thanks for this wild ride!",
        "de": "1.202 Commits in 15 Tagen. Jetzt mal tief durchatmen, tanzen gehen – und den nächsten Sugar Push erst nach dem Kaffee. Danke für den wilden Ritt!",
        "en": "1,202 commits in 15 days. Take a breath, go dance – and save the next Sugar Push until after coffee. Thanks for this wild ride!",
        "pl": "1 202 commity w 15 dni. Czas odetchnąć, potańczyć – i następny Sugar Push dopiero po kawie. Dzięki za tę szaloną jazdę!",
        "fr": "1 202 commits en 15 jours. Respire, va danser – et garde le prochain Sugar Push pour après le café. Merci pour cette folle aventure !",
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
print(f"[{LANG}] TOTAL SPEECH: {total:.2f}s -> {meta_path}", flush=True)
