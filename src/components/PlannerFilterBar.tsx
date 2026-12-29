import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { LOCATION_PIN_INNER_PATH, LOCATION_PIN_OUTER_PATH } from '../lib/brandIcons.ts';
import {
  calculateHaversineKm,
  getContinentLabel,
  getContinentShortLabel,
  resolveContinentCode,
} from '../lib/geo.ts';
import { getCurrentLocale, getCurrentPublicLocale, pickPublic, t, type Locale, type TranslationKey } from '../lib/i18n.ts';
import {
  arePlannerCategoriesEqual,
  canonicalizeAreaScope,
  getAreaScopeFullLabel,
  getAreaScopeShortLabel,
  getDefaultPlannerFilterForBrand,
  getPlannerAreaPickerGroups,
  getPlannerCategoryCounts,
  getPlannerClubOptions,
  getPlannerCountryOptions,
  getPlannerHomeCityOptions,
  getPlannerRegionOptions,
  getRegionalScopeMaxKm,
  isAreaScope,
  isNoKursCategories,
  normalizeRegionalScopeFromKm,
  REGIONAL_RADIUS_MAX_KM,
  REGIONAL_RADIUS_MIN_KM,
  REGIONAL_RADIUS_STEP_KM,
  resolveHomeCityCountryCode,
  togglePlannerCategory,
  type AreaScopeKey,
  type PlannerCategory,
  type PlannerFilterState,
  type PlannerProScope,
  type PlannerRegionalScope,
  type PlannerWsdcScope,
} from '../lib/plannerFilter.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { WatchlistViewMode } from '../lib/watchlist.ts';
import { AreaScopeSplitPill, type ScopePickerKind } from './AreaScopeSplitPill.tsx';
import { SearchableCityCombobox, type ComboboxOption } from './SearchableCityCombobox.tsx';

interface PlannerFilterBarProps {
  events: readonly WcsEvent[];
  state: PlannerFilterState;
  defaultState: PlannerFilterState;
  loading: boolean;
  /** False while courses.json has not yet been lazy-loaded (prevents showing misleading "(0)"). */
  coursesLoaded?: boolean;
  onUpdateState: (patch: Partial<PlannerFilterState>) => void;
  onResetFilters: () => void;
  watchlistMode?: WatchlistViewMode;
  savedCount?: number;
  onToggleWatchlist?: () => void;
}

const CATEGORY_BUTTONS: ReadonlyArray<{
  key: PlannerCategory;
  labelKey: TranslationKey;
  activeClass: string;
  dotClass: string;
}> = [
  {
    key: 'party',
    labelKey: 'filter.cat.party',
    activeClass: 'bg-cat-party text-white border-cat-party shadow-xs',
    dotClass: 'bg-cat-party',
  },
  {
    key: 'kurs',
    labelKey: 'filter.cat.kurs',
    activeClass: 'bg-sky-500 text-white border-sky-500 shadow-xs',
    dotClass: 'bg-sky-500',
  },
  {
    key: 'workshop',
    labelKey: 'filter.cat.workshop',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    dotClass: 'bg-amber-500',
  },
  {
    key: 'sonstiges',
    labelKey: 'filter.cat.sonstiges',
    activeClass: 'bg-slate-500 text-white border-slate-500 shadow-xs',
    dotClass: 'bg-slate-500',
  },
];

const REGIONAL_DISTANCE_SCOPES: ReadonlyArray<{
  value: PlannerRegionalScope;
  labelKey: TranslationKey;
  titleKey: TranslationKey;
}> = [
  { value: 'local', labelKey: 'filter.regional.local', titleKey: 'filter.regional.localTitle' },
  { value: '50', labelKey: 'filter.regional.50', titleKey: 'filter.regional.50Title' },
  { value: '75', labelKey: 'filter.regional.75', titleKey: 'filter.regional.75Title' },
  { value: '100', labelKey: 'filter.regional.100', titleKey: 'filter.regional.100Title' },
  { value: 'region', labelKey: 'filter.regional.region', titleKey: 'filter.regional.regionTitle' },
  { value: '300', labelKey: 'filter.regional.300', titleKey: 'filter.regional.300Title' },
];

const HOME_QUICK_PICKS: readonly string[] =
  ACTIVE_BRAND.id === 'sugarpush'
    ? []
    : ['hannover', 'hildesheim', 'braunschweig', 'hamburg', 'garbsen', 'hameln'];

export function PlannerFilterBar({
  events,
  state,
  defaultState,
  loading,
  coursesLoaded = true,
  onUpdateState,
  onResetFilters,
  watchlistMode = 'off',
  savedCount = 0,
  onToggleWatchlist,
}: PlannerFilterBarProps) {
  const locale: Locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const [locating, setLocating] = useState(false);
  const [searchDraft, setSearchDraft] = useState(state.search);
  const [openPicker, setOpenPicker] = useState<ScopePickerKind | null>(null);
  const [lastPickedMid, setLastPickedMid] = useState<
    Partial<Record<ScopePickerKind, AreaScopeKey>>
  >({});
  const searchTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    setSearchDraft(state.search);
  }, [state.search]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
        searchTimerRef.current = null;
      }
    };
  }, []);

  const hasHomeCity = Boolean(state.homeCity && state.homeCity.trim());
  const localeDefaults = useMemo(
    () => getDefaultPlannerFilterForBrand(ACTIVE_BRAND.id, pubLocale),
    [pubLocale],
  );
  const localeDefaultArea = useMemo<AreaScopeKey | null>(() => {
    if (ACTIVE_BRAND.id === 'hannover') return 'de';
    return isAreaScope(localeDefaults.proScope) ? localeDefaults.proScope : null;
  }, [localeDefaults.proScope]);

  const categoryCounts = useMemo(
    () => getPlannerCategoryCounts(events, state),
    [events, state],
  );
  const homeCityOptions = useMemo(() => getPlannerHomeCityOptions(events), [events]);
  const homeCountryCode = useMemo(
    () => (hasHomeCity ? resolveHomeCityCountryCode(state.homeCity, events) : null),
    [hasHomeCity, state.homeCity, events],
  );
  const homeCountryArea = useMemo<AreaScopeKey | null>(
    () => (homeCountryCode ? canonicalizeAreaScope(`country:${homeCountryCode}`) : null),
    [homeCountryCode],
  );
  const homeContinent = useMemo(
    () => resolveContinentCode(homeCountryCode),
    [homeCountryCode],
  );

  // Continent shortcut button scope (e.g. 'eu' for DE/FR/PL/Hannover, or homeCity's continent when set)
  const shortcutContinentScope = useMemo<AreaScopeKey | null>(() => {
    if (homeContinent) return canonicalizeAreaScope(`continent:${homeContinent}`);
    if (ACTIVE_BRAND.id === 'hannover' || pubLocale !== 'en') return 'eu';
    return null;
  }, [homeContinent, pubLocale]);

  const areaPlaceholderLabel = pickPublic(
    {
      de: 'Gebiet',
      en: 'Area',
      fr: 'Zone',
      pl: 'Obszar',
    },
    pubLocale,
  );

  const resolveMidPill = (
    kind: ScopePickerKind,
    currentScope: PlannerRegionalScope | PlannerProScope | PlannerWsdcScope,
    allowContinentShortcut: boolean,
  ): {
    value: AreaScopeKey | null;
    label: string;
    active: boolean;
    title?: string;
    showContinentShortcut: boolean;
    continentShortcutActive: boolean;
  } => {
    const activeArea = isAreaScope(currentScope) ? canonicalizeAreaScope(currentScope) : null;
    const isLegacyCountry = currentScope === 'country';
    const isLegacyContinent = currentScope === 'continent';

    const matchesShortcutContinent = Boolean(
      allowContinentShortcut && shortcutContinentScope && activeArea === shortcutContinentScope,
    );

    const isMidActive =
      isLegacyCountry ||
      (activeArea !== null && !matchesShortcutContinent);

    const baseDefault: AreaScopeKey | null =
      lastPickedMid[kind] ?? homeCountryArea ?? localeDefaultArea;

    const pillValue: AreaScopeKey | null = isMidActive
      ? activeArea ?? homeCountryArea ?? localeDefaultArea
      : baseDefault;

    const showContinentShortcut = Boolean(
      allowContinentShortcut &&
        shortcutContinentScope &&
        (!isMidActive || pillValue !== shortcutContinentScope),
    );

    return {
      value: pillValue,
      label: pillValue ? getAreaScopeShortLabel(pillValue, pubLocale) : areaPlaceholderLabel,
      active: isMidActive,
      title: pillValue ? getAreaScopeFullLabel(pillValue, pubLocale) : undefined,
      showContinentShortcut,
      continentShortcutActive: matchesShortcutContinent || isLegacyContinent,
    };
  };

  const regionalMid = resolveMidPill('regional', state.regionalScope, false);
  const proMid = resolveMidPill('pro', state.proScope, true);
  const wsdcMid = resolveMidPill('wsdc', state.wsdcScope, true);

  const regionalPickerGroups = useMemo(
    () =>
      openPicker === 'regional'
        ? getPlannerAreaPickerGroups(events, 'regional', {
            pubLocale,
            homeCountryCode,
            brandId: ACTIVE_BRAND.id,
            activeScope: regionalMid.value,
          })
        : { quick: [], continents: [], countries: [] },
    [openPicker, events, pubLocale, homeCountryCode, regionalMid.value],
  );
  const proPickerGroups = useMemo(
    () =>
      openPicker === 'pro'
        ? getPlannerAreaPickerGroups(events, 'pro', {
            pubLocale,
            homeCountryCode,
            brandId: ACTIVE_BRAND.id,
            activeScope: proMid.value,
          })
        : { quick: [], continents: [], countries: [] },
    [openPicker, events, pubLocale, homeCountryCode, proMid.value],
  );
  const wsdcPickerGroups = useMemo(
    () =>
      openPicker === 'wsdc'
        ? getPlannerAreaPickerGroups(events, 'wsdc', {
            pubLocale,
            homeCountryCode,
            brandId: ACTIVE_BRAND.id,
            activeScope: wsdcMid.value,
          })
        : { quick: [], continents: [], countries: [] },
    [openPicker, events, pubLocale, homeCountryCode, wsdcMid.value],
  );

  const regionOptions = useMemo(
    () => getPlannerRegionOptions(events, state, pubLocale),
    [events, state, pubLocale],
  );
  const countryOptions = useMemo(
    () => getPlannerCountryOptions(events, state, pubLocale),
    [events, state, pubLocale],
  );
  const countryAndRegionOptions = useMemo<ComboboxOption[]>(() => {
    if (regionOptions.length === 0) return countryOptions;
    const regionGroup = pickPublic(
      {
        de: 'Regionen / Kontinente',
        en: 'Regions / Continents',
        fr: 'Régions / Continents',
        pl: 'Regiony / Kontynenty',
      },
      pubLocale,
    );
    const countryGroup = pickPublic(
      { de: 'Länder', en: 'Countries', fr: 'Pays', pl: 'Kraje' },
      pubLocale,
    );
    return [
      ...regionOptions.map((r) => ({ ...r, group: regionGroup })),
      ...countryOptions.map((c) => ({ ...c, group: countryGroup })),
    ];
  }, [regionOptions, countryOptions, pubLocale]);
  const showCountryFilter = countryOptions.length > 1 || regionOptions.length > 0 || state.country !== 'all';
  const clubOptions = useMemo(() => getPlannerClubOptions(events, state), [events, state]);
  const clubComboboxOptions = useMemo<ComboboxOption[]>(
    () => clubOptions.map((club) => ({ key: club, label: club })),
    [clubOptions],
  );

  const handleCityChange = (nextHome: string) => {
    if (!nextHome) {
      // Gracefully migrate distance scopes when clearing homeCity so users never hit 0 results
      const patch: Partial<PlannerFilterState> = { homeCity: '' };
      if (getRegionalScopeMaxKm(state.regionalScope) !== null) {
        patch.regionalScope = localeDefaultArea ?? 'off';
      }
      if (state.proScope === 'region') {
        patch.proScope = localeDefaultArea ?? 'all';
      }
      if (state.wsdcScope === 'region') {
        patch.wsdcScope = localeDefaultArea ?? 'all';
      }
      setLastPickedMid({});
      onUpdateState(patch);
      trackUmamiEvent('Planer: Standort', { ort: 'none' });
      return;
    }

    const patch: Partial<PlannerFilterState> = { homeCity: nextHome };
    if (state.regionalScope === 'off') {
      patch.regionalScope = 'local';
    }
    setLastPickedMid({});
    onUpdateState(patch);
    trackUmamiEvent('Planer: Standort', { ort: nextHome });
  };

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation || homeCityOptions.length === 0) {
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const userCoords: readonly [number, number] = [
          pos.coords.latitude,
          pos.coords.longitude,
        ];
        let best = homeCityOptions[0];
        let bestDist = Infinity;
        for (const opt of homeCityOptions) {
          const d = calculateHaversineKm(userCoords, opt.coords);
          if (d < bestDist) {
            bestDist = d;
            best = opt;
          }
        }
        const patch: Partial<PlannerFilterState> = { homeCity: best.key };
        if (state.regionalScope === 'off') {
          patch.regionalScope = 'local';
        }
        setLastPickedMid({});
        onUpdateState(patch);
        trackUmamiEvent('Planer: Standort', { ort: best.key, methode: 'geolocation' });
        setLocating(false);
      },
      () => {
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300_000 },
    );
  };

  const isWatchlistActive = watchlistMode !== 'off';
  const noSourceActive =
    !isWatchlistActive &&
    state.regionalScope === 'off' &&
    state.proScope === 'off' &&
    state.wsdcScope === 'off';
  const isAllCategories = state.categories.length === 0;
  const isNoKurs = isNoKursCategories(state.categories);

  const hasActiveDeviation =
    isWatchlistActive ||
    !arePlannerCategoriesEqual(state.categories, defaultState.categories) ||
    state.homeCity !== defaultState.homeCity ||
    state.regionalScope !== defaultState.regionalScope ||
    state.proScope !== defaultState.proScope ||
    state.wsdcScope !== defaultState.wsdcScope ||
    state.country !== 'all' ||
    state.city !== 'all' ||
    state.maxRadius !== null ||
    state.club !== 'all' ||
    state.search.trim() !== '' ||
    state.selectedDate !== null;

  const handleCategoryClick = (target: PlannerCategory | 'all' | 'no-kurs') => {
    const next = togglePlannerCategory(state.categories, target);
    onUpdateState({ categories: next });
    trackUmamiEvent('Planer: Kategorie', {
      kategorien:
        next.length === 0
          ? 'alle'
          : isNoKursCategories(next)
            ? 'keine-kurse'
            : next.join(','),
    });
  };

  return (
    <div
      id="planner-filter-bar"
      class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 shadow-sm space-y-3.5"
    >
      {/* Zeile 1: Kategorie-Mehrfachauswahl + Merkliste-Toggle */}
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400 mr-1">
          {t('filter.categories', locale)}
        </span>
        <div
          id="planner-category-control"
          role="group"
          aria-label={t('filter.categoriesAria', locale)}
          class="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            data-planner-category="all"
            aria-pressed={isAllCategories}
            onClick={() => handleCategoryClick('all')}
            class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isAllCategories
                ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-wcsNavy-900 dark:border-white shadow-xs'
                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
            }`}
          >
            <span>{t('filter.allCategories', locale)}</span>
            {!loading && coursesLoaded && (
              <span class="text-[10px] opacity-75">({categoryCounts.all})</span>
            )}
          </button>

          <button
            type="button"
            data-planner-category="no-kurs"
            aria-pressed={isNoKurs}
            onClick={() => handleCategoryClick('no-kurs')}
            title={t('filter.noCoursesTitle', locale)}
            class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isNoKurs
                ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-wcsNavy-900 dark:border-white shadow-xs'
                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
            }`}
          >
            <span>{t('filter.noCourses', locale)}</span>
            {!loading && <span class="text-[10px] opacity-75">({categoryCounts.noKurs})</span>}
          </button>

          {CATEGORY_BUTTONS.map((cat) => {
            const active = !isNoKurs && state.categories.includes(cat.key);
            const count = categoryCounts[cat.key];
            return (
              <button
                key={cat.key}
                type="button"
                data-planner-category={cat.key}
                aria-pressed={active}
                onClick={() => handleCategoryClick(cat.key)}
                class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? cat.activeClass
                    : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                }`}
              >
                <span
                  aria-hidden="true"
                  class={`w-2 h-2 rounded-full ${active ? 'bg-white' : cat.dotClass}`}
                />
                <span>{t(cat.labelKey, locale)}</span>
                {!loading && (cat.key !== 'kurs' || coursesLoaded) && (
                  <span class="text-[10px] opacity-75">({count})</span>
                )}
              </button>
            );
          })}
        </div>
        {onToggleWatchlist && (
          <button
            type="button"
            id="planner-watchlist-toggle"
            aria-pressed={isWatchlistActive}
            onClick={onToggleWatchlist}
            title={pickPublic(
              {
                de: 'Nur gemerkte Events anzeigen (Mein WCS-Jahr)',
                en: 'Show saved events only (My WCS Year)',
                fr: 'Afficher uniquement les favoris (Mon année WCS)',
                pl: 'Pokaż tylko zapisane wydarzenia (Mój rok WCS)',
              },
              locale,
            )}
            class={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              watchlistMode === 'shared'
                ? 'bg-violet-600 text-white border-violet-600 shadow-xs'
                : watchlistMode === 'mine'
                  ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                  : savedCount > 0
                    ? 'bg-amber-500/12 dark:bg-amber-400/15 text-amber-900 dark:text-amber-200 border-amber-500/40 hover:border-amber-500'
                    : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-amber-500'
            }`}
          >
            <span aria-hidden="true">{isWatchlistActive || savedCount > 0 ? '★' : '☆'}</span>
            <span>
              {watchlistMode === 'shared'
                ? pickPublic(
                    {
                      de: 'Geteilte Merkliste',
                      en: 'Shared watchlist',
                      fr: 'Favoris partagés',
                      pl: 'Udostępniona lista',
                    },
                    locale,
                  )
                : pickPublic(
                    {
                      de: 'Merkliste',
                      en: 'Watchlist',
                      fr: 'Favoris',
                      pl: 'Zapisane',
                    },
                    locale,
                  )}
            </span>
            {watchlistMode !== 'shared' && savedCount > 0 && (
              <span class="text-[10px] opacity-85">({savedCount})</span>
            )}
          </button>
        )}
        <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
          {pickPublic(
            {
              de: 'Filtert reguläre Events · Pro & WSDC über Quellen unten',
              en: 'Regular events only · Pro & WSDC stay active below',
              fr: 'Événements réguliers uniquement · Pro & WSDC restent actifs ci-dessous',
              pl: 'Tylko wydarzenia regularne · Pro i WSDC pozostają aktywne poniżej',
            },
            locale,
          )}
        </span>
      </div>

      {/* Zeile 2: Quellen-Schalter (Regional inkl. Standort · Pro-Events · WSDC) */}
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2.5 pt-2.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
        {/* Regional: Standort-Auswahl + Aus / Lokal / 20 km / 50 km / 100 km / Alle */}
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
            {t('filter.regionalLabel', locale)}
          </span>
          <label for="planner-home-city" class="sr-only">
            {t('filter.homeCityAria', locale)}
          </label>
          <span class="inline-flex items-center gap-1">
            <button
              type="button"
              id="planner-geo-locate-btn"
              onClick={handleLocateMe}
              disabled={locating}
              aria-label={t('filter.locateMe', locale)}
              title={pickPublic(
                {
                  de: 'Nächstgelegene Stadt automatisch ermitteln (lokal im Browser)',
                  en: 'Automatically find nearest city (stays local in your browser)',
                  fr: 'Trouver automatiquement la ville la plus proche (en local dans votre navigateur)',
                  pl: 'Automatycznie znajdź najbliższe miasto (lokalnie w przeglądarce)',
                },
                pubLocale,
              )}
              class={`inline-flex items-center justify-center p-1.5 rounded-lg leading-none transition-colors cursor-pointer ${
                locating
                  ? 'animate-pulse opacity-60'
                  : 'hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              <svg
                class="w-4 h-4 text-wcsPink-600 dark:text-wcsPink-400"
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                viewBox="0 0 24 24"
                aria-hidden="true"
                focusable="false"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_INNER_PATH} />
                <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_OUTER_PATH} />
              </svg>
            </button>
            <SearchableCityCombobox
              id="planner-home-city"
              ariaLabel={t('filter.homeCityAria', locale)}
              title={pickPublic(
                {
                  de: 'Bezugs-Standort für Lokal (+15 km), 50/100 km und Region (175 km)',
                  en: 'Reference city for Local (+15 km), 50/100 km, and Region (175 km)',
                  fr: 'Ville de référence pour Local (+15 km), 50/100 km et Région (175 km)',
                  pl: 'Miasto odniesienia dla Lokalnie (+15 km), 50/100 km i Region (175 km)',
                },
                pubLocale,
              )}
              value={state.homeCity}
              options={homeCityOptions}
              allOption={{
                key: '',
                label:
                  ACTIVE_BRAND.id === 'sugarpush'
                    ? pickPublic(
                        {
                          de: 'Stadt wählen …',
                          en: 'Pick city …',
                          fr: 'Choisir une ville …',
                          pl: 'Wybierz miasto …',
                        },
                        pubLocale,
                      )
                    : pickPublic(
                        {
                          de: 'Ohne Standort',
                          en: 'No location',
                          fr: 'Sans ville',
                          pl: 'Bez miasta',
                        },
                        pubLocale,
                      ),
              }}
              quickPickKeys={HOME_QUICK_PICKS}
              searchPlaceholder={pickPublic(
                {
                  de: 'Standort suchen...',
                  en: 'Search location...',
                  fr: 'Rechercher une ville…',
                  pl: 'Szukaj lokalizacji…',
                },
                pubLocale,
              )}
              dimmed={state.regionalScope === 'off' || !hasHomeCity}
              onChange={handleCityChange}
            />
            {ACTIVE_BRAND.id === 'sugarpush' && hasHomeCity && (
              <button
                type="button"
                id="planner-home-city-clear"
                onClick={() => handleCityChange('')}
                aria-label={pickPublic(
                  {
                    de: 'Standort entfernen',
                    en: 'Clear city',
                    fr: 'Effacer la ville',
                    pl: 'Usuń miasto',
                  },
                  pubLocale,
                )}
                title={pickPublic(
                  {
                    de: 'Standort entfernen',
                    en: 'Clear city',
                    fr: 'Effacer la ville',
                    pl: 'Usuń miasto',
                  },
                  pubLocale,
                )}
                class="inline-flex items-center justify-center p-1.5 rounded-lg text-wcsNavy-500 dark:text-slate-400 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800 hover:text-wcsNavy-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                <svg
                  class="w-3.5 h-3.5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.4"
                  aria-hidden="true"
                >
                  <path stroke-linecap="round" d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            )}
          </span>
          <div
            id="planner-regional-control"
            role="group"
            aria-label={pickPublic(
              {
                de: 'Regionale Events nach Umkreis oder Gebiet wählen',
                en: 'Filter regional events by distance or area',
                fr: 'Filtrer les événements régionaux par distance ou zone',
                pl: 'Filtruj lokalne wydarzenia według odległości lub obszaru',
              },
              pubLocale,
            )}
            class="inline-flex flex-wrap items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            <button
              type="button"
              data-planner-regional="off"
              title={t('filter.regional.offTitle', locale)}
              aria-pressed={state.regionalScope === 'off'}
              onClick={() => {
                setOpenPicker(null);
                onUpdateState({ regionalScope: 'off' });
                trackUmamiEvent('Planer: Regional', { bereich: 'off' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.regionalScope === 'off'
                  ? 'bg-wcsNavy-200 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {t('filter.regional.off', locale)}
            </button>
            {REGIONAL_DISTANCE_SCOPES.map((opt) => {
              const active = hasHomeCity && state.regionalScope === opt.value;
              const disabledTitle = pickPublic(
                {
                  de: 'Wähle zuerst einen Standort für den km-Umkreis',
                  en: 'Pick a city first to use distance radius',
                  fr: 'Choisissez d’abord une ville pour le rayon km',
                  pl: 'Najpierw wybierz miasto, aby użyć promienia km',
                },
                pubLocale,
              );
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-planner-regional={opt.value}
                  disabled={!hasHomeCity}
                  title={hasHomeCity ? t(opt.titleKey, locale) : disabledTitle}
                  aria-pressed={active}
                  onClick={() => {
                    setOpenPicker(null);
                    onUpdateState({ regionalScope: opt.value });
                    trackUmamiEvent('Planer: Regional', { bereich: opt.value });
                  }}
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                    !hasHomeCity
                      ? 'text-wcsNavy-500 dark:text-slate-500 opacity-45 cursor-not-allowed'
                      : active
                        ? 'bg-wcsNavy-800 dark:bg-slate-200 text-white dark:text-wcsNavy-950 shadow-xs cursor-pointer'
                        : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800 cursor-pointer'
                  }`}
                >
                  {t(opt.labelKey, locale)}
                </button>
              );
            })}
            <AreaScopeSplitPill
              kind="regional"
              value={regionalMid.value}
              label={regionalMid.label}
              active={regionalMid.active}
              activeClass="bg-wcsNavy-800 dark:bg-slate-200 text-white dark:text-wcsNavy-950 shadow-xs"
              groups={regionalPickerGroups}
              pubLocale={pubLocale}
              isOpen={openPicker === 'regional'}
              title={regionalMid.title}
              onToggleOpen={() =>
                setOpenPicker((prev) => (prev === 'regional' ? null : 'regional'))
              }
              onClose={() => setOpenPicker((prev) => (prev === 'regional' ? null : prev))}
              onActivate={(scope) => {
                onUpdateState({ regionalScope: scope });
                trackUmamiEvent('Planer: Regional', { bereich: scope });
              }}
              onSelect={(scope) => {
                setLastPickedMid((prev) => ({ ...prev, regional: scope }));
                onUpdateState({ regionalScope: scope });
                trackUmamiEvent('Planer: Regional', { bereich: scope });
              }}
            />
            <button
              type="button"
              data-planner-regional="all"
              title={t('filter.regional.allTitle', locale)}
              aria-pressed={state.regionalScope === 'all'}
              onClick={() => {
                setOpenPicker(null);
                onUpdateState({ regionalScope: 'all' });
                trackUmamiEvent('Planer: Regional', { bereich: 'all' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.regionalScope === 'all'
                  ? 'bg-wcsNavy-800 dark:bg-slate-200 text-white dark:text-wcsNavy-950 shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {t('filter.regional.all', locale)}
            </button>
          </div>
          {(() => {
            if (!hasHomeCity) return null;
            const activeKm = getRegionalScopeMaxKm(state.regionalScope);
            if (activeKm === null) return null;
            const isCustomKm = !REGIONAL_DISTANCE_SCOPES.some(
              (opt) => opt.value === state.regionalScope,
            );
            return (
              <div
                id="planner-regional-radius-control"
                class="inline-flex items-center gap-2 px-2.5 py-1 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              >
                <label for="planner-regional-radius-slider" class="sr-only">
                  {pickPublic(
                    {
                      de: 'Umkreis feinjustieren (km Luftlinie)',
                      en: 'Fine-tune radius (km straight line)',
                      fr: 'Ajuster le rayon (km à vol d’oiseau)',
                      pl: 'Dostosuj promień (km w linii prostej)',
                    },
                    pubLocale,
                  )}
                </label>
                <input
                  id="planner-regional-radius-slider"
                  type="range"
                  min={REGIONAL_RADIUS_MIN_KM}
                  max={REGIONAL_RADIUS_MAX_KM}
                  step={REGIONAL_RADIUS_STEP_KM}
                  value={activeKm}
                  onInput={(e) => {
                    const raw = Number((e.target as HTMLInputElement).value);
                    const nextScope = normalizeRegionalScopeFromKm(raw);
                    if (nextScope !== state.regionalScope) {
                      onUpdateState({ regionalScope: nextScope });
                    }
                  }}
                  onChange={(e) => {
                    const raw = Number((e.target as HTMLInputElement).value);
                    const nextScope = normalizeRegionalScopeFromKm(raw);
                    trackUmamiEvent('Planer: Regional', { bereich: nextScope });
                  }}
                  class="w-24 sm:w-28 h-1.5 accent-wcsNavy-800 dark:accent-slate-200 cursor-pointer"
                />
                <span
                  id="planner-regional-radius-value"
                  class={`text-[11px] font-bold tabular-nums min-w-[3.25rem] text-center px-1.5 py-0.5 rounded-md ${
                    isCustomKm
                      ? 'bg-wcsNavy-800 dark:bg-slate-200 text-white dark:text-wcsNavy-950 shadow-xs'
                      : 'text-wcsNavy-800 dark:text-slate-200'
                  }`}
                >
                  {activeKm} km
                </span>
              </div>
            );
          })()}
        </div>

        {/* Pro-Events: Aus / (Region) / [Gebiet ▾] / (Kontinent) / Welt */}
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-teal-700 dark:text-teal-300">
            ★ {t('filter.proLabel', locale)}
          </span>
          <div
            id="planner-pro-control"
            role="group"
            aria-label={pickPublic(
              {
                de: 'Pro-Events nach Region wählen',
                en: 'Filter Pro Events by region',
                fr: 'Filtrer les événements Pro par région',
                pl: 'Filtruj wydarzenia Pro według regionu',
              },
              pubLocale,
            )}
            class="inline-flex flex-wrap items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            <button
              type="button"
              data-planner-pro="off"
              aria-pressed={state.proScope === 'off'}
              onClick={() => {
                setOpenPicker(null);
                onUpdateState({ proScope: 'off' });
                trackUmamiEvent('Planer: Pro-Events', { bereich: 'off' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.proScope === 'off'
                  ? 'bg-wcsNavy-200 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {t('filter.pro.off', locale)}
            </button>
            {hasHomeCity && (
              <button
                type="button"
                data-planner-pro="region"
                aria-pressed={state.proScope === 'region'}
                onClick={() => {
                  setOpenPicker(null);
                  onUpdateState({ proScope: 'region' });
                  trackUmamiEvent('Planer: Pro-Events', { bereich: 'region' });
                }}
                class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  state.proScope === 'region'
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {t('filter.pro.region', locale)}
              </button>
            )}
            <AreaScopeSplitPill
              kind="pro"
              value={proMid.value}
              label={proMid.label}
              active={proMid.active}
              activeClass="bg-teal-600 text-white shadow-xs"
              groups={proPickerGroups}
              pubLocale={pubLocale}
              isOpen={openPicker === 'pro'}
              title={proMid.title}
              onToggleOpen={() => setOpenPicker((prev) => (prev === 'pro' ? null : 'pro'))}
              onClose={() => setOpenPicker((prev) => (prev === 'pro' ? null : prev))}
              onActivate={(scope) => {
                onUpdateState({ proScope: scope });
                trackUmamiEvent('Planer: Pro-Events', { bereich: scope });
              }}
              onSelect={(scope) => {
                setLastPickedMid((prev) => ({ ...prev, pro: scope }));
                onUpdateState({ proScope: scope });
                trackUmamiEvent('Planer: Pro-Events', { bereich: scope });
              }}
            />
            {proMid.showContinentShortcut && shortcutContinentScope && (
              <button
                type="button"
                data-planner-pro={shortcutContinentScope}
                aria-pressed={proMid.continentShortcutActive}
                title={
                  shortcutContinentScope === 'eu'
                    ? getContinentLabel('eu', pubLocale)
                    : getAreaScopeFullLabel(shortcutContinentScope, pubLocale)
                }
                onClick={() => {
                  setOpenPicker(null);
                  onUpdateState({ proScope: shortcutContinentScope });
                  trackUmamiEvent('Planer: Pro-Events', { bereich: shortcutContinentScope });
                }}
                class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  proMid.continentShortcutActive
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {shortcutContinentScope === 'eu'
                  ? getContinentShortLabel('eu', pubLocale)
                  : getAreaScopeShortLabel(shortcutContinentScope, pubLocale)}
              </button>
            )}
            <button
              type="button"
              data-planner-pro="all"
              aria-pressed={state.proScope === 'all'}
              onClick={() => {
                setOpenPicker(null);
                onUpdateState({ proScope: 'all' });
                trackUmamiEvent('Planer: Pro-Events', { bereich: 'all' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.proScope === 'all'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {t('filter.pro.all', locale)}
            </button>
          </div>
        </div>

        {/* WSDC: Aus / (Region) / [Gebiet ▾] / (Kontinent) / Welt */}
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-violet-700 dark:text-violet-300">
            ★ {t('filter.wsdcLabel', locale)}
          </span>
          <div
            id="planner-wsdc-control"
            role="group"
            aria-label={pickPublic(
              {
                de: 'WSDC-Festivals nach Region wählen',
                en: 'Filter WSDC festivals by region',
                fr: 'Filtrer les festivals WSDC par région',
                pl: 'Filtruj festiwale WSDC według regionu',
              },
              pubLocale,
            )}
            class="inline-flex flex-wrap items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            <button
              type="button"
              data-planner-wsdc="off"
              aria-pressed={state.wsdcScope === 'off'}
              onClick={() => {
                setOpenPicker(null);
                onUpdateState({ wsdcScope: 'off' });
                trackUmamiEvent('Planer: WSDC', { bereich: 'off' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.wsdcScope === 'off'
                  ? 'bg-wcsNavy-200 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {t('filter.wsdc.off', locale)}
            </button>
            {hasHomeCity && (
              <button
                type="button"
                data-planner-wsdc="region"
                aria-pressed={state.wsdcScope === 'region'}
                onClick={() => {
                  setOpenPicker(null);
                  onUpdateState({ wsdcScope: 'region' });
                  trackUmamiEvent('Planer: WSDC', { bereich: 'region' });
                }}
                class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  state.wsdcScope === 'region'
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {t('filter.wsdc.region', locale)}
              </button>
            )}
            <AreaScopeSplitPill
              kind="wsdc"
              value={wsdcMid.value}
              label={wsdcMid.label}
              active={wsdcMid.active}
              activeClass="bg-violet-600 text-white shadow-xs"
              groups={wsdcPickerGroups}
              pubLocale={pubLocale}
              isOpen={openPicker === 'wsdc'}
              title={wsdcMid.title}
              onToggleOpen={() => setOpenPicker((prev) => (prev === 'wsdc' ? null : 'wsdc'))}
              onClose={() => setOpenPicker((prev) => (prev === 'wsdc' ? null : prev))}
              onActivate={(scope) => {
                onUpdateState({ wsdcScope: scope });
                trackUmamiEvent('Planer: WSDC', { bereich: scope });
              }}
              onSelect={(scope) => {
                setLastPickedMid((prev) => ({ ...prev, wsdc: scope }));
                onUpdateState({ wsdcScope: scope });
                trackUmamiEvent('Planer: WSDC', { bereich: scope });
              }}
            />
            {wsdcMid.showContinentShortcut && shortcutContinentScope && (
              <button
                type="button"
                data-planner-wsdc={shortcutContinentScope}
                aria-pressed={wsdcMid.continentShortcutActive}
                title={
                  shortcutContinentScope === 'eu'
                    ? getContinentLabel('eu', pubLocale)
                    : getAreaScopeFullLabel(shortcutContinentScope, pubLocale)
                }
                onClick={() => {
                  setOpenPicker(null);
                  onUpdateState({ wsdcScope: shortcutContinentScope });
                  trackUmamiEvent('Planer: WSDC', { bereich: shortcutContinentScope });
                }}
                class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  wsdcMid.continentShortcutActive
                    ? 'bg-violet-600 text-white shadow-xs'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                }`}
              >
                {shortcutContinentScope === 'eu'
                  ? getContinentShortLabel('eu', pubLocale)
                  : getAreaScopeShortLabel(shortcutContinentScope, pubLocale)}
              </button>
            )}
            <button
              type="button"
              data-planner-wsdc="all"
              aria-pressed={state.wsdcScope === 'all'}
              onClick={() => {
                setOpenPicker(null);
                onUpdateState({ wsdcScope: 'all' });
                trackUmamiEvent('Planer: WSDC', { bereich: 'all' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.wsdcScope === 'all'
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              {t('filter.wsdc.all', locale)}
            </button>
          </div>
        </div>
      </div>

      {noSourceActive && (
        <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          {t('filter.noSourceWarning', locale)}
        </div>
      )}

      {/* Zeile 3: Land (bei >1 Land), Veranstalter, Suche & Reset */}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
        {showCountryFilter && (
          <div class="lg:col-span-3">
            <label for="planner-country-filter" class="sr-only">
              {regionOptions.length > 0
                ? pickPublic(
                    {
                      de: 'Land oder Region',
                      en: 'Country or region',
                      fr: 'Pays ou région',
                      pl: 'Kraj lub region',
                    },
                    locale,
                  )
                : pickPublic({ de: 'Land', en: 'Country', fr: 'Pays', pl: 'Kraj' }, locale)}
            </label>
            <SearchableCityCombobox
              id="planner-country-filter"
              ariaLabel={
                regionOptions.length > 0
                  ? pickPublic(
                      {
                        de: 'Land oder Region',
                        en: 'Country or region',
                        fr: 'Pays ou région',
                        pl: 'Kraj lub region',
                      },
                      locale,
                    )
                  : pickPublic({ de: 'Land', en: 'Country', fr: 'Pays', pl: 'Kraj' }, locale)
              }
              value={state.country}
              options={countryAndRegionOptions}
              allOption={{
                key: 'all',
                label:
                  regionOptions.length > 0
                    ? `${pickPublic(
                        {
                          de: 'Alle Länder & Regionen',
                          en: 'All countries & regions',
                          fr: 'Tous les pays & régions',
                          pl: 'Wszystkie kraje i regiony',
                        },
                        locale,
                      )}${!loading ? ` (${countryOptions.length})` : ''}`
                    : `${pickPublic(
                        {
                          de: 'Alle Länder',
                          en: 'All countries',
                          fr: 'Tous les pays',
                          pl: 'Wszystkie kraje',
                        },
                        locale,
                      )}${!loading ? ` (${countryOptions.length})` : ''}`,
              }}
              searchPlaceholder={
                regionOptions.length > 0
                  ? pickPublic(
                      {
                        de: 'Land oder Region filtern...',
                        en: 'Filter country or region...',
                        fr: 'Filtrer un pays ou une région…',
                        pl: 'Filtruj kraj lub region…',
                      },
                      locale,
                    )
                  : pickPublic(
                      {
                        de: 'Land filtern...',
                        en: 'Filter country...',
                        fr: 'Filtrer un pays…',
                        pl: 'Filtruj kraj…',
                      },
                      locale,
                    )
              }
              emptyText={pickPublic(
                {
                  de: 'Kein passendes Land bzw. keine Region gefunden.',
                  en: 'No matching country or region found.',
                  fr: 'Aucun pays ni région correspondants.',
                  pl: 'Nie znaleziono pasującego kraju ani regionu.',
                },
                locale,
              )}
              fullWidth
              onChange={(val) => {
                onUpdateState({ country: val, city: 'all' });
                trackUmamiEvent('Planer: Land', { land: val });
              }}
            />
          </div>
        )}

        {/* Freitextsuche (häufiger genutzt als Veranstalter-Dropdown) */}
        <div class={showCountryFilter ? 'lg:col-span-6' : 'lg:col-span-7'}>
          <label for="planner-search-input" class="sr-only">
            {t('filter.searchPlaceholder', locale)}
          </label>
          <input
            id="planner-search-input"
            type="search"
            value={searchDraft}
            placeholder={t('filter.searchPlaceholder', locale)}
            onInput={(e) => {
              const nextVal = (e.currentTarget as HTMLInputElement).value;
              setSearchDraft(nextVal);
              if (searchTimerRef.current !== null) {
                window.clearTimeout(searchTimerRef.current);
                searchTimerRef.current = null;
              }
              if (nextVal === '') {
                onUpdateState({ search: '' });
              } else {
                searchTimerRef.current = window.setTimeout(() => {
                  searchTimerRef.current = null;
                  onUpdateState({ search: nextVal });
                }, 150);
              }
            }}
            class="w-full min-w-0 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-wcsPink-500"
          />
        </div>

        {/* Durchsuchbare Veranstalter-Combobox + Reset */}
        <div class={showCountryFilter ? 'lg:col-span-3 flex items-center gap-2' : 'lg:col-span-5 flex items-center gap-2'}>
          <div class="flex-1 min-w-0">
            <label for="planner-club-filter" class="sr-only">
              {t('filter.clubLabel', locale)}
            </label>
            <SearchableCityCombobox
              id="planner-club-filter"
              ariaLabel={t('filter.clubLabel', locale)}
              value={state.club}
              options={clubComboboxOptions}
              allOption={{
                key: 'all',
                label: `${t('filter.allClubs', locale)}${!loading ? ` (${clubOptions.length})` : ''}`,
              }}
              searchPlaceholder={pickPublic(
                {
                  de: 'Veranstalter suchen...',
                  en: 'Search organizer...',
                  fr: 'Rechercher un organisateur…',
                  pl: 'Szukaj organizatora…',
                },
                locale,
              )}
              emptyText={pickPublic(
                {
                  de: 'Kein passender Veranstalter gefunden.',
                  en: 'No matching organizer found.',
                  fr: 'Aucun organisateur correspondant.',
                  pl: 'Nie znaleziono pasującego organizatora.',
                },
                locale,
              )}
              fullWidth
              onChange={(val) => {
                onUpdateState({ club: val });
                trackUmamiEvent('Planer: Veranstalter', { anbieter: val });
              }}
            />
          </div>
          {hasActiveDeviation && (
            <button
              type="button"
              id="planner-reset-filters-btn"
              onClick={onResetFilters}
              class="shrink-0 px-3 py-2 rounded-xl text-xs font-bold bg-wcsNavy-150 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
            >
              {t('common.reset', locale)}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
