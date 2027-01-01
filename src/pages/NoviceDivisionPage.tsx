import { useEffect, useState } from 'preact/hooks';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { BpmModal } from '../components/BpmModal.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { INFO_ICON_SVG } from '../lib/brandIcons.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  pickPublic,
  type PublicLocale,
} from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { formatInteger } from '../lib/wsdcInsights.ts';
import type { WsdcCommunityInsightsPayload } from '../lib/wsdcCommunityInsights.ts';

const NOVICE_STORY_YOUTUBE_ID = '29SVQn-B0A4';
const NOVICE_STORY_YOUTUBE_URL = `https://youtu.be/${NOVICE_STORY_YOUTUBE_ID}`;
const NOVICE_DE_R2_BASE = 'https://media.sugarpush.dance/sugarpush/videos/sugarpush-novice-hell-v1-de';
const NOVICE_DE_VIDEO = {
  src: `${NOVICE_DE_R2_BASE}.mp4`,
  poster: `${NOVICE_DE_R2_BASE}-poster.webp`,
  subtitles: {
    de: `${NOVICE_DE_R2_BASE}.de.vtt`,
    en: `${NOVICE_DE_R2_BASE}.en.vtt`,
    fr: `${NOVICE_DE_R2_BASE}.fr.vtt`,
    pl: `${NOVICE_DE_R2_BASE}.pl.vtt`,
  },
} as const;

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
const MAIN_DIV_KEYS = ['NOV', 'INT', 'ADV', 'ALS', 'CHMP'] as const;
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

interface RoundFunnelRoleData {
  prelim: number | null;
  final: number | null;
}

interface RoundFunnelPayload {
  source: string;
  sampleScope: { eventsCount: number };
  events: Array<{
    region?: string;
    divisions: Array<{
      division: string;
      roles: { L: RoundFunnelRoleData; F: RoundFunnelRoleData };
    }>;
  }>;
}

interface NoviceFunnelSummary {
  eventsCount: number;
  leaderPrelim: number;
  leaderFinal: number;
  leaderPct: number;
  followerPrelim: number;
  followerFinal: number;
  followerPct: number;
  extraFollowerPct: number;
}

function useNoviceRoundFunnel(): NoviceFunnelSummary | null {
  const [summary, setSummary] = useState<NoviceFunnelSummary | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/data/wsdc-round-funnels-summary.json')
      .then((res) => (res.ok ? (res.json() as Promise<RoundFunnelPayload>) : null))
      .then((payload) => {
        if (!active || !payload || !Array.isArray(payload.events)) return;
        let lPre = 0;
        let lFin = 0;
        let fPre = 0;
        let fFin = 0;
        let eventsCount = 0;
        for (const ev of payload.events) {
          const yr = Number(String((ev as { date?: string }).date || '').slice(0, 4));
          if (yr < 2025) continue;
          if (ev.region && ev.region !== 'EU') continue;
          const nov = ev.divisions?.find((d) => d.division === 'NOV');
          if (!nov) continue;
          const L = nov.roles?.L;
          const F = nov.roles?.F;
          if (!L || !F || L.prelim == null || F.prelim == null || L.final == null || F.final == null) continue;
          lPre += L.prelim;
          lFin += L.final;
          fPre += F.prelim;
          fFin += F.final;
          eventsCount++;
        }
        if (eventsCount === 0 || lPre === 0 || fPre === 0) return;
        setSummary({
          eventsCount,
          leaderPrelim: lPre,
          leaderFinal: lFin,
          leaderPct: (lFin / lPre) * 100,
          followerPrelim: fPre,
          followerFinal: fFin,
          followerPct: (fFin / fPre) * 100,
          extraFollowerPct: ((fPre / lPre) - 1) * 100,
        });
      })
      .catch(() => {
        // Optional enrichment: silently skip if unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  return summary;
}

export function NoviceDivisionPage() {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const { data, failed } = useCommunityInsights();
  const noviceFunnel = useNoviceRoundFunnel();
  const [methodologyOpen, setMethodologyOpen] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const homeHref = getLocalizedRoute('home', locale);
  const insightsHref = getLocalizedRoute('insights', locale);
  const story1Href = getLocalizedRoute('wsdcProgression', locale);
  const prosHref = getLocalizedRoute('pros', locale);
  const wsdcHref = getLocalizedRoute('wsdc', locale);

  const overall = data?.noviceProgression.overall ?? null;
  const leader = data?.noviceProgression.byRole.leader ?? null;
  const follower = data?.noviceProgression.byRole.follower ?? null;
  const mature = data?.noviceProgression.matureCohortOutcomes.overall ?? null;
  const cohorts = data?.noviceProgression.byCohort ?? [];
  const transitions = data?.allDivisionTransitions ?? [];
  const novToIntFreq =
    data?.eventSizeAndFrequency.find((m) => m.milestone === 'INT')?.byFrequency ?? [];

  const maxHistPct = overall
    ? Math.max(...overall.histogram.map((h) => h.pct), 1)
    : 35;
  const histByKey = overall
    ? Object.fromEntries(overall.histogram.map((h) => [h.key, h]))
    : null;
  const under1yPct = histByKey
    ? (histByKey.lt6m?.pct ?? 0) + (histByKey['6to12m']?.pct ?? 0)
    : 32.2;
  const under1yCount = histByKey
    ? (histByKey.lt6m?.count ?? 0) + (histByKey['6to12m']?.count ?? 0)
    : 1863;
  const oneTo2yPct = histByKey?.['1to2y']?.pct ?? 33.6;
  const oneTo2yCount = histByKey?.['1to2y']?.count ?? 1943;
  const over2yPct = histByKey
    ? (histByKey['2to3y']?.pct ?? 0) + (histByKey['3yPlus']?.pct ?? 0)
    : 34.1;
  const over2yCount = histByKey
    ? (histByKey['2to3y']?.count ?? 0) + (histByKey['3yPlus']?.count ?? 0)
    : 1975;
  const thirdsTotal = Math.max(under1yPct + oneTo2yPct + over2yPct, 1);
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

            <div class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/40 dark:text-wcsPink-300 border border-wcsPink-200/80 dark:border-wcsPink-800/70">
              <span>
                {pickPublic(
                  {
                    de: 'Data Story #2 · Gesamte WSDC-Registry',
                    en: 'Data Story #2 · Full WSDC Registry',
                    fr: 'Data Story #2 · Registre WSDC complet',
                    pl: 'Data Story #2 · Pełny rejestr WSDC',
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

              <div class="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold">
                <a
                  href="#story-video"
                  onClick={() => {
                    trackUmamiEvent('Teaser-Video öffnen', {
                      position: 'Novice Story Hero',
                      video: 'novice-hell-v1',
                    });
                  }}
                  class="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full text-xs font-extrabold bg-white dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white border border-wcsPink-500/60 dark:border-wcsPink-500/55 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-all"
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
                        de: 'Video ansehen (4:36)',
                        en: 'Watch video (4:34)',
                        fr: 'Voir la vidéo (4:34 · sous-titres FR)',
                        pl: 'Obejrzyj wideo (4:34 · napisy PL)',
                      },
                      pubLocale,
                    )}
                  </span>
                </a>
              </div>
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
            id="overview-kpis"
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

          {/* TL;DR Takeaway */}
          <section
            id="tldr"
            aria-label={pickPublic({ de: 'Kurzantwort', en: 'TL;DR', fr: 'En bref', pl: 'W skrócie' }, pubLocale)}
            class="rounded-3xl bg-teal-500/10 dark:bg-teal-500/15 border border-teal-500/30 p-6 sm:p-7 space-y-3"
          >
            <p class="text-xs font-semibold text-teal-800 dark:text-teal-300">
              {pickPublic(
                {
                  de: 'Kurz gesagt · Gibt es „Novice Hell“ wirklich?',
                  en: 'TL;DR · Is “Novice Hell” really real?',
                  fr: 'En bref · Le « Novice Hell » existe-t-il vraiment ?',
                  pl: 'W skrócie · Czy „Novice Hell” naprawdę istnieje?',
                },
                pubLocale,
              )}
            </p>
            <ul class="space-y-2 text-sm sm:text-base text-wcsNavy-900 dark:text-slate-100 leading-relaxed list-disc pl-5 marker:text-teal-600 dark:marker:text-teal-400">
              <li>
                <strong class="font-semibold">
                  {pickPublic(
                    {
                      de: 'Als unfaire Sackgasse? Nein: ',
                      en: 'As a dead end? No: ',
                      fr: 'Comme impasse injuste ? Non : ',
                      pl: 'Jako ślepa uliczka? Nie: ',
                    },
                    pubLocale,
                  )}
                </strong>
                {pickPublic(
                  {
                    de: 'Die Hälfte ist in 16 Monaten und 5 Punkte-Finals durch, und jede höhere Stufe dauert länger.',
                    en: 'Half of graduates clear Novice in 16 months and 5 scoring finals, and every division above takes longer.',
                    fr: 'La moitié des promus passe en 16 mois et 5 finales primées, et chaque niveau supérieur prend plus de temps.',
                    pl: 'Połowa przechodzi Novice w 16 miesięcy i 5 punktowanych finałów, a każdy wyższy poziom trwa dłużej.',
                  },
                  pubLocale,
                )}
              </li>
              <li>
                <strong class="font-semibold">
                  {pickPublic(
                    {
                      de: 'Als Follower schwerer? In Europa kaum: ',
                      en: 'Harder for Followers? Barely in Europe: ',
                      fr: 'Plus dur en Follower ? À peine en Europe : ',
                      pl: 'Trudniej dla Followerów? W Europie nieznacznie: ',
                    },
                    pubLocale,
                  )}
                </strong>
                {(() => {
                  const evN = noviceFunnel?.eventsCount ?? 136;
                  const lStr = (noviceFunnel?.leaderPct ?? 21.1).toFixed(1);
                  const fStr = (noviceFunnel?.followerPct ?? 17.6).toFixed(1);
                  const lDe = lStr.replace('.', ',');
                  const fDe = fStr.replace('.', ',');
                  return pickPublic(
                    {
                      de: `Im Register liegen beide bei exakt 16 vs. 16 Monaten (3.141 Follower vs. 2.640 Leader), und in den Vorrunden (${evN}-Event-EU-Stichprobe, scoring.dance) erreichen ${lDe} % der Leader vs. ${fDe} % der Follower das Finale.`,
                      en: `Both roles share a 16-month median in the registry (3,141 Followers vs. 2,640 Leaders), and in prelims (${evN}-event EU sample, scoring.dance) ${lStr}% of Leaders vs. ${fStr}% of Followers reach the final.`,
                      fr: `Les deux rôles partagent exactement 16 mois en médiane (3 141 Followers vs. 2 640 Leaders), et en préliminaires (${evN} événements européens, scoring.dance) ${lDe} % des Leaders vs. ${fDe} % des Followers atteignent la finale.`,
                      pl: `Obie role mają identyczną medianę 16 miesięcy w rejestrze (3 141 Followerów vs. 2 640 Leaderów), a w eliminacjach (${evN} eventów z Europy, scoring.dance) ${lDe}% Leaderów vs. ${fDe}% Followerów trafia do finału.`,
                    },
                    pubLocale,
                  );
                })()}
              </li>
              <li>
                <strong class="font-semibold">
                  {pickPublic(
                    {
                      de: 'Als Gefühl? Sehr wohl: ',
                      en: 'As a feeling? Very much so: ',
                      fr: 'Comme ressenti ? Tout à fait : ',
                      pl: 'Jako uczucie? Zdecydowanie: ',
                    },
                    pubLocale,
                  )}
                </strong>
                {pickPublic(
                  {
                    de: 'Fast jeder Fünfte braucht über 3 Jahre, und wie oft du antrittst, entscheidet am meisten (9 vs. 40 Monate). ',
                    en: 'Nearly 1 in 5 takes over 3 years, and how often you compete swings the clock most (9 vs. 40 months). ',
                    fr: 'Près d’un sur cinq met plus de 3 ans, et la fréquence change tout (9 vs. 40 mois). ',
                    pl: 'Prawie co piąty potrzebuje ponad 3 lat, a częstotliwość startów zmienia wszystko (9 vs. 40 mies.). ',
                  },
                  pubLocale,
                )}
                <span class="text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: '(Einzelne Fehlversuche über Jahre messen wir noch nicht.)',
                      en: '(Individual multi-year 0-point prelims are not tracked yet.)',
                      fr: '(Les préliminaires individuelles sans points sur plusieurs années ne sont pas encore visibles.)',
                      pl: '(Wieloletnie indywidualne eliminacje bez punktów nie są jeszcze widoczne.)',
                    },
                    pubLocale,
                  )}
                </span>
              </li>
            </ul>
          </section>

          {/* Data Story #2 Video (DE: native R2 HTML5 · EN/FR/PL: 2-click youtube-nocookie.com) */}
          <section
            id="story-video"
            aria-label={pickPublic(
              {
                de: 'Video-Zusammenfassung: Gibt es „Novice Hell“ wirklich?',
                en: 'Video walkthrough: Is “Novice Hell” really real?',
                fr: 'Vidéo : le « Novice Hell » existe-t-il vraiment ?',
                pl: 'Wideo: czy „Novice Hell” naprawdę istnieje?',
              },
              pubLocale,
            )}
            class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-7 shadow-sm space-y-4"
            data-youtube-two-click={pubLocale === 'de' ? undefined : videoLoaded ? 'loaded' : 'idle'}
          >
            <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div class="space-y-0.5">
                <h2 class="text-lg sm:text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Die ganze Story als ruhiges Video (4:36 Min.)',
                      en: 'Watch the calm video walkthrough (4:34)',
                      fr: 'Voir la vidéo récapitulative (4:34)',
                      pl: 'Obejrzyj spokojne podsumowanie wideo (4:34)',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: 'Deutsche Tonspur (100 % cookie-frei direkt über uns) · Untertitel DE / EN / FR / PL.',
                      en: 'English audio with English, German, Polish & French subtitles.',
                      fr: 'Audio en anglais avec sous-titres FR, EN, DE et PL.',
                      pl: 'Angielski lektor z napisami PL, EN, DE i FR.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
              <a
                href={NOVICE_STORY_YOUTUBE_URL}
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center gap-1 text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline shrink-0"
              >
                <span>
                  {pickPublic(
                    {
                      de: 'Englische Fassung auf YouTube',
                      en: 'Open on YouTube',
                      fr: 'Ouvrir sur YouTube',
                      pl: 'Otwórz na YouTube',
                    },
                    pubLocale,
                  )}
                </span>
                <span aria-hidden="true">↗</span>
              </a>
            </div>

            {pubLocale === 'de' ? (
              <div class="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-950 border border-wcsNavy-200/70 dark:border-slate-700/80">
                <video
                  controls
                  preload="none"
                  playsInline
                  crossOrigin="anonymous"
                  poster={NOVICE_DE_VIDEO.poster}
                  onPlay={() => {
                    trackUmamiEvent('Data-Story-Video', {
                      story: 'novice-division',
                      action: 'play-r2-de',
                    });
                  }}
                  class="w-full h-full object-cover"
                >
                  <source src={NOVICE_DE_VIDEO.src} type="video/mp4" />
                  <track kind="subtitles" srcLang="de" label="Deutsch" src={NOVICE_DE_VIDEO.subtitles.de} />
                  <track kind="subtitles" srcLang="en" label="English" src={NOVICE_DE_VIDEO.subtitles.en} />
                  <track kind="subtitles" srcLang="fr" label="Français" src={NOVICE_DE_VIDEO.subtitles.fr} />
                  <track kind="subtitles" srcLang="pl" label="Polski" src={NOVICE_DE_VIDEO.subtitles.pl} />
                </video>
              </div>
            ) : (
              <div class="relative aspect-video w-full overflow-hidden rounded-2xl bg-gradient-to-br from-wcsNavy-900 via-wcsNavy-950 to-teal-950 border border-wcsNavy-200/70 dark:border-slate-700/80">
                {videoLoaded ? (
                  <iframe
                    class="w-full h-full border-0"
                    src={`https://www.youtube-nocookie.com/embed/${NOVICE_STORY_YOUTUBE_ID}?autoplay=1&rel=0`}
                    title="Is “Novice Hell” Real? 28,476 WCS Dancers Analyzed"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setVideoLoaded(true);
                      trackUmamiEvent('Data-Story-Video', {
                        story: 'novice-division',
                        action: 'play',
                      });
                    }}
                    class="w-full h-full flex flex-col items-center justify-center gap-3 px-6 text-center text-white hover:bg-white/5 transition-colors cursor-pointer group"
                  >
                    <span
                      aria-hidden="true"
                      class="inline-flex items-center justify-center w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-wcsPink-500 text-white shadow-lg group-hover:scale-105 transition-transform"
                    >
                      <svg viewBox="0 0 24 24" class="w-6 h-6 sm:w-7 sm:h-7 fill-current ml-0.5">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </span>
                    <span class="text-sm sm:text-lg font-extrabold leading-snug max-w-xl">
                      {pickPublic(
                        {
                          de: 'Gibt es „Novice Hell“ wirklich? 28.476 WCS-Tänzer analysiert',
                          en: 'Is “Novice Hell” Real? 28,476 WCS Dancers Analyzed',
                          fr: 'Le « Novice Hell » existe-t-il ? 28 476 danseurs WCS analysés',
                          pl: 'Czy „Novice Hell” istnieje? Analiza 28 476 tancerzy WCS',
                        },
                        pubLocale,
                      )}
                    </span>
                    <span class="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3.5 py-1 text-xs font-semibold text-white/90">
                      <span>
                        {pickPublic(
                          {
                            de: 'Video laden (YouTube · 4:34)',
                            en: 'Load video (YouTube · 4:34)',
                            fr: 'Charger la vidéo (YouTube · 4:34)',
                            pl: 'Załaduj wideo (YouTube · 4:34)',
                          },
                          pubLocale,
                        )}
                      </span>
                    </span>
                  </button>
                )}
              </div>
            )}

            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {pickPublic(
                {
                  de: '100 % cookie-frei: Die deutsche Fassung läuft direkt über unseren Speicher (Cloudflare R2) ohne Drittanbieter-Verbindung.',
                  en: 'Note: A connection to YouTube (youtube-nocookie.com) is only established after clicking the video.',
                  fr: 'Remarque : la connexion à YouTube (youtube-nocookie.com) n’est établie qu’après un clic sur la vidéo.',
                  pl: 'Uwaga: połączenie z YouTube (youtube-nocookie.com) jest nawiązywane dopiero po kliknięciu wideo.',
                },
                pubLocale,
              )}
            </p>
          </section>

          {/* Current Division Stack (Static Snapshot – 5 Main Divisions) */}
          {data && (() => {
            const stack = data.overview.currentDivisionStack;
            const newcomerCount = stack.NEW ?? 0;
            const mainTotal = MAIN_DIV_KEYS.reduce((sum, key) => sum + (stack[key] ?? 0), 0) || data.overview.totalDancers;
            const allTotal = mainTotal + newcomerCount;
            const noviceMainPct = ((stack.NOV ?? 0) / mainTotal) * 100;
            return (
              <section id="division-stack" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-5">
                <div class="space-y-1.5 max-w-3xl">
                  <h2 class="text-xl sm:text-2xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      {
                        de: 'Wie groß ist jede Division heute?',
                        en: 'How big is each division today?',
                        fr: 'Quelle est la taille de chaque division aujourd’hui ?',
                        pl: 'Jak duża jest każda dywizja dziś?',
                      },
                      pubLocale,
                    )}
                  </h2>
                  <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    {pickPublic(
                      {
                        de: `Warum ist das wichtig? Weil „die größte Division der Welt“ schnell wie ein Slogan klingt. Hier siehst du die ${formatInteger(mainTotal, pubLocale)} Tänzer:innen der fünf regulären WSDC-Divisionen (Novice bis Champion) nach ihrer aktuellen Pflichtdivision.`,
                        en: `Why does this matter? Because “the biggest room in West Coast Swing” can sound like a slogan. Here are the ${formatInteger(mainTotal, pubLocale)} dancers across the five regular WSDC divisions (Novice to Champion) grouped by their current required division.`,
                        fr: `Pourquoi c’est important ? Parce que « la plus grande division du monde » peut sembler être un slogan. Voici les ${formatInteger(mainTotal, pubLocale)} danseurs des cinq divisions WSDC régulières (Novice à Champion) selon leur division actuelle.`,
                        pl: `Dlaczego to ważne? Bo „największa dywizja na świecie” łatwo brzmi jak hasło. Poniżej ${formatInteger(mainTotal, pubLocale)} tancerzy z pięciu regularnych dywizji WSDC (od Novice do Champion) według aktualnej dywizji.`,
                      },
                      pubLocale,
                    )}
                  </p>
                </div>

                <div class="space-y-3">
                  {MAIN_DIV_KEYS.map((key) => {
                    const count = stack[key] ?? 0;
                    const pct = (count / mainTotal) * 100;
                    return (
                      <div key={key} class="space-y-1">
                        <div class="flex items-center justify-between text-xs sm:text-sm font-semibold">
                          <span class="text-wcsNavy-800 dark:text-slate-200">{DIV_META[key].label}</span>
                          <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                            {formatPct(pct, pubLocale)} · {formatInteger(count, pubLocale)}
                          </span>
                        </div>
                        <div class="relative h-3 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <div
                            class={`relative h-full rounded-full ${DIV_META[key].bar}`}
                            style={{ width: `${Math.max(1, Math.min(100, pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                  <div
                    aria-hidden="true"
                    class="flex items-center justify-between pt-0.5 text-[11px] font-medium tabular-nums text-wcsNavy-400 dark:text-slate-500"
                  >
                    <span>0%</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>100%</span>
                  </div>
                </div>

                <div class="pt-3 border-t border-wcsNavy-150 dark:border-slate-700/70 space-y-1.5 text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  <p>
                    <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                      {pickPublic({ de: 'Key Message: ', en: 'Key takeaway: ', fr: 'À retenir : ', pl: 'Wniosek: ' }, pubLocale)}
                    </strong>
                    {pickPublic(
                      {
                        de: `Gut zwei von drei Tänzer:innen der fünf Haupt-Divisionen stehen in Novice (${formatPct(noviceMainPct, pubLocale)}). Dass sich das Feld dort voll anfühlt, ist also kein Zufall — sondern schlicht die Realität der größten Stufe im ganzen System.`,
                        en: `Roughly two out of three dancers across the five main divisions sit in Novice (${formatPct(noviceMainPct, pubLocale)}). So if the room feels crowded, it’s not your imagination — it’s simply the widest stage in the entire system.`,
                        fr: `Environ deux danseurs sur trois des cinq divisions principales se trouvent en Novice (${formatPct(noviceMainPct, pubLocale)}). Si la division paraît dense, ce n’est pas une impression : c’est simplement la plus vaste du système.`,
                        pl: `Około dwóch na trzech tancerzy w pięciu głównych dywizjach jest w Novice (${formatPct(noviceMainPct, pubLocale)}). Jeśli czujesz tam tłok, to nie złudzenie — to po prostu największy poziom w całym systemie.`,
                      },
                      pubLocale,
                    )}
                  </p>
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic(
                      {
                        de: `Nicht im Diagramm: ${formatInteger(newcomerCount, pubLocale)} ältere bzw. Sonder-Einträge, bei denen die WSDC-Registry noch „Newcomer“ führt (alle Einträge gesamt: ${formatInteger(allTotal, pubLocale)}; bezogen darauf liegt Novice bei ${formatPct(data.overview.noviceShareAllPct, pubLocale)}).`,
                        en: `Not shown: ${formatInteger(newcomerCount, pubLocale)} legacy or special entries where the WSDC registry still lists “Newcomer” (all profiles combined: ${formatInteger(allTotal, pubLocale)}; Novice is ${formatPct(data.overview.noviceShareAllPct, pubLocale)} of that total).`,
                        fr: `Non affichés : ${formatInteger(newcomerCount, pubLocale)} anciens dossiers ou cas particuliers où le registre WSDC indique encore « Newcomer » (total : ${formatInteger(allTotal, pubLocale)} ; Novice représente ${formatPct(data.overview.noviceShareAllPct, pubLocale)} de ce total).`,
                        pl: `Poza wykresem: ${formatInteger(newcomerCount, pubLocale)} starszych lub szczególnych wpisów, w których rejestr WSDC nadal wskazuje „Newcomer” (łącznie: ${formatInteger(allTotal, pubLocale)}; Novice to ${formatPct(data.overview.noviceShareAllPct, pubLocale)} całości).`,
                      },
                      pubLocale,
                    )}
                  </p>
                </div>
              </section>
            );
          })()}

          {/* Distribution & Plain-Language Milestones */}
          <section id="distribution" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-6">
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
                    en: `Measured from the first Novice point to the first Intermediate point across ${formatInteger(overall?.n ?? 5781, pubLocale)} dancers who moved up. Most take 1–2 years — yet nearly 1 in 5 takes over 3 years, which explains why Novice can feel endless.`,
                    fr: `Mesuré du premier point Novice au premier point Intermediate chez ${formatInteger(overall?.n ?? 5781, pubLocale)} danseurs promus. La majorité met 1 à 2 ans — mais près d’un sur cinq met plus de 3 ans, ce qui explique le ressenti de « Novice Hell ».`,
                    pl: `Mierzone od pierwszego punktu Novice do pierwszego punktu Intermediate u ${formatInteger(overall?.n ?? 5781, pubLocale)} tancerzy, którzy awansowali. Większość potrzebuje 1–2 lat — ale prawie co piąty ponad 3 lata, co tłumaczy poczucie utknięcia.`,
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
                  {overall.histogram.map((bin) => {
                    const isLargest = bin.pct === maxHistPct;
                    return (
                      <div key={bin.key} class="space-y-1">
                        <div class="flex flex-wrap items-center justify-between gap-x-2 text-xs sm:text-sm font-semibold">
                          <span class="text-wcsNavy-800 dark:text-slate-200">
                            {HIST_LABELS[bin.key][pubLocale]}
                            {isLargest && (
                              <span class="font-medium text-wcsPink-600 dark:text-wcsPink-400">
                                {pickPublic(
                                  {
                                    de: ' · größte Gruppe',
                                    en: ' · largest group',
                                    fr: ' · plus grand groupe',
                                    pl: ' · największa grupa',
                                  },
                                  pubLocale,
                                )}
                              </span>
                            )}
                          </span>
                          <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                            {formatPct(bin.pct, pubLocale)} · {formatInteger(bin.count, pubLocale)}
                          </span>
                        </div>
                        <div class="relative h-3.5 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <div
                            class={`relative h-full rounded-full transition-all ${
                              bin.key === '3yPlus'
                                ? 'bg-amber-500 dark:bg-amber-400'
                                : bin.key === '1to2y'
                                  ? 'bg-wcsPink-500 dark:bg-wcsPink-400'
                                  : 'bg-emerald-500 dark:bg-emerald-400'
                            }`}
                            style={{ width: `${Math.max(1.5, Math.min(100, bin.pct))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}

                  <div
                    aria-hidden="true"
                    class="flex items-center justify-between pt-0.5 text-[11px] font-medium tabular-nums text-wcsNavy-400 dark:text-slate-500"
                  >
                    <span>0%</span>
                    <span>25%</span>
                    <span>50%</span>
                    <span>75%</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Rule of Thirds plain-language summary */}
                <div id="rule-of-thirds" class="rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/60 p-4 sm:p-5 space-y-3.5">
                  <div class="space-y-1">
                    <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                      {pickPublic(
                        {
                          de: 'Einfach gemerkt · Die Drittel-Regel',
                          en: 'Easy to remember · The rule of thirds',
                          fr: 'À retenir · La règle des trois tiers',
                          pl: 'Łatwe do zapamiętania · Reguła trzech części',
                        },
                        pubLocale,
                      )}
                    </p>
                    <p class="text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-200 leading-relaxed">
                      {pickPublic(
                        {
                          de: `Fast exakt eine Drittel-Regel: rund ein Drittel schafft es in unter einem Jahr (${formatPct(under1yPct, pubLocale)}), ein Drittel braucht 1 bis 2 Jahre (${formatPct(oneTo2yPct, pubLocale)}) und ein gutes Drittel über 2 Jahre (${formatPct(over2yPct, pubLocale)}) — davon fast jeder Fünfte über 3 Jahre.`,
                          en: `It splits almost evenly into thirds: about a third move up in under a year (${formatPct(under1yPct, pubLocale)}), a third take 1–2 years (${formatPct(oneTo2yPct, pubLocale)}), and just over a third take more than 2 years (${formatPct(over2yPct, pubLocale)}) — including nearly 1 in 5 over 3 years.`,
                          fr: `La répartition forme presque trois tiers égaux : environ un tiers passe en moins d’un an (${formatPct(under1yPct, pubLocale)}), un tiers en 1 à 2 ans (${formatPct(oneTo2yPct, pubLocale)}) et un bon tiers en plus de 2 ans (${formatPct(over2yPct, pubLocale)}), dont près d’un sur cinq en plus de 3 ans.`,
                          pl: `Rozkład układa się niemal równo w trzy części: około jedna trzecia awansuje w mniej niż rok (${formatPct(under1yPct, pubLocale)}), jedna trzecia w 1–2 lata (${formatPct(oneTo2yPct, pubLocale)}), a nieco ponad jedna trzecia potrzebuje ponad 2 lat (${formatPct(over2yPct, pubLocale)}) — w tym prawie co piąty ponad 3 lat.`,
                        },
                        pubLocale,
                      )}
                    </p>
                  </div>

                  <div class="flex h-3 w-full overflow-hidden rounded-full bg-wcsNavy-200 dark:bg-slate-800 gap-0.5">
                    <div
                      class="h-full bg-emerald-500 dark:bg-emerald-400"
                      style={{ width: `${(under1yPct / thirdsTotal) * 100}%` }}
                    />
                    <div
                      class="h-full bg-wcsPink-500 dark:bg-wcsPink-400"
                      style={{ width: `${(oneTo2yPct / thirdsTotal) * 100}%` }}
                    />
                    <div
                      class="h-full bg-amber-500 dark:bg-amber-400"
                      style={{ width: `${(over2yPct / thirdsTotal) * 100}%` }}
                    />
                  </div>

                  <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div class="flex items-start gap-2">
                      <span aria-hidden="true" class="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                      <div>
                        <p class="font-semibold text-wcsNavy-900 dark:text-slate-100">
                          {pickPublic(
                            { de: 'Unter 1 Jahr', en: 'Under 1 year', fr: 'Moins d’un an', pl: 'Poniżej 1 roku' },
                            pubLocale,
                          )}
                        </p>
                        <p class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                          {formatPct(under1yPct, pubLocale)} · {formatInteger(under1yCount, pubLocale)}
                        </p>
                      </div>
                    </div>
                    <div class="flex items-start gap-2">
                      <span aria-hidden="true" class="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-wcsPink-500 dark:bg-wcsPink-400" />
                      <div>
                        <p class="font-semibold text-wcsNavy-900 dark:text-slate-100">
                          {pickPublic(
                            { de: '1–2 Jahre', en: '1–2 years', fr: '1–2 ans', pl: '1–2 lata' },
                            pubLocale,
                          )}
                        </p>
                        <p class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                          {formatPct(oneTo2yPct, pubLocale)} · {formatInteger(oneTo2yCount, pubLocale)}
                        </p>
                      </div>
                    </div>
                    <div class="flex items-start gap-2">
                      <span aria-hidden="true" class="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-500 dark:bg-amber-400" />
                      <div>
                        <p class="font-semibold text-wcsNavy-900 dark:text-slate-100">
                          {pickPublic(
                            { de: 'Über 2 Jahre', en: 'Over 2 years', fr: 'Plus de 2 ans', pl: 'Ponad 2 lata' },
                            pubLocale,
                          )}
                        </p>
                        <p class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                          {formatPct(over2yPct, pubLocale)} · {formatInteger(over2yCount, pubLocale)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* Leader vs Follower + Mature Cohort Outcomes */}
          <section id="roles-and-class" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div id="roles-card" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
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

              {noviceFunnel && (
                <div id="novice-prelims" class="pt-4 border-t border-wcsNavy-150 dark:border-slate-700/70 space-y-3">
                  <div class="space-y-1">
                    <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                      {pickPublic(
                        {
                          de: `Und in den Vorrunden? (${noviceFunnel.eventsCount} EU-Events auf scoring.dance · Novice)`,
                          en: `And in the prelims? (${noviceFunnel.eventsCount} EU events on scoring.dance · Novice)`,
                          fr: `Et en préliminaires ? (${noviceFunnel.eventsCount} événements européens · Novice)`,
                          pl: `A w eliminacjach? (${noviceFunnel.eventsCount} eventów z Europy · Novice)`,
                        },
                        pubLocale,
                      )}
                    </p>
                    <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                      {pickPublic(
                        {
                          de: `Das WSDC-Register zeigt keine Vorrunden. Über alle ${noviceFunnel.eventsCount} ausgewerteten europäischen WSDC-Events standen +${formatPct(noviceFunnel.extraFollowerPct, pubLocale)} mehr Follower am Start — die Finalquote liegt trotzdem nah beieinander. Und über die Jahre: Von 2022 bis 2025 wuchsen die Novice-Felder deutlich (Ø 104 → 138 Starter), 2026 blieb es erstmals stabil.`,
                          en: `The WSDC registry does not track prelims. Across all ${noviceFunnel.eventsCount} European WSDC events on scoring.dance, +${formatPct(noviceFunnel.extraFollowerPct, pubLocale)} more Followers started — yet the odds of reaching the final remain close. Over time, Novice fields grew sharply from 2022 to 2025 (avg 104 → 138 starters) before leveling off in 2026.`,
                          fr: `Le registre WSDC ne montre pas les préliminaires. Sur les ${noviceFunnel.eventsCount} événements européens analysés, +${formatPct(noviceFunnel.extraFollowerPct, pubLocale)} de Followers étaient au départ — mais l’accès à la finale reste proche. Entre 2022 et 2025, les catégories Novice ont fortement grandi (moy. 104 → 138), avant de se stabiliser en 2026.`,
                          pl: `Rejestr WSDC nie pokazuje eliminacji. We wszystkich ${noviceFunnel.eventsCount} europejskich eventach wystartowało o +${formatPct(noviceFunnel.extraFollowerPct, pubLocale)} więcej Followerów — a szansa na finał pozostaje bliska. W latach 2022–2025 pola Novice wyraźnie rosły (śr. 104 → 138), a w 2026 ustabilizowały się.`,
                        },
                        pubLocale,
                      )}
                    </p>
                  </div>

                  <div class="space-y-2.5">
                    {[
                      {
                        label: 'Leader',
                        pre: noviceFunnel.leaderPrelim,
                        fin: noviceFunnel.leaderFinal,
                        pct: noviceFunnel.leaderPct,
                        bar: 'bg-sky-500 dark:bg-sky-400',
                      },
                      {
                        label: 'Follower',
                        pre: noviceFunnel.followerPrelim,
                        fin: noviceFunnel.followerFinal,
                        pct: noviceFunnel.followerPct,
                        bar: 'bg-wcsPink-500 dark:bg-wcsPink-400',
                      },
                    ].map((row) => (
                      <div key={row.label} class="space-y-1">
                        <div class="flex items-center justify-between text-xs font-semibold">
                          <span class="text-wcsNavy-800 dark:text-slate-200">{row.label}</span>
                          <span class="tabular-nums text-wcsNavy-600 dark:text-slate-300">
                            {formatPct(row.pct, pubLocale)} · {formatInteger(row.fin, pubLocale)} / {formatInteger(row.pre, pubLocale)}
                          </span>
                        </div>
                        <div class="relative h-2.5 rounded-full bg-wcsNavy-150 dark:bg-wcsNavy-900 overflow-hidden">
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <span aria-hidden="true" class="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-wcsNavy-300/60 dark:bg-slate-700/70" />
                          <div
                            class={`relative h-full rounded-full ${row.bar}`}
                            style={{ width: `${Math.max(1.5, Math.min(100, row.pct))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    <div
                      aria-hidden="true"
                      class="flex items-center justify-between text-[10px] font-medium tabular-nums text-wcsNavy-400 dark:text-slate-500"
                    >
                      <span>0%</span>
                      <span>25%</span>
                      <span>50%</span>
                      <span>75%</span>
                      <span>100%</span>
                    </div>
                  </div>

                  <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                    <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                      {pickPublic({ de: 'Key Message: ', en: 'Key takeaway: ', fr: 'À retenir : ', pl: 'Wniosek: ' }, pubLocale)}
                    </strong>
                    {pickPublic(
                      {
                        de: 'Der Flaschenhals ist eher Novice selbst als „unfair für Follower“ — im Schnitt schafft es nur etwa jeder Sechste ins Finale. Wie sehr die Event-Größe diese Chance verändert und in welcher Division die Rollen-Lücke größer ist, zeigen wir in einer eigenen Story.',
                        en: 'The bottleneck is Novice itself rather than an unfair Follower gap — on average, only about 1 in 6 reaches the final. How strongly event size shifts those odds — and which division actually has the wider role gap — gets its own story.',
                        fr: 'Le goulot d’étranglement vient surtout de Novice elle-même : environ 1 danseur sur 6 atteint la finale. L’impact de la taille des événements — et la division où l’écart est plus marqué — feront l’objet d’une prochaine story.',
                        pl: 'Wąskim gardłem jest samo Novice, nie „niesprawiedliwość wobec Followerów” — średnio tylko ok. 1 na 6 trafia do finału. Jak bardzo wielkość eventu zmienia te szanse i gdzie różnica ról jest większa, pokażemy w osobnej historii.',
                      },
                      pubLocale,
                    )}
                  </p>
                  <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic({ de: 'Stichproben-Quelle: ', en: 'Sample source: ', fr: 'Source : ', pl: 'Źródło próby: ' }, pubLocale)}
                    <a
                      href="https://scoring.dance/"
                      target="_blank"
                      rel="noopener noreferrer"
                      class="underline decoration-dotted hover:text-wcsPink-500 transition-colors"
                    >
                      scoring.dance
                    </a>
                    {pickPublic(
                      { de: ' (nur anonyme Rundenzahlen, null Namen)', en: ' (aggregate round counts only, zero names)', fr: ' (comptages agrégés uniquement, aucun nom)', pl: ' (wyłącznie zbiorcze liczby, bez nazwisk)' },
                      pubLocale,
                    )}
                  </p>
                </div>
              )}
            </div>

            <div id="mature-class-card" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
              <div class="space-y-1.5">
                <h2 class="text-xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
                  {pickPublic(
                    {
                      de: 'Die andere Hälfte der Wahrheit: Jahrgang 2015–2019',
                      en: 'The other half of the story: the 2015–2019 Novice class',
                      fr: 'L’autre moitié de l’histoire : la promotion 2015–2019',
                      pl: 'Druga połowa prawdy: rocznik Novice 2015–2019',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  {pickPublic(
                    {
                      de: `Die „16 Monate“ oben zählen nur diejenigen, die aufgestiegen sind. Um das ganze Bild zu sehen, schauen wir auf alle ${formatInteger(mature?.n ?? 4480, pubLocale)} Tänzer:innen, die vor 7–11 Jahren (2015–2019) ihren ersten Novice-Punkt geholt haben.`,
                      en: `The “16 months” above only counts dancers who moved up. To see the full picture, we checked all ${formatInteger(mature?.n ?? 4480, pubLocale)} dancers who earned their first Novice point 7–11 years ago (2015–2019).`,
                      fr: `Les « 16 mois » ci-dessus ne comptent que les danseurs promus. Pour voir tout le tableau, regardons les ${formatInteger(mature?.n ?? 4480, pubLocale)} danseurs ayant gagné leur premier point Novice il y a 7 à 11 ans (2015–2019).`,
                      pl: `Powyższe „16 miesięcy” liczy tylko osoby, które awansowały. Aby zobaczyć pełny obraz, sprawdziliśmy wszystkich ${formatInteger(mature?.n ?? 4480, pubLocale)} tancerzy, którzy zdobyli pierwszy punkt Novice 7–11 lat temu (2015–2019).`,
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

                  <p class="pt-1 text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 border-t border-wcsNavy-150 dark:border-slate-700/70 leading-relaxed">
                    {pickPublic(
                      {
                        de: 'Was das heißt: Fast niemand steckt ewig in Novice fest — nur 7,5 % tanzen nach all den Jahren noch aktiv in Novice. Etwa die Hälfte steigt auf, die andere Hälfte pausiert einfach oder tanzt zufrieden Social.',
                        en: 'Key takeaway: Almost nobody stays stuck in Novice forever — only 7.5% are still actively competing in Novice years later. About half move up, and the other half simply pause or happily focus on social dancing.',
                        fr: 'Ce que cela signifie : presque personne ne reste bloqué éternellement en Novice (seulement 7,5 % y concourent encore). Environ la moitié monte, l’autre fait une pause ou danse pour le plaisir en social.',
                        pl: 'Co to oznacza: prawie nikt nie tkwi w Novice na zawsze — tylko 7,5% wciąż tam aktywnie startuje. Około połowy awansuje, a druga połowa robi przerwę lub tańczy już tylko dla przyjemności na socialach.',
                      },
                      pubLocale,
                    )}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* All Transitions + Frequency Effect */}
          <section id="steps-and-frequency" class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div id="steps-card" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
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

            <div id="frequency-card" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm space-y-5">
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
            <section id="cohorts" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 sm:p-8 shadow-sm space-y-4">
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
                <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                  {pickPublic(
                    {
                      de: 'In der Community hört man oft, Novice würde heute viel länger dauern. Die Tabelle prüft genau das nach Startjahrgang: Die Jahrgänge 2016–2019 sind vor Corona gestartet und wurden von der Event-Pause 2020–2021 mitten auf dem Weg ausgebremst — deshalb stieg ihr Anteil über 3 Jahre auf über 30 %.',
                      en: 'You often hear in the community that Novice takes much longer than it used to. This table checks by starting class: dancers who started in 2016–2019 were already underway when the 2020–2021 event pause hit — which pushed their over-3-year share past 30%.',
                      fr: 'On entend souvent dire que Novice prend plus de temps qu’avant. Ce tableau vérifie par promotion : les danseurs partis en 2016–2019 ont été freinés en plein parcours par la pause des événements en 2020–2021, faisant grimper la part au-delà de 3 ans à plus de 30 %.',
                      pl: 'W społeczności często słychać, że Novice trwa dziś dłużej niż kiedyś. Tabela sprawdza to według rocznika startu: osoby z lat 2016–2019 zostały zatrzymane w połowie drogi przez przerwę w turniejach 2020–2021, co podbiło udział powyżej 3 lat ponad 30%.',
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
                      const cannotReach3yYet = c.startYear >= 2024;
                      const stillMaturing3y = c.startYear === 2022;
                      return (
                        <tr key={c.key}>
                          <td class="py-2.5 pr-4 font-semibold text-wcsNavy-900 dark:text-white">{c.key}</td>
                          <td class="py-2.5 pr-4 text-right">{formatInteger(c.stats.n, pubLocale)}</td>
                          <td class="py-2.5 pr-4 text-right font-bold text-wcsPink-600 dark:text-wcsPink-400">
                            {formatMonths(c.stats.medianMonths, pubLocale)}
                          </td>
                          <td class="py-2.5 pr-4 text-right">≥ {formatMonths(c.stats.p90Months, pubLocale)}</td>
                          <td class="py-2.5 text-right">
                            {cannotReach3yYet ? (
                              <span
                                class="text-wcsNavy-400 dark:text-slate-500"
                                title={pickPublic(
                                  {
                                    de: 'Dieser Jahrgang ist noch keine 3 Jahre unterwegs.',
                                    en: 'This class has not had 3 full years yet.',
                                    fr: 'Cette promotion n’a pas encore 3 ans de recul.',
                                    pl: 'Ten rocznik nie ma jeszcze pełnych 3 lat.',
                                  },
                                  pubLocale,
                                )}
                              >
                                —*
                              </span>
                            ) : stillMaturing3y ? (
                              <span
                                title={pickPublic(
                                  {
                                    de: 'Für 2023-Starter:innen reift die 3-Jahres-Marke noch nach.',
                                    en: 'Still maturing for 2023 starters on the over-3-year mark.',
                                    fr: 'Continue d’évoluer pour les débutants de 2023 au-delà de 3 ans.',
                                    pl: 'Wciąż dojrzewa dla startujących w 2023 r. w progu >3 lat.',
                                  },
                                  pubLocale,
                                )}
                              >
                                {formatPct(c.stats.pctOver3Years, pubLocale)}*
                              </span>
                            ) : (
                              formatPct(c.stats.pctOver3Years, pubLocale)
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div class="pt-3 border-t border-wcsNavy-150 dark:border-slate-700/70 space-y-1.5 text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                <p>
                  <strong class="font-semibold text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      { de: 'Key Message: ', en: 'Key takeaway: ', fr: 'À retenir : ', pl: 'Wniosek: ' },
                      pubLocale,
                    )}
                  </strong>
                  {pickPublic(
                    {
                      de: 'Bisher gibt es keinen Beweis, dass Novice grundsätzlich länger dauert als früher. Der große Sprung auf über 30 % erklärt sich durch die zwei fehlenden Turnierjahre 2020–2021, die alle unterwegs erwischt haben. Ob es nach Corona wirklich schneller oder langsamer geht, sehen wir erst fair, wenn auch 2022–2025 ein paar Jahre Reifezeit hatten.',
                      en: 'So far, there is no proof that Novice fundamentally takes longer than before. The jump past 30% comes from the two missing event years in 2020–2021 slowing down dancers already underway. Whether post-pandemic progression is truly faster or slower will only be clear once 2022–2025 have a few more years to mature.',
                      fr: 'Pour l’instant, rien ne prouve que Novice soit devenue plus longue qu’avant. Le bond au-delà de 30 % s’explique surtout par les deux années sans événements (2020–2021) qui ont freiné les danseurs déjà en route. Il faudra encore quelques années pour juger équitablement les promotions 2022–2025.',
                      pl: 'Na razie nie ma dowodów, że Novice trwa z zasady dłużej niż kiedyś. Skok ponad 30% wynika z dwóch straconych sezonów turniejowych 2020–2021, które zatrzymały osoby już w trakcie drogi. To, czy po pandemii jest szybciej czy wolniej, ocenimy uczciwie dopiero za kilka lat.',
                    },
                    pubLocale,
                  )}
                </p>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                  {pickPublic(
                    {
                      de: '* Datenstand Ende 2026: 2024–2025 hat rechnerisch noch keine 3 vollen Jahre erreicht und zeigt bisher erst schnellere Aufstiege; auch 2022–2023 (7,8 %*) reift bei den 2023-Starter:innen für > 3 Jahre noch nach. Der Startjahrgang 2026 ist noch ausgeblendet (< 1 Jahr Reifezeit), alle Aufstiege im Jahr 2026 zählen aber in den früheren Jahrgängen voll mit.',
                      en: '* Data through end of 2026: 2024–2025 cannot mathematically have 3 full years yet and reflects faster graduates so far; 2022–2023 (7.8%*) is still maturing for 2023 starters on the >3-year mark. The 2026 starting class is not shown separately yet (<1 year of data), though all 2026 graduations count fully in earlier classes.',
                      fr: '* Données jusqu’à fin 2026 : 2024–2025 n’a pas encore 3 ans de recul et ne reflète que les progressions rapides ; 2022–2023 (7,8 %*) continue aussi d’évoluer pour les débutants de 2023 au-delà de 3 ans. La promotion 2026 n’est pas encore affichée séparément (< 1 an), mais toutes les montées de 2026 comptent dans les promotions précédentes.',
                      pl: '* Stan danych na koniec 2026 r.: rocznik 2024–2025 nie ma jeszcze pełnych 3 lat i pokazuje na razie szybsze awanse; 2022–2023 (7,8%*) wciąż dojrzewa dla startujących w 2023 r. w progu >3 lat. Rocznik startu 2026 nie jest jeszcze wyświetlany osobno (<1 rok danych), ale wszystkie awanse z 2026 r. wliczają się do wcześniejszych roczników.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
            </section>
          )}

          {/* Collapsible Methodology Box */}
          <section id="methodology" class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 overflow-hidden shadow-sm">
            <button
              id="methodology-toggle"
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
                      de: '3. Regel- & Kohorten-Hinweis: WSDC-Tier- und Punktegrenzen haben sich über die Jahre verändert. Außerdem zeigen ganz junge Startjahrgänge (2024–2025) naturgemäß bislang nur die schnelleren Aufstiege, und der Startjahrgang 2026 wird noch nicht als eigene Zeile gezeigt (< 1 Jahr Reifezeit; Aufstiege in 2026 zählen in früheren Jahrgängen voll mit). Technisch entsprechen „schnellstes Viertel“, „jeder Zweite“, „drei von vier“ und „jeder Zehnte“ den Perzentilen P25, P50 (Median), P75 und P90.',
                      en: '3. Rules & cohort note: WSDC tier and point rules have evolved over time. Very recent classes (2024–2025) only reflect faster graduates so far, and the 2026 starting class is not shown separately yet (<1 year of data; 2026 graduations count fully in earlier classes). Technically, “fastest quarter”, “half”, “three out of four”, and “one in ten” correspond to P25, P50 (median), P75, and P90.',
                      fr: '3. Note sur les règles et cohortes : les seuils WSDC ont évolué dans le temps. Les promotions très récentes (2024–2025) ne reflètent que les montées rapides, et la promotion 2026 n’est pas encore affichée séparément (< 1 an ; les montées de 2026 comptent dans les promotions précédentes). Techniquement, nos repères correspondent aux percentiles P25, P50 (médiane), P75 et P90.',
                      pl: '3. Uwaga o zasadach i rocznikach: progi WSDC zmieniały się w czasie. Najmłodsze roczniki (2024–2025) pokazują na razie szybsze awanse, a rocznik startu 2026 nie ma jeszcze osobnego wiersza (<1 rok danych; awanse z 2026 r. wliczają się do wcześniejszych roczników). Technicznie nasze określenia odpowiadają percentylom P25, P50 (mediana), P75 i P90.',
                    },
                    pubLocale,
                  )}
                </p>
                <p>
                  {pickPublic(
                    {
                      de: '4. Newcomer → Novice-Regel: Ohne Newcomer-Punkt darf man bereits in Novice tanzen; sobald man 1 Newcomer-Punkt hat, muss man Novice tanzen. Unsere Stoppuhr bis Intermediate startet erst beim ersten Novice-Punkt — für Tänzer:innen, die über Newcomer kamen, kann die gefühlte Zeit in Novice daher noch einige Monate länger sein.',
                      en: '4. Newcomer → Novice rule: Without a Newcomer point, dancers may already compete in Novice; as soon as you earn 1 Newcomer point, Novice is required. Our clock to Intermediate starts at the first Novice point — so for dancers coming up through Newcomer, actual time in Novice can be a few months longer.',
                      fr: '4. Règle Newcomer → Novice : sans point Newcomer, on peut déjà danser en Novice ; dès 1 point Newcomer, Novice devient obligatoire. Notre chronomètre démarre au premier point Novice.',
                      pl: '4. Zasada Newcomer → Novice: bez punktu Newcomer można już startować w Novice; po zdobyciu 1 punktu Newcomer start w Novice jest obowiązkowy. Nasz pomiar startuje od pierwszego punktu Novice.',
                    },
                    pubLocale,
                  )}
                </p>
              </div>
            )}
          </section>

          {/* Footer Links */}
          <section id="explore-more" class="flex flex-wrap items-center gap-3 text-sm font-semibold">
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
