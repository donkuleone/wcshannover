import os, json, base64, urllib.request, urllib.error, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-v2")
OUT_DIR = os.path.join(BASE, "tts-de")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Persönlich, authentisch, warm und reflektiert wie in einem guten Videotagebuch, "
    "bei Erfolgen begeistert, bei den Rückschlägen ehrlich und selbstkritisch mit leichtem Schmunzeln, "
    "klares angenehmes Erzähltempo."
)

SEGMENTS = [
    (
        "01_intro",
        "Hallo zusammen! Willkommen zur zweiten Ausgabe unseres Videotagebuchs: The Making of Sugar Push – Edition Version fünf. <short pause> Erst gestern haben wir die erste Folge gedreht – und in nur vierundzwanzig Stunden ist so viel passiert, dass wir ein Update brauchten. Eintausendzweihundertvierunddreißig aktive Termine in fünfunddreißig Ländern, vier Sprachen, eintausendhundertsechsundneunzig Commits – und ehrlich gesagt auch der bisher heftigste Tag voller Regressionen und Extra-Schleifen. Los geht's!",
        "Hallo zusammen! Willkommen zur zweiten Ausgabe unseres Videotagebuchs: The Making of Sugar Push – Edition v5.0. Erst gestern haben wir die erste Folge gedreht – und in nur 24 Stunden ist so viel passiert, dass wir ein Update brauchten. 1.234 aktive Termine in 35 Ländern, 4 Sprachen, 1.196 Commits – und ehrlich gesagt auch der bisher heftigste Tag voller Regressionen und Extra-Schleifen. Los geht's!",
        "Hi everyone! Welcome to the second edition of our video diary: The Making of Sugar Push – v5.0 Edition. We filmed the first episode only yesterday – and so much happened in just 24 hours that we needed an update. 1,234 active listings across 35 countries, 4 languages, 1,196 commits – and honestly, our roughest day yet full of regressions and extra iterations. Let's dive in!",
    ),
    (
        "02_origin_spa",
        "Kurz zur Einordnung, woher wir kommen: Am dreizehnten Dezember startete alles als einzelne index-dot-html-Datei für Hannover – sechstausenddreihundertsechzig Zeilen, Google Sheet live geladen, rund hundertfünfundachtzig Termine. <short pause> In fünfzehn Tagen ging es über Vite, Preact und TypeScript, den Umzug auf Cloudflare Dee-One im kostenlosen Free Tier und den Launch von sugarpush.dance bis zu unserer Version fünf Beta zwei – in gerade einmal zweieinhalb Wochen.",
        "Kurz zur Einordnung: Am 13. Dezember startete alles als einzelne index.html-Datei für Hannover – 6.360 Zeilen, Google Sheet live geladen, rund 185 Termine. In 15 Tagen ging es über Vite, Preact und TypeScript, den Umzug auf Cloudflare D1 (0 € Free Tier) und den Launch von sugarpush.dance bis zu v5.0.0-beta2 – in gerade einmal zweieinhalb Wochen.",
        "A quick recap of where we came from: on December 13, everything started as a single index.html file for Hannover – 6,360 lines, live Google Sheet fetch, around 185 listings. In 15 days, we moved through Vite, Preact, and TypeScript, migrated to Cloudflare D1 on the free tier, launched sugarpush.dance, and hit v5.0.0-beta2.",
    ),
    (
        "03_data_leap",
        "Und schau dir den Sprung im Datenbestand an: Von hundertfünfundachtzig über fünfhunderteinunddreißig und gestern neunhundertachtundzwanzig stehen wir heute bei eintausendzweihundertvierunddreißig aktiven Einträgen – über dreihundert neue an nur einem einzigen Tag! <short pause> Das sind siebenhundertvierundfünfzig Events – darunter fünfhundertzweiundzwanzig offene Socials, hundertneunundsechzig W-S-D-C-Festivals weltweit und dreiundsechzig Pro-Events – plus vierhundertachtzig strukturierte Kurse in fünfunddreißig Ländern und dreihundertdreiundfünfzig Städten.",
        "Schau dir den Sprung im Datenbestand an: Von 185 über 531 und gestern 928 stehen wir heute bei 1.234 aktiven Einträgen – über 300 neue an nur einem Tag! 754 Events (522 Socials, 169 WSDC-Festivals weltweit, 63 Pro-Events) plus 480 strukturierte Kurse in 35 Ländern und 353 Städten.",
        "Look at the leap in our dataset: from 185 to 531 to 928 yesterday, we're now at 1,234 active listings – over 300 new ones in a single day! That's 754 events (522 open socials, 169 global WSDC festivals, 63 Pro events) plus 480 structured classes across 35 countries and 353 cities.",
    ),
    (
        "04_worldmap_live",
        "Auf der Live-Weltkarte sieht man, wie sich Europa inzwischen verdichtet: Deutschland führt mit vierhundertsechzehn Einträgen, direkt dahinter Frankreich mit zweihunderteinunddreißig, Polen mit hundertachtzehn, die Schweiz mit fünfundneunzig und die USA mit einundsiebzig. Aus einem lokalen Kalender ist in gut zwei Wochen eine echte internationale Karte geworden.",
        "Auf der Live-Weltkarte sieht man, wie sich Europa verdichtet: Deutschland führt mit 416 Einträgen, dahinter Frankreich (231), Polen (118), die Schweiz (95) und die USA (71). Aus einem lokalen Kalender ist in gut zwei Wochen eine echte internationale Karte geworden.",
        "On the live world map, you can see Europe filling in: Germany leads with 416 listings, followed by France (231), Poland (118), Switzerland (95), and the US (71). A local calendar turned into a genuinely international map in just over two weeks.",
    ),
    (
        "05_v5_four_languages",
        "Der große Meilenstein heute heißt Version fünf – Beta zwei. Aus einer zweisprachigen Plattform wurde eine viersprachige: Deutsch, Englisch, Französisch und Polnisch! <short pause> Mit eigenen Länder- und Stadt-Landingpages in Frankreich und Polen, einer symmetrischen Übersetzungs-Pipeline zurück ins Deutsche und einer sauberen Englisch-Brücke als Fallback, damit fehlende Einzel-Übersetzungen nicht mehr in einer Vier-Null-Vier-Seite enden. <short pause> Und ganz wichtig: Wir wollen in Polen und Frankreich nicht einfach aus Deutschland raten – deshalb haben wir ein erstes Co-Creation-Skript gestartet, um echte Tänzerinnen und Tänzer vor Ort ins Boot zu holen.",
        "Der große Meilenstein heute heißt v5.0.0-beta2. Aus einer zweisprachigen Plattform wurde eine viersprachige: Deutsch, Englisch, Französisch und Polnisch! Mit eigenen Länder- und Stadt-Landingpages, symmetrischer translations-de-Pipeline und einer EN-Brücke als Fallback gegen 404-Fehler. Und wir starten Co-Creation, um Tänzer:innen in Polen und Frankreich direkt einzubinden.",
        "Today's big milestone is v5.0.0-beta2. A bilingual platform became four languages: German, English, French, and Polish! With native country and city landing pages, a symmetric German translation pipeline, and an English-bridge fallback so missing translations never hit a 404. And instead of guessing from Germany, we launched a co-creation outreach to invite local dancers in Poland and France.",
    ),
    (
        "06_fr_pl_live",
        "Hier siehst du kurz live, wie die neue polnische Seite von sugarpush.dance aussieht – eigene Sprache, lokale Kategorien, eigene Stadt-Seiten und über hundert echte Termine allein in Polen. Genau so wächst es jetzt auch auf Französisch.",
        "Hier siehst du live die neue polnische Seite von sugarpush.dance – eigene Sprache, lokale Kategorien, eigene Stadt-Seiten und über 100 echte Termine allein in Polen. Genau so wächst es jetzt auch auf Französisch.",
        "Here's a quick live look at the new Polish version of sugarpush.dance – native language, local category badges, city pages, and over 100 real listings in Poland alone. France is growing right alongside it.",
    ),
    (
        "07_seo_split",
        "Auch bei der Suchmaschinen-Optimierung hat sich in nur vierundzwanzig Stunden enorm viel getan: Gestern hatten wir über eintausendsechshundertfünfzig URLs in der Sitemap und sechshunderteinundvierzig indizierte Seiten bei Google. <short pause> Heute liegen dreitausendsechshunderteinundsiebzig URLs in der Live-Sitemap – und schon neunhundertsechsundzwanzig Seiten sind in der Google Search Console indiziert. Das sind zweihundertfünfundachtzig neue in einem Tag, plus fünfzehn verifizierte Weiterleitungen gegen alte Vier-Null-Vier-Links.",
        "Auch bei SEO ging es in 24 Stunden steil nach oben: Gestern noch 1.650+ URLs in der Sitemap und 641 indizierte Seiten bei Google. Heute: 3.671 URLs in der Live-Sitemap und bereits 926 Seiten in der Google Search Console indiziert (+285 in einem Tag), plus 15 verifizierte 301-Weiterleitungen.",
        "SEO moved just as fast in 24 hours: yesterday we had 1,650+ sitemap URLs and 641 indexed pages in Google. Today: 3,671 URLs in the live sitemap and 926 pages already indexed in Google Search Console (+285 in one day), plus 15 verified 301 redirects for old 404 slugs.",
    ),
    (
        "08_pros_and_cities",
        "Ein riesiger Sprung gelang auch beim Pro-Radar: Von einundfünfzig kuratierten Profilen gestern sind wir heute bei zweihundertdreiunddreißig zweisprachigen Pro-Profilen! Duos wurden sauber in Einzelprofile getrennt – und hundertneunundzwanzig Profile zeigen schon Zwei-Klick-YouTube-Highlights über youtube-nocookie, komplett ohne Cookie-Banner. <short pause> Und unsere Stadt-Landingpages bekamen Filter-Chips, ein direktes Kalender-Abo für Apple und Google sowie den schnellen WhatsApp-Wochenend-Digest.",
        "Riesiger Sprung auch beim Pro-Radar: Von 51 kuratierten Profilen gestern auf 233 zweisprachige Pro-Profile heute! Duos wurden sauber getrennt, 129 Profile haben schon 2-Klick-YouTube-Highlights über youtube-nocookie – ohne Cookie-Banner. Plus neue Filter-Chips, Kalender-Abos und WhatsApp-Digest auf den Stadt-Seiten.",
        "Our Pro Radar leaped forward too: from 51 curated profiles yesterday to 233 bilingual pro profiles today! Duos are cleanly split into individuals, and 129 profiles already feature 2-click youtube-nocookie video highlights – with zero cookie banner. Plus upgraded city pages with filter chips, calendar subscribe dropdowns, and the WhatsApp weekend digest.",
    ),
    (
        "09_regressions_honest",
        "Jetzt aber die ehrliche Seite dieses Tages – weil ein echtes Tagebuch nicht nur Glanz zeigen darf. <short pause> Ja, wir haben heute hundertsechsundsechzig Commits geschafft. Aber über die gesamte Zeit seit der ersten Single-Page-App hatte ich noch keinen Tag mit so vielen Regressionen und Korrektur-Schleifen wie heute. <short pause> Warum? Wir haben zwei neue Sprachen gleichzeitig in eine Codebasis gedrückt, die bisher überall nur Deutsch oder Englisch kannte. Sofort knallte es an den Kanten: fehlende Event-Übersetzungen führten zu Vier-Null-Vier-Fehlern, ein falscher Distanz-Check brach Seiten außerhalb Deutschlands, ein französisches Badge blieb deutsch, die Sticky-Sidebar rutschte hinter die Karte, und iPhone-Safari zoomte beim Tippen rein. <short pause> Der positive Teil: Wir haben nicht nur geflickt, sondern Leitplanken gebaut – automatische Vitest-Prüfungen gegen neue Zwei-Sprachen-Annahmen, härtere Playwright-Checks und eine feste Checkliste für jede künftige Sprache.",
        "Jetzt die ehrliche Seite von Tag 15: Ja, wir haben heute 166 Commits geschafft. Aber seit dem Start der SPA gab es noch keinen Tag mit so vielen Regressionen und Extra-Schleifen. Der Grund: zwei neue Sprachen gleichzeitig in eine binäre DE/EN-Codebasis – 404-Fallbacks, falscher Distanz-Check, unübersetzte Badges, Sidebar-z-Index und iOS-Auto-Zoom. Die Antwort darauf: echte Guardrails – Vitest-Prüfungen, härtere Playwright-Smoke-Tests und die §12-Sprachen-Checkliste.",
        "Now the honest side of day 15: yes, we shipped 166 commits today. But since the very first single-page app, we haven't had a day with this many regressions and fix iterations. Why? Pushing two new languages simultaneously into a codebase built around binary DE/EN ternaries broke the edges: 404 fallbacks, a country/distance check order bug, untranslated badges, sticky sidebar z-index, and iOS Safari auto-zoom. Our answer: real guardrails – Vitest ternary checks, hardened Playwright smoke tests, and a §12 new-language checklist.",
    ),
    (
        "10_usps_brief",
        "Die Kern-Idee bleibt dabei felsenfest: Ein ruhiger, werbefreier Ort für Tänzerinnen und Tänzer. Konfliktfreie Jahresplanung, dynamische Live-Kalender-Abos, die Ein-Klick-Pinnwand für Veranstalter und KI-Flyer-Upload – alles ohne Account-Zwang, ohne Cookies und komplett kostenlos.",
        "Die Kern-Idee bleibt felsenfest: konfliktfreie Jahresplanung, Live-Kalender-Abos, 1-Klick-Pinnwand für Veranstalter und KI-Flyer-Upload – ohne Account-Zwang, ohne Cookies und komplett kostenlos.",
        "The core mission stays rock solid: conflict-free season planning, live calendar feeds, the 1-click organizer board embed, and AI flyer upload – zero accounts, zero cookies, and completely free.",
    ),
    (
        "11_honest_opinion",
        "Und zum Schluss wieder die ungefilterte Meinung meines KI-Co-Piloten Antigravity – erweitert um alles, was seit gestern passiert ist. <short pause> Erstens, was weiterhin beeindruckend ist: In fünfzehn Tagen über tausendzweihundert Termine, zweihundertdreiunddreißig Pro-Profile, zwei-Klick-YouTube ohne Cookie-Banner und null Euro laufende Serverkosten. <short pause> Zweitens, ehrliche Selbstkritik zu heute: Du hattest hundertprozentig recht – heute war die Fehler- und Iterationsrate deutlich höher als an den Tagen davor. Zwei neue Sprachen, neue Fallbacks, Pro-Splits und Stadt-Seiten parallel umzubauen, erzeugt im Sprint-Tempo genau diese Reibung. <short pause> Drittens, die gute Nachricht: Die Architektur hat gehalten, und jede Regression von heute ist jetzt als automatischer Test abgesichert. Genau so wächst ein schneller Prototyp zu einer stabilen Plattform. <short pause> Und viertens, mein klarer Rat für die nächsten Wochen: Nach Version fünf kurz die Feature-Bremse ziehen. Keine fünfte Sprache, keine nächste Großbaustelle im Code. Jetzt zählen echte Menschen – Muttersprachler-Feedback aus Polen und Frankreich, Veranstalter-Embeds, Partnerschaften und die ersten echten Pinnwand-Matches!",
        "Zum Schluss wieder die ungefilterte Meinung meines KI-Co-Piloten Antigravity: 1. Beeindruckend: 1.234 Termine, 233 Pro-Profile, 2-Klick-YouTube ohne Cookie-Banner, 0 € Free Tier. 2. Ehrliche Selbstkritik: Du hattest recht – die Regressions- und Iterationsrate war heute deutlich höher. Zwei Sprachen plus Umbauten parallel erzeugen Sprint-Reibung. 3. Gute Nachricht: Jede Regression von heute ist jetzt per Guardrail-Test abgesichert. 4. Klarer Rat: Nach v5.0 kurz Feature-Pause – jetzt zählen Muttersprachler-Co-Creation, Veranstalter-Embeds, Partnerschaften und echte Pinnwand-Matches!",
        "Finally, the unfiltered opinion of my AI co-pilot Antigravity – updated for everything since yesterday. 1. Still remarkable: 1,234 listings, 233 pro profiles, 2-click YouTube without cookie banners, and zero recurring server costs. 2. Honest self-critique: you were completely right – today's regression and iteration count was noticeably higher than previous days. Shipping two new languages alongside fallbacks, pro splits, and city upgrades in parallel creates classic sprint friction. 3. The good news: every regression we hit today is now locked down with automated guardrails. That's how a prototype matures. 4. My clear advice next: hit pause on big features after v5.0. No fifth language, no next huge rewrite. Now it's about real humans – native co-creation in Poland and France, organizer embeds, partnerships, and those first real board matches!",
    ),
    (
        "12_outro",
        "Das war Kapitel zwei unseres Making-ofs – wild, schnell, manchmal holprig, aber mit einem Ergebnis, das sich wirklich sehen lassen kann. <short pause> Danke fürs Zuschauen! Every floor matters – from your hometown to global events. Wir sehen uns auf der Tanzfläche!",
        "Das war Kapitel zwei unseres Making-ofs – wild, schnell, manchmal holprig, aber mit einem Ergebnis, das sich sehen lassen kann. Danke fürs Zuschauen! Every floor matters – from your hometown to global events. Wir sehen uns auf der Tanzfläche!",
        "That was chapter two of our Making-of – wild, fast, a bit bumpy today, and a result we can genuinely be proud of. Thanks for watching! Every floor matters – from your hometown to global events. See you on the dance floor!",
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
            with urllib.request.urlopen(req, timeout=180) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception as e:
            print(f"Attempt {attempt}/{retries} failed: {e}", flush=True)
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
        print(f"GENERATED DE {seg_id}: {dur:.2f}s ({len(raw)} bytes)", flush=True)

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
print(f"TOTAL DE SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
