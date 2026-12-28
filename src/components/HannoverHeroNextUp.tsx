import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  CALENDAR_ICON_PATH,
  LOCATION_PIN_INNER_PATH,
  LOCATION_PIN_OUTER_PATH,
} from '../lib/brandIcons.ts';
import { ACTIVE_BRAND, getLocalizedClaim, SITE_CONFIG } from '../lib/config.ts';
import { isProEvent, isRegionalEvent } from '../lib/filter.ts';
import { calculateHaversineKm, CITY_COORDS, formatCityDisplayName } from '../lib/geo.ts';
import { getCurrentLocale } from '../lib/i18n.ts';
import { HERO_CORE_CITY_KEYS, sortHeroCities } from '../lib/pillLayout.ts';
import { LOCAL_RADIUS_KM, type PlannerFilterState } from '../lib/plannerFilter.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import type { ThemeMode } from '../lib/theme.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';
import {
  CommunitySongPlayer,
  type CommunitySongPlayerHandle,
} from './CommunitySongPlayer.tsx';
import { WcsLogo } from './WcsLogo.tsx';

export type HannoverHighlightTab = 'party' | 'kurs' | 'workshop' | 'wsdc';

export interface HannoverHeroNextUpProps {
  events: readonly WcsEvent[];
  loading: boolean;
  theme: ThemeMode;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onOpenWhatsAppModal?: () => void;
  onOpenBpmModal?: () => void;
  onOpenSubscribeModal?: () => void;
  onOpenTeaserVideoModal?: () => void;
  onApplyFilterPatch?: (
    patch: Partial<PlannerFilterState>,
    opts?: { scroll?: boolean; saveHomeCity?: string; viewMode?: 'list' | 'timeline' },
  ) => void;
}

function formatShortDate(isoDate: string | undefined, locale: 'de' | 'en'): string {
  if (!isoDate) return '';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return isoDate;
  const [, , mm, dd] = match;
  return locale === 'en' ? `${dd}/${mm}` : `${dd}.${mm}.`;
}

function extractWeekdayBadge(uhrzeit: string | undefined, locale: 'de' | 'en'): string {
  if (!uhrzeit) return locale === 'en' ? 'Class' : 'Kurs';
  const lower = uhrzeit.toLowerCase();
  const map: Array<[RegExp, string, string]> = [
    [/\b(montag|monday|mo\b)/, 'Mo', 'Mon'],
    [/\b(dienstag|tuesday|di\b)/, 'Di', 'Tue'],
    [/\b(mittwoch|wednesday|mi\b)/, 'Mi', 'Wed'],
    [/\b(donnerstag|thursday|do\b)/, 'Do', 'Thu'],
    [/\b(freitag|friday|fr\b)/, 'Fr', 'Fri'],
    [/\b(samstag|sonnabend|saturday|sa\b)/, 'Sa', 'Sat'],
    [/\b(sonntag|sunday|so\b)/, 'So', 'Sun'],
  ];
  for (const [re, deLabel, enLabel] of map) {
    if (re.test(lower)) return locale === 'en' ? enLabel : deLabel;
  }
  return locale === 'en' ? 'Class' : 'Kurs';
}

function scrollToEventsSection() {
  if (typeof document === 'undefined') return;
  window.requestAnimationFrame(() => {
    document.getElementById('veranstaltungen')?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  });
}

function sortByDateAsc(a: WcsEvent, b: WcsEvent): number {
  const da = a.datum || '9999-99-99';
  const db = b.datum || '9999-99-99';
  if (da !== db) return da.localeCompare(db);
  return (a.titel || '').localeCompare(b.titel || '');
}

function getCityCoords(
  cityKey: string,
  allEvents: readonly WcsEvent[],
): readonly [number, number] | null {
  const known = CITY_COORDS[cityKey];
  if (known) return known;
  const match = allEvents.find(
    (ev) => ev.region === cityKey && typeof ev.lat === 'number' && typeof ev.lng === 'number',
  );
  if (match && typeof match.lat === 'number' && typeof match.lng === 'number') {
    return [match.lat, match.lng];
  }
  return null;
}

function isWithinCityRadius(
  ev: WcsEvent,
  cityKey: string,
  cityCoords: readonly [number, number] | null,
  radiusKm: number = LOCAL_RADIUS_KM,
): boolean {
  if (cityKey === 'all') return true;
  if (cityCoords && typeof ev.lat === 'number' && typeof ev.lng === 'number') {
    return calculateHaversineKm(cityCoords, [ev.lat, ev.lng]) <= radiusKm;
  }
  return ev.region === cityKey;
}

export function HannoverHeroNextUp({
  events,
  loading,
  theme,
  onOpenCalendarMenu,
  onOpenWhatsAppModal,
  onOpenBpmModal,
  onOpenSubscribeModal,
  onOpenTeaserVideoModal,
  onApplyFilterPatch,
}: HannoverHeroNextUpProps) {
  const locale = getCurrentLocale() === 'en' ? 'en' : 'de';
  const [heroCity, setHeroCity] = useState<string>('all');
  const [citiesExpanded, setCitiesExpanded] = useState(false);
  const [activeTab, setActiveTab] = useState<HannoverHighlightTab>('party');
  const songPlayerRef = useRef<CommunitySongPlayerHandle | null>(null);

  // Alle regionalen Events aus dem übergebenen Datenbestand (≤ 175 km ab Hannover).
  // Kurse dürfen auch ohne konkretes Startdatum (ev.datum === '') enthalten sein!
  const regionalAllEvents = useMemo(
    () =>
      events
        .filter((ev) => isRegionalEvent(ev) && (Boolean(ev.datum) || ev.kategorie === 'kurs'))
        .sort(sortByDateAsc),
    [events],
  );

  const regionalNonKursEvents = useMemo(
    () => regionalAllEvents.filter((ev) => ev.kategorie !== 'kurs'),
    [regionalAllEvents],
  );

  // Stadt-Pills ausschließlich aus regionalen Events; Zähler umfasst jeweils den 15-km-Umkreis
  const heroCities = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const ev of regionalNonKursEvents) {
      if (!map.has(ev.region)) {
        map.set(ev.region, {
          key: ev.region,
          label: formatCityDisplayName(ev.region, ev.regionLabel),
          count: 0,
        });
      }
    }
    for (const entry of map.values()) {
      const coords = getCityCoords(entry.key, regionalAllEvents);
      entry.count = regionalNonKursEvents.filter((ev) =>
        isWithinCityRadius(ev, entry.key, coords, LOCAL_RADIUS_KM),
      ).length;
    }
    return sortHeroCities([...map.values()].filter((c) => c.count > 0));
  }, [regionalAllEvents, regionalNonKursEvents]);

  const coreCityKeys = HERO_CORE_CITY_KEYS as readonly string[];
  const coreCities = heroCities.filter((c) => coreCityKeys.includes(c.key));
  const extraCities = heroCities.filter((c) => !coreCityKeys.includes(c.key));
  const visibleCities = citiesExpanded
    ? heroCities
    : coreCities.length > 0
      ? coreCities
      : heroCities.slice(0, 6);
  const hiddenCityCount = Math.max(0, heroCities.length - visibleCities.length);

  // Falls gewählte Stadt nach Datenreload nicht mehr existiert → auf 'all' (Region) zurückfallen
  const effectiveCity =
    heroCity === 'all' || heroCities.some((c) => c.key === heroCity) ? heroCity : 'all';

  const effectiveCityCoords = useMemo(
    () => (effectiveCity === 'all' ? null : getCityCoords(effectiveCity, regionalAllEvents)),
    [effectiveCity, regionalAllEvents],
  );

  const effectiveCityLabel =
    effectiveCity === 'all'
      ? 'Hannover & Region'
      : heroCities.find((c) => c.key === effectiveCity)?.label ?? effectiveCity;

  const scopedRegionalEvents = useMemo(
    () =>
      effectiveCity === 'all'
        ? regionalAllEvents
        : regionalAllEvents.filter((ev) =>
            isWithinCityRadius(ev, effectiveCity, effectiveCityCoords, LOCAL_RADIUS_KM),
          ),
    [regionalAllEvents, effectiveCity, effectiveCityCoords],
  );

  const regionalParties = useMemo(
    () => scopedRegionalEvents.filter((ev) => ev.kategorie === 'party'),
    [scopedRegionalEvents],
  );

  const regionalCourses = useMemo(
    () => scopedRegionalEvents.filter((ev) => ev.kategorie === 'kurs'),
    [scopedRegionalEvents],
  );

  const regionalWorkshopsAndPro = useMemo(
    () =>
      scopedRegionalEvents.filter(
        (ev) => ev.kategorie !== 'party' && ev.kategorie !== 'kurs',
      ),
    [scopedRegionalEvents],
  );

  // WSDC weltweit + nächste in DE (ohne statische Hannover-km!)
  const wsdcAll = useMemo(
    () => events.filter((ev) => Boolean(ev.wsdc)).sort(sortByDateAsc),
    [events],
  );

  const wsdcHighlightRows = useMemo(() => {
    const deWsdc = wsdcAll.filter((ev) => (ev.countryCode || '').toUpperCase() === 'DE');
    const source = deWsdc.length >= 3 ? deWsdc : wsdcAll;
    return source.slice(0, 3);
  }, [wsdcAll]);

  const highlightRows = useMemo(() => {
    if (activeTab === 'party') {
      if (regionalParties.length > 0) return regionalParties.slice(0, 3);
      return regionalAllEvents.filter((ev) => ev.kategorie === 'party').slice(0, 3);
    }
    if (activeTab === 'kurs') {
      const source =
        regionalCourses.length > 0
          ? regionalCourses
          : regionalAllEvents.filter((ev) => ev.kategorie === 'kurs');
      // Sortierung: Kurse mit konkretem Startdatum zuerst, bei Region-Sicht Hannover zuerst
      return [...source]
        .sort((a, b) => {
          const aHasDate = Boolean(a.datum);
          const bHasDate = Boolean(b.datum);
          if (aHasDate !== bHasDate) return aHasDate ? -1 : 1;
          if (effectiveCity === 'all') {
            const aHan = a.region === 'hannover';
            const bHan = b.region === 'hannover';
            if (aHan !== bHan) return aHan ? -1 : 1;
          }
          return sortByDateAsc(a, b);
        })
        .slice(0, 3);
    }
    if (activeTab === 'workshop') {
      if (regionalWorkshopsAndPro.length > 0) return regionalWorkshopsAndPro.slice(0, 3);
      return regionalAllEvents
        .filter((ev) => ev.kategorie !== 'party' && ev.kategorie !== 'kurs')
        .slice(0, 3);
    }
    return wsdcHighlightRows;
  }, [
    activeTab,
    effectiveCity,
    regionalParties,
    regionalCourses,
    regionalWorkshopsAndPro,
    regionalAllEvents,
    wsdcHighlightRows,
  ]);

  const nonKursRegionalTotal = regionalNonKursEvents.length;

  // Falls die ausgewählte Stadt (15 km) für den aktiven Tab keine Treffer hat, bleiben die regionalen Fallbacks sichtbar
  const tabIsFallback =
    effectiveCity !== 'all' &&
    ((activeTab === 'party' && regionalParties.length === 0) ||
      (activeTab === 'kurs' && regionalCourses.length === 0) ||
      (activeTab === 'workshop' && regionalWorkshopsAndPro.length === 0));

  useEffect(() => {
    if (effectiveCity !== 'all' && !heroCities.some((c) => c.key === effectiveCity)) {
      setHeroCity('all');
    }
  }, [effectiveCity, heroCities]);

  const applyDoorFilter = (
    doorId: 'party' | 'kurs' | 'workshop' | 'wsdc',
    patch: Partial<PlannerFilterState>,
  ) => {
    trackUmamiEvent('Hero-Kachel Klick', { door: doorId, city: effectiveCity });
    if (onApplyFilterPatch) {
      onApplyFilterPatch(patch, { scroll: true });
    }
    scrollToEventsSection();
  };

  const nextParty = regionalParties[0] ?? regionalAllEvents.find((ev) => ev.kategorie === 'party');
  const nextWorkshop =
    regionalWorkshopsAndPro[0] ??
    regionalAllEvents.find((ev) => ev.kategorie !== 'party' && ev.kategorie !== 'kurs');
  const nextWsdc = wsdcHighlightRows[0];

  const tabOptions: { id: HannoverHighlightTab; label: string; shortLabel?: string }[] = [
    { id: 'party', label: locale === 'en' ? 'Socials' : 'Partys' },
    { id: 'kurs', label: locale === 'en' ? 'Classes' : 'Kurse' },
    {
      id: 'workshop',
      label: locale === 'en' ? 'Workshops & Pro' : 'Workshops & Pro',
      shortLabel: 'WS & Pro',
    },
    { id: 'wsdc', label: 'WSDC' },
  ];

  const getBadgeText = (ev: WcsEvent): string => {
    if (ev.wsdc) return 'WSDC';
    if (isProEvent(ev)) return '★ Pro-Event';
    if (ev.kategorie === 'party') return locale === 'en' ? 'Social' : 'Party';
    if (ev.kategorie === 'kurs') return locale === 'en' ? 'Class' : 'Kurs';
    if (ev.kategorie === 'workshop') return 'Workshop';
    if (ev.kategorie === 'sonstiges') return locale === 'en' ? 'Special' : 'Special';
    return 'Event';
  };

  return (
    <section
      data-hero-section="true"
      class="relative isolate overflow-clip bg-gradient-to-br from-wcsNavy-150 via-wcsNavy-100 to-wcsNavy-150 text-wcsNavy-900 border-b border-wcsNavy-200 dark:from-wcsNavy-900 dark:via-wcsNavy-800 dark:to-wcsNavy-950 dark:text-white dark:border-slate-800"
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -z-10 -top-24 -left-24 w-96 h-96 rounded-full"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-wcsPink-500) 20%, transparent) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -z-10 -bottom-24 right-0 w-[26rem] h-[26rem] rounded-full"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-wcsNavy-500) 22%, transparent) 0%, transparent 70%)',
        }}
      />

      <div class="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-4">
        {/* Haupt-Grid: Links Branding + Ortsfilter + 2×2 Live-Karten | Rechts entschlackte Regionale Highlights */}
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* Linke Spalte (7/12 auf lg+) */}
          <div class="lg:col-span-7 flex flex-col justify-between gap-4 min-w-0">
            {/* Logo, Claim & Headline */}
            <div class="flex items-start sm:items-center gap-4">
              <WcsLogo variant="hero" />
              <div class="min-w-0 space-y-1.5">
                <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p class="text-xs font-bold tracking-wide text-wcsPink-600 dark:text-wcsPink-400">
                    {getLocalizedClaim(locale)}
                  </p>
                  {ACTIVE_BRAND.teaserVideo && onOpenTeaserVideoModal && (
                    <button
                      type="button"
                      id="open-teaser-video-hero"
                      onClick={() => {
                        trackUmamiEvent('Teaser-Video öffnen', { position: 'Hero' });
                        onOpenTeaserVideoModal();
                      }}
                      class="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/95 dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white border border-wcsPink-500/50 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                    >
                      <span
                        aria-hidden="true"
                        class="w-4 h-4 rounded-full bg-wcsPink-500 text-white inline-flex items-center justify-center pl-0.5 shrink-0"
                      >
                        <svg class="w-2 h-2" fill="currentColor" viewBox="0 0 24 24">
                          <path d="M8 5.14v14l11-7-11-7Z" />
                        </svg>
                      </span>
                      <span>
                        {locale === 'en' ? 'Quick Tour' : 'Kurz-Tour'}{' '}
                        <span class="font-semibold opacity-65">
                          (
                          {locale === 'en'
                            ? ACTIVE_BRAND.teaserVideo.durationLabelEn
                            : ACTIVE_BRAND.teaserVideo.durationLabelDe}
                          )
                        </span>
                      </span>
                    </button>
                  )}
                </div>

                <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight text-wcsNavy-900 dark:text-white">
                  West Coast Swing{' '}
                  <span class="text-wcsPink-600 dark:text-wcsPink-400">Hannover &amp; Region</span>
                </h1>

                <p class="text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed max-w-2xl">
                  {locale === 'en'
                    ? 'Socials, regular classes, workshops & Pro events around Hannover – plus WSDC festivals worldwide.'
                    : 'Partys, Kurse, Workshops & Pro-Events rund um Hannover – plus WSDC-Festivals weltweit.'}
                </p>
              </div>
            </div>

            {/* Ortsfilter-Pills: „Region“ (≤ 175 km) + Städte mit 15-km-Umkreis */}
            {!loading && heroCities.length > 0 && (
              <div class="flex flex-wrap items-center gap-1.5" id="hero-city-pills">
                <button
                  type="button"
                  onClick={() => {
                    setHeroCity('all');
                    trackUmamiEvent('Hero-Ort gewählt', { city: 'region' });
                  }}
                  class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                    effectiveCity === 'all'
                      ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                      : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                  }`}
                >
                  Region ({nonKursRegionalTotal})
                </button>
                {visibleCities.map((city) => {
                  const active = effectiveCity === city.key;
                  return (
                    <button
                      key={city.key}
                      type="button"
                      title={
                        locale === 'en'
                          ? `${city.label} (+${LOCAL_RADIUS_KM} km)`
                          : `${city.label} (+${LOCAL_RADIUS_KM} km)`
                      }
                      onClick={() => {
                        setHeroCity(city.key);
                        trackUmamiEvent('Hero-Ort gewählt', { city: city.key });
                      }}
                      class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                        active
                          ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                          : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                      }`}
                    >
                      {city.label} ({city.count})
                    </button>
                  );
                })}
                {(hiddenCityCount > 0 || (citiesExpanded && extraCities.length > 0)) && (
                  <button
                    type="button"
                    id="toggle-hero-cities-btn"
                    onClick={() => setCitiesExpanded((prev) => !prev)}
                    class="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-dashed border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-600 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                  >
                    {citiesExpanded
                      ? locale === 'en'
                        ? 'Fewer cities'
                        : 'Weniger Orte'
                      : locale === 'en'
                        ? `+${hiddenCityCount} more`
                        : `+${hiddenCityCount} weitere`}
                  </button>
                )}
              </div>
            )}

            {/* 2×2 Live-Zahl-Türen */}
            <div class="grid grid-cols-2 gap-2.5 sm:gap-3">
              <button
                type="button"
                data-hero-door="party"
                onClick={() =>
                  applyDoorFilter('party', {
                    categories: ['party'],
                    homeCity: effectiveCity === 'all' ? 'hannover' : effectiveCity,
                    regionalScope: effectiveCity === 'all' ? 'region' : 'local',
                    proScope: 'off',
                    wsdcScope: 'off',
                  })
                }
                class="group text-left rounded-2xl p-3 sm:p-3.5 bg-wcsNavy-50/95 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500 dark:hover:border-wcsPink-500 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="w-8 h-8 rounded-xl inline-flex items-center justify-center bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400 shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M9 19V6l12-3v13M9 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm12-3a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" />
                    </svg>
                  </span>
                  <span class="text-xl sm:text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white leading-none">
                    {loading ? '–' : regionalParties.length}
                  </span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors">
                    {locale === 'en' ? 'Socials & Parties' : 'Partys & Socials'}
                  </div>
                  <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                    {nextParty
                      ? `${locale === 'en' ? 'Next' : 'Nächste'}: ${formatShortDate(nextParty.datum, locale)} · ${formatCityDisplayName(nextParty.region, nextParty.regionLabel)}`
                      : locale === 'en'
                        ? 'Explore regional socials'
                        : 'Regionale Partys entdecken'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-hero-door="kurs"
                onClick={() =>
                  applyDoorFilter('kurs', {
                    categories: ['kurs'],
                    homeCity: effectiveCity === 'all' ? 'hannover' : effectiveCity,
                    regionalScope: effectiveCity === 'all' ? 'region' : 'local',
                    proScope: 'off',
                    wsdcScope: 'off',
                  })
                }
                class="group text-left rounded-2xl p-3 sm:p-3.5 bg-wcsNavy-50/95 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500 dark:hover:border-wcsPink-500 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="w-8 h-8 rounded-xl inline-flex items-center justify-center bg-emerald-500/12 text-emerald-600 dark:text-emerald-400 shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                  </span>
                  <span class="text-xl sm:text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white leading-none">
                    {loading ? '–' : regionalCourses.length}
                  </span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors">
                    {locale === 'en' ? 'Regular Classes' : 'Laufende Kurse'}
                  </div>
                  <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                    {effectiveCity === 'all'
                      ? 'Hannover, BS, HB, BI …'
                      : locale === 'en'
                        ? `Within ${LOCAL_RADIUS_KM} km of ${effectiveCityLabel}`
                        : `Umkreis ${LOCAL_RADIUS_KM} km um ${effectiveCityLabel}`}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-hero-door="workshop"
                onClick={() =>
                  applyDoorFilter('workshop', {
                    categories: ['workshop', 'sonstiges'],
                    homeCity: effectiveCity === 'all' ? 'hannover' : effectiveCity,
                    regionalScope: effectiveCity === 'all' ? 'region' : 'local',
                    proScope: 'region',
                    wsdcScope: 'off',
                  })
                }
                class="group text-left rounded-2xl p-3 sm:p-3.5 bg-wcsNavy-50/95 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500 dark:hover:border-wcsPink-500 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="w-8 h-8 rounded-xl inline-flex items-center justify-center bg-amber-500/12 text-amber-600 dark:text-amber-400 shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <path stroke-linecap="round" stroke-linejoin="round" d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </span>
                  <span class="text-xl sm:text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white leading-none">
                    {loading ? '–' : regionalWorkshopsAndPro.length}
                  </span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors">
                    {locale === 'en' ? 'Workshops & Pro' : 'Workshops & Pro'}
                  </div>
                  <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                    {nextWorkshop
                      ? `${formatShortDate(nextWorkshop.datum, locale)} · ${formatCityDisplayName(nextWorkshop.region, nextWorkshop.regionLabel)}`
                      : locale === 'en'
                        ? 'Intensives & Pro weekends'
                        : 'Intensives & Pro-Weekends'}
                  </div>
                </div>
              </button>

              <button
                type="button"
                data-hero-door="wsdc"
                onClick={() =>
                  applyDoorFilter('wsdc', {
                    categories: [],
                    regionalScope: 'off',
                    proScope: 'off',
                    wsdcScope: 'all',
                  })
                }
                class="group text-left rounded-2xl p-3 sm:p-3.5 bg-wcsNavy-50/95 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500 dark:hover:border-wcsPink-500 shadow-xs transition-all cursor-pointer flex flex-col justify-between gap-2"
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="w-8 h-8 rounded-xl inline-flex items-center justify-center bg-sky-500/12 text-sky-600 dark:text-sky-400 shrink-0">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path stroke-linecap="round" stroke-linejoin="round" d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                    </svg>
                  </span>
                  <span class="text-xl sm:text-2xl font-extrabold tabular-nums text-wcsNavy-900 dark:text-white leading-none">
                    {loading ? '–' : wsdcAll.length}
                  </span>
                </div>
                <div class="min-w-0">
                  <div class="text-xs sm:text-sm font-bold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors">
                    {locale === 'en' ? 'WSDC Worldwide' : 'WSDC weltweit'}
                  </div>
                  <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 truncate">
                    {nextWsdc
                      ? `${locale === 'en' ? 'Next' : 'Nächstes'}: ${formatCityDisplayName(nextWsdc.region, nextWsdc.regionLabel)}`
                      : locale === 'en'
                        ? 'Global registry events'
                        : 'Weltweite Registry-Events'}
                  </div>
                </div>
              </button>
            </div>
          </div>

          {/* Rechte Spalte (5/12 auf lg+): Entschlackte Regionale Highlights-Box mit 4 Tabs */}
          <div
            data-hero-highlights-card="true"
            class="lg:col-span-5 rounded-3xl bg-wcsNavy-50/95 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-4 sm:p-5 flex flex-col justify-between gap-3.5 min-w-0"
          >
            <div class="space-y-3 min-w-0">
              <div class="flex items-start justify-between gap-2">
                <div class="min-w-0">
                  <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                    {locale === 'en' ? 'Regional Highlights' : 'Regionale Highlights'}
                  </span>
                  <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-tight truncate">
                    {activeTab === 'wsdc'
                      ? locale === 'en'
                        ? 'Next WSDC Events (DE)'
                        : 'Nächste WSDC-Events (DE)'
                      : tabIsFallback
                        ? locale === 'en'
                          ? 'Up Next (Region)'
                          : 'Als Nächstes (Region)'
                        : effectiveCity === 'all'
                          ? locale === 'en'
                            ? 'Up Next (Hannover & Region)'
                            : 'Als Nächstes (Hannover & Region)'
                          : locale === 'en'
                            ? `Up Next (${effectiveCityLabel} · +${LOCAL_RADIUS_KM} km)`
                            : `Als Nächstes (${effectiveCityLabel} · +${LOCAL_RADIUS_KM} km)`}
                  </h2>
                </div>
                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400 shrink-0">
                  Top 3
                </span>
              </div>

              {/* 4 Tabs: Partys | Kurse | WS & Pro | WSDC */}
              <div
                role="tablist"
                aria-label={locale === 'en' ? 'Highlight categories' : 'Highlight-Kategorien'}
                class="grid grid-cols-4 gap-1 p-1 rounded-xl bg-wcsNavy-150/80 dark:bg-wcsNavy-900/80 border border-wcsNavy-200 dark:border-slate-700/80"
              >
                {tabOptions.map((tab) => {
                  const selected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      data-hero-highlight-tab={tab.id}
                      title={tab.label}
                      onClick={() => {
                        setActiveTab(tab.id);
                        trackUmamiEvent('Hero-Highlight-Tab', { tab: tab.id });
                      }}
                      class={`px-1.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer truncate ${
                        selected
                          ? 'bg-white dark:bg-wcsNavy-800 text-wcsPink-600 dark:text-wcsPink-400 shadow-xs'
                          : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.shortLabel ? (
                        <>
                          <span class="sm:hidden">{tab.shortLabel}</span>
                          <span class="hidden sm:inline">{tab.shortLabel}</span>
                        </>
                      ) : (
                        tab.label
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Top-3 Zeilen */}
              <div class="divide-y divide-wcsNavy-200/80 dark:divide-slate-700/70">
                {loading ? (
                  <div class="py-6 text-center text-xs text-wcsNavy-500 dark:text-slate-400">
                    {locale === 'en' ? 'Loading upcoming events…' : 'Termine werden geladen…'}
                  </div>
                ) : highlightRows.length === 0 ? (
                  <div class="py-6 text-center text-xs text-wcsNavy-500 dark:text-slate-400">
                    {locale === 'en'
                      ? 'No upcoming entries in this category yet.'
                      : 'Aktuell keine Einträge in dieser Kategorie.'}
                  </div>
                ) : (
                  highlightRows.map((ev) => {
                    const detailHref = getEventDetailPath(ev, locale) ?? '#veranstaltungen';
                    const cityLabel = formatCityDisplayName(ev.region, ev.regionLabel);
                    const dateBadge = ev.datum
                      ? formatShortDate(ev.datum, locale)
                      : extractWeekdayBadge(ev.uhrzeit, locale);
                    return (
                      <div
                        key={ev.id}
                        data-hero-highlight-row="true"
                        class="py-2.5 flex items-start justify-between gap-2.5 group"
                      >
                        <a
                          href={detailHref}
                          onClick={() =>
                            trackUmamiEvent('Hero-Highlight-Klick', {
                              tab: activeTab,
                              eventId: ev.id,
                            })
                          }
                          class="flex items-start gap-2.5 min-w-0 flex-1"
                        >
                          <span class="min-w-[2.75rem] text-center px-1.5 py-0.5 rounded-md text-[11px] font-mono font-bold bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsPink-600 dark:text-wcsPink-400 shrink-0 mt-0.5 tabular-nums">
                            {dateBadge}
                          </span>
                          <div class="min-w-0 flex-1">
                            <div class="text-xs sm:text-[13px] font-bold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-600 dark:group-hover:text-wcsPink-400 transition-colors leading-snug line-clamp-2">
                              {ev.titel}
                            </div>
                            <div class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-wcsNavy-600 dark:text-slate-400">
                              <span class="inline-flex items-center gap-1">
                                <svg
                                  class="w-3 h-3 text-wcsPink-500 shrink-0"
                                  fill="none"
                                  stroke="currentColor"
                                  stroke-width="2"
                                  viewBox="0 0 24 24"
                                  aria-hidden="true"
                                >
                                  <path
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    d={LOCATION_PIN_OUTER_PATH}
                                  />
                                  <path
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    d={LOCATION_PIN_INNER_PATH}
                                  />
                                </svg>
                                <span>{cityLabel}</span>
                              </span>
                              {ev.kategorie === 'kurs' && ev.uhrzeit && (
                                <span class="truncate opacity-80">{ev.uhrzeit}</span>
                              )}
                            </div>
                          </div>
                        </a>

                        <div class="flex flex-col items-end gap-1 shrink-0">
                          <span class="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-wcsNavy-150 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300">
                            {getBadgeText(ev)}
                          </span>
                          {ev.datum && (
                            <button
                              type="button"
                              title={locale === 'en' ? 'Add to calendar' : 'In Kalender speichern'}
                              aria-label={
                                locale === 'en'
                                  ? `Add ${ev.titel} to calendar`
                                  : `${ev.titel} in Kalender speichern`
                              }
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenCalendarMenu(ev, 'Highlight', e.currentTarget as HTMLElement);
                              }}
                              class="p-1 rounded-md text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-900 transition-colors cursor-pointer"
                            >
                              <svg
                                class="w-3.5 h-3.5"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2"
                                viewBox="0 0 24 24"
                                aria-hidden="true"
                              >
                                <path
                                  stroke-linecap="round"
                                  stroke-linejoin="round"
                                  d={CALENDAR_ICON_PATH}
                                />
                              </svg>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <a
              href="#veranstaltungen"
              onClick={() => trackUmamiEvent('Hero: Alle Termine ansehen')}
              class="inline-flex items-center justify-between pt-2 border-t border-wcsNavy-200/80 dark:border-slate-700/70 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
            >
              <span>
                {locale === 'en' ? 'Browse all events & map' : 'Alle Termine & Karte ansehen'}
              </span>
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>

        {/* Schlanke Utility-Zeile (ersetzt die 8 gleichwertigen großen Buttons) */}
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 pt-3 border-t border-wcsNavy-200/80 dark:border-slate-700/70 text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
          <button
            type="button"
            id="open-calendar-subscribe-hero"
            onClick={() => {
              trackUmamiEvent('Kalender: Abo-Modal', { position: 'Hero' });
              onOpenSubscribeModal?.();
            }}
            class="inline-flex items-center gap-1.5 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
          >
            <svg
              class="w-3.5 h-3.5 text-wcsPink-500 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d={CALENDAR_ICON_PATH} />
            </svg>
            <span>{locale === 'en' ? 'Subscribe calendar' : 'Kalender-Abo'}</span>
          </button>

          {ACTIVE_BRAND.features.whatsappJoin && (
            <button
              type="button"
              id="open-whatsapp-modal-hero"
              onClick={() => {
                trackUmamiEvent('WhatsApp-Beitritt öffnen');
                onOpenWhatsAppModal?.();
              }}
              class="inline-flex items-center gap-1.5 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer"
            >
              <svg
                class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.6-5.1A8.5 8.5 0 1 1 21 12Z"
                />
              </svg>
              <span>{locale === 'en' ? 'WhatsApp Community' : 'WhatsApp-Community'}</span>
            </button>
          )}

          <button
            type="button"
            id="open-bpm-modal-hero"
            onClick={() => {
              trackUmamiEvent('BPM-Zähler öffnen', { position: 'Hero' });
              onOpenBpmModal?.();
            }}
            class="inline-flex items-center gap-1.5 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
          >
            <svg
              class="w-3.5 h-3.5 text-wcsPink-500 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 12h3.5l2.2-6.5 3.6 13 2.5-8.5L16.8 12H21"
              />
            </svg>
            <span>{locale === 'en' ? 'BPM Counter' : 'BPM-Zähler'}</span>
          </button>

          <button
            type="button"
            id="random-song-btn"
            title={
              locale === 'en'
                ? 'Play a random community track'
                : 'Zufälligen Community-Song abspielen'
            }
            aria-label={
              locale === 'en'
                ? 'Play a random community track'
                : 'Zufälligen Community-Song abspielen'
            }
            onClick={() => songPlayerRef.current?.playRandom()}
            class="inline-flex items-center gap-1.5 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
          >
            <svg
              class="w-3.5 h-3.5 text-wcsPink-500 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M9 19V6l12-3v13M9 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm12-3a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z"
              />
            </svg>
            <span>{locale === 'en' ? 'Random track' : 'Zufallssong'}</span>
          </button>

          <span aria-hidden="true" class="hidden sm:inline opacity-35">
            |
          </span>

          {ACTIVE_BRAND.features.facebookGroup && SITE_CONFIG.facebookGroupUrl && (
            <a
              href={SITE_CONFIG.facebookGroupUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-umami-event="Facebook-Gruppe"
              class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
            >
              Facebook ↗
            </a>
          )}

          {ACTIVE_BRAND.features.spotifyPlaylist && SITE_CONFIG.spotifyPlaylistUrl && (
            <a
              href={SITE_CONFIG.spotifyPlaylistUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-umami-event="Spotify-Playlist"
              class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
            >
              Spotify ↗
            </a>
          )}

          {ACTIVE_BRAND.features.spreadshop && SITE_CONFIG.spreadshopUrl && (
            <a
              href={SITE_CONFIG.spreadshopUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-umami-event="Shop (Hero)"
              class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
            >
              Shop ↗
            </a>
          )}
        </div>

        {/* Zufälliger Community-Song (Mini-Player klappt beim Klick auf) */}
        <CommunitySongPlayer theme={theme} actionRef={songPlayerRef} />
      </div>
    </section>
  );
}
