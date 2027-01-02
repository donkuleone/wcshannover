import { useState } from 'preact/hooks';

type VideoLang = 'en' | 'de' | 'fr' | 'pl';

interface VideoLangContent {
  title: string;
  desc: string;
  comment?: string;
}

interface YouTubeVideoEntry {
  id: string;
  label: string;
  meta: string;
  ytUrl: string;
  siteUrl: string;
  studioUrl: string;
  deDubUrl: string;
  deDubLabel: string;
  tags: string;
  langs: Record<VideoLang, VideoLangContent>;
}

const YOUTUBE_VIDEOS: YouTubeVideoEntry[] = [
  {
    id: 'novice',
    label: 'Data Story #2: Novice Hell',
    meta: '29SVQn-B0A4 · 4:34 Min. · Live seit 31.12.2026',
    ytUrl: 'https://youtu.be/29SVQn-B0A4',
    siteUrl: 'https://sugarpush.dance/insights/novice-division/',
    studioUrl: 'https://studio.youtube.com/video/29SVQn-B0A4/translations',
    deDubUrl: 'https://drive.google.com/file/d/1eff9d81xqESXON8FSDeprxYSUmxUfnoA/view',
    deDubLabel: 'DE-Tonspur (.m4a, 6,61 MB)',
    tags: 'West Coast Swing, WCS, WSDC, Novice Hell, Novice WCS, WSDC points, West Coast Swing progression, Sugar Push, West Coast Swing data',
    langs: {
      en: {
        title: 'Is “Novice Hell” Real? What the WCS Data Shows',
        desc: `Explore every interactive chart live at https://sugarpush.dance/insights/novice-division/ — a calm look at 28,476 anonymized WSDC profiles and 12 European prelims (no names, no IDs).

If you dance West Coast Swing, you've heard the phrase “Novice Hell.” We checked the real questions dancers ask: how big is Novice (64.2% of all registered dancers, 67.6% of the five regular divisions), how long moving up actually takes (5,781 graduates: 16 months & 5 scoring finals, Rule of Thirds: under 1 year, 1–2 years, over 2 years), whether Followers face a harder climb (16 vs. 16 months in the registry, plus 17.1% vs. 15.5% reaching finals across 12 European prelims), what happened to the 2015–2019 starting class (46% moved up, 46% paused/social, 7.5% still active in Novice), why event frequency changes the calendar (9 vs. 18 vs. 40 months for the same 5 finals), and whether Novice takes longer today after the 2020–2021 event pause.

Privacy & sources: strictly anonymized — zero names, zero WSDC IDs, no individual tracking. Everything is based purely on anonymized aggregate numbers from public WSDC registry records and aggregate round counts from 12 European events on scoring.dance. Two honest limits: multi-year individual 0-point prelims aren't tracked in the registry yet, and our clock starts at the first Novice point (you may dance Novice without a Newcomer point, and must move to Novice once you earn one).

Chapters:
0:00 Hi from Rolf – Is “Novice Hell” real?
0:37 How big is Novice & the Rule of Thirds (28,476 dancers)
1:21 Leaders vs. Followers & 12 European Prelims (scoring.dance)
2:09 The Other Half: What happened to the 2015–2019 class?
2:46 Division Steps & Why Event Frequency Changes Everything
3:20 Does Novice Take Longer Today? (Starting Classes & 2020–2021)
3:51 Honest Limits, Newcomer Rule & Open Privacy
4:08 Not a Dead End – Every Floor Matters
4:28 Explore & Suggest the Next Data Story

#WestCoastSwing #WCS #WSDC #NoviceHell #SugarPush`,
        comment:
          'How did Novice feel for you — quick, long, or somewhere in between? Every chart (zero names, zero WSDC IDs, free & ad-free) is live here: https://sugarpush.dance/insights/novice-division/  What WCS question should we explore next?',
      },
      de: {
        title: '„Novice Hell“ im Check: Was die Daten zeigen',
        desc: `Alle interaktiven Diagramme live auf https://sugarpush.dance/de/insights/novice-division/ — eine ruhige Auswertung von 28.476 anonymisierten WSDC-Profilen und 12 europäischen Vorrunden (ohne Namen, ohne IDs).

Die häufigsten Fragen aus der Community, ruhig und ehrlich beantwortet: Wie groß ist Novice (64,2 % aller registrierten Tänzer, 67,6 % der fünf regulären Divisionen), wie lange dauert der Aufstieg wirklich (5.781 Aufsteiger: 16 Monate & 5 Punkte-Finals, Drittel-Regel: unter 1 Jahr, 1–2 Jahre, über 2 Jahre), haben es Follower schwerer (16 vs. 16 Monate im Register; 17,1 % vs. 15,5 % Finale-Quote in 12 europäischen Vorrunden), was wurde aus dem Jahrgang 2015–2019 (46 % aufgestiegen, 46 % pausiert/Social, 7,5 % noch aktiv in Novice), warum Turnier-Frequenz alles verändert (9 vs. 18 vs. 40 Monate für dieselben 5 Finals) und ob Novice nach der Pause 2020–2021 länger dauert.

Datenschutz & Quellen: streng anonymisiert — null Namen, null WSDC-IDs, kein individuelles Tracking. Alle Ergebnisse basieren ausschließlich auf anonymisierten, aggregierten Zahlen aus dem öffentlichen WSDC-Register sowie aggregierten Rundenzahlen aus 12 europäischen Events auf scoring.dance. Einzelne punktelose Vorrunden über mehrere Jahre fehlen im Register noch, und unsere Stoppuhr startet beim ersten Novice-Punkt (ohne Newcomer-Punkt ist Novice erlaubt, ab 1 Newcomer-Punkt Pflicht).

Kapitel:
0:00 Hi von Rolf – Gibt es „Novice Hell“ wirklich?
0:37 Wie groß ist Novice & die Drittel-Regel (28.476 Tänzer)
1:21 Leader vs. Follower & 12 europäische Vorrunden (scoring.dance)
2:09 Die andere Hälfte: Was wurde aus dem Jahrgang 2015–2019?
2:46 Alle Stufen & warum Turnier-Frequenz alles verändert
3:20 Dauert Novice heute länger? (Startjahrgänge & Pause 2020–2021)
3:51 Ehrliche Grenzen, Newcomer-Regel & Datenschutz
4:08 Keine Sackgasse – Jede Tanzfläche zählt
4:28 Stöbern & nächste Data Story vorschlagen

#WestCoastSwing #WCS #WSDC #NoviceHell #SugarPush`,
        comment:
          'Wie hat sich Novice für dich angefühlt — schnell, lang oder genau dazwischen? Alle Diagramme (null Namen, null WSDC-IDs, kostenlos & werbefrei) liegen hier: https://sugarpush.dance/de/insights/novice-division/  Welche WCS-Frage sollen wir als Nächstes anschauen?',
      },
      fr: {
        title: 'Le « Novice Hell » existe-t-il ? Ce que disent les données',
        desc: `Explore tous les graphiques interactifs en direct sur https://sugarpush.dance/fr/insights/novice-division/ — une analyse calme de 28 476 profils WSDC anonymisés et de 12 préliminaires européens (sans noms, sans ID).

Les vraies questions de la communauté : quelle est la taille de Novice (64,2 % de tous les danseurs inscrits, 67,6 % des cinq divisions régulières), combien de temps dure vraiment la montée (5 781 montées : 16 mois & 5 finales primées, règle des tiers : moins d'1 an, 1–2 ans, plus de 2 ans), les Followers ont-ils un parcours plus dur (16 vs. 16 mois dans le registre ; 17,1 % vs. 15,5 % de passage en finale sur 12 préliminaires européens), qu'est devenue la promotion 2015–2019 (46 % montés, 46 % en pause/social, 7,5 % encore actifs en Novice), et pourquoi la fréquence des événements change tout (9 vs. 18 vs. 40 mois pour les mêmes 5 finales).

Confidentialité & sources : strictement anonymisé — zéro nom, zéro ID WSDC, aucun suivi individuel. Chiffres agrégés issus de données publiques (registre WSDC & 12 préliminaires européens sur scoring.dance). Les préliminaires sans point sur plusieurs années ne sont pas encore dans le registre, et notre chrono démarre au premier point Novice.

Chapitres :
0:00 Salut de Rolf – Le « Novice Hell » existe-t-il ?
0:37 Taille de Novice & règle des tiers (28 476 danseurs)
1:21 Leaders vs. Followers & 12 préliminaires européens (scoring.dance)
2:09 L'autre moitié : qu'est devenue la classe 2015–2019 ?
2:46 Toutes les divisions & l'effet de la fréquence
3:20 Novice est-il plus long aujourd'hui ? (2020–2021)
3:51 Limites honnêtes, règle Newcomer & confidentialité
4:08 Pas une impasse – Chaque piste compte
4:28 Explorer & proposer la prochaine Data Story

#WestCoastSwing #WCS #WSDC #NoviceHell #SugarPush`,
      },
      pl: {
        title: 'Czy „Novice Hell” istnieje? Co pokazują dane WCS',
        desc: `Wszystkie interaktywne wykresy na żywo: https://sugarpush.dance/pl/insights/novice-division/ — spokojna analiza 28 476 zanonimizowanych profili WSDC oraz 12 europejskich rund wstępnych (bez nazwisk, bez ID).

Najczęstsze pytania społeczności: jak duża jest dywizja Novice (64,2% wszystkich zarejestrowanych tancerzy, 67,6% pięciu regularnych dywizji), ile naprawdę trwa awans (5 781 awansów: 16 miesięcy i 5 punktowanych finałów, zasada trzech trzecich: poniżej roku, 1–2 lata, ponad 2 lata), czy Followerzy mają trudniej (16 vs. 16 miesięcy w rejestrze; 17,1% vs. 15,5% awansu do finałów w 12 europejskich rundach), co stało się z rocznikiem 2015–2019 (46% awansowało, 46% przerwa/social, 7,5% wciąż aktywne w Novice) oraz dlaczego częstotliwość startów zmienia wszystko (9 vs. 18 vs. 40 miesięcy dla tych samych 5 finałów).

Prywatność i źródła: ściśle zanonimizowane — zero nazwisk, zero ID WSDC, brak śledzenia indywidualnego. Wyłącznie zagregowane dane z publicznego rejestru WSDC oraz 12 europejskich rund na scoring.dance. Wielosezonowe rundy wstępne bez punktów nie są jeszcze w rejestrze, a nasz licznik startuje od pierwszego punktu Novice.

Rozdziały:
0:00 Cześć, tu Rolf – Czy „Novice Hell” istnieje?
0:37 Rozmiar Novice i zasada trzech trzecich (28 476 tancerzy)
1:21 Leaderzy vs. Followerzy i 12 europejskich rund (scoring.dance)
2:09 Druga połowa: co z rocznikiem 2015–2019?
2:46 Wszystkie dywizje i dlaczego częstotliwość zmienia wszystko
3:20 Czy Novice trwa dziś dłużej? (2020–2021)
3:51 Uczciwe granice, zasada Newcomer i prywatność
4:08 To nie ślepy zaułek – Każdy parkiet ma znaczenie
4:28 Przeglądaj i zaproponuj kolejną Data Story

#WestCoastSwing #WCS #WSDC #NoviceHell #SugarPush`,
      },
    },
  },
  {
    id: 'wsdc',
    label: 'Data Story #1: WSDC Progression',
    meta: 'Uyj1_KLIoWI · 2:38 Min. · Live seit 30.12.2026',
    ytUrl: 'https://youtu.be/Uyj1_KLIoWI',
    siteUrl: 'https://sugarpush.dance/insights/wsdc-progression/',
    studioUrl: 'https://studio.youtube.com/video/Uyj1_KLIoWI/translations',
    deDubUrl: 'https://drive.google.com/file/d/1PyDvQpNJahS2hb_NS5aV6V98QO-vTAkg/view',
    deDubLabel: 'DE-Tonspur (.m4a, 3,81 MB, inkl. 2023-Fix)',
    tags: 'West Coast Swing, WCS, WSDC, WSDC points, All-Star WCS, West Coast Swing progression, WCS pros, Sugar Push, West Coast Swing data, WSDC divisions, West Coast Swing community',
    langs: {
      en: {
        title: 'How Long Does It Take WCS Pros to Reach All-Star?',
        desc: `Explore every interactive chart live at https://sugarpush.dance/insights/wsdc-progression/ — a calm look at 217 touring West Coast Swing pros and 13,508 official WSDC scoring finals.

Honest framing first: this is an active pro cohort (96 Champions, 90 All-Stars, 31 Advanced), not the average hobby dancer. From their first WSDC point, the median climb takes 2.3 years to Advanced, 4.4 years to All-Star, and 7.3 years to Champion — including the Covid-19 dip (2020–2021), the 2023 rule change (45 → 60 pts, full effect 2024+), and 23% dual-role pros.

Correction (at 1:45): In the audio I said "2020" for the Advanced-to-All-Star threshold increase (45 → 60 pts). The WSDC actually raised it from 45/60 (36-month window) to 60/90 (lifetime) in 2023, with 2023 as a transition year — from 2024 onward, every transition in the data sits at 60+ points (median 49 → 63). The interactive page above is already updated.

Chapters:
0:00 Hi from Rolf – What do the WSDC numbers say?
0:12 Milestones & Medians (217 Pros · 13,508 finals)
0:48 Step by Step Between Divisions
1:06 The Covid-19 Dip (2020–2021) & Comeback
1:35 Leaders vs. Followers, 2023 WSDC Rule Change & Dual-Role
2:00 Honest Context & Open Methodology
2:18 Every Floor Matters
2:32 Explore & Suggest the Next Data Story

Subtitles available in English, Deutsch, Polski & Français.

#WestCoastSwing #WCS #WSDC #WSDCPoints #SugarPush`,
        comment:
          'Curious to inspect the numbers yourself — or look up individual pro curves? Everything is live, free, and ad-free here: https://sugarpush.dance/insights/wsdc-progression/  (Quick correction at 1:45: the WSDC raised the ADV → ALS threshold from 45/60 to 60/90 in 2023, not 2020 — with 2023 as a transition year, and 60+ points for every transition from 2024 onward. The charts on the page are already updated.)  What WCS data question should we explore next?',
      },
      de: {
        title: 'Wie lange brauchen WCS-Pros bis All-Star? | Data Story',
        desc: `Alle interaktiven Diagramme live auf https://sugarpush.dance/de/insights/wsdc-progression/ — eine ruhige Auswertung von 217 internationalen WCS-Pros und 13.508 offiziellen WSDC-Finals.

Korrektur (1:45): Im englischen Ton sage ich „2020“ für die Anhebung der All-Star-Schwelle (45 → 60 ADV-Punkte). Tatsächlich hob die WSDC sie 2023 von 45/60 (36 Mon.) auf 60/90 (lebenslang) an, mit 2023 als Übergangsjahr — ab 2024 liegt jeder Aufstieg bei 60+ Punkten (Median 49 → 63). Die deutsche Tonspur und die interaktive Seite oben sind bereits korrigiert.

Kapitel:
0:00 Hi von Rolf – Was sagen die WSDC-Zahlen?
0:12 Meilensteine & Median (217 Pros · 13.508 Finals)
0:48 Stufe für Stufe zwischen den Divisions
1:06 Der Corona-Knick (2020–2021) & das Comeback
1:35 Leader vs. Follower, Regeländerung 2023 & Dual-Role
2:00 Ehrliche Einordnung & offene Methodik
2:18 Jede Tanzfläche zählt
2:32 Mitmachen & nächste Data Story vorschlagen

#WestCoastSwing #WCS #WSDC #WSDCPoints #SugarPush`,
        comment:
          'Lust, selbst durch die Diagramme und einzelnen Pro-Kurven zu stöbern? Alles live, kostenlos und werbefrei: https://sugarpush.dance/de/insights/wsdc-progression/  Welche WCS-Datenfrage sollen wir als Nächstes beleuchten?',
      },
      fr: {
        title: 'Combien de temps faut-il aux Pros WCS pour être All-Star ?',
        desc: `Explore tous les graphiques interactifs en direct sur https://sugarpush.dance/fr/insights/wsdc-progression/ — une analyse calme de 217 Pros internationaux de West Coast Swing et 13 508 finales officielles WSDC.

En toute transparence : il s'agit d'une cohorte Pro active (96 Champions, 90 All-Stars, 31 Advanced), pas du danseur amateur moyen. Depuis leur premier point WSDC, la médiane est de 2,3 ans jusqu'à Advanced, 4,4 ans jusqu'à All-Star et 7,3 ans jusqu'à Champion — avec le creux Covid (2020–2021), le changement de règle 2023 et 23 % de Pros dual-role.

Correction (à 1:45) : dans l'audio anglais j'ai dit « 2020 » pour le passage du seuil ADV → ALS de 45 à 60 points. La WSDC l'a en fait relevé de 45/60 (fenêtre 36 mois) à 60/90 (à vie) en 2023, avec 2023 comme année de transition — à partir de 2024, chaque passage est à 60+ points (médiane 49 → 63). La page interactive ci-dessus est déjà à jour.

Chapitres :
0:00 Salut de Rolf – Que disent les chiffres WSDC ?
0:12 Étapes & médianes (217 Pros · 13 508 finales)
0:48 Marche par marche entre les divisions
1:06 Le creux Covid-19 (2020–2021) & le retour
1:35 Leaders vs. Followers, règle WSDC 2023 & Dual-Role
2:00 Contexte honnête & méthodologie ouverte
2:18 Chaque piste compte
2:32 Explorer & proposer la prochaine Data Story

Sous-titres disponibles en anglais, allemand, polonais et français.

#WestCoastSwing #WCS #WSDC #WSDCPoints #SugarPush`,
      },
      pl: {
        title: 'Ile czasu zajmuje Prosom WCS dotarcie do All-Star?',
        desc: `Wszystkie interaktywne wykresy na żywo: https://sugarpush.dance/pl/insights/wsdc-progression/ — spokojna analiza 217 międzynarodowych Prosów West Coast Swing i 13 508 oficjalnych finałów WSDC.

Uczciwie na początek: to aktywna kohorta Pro (96 Champions, 90 All-Stars, 31 Advanced), nie przeciętny tancerz rekreacyjny. Od pierwszego punktu WSDC mediana drogi to 2,3 roku do Advanced, 4,4 roku do All-Star i 7,3 roku do Champion — z przerwą covidową (2020–2021), zmianą zasad WSDC w 2023 r. i 23% Prosów dual-role.

Sprostowanie (1:45): w angielskim nagraniu powiedziałem „2020” dla podniesienia progu ADV → ALS z 45 do 60 punktów. W rzeczywistości WSDC podniosła próg z 45/60 (okno 36 mies.) do 60/90 (dożywotnio) w 2023 r., z rokiem przejściowym 2023 — od 2024 r. każdy awans to 60+ pkt (mediana 49 → 63). Strona interaktywna powyżej jest już zaktualizowana.

Rozdziały:
0:00 Cześć, tu Rolf – Co mówią liczby WSDC?
0:12 Kamienie milowe i mediany (217 Prosów · 13 508 finałów)
0:48 Krok po kroku między dywizjami
1:06 Przerwa Covid-19 (2020–2021) i powrót
1:35 Leaderzy vs. Followerzy, zmiana zasad WSDC 2023 i Dual-Role
2:00 Uczciwy kontekst i otwarta metodologia
2:18 Każdy parkiet ma znaczenie
2:32 Przeglądaj i zaproponuj kolejną Data Story

Napisy dostępne po angielsku, niemiecku, polsku i francusku.

#WestCoastSwing #WCS #WSDC #WSDCPoints #SugarPush`,
      },
    },
  },
  {
    id: 'trailer',
    label: 'Debüt-Trailer v10',
    meta: 'XGo4N7nsulI · 1:46 Min. · Kanal-Trailer',
    ytUrl: 'https://youtu.be/XGo4N7nsulI',
    siteUrl: 'https://sugarpush.dance/',
    studioUrl: 'https://studio.youtube.com/video/XGo4N7nsulI/translations',
    deDubUrl: 'https://drive.google.com/file/d/1w7szYFm1484QLlqqw7bTfiPBuSP7LRqT/view',
    deDubLabel: 'DE-Tonspur (.m4a, 2,54 MB)',
    tags: 'West Coast Swing, WCS, Sugar Push, WSDC, WSDC points, International West Coast Swing, West Coast Swing events, WCS classes, WCS calendar, WCS socials, WCS festivals, Pro workshops, West Coast Swing community',
    langs: {
      en: {
        title: 'West Coast Swing Classes, Socials & WSDC – Sugar Push',
        desc: `Find 2,000+ West Coast Swing classes, socials, Pro workshops & WSDC festivals across 40+ countries — free & ad-free:
👉 https://sugarpush.dance/

Want to dance West Coast Swing tonight or plan a trip months ahead? Explore 200+ pro profiles with teaching focus, dance highlights, WSDC points history & travel routes, sync Apple or Google Calendar, and plan your season calmly. No account, no ads, no cookies.

Chapters:
0:00 Welcome to Sugar Push
0:08 Search, Near Me, 2×2 Categories & 4 Languages (EN / DE / FR / PL)
0:24 Live WCS World Map (2,000+ Events · 40+ Countries)
0:36 Unified Filters, Tourline, Prices, Overlaps & Details Toggle
0:53 Calendar Sync (Apple / Google) & 200+ Pro Profiles
1:11 Speed, Craft, and Zero Ads
1:26 Every Floor Matters – Welcome to Sugar Push
1:40 Missing an Event, Spotted a Bug, or Have an Idea?

Subtitles available in English, Deutsch, Polski & Français.

#WestCoastSwing #WCS #WSDC #SugarPush #WestCoastSwingEvents`,
        comment:
          'Thanks for stopping by — we’re just getting started on this channel! Missing an event, spotted something off, or have an idea? Drop a note right here or on sugarpush.dance.',
      },
      de: {
        title: 'West Coast Swing Kurse, Socials & WSDC – Sugar Push',
        desc: `Finde 2.000+ West Coast Swing Kurse, Socials, Pro-Workshops & WSDC-Festivals in 40+ Ländern — kostenlos & werbefrei:
👉 https://sugarpush.dance/de/

Heute Abend West Coast Swing tanzen oder Monate voraus planen? Entdecke 200+ Pro-Profile mit Unterrichtsfokus, Tanz-Highlights, WSDC-Punktehistorie & Reiserouten, synchronisiere Apple oder Google Kalender und plane deine Saison ganz entspannt. Ohne Account, ohne Werbung, ohne Cookies.

Kapitel:
0:00 Willkommen bei Sugar Push
0:08 Suche, In der Nähe, 2×2-Kategorien & 4 Sprachen (EN / DE / FR / PL)
0:24 Live-WCS-Weltkarte (2.000+ Events · 40+ Länder)
0:36 Einheitliche Filter, Tourline, Preise, Überschneidungen & Details
0:53 Kalender-Sync (Apple / Google) & 200+ Pro-Profile
1:11 Tempo, Handwerk & null Werbung
1:26 Jede Tanzfläche zählt – Willkommen bei Sugar Push
1:40 Fehlt ein Event, Bug entdeckt oder eine Idee?

Untertitel verfügbar in Englisch, Deutsch, Polnisch & Französisch.

#WestCoastSwing #WCS #WSDC #SugarPush #WestCoastSwingEvents`,
      },
      fr: {
        title: 'Cours, soirées & WSDC West Coast Swing – Sugar Push',
        desc: `Trouve 2 000+ cours, soirées, stages Pro & festivals WSDC de West Coast Swing dans 40+ pays — gratuit & sans pub :
👉 https://sugarpush.dance/fr/

Envie de danser ce soir ou de planifier ta saison ? Explore 200+ profils Pro avec spécialités, vidéos, historique de points WSDC et tournées, synchronise Apple ou Google Agenda et organise tes événements sereinement. Sans compte, sans pub, sans cookies.

Chapitres :
0:00 Bienvenue sur Sugar Push
0:08 Recherche, Autour de moi, catégories 2×2 & 4 langues (EN / DE / FR / PL)
0:24 Carte mondiale WCS en direct (2 000+ événements · 40+ pays)
0:36 Filtres unifiés, Tourline, tarifs, chevauchements & détails
0:53 Synchro calendrier (Apple / Google) & 200+ profils Pro
1:11 Rapidité, soin et zéro publicité
1:26 Chaque piste compte – Bienvenue sur Sugar Push
1:40 Un événement manquant, un bug ou une idée ?

Sous-titres disponibles en anglais, allemand, polonais et français.

#WestCoastSwing #WCS #WSDC #SugarPush #WestCoastSwingEvents`,
      },
      pl: {
        title: 'Kursy, sociale i WSDC West Coast Swing – Sugar Push',
        desc: `Znajdź ponad 2 000 kursów, sociali, warsztatów Pro i festiwali WSDC West Coast Swing w 40+ krajach — za darmo i bez reklam:
👉 https://sugarpush.dance/pl/

Chcesz zatańczyć dziś wieczorem albo zaplanować sezon z wyprzedzeniem? Przeglądaj 200+ profili Prosów z tematami zajęć, nagraniami, historią punktów WSDC i trasami, synchronizuj Kalendarz Apple lub Google i planuj spokojnie. Bez konta, bez reklam, bez ciasteczek.

Rozdziały:
0:00 Witaj w Sugar Push
0:08 Wyszukiwarka, W pobliżu, kategorie 2×2 i 4 języki (EN / DE / FR / PL)
0:24 Mapa świata WCS na żywo (2 000+ wydarzeń · 40+ krajów)
0:36 Jednolite filtry, Tourline, ceny, kolizje terminów i szczegóły
0:53 Synchronizacja kalendarza (Apple / Google) i 200+ profili Prosów
1:11 Szybkość, jakość i zero reklam
1:26 Każdy parkiet ma znaczenie – Witaj w Sugar Push
1:40 Brakuje wydarzenia, widzisz błąd albo masz pomysł?

Napisy dostępne po angielsku, niemiecku, polsku i francusku.

#WestCoastSwing #WCS #WSDC #SugarPush #WestCoastSwingEvents`,
      },
    },
  },
];

const LANGS: VideoLang[] = ['en', 'de', 'fr', 'pl'];

function CopyButton({ text, label = 'Kopieren' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      class={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
        copied
          ? 'bg-wcsPink-600 border-wcsPink-600 text-white'
          : 'bg-wcsPink-50 dark:bg-wcsPink-950/40 border-wcsPink-200 dark:border-wcsPink-800 text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-100'
      }`}
    >
      {copied ? '✓ Kopiert' : label}
    </button>
  );
}

export function AdminYouTubeCockpit() {
  const [langByVideo, setLangByVideo] = useState<Record<string, VideoLang>>({
    novice: 'de',
    wsdc: 'de',
    trailer: 'de',
  });

  return (
    <div class="space-y-6">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 class="text-xl font-bold text-slate-900 dark:text-white">
            YouTube Upload-Cockpit
          </h2>
          <p class="text-sm text-slate-600 dark:text-slate-400 mt-0.5">
            Alle 4 Sprachen direkt pro Video gebündelt, mit 1-Klick-Kopier-Buttons und passenden EN-Timeline-Kapiteln.
          </p>
        </div>
        <div class="flex flex-wrap gap-2">
          <a
            href="https://studio.youtube.com/"
            target="_blank"
            rel="noopener"
            class="px-3 py-1.5 rounded-full text-xs font-semibold border border-wcsPink-200 dark:border-wcsPink-800 bg-wcsPink-50 dark:bg-wcsPink-950/40 text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-100"
          >
            YouTube Studio ↗
          </a>
          <a
            href="https://drive.google.com/drive/folders/1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi"
            target="_blank"
            rel="noopener"
            class="px-3 py-1.5 rounded-full text-xs font-semibold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50"
          >
            Drive-Ordner „videos“ ↗
          </a>
        </div>
      </div>

      <div class="flex flex-wrap gap-2">
        {YOUTUBE_VIDEOS.map((v) => (
          <a
            key={v.id}
            href={`#yt-${v.id}`}
            class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-wcsPink-300"
          >
            {v.label}
          </a>
        ))}
      </div>

      {YOUTUBE_VIDEOS.map((v) => {
        const activeLang = langByVideo[v.id] ?? 'de';
        const data = v.langs[activeLang];
        return (
          <section
            key={v.id}
            id={`yt-${v.id}`}
            class="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 shadow-xs"
          >
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 class="text-lg font-bold text-slate-900 dark:text-white">{v.label}</h3>
                <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{v.meta}</p>
              </div>
              <div class="flex flex-wrap gap-2">
                <a
                  href={v.studioUrl}
                  target="_blank"
                  rel="noopener"
                  class="px-2.5 py-1 rounded-full text-xs font-semibold border border-wcsPink-200 dark:border-wcsPink-800 bg-wcsPink-50 dark:bg-wcsPink-950/40 text-wcsPink-700 dark:text-wcsPink-300"
                >
                  Studio Sprachen ↗
                </a>
                <a
                  href={v.ytUrl}
                  target="_blank"
                  rel="noopener"
                  class="px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  YouTube ↗
                </a>
                <a
                  href={v.siteUrl}
                  target="_blank"
                  rel="noopener"
                  class="px-2.5 py-1 rounded-full text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  Live-Seite ↗
                </a>
              </div>
            </div>

            <div class="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1">
              {LANGS.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLangByVideo((prev) => ({ ...prev, [v.id]: code }))}
                  class={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    activeLang === code
                      ? 'bg-white dark:bg-slate-900 text-wcsPink-700 dark:text-wcsPink-300 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {code.toUpperCase()}
                </button>
              ))}
            </div>

            <div class="space-y-3">
              <div>
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Titel ({data.title.length} Zeichen)
                  </span>
                  <CopyButton text={data.title} />
                </div>
                <pre class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm whitespace-pre-wrap break-words font-sans text-slate-900 dark:text-slate-100">
                  {data.title}
                </pre>
              </div>

              <div>
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Beschreibung (inkl. EN-Timeline-Kapitel)
                  </span>
                  <CopyButton text={data.desc} />
                </div>
                <pre class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap break-words font-sans text-slate-800 dark:text-slate-200 max-h-64 overflow-y-auto">
                  {data.desc}
                </pre>
              </div>

              <div>
                <div class="flex items-center justify-between gap-2 mb-1">
                  <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">Tags</span>
                  <CopyButton text={v.tags} />
                </div>
                <pre class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap break-words font-sans text-slate-700 dark:text-slate-300">
                  {v.tags}
                </pre>
              </div>

              {data.comment && (
                <div>
                  <div class="flex items-center justify-between gap-2 mb-1">
                    <span class="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Angepinnter Kommentar
                    </span>
                    <CopyButton text={data.comment} />
                  </div>
                  <pre class="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs whitespace-pre-wrap break-words font-sans text-slate-800 dark:text-slate-200">
                    {data.comment}
                  </pre>
                </div>
              )}
            </div>

            <div class="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>Dateien:</span>
              <a
                href={v.deDubUrl}
                target="_blank"
                rel="noopener"
                class="px-2.5 py-1 rounded-full font-semibold border border-wcsPink-200 dark:border-wcsPink-800 bg-wcsPink-50 dark:bg-wcsPink-950/40 text-wcsPink-700 dark:text-wcsPink-300"
              >
                {v.deDubLabel} ↗
              </a>
            </div>
          </section>
        );
      })}
    </div>
  );
}
