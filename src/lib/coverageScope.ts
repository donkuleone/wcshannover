import type { WcsEvent } from './types.ts';
import { isProEvent } from './filter.ts';

export type CoverageRadarType = 'wsdc' | 'pro' | 'social' | 'course' | 'workshop' | 'other';
export type CrawlerRadar = 'wsdc' | 'pro' | 'social' | 'course';
export type CrawlerScheduleStatus = 'active' | 'seed-only' | 'paused';

export interface CrawlerSourceSpec {
  source: string;
  radar: CrawlerRadar;
  countries: readonly string[] | 'GLOBAL_NON_EU';
  expectedRunHours: number;
  rotationSlots: number;
  scheduleStatus: CrawlerScheduleStatus;
  promptFile: string;
}

export interface CountryCoverageStats {
  wsdc: number;
  pro: number;
  social: number;
  workshop: number;
  course?: number;
  other?: number;
}

export interface CountryMonitoringScope {
  wsdc: boolean;
  pro: boolean;
  social: boolean;
  course: boolean;
  workshop: boolean;
  other: boolean;
}

/**
 * Single Source of Truth für aktiv überwachte (gecrawlte) Länder & Quellen laut prompts/update_*.txt.
 *
 * WICHTIG (GEMINI.md Sync-Pflicht):
 * Bei jeder Änderung an Länderlisten, Intervallen oder Schedule-Status in prompts/update_*.txt
 * dieses Modul (CRAWLER_SOURCES) direkt im selben Commit mitaktualisieren.
 */
export const WSDC_MONITORED_GLOBAL = true;

export const EU_WSDC_COUNTRIES: readonly string[] = [
  'DE', 'AT', 'CH', 'NL', 'BE', 'LU',
  'FR', 'GB', 'IE', 'ES', 'PT',
  'SE', 'NO', 'FI', 'DK', 'IS',
  'PL', 'CZ', 'HU', 'SK', 'IT', 'SI', 'HR', 'EE', 'LV', 'LT', 'RO', 'BG', 'GR',
];

const EU_WSDC_COUNTRY_SET: ReadonlySet<string> = new Set(EU_WSDC_COUNTRIES);

export const CRAWLER_SOURCES: readonly CrawlerSourceSpec[] = [
  // --- WSDC (active) ---
  {
    source: 'wsdc_pro',
    radar: 'wsdc',
    countries: EU_WSDC_COUNTRIES,
    expectedRunHours: 24 * 8,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_wsdc_pro.txt',
  },
  {
    source: 'wsdc_global',
    radar: 'wsdc',
    countries: 'GLOBAL_NON_EU',
    expectedRunHours: 24 * 32,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_wsdc_global.txt',
  },

  // --- Pro (active) ---
  {
    source: 'wsdc_pro',
    radar: 'pro',
    countries: ['DE'],
    expectedRunHours: 24 * 8,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_wsdc_pro.txt',
  },
  {
    source: 'pro_dach_benelux',
    radar: 'pro',
    countries: ['AT', 'CH', 'NL', 'BE', 'LU'],
    expectedRunHours: 24 * 18,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_dach_benelux.txt',
  },
  {
    source: 'pro_eu_west',
    radar: 'pro',
    countries: ['FR', 'GB', 'IE', 'ES', 'PT'],
    expectedRunHours: 24 * 18,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_eu_west.txt',
  },
  {
    source: 'pro_eu_nord',
    radar: 'pro',
    countries: ['SE', 'NO', 'FI', 'DK', 'IS'],
    expectedRunHours: 24 * 18,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_eu_nord.txt',
  },
  {
    source: 'pro_eu_ost_sued',
    radar: 'pro',
    countries: ['PL', 'CZ', 'HU', 'SK', 'IT', 'SI', 'HR', 'EE', 'LV', 'LT', 'RO', 'BG', 'GR', 'BY', 'UA'],
    expectedRunHours: 24 * 18,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_eu_ost_sued.txt',
  },
  {
    source: 'pro_oceania',
    radar: 'pro',
    countries: ['AU', 'NZ'],
    expectedRunHours: 24 * 35,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_oceania.txt',
  },
  {
    source: 'pro_asia',
    radar: 'pro',
    countries: ['JP', 'KR', 'SG', 'TW', 'MY', 'TH', 'HK', 'ID', 'VN', 'PH'],
    expectedRunHours: 24 * 35,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_asia.txt',
  },
  {
    source: 'pro_na',
    radar: 'pro',
    countries: ['US', 'CA'],
    expectedRunHours: 24 * 35,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_na.txt',
  },
  {
    source: 'pro_latam_other',
    radar: 'pro',
    countries: ['BR', 'AR', 'MX', 'CL', 'CO', 'IL', 'TR', 'AE', 'ZA'],
    expectedRunHours: 24 * 35,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_pro_latam_other.txt',
  },

  // --- Social (active) ---
  {
    source: 'regional',
    radar: 'social',
    countries: ['DE'],
    expectedRunHours: 36,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_regional.txt',
  },
  {
    source: 'socials_nord_ost',
    radar: 'social',
    countries: ['DE'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_nord_ost.txt',
  },
  {
    source: 'socials_west',
    radar: 'social',
    countries: ['DE'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_west.txt',
  },
  {
    source: 'socials_sued',
    radar: 'social',
    countries: ['DE'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_sued.txt',
  },
  {
    source: 'socials_at_ch',
    radar: 'social',
    countries: ['AT', 'CH', 'LI'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_at_ch.txt',
  },
  {
    source: 'socials_nl',
    radar: 'social',
    countries: ['NL'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_nl.txt',
  },
  {
    source: 'socials_eu_west_fr_be',
    radar: 'social',
    countries: ['FR', 'BE', 'LU'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_eu_west_fr_be.txt',
  },
  {
    source: 'socials_eu_west_uk_es',
    radar: 'social',
    countries: ['GB', 'IE', 'ES', 'PT'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_eu_west_uk_es.txt',
  },
  {
    source: 'socials_eu_nord',
    radar: 'social',
    countries: ['SE', 'NO', 'DK', 'FI', 'IS', 'GL'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_eu_nord.txt',
  },
  {
    source: 'socials_eu_ost',
    radar: 'social',
    countries: ['PL', 'CZ', 'HU', 'SK', 'EE', 'LV', 'LT'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_eu_ost.txt',
  },
  {
    source: 'socials_eu_sued',
    radar: 'social',
    countries: ['IT', 'SI', 'HR', 'RO', 'BG', 'GR', 'RS', 'BA', 'ME', 'MK', 'AL', 'CY', 'MT'],
    expectedRunHours: 24 * 9,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_eu_sued.txt',
  },

  // --- Social (aktiv seit 29.12.2026) ---
  {
    source: 'socials_ca',
    radar: 'social',
    countries: ['CA'],
    expectedRunHours: 24 * 5,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_ca.txt',
  },
  {
    source: 'socials_au_nz',
    radar: 'social',
    countries: ['AU', 'NZ'],
    expectedRunHours: 24 * 5,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_au_nz.txt',
  },
  {
    source: 'socials_us_west',
    radar: 'social',
    countries: ['US'],
    expectedRunHours: 24 * 5,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_us_west.txt',
  },
  {
    source: 'socials_us_south',
    radar: 'social',
    countries: ['US'],
    expectedRunHours: 24 * 5,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_us_south.txt',
  },
  {
    source: 'socials_us_northeast',
    radar: 'social',
    countries: ['US'],
    expectedRunHours: 24 * 9,
    rotationSlots: 4,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_us_northeast.txt',
  },
  {
    source: 'socials_us_midwest',
    radar: 'social',
    countries: ['US'],
    expectedRunHours: 24 * 5,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_us_midwest.txt',
  },
  {
    source: 'socials_east_levant',
    radar: 'social',
    countries: ['UA', 'BY', 'MD', 'TR', 'IL'],
    expectedRunHours: 24 * 5,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_east_levant.txt',
  },
  {
    source: 'socials_asia_east_sea',
    radar: 'social',
    countries: ['JP', 'SG', 'KR', 'TW', 'HK', 'MY', 'TH', 'ID', 'VN', 'PH'],
    expectedRunHours: 24 * 5,
    rotationSlots: 6,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_socials_asia_east_sea.txt',
  },

  // --- Course (active) ---
  {
    source: 'regional',
    radar: 'course',
    countries: ['DE'],
    expectedRunHours: 36,
    rotationSlots: 1,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_regional.txt',
  },
  {
    source: 'courses_de',
    radar: 'course',
    countries: ['DE'],
    expectedRunHours: 24 * 9,
    rotationSlots: 3,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_de.txt',
  },

  // --- Course (aktiv seit 29.12.2026) ---
  {
    source: 'courses_at',
    radar: 'course',
    countries: ['AT', 'CH', 'LI'],
    expectedRunHours: 24 * 9,
    rotationSlots: 3,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_at.txt',
  },
  {
    source: 'courses_pl',
    radar: 'course',
    countries: ['PL'],
    expectedRunHours: 24 * 9,
    rotationSlots: 2,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_pl.txt',
  },
  {
    source: 'courses_fr',
    radar: 'course',
    countries: ['FR', 'CH', 'BE'],
    expectedRunHours: 24 * 9,
    rotationSlots: 3,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_fr.txt',
  },
  {
    source: 'courses_eu_nord',
    radar: 'course',
    countries: ['SE', 'NO', 'FI', 'DK', 'IS'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_eu_nord.txt',
  },
  {
    source: 'courses_benelux',
    radar: 'course',
    countries: ['NL', 'BE', 'LU'],
    expectedRunHours: 24 * 9,
    rotationSlots: 3,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_benelux.txt',
  },
  {
    source: 'courses_uk',
    radar: 'course',
    countries: ['GB', 'IE'],
    expectedRunHours: 24 * 9,
    rotationSlots: 6,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_uk.txt',
  },
  {
    source: 'courses_eu_ost',
    radar: 'course',
    countries: ['HU', 'CZ', 'SK', 'EE', 'LV', 'LT'],
    expectedRunHours: 24 * 9,
    rotationSlots: 4,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_eu_ost.txt',
  },
  {
    source: 'courses_eu_sued',
    radar: 'course',
    countries: ['IT', 'ES', 'PT', 'SI', 'HR', 'RO', 'BG', 'GR', 'RS', 'BA', 'ME', 'MK', 'AL', 'CY', 'MT'],
    expectedRunHours: 24 * 9,
    rotationSlots: 6,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_eu_sued.txt',
  },
  {
    source: 'courses_ca',
    radar: 'course',
    countries: ['CA'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_ca.txt',
  },
  {
    source: 'courses_au_nz',
    radar: 'course',
    countries: ['AU', 'NZ'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_au_nz.txt',
  },
  {
    source: 'courses_us_west',
    radar: 'course',
    countries: ['US'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_us_west.txt',
  },
  {
    source: 'courses_us_south',
    radar: 'course',
    countries: ['US'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_us_south.txt',
  },
  {
    source: 'courses_us_northeast',
    radar: 'course',
    countries: ['US'],
    expectedRunHours: 24 * 9,
    rotationSlots: 4,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_us_northeast.txt',
  },
  {
    source: 'courses_us_midwest',
    radar: 'course',
    countries: ['US'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_us_midwest.txt',
  },
  {
    source: 'courses_east_levant',
    radar: 'course',
    countries: ['UA', 'BY', 'MD', 'TR', 'IL'],
    expectedRunHours: 24 * 9,
    rotationSlots: 5,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_east_levant.txt',
  },
  {
    source: 'courses_asia_east_sea',
    radar: 'course',
    countries: ['JP', 'SG', 'KR', 'TW', 'HK', 'MY', 'TH', 'ID', 'VN', 'PH'],
    expectedRunHours: 24 * 9,
    rotationSlots: 6,
    scheduleStatus: 'active',
    promptFile: 'prompts/update_courses_asia_east_sea.txt',
  },
];

function collectCountriesForRadar(radar: CrawlerRadar): ReadonlySet<string> {
  const out = new Set<string>();
  for (const spec of CRAWLER_SOURCES) {
    if (spec.radar !== radar || !Array.isArray(spec.countries)) continue;
    for (const code of spec.countries) {
      out.add(code.trim().toUpperCase());
    }
  }
  return out;
}

export const PRO_MONITORED_COUNTRIES: ReadonlySet<string> = collectCountriesForRadar('pro');
export const SOCIAL_MONITORED_COUNTRIES: ReadonlySet<string> = collectCountriesForRadar('social');
export const COURSE_MONITORED_COUNTRIES: ReadonlySet<string> = collectCountriesForRadar('course');

export const ALL_MONITORED_COUNTRIES: ReadonlySet<string> = new Set([
  ...PRO_MONITORED_COUNTRIES,
  ...SOCIAL_MONITORED_COUNTRIES,
  ...COURSE_MONITORED_COUNTRIES,
]);

export function normalizeCoverageCountryCode(isoCode: string | undefined | null): string {
  const code = String(isoCode ?? '').trim().toUpperCase();
  if (!code) return '';
  if (code === 'UK') return 'GB';
  return code;
}

export function getCrawlerSourcesForCountry(
  isoCode: string,
  radar: CoverageRadarType | 'all',
  sources: readonly CrawlerSourceSpec[] = CRAWLER_SOURCES,
): CrawlerSourceSpec[] {
  const code = normalizeCoverageCountryCode(isoCode);
  if (!code) return [];

  if (radar === 'wsdc') {
    const targetSource = EU_WSDC_COUNTRY_SET.has(code) ? 'wsdc_pro' : 'wsdc_global';
    return sources.filter((spec) => spec.radar === 'wsdc' && spec.source === targetSource);
  }

  return sources.filter((spec) => {
    if (!Array.isArray(spec.countries) || !spec.countries.includes(code)) return false;
    if (radar === 'all') {
      return spec.radar === 'pro' || spec.radar === 'social' || spec.radar === 'course';
    }
    if (radar === 'workshop' || radar === 'other') {
      return spec.radar === 'social' || spec.radar === 'course';
    }
    return spec.radar === radar;
  });
}

export function getCountryMonitoringScope(isoCode: string): CountryMonitoringScope {
  const code = normalizeCoverageCountryCode(isoCode);
  const pro = PRO_MONITORED_COUNTRIES.has(code);
  const social = SOCIAL_MONITORED_COUNTRIES.has(code);
  const course = COURSE_MONITORED_COUNTRIES.has(code);
  return {
    wsdc: WSDC_MONITORED_GLOBAL,
    pro,
    social,
    course,
    workshop: social || course,
    other: social || course,
  };
}

export function isCountryMonitoredForRadar(
  isoCode: string,
  radar: CoverageRadarType | 'all',
): boolean {
  const scope = getCountryMonitoringScope(isoCode);
  if (radar === 'all') return scope.pro || scope.social || scope.course;
  return scope[radar];
}

export function computeCountryEventStats(
  events: readonly Pick<WcsEvent, 'countryCode' | 'wsdc' | 'pro' | 'kategorie'>[],
): Map<string, CountryCoverageStats> {
  const map = new Map<string, CountryCoverageStats>();
  for (const ev of events) {
    const code = normalizeCoverageCountryCode(ev.countryCode);
    if (!code) continue;
    let stats = map.get(code);
    if (!stats) {
      stats = { wsdc: 0, pro: 0, social: 0, workshop: 0, course: 0, other: 0 };
      map.set(code, stats);
    }
    if (ev.wsdc) {
      stats.wsdc += 1;
    } else if (isProEvent(ev as WcsEvent)) {
      stats.pro += 1;
    } else if (ev.kategorie === 'party') {
      stats.social += 1;
    } else if (ev.kategorie === 'kurs') {
      stats.course = (stats.course ?? 0) + 1;
    } else if (ev.kategorie === 'workshop' || ev.kategorie === 'festival') {
      stats.workshop += 1;
    } else {
      stats.other = (stats.other ?? 0) + 1;
    }
  }
  return map;
}

export function escapeTooltipHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCountryEventSummary(stats: CountryCoverageStats | undefined): string {
  if (!stats) return '';
  const parts: string[] = [];
  if (stats.wsdc > 0) parts.push(`${stats.wsdc} WSDC`);
  if (stats.pro > 0) parts.push(`${stats.pro} Pro`);
  if (stats.social > 0) parts.push(`${stats.social} Socials`);
  if (stats.workshop > 0) parts.push(`${stats.workshop} Workshops`);
  if ((stats.course ?? 0) > 0) parts.push(`${stats.course} Kurse`);
  if ((stats.other ?? 0) > 0) parts.push(`${stats.other} Sonst.`);
  return parts.join(' · ');
}
