import os, json, base64, urllib.request, urllib.error, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-en")
OUT_DIR = os.path.join(BASE, "tts")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Personal, authentic, warm, and reflective English video diary tone – "
    "occasionally enthusiastic with a light smile, clear natural pace."
)

SEGMENTS = [
    (
        "01_intro",
        "Hi everyone! Welcome to a short video diary: The Making of Sugar Push. <short pause> Over the next few minutes, I want to take you on a pretty wild journey – from the very first single-page app prototype for West Coast Swing Hannover to a European and global platform with nine hundred twenty-eight active listings across thirty-four countries – built in just fourteen days and one thousand thirty commits.",
        "Hi everyone! Welcome to a short video diary: The Making of Sugar Push. Over the next few minutes, I want to take you on a pretty wild journey – from the very first single-page app prototype for West Coast Swing Hannover to a European and global platform with 928 active listings across 34 countries – built in just 14 days and 1,030 commits.",
        "Hallo zusammen! Willkommen zu einem kleinen Videotagebuch: The Making of Sugar Push. In den nächsten Minuten nehme ich dich mit auf eine ziemlich verrückte Reise – vom allerersten Single-Page-App-Prototypen für West Coast Swing Hannover bis zu einer europäischen und weltweiten Plattform mit 928 aktiven Terminen in 34 Ländern – gebaut in nur 14 Tagen und 1.030 Commits.",
    ),
    (
        "02_origin_spa",
        "It all started pragmatically on December thirteenth – just for our own local scene in Hannover. A single index dot html file that quickly grew to six thousand three hundred sixty lines! <short pause> Data fetched live from a Google Sheet, styling through a Play CDN, and addresses geocoded right in the browser. It worked – but every visitor had to wait, and maintaining that giant file got harder every day. That was the moment we decided to build version two.",
        "It all started pragmatically on December 13 – just for our own local scene in Hannover. A single index.html file that quickly grew to 6,360 lines! Data fetched live from a Google Sheet, styling through a Play CDN, and addresses geocoded right in the browser. It worked – but every visitor had to wait, and maintaining that giant file got harder every day. That was the moment we decided to build v2.",
        "Angefangen hat alles am 13. Dezember ganz pragmatisch – einfach für unsere eigene Szene in Hannover. Eine einzige index.html-Datei, die schnell auf 6.360 Zeilen anwuchs! Daten live aus einem Google Sheet geladen, Styling über ein Play-CDN und Adressen direkt im Browser geokodiert. Es hat funktioniert – aber jeder Besucher musste warten, und die Pflege wurde jeden Tag schwerer. Genau da fiel die Entscheidung für v2.",
    ),
    (
        "03_hannover_live",
        "With version two, we cleaned up the entire architecture: Vite, Preact, TypeScript, and Tailwind, local Leaflet maps, and an automatic four-hour sync producing ready-to-serve JSON files. <short pause> Suddenly, wcs-hannover.de loaded in a flash – with radius search, interactive map, calendar, an organizer comparison, and a built-in BPM counter. And it quickly became obvious: what works in Hannover under 'Learn global, Share local' solves the exact same problem across Europe.",
        "With v2, we cleaned up the entire architecture: Vite, Preact, TypeScript, and Tailwind, local Leaflet maps, and an automatic 4-hour sync producing ready-to-serve JSON files. Suddenly, wcs-hannover.de loaded in a flash – with radius search, interactive map, calendar, an organizer comparison, and a built-in BPM counter. And it quickly became obvious: what works in Hannover under 'Learn global, Share local' solves the exact same problem across Europe.",
        "Mit v2 haben wir die komplette Architektur aufgeräumt: Vite, Preact, TypeScript und Tailwind, lokale Leaflet-Karten und ein automatischer 4-Stunden-Sync für fertige JSON-Dateien. Plötzlich lud wcs-hannover.de blitzschnell – mit Umkreissuche, interaktiver Karte, Kalender, Veranstalter-Vergleich und integriertem BPM-Zähler. Und schnell war klar: Was in Hannover unter „Learn global, Share local“ funktioniert, löst genau dasselbe Problem in ganz Europa.",
    ),
    (
        "04_data_evolution",
        "The real centerpiece of the past two weeks, though, wasn't just the code – it was systematically deepening and refining our dataset. <short pause> We started with around one hundred eighty-five listings in an ever-wider Google Sheet. On December eighteenth came the breakthrough: moving to Cloudflare D-One – a serverless SQL database on the free tier, now at twenty-nine clean migrations with our own bilingual admin console. <short pause> On top of that, more than eighteen autonomous radar automations run around the clock: a daily regional radar, ten rotating European social clusters, global W-S-D-C, Pro event rotations, a weekly seeding worker, a German class radar, and regular quality checks – all tracked through our own Run Analytics. And every single listing is automatically translated into English – one hundred percent bilingual!",
        "The real centerpiece of the past two weeks, though, wasn't just the code – it was systematically deepening and refining our dataset. We started with around 185 listings in an ever-wider Google Sheet. On December 18 came the breakthrough: moving to Cloudflare D1 – a serverless SQL database on the free tier, now at 29 clean migrations with our own bilingual admin console. On top of that, more than 18 autonomous radar automations run around the clock: a daily regional radar, 10 rotating European social clusters, global WSDC, Pro event rotations, a weekly seeding worker, a German class radar, and regular quality checks – all tracked through our own Run Analytics. And every single listing is automatically translated into English – 100% bilingual!",
        "Das eigentliche Herzstück der letzten zwei Wochen war aber nicht nur der Code – sondern die systematische Verdichtung und Verfeinerung unseres Datenbestands. Gestartet sind wir mit rund 185 Terminen in einem immer breiteren Google Sheet. Am 18. Dezember kam der Durchbruch: Umzug auf Cloudflare D1 – eine serverlose SQL-Datenbank im kostenlosen Free Tier, inzwischen mit 29 sauberen Migrationen und eigener zweisprachiger Admin-Konsole. Darüber laufen über 18 autonome Radar-Automations: ein täglicher Regional-Radar, 10 rotierende Europa-Social-Cluster, WSDC weltweit, Pro-Event-Rotationen, ein wöchentlicher Seeding-Worker, ein deutscher Kurs-Radar und regelmäßige Qualitäts-Checks – alles gemessen über unsere Run-Analytics. Und jeder einzelne Eintrag wird automatisch ins Englische übersetzt – 100 % zweisprachig!",
    ),
    (
        "05_worldmap_live",
        "You can see the result live right here on the sugarpush.dance world map: growing from one hundred eighty-five, to five hundred thirty-one, to nine hundred twenty-eight active listings today across thirty-four countries and two hundred eighty-one cities! <short pause> Four hundred eighty-nine open socials and parties, one hundred sixty-eight W-S-D-C festivals worldwide, sixty-one Pro events, and two hundred structured classes – cleanly lazy-loaded so the site stays lightning fast even on mobile.",
        "You can see the result live right here on the sugarpush.dance world map: growing from 185, to 531, to 928 active listings today across 34 countries and 281 cities! 489 open socials and parties, 168 WSDC festivals worldwide, 61 Pro events, and 200 structured classes – cleanly lazy-loaded so the site stays lightning fast even on mobile.",
        "Das Ergebnis siehst du hier live auf der sugarpush.dance-Weltkarte: von 185 über 531 auf heute 928 aktive Termine in 34 Ländern und 281 Städten! 489 offene Socials & Partys, 168 WSDC-Festivals weltweit, 61 Pro-Events und 200 strukturierte Kurse – sauber lazy-loaded, damit die Seite auch mobil blitzschnell bleibt.",
    ),
    (
        "06_seo_split",
        "We took the exact same disciplined approach to search engine optimization. At the beginning, there was literally just one single URL in the sitemap. <short pause> With our version-three S-E-O offensive, every build automatically generates static detail pages for every event – complete with Dance Event structured data, timezones, geo-coordinates, and custom social preview cards. <short pause> What I'm most proud of is our multi-brand split-indexing: both brands build from the exact same codebase without cannibalizing each other on Google. wcs-hannover.de keeps canonical ownership for Hannover and everything within one hundred seventy-five kilometers; sugarpush.dance owns international search in English and German. The result just days after soft launch: over one thousand six hundred fifty URLs in the live sitemap – and six hundred forty-one pages already indexed in Google Search Console!",
        "We took the exact same disciplined approach to SEO. At the beginning, there was literally just 1 single URL in the sitemap. With our v3 SEO offensive, every build automatically generates static detail pages for every event – complete with DanceEvent structured data, timezones, geo-coordinates, and custom social preview cards. What I'm most proud of is our multi-brand split-indexing: both brands build from the exact same codebase without cannibalizing each other on Google. wcs-hannover.de keeps canonical ownership for Hannover and ≤ 175 km; sugarpush.dance owns international search in English and German. The result just days after soft launch: over 1,650 URLs in the live sitemap – and 641 pages already indexed in Google Search Console!",
        "Genauso konsequent haben wir die Suchmaschinen-Optimierung umgesetzt. Am Anfang gab es genau 1 einzelne URL in der Sitemap. Mit unserer v3-SEO-Offensive generiert jeder Build vollautomatisch statische Detailseiten für jedes Event – samt DanceEvent-Strukturdaten, Zeitzonen, Geo-Koordinaten und eigenen Social-Vorschaubildern. Besonders stolz bin ich auf unser Multi-Brand-Split-Indexing: Beide Marken entstehen aus derselben Codebasis, ohne sich bei Google zu kannibalisieren. wcs-hannover.de behält die kanonische Hoheit für Hannover und ≤ 175 km; sugarpush.dance übernimmt international auf Englisch und Deutsch. Das Ergebnis wenige Tage nach dem Soft Launch: über 1.650 URLs in der Live-Sitemap – und 641 Seiten bereits in der Google Search Console indiziert!",
    ),
    (
        "07_usps_planner",
        "Beyond data and S-E-O, our goal has always been genuine standout features that save dancers real time. <short pause> In the Event Planner, you spot schedule conflicts at a glance, bookmark your season without an account – and subscribe to any filter combination in one click as a live dynamic calendar in Apple, Google, or Outlook. Add to that our one-click WhatsApp digest for local groups and an A-I flyer upload that extracts event details in seconds.",
        "Beyond data and SEO, our goal has always been genuine standout features that save dancers real time. In the Event Planner, you spot schedule conflicts at a glance, bookmark your season without an account – and subscribe to any filter combination in one click as a live dynamic calendar in Apple, Google, or Outlook. Add to that our 1-click WhatsApp digest for local groups and an AI flyer upload that extracts event details in seconds.",
        "Neben Daten und SEO ging es uns immer um echte Alleinstellungsmerkmale, die Tänzerinnen und Tänzern wirklich Zeit sparen. Im Event-Planer erkennst du Termin-Überschneidungen auf einen Blick, merkst dir deine Saison ohne Account – und abonnierst jede Filter-Kombination mit 1 Klick als dynamischen Live-Kalender in Apple, Google oder Outlook. Dazu kommen unser 1-Klick-WhatsApp-Text für lokale Gruppen und ein KI-Flyer-Upload, der Event-Infos in Sekunden ausliest.",
    ),
    (
        "08_usps_board_pros",
        "And we thought ahead for organizers, too: every event page comes with our calm community board for waitlists, ticket handovers, and – with a little wink – Social and Hangouts, complete with dice-rolled West Coast Swing nicknames like Playful Coaster. Who knows, maybe Sugar Push will even accidentally become a matchmaking platform one day! <short pause> Organizers embed this live board right onto their own website with a one-click snippet – as a full list, a compact nudge, or a simple link. Completely free, zero cookies, zero ads, and no login required.",
        "And we thought ahead for organizers, too: every event page comes with our calm community board for waitlists, ticket handovers, and – with a little wink – Social & Hangouts, complete with dice-rolled WCS nicknames like Playful Coaster. Who knows, maybe Sugar Push will even accidentally become a matchmaking platform one day! Organizers embed this live board right onto their own website with a 1-click snippet – as a full list, a compact nudge, or a simple link. Completely free, zero cookies, zero ads, and no login required.",
        "Und auch für Veranstalter haben wir weitergedacht: Auf jeder Event-Seite läuft unsere ruhige Community-Pinnwand für Wartelisten, Ticket-Weitergaben und – mit einem kleinen Augenzwinkern – „Social & Anschluss“, inklusive würfelbarer WCS-Fantasienamen wie Playful Coaster. Wer weiß, vielleicht wird Sugar Push ja eines Tages versehentlich zur Partnervermittlung! Veranstalter betten dieses Live-Board per 1-Klick-Snippet direkt in ihre Website ein – als Liste, kompakten Nudge oder einfachen Link. Komplett kostenlos, ohne Cookies, ohne Werbung und ohne Login.",
    ),
    (
        "09_pros_live",
        "Our Pro and Teacher Radar keeps growing every week as well: two hundred sixty-eight pros are already linked through their events, with fifty-one curated profiles live. And with our Community Heroes vision, we want to visibly celebrate the volunteers who keep dance floors alive week after week.",
        "Our Pro & Teacher Radar keeps growing every week as well: 268 pros are already linked through their events, with 51 curated profiles live. And with our Community Heroes vision, we want to visibly celebrate the volunteers who keep dance floors alive week after week.",
        "Auch unser Pro- & Trainer-Radar wächst jede Woche weiter: 268 Pros sind bereits über ihre Events verknüpft, 51 kuratierte Profile live. Und mit unserer Vision der Community Heroes wollen wir genau die Menschen sichtbar feiern, die Woche für Woche ehrenamtlich die Tanzflächen am Laufen halten.",
    ),
    (
        "10_honest_opinion",
        "Finally, an honest outside perspective – the unfiltered opinion of my A-I co-pilot Antigravity, who helped build every single line of this project. <short pause> Four things really stand out: First, almost every feature solves a real dance-floor pain point instead of tech for tech's sake. Second, the engineering discipline – one thousand thirty commits, automated tests, clean split-indexing, and zero recurring cost traps. Third, the real treasure isn't the code, it's this deeply curated bilingual dataset combined with an ad-free ethos – nobody replicates that overnight. <short pause> And fourth, honestly and constructively looking ahead: tech and data are miles ahead now. The next big leap isn't another feature – it's real-world visibility, organizer embeds, partnerships, and those very first real board matches on the dance floor!",
        "Finally, an honest outside perspective – the unfiltered opinion of my AI co-pilot Antigravity, who helped build every single line of this project. Four things really stand out: 1. Almost every feature solves a real dance-floor pain point instead of tech for tech's sake. 2. The engineering discipline – 1,030 commits, automated tests, clean split-indexing, and zero recurring cost traps. 3. The real treasure isn't the code, it's this deeply curated bilingual dataset combined with an ad-free ethos. 4. Honestly looking ahead: tech and data are miles ahead now – the next big leap is real-world visibility, organizer embeds, partnerships, and those very first real board matches!",
        "Zum Schluss noch ein ehrlicher Blick von außen – die ungefilterte Meinung meines KI-Co-Piloten Antigravity, der jede einzelne Zeile dieses Projekts mitgebaut hat. Vier Dinge stechen heraus: 1. Fast jedes Feature löst ein echtes Problem auf der Tanzfläche statt Technik zum Selbstzweck. 2. Die Architektur-Disziplin – 1.030 Commits, automatisierte Tests, sauberes Split-Indexing und 0 € laufende Kostenfalle. 3. Der eigentliche Schatz ist nicht der Code, sondern diese verdichtete zweisprachige Datenbasis samt werbefreier Haltung. 4. Ehrlich nach vorn: Technik und Daten sind meilenweit voraus – jetzt zählen echte Sichtbarkeit, Veranstalter-Embeds, Partnerschaften und die ersten echten Pinnwand-Matches!",
    ),
    (
        "11_outro",
        "What a journey in just two weeks – and it truly feels like only chapter one. <short pause> Thank you for watching, and thank you to everyone keeping West Coast Swing alive everywhere. Every floor matters – from your hometown to global events. See you on the dance floor!",
        "What a journey in just two weeks – and it truly feels like only chapter one. Thank you for watching, and thank you to everyone keeping West Coast Swing alive everywhere. Every floor matters – from your hometown to global events. See you on the dance floor!",
        "Was für eine Reise in nur zwei Wochen – und es fühlt sich wirklich erst an wie Kapitel eins. Danke fürs Zuschauen und danke an alle, die West Coast Swing überall lebendig halten. Every floor matters – from your hometown to global events. Wir sehen uns auf der Tanzfläche!",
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
for seg_id, tts_text, sub_en, sub_de in SEGMENTS:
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
        "subtitle_en": sub_en,
        "subtitle_de": sub_de,
    })

total = sum(s["duration"] for s in meta_segs)
meta_path = os.path.join(OUT_DIR, "meta.json")
with open(meta_path, "w", encoding="utf-8") as f:
    json.dump({"segments": meta_segs, "total_speech_sec": total}, f, indent=2, ensure_ascii=False)
print(f"TOTAL SPEECH EN: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
