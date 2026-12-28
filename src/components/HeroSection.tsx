import { PIN_ICON_PATH } from '../lib/brandIcons.ts';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { ACTIVE_BRAND, getLocalizedClaim, SITE_CONFIG } from '../lib/config.ts';
import { isRegionalEvent } from '../lib/filter.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic, t } from '../lib/i18n.ts';
import {
  computeCityToEventDistanceKm,
  computeHighlightItemsPerPage,
  findRegionalFallbackParty,
  getVisibleHighlightEvents,
} from '../lib/heroHighlights.ts';
import {
  computeVisiblePillCount,
  getPillRowBudget,
  HERO_CORE_CITY_KEYS,
  sortHeroCities,
} from '../lib/pillLayout.ts';
import {
  clearStoredUserLocation,
  computeSugarPushHighlightBuckets,
  findNearestCityLabel,
  readStoredUserLocation,
  SUGARPUSH_NEAR_ME_RADIUS_KM,
  type StoredUserLocation,
  type SugarPushHighlightTab,
  writeStoredUserLocation,
} from '../lib/sugarpushHighlights.ts';
import type { ThemeMode } from '../lib/theme.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { CalendarArea } from './CalendarExportMenu.tsx';
import {
  CommunitySongPlayer,
  type CommunitySongPlayerHandle,
} from './CommunitySongPlayer.tsx';
import { HeroArrows, HeroHighlights } from './HeroHighlights.tsx';
import { SugarPushHeroAB } from './SugarPushHeroAB.tsx';
import { WcsLogo } from './WcsLogo.tsx';
import type { PlannerFilterState } from '../lib/plannerFilter.ts';

interface HeroSectionProps {
  events: readonly WcsEvent[];
  loading: boolean;
  theme: ThemeMode;
  onOpenCalendarMenu: (ev: WcsEvent, area: CalendarArea, anchorEl: HTMLElement) => void;
  onOpenWhatsAppModal?: () => void;
  onOpenBpmModal?: () => void;
  onOpenSubscribeModal?: () => void;
  onOpenTeaserVideoModal?: () => void;
  onShowLocalEvents?: (cityLabel?: string, radiusKm?: number) => void;
  activeCityKey?: string;
  onApplyFilterPatch?: (
    patch: Partial<PlannerFilterState>,
    opts?: { scroll?: boolean; saveHomeCity?: string; viewMode?: 'list' | 'timeline' },
  ) => void;
  onResetHeroFilter?: () => void;
}

export function HeroSection(props: HeroSectionProps) {
  if (ACTIVE_BRAND.id === 'sugarpush') {
    return (
      <SugarPushHeroAB
        events={props.events}
        loading={props.loading}
        theme={props.theme}
        activeCityKey={props.activeCityKey}
        onApplyFilterPatch={props.onApplyFilterPatch}
        onResetHeroFilter={props.onResetHeroFilter}
        onOpenBpmModal={props.onOpenBpmModal}
        onOpenSubscribeModal={props.onOpenSubscribeModal}
        onOpenTeaserVideoModal={props.onOpenTeaserVideoModal}
        onShowLocalEvents={props.onShowLocalEvents}
      />
    );
  }
  return <HannoverHeroSection {...props} />;
}

function HannoverHeroSection({
  events,
  loading,
  theme,
  onOpenCalendarMenu,
  onOpenWhatsAppModal,
  onOpenBpmModal,
  onOpenSubscribeModal,
  onOpenTeaserVideoModal,
  onShowLocalEvents,
}: HeroSectionProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
  const [heroCity, setHeroCity] = useState<string>(ACTIVE_BRAND.defaultHeroCity);
  const [sugarPushTab, setSugarPushTab] = useState<SugarPushHighlightTab>(() =>
    isSugarPush && readStoredUserLocation() ? 'near-me' : 'wsdc-eu',
  );
  const [userLocation, setUserLocation] = useState<StoredUserLocation | null>(() =>
    isSugarPush ? readStoredUserLocation() : null,
  );
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [citiesExpanded, setCitiesExpanded] = useState(false);
  const [expandedDescIds, setExpandedDescIds] = useState<string[]>([]);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 0,
  );
  const songPlayerRef = useRef<CommunitySongPlayerHandle | null>(null);

  const handleIndexChange = (nextIndex: number) => {
    setIndex(nextIndex);
    setExpandedDescIds([]);
  };

  const handleSelectCity = (cityKey: string) => {
    setHeroCity(cityKey);
    setIndex(0);
    setExpandedDescIds([]);
  };

  const handleSelectSugarPushTab = (nextTab: SugarPushHighlightTab) => {
    setSugarPushTab(nextTab);
    setLocationError(null);
    setIndex(0);
    setExpandedDescIds([]);
  };

  const handleClearUserLocation = () => {
    clearStoredUserLocation();
    setUserLocation(null);
    setLocationError(null);
    if (sugarPushTab === 'near-me') {
      setSugarPushTab('wsdc-eu');
    }
    setIndex(0);
    setExpandedDescIds([]);
  };

  const handleRequestUserLocation = () => {
    if (userLocation) {
      handleSelectSugarPushTab('near-me');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(
        pickPublic(
          {
            de: 'Standortabfrage ist in diesem Browser nicht verfügbar.',
            en: 'Location is not available in this browser.',
            fr: 'La géolocalisation n’est pas disponible dans ce navigateur.',
            pl: 'Lokalizacja nie jest dostępna w tej przeglądarce.',
          },
          pubLocale,
        ),
      );
      return;
    }
    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = findNearestCityLabel([lat, lng], events);
        const nextLoc: StoredUserLocation = {
          lat,
          lng,
          ...(label ? { label } : {}),
          updatedAt: Date.now(),
        };
        writeStoredUserLocation(nextLoc);
        setUserLocation(nextLoc);
        setSugarPushTab('near-me');
        setLocating(false);
        setIndex(0);
        setExpandedDescIds([]);
      },
      () => {
        setLocating(false);
        setLocationError(
          pickPublic(
            {
              de: 'Standortzugriff abgelehnt – es werden WSDC-Events in Europa gezeigt.',
              en: 'Location access declined. Showing WSDC Europe.',
              fr: 'Accès à la position refusé. Affichage des événements WSDC Europe.',
              pl: 'Odmówiono dostępu do lokalizacji. Pokazujemy wydarzenia WSDC w Europie.',
            },
            pubLocale,
          ),
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const handleToggleDescExpanded = (eventId: string, expanded: boolean) => {
    setExpandedDescIds((prev) => {
      if (expanded) {
        return prev.includes(eventId) ? prev : [...prev, eventId];
      }
      return prev.filter((id) => id !== eventId);
    });
  };

  const regionalDatedEvents = useMemo(
    () => (isSugarPush ? [] : events.filter((ev) => isRegionalEvent(ev) && Boolean(ev.datum))),
    [events, isSugarPush],
  );

  const sugarPushBuckets = useMemo(
    () => (isSugarPush ? computeSugarPushHighlightBuckets(events, userLocation) : null),
    [events, isSugarPush, userLocation],
  );

  const heroCities = useMemo(() => {
    if (isSugarPush) return [];
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const ev of regionalDatedEvents) {
      const existing = map.get(ev.region);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(ev.region, {
          key: ev.region,
          label: formatCityDisplayName(ev.region, ev.regionLabel),
          count: 1,
        });
      }
    }
    return sortHeroCities([...map.values()]);
  }, [regionalDatedEvents, isSugarPush]);

  // Kern-Orte immer sichtbar, Rest ausklappbar (ausgewählter Ort bleibt sichtbar)
  const coreCityKeys = HERO_CORE_CITY_KEYS as readonly string[];
  const coreCount = heroCities.filter((c) => coreCityKeys.includes(c.key)).length;
  const pillsRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLDivElement | null>(null);
  // Anzahl sichtbarer Orte-Pills (nach „Alle“); null = noch nicht gemessen → Kern-Orte
  const [fitCount, setFitCount] = useState<number | null>(null);
  const [layoutTick, setLayoutTick] = useState(0);

  useEffect(() => {
    if (isSugarPush) return;
    // Pill-Breiten ändern sich, sobald Webfonts (Inter/Plus Jakarta Sans) geladen sind -> neu messen
    let cancelled = false;
    document.fonts?.ready.then(() => {
      if (!cancelled) setLayoutTick((t) => t + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [isSugarPush]);

  useEffect(() => {
    if (isSugarPush) return;
    const el = pillsRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastWidth = el.clientWidth;
    const ro = new ResizeObserver(() => {
      if (el.clientWidth !== lastWidth) {
        lastWidth = el.clientWidth;
        setLayoutTick((t) => t + 1);
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading, heroCities.length, isSugarPush]);

  useLayoutEffect(() => {
    if (isSugarPush) return;
    const box = pillsRef.current;
    const m = measureRef.current;
    if (!box || !m) return;
    const kids = Array.from(m.children) as HTMLElement[];
    // Reihenfolge im Messcontainer: Alle, Orte…, Toggle
    if (kids.length < heroCities.length + 2) return;
    const widths = kids.map((k) => k.getBoundingClientRect().width);
    setFitCount(
      computeVisiblePillCount({
        firstWidth: widths[0],
        widths: widths.slice(1, 1 + heroCities.length),
        toggleWidth: widths[widths.length - 1],
        containerWidth: box.clientWidth,
        gap: 6,
        maxRows: getPillRowBudget(window.innerWidth),
        minVisible: coreCount,
      }),
    );
  }, [heroCities, layoutTick, regionalDatedEvents.length, coreCount, isSugarPush]);

  const visibleLimit = fitCount ?? coreCount;
  const extraCityCount = Math.max(0, heroCities.length - visibleLimit);
  const canToggle = extraCityCount > 0 || citiesExpanded;

  const effectiveCity =
    heroCity === 'all' || heroCities.some((c) => c.key === heroCity)
      ? heroCity
      : heroCities.some((c) => c.key === 'hannover')
        ? 'hannover'
        : 'all';

  const effectiveSugarPushTab: SugarPushHighlightTab =
    sugarPushTab === 'near-me' && !userLocation ? 'wsdc-eu' : sugarPushTab;

  const highlights = useMemo(() => {
    if (isSugarPush && sugarPushBuckets) {
      switch (effectiveSugarPushTab) {
        case 'wsdc-global':
          return sugarPushBuckets.wsdcGlobal;
        case 'pro':
          return sugarPushBuckets.pro;
        case 'near-me':
          return sugarPushBuckets.nearMe;
        case 'wsdc-eu':
        default:
          return sugarPushBuckets.wsdcEu;
      }
    }
    return effectiveCity === 'all'
      ? regionalDatedEvents
      : regionalDatedEvents.filter((ev) => ev.region === effectiveCity);
  }, [isSugarPush, sugarPushBuckets, effectiveSugarPushTab, regionalDatedEvents, effectiveCity]);

  const regionalFallbackParty = useMemo(() => {
    if (isSugarPush) return null;
    const party = findRegionalFallbackParty(regionalDatedEvents, effectiveCity);
    if (!party) return null;
    const distKm = computeCityToEventDistanceKm(effectiveCity, party, regionalDatedEvents);
    return { ...party, distanceKm: distKm };
  }, [isSugarPush, regionalDatedEvents, effectiveCity]);

  const itemsPerPage = computeHighlightItemsPerPage(viewportWidth, highlights.length);
  const hasMobilePartyTeaser = Boolean(regionalFallbackParty) && itemsPerPage === 1;

  const hasExpandedDesc = expandedDescIds.length > 0;
  const isHighlightsCardExpanded = citiesExpanded || hasExpandedDesc;
  const mobileMinHeight = hasMobilePartyTeaser
    ? 'min-h-[clamp(41.5rem,79svh,46rem)]'
    : 'min-h-[clamp(33rem,68svh,38rem)]';
  const mobileHeight = hasMobilePartyTeaser
    ? 'h-[clamp(41.5rem,79svh,46rem)]'
    : 'h-[clamp(33rem,68svh,38rem)]';
  const highlightsCardHeightClass = isHighlightsCardExpanded
    ? `${mobileMinHeight} lg:min-h-[clamp(30rem,calc(100svh-8.5rem),56rem)] xl:h-auto xl:min-h-[clamp(22rem,calc(100svh-29rem),29rem)]`
    : `${mobileHeight} lg:h-auto lg:min-h-[clamp(30rem,calc(100svh-8.5rem),56rem)] xl:min-h-0 xl:h-[clamp(22rem,calc(100svh-29rem),29rem)]`;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      const nextWidth = window.innerWidth;
      setViewportWidth((prev) => (prev === nextWidth ? prev : nextWidth));
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const effectiveArrowItemsPerPage =
    regionalFallbackParty && itemsPerPage === 2 ? 1 : itemsPerPage;
  const visibleHighlights = getVisibleHighlightEvents(
    highlights,
    index,
    effectiveArrowItemsPerPage,
  );

  return (
    <section
      data-hero-section="true"
      class="relative isolate overflow-clip min-h-[calc(100svh-4rem-1px)] sm:min-h-[calc(100svh-5rem-1px)] flex flex-col justify-center bg-gradient-to-br from-wcsNavy-150 via-wcsNavy-100 to-wcsNavy-150 text-wcsNavy-900 border-b border-wcsNavy-200 dark:from-wcsNavy-900 dark:via-wcsNavy-800 dark:to-wcsNavy-950 dark:text-white dark:border-slate-800"
    >
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -z-10 -top-24 -left-24 w-96 h-96 rounded-full"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-wcsPink-500) 24%, transparent) 0%, transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        class="pointer-events-none absolute -z-10 -bottom-24 right-0 w-[28rem] h-[28rem] rounded-full"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-wcsNavy-500) 24%, transparent) 0%, transparent 70%)',
        }}
      />

      <div class="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 lg:py-6">
        <div class="grid grid-cols-1 lg:grid-cols-12 xl:grid-cols-1 gap-8 lg:gap-10 xl:gap-6 items-center">
          {/* Oben auf xl / links auf lg: Logo, Titel & Community-Buttons */}
          <div class="lg:col-span-7 xl:col-span-1 space-y-6 xl:space-y-5">
            <div class="flex flex-col sm:flex-row sm:items-center gap-6">
              <WcsLogo variant="hero" />

              <div class="text-center sm:text-left space-y-3">
                {ACTIVE_BRAND.id === 'sugarpush' ? (
                  <>
                    <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-wcsNavy-900 dark:text-white">
                      Sugar Push{' '}
                      <span class="text-wcsPink-600 dark:text-wcsPink-400">
                        You are West Coast Swing
                      </span>
                    </h1>
                    <p class="text-sm sm:text-base font-bold tracking-tight text-wcsPink-600 dark:text-wcsPink-400">
                      {pickPublic(
                        {
                          de: 'Every floor matters – from your hometown to global events.',
                          en: 'Every floor matters – from your hometown to global events.',
                          fr: 'Chaque piste compte – de votre ville locale aux événements mondiaux.',
                          pl: 'Każdy parkiet ma znaczenie – od lokalnych imprez po światowe wydarzenia.',
                        },
                        locale,
                      )}
                    </p>
                    <p class="text-sm text-wcsNavy-700 dark:text-slate-300 max-w-xl xl:max-w-3xl leading-relaxed">
                      {pickPublic(
                        {
                          de: 'Kuratierter West Coast Swing Kalender für Socials, Pro-Workshops & WSDC-Festivals – mit Karte, Merkliste, Kalender-Abo und fairer Pinnwand für Tickets & Anmeldepartner. ',
                          en: 'Curated West Coast Swing calendar for socials, Pro workshops & WSDC festivals – with map, watchlist, calendar sync and a fair noticeboard for tickets & registration partners. ',
                          fr: 'Agenda West Coast Swing : socials, stages Pro et festivals WSDC – avec carte, favoris, abonnement calendrier et tableau d’échanges pour billets et partenaires. ',
                          pl: 'Starannie prowadzony kalendarz West Coast Swing dla sociali, warsztatów Pro i festiwali WSDC – z mapą, listą obserwowanych, subskrypcją kalendarza oraz uczciwą tablicą wymiany biletów i partnerów. ',
                        },
                        locale,
                      )}
                      <a
                        href={getLocalizedRoute('about', locale)}
                        onClick={() => trackUmamiEvent('About (Hero)')}
                        class="inline-flex items-center gap-1 underline underline-offset-4 decoration-dotted font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors whitespace-nowrap"
                      >
                        {pickPublic(
                          {
                            de: 'Über das Projekt →',
                            en: 'About the project →',
                            fr: 'À propos du projet →',
                            pl: 'O projekcie →',
                          },
                          locale,
                        )}
                      </a>
                    </p>
                  </>
                ) : (
                  <>
                    <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-wcsNavy-900 dark:text-white">
                      West Coast Swing{' '}
                      <span class="text-wcsPink-600 dark:text-wcsPink-400">Hannover &amp; Region</span>
                    </h1>
                    <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 max-w-xl xl:max-w-3xl leading-relaxed">
                      {locale === 'en'
                        ? 'Dance locally, get inspired globally: West Coast Swing socials, classes & workshops in Hannover & region – plus European socials, Pro Events, and WSDC festivals worldwide.'
                        : 'Vor Ort tanzen, weltweit inspirieren lassen: WCS-Partys, Kurse & Workshops in Hannover & Region – plus europäische Socials, Pro-Events und WSDC-Festivals weltweit.'}
                    </p>
                  </>
                )}
                {(ACTIVE_BRAND.id !== 'sugarpush' ||
                  (ACTIVE_BRAND.teaserVideo && onOpenTeaserVideoModal)) && (
                  <div class="flex flex-wrap items-center justify-center sm:justify-start gap-x-3.5 gap-y-2">
                    {ACTIVE_BRAND.id !== 'sugarpush' && (
                      <p class="text-xs font-bold tracking-wide text-wcsPink-600 dark:text-wcsPink-400">
                        {getLocalizedClaim(locale)}
                      </p>
                    )}
                    {ACTIVE_BRAND.teaserVideo && onOpenTeaserVideoModal && (
                      <button
                        type="button"
                        id="open-teaser-video-hero"
                        onClick={() => {
                          trackUmamiEvent('Teaser-Video öffnen', { position: 'Hero' });
                          onOpenTeaserVideoModal();
                        }}
                        class="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full text-xs font-extrabold bg-white/95 dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white border border-wcsPink-500/60 dark:border-wcsPink-500/55 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs ring-2 ring-wcsPink-500/12 hover:ring-wcsPink-500/25 transition-all cursor-pointer"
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
                              de: 'Kurz-Tour',
                              en: 'Quick Tour',
                              fr: 'Aperçu rapide',
                              pl: 'Szybki przewodnik',
                            },
                            locale,
                          )}{' '}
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
                )}
              </div>
            </div>

            {/* Community- & Schnellzugriff-Leiste */}
            <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <a
                href="#veranstaltungen"
                class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors"
              >
                <span>
                  {pickPublic(
                    {
                      de: 'Zu den Terminen',
                      en: 'Browse events',
                      fr: 'Voir les événements',
                      pl: 'Przeglądaj wydarzenia',
                    },
                    locale,
                  )}
                </span>
                <span aria-hidden="true">↓</span>
              </a>

              {isSugarPush && (
                <a
                  href={getLocalizedRoute('swapBoard', locale)}
                  id="open-swap-board-hero"
                  onClick={() => trackUmamiEvent('Swap Board (Hero)')}
                  aria-label={pickPublic(
                    {
                      de: 'Ticket-Tausch & Partnersuche',
                      en: 'Ticket Swap & Partner Search',
                      fr: 'Échange de billets & recherche de partenaire',
                      pl: 'Wymiana biletów i szukanie partnera',
                    },
                    locale,
                  )}
                  title={pickPublic(
                    {
                      de: 'Ticket-Tausch & Partnersuche',
                      en: 'Ticket Swap & Partner Search',
                      fr: 'Échange de billets & recherche de partenaire',
                      pl: 'Wymiana biletów i szukanie partnera',
                    },
                    locale,
                  )}
                  class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/50 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  <svg class="w-4 h-4 text-wcsPink-500 shrink-0" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path fill="currentColor" transform="rotate(35 12 12)" d={PIN_ICON_PATH} />
                  </svg>
                  <span>
                    {pickPublic(
                      {
                        de: 'Tickets & Partner',
                        en: 'Tickets & Partners',
                        fr: 'Billets & partenaires',
                        pl: 'Bilety i partnerzy',
                      },
                      locale,
                    )}
                  </span>
                </a>
              )}

              {isSugarPush && (
                <a
                  href={getLocalizedRoute('pros', locale)}
                  id="open-pro-radar-hero"
                  onClick={() => trackUmamiEvent('Pro-Radar (Hero)')}
                  class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/50 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  <svg
                    class="w-4 h-4 text-wcsPink-500 shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  <span>
                    {pickPublic(
                      {
                        de: 'Pro- & Trainer-Radar',
                        en: 'Pro & Teacher Radar',
                        fr: 'Radar Pros & Professeurs',
                        pl: 'Radar Pro i instruktorów',
                      },
                      locale,
                    )}
                  </span>
                </a>
              )}

              {ACTIVE_BRAND.features.whatsappJoin && (
                <button
                  type="button"
                  id="open-whatsapp-modal-hero"
                  onClick={() => {
                    trackUmamiEvent('WhatsApp-Beitritt öffnen');
                    onOpenWhatsAppModal?.();
                  }}
                  class="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-colors cursor-pointer"
                >
                  <span>{locale === 'en' ? 'WhatsApp Community' : 'WhatsApp-Community'}</span>
                </button>
              )}

              <button
                type="button"
                id="open-calendar-subscribe-hero"
                onClick={() => {
                  trackUmamiEvent('Kalender: Abo-Modal', { position: 'Hero' });
                  onOpenSubscribeModal?.();
                }}
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsPink-500/45 dark:border-wcsPink-500/40 text-wcsNavy-900 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-colors cursor-pointer"
              >
                <svg
                  class="w-4 h-4 text-wcsPink-500 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5m-9-3.75h.008v.008H12v-.008Z"
                  />
                </svg>
                <span>{t('common.subscribeCalendar', locale)}</span>
              </button>

              {ACTIVE_BRAND.features.facebookGroup && SITE_CONFIG.facebookGroupUrl && (
                <a
                  href={SITE_CONFIG.facebookGroupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="Facebook-Gruppe"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
                >
                  <span>Facebook ↗</span>
                </a>
              )}

              {ACTIVE_BRAND.features.spotifyPlaylist && SITE_CONFIG.spotifyPlaylistUrl && (
                <a
                  href={SITE_CONFIG.spotifyPlaylistUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="Spotify-Playlist"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
                >
                  <span>Spotify ↗</span>
                </a>
              )}

              {ACTIVE_BRAND.features.spreadshop && SITE_CONFIG.spreadshopUrl && (
                <a
                  href={SITE_CONFIG.spreadshopUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="Shop (Hero)"
                  class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
                >
                  <span>Shop ↗</span>
                </a>
              )}

              <button
                type="button"
                id="open-bpm-modal-hero"
                onClick={() => {
                  trackUmamiEvent('BPM-Zähler öffnen', { position: 'Hero' });
                  onOpenBpmModal?.();
                }}
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
              >
                <svg
                  class="w-4 h-4 text-wcsPink-500 shrink-0"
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
                <span>
                  {pickPublic(
                    {
                      de: 'BPM-Zähler',
                      en: 'BPM Counter',
                      fr: 'Compteur BPM',
                      pl: 'Licznik BPM',
                    },
                    locale,
                  )}
                </span>
              </button>

              <button
                type="button"
                id="random-song-btn"
                title={pickPublic(
                  {
                    de: 'Zufälligen Community-Song abspielen',
                    en: 'Play a random community track',
                    fr: 'Lire un morceau aléatoire de la communauté',
                    pl: 'Odtwórz losowy utwór społeczności',
                  },
                  locale,
                )}
                aria-label={pickPublic(
                  {
                    de: 'Zufälligen Community-Song abspielen',
                    en: 'Play a random community track',
                    fr: 'Lire un morceau aléatoire de la communauté',
                    pl: 'Odtwórz losowy utwór społeczności',
                  },
                  locale,
                )}
                onClick={() => songPlayerRef.current?.playRandom()}
                class="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
              >
                <svg
                  class="w-4 h-4 text-wcsPink-500 shrink-0"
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
                <span>
                  {pickPublic(
                    {
                      de: 'Zufallssong',
                      en: 'Random track',
                      fr: 'Morceau aléatoire',
                      pl: 'Losowy utwór',
                    },
                    locale,
                  )}
                </span>
              </button>
            </div>

            {/* Zufälliger Community-Song (Mini-Player klappt beim Klick auf) */}
            <CommunitySongPlayer theme={theme} actionRef={songPlayerRef} />
          </div>

          {/* Unten über volle Breite auf xl (3-Spalten-Band) / rechte Spalte auf lg: Regionale Highlights */}
          <div class="lg:col-span-5 xl:col-span-1">
            <div
              data-hero-highlights-card="true"
              class={`rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-3.5 sm:p-4 xl:p-5 flex flex-col gap-2.5 sm:gap-3 xl:grid xl:grid-cols-[17rem_minmax(0,1fr)] xl:gap-5 ${highlightsCardHeightClass}`}
            >
              <div
                data-hero-controls-col="true"
                class="flex flex-col gap-2.5 sm:gap-3 xl:gap-4 shrink-0 xl:min-h-0"
              >
                <div class="flex items-center justify-between gap-2 shrink-0 xl:flex-col xl:items-start xl:gap-2.5">
                  <div class="min-w-0">
                    <span class="block text-[11px] font-bold uppercase tracking-wider text-wcsPink-500">
                      {isSugarPush && effectiveSugarPushTab === 'near-me'
                        ? pickPublic(
                            {
                              de: `Im Umkreis von ${sugarPushBuckets?.nearMeRadiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM} km`,
                              en: `Within ${sugarPushBuckets?.nearMeRadiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM} km`,
                              fr: `Dans un rayon de ${sugarPushBuckets?.nearMeRadiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM} km`,
                              pl: `W promieniu ${sugarPushBuckets?.nearMeRadiusKm ?? SUGARPUSH_NEAR_ME_RADIUS_KM} km`,
                            },
                            locale,
                          )
                        : pickPublic(
                            {
                              de: 'Nächste Termine',
                              en: 'Upcoming',
                              fr: 'À venir',
                              pl: 'Nadchodzące',
                            },
                            locale,
                          )}
                    </span>
                    <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white leading-tight">
                      {isSugarPush
                        ? effectiveSugarPushTab === 'near-me' && userLocation?.label
                          ? pickPublic(
                              {
                                de: `Rund um ${userLocation.label}`,
                                en: `Near ${userLocation.label}`,
                                fr: `Autour de ${userLocation.label}`,
                                pl: `W pobliżu: ${userLocation.label}`,
                              },
                              locale,
                            )
                          : effectiveSugarPushTab === 'near-me'
                            ? pickPublic(
                                {
                                  de: 'Events in deiner Nähe',
                                  en: 'Events near you',
                                  fr: 'Événements près de vous',
                                  pl: 'Wydarzenia w pobliżu',
                                },
                                locale,
                              )
                            : pickPublic(
                                {
                                  de: 'Highlights',
                                  en: 'Highlights',
                                  fr: 'À la une',
                                  pl: 'Polecane',
                                },
                                locale,
                              )
                        : locale === 'en'
                          ? 'Regional Highlights'
                          : 'Regionale Highlights'}
                    </h2>
                  </div>

                  <HeroArrows
                    index={visibleHighlights.startIndex}
                    count={highlights.length}
                    itemsPerPage={effectiveArrowItemsPerPage}
                    visibleCount={visibleHighlights.items.length}
                    onChange={handleIndexChange}
                  />
                </div>

                {/* SugarPush: kuratierte Highlight-Pills + Opt-in-Standortabfrage */}
                {isSugarPush && !loading && sugarPushBuckets && (
                  <div class="flex flex-col gap-2 shrink-0">
                    <div id="hero-city-pills" class="flex flex-wrap gap-1.5 shrink-0">
                      <button
                        type="button"
                        data-hero-pill="wsdc-eu"
                        onClick={() => handleSelectSugarPushTab('wsdc-eu')}
                        class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          effectiveSugarPushTab === 'wsdc-eu'
                            ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                            : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                        }`}
                      >
                        {pickPublic(
                          {
                            de: 'WSDC Europa',
                            en: 'WSDC Europe',
                            fr: 'WSDC Europe',
                            pl: 'WSDC Europa',
                          },
                          locale,
                        )}{' '}
                        ({sugarPushBuckets.wsdcEu.length})
                      </button>

                      <button
                        type="button"
                        data-hero-pill="wsdc-global"
                        onClick={() => handleSelectSugarPushTab('wsdc-global')}
                        class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          effectiveSugarPushTab === 'wsdc-global'
                            ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                            : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                        }`}
                      >
                        {pickPublic(
                          {
                            de: 'WSDC weltweit',
                            en: 'WSDC Global',
                            fr: 'WSDC Monde',
                            pl: 'WSDC Świat',
                          },
                          locale,
                        )}{' '}
                        ({sugarPushBuckets.wsdcGlobal.length})
                      </button>

                      <button
                        type="button"
                        data-hero-pill="pro"
                        onClick={() => handleSelectSugarPushTab('pro')}
                        class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                          effectiveSugarPushTab === 'pro'
                            ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                            : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                        }`}
                      >
                        {pickPublic(
                          {
                            de: 'Pro-Events',
                            en: 'Pro Events',
                            fr: 'Pro Events',
                            pl: 'Pro Events',
                          },
                          locale,
                        )}{' '}
                        ({sugarPushBuckets.pro.length})
                      </button>

                      <div class="inline-flex items-center gap-0.5">
                        <button
                          type="button"
                          id="hero-near-me-btn"
                          data-hero-pill="near-me"
                          disabled={locating}
                          onClick={handleRequestUserLocation}
                          class={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-60 ${
                            effectiveSugarPushTab === 'near-me'
                              ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                              : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                          }`}
                        >
                          <svg
                            class="w-3 h-3 shrink-0"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2.2"
                            viewBox="0 0 24 24"
                            aria-hidden="true"
                          >
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              d="M15 10.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
                            />
                            <path
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1 1 15 0Z"
                            />
                          </svg>
                          <span>
                            {locating
                              ? pickPublic(
                                  { de: 'Suche…', en: 'Locating…', fr: 'Localisation…', pl: 'Lokalizowanie…' },
                                  locale,
                                )
                              : userLocation
                                ? `${
                                    userLocation.label
                                      ? pickPublic(
                                          {
                                            de: `Bei ${userLocation.label}`,
                                            en: `Near ${userLocation.label}`,
                                            fr: `Près de ${userLocation.label}`,
                                            pl: `Blisko: ${userLocation.label}`,
                                          },
                                          locale,
                                        )
                                      : pickPublic(
                                          {
                                            de: 'In der Nähe',
                                            en: 'Near me',
                                            fr: 'Près de moi',
                                            pl: 'W pobliżu',
                                          },
                                          locale,
                                        )
                                  } (${sugarPushBuckets.nearMe.length})`
                                : pickPublic(
                                    {
                                      de: 'In meiner Nähe',
                                      en: 'Near me',
                                      fr: 'Près de moi',
                                      pl: 'W pobliżu',
                                    },
                                    locale,
                                  )}
                          </span>
                        </button>
                        {userLocation && (
                          <button
                            type="button"
                            id="hero-near-me-clear"
                            onClick={handleClearUserLocation}
                            title={pickPublic(
                              {
                                de: 'Gespeicherten Standort entfernen',
                                en: 'Clear saved location',
                                fr: 'Effacer le lieu enregistré',
                                pl: 'Usuń zapisaną lokalizację',
                              },
                              locale,
                            )}
                            aria-label={pickPublic(
                              {
                                de: 'Gespeicherten Standort entfernen',
                                en: 'Clear saved location',
                                fr: 'Effacer le lieu enregistré',
                                pl: 'Usuń zapisaną lokalizację',
                              },
                              locale,
                            )}
                            class="inline-flex items-center justify-center w-5 h-5 rounded-full text-[11px] font-bold text-wcsNavy-500 dark:text-slate-400 hover:bg-wcsNavy-200 dark:hover:bg-slate-700 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>

                    {effectiveSugarPushTab === 'near-me' &&
                      sugarPushBuckets.nearMeTotalCount > sugarPushBuckets.nearMe.length && (
                        <a
                          href="#veranstaltungen"
                          onClick={() =>
                            onShowLocalEvents?.(
                              userLocation?.label,
                              sugarPushBuckets.nearMeRadiusKm,
                            )
                          }
                          class="self-start text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                        >
                          {pickPublic(
                            {
                              de: 'Alle lokalen Events →',
                              en: 'All local events →',
                              fr: 'Tous les événements locaux →',
                              pl: 'Wszystkie lokalne wydarzenia →',
                            },
                            locale,
                          )}
                        </a>
                      )}

                    {locationError && (
                      <p
                        id="hero-location-error"
                        class="text-[11px] text-wcsNavy-600 dark:text-slate-400 leading-snug"
                      >
                        {locationError}
                      </p>
                    )}
                  </div>
                )}

                {/* Städte-Buttons mit Anzahl der Treffer (Standard: Hannover) */}
                {!isSugarPush && !loading && heroCities.length > 0 && (
                  <div
                    id="hero-city-pills"
                    ref={pillsRef}
                    class="relative flex flex-wrap gap-1.5 shrink-0"
                  >
                    {/* Unsichtbarer Messcontainer: alle Pills + Toggle in Originalgröße */}
                    <div
                      ref={measureRef}
                      aria-hidden="true"
                      class="pointer-events-none invisible absolute left-0 top-0 flex h-0 w-max gap-1.5 overflow-hidden whitespace-nowrap"
                    >
                      <span class="px-2.5 py-1 border text-[11px] font-semibold">
                        {t('common.all', locale)} ({regionalDatedEvents.length})
                      </span>
                      {heroCities.map((c) => (
                        <span key={c.key} class="px-2.5 py-1 border text-[11px] font-semibold">
                          {c.label} ({c.count})
                        </span>
                      ))}
                      <span class="px-2.5 py-1 border text-[11px] font-bold">
                        {pickPublic(
                          {
                            de: `+ ${heroCities.length} weitere Orte`,
                            en: `+ ${heroCities.length} more cities`,
                            fr: `+ ${heroCities.length} autres villes`,
                            pl: `+ ${heroCities.length} innych miast`,
                          },
                          pubLocale,
                        )}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        handleSelectCity('all');
                        trackUmamiEvent('Hero-Filter: Stadt', { stadt: 'all' });
                      }}
                      class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                        effectiveCity === 'all'
                          ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                          : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                      }`}
                    >
                      {t('common.all', locale)} ({regionalDatedEvents.length})
                    </button>
                    {heroCities
                      .filter(
                        (c, i) => citiesExpanded || i < visibleLimit || c.key === effectiveCity,
                      )
                      .map((c) => {
                        const active = effectiveCity === c.key;
                        return (
                          <button
                            key={c.key}
                            type="button"
                            onClick={() => {
                              handleSelectCity(c.key);
                              trackUmamiEvent('Hero-Filter: Stadt', { stadt: c.key });
                            }}
                            class={`px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors cursor-pointer ${
                              active
                                ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                            }`}
                          >
                            {c.label} ({c.count})
                          </button>
                        );
                      })}
                    {canToggle && (
                      <button
                        type="button"
                        id="toggle-hero-cities-btn"
                        onClick={() => {
                          setCitiesExpanded((e) => !e);
                          trackUmamiEvent('Hero-Filter: Weitere Orte', {
                            aktion: citiesExpanded ? 'einklappen' : 'ausklappen',
                            sichtbar: citiesExpanded ? visibleLimit : heroCities.length,
                          });
                        }}
                        class="px-2.5 py-1 rounded-full text-[11px] font-bold text-wcsPink-500 bg-wcsPink-500/10 hover:bg-wcsPink-500/20 cursor-pointer"
                      >
                        {citiesExpanded
                          ? pickPublic(
                              {
                                de: 'Weniger Orte',
                                en: 'Fewer cities',
                                fr: 'Moins de villes',
                                pl: 'Mniej miast',
                              },
                              pubLocale,
                            )
                          : pickPublic(
                              {
                                de: `+ ${extraCityCount} weitere Orte`,
                                en: `+ ${extraCityCount} more cities`,
                                fr: `+ ${extraCityCount} autres villes`,
                                pl: `+ ${extraCityCount} innych miast`,
                              },
                              pubLocale,
                            )}
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div
                data-hero-highlights-slot="true"
                class="flex-1 min-h-0 flex flex-col xl:h-full"
              >
                {loading ? (
                  <div class="flex-1 min-h-0 flex items-center justify-center">
                    <p class="text-xs text-wcsNavy-500 dark:text-slate-400 text-center">
                      {pickPublic(
                        { de: 'Lade...', en: 'Loading...', fr: 'Chargement…', pl: 'Wczytywanie…' },
                        pubLocale,
                      )}
                    </p>
                  </div>
                ) : highlights.length === 0 ? (
                  <div class="flex-1 min-h-0 flex flex-col justify-center rounded-2xl bg-wcsNavy-100/70 dark:bg-wcsNavy-900/70 p-4 text-xs text-wcsNavy-700 dark:text-slate-300 space-y-2">
                    <p>
                      {pickPublic(
                        {
                          de: 'Aktuell keine datierten Termine für diese Auswahl.',
                          en: 'Currently no dated events for this selection.',
                          fr: 'Aucun événement daté pour cette sélection pour le moment.',
                          pl: 'Brak wydarzeń z datą dla tego wyboru.',
                        },
                        pubLocale,
                      )}
                    </p>
                    {isSugarPush && effectiveSugarPushTab !== 'wsdc-eu' ? (
                      <button
                        type="button"
                        onClick={() => handleSelectSugarPushTab('wsdc-eu')}
                        class="self-start font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                      >
                        {pickPublic(
                          {
                            de: 'WSDC Europa anzeigen →',
                            en: 'Show WSDC Europe →',
                            fr: 'Afficher WSDC Europe →',
                            pl: 'Pokaż WSDC Europa →',
                          },
                          pubLocale,
                        )}
                      </button>
                    ) : !isSugarPush && effectiveCity !== 'all' ? (
                      <button
                        type="button"
                        onClick={() => handleSelectCity('all')}
                        class="self-start font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                      >
                        {pickPublic(
                          {
                            de: 'Alle Städte anzeigen →',
                            en: 'Show all cities →',
                            fr: 'Afficher toutes les villes →',
                            pl: 'Pokaż wszystkie miasta →',
                          },
                          pubLocale,
                        )}
                      </button>
                    ) : null}
                  </div>
                ) : (
                  <HeroHighlights
                    events={highlights}
                    index={visibleHighlights.startIndex}
                    itemsPerPage={itemsPerPage}
                    onIndexChange={handleIndexChange}
                    onOpenCalendarMenu={onOpenCalendarMenu}
                    expandedDescIds={expandedDescIds}
                    onToggleDescExpanded={handleToggleDescExpanded}
                    lockClamp={citiesExpanded}
                    pinnedPartyEvent={regionalFallbackParty}
                    onSelectPinnedPartyCity={handleSelectCity}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
