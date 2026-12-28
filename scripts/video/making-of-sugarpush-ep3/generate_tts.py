import os, json, base64, urllib.request, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-ep3")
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
    "Persönlich, authentisch, ruhig und klar wie in einem guten Videotagebuch – "
    "natürliches Erzähltempo, leichte Begeisterung beim Meilenstein Version fünf, warme Stimme. Reines, natürliches Deutsch."
    if LANG == "de"
    else "Personal, authentic, calm, and clear like a thoughtful video diary – "
         "natural medium pace, quiet pride at reaching v5.0, warm voice. Pure, natural English."
)

SEGMENTS = [
    {
        "id": "01_intro",
        "tts_de": "Hallo zusammen! Willkommen zu Folge drei von Making of Sugar Push. <short pause> In den letzten achtundvierzig Stunden ist unsere finale Version fünf fertig geworden – mit fünfzig Commits und spürbaren Verbesserungen an fast jeder Ecke.",
        "tts_en": "Hi everyone! Welcome to episode three of The Making of Sugar Push. <short pause> Over the last forty-eight hours, we shipped our final version five – fifty commits and visible upgrades almost everywhere.",
        "de": "Willkommen zu Folge 3 von Making of Sugar Push. In den letzten 48 Stunden ist unsere finale Version 5.0.0 fertig geworden – mit 50 Commits und spürbaren Verbesserungen.",
        "en": "Welcome to episode 3 of The Making of Sugar Push. Over the last 48 hours, we shipped final v5.0.0 – 50 commits and visible upgrades across the app.",
        "pl": "Witajcie w trzecim odcinku Making of Sugar Push. W ostatnich 48 godzinach ukończyliśmy finałowe v5.0.0 – 50 commitów i widoczne ulepszenia.",
        "fr": "Bienvenue dans l'épisode 3 de Making of Sugar Push. Ces dernières 48 heures, nous avons finalisé la v5.0.0 – 50 commits et des améliorations visibles partout.",
    },
    {
        "id": "02_origin",
        "tts_de": "Kurz wo wir herkommen: Am dreizehnten Dezember startete alles als einzelne HTML-Datei für Hannover mit rund hundertfünfundachtzig Terminen. <short pause> Heute stehen wir bei eintausendzweihundertachtunddreißig aktiven Einträgen in vier Sprachen – komplett im kostenlosen Free Tier.",
        "tts_en": "A quick look at where we came from: on December thirteenth, it all started as one HTML file for Hannover with around one hundred eighty-five listings. <short pause> Today we're at one thousand two hundred thirty-eight active entries in four languages – still on the zero-euro free tier.",
        "de": "Kurz wo wir herkommen: Am 13. Dezember startete alles als einzelne HTML-Datei für Hannover (~185 Termine). Heute: 1.238 aktive Einträge in 4 Sprachen – 0 € Free Tier.",
        "en": "Where we came from: on December 13, it started as a single HTML file for Hannover (~185 listings). Today: 1,238 active entries in 4 languages – $0 free tier.",
        "pl": "Skąd zaczynaliśmy: 13 grudnia wszystko ruszyło jako jeden plik HTML dla Hanoweru (~185 wydarzeń). Dziś: 1 238 aktywnych wpisów w 4 językach – w darmowym planie.",
        "fr": "D'où nous venons : le 13 décembre, tout a commencé par un simple fichier HTML à Hanovre (~185 événements). Aujourd'hui : 1 238 entrées actives en 4 langues – 0 €.",
    },
    {
        "id": "03_timeline_v3",
        "tts_de": "Das sieht man sofort hier in der neuen Event-Übersicht. <short pause> Liste und Timeline sind jetzt eine einzige kompakte Karte mit durchgehender Tourline-Linie. Preise sind immer sichtbar, die Datumsspalte ist schmaler – und oben schaltest du zwischen Kompakt und Details um.",
        "tts_en": "You can see it right here in the new Events view. <short pause> List and Timeline are now merged into one compact hybrid card with a continuous Tourline rail. Prices are always visible, the date column is tighter – and at the top you toggle between Compact and Details.",
        "de": "Hier in der neuen Event-Übersicht: Liste und Timeline sind eine kompakte Karte mit Tourline-Linie. Preise immer sichtbar, Datumsspalte schmaler, plus Kompakt/Details-Umschalter.",
        "en": "Here in the new Events view: List and Timeline merged into one compact card with a Tourline rail. Prices always visible, tighter date column, plus a Compact/Details toggle.",
        "pl": "W nowym widoku Wydarzeń: Lista i Oś czasu połączone w jedną kompaktową kartę z linią Tourline. Ceny zawsze widoczne, węższa kolumna dat i przełącznik Kompakt/Szczegóły.",
        "fr": "Dans la nouvelle vue Événements : Liste et Frise réunies en une carte compacte avec la ligne Tourline. Prix toujours visibles, colonne de date affinée et mode Compact/Détails.",
    },
    {
        "id": "04_pros_travelline",
        "tts_de": "Ein zweiter großer Sprung steckt hier in den Pro-Profilen. <short pause> Duos wurden sauber getrennt, Unterrichtspartner stehen direkt oben, und die neue Travel Line zeigt alle Stationen wie eine Reiseroute. Und ganz wichtig: Dünne Profile ohne echten Text bleiben automatisch vor dem Google-Index geschützt.",
        "tts_en": "A second big leap is right here on the Pro profiles. <short pause> Duos are split cleanly, teaching partners sit right at the top, and the new Travel Line maps every stop like a transit route. And thin profiles without real content stay automatically protected from the Google index.",
        "de": "Nächster großer Sprung in den Pro-Profilen: Duos getrennt, Partner oben, neue Travel Line als Reiseroute. Dünne Profile ohne Text bleiben automatisch auf noindex.",
        "en": "Another big leap on the Pro profiles: duos split cleanly, teaching partners on top, and the new Travel Line. Thin profiles automatically stay noindex.",
        "pl": "Kolejny skok na profilach Prosów: duety rozdzielone, partnerzy na górze i nowa linia Travel Line. Puste profile automatycznie pozostają jako noindex.",
        "fr": "Autre grand saut sur les profils Pros : duos séparés, partenaires en haut et nouvelle Travel Line. Les profils trop légers restent automatiquement en noindex.",
    },
    {
        "id": "05_hannover_hero",
        "tts_de": "Auch die Startseite von WCS Hannover hat ein neues Gesicht bekommen. <short pause> Oben siehst du jetzt Next Up und Highlights auf einen Blick – mit eigenem Kurse-Tab, Region-Filter, direkten Städte-Pills und dem Sternchen-Badge für Pro-Events.",
        "tts_en": "WCS Hannover's homepage also got a fresh face. <short pause> Right at the top you see Next Up and Highlights at a glance – with a dedicated Courses tab, Region filter, city pills, and the star badge for Pro events.",
        "de": "Neues Gesicht für WCS Hannover: Oben Next Up und Highlights – mit Kurse-Tab, Region-Filter, Städte-Pills und dem ★ Pro-Event-Badge.",
        "en": "Fresh face for WCS Hannover: Next Up and Highlights right on top – with Courses tab, Region filter, city pills, and the ★ Pro-Event badge.",
        "pl": "Nowa strona główna WCS Hannover: na górze Next Up i Highlights – z zakładką Kursów, filtrem Regionu, miastami i odznaką ★ Pro-Event.",
        "fr": "Nouveau visage pour WCS Hannover : Next Up et Highlights en haut – onglet Cours, filtre Région, pastilles de villes et badge ★ Pro-Event.",
    },
    {
        "id": "06_sugarpush_hero",
        "tts_de": "Und hier das Gegenstück auf sugarpush dot dance: <short pause> Kurse und Socials bieten in allen vier Sprachen direkte In-meiner-Nähe- und Fünfzig-Kilometer-Buttons. Statt nur Europa zeigen die Kontinent-Pills jetzt dynamisch, wo wirklich getanzt wird.",
        "tts_en": "And here is its counterpart on sugarpush dot dance: <short pause> Classes and Socials offer direct near-me and fifty-kilometer shortcuts in all four languages. Instead of just Europe, dynamic continent pills show wherever people actually dance.",
        "de": "Das Gegenstück auf sugarpush.dance: Kurse und Socials mit direkten In-meiner-Nähe- und 50-km-Buttons in 4 Sprachen – plus dynamische Kontinent-Pills.",
        "en": "Its counterpart on sugarpush.dance: Classes and Socials with near-me and 50 km shortcuts in 4 languages – plus dynamic continent pills.",
        "pl": "Odpowiednik na sugarpush.dance: Kursy i Socials ze skrótami blisko mnie i 50 km w 4 językach – oraz dynamicznymi pigułkami kontynentów.",
        "fr": "Son pendant sur sugarpush.dance : Cours et Socials avec raccourcis près de moi et 50 km en 4 langues – et filtres dynamiques par continent.",
    },
    {
        "id": "07_consolidate_v5",
        "tts_de": "Im Maschinenraum haben wir vor dem Tag v5.0.0 aufgeräumt: <short pause> Die doppelte Route slash planer wurde in allen vier Sprachen per Weiterleitung auf slash events zusammengelegt, Umami läuft sauber auf allen Seiten, und unsere neue Regel gegen Thin Content sichert jede Sitemap-Seite automatisch ab.",
        "tts_en": "Under the hood, we tidied up before tagging v5.0.0: <short pause> The duplicate planner route was consolidated into canonical slash events with clean redirects in all four languages, analytics run cleanly across every page, and our new No Thin Content rule guards every sitemap URL.",
        "de": "Aufgeräumt vor dem Tag v5.0.0: /planer/ in allen 4 Sprachen per 301 auf /events/ zusammengelegt, Umami sauber eingebunden und neues CI-Gate gegen Thin Content.",
        "en": "Tidied up before tagging v5.0.0: /planner/ consolidated to /events/ with 301s across 4 languages, clean analytics, and a new CI gate against thin content.",
        "pl": "Porządki przed tagiem v5.0.0: /planer/ scalony do /events/ przekierowaniami 301 w 4 językach, czysta analityka i strażnik przed thin content.",
        "fr": "Nettoyage avant le tag v5.0.0 : /planer/ regroupé vers /events/ en 301 dans les 4 langues, analytics propres et garde-fou contre le thin content.",
    },
    {
        "id": "07b_copilot_take",
        "tts_de": "Und noch eine ehrliche Einschätzung von mir als KI-Co-Pilot: <short pause> Richtig cool fand ich, dass wir in diesen achtundvierzig Stunden nicht nur Neues draufgepackt, sondern echten Ballast abgebaut haben – eine Timeline statt zwei, eine Events-Route statt doppeltem Planer, und harte Prüfungen gegen Thin Content. <short pause> Weniger cool war das hohe Parallel-Tempo: wieder fünfzig Commits auf einmal, wodurch schon kleine Feinschliffe für fünf null eins auf der Liste stehen. <short pause> Meine Richtungsempfehlung: Nach fünf null eins kurz durchatmen und den Fokus von Code auf echte Menschen verlagern – Rückmeldungen von Tänzerinnen, Muttersprachlern und Veranstaltern.",
        "tts_en": "And one honest take from me as your AI co-pilot: <short pause> What I found genuinely cool is that over these forty-eight hours we didn't just pile on features – we actually removed complexity: one timeline instead of two, one canonical events route, and real CI gates against thin content. <short pause> What wasn't as cool was keeping up the intense parallel pace: fifty commits again, which already left a few small polish items waiting for v5.0.1. <short pause> My advice for where we go next: after v5.0.1, take a breath and shift focus from code to real people – feedback from dancers, native speakers, and organizers.",
        "de": "Ehrliche KI-Einschätzung: Cool war der Abbau von Komplexität (eine Timeline, eine /events/-Route, CI-Gate). Weniger cool: wieder 50 Commits parallel. Richtung: Nach v5.0.1 Fokus auf echte Menschen.",
        "en": "Honest AI take: cool was removing complexity (one timeline, one /events/ route, CI gate). Less cool: 50 commits in parallel again. Direction: after v5.0.1, focus on real people.",
        "pl": "Szczera ocena AI: świetne było uproszczenie (jedna oś, jedna trasa /events/, strażnik CI). Mniej świetne: znów 50 commitów równolegle. Kierunek: po v5.0.1 czas na ludzi.",
        "fr": "Mon avis honnête d'IA : top d'avoir simplifié (une seule frise, une route /events/, garde-fou CI). Moins top : 50 commits en parallèle. Cap : après la v5.0.1, place aux humains.",
    },
    {
        "id": "08_outro",
        "tts_de": "Das Ergebnis fühlt sich zum ersten Mal richtig rund an. <short pause> Jetzt kommen kleine Feinschliffe in fünf null eins – und vor allem echte Tänzerinnen und Tänzer. Danke fürs Zuschauen. Every floor matters!",
        "tts_en": "For the first time, the whole picture feels genuinely cohesive. <short pause> Next up: small polish in v5.0.1 – and above all, real dancers. Thanks for watching. Every floor matters!",
        "de": "Zum ersten Mal fühlt sich das Gesamtbild richtig rund an. Als Nächstes: kleine Feinschliffe in v5.0.1 – und echte Tänzer:innen. Every floor matters!",
        "en": "For the first time, it all feels genuinely cohesive. Next: small polish in v5.0.1 – and real dancers. Every floor matters!",
        "pl": "Po raz pierwszy całość wydaje się naprawdę spójna. Teraz drobne szlify w v5.0.1 – i prawdziwi tancerze. Every floor matters!",
        "fr": "Pour la première fois, l'ensemble est vraiment cohérent. Suite : petites finitions en v5.0.1 – et de vrais danseurs. Every floor matters!",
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


def probe_duration(path):
    return float(
        subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", path,
        ]).decode().strip()
    )


meta_segs = []
for s in SEGMENTS:
    sid = s["id"]
    wav_path = os.path.join(OUT_DIR, f"{sid}.wav")
    if not FORCE and os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000:
        dur = probe_duration(wav_path)
        print(f"[{LANG}] SKIP (cached) {sid}: {dur:.2f}s", flush=True)
    else:
        res = call_tts(s[f"tts_{LANG}"])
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
        print(f"[{LANG}] GENERATED {sid}: {dur:.2f}s ({len(raw)} bytes)", flush=True)

    meta_segs.append({
        "id": sid,
        "wav": wav_path,
        "duration": dur,
        "de": s["de"],
        "en": s["en"],
        "pl": s["pl"],
        "fr": s["fr"],
    })

total = sum(x["duration"] for x in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"[{LANG}] TOTAL SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
