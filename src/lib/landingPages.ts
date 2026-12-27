/**
 * Statische Stadt- und Länder-Landingpages (SEO, Split-Indexing-konform).
 *
 * Zuständigkeit:
 * - hannover: Regionale Non-WSDC-Städte (<= 175 km), min. 5 Events, Top 15 (/events/<city>/ & /en/events/<city>/).
 *             Keine WSDC-Länderseiten.
 * - sugarpush: Überregionale Städte (> 175 km oder WSDC), min. 7 Events, Top 10 (/events/<city>/ EN & /de/events/<city>/ DE)
 *              sowie WSDC-Länderseiten, min. 4 WSDC-Events (/wsdc/<en-slug>/ EN & /de/wsdc/<de-slug>/ DE).
 *              Keine regionalen Hannover-Städte.
 */

import {
  buildInlineReadEngagementScript,
  buildUmamiScriptTag,
} from './analytics.ts';
import { ACTIVE_BRAND, CATEGORY_COLORS, LOGO_URL_CANDIDATES, type BrandConfig } from './config.ts';
import { formatEventDateDisplay } from './events.ts';
import { isProEvent, isRegionalEvent } from './filter.ts';
import { formatCityDisplayName, resolveEventCountryCode } from './geo.ts';
import { getCountryName, getLocalizedRoute, type Locale } from './i18n.ts';
import { getEventDetailPath, getEventDetailUrl, hasEventDetailPage } from './seo.ts';
import type { WcsEvent } from './types.ts';

export const HANNOVER_CITY_MIN_EVENTS = 5;
export const HANNOVER_CITY_MAX_PAGES = 15;
export const SUGARPUSH_CITY_MIN_EVENTS = 7;
export const SUGARPUSH_CITY_MAX_PAGES = 10;
export const SUGARPUSH_WSDC_COUNTRY_MIN_EVENTS = 4;

export interface CityLandingPage {
  kind: 'city';
  key: string;
  slug: string;
  cityName: string;
  events: WcsEvent[];
}

export interface CountryLandingPage {
  kind: 'country';
  countryCode: string;
  enSlug: string;
  deSlug: string;
  nameEn: string;
  nameDe: string;
  events: WcsEvent[];
}

const COUNTRY_SLUGS: Record<string, { en: string; de: string }> = {
  US: { en: 'usa', de: 'usa' },
  DE: { en: 'germany', de: 'deutschland' },
  FR: { en: 'france', de: 'frankreich' },
  CA: { en: 'canada', de: 'kanada' },
  SE: { en: 'sweden', de: 'schweden' },
  GB: { en: 'uk', de: 'grossbritannien' },
  UK: { en: 'uk', de: 'grossbritannien' },
  PL: { en: 'poland', de: 'polen' },
  HU: { en: 'hungary', de: 'ungarn' },
  AU: { en: 'australia', de: 'australien' },
  AT: { en: 'austria', de: 'oesterreich' },
  CH: { en: 'switzerland', de: 'schweiz' },
  NL: { en: 'netherlands', de: 'niederlande' },
  BE: { en: 'belgium', de: 'belgien' },
  ES: { en: 'spain', de: 'spanien' },
  IT: { en: 'italy', de: 'italien' },
  NO: { en: 'norway', de: 'norwegen' },
  DK: { en: 'denmark', de: 'daenemark' },
  FI: { en: 'finland', de: 'finnland' },
  PT: { en: 'portugal', de: 'portugal' },
  CZ: { en: 'czechia', de: 'tschechien' },
  IE: { en: 'ireland', de: 'irland' },
};

function slugifyAscii(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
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

export function selectCityLandingPages(
  events: readonly WcsEvent[],
  brand: BrandConfig = ACTIVE_BRAND,
): CityLandingPage[] {
  const isSugarPush = brand.id === 'sugarpush';
  const minEvents = isSugarPush ? SUGARPUSH_CITY_MIN_EVENTS : HANNOVER_CITY_MIN_EVENTS;
  const maxPages = isSugarPush ? SUGARPUSH_CITY_MAX_PAGES : HANNOVER_CITY_MAX_PAGES;

  const buckets = new Map<string, { cityName: string; events: WcsEvent[] }>();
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
    const existing = buckets.get(slug);
    if (existing) {
      existing.events.push(ev);
    } else {
      buckets.set(slug, { cityName, events: [ev] });
    }
  }

  return [...buckets.entries()]
    .filter(([, b]) => b.events.length >= minEvents)
    .sort((a, b) => b[1].events.length - a[1].events.length || a[0].localeCompare(b[0]))
    .slice(0, maxPages)
    .map(([slug, b]) => ({
      kind: 'city' as const,
      key: slug,
      slug,
      cityName: b.cityName,
      events: sortLandingEvents(b.events),
    }));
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
      const mapped = COUNTRY_SLUGS[cc];
      return {
        kind: 'country' as const,
        countryCode: cc,
        enSlug: mapped?.en || slugifyAscii(nameEn) || cc.toLowerCase(),
        deSlug: mapped?.de || slugifyAscii(nameDe) || cc.toLowerCase(),
        nameEn,
        nameDe,
        events: sortLandingEvents(list),
      };
    });
}

export function getCityLandingPath(
  slug: string,
  locale: Locale,
  brand: BrandConfig = ACTIVE_BRAND,
): string {
  const clean = slugifyAscii(slug);
  if (brand.id === 'sugarpush') {
    return locale === 'de' ? `/de/events/${clean}/` : `/events/${clean}/`;
  }
  return locale === 'en' ? `/en/events/${clean}/` : `/events/${clean}/`;
}

export function getWsdcCountryLandingPath(
  page: Pick<CountryLandingPage, 'enSlug' | 'deSlug'>,
  locale: Locale,
  brand: BrandConfig = ACTIVE_BRAND,
): string {
  if (brand.id === 'sugarpush') {
    return locale === 'de' ? `/de/wsdc/${page.deSlug}/` : `/wsdc/${page.enSlug}/`;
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
  --wsdc: #7c3aed; --pro: #0d9488;
}
.dark {
  --bg: #0F1524; --card: #161E31; --card-soft: #0F1524; --border: #334155;
  --text: #e2e8f0; --text-strong: #ffffff; --muted: #94a3b8; --pink-text: #f472b6;
}
html[data-brand="sugarpush"] {
  --bg: #eff4f5; --card: #f7fafa; --card-soft: #eff4f5; --border: #c8dadf;
  --text: #132129; --text-strong: #0f1a20; --muted: #45626b;
  --pink: #0d9488; --pink-hover: #0f766e; --pink-text: #0f766e; --pro: #d97706;
}
html[data-brand="sugarpush"].dark {
  --bg: #0f1a20; --card: #132129; --card-soft: #0f1a20; --border: #263b47;
  --text: #e2e8f0; --text-strong: #f7fafa; --muted: #94a3b8;
  --pink: #14b8a6; --pink-hover: #0d9488; --pink-text: #2dd4bf; --pro: #f59e0b;
}
* { box-sizing: border-box; }
body { margin: 0; font-family: 'Inter', system-ui, sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; display: flex; flex-direction: column; }
a { color: inherit; text-decoration: none; }
.wrap { width: 100%; max-width: 1024px; margin: 0 auto; padding: 0 1rem; }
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
main { flex: 1; padding: 1.5rem 0 3rem; }
.breadcrumb { display: flex; flex-wrap: wrap; gap: 0.4rem; font-size: 0.78rem; font-weight: 600; color: var(--muted); margin-bottom: 1rem; }
.breadcrumb a:hover { color: var(--pink); }
h1 { margin: 0 0 0.5rem; font-family: 'Plus Jakarta Sans', 'Inter', sans-serif; font-size: clamp(1.45rem, 3vw, 2.05rem); font-weight: 800; color: var(--text-strong); }
.intro { margin: 0 0 1.25rem; font-size: 0.96rem; line-height: 1.55; color: var(--muted); max-width: 68ch; }
.cta-row { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-bottom: 1.5rem; }
.btn { display: inline-flex; align-items: center; padding: 0.55rem 0.95rem; border-radius: 0.75rem; font-size: 0.84rem; font-weight: 700; border: 1px solid var(--border); background: var(--card); color: var(--text-strong); }
.btn-primary { background: var(--pink); border-color: var(--pink); color: #fff; }
.btn-primary:hover { background: var(--pink-hover); }
.btn:hover { border-color: var(--pink); color: var(--pink); }
.btn-primary:hover { color: #fff; }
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
  locale: Locale,
  brand: BrandConfig,
  siblings: readonly (CityLandingPage | CountryLandingPage)[],
): string {
  const isEn = locale === 'en';
  const altLocale: Locale = isEn ? 'de' : 'en';
  const baseOrigin = brand.canonicalUrl.replace(/\/$/, '');

  const getPath = (p: CityLandingPage | CountryLandingPage, loc: Locale) =>
    p.kind === 'city'
      ? getCityLandingPath(p.slug, loc, brand)
      : getWsdcCountryLandingPath(p, loc, brand);

  const relPath = getPath(page, locale);
  const altPath = getPath(page, altLocale);
  const deUrl = `${baseOrigin}${getPath(page, 'de')}`;
  const enUrl = `${baseOrigin}${getPath(page, 'en')}`;
  const canonicalUrl = isEn ? enUrl : deUrl;
  const xDefaultUrl = brand.id === 'sugarpush' ? enUrl : deUrl;

  const isCountry = page.kind === 'country';
  const displayName = isCountry ? (isEn ? page.nameEn : page.nameDe) : page.cityName;
  const count = page.events.length;

  const title = isCountry
    ? isEn
      ? `WSDC Events in ${displayName} – West Coast Swing Festivals | ${brand.title}`
      : `WSDC-Events in ${displayName} – West Coast Swing Festivals | ${brand.title}`
    : isEn
      ? `WCS Events ${displayName} – West Coast Swing Socials, Classes & Workshops | ${brand.title}`
      : `WCS Events ${displayName} – West Coast Swing Partys, Kurse & Workshops | ${brand.title}`;

  const h1 = isCountry
    ? isEn
      ? `WSDC Events in ${displayName}`
      : `WSDC-Events in ${displayName}`
    : isEn
      ? `WCS Events in ${displayName}`
      : `WCS Events ${displayName}`;

  const intro = isCountry
    ? isEn
      ? `${count} upcoming WSDC Registry West Coast Swing festivals and conventions in ${displayName} with dates, cities, and direct links.`
      : `${count} kommende WSDC-Registry-Festivals in ${displayName} kompakt mit Terminen, Städten und Direktlinks.`
    : isEn
      ? `${count} active West Coast Swing (WCS) events in ${displayName} – socials, classes, workshops, and festivals with dates, venues, and direct links.`
      : `${count} aktuelle West Coast Swing (WCS) Events in ${displayName} – Partys, Kurse, Workshops und Festivals kompakt mit Terminen und Direktlinks.`;

  const homeHref = getLocalizedRoute('home', locale, brand.id);
  const hubRoute = isCountry ? 'wsdc' : 'events';
  const hubHref = getLocalizedRoute(hubRoute, locale, brand.id);
  const hubLabel = isCountry ? (isEn ? 'WSDC Overview' : 'WSDC-Übersicht') : 'Events';
  const filterQuery = isCountry
    ? `?reg=off&pro=off&wsdc=all&country=${encodeURIComponent(page.countryCode)}`
    : `?cats=all&reg=all&pro=de&wsdc=all&city=${encodeURIComponent(page.key)}`;
  const filterCtaHref = `${hubHref}${filterQuery}`;
  const timelineCtaHref = `${getLocalizedRoute('planer', locale, brand.id)}${filterQuery}`;
  const calendarCtaHref = `${getLocalizedRoute('kalender', locale, brand.id)}${filterQuery}`;
  const mapCtaHref = `${getLocalizedRoute('karte', locale, brand.id)}${filterQuery}`;
  const filterCtaLabel = isCountry
    ? isEn
      ? `Open ${displayName} WSDC list →`
      : `${displayName} WSDC filtern →`
    : isEn
      ? `Open ${page.cityName} in list →`
      : `${page.cityName} filtern →`;
  const timelineAria = isCountry
    ? isEn
      ? `Open ${displayName} WSDC events in timeline`
      : `${displayName}-WSDC-Events in der Timeline öffnen`
    : isEn
      ? `Open ${page.cityName} events in timeline`
      : `${page.cityName} in der Timeline öffnen`;
  const calendarAria = isCountry
    ? isEn
      ? `Open ${displayName} WSDC events in monthly calendar`
      : `${displayName}-WSDC-Events im Monatskalender öffnen`
    : isEn
      ? `Open ${page.cityName} events in monthly calendar`
      : `${page.cityName} im Monatskalender öffnen`;
  const mapAria = isCountry
    ? isEn
      ? `Open ${displayName} WSDC events on event map`
      : `${displayName}-WSDC-Events auf der Event-Karte öffnen`
    : isEn
      ? `Open ${page.cityName} events on event map`
      : `${page.cityName} auf der Event-Karte öffnen`;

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
        ? isEn
          ? '★ WSDC'
          : '★ WSDC'
        : isPro
          ? '★ Pro'
          : ev.kategorie;
      const meta = [ev.uhrzeit, ev.ort || ev.regionLabel, ev.veranstalter]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      return `      <a class="${itemClass}" href="${escapeHtml(detailPath)}">
        <div class="event-top">
          <span class="event-date">${escapeHtml(formatEventDateDisplay(ev, locale))}</span>
          <span class="badge" style="background:${badgeColor}">${escapeHtml(badgeText)}</span>
        </div>
        <h2 class="event-title">${escapeHtml(ev.titel)}</h2>
        ${meta ? `<div class="event-meta">${meta}</div>` : ''}
      </a>`;
    })
    .join('\n');

  const otherSiblings = siblings.filter((s) => getPath(s, locale) !== relPath);
  const siblingsHtml =
    otherSiblings.length > 0
      ? `<nav class="siblings" aria-label="${isCountry ? (isEn ? 'More WSDC countries' : 'Weitere WSDC-Länder') : isEn ? 'More cities' : 'Weitere Städte'}">
      <div class="siblings-title">${isCountry ? (isEn ? 'More WSDC countries' : 'Weitere WSDC-Länder') : isEn ? 'More cities' : 'Weitere Städte'}</div>
      <div class="sibling-links">
        ${otherSiblings
          .map((s) => {
            const label =
              s.kind === 'country' ? (isEn ? s.nameEn : s.nameDe) : s.cityName;
            return `<a href="${escapeHtml(getPath(s, locale))}">${escapeHtml(label)} (${s.events.length})</a>`;
          })
          .join('\n        ')}
      </div>
    </nav>`
      : '';

  const brandLogoHtml =
    brand.id === 'sugarpush'
      ? `<svg width="38" height="38" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#0F1A20"/><line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/><circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/><path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="60" cy="63" r="3.2" fill="#14B8A6"/></svg>`
      : `<img src="${escapeHtml(LOGO_URL_CANDIDATES[0])}" alt="Logo ${escapeHtml(brand.title)}" width="38" height="38" />`;

  const jsonLd = JSON.stringify(
    {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'CollectionPage',
          name: h1,
          url: canonicalUrl,
          description: intro,
          inLanguage: isEn ? 'en-GB' : 'de-DE',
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

  return `<!DOCTYPE html>
<html lang="${locale}" data-brand="${escapeHtml(brand.id)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(intro)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="alternate" hreflang="de" href="${escapeHtml(deUrl)}" />
  <link rel="alternate" hreflang="en" href="${escapeHtml(enUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${escapeHtml(xDefaultUrl)}" />
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${isEn ? 'en_GB' : 'de_DE'}" />
  <meta property="og:locale:alternate" content="${isEn ? 'de_DE' : 'en_GB'}" />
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
      <div id="lang-switcher" class="lang-switcher" role="group" aria-label="${isEn ? 'Choose language' : 'Sprache wählen'}">${
        isEn
          ? `<a href="${escapeHtml(altPath)}" class="lang-switch-link" hreflang="de" aria-label="Auf Deutsch wechseln">DE</a><span aria-current="true" class="lang-switcher-active">EN</span>`
          : `<span aria-current="true" class="lang-switcher-active">DE</span><a href="${escapeHtml(altPath)}" class="lang-switch-link" hreflang="en" aria-label="Switch to English">EN</a>`
      }</div>
    </div>
  </header>
  <main class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="${escapeHtml(homeHref)}">${isEn ? 'Home' : 'Startseite'}</a>
      <span aria-hidden="true">›</span>
      <a href="${escapeHtml(hubHref)}">${escapeHtml(hubLabel)}</a>
      <span aria-hidden="true">›</span>
      <span>${escapeHtml(displayName)}</span>
    </nav>
    <h1>${escapeHtml(h1)}</h1>
    <p class="intro">${escapeHtml(intro)}</p>
    <div class="cta-row">
      <a class="btn btn-primary" href="${escapeHtml(filterCtaHref)}" rel="nofollow">${escapeHtml(filterCtaLabel)}</a>
      <a class="btn" href="${escapeHtml(timelineCtaHref)}" rel="nofollow" aria-label="${escapeHtml(timelineAria)}">Timeline</a>
      <a class="btn" href="${escapeHtml(calendarCtaHref)}" rel="nofollow" aria-label="${escapeHtml(calendarAria)}">${isEn ? 'Calendar' : 'Monatskalender'}</a>
      <a class="btn" href="${escapeHtml(mapCtaHref)}" rel="nofollow" aria-label="${escapeHtml(mapAria)}">${isEn ? 'Event Map' : 'Event-Karte'}</a>
    </div>
    <section class="event-list">
${eventsHtml}
    </section>
    ${siblingsHtml}
  </main>
  <footer>
    <div class="wrap footer-inner">
      <span>${escapeHtml(brand.title)}</span>
      <span><a href="${escapeHtml(homeHref)}">${isEn ? 'Home' : 'Startseite'}</a> · <a href="${escapeHtml(getLocalizedRoute('events', locale, brand.id))}">Events</a> · <a href="${escapeHtml(getLocalizedRoute('wsdc', locale, brand.id))}">WSDC</a></span>
    </div>
  </footer>
  ${brand.umamiWebsiteId ? buildInlineReadEngagementScript('Landingpage') : ''}
</body>
</html>
`;
}
