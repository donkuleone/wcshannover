import {
  DEFAULT_FILTER_STATE,
  RADIUS_OPTIONS,
  normalizeCityParam,
  type CategoryFilter,
  type FilterState,
  type ProWorkshopMode,
  type WsdcMode,
} from './filter.ts';
import type { WsdcRegion } from './types.ts';

const VALID_CATEGORIES = new Set<CategoryFilter>(['all', 'party', 'kurs', 'workshop', 'sonstiges']);
const VALID_WSDC_MODES = new Set<WsdcMode>(['off', 'include', 'only']);
const VALID_PRO_MODES = new Set<ProWorkshopMode>(['off', 'include', 'only']);
const VALID_WSDC_REGIONS = new Set<WsdcRegion>(['de', 'dach', 'eu', 'all']);

/**
 * Liest Filter-Einstellungen aus der URL (?city=...&cat=...&wsdc=...&region=...&pro=...&radius=...&club=...&q=...&date=...)
 * und fällt für fehlende/ungültige Parameter sauber auf DEFAULT_FILTER_STATE zurück.
 */
export function readFilterStateFromSearch(search: string): FilterState {
  const params = new URLSearchParams(search);
  const next: FilterState = { ...DEFAULT_FILTER_STATE };

  const wsdcParam = (params.get('wsdc') || '').toLowerCase() as WsdcMode;
  if (VALID_WSDC_MODES.has(wsdcParam)) {
    next.wsdcMode = wsdcParam;
  }

  const proParam = (params.get('pro') || '').toLowerCase() as ProWorkshopMode;
  if (VALID_PRO_MODES.has(proParam)) {
    next.proWorkshopMode = next.wsdcMode === 'only' && proParam === 'only' ? 'off' : proParam;
  }

  const regionParam = (params.get('region') || '').toLowerCase() as WsdcRegion;
  if (VALID_WSDC_REGIONS.has(regionParam)) {
    next.wsdcRegion = regionParam;
  }

  const catParam = (params.get('cat') || '').toLowerCase() as CategoryFilter;
  if (VALID_CATEGORIES.has(catParam)) {
    next.category = catParam;
  }

  if (params.has('city')) {
    const cityVal = normalizeCityParam(params.get('city'));
    if (next.wsdcMode === 'only') {
      next.wsdcCity = cityVal;
    } else if (next.proWorkshopMode === 'only') {
      next.proWorkshopCity = cityVal;
    } else {
      next.city = cityVal;
    }
  }

  if (params.has('wsdcCity')) {
    next.wsdcCity = normalizeCityParam(params.get('wsdcCity'));
  }

  if (params.has('proCity')) {
    next.proWorkshopCity = normalizeCityParam(params.get('proCity'));
  }

  if (params.has('radius')) {
    const num = Number(params.get('radius'));
    if (Number.isFinite(num) && RADIUS_OPTIONS.includes(num)) {
      next.maxRadius = num;
    }
  }

  const clubParam = (params.get('club') || '').trim();
  if (clubParam) {
    next.club = clubParam;
  }

  const qParam = (params.get('q') || '').trim();
  if (qParam) {
    next.search = qParam;
  }

  const dateParam = (params.get('date') || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
    next.selectedDate = dateParam;
  }

  return next;
}

/**
 * Serialisiert nur vom Default abweichende Filter-Werte in eine kompakte, teilbare Query-Zeile.
 */
export function buildFilterSearch(state: FilterState): string {
  const params = new URLSearchParams();

  if (state.wsdcMode !== DEFAULT_FILTER_STATE.wsdcMode) {
    params.set('wsdc', state.wsdcMode);
  }
  if (state.wsdcMode !== 'off' && state.wsdcRegion !== DEFAULT_FILTER_STATE.wsdcRegion) {
    params.set('region', state.wsdcRegion);
  }
  if (state.proWorkshopMode !== DEFAULT_FILTER_STATE.proWorkshopMode) {
    params.set('pro', state.proWorkshopMode);
  }

  if (state.wsdcMode === 'only') {
    if (state.wsdcCity !== 'all') {
      params.set('city', state.wsdcCity);
    }
  } else if (state.proWorkshopMode === 'only') {
    if (state.proWorkshopCity !== 'all') {
      params.set('city', state.proWorkshopCity);
    }
  } else if (state.city !== DEFAULT_FILTER_STATE.city) {
    params.set('city', state.city);
  }

  if (
    state.wsdcMode !== 'only' &&
    state.proWorkshopMode !== 'only' &&
    state.category !== DEFAULT_FILTER_STATE.category
  ) {
    params.set('cat', state.category);
  }

  if (state.maxRadius !== null) {
    params.set('radius', String(state.maxRadius));
  }

  if (state.club !== 'all') {
    params.set('club', state.club);
  }

  if (state.search.trim()) {
    params.set('q', state.search.trim());
  }

  if (state.selectedDate) {
    params.set('date', state.selectedDate);
  }

  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

export function syncFilterStateToBrowserUrl(state: FilterState): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  const search = buildFilterSearch(state);
  const hash = window.location.hash || '';
  const target = `${window.location.pathname}${search}${hash}`;
  const current = `${window.location.pathname}${window.location.search}${hash}`;
  if (target !== current) {
    window.history.replaceState(null, '', target);
  }
}

export function readFocusedEventIdFromHash(hash: string): string | null {
  const match = String(hash || '').match(/^#event-(.+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}
