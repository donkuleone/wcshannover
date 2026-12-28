import os, json, base64, urllib.request, urllib.error, subprocess, sys, time

BASE = os.environ.get("OUT_DIR", "videos/making-of-sugarpush-v2")
OUT_DIR = os.path.join(BASE, "tts-en")
os.makedirs(OUT_DIR, exist_ok=True)
FORCE = "--force" in sys.argv

key = os.environ.get("GEMINI_TTS_RAW_KEY")
if not key:
    raise SystemExit("GEMINI_TTS_RAW_KEY missing")

VOICE_ID = "voice_r18fhqhrm44a"
URL = "https://generativelanguage.googleapis.com/v1beta/interactions"
STYLE = (
    "Personal, authentic, warm, and reflective English video-diary delivery, "
    "enthusiastic about breakthroughs, honest and self-critical with a light smile about regressions, "
    "clear comfortable storytelling pace."
)

SEGMENTS = [
    (
        "01_intro",
        "Hi everyone! Welcome to the second edition of our video diary: The Making of Sugar Push – version five edition. <short pause> We filmed the very first episode just yesterday – and so much happened in twenty-four hours that we needed an update. One thousand two hundred thirty-four active listings across thirty-five countries, four languages, one thousand one hundred ninety-six commits – and honestly, our roughest day yet full of regressions and extra iterations. Let's dive in!",
        "Hallo zusammen! Willkommen zur zweiten Ausgabe unseres Videotagebuchs: The Making of Sugar Push – Edition v5.0. Erst gestern haben wir die erste Folge gedreht – und in nur 24 Stunden ist so viel passiert, dass wir ein Update brauchten. 1.234 aktive Termine in 35 Ländern, 4 Sprachen, 1.196 Commits – und ehrlich gesagt auch der bisher heftigste Tag voller Regressionen und Extra-Schleifen. Los geht's!",
        "Hi everyone! Welcome to the second edition of our video diary: The Making of Sugar Push – v5.0 Edition. We filmed the first episode only yesterday – and so much happened in just 24 hours that we needed an update. 1,234 active listings across 35 countries, 4 languages, 1,196 commits – and honestly, our roughest day yet full of regressions and extra iterations. Let's dive in!",
    ),
    (
        "02_origin_spa",
        "A quick recap of where we started: on December thirteenth, everything began as a single index-dot-html file for Hannover – six thousand three hundred sixty lines, live Google Sheet fetch, and around one hundred eighty-five listings. <short pause> In fifteen days, we rebuilt with Vite, Preact, and TypeScript, migrated to Cloudflare Dee-One on the free tier, launched sugarpush.dance, and reached version five beta two.",
        "Kurz zur Einordnung: Am 13. Dezember startete alles als einzelne index.html-Datei für Hannover – 6.360 Zeilen, Google Sheet live geladen, rund 185 Termine. In 15 Tagen ging es über Vite, Preact und TypeScript, den Umzug auf Cloudflare D1 (0 € Free Tier) und den Launch von sugarpush.dance bis zu v5.0.0-beta2 – in gerade einmal zweieinhalb Wochen.",
        "A quick recap of where we came from: on December 13, everything started as a single index.html file for Hannover – 6,360 lines, live Google Sheet fetch, around 185 listings. In 15 days, we moved through Vite, Preact, and TypeScript, migrated to Cloudflare D1 on the free tier, launched sugarpush.dance, and hit v5.0.0-beta2.",
    ),
    (
        "03_data_leap",
        "Look at the leap in our dataset: from one hundred eighty-five to five hundred thirty-one to nine hundred twenty-eight yesterday, we're now at one thousand two hundred thirty-four active listings – over three hundred new ones in a single day! <short pause> That's seven hundred fifty-four events – five hundred twenty-two open socials, one hundred sixty-nine W-S-D-C festivals worldwide, and sixty-three Pro events – plus four hundred eighty structured classes across thirty-five countries and three hundred fifty-three cities.",
        "Schau dir den Sprung im Datenbestand an: Von 185 über 531 und gestern 928 stehen wir heute bei 1.234 aktiven Einträgen – über 300 neue an nur einem Tag! 754 Events (522 Socials, 169 WSDC-Festivals weltweit, 63 Pro-Events) plus 480 strukturierte Kurse in 35 Ländern und 353 Städten.",
        "Look at the leap in our dataset: from 185 to 531 to 928 yesterday, we're now at 1,234 active listings – over 300 new ones in a single day! That's 754 events (522 open socials, 169 global WSDC festivals, 63 Pro events) plus 480 structured classes across 35 countries and 353 cities.",
    ),
    (
        "04_worldmap_live",
        "On the live world map, you can see Europe filling in fast: Germany leads with four hundred sixteen listings, followed by France with two hundred thirty-one, Poland with one hundred eighteen, Switzerland with ninety-five, and the United States with seventy-one. A local calendar became a genuinely international map in just over two weeks.",
        "Auf der Live-Weltkarte sieht man, wie sich Europa verdichtet: Deutschland führt mit 416 Einträgen, dahinter Frankreich (231), Polen (118), die Schweiz (95) und die USA (71). Aus einem lokalen Kalender ist in gut zwei Wochen eine echte internationale Karte geworden.",
        "On the live world map, you can see Europe filling in: Germany leads with 416 listings, followed by France (231), Poland (118), Switzerland (95), and the US (71). A local calendar turned into a genuinely international map in just over two weeks.",
    ),
    (
        "05_v5_four_languages",
        "Today's big milestone is version five, beta two. A bilingual platform became four languages: German, English, French, and Polish! <short pause> With native country and city landing pages in France and Poland, a symmetric German translation pipeline, and a clean English-bridge fallback so missing single translations never hit a four-oh-four. <short pause> And instead of guessing from Germany what works best abroad, we started a co-creation outreach to invite real dancers in Poland and France to shape it with us.",
        "Der große Meilenstein heute heißt v5.0.0-beta2. Aus einer zweisprachigen Plattform wurde eine viersprachige: Deutsch, Englisch, Französisch und Polnisch! Mit eigenen Länder- und Stadt-Landingpages, symmetrischer translations-de-Pipeline und einer EN-Brücke als Fallback gegen 404-Fehler. Und wir starten Co-Creation, um Tänzer:innen in Polen und Frankreich direkt einzubinden.",
        "Today's big milestone is v5.0.0-beta2. A bilingual platform became four languages: German, English, French, and Polish! With native country and city landing pages, a symmetric German translation pipeline, and an English-bridge fallback so missing translations never hit a 404. And instead of guessing from Germany, we launched a co-creation outreach to invite local dancers in Poland and France.",
    ),
    (
        "06_fr_pl_live",
        "Here's a quick live look at the new Polish version of sugarpush.dance – native language, local category badges, dedicated city pages, and over one hundred real listings in Poland alone. France is growing right alongside it.",
        "Hier siehst du live die neue polnische Seite von sugarpush.dance – eigene Sprache, lokale Kategorien, eigene Stadt-Seiten und über 100 echte Termine allein in Polen. Genau so wächst es jetzt auch auf Französisch.",
        "Here's a quick live look at the new Polish version of sugarpush.dance – native language, local category badges, city pages, and over 100 real listings in Poland alone. France is growing right alongside it.",
    ),
    (
        "07_seo_split",
        "S-E-O jumped just as fast in twenty-four hours: yesterday we had over one thousand six hundred fifty sitemap URLs and six hundred forty-one indexed pages on Google. <short pause> Today: three thousand six hundred seventy-one URLs in the live sitemap – and nine hundred twenty-six pages already indexed in Google Search Console. That's two hundred eighty-five new pages in one day, plus fifteen verified redirects for old four-oh-four links.",
        "Auch bei SEO ging es in 24 Stunden steil nach oben: Gestern noch 1.650+ URLs in der Sitemap und 641 indizierte Seiten bei Google. Heute: 3.671 URLs in der Live-Sitemap und bereits 926 Seiten in der Google Search Console indiziert (+285 in einem Tag), plus 15 verifizierte 301-Weiterleitungen.",
        "SEO moved just as fast in 24 hours: yesterday we had 1,650+ sitemap URLs and 641 indexed pages in Google. Today: 3,671 URLs in the live sitemap and 926 pages already indexed in Google Search Console (+285 in one day), plus 15 verified 301 redirects for old 404 slugs.",
    ),
    (
        "08_pros_and_cities",
        "Our Pro Radar took a huge leap too: from fifty-one curated profiles yesterday to two hundred thirty-three bilingual pro profiles today! Duos are cleanly split into individuals – and one hundred twenty-nine profiles already feature two-click youtube-nocookie video highlights, completely without a cookie banner. <short pause> Plus, our city landing pages gained local filter chips, an Apple and Google calendar subscribe dropdown, and the lazy-loaded WhatsApp weekend digest.",
        "Riesiger Sprung auch beim Pro-Radar: Von 51 kuratierten Profilen gestern auf 233 zweisprachige Pro-Profile heute! Duos wurden sauber getrennt, 129 Profile haben schon 2-Klick-YouTube-Highlights über youtube-nocookie – ohne Cookie-Banner. Plus neue Filter-Chips, Kalender-Abos und WhatsApp-Digest auf den Stadt-Seiten.",
        "Our Pro Radar leaped forward too: from 51 curated profiles yesterday to 233 bilingual pro profiles today! Duos are cleanly split into individuals, and 129 profiles already feature 2-click youtube-nocookie video highlights – with zero cookie banner. Plus upgraded city pages with filter chips, calendar subscribe dropdowns, and the WhatsApp weekend digest.",
    ),
    (
        "09_regressions_honest",
        "Now for the honest side of day fifteen – because a real diary shouldn't only show the highlights. <short pause> Yes, we shipped one hundred sixty-six commits today. But over the entire span since our first single-page app, we haven't had a day with this many regressions and extra fix iterations. <short pause> Why? We pushed two new languages simultaneously into a codebase built around binary German-or-English assumptions. The edges broke right away: missing event translations hit four-oh-fours, a distance check ran before country code, a French badge stayed German, the sticky sidebar slipped behind the map, and iOS Safari zoomed in on inputs. <short pause> The upside: we didn't just patch – we built guardrails: automated Vitest checks against binary ternaries, hardened Playwright smoke tests, and a dedicated checklist for every future language.",
        "Jetzt die ehrliche Seite von Tag 15: Ja, wir haben heute 166 Commits geschafft. Aber seit dem Start der SPA gab es noch keinen Tag mit so vielen Regressionen und Extra-Schleifen. Der Grund: zwei neue Sprachen gleichzeitig in eine binäre DE/EN-Codebasis – 404-Fallbacks, falscher Distanz-Check, unübersetzte Badges, Sidebar-z-Index und iOS-Auto-Zoom. Die Antwort darauf: echte Guardrails – Vitest-Prüfungen, härtere Playwright-Smoke-Tests und die §12-Sprachen-Checkliste.",
        "Now the honest side of day 15: yes, we shipped 166 commits today. But since the very first single-page app, we haven't had a day with this many regressions and fix iterations. Why? Pushing two new languages simultaneously into a codebase built around binary DE/EN ternaries broke the edges: 404 fallbacks, a country/distance check order bug, untranslated badges, sticky sidebar z-index, and iOS Safari auto-zoom. Our answer: real guardrails – Vitest ternary checks, hardened Playwright smoke tests, and a §12 new-language checklist.",
    ),
    (
        "10_usps_brief",
        "Through it all, the core mission stays rock solid: a calm, ad-free home for dancers. Conflict-free season planning, live calendar feeds, the one-click organizer board embed, and AI flyer upload – zero accounts, zero cookies, and completely free.",
        "Die Kern-Idee bleibt felsenfest: konfliktfreie Jahresplanung, Live-Kalender-Abos, 1-Klick-Pinnwand für Veranstalter und KI-Flyer-Upload – ohne Account-Zwang, ohne Cookies und komplett kostenlos.",
        "The core mission stays rock solid: conflict-free season planning, live calendar feeds, the 1-click organizer board embed, and AI flyer upload – zero accounts, zero cookies, and completely free.",
    ),
    (
        "11_honest_opinion",
        "And finally, the unfiltered opinion of my AI co-pilot Antigravity – updated for everything that happened since yesterday. <short pause> First, what's still remarkable: in fifteen days, over twelve hundred active listings, two hundred thirty-three pro profiles, privacy-first YouTube highlights, and zero recurring server costs. <short pause> Second, honest self-critique about today: you were completely right – our regression and iteration rate was noticeably higher than on previous days. Shipping two new languages alongside fallbacks, pro splits, and city upgrades in parallel creates classic sprint friction. <short pause> Third, the good news: the architecture held up, and every regression we hit today is now locked down with automated guardrails. That's how a fast prototype matures into a dependable platform. <short pause> And fourth, my clear advice for the next few weeks: hit pause on big features after version five. No fifth language, no next huge rewrite. Now it's about real humans – native co-creation in Poland and France, organizer embeds, partnerships, and those first real board matches!",
        "Zum Schluss wieder die ungefilterte Meinung meines KI-Co-Piloten Antigravity: 1. Beeindruckend: 1.234 Termine, 233 Pro-Profile, 2-Klick-YouTube ohne Cookie-Banner, 0 € Free Tier. 2. Ehrliche Selbstkritik: Du hattest recht – die Regressions- und Iterationsrate war heute deutlich höher. Zwei Sprachen plus Umbauten parallel erzeugen Sprint-Reibung. 3. Gute Nachricht: Jede Regression von heute ist jetzt per Guardrail-Test abgesichert. 4. Klarer Rat: Nach v5.0 kurz Feature-Pause – jetzt zählen Muttersprachler-Co-Creation, Veranstalter-Embeds, Partnerschaften und echte Pinnwand-Matches!",
        "Finally, the unfiltered opinion of my AI co-pilot Antigravity – updated for everything since yesterday. 1. Still remarkable: 1,234 listings, 233 pro profiles, 2-click YouTube without cookie banners, and zero recurring server costs. 2. Honest self-critique: you were completely right – today's regression and iteration count was noticeably higher than previous days. Shipping two new languages alongside fallbacks, pro splits, and city upgrades in parallel creates classic sprint friction. 3. The good news: every regression we hit today is now locked down with automated guardrails. That's how a prototype matures. 4. My clear advice next: hit pause on big features after v5.0. No fifth language, no next huge rewrite. Now it's about real humans – native co-creation in Poland and France, organizer embeds, partnerships, and those first real board matches!",
    ),
    (
        "12_outro",
        "That was chapter two of our Making-of – wild, fast, a bit bumpy today, and a result we can genuinely be proud of. <short pause> Thanks for watching! Every floor matters – from your hometown to global events. See you on the dance floor!",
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
        print(f"GENERATED EN {seg_id}: {dur:.2f}s ({len(raw)} bytes)", flush=True)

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
print(f"TOTAL EN SPEECH: {total:.2f}s ({total/60:.2f} min) -> {meta_path}", flush=True)
