/**
 * Statische Stadt- und Länder-Landingpages (SEO, Split-Indexing-konform).
 *
 * Zuständigkeit:
 * - hannover: Regionale Non-WSDC-Städte (<= 175 km), Aufnahme ab 5 Events, Behalten ab 3 (Hysterese), Top 25 (/events/<city>/ & /en/events/<city>/).
 *             Keine WSDC-Länderseiten.
 * - sugarpush: Überregionale Städte (> 175 km oder WSDC), Aufnahme ab 7 Events, Behalten ab 3 (Hysterese), Top 50 (/events/<city>/ EN & /de/events/<city>/ DE)
 *              sowie WSDC-Länderseiten, min. 4 WSDC-Events (/wsdc/<en-slug>/ EN & /de/wsdc/<de-slug>/ DE).
 *              Keine regionalen Hannover-Städte.
 */

import {
  buildInlineReadEngagementScript,
  buildUmamiScriptTag,
} from './analytics.ts';
import { ACTIVE_BRAND, CATEGORY_COLORS, LOGO_URL_CANDIDATES, type BrandConfig } from './config.ts';
import { CALENDAR_ICON_SVG, LOCATION_PIN_ICON_SVG, SPARKLE_ICON_SVG } from './brandIcons.ts';
import { formatEventDateDisplay } from './events.ts';
import { getCategoryLabel, isProEvent, isRegionalEvent } from './filter.ts';
import { formatCityDisplayName, resolveEventCountryCode } from './geo.ts';
import {
  SUGARPUSH_MULTILANG_ROUTE_SLUGS,
  getBcp47Locale,
  getCountryName,
  getLocalizedRoute,
  pickPublic,
  type PublicLocale,
} from './i18n.ts';
import {
  fitSeoTitle,
  getEventDetailPath,
  getEventDetailUrl,
  getShortBrandTitle,
  hasEventDetailPage,
} from './seo.ts';
import type { WcsEvent } from './types.ts';

export const HANNOVER_CITY_MIN_EVENTS = 5;
export const HANNOVER_CITY_KEEP_MIN_EVENTS = 3;
export const HANNOVER_CITY_MAX_PAGES = 25;
export const SUGARPUSH_CITY_MIN_EVENTS = 7;
export const SUGARPUSH_CITY_KEEP_MIN_EVENTS = 3;
export const SUGARPUSH_CITY_MAX_PAGES = 50;
export const SUGARPUSH_WSDC_COUNTRY_MIN_EVENTS = 4;

export interface CityLandingPage {
  kind: 'city';
  key: string;
  slug: string;
  cityName: string;
  countryCode: string;
  events: WcsEvent[];
}

export interface CountryLandingPage {
  kind: 'country';
  countryCode: string;
  enSlug: string;
  deSlug: string;
  frSlug: string;
  plSlug: string;
  nameEn: string;
  nameDe: string;
  nameFr: string;
  namePl: string;
  events: WcsEvent[];
}

const COUNTRY_SLUGS: Record<string, { en: string; de: string; fr?: string; pl?: string }> = {
  US: { en: 'usa', de: 'usa', fr: 'etats-unis', pl: 'usa' },
  DE: { en: 'germany', de: 'deutschland', fr: 'allemagne', pl: 'niemcy' },
  FR: { en: 'france', de: 'frankreich', fr: 'france', pl: 'francja' },
  CA: { en: 'canada', de: 'kanada', fr: 'canada', pl: 'kanada' },
  SE: { en: 'sweden', de: 'schweden', fr: 'suede', pl: 'szwecja' },
  GB: { en: 'uk', de: 'grossbritannien', fr: 'royaume-uni', pl: 'wielka-brytania' },
  UK: { en: 'uk', de: 'grossbritannien', fr: 'royaume-uni', pl: 'wielka-brytania' },
  PL: { en: 'poland', de: 'polen', fr: 'pologne', pl: 'polska' },
  HU: { en: 'hungary', de: 'ungarn', fr: 'hongrie', pl: 'wegry' },
  AU: { en: 'australia', de: 'australien', fr: 'australie', pl: 'australia' },
  AT: { en: 'austria', de: 'oesterreich', fr: 'autriche', pl: 'austria' },
  CH: { en: 'switzerland', de: 'schweiz', fr: 'suisse', pl: 'szwajcaria' },
  NL: { en: 'netherlands', de: 'niederlande', fr: 'pays-bas', pl: 'holandia' },
  BE: { en: 'belgium', de: 'belgien', fr: 'belgique', pl: 'belgia' },
  ES: { en: 'spain', de: 'spanien', fr: 'espagne', pl: 'hiszpania' },
  IT: { en: 'italy', de: 'italien', fr: 'italie', pl: 'wlochy' },
  NO: { en: 'norway', de: 'norwegen', fr: 'norvege', pl: 'norwegia' },
  DK: { en: 'denmark', de: 'daenemark', fr: 'danemark', pl: 'dania' },
  FI: { en: 'finland', de: 'finnland', fr: 'finlande', pl: 'finlandia' },
  PT: { en: 'portugal', de: 'portugal', fr: 'portugal', pl: 'portugalia' },
  CZ: { en: 'czechia', de: 'tschechien', fr: 'tchequie', pl: 'czechy' },
  IE: { en: 'ireland', de: 'irland', fr: 'irlande', pl: 'irlandia' },
};

const COUNTRY_NAMES_FR: Record<string, string> = {
  US: 'États-Unis',
  DE: 'Allemagne',
  FR: 'France',
  CA: 'Canada',
  SE: 'Suède',
  GB: 'Royaume-Uni',
  UK: 'Royaume-Uni',
  PL: 'Pologne',
  HU: 'Hongrie',
  AU: 'Australie',
  AT: 'Autriche',
  CH: 'Suisse',
  NL: 'Pays-Bas',
  BE: 'Belgique',
  ES: 'Espagne',
  IT: 'Italie',
  NO: 'Norvège',
  DK: 'Danemark',
  FI: 'Finlande',
  PT: 'Portugal',
  CZ: 'Tchéquie',
  IE: 'Irlande',
};

const COUNTRY_NAMES_PL: Record<string, string> = {
  US: 'Stany Zjednoczone',
  DE: 'Niemcy',
  FR: 'Francja',
  CA: 'Kanada',
  SE: 'Szwecja',
  GB: 'Wielka Brytania',
  UK: 'Wielka Brytania',
  PL: 'Polska',
  HU: 'Węgry',
  AU: 'Australia',
  AT: 'Austria',
  CH: 'Szwajcaria',
  NL: 'Holandia',
  BE: 'Belgia',
  ES: 'Hiszpania',
  IT: 'Włochy',
  NO: 'Norwegia',
  DK: 'Dania',
  FI: 'Finlandia',
  PT: 'Portugalia',
  CZ: 'Czechy',
  IE: 'Irlandia',
};

function getLocalizedCountryName(page: CountryLandingPage, locale: PublicLocale): string {
  return pickPublic(
    {
      de: page.nameDe,
      en: page.nameEn,
      fr: page.nameFr,
      pl: page.namePl,
    },
    locale,
  );
}

function getLandingRouteHref(
  routeKey: 'home' | 'events' | 'wsdc' | 'planer' | 'kalender' | 'karte',
  locale: PublicLocale,
  brand: BrandConfig,
): string {
  if (brand.id === 'sugarpush' && (locale === 'fr' || locale === 'pl')) {
    const ml = SUGARPUSH_MULTILANG_ROUTE_SLUGS[routeKey]?.[locale];
    if (ml) return ml;
  }
  return getLocalizedRoute(routeKey, locale === 'de' ? 'de' : 'en', brand.id);
}

function slugifyAscii(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/ł/g, 'l')
    .replace(/ø/g, 'o')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sortLandingEvents(events: readonly WcsEvent[]): WcsEvent[] {
  return [...events].sort((a, b) => {
    const aDated = /^\d{4}-\d{2}-\d{2}$/.test(a.datum || '');
    const bDated = /^\d{4}-\d{2}-\d{2}$/.test(b.datum || '');
    if (aDated && bDated) {
      const cmp = a.datum.localeCompare(b.datum);
      if (cmp !== 0) return cmp;
    } else if (aDated !== bDated) {
      return aDated ? -1 : 1;
    }
    return a.titel.localeCompare(b.titel, 'de');
  });
}

function normalizeWsdcCountryCode(ev: Pick<WcsEvent, 'countryCode' | 'region' | 'regionLabel' | 'ort'>): string {
  const cc = resolveEventCountryCode(ev).toUpperCase();
  if (cc === 'UK') return 'GB';
  return /^[A-Z]{2}$/.test(cc) && cc !== 'EU' ? cc : '';
}

export interface CityLandingRegistry {
  hannover: string[];
  sugarpush: string[];
}

export function selectCityLandingPages(
  events: readonly WcsEvent[],
  brand: BrandConfig = ACTIVE_BRAND,
  previouslyPublishedSlugs?: ReadonlySet<string>,
): CityLandingPage[] {
  const isSugarPush = brand.id === 'sugarpush';
  const minEvents = isSugarPush ? SUGARPUSH_CITY_MIN_EVENTS : HANNOVER_CITY_MIN_EVENTS;
  const keepMin = isSugarPush ? SUGARPUSH_CITY_KEEP_MIN_EVENTS : HANNOVER_CITY_KEEP_MIN_EVENTS;
  const maxPages = isSugarPush ? SUGARPUSH_CITY_MAX_PAGES : HANNOVER_CITY_MAX_PAGES;

  const buckets = new Map<string, { cityName: string; countryCode: string; events: WcsEvent[] }>();
  for (const ev of events) {
    if (!hasEventDetailPage(ev)) continue;
    const isReg = isRegionalEvent({ wsdc: ev.wsdc, distanceKm: ev.distanceKm ?? null });
    if (isSugarPush ? isReg : !isReg) continue;

    const key = String(ev.region || '').trim().toLowerCase();
    const slug = slugifyAscii(key);
    if (!slug || slug === 'online' || slug === 'europa' || slug === 'weltweit') continue;
    // Sicherheitsnetz gegen Kollision mit Event-Slugs
    if (/^\d{4}-/.test(slug) || slug.startsWith('kurs-') || slug.startsWith('laufend-')) continue;

    const cityName = formatCityDisplayName(ev.region, ev.regionLabel) || key;
    const cc = normalizeWsdcCountryCode(ev);
    const existing = buckets.get(slug);
    if (existing) {
      existing.events.push(ev);
      if (!existing.countryCode && cc) existing.countryCode = cc;
    } else {
      buckets.set(slug, { cityName, countryCode: cc, events: [ev] });
    }
  }

  // Hysterese: bereits veröffentlichte Städte bleiben erhalten, solange sie >= keepMin Events haben.
  const kept: Array<[string, { cityName: string; countryCode: string; events: WcsEvent[] }]> = [];
  const keptSlugs = new Set<string>();
  if (previouslyPublishedSlugs && previouslyPublishedSlugs.size > 0) {
    for (const [slug, bucket] of buckets.entries()) {
      if (previouslyPublishedSlugs.has(slug) && bucket.events.length >= keepMin) {
        kept.push([slug, bucket]);
        keptSlugs.add(slug);
      }
    }
  }

  const remainingSlots = Math.max(0, maxPages - kept.length);
  const newlyAdmitted =
    remainingSlots > 0
      ? [...buckets.entries()]
          .filter(([slug, b]) => !keptSlugs.has(slug) && b.events.length >= minEvents)
          .sort((a, b) => b[1].events.length - a[1].events.length || a[0].localeCompare(b[0]))
          .slice(0, remainingSlots)
      : [];

  const selected = [...kept, ...newlyAdmitted].sort(
    (a, b) => b[1].events.length - a[1].events.length || a[0].localeCompare(b[0]),
  );

  // Split-Indexing-konform: WSDC-Events zählen nicht gegen die regionale Schwelle,
  // erscheinen aber zusätzlich auf einer bereits ausgewählten Stadtseite (Link auf Detailseite).
  if (!isSugarPush && selected.length > 0) {
    const selectedBySlug = new Map(selected);
    for (const ev of events) {
      if (!ev.wsdc || !hasEventDetailPage(ev)) continue;
      const slug = slugifyAscii(String(ev.region || '').trim().toLowerCase());
      const bucket = slug ? selectedBySlug.get(slug) : undefined;
      if (bucket && !bucket.events.some((e) => e.id === ev.id)) {
        bucket.events.push(ev);
      }
    }
  }

  return selected.map(([slug, b]) => ({
    kind: 'city' as const,
    key: slug,
    slug,
    cityName: b.cityName,
    countryCode: b.countryCode,
    events: sortLandingEvents(b.events),
  }));
}

export function updateCityLandingRegistry(
  current: Partial<CityLandingRegistry> | null | undefined,
  events: readonly WcsEvent[],
  brands: { hannover: BrandConfig; sugarpush: BrandConfig },
): CityLandingRegistry {
  const prevHannover = new Set(Array.isArray(current?.hannover) ? current!.hannover : []);
  const prevSugarPush = new Set(Array.isArray(current?.sugarpush) ? current!.sugarpush : []);
  return {
    hannover: selectCityLandingPages(events, brands.hannover, prevHannover)
      .map((p) => p.slug)
      .sort(),
    sugarpush: selectCityLandingPages(events, brands.sugarpush, prevSugarPush)
      .map((p) => p.slug)
      .sort(),
  };
}

export function selectWsdcCountryLandingPages(
  events: readonly WcsEvent[],
  brand: BrandConfig = ACTIVE_BRAND,
): CountryLandingPage[] {
  if (brand.id !== 'sugarpush') return [];

  const buckets = new Map<string, WcsEvent[]>();
  for (const ev of events) {
    if (!ev.wsdc || !hasEventDetailPage(ev)) continue;
    const cc = normalizeWsdcCountryCode(ev);
    if (!cc) continue;
    const existing = buckets.get(cc);
    if (existing) {
      existing.push(ev);
    } else {
      buckets.set(cc, [ev]);
    }
  }

  return [...buckets.entries()]
    .filter(([, list]) => list.length >= SUGARPUSH_WSDC_COUNTRY_MIN_EVENTS)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([cc, list]) => {
      const nameEn = cc === 'GB' ? 'United Kingdom' : getCountryName(cc, 'en') || cc;
      const nameDe = cc === 'GB' ? 'Großbritannien' : getCountryName(cc, 'de') || cc;
      const nameFr = COUNTRY_NAMES_FR[cc] || nameEn;
      const namePl = COUNTRY_NAMES_PL[cc] || nameEn;
      const mapped = COUNTRY_SLUGS[cc];
      return {
        kind: 'country' as const,
        countryCode: cc,
        enSlug: mapped?.en || slugifyAscii(nameEn) || cc.toLowerCase(),
        deSlug: mapped?.de || slugifyAscii(nameDe) || cc.toLowerCase(),
        frSlug: mapped?.fr || slugifyAscii(nameFr) || mapped?.en || cc.toLowerCase(),
        plSlug: mapped?.pl || slugifyAscii(namePl) || mapped?.en || cc.toLowerCase(),
        nameEn,
        nameDe,
        nameFr,
        namePl,
        events: sortLandingEvents(list),
      };
    });
}

export function getCityLandingLocales(
  page: Pick<CityLandingPage, 'countryCode'>,
  brand: BrandConfig = ACTIVE_BRAND,
): PublicLocale[] {
  if (brand.id !== 'sugarpush') return ['de', 'en'];
  if (page.countryCode === 'FR') return ['de', 'en', 'fr'];
  if (page.countryCode === 'PL') return ['de', 'en', 'pl'];
  return ['de', 'en'];
}

export function getWsdcCountryLandingLocales(
  brand: BrandConfig = ACTIVE_BRAND,
): PublicLocale[] {
  return brand.id === 'sugarpush' ? ['de', 'en', 'fr', 'pl'] : [];
}

export function getCityLandingPath(
  slug: string,
  locale: PublicLocale,
  brand: BrandConfig = ACTIVE_BRAND,
): string {
  const clean = slugifyAscii(slug);
  if (brand.id === 'sugarpush') {
    if (locale === 'de') return `/de/events/${clean}/`;
    if (locale === 'fr') return `/fr/events/${clean}/`;
    if (locale === 'pl') return `/pl/events/${clean}/`;
    return `/events/${clean}/`;
  }
  return locale === 'en' ? `/en/events/${clean}/` : `/events/${clean}/`;
}

export function getWsdcCountryLandingPath(
  page: Pick<CountryLandingPage, 'enSlug' | 'deSlug' | 'frSlug' | 'plSlug'>,
  locale: PublicLocale,
  brand: BrandConfig = ACTIVE_BRAND,
): string {
  if (brand.id === 'sugarpush') {
    if (locale === 'de') return `/de/wsdc/${page.deSlug}/`;
    if (locale === 'fr') return `/fr/wsdc/${page.frSlug}/`;
    if (locale === 'pl') return `/pl/wsdc/${page.plSlug}/`;
    return `/wsdc/${page.enSlug}/`;
  }
  return locale === 'en' ? `/en/wsdc/${page.enSlug}/` : `/wsdc/${page.deSlug}/`;
}

export function findCityLandingForEvent(
  ev: Pick<WcsEvent, 'region'>,
  pages: readonly CityLandingPage[],
): CityLandingPage | null {
  const slug = slugifyAscii(String(ev.region || ''));
  if (!slug) return null;
  return pages.find((p) => p.slug === slug) ?? null;
}

export function findWsdcCountryLandingForEvent(
  ev: Pick<WcsEvent, 'wsdc' | 'countryCode' | 'region' | 'regionLabel' | 'ort'>,
  pages: readonly CountryLandingPage[],
): CountryLandingPage | null {
  if (!ev.wsdc) return null;
  const cc = normalizeWsdcCountryCode(ev);
  if (!cc) return null;
  return pages.find((p) => p.countryCode === cc) ?? null;
}

const LANDING_CSS = `
:root {
  --bg: #e2e8f3; --card: #f2f5fa; --card-soft: #e2e8f3; --border: #c8d3e4;
  --text: #161E31; --text-strong: #0F1524; --muted: #4c5c79;
  --pink: #E83E8C; --pink-hover: #d62877; --pink-text: #d12976;
  --pink-soft: rgba(232, 62, 140, 0.1); --hero-tint: rgba(232, 62, 140, 0.08);
  --wsdc: #7c3aed; --pro: #0d9488;
}
.dark {
  --bg: #0F1524; --card: #161E31; --card-soft: #0F1524; --border: #334155;
  --text: #e2e8f0; --text-strong: #ffffff; --muted: #94a3b8; --pink-text: #f472b6;
  --pink-soft: rgba(244, 114, 182, 0.14); --hero-tint: rgba(232, 62, 140, 0.12);
}
html[data-brand="sugarpush"] {
  --bg: #eff4f5; --card: #f7fafa; --card-soft: #eff4f5; --border: #c8dadf;
  --text: #132129; --text-strong: #0f1a20; --muted: #45626b;
  --pink: #0d9488; --pink-hover: #0f766e; --pink-text: #0f766e; --pro: #0d9488;
  --pink-soft: rgba(13, 148, 136, 0.11); --hero-tint: rgba(13, 148, 136, 0.09);
}
html[data-brand="sugarpush"].dark {
  --bg: #0f1a20; --card: #132129; --card-soft: #0f1a20; --border: #263b47;
  --text: #e2e8f0; --text-strong: #f7fafa; --muted: #94a3b8;
  --pink: #14b8a6; --pink-hover: #0d9488; --pink-text: #2dd4bf; --pro: #14b8a6;
  --pink-soft: rgba(20, 184, 166, 0.16); --hero-tint: rgba(20, 184, 166, 0.13);
}
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Inter', system-ui, sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; display: flex; flex-direction: column; }
a { color: inherit; text-decoration: none; }
.wrap { width: 100%; max-width: 1024px; margin: 0 auto; padding-left: 1rem; padding-right: 1rem; }
.site-header { background: var(--card); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 20; }
.header-inner { height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 1rem; }
.brand { display: flex; align-items: center; gap: 0.65rem; font-weight: 800; color: var(--text-strong); font-size: 0.95rem; }
.brand-logo { width: 38px; height: 38px; border-radius: 0.9rem; overflow: hidden; background: #fff; border: 1px solid var(--border); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.brand-logo img, .brand-logo svg { width: 100%; height: 100%; object-fit: cover; display: block; }
.lang-switcher { display: inline-flex; align-items: center; padding: 2px; border-radius: 0.75rem; font-size: 11px; font-weight: 800; line-height: 1; background: var(--card-soft); border: 1px solid var(--border); }
.lang-switcher-active { padding: 0.375rem 0.5rem; border-radius: 0.5rem; background: #0F1524; color: #ffffff; }
html.dark .lang-switcher-active { background: #ffffff; color: #0F1524; }
.lang-switch-link { padding: 0.375rem 0.5rem; border-radius: 0.5rem; color: var(--muted); transition: color 150ms ease; }
.lang-switch-link:hover { color: var(--pink); }
main { flex: 1; padding-top: 1.5rem; padding-bottom: 3rem; }
.breadcrumb { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; font-size: 0.78rem; font-weight: 600; color: var(--muted); margin: 0 0 1rem; }
.breadcrumb a:hover { color: var(--pink); }
.landing-hero { background: linear-gradient(135deg, var(--hero-tint) 0%, var(--card) 58%); border: 1px solid var(--border); border-top: 3px solid var(--pink); border-radius: 1.15rem; padding: 1.25rem 1.35rem; margin-bottom: 1.35rem; }
.hero-eyebrow { display: inline-flex; align-items: center; gap: 0.38rem; padding: 0.25rem 0.65rem; border-radius: 9999px; background: var(--pink-soft); color: var(--pink-text); font-size: 0.75rem; font-weight: 800; margin-bottom: 0.65rem; }
.hero-eyebrow svg { width: 14px; height: 14px; flex-shrink: 0; }
h1 { margin: 0 0 0.5rem; font-family: 'Plus Jakarta Sans', 'Inter', sans-serif; font-size: clamp(1.45rem, 3vw, 2.05rem); font-weight: 800; color: var(--text-strong); line-height: 1.18; }
.intro { margin: 0 0 0.9rem; font-size: 0.95rem; line-height: 1.55; color: var(--muted); max-width: 68ch; }
.hero-stats { display: flex; flex-wrap: wrap; gap: 0.45rem; margin: 0 0 1.1rem; }
.list-filters { display: flex; flex-wrap: wrap; gap: 0.45rem; margin: 0 0 0.9rem; }
.hero-stat { display: inline-flex; align-items: center; padding: 0.28rem 0.68rem; border-radius: 9999px; font-size: 0.75rem; font-weight: 700; color: var(--text-strong); background: var(--card-soft); border: 1px solid var(--border); font-family: inherit; }
.hero-stat-btn { cursor: pointer; transition: border-color 0.15s ease, background 0.15s ease, color 0.15s ease; }
.hero-stat-btn:hover { border-color: var(--pink); color: var(--pink-text); }
.hero-stat-btn[aria-pressed="true"] { background: var(--pink); border-color: var(--pink); color: #fff; }
.hero-stat-btn[aria-pressed="true"]:hover { background: var(--pink-hover); border-color: var(--pink-hover); color: #fff; }
.event-item[hidden] { display: none; }
.cta-row { display: flex; flex-wrap: wrap; gap: 0.55rem; margin: 0; }
.btn { display: inline-flex; align-items: center; gap: 0.42rem; padding: 0.55rem 0.95rem; border-radius: 0.75rem; font-size: 0.84rem; font-weight: 700; border: 1px solid var(--border); background: var(--card); color: var(--text-strong); cursor: pointer; font-family: inherit; transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease; }
.btn svg { width: 15px; height: 15px; flex-shrink: 0; }
.btn-primary { background: var(--pink); border-color: var(--pink); color: #fff; }
.btn-primary:hover { background: var(--pink-hover); border-color: var(--pink-hover); color: #fff; }
.btn:hover { border-color: var(--pink); color: var(--pink); }
.btn-primary:hover { color: #fff; }
.btn-copied { border-color: var(--pink); color: var(--pink-text); }
.cal-dropdown { position: relative; display: inline-flex; }
.cal-chevron { width: 14px; height: 14px; transition: transform 0.15s ease; }
.cal-dropdown button[aria-expanded="true"] .cal-chevron { transform: rotate(180deg); }
.cal-menu { position: absolute; left: 0; top: calc(100% + 0.4rem); z-index: 30; min-width: 220px; background: var(--card); border: 1px solid var(--border); border-radius: 0.85rem; padding: 0.35rem; box-shadow: 0 12px 28px rgba(15, 21, 36, 0.16); display: grid; gap: 0.15rem; }
.cal-menu[hidden] { display: none; }
.cal-menu-item { display: flex; align-items: center; gap: 0.5rem; width: 100%; text-align: left; border: 0; background: transparent; color: var(--text-strong); font-family: inherit; font-size: 0.83rem; font-weight: 600; padding: 0.55rem 0.7rem; border-radius: 0.6rem; cursor: pointer; transition: background 0.12s ease, color 0.12s ease; }
.cal-menu-item:hover { background: var(--pink-soft); color: var(--pink-text); }
.cal-menu-item svg { width: 15px; height: 15px; flex-shrink: 0; color: var(--pink-text); }
@media (max-width: 640px) {
  main { padding-top: 1.15rem; padding-bottom: 2.25rem; }
  .landing-hero { padding: 1rem 1.05rem; border-radius: 1rem; }
}
.event-list { display: grid; gap: 0.75rem; }
.event-item { display: block; background: var(--card); border: 1px solid var(--border); border-radius: 1rem; padding: 1rem 1.15rem; transition: border-color 0.15s ease; }
.event-item:hover { border-color: var(--pink); }
.event-item-wsdc { border-left: 4px solid var(--wsdc); }
.event-item-pro { border-left: 4px solid var(--pro); }
.event-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.45rem; margin-bottom: 0.25rem; }
.event-date { font-size: 0.8rem; font-weight: 700; color: var(--pink-text); }
.badge { font-size: 0.68rem; font-weight: 800; padding: 0.16rem 0.55rem; border-radius: 9999px; color: #fff; }
.event-title { margin: 0.15rem 0 0.25rem; font-size: 1rem; font-weight: 800; color: var(--text-strong); }
.event-meta { font-size: 0.82rem; color: var(--muted); }
.siblings { margin-top: 2.25rem; padding-top: 1.25rem; border-top: 1px solid var(--border); font-size: 0.82rem; color: var(--muted); }
.siblings-title { font-weight: 700; color: var(--text-strong); margin-bottom: 0.5rem; }
.sibling-links { display: flex; flex-wrap: wrap; gap: 0.4rem 0.85rem; }
.sibling-links a:hover { color: var(--pink); text-decoration: underline; }
footer { border-top: 1px solid var(--border); background: var(--card); padding: 1.15rem 0; font-size: 0.8rem; color: var(--muted); }
.footer-inner { display: flex; flex-wrap: wrap; gap: 0.9rem; align-items: center; justify-content: space-between; }
.footer-inner a:hover { color: var(--pink); }
`;

export function renderLandingPageHtml(
  page: CityLandingPage | CountryLandingPage,
  locale: PublicLocale,
  brand: BrandConfig,
  siblings: readonly (CityLandingPage | CountryLandingPage)[],
  availableLocales: readonly PublicLocale[] = ['de', 'en'],
  options?: { digestScriptUrl?: string; digestCssUrl?: string },
): string {
  const baseOrigin = brand.canonicalUrl.replace(/\/$/, '');
  const locales: readonly PublicLocale[] = availableLocales.includes(locale)
    ? availableLocales
    : [...availableLocales, locale];

  const getPath = (p: CityLandingPage | CountryLandingPage, loc: PublicLocale) =>
    p.kind === 'city'
      ? getCityLandingPath(p.slug, loc, brand)
      : getWsdcCountryLandingPath(p, loc, brand);

  const relPath = getPath(page, locale);
  const canonicalUrl = `${baseOrigin}${relPath}`;
  const xDefaultLocale: PublicLocale = brand.id === 'sugarpush' ? 'en' : 'de';
  const xDefaultUrl = `${baseOrigin}${getPath(page, xDefaultLocale)}`;

  const hreflangTags = [
    ...locales.map(
      (loc) => `  <link rel="alternate" hreflang="${loc}" href="${escapeHtml(`${baseOrigin}${getPath(page, loc)}`)}" />`,
    ),
    `  <link rel="alternate" hreflang="x-default" href="${escapeHtml(xDefaultUrl)}" />`,
  ].join('\n');

  const ogLocale = getBcp47Locale(locale).replace('-', '_');
  const ogAlternateTags = locales
    .filter((loc) => loc !== locale)
    .map((loc) => `  <meta property="og:locale:alternate" content="${getBcp47Locale(loc).replace('-', '_')}" />`)
    .join('\n');

  const isCountry = page.kind === 'country';
  const displayName = isCountry ? getLocalizedCountryName(page, locale) : page.cityName;
  const count = page.events.length;

  const shortBrand = getShortBrandTitle(brand);
  const suffix = ` | ${shortBrand}`;
  const title = isCountry
    ? pickPublic(
        {
          de: fitSeoTitle(
            [`WSDC-Events in ${displayName} – WCS Festivals${suffix}`, `WSDC-Events ${displayName}${suffix}`],
            `WSDC-Events ${displayName}`,
            suffix,
          ),
          en: fitSeoTitle(
            [`WSDC Events in ${displayName} – WCS Festivals${suffix}`, `WSDC Events ${displayName}${suffix}`],
            `WSDC Events ${displayName}`,
            suffix,
          ),
          fr: fitSeoTitle(
            [`Événements WSDC (${displayName}) – Festivals WCS${suffix}`, `Événements WSDC ${displayName}${suffix}`],
            `Événements WSDC ${displayName}`,
            suffix,
          ),
          pl: fitSeoTitle(
            [`Wydarzenia WSDC – ${displayName} – Festiwale WCS${suffix}`, `Wydarzenia WSDC ${displayName}${suffix}`],
            `Wydarzenia WSDC ${displayName}`,
            suffix,
          ),
        },
        locale,
      )
    : pickPublic(
        {
          de: fitSeoTitle(
            [
              `WCS Events ${displayName} – Partys, Kurse & Workshops${suffix}`,
              `WCS Events ${displayName} – Partys & Kurse${suffix}`,
              `WCS Events ${displayName}${suffix}`,
            ],
            `WCS Events ${displayName}`,
            suffix,
          ),
          en: fitSeoTitle(
            [
              `WCS Events ${displayName} – Socials & Workshops${suffix}`,
              `WCS Events ${displayName} – Socials & Classes${suffix}`,
              `WCS Events ${displayName}${suffix}`,
            ],
            `WCS Events ${displayName}`,
            suffix,
          ),
          fr: fitSeoTitle(
            [`Événements WCS ${displayName} – Soirées & Cours${suffix}`, `Événements WCS ${displayName}${suffix}`],
            `Événements WCS ${displayName}`,
            suffix,
          ),
          pl: fitSeoTitle(
            [`Wydarzenia WCS ${displayName} – Imprezy i Kursy${suffix}`, `Wydarzenia WCS ${displayName}${suffix}`],
            `Wydarzenia WCS ${displayName}`,
            suffix,
          ),
        },
        locale,
      );

  const h1 = isCountry
    ? pickPublic(
        {
          de: `WSDC-Events in ${displayName}`,
          en: `WSDC Events in ${displayName}`,
          fr: `Événements WSDC – ${displayName}`,
          pl: `Wydarzenia WSDC – ${displayName}`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `WCS Events ${displayName}`,
          en: `WCS Events in ${displayName}`,
          fr: `Événements WCS à ${displayName}`,
          pl: `Wydarzenia WCS – ${displayName}`,
        },
        locale,
      );

  const intro = isCountry
    ? pickPublic(
        {
          de: `${count} kommende WSDC-Registry-Festivals in ${displayName} kompakt mit Terminen, Städten und Direktlinks.`,
          en: `${count} upcoming WSDC Registry West Coast Swing festivals and conventions in ${displayName} with dates, cities, and direct links.`,
          fr: `${count} festivals et conventions WSDC Registry West Coast Swing à venir (${displayName}) avec dates, villes et liens directs.`,
          pl: `${count} nadchodzących festiwali WSDC Registry West Coast Swing (${displayName}) z datami, miastami i bezpośrednimi linkami.`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `${count} aktuelle West Coast Swing (WCS) Events in ${displayName} – Partys, Kurse, Workshops und Festivals kompakt mit Terminen und Direktlinks.`,
          en: `${count} active West Coast Swing (WCS) events in ${displayName} – socials, classes, workshops, and festivals with dates, venues, and direct links.`,
          fr: `${count} événements West Coast Swing (WCS) actifs à ${displayName} – soirées, cours, workshops et festivals avec dates, lieux et liens directs.`,
          pl: `${count} aktywnych wydarzeń West Coast Swing (WCS) w ${displayName} – imprezy, kursy, warsztaty i festiwale z datami, miejscami i linkami.`,
        },
        locale,
      );

  const homeHref = getLandingRouteHref('home', locale, brand);
  const hubRoute = isCountry ? 'wsdc' : 'events';
  const hubHref = getLandingRouteHref(hubRoute, locale, brand);
  const hubLabel = isCountry
    ? pickPublic(
        { de: 'WSDC-Übersicht', en: 'WSDC Overview', fr: 'Aperçu WSDC', pl: 'Przegląd WSDC' },
        locale,
      )
    : pickPublic({ de: 'Events', en: 'Events', fr: 'Événements', pl: 'Wydarzenia' }, locale);
  const filterQuery = isCountry
    ? `?reg=off&pro=off&wsdc=all&country=${encodeURIComponent(page.countryCode)}`
    : `?cats=all&reg=all&pro=all&wsdc=all&city=${encodeURIComponent(page.key)}`;
  const filterCtaHref = `${hubHref}${filterQuery}`;
  const timelineCtaHref = `${getLandingRouteHref('planer', locale, brand)}${filterQuery}`;
  const calendarCtaHref = `${getLandingRouteHref('kalender', locale, brand)}${filterQuery}`;
  const mapCtaHref = `${getLandingRouteHref('karte', locale, brand)}${filterQuery}`;
  const filterCtaLabel = isCountry
    ? pickPublic(
        {
          de: `${displayName} WSDC filtern →`,
          en: `Open ${displayName} WSDC list →`,
          fr: `Ouvrir la liste WSDC (${displayName}) →`,
          pl: `Otwórz listę WSDC (${displayName}) →`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `${page.cityName} filtern →`,
          en: `Open ${page.cityName} in list →`,
          fr: `Ouvrir ${page.cityName} dans la liste →`,
          pl: `Otwórz ${page.cityName} na liście →`,
        },
        locale,
      );
  const timelineAria = isCountry
    ? pickPublic(
        {
          de: `${displayName}-WSDC-Events in der Timeline öffnen`,
          en: `Open ${displayName} WSDC events in timeline`,
          fr: `Ouvrir les événements WSDC (${displayName}) dans la chronologie`,
          pl: `Otwórz wydarzenia WSDC (${displayName}) na osi czasu`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `${page.cityName} in der Timeline öffnen`,
          en: `Open ${page.cityName} events in timeline`,
          fr: `Ouvrir les événements de ${page.cityName} dans la chronologie`,
          pl: `Otwórz wydarzenia z ${page.cityName} na osi czasu`,
        },
        locale,
      );
  const calendarAria = isCountry
    ? pickPublic(
        {
          de: `${displayName}-WSDC-Events im Monatskalender öffnen`,
          en: `Open ${displayName} WSDC events in monthly calendar`,
          fr: `Ouvrir les événements WSDC (${displayName}) dans le calendrier`,
          pl: `Otwórz wydarzenia WSDC (${displayName}) w kalendarzu`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `${page.cityName} im Monatskalender öffnen`,
          en: `Open ${page.cityName} events in monthly calendar`,
          fr: `Ouvrir les événements de ${page.cityName} dans le calendrier`,
          pl: `Otwórz wydarzenia z ${page.cityName} w kalendarzu`,
        },
        locale,
      );
  const mapAria = isCountry
    ? pickPublic(
        {
          de: `${displayName}-WSDC-Events auf der Event-Karte öffnen`,
          en: `Open ${displayName} WSDC events on event map`,
          fr: `Ouvrir les événements WSDC (${displayName}) sur la carte`,
          pl: `Otwórz wydarzenia WSDC (${displayName}) na mapie`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `${page.cityName} auf der Event-Karte öffnen`,
          en: `Open ${page.cityName} events on event map`,
          fr: `Ouvrir les événements de ${page.cityName} sur la carte`,
          pl: `Otwórz wydarzenia z ${page.cityName} na mapie`,
        },
        locale,
      );

  const eventsHtml = page.events
    .map((ev) => {
      const detailPath = getEventDetailPath(ev, locale, brand) || hubHref;
      const isWsdc = Boolean(ev.wsdc);
      const isPro = isProEvent(ev);
      const itemClass = isWsdc
        ? 'event-item event-item-wsdc'
        : isPro
          ? 'event-item event-item-pro'
          : 'event-item';
      const badgeColor = isWsdc
        ? CATEGORY_COLORS.wsdc
        : isPro
          ? CATEGORY_COLORS.proWorkshop
          : CATEGORY_COLORS[ev.kategorie];
      const badgeText = isWsdc
        ? '★ WSDC'
        : isPro
          ? '★ Pro'
          : getCategoryLabel(ev.kategorie, locale);
      const filterCat = isWsdc ? 'wsdc' : isPro ? 'pro' : ev.kategorie;
      const meta = [ev.uhrzeit, ev.ort || ev.regionLabel, ev.veranstalter]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      return `      <a class="${itemClass}" data-filter-cat="${escapeHtml(filterCat)}" href="${escapeHtml(detailPath)}">
        <div class="event-top">
          <span class="event-date">${escapeHtml(formatEventDateDisplay(ev, locale))}</span>
          <span class="badge" style="background:${badgeColor}">${escapeHtml(badgeText)}</span>
        </div>
        <h2 class="event-title">${escapeHtml(ev.titel)}</h2>
        ${meta ? `<div class="event-meta">${meta}</div>` : ''}
      </a>`;
    })
    .join('\n');

  const getSiblingTargetLocale = (s: CityLandingPage | CountryLandingPage): PublicLocale => {
    if (brand.id !== 'sugarpush') return locale === 'de' ? 'de' : 'en';
    const siblingLocales =
      s.kind === 'country' ? getWsdcCountryLandingLocales(brand) : getCityLandingLocales(s, brand);
    return siblingLocales.includes(locale) ? locale : 'en';
  };

  const otherSiblings = siblings.filter((s) => getPath(s, locale) !== relPath);
  const siblingsHeading = isCountry
    ? pickPublic(
        {
          de: 'Weitere WSDC-Länder',
          en: 'More WSDC countries',
          fr: 'Autres pays WSDC',
          pl: 'Więcej krajów WSDC',
        },
        locale,
      )
    : pickPublic(
        { de: 'Weitere Städte', en: 'More cities', fr: 'Autres villes', pl: 'Więcej miast' },
        locale,
      );
  const siblingsHtml =
    otherSiblings.length > 0
      ? `<nav class="siblings" aria-label="${escapeHtml(siblingsHeading)}">
      <div class="siblings-title">${escapeHtml(siblingsHeading)}</div>
      <div class="sibling-links">
        ${otherSiblings
          .map((s) => {
            const targetLoc = getSiblingTargetLocale(s);
            const label =
              s.kind === 'country' ? getLocalizedCountryName(s, locale) : s.cityName;
            return `<a href="${escapeHtml(getPath(s, targetLoc))}">${escapeHtml(label)} (${s.events.length})</a>`;
          })
          .join('\n        ')}
      </div>
    </nav>`
      : '';

  const brandLogoHtml =
    brand.id === 'sugarpush'
      ? `<svg width="38" height="38" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#0F1A20"/><line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/><circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/><path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="60" cy="63" r="3.2" fill="#14B8A6"/></svg>`
      : `<img src="${escapeHtml(LOGO_URL_CANDIDATES[0])}" alt="Logo ${escapeHtml(brand.title)}" width="38" height="38" />`;

  const switchAriaLabels: Record<PublicLocale, string> = {
    de: 'Auf Deutsch wechseln',
    en: 'Switch to English',
    fr: 'Passer en français',
    pl: 'Przełącz na polski',
  };
  const langSwitcherHtml = locales
    .map((loc) =>
      loc === locale
        ? `<span aria-current="true" class="lang-switcher-active">${loc.toUpperCase()}</span>`
        : `<a href="${escapeHtml(getPath(page, loc))}" class="lang-switch-link" hreflang="${loc}" aria-label="${switchAriaLabels[loc]}">${loc.toUpperCase()}</a>`,
    )
    .join('');

  const homeLabel = pickPublic(
    { de: 'Startseite', en: 'Home', fr: 'Accueil', pl: 'Strona główna' },
    locale,
  );
  const timelineLabel = pickPublic(
    { de: 'Timeline', en: 'Timeline', fr: 'Chronologie', pl: 'Oś czasu' },
    locale,
  );
  const calendarLabel = pickPublic(
    { de: 'Monatskalender', en: 'Calendar', fr: 'Calendrier', pl: 'Kalendarz' },
    locale,
  );
  const mapLabel = pickPublic(
    { de: 'Event-Karte', en: 'Event Map', fr: 'Carte', pl: 'Mapa' },
    locale,
  );

  const jsonLd = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: h1,
          url: canonicalUrl,
          description: intro,
          inLanguage: getBcp47Locale(locale),
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: brand.title, item: `${baseOrigin}${homeHref}` },
            { '@type': 'ListItem', position: 2, name: hubLabel, item: `${baseOrigin}${hubHref}` },
            { '@type': 'ListItem', position: 3, name: displayName, item: canonicalUrl },
          ],
        },
        {
          '@type': 'ItemList',
          name: h1,
          itemListElement: page.events.slice(0, 30).map((ev, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: ev.titel,
            url: getEventDetailUrl(ev, locale, brand) || `${baseOrigin}${hubHref}`,
          })),
        },
      ],
    },
    null,
    2,
  );

  const umamiTag = brand.umamiWebsiteId
    ? buildUmamiScriptTag({
        websiteId: brand.umamiWebsiteId,
        domains: brand.umamiDomains,
      })
    : '';

  const wsdcCount = page.events.filter((ev) => Boolean(ev.wsdc)).length;
  const proCount = page.events.filter((ev) => !ev.wsdc && isProEvent(ev)).length;
  const partyCount = page.events.filter((ev) => !ev.wsdc && !isProEvent(ev) && ev.kategorie === 'party').length;
  const workshopCount = page.events.filter((ev) => !ev.wsdc && !isProEvent(ev) && ev.kategorie === 'workshop').length;
  const courseCount = page.events.filter((ev) => !ev.wsdc && !isProEvent(ev) && ev.kategorie === 'kurs').length;
  const festivalCount = page.events.filter((ev) => !ev.wsdc && !isProEvent(ev) && ev.kategorie === 'festival').length;
  const otherCount = page.events.filter((ev) => !ev.wsdc && !isProEvent(ev) && ev.kategorie === 'sonstiges').length;

  const heroIconSvg = isCountry ? SPARKLE_ICON_SVG : LOCATION_PIN_ICON_SVG;
  const heroEyebrowLabel = isCountry
    ? pickPublic(
        {
          de: `${count} WSDC-Events`,
          en: `${count} WSDC Events`,
          fr: `${count} événements WSDC`,
          pl: `${count} wydarzeń WSDC`,
        },
        locale,
      )
    : pickPublic(
        {
          de: `${count} Events`,
          en: `${count} Events`,
          fr: `${count} événements`,
          pl: `${count} wydarzeń`,
        },
        locale,
      );

  const cityFilterChips: Array<{ key: string; label: string }> = [];
  if (!isCountry) {
    if (wsdcCount > 0) cityFilterChips.push({ key: 'wsdc', label: `★ ${wsdcCount} WSDC` });
    if (proCount > 0) cityFilterChips.push({ key: 'pro', label: `★ ${proCount} Pro` });
    if (festivalCount > 0) {
      cityFilterChips.push({
        key: 'festival',
        label: `${festivalCount} ${pickPublic({ de: festivalCount === 1 ? 'Festival' : 'Festivals', en: festivalCount === 1 ? 'Festival' : 'Festivals', fr: festivalCount === 1 ? 'Festival' : 'Festivals', pl: 'Festiwale' }, locale)}`,
      });
    }
    if (partyCount > 0) {
      cityFilterChips.push({
        key: 'party',
        label: `${partyCount} ${pickPublic({ de: partyCount === 1 ? 'Party' : 'Partys', en: partyCount === 1 ? 'Social' : 'Socials', fr: partyCount === 1 ? 'Soirée' : 'Soirées', pl: 'Sociale' }, locale)}`,
      });
    }
    if (workshopCount > 0) {
      cityFilterChips.push({
        key: 'workshop',
        label: `${workshopCount} ${pickPublic({ de: workshopCount === 1 ? 'Workshop' : 'Workshops', en: workshopCount === 1 ? 'Workshop' : 'Workshops', fr: workshopCount === 1 ? 'Stage' : 'Stages', pl: 'Warsztaty' }, locale)}`,
      });
    }
    if (courseCount > 0) {
      cityFilterChips.push({
        key: 'kurs',
        label: `${courseCount} ${pickPublic({ de: courseCount === 1 ? 'Kurs' : 'Kurse', en: courseCount === 1 ? 'Class' : 'Classes', fr: courseCount === 1 ? 'Cours' : 'Cours', pl: 'Kursy' }, locale)}`,
      });
    }
    if (otherCount > 0) {
      cityFilterChips.push({
        key: 'sonstiges',
        label: `${otherCount} ${pickPublic({ de: 'Sonstiges', en: 'Other', fr: 'Autres', pl: 'Inne' }, locale)}`,
      });
    }
  }

  let heroStatsHtml = '';
  let listFiltersHtml = '';
  let filterScriptHtml = '';
  if (isCountry) {
    const cities = new Set(page.events.map((ev) => String(ev.region || '').trim().toLowerCase()).filter(Boolean));
    if (cities.size > 0) {
      const cityLabel = pickPublic(
        {
          de: `${cities.size} Städte`,
          en: `${cities.size} cities`,
          fr: `${cities.size} villes`,
          pl: `${cities.size} miast`,
        },
        locale,
      );
      heroStatsHtml = `      <div class="hero-stats"><span class="hero-stat">${escapeHtml(cityLabel)}</span></div>\n`;
    }
  } else if (cityFilterChips.length > 0) {
    const allLabel = pickPublic(
      {
        de: `Alle (${count})`,
        en: `All (${count})`,
        fr: `Tout (${count})`,
        pl: `Wszystkie (${count})`,
      },
      locale,
    );
    const chipGroupAria = pickPublic(
      {
        de: 'Events nach Kategorie filtern',
        en: 'Filter events by category',
        fr: 'Filtrer les événements par catégorie',
        pl: 'Filtruj wydarzenia według kategorii',
      },
      locale,
    );
    const chipsMarkup = [
      `<button type="button" class="hero-stat hero-stat-btn" data-filter-btn="all" aria-pressed="true">${escapeHtml(allLabel)}</button>`,
      ...cityFilterChips.map(
        (c) => `<button type="button" class="hero-stat hero-stat-btn" data-filter-btn="${escapeHtml(c.key)}" aria-pressed="false">${escapeHtml(c.label)}</button>`,
      ),
    ].join('');
    listFiltersHtml = `    <div class="list-filters" role="group" aria-label="${escapeHtml(chipGroupAria)}">${chipsMarkup}</div>\n`;
    filterScriptHtml = `\n  <script>(function(){var btns=document.querySelectorAll('[data-filter-btn]');var items=document.querySelectorAll('.event-list .event-item[data-filter-cat]');if(!btns.length||!items.length)return;btns.forEach(function(btn){btn.addEventListener('click',function(){var f=btn.getAttribute('data-filter-btn');btns.forEach(function(b){b.setAttribute('aria-pressed',b===btn?'true':'false');});items.forEach(function(el){el.hidden=f!=='all'&&el.getAttribute('data-filter-cat')!==f;});});});})();</script>`;
  }

  const whatsappLabel = pickPublic(
    {
      de: 'Für WhatsApp kopieren',
      en: 'Copy for WhatsApp',
      fr: 'Copier pour WhatsApp',
      pl: 'Kopiuj do WhatsApp',
    },
    locale,
  );
  const copiedLabel = pickPublic(
    {
      de: 'Kopiert!',
      en: 'Copied!',
      fr: 'Copié !',
      pl: 'Skopiowano!',
    },
    locale,
  );
  const shareIconSvg = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`;
  const digestScriptUrl = options?.digestScriptUrl || '';
  const digestCssUrl = options?.digestCssUrl || '';
  const digestCity = isCountry ? 'all' : page.key;
  const digestBtnHtml = `<button type="button" id="copy-whatsapp-btn" class="btn" data-share-title="${escapeHtml(h1)}" data-share-url="${escapeHtml(canonicalUrl)}" data-copied-label="${escapeHtml(copiedLabel)}" data-digest-city="${escapeHtml(digestCity)}" data-digest-area="${escapeHtml(displayName)}"${digestScriptUrl ? ` data-digest-script="${escapeHtml(digestScriptUrl)}"` : ''}${digestCssUrl ? ` data-digest-css="${escapeHtml(digestCssUrl)}"` : ''}>${shareIconSvg}<span>${escapeHtml(whatsappLabel)}</span></button>`;

  let ctaRowHtml = '';
  let shareScriptHtml = '';
  if (isCountry) {
    ctaRowHtml = `        <a class="btn btn-primary" href="${escapeHtml(filterCtaHref)}" rel="nofollow">${escapeHtml(filterCtaLabel)}</a>
        ${digestBtnHtml}
        <a class="btn" href="${escapeHtml(timelineCtaHref)}" rel="nofollow" aria-label="${escapeHtml(timelineAria)}">${escapeHtml(timelineLabel)}</a>
        <a class="btn" href="${escapeHtml(calendarCtaHref)}" rel="nofollow" aria-label="${escapeHtml(calendarAria)}">${escapeHtml(calendarLabel)}</a>
        <a class="btn" href="${escapeHtml(mapCtaHref)}" rel="nofollow" aria-label="${escapeHtml(mapAria)}">${escapeHtml(mapLabel)}</a>`;
  } else {
    const cityHost = baseOrigin.replace(/^https?:\/\//, '');
    const httpsIcsUrl = `${baseOrigin}/feeds/city-${page.slug}.ics`;
    const webcalUrl = `webcal://${cityHost}/feeds/city-${page.slug}.ics`;
    const googleCalUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;
    const subscribeLabel = pickPublic(
      {
        de: `${page.cityName}-Kalender abonnieren`,
        en: `Subscribe to ${page.cityName} calendar`,
        fr: `S'abonner au calendrier (${page.cityName})`,
        pl: `Subskrybuj kalendarz (${page.cityName})`,
      },
      locale,
    );
    const appleCalLabel = pickPublic(
      { de: 'Apple Kalender / Webcal', en: 'Apple Calendar / Webcal', fr: 'Calendrier Apple / Webcal', pl: 'Kalendarz Apple / Webcal' },
      locale,
    );
    const googleCalLabel = pickPublic(
      { de: 'Google Kalender', en: 'Google Calendar', fr: 'Google Agenda', pl: 'Kalendarz Google' },
      locale,
    );
    const copyIcsLabel = pickPublic(
      { de: 'ICS-Link kopieren', en: 'Copy ICS link', fr: 'Copier le lien ICS', pl: 'Kopiuj link ICS' },
      locale,
    );
    const exploreLabel = pickPublic(
      {
        de: 'Mehr Events entdecken →',
        en: 'Explore more events →',
        fr: 'Découvrir plus d’événements →',
        pl: 'Odkryj więcej wydarzeń →',
      },
      locale,
    );
    const chevronSvg = `<svg class="cal-chevron" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6"/></svg>`;
    ctaRowHtml = `        <div class="cal-dropdown">
          <button type="button" id="cal-subscribe-btn" class="btn btn-primary" aria-expanded="false" aria-controls="cal-subscribe-menu">${CALENDAR_ICON_SVG}<span>${escapeHtml(subscribeLabel)}</span>${chevronSvg}</button>
          <div id="cal-subscribe-menu" class="cal-menu" role="menu" hidden>
            <a class="cal-menu-item" role="menuitem" href="${escapeHtml(webcalUrl)}" rel="nofollow">${CALENDAR_ICON_SVG}<span>${escapeHtml(appleCalLabel)}</span></a>
            <a class="cal-menu-item" role="menuitem" href="${escapeHtml(googleCalUrl)}" target="_blank" rel="noopener nofollow">${CALENDAR_ICON_SVG}<span>${escapeHtml(googleCalLabel)}</span></a>
            <button type="button" id="copy-ics-btn" class="cal-menu-item" role="menuitem" data-ics-url="${escapeHtml(httpsIcsUrl)}" data-copied-label="${escapeHtml(copiedLabel)}">${shareIconSvg}<span>${escapeHtml(copyIcsLabel)}</span></button>
          </div>
        </div>
        ${digestBtnHtml}
        <a class="btn" href="${escapeHtml(homeHref)}">${escapeHtml(exploreLabel)}</a>`;
  }

  const digestDataJson = digestScriptUrl
    ? JSON.stringify(
        page.events.map((ev) => ({
          id: ev.id,
          datum: ev.datum,
          endDatum: ev.endDatum || '',
          uhrzeit: ev.uhrzeit || '',
          titel: ev.titel,
          kategorie: ev.kategorie,
          region: ev.region || '',
          regionLabel: ev.regionLabel || '',
          ort: ev.ort || '',
          veranstalter: ev.veranstalter || '',
          quelle: ev.quelle || '',
          wsdc: Boolean(ev.wsdc),
          pro: Boolean(ev.pro),
          countryCode: ev.countryCode || '',
          distanceKm: ev.distanceKm ?? null,
          status: ev.status || 'aktiv',
          highlight: ev.highlight || '',
        })),
      ).replace(/</g, '\\u003c')
    : '';
  const digestDataTag = digestDataJson
    ? `\n  <script type="application/json" id="landing-digest-data">${digestDataJson}</script>`
    : '';
  shareScriptHtml = `\n  <script>(function(){var copyText=function(text,onDone){if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(onDone).catch(function(){var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');onDone();}catch(e){}document.body.removeChild(ta);});}else{var ta=document.createElement('textarea');ta.value=text;ta.style.position='fixed';ta.style.opacity='0';document.body.appendChild(ta);ta.select();try{document.execCommand('copy');onDone();}catch(e){}document.body.removeChild(ta);}};var calBtn=document.getElementById('cal-subscribe-btn');var calMenu=document.getElementById('cal-subscribe-menu');if(calBtn&&calMenu){var closeMenu=function(){calMenu.hidden=true;calBtn.setAttribute('aria-expanded','false');};calBtn.addEventListener('click',function(e){e.stopPropagation();var open=calMenu.hidden;calMenu.hidden=!open;calBtn.setAttribute('aria-expanded',open?'true':'false');});document.addEventListener('click',function(e){if(!calMenu.hidden&&!calMenu.contains(e.target)&&e.target!==calBtn){closeMenu();}});document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!calMenu.hidden){closeMenu();calBtn.focus();}});}var icsBtn=document.getElementById('copy-ics-btn');if(icsBtn){var icsSpan=icsBtn.querySelector('span');var icsOrig=icsSpan?icsSpan.textContent:'';icsBtn.addEventListener('click',function(){var url=icsBtn.getAttribute('data-ics-url')||'';copyText(url,function(){if(icsSpan){icsSpan.textContent=icsBtn.getAttribute('data-copied-label')||'Copied!';}setTimeout(function(){if(icsSpan){icsSpan.textContent=icsOrig;}},2000);});});}var btn=document.getElementById('copy-whatsapp-btn');if(!btn)return;var loading=false;btn.addEventListener('click',function(){var active=document.querySelector('[data-filter-btn][aria-pressed="true"]');var activeKey=active?active.getAttribute('data-filter-btn'):'all';var activeLabel=active&&activeKey!=='all'?active.textContent.replace(/^\\s+|\\s+$/g,''):'';var scriptUrl=btn.getAttribute('data-digest-script');var cssUrl=btn.getAttribute('data-digest-css');if(scriptUrl){var openOpts={activeCat:activeKey||'all',city:btn.getAttribute('data-digest-city')||'all',areaLabel:btn.getAttribute('data-digest-area')||'',filterSummary:activeLabel||undefined};if(window.__wcsOpenLandingDigest){window.__wcsOpenLandingDigest(openOpts);return;}if(loading)return;loading=true;if(cssUrl&&!document.querySelector('link[data-digest-css]')){var lnk=document.createElement('link');lnk.rel='stylesheet';lnk.href=cssUrl;lnk.setAttribute('data-digest-css','1');document.head.appendChild(lnk);}var sc=document.createElement('script');sc.type='module';sc.src=scriptUrl;sc.onload=function(){loading=false;if(window.__wcsOpenLandingDigest){window.__wcsOpenLandingDigest(openOpts);}};sc.onerror=function(){loading=false;};document.head.appendChild(sc);return;}var labelEl=btn.querySelector('span');var orig=labelEl?labelEl.textContent:'';var title=btn.getAttribute('data-share-title')||'';var url=btn.getAttribute('data-share-url')||'';var activeText=activeLabel?(' · '+activeLabel):'';var lines=['*'+title+activeText+'*',''];var items=document.querySelectorAll('.event-list .event-item');var shown=0;items.forEach(function(el){if(el.hidden||shown>=12)return;var d=el.querySelector('.event-date');var t=el.querySelector('.event-title');if(!t)return;lines.push('• '+(d?d.textContent.trim()+': ':'')+t.textContent.trim());shown++;});if(items.length>shown){lines.push('…');}lines.push('',url);copyText(lines.join('\\n'),function(){if(labelEl){labelEl.textContent=btn.getAttribute('data-copied-label')||'Copied!';}btn.classList.add('btn-copied');setTimeout(function(){if(labelEl){labelEl.textContent=orig;}btn.classList.remove('btn-copied');},2200);});});})();</script>`;

  return `<!DOCTYPE html>
<html lang="${locale}" data-brand="${escapeHtml(brand.id)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(intro)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
${hreflangTags}
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${ogLocale}" />
${ogAlternateTags}
  <meta property="og:site_name" content="${escapeHtml(brand.title)}" />
  <meta property="og:title" content="${escapeHtml(h1)}" />
  <meta property="og:description" content="${escapeHtml(intro)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(brand.seo.defaultOgImage)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(h1)}" />
  <meta name="twitter:description" content="${escapeHtml(intro)}" />
  <meta name="twitter:image" content="${escapeHtml(brand.seo.defaultOgImage)}" />
  ${brand.id === 'hannover'
    ? `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`
    : `<link rel="icon" type="image/svg+xml" href="${escapeHtml(brand.seo.faviconSvgDataUri)}" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`}
  <script>(function(){try{var s=localStorage.getItem('wcs-theme');var d=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;if(s==='dark'||(!s&&d))document.documentElement.classList.add('dark');}catch(e){}})();</script>
  ${umamiTag}
  <script type="application/ld+json">
  ${jsonLd}
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet" />
  <style>${LANDING_CSS}</style>
</head>
<body>
  <header class="site-header">
    <div class="wrap header-inner">
      <a href="${escapeHtml(homeHref)}" class="brand">
        <span class="brand-logo">${brandLogoHtml}</span>
        <span>${escapeHtml(brand.headerTitle)}</span>
      </a>
      <div id="lang-switcher" class="lang-switcher" role="group" aria-label="${pickPublic({ de: 'Sprache wählen', en: 'Choose language', fr: 'Choisir la langue', pl: 'Wybierz język' }, locale)}">${langSwitcherHtml}</div>
    </div>
  </header>
  <main class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="${escapeHtml(homeHref)}">${escapeHtml(homeLabel)}</a>
      <span aria-hidden="true">›</span>
      <a href="${escapeHtml(hubHref)}">${escapeHtml(hubLabel)}</a>
      <span aria-hidden="true">›</span>
      <span>${escapeHtml(displayName)}</span>
    </nav>
    <section class="landing-hero">
      <div class="hero-eyebrow">${heroIconSvg}<span>${escapeHtml(heroEyebrowLabel)}</span></div>
      <h1>${escapeHtml(h1)}</h1>
      <p class="intro">${escapeHtml(intro)}</p>
${heroStatsHtml}      <div class="cta-row">
${ctaRowHtml}
      </div>
    </section>
${listFiltersHtml}    <section class="event-list">
${eventsHtml}
    </section>
    ${siblingsHtml}
  </main>
  <footer>
    <div class="wrap footer-inner">
      <span>${escapeHtml(brand.title)}</span>
      <span><a href="${escapeHtml(homeHref)}">${escapeHtml(homeLabel)}</a> · <a href="${escapeHtml(getLandingRouteHref('events', locale, brand))}">${escapeHtml(pickPublic({ de: 'Events', en: 'Events', fr: 'Événements', pl: 'Wydarzenia' }, locale))}</a> · <a href="${escapeHtml(getLandingRouteHref('wsdc', locale, brand))}">WSDC</a></span>
    </div>
  </footer>${digestDataTag}${filterScriptHtml}${shareScriptHtml}
  ${brand.umamiWebsiteId ? buildInlineReadEngagementScript('Landingpage') : ''}
</body>
</html>
`;
}
