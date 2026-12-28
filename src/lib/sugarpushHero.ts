import {
  formatCityDisplayName,
  getContinentLabel,
  normalizeKey,
  resolveContinentCode,
  resolveEventCountryCode,
  type ContinentCode,
} from './geo.ts';
import { isProEvent } from './filter.ts';
import type { PublicLocale } from './i18n.ts';
import {
  DEFAULT_PLANNER_FILTER,
  NO_KURS_CATEGORIES,
  type PlannerFilterState,
} from './plannerFilter.ts';
import type { WcsEvent } from './types.ts';

export interface SugarPushHeroCityOption {
  key: string;
  label: string;
  countryCode: string;
  count: number;
}

export interface SugarPushHeroContinentOption {
  code: ContinentCode;
  filterKey: string;
  label: string;
  count: number;
}

export interface SugarPushHeroStats {
  totalActive: number;
  countriesCount: number;
  globalWsdcCount: number;
  globalProCount: number;
  globalSocialCount: number;
  globalClassCount: number;
  globalClassCountries: string[];
  activeContinents: SugarPushHeroContinentOption[];
  scopeCountry: string | null;
  scopeTotalCount: number;
  scopeClassCount: number;
  scopeSocialCount: number;
  scopeWorkshopCount: number;
  scopeWsdcCount: number;
  scopeProCount: number;
  scopeCityCount: number;
  topCities: SugarPushHeroCityOption[];
}

export function getSugarPushScopeCountryForLocale(locale: PublicLocale): string | null {
  if (locale === 'pl') return 'PL';
  if (locale === 'fr') return 'FR';
  if (locale === 'de') return 'DE';
  return null;
}

/**
 * Raum-/sprachbezogener Startfilter für `sugarpush.dance`, solange weder URL-Parameter
 * noch ein gespeicherter `localStorage`-Standort vorliegen (behebt den früheren Berlin-Default).
 */
export function getSugarPushDefaultFilterForLocale(locale: PublicLocale): PlannerFilterState {
  const scopeCountry = getSugarPushScopeCountryForLocale(locale);
  if (scopeCountry) {
    return {
      ...DEFAULT_PLANNER_FILTER,
      categories: [...NO_KURS_CATEGORIES],
      homeCity: scopeCountry === 'PL' ? 'warschau' : scopeCountry === 'FR' ? 'paris' : 'berlin',
      regionalScope: 'country',
      proScope: 'country',
      wsdcScope: 'country',
      country: 'all',
      city: 'all',
      maxRadius: null,
      club: 'all',
      search: '',
      selectedDate: null,
    };
  }
  return {
    ...DEFAULT_PLANNER_FILTER,
    categories: [...NO_KURS_CATEGORIES],
    homeCity: 'london',
    regionalScope: 'off',
    proScope: 'all',
    wsdcScope: 'all',
    country: 'all',
    city: 'all',
    maxRadius: null,
    club: 'all',
    search: '',
    selectedDate: null,
  };
}

function getNormalizedCountry(ev: Pick<WcsEvent, 'countryCode' | 'region' | 'regionLabel' | 'ort'>): string {
  const cc = resolveEventCountryCode(ev).toUpperCase();
  if (cc === 'UK') return 'GB';
  return /^[A-Z]{2}$/.test(cc) && cc !== 'EU' ? cc : '';
}

function isEventActive(ev: Pick<WcsEvent, 'datum' | 'endDatum'>, todayIso: string): boolean {
  if (!ev.datum) return true;
  const effectiveEnd = ev.endDatum || ev.datum;
  return effectiveEnd >= todayIso;
}

/**
 * Aggregiert alle Kennzahlen für das Sugar-Push-Hero-Layout `A + B` in einem O(N)-Durchlauf.
 * Städte werden über `normalizeKey()` sauber dedupliziert (z. B. `Nantes`/`nantes`, `Poznań`/`poznan`).
 */
export function computeSugarPushHeroStats(
  events: readonly WcsEvent[],
  locale: PublicLocale,
  options?: { todayIso?: string; maxTopCities?: number },
): SugarPushHeroStats {
  const todayIso = options?.todayIso ?? new Date().toISOString().slice(0, 10);
  const maxTopCities = options?.maxTopCities ?? 6;
  const scopeCountry = getSugarPushScopeCountryForLocale(locale);

  let totalActive = 0;
  let globalWsdcCount = 0;
  let globalProCount = 0;
  let globalSocialCount = 0;
  let globalClassCount = 0;
  const countrySet = new Set<string>();
  const classCountryCounts = new Map<string, number>();
  const continentCounts = new Map<ContinentCode, number>();

  let scopeTotalCount = 0;
  let scopeClassCount = 0;
  let scopeSocialCount = 0;
  let scopeWorkshopCount = 0;
  let scopeWsdcCount = 0;
  let scopeProCount = 0;
  const scopeCityMap = new Map<
    string,
    { option: SugarPushHeroCityOption; eventScore: number; courseOrgs: Set<string>; hasUnnamedCourse: boolean }
  >();

  for (const ev of events) {
    if (!isEventActive(ev, todayIso)) continue;
    totalActive += 1;

    const cc = getNormalizedCountry(ev);
    if (cc) countrySet.add(cc);

    const pro = isProEvent(ev);
    if (ev.wsdc) globalWsdcCount += 1;
    else if (pro) globalProCount += 1;

    if (ev.kategorie === 'kurs') {
      globalClassCount += 1;
      if (cc) classCountryCounts.set(cc, (classCountryCounts.get(cc) ?? 0) + 1);
    } else {
      if (ev.kategorie === 'party') globalSocialCount += 1;
      const cont = resolveContinentCode(cc);
      if (cont) continentCounts.set(cont, (continentCounts.get(cont) ?? 0) + 1);
    }

    const inScope = scopeCountry === null || cc === scopeCountry;
    if (!inScope) continue;

    scopeTotalCount += 1;
    if (ev.kategorie === 'kurs') scopeClassCount += 1;
    else if (ev.kategorie === 'party') scopeSocialCount += 1;
    else if (ev.kategorie === 'workshop') scopeWorkshopCount += 1;

    if (ev.wsdc) scopeWsdcCount += 1;
    else if (pro) scopeProCount += 1;

    const cityKey = normalizeKey(ev.region || ev.ort || '');
    if (cityKey) {
      let entry = scopeCityMap.get(cityKey);
      if (entry) {
        entry.option.count += 1;
      } else {
        entry = {
          option: {
            key: cityKey,
            label: formatCityDisplayName(ev.region || ev.ort || cityKey, ev.regionLabel),
            countryCode: cc,
            count: 1,
          },
          eventScore: 0,
          courseOrgs: new Set<string>(),
          hasUnnamedCourse: false,
        };
        scopeCityMap.set(cityKey, entry);
      }

      if (ev.kategorie === 'kurs') {
        const org = (ev.veranstalter || '').trim().toLowerCase();
        if (org) entry.courseOrgs.add(org);
        else entry.hasUnnamedCourse = true;
      } else if (ev.wsdc) {
        entry.eventScore += 3;
      } else if (pro) {
        entry.eventScore += 2;
      } else {
        entry.eventScore += 1;
      }
    }
  }

  const globalClassCountries = [...classCountryCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([cc]) => cc);

  const labelLocale = locale === 'de' ? 'de' : 'en';
  const activeContinents: SugarPushHeroContinentOption[] = [...continentCounts.entries()]
    .map(([code, count]) => ({
      code,
      filterKey: `continent:${code}`,
      label: getContinentLabel(code, labelLocale),
      count,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, labelLocale));

  const cityScore = (entry: { eventScore: number; courseOrgs: Set<string>; hasUnnamedCourse: boolean }) =>
    entry.eventScore + Math.min(3, entry.courseOrgs.size + (entry.hasUnnamedCourse ? 1 : 0));

  const topCities = [...scopeCityMap.values()]
    .sort(
      (a, b) =>
        cityScore(b) - cityScore(a) ||
        b.option.count - a.option.count ||
        a.option.label.localeCompare(b.option.label, 'en'),
    )
    .slice(0, maxTopCities)
    .map((entry) => entry.option);

  return {
    totalActive,
    countriesCount: countrySet.size,
    globalWsdcCount,
    globalProCount,
    globalSocialCount,
    globalClassCount,
    globalClassCountries,
    activeContinents,
    scopeCountry,
    scopeTotalCount,
    scopeClassCount,
    scopeSocialCount,
    scopeWorkshopCount,
    scopeWsdcCount,
    scopeProCount,
    scopeCityCount: scopeCityMap.size,
    topCities,
  };
}

/**
 * Liefert deduplizierte Städte-Treffer für die Hero-Suchzeile.
 * Auf `/fr/`, `/pl/`, `/de/` werden Treffer im eigenen Land nach oben sortiert.
 */
export function searchSugarPushCities(
  events: readonly WcsEvent[],
  query: string,
  locale: PublicLocale,
  options?: { todayIso?: string; limit?: number },
): SugarPushHeroCityOption[] {
  const q = normalizeKey(query);
  if (!q) return [];
  const todayIso = options?.todayIso ?? new Date().toISOString().slice(0, 10);
  const limit = options?.limit ?? 8;
  const scopeCountry = getSugarPushScopeCountryForLocale(locale);

  const cityMap = new Map<string, SugarPushHeroCityOption>();
  for (const ev of events) {
    if (!isEventActive(ev, todayIso)) continue;
    const cityKey = normalizeKey(ev.region || ev.ort || '');
    if (!cityKey) continue;
    const cc = getNormalizedCountry(ev);
    const label = formatCityDisplayName(ev.region || ev.ort || cityKey, ev.regionLabel);
    const normalizedLabel = normalizeKey(label);
    if (!cityKey.includes(q) && !normalizedLabel.includes(q) && !cc.toLowerCase().includes(q)) {
      continue;
    }
    const existing = cityMap.get(cityKey);
    if (existing) {
      existing.count += 1;
    } else {
      cityMap.set(cityKey, { key: cityKey, label, countryCode: cc, count: 1 });
    }
  }

  return [...cityMap.values()]
    .sort((a, b) => {
      const aInScope = scopeCountry ? (a.countryCode === scopeCountry ? 1 : 0) : 0;
      const bInScope = scopeCountry ? (b.countryCode === scopeCountry ? 1 : 0) : 0;
      if (aInScope !== bInScope) return bInScope - aInScope;
      const aPrefix = a.key.startsWith(q) || normalizeKey(a.label).startsWith(q) ? 1 : 0;
      const bPrefix = b.key.startsWith(q) || normalizeKey(b.label).startsWith(q) ? 1 : 0;
      if (aPrefix !== bPrefix) return bPrefix - aPrefix;
      return b.count - a.count || a.label.localeCompare(b.label, 'en');
    })
    .slice(0, limit);
}
