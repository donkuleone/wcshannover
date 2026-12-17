import { useMemo } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { RADIUS_OPTIONS } from '../lib/filter.ts';
import {
  getPlannerCategoryCounts,
  getPlannerCityOptions,
  getPlannerClubOptions,
  togglePlannerCategory,
  type PlannerCategory,
  type PlannerFilterState,
  type PlannerWsdcScope,
} from '../lib/plannerFilter.ts';
import type { WcsEvent } from '../lib/types.ts';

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

const WSDC_SCOPES: ReadonlyArray<{ value: PlannerWsdcScope; label: string }> = [
  { value: 'off', label: 'Aus' },
  { value: 'de', label: 'DE' },
  { value: 'dach', label: 'DACH' },
  { value: 'eu', label: 'Europa' },
];

export function PlannerFilterBar({
  events,
  state,
  defaultState,
  loading,
  onUpdateState,
  onResetFilters,
}: PlannerFilterBarProps) {
  const categoryCounts = useMemo(
    () => getPlannerCategoryCounts(events, state),
    [events, state],
  );
  const cityOptions = useMemo(() => getPlannerCityOptions(events, state), [events, state]);
  const clubOptions = useMemo(() => getPlannerClubOptions(events, state), [events, state]);

  const noSourceActive = !state.includeRegional && !state.includePro && state.wsdcScope === 'off';
  const isAllCategories = state.categories.length === 0;

  const hasActiveDeviation =
    state.categories.length > 0 ||
    state.includeRegional !== defaultState.includeRegional ||
    state.includePro !== defaultState.includePro ||
    state.wsdcScope !== defaultState.wsdcScope ||
    state.city !== 'all' ||
    state.maxRadius !== null ||
    state.club !== 'all' ||
    state.search.trim() !== '' ||
    state.selectedDate !== null;

  const handleCategoryClick = (target: PlannerCategory | 'all') => {
    const next = togglePlannerCategory(state.categories, target);
    onUpdateState({ categories: next });
    trackUmamiEvent('Planer: Kategorie', {
      kategorien: next.length === 0 ? 'alle' : next.join(','),
    });
  };

  return (
    <div
      id="planner-filter-bar"
      class="rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 shadow-sm space-y-3.5"
    >
      {/* Zeile 1: Kategorie-Mehrfachauswahl */}
      <div class="flex flex-wrap items-center gap-2">
        <span class="text-[11px] font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400 mr-1">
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
            class={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              isAllCategories
                ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-wcsNavy-900 dark:border-white shadow-xs'
                : 'bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
            }`}
          >
            <span>Alle Kategorien</span>
            {!loading && <span class="text-[10px] opacity-75">({categoryCounts.all})</span>}
          </button>

          {CATEGORY_BUTTONS.map((cat) => {
            const active = state.categories.includes(cat.key);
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

      {/* Zeile 2: Quellen-Schalter (Regional · Pro-Events · WSDC) */}
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2.5 pt-2.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
        {/* Regional An/Aus */}
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
            Regional <span class="font-medium text-wcsNavy-500 dark:text-slate-400">(≤ 175 km)</span>
          </span>
          <div
            id="planner-regional-control"
            role="group"
            aria-label="Regionale Events ein- oder ausblenden"
            class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            <button
              type="button"
              data-planner-regional="off"
              aria-pressed={!state.includeRegional}
              onClick={() => {
                onUpdateState({ includeRegional: false });
                trackUmamiEvent('Planer: Regional', { aktiv: 'nein' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                !state.includeRegional
                  ? 'bg-wcsNavy-700 dark:bg-slate-600 text-white shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              Aus
            </button>
            <button
              type="button"
              data-planner-regional="on"
              aria-pressed={state.includeRegional}
              onClick={() => {
                onUpdateState({ includeRegional: true });
                trackUmamiEvent('Planer: Regional', { aktiv: 'ja' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.includeRegional
                  ? 'bg-wcsPink-500 text-white shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              An
            </button>
          </div>
        </div>

        {/* Pro-Events An/Aus */}
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-teal-700 dark:text-teal-300">★ Pro-Events</span>
          <div
            id="planner-pro-control"
            role="group"
            aria-label="Pro-Events ein- oder ausblenden"
            class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
          >
            <button
              type="button"
              data-planner-pro="off"
              aria-pressed={!state.includePro}
              onClick={() => {
                onUpdateState({ includePro: false });
                trackUmamiEvent('Planer: Pro-Events', { aktiv: 'nein' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                !state.includePro
                  ? 'bg-wcsNavy-700 dark:bg-slate-600 text-white shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              Aus
            </button>
            <button
              type="button"
              data-planner-pro="on"
              aria-pressed={state.includePro}
              onClick={() => {
                onUpdateState({ includePro: true });
                trackUmamiEvent('Planer: Pro-Events', { aktiv: 'ja' });
              }}
              class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                state.includePro
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-800'
              }`}
            >
              An
            </button>
          </div>
        </div>

        {/* WSDC Aus / DE / DACH / Europa */}
        <div class="flex items-center gap-2">
          <span class="text-xs font-bold text-violet-700 dark:text-violet-300">★ WSDC</span>
          <div
            id="planner-wsdc-control"
            role="group"
            aria-label="WSDC-Festivals nach Region wählen"
            class="inline-flex items-center rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 gap-0.5"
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
                  class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    active
                      ? opt.value === 'off'
                        ? 'bg-wcsNavy-700 dark:bg-slate-600 text-white shadow-xs'
                        : 'bg-violet-600 text-white shadow-xs'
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
        <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
          Alle drei Bereiche (Regional, Pro-Events und WSDC) sind aktuell ausgeschaltet – schalte
          mindestens einen Bereich ein, um Termine zu sehen.
        </div>
      )}

      {/* Zeile 3: Stadt-Dropdown, Umkreis, Veranstalter, Suche & Reset */}
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 pt-2.5 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
        {/* Einheitliches Städte-Dropdown */}
        <div class="lg:col-span-3">
          <label for="planner-city-filter" class="sr-only">
            Stadt filtern
          </label>
          <select
            id="planner-city-filter"
            value={state.city}
            onChange={(e) => {
              const val = (e.currentTarget as HTMLSelectElement).value;
              onUpdateState({ city: val });
              trackUmamiEvent('Planer: Stadt', { stadt: val });
            }}
            class="w-full rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
          >
            <option value="all">
              Alle Städte{!loading ? ` (${cityOptions.length})` : ''}
            </option>
            {cityOptions.map((opt) => (
              <option key={opt.key} value={opt.key}>
                {opt.label} ({opt.count})
              </option>
            ))}
          </select>
        </div>

        {/* Umkreis-Dropdown */}
        <div class="lg:col-span-2">
          <label for="planner-radius-filter" class="sr-only">
            Umkreis ab Hannover
          </label>
          <select
            id="planner-radius-filter"
            value={state.maxRadius === null ? 'all' : String(state.maxRadius)}
            onChange={(e) => {
              const val = (e.currentTarget as HTMLSelectElement).value;
              onUpdateState({ maxRadius: val === 'all' ? null : Number(val) });
              trackUmamiEvent('Planer: Umkreis', { km: val });
            }}
            class="w-full rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
          >
            <option value="all">Alle Entfernungen</option>
            {RADIUS_OPTIONS.map((km) => (
              <option key={km} value={String(km)}>
                {km === 0 ? 'Nur Hannover (0 km)' : `bis ${km} km`}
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
            class="w-full rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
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
            class="w-full min-w-0 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-500 dark:placeholder:text-slate-400 focus:outline-none focus:border-wcsPink-500"
          />
          {hasActiveDeviation && (
            <button
              type="button"
              id="planner-reset-filters-btn"
              onClick={onResetFilters}
              class="shrink-0 px-3 py-2 rounded-xl text-xs font-bold bg-wcsNavy-150 dark:bg-wcsNavy-900 border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
            >
              Zurücksetzen
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
