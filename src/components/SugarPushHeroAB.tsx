import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  CALENDAR_ICON_PATH,
  LOCATION_PIN_INNER_PATH,
  LOCATION_PIN_OUTER_PATH,
  PIN_ICON_PATH,
  USERS_ICON_PATH,
} from '../lib/brandIcons.ts';
import {
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  pickPublic,
  t,
  type PublicLocale,
} from '../lib/i18n.ts';
import { normalizeKey } from '../lib/geo.ts';
import {
  NO_KURS_CATEGORIES,
  canonicalizeAreaScope,
  getHomeCityStorageKey,
  readStoredHomeCity,
  resolveHomeCityCountryCode,
  type PlannerFilterState,
} from '../lib/plannerFilter.ts';
import {
  computeSugarPushHeroStats,
  getSugarPushDefaultFilterForLocale,
  resolveProOrWsdcAreaScopeWithFallback,
  searchSugarPushCities,
  type SugarPushHeroCityOption,
} from '../lib/sugarpushHero.ts';
import {
  findNearestCityLabel,
  readStoredUserLocation,
  SUGARPUSH_NEAR_ME_RADIUS_KM,
  writeStoredUserLocation,
} from '../lib/sugarpushHighlights.ts';
import type { ThemeMode } from '../lib/theme.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  CommunitySongPlayer,
  type CommunitySongPlayerHandle,
} from './CommunitySongPlayer.tsx';
import { WcsLogo } from './WcsLogo.tsx';

export interface SugarPushHeroABProps {
  events: readonly WcsEvent[];
  loading: boolean;
  theme: ThemeMode;
  activeCityKey?: string;
  activeCountry?: string;
  onApplyFilterPatch?: (
    patch: Partial<PlannerFilterState>,
    opts?: { scroll?: boolean; saveHomeCity?: string; viewMode?: 'list' | 'timeline' },
  ) => void;
  onResetHeroFilter?: () => void;
  onOpenBpmModal?: () => void;
  onOpenSubscribeModal?: () => void;
  onOpenTeaserVideoModal?: () => void;
  onShowLocalEvents?: (cityLabel?: string, radiusKm?: number) => void;
}

interface HeroCardSpec {
  id: string;
  icon: 'trophy' | 'users' | 'calendar' | 'globe' | 'book';
  value: number;
  title: string;
  subtitle: string;
  cta: string;
  secondaryCta?: string;
  tertiaryCta?: string;
  href?: string;
  onClick?: () => void;
  onSecondaryClick?: () => void;
  onTertiaryClick?: () => void;
}

function CardIcon({ icon }: { icon: HeroCardSpec['icon'] }) {
  if (icon === 'trophy') {
    return (
      <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M6 9H4a2 2 0 0 1-2-2V5h4M18 9h2a2 2 0 0 0 2-2V5h-4M6 4h12v6a6 6 0 0 1-12 0V4ZM12 16v4M8 20h8" />
      </svg>
    );
  }
  if (icon === 'users') {
    return (
      <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d={USERS_ICON_PATH} />
      </svg>
    );
  }
  if (icon === 'calendar') {
    return (
      <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d={CALENDAR_ICON_PATH} />
      </svg>
    );
  }
  if (icon === 'book') {
    return (
      <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
        <path stroke-linecap="round" stroke-linejoin="round" d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
      </svg>
    );
  }
  return (
    <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path stroke-linecap="round" stroke-linejoin="round" d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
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

function formatGlobalReachEn(cities: number, countries: number): string {
  if (cities > 0 && countries > 0) {
    return `in ${cities} ${cities === 1 ? 'city' : 'cities'} · ${countries} ${countries === 1 ? 'country' : 'countries'}`;
  }
  if (countries > 0) {
    return `in ${countries} ${countries === 1 ? 'country' : 'countries'}`;
  }
  return 'Worldwide';
}

function formatScopedReach(
  locale: 'de' | 'fr' | 'pl',
  cities: number,
  globalCount?: number,
): string {
  const parts: string[] = [];
  if (locale === 'de') {
    if (cities > 0) parts.push(`in ${cities} ${cities === 1 ? 'Stadt' : 'Städten'}`);
    if (globalCount !== undefined) parts.push(`${globalCount} weltweit`);
  } else if (locale === 'fr') {
    if (cities > 0) parts.push(`dans ${cities} ${cities === 1 ? 'ville' : 'villes'}`);
    if (globalCount !== undefined) parts.push(`${globalCount} monde`);
  } else {
    if (cities > 0) parts.push(`w ${cities} ${cities === 1 ? 'mieście' : 'miastach'}`);
    if (globalCount !== undefined) parts.push(`${globalCount} na świecie`);
  }
  return parts.join(' · ');
}

export function SugarPushHeroAB({
  events,
  loading,
  theme,
  activeCityKey = 'all',
  activeCountry = 'all',
  onApplyFilterPatch,
  onResetHeroFilter,
  onOpenBpmModal,
  onOpenSubscribeModal,
  onOpenTeaserVideoModal,
  onShowLocalEvents,
}: SugarPushHeroABProps) {
  const locale = getCurrentLocale();
  const publicLocale: PublicLocale = getCurrentPublicLocale();
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const songPlayerRef = useRef<CommunitySongPlayerHandle | null>(null);

  const stats = useMemo(
    () => computeSugarPushHeroStats(events, publicLocale, { maxTopCities: 6 }),
    [events, publicLocale],
  );

  const searchResults = useMemo(
    () =>
      query.trim().length > 0
        ? searchSugarPushCities(events, query, publicLocale, { limit: 7 })
        : [],
    [events, query, publicLocale],
  );

  useEffect(() => {
    if (!searchOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSearchOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [searchOpen]);

  const applyAndScroll = (
    patch: Partial<PlannerFilterState>,
    opts?: { saveHomeCity?: string; viewMode?: 'list' | 'timeline' },
  ) => {
    if (onApplyFilterPatch) {
      onApplyFilterPatch(patch, {
        scroll: true,
        saveHomeCity: opts?.saveHomeCity,
        viewMode: opts?.viewMode,
      });
    }
    scrollToEventsSection();
  };

  const handleSelectCityOption = (opt: SugarPushHeroCityOption, source: 'pill' | 'search') => {
    trackUmamiEvent('Hero-Filter: Stadt', { stadt: opt.key, quelle: source });
    setQuery('');
    setSearchOpen(false);
    setLocationError(null);
    applyAndScroll(
      {
        country: 'all',
        city: 'all',
        homeCity: opt.key,
        regionalScope: 'local',
        proScope: 'region',
        wsdcScope: 'region',
        categories: [],
        maxRadius: null,
        club: 'all',
        search: '',
        selectedDate: null,
      },
      { saveHomeCity: opt.key, viewMode: 'list' },
    );
  };

  const handleResetScope = () => {
    trackUmamiEvent('Hero-Filter: Alle', { sprache: publicLocale });
    setQuery('');
    setSearchOpen(false);
    setLocationError(null);
    if (onResetHeroFilter) {
      onResetHeroFilter();
      scrollToEventsSection();
    } else {
      applyAndScroll(getSugarPushDefaultFilterForLocale(publicLocale));
    }
  };

  const handleNearMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError(
        pickPublic(
          {
            de: 'Standortabfrage ist in diesem Browser nicht verfügbar.',
            en: 'Location is not available in this browser.',
            fr: 'La géolocalisation n’est pas disponible dans ce navigateur.',
            pl: 'Lokalizacja nie jest dostępna w tej przeglądarce.',
          },
          locale,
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
        writeStoredUserLocation({
          lat,
          lng,
          ...(label ? { label } : {}),
          updatedAt: Date.now(),
        });
        trackUmamiEvent('Hero-Filter: Standort', { gefunden: label ? 'ja' : 'nein' });
        setLocating(false);
        onShowLocalEvents?.(label, SUGARPUSH_NEAR_ME_RADIUS_KM);
        scrollToEventsSection();
      },
      () => {
        setLocating(false);
        setLocationError(
          pickPublic(
            {
              de: 'Standortzugriff abgelehnt – wähle einfach eine Stadt.',
              en: 'Location access declined – simply pick a city instead.',
              fr: 'Accès à la position refusé – choisissez simplement une ville.',
              pl: 'Brak dostępu do lokalizacji – po prostu wybierz miasto.',
            },
            locale,
          ),
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const scopeArea = useMemo(
    () => (stats.scopeCountry ? canonicalizeAreaScope(`country:${stats.scopeCountry}`) : null),
    [stats.scopeCountry],
  );
  const homeStorageKey = useMemo(
    () => getHomeCityStorageKey('sugarpush', publicLocale),
    [publicLocale],
  );

  const handleAllCourses = () => {
    trackUmamiEvent('Hero-Karte: Alle Kurse', { sprache: publicLocale });
    applyAndScroll({
      country: 'all',
      city: 'all',
      regionalScope: scopeArea ?? 'all',
      proScope: 'off',
      wsdcScope: 'off',
      categories: ['kurs'],
      maxRadius: null,
      selectedDate: null,
    });
  };

  const handleAllSocials = () => {
    trackUmamiEvent('Hero-Karte: Alle Socials', { sprache: publicLocale });
    applyAndScroll({
      country: 'all',
      city: 'all',
      regionalScope: scopeArea ?? 'all',
      proScope: 'off',
      wsdcScope: 'off',
      categories: ['party'],
      maxRadius: null,
      selectedDate: null,
    });
  };

  const applyCategoryFallbackCountry = (category: 'kurs' | 'party') => {
    if (category === 'kurs') {
      handleAllCourses();
      return;
    }
    applyAndScroll({
      country: 'all',
      city: 'all',
      regionalScope: scopeArea ?? 'all',
      proScope: 'off',
      wsdcScope: 'off',
      categories: ['party'],
      maxRadius: null,
      selectedDate: null,
    });
  };

  const applyCategoryWithLocation = (
    category: 'kurs' | 'party',
    regionalScope: 'local' | '50' | 'region',
    trackingEvent: string,
  ) => {
    const buildPatch = (homeCity: string): Partial<PlannerFilterState> => ({
      city: 'all',
      homeCity,
      regionalScope,
      proScope: 'off',
      wsdcScope: 'off',
      categories: [category],
      maxRadius: null,
      selectedDate: null,
    });

    const storedHomeCity = readStoredHomeCity(undefined, homeStorageKey);
    if (storedHomeCity) {
      trackUmamiEvent(trackingEvent, { quelle: 'saved-city', stadt: storedHomeCity });
      applyAndScroll(buildPatch(storedHomeCity));
      return;
    }

    const storedLoc = readStoredUserLocation();
    if (storedLoc) {
      const label = storedLoc.label || findNearestCityLabel([storedLoc.lat, storedLoc.lng], events);
      const cityKey = label ? normalizeKey(label) : '';
      if (cityKey) {
        trackUmamiEvent(trackingEvent, { quelle: 'saved-geo', stadt: cityKey });
        applyAndScroll(buildPatch(cityKey), { saveHomeCity: cityKey });
        return;
      }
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
          locale,
        ),
      );
      applyCategoryFallbackCountry(category);
      return;
    }

    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = findNearestCityLabel([lat, lng], events);
        writeStoredUserLocation({
          lat,
          lng,
          ...(label ? { label } : {}),
          updatedAt: Date.now(),
        });
        setLocating(false);
        const cityKey = label ? normalizeKey(label) : '';
        trackUmamiEvent(trackingEvent, {
          quelle: 'geo',
          gefunden: cityKey ? 'ja' : 'nein',
        });
        if (cityKey) {
          applyAndScroll(buildPatch(cityKey), { saveHomeCity: cityKey });
        } else {
          applyCategoryFallbackCountry(category);
        }
      },
      () => {
        setLocating(false);
        setLocationError(
          pickPublic(
            {
              de: 'Standortzugriff abgelehnt – wähle einfach eine Stadt.',
              en: 'Location access declined – simply pick a city instead.',
              fr: 'Accès à la position refusé – choisissez simplement une ville.',
              pl: 'Brak dostępu do lokalizacji – po prostu wybierz miasto.',
            },
            locale,
          ),
        );
        applyCategoryFallbackCountry(category);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const handleCoursesNearMe = () =>
    applyCategoryWithLocation('kurs', 'local', 'Hero-Karte: Kurse lokal');

  const handleCourses50km = () =>
    applyCategoryWithLocation('kurs', '50', 'Hero-Karte: Kurse 50 km');

  const handleSocialsNearMe = () =>
    applyCategoryWithLocation('party', '50', 'Hero-Karte: Socials lokal');

  const handleSocialsInRegion = () =>
    applyCategoryWithLocation('party', 'region', 'Hero-Karte: Socials Region');

  const applyWsdcScope = (wsdcScope: 'country' | 'continent' | 'all') => {
    trackUmamiEvent('Hero-Karte: WSDC', { scope: wsdcScope, sprache: publicLocale });
    const mappedScope =
      wsdcScope === 'country' ? (scopeArea ?? 'all') : wsdcScope === 'continent' ? 'eu' : 'all';
    applyAndScroll(
      {
        country: 'all',
        city: 'all',
        regionalScope: 'off',
        proScope: 'off',
        wsdcScope: mappedScope,
        categories: [...NO_KURS_CATEGORIES],
        maxRadius: null,
        selectedDate: null,
      },
      { viewMode: 'timeline' },
    );
  };

  const applyProScope = (proScope: 'country' | 'continent' | 'all') => {
    trackUmamiEvent('Hero-Karte: Pro', { scope: proScope, sprache: publicLocale });
    const mappedScope =
      proScope === 'country' ? (scopeArea ?? 'all') : proScope === 'continent' ? 'eu' : 'all';
    applyAndScroll(
      {
        country: 'all',
        city: 'all',
        regionalScope: 'off',
        proScope: mappedScope,
        wsdcScope: 'off',
        categories: [...NO_KURS_CATEGORIES],
        maxRadius: null,
        selectedDate: null,
      },
      { viewMode: 'timeline' },
    );
  };

  const applyProOrWsdcWithLocation = (
    kind: 'pro' | 'wsdc',
    requestedScope: 'country' | 'continent',
  ) => {
    const applyResolvedForCity = (
      cityKey: string,
      source: 'saved-city' | 'saved-geo' | 'geo',
    ) => {
      const homeCountryCode = resolveHomeCityCountryCode(cityKey, events);
      const resolved = resolveProOrWsdcAreaScopeWithFallback(
        events,
        kind,
        requestedScope,
        homeCountryCode,
      );
      trackUmamiEvent(kind === 'pro' ? 'Hero-Karte: Pro' : 'Hero-Karte: WSDC', {
        scope: resolved.scope,
        angefragt: requestedScope,
        fallback: resolved.fellBackFromCountry ? 'ja' : 'nein',
        quelle: source,
        sprache: publicLocale,
      });
      applyAndScroll(
        {
          country: 'all',
          city: 'all',
          homeCity: cityKey,
          regionalScope: 'off',
          proScope: kind === 'pro' ? resolved.scope : 'off',
          wsdcScope: kind === 'wsdc' ? resolved.scope : 'off',
          categories: [...NO_KURS_CATEGORIES],
          maxRadius: null,
          selectedDate: null,
        },
        { saveHomeCity: cityKey, viewMode: 'timeline' },
      );
    };

    const storedHomeCity = readStoredHomeCity(undefined, homeStorageKey);
    if (storedHomeCity) {
      applyResolvedForCity(storedHomeCity, 'saved-city');
      return;
    }

    const storedLoc = readStoredUserLocation();
    if (storedLoc) {
      const label = storedLoc.label || findNearestCityLabel([storedLoc.lat, storedLoc.lng], events);
      const cityKey = label ? normalizeKey(label) : '';
      if (cityKey) {
        applyResolvedForCity(cityKey, 'saved-geo');
        return;
      }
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
          locale,
        ),
      );
      if (kind === 'pro') applyProScope('all');
      else applyWsdcScope('all');
      return;
    }

    setLocating(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const label = findNearestCityLabel([lat, lng], events);
        writeStoredUserLocation({
          lat,
          lng,
          ...(label ? { label } : {}),
          updatedAt: Date.now(),
        });
        setLocating(false);
        const cityKey = label ? normalizeKey(label) : '';
        if (cityKey) {
          applyResolvedForCity(cityKey, 'geo');
        } else if (kind === 'pro') {
          applyProScope('all');
        } else {
          applyWsdcScope('all');
        }
      },
      () => {
        setLocating(false);
        setLocationError(
          pickPublic(
            {
              de: 'Standortzugriff abgelehnt – wähle einfach eine Stadt.',
              en: 'Location access declined – simply pick a city instead.',
              fr: 'Accès à la position refusé – choisissez simplement une ville.',
              pl: 'Brak dostępu do lokalizacji – po prostu wybierz miasto.',
            },
            locale,
          ),
        );
        if (kind === 'pro') applyProScope('all');
        else applyWsdcScope('all');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 },
    );
  };

  const scopeCountry = stats.scopeCountry;

  const cards: HeroCardSpec[] = useMemo(() => {
    if (publicLocale === 'fr' && scopeCountry === 'FR') {
      return [
        {
          id: 'classes',
          icon: 'book',
          value: stats.scopeClassCount,
          title: 'Cours réguliers',
          subtitle: formatScopedReach('fr', stats.scopeClassCityCount),
          cta: 'Près de moi →',
          secondaryCta: '50 km',
          tertiaryCta: 'Tous',
          onClick: handleCoursesNearMe,
          onSecondaryClick: handleCourses50km,
          onTertiaryClick: handleAllCourses,
        },
        {
          id: 'socials',
          icon: 'calendar',
          value: stats.scopeSocialCount,
          title: 'Socials & Soirées',
          subtitle: formatScopedReach('fr', stats.scopeSocialCityCount),
          cta: 'Près de moi →',
          secondaryCta: 'Région',
          tertiaryCta: 'Tous',
          onClick: handleSocialsNearMe,
          onSecondaryClick: handleSocialsInRegion,
          onTertiaryClick: handleAllSocials,
        },
        {
          id: 'pro',
          icon: 'users',
          value: stats.scopeProCount,
          title: 'Stages Pro & Workshops',
          subtitle: formatScopedReach('fr', stats.scopeProCityCount, stats.globalProCount),
          cta: 'En France →',
          secondaryCta: 'Europe',
          tertiaryCta: 'Monde',
          onClick: () => applyProScope('country'),
          onSecondaryClick: () => applyProScope('continent'),
          onTertiaryClick: () => applyProScope('all'),
        },
        {
          id: 'wsdc',
          icon: 'trophy',
          value: stats.scopeWsdcCount,
          title: 'Festivals WSDC',
          subtitle: formatScopedReach('fr', stats.scopeWsdcCityCount, stats.globalWsdcCount),
          cta: 'En France →',
          secondaryCta: 'Europe',
          tertiaryCta: 'Monde',
          onClick: () => applyWsdcScope('country'),
          onSecondaryClick: () => applyWsdcScope('continent'),
          onTertiaryClick: () => applyWsdcScope('all'),
        },
      ];
    }

    if (publicLocale === 'pl' && scopeCountry === 'PL') {
      return [
        {
          id: 'classes',
          icon: 'book',
          value: stats.scopeClassCount,
          title: 'Kursy regularne',
          subtitle: formatScopedReach('pl', stats.scopeClassCityCount),
          cta: 'W pobliżu →',
          secondaryCta: '50 km',
          tertiaryCta: 'Wszystkie',
          onClick: handleCoursesNearMe,
          onSecondaryClick: handleCourses50km,
          onTertiaryClick: handleAllCourses,
        },
        {
          id: 'socials',
          icon: 'calendar',
          value: stats.scopeSocialCount,
          title: 'Socials i imprezy',
          subtitle: formatScopedReach('pl', stats.scopeSocialCityCount),
          cta: 'W pobliżu →',
          secondaryCta: 'Region',
          tertiaryCta: 'Wszystkie',
          onClick: handleSocialsNearMe,
          onSecondaryClick: handleSocialsInRegion,
          onTertiaryClick: handleAllSocials,
        },
        {
          id: 'workshops',
          icon: 'users',
          value: stats.scopeWorkshopOrProCount,
          title: 'Warsztaty i Pro',
          subtitle: formatScopedReach('pl', stats.scopeWorkshopOrProCityCount, stats.globalProCount),
          cta: 'W Polsce →',
          secondaryCta: 'Europa',
          tertiaryCta: 'Świat',
          onClick: () =>
            applyAndScroll({
              country: 'all',
              city: 'all',
              regionalScope: scopeArea ?? 'all',
              proScope: scopeArea ?? 'all',
              wsdcScope: 'off',
              categories: ['workshop'],
              maxRadius: null,
              selectedDate: null,
            }),
          onSecondaryClick: () => applyProScope('continent'),
          onTertiaryClick: () => applyProScope('all'),
        },
        {
          id: 'wsdc',
          icon: 'trophy',
          value: stats.scopeWsdcCount,
          title: 'Festiwale WSDC',
          subtitle: formatScopedReach('pl', stats.scopeWsdcCityCount, stats.globalWsdcCount),
          cta: 'W Polsce →',
          secondaryCta: 'Europa',
          tertiaryCta: 'Świat',
          onClick: () => applyWsdcScope('country'),
          onSecondaryClick: () => applyWsdcScope('continent'),
          onTertiaryClick: () => applyWsdcScope('all'),
        },
      ];
    }

    if (publicLocale === 'de' && scopeCountry === 'DE') {
      return [
        {
          id: 'classes',
          icon: 'book',
          value: stats.scopeClassCount,
          title: 'Reguläre Kurse',
          subtitle: formatScopedReach('de', stats.scopeClassCityCount),
          cta: 'In meiner Nähe →',
          secondaryCta: '50 km',
          tertiaryCta: 'Alle',
          onClick: handleCoursesNearMe,
          onSecondaryClick: handleCourses50km,
          onTertiaryClick: handleAllCourses,
        },
        {
          id: 'socials',
          icon: 'calendar',
          value: stats.scopeSocialCount,
          title: 'Socials & Partys',
          subtitle: formatScopedReach('de', stats.scopeSocialCityCount),
          cta: 'In meiner Nähe →',
          secondaryCta: 'Region',
          tertiaryCta: 'Alle',
          onClick: handleSocialsNearMe,
          onSecondaryClick: handleSocialsInRegion,
          onTertiaryClick: handleAllSocials,
        },
        {
          id: 'pro',
          icon: 'users',
          value: stats.scopeProCount,
          title: 'Pro-Events & Workshops',
          subtitle: formatScopedReach('de', stats.scopeProCityCount, stats.globalProCount),
          cta: 'In DE →',
          secondaryCta: 'Europa',
          tertiaryCta: 'Weltweit',
          onClick: () => applyProScope('country'),
          onSecondaryClick: () => applyProScope('continent'),
          onTertiaryClick: () => applyProScope('all'),
        },
        {
          id: 'wsdc',
          icon: 'trophy',
          value: stats.scopeWsdcCount,
          title: 'WSDC Festivals',
          subtitle: formatScopedReach('de', stats.scopeWsdcCityCount, stats.globalWsdcCount),
          cta: 'In DE →',
          secondaryCta: 'Europa',
          tertiaryCta: 'Weltweit',
          onClick: () => applyWsdcScope('country'),
          onSecondaryClick: () => applyWsdcScope('continent'),
          onTertiaryClick: () => applyWsdcScope('all'),
        },
      ];
    }

    // Global EN (`/`) – einheitliche Reichweiten-Formel + symmetrische 3er-Links (mit 0-Treffer-Fallback)
    return [
      {
        id: 'classes',
        icon: 'book',
        value: stats.globalClassCount,
        title: 'Regular Classes',
        subtitle: formatGlobalReachEn(stats.globalClassCityCount, stats.globalClassCountryCount),
        cta: 'Near me →',
        secondaryCta: '50 km',
        tertiaryCta: 'All',
        onClick: handleCoursesNearMe,
        onSecondaryClick: handleCourses50km,
        onTertiaryClick: handleAllCourses,
      },
      {
        id: 'socials',
        icon: 'calendar',
        value: stats.globalSocialCount,
        title: 'Socials & Parties',
        subtitle: formatGlobalReachEn(stats.globalSocialCityCount, stats.globalSocialCountryCount),
        cta: 'Near me →',
        secondaryCta: 'In my region',
        tertiaryCta: 'All',
        onClick: handleSocialsNearMe,
        onSecondaryClick: handleSocialsInRegion,
        onTertiaryClick: handleAllSocials,
      },
      {
        id: 'pro',
        icon: 'users',
        value: stats.globalProCount,
        title: 'Pro Events & Workshops',
        subtitle: formatGlobalReachEn(stats.globalProCityCount, stats.globalProCountryCount),
        cta: 'Explore →',
        secondaryCta: 'In my country',
        tertiaryCta: 'My continent',
        onClick: () => applyProScope('all'),
        onSecondaryClick: () => applyProOrWsdcWithLocation('pro', 'country'),
        onTertiaryClick: () => applyProOrWsdcWithLocation('pro', 'continent'),
      },
      {
        id: 'wsdc',
        icon: 'trophy',
        value: stats.globalWsdcCount,
        title: 'WSDC Festivals',
        subtitle: formatGlobalReachEn(stats.globalWsdcCityCount, stats.globalWsdcCountryCount),
        cta: 'Explore →',
        secondaryCta: 'In my country',
        tertiaryCta: 'My continent',
        onClick: () => applyWsdcScope('all'),
        onSecondaryClick: () => applyProOrWsdcWithLocation('wsdc', 'country'),
        onTertiaryClick: () => applyProOrWsdcWithLocation('wsdc', 'continent'),
      },
    ];
  }, [locale, publicLocale, scopeCountry, stats, scopeArea, homeStorageKey, events]);

  const leadText = scopeCountry === 'PL'
    ? `${stats.scopeTotalCount} wydarzeń West Coast Swing w ${stats.scopeCityCount} polskich miastach: regularne kursy, sociale, warsztaty i festiwale WSDC. `
    : scopeCountry === 'FR'
      ? `${stats.scopeTotalCount} rendez-vous West Coast Swing dans ${stats.scopeCityCount} villes en France : cours réguliers, socials, workshops Pro et festivals WSDC. `
      : scopeCountry === 'DE'
        ? `${stats.scopeTotalCount} aktive West-Coast-Swing-Termine in ${stats.scopeCityCount} Städten: Kurse, Socials, Pro-Workshops & WSDC-Festivals – kostenlos & werbefrei. `
        : `Curated West Coast Swing calendar across ${stats.countriesCount} countries – WSDC festivals, Pro workshops, socials, map, calendar sync & fair ticket/partner exchange. `;

  const allPillLabel = scopeCountry === 'PL'
    ? `Cała Polska (${stats.scopeTotalCount})`
    : scopeCountry === 'FR'
      ? `Toute la France (${stats.scopeTotalCount})`
      : scopeCountry === 'DE'
        ? `Ganz Deutschland (${stats.scopeTotalCount})`
        : 'All';

  return (
    <section
      data-hero-section="true"
      data-sugarpush-hero="ab"
      class="relative isolate overflow-clip flex flex-col justify-center bg-gradient-to-br from-wcsNavy-150 via-wcsNavy-100 to-wcsNavy-150 text-wcsNavy-900 border-b border-wcsNavy-200 dark:from-wcsNavy-900 dark:via-wcsNavy-800 dark:to-wcsNavy-950 dark:text-white dark:border-slate-800"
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
        class="pointer-events-none absolute -z-10 -bottom-24 right-0 w-[28rem] h-[28rem] rounded-full"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--color-wcsNavy-500) 22%, transparent) 0%, transparent 70%)',
        }}
      />

      <div class="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 lg:py-9 space-y-5 sm:space-y-6">
        {/* Kopf: echtes Sugar-Push-Logo + Tagline + lokalisierter Claim & Intention */}
        <div class="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-6">
          <div class="shrink-0 mx-auto sm:mx-0">
            <WcsLogo variant="hero" />
          </div>

          <div class="text-center sm:text-left space-y-2.5 min-w-0">
            <h1 class="text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight leading-tight text-wcsNavy-900 dark:text-white">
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
            <p class="text-sm text-wcsNavy-700 dark:text-slate-300 max-w-2xl leading-relaxed mx-auto sm:mx-0">
              {leadText}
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
            {onOpenTeaserVideoModal && (
              <div class="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-0.5">
                <button
                  type="button"
                  id="open-teaser-video-hero"
                  onClick={() => {
                    trackUmamiEvent('Teaser-Video öffnen', { position: 'Hero' });
                    onOpenTeaserVideoModal();
                  }}
                  class="inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full text-xs font-extrabold bg-white/95 dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white border border-wcsPink-500/60 dark:border-wcsPink-500/55 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-all cursor-pointer"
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
                    )}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Offene Suchzeile + Near me + dezente Quick-Pills */}
        <div class="space-y-2.5">
          <div class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div ref={searchBoxRef} class="relative flex-1 min-w-0">
              <div class="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800/95 border border-wcsNavy-200 dark:border-slate-700 focus-within:border-wcsPink-500 shadow-xs transition-colors">
                <svg
                  class="w-4 h-4 text-wcsNavy-500 dark:text-slate-400 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="7" />
                  <path stroke-linecap="round" d="m20 20-3.5-3.5" />
                </svg>
                <input
                  id="hero-city-search"
                  type="search"
                  value={query}
                  onFocus={() => setSearchOpen(true)}
                  onInput={(e) => {
                    setQuery((e.currentTarget as HTMLInputElement).value);
                    setSearchOpen(true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && searchResults.length > 0) {
                      e.preventDefault();
                      handleSelectCityOption(searchResults[0], 'search');
                    }
                  }}
                  placeholder={pickPublic(
                    {
                      de: 'Stadt oder Land suchen (z. B. Berlin, München, Paris)…',
                      en: 'Search city or country (e.g. London, Paris, Kraków)…',
                      fr: 'Rechercher une ville (Paris, Lyon, Nantes, Lille)…',
                      pl: 'Szukaj miasta (Warszawa, Kraków, Wrocław, Gdynia)…',
                    },
                    locale,
                  )}
                  class="w-full bg-transparent text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-500 dark:placeholder:text-slate-400 focus:outline-none"
                />
              </div>

              {searchOpen && query.trim().length > 0 && (
                <div
                  role="listbox"
                  class="absolute left-0 right-0 mt-1.5 z-30 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-lg overflow-hidden"
                >
                  {searchResults.length === 0 ? (
                    <p class="px-3.5 py-2.5 text-xs text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic(
                        {
                          de: 'Keine passenden Städte gefunden.',
                          en: 'No matching cities found.',
                          fr: 'Aucune ville correspondante.',
                          pl: 'Nie znaleziono pasujących miast.',
                        },
                        locale,
                      )}
                    </p>
                  ) : (
                    searchResults.map((opt) => (
                      <button
                        key={`${opt.countryCode}-${opt.key}`}
                        type="button"
                        role="option"
                        onClick={() => handleSelectCityOption(opt, 'search')}
                        class="w-full flex items-center justify-between gap-2 px-3.5 py-2 text-left text-xs sm:text-sm text-wcsNavy-900 dark:text-slate-100 hover:bg-wcsPink-500/10 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
                      >
                        <span class="font-semibold truncate">
                          {opt.label}
                          {opt.countryCode ? (
                            <span class="ml-1.5 text-xs font-normal text-wcsNavy-500 dark:text-slate-400">
                              {opt.countryCode}
                            </span>
                          ) : null}
                        </span>
                        <span class="tabular-nums text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 shrink-0">
                          {opt.count}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              id="hero-near-me-btn"
              disabled={locating}
              onClick={handleNearMe}
              class="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="2.1" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_INNER_PATH} />
                <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_OUTER_PATH} />
              </svg>
              <span>
                {locating
                  ? pickPublic(
                      { de: 'Suche…', en: 'Locating…', fr: 'Localisation…', pl: 'Lokalizowanie…' },
                      locale,
                    )
                  : pickPublic(
                      { de: 'In meiner Nähe', en: 'Near me', fr: 'Près de moi', pl: 'W pobliżu' },
                      locale,
                    )}
              </span>
            </button>
          </div>

          {locationError && (
            <p id="hero-location-error" class="text-xs text-wcsNavy-600 dark:text-slate-400">
              {locationError}
            </p>
          )}

          {/* Dezente Quick-Pills */}
          <div id="hero-city-pills" class="flex flex-wrap items-center gap-1.5 text-xs">
            <span class="font-semibold text-wcsNavy-500 dark:text-slate-400 mr-0.5">
              {scopeCountry
                ? pickPublic(
                    { de: 'Städte:', en: 'Cities:', fr: 'Villes :', pl: 'Miasta:' },
                    locale,
                  )
                : 'Quick hubs:'}
            </span>
            <button
              type="button"
              data-hero-pill="scope-all"
              onClick={() => {
                if (scopeCountry) {
                  handleResetScope();
                  return;
                }
                trackUmamiEvent('Hero-Filter: Alle', { sprache: publicLocale });
                setQuery('');
                setSearchOpen(false);
                setLocationError(null);
                applyAndScroll(
                  {
                    country: 'all',
                    city: 'all',
                    regionalScope: 'all',
                    proScope: 'all',
                    wsdcScope: 'all',
                    categories: [...NO_KURS_CATEGORIES],
                    maxRadius: null,
                    club: 'all',
                    search: '',
                    selectedDate: null,
                  },
                  { viewMode: 'list' },
                );
              }}
              class={`px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                activeCityKey === 'all' && (scopeCountry || !activeCountry || activeCountry === 'all')
                  ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                  : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
              }`}
            >
              {allPillLabel}
            </button>

            {scopeCountry ? (
              stats.topCities.map((city) => {
                const active = activeCityKey === city.key;
                return (
                  <button
                    key={city.key}
                    type="button"
                    data-hero-pill={city.key}
                    onClick={() => handleSelectCityOption(city, 'pill')}
                    class={`px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                        : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                    }`}
                  >
                    {city.label}
                  </button>
                );
              })
            ) : (
              <>
                {stats.activeContinents.map((cont) => {
                  const active = activeCountry === cont.filterKey;
                  return (
                    <button
                      key={cont.code}
                      type="button"
                      data-hero-pill={cont.code}
                      onClick={() => {
                        trackUmamiEvent('Hero-Filter: Region', { region: cont.code });
                        setQuery('');
                        setSearchOpen(false);
                        setLocationError(null);
                        applyAndScroll(
                          {
                            country: cont.filterKey,
                            city: 'all',
                            regionalScope: 'all',
                            proScope: 'all',
                            wsdcScope: 'all',
                            categories: [...NO_KURS_CATEGORIES],
                            maxRadius: null,
                            club: 'all',
                            search: '',
                            selectedDate: null,
                          },
                          { viewMode: 'list' },
                        );
                      }}
                      class={`px-2.5 py-1 rounded-full border font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs'
                          : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500'
                      }`}
                    >
                      {cont.label}
                    </button>
                  );
                })}
                <a
                  href={getLocalizedRoute('worldMap', locale)}
                  class="px-2.5 py-1 rounded-full border font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 transition-colors"
                >
                  World Map ↗
                </a>
              </>
            )}
          </div>
        </div>

        {/* Großzügiges 2×2-Karten-Grid mit stabilen Live-Zahlen als Vertrauens-Anker */}
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5" data-hero-ab-grid="true">
          {cards.map((card) => {
            const cls =
              'group text-left rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/70 dark:hover:border-wcsPink-400/70 p-4 sm:p-5 flex items-start gap-3.5 shadow-sm transition-all cursor-pointer';

            const iconBox = (
              <div class="w-11 h-11 rounded-xl border border-wcsPink-500/35 bg-wcsPink-500/12 text-wcsPink-600 dark:text-wcsPink-400 flex items-center justify-center shrink-0 mt-0.5">
                <CardIcon icon={card.icon} />
              </div>
            );

            const bodyContent = (
              <>
                <div class="flex items-baseline justify-between gap-2">
                  <span class="text-2xl sm:text-3xl font-extrabold tabular-nums leading-none text-wcsPink-600 dark:text-wcsPink-400">
                    {loading
                      ? '…'
                      : card.value.toLocaleString(
                          (() => {
                            const p = getCurrentPublicLocale();
                            return p === 'en' ? 'en-US' : p === 'fr' ? 'fr-FR' : p === 'pl' ? 'pl-PL' : 'de-DE';
                          })(),
                        )}
                  </span>
                  <svg
                    class="w-4 h-4 text-wcsNavy-400 dark:text-slate-500 group-hover:text-wcsPink-500 transition-colors shrink-0"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2.2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path stroke-linecap="round" stroke-linejoin="round" d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </div>
                <div class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white leading-snug pt-0.5">
                  {card.title}
                </div>
                <div class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-400 leading-snug">
                  {card.subtitle}
                </div>
              </>
            );

            const inner = (
              <>
                {iconBox}
                <div class="min-w-0 flex-1 space-y-1">
                  {bodyContent}
                  <div class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 pt-1">
                    {card.cta}
                  </div>
                </div>
              </>
            );

            if (card.secondaryCta && card.onSecondaryClick) {
              const handlePrimary = () => {
                trackUmamiEvent('Hero-Karte', { karte: card.id, sprache: locale });
                card.onClick?.();
              };
              return (
                <div
                  key={card.id}
                  role="group"
                  data-hero-ab-card={card.id}
                  class={cls.replace(' cursor-pointer', '')}
                >
                  {iconBox}
                  <div class="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={handlePrimary}
                      class="w-full text-left space-y-1 cursor-pointer focus:outline-none"
                    >
                      {bodyContent}
                    </button>
                    <div class="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1">
                      <button
                        type="button"
                        onClick={handlePrimary}
                        class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
                      >
                        {card.cta}
                      </button>
                      <button
                        type="button"
                        data-hero-ab-card-secondary={card.id}
                        onClick={() => card.onSecondaryClick?.()}
                        class="text-xs font-medium text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 underline underline-offset-2 decoration-dotted transition-colors cursor-pointer whitespace-nowrap"
                      >
                        {card.secondaryCta}
                      </button>
                      {card.tertiaryCta && card.onTertiaryClick && (
                        <button
                          type="button"
                          data-hero-ab-card-tertiary={card.id}
                          onClick={() => card.onTertiaryClick?.()}
                          class="text-xs font-medium text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 underline underline-offset-2 decoration-dotted transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {card.tertiaryCta}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            }

            if (card.href) {
              return (
                <a
                  key={card.id}
                  href={card.href}
                  data-hero-ab-card={card.id}
                  onClick={() => trackUmamiEvent('Hero-Karte', { karte: card.id, sprache: locale })}
                  class={cls}
                >
                  {inner}
                </a>
              );
            }
            return (
              <button
                key={card.id}
                type="button"
                data-hero-ab-card={card.id}
                onClick={() => {
                  trackUmamiEvent('Hero-Karte', { karte: card.id, sprache: locale });
                  card.onClick?.();
                }}
                class={cls}
              >
                {inner}
              </button>
            );
          })}
        </div>

        {/* Ruhige Utility-Zeile darunter */}
        <div class="flex flex-wrap items-center gap-2 text-xs">
          <a
            href="#veranstaltungen"
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-xs transition-colors"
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

          <a
            href={getLocalizedRoute('swapBoard', locale)}
            id="open-swap-board-hero"
            onClick={() => trackUmamiEvent('Swap Board (Hero)')}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-wcsPink-500 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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

          <a
            href={getLocalizedRoute('pros', locale)}
            id="open-pro-radar-hero"
            onClick={() => trackUmamiEvent('Pro-Radar (Hero)')}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors"
          >
            <svg class="w-3.5 h-3.5 text-wcsPink-500 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d={USERS_ICON_PATH} />
            </svg>
            <span>
              {pickPublic(
                {
                  de: 'Pro- & Trainer-Radar',
                  en: 'Pro & Teacher Radar',
                  fr: 'Radar Pros & Enseignants',
                  pl: 'Radar Pros i instruktorów',
                },
                locale,
              )}
            </span>
          </a>

          <button
            type="button"
            id="open-calendar-subscribe-hero"
            onClick={() => {
              trackUmamiEvent('Kalender: Abo-Modal', { position: 'Hero' });
              onOpenSubscribeModal?.();
            }}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            <svg class="w-3.5 h-3.5 text-wcsPink-500 shrink-0" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d={CALENDAR_ICON_PATH} />
            </svg>
            <span>{t('common.subscribeCalendar', locale)}</span>
          </button>

          <button
            type="button"
            id="open-bpm-modal-hero"
            onClick={() => {
              trackUmamiEvent('BPM-Zähler öffnen', { position: 'Hero' });
              onOpenBpmModal?.();
            }}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            <svg class="w-3.5 h-3.5 text-wcsPink-500 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M3 12h3.5l2.2-6.5 3.6 13 2.5-8.5L16.8 12H21" />
            </svg>
            <span>
              {pickPublic(
                { de: 'BPM-Zähler', en: 'BPM Counter', fr: 'BPM Counter', pl: 'BPM Counter' },
                locale,
              )}
            </span>
          </button>

          <button
            type="button"
            id="random-song-btn"
            onClick={() => songPlayerRef.current?.playRandom()}
            class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
          >
            <svg class="w-3.5 h-3.5 text-wcsPink-500 shrink-0" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true">
              <path stroke-linecap="round" stroke-linejoin="round" d="M9 19V6l12-3v13M9 19a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Zm12-3a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z" />
            </svg>
            <span>
              {pickPublic(
                { de: 'Zufallssong', en: 'Random track', fr: 'Morceau aléatoire', pl: 'Losowy utwór' },
                locale,
              )}
            </span>
          </button>
        </div>

        <CommunitySongPlayer theme={theme} actionRef={songPlayerRef} />
      </div>
    </section>
  );
}
