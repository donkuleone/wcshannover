import { useMemo, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { RADIUS_OPTIONS } from '../lib/filter.ts';
import { calculateHaversineKm } from '../lib/geo.ts';
import {
  arePlannerCategoriesEqual,
  getPlannerCategoryCounts,
  getPlannerCityOptions,
  getPlannerClubOptions,
  getPlannerHomeCityOptions,
  isNoKursCategories,
  togglePlannerCategory,
  type PlannerCategory,
  type PlannerFilterState,
  type PlannerProScope,
  type PlannerRegionalScope,
  type PlannerWsdcScope,
} from '../lib/plannerFilter.ts';
import type { WcsEvent } from '../lib/types.ts';
import { SearchableCityCombobox } from './SearchableCityCombobox.tsx';

interface PlannerFilterBarProps {
  events: readonly WcsEvent[];
  state: PlannerFilterState;
  defaultState: PlannerFilterState;
  loading: boolean;
  onUpdateState: (patch: Partial<PlannerFilterState>) => void;
  onResetFilters: () => void;
}

const CATEGORY_BUTTONS: ReadonlyArray<{
  key: PlannerCategory;
  label: string;
  activeClass: string;
  dotClass: string;
}> = [
  {
    key: 'party',
    label: 'Partys',
    activeClass: 'bg-wcsPink-500 text-white border-wcsPink-500 shadow-xs',
    dotClass: 'bg-wcsPink-500',
  },
  {
    key: 'kurs',
    label: 'Kurse',
    activeClass: 'bg-sky-500 text-white border-sky-500 shadow-xs',
    dotClass: 'bg-sky-500',
  },
  {
    key: 'workshop',
    label: 'Workshops',
    activeClass: 'bg-amber-500 text-white border-amber-500 shadow-xs',
    dotClass: 'bg-amber-500',
  },
  {
    key: 'sonstiges',
    label: 'Sonstiges',
    activeClass: 'bg-emerald-500 text-white border-emerald-500 shadow-xs',
    dotClass: 'bg-emerald-500',
  },
];

const REGIONAL_SCOPES: ReadonlyArray<{
  value: PlannerRegionalScope;
  label: string;
  title: string;
}> = [
  { value: 'off', label: 'Aus', title: 'Reguläre Events & Socials ausblenden' },
  { value: 'local', label: 'Lokal', title: 'Gewählte Stadt + 15 km Luftlinie' },
  { value: '50', label: '50 km', title: 'Bis 50 km Luftlinie ab gewähltem Standort' },
  { value: '100', label: '100 km', title: 'Bis 100 km Luftlinie ab gewähltem Standort' },
  { value: 'region', label: 'Region', title: 'Bis 175 km Luftlinie ab gewähltem Standort' },
  { value: 'all', label: 'Alle', title: 'Alle regulären Events & Socials (ohne Entfernungs-Limit)' },
];

const PRO_SCOPES: ReadonlyArray<{ value: PlannerProScope; label: string }> = [
  { value: 'off', label: 'Aus' },
  { value: 'region', label: 'Region' },
  { value: 'de', label: 'DE' },
];

const WSDC_SCOPES: ReadonlyArray<{ value: PlannerWsdcScope; label: string }> = [
  { value: 'off', label: 'Aus' },
  { value: 'region', label: 'Region' },
  { value: 'de', label: 'DE' },
  { value: 'dach', label: 'DACH' },
  { value: 'eu', label: 'Europa' },
  { value: 'all', label: 'Alle' },
];

const HOME_QUICK_PICKS = [
  'hannover',
  'berlin',
  'hamburg',
  'koeln',
  'muenchen',
  'frankfurt',
  'stuttgart',
] as const;

export function PlannerFilterBar({
  events,
  state,
  defaultState,
  loading,
  onUpdateState,
  onResetFilters,
}: PlannerFilterBarProps) {
  const [locating, setLocating] = useState(false);

  const categoryCounts = useMemo(
    () => getPlannerCategoryCounts(events, state),
    [events, state],
  );
  const homeCityOptions = useMemo(() => getPlannerHomeCityOptions(events), [events]);
  const cityOptions = useMemo(() => getPlannerCityOptions(events, state), [events, state]);
  const clubOptions = useMemo(() => getPlannerClubOptions(events, state), [events, state]);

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

  const noSourceActive =
    state.regionalScope === 'off' && state.proScope === 'off' && state.wsdcScope === 'off';
  const isAllCategories = state.categories.length === 0;
  const isNoKurs = isNoKursCategories(state.categories);

  const hasActiveDeviation =
    !arePlannerCategoriesEqual(state.categories, defaultState.categories) ||
    state.homeCity !== defaultState.homeCity ||
    state.regionalScope !== defaultState.regionalScope ||
    state.proScope !== defaultState.proScope ||
    state.wsdcScope !== defaultState.wsdcScope ||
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
      class="border-t-2 border-t-wcsNavy-300 dark:border-t-slate-600 border-b border-b-wcsNavy-200 dark:border-b-slate-700/80 bg-wcsNavy-50/90 dark:bg-wcsNavy-800/85 px-4 sm:px-5 py-3.5 sm:py-4 space-y-3"
    >
      {/* Zeile 1: Kategorie-Mehrfachauswahl */}
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400 mr-1">
          Kategorien
        </span>
        <div
          id="planner-category-control"
          role="group"
          aria-label="Kategorien filtern (Mehrfachauswahl)"
          class="flex flex-wrap items-center gap-1.5"
        >
          <button
            type="button"
            data-planner-category="all"
            aria-pressed={isAllCategories}
            onClick={() => handleCategoryClick('all')}
            class={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
              isAllCategories
                ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-wcsNavy-900 dark:border-white'
                : 'bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
            }`}
          >
            <span>Alle Kategorien</span>
            {!loading && <span class="text-[10px] opacity-75">({categoryCounts.all})</span>}
          </button>

          <button
            type="button"
            data-planner-category="no-kurs"
            aria-pressed={isNoKurs}
            onClick={() => handleCategoryClick('no-kurs')}
            title="Partys, Workshops und Sonstiges ohne regelmäßige Kurse"
            class={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
              isNoKurs
                ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-wcsNavy-900 dark:border-white'
                : 'bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
            }`}
          >
            <span>Keine Kurse</span>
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
                class={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                  active
                    ? cat.activeClass
                    : 'bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                }`}
              >
                <span
                  aria-hidden="true"
                  class={`w-2 h-2 rounded-full ${active ? 'bg-white' : cat.dotClass}`}
                />
                <span>{cat.label}</span>
                {!loading && <span class="text-[10px] opacity-75">({count})</span>}
              </button>
            );
          })}
        </div>
        <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400 hidden sm:inline">
          Mehrfachauswahl möglich
        </span>
      </div>

      {/* Zeile 2: Quellen-Schalter (Regional inkl. Standort · Pro-Events · WSDC) */}
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2.5 pt-2.5 border-t border-wcsNavy-200/80 dark:border-slate-700/75">
        {/* Regional: Standort-Auswahl + Aus / Lokal / 50 km / 100 km / Region / Alle */}
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-wcsNavy-700 dark:text-slate-200">Regional</span>
          <label for="planner-home-city" class="sr-only">
            Standort für Umkreis wählen
          </label>
          <span class="inline-flex items-center gap-1">
            <button
              type="button"
              id="planner-geo-locate-btn"
              onClick={handleLocateMe}
              disabled={locating}
              aria-label="Nächstgelegene Stadt per Standort ermitteln"
              title="Nächstgelegene Stadt automatisch ermitteln (lokal im Browser)"
              class={`p-1.5 rounded-md border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-100/90 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer ${
                locating ? 'animate-pulse opacity-60' : ''
              }`}
            >
              <svg
                class="w-3.5 h-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="4" />
                <path stroke-linecap="round" d="M12 2v3M12 19v3M2 12h3M19 12h3" />
              </svg>
            </button>
            <SearchableCityCombobox
              id="planner-home-city"
              ariaLabel="Standort für Umkreis wählen"
              title="Bezugs-Standort für Lokal (+15 km), 50/100 km und Region (175 km)"
              value={state.homeCity}
              options={homeCityOptions}
              quickPickKeys={HOME_QUICK_PICKS}
              searchPlaceholder="Standort suchen..."
              dimmed={state.regionalScope === 'off'}
              onChange={(nextHome) => {
                const patch: Partial<PlannerFilterState> = { homeCity: nextHome };
                if (state.regionalScope === 'off') {
                  patch.regionalScope = 'local';
                }
                onUpdateState(patch);
                trackUmamiEvent('Planer: Standort', { ort: nextHome });
              }}
            />
          </span>
          <div
            id="planner-regional-control"
            role="group"
            aria-label="Regionale Events nach Umkreis wählen"
            class="inline-flex flex-wrap items-center rounded-md bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            {REGIONAL_SCOPES.map((opt) => {
              const active = state.regionalScope === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-planner-regional={opt.value}
                  title={opt.title}
                  aria-pressed={active}
                  onClick={() => {
                    onUpdateState({ regionalScope: opt.value });
                    trackUmamiEvent('Planer: Regional', { bereich: opt.value });
                  }}
                  class={`px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? opt.value === 'off'
                        ? 'bg-wcsNavy-700 dark:bg-slate-600 text-white'
                        : 'bg-wcsPink-500 text-white'
                      : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Pro-Events Aus / Region / DE */}
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-teal-700 dark:text-teal-300">★ Pro-Events</span>
          <div
            id="planner-pro-control"
            role="group"
            aria-label="Pro-Events nach Region wählen"
            class="inline-flex items-center rounded-md bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            {PRO_SCOPES.map((opt) => {
              const active = state.proScope === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-planner-pro={opt.value}
                  aria-pressed={active}
                  onClick={() => {
                    onUpdateState({ proScope: opt.value });
                    trackUmamiEvent('Planer: Pro-Events', { bereich: opt.value });
                  }}
                  class={`px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? opt.value === 'off'
                        ? 'bg-wcsNavy-700 dark:bg-slate-600 text-white'
                        : 'bg-teal-600 text-white'
                      : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* WSDC Aus / Region / DE / DACH / Europa */}
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-bold text-violet-700 dark:text-violet-300">★ WSDC</span>
          <div
            id="planner-wsdc-control"
            role="group"
            aria-label="WSDC-Festivals nach Region wählen"
            class="inline-flex flex-wrap items-center rounded-md bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            {WSDC_SCOPES.map((opt) => {
              const active = state.wsdcScope === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-planner-wsdc={opt.value}
                  aria-pressed={active}
                  onClick={() => {
                    onUpdateState({ wsdcScope: opt.value });
                    trackUmamiEvent('Planer: WSDC', { bereich: opt.value });
                  }}
                  class={`px-2 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? opt.value === 'off'
                        ? 'bg-wcsNavy-700 dark:bg-slate-600 text-white'
                        : 'bg-violet-600 text-white'
                      : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {noSourceActive && (
        <div class="border-l-[3px] border-l-amber-500 bg-amber-500/10 pl-3 pr-2 py-1.5 text-xs text-amber-800 dark:text-amber-300">
          Alle drei Bereiche (Regional, Pro-Events und WSDC) sind aktuell ausgeschaltet – schalte
          mindestens einen Bereich ein, um Termine zu sehen.
        </div>
      )}

      {/* Zeile 3: Einheitliches Städte-Dropdown, globaler Umkreis, Veranstalter, Suche & Reset */}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2.5 border-t border-wcsNavy-200/80 dark:border-slate-700/75">
        {/* Einheitliche durchsuchbare Städte-Combobox */}
        <div class="lg:col-span-3">
          <label for="planner-city-filter" class="sr-only">
            Stadt filtern
          </label>
          <SearchableCityCombobox
            id="planner-city-filter"
            ariaLabel="Stadt filtern"
            value={state.city}
            options={cityOptions}
            allOption={{
              key: 'all',
              label: `Alle Städte${!loading ? ` (${cityOptions.length})` : ''}`,
            }}
            searchPlaceholder="Stadt filtern..."
            fullWidth
            onChange={(val) => {
              onUpdateState({ city: val });
              trackUmamiEvent('Planer: Stadt', { stadt: val });
            }}
          />
        </div>

        {/* Globaler Umkreis-Dropdown (filtert gesamten Ergebnissatz ab gewähltem Standort) */}
        <div class="lg:col-span-2">
          <label for="planner-radius-filter" class="sr-only">
            Gesamtreichweite ab Standort
          </label>
          <select
            id="planner-radius-filter"
            value={state.maxRadius === null ? 'all' : String(state.maxRadius)}
            onChange={(e) => {
              const val = (e.currentTarget as HTMLSelectElement).value;
              onUpdateState({ maxRadius: val === 'all' ? null : Number(val) });
              trackUmamiEvent('Planer: Umkreis', { km: val });
            }}
            class="w-full rounded-md bg-wcsNavy-100/90 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
          >
            <option value="all">Alle Entfernungen</option>
            {RADIUS_OPTIONS.map((km) => (
              <option key={km} value={String(km)}>
                {km === 0
                  ? `Nur ${homeCityOptions.find((h) => h.key === state.homeCity)?.label ?? 'Standort'} (0 km)`
                  : `bis ${km} km`}
              </option>
            ))}
          </select>
        </div>

        {/* Veranstalter-Dropdown */}
        <div class="lg:col-span-3">
          <label for="planner-club-filter" class="sr-only">
            Veranstalter filtern
          </label>
          <select
            id="planner-club-filter"
            value={state.club}
            onChange={(e) => {
              const val = (e.currentTarget as HTMLSelectElement).value;
              onUpdateState({ club: val });
              trackUmamiEvent('Planer: Veranstalter', { anbieter: val });
            }}
            class="w-full rounded-md bg-wcsNavy-100/90 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
          >
            <option value="all">Alle Veranstalter</option>
            {clubOptions.map((club) => (
              <option key={club} value={club}>
                {club}
              </option>
            ))}
          </select>
        </div>

        {/* Suche + Reset */}
        <div class="lg:col-span-4 flex items-center gap-2">
          <label for="planner-search-input" class="sr-only">
            Veranstaltungen durchsuchen
          </label>
          <input
            id="planner-search-input"
            type="search"
            value={state.search}
            placeholder="Suche nach Titel, Ort, Pro..."
            onInput={(e) => onUpdateState({ search: (e.currentTarget as HTMLInputElement).value })}
            class="w-full min-w-0 rounded-md bg-wcsNavy-100/90 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-1.5 text-xs text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-wcsPink-500"
          />
          {hasActiveDeviation && (
            <button
              type="button"
              id="planner-reset-filters-btn"
              onClick={onResetFilters}
              class="shrink-0 px-3 py-1.5 rounded-md text-xs font-bold bg-wcsNavy-150 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
            >
              Zurücksetzen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
