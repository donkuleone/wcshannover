import { useEffect, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { TeaserVideoModal } from '../components/TeaserVideoModal.tsx';
import type { TeaserVideoConfig } from '../brands/types.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { INSIGHTS_CHART_ICON_PATH } from '../lib/brandIcons.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic } from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import {
  computeWsdcProgressionInsights,
  formatDurationYears,
  formatInteger,
  type WsdcProgressionInsights,
} from '../lib/wsdcInsights.ts';
import type { WsdcHistoryPayload } from '../lib/wsdcPoints.ts';

const WSDC_STORY_VIDEO: TeaserVideoConfig = {
  src: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.mp4',
  poster: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en-poster.webp',
  durationLabelDe: '2:38 Min',
  durationLabelEn: '2:38 min',
  durationStamp: '2:38',
  badgeDe: 'Data Story #1',
  badgeEn: 'Data Story #1',
  titleDe: 'Wie lange brauchen WCS-Pros bis All-Star?',
  titleEn: 'How Long Does It Take WCS Pros to Reach All-Star?',
  trackLabel: 'wsdc-progression-v1',
  variants: {
    en: { src: '', poster: '', durationStamp: '2:38', youtubeId: 'Uyj1_KLIoWI', subtitles: {} },
    de: { src: '', poster: '', durationStamp: '2:38', youtubeId: 'Uyj1_KLIoWI', subtitles: {} },
  },
};

const NOVICE_STORY_VIDEO: TeaserVideoConfig = {
  src: '',
  poster: '',
  durationLabelDe: '4:34 Min',
  durationLabelEn: '4:34 min',
  durationStamp: '4:34',
  badgeDe: 'Data Story #2',
  badgeEn: 'Data Story #2',
  titleDe: '„Novice Hell“ im Check: Was die Daten zeigen',
  titleEn: 'Is “Novice Hell” Real? What the WCS Data Shows',
  trackLabel: 'novice-division-v1',
  variants: {
    en: { src: '', poster: '', durationStamp: '4:34', youtubeId: '29SVQn-B0A4', subtitles: {} },
    de: { src: '', poster: '', durationStamp: '4:34', youtubeId: '29SVQn-B0A4', subtitles: {} },
  },
};

function useWsdcInsights(): WsdcProgressionInsights | null {
  const [insights, setInsights] = useState<WsdcProgressionInsights | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/data/pro-wsdc-history.json')
      .then((res) => (res.ok ? (res.json() as Promise<WsdcHistoryPayload>) : null))
      .then((payload) => {
        if (!active || !payload) return;
        setInsights(computeWsdcProgressionInsights(payload));
      })
      .catch(() => {
        // Keep page readable even if static JSON fails to load
      });
    return () => {
      active = false;
    };
  }, []);

  return insights;
}

const MINI_BARS = [
  { label: 'INT', pctLeft: 6, pctWidth: 7, medianPct: 8.5, fillClass: 'fill-indigo-500/35 dark:fill-indigo-400/35', dotClass: 'fill-indigo-600 dark:fill-indigo-400' },
  { label: 'ADV', pctLeft: 14, pctWidth: 18, medianPct: 19.5, fillClass: 'fill-sky-500/35 dark:fill-sky-400/35', dotClass: 'fill-sky-600 dark:fill-sky-400' },
  { label: 'ALS', pctLeft: 26, pctWidth: 23, medianPct: 37, fillClass: 'fill-teal-500/35 dark:fill-teal-400/35', dotClass: 'fill-teal-600 dark:fill-teal-400' },
  { label: 'CHMP', pctLeft: 42, pctWidth: 44, medianPct: 60, fillClass: 'fill-amber-500/35 dark:fill-amber-400/35', dotClass: 'fill-amber-600 dark:fill-amber-400' },
] as const;

export function InsightsHubPage() {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [videoModal, setVideoModal] = useState<TeaserVideoConfig | null>(null);
  const insights = useWsdcInsights();

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const homeHref = getLocalizedRoute('home', locale);
  const storyHref = getLocalizedRoute('wsdcProgression', locale);
  const noviceHref = getLocalizedRoute('noviceDivision', locale);
  const prosHref = getLocalizedRoute('pros', locale);
  const wsdcHref = getLocalizedRoute('wsdc', locale);
  const worldMapHref = getLocalizedRoute('worldMap', locale);

  const adv = insights?.milestones.find((m) => m.target === 'ADV');
  const als = insights?.milestones.find((m) => m.target === 'ALS');
  const chmp = insights?.milestones.find((m) => m.target === 'CHMP');

  const prosLabel = insights ? formatInteger(insights.totalPros, pubLocale) : '217+';
  const advLabel = adv ? formatDurationYears(adv.medianMonths, pubLocale) : pickPublic({ de: '2,3 J.', en: '2.3 yrs', fr: '2,3 ans', pl: '2,3 lat' }, pubLocale);
  const alsLabel = als ? formatDurationYears(als.medianMonths, pubLocale) : pickPublic({ de: '4,4 J.', en: '4.4 yrs', fr: '4,4 ans', pl: '4,4 lat' }, pubLocale);
  const finalsLabel = als ? String(als.medianFinalsBefore) : '22';
  const chmpLabel = chmp ? formatDurationYears(chmp.medianMonths, pubLocale) : pickPublic({ de: '7,3 J.', en: '7.3 yrs', fr: '7,3 ans', pl: '7,3 lat' }, pubLocale);

  const upcomingStories = [
    {
      kicker: pickPublic({ de: 'Geplant · Weltkarte', en: 'Planned · World Map', fr: 'À venir · Carte mondiale', pl: 'Wkrótce · Mapa świata' }, pubLocale),
      title: pickPublic({ de: 'Globale WCS-Saison & Peak-Monate', en: 'Global Seasons & Peak Months', fr: 'Saisons mondiales & pics de festivals', pl: 'Globalne sezony i szczytowe miesiące' }, pubLocale),
      desc: pickPublic({
        de: 'Wann und wo bündeln sich WSDC-Festivals und Pro-Workshops über das Kalenderjahr in Europa, Nordamerika und Asien?',
        en: 'When and where do WSDC festivals and Pro workshops cluster across the calendar year in Europe, North America, and Asia?',
        fr: 'Quand et où se concentrent les festivals WSDC et les stages Pro tout au long de l’année en Europe, en Amérique du Nord et en Asie ?',
        pl: 'Kiedy i gdzie festiwale WSDC i warsztaty Pro skupiają się w ciągu roku w Europie, Ameryce Północnej i Azji?',
      }, pubLocale),
      iconPath: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3.6 9h16.8M3.6 15h16.8M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18',
    },
    {
      kicker: pickPublic({ de: 'Geplant · Rollen', en: 'Planned · Roles', fr: 'À venir · Rôles', pl: 'Wkrótce · Role' }, pubLocale),
      title: pickPublic({ de: 'Dual-Role-Pros im West Coast Swing', en: 'Dual-Role Pros in West Coast Swing', fr: 'Pros en double rôle dans le WCS', pl: 'Prosi w podwójnej roli w WCS' }, pubLocale),
      desc: pickPublic({
        de: 'Wie weit klettern internationale Pros in ihrer Nebenrolle — und wie sieht ihr Tempo im Vergleich zur Hauptrolle aus?',
        en: 'How far do international touring Pros climb in their secondary role — and how does that pace compare with their primary role?',
        fr: 'Jusqu’où montent les Pros internationaux dans leur rôle secondaire — et à quel rythme par rapport à leur rôle principal ?',
        pl: 'Jak daleko zachodzą międzynarodowi Prosi w drugiej roli — i jak to tempo wypada na tle roli głównej?',
      }, pubLocale),
      iconPath: 'M17 20h5v-2a3 3 0 0 0-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 0 1 5.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 0 1 9.288 0M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    },
    {
      kicker: pickPublic({ de: 'Geplant · Lokale Szene', en: 'Planned · Local Floors', fr: 'À venir · Scènes locales', pl: 'Wkrótce · Lokalne parkiety' }, pubLocale),
      title: pickPublic({ de: 'Über WSDC hinaus: Lokale Floors & Socials', en: 'Beyond WSDC: Local Floors & Socials', fr: 'Au-delà du WSDC : soirées locales', pl: 'Poza WSDC: lokalne parkiety i sociale' }, pubLocale),
      desc: pickPublic({
        de: 'Ein ruhiger Blick auf die tragende Basis der Szene: wöchentliche Kurse, offene Socials und Community-Wochenenden neben den großen Festivals.',
        en: 'A calm look at the backbone of the dance: weekly classes, open socials, and community weekenders alongside major festivals.',
        fr: 'Un regard posé sur le cœur de la danse : cours hebdomadaires, soirées ouvertes et week-ends associatifs aux côtés des grands festivals.',
        pl: 'Spokojne spojrzenie na fundament sceny: cotygodniowe zajęcia, otwarte sociale i lokalne weekendy obok dużych festiwali.',
      }, pubLocale),
      iconPath: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z',
    },
  ];

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isSubpage
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
      />

      <main class="flex-1">
        {/* Hero */}
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-28 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/20 dark:bg-wcsPink-500/15 blur-3xl"
          />
          <div class="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 space-y-4">
            <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <a
                href={homeHref}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {pickPublic({ de: 'Startseite', en: 'Home', fr: 'Accueil', pl: 'Strona główna' }, pubLocale)}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                {pickPublic({ de: 'Daten-Insights', en: 'Insights', fr: 'Insights', pl: 'Analizy' }, pubLocale)}
              </span>
            </nav>

            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300 border border-wcsPink-200/80 dark:border-wcsPink-800/70">
              <svg
                class="w-3.5 h-3.5 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d={INSIGHTS_CHART_ICON_PATH} />
              </svg>
              <span>
                {pickPublic(
                  {
                    de: 'Sugar Push Data Stories',
                    en: 'Sugar Push Data Stories',
                    fr: 'Sugar Push Data Stories',
                    pl: 'Sugar Push Data Stories',
                  },
                  pubLocale,
                )}
              </span>
            </div>

            <div class="space-y-2.5 max-w-3xl">
              <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                {pickPublic(
                  {
                    de: 'WCS Daten-Insights & Community-Analysen',
                    en: 'WCS Data Insights & Community Stories',
                    fr: 'Insights & Analyses West Coast Swing',
                    pl: 'Analizy i dane West Coast Swing',
                  },
                  pubLocale,
                )}
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                {pickPublic(
                  {
                    de: 'Ruhige, ehrliche Geschichten aus den Daten, die wir rund um West Coast Swing sammeln – transparent aufbereitet, ohne Hype und ohne Werbedruck.',
                    en: 'Quiet, honest stories from the data we collect across the West Coast Swing community — transparent methodology, zero hype, no sales pitch.',
                    fr: 'Des histoires calmes et honnêtes tirées des données que nous rassemblons sur la communauté West Coast Swing — méthodologie transparente, sans sensationnalisme.',
                    pl: 'Spokojne, uczciwe historie oparte na danych ze społeczności West Coast Swing — przejrzysta metodologia, bez przesady i bez reklamowego tonu.',
                  },
                  pubLocale,
                )}
              </p>
            </div>
          </div>
        </section>

        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-12">
          {/* Featured Data Story #1 */}
          <section aria-labelledby="featured-story-heading">
            <a
              href={storyHref}
              onClick={() => trackUmamiEvent('Insights-Link', { quelle: 'Hub-Featured', ziel: 'wsdc-progression' })}
              class="group block rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm hover:border-wcsPink-500/60 dark:hover:border-wcsPink-400/60 hover:shadow-md transition-all p-6 sm:p-8"
            >
              <div class="grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
                <div class="lg:col-span-7 space-y-4">
                  <div class="flex flex-wrap items-center gap-2 text-xs font-bold">
                    <span class="px-2.5 py-1 rounded-full bg-teal-500/15 text-teal-800 dark:text-teal-300">
                      Data Story #1
                    </span>
                    <span class="text-wcsNavy-500 dark:text-slate-400">
                      WSDC Points Registry · Static-First
                    </span>
                  </div>

                  <h2
                    id="featured-story-heading"
                    class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors leading-snug"
                  >
                    {pickPublic(
                      {
                        de: 'Wie lange brauchen WCS-Pros bis All-Star?',
                        en: 'How Long Does It Take WCS Pros to Reach All-Star?',
                        fr: 'Combien de temps faut-il aux Pros WCS pour devenir All-Star ?',
                        pl: 'Ile zajmuje Prosom WCS droga do All-Star?',
                      },
                      pubLocale,
                    )}
                  </h2>

                  <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {pickPublic(
                      {
                        de: `Vom ersten WSDC-Punkt über Advanced bis All-Star und Champion (${chmpLabel} im Median): mit Stufe-zu-Stufe-Dauer, dem Corona-Knick 2020–2021, der Regeländerung 2023 (45 → 60 Punkte) und ehrlicher Einordnung des Survivorship Bias.`,
                        en: `From first WSDC point through Advanced to All-Star and Champion (${chmpLabel} median): with step-by-step division durations, the 2020–2021 pandemic dip, the 2023 rule change (45 → 60 points), and an honest look at survivorship bias.`,
                        fr: `Du premier point WSDC jusqu’à All-Star et Champion (${chmpLabel} en médiane) : paliers par division, creux pandémique 2020–2021, règle 2023 (45 → 60 points) et biais de sélection assumé.`,
                        pl: `Od pierwszego punktu WSDC po All-Star i Champion (mediana ${chmpLabel}): przejścia między poziomami, dołek 2020–2021, zmiana zasad 2023 (45 → 60 pkt) i uczciwy kontekst metodologiczny.`,
                      },
                      pubLocale,
                    )}
                  </p>

                  <div class="flex flex-wrap gap-2 text-xs font-bold tabular-nums">
                    <span class="px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/80 text-wcsNavy-800 dark:text-slate-200">
                      {prosLabel} Pros
                    </span>
                    <span class="px-3 py-1.5 rounded-xl bg-sky-500/15 text-sky-800 dark:text-sky-300">
                      {advLabel} → ADV
                    </span>
                    <span class="px-3 py-1.5 rounded-xl bg-teal-500/15 text-teal-800 dark:text-teal-300">
                      {alsLabel} → ALS
                    </span>
                    <span class="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300">
                      {finalsLabel} {pickPublic({ de: 'Finals', en: 'finals', fr: 'finales', pl: 'finałów' }, pubLocale)}
                    </span>
                  </div>

                  <div class="pt-1 flex flex-wrap items-center gap-4">
                    <div class="inline-flex items-center gap-1.5 text-sm font-bold text-wcsPink-600 dark:text-wcsPink-400">
                      <span>
                        {pickPublic(
                          {
                            de: 'Daten-Story lesen',
                            en: 'Explore the Data Story',
                            fr: 'Découvrir l’analyse',
                            pl: 'Zobacz całą analizę',
                          },
                          pubLocale,
                        )}
                      </span>
                      <span class="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        trackUmamiEvent('Insights-Link', { quelle: 'Hub-Video', ziel: 'wsdc-progression' });
                        setVideoModal(WSDC_STORY_VIDEO);
                      }}
                      class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border border-wcsPink-200 dark:border-wcsPink-800 bg-wcsPink-50/80 dark:bg-wcsPink-950/40 text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-100 dark:hover:bg-wcsPink-900/50 transition cursor-pointer"
                    >
                      <span aria-hidden="true">▶</span>
                      <span>Video (2:38)</span>
                    </button>
                  </div>
                </div>

                {/* Calm miniature range-bar preview */}
                <div class="lg:col-span-5 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-5 space-y-3">
                  <div class="flex items-center justify-between text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                    <span>
                      {pickPublic(
                        { de: 'Typische Spanne (IQR)', en: 'Typical range (IQR)', fr: 'Plage typique (IQR)', pl: 'Typowy zakres (IQR)' },
                        pubLocale,
                      )}
                    </span>
                    <span>0 – 12 {pickPublic({ de: 'J.', en: 'yrs', fr: 'ans', pl: 'lat' }, pubLocale)}</span>
                  </div>
                  <svg viewBox="0 0 320 132" class="w-full h-auto" role="img" aria-label={pickPublic({ de: 'Vorschau WSDC-Aufstiegsspannen', en: 'Preview of WSDC progression ranges', fr: 'Aperçu des paliers WSDC', pl: 'Podgląd zakresów awansu WSDC' }, pubLocale)}>
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                      <line
                        key={t}
                        x1={48 + t * 256}
                        y1={6}
                        x2={48 + t * 256}
                        y2={120}
                        class="stroke-wcsNavy-200 dark:stroke-slate-700"
                        stroke-width="1"
                        stroke-dasharray="3 3"
                      />
                    ))}
                    {MINI_BARS.map((bar, idx) => {
                      const y = 20 + idx * 30;
                      const x = 48 + (bar.pctLeft / 100) * 256;
                      const w = (bar.pctWidth / 100) * 256;
                      const mx = 48 + (bar.medianPct / 100) * 256;
                      return (
                        <g key={bar.label}>
                          <text
                            x="0"
                            y={y + 4}
                            class="fill-wcsNavy-600 dark:fill-slate-400 text-[11px] font-bold"
                          >
                            {bar.label}
                          </text>
                          <rect x={x} y={y - 7} width={w} height={14} rx={7} class={bar.fillClass} />
                          <circle cx={mx} cy={y} r={5.5} class={bar.dotClass} />
                        </g>
                      );
                    })}
                  </svg>
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic(
                      {
                        de: 'Punkt = Median · Balken = mittlere 50 % (Pro-Kohorte)',
                        en: 'Dot = median · Bar = middle 50% (Pro cohort)',
                        fr: 'Point = médiane · Barre = 50 % centraux (cohorte Pro)',
                        pl: 'Kropka = mediana · Pasek = środkowe 50% (kohorta Pro)',
                      },
                      pubLocale,
                    )}
                  </p>
                </div>
              </div>
            </a>
          </section>

          {/* Featured Data Story #2: Novice Hell */}
          <section aria-labelledby="featured-novice-heading">
            <a
              href={noviceHref}
              onClick={() => trackUmamiEvent('Insights-Link', { quelle: 'Hub-Featured', ziel: 'novice-division' })}
              class="group block rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm hover:border-wcsPink-500/60 dark:hover:border-wcsPink-400/60 hover:shadow-md transition-all p-6 sm:p-8"
            >
              <div class="space-y-4">
                <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
                  <span class="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                    Data Story #2 · {pickPublic({ de: 'Neu', en: 'New', fr: 'Nouveau', pl: 'Nowość' }, pubLocale)}
                  </span>
                  <span class="text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic(
                      {
                        de: 'Gesamte WSDC-Registry · 28.476 Tänzer:innen',
                        en: 'Full WSDC Registry · 28,476 dancers',
                        fr: 'Registre WSDC complet · 28 476 danseurs',
                        pl: 'Pełny rejestr WSDC · 28 476 tancerzy',
                      },
                      pubLocale,
                    )}
                  </span>
                </div>

                <h2
                  id="featured-novice-heading"
                  class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors leading-snug"
                >
                  {pickPublic(
                    {
                      de: 'Novice Hell: Wie lange dauert Novice wirklich?',
                      en: 'Novice Hell: How Long Does Novice Really Take?',
                      fr: 'Novice Hell : combien de temps dure vraiment Novice ?',
                      pl: 'Novice Hell: ile naprawdę trwa droga przez Novice?',
                    },
                    pubLocale,
                  )}
                </h2>

                <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed max-w-3xl">
                  {pickPublic(
                    {
                      de: '64,2 % aller registrierten Tänzer:innen stehen in Novice. Im Median dauert der Sprung nach Intermediate 16 Monate und 5 Punkte-Finals — auf den Monat gleich für Leader und Follower. Inklusive reifer Kohorte 2015–2019 und Frequenz-Effekt.',
                      en: '64.2% of registered dancers sit in Novice. Moving up to Intermediate takes a median of 16 months and 5 scoring finals — identical for Leaders and Followers. Includes the 2015–2019 class and frequency effect.',
                      fr: '64,2 % des danseurs inscrits sont en Novice. Le passage vers Intermediate prend 16 mois et 5 finales primées en médiane — identique pour Leaders et Followers.',
                      pl: '64,2% zarejestrowanych tancerzy jest w Novice. Awans do Intermediate zajmuje średnio 16 miesięcy i 5 punktowanych finałów — tyle samo dla Leaderów i Followerów.',
                    },
                    pubLocale,
                  )}
                </p>

                <div class="flex flex-wrap gap-2 text-xs font-semibold tabular-nums">
                  <span class="px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                    64.2% Novice
                  </span>
                  <span class="px-3 py-1.5 rounded-xl bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300">
                    {pickPublic({ de: '16 Mon. Median', en: '16 mo median', fr: '16 mois méd.', pl: '16 mies. med.' }, pubLocale)}
                  </span>
                  <span class="px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900/80 text-wcsNavy-800 dark:text-slate-200">
                    Leader 16 = Follower 16
                  </span>
                  <span class="px-3 py-1.5 rounded-xl bg-amber-500/15 text-amber-800 dark:text-amber-300">
                    {pickPublic({ de: '5 Punkte-Finals', en: '5 scoring finals', fr: '5 finales primées', pl: '5 finałów' }, pubLocale)}
                  </span>
                </div>
                <div class="pt-1 flex flex-wrap items-center gap-4">
                  <div class="inline-flex items-center gap-1.5 text-sm font-bold text-wcsPink-600 dark:text-wcsPink-400">
                    <span>
                      {pickPublic(
                        {
                          de: 'Daten-Story lesen',
                          en: 'Explore the Data Story',
                          fr: 'Découvrir l’analyse',
                          pl: 'Zobacz całą analizę',
                        },
                        pubLocale,
                      )}
                    </span>
                    <span class="transition-transform group-hover:translate-x-1" aria-hidden="true">→</span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      trackUmamiEvent('Insights-Link', { quelle: 'Hub-Video', ziel: 'novice-division' });
                      setVideoModal(NOVICE_STORY_VIDEO);
                    }}
                    class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border border-wcsPink-200 dark:border-wcsPink-800 bg-wcsPink-50/80 dark:bg-wcsPink-950/40 text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-100 dark:hover:bg-wcsPink-900/50 transition cursor-pointer"
                  >
                    <span aria-hidden="true">▶</span>
                    <span>Video (4:34)</span>
                  </button>
                </div>
              </div>
            </a>
          </section>

          {/* Upcoming Data Stories */}
          <section id="upcoming-stories" class="space-y-4">
            <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Geplante weitere Daten-Stories',
                    en: 'Upcoming Data Stories',
                    fr: 'Prochaines histoires de données',
                    pl: 'Kolejne historie z danych',
                  },
                  pubLocale,
                )}
              </h2>

            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
              {upcomingStories.map((story) => (
                <article
                  key={story.title}
                  class="rounded-2xl bg-white/80 dark:bg-wcsNavy-800/60 border border-wcsNavy-200 dark:border-slate-700/70 p-5 space-y-2.5"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {story.kicker}
                    </span>
                    <svg
                      class="w-4 h-4 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d={story.iconPath} />
                    </svg>
                  </div>
                  <h3 class="text-base font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                    {story.title}
                  </h3>
                  <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {story.desc}
                  </p>
                </article>
              ))}
            </div>
          </section>

          {/* Explore Further */}
          <section class="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[
              {
                href: prosHref,
                label: pickPublic({ de: 'Pro- & Trainer-Radar', en: 'Pro & Teacher Radar', fr: 'Radar Pros & Enseignants', pl: 'Radar Pro i instruktorów' }, pubLocale),
                sub: pickPublic({ de: 'Profile, WSDC-Punkte & Verläufe', en: 'Profiles, WSDC points & curves', fr: 'Profils, points WSDC & courbes', pl: 'Profile, punkty WSDC i wykresy' }, pubLocale),
              },
              {
                href: wsdcHref,
                label: pickPublic({ de: 'WSDC-Festivals', en: 'WSDC Festivals', fr: 'Festivals WSDC', pl: 'Festiwale WSDC' }, pubLocale),
                sub: pickPublic({ de: 'Jahresübersicht mit Konflikt-Check', en: 'Annual timeline with overlap check', fr: 'Frise annuelle & conflits de dates', pl: 'Oś roku i sprawdzanie kolizji' }, pubLocale),
              },
              {
                href: worldMapHref,
                label: pickPublic({ de: 'WCS-Weltkarte', en: 'WCS World Map', fr: 'Carte mondiale WCS', pl: 'Mapa świata WCS' }, pubLocale),
                sub: pickPublic({ de: 'Events & Szenen rund um den Globus', en: 'Events & scenes around the globe', fr: 'Événements & scènes dans le monde', pl: 'Wydarzenia i sceny na świecie' }, pubLocale),
              },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/80 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-4 transition-colors flex items-center justify-between gap-3 group"
              >
                <div class="min-w-0">
                  <p class="text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors">
                    {item.label}
                  </p>
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400 truncate">{item.sub}</p>
                </div>
                <span class="text-wcsPink-500 font-bold shrink-0" aria-hidden="true">→</span>
              </a>
            ))}
          </section>
        </div>
      </main>

      <Footer isSubpage />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <TeaserVideoModal
        open={Boolean(videoModal)}
        video={videoModal ?? undefined}
        onClose={() => setVideoModal(null)}
        onOpenSubmitModal={() => {
          setVideoModal(null);
          setSubmitModalOpen(true);
        }}
      />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
