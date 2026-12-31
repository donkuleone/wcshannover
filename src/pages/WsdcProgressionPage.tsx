import { useEffect, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { getWsdcDivisionBadgeClasses } from '../components/ProWsdcSection.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { TeaserVideoModal } from '../components/TeaserVideoModal.tsx';
import type { TeaserVideoConfig } from '../brands/types.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { INSIGHTS_CHART_ICON_PATH, INFO_ICON_SVG } from '../lib/brandIcons.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic, type PublicLocale } from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import {
  computeWsdcProgressionInsights,
  formatDurationMonths,
  formatDurationYears,
  formatInteger,
  formatIsoDateShort,
  formatYearsDecimal,
  type WsdcProgressionInsights,
} from '../lib/wsdcInsights.ts';
import type { WsdcHistoryPayload, WsdcMainDivisionCode } from '../lib/wsdcPoints.ts';

const WSDC_PROGRESSION_VIDEO: TeaserVideoConfig = {
  src: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.mp4',
  poster:
    'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en-poster.webp',
  subtitlesEn:
    'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.en.vtt',
  durationLabelDe: '2:42 Min',
  durationLabelEn: '2:38 min',
  durationStamp: '2:38',
  badgeDe: 'Data Story #1',
  badgeEn: 'Data Story #1',
  titleDe: 'Wie lange brauchen WCS-Pros bis All-Star?',
  titleEn: 'How Long Does It Take WCS Pros to Reach All-Star?',
  trackLabel: 'wsdc-progression-v1',
  variants: {
    en: {
      src: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.mp4',
      poster:
        'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en-poster.webp',
      durationStamp: '2:38',
      subtitles: {
        en: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.en.vtt',
        de: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.de.vtt',
        fr: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.fr.vtt',
        pl: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-en.pl.vtt',
      },
    },
    de: {
      src: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-de.mp4',
      poster:
        'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-de-poster.webp',
      durationStamp: '2:42',
      subtitles: {
        de: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-de.de.vtt',
        en: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-de.en.vtt',
        fr: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-de.fr.vtt',
        pl: 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-wsdc-progression-v1-de.pl.vtt',
      },
    },
  },
};

const DIVISION_NAMES: Record<WsdcMainDivisionCode, string> = {
  NEW: 'Newcomer',
  NOV: 'Novice',
  INT: 'Intermediate',
  ADV: 'Advanced',
  ALS: 'All-Star',
  CHMP: 'Champion',
};

const MILESTONE_SVG_STYLE: Record<'INT' | 'ADV' | 'ALS' | 'CHMP', { bar: string; dot: string; text: string }> = {
  INT: {
    bar: 'fill-indigo-500/30 stroke-indigo-500/50 dark:fill-indigo-400/25 dark:stroke-indigo-400/50',
    dot: 'fill-indigo-600 dark:fill-indigo-400',
    text: 'fill-indigo-800 dark:fill-indigo-300',
  },
  ADV: {
    bar: 'fill-sky-500/30 stroke-sky-500/50 dark:fill-sky-400/25 dark:stroke-sky-400/50',
    dot: 'fill-sky-600 dark:fill-sky-400',
    text: 'fill-sky-800 dark:fill-sky-300',
  },
  ALS: {
    bar: 'fill-teal-500/35 stroke-teal-600/60 dark:fill-teal-400/30 dark:stroke-teal-400/60',
    dot: 'fill-teal-600 dark:fill-teal-400',
    text: 'fill-teal-800 dark:fill-teal-300',
  },
  CHMP: {
    bar: 'fill-amber-500/30 stroke-amber-500/50 dark:fill-amber-400/25 dark:stroke-amber-400/50',
    dot: 'fill-amber-600 dark:fill-amber-400',
    text: 'fill-amber-800 dark:fill-amber-300',
  },
};

const STEP_BAR_CLASS: Record<WsdcMainDivisionCode, string> = {
  NEW: 'bg-slate-500',
  NOV: 'bg-emerald-500',
  INT: 'bg-indigo-500',
  ADV: 'bg-sky-500',
  ALS: 'bg-teal-500',
  CHMP: 'bg-amber-500',
};

function formatPct(val: number, locale: PublicLocale): string {
  const fixed = val.toFixed(1);
  return locale === 'en' ? `${fixed}%` : `${fixed.replace('.', ',')} %`;
}

export function WsdcProgressionPage() {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [videoModalOpen, setVideoModalOpen] = useState(false);
  const [insights, setInsights] = useState<WsdcProgressionInsights | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [showMean, setShowMean] = useState(false);
  const [activeYear, setActiveYear] = useState<number | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string>('milestones');

  useEffect(() => {
    const sectionIds = ['milestones', 'step-by-step', 'covid-impact', 'roles-and-rules', 'methodology'];
    const updateActive = () => {
      const offset = 180;
      let current = sectionIds[0];
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= offset) {
          current = id;
        }
      }
      setActiveSectionId(current);
    };
    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
    return () => window.removeEventListener('scroll', updateActive);
  }, []);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let active = true;
    fetch('/data/pro-wsdc-history.json')
      .then((res) => (res.ok ? (res.json() as Promise<WsdcHistoryPayload>) : null))
      .then((payload) => {
        if (!active) return;
        if (!payload) {
          setLoadFailed(true);
          return;
        }
        setInsights(computeWsdcProgressionInsights(payload));
      })
      .catch(() => {
        if (active) setLoadFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const homeHref = getLocalizedRoute('home', locale);
  const insightsHref = getLocalizedRoute('insights', locale);
  const noviceHref = getLocalizedRoute('noviceDivision', locale);
  const prosHref = getLocalizedRoute('pros', locale);
  const wsdcHref = getLocalizedRoute('wsdc', locale);

  const adv = insights?.milestones.find((m) => m.target === 'ADV');
  const als = insights?.milestones.find((m) => m.target === 'ALS');
  const chmp = insights?.milestones.find((m) => m.target === 'CHMP');

  const maxStepMonths = insights
    ? Math.max(...insights.steps.map((s) => s.medianMonths), 1)
    : 1;

  const selectedYearData = insights
    ? insights.yearlyActivity.find((y) => y.year === activeYear) ?? null
    : null;

  const chartYears = insights?.yearlyActivity ?? [];
  const maxYearFinals = chartYears.length
    ? Math.max(...chartYears.map((y) => y.finals), 100)
    : 1500;
  const barYMax = Math.ceil(maxYearFinals / 200) * 200;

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
        {/* Hero & Overview */}
        <section
          id="overview"
          class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80"
        >
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-28 -right-24 h-80 w-80 rounded-full bg-wcsPink-500/20 dark:bg-wcsPink-500/15 blur-3xl"
          />
          <div class="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-9 sm:py-12 space-y-6">
            <nav aria-label="Breadcrumb" class="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <a
                href={homeHref}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {pickPublic({ de: 'Startseite', en: 'Home', fr: 'Accueil', pl: 'Strona główna' }, pubLocale)}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <a
                href={insightsHref}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {pickPublic({ de: 'Daten-Insights', en: 'Insights', fr: 'Insights', pl: 'Analizy' }, pubLocale)}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                {pickPublic(
                  {
                    de: 'WSDC-Aufstiegsanalyse',
                    en: 'WSDC Progression',
                    fr: 'Progression WSDC',
                    pl: 'Progresja WSDC',
                  },
                  pubLocale,
                )}
              </span>
            </nav>

            <div class="space-y-3 max-w-4xl">
              <div class="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300 border border-wcsPink-200/80 dark:border-wcsPink-800/70 whitespace-nowrap">
                <span>Data Story #1 · WSDC Points Registry</span>
              </div>

              <h1 class="text-3xl sm:text-5xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                {pickPublic(
                  {
                    de: 'Wie lange brauchen WCS-Pros bis All-Star?',
                    en: 'How Long Does It Take WCS Pros to Reach All-Star?',
                    fr: 'Combien de temps faut-il aux Pros WCS pour devenir All-Star ?',
                    pl: 'Ile zajmuje Prosom WCS droga do All-Star?',
                  },
                  pubLocale,
                )}
              </h1>

              <p class="text-sm sm:text-lg text-wcsNavy-700 dark:text-slate-300 leading-relaxed max-w-3xl">
                {insights
                  ? (
                    <>
                      {pickPublic(
                        {
                          de: `Eine ruhige Datenanalyse über ${formatInteger(insights.totalPros, pubLocale)} internationale Pros, ${formatInteger(insights.totalScoringFinals, pubLocale)} punktende Jack-&-Jill-Finals und ${formatInteger(insights.totalEvents, pubLocale)} WSDC-Events. Vorab ehrlich eingeordnet: Das ist eine aktive Pro-Kohorte — nicht der durchschnittliche Hobby-Tänzer.`,
                          en: `A calm analysis of ${formatInteger(insights.totalPros, pubLocale)} international touring Pros, ${formatInteger(insights.totalScoringFinals, pubLocale)} scoring Jack & Jill finals, and ${formatInteger(insights.totalEvents, pubLocale)} WSDC events. Honest framing first: this tracks an active Pro cohort, not the average hobby dancer.`,
                          fr: `Une analyse posée de ${formatInteger(insights.totalPros, pubLocale)} Pros internationaux, ${formatInteger(insights.totalScoringFinals, pubLocale)} finales Jack & Jill primées et ${formatInteger(insights.totalEvents, pubLocale)} événements WSDC. En toute transparence : il s’agit d’une cohorte Pro active, pas du danseur amateur moyen.`,
                          pl: `Spokojna analiza ${formatInteger(insights.totalPros, pubLocale)} międzynarodowych Prosów, ${formatInteger(insights.totalScoringFinals, pubLocale)} punktowanych finałów Jack & Jill i ${formatInteger(insights.totalEvents, pubLocale)} wydarzeń WSDC. Uczciwie na start: to kohorta aktywnych Prosów, nie przeciętny tancerz rekreacyjny.`,
                        },
                        pubLocale,
                      )}
                      {insights.generatedAt && (
                        <>
                          {' '}
                          <span
                            title={pickPublic(
                              {
                                de: 'Wird wöchentlich automatisch aus der WSDC Points Registry aktualisiert.',
                                en: 'Automatically updated weekly from the WSDC Points Registry.',
                                fr: 'Mis à jour automatiquement chaque semaine depuis la WSDC Points Registry.',
                                pl: 'Automatycznie aktualizowane co tydzień z rejestru WSDC Points Registry.',
                              },
                              pubLocale,
                            )}
                          >
                            {pickPublic(
                              {
                                de: `Stand: ${formatIsoDateShort(insights.generatedAt, pubLocale)}.`,
                                en: `Updated ${formatIsoDateShort(insights.generatedAt, pubLocale)}.`,
                                fr: `Mis à jour : ${formatIsoDateShort(insights.generatedAt, pubLocale)}.`,
                                pl: `Stan: ${formatIsoDateShort(insights.generatedAt, pubLocale)}.`,
                              },
                              pubLocale,
                            )}
                          </span>
                        </>
                      )}
                    </>
                  )
                  : pickPublic(
                      {
                        de: 'Lade Live-Auswertung der offiziellen WSDC-Turnierhistorien …',
                        en: 'Loading analysis from the official WSDC Points Registry histories…',
                        fr: 'Chargement de l’analyse à partir des historiques WSDC officiels…',
                        pl: 'Wczytywanie analizy z oficjalnych historii WSDC Points Registry…',
                      },
                      pubLocale,
                    )}
              </p>

              {/* Primary video walkthrough pill inside Hero */}
              <div class="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
                <button
                  type="button"
                  id="open-data-story-video"
                  onClick={() => {
                    trackUmamiEvent('Teaser-Video öffnen', {
                      position: 'Data Story Hero',
                      video: 'wsdc-progression-v1',
                    });
                    setVideoModalOpen(true);
                  }}
                  class="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full text-xs font-extrabold bg-white dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white border border-wcsPink-500/60 dark:border-wcsPink-500/55 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-all cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    class="w-5 h-5 rounded-full bg-wcsPink-500 text-white inline-flex items-center justify-center pl-0.5 shrink-0"
                  >
                    <svg class="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M8 5.14v14l11-7-11-7Z" />
                    </svg>
                  </span>
                  <span>
                    {pickPublic(
                      {
                        de: 'Video ansehen (2:42)',
                        en: 'Watch video (2:38)',
                        fr: 'Voir la vidéo (2:38)',
                        pl: 'Obejrzyj wideo (2:38)',
                      },
                      pubLocale,
                    )}
                  </span>
                </button>
              </div>
            </div>

            {/* 4 Key KPI Cards */}
            <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 pt-2">
              <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-sky-500/30 p-4 sm:p-5 space-y-1 shadow-xs">
                <p class="text-xs font-semibold text-sky-700 dark:text-sky-300">
                  → Advanced
                </p>
                <p class="text-2xl sm:text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {adv ? formatDurationYears(adv.medianMonths, pubLocale) : '—'}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                  {adv
                    ? pickPublic(
                        {
                          de: `Median · ${adv.medianFinalsBefore} Finals`,
                          en: `Median · ${adv.medianFinalsBefore} finals`,
                          fr: `Médiane · ${adv.medianFinalsBefore} finales`,
                          pl: `Mediana · ${adv.medianFinalsBefore} finałów`,
                        },
                        pubLocale,
                      )
                    : '…'}
                </p>
              </div>

              <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border-2 border-teal-500/50 p-4 sm:p-5 space-y-1 shadow-xs">
                <p class="text-xs font-semibold text-teal-700 dark:text-teal-300">
                  → All-Star
                </p>
                <p class="text-2xl sm:text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {als ? formatDurationYears(als.medianMonths, pubLocale) : '—'}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                  {als
                    ? pickPublic(
                        {
                          de: `Median · ${als.medianFinalsBefore} Finals`,
                          en: `Median · ${als.medianFinalsBefore} finals`,
                          fr: `Médiane · ${als.medianFinalsBefore} finales`,
                          pl: `Mediana · ${als.medianFinalsBefore} finałów`,
                        },
                        pubLocale,
                      )
                    : '…'}
                </p>
              </div>

              <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-amber-500/30 p-4 sm:p-5 space-y-1 shadow-xs">
                <p class="text-xs font-semibold text-amber-700 dark:text-amber-300">
                  → Champion
                </p>
                <p class="text-2xl sm:text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {chmp ? formatDurationYears(chmp.medianMonths, pubLocale) : '—'}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                  {chmp
                    ? pickPublic(
                        {
                          de: `Median · ${chmp.medianFinalsBefore} Finals`,
                          en: `Median · ${chmp.medianFinalsBefore} finals`,
                          fr: `Médiane · ${chmp.medianFinalsBefore} finales`,
                          pl: `Mediana · ${chmp.medianFinalsBefore} finałów`,
                        },
                        pubLocale,
                      )
                    : '…'}
                </p>
              </div>

              <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-1 shadow-xs">
                <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                  {pickPublic({ de: 'Pro-Stichprobe', en: 'Pro cohort', fr: 'Cohorte Pro', pl: 'Kohorta Pro' }, pubLocale)}
                </p>
                <p class="text-2xl sm:text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                  {insights ? formatInteger(insights.totalPros, pubLocale) : '—'}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                  {insights
                    ? pickPublic(
                        {
                          de: `${insights.byHighestDivision.CHMP} Chmp · ${insights.byHighestDivision.ALS} ALS · ${insights.byHighestDivision.ADV} ADV`,
                          en: `${insights.byHighestDivision.CHMP} Chmp · ${insights.byHighestDivision.ALS} ALS · ${insights.byHighestDivision.ADV} ADV`,
                          fr: `${insights.byHighestDivision.CHMP} Chmp · ${insights.byHighestDivision.ALS} ALS · ${insights.byHighestDivision.ADV} ADV`,
                          pl: `${insights.byHighestDivision.CHMP} Chmp · ${insights.byHighestDivision.ALS} ALS · ${insights.byHighestDivision.ADV} ADV`,
                        },
                        pubLocale,
                      )
                    : '…'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Sticky In-Page Navigation (analog zur Pro-Detailseite) */}
        <nav
          aria-label={pickPublic(
            {
              de: 'Abschnitte auf dieser Seite',
              en: 'On this page',
              fr: 'Sections de cette page',
              pl: 'Sekcje na tej stronie',
            },
            pubLocale,
          )}
          class="sticky top-16 sm:top-20 z-30 bg-wcsNavy-50/95 dark:bg-wcsNavy-900/95 backdrop-blur-sm border-b border-wcsNavy-200 dark:border-slate-800/80"
        >
          <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center gap-1 overflow-x-auto whitespace-nowrap">
            {[
              { id: 'milestones', label: pickPublic({ de: 'Meilensteine', en: 'Milestones', fr: 'Paliers', pl: 'Poziomy' }, pubLocale) },
              { id: 'step-by-step', label: pickPublic({ de: 'Stufe für Stufe', en: 'Step by step', fr: 'Étape par étape', pl: 'Krok po kroku' }, pubLocale) },
              { id: 'covid-impact', label: pickPublic({ de: 'Corona-Knick', en: 'Covid dip', fr: 'Impact Covid', pl: 'Dołek Covid' }, pubLocale) },
              { id: 'roles-and-rules', label: pickPublic({ de: 'Rollen & Regeln', en: 'Roles & rules', fr: 'Rôles & règles', pl: 'Role i zasady' }, pubLocale) },
              { id: 'methodology', label: pickPublic({ de: 'Methodik', en: 'Methodology', fr: 'Méthodologie', pl: 'Metodologia' }, pubLocale) },
            ].map((item) => {
              const isActive = activeSectionId === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={() => setActiveSectionId(item.id)}
                  class={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-colors shrink-0 ${
                    isActive
                      ? 'bg-wcsPink-500 text-white font-bold'
                      : 'font-semibold text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-200/60 dark:hover:bg-wcsNavy-800 hover:text-wcsNavy-900 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </div>
        </nav>

        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-14 sm:space-y-16">
          {loadFailed && (
            <div class="rounded-2xl border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 p-5 text-sm text-amber-900 dark:text-amber-200">
              {pickPublic(
                {
                  de: 'Die Live-Historie konnte gerade nicht geladen werden. Bitte lade die Seite erneut.',
                  en: 'Could not load the live history dataset right now. Please refresh the page.',
                  fr: 'Impossible de charger les données historiques pour le moment. Veuillez actualiser la page.',
                  pl: 'Nie udało się wczytać danych historycznych. Odśwież stronę.',
                },
                pubLocale,
              )}
            </div>
          )}

          {insights && (
            <>
              {/* Section 1: Cumulative Milestones Range Chart */}
              <section id="milestones" class="scroll-mt-32 sm:scroll-mt-36 space-y-5">
                <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div class="space-y-1.5 max-w-3xl">
                    <div class="flex items-center gap-2.5">
                      <svg
                        class="w-5 h-5 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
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
                      <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                        {pickPublic(
                          {
                            de: 'Vom ersten WSDC-Punkt bis Champion',
                            en: 'From First WSDC Point to Champion',
                            fr: 'Du premier point WSDC à Champion',
                            pl: 'Od pierwszego punktu WSDC do Champion',
                          },
                          pubLocale,
                        )}
                      </h2>
                    </div>
                    <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                      {pickPublic(
                        {
                          de: 'Einzelne Karrieren laufen rasant, andere über mehr als zehn Jahre. Deshalb zeigen wir den Median (Punkt) und die mittleren 50 % (IQR-Balken, 25.–75. Perzentil) statt nur eines Durchschnitts.',
                          en: 'Some careers move rapidly while others span more than a decade. That is why we show the median (dot) and the middle 50% (IQR bar, 25th–75th percentile) rather than just a raw mean.',
                          fr: 'Certaines carrières accélèrent vite tandis que d’autres s’étendent sur plus de dix ans. Nous affichons donc la médiane (point) et les 50 % centraux (barre IQR, 25e–75e percentile) plutôt qu’une simple moyenne.',
                          pl: 'Część karier przyspiesza błyskawicznie, inne trwają ponad dekadę. Dlatego pokazujemy medianę (kropka) oraz środkowe 50% (pasek IQR, 25.–75. percentyl) zamiast samej średniej.',
                        },
                        pubLocale,
                      )}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-pressed={showMean}
                    onClick={() => {
                      setShowMean((prev) => !prev);
                      trackUmamiEvent('Insights-Filter', { aktion: 'mittelwert', aktiv: !showMean });
                    }}
                    class={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      showMean
                        ? 'bg-wcsPink-500 border-wcsPink-500 text-white'
                        : 'bg-white dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500'
                    }`}
                  >
                    <svg class="w-3.5 h-3.5" viewBox="0 0 16 16" aria-hidden="true">
                      <polygon points="8,2 14,8 8,14 2,8" fill="currentColor" />
                    </svg>
                    <span>
                      {pickPublic(
                        {
                          de: showMean ? 'Mittelwert ausblenden' : 'Mittelwert einblenden',
                          en: showMean ? 'Hide arithmetic mean' : 'Show arithmetic mean',
                          fr: showMean ? 'Masquer la moyenne' : 'Afficher la moyenne',
                          pl: showMean ? 'Ukryj średnią' : 'Pokaż średnią',
                        },
                        pubLocale,
                      )}
                    </span>
                  </button>
                </div>

                <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-7 space-y-6 shadow-xs">
                  <div class="overflow-x-auto">
                    <svg
                      viewBox="0 0 760 264"
                      class="w-full min-w-[600px] h-auto"
                      role="img"
                      aria-label={pickPublic(
                        {
                          de: 'Interquartilsabstand und Median der Aufstiegsdauer ab erstem WSDC-Punkt',
                          en: 'Median and interquartile range of years from first WSDC point to each division',
                          fr: 'Médiane et écart interquartile de la durée depuis le premier point WSDC',
                          pl: 'Mediana i rozstęp kwartylowy lat od pierwszego punktu WSDC',
                        },
                        pubLocale,
                      )}
                    >
                      {/* Vertical grid ticks 0..12 yrs */}
                      {[0, 2, 4, 6, 8, 10, 12].map((yr) => {
                        const x = 148 + (yr / 12) * 476;
                        return (
                          <g key={yr}>
                            <line
                              x1={x}
                              y1={18}
                              x2={x}
                              y2={224}
                              class="stroke-wcsNavy-200 dark:stroke-slate-700"
                              stroke-width="1"
                              stroke-dasharray={yr === 0 ? undefined : '4 4'}
                            />
                            <text
                              x={x}
                              y={246}
                              text-anchor="middle"
                              class="fill-wcsNavy-500 dark:fill-slate-400 text-[12px] font-semibold"
                            >
                              {yr} {pickPublic({ de: 'J.', en: 'y', fr: 'a', pl: 'l.' }, pubLocale)}
                            </text>
                          </g>
                        );
                      })}

                      {insights.milestones.map((m, idx) => {
                        const y = 48 + idx * 50;
                        const maxX = 12 * 12;
                        const q25X = 148 + (Math.min(m.q25Months, maxX) / maxX) * 476;
                        const q75X = 148 + (Math.min(m.q75Months, maxX) / maxX) * 476;
                        const medX = 148 + (Math.min(m.medianMonths, maxX) / maxX) * 476;
                        const meanX = 148 + (Math.min(m.meanMonths, maxX) / maxX) * 476;
                        const style = MILESTONE_SVG_STYLE[m.target];
                        const barWidth = Math.max(8, q75X - q25X);
                        return (
                          <g key={m.target}>
                            <text
                              x="0"
                              y={y + 4}
                              class="fill-wcsNavy-900 dark:fill-white text-[14px] font-extrabold"
                            >
                              → {DIVISION_NAMES[m.target]}
                            </text>
                            <text
                              x="0"
                              y={y + 20}
                              class="fill-wcsNavy-500 dark:fill-slate-400 text-[11px] font-medium"
                            >
                              n = {m.n}{m.minStartYear ? ` · ≥${m.minStartYear}` : ''}
                            </text>

                            <rect
                              x={q25X}
                              y={y - 11}
                              width={barWidth}
                              height={22}
                              rx={11}
                              stroke-width="1.5"
                              class={style.bar}
                            />

                            {showMean && (
                              <polygon
                                points={`${meanX},${y - 7} ${meanX + 7},${y} ${meanX},${y + 7} ${meanX - 7},${y}`}
                                class="fill-wcsNavy-700 dark:fill-slate-100 stroke-white dark:stroke-wcsNavy-900"
                                stroke-width="1.5"
                              />
                            )}

                            <circle
                              cx={medX}
                              cy={y}
                              r={7}
                              stroke-width="2.5"
                              class={`${style.dot} stroke-white dark:stroke-wcsNavy-800`}
                            />
                            <text
                              x={medX}
                              y={y - 18}
                              text-anchor="middle"
                              class={`text-[12px] font-extrabold tabular-nums ${style.text}`}
                            >
                              {formatDurationYears(m.medianMonths, pubLocale)}
                            </text>

                            {/* Right summary pill */}
                            <rect
                              x={638}
                              y={y - 13}
                              width={120}
                              height={26}
                              rx={13}
                              class="fill-wcsNavy-100 dark:fill-wcsNavy-900/90"
                            />
                            <text
                              x={698}
                              y={y + 4}
                              text-anchor="middle"
                              class="fill-wcsNavy-700 dark:fill-slate-300 text-[11.5px] font-bold tabular-nums"
                            >
                              {m.medianFinalsBefore}{' '}
                              {pickPublic({ de: 'Finals', en: 'finals', fr: 'finales', pl: 'finałów' }, pubLocale)}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Legend */}
                  <div class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-wcsNavy-500 dark:text-slate-400">
                    <span class="inline-flex items-center gap-1.5">
                      <span class="inline-block w-3 h-3 rounded-full bg-teal-600 dark:bg-teal-400" />
                      {pickPublic({ de: 'Median (50 %)', en: 'Median (50%)', fr: 'Médiane (50 %)', pl: 'Mediana (50%)' }, pubLocale)}
                    </span>
                    <span class="inline-flex items-center gap-1.5">
                      <span class="inline-block w-6 h-2.5 rounded-full bg-teal-500/35 border border-teal-600/50" />
                      {pickPublic({ de: 'Typische Spanne (25.–75. Perzentil)', en: 'Typical range (25th–75th percentile)', fr: 'Plage typique (25e–75e percentile)', pl: 'Typowy zakres (25.–75. percentyl)' }, pubLocale)}
                    </span>
                    {showMean && (
                      <span class="inline-flex items-center gap-1.5">
                        <span class="inline-block w-2.5 h-2.5 rotate-45 bg-wcsNavy-700 dark:bg-slate-100" />
                        {pickPublic({ de: 'Mittelwert (Ausreißer ziehen nach rechts)', en: 'Arithmetic mean (pulled right by outliers)', fr: 'Moyenne arithmétique', pl: 'Średnia arytmetyczna' }, pubLocale)}
                      </span>
                    )}
                  </div>

                  {/* Accessible Benchmark Table */}
                  <div class="overflow-x-auto border-t border-wcsNavy-200/80 dark:border-slate-700/80 pt-4">
                    <table class="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400 border-b border-wcsNavy-200/70 dark:border-slate-700/70">
                          <th class="py-2 pr-4 font-bold">{pickPublic({ de: 'Meilenstein', en: 'Milestone', fr: 'Palier', pl: 'Poziom' }, pubLocale)}</th>
                          <th class="py-2 px-3 font-bold text-right">n</th>
                          <th class="py-2 px-3 font-bold text-right">{pickPublic({ de: 'Median', en: 'Median', fr: 'Médiane', pl: 'Mediana' }, pubLocale)}</th>
                          <th class="py-2 px-3 font-bold text-right">{pickPublic({ de: 'IQR (25–75 %)', en: 'IQR (25–75%)', fr: 'IQR (25–75 %)', pl: 'IQR (25–75%)' }, pubLocale)}</th>
                          <th class="py-2 px-3 font-bold text-right">{pickPublic({ de: 'Mittelwert', en: 'Mean', fr: 'Moyenne', pl: 'Średnia' }, pubLocale)}</th>
                          <th class="py-2 pl-3 font-bold text-right">{pickPublic({ de: 'Finals davor', en: 'Finals before', fr: 'Finales avant', pl: 'Finały wcześniej' }, pubLocale)}</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-wcsNavy-100 dark:divide-slate-800">
                        {insights.milestones.map((m) => (
                          <tr key={m.target}>
                            <td class="py-2.5 pr-4 font-bold text-wcsNavy-900 dark:text-white whitespace-nowrap">
                              <span class={`inline-block px-2 py-0.5 rounded-full text-[11px] font-bold ${getWsdcDivisionBadgeClasses(m.target)}`}>
                                {DIVISION_NAMES[m.target]}
                              </span>
                            </td>
                            <td class="py-2.5 px-3 text-right tabular-nums text-wcsNavy-600 dark:text-slate-300">{m.n}</td>
                            <td class="py-2.5 px-3 text-right tabular-nums font-extrabold text-wcsNavy-900 dark:text-white">
                              {formatDurationYears(m.medianMonths, pubLocale)}
                              <span class="hidden sm:inline text-xs font-medium text-wcsNavy-500 dark:text-slate-400">
                                {' '}({formatDurationMonths(m.medianMonths, pubLocale)})
                              </span>
                            </td>
                            <td class="py-2.5 px-3 text-right tabular-nums text-wcsNavy-600 dark:text-slate-300">
                              {formatYearsDecimal(m.q25Months, pubLocale)}–{formatYearsDecimal(m.q75Months, pubLocale)} {pickPublic({ de: 'J.', en: 'yrs', fr: 'ans', pl: 'lat' }, pubLocale)}
                            </td>
                            <td class="py-2.5 px-3 text-right tabular-nums text-wcsNavy-600 dark:text-slate-300">
                              {formatDurationYears(m.meanMonths, pubLocale)}
                            </td>
                            <td class="py-2.5 pl-3 text-right tabular-nums font-bold text-wcsNavy-800 dark:text-slate-200">
                              {m.medianFinalsBefore}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>

              {/* Section 2: Step by Step Division Ladder */}
              <section id="step-by-step" class="scroll-mt-32 sm:scroll-mt-36 space-y-5">
                <div class="space-y-1.5 max-w-3xl">
                  <div class="flex items-center gap-2.5">
                    <svg
                      class="w-5 h-5 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 20h4v-4h4v-4h4V8h4V4" />
                    </svg>
                    <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                      {pickPublic(
                        {
                          de: 'Stufe für Stufe zwischen den Divisions',
                          en: 'Step by Step Between Divisions',
                          fr: 'Palier par palier entre les divisions',
                          pl: 'Krok po kroku między dywizjami',
                        },
                        pubLocale,
                      )}
                    </h2>
                  </div>
                  <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {pickPublic(
                      {
                        de: 'Der Median der Dauer zwischen zwei aufeinanderfolgenden Divisions in der Hauptrolle (Startstufe ≥ 2008). Jede Stufe wird nach oben hin spürbar anspruchsvoller.',
                        en: 'Median months spent between consecutive divisions in a dancer’s primary role (entering the starting division in 2008 or later). Each jump grows noticeably steeper.',
                        fr: 'Durée médiane en mois entre deux divisions consécutives dans le rôle principal (entrée dans la division de départ en 2008 ou après).',
                        pl: 'Mediana miesięcy spędzonych między kolejnymi dywizjami w głównej roli (wejście na poziom startowy od 2008 r.). Każdy kolejny krok wymaga więcej czasu.',
                      },
                      pubLocale,
                    )}
                  </p>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4">
                  {insights.steps.map((step) => {
                    const pct = Math.max(10, Math.round((step.medianMonths / maxStepMonths) * 100));
                    return (
                      <div
                        key={`${step.from}-${step.to}`}
                        class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 flex flex-col justify-between gap-4 shadow-xs"
                      >
                        <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                          <span class={`px-2 py-0.5 rounded-full ${getWsdcDivisionBadgeClasses(step.from)}`}>
                            {step.from}
                          </span>
                          <span class="text-wcsNavy-400 dark:text-slate-500" aria-hidden="true">→</span>
                          <span class={`px-2 py-0.5 rounded-full ${getWsdcDivisionBadgeClasses(step.to)}`}>
                            {step.to}
                          </span>
                        </div>

                        <div class="space-y-1">
                          <p class="text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                            {formatDurationMonths(step.medianMonths, pubLocale)}
                          </p>
                          <p class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                            IQR {Math.round(step.q25Months)}–{Math.round(step.q75Months)}{' '}
                            {pickPublic({ de: 'Mon.', en: 'mo', fr: 'mois', pl: 'mies.' }, pubLocale)} · n = {step.n}
                          </p>
                        </div>

                        <div class="h-2 w-full rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                          <div
                            class={`h-full rounded-full ${STEP_BAR_CLASS[step.to]}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Section 3: Covid-19 Dip & Comeback */}
              <section id="covid-impact" class="scroll-mt-32 sm:scroll-mt-36 space-y-5">
                <div class="space-y-1.5 max-w-3xl">
                  <div class="flex items-center gap-2.5">
                    <svg
                      class="w-5 h-5 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 3v18h18M7 14l4-4 3 5 4-8" />
                    </svg>
                    <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                      {pickPublic(
                        {
                          de: 'Der Corona-Knick (2020–2021) & das Comeback',
                          en: 'The Covid-19 Dip (2020–2021) & Comeback',
                          fr: 'Le creux pandémique (2020–2021) et le rebond',
                          pl: 'Pandemiczny dołek (2020–2021) i powrót',
                        },
                        pubLocale,
                      )}
                    </h2>
                  </div>
                  <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {pickPublic(
                      {
                        de: `Punktende WSDC-Finals aller ${formatInteger(insights.totalPros, pubLocale)} Pros pro Jahr. 2020 und 2021 pausierte fast die gesamte Turnierszene — ab 2023 wuchs sie über das Vorkrisen-Niveau hinaus.`,
                        en: `Scoring WSDC finals per year across all ${formatInteger(insights.totalPros, pubLocale)} Pros. Events paused sharply in 2020 and 2021 before rebounding beyond pre-pandemic highs from 2023 onward.`,
                        fr: `Finales WSDC primées par année pour l’ensemble des ${formatInteger(insights.totalPros, pubLocale)} Pros. La pause de 2020–2021 a laissé place à un rebond au-dessus de 2019 dès 2023.`,
                        pl: `Punktowane finały WSDC rocznie wśród wszystkich ${formatInteger(insights.totalPros, pubLocale)} Prosów. Po przerwie w latach 2020–2021 scena od 2023 r. przebiła poziomy sprzed pandemii.`,
                      },
                      pubLocale,
                    )}
                  </p>
                </div>

                <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-7 space-y-6 shadow-xs">
                  {/* Interactive year callout pill */}
                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="inline-flex flex-wrap items-center gap-2 px-3.5 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/90 border border-wcsNavy-200/80 dark:border-slate-700/80 text-xs font-bold tabular-nums text-wcsNavy-800 dark:text-slate-200">
                      {selectedYearData ? (
                        <span>
                          {selectedYearData.year}: {formatInteger(selectedYearData.finals, pubLocale)}{' '}
                          {pickPublic({ de: 'Finals', en: 'finals', fr: 'finales', pl: 'finałów' }, pubLocale)} ·{' '}
                          {formatInteger(selectedYearData.points, pubLocale)} pts · {selectedYearData.activePros}{' '}
                          {pickPublic({ de: 'aktive Pros', en: 'active Pros', fr: 'Pros actifs', pl: 'aktywnych Prosów' }, pubLocale)}
                        </span>
                      ) : (
                        <span>
                          2020: {insights.pandemicDrop2020Pct}% · 2021: {insights.pandemicDrop2021Pct}% vs. 2019 · Peak {insights.peakYear.year}:{' '}
                          {formatInteger(insights.peakYear.finals, pubLocale)}{' '}
                          {pickPublic({ de: 'Finals', en: 'finals', fr: 'finales', pl: 'finałów' }, pubLocale)}
                        </span>
                      )}
                    </div>
                    <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic(
                        {
                          de: 'Balken antippen/hovern für Jahresdetails',
                          en: 'Tap or hover a bar for yearly details',
                          fr: 'Survolez ou touchez une barre pour les détails',
                          pl: 'Najedź lub kliknij słupek, aby zobaczyć szczegóły',
                        },
                        pubLocale,
                      )}
                    </span>
                  </div>

                  {/* Yearly Finals Bar Chart */}
                  <div class="overflow-x-auto">
                    <svg
                      viewBox="0 0 760 250"
                      class="w-full min-w-[580px] h-auto"
                      role="img"
                      aria-label={pickPublic(
                        {
                          de: 'Jährliche punktende WSDC-Finals von 2014 bis 2026 mit Corona-Knick 2020–2021',
                          en: 'Annual scoring WSDC finals from 2014 to 2026 highlighting the 2020–2021 pandemic dip',
                          fr: 'Finales WSDC primées par an de 2014 à 2026 avec le creux 2020–2021',
                          pl: 'Roczne punktowane finały WSDC w latach 2014–2026 ze spadkiem 2020–2021',
                        },
                        pubLocale,
                      )}
                      onMouseLeave={() => setActiveYear(null)}
                    >
                      {/* Horizontal gridlines */}
                      {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                        const yVal = Math.round(barYMax * frac);
                        const y = 204 - frac * 172;
                        return (
                          <g key={frac}>
                            <line
                              x1={46}
                              y1={y}
                              x2={746}
                              y2={y}
                              class="stroke-wcsNavy-200 dark:stroke-slate-700"
                              stroke-width="1"
                              stroke-dasharray={frac === 0 ? undefined : '4 4'}
                            />
                            <text
                              x={38}
                              y={y + 4}
                              text-anchor="end"
                              class="fill-wcsNavy-500 dark:fill-slate-400 text-[11px] font-semibold tabular-nums"
                            >
                              {yVal}
                            </text>
                          </g>
                        );
                      })}

                      {/* Pandemic backdrop band */}
                      {(() => {
                        const slotW = 700 / Math.max(chartYears.length, 1);
                        const idx20 = chartYears.findIndex((y) => y.year === 2020);
                        const idx21 = chartYears.findIndex((y) => y.year === 2021);
                        if (idx20 < 0 || idx21 < 0) return null;
                        const x = 46 + idx20 * slotW + 2;
                        const w = (idx21 - idx20 + 1) * slotW - 4;
                        return (
                          <g>
                            <rect
                              x={x}
                              y={24}
                              width={w}
                              height={180}
                              rx={10}
                              class="fill-amber-500/10 dark:fill-amber-400/10 stroke-amber-500/35"
                              stroke-width="1"
                              stroke-dasharray="4 3"
                            />
                            <text
                              x={x + w / 2}
                              y={18}
                              text-anchor="middle"
                              class="fill-amber-700 dark:fill-amber-300 text-[11px] font-semibold"
                            >
                              {pickPublic({ de: 'Covid-Pause', en: 'Covid pause', fr: 'Pause Covid', pl: 'Przerwa Covid' }, pubLocale)}
                            </text>
                          </g>
                        );
                      })()}

                      {/* Bars */}
                      {chartYears.map((point, idx) => {
                        const slotW = 700 / Math.max(chartYears.length, 1);
                        const barW = Math.max(18, slotW - 14);
                        const x = 46 + idx * slotW + (slotW - barW) / 2;
                        const h = Math.max(4, (point.finals / barYMax) * 172);
                        const y = 204 - h;
                        const isSelected = activeYear === point.year;
                        const isPeak = point.year === insights.peakYear.year;
                        const fillClass = point.isPandemicYear
                          ? isSelected
                            ? 'fill-amber-600 dark:fill-amber-400'
                            : 'fill-amber-500/75 dark:fill-amber-400/70'
                          : isPeak || isSelected
                            ? 'fill-teal-600 dark:fill-teal-400'
                            : 'fill-teal-500/75 dark:fill-teal-500/65';
                        return (
                          <g
                            key={point.year}
                            class="cursor-pointer"
                            onMouseEnter={() => setActiveYear(point.year)}
                            onClick={() => setActiveYear((prev) => (prev === point.year ? null : point.year))}
                          >
                            <rect x={x} y={y} width={barW} height={h} rx={6} class={`${fillClass} transition-colors`} />
                            {(point.isPandemicYear || isPeak || point.year === 2019 || isSelected) && (
                              <text
                                x={x + barW / 2}
                                y={y - 6}
                                text-anchor="middle"
                                class="fill-wcsNavy-800 dark:fill-slate-100 text-[10.5px] font-bold tabular-nums"
                              >
                                {point.finals}
                              </text>
                            )}
                            <text
                              x={x + barW / 2}
                              y={226}
                              text-anchor="middle"
                              class={`text-[11px] tabular-nums ${
                                isSelected || point.isPandemicYear
                                  ? 'fill-wcsNavy-900 dark:fill-white font-extrabold'
                                  : 'fill-wcsNavy-500 dark:fill-slate-400 font-semibold'
                              }`}
                            >
                              {point.year}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {/* Pre-Covid vs Spanned-Covid Cohort Cards */}
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-wcsNavy-200/80 dark:border-slate-700/80">
                    <div class="rounded-2xl bg-teal-500/10 dark:bg-teal-500/10 border border-teal-500/30 p-5 space-y-1.5">
                      <p class="text-xs font-semibold text-teal-800 dark:text-teal-300">
                        {pickPublic(
                          { de: 'Vor Corona abgeschlossen', en: 'Pre-Covid cohort', fr: 'Cohorte pré-Covid', pl: 'Kohorta przed Covid' },
                          pubLocale,
                        )}
                      </p>
                      <p class="text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                        {formatDurationYears(insights.covidImpact.preCovid.medianMonths, pubLocale)}
                      </p>
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                        {pickPublic(
                          {
                            de: `Erreichten All-Star bis März 2020 (${formatDurationMonths(insights.covidImpact.preCovid.medianMonths, pubLocale)} im Median, n = ${insights.covidImpact.preCovid.n}).`,
                            en: `Reached All-Star by March 2020 (${formatDurationMonths(insights.covidImpact.preCovid.medianMonths, pubLocale)} median, n = ${insights.covidImpact.preCovid.n}).`,
                            fr: `All-Star atteint avant mars 2020 (${formatDurationMonths(insights.covidImpact.preCovid.medianMonths, pubLocale)} en médiane, n = ${insights.covidImpact.preCovid.n}).`,
                            pl: `All-Star zdobyte do marca 2020 (mediana ${formatDurationMonths(insights.covidImpact.preCovid.medianMonths, pubLocale)}, n = ${insights.covidImpact.preCovid.n}).`,
                          },
                          pubLocale,
                        )}
                      </p>
                    </div>

                    <div class="rounded-2xl bg-amber-500/10 dark:bg-amber-500/10 border border-amber-500/35 p-5 space-y-1.5">
                      <div class="flex items-center justify-between gap-2">
                        <p class="text-xs font-semibold text-amber-800 dark:text-amber-300">
                          {pickPublic(
                            { de: 'Durch die Pandemie gelaufen', en: 'Spanned the pandemic', fr: 'Pendant la pandémie', pl: 'W trakcie pandemii' },
                            pubLocale,
                          )}
                        </p>
                        <span class="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-500/20 text-amber-800 dark:text-amber-200 tabular-nums">
                          +{formatDurationYears(insights.covidImpact.deltaMonths, pubLocale)}
                        </span>
                      </div>
                      <p class="text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                        {formatDurationYears(insights.covidImpact.spannedCovid.medianMonths, pubLocale)}
                      </p>
                      <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                        {pickPublic(
                          {
                            de: `Start vor März 2020, All-Star ab Juli 2021 (${formatDurationMonths(insights.covidImpact.spannedCovid.medianMonths, pubLocale)} im Median, n = ${insights.covidImpact.spannedCovid.n}).`,
                            en: `Started before March 2020, reached All-Star from July 2021 (${formatDurationMonths(insights.covidImpact.spannedCovid.medianMonths, pubLocale)} median, n = ${insights.covidImpact.spannedCovid.n}).`,
                            fr: `Début avant mars 2020, All-Star à partir de juillet 2021 (${formatDurationMonths(insights.covidImpact.spannedCovid.medianMonths, pubLocale)} en médiane, n = ${insights.covidImpact.spannedCovid.n}).`,
                            pl: `Start przed marcem 2020, All-Star od lipca 2021 (mediana ${formatDurationMonths(insights.covidImpact.spannedCovid.medianMonths, pubLocale)}, n = ${insights.covidImpact.spannedCovid.n}).`,
                          },
                          pubLocale,
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Section 4: Leaders vs. Followers, 2020 Rule Change & Dual-Role */}
              <section id="roles-and-rules" class="scroll-mt-32 sm:scroll-mt-36 space-y-5">
                <div class="flex items-center gap-2.5">
                  <svg
                    class="w-5 h-5 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M12 3v18M3 12h18" />
                  </svg>
                  <h2 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      {
                        de: 'Rollen, Regeländerung 2020 & Dual-Role-Pros',
                        en: 'Leaders vs. Followers, 2020 Rule Change & Dual-Role Pros',
                        fr: 'Leader vs Follower, règle 2020 & double rôle',
                        pl: 'Leader vs Follower, zmiana zasad 2020 i podwójne role',
                      },
                      pubLocale,
                    )}
                  </h2>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                  {/* Card 1: Leader vs Follower */}
                  <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-4 shadow-xs">
                    <div class="space-y-1">
                      <span class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                        {pickPublic({ de: 'Parität', en: 'Parity', fr: 'Parité', pl: 'Równość' }, pubLocale)}
                      </span>
                      <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                        Leader vs. Follower
                      </h3>
                    </div>

                    <div class="space-y-4 text-xs">
                      <div class="space-y-1.5">
                        <p class="font-bold text-wcsNavy-700 dark:text-slate-200">→ Advanced</p>
                        <div class="space-y-1.5">
                          <div class="space-y-1">
                            <div class="flex justify-between tabular-nums font-semibold">
                              <span>Leader (n = {insights.roleComparison.adv.leader.n})</span>
                              <span>{formatDurationYears(insights.roleComparison.adv.leader.medianMonths, pubLocale)}</span>
                            </div>
                            <div class="h-2 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                              <div class="h-full rounded-full bg-sky-500" style={{ width: `${Math.min(100, (insights.roleComparison.adv.leader.medianMonths / 66) * 100)}%` }} />
                            </div>
                          </div>
                          <div class="space-y-1">
                            <div class="flex justify-between tabular-nums font-semibold">
                              <span>Follower (n = {insights.roleComparison.adv.follower.n})</span>
                              <span>{formatDurationYears(insights.roleComparison.adv.follower.medianMonths, pubLocale)}</span>
                            </div>
                            <div class="h-2 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                              <div class="h-full rounded-full bg-sky-400/80" style={{ width: `${Math.min(100, (insights.roleComparison.adv.follower.medianMonths / 66) * 100)}%` }} />
                            </div>
                          </div>
                        </div>
                      </div>

                      <div class="space-y-1.5 pt-2 border-t border-wcsNavy-100 dark:border-slate-700/70">
                        <p class="font-bold text-wcsNavy-700 dark:text-slate-200">→ All-Star</p>
                        <div class="space-y-1.5">
                          <div class="space-y-1">
                            <div class="flex justify-between tabular-nums font-semibold">
                              <span>Leader (n = {insights.roleComparison.als.leader.n})</span>
                              <span>{formatDurationYears(insights.roleComparison.als.leader.medianMonths, pubLocale)}</span>
                            </div>
                            <div class="h-2 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                              <div class="h-full rounded-full bg-teal-500" style={{ width: `${Math.min(100, (insights.roleComparison.als.leader.medianMonths / 66) * 100)}%` }} />
                            </div>
                          </div>
                          <div class="space-y-1">
                            <div class="flex justify-between tabular-nums font-semibold">
                              <span>Follower (n = {insights.roleComparison.als.follower.n})</span>
                              <span>{formatDurationYears(insights.roleComparison.als.follower.medianMonths, pubLocale)}</span>
                            </div>
                            <div class="h-2 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                              <div class="h-full rounded-full bg-teal-400/80" style={{ width: `${Math.min(100, (insights.roleComparison.als.follower.medianMonths / 66) * 100)}%` }} />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <p class="text-xs text-wcsNavy-500 dark:text-slate-400 leading-relaxed">
                      {pickPublic(
                        {
                          de: 'Kaum Unterschied: Leader und Follower erreichen die oberen Divisions praktisch gleich schnell.',
                          en: 'Virtually tied: Leaders and Followers reach the upper divisions at nearly the exact same pace.',
                          fr: 'Presque identique : Leaders et Followers atteignent les divisions supérieures au même rythme.',
                          pl: 'Niemal identycznie: Leaderzy i Followerzy dochodzą do wyższych dywizji w takim samym tempie.',
                        },
                        pubLocale,
                      )}
                    </p>
                  </article>

                  {/* Card 2: 2020 Rule Change */}
                  <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-4 shadow-xs">
                    <div class="space-y-1">
                      <span class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                        {pickPublic({ de: 'Regelwerk', en: 'Rule change', fr: 'Règlement', pl: 'Przepisy' }, pubLocale)}
                      </span>
                      <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                        {insights.ruleChange2020.oldThreshold} → {insights.ruleChange2020.newThreshold} ADV Pts (2020)
                      </h3>
                    </div>

                    <div class="grid grid-cols-2 gap-3 pt-1">
                      <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-900/80 p-3.5 text-center space-y-1">
                        <p class="text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400">
                          {pickPublic({ de: 'Vor 2020', en: 'Pre-2020', fr: 'Avant 2020', pl: 'Przed 2020' }, pubLocale)}
                        </p>
                        <p class="text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                          {insights.ruleChange2020.pre2020.medianPts}
                        </p>
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                          pts · n = {insights.ruleChange2020.pre2020.n}
                        </p>
                      </div>
                      <div class="rounded-2xl bg-teal-500/10 border border-teal-500/35 p-3.5 text-center space-y-1">
                        <p class="text-[11px] font-bold text-teal-800 dark:text-teal-300">2020+</p>
                        <p class="text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                          {insights.ruleChange2020.post2020.medianPts}
                        </p>
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                          pts · n = {insights.ruleChange2020.post2020.n}
                        </p>
                      </div>
                    </div>

                    <p class="text-xs text-wcsNavy-500 dark:text-slate-400 leading-relaxed">
                      {pickPublic(
                        {
                          de: '2020 hob die WSDC die Aufstiegsschwelle von Advanced zu All-Star von 45 auf 60 Punkte an — das zeigt sich sofort im Median der gesammelten ADV-Punkte beim ersten All-Star-Punkt.',
                          en: 'In 2020, the WSDC raised the Advanced-to-All-Star threshold from 45 to 60 points — clearly visible in the median ADV points held at a dancer’s first All-Star point.',
                          fr: 'En 2020, la WSDC a relevé le seuil Advanced vers All-Star de 45 à 60 points — un saut immédiatement visible dans les données.',
                          pl: 'W 2020 r. WSDC podniosła próg z Advanced do All-Star z 45 do 60 punktów — dokładnie widać to w medianie zgromadzonych punktów ADV.',
                        },
                        pubLocale,
                      )}
                    </p>
                  </article>

                  {/* Card 3: Dual-Role Pros */}
                  <article class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-4 shadow-xs">
                    <div class="space-y-1">
                      <span class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                        {pickPublic({ de: 'Nebenrolle', en: 'Secondary role', fr: 'Double rôle', pl: 'Druga rola' }, pubLocale)}
                      </span>
                      <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                        {pickPublic(
                          { de: 'Dual-Role-Pros', en: 'Dual-Role Pros', fr: 'Pros en double rôle', pl: 'Prosi w dwóch rolach' },
                          pubLocale,
                        )}
                      </h3>
                    </div>

                    <div class="space-y-3.5 text-xs">
                      <div class="space-y-1.5">
                        <div class="flex justify-between items-baseline">
                          <span class="font-bold text-wcsNavy-800 dark:text-slate-200">
                            {pickPublic({ de: 'Eigene Punkte in Nebenrolle', en: 'Points in secondary role', fr: 'Points en rôle secondaire', pl: 'Punkty w drugiej roli' }, pubLocale)}
                          </span>
                          <span class="text-lg font-extrabold tabular-nums text-teal-700 dark:text-teal-300">
                            {formatPct(insights.dualRole.pctWithSecondaryPoints, pubLocale)}
                          </span>
                        </div>
                        <div class="h-2.5 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                          <div
                            class="h-full rounded-full bg-teal-500"
                            style={{ width: `${insights.dualRole.pctWithSecondaryPoints}%` }}
                          />
                        </div>
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                          {insights.dualRole.withSecondaryPoints} / {insights.totalPros} Pros
                        </p>
                      </div>

                      <div class="space-y-1.5">
                        <div class="flex justify-between items-baseline">
                          <span class="font-bold text-wcsNavy-800 dark:text-slate-200">
                            {pickPublic({ de: 'Nebenrolle Advanced oder höher', en: 'Secondary Advanced or higher', fr: 'Secondaire Advanced ou plus', pl: 'Druga rola Advanced+' }, pubLocale)}
                          </span>
                          <span class="text-lg font-extrabold tabular-nums text-amber-700 dark:text-amber-300">
                            {formatPct(insights.dualRole.pctSecondaryAdvPlus, pubLocale)}
                          </span>
                        </div>
                        <div class="h-2.5 rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-900 overflow-hidden">
                          <div
                            class="h-full rounded-full bg-amber-500"
                            style={{ width: `${insights.dualRole.pctSecondaryAdvPlus}%` }}
                          />
                        </div>
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                          {insights.dualRole.secondaryAdvPlus} / {insights.totalPros} Pros
                        </p>
                      </div>
                    </div>

                    <p class="text-xs text-wcsNavy-500 dark:text-slate-400 leading-relaxed">
                      {pickPublic(
                        {
                          de: 'Fast jede:r vierte Pro sammelt eigene Turnierpunkte in beiden Rollen.',
                          en: 'Nearly one in four touring Pros earns official WSDC points in both roles.',
                          fr: 'Près d’un Pro sur quatre décroche des points officiels dans les deux rôles.',
                          pl: 'Blisko co czwarty Pro zdobywa oficjalne punkty WSDC w obu rolach.',
                        },
                        pubLocale,
                      )}
                    </p>
                  </article>
                </div>
              </section>

              {/* Section 5: Honest Methodology & Context */}
              <section
                id="methodology"
                class="scroll-mt-32 sm:scroll-mt-36 rounded-3xl bg-wcsNavy-50/90 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 space-y-4"
              >
                <div class="flex items-center gap-2.5">
                  <span
                    class="text-wcsPink-500 dark:text-wcsPink-400 shrink-0 inline-flex [&>svg]:w-5 [&>svg]:h-5"
                    dangerouslySetInnerHTML={{ __html: INFO_ICON_SVG }}
                  />
                  <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      {
                        de: 'Methodik & ehrliche Einordnung',
                        en: 'Methodology & Honest Context',
                        fr: 'Méthodologie & contexte honnête',
                        pl: 'Metodologia i uczciwy kontekst',
                      },
                      pubLocale,
                    )}
                  </h2>
                </div>

                <ul class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                  <li class="rounded-2xl bg-white/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700/60 p-4 space-y-1">
                    <p class="font-extrabold text-wcsNavy-900 dark:text-white">
                      {pickPublic({ de: 'Pro-Kohorte ≠ Durchschnittstänzer:in', en: 'Pro cohort ≠ average dancer', fr: 'Cohorte Pro ≠ danseur moyen', pl: 'Kohorta Pro ≠ przeciętny tancerz' }, pubLocale)}
                    </p>
                    <p>
                      {pickPublic(
                        {
                          de: `Enthält ${insights.byHighestDivision.CHMP} Champions, ${insights.byHighestDivision.ALS} All-Stars und ${insights.byHighestDivision.ADV} Advanced-Pros — ein klassischer Selection & Survivorship Bias. Aus Fairness gegenüber der WSDC-Registry crawlen wir keine ~30.000 Einzelprofile.`,
                          en: `Covers ${insights.byHighestDivision.CHMP} Champions, ${insights.byHighestDivision.ALS} All-Stars, and ${insights.byHighestDivision.ADV} Advanced Pros — a clear selection and survivorship bias. Out of respect for the WSDC registry, we do not bulk-crawl ~30,000 profiles.`,
                          fr: `Regroupe ${insights.byHighestDivision.CHMP} Champions, ${insights.byHighestDivision.ALS} All-Stars et ${insights.byHighestDivision.ADV} Advanced — un biais de sélection assumé. Par respect pour le registre WSDC, aucun scraping massif n’est effectué.`,
                          pl: `Obejmuje ${insights.byHighestDivision.CHMP} Championów, ${insights.byHighestDivision.ALS} All-Stars i ${insights.byHighestDivision.ADV} Advanced — to świadomy błąd doboru i przeżywalności. Z szacunku dla rejestru WSDC nie pobieramy masowo ~30 000 profili.`,
                        },
                        pubLocale,
                      )}
                    </p>
                  </li>
                  <li class="rounded-2xl bg-white/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700/60 p-4 space-y-1">
                    <p class="font-extrabold text-wcsNavy-900 dark:text-white">
                      {pickPublic({ de: 'Erster WSDC-Punkt ≠ erster Tanztag', en: 'First WSDC point ≠ first dance class', fr: 'Premier point WSDC ≠ premier cours', pl: 'Pierwszy punkt WSDC ≠ pierwszy dzień tańca' }, pubLocale)}
                    </p>
                    <p>
                      {pickPublic(
                        {
                          de: 'Die WSDC-Uhr startet erst mit dem ersten punktenden Jack-&-Jill-Finale. Vorherige Trainingsjahre, Socials und punktelose Prelims stehen nicht in der Registry.',
                          en: 'The WSDC clock only starts with a dancer’s first scoring Jack & Jill final. Prior classes, social dancing, and non-scoring prelims do not appear in the registry.',
                          fr: 'Le compteur WSDC démarre uniquement lors de la première finale primée. Les années de cours, de socials et les préliminaires sans points n’y figurent pas.',
                          pl: 'Zegar WSDC rusza dopiero od pierwszego punktowanego finału Jack & Jill. Wcześniejsze kursy, sociale i eliminacje bez punktów nie są widoczne w rejestrze.',
                        },
                        pubLocale,
                      )}
                    </p>
                  </li>
                  <li class="rounded-2xl bg-white/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700/60 p-4 space-y-1">
                    <p class="font-extrabold text-wcsNavy-900 dark:text-white">
                      {pickPublic({ de: 'Bereinigung & Ausschlüsse', en: 'Clean cohort exclusions', fr: 'Nettoyage de la cohorte', pl: 'Wykluczenia metodologiczne' }, pubLocale)}
                    </p>
                    <p>
                      {pickPublic(
                        {
                          de: `Ausgeschlossen: ${insights.leftCensoredExcluded} Left-Censoring-Fälle (erster Eintrag erst ab INT+), ${insights.legacyChmpBeforeAlsExcluded} historische Legenden mit CHMP/INV vor erstem All-Star-Punkt sowie Starts vor 2008 bei ADV/ALS/CHMP.`,
                          en: `Excluded: ${insights.leftCensoredExcluded} left-censored histories (first entry at INT or higher), ${insights.legacyChmpBeforeAlsExcluded} historical legends with CHMP/INV before their first All-Star point, and pre-2008 starts for ADV/ALS/CHMP.`,
                          fr: `Exclus : ${insights.leftCensoredExcluded} profils censurés à gauche (entrée à INT+), ${insights.legacyChmpBeforeAlsExcluded} légendes avec CHMP/INV avant All-Star et les débuts antérieurs à 2008 pour ADV/ALS/CHMP.`,
                          pl: `Wykluczone: ${insights.leftCensoredExcluded} historii cenzurowanych lewostronnie (wejście od INT+), ${insights.legacyChmpBeforeAlsExcluded} legend z CHMP/INV przed All-Star oraz starty sprzed 2008 r. dla ADV/ALS/CHMP.`,
                        },
                        pubLocale,
                      )}
                    </p>
                  </li>
                  <li class="rounded-2xl bg-white/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700/60 p-4 space-y-1">
                    <p class="font-extrabold text-wcsNavy-900 dark:text-white">
                      {pickPublic({ de: 'Quelle & Static-First', en: 'Source & Static-First', fr: 'Source & Static-First', pl: 'Źródło i Static-First' }, pubLocale)}
                    </p>
                    <p>
                      {pickPublic(
                        {
                          de: `Offizielle WSDC Points Registry (${formatIsoDateShort(insights.generatedAt, pubLocale)}). Alle Kennzahlen werden direkt aus dem wöchentlichen statischen Export berechnet — 0 Live-Datenbankabfragen.`,
                          en: `Official WSDC Points Registry (${formatIsoDateShort(insights.generatedAt, pubLocale)}). All stats are computed directly from the weekly static export — zero live database queries.`,
                          fr: `Registre officiel WSDC Points (${formatIsoDateShort(insights.generatedAt, pubLocale)}). Tous les chiffres proviennent de l’export statique hebdomadaire — zéro requête en direct.`,
                          pl: `Oficjalny rejestr WSDC Points (${formatIsoDateShort(insights.generatedAt, pubLocale)}). Wszystkie liczby liczone są z cotygodniowego statycznego eksportu — zero zapytań do bazy na żywo.`,
                        },
                        pubLocale,
                      )}
                    </p>
                  </li>
                </ul>
              </section>
            </>
          )}

          {/* Explore Further CTAs */}
          <section class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {[
              {
                href: prosHref,
                label: pickPublic({ de: '200+ Pro-Kurven entdecken', en: 'Explore 200+ Pro curves', fr: 'Explorer 200+ profils Pro', pl: 'Zobacz 200+ krzywych Pro' }, pubLocale),
                sub: pickPublic({ de: 'Einzelne WSDC-Verläufe & Videos', en: 'Individual WSDC timelines & videos', fr: 'Courbes WSDC individuelles & vidéos', pl: 'Indywidualne historie WSDC i wideo' }, pubLocale),
              },
              {
                href: wsdcHref,
                label: pickPublic({ de: 'WSDC-Festivals weltweit', en: 'WSDC festivals worldwide', fr: 'Festivals WSDC dans le monde', pl: 'Festiwale WSDC na świecie' }, pubLocale),
                sub: pickPublic({ de: 'Nächste Turniere & Termine', en: 'Upcoming events & dates', fr: 'Prochains événements & dates', pl: 'Nadchodzące wydarzenia i daty' }, pubLocale),
              },
              {
                href: insightsHref,
                label: pickPublic({ de: 'Alle Daten-Insights', en: 'All Data Insights', fr: 'Tous les insights', pl: 'Wszystkie analizy' }, pubLocale),
                sub: pickPublic({ de: 'Zur Übersicht der Data Stories', en: 'Back to the Data Stories hub', fr: 'Retour au hub Data Stories', pl: 'Powrót do listy analiz' }, pubLocale),
              },
              {
                href: noviceHref,
                label: pickPublic(
                  {
                    de: 'Data Story #3: Novice Hell',
                    en: 'Data Story #3: Novice Hell',
                    fr: 'Data Story #3 : Novice Hell',
                    pl: 'Data Story #3: Novice Hell',
                  },
                  pubLocale,
                ),
                sub: pickPublic(
                  {
                    de: 'Wie lange dauert Novice wirklich? (28.476 Tänzer:innen)',
                    en: 'How long does Novice really take? (28,476 dancers)',
                    fr: 'Combien de temps dure vraiment Novice ? (28 476 danseurs)',
                    pl: 'Ile naprawdę trwa Novice? (28 476 tancerzy)',
                  },
                  pubLocale,
                ),
              },
            ].map((cta) => (
              <a
                key={cta.href}
                href={cta.href}
                class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-5 transition-colors flex items-center justify-between gap-3 group shadow-xs"
              >
                <div class="min-w-0">
                  <p class="text-sm font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors">
                    {cta.label}
                  </p>
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">{cta.sub}</p>
                </div>
                <span class="text-wcsPink-500 font-bold shrink-0" aria-hidden="true">→</span>
              </a>
            ))}
          </section>
        </div>
      </main>

      <Footer isSubpage />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
      <TeaserVideoModal
        open={videoModalOpen}
        video={WSDC_PROGRESSION_VIDEO}
        onClose={() => setVideoModalOpen(false)}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
      />
    </div>
  );
}
