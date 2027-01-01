import { useEffect, useMemo, useState } from 'preact/hooks';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { BpmModal } from '../components/BpmModal.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  pickPublic,
  type PublicLocale,
} from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

type RegionKey = 'NA' | 'EU' | 'APAC';
type TimelineMode = 'nov' | 'adv' | 'als';
type SizeMode = 'all' | 'small' | 'medium' | 'large';
type SortCol = 'name' | 'active' | 'nov' | 'post22' | 'als' | 'travel';

interface SceneItem {
  id: string;
  region: RegionKey;
  label: Record<PublicLocale, string>;
  active: number;
  nov: number;
  post22: number;
  fpy: number;
  travel: number;
  note: Record<PublicLocale, string>;
}

interface TimelineRow {
  label: Record<PublicLocale, string>;
  region: RegionKey | 'EU_DARK';
  val: number;
  unit: Record<PublicLocale, string>;
  meta: string;
}

interface CountryRow {
  cc: string;
  region: RegionKey;
  name: Record<PublicLocale, string>;
  active: number;
  nov: number;
  post22: number | null;
  als: number | null;
  travel: number;
}

interface FunnelStats {
  euN: number;
  euAvg: number;
  euPct: number;
  naN: number;
  naAvg: number;
  naPct: number;
}

const SCENES: SceneItem[] = [
  {
    id: 'US_SOUTH',
    region: 'NA',
    label: { de: 'US South', en: 'US South', fr: 'US South', pl: 'US South' },
    active: 1412,
    nov: 14,
    post22: 10,
    fpy: 4.4,
    travel: 16,
    note: {
      de: 'Texas & der Süden sind das schnellste Tempo der Welt — nicht wegen leichterer Vorrunden, sondern wegen des dichtesten Wochenend-Rhythmus.',
      en: 'Texas and the South set the fastest pace globally — not because prelims are easier, but because weekend events come closest together.',
      fr: 'Le Sud des États-Unis impose le rythme le plus rapide — grâce à la plus forte densité de week-ends, pas à des préliminaires plus faciles.',
      pl: 'Południe USA narzuca najszybsze tempo na świecie — dzięki najgęstszemu kalendarzowi weekendów, nie łatwiejszym eliminacjom.',
    },
  },
  {
    id: 'US_WEST',
    region: 'NA',
    label: { de: 'US West', en: 'US West', fr: 'US West', pl: 'US West' },
    active: 2635,
    nov: 15,
    post22: 11,
    fpy: 4.1,
    travel: 11,
    note: {
      de: 'Fast die Hälfte aller US-Tänzer:innen startet hier — kaum jemand muss die Region verlassen (11 %), um jedes Jahr anzutreten.',
      en: 'Almost half of US dancers live here — barely anyone has to leave the region (11%) to compete regularly.',
      fr: 'Près de la moitié des danseurs américains y vivent — très peu doivent quitter la région (11 %) pour concourir.',
      pl: 'Prawie połowa tancerzy w USA mieszka tutaj — mało kto musi opuszczać region (11%), by regularnie startować.',
    },
  },
  {
    id: 'US_EAST',
    region: 'NA',
    label: { de: 'US East', en: 'US East', fr: 'US East', pl: 'US East' },
    active: 1068,
    nov: 15,
    post22: 11,
    fpy: 4.2,
    travel: 20,
    note: {
      de: 'Klassischer Ostküsten-Takt: dichter Kalender von Boston bis Washington, fast exakt auf demselben Tempo wie US West.',
      en: 'Classic East Coast rhythm: a dense calendar from Boston to DC, matching US West almost month for month.',
      fr: 'Rythme classique de la côte Est : un calendrier dense de Boston à Washington, identique à l’Ouest.',
      pl: 'Klasyczny rytm Wschodniego Wybrzeża: gęsty kalendarz od Bostonu po Waszyngton, niemal identyczny jak na Zachodzie.',
    },
  },
  {
    id: 'US_MIDWEST',
    region: 'NA',
    label: { de: 'US Midwest', en: 'US Midwest', fr: 'US Midwest', pl: 'US Midwest' },
    active: 481,
    nov: 18,
    post22: 13,
    fpy: 3.5,
    travel: 28,
    note: {
      de: 'Überraschung: Der Midwest reist innerhalb der USA am meisten (28 %) — und landet trotzdem exakt auf Europa-Tempo (18 Monate).',
      en: 'Surprise: Midwest dancers travel the most inside the US (28%) — yet finish right on Europe’s 18-month mark.',
      fr: 'Surprise : le Midwest voyage le plus aux États-Unis (28 %) — et termine pourtant au même rythme que l’Europe (18 mois).',
      pl: 'Niespodzianka: Midwest podróżuje po USA najwięcej (28%), a mimo to kończy dokładnie w tempie Europy (18 mies.).',
    },
  },
  {
    id: 'HU',
    region: 'EU',
    label: { de: 'Ungarn', en: 'Hungary', fr: 'Hongrie', pl: 'Węgry' },
    active: 312,
    nov: 14,
    post22: 11,
    fpy: 4.2,
    travel: 72,
    note: {
      de: 'Genauso schnell wie US South — ein eigenes großes Festival (Budafest) plus kurze Wege nach Österreich, Polen und Deutschland.',
      en: 'Every bit as fast as US South — a flagship festival (Budafest) plus quick hops to Austria, Poland, and Germany.',
      fr: 'Aussi rapide que le Sud des États-Unis — grâce à Budafest et à la proximité avec l’Autriche, la Pologne et l’Allemagne.',
      pl: 'Równie szybko jak Południe USA — dzięki Budafestowi oraz krótkim podróżom do Austrii, Polski i Niemiec.',
    },
  },
  {
    id: 'DE',
    region: 'EU',
    label: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', pl: 'Niemcy' },
    active: 938,
    nov: 15,
    post22: 11,
    fpy: 3.9,
    travel: 88,
    note: {
      de: 'Exakt US-Tempo (15 Mon.) — und bis Advanced (40 Mon.) sogar einen Monat schneller als der US Midwest (41 Mon.).',
      en: 'Exact US pace (15 mo) — and actually a month quicker to Advanced (40 mo) than the US Midwest (41 mo).',
      fr: 'Exactement le rythme américain (15 mois) — et même plus rapide vers Advanced (40 mois) que le Midwest (41 mois).',
      pl: 'Dokładnie tempo USA (15 mies.) — a do Advanced (40 mies.) nawet miesiąc szybciej niż Midwest (41 mies.).',
    },
  },
  {
    id: 'PL',
    region: 'EU',
    label: { de: 'Polen', en: 'Poland', fr: 'Pologne', pl: 'Polska' },
    active: 486,
    nov: 16,
    post22: 12,
    fpy: 3.7,
    travel: 96,
    note: {
      de: 'Eine der reisefreudigsten Szenen Europas (96 % tanzen in 2+ Ländern) — und damit nahezu auf US-Tempo.',
      en: 'One of Europe’s most well-traveled scenes (96% compete in 2+ countries) — keeping pace right next to the US.',
      fr: 'Une des scènes les plus voyageuses d’Europe (96 % dans 2+ pays) — quasiment au rythme américain.',
      pl: 'Jedna z najbardziej podróżujących scen w Europie (96% w 2+ krajach) — niemal w tempie USA.',
    },
  },
  {
    id: 'FR',
    region: 'EU',
    label: { de: 'Frankreich', en: 'France', fr: 'France', pl: 'Francja' },
    active: 1124,
    nov: 17,
    post22: 13,
    fpy: 3.5,
    travel: 69,
    note: {
      de: 'Größte Szene Europas mit dichtem Heimkalender — fast genauso schnell wie US East und West.',
      en: 'Europe’s biggest scene with a strong home calendar — nearly matching US East and West.',
      fr: 'La plus grande scène d’Europe avec un calendrier national dense — tout près de la côte Est et Ouest.',
      pl: 'Największa scena w Europie z gęstym kalendarzem — bardzo blisko Wschodu i Zachodu USA.',
    },
  },
  {
    id: 'SE',
    region: 'EU',
    label: { de: 'Schweden', en: 'Sweden', fr: 'Suède', pl: 'Szwecja' },
    active: 368,
    nov: 18,
    post22: 13,
    fpy: 3.4,
    travel: 86,
    note: {
      de: 'Starke Heimfestivals mit großen, dichten Novice-Feldern (Ø 156 Starter im Norden).',
      en: 'Strong home festivals with some of Europe’s largest, tightest Novice fields (avg 156 starters in the Nordics).',
      fr: 'De grands festivals locaux avec des catégories Novice très denses (moy. 156 dans les pays nordiques).',
      pl: 'Mocne festiwale z jednymi z największych pól Novice w Europie (śr. 156 na Północy).',
    },
  },
  {
    id: 'GB',
    region: 'EU',
    label: { de: 'UK', en: 'UK', fr: 'Royaume-Uni', pl: 'Wielka Brytania' },
    active: 461,
    nov: 21,
    post22: 15,
    fpy: 2.9,
    travel: 73,
    note: {
      de: 'Überraschung in den Vorrunden: Viele kleinere britische Events ziehen den Schnitt auf 22,5 % im Finale — offenstes EU-Cluster!',
      en: 'Prelim surprise: smaller UK events lift the final rate to 22.5% — actually the most open European cluster!',
      fr: 'Surprise en préliminaires : les petits événements britanniques font monter le taux à 22,5 % — le plus ouvert d’Europe !',
      pl: 'Niespodzianka w eliminacjach: mniejsze brytyjskie eventy podnoszą odsetek do 22,5% — najbardziej otwarty klaster EU!',
    },
  },
  {
    id: 'FI',
    region: 'EU',
    label: { de: 'Finnland', en: 'Finland', fr: 'Finlande', pl: 'Finlandia' },
    active: 147,
    nov: 25,
    post22: 17,
    fpy: 2.4,
    travel: 88,
    note: {
      de: 'Randlage in Europa: weniger direkte Nachbar-Wochenenden ohne Flug, deshalb dehnt sich die Kalenderzeit.',
      en: 'Geographic edge in Europe: fewer reachable weekends without flying stretches the calendar clock.',
      fr: 'Situation géographique au nord : moins de week-ends accessibles sans avion, ce qui allonge le calendrier.',
      pl: 'Położenie na północy Europy: mniej weekendów bez lotu wydłuża czas w kalendarzu.',
    },
  },
  {
    id: 'NO',
    region: 'EU',
    label: { de: 'Norwegen', en: 'Norway', fr: 'Norvège', pl: 'Norwegia' },
    active: 162,
    nov: 19,
    post22: 14,
    fpy: 3.3,
    travel: 96,
    note: {
      de: 'Extrem reisefreudige Szene (96 % in 2+ Ländern) — kompensiert die Randlage fast vollständig.',
      en: 'Exceptionally well-traveled scene (96% in 2+ countries) — almost fully offsetting its location.',
      fr: 'Scène très voyageuse (96 % dans 2+ pays) — ce qui compense largement la distance.',
      pl: 'Wyjątkowo podróżująca scena (96% w 2+ krajach) — niemal w pełni nadrabia odległość.',
    },
  },
  {
    id: 'CA',
    region: 'NA',
    label: { de: 'Kanada', en: 'Canada', fr: 'Canada', pl: 'Kanada' },
    active: 416,
    nov: 24,
    post22: 15,
    fpy: 2.6,
    travel: 84,
    note: {
      de: 'Weite Distanzen und kleinere Felder (BTO Open, Nanaimo, Calgary) — deutlich mehr Kalenderzeit als direkt südlich der Grenze.',
      en: 'Long distances and smaller local fields — noticeably more calendar time than just south of the border.',
      fr: 'Grandes distances et champs plus petits — nettement plus de temps qu’au sud de la frontière.',
      pl: 'Duże odległości i mniejsze pola — wyraźnie więcej czasu niż tuż za granicą z USA.',
    },
  },
  {
    id: 'AU',
    region: 'APAC',
    label: { de: 'Australien', en: 'Australia', fr: 'Australie', pl: 'Australia' },
    active: 318,
    nov: 20,
    post22: 16,
    fpy: 2.7,
    travel: 54,
    note: {
      de: 'Starke Heimszene mit langen Flügen zu anderen Märkten — trotzdem knapp unter dem APAC-Schnitt.',
      en: 'Strong domestic scene with long flights to other regions — still slightly quicker than the APAC average.',
      fr: 'Scène locale solide mais vols longs vers l’étranger — tout de même un peu plus rapide que la moyenne APAC.',
      pl: 'Silna lokalna scena z długimi lotami za granicę — wciąż nieco szybciej niż średnia APAC.',
    },
  },
  {
    id: 'SG',
    region: 'APAC',
    label: { de: 'Singapur', en: 'Singapore', fr: 'Singapour', pl: 'Singapur' },
    active: 112,
    nov: 23,
    post22: 18,
    fpy: 2.5,
    travel: 94,
    note: {
      de: 'Stark vernetzter Drehkreuz-Markt (94 % in 2+ Ländern), aber größere Flugdistanzen zwischen den Events.',
      en: 'Tightly connected hub (94% in 2+ countries), separated by longer flight distances between weekends.',
      fr: 'Hub très connecté (94 % dans 2+ pays), mais séparé par de longs trajets aériens.',
      pl: 'Świetnie skomunikowany hub (94% w 2+ krajach), ale większe dystanse lotnicze między eventami.',
    },
  },
  {
    id: 'NZ',
    region: 'APAC',
    label: { de: 'Neuseeland', en: 'New Zealand', fr: 'Nouvelle-Zélande', pl: 'Nowa Zelandia' },
    active: 89,
    nov: 24,
    post22: 19,
    fpy: 2.3,
    travel: 82,
    note: {
      de: 'Insel-Effekt am deutlichsten sichtbar: nur etwa halb so viele Finals pro Jahr wie in US South.',
      en: 'The island effect in plain sight: roughly half as many finals per year as US South.',
      fr: 'L’effet insulaire est net : environ deux fois moins de finales par an que le Sud des États-Unis.',
      pl: 'Efekt wyspy bardzo wyraźny: mniej więcej dwa razy mniej finałów rocznie niż na Południu USA.',
    },
  },
];

const TIMELINES: Record<
  TimelineMode,
  {
    max: number;
    punch: Record<PublicLocale, string>;
    items: TimelineRow[];
  }
> = {
  nov: {
    max: 27,
    punch: {
      de: 'Die Grenze verläuft nicht am Atlantik: Ungarn, Deutschland, Polen und Frankreich sind genauso schnell wie die USA — während der US Midwest exakt auf Europa-Tempo liegt.',
      en: 'The real divide isn’t the Atlantic: Hungary, Germany, Poland, and France match US speed — while the US Midwest lands right on Europe’s 18-month mark.',
      fr: 'La vraie frontière n’est pas l’Atlantique : la Hongrie, l’Allemagne, la Pologne et la France égalent les États-Unis — tandis que le Midwest suit l’Europe (18 mois).',
      pl: 'Prawdziwa granica nie przebiega na Atlantyku: Węgry, Niemcy, Polska i Francja dorównują USA — a Midwest ma tempo Europy (18 mies.).',
    },
    items: [
      { label: { de: 'US South', en: 'US South', fr: 'US South', pl: 'US South' }, region: 'NA', val: 14, unit: { de: '14 Mon.', en: '14 mo', fr: '14 mois', pl: '14 mies.' }, meta: '5 Finals' },
      { label: { de: 'Ungarn', en: 'Hungary', fr: 'Hongrie', pl: 'Węgry' }, region: 'EU', val: 14, unit: { de: '14 Mon.', en: '14 mo', fr: '14 mois', pl: '14 mies.' }, meta: '5 Finals' },
      { label: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', pl: 'Niemcy' }, region: 'EU', val: 15, unit: { de: '15 Mon.', en: '15 mo', fr: '15 mois', pl: '15 mies.' }, meta: '5 Finals' },
      { label: { de: 'US West & East', en: 'US West & East', fr: 'US West & East', pl: 'US West & East' }, region: 'NA', val: 15, unit: { de: '15 Mon.', en: '15 mo', fr: '15 mois', pl: '15 mies.' }, meta: '5 Finals' },
      { label: { de: 'Polen', en: 'Poland', fr: 'Pologne', pl: 'Polska' }, region: 'EU', val: 16, unit: { de: '16 Mon.', en: '16 mo', fr: '16 mois', pl: '16 mies.' }, meta: '5 Finals' },
      { label: { de: 'Frankreich', en: 'France', fr: 'France', pl: 'Francja' }, region: 'EU', val: 17, unit: { de: '17 Mon.', en: '17 mo', fr: '17 mois', pl: '17 mies.' }, meta: '5 Finals' },
      { label: { de: 'US Midwest', en: 'US Midwest', fr: 'US Midwest', pl: 'US Midwest' }, region: 'NA', val: 18, unit: { de: '18 Mon.', en: '18 mo', fr: '18 mois', pl: '18 mies.' }, meta: '5 Finals' },
      { label: { de: 'Europa gesamt', en: 'Europe overall', fr: 'Europe', pl: 'Europa' }, region: 'EU_DARK', val: 18, unit: { de: '18 Mon.', en: '18 mo', fr: '18 mois', pl: '18 mies.' }, meta: '5 Finals' },
      { label: { de: 'UK', en: 'UK', fr: 'Royaume-Uni', pl: 'UK' }, region: 'EU', val: 21, unit: { de: '21 Mon.', en: '21 mo', fr: '21 mois', pl: '21 mies.' }, meta: '5 Finals' },
      { label: { de: 'Asien-Pazifik', en: 'Asia-Pacific', fr: 'Asie-Pacifique', pl: 'Azja i Pacyfik' }, region: 'APAC', val: 22, unit: { de: '22 Mon.', en: '22 mo', fr: '22 mois', pl: '22 mies.' }, meta: '5 Finals' },
      { label: { de: 'Kanada & NZ', en: 'Canada & NZ', fr: 'Canada & NZ', pl: 'Kanada i NZ' }, region: 'NA', val: 24, unit: { de: '24 Mon.', en: '24 mo', fr: '24 mois', pl: '24 mies.' }, meta: '5 Finals' },
      { label: { de: 'Finnland', en: 'Finland', fr: 'Finlande', pl: 'Finlandia' }, region: 'EU', val: 25, unit: { de: '25 Mon.', en: '25 mo', fr: '25 mois', pl: '25 mies.' }, meta: '5 Finals' },
    ],
  },
  adv: {
    max: 76,
    punch: {
      de: 'Zwischen Novice und All-Star zeigt sich dasselbe Bild: Deutschland (3,3 Jahre) liegt sogar knapp vor dem US Midwest (3,4 Jahre) — bis Advanced sind überall rund 12–14 Finals nötig.',
      en: 'Between Novice and All-Star the same pattern holds: Germany (3.3 yrs) actually edges out the US Midwest (3.4 yrs) — reaching Advanced takes roughly 12–14 finals everywhere.',
      fr: 'Entre Novice et All-Star, même constat : l’Allemagne (3,3 ans) devance légèrement le Midwest (3,4 ans) — il faut environ 12 à 14 finales partout.',
      pl: 'Między Novice a All-Star ten sam schemat: Niemcy (3,3 roku) wyprzedzają nawet Midwest (3,4 roku) — wszędzie potrzeba ok. 12–14 finałów.',
    },
    items: [
      { label: { de: 'US South', en: 'US South', fr: 'US South', pl: 'US South' }, region: 'NA', val: 32, unit: { de: '2,7 J.', en: '2.7 yrs', fr: '2,7 ans', pl: '2,7 lat' }, meta: '13 Finals' },
      { label: { de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, region: 'NA', val: 35, unit: { de: '2,9 J.', en: '2.9 yrs', fr: '2,9 ans', pl: '2,9 lat' }, meta: '13 Finals' },
      { label: { de: 'US West', en: 'US West', fr: 'US West', pl: 'US West' }, region: 'NA', val: 37, unit: { de: '3,1 J.', en: '3.1 yrs', fr: '3,1 ans', pl: '3,1 lat' }, meta: '13 Finals' },
      { label: { de: 'US East', en: 'US East', fr: 'US East', pl: 'US East' }, region: 'NA', val: 39, unit: { de: '3,3 J.', en: '3.3 yrs', fr: '3,3 ans', pl: '3,3 lat' }, meta: '13 Finals' },
      { label: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', pl: 'Niemcy' }, region: 'EU', val: 40, unit: { de: '3,3 J.', en: '3.3 yrs', fr: '3,3 ans', pl: '3,3 lat' }, meta: '13 Finals' },
      { label: { de: 'US Midwest', en: 'US Midwest', fr: 'US Midwest', pl: 'US Midwest' }, region: 'NA', val: 41, unit: { de: '3,4 J.', en: '3.4 yrs', fr: '3,4 ans', pl: '3,4 lat' }, meta: '14 Finals' },
      { label: { de: 'Schweden', en: 'Sweden', fr: 'Suède', pl: 'Szwecja' }, region: 'EU', val: 41.5, unit: { de: '3,5 J.', en: '3.5 yrs', fr: '3,5 ans', pl: '3,5 lat' }, meta: '13,5 Finals' },
      { label: { de: 'Europa gesamt', en: 'Europe overall', fr: 'Europe', pl: 'Europa' }, region: 'EU_DARK', val: 43, unit: { de: '3,6 J.', en: '3.6 yrs', fr: '3,6 ans', pl: '3,6 lat' }, meta: '13 Finals' },
      { label: { de: 'Frankreich & Polen', en: 'France & Poland', fr: 'France & Pologne', pl: 'Francja i Polska' }, region: 'EU', val: 43.5, unit: { de: '3,6 J.', en: '3.6 yrs', fr: '3,6 ans', pl: '3,6 lat' }, meta: '12–13 Finals' },
      { label: { de: 'Australien', en: 'Australia', fr: 'Australie', pl: 'Australia' }, region: 'APAC', val: 47.5, unit: { de: '4,0 J.', en: '4.0 yrs', fr: '4,0 ans', pl: '4,0 lat' }, meta: '12 Finals' },
      { label: { de: 'Ungarn', en: 'Hungary', fr: 'Hongrie', pl: 'Węgry' }, region: 'EU', val: 52, unit: { de: '4,3 J.', en: '4.3 yrs', fr: '4,3 ans', pl: '4,3 lat' }, meta: '13 Finals' },
      { label: { de: 'Asien-Pazifik', en: 'Asia-Pacific', fr: 'Asie-Pacifique', pl: 'Azja i Pacyfik' }, region: 'APAC', val: 54, unit: { de: '4,5 J.', en: '4.5 yrs', fr: '4,5 ans', pl: '4,5 lat' }, meta: '12 Finals' },
      { label: { de: 'UK', en: 'UK', fr: 'Royaume-Uni', pl: 'UK' }, region: 'EU', val: 57, unit: { de: '4,8 J.', en: '4.8 yrs', fr: '4,8 ans', pl: '4,8 lat' }, meta: '14 Finals' },
      { label: { de: 'Kanada', en: 'Canada', fr: 'Canada', pl: 'Kanada' }, region: 'NA', val: 72, unit: { de: '6,0 J.', en: '6.0 yrs', fr: '6,0 ans', pl: '6,0 lat' }, meta: '14 Finals' },
    ],
  },
  als: {
    max: 92,
    punch: {
      de: 'Bis All-Star braucht man auf allen Kontinenten rund 25 Punkte-Finals — doch zwischen US South (4,3 Jahre) und UK (7,3 Jahre) liegen drei volle Kalenderjahre.',
      en: 'Reaching All-Star takes roughly 25 scoring finals everywhere — yet three full calendar years separate US South (4.3 yrs) from the UK (7.3 yrs).',
      fr: 'Atteindre All-Star demande environ 25 finales partout — mais trois années entières séparent le Sud des États-Unis (4,3 ans) du Royaume-Uni (7,3 ans).',
      pl: 'Dotarcie do All-Star wymaga ok. 25 finałów wszędzie — ale aż trzy lata kalendarzowe dzielą Południe USA (4,3 roku) od UK (7,3 roku).',
    },
    items: [
      { label: { de: 'US South', en: 'US South', fr: 'US South', pl: 'US South' }, region: 'NA', val: 52, unit: { de: '4,3 J.', en: '4.3 yrs', fr: '4,3 ans', pl: '4,3 lat' }, meta: '25 Finals' },
      { label: { de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, region: 'NA', val: 54, unit: { de: '4,5 J.', en: '4.5 yrs', fr: '4,5 ans', pl: '4,5 lat' }, meta: '25 Finals' },
      { label: { de: 'US West', en: 'US West', fr: 'US West', pl: 'US West' }, region: 'NA', val: 58, unit: { de: '4,8 J.', en: '4.8 yrs', fr: '4,8 ans', pl: '4,8 lat' }, meta: '25 Finals' },
      { label: { de: 'US East', en: 'US East', fr: 'US East', pl: 'US East' }, region: 'NA', val: 60, unit: { de: '5,0 J.', en: '5.0 yrs', fr: '5,0 ans', pl: '5,0 lat' }, meta: '25 Finals' },
      { label: { de: 'US Midwest', en: 'US Midwest', fr: 'US Midwest', pl: 'US Midwest' }, region: 'NA', val: 62, unit: { de: '5,2 J.', en: '5.2 yrs', fr: '5,2 ans', pl: '5,2 lat' }, meta: '28 Finals' },
      { label: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', pl: 'Niemcy' }, region: 'EU', val: 62.5, unit: { de: '5,2 J.', en: '5.2 yrs', fr: '5,2 ans', pl: '5,2 lat' }, meta: '25 Finals' },
      { label: { de: 'Frankreich', en: 'France', fr: 'France', pl: 'Francja' }, region: 'EU', val: 65.5, unit: { de: '5,5 J.', en: '5.5 yrs', fr: '5,5 ans', pl: '5,5 lat' }, meta: '25 Finals' },
      { label: { de: 'Europa gesamt', en: 'Europe overall', fr: 'Europe', pl: 'Europa' }, region: 'EU_DARK', val: 67, unit: { de: '5,6 J.', en: '5.6 yrs', fr: '5,6 ans', pl: '5,6 lat' }, meta: '25 Finals' },
      { label: { de: 'Schweden', en: 'Sweden', fr: 'Suède', pl: 'Szwecja' }, region: 'EU', val: 76, unit: { de: '6,3 J.', en: '6.3 yrs', fr: '6,3 ans', pl: '6,3 lat' }, meta: '25 Finals' },
      { label: { de: 'Australien', en: 'Australia', fr: 'Australie', pl: 'Australia' }, region: 'APAC', val: 79.5, unit: { de: '6,6 J.', en: '6.6 yrs', fr: '6,6 ans', pl: '6,6 lat' }, meta: '27 Finals' },
      { label: { de: 'Asien-Pazifik', en: 'Asia-Pacific', fr: 'Asie-Pacifique', pl: 'Azja i Pacyfik' }, region: 'APAC', val: 83, unit: { de: '6,9 J.', en: '6.9 yrs', fr: '6,9 ans', pl: '6,9 lat' }, meta: '27 Finals' },
      { label: { de: 'UK', en: 'UK', fr: 'Royaume-Uni', pl: 'UK' }, region: 'EU', val: 87, unit: { de: '7,3 J.', en: '7.3 yrs', fr: '7,3 ans', pl: '7,3 lat' }, meta: '25 Finals' },
    ],
  },
};

const SUITCASE = [
  { label: { de: 'Polen & Norwegen', en: 'Poland & Norway', fr: 'Pologne & Norvège', pl: 'Polska i Norwegia' }, val: 96, cls: 'bg-wcsPink-500' },
  { label: { de: 'Singapur', en: 'Singapore', fr: 'Singapour', pl: 'Singapur' }, val: 94, cls: 'bg-violet-500' },
  { label: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', pl: 'Niemcy' }, val: 88, cls: 'bg-wcsPink-500' },
  { label: { de: 'Kanada', en: 'Canada', fr: 'Canada', pl: 'Kanada' }, val: 84, cls: 'bg-sky-500' },
  { label: { de: 'Europa gesamt', en: 'Europe overall', fr: 'Europe', pl: 'Europa' }, val: 80, cls: 'bg-wcsPink-600' },
  { label: { de: 'Asien-Pazifik', en: 'Asia-Pacific', fr: 'Asie-Pacifique', pl: 'Azja i Pacyfik' }, val: 65, cls: 'bg-violet-500' },
  { label: { de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, val: 14, cls: 'bg-sky-500' },
];

const DEFAULT_DOT: Record<SizeMode, FunnelStats> = {
  all: { euN: 136, euAvg: 138, euPct: 19.2, naN: 75, naAvg: 137, naPct: 19.5 },
  small: { euN: 56, euAvg: 94, euPct: 25.7, naN: 33, naAvg: 88, naPct: 27.0 },
  medium: { euN: 57, euAvg: 144, euPct: 18.9, naN: 27, naAvg: 147, naPct: 19.1 },
  large: { euN: 23, euAvg: 229, euPct: 13.2, naN: 15, naAvg: 228, naPct: 13.5 },
};

const DEFAULT_PLATEAU = [
  { yr: '2022', avg: 104, pct: 27.3, n: 25, isPlateau: false },
  { yr: '2023', avg: 113, pct: 24.9, n: 41, isPlateau: false },
  { yr: '2024', avg: 122, pct: 22.8, n: 70, isPlateau: false },
  { yr: '2025', avg: 138, pct: 19.3, n: 97, isPlateau: true },
  { yr: '2026', avg: 137, pct: 19.4, n: 118, isPlateau: true },
];

const COUNTRIES: CountryRow[] = [
  { cc: 'US', region: 'NA', name: { de: 'USA', en: 'USA', fr: 'États-Unis', pl: 'USA' }, active: 4883, nov: 14, post22: 11, als: 54, travel: 10 },
  { cc: 'FR', region: 'EU', name: { de: 'Frankreich', en: 'France', fr: 'France', pl: 'Francja' }, active: 1124, nov: 17, post22: 13, als: 65.5, travel: 69 },
  { cc: 'DE', region: 'EU', name: { de: 'Deutschland', en: 'Germany', fr: 'Allemagne', pl: 'Niemcy' }, active: 938, nov: 15, post22: 11, als: 62.5, travel: 88 },
  { cc: 'PL', region: 'EU', name: { de: 'Polen', en: 'Poland', fr: 'Pologne', pl: 'Polska' }, active: 486, nov: 16, post22: 12, als: 71.5, travel: 96 },
  { cc: 'GB', region: 'EU', name: { de: 'UK', en: 'UK', fr: 'Royaume-Uni', pl: 'UK' }, active: 461, nov: 21, post22: 15, als: 87, travel: 73 },
  { cc: 'CA', region: 'NA', name: { de: 'Kanada', en: 'Canada', fr: 'Canada', pl: 'Kanada' }, active: 416, nov: 24, post22: 15, als: null, travel: 84 },
  { cc: 'SE', region: 'EU', name: { de: 'Schweden', en: 'Sweden', fr: 'Suède', pl: 'Szwecja' }, active: 368, nov: 18, post22: 13, als: 76, travel: 86 },
  { cc: 'AU', region: 'APAC', name: { de: 'Australien', en: 'Australia', fr: 'Australie', pl: 'Australia' }, active: 318, nov: 20, post22: 16, als: 79.5, travel: 54 },
  { cc: 'HU', region: 'EU', name: { de: 'Ungarn', en: 'Hungary', fr: 'Hongrie', pl: 'Węgry' }, active: 312, nov: 14, post22: 11, als: 62, travel: 72 },
  { cc: 'NO', region: 'EU', name: { de: 'Norwegen', en: 'Norway', fr: 'Norvège', pl: 'Norwegia' }, active: 162, nov: 19, post22: 14, als: null, travel: 96 },
  { cc: 'FI', region: 'EU', name: { de: 'Finnland', en: 'Finland', fr: 'Finlande', pl: 'Finlandia' }, active: 147, nov: 25, post22: 17, als: null, travel: 88 },
  { cc: 'SG', region: 'APAC', name: { de: 'Singapur', en: 'Singapore', fr: 'Singapour', pl: 'Singapur' }, active: 112, nov: 23, post22: 18, als: null, travel: 94 },
  { cc: 'BE', region: 'EU', name: { de: 'Belgien', en: 'Belgium', fr: 'Belgique', pl: 'Belgia' }, active: 98, nov: 18, post22: 13, als: null, travel: 91 },
  { cc: 'AT', region: 'EU', name: { de: 'Österreich', en: 'Austria', fr: 'Autriche', pl: 'Austria' }, active: 94, nov: 16, post22: 12, als: null, travel: 95 },
  { cc: 'NZ', region: 'APAC', name: { de: 'Neuseeland', en: 'New Zealand', fr: 'Nouvelle-Zélande', pl: 'Nowa Zelandia' }, active: 89, nov: 24, post22: 19, als: null, travel: 82 },
];

function fmtDec(val: number, locale: PublicLocale, digits = 1): string {
  const s = val.toFixed(digits);
  return locale === 'en' ? s : s.replace('.', ',');
}

function regionBarClass(region: RegionKey | 'EU_DARK'): string {
  if (region === 'NA') return 'bg-sky-500';
  if (region === 'APAC') return 'bg-violet-500';
  if (region === 'EU_DARK') return 'bg-wcsPink-700 dark:bg-wcsPink-400';
  return 'bg-wcsPink-500';
}

export function WcsRegionsPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [bpmOpen, setBpmOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [sceneId, setSceneId] = useState('DE');
  const [tlMode, setTlMode] = useState<TimelineMode>('nov');
  const [sizeMode, setSizeMode] = useState<SizeMode>('all');
  const [sortCol, setSortCol] = useState<SortCol>('active');
  const [sortDir, setSortDir] = useState<1 | -1>(-1);
  const [dotData, setDotData] = useState<Record<SizeMode, FunnelStats>>(DEFAULT_DOT);
  const [plateau, setPlateau] = useState(DEFAULT_PLATEAU);

  const locale = getCurrentPublicLocale();
  const appLocale = getCurrentLocale();

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    let alive = true;
    type RawEv = {
      region?: string;
      date?: string;
      divisions?: Array<{ division?: string; roles?: { L?: { prelim?: number; semi?: number; final?: number }; F?: { prelim?: number; semi?: number; final?: number } } }>;
    };
    const getNov = (ev: RawEv) => {
      const d = (ev.divisions || []).find((x) => x.division === 'NOV');
      if (!d?.roles) return null;
      const lE = d.roles.L?.prelim ?? d.roles.L?.semi ?? 0;
      const lF = d.roles.L?.final ?? 0;
      const fE = d.roles.F?.prelim ?? d.roles.F?.semi ?? 0;
      const fF = d.roles.F?.final ?? 0;
      if (lE + fE <= 0 || lF + fF <= 0) return null;
      return { totE: lE + fE, totF: lF + fF };
    };
    fetch('/data/wsdc-round-funnels-summary.json')
      .then((r) => (r.ok ? r.json() : null))
      .then((summaryJson) => {
        if (!alive || !summaryJson?.events) return;
        const allEvents: RawEv[] = summaryJson.events;
        const cur: RawEv[] = allEvents.filter((ev) => Number(String(ev.date || '').slice(0, 4)) >= 2025);
        const hist: RawEv[] = allEvents.filter((ev) => Number(String(ev.date || '').slice(0, 4)) < 2025);

        const calcBucket = (fn: (totE: number) => boolean): FunnelStats => {
          let euN = 0, euE = 0, euF = 0, naN = 0, naE = 0, naF = 0;
          for (const ev of cur) {
            const s = getNov(ev);
            if (!s || !fn(s.totE)) continue;
            if (ev.region === 'EU') { euN++; euE += s.totE; euF += s.totF; }
            else if (ev.region === 'NA') { naN++; naE += s.totE; naF += s.totF; }
          }
          return {
            euN,
            euAvg: euN ? Math.round(euE / euN) : 0,
            euPct: euE ? +((euF / euE) * 100).toFixed(1) : 0,
            naN,
            naAvg: naN ? Math.round(naE / naN) : 0,
            naPct: naE ? +((naF / naE) * 100).toFixed(1) : 0,
          };
        };

        const nextDots: Record<SizeMode, FunnelStats> = {
          all: calcBucket(() => true),
          small: calcBucket((e) => e < 120),
          medium: calcBucket((e) => e >= 120 && e < 180),
          large: calcBucket((e) => e >= 180),
        };
        if (nextDots.all.euN >= 50 && nextDots.all.naN >= 30) {
          setDotData(nextDots);
        }

        const yrMap = new Map<string, { n: number; e: number; f: number }>();
        for (const ev of [...cur, ...hist]) {
          const yr = String(ev.date || '').slice(0, 4);
          if (!/^202[2-6]$/.test(yr)) continue;
          const s = getNov(ev);
          if (!s) continue;
          const prev = yrMap.get(yr) || { n: 0, e: 0, f: 0 };
          prev.n++;
          prev.e += s.totE;
          prev.f += s.totF;
          yrMap.set(yr, prev);
        }
        const yrs = ['2022', '2023', '2024', '2025', '2026'];
        if (yrs.every((y) => (yrMap.get(y)?.n || 0) >= 10)) {
          setPlateau(
            yrs.map((yr) => {
              const v = yrMap.get(yr)!;
              return {
                yr,
                avg: Math.round(v.e / v.n),
                pct: +((v.f / v.e) * 100).toFixed(1),
                n: v.n,
                isPlateau: yr === '2025' || yr === '2026',
              };
            }),
          );
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const activeScene = useMemo(() => SCENES.find((s) => s.id === sceneId) || SCENES[5], [sceneId]);
  const activeTl = TIMELINES[tlMode];
  const activeDot = dotData[sizeMode];

  const sortedCountries = useMemo(() => {
    return [...COUNTRIES].sort((a, b) => {
      const av = sortCol === 'name' ? a.name[locale] : a[sortCol];
      const bv = sortCol === 'name' ? b.name[locale] : b[sortCol];
      if (av === null && bv === null) return 0;
      if (av === null) return 1;
      if (bv === null) return -1;
      if (typeof av === 'string' && typeof bv === 'string') return av.localeCompare(bv) * sortDir;
      return (Number(av) - Number(bv)) * sortDir;
    });
  }, [sortCol, sortDir, locale]);

  const toggleSort = (col: SortCol) => {
    if (sortCol === col) setSortDir((d) => (d === 1 ? -1 : 1));
    else {
      setSortCol(col);
      setSortDir(col === 'name' ? 1 : -1);
    }
  };

  const renderDotGrid = (lit: number, colorClass: string) => (
    <div class="grid grid-cols-10 gap-1.5 mt-3" aria-hidden="true">
      {Array.from({ length: 100 }, (_, i) => (
        <span
          key={i}
          class={`block aspect-square rounded-full ${
            i < lit ? colorClass : 'bg-wcsNavy-200 dark:bg-slate-700/80'
          }`}
        />
      ))}
    </div>
  );

  const insightsHubHref = getLocalizedRoute('insights', appLocale);

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        isSubpage
        onOpenSubmitModal={() => setSubmitOpen(true)}
        onOpenBpmModal={() => setBpmOpen(true)}
      />

      <main class="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-12">
        {/* Soft-launch banner */}
        <div class="rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/80 dark:bg-amber-950/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
          <svg class="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" />
          </svg>
          <span>
            {pickPublic(
              {
                de: 'Soft-Launch-Vorschau (noindex, noch nicht im Hub verlinkt) — bereit zum ruhigen Testen auf Mobil & Desktop.',
                en: 'Soft-launch preview (noindex, not linked in the hub yet) — ready for calm mobile & desktop review.',
                fr: 'Aperçu soft-launch (noindex, pas encore lié dans le hub) — prêt pour relecture sur mobile et bureau.',
                pl: 'Podgląd soft-launch (noindex, jeszcze bez linku w hubie) — gotowy do sprawdzenia na telefonie i komputerze.',
              },
              locale,
            )}
          </span>
        </div>

        {/* Hero & 60-second scene picker */}
        <header class="space-y-6">
          <div class="space-y-3">
            <a href={insightsHubHref} class="inline-flex items-center gap-1.5 text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline">
              <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
              {pickPublic({ de: 'Alle Daten-Insights', en: 'All Data Insights', fr: 'Toutes les analyses', pl: 'Wszystkie analizy' }, locale)}
            </a>
            <h1 class="font-heading text-3xl sm:text-5xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
              {pickPublic(
                {
                  de: 'Geht es in den USA wirklich schneller?',
                  en: 'Do You Really Move Up Faster in the US?',
                  fr: 'Progresse-t-on vraiment plus vite aux États-Unis ?',
                  pl: 'Czy w USA naprawdę awansuje się szybciej?',
                },
                locale,
              )}
            </h1>
            <p class="text-base sm:text-lg text-wcsNavy-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {pickPublic(
                {
                  de: 'Auf fast jedem europäischen Event fällt irgendwann der Satz: „In den USA wäre ich längst Intermediate.“ Wir haben 28.476 anonyme Profile und 215 echte Vorrunden (plus 160 historische) verglichen — die Antwort überrascht.',
                  en: 'At almost every European event someone says: “If I lived in the US, I’d be Intermediate by now.” We compared 28,476 anonymous profiles and 215 real prelims (plus 160 historical) — the answer isn’t what most expect.',
                  fr: 'Presque partout en Europe, on entend : « Aux États-Unis, je serais déjà Intermediate. » Nous avons comparé 28 476 profils anonymes et 215 préliminaires (plus 160 historiques).',
                  pl: 'Na niemal każdym europejskim evencie ktoś mówi: „W USA dawno bym był w Intermediate”. Porównaliśmy 28 476 anonimowych profili i 215 prawdziwych eliminacji (plus 160 historycznych).',
                },
                locale,
              )}
            </p>
          </div>

          <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm space-y-5">
            <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
              {pickPublic({ de: 'Wo tanzt du? Wähle deine Szene', en: 'Where do you dance? Pick your scene', fr: 'Où dansez-vous ? Choisissez votre scène', pl: 'Gdzie tańczysz? Wybierz swoją scenę' }, locale)}
            </p>
            <div class="flex flex-wrap gap-2">
              {SCENES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSceneId(s.id)}
                  class={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    s.id === sceneId
                      ? 'bg-wcsPink-600 text-white shadow-sm'
                      : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 hover:bg-wcsNavy-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.label[locale]}
                </button>
              ))}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-4 border border-wcsNavy-150 dark:border-slate-700/70">
                <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-400">
                  {pickPublic({ de: 'Novice → Intermediate', en: 'Novice → Intermediate', fr: 'Novice → Intermediate', pl: 'Novice → Intermediate' }, locale)}
                </p>
                <p class="mt-1 text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {activeScene.nov} {pickPublic({ de: 'Mon.', en: 'mo', fr: 'mois', pl: 'mies.' }, locale)}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                  {pickPublic({ de: `seit 2022: ~${activeScene.post22} Mon.`, en: `since 2022: ~${activeScene.post22} mo`, fr: `depuis 2022 : ~${activeScene.post22} mois`, pl: `od 2022: ~${activeScene.post22} mies.` }, locale)}
                </p>
              </div>
              <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-4 border border-wcsNavy-150 dark:border-slate-700/70">
                <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-400">
                  {pickPublic({ de: 'Finals pro Jahr', en: 'Finals per year', fr: 'Finales par an', pl: 'Finały rocznie' }, locale)}
                </p>
                <p class="mt-1 text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {fmtDec(activeScene.fpy, locale)}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                  {pickPublic({ de: 'Überall 5 Finals nötig', en: '5 finals needed overall', fr: '5 finales nécessaires partout', pl: 'Wszędzie trzeba 5 finałów' }, locale)}
                </p>
              </div>
              <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-4 border border-wcsNavy-150 dark:border-slate-700/70">
                <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-400">
                  {pickPublic({ de: 'Reiserealität (2+ Länder)', en: 'Travel reality (2+ countries)', fr: 'Voyage (2+ pays)', pl: 'Podróże (2+ kraje)' }, locale)}
                </p>
                <p class="mt-1 text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {activeScene.travel}%
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                  {activeScene.active.toLocaleString(locale === 'en' ? 'en-US' : 'de-DE')} {pickPublic({ de: 'Aktive', en: 'active', fr: 'actifs', pl: 'aktywnych' }, locale)}
                </p>
              </div>
            </div>
            <p class="text-sm text-wcsNavy-700 dark:text-slate-200 leading-relaxed">{activeScene.note[locale]}</p>
          </div>
        </header>

        {/* Beat 1: Unified 3-tab Timeline */}
        <section class="space-y-4">
          <div class="space-y-2">
            <h2 class="font-heading text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white flex items-center gap-2.5">
              <svg class="w-6 h-6 text-wcsPink-600 dark:text-wcsPink-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>
              {pickPublic({ de: 'Überall 5 Finals — warum tickt die Uhr anders?', en: '5 finals everywhere — why does the clock run differently?', fr: '5 finales partout — pourquoi l’horloge diffère ?', pl: '5 finałów wszędzie — skąd różnica w czasie?' }, locale)}
            </h2>
            <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
              {pickPublic({ de: 'Egal ob Texas, Berlin oder Singapur: Für den Sprung in Intermediate brauchst du in der Mitte genau 5 Punkte-Finals. Doch die Kalenderzeit dazwischen unterscheidet sich deutlich.', en: 'Texas, Berlin, or Singapore: the middle dancer always needs 5 scoring finals to reach Intermediate. Yet calendar time stretches across scenes.', fr: 'Texas, Berlin ou Singapour : il faut 5 finales primées pour passer Intermediate, mais la durée calendaire varie fortement.', pl: 'Teksas, Berlin czy Singapur: środkowy tancerz zawsze potrzebuje 5 finałów, ale czas w kalendarzu się różni.' }, locale)}
            </p>
          </div>

          <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm space-y-5">
            <div class="inline-flex flex-wrap gap-1 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 p-1">
              {(['nov', 'adv', 'als'] as TimelineMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTlMode(mode)}
                  class={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    tlMode === mode
                      ? 'bg-white dark:bg-wcsNavy-800 text-wcsPink-700 dark:text-wcsPink-300 shadow-sm'
                      : 'text-wcsNavy-600 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white'
                  }`}
                >
                  {mode === 'nov' && pickPublic({ de: 'Novice → Int', en: 'Novice → Int', fr: 'Novice → Int', pl: 'Novice → Int' }, locale)}
                  {mode === 'adv' && pickPublic({ de: 'Bis Advanced', en: 'To Advanced', fr: 'Vers Advanced', pl: 'Do Advanced' }, locale)}
                  {mode === 'als' && pickPublic({ de: 'Bis All-Star', en: 'To All-Star', fr: 'Vers All-Star', pl: 'Do All-Star' }, locale)}
                </button>
              ))}
            </div>

            <div class="flex flex-wrap gap-4 text-xs font-medium text-wcsNavy-600 dark:text-slate-300">
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-sky-500" />{pickPublic({ de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, locale)}</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-wcsPink-500" />{pickPublic({ de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' }, locale)}</span>
              <span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-full bg-violet-500" />{pickPublic({ de: 'Asien-Pazifik', en: 'Asia-Pacific', fr: 'Asie-Pacifique', pl: 'Azja i Pacyfik' }, locale)}</span>
            </div>

            <div class="space-y-2.5">
              {activeTl.items.map((row) => (
                <div key={row.label.en} class="space-y-1">
                  <div class="flex items-center justify-between text-xs font-semibold gap-2">
                    <span class="text-wcsNavy-800 dark:text-slate-100">{row.label[locale]}</span>
                    <span class="tabular-nums text-wcsNavy-500 dark:text-slate-400">{row.meta}</span>
                  </div>
                  <div class="h-7 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden flex items-center">
                    <div
                      class={`h-full rounded-lg ${regionBarClass(row.region)} text-white text-xs font-bold flex items-center justify-end pr-2.5 tabular-nums`}
                      style={{ width: `${Math.max(18, Math.round((row.val / activeTl.max) * 100))}%` }}
                    >
                      {row.unit[locale]}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <p class="text-sm font-medium text-wcsNavy-800 dark:text-slate-200 pt-2 border-t border-wcsNavy-150 dark:border-slate-700/70">
              {activeTl.punch[locale]}
            </p>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {pickPublic(
                {
                  de: 'Champion lassen wir im Regionen-Vergleich bewusst weg — diesen Weg gehen pro Land so wenige, dass die Zahl mehr über Einzelpersonen als über die Szene verraten würde.',
                  en: 'We intentionally leave Champion out of the regional timeline — so few dancers per country complete that path that a single value would tell more about individuals than the scene.',
                  fr: 'Nous laissons volontairement Champion hors du comparatif régional — trop peu de danseurs par pays atteignent ce niveau pour refléter la scène.',
                  pl: 'Celowo pomijamy Champion w porównaniu regionów — tak niewiele osób z każdego kraju dochodzi na ten poziom, że liczba opisywałaby jednostki, a nie scenę.',
                },
                locale,
              )}
            </p>
          </div>
        </section>

        {/* Beat 2: Calendar myth + Suitcase factor */}
        <section class="space-y-4">
          <div class="space-y-2">
            <h2 class="font-heading text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white flex items-center gap-2.5">
              <svg class="w-6 h-6 text-wcsPink-600 dark:text-wcsPink-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
              {pickPublic({ de: 'Europa hat nicht weniger Turniere als die USA', en: 'Europe does not have fewer tournaments than the US', fr: 'L’Europe n’a pas moins d’événements que les États-Unis', pl: 'Europa nie ma mniej turniejów niż USA' }, locale)}
            </h2>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 text-center shadow-sm">
              <p class="text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300">{pickPublic({ de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' }, locale)}</p>
              <p class="mt-1 text-4xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">81</p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-1">{pickPublic({ de: '5.138 Aktive über 20+ Länder', en: '5,138 active across 20+ countries', fr: '5 138 actifs dans 20+ pays', pl: '5 138 aktywnych w 20+ krajach' }, locale)}</p>
            </div>
            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 text-center shadow-sm">
              <p class="text-xs font-semibold text-sky-700 dark:text-sky-300">{pickPublic({ de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, locale)}</p>
              <p class="mt-1 text-4xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">78</p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-1">{pickPublic({ de: '5.299 Aktive · 70 Turniere in 1 Land', en: '5,299 active · 70 events in 1 country', fr: '5 299 actifs · 70 événements dans 1 pays', pl: '5 299 aktywnych · 70 eventów w 1 kraju' }, locale)}</p>
            </div>
            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 text-center shadow-sm">
              <p class="text-xs font-semibold text-violet-700 dark:text-violet-300">{pickPublic({ de: 'Asien-Pazifik', en: 'Asia-Pacific', fr: 'Asie-Pacifique', pl: 'Azja i Pacyfik' }, locale)}</p>
              <p class="mt-1 text-4xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">21</p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-1">{pickPublic({ de: '714 Aktive · Ozeane dazwischen', en: '714 active · oceans in between', fr: '714 actifs · océans entre scènes', pl: '714 aktywnych · oceany między scenami' }, locale)}</p>
            </div>
          </div>

          <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm space-y-3">
            <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
              {pickPublic({ de: 'Der Koffer-Faktor: Wer reist über Landesgrenzen?', en: 'The suitcase factor: who crosses borders for points', fr: 'Le facteur valise : qui traverse les frontières ?', pl: 'Czynnik walizki: kto przekracza granice?' }, locale)}
            </h3>
            <div class="space-y-2.5">
              {SUITCASE.map((s) => (
                <div key={s.label.en} class="space-y-1">
                  <div class="flex items-center justify-between text-xs font-semibold">
                    <span class="text-wcsNavy-800 dark:text-slate-200">{s.label[locale]}</span>
                    <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">{s.val}%</span>
                  </div>
                  <div class="h-2.5 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                    <div class={`h-full rounded-full ${s.cls}`} style={{ width: `${s.val}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Beat 3: Interactive 10x10 Dot Grid + 2022-2026 Plateau */}
        <section class="space-y-4">
          <div class="space-y-2">
            <h2 class="font-heading text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white flex items-center gap-2.5">
              <svg class="w-6 h-6 text-wcsPink-600 dark:text-wcsPink-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="14" y="14" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /></svg>
              {pickPublic({ de: 'Stell dir 100 Novice-Tänzer:innen auf der Fläche vor', en: 'Picture 100 Novice dancers on the floor', fr: 'Imaginez 100 danseurs Novice sur la piste', pl: 'Wyobraź sobie 100 tancerzy Novice na parkiecie' }, locale)}
            </h2>
            <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
              {pickPublic({ de: 'Wir haben 215 echte Turniere (2025–2026) ausgezählt — 136 in Europa über 20 Länder, 75 in Nordamerika und 4 in Asien (dazu 160 historische 2018–2024).', en: 'We counted 215 real tournaments (2025–2026) — 136 across 20 European countries, 75 in North America, and 4 in Asia (plus 160 historical 2018–2024).', fr: 'Nous avons compté 215 tournois réels (2025–2026) — 136 en Europe, 75 en Amérique du Nord et 4 en Asie.', pl: 'Policzyliśmy 215 prawdziwych turniejów (2025–2026) — 136 w Europie, 75 w Ameryce Płn. i 4 w Azji.' }, locale)}
            </p>
          </div>

          <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm space-y-5">
            <div class="flex flex-wrap gap-2">
              {([
                ['all', pickPublic({ de: `Alle ${activeDot.euN + activeDot.naN} EU/NA`, en: `All ${activeDot.euN + activeDot.naN} EU/NA`, fr: `Tous (${activeDot.euN + activeDot.naN})`, pl: `Wszystkie (${activeDot.euN + activeDot.naN})` }, locale)],
                ['small', pickPublic({ de: 'Klein (< 120)', en: 'Small (< 120)', fr: 'Petits (< 120)', pl: 'Małe (< 120)' }, locale)],
                ['medium', pickPublic({ de: 'Mittel (120–179)', en: 'Medium (120–179)', fr: 'Moyens (120–179)', pl: 'Średnie (120–179)' }, locale)],
                ['large', pickPublic({ de: 'Groß (≥ 180)', en: 'Large (≥ 180)', fr: 'Grands (≥ 180)', pl: 'Duże (≥ 180)' }, locale)],
              ] as [SizeMode, string][]).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSizeMode(key)}
                  class={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    sizeMode === key
                      ? 'bg-wcsPink-600 text-white'
                      : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 hover:bg-wcsNavy-200/80 dark:hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-4 border border-wcsNavy-150 dark:border-slate-700/70">
                <p class="text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300">{pickPublic({ de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' }, locale)}</p>
                <p class="text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white mt-0.5">{fmtDec(activeDot.euPct, locale)} {pickPublic({ de: 'von 100', en: 'of 100', fr: 'sur 100', pl: 'na 100' }, locale)}</p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">{activeDot.euN} Events · Ø {activeDot.euAvg}</p>
                {renderDotGrid(Math.round(activeDot.euPct), 'bg-wcsPink-500')}
              </div>
              <div class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 p-4 border border-wcsNavy-150 dark:border-slate-700/70">
                <p class="text-xs font-semibold text-sky-700 dark:text-sky-300">{pickPublic({ de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, locale)}</p>
                <p class="text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white mt-0.5">{fmtDec(activeDot.naPct, locale)} {pickPublic({ de: 'von 100', en: 'of 100', fr: 'sur 100', pl: 'na 100' }, locale)}</p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">{activeDot.naN} Events · Ø {activeDot.naAvg}</p>
                {renderDotGrid(Math.round(activeDot.naPct), 'bg-sky-500')}
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="rounded-xl bg-wcsNavy-50/70 dark:bg-wcsNavy-900/50 p-4 border border-wcsNavy-150 dark:border-slate-700/70 space-y-1">
                <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{pickPublic({ de: 'Und über Novice hinaus?', en: 'And beyond Novice?', fr: 'Et au-delà de Novice ?', pl: 'A powyżej Novice?' }, locale)}</h3>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  {pickPublic(
                    {
                      de: 'Ab Intermediate dreht sich das Bild um: In Europa sind die Felder kleiner — Intermediate 30 statt 26 von 100, Advanced 37 statt 31, All-Star 45 statt 37.',
                      en: 'From Intermediate up, the script flips: European fields are smaller — Intermediate 30 vs. 26 of 100, Advanced 37 vs. 31, All-Star 45 vs. 37.',
                      fr: 'Dès Intermediate, la tendance s’inverse : champs plus petits en Europe — 30 vs. 26 sur 100 en Intermediate, 37 vs. 31 en Advanced, 45 vs. 37 en All-Star.',
                      pl: 'Od Intermediate trend się odwraca: w Europie pola są mniejsze — 30 vs. 26 na 100 w Intermediate, 37 vs. 31 w Advanced, 45 vs. 37 w All-Star.',
                    },
                    locale,
                  )}
                </p>
              </div>
              <div class="rounded-xl bg-wcsNavy-50/70 dark:bg-wcsNavy-900/50 p-4 border border-wcsNavy-150 dark:border-slate-700/70 space-y-1">
                <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{pickPublic({ de: 'Wo in Europa ist es am engsten?', en: 'Where in Europe is it tightest?', fr: 'Où en Europe est-ce le plus serré ?', pl: 'Gdzie w Europie jest najciaśniej?' }, locale)}</h3>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  {pickPublic(
                    {
                      de: 'Blick auf 136 EU-Turniere: Skandinavien hat die engsten Novice-Felder (Ø 156, 17 von 100 im Finale). Zentraleuropa liegt bei 19, Süd-/Südosteuropa bei 21 und UK & Irland (Ø 110) bei 22,5.',
                      en: 'Across 136 EU events: the Nordics have the tightest Novice fields (avg 156, 17 of 100 in finals). Central Europe sits at 19, South/SE Europe at 21, and UK & Ireland (avg 110) at 22.5.',
                      fr: 'Sur 136 événements : les pays nordiques sont les plus serrés (moy. 156, 17 sur 100). Europe centrale 19, Sud/SE 21, Royaume-Uni & Irlande 22,5.',
                      pl: 'Na 136 eventach: kraje nordyckie są najciaśniejsze (śr. 156, 17 na 100). Europa Środkowa 19, Płd./Płd.-Wsch. 21, UK i Irlandia 22,5.',
                    },
                    locale,
                  )}
                </p>
              </div>
            </div>

            {/* 2022-2026 Plateau visual */}
            <div class="rounded-xl bg-wcsNavy-50/70 dark:bg-wcsNavy-900/50 p-4 border border-wcsNavy-150 dark:border-slate-700/70 space-y-3">
              <div>
                <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                  {pickPublic({ de: 'Ist es wirklich jedes Jahr schwerer geworden?', en: 'Has it really gotten harder every single year?', fr: 'Est-ce devenu plus dur chaque année ?', pl: 'Czy naprawdę z roku na rok jest trudniej?' }, locale)}
                </h3>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  {pickPublic(
                    {
                      de: 'Über 351 Turniere zeigen sich zwei Phasen: Von 2022 bis 2025 wuchsen die Novice-Felder deutlich (Ø 104 → 138 Starter, Finale 27 → 19 von 100). 2026 blieb es erstmals stabil.',
                      en: 'Across 351 tournaments, two phases stand out: from 2022 to 2025 Novice fields grew sharply (avg 104 → 138 starters, finals 27 → 19 of 100). In 2026, growth finally leveled off.',
                      fr: 'Sur 351 tournois, deux phases apparaissent : hausse nette de 2022 à 2025 (moy. 104 → 138), puis stabilisation en 2026.',
                      pl: 'Na 351 turniejach widać dwie fazy: wyraźny wzrost w latach 2022–2025 (śr. 104 → 138), a w 2026 stabilizacja.',
                    },
                    locale,
                  )}
                </p>
              </div>
              <div class="grid grid-cols-5 gap-2 sm:gap-3 items-end pt-2">
                {plateau.map((d) => (
                  <div key={d.yr} class="flex flex-col items-center gap-1 text-center">
                    <span class="text-xs font-bold tabular-nums text-wcsNavy-800 dark:text-slate-100">Ø {d.avg}</span>
                    <div class="w-full max-w-16 h-20 flex items-end justify-center">
                      <div
                        class={`w-full rounded-t-lg rounded-b-sm ${d.isPlateau ? 'bg-wcsPink-600' : 'bg-wcsPink-400/75 dark:bg-wcsPink-500/60'}`}
                        style={{ height: `${Math.round((d.avg / 148) * 100)}%` }}
                      />
                    </div>
                    <span class="text-xs font-bold text-wcsNavy-900 dark:text-white">{d.yr}</span>
                    <span class="text-[11px] tabular-nums text-wcsNavy-500 dark:text-slate-400">{fmtDec(d.pct, locale)}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Beat 4: 3 myths vs 3 truths */}
        <section class="space-y-4">
          <h2 class="font-heading text-2xl sm:text-3xl font-extrabold text-wcsNavy-900 dark:text-white">
            {pickPublic({ de: '3 Mythen, die platzen — und 3 Dinge, die wirklich zählen', en: '3 myths that break — and 3 things that actually matter', fr: '3 mythes qui tombent — et 3 vrais facteurs', pl: '3 obalone mity — i 3 rzeczy, które naprawdę działają' }, locale)}
          </h2>
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 space-y-3 shadow-sm">
              <h3 class="text-sm font-bold text-rose-700 dark:text-rose-300">{pickPublic({ de: '3 Mythen, die nicht stimmen', en: '3 myths that don’t hold up', fr: '3 mythes qui ne tiennent pas', pl: '3 mity, które nie działają' }, locale)}</h3>
              <ul class="space-y-2.5 text-sm text-wcsNavy-700 dark:text-slate-200">
                <li><strong>{pickPublic({ de: '„In Europa ist das Finale viel schwerer“', en: '“Finals are way harder in Europe”', fr: '« La finale est bien plus dure en Europe »', pl: '„W Europie finał jest dużo trudniejszy”' }, locale)}</strong> — {pickPublic({ de: '215 Turniere zeigen Gleichstand in Novice (19,2 vs. 19,5 %), ab Intermediate ist Europa sogar offener.', en: 'Across 215 events Novice is virtually tied (19.2 vs. 19.5%), and from Intermediate up Europe is even more open.', fr: 'Sur 215 tournois, égalité en Novice (19,2 vs. 19,5 %).', pl: 'Na 215 turniejach remis w Novice (19,2 vs. 19,5%).' }, locale)}</li>
                <li><strong>{pickPublic({ de: '„Im US Midwest reist niemand“', en: '“Nobody travels in the US Midwest”', fr: '« Personne ne voyage dans le Midwest »', pl: '„W Midwest nikt nie podróżuje”' }, locale)}</strong> — {pickPublic({ de: 'Genau umgekehrt: 28 % verlassen ihre Region (US West nur 11 %).', en: 'The exact opposite: 28% leave their region (US West is just 11%).', fr: 'Tout l’inverse : 28 % quittent leur région (Ouest : 11 %).', pl: 'Odwrotnie: 28% wyjeżdża z regionu (Zachód tylko 11%).' }, locale)}</li>
                <li><strong>{pickPublic({ de: '„Riesige Events bringen schneller weiter“', en: '“Mega-events move you up faster”', fr: '« Les méga-événements font monter plus vite »', pl: '„Wielkie festiwale dają szybszy awans”' }, locale)}</strong> — {pickPublic({ de: 'Kleinere Turniere haben rund die doppelte Novice-Finalquote (~26 vs. ~13 von 100).', en: 'Smaller events offer roughly double the Novice final odds (~26 vs. ~13 of 100).', fr: 'Les petits événements offrent environ le double de chances (~26 vs. ~13 sur 100).', pl: 'Mniejsze eventy dają ok. 2× wyższą szansę na finał (~26 vs. ~13 na 100).' }, locale)}</li>
              </ul>
            </div>
            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 space-y-3 shadow-sm">
              <h3 class="text-sm font-bold text-emerald-700 dark:text-emerald-300">{pickPublic({ de: '3 Dinge, die wirklich zählen', en: '3 things that actually matter', fr: '3 facteurs qui comptent vraiment', pl: '3 rzeczy, które naprawdę mają znaczenie' }, locale)}</h3>
              <ul class="space-y-2.5 text-sm text-wcsNavy-700 dark:text-slate-200">
                <li><strong>{pickPublic({ de: 'Wie oft du im Jahr antrittst', en: 'How often you compete per year', fr: 'Votre fréquence annuelle', pl: 'Jak często startujesz w roku' }, locale)}</strong> — {pickPublic({ de: 'US South (4,4 Finals/J. → 14 Mon.) bis APAC (2,6 → 22 Mon.).', en: 'From US South (4.4 finals/yr → 14 mo) down to APAC (2.6 → 22 mo).', fr: 'Du Sud USA (4,4/an → 14 mois) à l’APAC (2,6 → 22 mois).', pl: 'Od Południa USA (4,4/rok → 14 mies.) po APAC (2,6 → 22 mies.).' }, locale)}</li>
                <li><strong>{pickPublic({ de: 'Wie nah deine Wochenenden liegen', en: 'How close your weekends are', fr: 'La proximité des événements', pl: 'Jak blisko masz kolejne weekendy' }, locale)}</strong> — {pickPublic({ de: 'Zentraleuropa hält locker US-Tempo; Inseln und Randlagen kosten extra Zeit.', en: 'Central Europe matches US pace; islands and edges add calendar time.', fr: 'L’Europe centrale égale les États-Unis ; les îles demandent plus de temps.', pl: 'Europa Środkowa dotrzymuje kroku USA; wyspy i peryferia wydłużają czas.' }, locale)}</li>
                <li><strong>{pickPublic({ de: 'Rhythmus schlägt Einzel-Mega-Event', en: 'Rhythm beats one-off mega-events', fr: 'La régularité bat un seul méga-événement', pl: 'Regularność wygrywa z jednym gigantem' }, locale)}</strong> — {pickPublic({ de: '4–5 erreichbare Events pro Jahr schlagen ein einzelnes riesiges Festival.', en: '4–5 reachable weekends a year outperform saving everything for one giant festival.', fr: '4–5 week-ends accessibles par an battent un seul grand festival.', pl: '4–5 osiągalnych weekendów rocznie wygrywa z jednym wielkim festiwalem.' }, locale)}</li>
              </ul>
            </div>
          </div>
        </section>

        {/* Collapsible 15-country table */}
        <details class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 shadow-sm">
          <summary class="text-sm font-bold text-wcsNavy-900 dark:text-white cursor-pointer select-none">
            {pickPublic({ de: 'Alle 15 Länder im direkten Vergleich (sortierbar)', en: 'All 15 countries side by side (sortable)', fr: 'Les 15 pays côte à côte (triable)', pl: 'Wszystkie 15 krajów obok siebie (sortowalne)' }, locale)}
          </summary>
          <div class="overflow-x-auto mt-4">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-600 dark:text-slate-300">
                  {([
                    ['name', pickPublic({ de: 'Land', en: 'Country', fr: 'Pays', pl: 'Kraj' }, locale)],
                    ['active', pickPublic({ de: 'Aktive', en: 'Active', fr: 'Actifs', pl: 'Aktywni' }, locale)],
                    ['nov', pickPublic({ de: 'Nov → Int (Mon.)', en: 'Nov → Int (mo)', fr: 'Nov → Int (mois)', pl: 'Nov → Int (mies.)' }, locale)],
                    ['post22', pickPublic({ de: 'Seit 2022', en: 'Since 2022', fr: 'Depuis 2022', pl: 'Od 2022' }, locale)],
                    ['als', pickPublic({ de: 'All-Star (Mon.)', en: 'All-Star (mo)', fr: 'All-Star (mois)', pl: 'All-Star (mies.)' }, locale)],
                    ['travel', pickPublic({ de: '2+ Länder', en: '2+ countries', fr: '2+ pays', pl: '2+ kraje' }, locale)],
                  ] as [SortCol, string][]).map(([col, lbl]) => (
                    <th key={col} class="py-2 pr-3 font-semibold whitespace-nowrap">
                      <button type="button" onClick={() => toggleSort(col)} class="hover:text-wcsPink-600 dark:hover:text-wcsPink-300 cursor-pointer">
                        {lbl} {sortCol === col ? (sortDir === 1 ? '↑' : '↓') : '↕'}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedCountries.map((c) => (
                  <tr key={c.cc} class="border-b border-wcsNavy-100 dark:border-slate-700/50 tabular-nums">
                    <td class="py-2 pr-3 font-semibold text-wcsNavy-900 dark:text-white">{c.name[locale]}</td>
                    <td class="py-2 pr-3">{c.active.toLocaleString(locale === 'en' ? 'en-US' : 'de-DE')}</td>
                    <td class="py-2 pr-3">{c.nov}</td>
                    <td class="py-2 pr-3">{c.post22 ?? '—'}</td>
                    <td class="py-2 pr-3">{c.als !== null ? fmtDec(c.als, locale) : '—'}</td>
                    <td class="py-2 pr-3">{c.travel}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        {/* Collapsible methodology */}
        <details class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-slate-700/80 p-5 shadow-sm">
          <summary class="text-sm font-bold text-wcsNavy-900 dark:text-white cursor-pointer select-none">
            {pickPublic({ de: 'Für Zahlen-Fans: Datenquellen, Methode & Grenzen', en: 'For numbers fans: sources, method & honest limits', fr: 'Sources, méthode et limites', pl: 'Źródła, metoda i granice danych' }, locale)}
          </summary>
          <ul class="mt-3 space-y-2 text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed list-disc pl-5">
            <li>{pickPublic({ de: 'WSDC-Hauptdatensatz: 28.476 anonymisierte Profile (11.353 aktiv), 202.931 Punkte-Finals, 367 Events — ohne Namen gespeichert. Mediane erst ab n ≥ 10 (Champion-Vorrunden: 14 EU · 19 NA).', en: 'WSDC core dataset: 28,476 anonymized profiles (11,353 active), 202,931 scoring finals, 367 events — zero names stored. Medians require n ≥ 10 (Champion prelims: 14 EU · 19 NA).', fr: 'Base WSDC : 28 476 profils anonymes, 202 931 finales, 367 événements. Médianes à partir de n ≥ 10.', pl: 'Baza WSDC: 28 476 anonimowych profili, 202 931 finałów, 367 eventów. Mediany od n ≥ 10.' }, locale)}</li>
            <li>{pickPublic({ de: 'Vorrunden-Auswertung: 100 % aller 317 WSDC-Events auf scoring.dance (2018–2026) plus 92 gültige US-Turniere aus eepro.com (2019–2026) — 375 gültige Turniere insgesamt (215 in 2025–2026, 160 in 2018–2024). Ausschließlich aggregierte Zählwerte ohne Namen.', en: 'Prelim dataset: 100% of all 317 WSDC events on scoring.dance (2018–2026) plus 92 valid US events from eepro.com (2019–2026) — 375 valid events total (215 in 2025–2026, 160 in 2018–2024). Aggregate counts only, zero names.', fr: 'Préliminaires : 375 tournois valides (scoring.dance & eepro.com), uniquement des agrégats anonymes.', pl: 'Eliminacje: 375 ważnych turniejów (scoring.dance i eepro.com), wyłącznie anonimowe agregaty.' }, locale)}</li>
            <li>{pickPublic({ de: 'Ehrlich offen gelassen: Einkommen, Reisekosten und Urlaubstage stehen nicht in den Daten — wir spekulieren hier bewusst nicht. Punktelose Vorrunden über mehrere Jahre pro Person fehlen im Register.', en: 'Honestly left open: income, ticket costs, and vacation days are not in the data. Individual multi-year 0-point prelims are not tracked in the registry.', fr: 'Non mesuré : revenus, coûts de voyage et jours de congé ne figurent pas dans les données.', pl: 'Poza danymi: dochody, koszty podróży i urlopy nie są w rejestrze.' }, locale)}</li>
          </ul>
        </details>
      </main>

      <Footer />
      {submitOpen && <SubmitEventModal open={submitOpen} onClose={() => setSubmitOpen(false)} />}
      {bpmOpen && <BpmModal open={bpmOpen} onClose={() => setBpmOpen(false)} />}
    </div>
  );
}
