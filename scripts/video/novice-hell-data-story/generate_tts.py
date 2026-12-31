"""Generate calm, curious, glitch-checked TTS voiceover for WCS Data Story #2 (Novice Hell).

Aligns 1:1 with https://sugarpush.dance/insights/novice-division/
and honors all binding video & Data Insights 4-step storytelling invariants:
- Rolf's voice (voice_r18fhqhrm44a, models/gemini-3.8-flash-tts)
- Tone: calm, reassuring, warm, genuinely curious — zero exaggeration
- Question -> Why it matters -> Honest data -> Key message (zero stats jargon)
- Spoiler-free: no NA +38.8%, no event-size odds, no INT/ADV/ALS role gaps, no regions, no Dual-Role wave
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

BASE = os.environ.get("OUT_DIR", "videos/novice-hell-data-story")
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
            "If you dance West Coast Swing, you've probably heard the phrase Novice Hell – "
            "the feeling that Novice goes on forever, especially for Followers. <short pause> "
            "Because so many dancers quietly wonder if they're stuck, we looked at over twenty-eight thousand "
            "anonymized histories in the W-S-D-C registry. <short pause> "
            "The short answer surprised us: Novice Hell isn't a dead end, and in the data, "
            "Followers don't even move up slower than Leaders. <short pause> "
            "Yet the feeling is completely real. Here's why."
        ),
        "tts_de": (
            "Hi, hier ist Rolf von Sugar Push. <short pause> "
            "Wenn du West Coast Swing tanzt, hast du sicher schon mal von Novice Hell gehört – "
            "dem Gefühl, dass Novice ewig dauert, besonders als Follower. <short pause> "
            "Weil sich so viele fragen, ob sie feststecken, haben wir über achtundzwanzigtausend "
            "anonyme Historien im W-S-D-C-Register angeschaut. <short pause> "
            "Die kurze Antwort hat uns selbst überrascht: Novice Hell ist keine Sackgasse, "
            "und in den Daten brauchen Follower nicht einmal länger als Leader. <short pause> "
            "Trotzdem ist das Gefühl völlig echt. Schauen wir, warum."
        ),
        "en": "Hi, this is Rolf from Sugar Push. If you dance West Coast Swing, you've probably heard the phrase Novice Hell – the feeling that Novice goes on forever, especially for Followers. Because so many dancers quietly wonder if they're stuck, we looked at over 28,000 anonymized histories in the WSDC registry. The short answer surprised us: Novice Hell isn't a dead end, and in the data, Followers don't even move up slower than Leaders. Yet the feeling is completely real. Here's why.",
        "de": "Hi, hier ist Rolf von Sugar Push. Wenn du West Coast Swing tanzt, hast du sicher schon mal von Novice Hell gehört – dem Gefühl, dass Novice ewig dauert, besonders als Follower. Weil sich so viele fragen, ob sie feststecken, haben wir über 28.000 anonyme Historien im WSDC-Register angeschaut. Die kurze Antwort hat uns selbst überrascht: Novice Hell ist keine Sackgasse, und in den Daten brauchen Follower nicht einmal länger als Leader. Trotzdem ist das Gefühl völlig echt. Schauen wir, warum.",
        "pl": "Cześć, tu Rolf z Sugar Push. Jeśli tańczysz West Coast Swing, na pewno słyszałeś o Novice Hell – poczuciu, że Novice ciągnie się w nieskończoność, zwłaszcza dla Followerów. Ponieważ tak wielu tancerzy zastanawia się, czy utknęło, sprawdziliśmy ponad 28 000 zanonimizowanych historii z rejestru WSDC. Krótka odpowiedź nas zaskoczyła: Novice Hell nie jest ślepą uliczką, a w danych Followerzy wcale nie awansują wolniej niż Leaderzy. Mimo to to uczucie jest w pełni realne. Zobaczmy dlaczego.",
        "fr": "Salut, c'est Rolf de Sugar Push. Si tu danses le West Coast Swing, tu as sûrement déjà entendu parler du Novice Hell – ce sentiment que Novice dure une éternité, surtout pour les Followers. Parce que tant de danseurs se demandent s'ils sont bloqués, nous avons analysé plus de 28 000 historiques anonymisés du registre WSDC. La réponse courte nous a surpris : Novice Hell n'est pas une impasse, et dans les données, les Followers ne progressent pas plus lentement que les Leaders. Pourtant, ce ressenti est bien réel. Voici pourquoi.",
    },
    {
        "id": "02_big_room_and_thirds",
        "tts_en": (
            "First, let's check two simple questions: how big is Novice, and how long does moving up actually take? <short pause> "
            "Across the five regular divisions, roughly two out of three registered dancers – over eighteen thousand people – sit in Novice. "
            "So if the room feels crowded, that's simply the widest stage in the system. <short pause> "
            "Among five thousand seven hundred eighty-one dancers who moved up to Intermediate, "
            "half did it in sixteen months and five scoring finals. <short pause> "
            "Even easier to remember is the rule of thirds: about one third move up in under a year, "
            "one third take one to two years, and just over a third take more than two years – "
            "including nearly one in five who take over three years."
        ),
        "tts_de": (
            "Schauen wir zuerst auf zwei einfache Fragen: Wie groß ist Novice eigentlich, und wie lange dauert der Aufstieg wirklich? <short pause> "
            "Über die fünf regulären Divisionen stehen gut zwei von drei Tänzern – über achtzehntausend Menschen – in Novice. "
            "Wenn sich das Feld voll anfühlt, ist das schlicht die größte Stufe im System. <short pause> "
            "Bei fünftausendsiebenhunderteinundachtzig Aufsteigern nach Intermediate braucht jeder Zweite sechzehn Monate und fünf Punkte-Finals. <short pause> "
            "Noch leichter zu merken ist die Drittel-Regel: rund ein Drittel schafft es in unter einem Jahr, "
            "ein Drittel in ein bis zwei Jahren und ein gutes Drittel braucht über zwei Jahre – davon fast jeder Fünfte über drei Jahre."
        ),
        "en": "First, let's check two simple questions: how big is Novice, and how long does moving up actually take? Across the five regular divisions, roughly two out of three registered dancers – over 18,000 people – sit in Novice. So if the room feels crowded, that's simply the widest stage in the system. Among 5,781 dancers who moved up to Intermediate, half did it in 16 months and 5 scoring finals. Even easier to remember is the rule of thirds: about one third move up in under a year, one third take 1–2 years, and just over a third take more than 2 years – including nearly 1 in 5 over 3 years.",
        "de": "Schauen wir zuerst auf zwei einfache Fragen: Wie groß ist Novice eigentlich, und wie lange dauert der Aufstieg wirklich? Über die fünf regulären Divisionen stehen gut zwei von drei Tänzern – über 18.000 Menschen – in Novice. Wenn sich das Feld voll anfühlt, ist das schlicht die größte Stufe im System. Bei 5.781 Aufsteigern nach Intermediate braucht jeder Zweite 16 Monate und 5 Punkte-Finals. Noch leichter zu merken ist die Drittel-Regel: rund ein Drittel schafft es in unter einem Jahr, ein Drittel in 1–2 Jahren und ein gutes Drittel braucht über 2 Jahre – davon fast jeder Fünfte über 3 Jahre.",
        "pl": "Sprawdźmy najpierw dwa proste pytania: jak duże jest Novice i ile naprawdę trwa awans? W pięciu regularnych dywizjach około dwóch na trzech zarejestrowanych tancerzy – ponad 18 000 osób – jest w Novice. Jeśli na parkiecie czujesz tłok, to po prostu największy poziom w całym systemie. Wśród 5 781 osób, które awansowały do Intermediate, połowa zrobiła to w 16 miesięcy i 5 punktowanych finałów. Jeszcze łatwiej zapamiętać regułę trzech części: około jedna trzecia awansuje w mniej niż rok, jedna trzecia w 1–2 lata, a nieco ponad jedna trzecia potrzebuje ponad 2 lat – w tym prawie co piąty ponad 3 lata.",
        "fr": "Regardons d'abord deux questions simples : quelle est la taille de Novice, et combien de temps dure vraiment la progression ? Sur les cinq divisions régulières, environ deux danseurs inscrits sur trois – plus de 18 000 personnes – sont en Novice. Si la piste paraît dense, c'est simplement la plus vaste du système. Chez les 5 781 danseurs passés en Intermediate, la moitié y est arrivée en 16 mois et 5 finales primées. Plus simple encore, la règle des trois tiers : environ un tiers passe en moins d'un an, un tiers en 1 à 2 ans, et un bon tiers en plus de 2 ans – dont près d'un sur cinq en plus de 3 ans.",
    },
    {
        "id": "03_roles_and_prelims",
        "tts_en": (
            "Next, a question you hear at almost every event: is Novice really harder for Followers? <short pause> "
            "In the W-S-D-C registry, Leaders and Followers move up at the exact same pace – "
            "sixteen months versus sixteen months, even with more Follower graduates. <short pause> "
            "Because the registry doesn't show prelims, we also sampled twelve European W-S-D-C events on scoring dot dance, "
            "using aggregate counts only. <short pause> "
            "About eleven percent more Followers started, yet seventeen point one percent of Leaders "
            "and fifteen point five percent of Followers reached the final. <short pause> "
            "The takeaway: the real bottleneck is Novice itself – only about one in six reaches a final – "
            "rather than an unfair gap in Europe."
        ),
        "tts_de": (
            "Als Nächstes eine Frage, die man fast auf jedem Event hört: Haben es Follower in Novice wirklich schwerer? <short pause> "
            "Im W-S-D-C-Register sind Leader und Follower auf den Monat genau gleich schnell – "
            "sechzehn gegen sechzehn Monate, obwohl mehr Follower aufsteigen. <short pause> "
            "Weil das Register keine Vorrunden zeigt, haben wir zusätzlich zwölf europäische Events auf scoring Punkt dance anonym ausgewertet. <short pause> "
            "Es starteten rund elf Prozent mehr Follower, doch siebzehn Komma eins Prozent der Leader "
            "und fünfzehn Komma fünf Prozent der Follower erreichten das Finale. <short pause> "
            "Die Kernaussage: Der Flaschenhals ist eher Novice selbst – im Schnitt kommt nur etwa jeder Sechste ins Finale – "
            "und in Europa kaum ein Rollen-Nachteil."
        ),
        "en": "Next, a question you hear at almost every event: is Novice really harder for Followers? In the WSDC registry, Leaders and Followers move up at the exact same pace – 16 months vs. 16 months, even with more Follower graduates. Because the registry doesn't show prelims, we also sampled 12 European WSDC events on scoring.dance, using aggregate counts only. About 11% more Followers started, yet 17.1% of Leaders and 15.5% of Followers reached the final. The takeaway: the real bottleneck is Novice itself – only about 1 in 6 reaches a final – rather than an unfair gap in Europe.",
        "de": "Als Nächstes eine Frage, die man fast auf jedem Event hört: Haben es Follower in Novice wirklich schwerer? Im WSDC-Register sind Leader und Follower auf den Monat genau gleich schnell – 16 vs. 16 Monate, obwohl mehr Follower aufsteigen. Weil das Register keine Vorrunden zeigt, haben wir zusätzlich 12 europäische Events auf scoring.dance anonym ausgewertet. Es starteten rund 11 % mehr Follower, doch 17,1 % der Leader und 15,5 % der Follower erreichten das Finale. Die Kernaussage: Der Flaschenhals ist eher Novice selbst – im Schnitt kommt nur etwa jeder Sechste ins Finale – und in Europa kaum ein Rollen-Nachteil.",
        "pl": "Kolejne pytanie, które słychać na niemal każdym evencie: czy Followerzy mają w Novice naprawdę trudniej? W rejestrze WSDC Leaderzy i Followerzy awansują w identycznym tempie – 16 vs. 16 miesięcy, mimo większej liczby awansów wśród Followerów. Ponieważ rejestr nie pokazuje eliminacji, sprawdziliśmy dodatkowo 12 europejskich eventów na scoring.dance (tylko zbiorcze liczby). Wystartowało ok. 11% więcej Followerów, ale do finału trafiło 17,1% Leaderów i 15,5% Followerów. Wniosek: wąskim gardłem jest samo Novice – średnio tylko ok. 1 na 6 trafia do finału – a nie niesprawiedliwa różnica w Europie.",
        "fr": "Autre question entendue presque à chaque événement : est-ce vraiment plus dur en Follower ? Dans le registre WSDC, Leaders et Followers avancent au même rythme – 16 mois contre 16 mois, même avec davantage de Followers promus. Comme le registre ignore les préliminaires, nous avons analysé 12 événements européens sur scoring.dance, en comptages agrégés uniquement. Environ 11 % de Followers en plus étaient au départ, mais 17,1 % des Leaders et 15,5 % des Followers ont atteint la finale. À retenir : le goulot vient surtout de Novice elle-même – environ 1 sur 6 atteint la finale – plus que d'un écart injuste en Europe.",
    },
    {
        "id": "04_other_half_2015_2019",
        "tts_en": (
            "Wait – those sixteen months only count dancers who actually moved up. "
            "What about everyone else who started Novice years ago? <short pause> "
            "To get the honest picture, we checked all four thousand four hundred eighty dancers "
            "who earned their first Novice point between twenty fifteen and twenty nineteen. <short pause> "
            "Forty-six percent moved up to Intermediate or higher. Forty-six percent paused or simply enjoy social dancing. <short pause> "
            "And only seven point five percent are still actively competing in Novice today. "
            "Almost nobody stays trapped in Novice forever."
        ),
        "tts_de": (
            "Moment – diese sechzehn Monate zählen nur diejenigen, die aufgestiegen sind. "
            "Was ist mit allen anderen, die schon vor Jahren in Novice gestartet sind? <short pause> "
            "Für das ganze Bild haben wir alle viertausendvierhundertachtzig Tänzer geprüft, "
            "die zwischen zweitausendfünfzehn und zweitausendneunzehn ihren ersten Novice-Punkt geholt haben. <short pause> "
            "Sechsundvierzig Prozent sind aufgestiegen. Sechsundvierzig Prozent haben pausiert oder tanzen einfach zufrieden Social. <short pause> "
            "Und nur sieben Komma fünf Prozent tanzen heute noch aktiv in Novice. "
            "Fast niemand steckt dort für immer fest."
        ),
        "en": "Wait – those 16 months only count dancers who actually moved up. What about everyone else who started Novice years ago? To get the honest picture, we checked all 4,480 dancers who earned their first Novice point between 2015 and 2019. 46% moved up to Intermediate or higher. 46% paused or simply enjoy social dancing. And only 7.5% are still actively competing in Novice today. Almost nobody stays trapped in Novice forever.",
        "de": "Moment – diese 16 Monate zählen nur diejenigen, die aufgestiegen sind. Was ist mit allen anderen, die schon vor Jahren in Novice gestartet sind? Für das ganze Bild haben wir alle 4.480 Tänzer geprüft, die zwischen 2015 und 2019 ihren ersten Novice-Punkt geholt haben. 46 % sind aufgestiegen. 46 % haben pausiert oder tanzen einfach zufrieden Social. Und nur 7,5 % tanzen heute noch aktiv in Novice. Fast niemand steckt dort für immer fest.",
        "pl": "Chwileczkę – te 16 miesięcy liczy tylko osoby, które awansowały. A co z pozostałymi, którzy zaczęli w Novice lata temu? Aby uzyskać uczciwy obraz, sprawdziliśmy wszystkich 4 480 tancerzy, którzy zdobyli pierwszy punkt Novice w latach 2015–2019. 46% awansowało do Intermediate lub wyżej. 46% zrobiło przerwę lub tańczy dla przyjemności na socialach. I tylko 7,5% wciąż aktywnie startuje w Novice. Prawie nikt nie tkwi tam na zawsze.",
        "fr": "Attention : ces 16 mois ne comptent que les danseurs promus. Qu'en est-il de tous les autres partis en Novice il y a des années ? Pour voir tout le tableau, nous avons regardé les 4 480 danseurs ayant obtenu leur premier point Novice entre 2015 et 2019. 46 % sont montés en Intermediate ou plus. 46 % ont fait une pause ou dansent simplement en social. Et seulement 7,5 % concourent encore activement en Novice aujourd'hui. Presque personne ne reste coincé en Novice pour toujours.",
    },
    {
        "id": "05_steps_and_frequency",
        "tts_en": (
            "Then why can Novice still feel so endless for one dancer and so quick for another? <short pause> "
            "First, Novice isn't even the slowest step – Intermediate takes twenty months, Advanced twenty-six, and All-Star forty. <short pause> "
            "The biggest difference is how often you compete. Every group needs the exact same five scoring finals. <short pause> "
            "Yet occasional travelers take forty months – over three years – steady competitors take eighteen months, "
            "and frequent travelers clear Novice in nine months. <short pause> "
            "Same five finals, completely different calendar."
        ),
        "tts_de": (
            "Warum fühlt sich Novice dann für manche so endlos an und für andere so schnell? <short pause> "
            "Erstens ist Novice nicht einmal die langsamste Stufe – Intermediate dauert zwanzig Monate, "
            "Advanced sechsundzwanzig und All-Star vierzig. <short pause> "
            "Den größten Unterschied macht, wie oft du antrittst. Alle Gruppen brauchen im Median genau dieselben fünf Punkte-Finals. <short pause> "
            "Wer selten unterwegs ist, braucht vierzig Monate – über drei Jahre – normal unterwegs achtzehn Monate, "
            "und sehr häufig unterwegs nur neun Monate. <short pause> "
            "Dieselben fünf Finals, ein völlig anderer Kalender."
        ),
        "en": "Then why can Novice still feel so endless for one dancer and so quick for another? First, Novice isn't even the slowest step – Intermediate takes 20 months, Advanced 26, and All-Star 40. The biggest difference is how often you compete. Every group needs the exact same 5 scoring finals. Yet occasional travelers take 40 months – over 3 years – steady competitors take 18 months, and frequent travelers clear Novice in 9 months. Same 5 finals, completely different calendar.",
        "de": "Warum fühlt sich Novice dann für manche so endlos an und für andere so schnell? Erstens ist Novice nicht einmal die langsamste Stufe – Intermediate dauert 20 Monate, Advanced 26 und All-Star 40. Den größten Unterschied macht, wie oft du antrittst. Alle Gruppen brauchen im Median genau dieselben 5 Punkte-Finals. Wer selten unterwegs ist, braucht 40 Monate – über 3 Jahre – normal unterwegs 18 Monate, und sehr häufig unterwegs nur 9 Monate. Dieselben 5 Finals, ein völlig anderer Kalender.",
        "pl": "Dlaczego więc Novice dla jednych wydaje się nieskończone, a dla innych mija szybko? Po pierwsze, Novice nie jest nawet najwolniejszym etapem – Intermediate trwa 20 miesięcy, Advanced 26, a All-Star 40. Największą różnicę robi to, jak często startujesz. Każda grupa potrzebuje tych samych 5 punktowanych finałów. Jednak rzadziej startujący potrzebują 40 miesięcy – ponad 3 lata – regularni 18 miesięcy, a bardzo często startujący tylko 9 miesięcy. Te same 5 finałów, zupełnie inny kalendarz.",
        "fr": "Alors pourquoi Novice semble-t-elle interminable pour certains et si rapide pour d'autres ? D'abord, ce n'est même pas l'étape la plus lente : Intermediate prend 20 mois, Advanced 26 et All-Star 40. La plus grande différence vient de la fréquence. Chaque groupe a besoin des mêmes 5 finales primées. Pourtant, les danseurs occasionnels mettent 40 mois – plus de 3 ans – les réguliers 18 mois, et les plus actifs seulement 9 mois. Les mêmes 5 finales, un calendrier complètement différent.",
    },
    {
        "id": "06_longer_today_cohorts",
        "tts_en": (
            "One more rumor worth checking: does Novice take longer today than it used to? <short pause> "
            "Look by starting class, and the spike past thirty percent taking over three years hits the twenty sixteen to twenty nineteen group – "
            "dancers who started before Covid and got slowed down mid-journey by the two missing event years in twenty twenty and twenty twenty-one. <short pause> "
            "Very recent classes haven't even had three full years yet. "
            "So far, there's no proof that Novice fundamentally takes longer than before."
        ),
        "tts_de": (
            "Noch ein Gerücht, das wir prüfen wollten: Dauert Novice heute länger als früher? <short pause> "
            "Schaut man nach Startjahrgang, trifft der Sprung auf über dreißig Prozent über drei Jahre genau die Jahrgänge "
            "zweitausendsechzehn bis zweitausendneunzehn – Tänzer, die vor Corona starteten und mitten auf dem Weg "
            "von der Event-Pause zweitausendzwanzig bis zweitausendeinundzwanzig ausgebremst wurden. <short pause> "
            "Ganz junge Jahrgänge sind rechnerisch noch keine drei Jahre unterwegs. "
            "Bisher gibt es keinen Beweis, dass Novice grundsätzlich länger dauert als früher."
        ),
        "en": "One more rumor worth checking: does Novice take longer today than it used to? Look by starting class, and the spike past 30% taking over 3 years hits the 2016–2019 group – dancers who started before Covid and got slowed down mid-journey by the two missing event years in 2020–2021. Very recent classes haven't even had 3 full years yet. So far, there's no proof that Novice fundamentally takes longer than before.",
        "de": "Noch ein Gerücht, das wir prüfen wollten: Dauert Novice heute länger als früher? Schaut man nach Startjahrgang, trifft der Sprung auf über 30 % über 3 Jahre genau die Jahrgänge 2016–2019 – Tänzer, die vor Corona starteten und mitten auf dem Weg von der Event-Pause 2020–2021 ausgebremst wurden. Ganz junge Jahrgänge sind rechnerisch noch keine 3 Jahre unterwegs. Bisher gibt es keinen Beweis, dass Novice grundsätzlich länger dauert als früher.",
        "pl": "Jeszcze jedna plotka warta sprawdzenia: czy Novice trwa dziś dłużej niż kiedyś? Patrząc według rocznika startu, skok powyżej 30% (ponad 3 lata) dotyczy grupy 2016–2019 – tancerzy, którzy zaczęli przed pandemią i zostali zatrzymani w pół drogi przez przerwę w turniejach 2020–2021. Najnowsze roczniki nie mają jeszcze pełnych 3 lat. Na razie nie ma dowodów, że Novice trwa z zasady dłużej niż wcześniej.",
        "fr": "Une dernière rumeur à vérifier : Novice dure-t-elle plus longtemps qu'avant ? Par promotion, le bond au-delà de 30 % (plus de 3 ans) touche le groupe 2016–2019 – des danseurs partis avant le Covid et freinés en plein parcours par la pause de 2020–2021. Les promotions très récentes n'ont pas encore 3 ans de recul. Pour l'instant, rien ne prouve que Novice soit fondamentalement plus longue qu'avant.",
    },
    {
        "id": "07_honest_limits",
        "tts_en": (
            "Two honest limits before we wrap up. "
            "The W-S-D-C registry does not track multi-year individual zero-point prelims yet. <short pause> "
            "And our clock starts at the first Novice point – even though you may dance Novice without a Newcomer point, "
            "and must move to Novice once you earn one. <short pause> "
            "Zero names, zero W-S-D-C IDs – you can inspect every chart yourself right now on sugarpush dot dance slash insights."
        ),
        "tts_de": (
            "Zwei ehrliche Grenzen noch zum Schluss. "
            "Einzelne punktelose Vorrunden über mehrere Jahre erfasst das W-S-D-C-Register noch nicht. <short pause> "
            "Und unsere Stoppuhr startet beim ersten Novice-Punkt – auch wenn man ohne Newcomer-Punkt schon Novice tanzen darf "
            "und ab einem Newcomer-Punkt Novice tanzen muss. <short pause> "
            "Null Namen, null W-S-D-C-IDs – alle Diagramme kannst du dir jetzt selbst ansehen auf sugarpush Punkt dance slash insights."
        ),
        "en": "Two honest limits before we wrap up. The WSDC registry does not track multi-year individual 0-point prelims yet. And our clock starts at the first Novice point – even though you may dance Novice without a Newcomer point, and must move to Novice once you earn one. Zero names, zero WSDC IDs – explore every chart right now at sugarpush.dance/insights.",
        "de": "Zwei ehrliche Grenzen noch zum Schluss. Einzelne punktelose Vorrunden über mehrere Jahre erfasst das WSDC-Register noch nicht. Und unsere Stoppuhr startet beim ersten Novice-Punkt – auch wenn man ohne Newcomer-Punkt schon Novice tanzen darf und ab 1 Newcomer-Punkt Novice tanzen muss. Null Namen, null WSDC-IDs – alle Diagramme findest du jetzt auf sugarpush.dance/insights.",
        "pl": "Dwa uczciwe zastrzeżenia na koniec. Rejestr WSDC nie śledzi jeszcze wieloletnich indywidualnych eliminacji bez punktów. Nasz pomiar startuje od pierwszego punktu Novice – choć bez punktu Newcomer można już startować w Novice, a po zdobyciu 1 punktu trzeba. Zero nazwisk, zero ID WSDC – wszystkie wykresy znajdziesz na sugarpush.dance/insights.",
        "fr": "Deux limites honnêtes pour conclure. Le registre WSDC ne suit pas encore les préliminaires individuelles sans points sur plusieurs années. Et notre chronomètre démarre au premier point Novice – même si l'on peut danser Novice sans point Newcomer, et qu'il devient obligatoire dès 1 point. Zéro nom, zéro identifiant WSDC – retrouve tous les graphiques sur sugarpush.dance/insights.",
    },
    {
        "id": "08_outro",
        "tts_en": (
            "So, is Novice Hell real? As a dead end – no. As a feeling – very much so. <short pause> "
            "If you're in Novice right now, you're not stuck; you're just in the biggest room in West Coast Swing. <short pause> "
            "Every floor matters. Thanks for watching, and see you on the dance floor."
        ),
        "tts_de": (
            "Also, gibt es Novice Hell wirklich? Als Sackgasse – nein. Als Gefühl – sehr wohl. <short pause> "
            "Wenn du gerade in Novice bist, steckst du nicht fest; du bist einfach in der größten Division der Welt. <short pause> "
            "Jede Tanzfläche zählt. Danke fürs Zuschauen, und wir sehen uns auf der Tanzfläche."
        ),
        "en": "So, is Novice Hell real? As a dead end – no. As a feeling – very much so. If you're in Novice right now, you're not stuck; you're just in the biggest room in West Coast Swing. Every floor matters. Thanks for watching, and see you on the dance floor.",
        "de": "Also, gibt es Novice Hell wirklich? Als Sackgasse – nein. Als Gefühl – sehr wohl. Wenn du gerade in Novice bist, steckst du nicht fest; du bist einfach in der größten Division der Welt. Jede Tanzfläche zählt. Danke fürs Zuschauen, und wir sehen uns auf der Tanzfläche.",
        "pl": "Czy więc Novice Hell istnieje? Jako ślepa uliczka – nie. Jako uczucie – zdecydowanie tak. Jeśli jesteś teraz w Novice, nie utknąłeś; jesteś po prostu w największej dywizji świata. Liczy się każdy parkiet. Dzięki za oglądanie i do zobaczenia na parkiecie.",
        "fr": "Alors, le Novice Hell existe-t-il vraiment ? Comme impasse – non. Comme ressenti – tout à fait. Si tu es en Novice en ce moment, tu n'es pas bloqué : tu es juste dans la plus grande division du monde. Chaque piste compte. Merci d'avoir regardé, et à bientôt sur la piste.",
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
    if ONLY_IDS:
        must_gen = sid in ONLY_IDS
    else:
        must_gen = FORCE or not (os.path.exists(wav_path) and os.path.getsize(wav_path) > 1000)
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
