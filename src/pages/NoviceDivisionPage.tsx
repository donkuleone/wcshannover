import { useEffect, useState } from 'preact/hooks';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { BpmModal } from '../components/BpmModal.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { INSIGHTS_CHART_ICON_PATH, INFO_ICON_SVG } from '../lib/brandIcons.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  pickPublic,
  type PublicLocale,
} from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { formatInteger } from '../lib/wsdcInsights.ts';
import type {
  WsdcCommunityInsightsPayload,
  YearlyDivisionStackPoint,
} from '../lib/wsdcCommunityInsights.ts';

function formatMonths(months: number, locale: PublicLocale): string {
  const num = Number.isInteger(months)
    ? String(months)
    : months.toFixed(1).replace('.', locale === 'en' ? '.' : ',');
  return pickPublic(
    {
      de: `${num} Mon.`,
      en: `${num} mo`,
      fr: `${num} mois`,
      pl: `${num} mies.`,
    },
    locale,
  );
}

function formatPct(value: number, locale: PublicLocale): string {
  const formatted = value.toFixed(1).replace('.', locale === 'en' ? '.' : ',');
  return `${formatted}%`;
}

function formatYearsFromMonths(months: number, locale: PublicLocale): string {
  const yrs = (months / 12).toFixed(1).replace('.', locale === 'en' ? '.' : ',');
  return pickPublic(
    {
      de: `${yrs} J.`,
      en: `${yrs} yrs`,
      fr: `${yrs} ans`,
      pl: `${yrs} lat`,
    },
    locale,
  );
}

const DIV_KEYS = ['NEW', 'NOV', 'INT', 'ADV', 'ALS', 'CHMP'] as const;
type DivKey = (typeof DIV_KEYS)[number];

const DIV_META: Record<DivKey, { label: string; bar: string; badge: string }> = {
  NEW: {
    label: 'Newcomer',
    bar: 'bg-slate-400 dark:bg-slate-500',
    badge: 'bg-slate-200/80 text-slate-800 dark:bg-slate-700/70 dark:text-slate-200',
  },
  NOV: {
    label: 'Novice',
    bar: 'bg-emerald-500 dark:bg-emerald-400',
    badge: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
  },
  INT: {
    label: 'Intermediate',
    bar: 'bg-indigo-500 dark:bg-indigo-400',
    badge: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-300',
  },
  ADV: {
    label: 'Advanced',
    bar: 'bg-sky-500 dark:bg-sky-400',
    badge: 'bg-sky-500/15 text-sky-800 dark:text-sky-300',
  },
  ALS: {
    label: 'All-Star',
    bar: 'bg-teal-500 dark:bg-teal-400',
    badge: 'bg-teal-500/15 text-teal-800 dark:text-teal-300',
  },
  CHMP: {
    label: 'Champion',
    bar: 'bg-amber-500 dark:bg-amber-400',
    badge: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
};

const HIST_LABELS: Record<'lt6m' | '6to12m' | '1to2y' | '2to3y' | '3yPlus', Record<PublicLocale, string>> = {
  lt6m: { de: 'Unter 6 Mon.', en: 'Under 6 mo', fr: 'Moins de 6 mois', pl: 'Poniżej 6 mies.' },
  '6to12m': { de: '6–12 Mon.', en: '6–12 mo', fr: '6–12 mois', pl: '6–12 mies.' },
  '1to2y': { de: '1–2 Jahre', en: '1–2 years', fr: '1–2 ans', pl: '1–2 lata' },
  '2to3y': { de: '2–3 Jahre', en: '2–3 years', fr: '2–3 ans', pl: '2–3 lata' },
  '3yPlus': { de: 'Über 3 Jahre', en: 'Over 3 years', fr: 'Plus de 3 ans', pl: 'Ponad 3 lata' },
};

const FREQ_LABELS: Record<'low' | 'moderate' | 'high', Record<PublicLocale, string>> = {
  low: {
    de: 'Selten unterwegs (~1,6 Finals/J.)',
    en: 'Occasional (~1.6 finals/yr)',
    fr: 'Occasionnel (~1,6 finales/an)',
    pl: 'Rzadko (~1,6 finału/rok)',
  },
  moderate: {
    de: 'Normal unterwegs (~3,4 Finals/J.)',
    en: 'Steady (~3.4 finals/yr)',
    fr: 'Régulier (~3,4 finales/an)',
    pl: 'Regularnie (~3,4 finału/rok)',
  },
  high: {
    de: 'Sehr häufig unterwegs (~6,8 Finals/J.)',
    en: 'Frequent (~6.8 finals/yr)',
    fr: 'Très actif (~6,8 finales/an)',
    pl: 'Bardzo często (~6,8 finału/rok)',
  },
};

function useCommunityInsights(): { data: WsdcCommunityInsightsPayload | null; failed: boolean } {
  const [data, setData] = useState<WsdcCommunityInsightsPayload | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/data/wsdc-community-insights.json')
      .then((res) => (res.ok ? (res.json() as Promise<WsdcCommunityInsightsPayload>) : null))
      .then((payload) => {
        if (!active) return;
        if (!payload) {
          setFailed(true);
          return;
        }
        setData(payload);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  return { data, failed };
}

export function NoviceDivisionPage() {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const { data, failed } = useCommunityInsights();
  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [methodologyOpen, setMethodologyOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    if (!data || data.yearlyDivisionStack.length === 0) return;
    const latest = data.yearlyDivisionStack[data.yearlyDivisionStack.length - 1].year;
    setSelectedYear((prev) =>
      data.yearlyDivisionStack.some((entry) => entry.year === prev) ? prev : latest,
    );
  }, [data]);

  const homeHref = getLocalizedRoute('home', locale);
  const insightsHref = getLocalizedRoute('insights', locale);
  const story1Href = getLocalizedRoute('wsdcProgression', locale);
  const prosHref = getLocalizedRoute('pros', locale);
  const wsdcHref = getLocalizedRoute('wsdc', locale);

  const stack = data?.yearlyDivisionStack ?? [];
  const minYear = stack.length > 0 ? stack[0].year : 2012;
  const maxYear = stack.length > 0 ? stack[stack.length - 1].year : 2026;
  const yearEntry: YearlyDivisionStackPoint | null =
    stack.find((e) => e.year === selectedYear) ?? stack[stack.length - 1] ?? null;

  const yearTotalDiv = yearEntry
    ? DIV_KEYS.reduce((sum, k) => sum + (yearEntry.byDivision[k] ?? 0), 0)
    : 0;

  const overall = data?.noviceProgression.overall ?? null;
  const leader = data?.noviceProgression.byRole.leader ?? null;
  const follower = data?.noviceProgression.byRole.follower ?? null;
  const mature = data?.noviceProgression.matureCohortOutcomes.overall ?? null;
  const cohorts = data?.noviceProgression.byCohort ?? [];
  const transitions = data?.allDivisionTransitions ?? [];
  const novToIntFreq =
    data?.eventSizeAndFrequency.find((m) => m.milestone === 'INT')?.byFrequency ?? [];
  const macroRegions = (data?.regionalAllStarAndProgression.byMacroRegion ?? []).filter((r) =>
    ['NA', 'EU', 'APAC'].includes(r.key),
  );
  const usSubRegions = data?.regionalAllStarAndProgression.byUsSubRegion ?? [];

  const maxHistPct = overall
    ? Math.max(...overall.histogram.map((h) => h.pct), 1)
    : 35;
  const maxTransitionMonths = transitions.length
    ? Math.max(...transitions.map((t) => t.medianMonths), 1)
    : 40;
  const maxFreqMonths = novToIntFreq.length
    ? Math.max(...novToIntFreq.map((f) => f.medianMonths), 1)
    : 40;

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
              <a
                href={insightsHref}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {pickPublic({ de: 'Daten-Insights', en: 'Insights', fr: 'Insights', pl: 'Analizy' }, pubLocale)}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                Novice Hell
              </span>
            </nav>

            <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300 border border-wcsPink-200/80 dark:border-wcsPink-800/70">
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
                    de: 'Data Story #3 · Gesamte WSDC-Registry',
                    en: 'Data Story #3 · Full WSDC Registry',
                    fr: 'Data Story #3 · Registre WSDC complet',
                    pl: 'Data Story #3 · Pełny rejestr WSDC',
                  },
                  pubLocale,
                )}
              </span>
            </div>

            <div class="space-y-3 max-w-3xl">
              <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                {pickPublic(
                  {
                    de: 'Novice Hell: Wie lange dauert Novice wirklich?',
                    en: 'Novice Hell: How Long Does Novice Really Take?',
                    fr: 'Novice Hell : combien de temps dure vraiment Novice ?',
                    pl: 'Novice Hell: ile naprawdę trwa droga przez Novice?',
                  },
                  pubLocale,
                )}
              </h1>
              <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                {pickPublic(
                  {
                    de: 'Die meistgestellte Frage aus unserer Community — beantwortet ohne Bauchgefühl, sondern mit den anonymen Punkthistorien aller 28.476 registrierten WSDC-Tänzer:innen.',
                    en: 'The #1 question from our community — answered not with guesswork, but with the anonymized point histories of all 28,476 registered WSDC dancers.',
                    fr: 'La question n°1 de la communauté — analysée sans idées reçues, à partir des historiques anonymisés des 28 476 danseurs inscrits au registre WSDC.',
                    pl: 'Najczęstsze pytanie społeczności — bez zgadywania, na podstawie zanonimizowanych historii punktowych wszystkich 28 476 tancerzy WSDC.',
                  },
                  pubLocale,
                )}
              </p>
            </div>
          </div>
        </section>

        <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
          {failed && !data && (
            <div class="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 p-4 text-sm text-amber-900 dark:text-amber-200">
              {pickPublic(
                {
                  de: 'Die Aggregatdaten konnten gerade nicht geladen werden. Bitte lade die Seite kurz neu.',
                  en: 'The aggregated dataset could not be loaded right now. Please refresh the page.',
                  fr: 'Les données agrégées n’ont pas pu être chargées. Merci de recharger la page.',
                  pl: 'Nie udało się teraz wczytać zagregowanych danych. Odśwież stronę.',
                },
                pubLocale,
              )}
            </div>
          )}

          {/* Top 4 Headline KPIs */}
          <section
            aria-label={pickPublic({ de: 'Wichtigste Kennzahlen', en: 'Key numbers', fr: 'Chiffres clés', pl: 'Najważniejsze liczby' }, pubLocale)}
            class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
          >
            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 shadow-sm space-y-1.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                {pickPublic({ de: 'Anteil in Novice', en: 'Share in Novice', fr: 'Part en Novice', pl: 'Udział w Novice' }, pubLocale)}
              </p>
              <p class="text-3xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
                {data ? formatPct(data.overview.noviceShareAllPct, pubLocale) : '64.2%'}
              </p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                {pickPublic(
                  {
                    de: `${formatInteger(data?.overview.noviceCountAll ?? 18272, pubLocale)} von ${formatInteger(data?.overview.totalDancers ?? 28476, pubLocale)} Tänzer:innen`,
                    en: `${formatInteger(data?.overview.noviceCountAll ?? 18272, pubLocale)} of ${formatInteger(data?.overview.totalDancers ?? 28476, pubLocale)} dancers`,
                    fr: `${formatInteger(data?.overview.noviceCountAll ?? 18272, pubLocale)} sur ${formatInteger(data?.overview.totalDancers ?? 28476, pubLocale)} danseurs`,
                    pl: `${formatInteger(data?.overview.noviceCountAll ?? 18272, pubLocale)} z ${formatInteger(data?.overview.totalDancers ?? 28476, pubLocale)} tancerzy`,
                  },
                  pubLocale,
                )}
              </p>
            </div>

            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 shadow-sm space-y-1.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                {pickPublic({ de: 'Typische Dauer bis INT', en: 'Typical time to INT', fr: 'Durée typique vers INT', pl: 'Typowy czas do INT' }, pubLocale)}
              </p>
              <p class="text-3xl font-extrabold tabular-nums text-wcsPink-600 dark:text-wcsPink-400">
                {overall ? formatMonths(overall.medianMonths, pubLocale) : formatMonths(16, pubLocale)}
              </p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                {pickPublic(
                  {
                    de: `Jeder Zweite · ${formatYearsFromMonths(overall?.medianMonths ?? 16, pubLocale)}`,
                    en: `Half of dancers · ${formatYearsFromMonths(overall?.medianMonths ?? 16, pubLocale)}`,
                    fr: `Un danseur sur deux · ${formatYearsFromMonths(overall?.medianMonths ?? 16, pubLocale)}`,
                    pl: `Połowa tancerzy · ${formatYearsFromMonths(overall?.medianMonths ?? 16, pubLocale)}`,
                  },
                  pubLocale,
                )}
              </p>
            </div>

            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 shadow-sm space-y-1.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                {pickPublic({ de: 'Typische Punkte-Finals', en: 'Typical scoring finals', fr: 'Finales primées typiques', pl: 'Typowe punktowane finały' }, pubLocale)}
              </p>
              <p class="text-3xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                {overall ? String(overall.medianFinals) : '5'}
              </p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                {pickPublic(
                  {
                    de: `${overall ? formatPct(overall.pctWithin4Finals, pubLocale) : '39,7%'} schaffen es in ≤ 4 Finals`,
                    en: `${overall ? formatPct(overall.pctWithin4Finals, pubLocale) : '39.7%'} move up in ≤ 4 finals`,
                    fr: `${overall ? formatPct(overall.pctWithin4Finals, pubLocale) : '39,7%'} montent en ≤ 4 finales`,
                    pl: `${overall ? formatPct(overall.pctWithin4Finals, pubLocale) : '39,7%'} awansuje w ≤ 4 finałach`,
                  },
                  pubLocale,
                )}
              </p>
            </div>

            <div class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 shadow-sm space-y-1.5">
              <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                {pickPublic({ de: 'Leader vs. Follower', en: 'Leader vs. Follower', fr: 'Leader vs. Follower', pl: 'Leader vs. Follower' }, pubLocale)}
              </p>
              <p class="text-3xl font-extrabold tabular-nums text-indigo-700 dark:text-indigo-400">
                {leader && follower ? `${leader.medianMonths} vs. ${follower.medianMonths}` : '16 vs. 16'}
              </p>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                {pickPublic(
                  {
                    de: 'Auf den Monat gleich im Median',
                    en: 'Identical median duration',
                    fr: 'Médiane identique au mois près',
                    pl: 'Identyczna mediana co do miesiąca',
                  },
                  pubLocale,
                )}
              </p>
            </div>
          </section>

          {/* Distribution & Plain-Language Milestones */}
          <section class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-6">
            <div class="space-y-2 max-w-3xl">
              <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Wie sich die Dauer von Novice nach Intermediate verteilt',
                    en: 'How long Novice to Intermediate actually takes',
                    fr: 'Répartition de la durée entre Novice et Intermediate',
                    pl: 'Rozkład czasu przejścia z Novice do Intermediate',
                  },
                  pubLocale,
                )}
              </h2>
              <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic(
                  {
                    de: `Gemessen vom ersten Novice-Punkt bis zum ersten Intermediate-Punkt bei ${formatInteger(overall?.n ?? 5781, pubLocale)} Aufsteiger:innen. Die große Mitte braucht 1 bis 2 Jahre — aber die Streuung erklärt, warum sich Novice für viele deutlich länger anfühlt.`,
                    en: `Measured from the first Novice point to the first Intermediate point across ${formatInteger(overall?.n ?? 5781, pubLocale)} dancers who moved up. Most take 1–2 years — and the wide tail explains why Novice can feel endless.`,
                    fr: `Mesuré du premier point Novice au premier point Intermediate chez ${formatInteger(overall?.n ?? 5781, pubLocale)} danseurs promus. La majorité met 1 à 2 ans — mais la longue traîne explique le ressenti de « Novice Hell ».`,
                    pl: `Mierzone od pierwszego punktu Novice do pierwszego punktu Intermediate u ${formatInteger(overall?.n ?? 5781, pubLocale)} tancerzy, którzy awansowali. Większość potrzebuje 1–2 lat, ale długi ogon tłumaczy poczucie utknięcia.`,
                  },
                  pubLocale,
                )}
              </p>
            </div>

            {overall && (
              <>
                <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4 space-y-1">
                    <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic({ de: 'Das schnellste Viertel', en: 'Fastest quarter', fr: 'Le quart le plus rapide', pl: 'Najszybsza czwarta część' }, pubLocale)}
                    </p>
                    <p class="text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      ≤ {formatMonths(overall.p25Months, pubLocale)}
                    </p>
                  </div>
                  <div class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4 space-y-1">
                    <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic({ de: 'Jeder Zweite (Mitte)', en: 'Half of dancers', fr: 'Un sur deux (médiane)', pl: 'Co drugi tancerz' }, pubLocale)}
                    </p>
                    <p class="text-xl font-bold tabular-nums text-wcsPink-600 dark:text-wcsPink-400">
                      {formatMonths(overall.medianMonths, pubLocale)}
                    </p>
                  </div>
                  <div class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4 space-y-1">
                    <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic({ de: 'Drei von vier', en: 'Three out of four', fr: 'Trois sur quatre', pl: 'Trzech na czterech' }, pubLocale)}
                    </p>
                    <p class="text-xl font-bold tabular-nums text-sky-700 dark:text-sky-400">
                      ≤ {formatMonths(overall.p75Months, pubLocale)}
                    </p>
                  </div>
                  <div class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4 space-y-1">
                    <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic({ de: 'Jeder Zehnte braucht', en: 'One in ten takes', fr: 'Un sur dix met', pl: 'Co dziesiąty potrzebuje' }, pubLocale)}
                    </p>
                    <p class="text-xl font-bold tabular-nums text-amber-700 dark:text-amber-400">
                      ≥ {formatMonths(overall.p90Months, pubLocale)}
                    </p>
                  </div>
                </div>

                <div class="space-y-3 pt-2">
                  {overall.histogram.map((bin) => (
                    <div key={bin.key} class="space-y-1">
                      <div class="flex items-center justify-between text-xs sm:text-sm font-semibold">
                        <span class="text-wcsNavy-800 dark:text-slate-200">
                          {HIST_LABELS[bin.key][pubLocale]}
                        </span>
                        <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                          {formatPct(bin.pct, pubLocale)} · {formatInteger(bin.count, pubLocale)}
                        </span>
                      </div>
                      <div class="h-3.5 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                        <div
                          class={`h-full rounded-full transition-all ${
                            bin.key === '3yPlus'
                              ? 'bg-amber-500 dark:bg-amber-400'
                              : bin.key === '1to2y'
                                ? 'bg-wcsPink-500 dark:bg-wcsPink-400'
                                : 'bg-emerald-500 dark:bg-emerald-400'
                          }`}
                          style={{ width: `${Math.max(2, (bin.pct / maxHistPct) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          {/* Leader vs Follower + Mature Cohort Outcomes */}
          <section class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
              <div class="space-y-1.5">
                <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Der Mythos: Haben es Leader oder Follower schwerer?',
                      en: 'Leader vs. Follower: Is one role harder?',
                      fr: 'Leader vs. Follower : un rôle est-il plus dur ?',
                      pl: 'Leader vs. Follower: czy któraś rola ma trudniej?',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  {pickPublic(
                    {
                      de: 'In den Registry-Zahlen gibt es praktisch keinen Unterschied — beide Rollen liegen fast deckungsgleich.',
                      en: 'In the registry numbers, there is virtually no difference — both roles move at almost the exact same pace.',
                      fr: 'Dans les chiffres du registre, il n’y a quasiment aucune différence : les deux rôles avancent au même rythme.',
                      pl: 'W danych rejestru praktycznie nie ma różnicy — obie role idą niemal identycznym tempem.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>

              {leader && follower && (
                <div class="grid grid-cols-2 gap-4">
                  {[
                    { label: 'Leader', stats: leader, accent: 'text-sky-700 dark:text-sky-400' },
                    { label: 'Follower', stats: follower, accent: 'text-wcsPink-600 dark:text-wcsPink-400' },
                  ].map((item) => (
                    <div
                      key={item.label}
                      class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4 space-y-2"
                    >
                      <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                        {item.label} (n={formatInteger(item.stats.n, pubLocale)})
                      </p>
                      <p class={`text-2xl font-extrabold tabular-nums ${item.accent}`}>
                        {formatMonths(item.stats.medianMonths, pubLocale)}
                      </p>
                      <ul class="text-xs text-wcsNavy-600 dark:text-slate-300 space-y-1 tabular-nums">
                        <li>
                          {pickPublic({ de: 'Schnellstes Viertel', en: 'Fastest quarter', fr: 'Quart rapide', pl: 'Najszybsze 25%' }, pubLocale)}: ≤ {formatMonths(item.stats.p25Months, pubLocale)}
                        </li>
                        <li>
                          {pickPublic({ de: 'Jeder Zehnte', en: 'One in ten', fr: 'Un sur dix', pl: 'Co dziesiąty' }, pubLocale)}: ≥ {formatMonths(item.stats.p90Months, pubLocale)}
                        </li>
                        <li>
                          {pickPublic({ de: 'Über 3 Jahre', en: 'Over 3 years', fr: 'Plus de 3 ans', pl: 'Ponad 3 lata' }, pubLocale)}: {formatPct(item.stats.pctOver3Years, pubLocale)}
                        </li>
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
              <div class="space-y-1.5">
                <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Was wurde aus einem „reifen“ Jahrgang (2015–2019)?',
                      en: 'What happened to the 2015–2019 Novice class?',
                      fr: 'Que devient la promotion Novice 2015–2019 ?',
                      pl: 'Co stało się z rocznikiem Novice 2015–2019?',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  {pickPublic(
                    {
                      de: `Hier zählen nicht nur Aufsteiger:innen, sondern alle ${formatInteger(mature?.n ?? 4480, pubLocale)} Tänzer:innen, die zwischen 2015 und 2019 ihren ersten Novice-Punkt geholt haben.`,
                      en: `This counts not only graduates, but all ${formatInteger(mature?.n ?? 4480, pubLocale)} dancers who earned their first Novice point between 2015 and 2019.`,
                      fr: `Ici, on compte les ${formatInteger(mature?.n ?? 4480, pubLocale)} danseurs ayant obtenu leur premier point Novice entre 2015 et 2019 — pas seulement ceux qui sont montés.`,
                      pl: `Tutaj liczymy wszystkich ${formatInteger(mature?.n ?? 4480, pubLocale)} tancerzy, którzy zdobyli pierwszy punkt Novice w latach 2015–2019.`,
                    },
                    pubLocale,
                  )}
                </p>
              </div>

              {mature && (
                <div class="space-y-4">
                  <div class="flex h-6 w-full rounded-full overflow-hidden">
                    <div
                      class="bg-emerald-500 dark:bg-emerald-400"
                      style={{ width: `${mature.graduatedPct}%` }}
                      title={`Graduated: ${mature.graduatedPct}%`}
                    />
                    <div
                      class="bg-sky-500 dark:bg-sky-400"
                      style={{ width: `${mature.stillActiveNovicePct}%` }}
                      title={`Still active in Novice: ${mature.stillActiveNovicePct}%`}
                    />
                    <div
                      class="bg-slate-400 dark:bg-slate-500"
                      style={{ width: `${mature.stoppedInNovicePct}%` }}
                      title={`Paused or stopped: ${mature.stoppedInNovicePct}%`}
                    />
                  </div>

                  <div class="space-y-2.5 text-sm">
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-2 text-wcsNavy-700 dark:text-slate-200">
                        <span class="w-3 h-3 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                        {pickPublic({ de: 'Nach Intermediate (oder höher) aufgestiegen', en: 'Moved up to Intermediate or higher', fr: 'Montés en Intermediate ou plus', pl: 'Awans do Intermediate lub wyżej' }, pubLocale)}
                      </span>
                      <span class="font-bold tabular-nums">{formatPct(mature.graduatedPct, pubLocale)}</span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-2 text-wcsNavy-700 dark:text-slate-200">
                        <span class="w-3 h-3 rounded-full bg-sky-500 dark:bg-sky-400 shrink-0" />
                        {pickPublic({ de: 'Noch heute aktiv in Novice', en: 'Still actively competing in Novice', fr: 'Toujours actifs en Novice', pl: 'Nadal aktywni w Novice' }, pubLocale)}
                      </span>
                      <span class="font-bold tabular-nums">{formatPct(mature.stillActiveNovicePct, pubLocale)}</span>
                    </div>
                    <div class="flex items-center justify-between gap-2">
                      <span class="inline-flex items-center gap-2 text-wcsNavy-700 dark:text-slate-200">
                        <span class="w-3 h-3 rounded-full bg-slate-400 dark:bg-slate-500 shrink-0" />
                        {pickPublic(
                          {
                            de: `Pausiert / aufgehört (typ. ${mature.stoppedMedianPoints} Punkte aus ${mature.stoppedMedianFinals} Finals)`,
                            en: `Paused / stopped (typical: ${mature.stoppedMedianPoints} pts in ${mature.stoppedMedianFinals} finals)`,
                            fr: `En pause / arrêtés (typ. ${mature.stoppedMedianPoints} pts en ${mature.stoppedMedianFinals} finales)`,
                            pl: `Przerwa / koniec (typ. ${mature.stoppedMedianPoints} pkt w ${mature.stoppedMedianFinals} finałach)`,
                          },
                          pubLocale,
                        )}
                      </span>
                      <span class="font-bold tabular-nums">{formatPct(mature.stoppedInNovicePct, pubLocale)}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Interactive Year Slider: Division Stack & Dual-Role Wave */}
          <section class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-6">
            <div class="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div class="space-y-1.5 max-w-2xl">
                <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: `Die lebendige Divisions-Pyramide (${minYear}–${maxYear})`,
                      en: `The living division pyramid (${minYear}–${maxYear})`,
                      fr: `La pyramide des divisions (${minYear}–${maxYear})`,
                      pl: `Żywa piramida dywizji (${minYear}–${maxYear})`,
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: 'Ziehe den Regler und sieh, wie stark die aktive Turnierszene gewachsen ist — und wie der Dual-Role-Anteil seit 2022 explodiert.',
                      en: 'Move the slider to watch active competitors grow — and see dual-role dancing surge since 2022.',
                      fr: 'Faites glisser le curseur pour voir la scène active grandir — et le double rôle exploser depuis 2022.',
                      pl: 'Przesuń suwak i zobacz, jak rośnie aktywna scena — i jak od 2022 r. rośnie taniec w obu rolach.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
              {yearEntry && (
                <div class="rounded-2xl bg-wcsNavy-100/90 dark:bg-wcsNavy-900/80 px-4 py-2.5 text-right shrink-0">
                  <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic({ de: 'Gewähltes Jahr', en: 'Selected year', fr: 'Année choisie', pl: 'Wybrany rok' }, pubLocale)}
                  </p>
                  <p class="text-2xl font-extrabold tabular-nums text-wcsPink-600 dark:text-wcsPink-400">
                    {yearEntry.year}
                  </p>
                </div>
              )}
            </div>

            {yearEntry && (
              <div class="space-y-5">
                <div class="space-y-2">
                  <input
                    type="range"
                    min={minYear}
                    max={maxYear}
                    step={1}
                    value={yearEntry.year}
                    onInput={(e) => {
                      const val = Number((e.currentTarget as HTMLInputElement).value);
                      setSelectedYear(val);
                      trackUmamiEvent('Insights-Filter', { seite: 'novice-division', jahr: String(val) });
                    }}
                    aria-label={pickPublic({ de: 'Jahr auswählen', en: 'Select year', fr: 'Choisir une année', pl: 'Wybierz rok' }, pubLocale)}
                    class="w-full accent-wcsPink-500 cursor-pointer"
                  />
                  <div class="flex justify-between text-xs font-semibold tabular-nums text-wcsNavy-500 dark:text-slate-400">
                    <span>{minYear}</span>
                    <span>2019</span>
                    <span>2022</span>
                    <span>{maxYear}</span>
                  </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4">
                    <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic({ de: 'Aktive Tänzer:innen', en: 'Active dancers', fr: 'Danseurs actifs', pl: 'Aktywni tancerze' }, pubLocale)}
                    </p>
                    <p class="text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                      {formatInteger(yearEntry.activeDancers, pubLocale)}
                    </p>
                  </div>
                  <div class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 p-4">
                    <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic({ de: 'Punkte-Finals in diesem Jahr', en: 'Scoring finals that year', fr: 'Finales primées cette année', pl: 'Punktowane finały w tym roku' }, pubLocale)}
                    </p>
                    <p class="text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                      {formatInteger(yearEntry.scoringFinals, pubLocale)}
                    </p>
                  </div>
                  <div class="rounded-2xl bg-wcsPink-500/10 dark:bg-wcsPink-500/15 border border-wcsPink-500/20 p-4">
                    <p class="text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300">
                      {pickPublic({ de: 'Dual-Role (beide Rollen)', en: 'Dual-role (both roles)', fr: 'Double rôle', pl: 'Podwójna rola' }, pubLocale)}
                    </p>
                    <p class="text-2xl font-extrabold tabular-nums text-wcsPink-700 dark:text-wcsPink-300">
                      {formatPct(yearEntry.dualRoleSharePct, pubLocale)}{' '}
                      <span class="text-sm font-semibold">
                        ({formatInteger(yearEntry.dualRoleCount, pubLocale)})
                      </span>
                    </p>
                  </div>
                </div>

                <div class="space-y-2.5">
                  {DIV_KEYS.map((key) => {
                    const count = yearEntry.byDivision[key] ?? 0;
                    const share = yearTotalDiv > 0 ? (count / yearTotalDiv) * 100 : 0;
                    return (
                      <div key={key} class="space-y-1">
                        <div class="flex items-center justify-between text-xs sm:text-sm">
                          <span class={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${DIV_META[key].badge}`}>
                            {DIV_META[key].label}
                          </span>
                          <span class="font-semibold tabular-nums text-wcsNavy-700 dark:text-slate-200">
                            {formatInteger(count, pubLocale)} ({formatPct(share, pubLocale)})
                          </span>
                        </div>
                        <div class="h-3 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                          <div
                            class={`h-full rounded-full transition-all duration-300 ${DIV_META[key].bar}`}
                            style={{ width: `${Math.max(1, share * 1.6)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* All Transitions + Frequency Effect */}
          <section class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
              <div class="space-y-1.5">
                <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Alle Stufen im Vergleich',
                      en: 'Every division step compared',
                      fr: 'Tous les paliers comparés',
                      pl: 'Porównanie wszystkich przejść',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: 'Ist Novice wirklich die langsamste Stufe? Nein — nach oben wird jeder Schritt etwas länger.',
                      en: 'Is Novice actually the slowest step? No — each climb higher takes a little longer.',
                      fr: 'Novice est-elle vraiment l’étape la plus longue ? Non — chaque palier supérieur s’allonge.',
                      pl: 'Czy Novice to najwolniejszy etap? Nie — każdy wyższy krok trwa trochę dłużej.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
              <div class="space-y-3">
                {transitions.map((t) => (
                  <div key={`${t.from}-${t.to}`} class="space-y-1">
                    <div class="flex items-center justify-between text-xs sm:text-sm font-semibold">
                      <span class="text-wcsNavy-800 dark:text-slate-200">
                        {DIV_META[t.from].label} → {DIV_META[t.to].label}
                      </span>
                      <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                        {formatMonths(t.medianMonths, pubLocale)} · {t.medianFinals} Finals
                      </span>
                    </div>
                    <div class="h-3 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                      <div
                        class={`h-full rounded-full ${DIV_META[t.to].bar}`}
                        style={{ width: `${Math.max(6, (t.medianMonths / maxTransitionMonths) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
              <div class="space-y-1.5">
                <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Warum es sich so unterschiedlich anfühlt: Frequenz',
                      en: 'Why it feels so different: Frequency',
                      fr: 'Pourquoi le ressenti varie autant : la fréquence',
                      pl: 'Dlaczego odczucia są tak różne: częstotliwość',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: 'Alle drei Gruppen brauchen im Median genau dieselben 5 Punkte-Finals — aber die Kalenderzeit schwankt zwischen 9 Monaten und über 3 Jahren.',
                      en: 'All three groups need the exact same median of 5 scoring finals — yet calendar time swings from 9 months to over 3 years.',
                      fr: 'Les trois groupes ont besoin des mêmes 5 finales primées — mais le temps varie de 9 mois à plus de 3 ans.',
                      pl: 'Wszystkie trzy grupy potrzebują tych samych 5 punktowanych finałów — ale czas w kalendarzu to od 9 miesięcy do ponad 3 lat.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
              <div class="space-y-3.5">
                {novToIntFreq.map((f) => (
                  <div key={f.key} class="space-y-1">
                    <div class="flex items-center justify-between text-xs sm:text-sm font-semibold">
                      <span class="text-wcsNavy-800 dark:text-slate-200">
                        {FREQ_LABELS[f.key][pubLocale]}
                      </span>
                      <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                        {formatMonths(f.medianMonths, pubLocale)} ({f.medianFinals} Finals)
                      </span>
                    </div>
                    <div class="h-3.5 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                      <div
                        class={`h-full rounded-full ${
                          f.key === 'high'
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : f.key === 'moderate'
                              ? 'bg-sky-500 dark:bg-sky-400'
                              : 'bg-amber-500 dark:bg-amber-400'
                        }`}
                        style={{ width: `${Math.max(8, (f.medianMonths / maxFreqMonths) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Cohorts */}
          {cohorts.length > 0 && (
            <section class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-4">
              <div class="space-y-1.5 max-w-3xl">
                <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Dauert Novice heute länger als früher?',
                      en: 'Does Novice take longer today than before?',
                      fr: 'Novice dure-t-elle plus longtemps qu’avant ?',
                      pl: 'Czy dziś Novice trwa dłużej niż kiedyś?',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: 'Im Pandemie-Knick (2016–2021) sprang der Anteil der über 3 Jahre wartenden Aufsteiger:innen auf über 30 %. Bei ganz jungen Jahrgängen (2024–2025) sind naturgemäß erst die schnelleren Aufstiege abgeschlossen.',
                      en: 'During the pandemic gap (2016–2021), the share taking over 3 years jumped past 30%. Very recent classes (2024–2025) naturally only reflect faster graduates so far.',
                      fr: 'Avec la pause pandémique (2016–2021), la part dépassant 3 ans a grimpé au-delà de 30 %. Les promotions récentes (2024–2025) ne montrent logiquement que les progressions les plus rapides.',
                      pl: 'Przez przerwę pandemiczną (2016–2021) odsetek przekraczający 3 lata wzrósł ponad 30%. Najnowsze roczniki (2024–2025) obejmują na razie tylko szybsze awanse.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
              <div class="overflow-x-auto">
                <table class="w-full text-sm text-left border-collapse">
                  <thead>
                    <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      <th class="py-2 pr-4">{pickPublic({ de: 'Startjahrgang', en: 'Starting class', fr: 'Promotion', pl: 'Rocznik startu' }, pubLocale)}</th>
                      <th class="py-2 pr-4 text-right">{pickPublic({ de: 'Aufsteiger:innen', en: 'Graduates', fr: 'Promus', pl: 'Awanse' }, pubLocale)}</th>
                      <th class="py-2 pr-4 text-right">{pickPublic({ de: 'Mitte (Median)', en: 'Half (median)', fr: 'Médiane', pl: 'Mediana' }, pubLocale)}</th>
                      <th class="py-2 pr-4 text-right">{pickPublic({ de: 'Jeder Zehnte', en: 'One in ten', fr: 'Un sur dix', pl: 'Co dziesiąty' }, pubLocale)}</th>
                      <th class="py-2 text-right">{pickPublic({ de: 'Über 3 Jahre', en: 'Over 3 years', fr: 'Plus de 3 ans', pl: 'Ponad 3 lata' }, pubLocale)}</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-wcsNavy-150 dark:divide-slate-800 tabular-nums">
                    {cohorts.map((c) => {
                      if (!c.stats) return null;
                      return (
                        <tr key={c.key}>
                          <td class="py-2.5 pr-4 font-semibold text-wcsNavy-900 dark:text-white">{c.key}</td>
                          <td class="py-2.5 pr-4 text-right">{formatInteger(c.stats.n, pubLocale)}</td>
                          <td class="py-2.5 pr-4 text-right font-bold text-wcsPink-600 dark:text-wcsPink-400">
                            {formatMonths(c.stats.medianMonths, pubLocale)}
                          </td>
                          <td class="py-2.5 pr-4 text-right">≥ {formatMonths(c.stats.p90Months, pubLocale)}</td>
                          <td class="py-2.5 text-right">{formatPct(c.stats.pctOver3Years, pubLocale)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Sneak Peek to Story #4 (Regions) */}
          <section class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-5">
            <div class="space-y-1.5 max-w-3xl">
              <p class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                {pickPublic({ de: 'Vorschau auf Data Story #4', en: 'Preview of Data Story #4', fr: 'Aperçu de la Data Story #4', pl: 'Zapowiedź Data Story #4' }, pubLocale)}
              </p>
              <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Erster Blick nach Regionen (Europa ≈ Nordamerika)',
                    en: 'First look by region (Europe ≈ North America)',
                    fr: 'Premier regard par région (Europe ≈ Amérique du Nord)',
                    pl: 'Pierwszy rzut oka na regiony (Europa ≈ Ameryka Płn.)',
                  },
                  pubLocale,
                )}
              </h2>
            </div>

            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div class="space-y-2.5">
                <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                  {pickPublic({ de: 'Makro-Regionen (NOV → INT)', en: 'Macro regions (NOV → INT)', fr: 'Grandes régions (NOV → INT)', pl: 'Makroregiony (NOV → INT)' }, pubLocale)}
                </p>
                {macroRegions.map((r) => (
                  <div
                    key={r.key}
                    class="flex items-center justify-between rounded-xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 px-4 py-2.5 text-sm"
                  >
                    <span class="font-semibold text-wcsNavy-800 dark:text-slate-200">
                      {r.key === 'NA'
                        ? pickPublic({ de: 'Nordamerika', en: 'North America', fr: 'Amérique du Nord', pl: 'Ameryka Płn.' }, pubLocale)
                        : r.key === 'EU'
                          ? pickPublic({ de: 'Europa', en: 'Europe', fr: 'Europe', pl: 'Europa' }, pubLocale)
                          : 'APAC'}{' '}
                      <span class="text-xs font-normal text-wcsNavy-500 dark:text-slate-400">
                        ({formatInteger(r.activeDancers, pubLocale)})
                      </span>
                    </span>
                    <span class="font-bold tabular-nums text-wcsPink-600 dark:text-wcsPink-400">
                      {r.noviceToInt ? formatMonths(r.noviceToInt.medianMonths, pubLocale) : '—'}
                    </span>
                  </div>
                ))}
              </div>

              <div class="space-y-2.5">
                <p class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                  {pickPublic({ de: 'US-Subregionen (NOV → INT)', en: 'US subregions (NOV → INT)', fr: 'Sous-régions US (NOV → INT)', pl: 'Subregiony USA (NOV → INT)' }, pubLocale)}
                </p>
                {usSubRegions.map((r) => (
                  <div
                    key={r.key}
                    class="flex items-center justify-between rounded-xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 px-4 py-2.5 text-sm"
                  >
                    <span class="font-semibold text-wcsNavy-800 dark:text-slate-200">
                      {r.key.replace('US_', 'US ')}{' '}
                      <span class="text-xs font-normal text-wcsNavy-500 dark:text-slate-400">
                        ({formatInteger(r.activeDancers, pubLocale)})
                      </span>
                    </span>
                    <span class="font-bold tabular-nums text-teal-700 dark:text-teal-400">
                      {r.noviceToInt ? formatMonths(r.noviceToInt.medianMonths, pubLocale) : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Collapsible Methodology Box */}
          <section class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 overflow-hidden shadow-sm">
            <button
              type="button"
              onClick={() => setMethodologyOpen((prev) => !prev)}
              aria-expanded={methodologyOpen}
              class="w-full flex items-center justify-between gap-4 px-6 py-4 text-left hover:bg-wcsNavy-100/50 dark:hover:bg-wcsNavy-900/40 transition-colors"
            >
              <span class="inline-flex items-center gap-2.5 text-sm font-bold text-wcsNavy-900 dark:text-white">
                <span
                  class="inline-flex items-center justify-center w-5 h-5 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                  aria-hidden="true"
                  dangerouslySetInnerHTML={{ __html: INFO_ICON_SVG }}
                />
                {pickPublic(
                  {
                    de: 'Methodik, Datenschutz & ehrliche Grenzen der Daten',
                    en: 'Methodology, privacy & honest data limits',
                    fr: 'Méthodologie, confidentialité et limites des données',
                    pl: 'Metodologia, prywatność i ograniczenia danych',
                  },
                  pubLocale,
                )}
              </span>
              <span class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 shrink-0">
                {methodologyOpen
                  ? pickPublic({ de: 'Zuklappen', en: 'Hide', fr: 'Masquer', pl: 'Ukryj' }, pubLocale)
                  : pickPublic({ de: 'Anzeigen', en: 'Show', fr: 'Afficher', pl: 'Pokaż' }, pubLocale)}
              </span>
            </button>
            {methodologyOpen && (
              <div class="px-6 pb-6 pt-1 text-sm text-wcsNavy-600 dark:text-slate-300 space-y-2.5 leading-relaxed border-t border-wcsNavy-150 dark:border-slate-700/70">
                <p>
                  {pickPublic(
                    {
                      de: '1. Nur punktende Finals: Die offizielle WSDC Registry speichert keine punktelosen Vorrunden (Prelims). Wer viele Events tanzt, bevor der erste Punkt fällt, startet in dieser Auswertung erst mit dem ersten Punkte-Finale.',
                      en: '1. Scoring finals only: The official WSDC Registry does not store zero-point prelims. Dancers who compete many times before earning their first point enter this chart at their first scoring final.',
                      fr: '1. Finales primées uniquement : le registre WSDC ne stocke pas les tours préliminaires sans points.',
                      pl: '1. Tylko punktowane finały: oficjalny rejestr WSDC nie zapisuje bezpunktowych eliminacji.',
                    },
                    pubLocale,
                  )}
                </p>
                <p>
                  {pickPublic(
                    {
                      de: '2. 100 % anonymisiert: In dieser öffentlichen Datei stehen null Namen und null WSDC-IDs. Reine Zählungen zeigen wir offen; Mediane und Verteilungen erst ab einer Stichprobe von mindestens 10 Personen (n ≥ 10).',
                      en: '2. Fully anonymized: Zero names and zero WSDC IDs are stored in this public dataset. Pure counts are shown openly; medians and distributions require at least 10 dancers (n ≥ 10).',
                      fr: '2. Entièrement anonymisé : aucun nom ni identifiant WSDC. Les médianes exigent au moins 10 danseurs (n ≥ 10).',
                      pl: '2. Pełna anonimizacja: brak nazwisk i ID WSDC. Mediany wymagają minimum 10 tancerzy (n ≥ 10).',
                    },
                    pubLocale,
                  )}
                </p>
                <p>
                  {pickPublic(
                    {
                      de: '3. Regel- & Kohorten-Hinweis: WSDC-Tier- und Punktegrenzen haben sich über die Jahre verändert. Außerdem zeigen ganz junge Startjahrgänge (2024–2025) naturgemäß bislang nur die schnelleren Aufstiege. Technisch entsprechen „schnellstes Viertel“, „jeder Zweite“, „drei von vier“ und „jeder Zehnte“ den Perzentilen P25, P50 (Median), P75 und P90.',
                      en: '3. Rules & cohort note: WSDC tier and point rules have evolved over time, and very recent classes (2024–2025) only reflect faster graduates so far. Technically, “fastest quarter”, “half”, “three out of four”, and “one in ten” correspond to P25, P50 (median), P75, and P90.',
                      fr: '3. Note sur les règles et cohortes : les seuils WSDC ont évolué dans le temps. Techniquement, nos repères correspondent aux percentiles P25, P50 (médiane), P75 et P90.',
                      pl: '3. Uwaga o zasadach i rocznikach: progi WSDC zmieniały się w czasie. Technicznie nasze określenia odpowiadają percentylom P25, P50 (mediana), P75 i P90.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
            )}
          </section>

          {/* Footer Links */}
          <section class="flex flex-wrap items-center gap-3 text-sm font-semibold">
            <a
              href={story1Href}
              class="px-4 py-2 rounded-full bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 transition-colors"
            >
              ← Data Story #1 (Pros)
            </a>
            <a
              href={insightsHref}
              class="px-4 py-2 rounded-full bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 transition-colors"
            >
              {pickPublic({ de: 'Alle Daten-Insights', en: 'All Data Insights', fr: 'Tous les insights', pl: 'Wszystkie analizy' }, pubLocale)}
            </a>
            <a
              href={prosHref}
              class="px-4 py-2 rounded-full bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 transition-colors"
            >
              Pro Radar
            </a>
            <a
              href={wsdcHref}
              class="px-4 py-2 rounded-full bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 transition-colors"
            >
              WSDC
            </a>
          </section>
        </div>
      </main>

      <Footer />

      {submitModalOpen && (
        <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      )}
      {bpmModalOpen && (
        <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
      )}
    </div>
  );
}
