import os, json, base64, urllib.request, urllib.error, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush")
OUT_DIR = os.path.join(BASE, "tts")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Persönlich, authentisch, warm und reflektiert wie in einem guten Videotagebuch, "
    "stellenweise begeistert und mit leichtem Schmunzeln, klares angenehmes Erzähltempo."
)

SEGMENTS = [
    (
        "01_intro",
        "Hallo zusammen! Willkommen zu einem kleinen Videotagebuch: The Making of Sugar Push. <short pause> In den nächsten rund fünf Minuten nehme ich dich mit auf eine ziemlich verrückte Reise – vom ersten Single-Page-App-Prototypen für West Coast Swing Hannover bis zu einer europäischen und weltweiten Plattform mit neunhundertachtundzwanzig aktiven Terminen in vierunddreißig Ländern – gebaut in nur vierzehn Tagen und eintausenddreißig Commits.",
        "Hallo zusammen! Willkommen zu einem kleinen Videotagebuch: The Making of Sugar Push. In den nächsten rund 5 Minuten nehme ich dich mit auf eine ziemlich verrückte Reise – vom ersten Single-Page-App-Prototypen für West Coast Swing Hannover bis zu einer europäischen und weltweiten Plattform mit 928 aktiven Terminen in 34 Ländern – gebaut in nur 14 Tagen und 1.030 Commits.",
        "Hi everyone! Welcome to a short video diary: The Making of Sugar Push. Over the next ~5 minutes, I'll take you on a wild journey – from the first single-page app prototype for West Coast Swing Hannover to a European and global platform with 928 active events across 34 countries – built in just 14 days and 1,030 commits.",
    ),
    (
        "02_origin_spa",
        "Angefangen hat alles am dreizehnten Dezember ganz pragmatisch – für unsere eigene Szene in Hannover. Eine einzige index-dot-html-Datei, die in kurzer Zeit auf sechstausenddreihundertsechzig Zeilen angewachsen ist! <short pause> Daten direkt live aus einem Google Sheet geladen, Styling über ein Play-CDN, Adressen erst im Browser geokodiert. Es hat funktioniert – aber jeder Besucher musste warten, und die Datei wurde immer schwerer pflegbar. Genau da fiel die Entscheidung für Version zwei.",
        "Angefangen hat alles am 13. Dezember ganz pragmatisch – für unsere eigene Szene in Hannover. Eine einzige index.html-Datei, die in kurzer Zeit auf 6.360 Zeilen angewachsen ist! Daten direkt live aus einem Google Sheet geladen, Styling über ein Play-CDN, Adressen erst im Browser geokodiert. Es hat funktioniert – aber jeder Besucher musste warten, und die Datei wurde immer schwerer pflegbar. Genau da fiel die Entscheidung für v2.",
        "It all started pragmatically on December 13 – for our own local scene in Hannover. A single index.html file that quickly grew to 6,360 lines! Data loaded live from a Google Sheet, styling via a Play CDN, addresses geocoded in the browser. It worked – but every visitor had to wait, and the file got harder to maintain. That's when we decided to build v2.",
    ),
    (
        "03_hannover_live",
        "Mit Version zwei haben wir die komplette Architektur aufgeräumt: Vite, Preact, TypeScript und Tailwind, lokale Leaflet-Karten und ein automatischer Vier-Stunden-Sync für fertige JSON-Daten. <short pause> Plötzlich lud wcs-hannover.de blitzschnell – mit Umkreissuche, Karte, Kalender, Veranstalter-Vergleich und integriertem BPM-Zähler. Und schnell war klar: Was in Hannover unter dem Motto Learn global, Share local funktioniert, löst genau dasselbe Problem in ganz Europa.",
        "Mit v2 haben wir die komplette Architektur aufgeräumt: Vite, Preact, TypeScript und Tailwind, lokale Leaflet-Karten und ein automatischer 4-Stunden-Sync für fertige JSON-Daten. Plötzlich lud wcs-hannover.de blitzschnell – mit Umkreissuche, Karte, Kalender, Veranstalter-Vergleich und integriertem BPM-Zähler. Und schnell war klar: Was in Hannover unter dem Motto „Learn global, Share local“ funktioniert, löst genau dasselbe Problem in ganz Europa.",
        "With v2, we rebuilt the architecture cleanly: Vite, Preact, TypeScript, Tailwind, local Leaflet maps, and an automatic 4-hour sync producing static JSON. Suddenly wcs-hannover.de loaded in a flash – with radius search, map, calendar, organizer comparison, and a built-in BPM counter. And it quickly became clear: what works in Hannover under 'Learn global, Share local' solves the exact same problem across Europe.",
    ),
    (
        "04_data_evolution",
        "Das eigentliche Herzstück der letzten zwei Wochen war aber nicht nur der Code – sondern die systematische Verdichtung unseres Datenbestandes. <short pause> Gestartet sind wir mit rund hundertfünfundachtzig Terminen in einem immer breiter werdenden Google Sheet. Am achtzehnten Dezember kam der Befreiungsschlag: Umzug auf Cloudflare Dee-One – serverlose SQL-Datenbank im kostenlosen Free Tier, inzwischen mit neunundzwanzig sauberen Migrationen und einer eigenen zweisprachigen Admin-Konsole. <short pause> Darüber laufen heute über achtzehn autonome Radar-Automations: ein täglicher Regional-Radar, zehn rotierende Europa-Social-Cluster, W-S-D-C weltweit, Pro-Event-Rotationen, ein wöchentlicher Seeding-Worker, ein deutscher Kurs-Radar und regelmäßige Qualitäts-Checks – alles gemessen über eigene Run-Analytics. Und jeder einzelne Eintrag wird automatisch ins Englische übersetzt – hundert Prozent zweisprachig!",
        "Das eigentliche Herzstück der letzten zwei Wochen war aber nicht nur der Code – sondern die systematische Verdichtung unseres Datenbestandes. Gestartet sind wir mit rund 185 Terminen in einem immer breiter werdenden Google Sheet. Am 18. Dezember kam der Befreiungsschlag: Umzug auf Cloudflare D1 – serverlose SQL-Datenbank im kostenlosen Free Tier, inzwischen mit 29 sauberen Migrationen und einer eigenen zweisprachigen Admin-Konsole. Darüber laufen heute über 18 autonome Radar-Automations: ein täglicher Regional-Radar, 10 rotierende Europa-Social-Cluster, WSDC weltweit, Pro-Event-Rotationen, ein wöchentlicher Seeding-Worker, ein deutscher Kurs-Radar und regelmäßige Qualitäts-Checks – alles gemessen über eigene Run-Analytics. Und jeder einzelne Eintrag wird automatisch ins Englische übersetzt – 100 % zweisprachig!",
        "The true heart of the past two weeks wasn't just the code – it was systematically deepening and refining our dataset. We started with around 185 events in an ever-wider Google Sheet. On December 18 came the breakthrough: migrating to Cloudflare D1 – a serverless SQL database on the free tier, now at 29 clean migrations with our own bilingual admin console. Today, 18+ autonomous radar automations keep it fresh: a daily regional radar, 10 rotating European social clusters, global WSDC, Pro event rotations, a weekly seeding worker, a German course radar, and regular QA checks – all tracked via Run Analytics. And every single entry is translated into English – 100% bilingual!",
    ),
    (
        "05_worldmap_live",
        "Das Ergebnis siehst du hier live auf der Weltkarte von sugarpush.dance: Von hundertfünfundachtzig über fünfhunderteinunddreißig auf heute neunhundertachtundzwanzig aktive Termine in vierunddreißig Ländern und zweihunderteinundachtzig Städten! <short pause> Vierhundertneunundachtzig offene Socials und Partys, hundertachtundsechzig W-S-D-C-Festivals weltweit, einundsechzig Pro-Events und zweihundert strukturierte Kurse – technisch sauber getrennt geladen, damit die Seite auch mobil rasend schnell bleibt.",
        "Das Ergebnis siehst du hier live auf der Weltkarte von sugarpush.dance: Von 185 über 531 auf heute 928 aktive Termine in 34 Ländern und 281 Städten! 489 offene Socials & Partys, 168 WSDC-Festivals weltweit, 61 Pro-Events und 200 strukturierte Kurse – technisch sauber getrennt geladen, damit die Seite auch mobil rasend schnell bleibt.",
        "You can see the result live here on the sugarpush.dance world map: from 185 to 531 to 928 active listings today across 34 countries and 281 cities! 489 open socials & parties, 168 global WSDC festivals, 61 Pro events, and 200 structured classes – cleanly lazy-loaded so the site stays lightning fast on mobile.",
    ),
    (
        "06_seo_split",
        "Genauso konsequent haben wir die Suchmaschinen-Optimierung gedacht. Am Anfang stand genau eine einzige URL in der Sitemap. <short pause> Mit der Version-drei-S-E-O-Offensive generiert jeder Build vollautomatisch eigene statische Detailseiten für jedes Event – mit komplettem Dance-Event-Schema inklusive Zeitzone, Geo-Koordinaten und individuellen Vorschaubildern. <short pause> Besonders stolz bin ich auf unser Multi-Brand-Split-Indexing: Beide Marken entstehen aus genau derselben Codebasis – ohne sich bei Google zu kannibalisieren. wcs-hannover.de behält die kanonische Hoheit für Hannover und alles bis hundertfünfundsiebzig Kilometer; sugarpush.dance übernimmt international auf Englisch und Deutsch. Das Ergebnis wenige Tage nach dem Soft Launch: über eintausendsechshundertfünfzig URLs in der Live-Sitemap – und bereits sechshunderteinundvierzig Seiten in der Google Search Console indiziert!",
        "Genauso konsequent haben wir die Suchmaschinen-Optimierung gedacht. Am Anfang stand genau 1 einzige URL in der Sitemap. Mit der v3-SEO-Offensive generiert jeder Build vollautomatisch eigene statische Detailseiten für jedes Event – mit komplettem DanceEvent-Schema inklusive Zeitzone, Geo-Koordinaten und individuellen Vorschaubildern. Besonders stolz bin ich auf unser Multi-Brand-Split-Indexing: Beide Marken entstehen aus derselben Codebasis – ohne sich bei Google zu kannibalisieren. wcs-hannover.de behält die kanonische Hoheit für Hannover und ≤ 175 km; sugarpush.dance übernimmt international auf Englisch und Deutsch. Das Ergebnis wenige Tage nach dem Soft Launch: über 1.650 URLs in der Live-Sitemap – und bereits 641 Seiten in der Google Search Console indiziert!",
        "We took the same disciplined approach to SEO. At first, there was just 1 single URL in the sitemap. With our v3 SEO offensive, every build automatically generates static detail pages for every event – with complete DanceEvent schema including timezones, geo-coordinates, and custom social preview images. I'm especially proud of our multi-brand split-indexing: both brands build from the exact same codebase without cannibalizing each other on Google. wcs-hannover.de stays canonical for Hannover & ≤ 175 km; sugarpush.dance owns international English & German search. Just days after soft launch: 1,650+ URLs in the live sitemap – and 641 pages already indexed in Google Search Console!",
    ),
    (
        "07_usps_planner",
        "Neben Daten und S-E-O ging es uns immer um echte Alleinstellungsmerkmale, die Tänzerinnen und Tänzern wirklich Zeit sparen. <short pause> Im Event-Planer erkennst du Termin-Überschneidungen auf einen Blick, merkst dir deine Saison ohne Account – und abonnierst jede beliebige Filter-Kombination mit einem Klick als dynamischen Live-Kalender in Apple, Google oder Outlook. Dazu kommen der Ein-Klick-WhatsApp-Text für lokale Gruppen und ein Flyer-Upload mit künstlicher Intelligenz, der Termine in Sekunden ausliest.",
        "Neben Daten und SEO ging es uns immer um echte Alleinstellungsmerkmale, die Tänzerinnen und Tänzern wirklich Zeit sparen. Im Event-Planer erkennst du Termin-Überschneidungen auf einen Blick, merkst dir deine Saison ohne Account – und abonnierst jede beliebige Filter-Kombination mit einem Klick als dynamischen Live-Kalender in Apple, Google oder Outlook. Dazu kommen der 1-Klick-WhatsApp-Text für lokale Gruppen und ein KI-Flyer-Upload, der Termine in Sekunden ausliest.",
        "Beyond data and SEO, our focus has always been genuine USPs that save dancers real time. In the Event Planner, you spot schedule conflicts at a glance, bookmark your season without an account – and subscribe to any filter combination as a live dynamic calendar in Apple, Google, or Outlook. Plus a 1-click WhatsApp digest for local groups and AI flyer upload that extracts event details in seconds.",
    ),
    (
        "08_usps_board_pros",
        "Und auch für Veranstalter haben wir weitergedacht: Auf jeder Event-Seite läuft unsere ruhige Pinnwand für Wartelisten, Ticket-Weitergaben und – mit einem kleinen Augenzwinkern – Social und Anschluss, inklusive würfelbarer West-Coast-Swing-Fantasienamen wie Playful Coaster. Wer weiß, vielleicht wird Sugar Push ja sogar mal versehentlich zur Partnervermittlung! <short pause> Veranstalter binden dieses Live-Board per Ein-Klick-Snippet direkt in ihre eigene Website ein – als Liste, kompakten Hinweis oder einfachen Link. Komplett kostenlos, ohne Cookies, ohne Werbung und ohne Account-Zwang.",
        "Und auch für Veranstalter haben wir weitergedacht: Auf jeder Event-Seite läuft unsere ruhige Pinnwand für Wartelisten, Ticket-Weitergaben und – mit einem kleinen Augenzwinkern – „Social & Anschluss“, inklusive würfelbarer WCS-Fantasienamen wie Playful Coaster. Wer weiß, vielleicht wird Sugar Push ja sogar mal versehentlich zur Partnervermittlung! Veranstalter binden dieses Live-Board per 1-Klick-Snippet direkt in ihre eigene Website ein – als Liste, kompakten Nudge oder einfachen Link. Komplett kostenlos, ohne Cookies, ohne Werbung und ohne Account-Zwang.",
        "And we thought ahead for organizers too: every event page features our calm board for waitlists, ticket handovers, and – with a wink – Social & Hangouts, complete with dice-rolled WCS nicknames like Playful Coaster. Who knows, Sugar Push might even accidentally play matchmaker one day! Organizers embed this live board onto their own site with a 1-click snippet – as a full list, compact nudge, or simple link. Completely free, zero cookies, zero ads, and no login required.",
    ),
    (
        "09_pros_live",
        "Auch das Pro- und Trainer-Radar wächst jede Woche weiter: zweihundertachtundsechzig Pros sind schon über ihre Events verknüpft, einundfünfzig kuratierte Profile bereits live. Und mit der Idee unserer Community Heroes wollen wir genau die Menschen sichtbar feiern, die Woche für Woche ehrenamtlich die Tanzflächen am Laufen halten.",
        "Auch das Pro- & Trainer-Radar wächst jede Woche weiter: 268 Pros sind schon über ihre Events verknüpft, 51 kuratierte Profile bereits live. Und mit der Idee unserer Community Heroes wollen wir genau die Menschen sichtbar feiern, die Woche für Woche ehrenamtlich die Tanzflächen am Laufen halten.",
        "Our Pro & Teacher Radar grows every week too: 268 pros are already linked through their events, with 51 curated profiles live. And with our Community Heroes vision, we want to visibly celebrate the volunteers who keep dance floors alive week after week.",
    ),
    (
        "10_honest_opinion",
        "Zum Schluss noch ein ehrlicher Blick von außen – nämlich die ungefilterte Meinung meines KI-Co-Piloten Antigravity, der jede Zeile dieses Projekts mitgebaut hat. <short pause> Vier Dinge stechen wirklich heraus: Erstens, fast jedes Feature löst ein echtes Problem auf der Tanzfläche statt bloßer Technik-Spielerei. Zweitens, die Architektur-Disziplin – eintausenddreißig Commits, automatisierte Tests, sauberes Split-Indexing und null laufende Kostenfalle. Drittens, der eigentliche Schatz ist gar nicht der Code, sondern diese verdichtete, zweisprachige Datenbasis samt werbefreier Haltung – das baut niemand mal eben nach. <short pause> Und viertens, ganz ehrlich und konstruktiv: Technik und Daten sind jetzt meilenweit voraus. Der nächste große Schritt ist nicht noch ein Feature – sondern echte Sichtbarkeit, Veranstalter-Embeds, Partnerschaften und die ersten echten Pinnwand-Matches auf der Tanzfläche!",
        "Zum Schluss noch ein ehrlicher Blick von außen – die ungefilterte Meinung meines KI-Co-Piloten Antigravity, der jede Zeile dieses Projekts mitgebaut hat. Vier Dinge stechen heraus: 1. Fast jedes Feature löst ein echtes Problem auf der Tanzfläche statt bloßer Technik-Spielerei. 2. Die Architektur-Disziplin – 1.030 Commits, Tests, sauberes Split-Indexing und 0 € Kostenfalle. 3. Der eigentliche Schatz ist nicht der Code, sondern die verdichtete, zweisprachige Datenbasis samt werbefreier Haltung. 4. Ehrlich nach vorn: Technik und Daten sind meilenweit voraus – jetzt zählt echte Sichtbarkeit, Veranstalter-Embeds, Partnerschaften und die ersten echten Pinnwand-Matches!",
        "Finally, an honest outside perspective – the unfiltered opinion of my AI co-pilot Antigravity, who helped build every line of this project. Four things stand out: 1. Almost every feature solves a real dance-floor pain point rather than tech for tech's sake. 2. Engineering discipline – 1,030 commits, automated tests, clean split-indexing, and zero cost traps. 3. The real treasure isn't the code, it's this rich bilingual dataset combined with an ad-free ethos. 4. Honestly looking ahead: tech and data are miles ahead now – the next big leap is real-world adoption, organizer embeds, partnerships, and those first real board matches!",
    ),
    (
        "11_outro",
        "Was für eine Reise in gerade einmal zwei Wochen – und gefühlt war das erst Kapitel eins. <short pause> Danke fürs Zuschauen, danke an alle, die West Coast Swing überall lebendig halten. Every floor matters – from your hometown to global events. Wir sehen uns auf der Tanzfläche!",
        "Was für eine Reise in gerade einmal zwei Wochen – und gefühlt war das erst Kapitel eins. Danke fürs Zuschauen, danke an alle, die West Coast Swing überall lebendig halten. Every floor matters – from your hometown to global events. Wir sehen uns auf der Tanzfläche!",
        "What a journey in just two weeks – and it feels like only chapter one. Thanks for watching, and thank you to everyone keeping West Coast Swing alive everywhere. Every floor matters – from your hometown to global events. See you on the dance floor!",
    ),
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
            with urllib.request.urlopen(req, timeout=150) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            print(f"Attempt {attempt}/{retries} failed: {e}", flush=True)
            if attempt == retries:
                raise
            time.sleep(4)


def probe_duration(path):
    return float(
        subprocess.check_output([
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", path,
        ]).decode().strip()
    )


meta_segs = []
for seg_id, tts_text, sub_de, sub_en in SEGMENTS:
    wav_path = os.path.join(OUT_DIR, f"{seg_id}.wav")
    if not FORCE and os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000:
        dur = probe_duration(wav_path)
        print(f"SKIP (cached) {seg_id}: {dur:.2f}s", flush=True)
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
            print(f"NO AUDIO on {seg_id}: {json.dumps(res)[:600]}", flush=True)
            sys.exit(1)
        raw = base64.b64decode(audio_b64)
        with open(wav_path, "wb") as f:
            f.write(raw)
        dur = probe_duration(wav_path)
        print(f"GENERATED {seg_id}: {dur:.2f}s ({len(raw)} bytes)", flush=True)

    meta_segs.append({
        "id": seg_id,
        "wav": wav_path,
        "duration": dur,
        "subtitle_de": sub_de,
        "subtitle_en": sub_en,
    })

total = sum(s["duration"] for s in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"TOTAL SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
