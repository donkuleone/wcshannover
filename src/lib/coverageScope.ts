import type { WcsEvent } from './types.ts';
import { isProEvent } from './filter.ts';

export type CoverageRadarType = 'wsdc' | 'pro' | 'social';

export interface CountryCoverageStats {
  wsdc: number;
  pro: number;
  social: number;
  workshop: number;
  course?: number;
}

export interface CountryMonitoringScope {
  wsdc: boolean;
  pro: boolean;
  social: boolean;
}

/**
 * Single Source of Truth für aktiv überwachte (gecrawlte) Länder laut prompts/update_*.txt.
 *
 * WICHTIG (GEMINI.md Sync-Pflicht):
 * Bei jeder Änderung an Länderlisten in prompts/update_pro_*.txt oder prompts/update_socials_*.txt
 * diese Sets direkt im selben Commit mitaktualisieren.
 */
export const WSDC_MONITORED_GLOBAL = true;

export const PRO_MONITORED_COUNTRIES: ReadonlySet<string> = new Set([
  // DE (prompts/update_wsdc_pro.txt)
  'DE',
  // EU Rotation (prompts/update_pro_eu_rotation.txt)
  'AT', 'CH', 'NL', 'BE', 'LU',
  'FR', 'GB', 'IE', 'ES', 'PT',
  'SE', 'NO', 'FI', 'DK', 'IS',
  'PL', 'CZ', 'HU', 'SK', 'IT', 'SI', 'HR', 'EE', 'LV', 'LT', 'RO', 'BG', 'GR', 'BY', 'UA',
  // Global Rotation (prompts/update_pro_global_rotation.txt)
  'AU', 'NZ',
  'JP', 'KR', 'SG', 'TW', 'MY', 'TH', 'HK', 'ID', 'VN', 'PH',
  'US', 'CA',
  'BR', 'AR', 'MX', 'CL', 'CO', 'IL', 'TR', 'AE', 'ZA',
]);

export const SOCIAL_MONITORED_COUNTRIES: ReadonlySet<string> = new Set([
  // DE (prompts/update_regional.txt + prompts/update_socials_{nord_ost,west,sued}.txt)
  'DE',
  // AT / CH / LI (prompts/update_socials_at_ch.txt)
  'AT', 'CH', 'LI',
  // NL (prompts/update_socials_nl.txt)
  'NL',
  // EU-West-FR-BE (prompts/update_socials_eu_west_fr_be.txt)
  'FR', 'BE', 'LU',
  // EU-West-UK-ES (prompts/update_socials_eu_west_uk_es.txt)
  'GB', 'IE', 'ES', 'PT',
  // EU-Nord (prompts/update_socials_eu_nord.txt, inkl. GL Watch)
  'SE', 'NO', 'DK', 'FI', 'IS', 'GL',
  // EU-Ost (prompts/update_socials_eu_ost.txt)
  'PL', 'CZ', 'HU', 'SK', 'EE', 'LV', 'LT',
  // EU-Sued (prompts/update_socials_eu_sued.txt)
  'IT', 'SI', 'HR', 'RO', 'BG', 'GR',
  // Kanada-Pilot (prompts/update_socials_ca.txt)
  'CA',
  // Australien & Neuseeland Pilot (prompts/update_socials_au_nz.txt)
  'AU', 'NZ',
  // USA Socials (prompts/update_socials_us_{west,south,northeast,midwest}.txt)
  'US',
  // Osteuropa-Ost / Türkei / Israel (prompts/update_socials_east_levant.txt)
  'UA', 'BY', 'MD', 'TR', 'IL',
  // Ost- & Südostasien (prompts/update_socials_asia_east_sea.txt, inkl. HK Watch)
  'JP', 'SG', 'KR', 'TW', 'HK', 'MY',
]);

export function getCountryMonitoringScope(isoCode: string): CountryMonitoringScope {
  const code = isoCode.trim().toUpperCase();
  return {
    wsdc: WSDC_MONITORED_GLOBAL,
    pro: PRO_MONITORED_COUNTRIES.has(code),
    social: SOCIAL_MONITORED_COUNTRIES.has(code),
  };
}

export function isCountryMonitoredForRadar(
  isoCode: string,
  radar: CoverageRadarType | 'all',
): boolean {
  const scope = getCountryMonitoringScope(isoCode);
  if (radar === 'all') return scope.pro || scope.social;
  return scope[radar];
}

export function computeCountryEventStats(
  events: readonly Pick<WcsEvent, 'countryCode' | 'wsdc' | 'pro' | 'kategorie'>[],
): Map<string, CountryCoverageStats> {
  const map = new Map<string, CountryCoverageStats>();
  for (const ev of events) {
    const code = ev.countryCode?.trim().toUpperCase();
    if (!code) continue;
    let stats = map.get(code);
    if (!stats) {
      stats = { wsdc: 0, pro: 0, social: 0, workshop: 0, course: 0 };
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
  return parts.join(' · ');
}
