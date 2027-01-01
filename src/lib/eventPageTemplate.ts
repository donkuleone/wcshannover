import {
  BANKNOTE_ICON_SVG,
  CALENDAR_ICON_SVG,
  HANDSHAKE_ICON_SVG,
  LOCATION_PIN_ICON_SVG,
  PARTNER_ICON_SVG,
  PARTY_ICON_SVG,
  PIN_ICON_SVG,
  TICKET_ICON_SVG,
  USERS_ICON_SVG,
} from './brandIcons.ts';
import {
  buildInlineReadEngagementScript,
  buildUmamiScriptTag,
} from './analytics.ts';
import {
  BOARD_INLINE_CSS,
  getBoardInlineScript,
  renderBoardSectionHtml,
} from './boardEmbed.ts';
import {
  buildGoogleCalendarUrl,
  buildGoogleMapsDirectionsUrl,
  buildGoogleMapsPlaceUrl,
  buildEventIcsContent,
} from './calendar.ts';
import { SUGARPUSH_BRAND_CONFIG } from '../brands/index.ts';
import {
  getEventScoringLink,
  getResultsBlockCopy,
  isEventPast,
  resolveScoringUrl,
  TROPHY_ICON_PATH,
} from './scoringResults.ts';
import {
  ACTIVE_BRAND,
  CATEGORY_COLORS,
  LOGO_URL_CANDIDATES,
  NAV_ITEMS,
  PLANNER_NAV_ITEMS,
  SITE_CONFIG,
} from './config.ts';
import {
  formatEventDateDisplay,
  getEventLinks,
  getRegistrationLinkLabel,
  isOrganizerInLocation,
  parseMembershipSources,
} from './events.ts';
import {
  buildEventRelationIndex,
  getCategoryLabel,
  getChildEvents,
  getInklPartyLabel,
  getInklPartyTooltip,
  getParentEvent,
  isOverregionalProEvent,
  isProEvent,
  REGIONAL_RADIUS_KM,
  type EventRelationIndex,
} from './filter.ts';
import {
  CITY_COORDS,
  calculateHaversineKm,
  formatCityDisplayName,
  isDachCountryCode,
  normalizeKey,
  resolveEventCountryCode,
} from './geo.ts';
import { getLocalizedRoute, t } from './i18n.ts';
import { getOrganizerAnchorHref } from './organizers.ts';
import { getProRadarUrl, parseProGroups } from './pros.ts';
import {
  buildEventSeoTitle,
  buildEventSlug,
  buildSingleEventDetailJsonLd,
  getEventCanonicalUrl,
  getEventDetailPath,
  getEventDetailUrl,
  getEventGeneratedLocales,
  hasEventDetailPage,
  isDatedEvent,
  isIndexableEventPage,
} from './seo.ts';
import { buildEventSharePayload } from './share.ts';
import {
  buildBahnDeUrl,
  buildBookingComUrl,
  buildGoogleHotelsUrl,
  classifyTicketStatus,
  isEarlyBirdStatus,
  parseLocationDetails,
  parseVideoLink,
  resolveHotelStayDates,
  shouldShowBahnDeLink,
  shouldShowHotelSearch,
} from './travel.ts';
import type { WcsEvent } from './types.ts';

function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncateMeta(str: string, maxLen = 158): string {
  const clean = String(str || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

function normalizeCityBucketKey(region?: string | null): string {
  return normalizeKey(String(region ?? '').replace(/[łŁ]/g, 'l'));
}

function resolveEventCoordsForRelated(
  ev: Pick<WcsEvent, 'lat' | 'lng' | 'region'>,
): readonly [number, number] | null {
  if (
    typeof ev.lat === 'number' &&
    Number.isFinite(ev.lat) &&
    typeof ev.lng === 'number' &&
    Number.isFinite(ev.lng)
  ) {
    return [ev.lat, ev.lng];
  }
  const key = normalizeCityBucketKey(ev.region);
  return key ? (CITY_COORDS[key] ?? null) : null;
}

export interface EventDetailRenderContext {
  relations: EventRelationIndex;
  wsdcByCountry: Map<string, WcsEvent[]>;
  wsdcDach: WcsEvent[];
  wsdcNonDach: WcsEvent[];
  proByRegion: Map<string, WcsEvent[]>;
  proByCountry: Map<string, WcsEvent[]>;
  proAll: WcsEvent[];
  nonWsdcByRegion: Map<string, WcsEvent[]>;
  nonWsdcByCountry: Map<string, WcsEvent[]>;
}

/**
 * Precomputes O(N) lookup buckets for static event detail page generation so rendering
 * all pages runs in O(N) instead of O(N^2).
 */
export function buildEventDetailRenderContext(
  allEvents: readonly WcsEvent[],
): EventDetailRenderContext {
  const relations = buildEventRelationIndex(allEvents);
  const wsdcByCountry = new Map<string, WcsEvent[]>();
  const wsdcDach: WcsEvent[] = [];
  const wsdcNonDach: WcsEvent[] = [];
  const proByRegion = new Map<string, WcsEvent[]>();
  const proByCountry = new Map<string, WcsEvent[]>();
  const proAll: WcsEvent[] = [];
  const nonWsdcByRegion = new Map<string, WcsEvent[]>();
  const nonWsdcByCountry = new Map<string, WcsEvent[]>();

  const pushBucket = (map: Map<string, WcsEvent[]>, key: string, ev: WcsEvent): void => {
    if (!key) return;
    let list = map.get(key);
    if (!list) {
      list = [];
      map.set(key, list);
    }
    list.push(ev);
  };

  for (const ev of allEvents) {
    if (!hasEventDetailPage(ev)) continue;
    const cc = resolveEventCountryCode(ev);
    const cityKey = normalizeCityBucketKey(ev.region);

    if (ev.wsdc) {
      pushBucket(wsdcByCountry, cc, ev);
      if (isDachCountryCode(cc)) {
        wsdcDach.push(ev);
      } else {
        wsdcNonDach.push(ev);
      }
      continue;
    }

    pushBucket(nonWsdcByRegion, cityKey, ev);
    pushBucket(nonWsdcByCountry, cc, ev);

    if (isProEvent(ev)) {
      proAll.push(ev);
      pushBucket(proByRegion, cityKey, ev);
      pushBucket(proByCountry, cc, ev);
    }
  }

  return {
    relations,
    wsdcByCountry,
    wsdcDach,
    wsdcNonDach,
    proByRegion,
    proByCountry,
    proAll,
    nonWsdcByRegion,
    nonWsdcByCountry,
  };
}

function appendUpToFour(
  out: WcsEvent[],
  list: readonly WcsEvent[] | undefined,
  seenIds: Set<string>,
  predicate?: (ev: WcsEvent) => boolean,
): void {
  if (!list || out.length >= 4) return;
  for (const ev of list) {
    if (seenIds.has(ev.id)) continue;
    if (predicate && !predicate(ev)) continue;
    seenIds.add(ev.id);
    out.push(ev);
    if (out.length >= 4) return;
  }
}

function pickRelatedEvents(
  current: WcsEvent,
  allEvents: readonly WcsEvent[],
  context?: EventDetailRenderContext,
): WcsEvent[] {
  const seenIds = new Set<string>([current.id]);
  const out: WcsEvent[] = [];
  const currentCc = resolveEventCountryCode(current);
  const currentCityKey = normalizeCityBucketKey(current.region);

  if (current.wsdc) {
    const byCountry = context
      ? context.wsdcByCountry.get(currentCc)
      : allEvents.filter(
          (ev) => ev.wsdc && hasEventDetailPage(ev) && resolveEventCountryCode(ev) === currentCc,
        );
    const dach = context
      ? context.wsdcDach
      : allEvents.filter(
          (ev) => ev.wsdc && hasEventDetailPage(ev) && isDachCountryCode(resolveEventCountryCode(ev)),
        );
    const nonDach = context
      ? context.wsdcNonDach
      : allEvents.filter(
          (ev) => ev.wsdc && hasEventDetailPage(ev) && !isDachCountryCode(resolveEventCountryCode(ev)),
        );
    appendUpToFour(out, byCountry, seenIds);
    appendUpToFour(out, dach, seenIds);
    appendUpToFour(out, nonDach, seenIds);
    return out;
  }

  const sameCityNonWsdc = context
    ? context.nonWsdcByRegion.get(currentCityKey)
    : currentCityKey
      ? allEvents.filter(
          (ev) =>
            !ev.wsdc &&
            hasEventDetailPage(ev) &&
            normalizeCityBucketKey(ev.region) === currentCityKey,
        )
      : [];
  const sameCountryNonWsdc = context
    ? context.nonWsdcByCountry.get(currentCc)
    : currentCc
      ? allEvents.filter(
          (ev) => !ev.wsdc && hasEventDetailPage(ev) && resolveEventCountryCode(ev) === currentCc,
        )
      : [];

  if (isOverregionalProEvent(current)) {
    const sameCityPro = context
      ? context.proByRegion.get(currentCityKey)
      : currentCityKey
        ? allEvents.filter(
            (ev) =>
              isProEvent(ev) &&
              hasEventDetailPage(ev) &&
              normalizeCityBucketKey(ev.region) === currentCityKey,
          )
        : [];
    const sameCountryPro = context
      ? context.proByCountry.get(currentCc)
      : currentCc
        ? allEvents.filter(
            (ev) => isProEvent(ev) && hasEventDetailPage(ev) && resolveEventCountryCode(ev) === currentCc,
          )
        : [];
    const allPro = context
      ? context.proAll
      : allEvents.filter((ev) => isProEvent(ev) && hasEventDetailPage(ev));

    appendUpToFour(out, sameCityPro, seenIds);
    appendUpToFour(out, sameCountryPro, seenIds);
    appendUpToFour(out, allPro, seenIds);
    appendUpToFour(out, sameCityNonWsdc, seenIds);
    appendUpToFour(out, sameCountryNonWsdc, seenIds);
    return out;
  }

  const originCoords = resolveEventCoordsForRelated(current);
  const preferNonCourse = current.kategorie !== 'kurs';
  const isNearby = (ev: WcsEvent): boolean => {
    if (!originCoords) return false;
    const coords = resolveEventCoordsForRelated(ev);
    return coords !== null && calculateHaversineKm(originCoords, coords) <= REGIONAL_RADIUS_KM;
  };
  const isNonCourse = (ev: WcsEvent): boolean => ev.kategorie !== 'kurs';

  appendUpToFour(out, sameCityNonWsdc, seenIds, preferNonCourse ? isNonCourse : undefined);
  appendUpToFour(
    out,
    sameCountryNonWsdc,
    seenIds,
    (ev) => isNearby(ev) && (!preferNonCourse || isNonCourse(ev)),
  );
  if (preferNonCourse) {
    appendUpToFour(out, sameCityNonWsdc, seenIds);
    appendUpToFour(out, sameCountryNonWsdc, seenIds, isNonCourse);
  }
  appendUpToFour(out, sameCountryNonWsdc, seenIds, isNearby);
  appendUpToFour(out, sameCountryNonWsdc, seenIds);
  return out;
}

const SHARED_INLINE_CSS = `
:root {
  --bg: #e2e8f3;
  --bg-hero: #d8e1f0;
  --card: #f2f5fa;
  --card-soft: #e2e8f3;
  --border: #c8d3e4;
  --text: #161E31;
  --text-strong: #0F1524;
  --muted: #4c5c79;
  --pink: #E83E8C;
  --pink-hover: #d62877;
  --pink-text: #d12976;
  --wsdc: #7c3aed;
  --wsdc-text: #7c3aed;
  --pro: #0d9488;
  --pro-text: #0f766e;
}
.dark {
  --bg: #0F1524;
  --bg-hero: #090D17;
  --card: #161E31;
  --card-soft: #0F1524;
  --border: #334155;
  --text: #e2e8f0;
  --text-strong: #ffffff;
  --muted: #94a3b8;
  --pink-text: #f472b6;
  --wsdc-text: #a78bfa;
  --pro-text: #2dd4bf;
}
html[data-brand="sugarpush"] {
  --bg: #eff4f5;
  --bg-hero: #e2ecee;
  --card: #f7fafa;
  --card-soft: #eff4f5;
  --border: #c8dadf;
  --text: #132129;
  --text-strong: #0f1a20;
  --muted: #45626b;
  --pink: #0d9488;
  --pink-hover: #0f766e;
  --pink-text: #0f766e;
  --pro: #0d9488;
  --pro-text: #0f766e;
}
html[data-brand="sugarpush"].dark {
  --bg: #0f1a20;
  --bg-hero: #091014;
  --card: #132129;
  --card-soft: #0f1a20;
  --border: #263b47;
  --text: #e2e8f0;
  --text-strong: #f7fafa;
  --muted: #94a3b8;
  --pink: #14b8a6;
  --pink-hover: #0d9488;
  --pink-text: #2dd4bf;
  --pro: #14b8a6;
  --pro-text: #2dd4bf;
}
* { box-sizing: border-box; }
html { scroll-behavior: smooth; overflow-x: clip; }
body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
}
a { color: inherit; text-decoration: none; }
.wrap { width: 100%; max-width: 1024px; margin: 0 auto; padding-left: 1rem; padding-right: 1rem; }
.site-header {
  position: sticky; top: 0; z-index: 40;
  background: rgba(242, 245, 250, 0.95);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid rgba(200, 211, 228, 0.9);
}
html.dark .site-header {
  background: rgba(15, 21, 36, 0.9);
  border-bottom-color: #1e293b;
}
.header-inner {
  height: 64px; display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
}
.brand { display: flex; align-items: center; gap: 0.625rem; min-width: 0; flex: 1; }
.brand-logo {
  width: 40px; height: 40px; border-radius: 1rem; background: #ffffff;
  border: 1px solid #c8d3e4;
  box-shadow: 0 1px 2px 0 rgba(0, 0, 0, 0.05);
  overflow: hidden; flex-shrink: 0;
  display: flex; align-items: center; justify-content: center;
}
html.dark .brand-logo {
  border-color: #334155;
}
html[data-brand="sugarpush"] .brand-logo {
  background: #0f1a20;
}
.brand-logo img {
  width: 100%; height: 100%; object-fit: cover; object-position: center;
  transform: scale(1.1); display: block;
}
.brand-logo svg {
  width: 100%; height: 100%; padding: 4px; display: block;
}
.brand-text { min-width: 0; line-height: 1.25; }
.brand-title { display: block; font-size: 0.875rem; font-weight: 800; letter-spacing: -0.025em; color: var(--text-strong); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; transition: color 0.15s ease; }
.brand:hover .brand-title { color: var(--pink); }
.brand-sub { display: block; font-size: 0.6875rem; font-weight: 500; color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.brand-sub-claim { display: none; }
.header-nav { display: none; align-items: center; gap: 1.25rem; font-size: 0.875rem; font-weight: 600; color: #212f50; flex-shrink: 0; }
html.dark .header-nav { color: #cbd5e1; }
.header-nav a { white-space: nowrap; transition: color 0.15s ease; }
.header-nav a:hover { color: var(--pink); }
.nav-planner-dropdown { position: relative; }
.header-nav-btn {
  display: inline-flex; align-items: center; gap: 0.25rem;
  padding: 0; border: 0; background: transparent;
  font-family: inherit; font-size: inherit; font-weight: inherit; color: inherit;
  white-space: nowrap; cursor: pointer; transition: color 0.15s ease;
}
.header-nav-btn:hover, .nav-planner-dropdown.open .header-nav-btn { color: var(--pink); }
.nav-chevron { width: 0.875rem; height: 0.875rem; transition: transform 0.15s ease; }
.nav-planner-dropdown.open .nav-chevron { transform: rotate(180deg); }
.nav-planner-menu {
  position: absolute; left: 0; top: calc(100% + 0.625rem); width: 18rem;
  border-radius: 1rem; padding: 0.375rem; z-index: 50;
  background: var(--card); border: 1px solid var(--border);
  box-shadow: 0 18px 36px rgba(15, 21, 36, 0.18);
}
html.dark .nav-planner-menu { box-shadow: 0 20px 40px rgba(0, 0, 0, 0.45); }
.nav-planner-divider { margin: 0.25rem 0; border-top: 1px solid var(--border); }
.nav-planner-item {
  display: block; padding: 0.5rem 0.75rem; border-radius: 0.75rem;
  white-space: normal !important; transition: background-color 0.15s ease;
}
.nav-planner-item:hover { background: var(--card-soft); }
html.dark .nav-planner-item:hover { background: rgba(15, 21, 36, 0.8); }
.nav-planner-item-label {
  display: block; font-size: 0.75rem; font-weight: 800; color: var(--text-strong);
  transition: color 0.15s ease;
}
.nav-planner-item:hover .nav-planner-item-label { color: var(--pink); }
.nav-planner-item-sub {
  display: block; font-size: 0.6875rem; font-weight: 400; color: var(--muted); line-height: 1.35;
}
.lang-switcher {
  display: inline-flex; align-items: center; padding: 2px; border-radius: 0.75rem;
  font-size: 11px; font-weight: 800; line-height: 1;
  background: #e2e8f3; border: 1px solid #c8d3e4;
}
html.dark .lang-switcher { background: #161E31; border-color: rgba(51, 65, 85, 0.8); }
.lang-switcher-active {
  padding: 0.375rem 0.5rem; border-radius: 0.5rem;
  background: #0F1524; color: #ffffff;
}
html.dark .lang-switcher-active { background: #ffffff; color: #0F1524; }
.lang-switch-link {
  padding: 0.375rem 0.5rem; border-radius: 0.5rem;
  color: #4c5c79; transition: color 150ms ease;
}
.lang-switch-link:hover { color: var(--pink); }
html.dark .lang-switch-link { color: #cbd5e1; }
html.dark .lang-switch-link:hover { color: var(--pink); }
.desc-german-hint {
  margin-top: 0.6rem; font-size: 0.78rem; font-style: italic; color: var(--muted);
}
.header-actions { display: flex; align-items: center; gap: 0.375rem; flex-shrink: 0; }
.theme-btn, .mobile-menu-btn {
  flex-shrink: 0;
  display: inline-flex; align-items: center; justify-content: center;
  width: 2.25rem; height: 2.25rem; padding: 0; border-radius: 0.75rem;
  background: #e2e8f3; border: 1px solid #c8d3e4;
  color: #161E31; cursor: pointer;
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}
.theme-btn:hover, .mobile-menu-btn:hover { background: #d8e1f0; }
html.dark .theme-btn, html.dark .mobile-menu-btn {
  background: #161E31; border-color: transparent; color: #e2e8f0;
}
html.dark .theme-btn:hover, html.dark .mobile-menu-btn:hover { background: #212f50; }
.theme-btn svg, .mobile-menu-btn svg { width: 1.25rem; height: 1.25rem; display: block; }
.theme-btn .theme-icon-sun { display: none; }
.theme-btn .theme-icon-moon { display: block; }
html.dark .theme-btn .theme-icon-sun { display: block; }
html.dark .theme-btn .theme-icon-moon { display: none; }
.mobile-menu-btn .menu-icon-close { display: none; }
.mobile-menu-btn[aria-expanded="true"] .menu-icon-open { display: none; }
.mobile-menu-btn[aria-expanded="true"] .menu-icon-close { display: block; }
.mobile-menu {
  padding: 0.5rem 1rem 1rem;
  border-top: 1px solid var(--border);
  background: var(--card);
}
html.dark .mobile-menu { background: #0F1524; border-top-color: #1e293b; }
.mobile-menu-inner { display: flex; flex-direction: column; gap: 0.5rem; max-width: 1024px; margin: 0 auto; }
.mobile-planner-box {
  border-radius: 1rem; padding: 0.5rem;
  background: rgba(226, 232, 243, 0.75); border: 1px solid var(--border);
}
html.dark .mobile-planner-box { background: rgba(22, 30, 49, 0.7); border-color: #334155; }
.mobile-planner-title {
  display: block; padding: 0.125rem 0.5rem; margin-bottom: 0.25rem;
  font-size: 0.6875rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.05em;
  color: var(--pink-dark);
}
html.dark .mobile-planner-title { color: #f472b6; }
.mobile-planner-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.25rem; }
.mobile-planner-link {
  display: block; padding: 0.5rem 0.625rem; border-radius: 0.75rem;
  font-size: 0.75rem; font-weight: 700; color: var(--text-strong);
  transition: background-color 0.15s ease, color 0.15s ease;
}
.mobile-planner-link:hover { background: var(--card); color: var(--pink); }
html.dark .mobile-planner-link:hover { background: #0F1524; }
.mobile-nav-link {
  display: block; padding: 0.625rem 0.75rem; border-radius: 0.75rem;
  font-size: 0.875rem; font-weight: 600; color: var(--text-strong);
  transition: background-color 0.15s ease;
}
.mobile-nav-link:hover { background: var(--card-soft); }
html.dark .mobile-nav-link:hover { background: #161E31; }
main { flex: 1; padding-top: 1.5rem; padding-bottom: 3rem; }
.breadcrumb {
  display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem;
  font-size: 0.78rem; font-weight: 600; color: var(--muted); margin-bottom: 1rem;
}
.breadcrumb a:hover { color: var(--pink); }
.card {
  background: var(--card); border: 1px solid var(--border);
  border-radius: 1.5rem; padding: 1.5rem; box-shadow: 0 2px 10px rgba(15, 21, 36, 0.06);
}
.card-wsdc { border-left: 4px solid var(--wsdc); }
.card-pro { border-left: 4px solid var(--pro); }
.badge-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; margin-bottom: 0.75rem; }
.badge {
  display: inline-flex; align-items: center; padding: 0.25rem 0.65rem; border-radius: 9999px;
  font-size: 0.75rem; font-weight: 700; color: #ffffff;
}
.region-pill { font-size: 0.8rem; font-weight: 600; color: var(--muted); }
h1 {
  margin: 0 0 0.75rem; font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
  font-size: clamp(1.45rem, 3.2vw, 2.15rem); font-weight: 800; line-height: 1.2; color: var(--text-strong);
}
.sr-only {
  position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px;
  overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0;
}
.meta-grid {
  display: flex; flex-direction: column; gap: 0.72rem;
  margin: 1rem 0 1.25rem; padding: 1rem 1.15rem; border-radius: 1rem;
  background: var(--card-soft); border: 1px solid var(--border);
}
.meta-row {
  display: flex; align-items: flex-start; gap: 0.65rem;
  font-size: 0.94rem; line-height: 1.45; color: var(--text-strong);
}
.meta-row-date {
  align-items: center; padding-bottom: 0.68rem; border-bottom: 1px solid var(--border);
}
.meta-icon {
  width: 1.15rem; height: 1.15rem; flex: none; margin-top: 0.14em; color: var(--pink-text);
}
.meta-row-date .meta-icon { width: 1.25rem; height: 1.25rem; margin-top: 0; }
.meta-row-body { min-width: 0; flex: 1; }
.meta-venue-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem 0.6rem; }
.meta-geo-actions { display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.meta-geo-pill {
  display: inline-flex; align-items: center; padding: 0.18rem 0.5rem; border-radius: 0.45rem;
  background: var(--card); border: 1px solid var(--border);
  font-size: 0.75rem; font-weight: 600; color: var(--text);
  transition: border-color 0.15s ease, color 0.15s ease;
}
.meta-geo-pill:hover { border-color: var(--pink); color: var(--pink-text); }
.meta-value { font-weight: 600; color: var(--text-strong); white-space: pre-line; overflow-wrap: anywhere; }
.meta-value-date { font-weight: 700; color: var(--pink-text); }
.meta-date-text { font-size: 1.02rem; line-height: 1.35; }
.meta-date-sep { color: var(--muted); font-weight: 600; margin: 0 0.3rem; }
.meta-time-text { color: var(--text-strong); font-weight: 700; font-size: 0.94rem; }
.meta-chips-row {
  display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem;
  padding-top: 0.65rem; border-top: 1px solid var(--border);
}
.meta-chip {
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.28rem 0.65rem; border-radius: 9999px;
  font-size: 0.78rem; font-weight: 600;
  background: var(--card); border: 1px solid var(--border); color: var(--text-strong);
}
.meta-chip svg { width: 0.92rem; height: 0.92rem; flex: none; color: var(--pink-text); }
.meta-chip-accent { border-color: var(--pink); color: var(--pink-text); }
.meta-link { color: var(--text-strong); text-decoration: underline; text-decoration-color: var(--border); text-underline-offset: 2px; transition: color 0.15s ease, text-decoration-color 0.15s ease; }
.meta-link:hover { color: var(--pink); text-decoration-color: var(--pink); }
.desc { font-size: 0.96rem; line-height: 1.65; color: var(--text); white-space: pre-line; margin: 0 0 1.35rem; }
.actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; margin: 0 0 1.25rem; }
.card > :last-child { margin-bottom: 0; }
.btn {
  display: inline-flex; align-items: center; gap: 0.35rem;
  padding: 0.55rem 0.95rem; border-radius: 0.75rem;
  font-family: inherit; font-size: 0.82rem; font-weight: 700; cursor: pointer;
  transition: all 0.15s ease;
  background: var(--card-soft); border: 1px solid var(--border); color: var(--text-strong);
}
.btn:hover { border-color: var(--pink); color: var(--pink); }
.btn-copied, .btn-copied:hover {
  background: rgba(16, 185, 129, 0.16); border-color: rgba(16, 185, 129, 0.5); color: #047857;
}
html.dark .btn-copied, html.dark .btn-copied:hover {
  background: rgba(16, 185, 129, 0.22); border-color: rgba(52, 211, 153, 0.55); color: #6ee7b7;
}
.btn-saved, .btn-saved:hover {
  background: rgba(245, 158, 11, 0.16); border-color: rgba(245, 158, 11, 0.55); color: #92400e;
}
html.dark .btn-saved, html.dark .btn-saved:hover {
  background: rgba(251, 191, 36, 0.18); border-color: rgba(251, 191, 36, 0.5); color: #fde68a;
}
.watchlist-split {
  display: inline-flex; align-items: stretch;
}
.watchlist-split.has-saved .watchlist-split-main {
  border-top-right-radius: 0; border-bottom-right-radius: 0;
}
.watchlist-split-count {
  display: inline-flex; align-items: center;
  padding: 0.55rem 0.72rem;
  border-top-right-radius: 0.75rem; border-bottom-right-radius: 0.75rem;
  border: 1px solid var(--border); border-left: 0;
  background: var(--card-soft);
  color: var(--pink);
  font-size: 0.82rem; font-weight: 700; text-decoration: none;
  white-space: nowrap;
  transition: all 0.15s ease;
}
.watchlist-split-count:hover {
  border-color: var(--pink);
  background: var(--pink);
  color: #ffffff;
}
.watchlist-split-count[hidden] { display: none; }
.btn-primary { background: var(--pink); border-color: var(--pink); color: #ffffff; }
.btn-primary:hover { background: var(--pink-hover); border-color: var(--pink-hover); color: #ffffff; }
.btn-subtle { background: transparent; border-color: transparent; color: var(--muted); font-weight: 600; padding-left: 0.4rem; padding-right: 0.4rem; }
.btn-subtle:hover { color: var(--pink); border-color: transparent; }
.btn-icon { width: 14px; height: 14px; flex-shrink: 0; }
.cal-dropdown { position: relative; display: inline-block; }
.cal-chevron { font-size: 0.7rem; line-height: 1; transition: transform 0.15s ease; }
.cal-dropdown.open .cal-chevron { transform: rotate(180deg); }
.cal-menu {
  position: absolute; left: 0; top: calc(100% + 0.4rem); z-index: 40;
  min-width: 230px; padding: 0.35rem; border-radius: 0.9rem;
  background: var(--card); border: 1px solid var(--border);
  box-shadow: 0 12px 28px rgba(15, 21, 36, 0.16);
}
html.dark .cal-menu { box-shadow: 0 14px 32px rgba(0, 0, 0, 0.45); }
.cal-menu[hidden] { display: none; }
.cal-menu-item {
  display: block; padding: 0.55rem 0.7rem; border-radius: 0.65rem;
  color: var(--text-strong); transition: background 0.12s ease, color 0.12s ease;
}
.cal-menu-item:hover { background: var(--card-soft); color: var(--pink); }
.cal-menu-item strong { display: block; font-size: 0.82rem; font-weight: 700; }
.cal-menu-item small { display: block; font-size: 0.72rem; font-weight: 500; color: var(--muted); margin-top: 0.1rem; }
.section-title { font-size: 1.05rem; font-weight: 800; color: var(--text-strong); margin: 2rem 0 0.85rem; }
.related-grid { display: grid; grid-template-columns: 1fr; gap: 0.75rem; }
.related-card {
  display: block; background: var(--card); border: 1px solid var(--border);
  border-radius: 1rem; padding: 0.95rem 1.05rem; transition: border-color 0.15s ease;
}
.related-card:hover { border-color: var(--pink); }
.related-card-wsdc { border-left: 3px solid var(--wsdc); }
.related-card-wsdc:hover { border-color: var(--wsdc); }
.related-card-pro { border-left: 3px solid var(--pro); }
.related-card-pro:hover { border-color: var(--pro); }
.related-date { font-size: 0.75rem; font-weight: 700; color: var(--pink-text); }
.related-card-wsdc .related-date { color: var(--wsdc-text); }
.related-card-pro .related-date { color: var(--pro-text); }
.related-title { font-size: 0.92rem; font-weight: 800; color: var(--text-strong); margin: 0.2rem 0; }
.related-meta { font-size: 0.78rem; color: var(--muted); }
.badge-social-open {
  display: inline-flex; align-items: center; padding: 0.22rem 0.65rem; border-radius: 9999px;
  font-size: 0.72rem; font-weight: 700;
  background: rgba(232, 62, 140, 0.14); color: #be185d; border: 1px solid rgba(232, 62, 140, 0.3);
}
html.dark .badge-social-open { background: rgba(232, 62, 140, 0.2); color: #f9a8d4; }
.badge-social-internal {
  display: inline-flex; align-items: center; padding: 0.22rem 0.65rem; border-radius: 9999px;
  font-size: 0.72rem; font-weight: 700;
  background: rgba(99, 102, 241, 0.12); color: #4338ca; border: 1px solid rgba(99, 102, 241, 0.28);
}
html.dark .badge-social-internal { background: rgba(129, 140, 248, 0.18); color: #c7d2fe; }
.relation-box {
  margin: 0.9rem 0 0; padding: 0.75rem 0.95rem; border-radius: 0.9rem;
  background: var(--bg-soft, var(--bg)); border: 1px solid var(--border);
  font-size: 0.84rem; display: flex; flex-direction: column; gap: 0.4rem;
}
.relation-item { display: flex; flex-wrap: wrap; align-items: center; gap: 0.35rem; }
.relation-icon { width: 1.05rem; height: 1.05rem; flex: none; color: var(--pink-text); }
.relation-item a { font-weight: 700; color: var(--pink); }
.relation-item a:hover { text-decoration: underline; }
.membership-box {
  margin: 1rem 0 1.35rem; border-radius: 0.95rem;
  background: var(--bg-soft, var(--bg)); border: 1px solid var(--border);
  border-left: 4px solid var(--pink);
}
.membership-box-summary {
  list-style: none; cursor: pointer;
  display: flex; align-items: center; justify-content: space-between; gap: 0.75rem;
  padding: 0.75rem 1.05rem;
  font-size: 0.78rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em;
  color: var(--text-strong); user-select: none;
}
.membership-box-summary::-webkit-details-marker { display: none; }
.membership-box-summary:hover { color: var(--pink); }
.membership-box-chevron {
  font-size: 0.8rem; color: var(--muted); transition: transform 0.15s ease;
}
.membership-box[open] .membership-box-chevron { transform: rotate(180deg); }
.membership-box-body {
  padding: 0 1.05rem 0.9rem;
}
.membership-box-text {
  margin: 0; font-size: 0.88rem; line-height: 1.55; color: var(--text); white-space: pre-line;
}
.membership-box-sources {
  margin: 0.5rem 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.45rem;
  font-size: 0.8rem; color: var(--muted);
}
.membership-box-sources a { font-weight: 700; color: var(--pink); }
.membership-box-sources a:hover { text-decoration: underline; }
.badge-group { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
.badge-ticket {
  display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.22rem 0.65rem; border-radius: 9999px;
  font-size: 0.72rem; font-weight: 700; border: 1px solid transparent; text-decoration: none;
}
a.badge-ticket:hover { opacity: 0.85; }
a.meta-chip { text-decoration: none; transition: opacity 0.15s ease; }
a.meta-chip:hover { opacity: 0.85; }
.badge-ticket-positive { background: rgba(16, 185, 129, 0.14); color: #047857; border-color: rgba(16, 185, 129, 0.32); }
html.dark .badge-ticket-positive { background: rgba(16, 185, 129, 0.2); color: #6ee7b7; }
.badge-ticket-warning { background: rgba(245, 158, 11, 0.16); color: #b45309; border-color: rgba(245, 158, 11, 0.35); }
html.dark .badge-ticket-warning { background: rgba(245, 158, 11, 0.22); color: #fcd34d; }
.badge-ticket-danger { background: rgba(239, 68, 68, 0.14); color: #b91c1c; border-color: rgba(239, 68, 68, 0.32); }
html.dark .badge-ticket-danger { background: rgba(239, 68, 68, 0.22); color: #fca5a5; }
.badge-ticket-neutral { background: var(--card-soft); color: var(--text-strong); border-color: var(--border); }
.badge-hero {
  display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.22rem 0.65rem; border-radius: 9999px; cursor: help;
  font-size: 0.72rem; font-weight: 700; background: rgba(245, 158, 11, 0.16); color: #92400e; border: 1px solid rgba(245, 158, 11, 0.4);
}
html.dark .badge-hero { background: rgba(245, 158, 11, 0.22); color: #fcd34d; }
.facts-box {
  margin: 0 0 1.25rem; padding: 0.9rem 1rem; border-radius: 1rem;
  background: var(--card-soft); border: 1px solid var(--border);
  display: flex; flex-direction: column; gap: 0.75rem;
}
.facts-row { display: flex; flex-direction: column; gap: 0.35rem; }
.facts-label {
  font-size: 0.7rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em;
  color: var(--muted);
}
.chip-list { display: flex; flex-wrap: wrap; align-items: center; gap: 0.4rem; }
.trainer-chip {
  display: inline-flex; flex-wrap: wrap; align-items: center; gap: 0.2rem;
  padding: 0.28rem 0.65rem; border-radius: 9999px;
  font-size: 0.78rem; font-weight: 600;
  background: var(--card); border: 1px solid var(--border); color: var(--text-strong);
  transition: border-color 0.15s ease, color 0.15s ease;
}
.trainer-chip:hover { border-color: var(--wsdc); }
.trainer-chip-link { color: inherit; text-decoration: none; transition: color 0.15s ease; }
.trainer-chip-link:hover { color: var(--wsdc-text); text-decoration: underline; }
.trainer-chip-sep { color: var(--muted); font-weight: 400; }
.fact-chip {
  display: inline-flex; align-items: center;
  padding: 0.24rem 0.6rem; border-radius: 9999px;
  font-size: 0.76rem; font-weight: 600;
  background: var(--card); border: 1px solid var(--border); color: var(--text);
}
.facts-links { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.fact-link-pill {
  display: inline-flex; align-items: center; gap: 0.3rem;
  padding: 0.35rem 0.75rem; border-radius: 0.75rem;
  font-size: 0.78rem; font-weight: 700;
  background: var(--card); border: 1px solid var(--border); color: var(--text-strong);
  transition: border-color 0.15s ease, color 0.15s ease;
}
.fact-link-pill:hover { border-color: var(--pink); color: var(--pink); }
.fact-highlight {
  margin: 0; padding: 0.1rem 0 0.1rem 0.75rem;
  border-left: 3px solid var(--pink);
  font-size: 0.88rem; line-height: 1.55; color: var(--text);
}
.card-wsdc .fact-highlight { border-left-color: var(--wsdc); }
.card-pro .fact-highlight { border-left-color: var(--pro); }
.travel-box {
  margin: 0 0 1.25rem; padding: 1rem 1.1rem; border-radius: 1rem;
  background: var(--card-soft); border: 1px solid var(--border);
}
.travel-box-head {
  display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between;
  gap: 0.4rem; margin-bottom: 0.7rem;
}
.travel-box-title {
  margin: 0; font-size: 0.85rem; font-weight: 800; text-transform: uppercase;
  letter-spacing: 0.04em; color: var(--text-strong);
}
.travel-box-sub { font-size: 0.76rem; font-weight: 600; color: var(--muted); }
.travel-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; }
.btn-hotel-official {
  background: var(--wsdc); border-color: var(--wsdc); color: #ffffff;
}
.btn-hotel-official:hover { background: #6d28d9; border-color: #6d28d9; color: #ffffff; }
.travel-box-note {
  margin: 0.6rem 0 0; font-size: 0.73rem; color: var(--muted);
}
.community-box {
  margin: 0 0 1.25rem; padding: 1rem 1.1rem; border-radius: 1rem;
  background: rgba(232, 62, 140, 0.06); border: 1px solid rgba(232, 62, 140, 0.28);
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.85rem;
}
.community-box-text { flex: 1 1 240px; min-width: 0; }
.community-box-title {
  margin: 0 0 0.25rem; font-size: 0.92rem; font-weight: 800; color: var(--text-strong);
  display: flex; align-items: center; gap: 0.4rem;
}
.community-box-icon {
  width: 1.15rem; height: 1.15rem; flex: none; color: var(--pink-text);
}
.community-box-desc {
  margin: 0; font-size: 0.82rem; line-height: 1.5; color: var(--muted);
}
.community-box-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; flex-shrink: 0; }
.btn-whatsapp {
  background: #16a34a; border-color: #16a34a; color: #ffffff; font-weight: 700;
}
.btn-whatsapp:hover { background: #15803d; border-color: #15803d; color: #ffffff; }
.membership-box-note {
  margin: 0.45rem 0 0; font-size: 0.74rem; color: var(--muted);
}
.site-footer {
  border-top: 1px solid var(--border); background: var(--card); padding: 1.5rem 0;
  font-size: 0.8rem; color: var(--muted);
}
.footer-top { display: flex; flex-direction: column; align-items: center; justify-content: space-between; gap: 0.85rem; }
.footer-nav, .footer-tools { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 0.9rem; font-weight: 600; }
.footer-nav a:hover, .footer-tools a:hover { color: var(--pink); }
.footer-tools-bar { margin-top: 1rem; padding-top: 0.9rem; border-top: 1px solid var(--border); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.6rem; }
@media (min-width: 640px) {
  .header-inner { height: 80px; }
  .brand { gap: 0.75rem; }
  .brand-logo { width: 48px; height: 48px; }
  .brand-title { font-size: 1rem; }
  .brand-sub { font-size: 0.75rem; }
  .brand-sub-claim { display: inline; }
  .theme-btn, .mobile-menu-btn { width: 2.5rem; height: 2.5rem; padding: 0; }
  .meta-grid { padding: 1.1rem 1.25rem; }
  .meta-date-text { font-size: 1.08rem; }
  .related-grid { grid-template-columns: repeat(2, 1fr); }
  .footer-top { flex-direction: row; }
}
@media (min-width: 1024px) {
  .header-nav { display: flex; }
  .mobile-menu-btn, .mobile-menu { display: none !important; }
}
`;

export interface EventDetailTemplateOptions {
  preview?: boolean;
  theme?: 'light' | 'dark';
  locale?: 'de' | 'en';
  hasEnTranslation?: boolean;
  landingLinks?: Array<{ label: string; href: string }>;
  context?: EventDetailRenderContext;
  externalAssets?: {
    cssHref?: string;
    scriptSrc?: string;
  };
  /** Explizite hreflang-Alternates (z. B. EN/DE/FR/PL auf sugarpush.dance). */
  hreflangAlternates?: Array<{ hreflang: string; href: string }>;
}

/**
 * Returns the shared CSS bundle for static event detail pages (safe to emit once as a hashed asset).
 */
export function getEventDetailSharedCss(): string {
  return `${SHARED_INLINE_CSS}${BOARD_INLINE_CSS}`;
}

function buildEventDetailUiScript(locale: 'de' | 'en', isPreview = false): string {
  const isEn = locale === 'en';
  const menuOpen = isEn ? 'Open menu' : 'Menü öffnen';
  const menuClose = isEn ? 'Close menu' : 'Menü schließen';
  const darkToggle = isEn ? 'Switch to dark mode' : 'Zum Dunkelmodus wechseln';
  const lightToggle = isEn ? 'Switch to light mode' : 'Zum Hellmodus wechseln';
  const shareCopied = isEn ? 'Copied' : 'Kopiert';
  const removeWatchLabel = isEn
    ? 'Remove event from watchlist'
    : 'Veranstaltung von der Merkliste entfernen';
  const addWatchLabel = isEn
    ? 'Save event to watchlist'
    : 'Veranstaltung zur Merkliste hinzufügen';
  const savedText = isEn ? 'Saved' : 'Gemerkt';
  const saveText = isEn ? 'Save' : 'Merken';
  const watchlistText = isEn ? 'Watchlist' : 'Merkliste';

  return `
    (function () {
      ${isPreview ? 'return;' : ''}
      var wsdcFlag = (document.body && document.body.getAttribute('data-wsdc')) || 'nein';
      var proFlag = (document.body && document.body.getAttribute('data-pro')) || 'nein';
      var btn = document.getElementById('theme-toggle-btn');
      function syncThemeBtnLabel() {
        if (!btn) return;
        var isDark = document.documentElement.classList.contains('dark');
        btn.setAttribute('aria-label', isDark ? '${lightToggle}' : '${darkToggle}');
      }
      if (btn) {
        syncThemeBtnLabel();
        btn.addEventListener('click', function () {
          var isDark = document.documentElement.classList.toggle('dark');
          syncThemeBtnLabel();
          try { localStorage.setItem('wcs-theme', isDark ? 'dark' : 'light'); } catch (err) {}
        });
      }

      var navPlannerDropdown = document.getElementById('nav-planner-dropdown');
      var navPlannerBtn = document.getElementById('nav-planner-dropdown-btn');
      var navPlannerMenu = document.getElementById('nav-planner-dropdown-menu');
      if (navPlannerDropdown && navPlannerBtn && navPlannerMenu) {
        function closeNavPlannerMenu() {
          navPlannerMenu.hidden = true;
          navPlannerDropdown.classList.remove('open');
          navPlannerBtn.setAttribute('aria-expanded', 'false');
        }
        navPlannerBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var willOpen = navPlannerMenu.hidden;
          navPlannerMenu.hidden = !willOpen;
          navPlannerDropdown.classList.toggle('open', willOpen);
          navPlannerBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
        navPlannerMenu.addEventListener('click', function () {
          closeNavPlannerMenu();
        });
        document.addEventListener('click', function (e) {
          if (!navPlannerMenu.hidden && !navPlannerDropdown.contains(e.target)) {
            closeNavPlannerMenu();
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && !navPlannerMenu.hidden) {
            closeNavPlannerMenu();
            navPlannerBtn.focus();
          }
        });
      }

      var mobileMenuBtn = document.getElementById('mobile-menu-btn');
      var mobileMenu = document.getElementById('mobile-menu');
      if (mobileMenuBtn && mobileMenu) {
        function setMobileMenuOpen(open) {
          mobileMenu.hidden = !open;
          mobileMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
          mobileMenuBtn.setAttribute('aria-label', open ? '${menuClose}' : '${menuOpen}');
        }
        mobileMenuBtn.addEventListener('click', function () {
          setMobileMenuOpen(mobileMenu.hidden);
        });
        mobileMenu.addEventListener('click', function (e) {
          if (e.target && e.target.closest && e.target.closest('a')) {
            setMobileMenuOpen(false);
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && !mobileMenu.hidden) {
            setMobileMenuOpen(false);
            mobileMenuBtn.focus();
          }
        });
      }

      var calDropdown = document.getElementById('detail-cal-dropdown');
      var calBtn = document.getElementById('detail-cal-btn');
      var calMenu = document.getElementById('detail-cal-menu');
      if (calDropdown && calBtn && calMenu) {
        function closeCalMenu() {
          calMenu.hidden = true;
          calDropdown.classList.remove('open');
          calBtn.setAttribute('aria-expanded', 'false');
        }
        calBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var willOpen = calMenu.hidden;
          calMenu.hidden = !willOpen;
          calDropdown.classList.toggle('open', willOpen);
          calBtn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        });
        calMenu.addEventListener('click', function () {
          closeCalMenu();
        });
        document.addEventListener('click', function (e) {
          if (!calMenu.hidden && !calDropdown.contains(e.target)) {
            closeCalMenu();
          }
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && !calMenu.hidden) {
            closeCalMenu();
            calBtn.focus();
          }
        });
      }

      var logoImg = document.getElementById('brand-logo-img');
      if (logoImg) {
        var logoCandidates = ${JSON.stringify(LOGO_URL_CANDIDATES)};
        var logoIdx = 0;
        function advanceLogo() {
          logoIdx += 1;
          if (logoIdx < logoCandidates.length) {
            logoImg.src = logoCandidates[logoIdx];
          } else if (logoImg.parentNode) {
            logoImg.parentNode.innerHTML =
              '<svg viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
              '<rect width="120" height="120" rx="16" fill="#FFFFFF"/>' +
              '<circle cx="44" cy="38" r="7" stroke="#161E31" stroke-width="3.5"/>' +
              '<path d="M44 45C44 62 39 74 33 92M44 66L54 92M44 52L62 59" stroke="#161E31" stroke-width="3.5" stroke-linecap="round"/>' +
              '<circle cx="76" cy="40" r="7" stroke="#161E31" stroke-width="3.5"/>' +
              '<path d="M68 37C73 29 86 30 90 39" stroke="#E83E8C" stroke-width="5" stroke-linecap="round"/>' +
              '<path d="M76 47C74 63 79 75 86 92M75 67L64 92M76 53L62 59" stroke="#161E31" stroke-width="3.5" stroke-linecap="round"/>' +
              '</svg>';
          }
        }
        logoImg.addEventListener('error', advanceLogo);
        if (logoImg.complete && logoImg.naturalWidth === 0) {
          advanceLogo();
        }
      }

      var watchSplit = document.getElementById('detail-watchlist-split');
      var watchBtn = document.getElementById('detail-watchlist-btn');
      var watchLink = document.getElementById('detail-watchlist-link');
      if (watchBtn) {
        var WATCH_KEY = 'wcs-saved-events-v1';
        var watchEventId = watchBtn.getAttribute('data-watchlist-id') || '';
        function readWatchIds() {
          try {
            var raw = localStorage.getItem(WATCH_KEY);
            if (!raw) return [];
            var arr = JSON.parse(raw);
            if (!Array.isArray(arr)) return [];
            return arr.filter(function (x) { return typeof x === 'string' && x.trim().length > 0; });
          } catch (err) {
            return [];
          }
        }
        function writeWatchIds(ids) {
          try {
            if (ids.length === 0) {
              localStorage.removeItem(WATCH_KEY);
            } else {
              localStorage.setItem(WATCH_KEY, JSON.stringify(ids));
            }
          } catch (err) {}
        }
        function syncWatchUi() {
          var ids = readWatchIds();
          var saved = ids.indexOf(watchEventId) !== -1;
          watchBtn.setAttribute('aria-pressed', saved ? 'true' : 'false');
          watchBtn.setAttribute(
            'aria-label',
            saved
              ? '${removeWatchLabel}'
              : '${addWatchLabel}'
          );
          watchBtn.classList.toggle('btn-saved', saved);
          var starEl = watchBtn.querySelector('.watchlist-star');
          var labelEl = watchBtn.querySelector('.watchlist-label');
          if (starEl) starEl.textContent = saved ? '★' : '☆';
          if (labelEl) labelEl.textContent = saved ? '${savedText}' : '${saveText}';
          if (watchSplit) {
            watchSplit.classList.toggle('has-saved', ids.length > 0);
          }
          if (watchLink) {
            watchLink.hidden = ids.length === 0;
            if (ids.length > 0) {
              watchLink.textContent = ids.length + ' →';
              watchLink.setAttribute('aria-label', '${watchlistText} (' + ids.length + ')');
              watchLink.title = '${watchlistText} (' + ids.length + ')';
            }
          }
        }
        syncWatchUi();
        watchBtn.addEventListener('click', function () {
          if (!watchEventId) return;
          var ids = readWatchIds();
          var idx = ids.indexOf(watchEventId);
          var added = false;
          if (idx !== -1) {
            ids.splice(idx, 1);
          } else {
            ids.push(watchEventId);
            added = true;
          }
          writeWatchIds(ids);
          syncWatchUi();
          try {
            if (window.umami && typeof window.umami.track === 'function') {
              window.umami.track('Merkliste: Event', {
                aktion: added ? 'hinzufuegen' : 'entfernen',
                bereich: 'Detailseite',
                wsdc: wsdcFlag,
                pro: proFlag
              });
            }
          } catch (err) {}
        });
        window.addEventListener('storage', function (e) {
          if (e.key === null || e.key === WATCH_KEY) syncWatchUi();
        });
      }

      var shareBtn = document.getElementById('share-event-btn');
      if (!shareBtn) return;
      var resetTimer = null;
      var shareDefaultHtml = shareBtn.innerHTML;
      var shareCopiedHtml =
        '<svg class="btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">' +
        '<path stroke-linecap="round" stroke-linejoin="round" d="M4.5 10.5l3.5 3.5 7.5-8"/>' +
        '</svg><span>${shareCopied}</span>';

      function trackShare(methode) {
        try {
          if (window.umami && typeof window.umami.track === 'function') {
            window.umami.track('Event teilen', {
              bereich: 'Detailseite',
              methode: methode,
              wsdc: wsdcFlag,
              pro: proFlag
            });
          }
        } catch (err) {}
      }

      function copyFallback(text) {
        try {
          var ta = document.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.left = '-9999px';
          ta.style.opacity = '0';
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          var ok = document.execCommand && document.execCommand('copy');
          document.body.removeChild(ta);
          return Boolean(ok);
        } catch (err) {
          return false;
        }
      }

      function showCopied() {
        shareBtn.innerHTML = shareCopiedHtml;
        shareBtn.classList.add('btn-copied');
        if (resetTimer) window.clearTimeout(resetTimer);
        resetTimer = window.setTimeout(function () {
          shareBtn.innerHTML = shareDefaultHtml;
          shareBtn.classList.remove('btn-copied');
          resetTimer = null;
        }, 2200);
      }

      shareBtn.addEventListener('click', function () {
        var url = shareBtn.getAttribute('data-share-url') || window.location.href;
        var title = shareBtn.getAttribute('data-share-title') || document.title;
        var text = shareBtn.getAttribute('data-share-text') || document.title;
        var isCoarse =
          window.matchMedia &&
          (window.matchMedia('(pointer: coarse)').matches ||
            window.matchMedia('(hover: none)').matches);

        function doCopy() {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(function () {
              showCopied();
              trackShare('clipboard');
            }, function () {
              if (copyFallback(url)) {
                showCopied();
                trackShare('clipboard');
              }
            });
          } else if (copyFallback(url)) {
            showCopied();
            trackShare('clipboard');
          }
        }

        if (isCoarse && typeof navigator.share === 'function') {
          navigator.share({ title: title, text: text, url: url }).then(function () {
            trackShare('share');
          }, function (err) {
            if (err && err.name === 'AbortError') return;
            doCopy();
          });
        } else {
          doCopy();
        }
      });
    })();`;
}

/**
 * Returns the combined UI + board script for static event detail pages (safe to emit once per brand+locale).
 */
export function getEventDetailSharedScript(brandId: string, locale: 'de' | 'en'): string {
  return `${buildEventDetailUiScript(locale, false)}\n${getBoardInlineScript(brandId, locale)}`;
}

export function renderStaticEventDetailHtml(
  ev: WcsEvent,
  allEvents: readonly WcsEvent[],
  options: EventDetailTemplateOptions = {},
): string {
  const isPreview = Boolean(options.preview);
  const previewTheme = options.theme === 'dark' ? 'dark' : 'light';
  const locale: 'de' | 'en' = options.locale === 'en' ? 'en' : 'de';
  const isEn = locale === 'en';
  const isNativeEn = String(ev.sourceLang || '').trim().toLowerCase() === 'en';
  const hasEnTranslation = Boolean(options.hasEnTranslation) || isNativeEn;
  const L = isEn
    ? {
        home: 'Home',
        events: 'Events',
        dateAndTime: 'Date &amp; time',
        scheduleAndTime: 'Schedule &amp; time',
        venue: 'Venue',
        organizer: 'Organizer',
        price: 'Admission / price',
        regMode: 'Registration (solo / couple)',
        ticketStatusLabel: 'Ticket status &amp; deadline',
    heroLabel: 'Community',
    heroBadge: '🦸 Hero',
    heroTooltip: 'This event is run by a Community Hero – changes go live right away.',
        share: 'Share',
        shareCopied: 'Copied',
        shareAria: 'Share or copy link to this event',
        addToCalendar: 'Add to calendar',
        appleCal: 'Apple Calendar (.ics)',
        appleCalSub: 'iPhone, iPad, Mac &amp; Outlook',
        googleCal: 'Google Calendar ↗',
        googleCalSub: 'Open in browser or app',
        source: 'Source',
        reportChange: 'Report change',
        reportChangeAria: 'Report a change or correction for this event',
        trainers: 'Instructors',
        guestPros: 'Guest pros &amp; instructor lineup',
        highlightLabel: 'Highlight',
        locationDetailsLabel: 'Location details',
        atAGlance: 'At a glance',
        travel: 'Getting there',
        travelAndStay: 'Travel &amp; stay',
        bookEventHotel: 'Book event hotel',
        bahn: 'Train (bahn.de)',
        route: 'Directions (Maps)',
        travelNote: 'Neutral, cookie-free links – prefilled with date &amp; destination.',
        communityTitle: 'Connect with the community',
        communityBody:
          ACTIVE_BRAND.id === 'sugarpush'
            ? 'Going to this event? Connect with other West Coast Swing dancers to meet up, ask questions or share a ride.'
            : 'Joining from the Hannover area? Chat with local dancers to meet up, ask questions or share a ride.',
        communityWa: 'WhatsApp group',
        communityFb: 'Facebook',
        night: 'night',
        nights: 'nights',
        openParty: 'Open social',
        internalSocial: 'incl. social',
        wsdcBadge: '★ WSDC Festival',
        proBadge: '★ Pro Event',
        wsdcCrumb: 'WSDC Festivals',
        proCrumb: 'Pro Events',
        partOf: 'Part of event:',
        relatedParty: 'Related social:',
        relatedEvent: 'Related event:',
        relatedWsdc: 'More WSDC Festivals',
        relatedPro: 'More Pro Events &amp; dates',
        relatedRegional: 'More regional West Coast Swing dates',
        membershipHeading: 'Membership details',
        membershipSourceOne: 'Source:',
        membershipSourceMany: 'Sources:',
        membershipCompare: 'Compare all local clubs &amp; fees (DE) →',
        membershipNote: 'Without guarantee – the organizer’s current website, fee schedule and bylaws apply.',
        germanDescHint: 'Description currently in German.',
        footerToolsTitle: 'Planning &amp; tools:',
        plannerLabel: 'Event Planner',
        mainNavAria: 'Main navigation',
        footerNavAria: 'Footer navigation',
        menuOpen: 'Open menu',
        menuClose: 'Close menu',
        darkToggle: 'Switch to dark mode',
        lightToggle: 'Switch to light mode',
        catParty: 'Social',
        catKurs: 'Class',
        catWorkshop: 'Workshop',
        catFestival: 'Festival',
        catSonstiges: 'Other',
      }
    : {
        home: 'Startseite',
        events: 'Veranstaltungen',
        dateAndTime: 'Datum &amp; Uhrzeit',
        scheduleAndTime: 'Rhythmus &amp; Uhrzeit',
        venue: 'Ort',
        organizer: 'Veranstalter',
        price: 'Eintritt / Preis',
        regMode: 'Anmeldung (Solo / Paar)',
        ticketStatusLabel: 'Ticket-Status &amp; Frist',
    heroLabel: 'Community',
    heroBadge: '🦸 Hero',
    heroTooltip: 'Dieses Event wird von einem Community Hero betreut – Änderungen gehen direkt live.',
        share: 'Teilen',
        shareCopied: 'Kopiert',
        shareAria: 'Link zu dieser Veranstaltung teilen oder kopieren',
        addToCalendar: 'Zum Kalender',
        appleCal: 'Apple Kalender (.ics)',
        appleCalSub: 'iPhone, iPad, Mac &amp; Outlook',
        googleCal: 'Google Kalender ↗',
        googleCalSub: 'Im Browser oder der App öffnen',
        source: 'Quelle',
        reportChange: 'Änderung melden',
        reportChangeAria: 'Änderung oder Korrektur für diese Veranstaltung melden',
        trainers: 'Trainer:innen',
        guestPros: 'Gast-Pros &amp; Trainer-Lineup',
        highlightLabel: 'Besonderheit',
        locationDetailsLabel: 'Location-Details',
        atAGlance: 'Auf einen Blick',
        travel: 'Anreise',
        travelAndStay: 'Anreise &amp; Übernachtung',
        bookEventHotel: 'Event-Hotel buchen',
        bahn: 'Bahn-Anreise (bahn.de)',
        route: 'Route (Maps)',
        travelNote: 'Neutrale, cookie-freie Direktlinks – automatisch vorbefüllt mit Datum &amp; Zielort.',
        communityTitle: 'Mit der Community austauschen',
        communityBody:
          ACTIVE_BRAND.id === 'sugarpush'
            ? 'Du fährst zu diesem Event? Tausch dich mit anderen West-Coast-Swing-Tänzer:innen aus, verabrede dich oder finde Fahrgemeinschaften.'
            : 'Aus der Region Hannover dabei? In unserer Gruppe kannst du dich verabreden, Fragen stellen oder Fahrgemeinschaften finden.',
        communityWa: 'WhatsApp-Gruppe',
        communityFb: 'Facebook',
        night: 'Nacht',
        nights: 'Nächte',
        openParty: getInklPartyLabel('offen') || 'Offene Party',
        internalSocial: getInklPartyLabel('teilnehmer') || 'inkl. Party',
        wsdcBadge: '★ WSDC-Festival',
        proBadge: '★ Pro-Event',
        wsdcCrumb: 'WSDC-Festivals',
        proCrumb: 'Pro-Events',
        partOf: 'Teil der Veranstaltung:',
        relatedParty: 'Zugehörige Party:',
        relatedEvent: 'Zugehöriger Termin:',
        relatedWsdc: 'Weitere WSDC-Festivals',
        relatedPro: 'Weitere Pro-Events &amp; Termine',
        relatedRegional: 'Weitere regionale West-Coast-Swing-Termine',
        membershipHeading: 'Hinweise zur Mitgliedschaft',
        membershipSourceOne: 'Quelle:',
        membershipSourceMany: 'Quellen:',
        membershipCompare: 'Alle Anbieter &amp; Konditionen vergleichen →',
        membershipNote: 'Angaben ohne Gewähr – maßgeblich sind die aktuelle Website, Beitragsordnung bzw. Satzung des Veranstalters.',
        germanDescHint: '',
        footerToolsTitle: 'Planung &amp; Werkzeuge:',
        plannerLabel: 'Event-Planer',
        mainNavAria: 'Hauptnavigation',
        footerNavAria: 'Footer-Navigation',
        menuOpen: 'Menü öffnen',
        menuClose: 'Menü schließen',
        darkToggle: 'Zum Dunkelmodus wechseln',
        lightToggle: 'Zum Hellmodus wechseln',
        catParty: getCategoryLabel('party'),
        catKurs: getCategoryLabel('kurs'),
        catWorkshop: getCategoryLabel('workshop'),
        catFestival: getCategoryLabel('festival'),
        catSonstiges: getCategoryLabel('sonstiges'),
      };

  const cityName = formatCityDisplayName(ev.region, ev.regionLabel);
  const isDated = isDatedEvent(ev);
  const isWsdc = Boolean(ev.wsdc);
  const isProWorkshop = isProEvent(ev);
  const isOverregionalPro = isOverregionalProEvent(ev);
  const isIndexable = isIndexableEventPage(ev);
  const wsdcFlag = isWsdc ? 'ja' : 'nein';
  const proFlag = isProWorkshop ? 'ja' : 'nein';
  const countryCode = resolveEventCountryCode(ev);
  const wsdcScopeParam =
    countryCode === 'DE' ? 'de' : isDachCountryCode(countryCode) ? 'dach' : 'eu';

  const dateDisplay = formatEventDateDisplay(ev, locale);
  const slug = buildEventSlug(ev);
  const detailPath = getEventDetailPath(ev, locale) || `${isEn ? '/en' : ''}/events/${slug}/`;
  const generatedLocales = getEventGeneratedLocales(ev, ACTIVE_BRAND);
  const altLocale: 'de' | 'en' = isEn ? 'de' : 'en';
  const hasAltLocalePage = generatedLocales.includes(altLocale);
  const altDetailPath = hasAltLocalePage
    ? getEventDetailPath(ev, altLocale) || `${altLocale === 'en' ? '/en' : ''}/events/${slug}/`
    : getLocalizedRoute('events', altLocale);
  const detailUrl = getEventDetailUrl(ev, locale) || `${SITE_CONFIG.canonicalUrl.replace(/\/$/, '')}${detailPath}`;
  const sugarPushTargetPath =
    getEventDetailPath(ev, locale, SUGARPUSH_BRAND_CONFIG) || (locale === 'de' ? '/de/' : '/');
  const sugarPushBridgeUrl = `${SUGARPUSH_BRAND_CONFIG.canonicalUrl.replace(/\/$/, '')}${sugarPushTargetPath}?utm_source=wcshannover&utm_medium=bridge#board`;
  const deCanonicalUrl = getEventCanonicalUrl(ev, ACTIVE_BRAND, 'de') || `${SITE_CONFIG.canonicalUrl.replace(/\/$/, '')}/events/${slug}/`;
  const enCanonicalUrl = getEventCanonicalUrl(ev, ACTIVE_BRAND, 'en') || `${SITE_CONFIG.canonicalUrl.replace(/\/$/, '')}/en/events/${slug}/`;
  const canonicalUrl = isEn ? enCanonicalUrl : deCanonicalUrl;
  const xDefaultUrl = ACTIVE_BRAND.id === 'sugarpush' ? enCanonicalUrl : deCanonicalUrl;
  const robotsContent =
    ACTIVE_BRAND.id === 'sugarpush' || isIndexable ? 'index, follow' : 'noindex, follow';
  const sharePayload = buildEventSharePayload(ev);
  const links = getEventLinks(ev);
  const badgeColor = isWsdc
    ? CATEGORY_COLORS.wsdc
    : isProWorkshop
      ? CATEGORY_COLORS.proWorkshop
      : CATEGORY_COLORS[ev.kategorie];
  const categoryLabelLocalized = isEn
    ? ev.kategorie === 'party'
      ? L.catParty
      : ev.kategorie === 'kurs'
        ? L.catKurs
        : ev.kategorie === 'workshop'
          ? L.catWorkshop
          : ev.kategorie === 'festival'
            ? L.catFestival
            : L.catSonstiges
    : getCategoryLabel(ev.kategorie);
  const badgeLabel = isWsdc
    ? L.wsdcBadge
    : isProWorkshop
      ? L.proBadge
      : categoryLabelLocalized;
  const mapsPlaceUrl = buildGoogleMapsPlaceUrl(ev);
  const mapsDirUrl = buildGoogleMapsDirectionsUrl(ev);
  const googleCalUrl = isDated ? buildGoogleCalendarUrl(ev) : '';
  const icsDataUri = isDated
    ? `data:text/calendar;charset=utf-8,${encodeURIComponent(buildEventIcsContent(ev))}`
    : '';
  const icsFilename = `${slug}.ics`;

  const homeHref = getLocalizedRoute('home', locale);
  const sectionCrumbHref = isWsdc
    ? `${homeHref}?wsdc=only&region=${wsdcScopeParam}#veranstaltungen`
    : isProWorkshop
      ? `${homeHref}?pro=only#veranstaltungen`
      : `${homeHref}#veranstaltungen`;
  const sectionCrumbLabel = isWsdc
    ? L.wsdcCrumb
    : isProWorkshop
      ? L.proCrumb
      : L.events;
  const sectionCrumbRoute = isWsdc ? 'wsdc' : 'events';
  const sectionCrumbCanonicalUrl = `${SITE_CONFIG.canonicalUrl.replace(/\/$/, '')}${getLocalizedRoute(sectionCrumbRoute, locale)}`;

  const title = buildEventSeoTitle({
    titel: ev.titel,
    cityName,
    dateDisplay,
    isDated,
    brand: ACTIVE_BRAND,
  });
  const description = truncateMeta(
    isEn
      ? isWsdc
        ? ev.beschreibung
          ? `${dateDisplay} in ${ev.regionLabel || cityName}: ${ev.beschreibung}`
          : `${ev.titel} (${dateDisplay}) in ${ev.ort || cityName} – WSDC festival in the West Coast Swing calendar with map, directions & calendar export.`
        : isProWorkshop
          ? ev.beschreibung
            ? `${dateDisplay} in ${ev.regionLabel || cityName}: ${ev.beschreibung}`
            : `${ev.titel} (${dateDisplay}) in ${ev.ort || cityName} – West Coast Swing pro event with map, directions & calendar export.`
          : ev.beschreibung
            ? `${isDated ? dateDisplay : 'Regular'}${ev.uhrzeit ? `, ${ev.uhrzeit}` : ''} in ${cityName}: ${ev.beschreibung}`
            : `${ev.titel} (${isDated ? dateDisplay : 'ongoing event'}${ev.uhrzeit ? `, ${ev.uhrzeit}` : ''}) in ${ev.ort || cityName}. West Coast Swing dates, classes, map & calendar.`
      : isWsdc
        ? ev.beschreibung
          ? `${dateDisplay} in ${ev.regionLabel || cityName}: ${ev.beschreibung}`
          : `${ev.titel} (${dateDisplay}) in ${ev.ort || cityName} – WSDC-Festival im West Coast Swing Kalender mit Karte, Route & Kalender-Export.`
        : isProWorkshop
          ? ev.beschreibung
            ? `${dateDisplay} in ${ev.regionLabel || cityName}: ${ev.beschreibung}`
            : `${ev.titel} (${dateDisplay}) in ${ev.ort || cityName} – West Coast Swing Pro-Event mit Karte, Route & Kalender-Export.`
          : ev.beschreibung
            ? `${isDated ? dateDisplay : 'Regelmäßig'}${ev.uhrzeit ? `, ${ev.uhrzeit}` : ''} in ${cityName}: ${ev.beschreibung}`
            : `${ev.titel} (${isDated ? dateDisplay : 'laufendes Angebot'}${ev.uhrzeit ? `, ${ev.uhrzeit}` : ''}) in ${ev.ort || cityName}. West Coast Swing Termine, Kurse, Karte & Kalender${ACTIVE_BRAND.id === 'sugarpush' ? '.' : ' für Hannover & Region.'}`,
  );

  const detailLd = buildSingleEventDetailJsonLd(ev, { locale });
  const homeCanonicalUrl = `${SITE_CONFIG.canonicalUrl.replace(/\/$/, '')}${homeHref}`;
  const shouldEmitHreflang =
    !isPreview && hasAltLocalePage && (ACTIVE_BRAND.id === 'sugarpush' || isIndexable);
  const jsonLdGraph = {
    '@context': 'https://schema.org',
    '@graph': [
      detailLd,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: ACTIVE_BRAND.title,
            item: homeCanonicalUrl,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: sectionCrumbLabel,
            item: sectionCrumbCanonicalUrl,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: ev.titel,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  const showOrganizer =
    Boolean(ev.veranstalter) && !isOrganizerInLocation(ev.veranstalter, ev.ort);
  const related = pickRelatedEvents(ev, allEvents, options.context);

  const plannerDropdownItemsHtml = PLANNER_NAV_ITEMS.map((item) => {
    const label = t(`nav.planner.${item.key}.label` as Parameters<typeof t>[0], locale);
    const subtitle = t(`nav.planner.${item.key}.sub` as Parameters<typeof t>[0], locale);
    const href = getLocalizedRoute(item.key, locale);
    return `${item.dividerBefore ? '<div class="nav-planner-divider"></div>' : ''}<a href="${escapeHtml(href)}" role="menuitem" class="nav-planner-item" data-umami-event="Navigation: Event-Planer" data-umami-event-ziel="${escapeHtml(item.key)}"><span class="nav-planner-item-label">${escapeHtml(label)}</span><span class="nav-planner-item-sub">${escapeHtml(subtitle)}</span></a>`;
  }).join('');

  const plannerDropdownHtml = `<div class="nav-planner-dropdown" id="nav-planner-dropdown"><button type="button" id="nav-planner-dropdown-btn" class="header-nav-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="nav-planner-dropdown-menu"><span>${L.plannerLabel}</span><svg class="nav-chevron" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" /></svg></button><div id="nav-planner-dropdown-menu" class="nav-planner-menu" role="menu" aria-label="${L.plannerLabel}" hidden>${plannerDropdownItemsHtml}</div></div>`;

  const navLabelKeys: Record<string, 'nav.events' | 'nav.history' | 'nav.about' | 'nav.imprint' | 'nav.shop'> = {
    '#veranstaltungen': 'nav.events',
    '#geschichte': 'nav.history',
    '/about/': 'nav.about',
    '#impressum': 'nav.imprint',
  };
  const resolveNavHref = (href: string): string => {
    if (href === '/about/') return getLocalizedRoute('about', locale);
    if (href.startsWith('#')) return `${homeHref}${href}`;
    return href;
  };
  const getNavLabel = (item: (typeof NAV_ITEMS)[number]): string => {
    const key = item.external ? 'nav.shop' : navLabelKeys[item.href];
    return key ? t(key, locale) : item.label;
  };

  const navHtml =
    plannerDropdownHtml +
    NAV_ITEMS.map((item) =>
      item.external
        ? `<a href="${escapeHtml(item.href)}" target="_blank" rel="noopener noreferrer" data-umami-event="Shop (Navigation)">${escapeHtml(getNavLabel(item))}</a>`
        : `<a href="${escapeHtml(resolveNavHref(item.href))}">${escapeHtml(getNavLabel(item))}</a>`,
    ).join('');

  const mobilePlannerLinksHtml = PLANNER_NAV_ITEMS.map((item) => {
    const href = getLocalizedRoute(item.key, locale);
    const label = t(`nav.planner.${item.key}.label` as Parameters<typeof t>[0], locale);
    return `<a href="${escapeHtml(href)}" class="mobile-planner-link" data-umami-event="Navigation: Event-Planer" data-umami-event-ziel="${escapeHtml(item.key)}">${escapeHtml(label)}</a>`;
  }).join('');

  const mobileNavLinksHtml = NAV_ITEMS.map((item) =>
    item.external
      ? `<a href="${escapeHtml(item.href)}" target="_blank" rel="noopener noreferrer" class="mobile-nav-link" data-umami-event="Shop (Mobil-Menü)">${escapeHtml(getNavLabel(item))}</a>`
      : `<a href="${escapeHtml(resolveNavHref(item.href))}" class="mobile-nav-link">${escapeHtml(getNavLabel(item))}</a>`,
  ).join('');

  const footerNavHtml = NAV_ITEMS.map((item) =>
    item.external
      ? `<a href="${escapeHtml(item.href)}" target="_blank" rel="noopener noreferrer" data-umami-event="Shop (Footer)">${escapeHtml(getNavLabel(item))}</a>`
      : `<a href="${escapeHtml(resolveNavHref(item.href))}">${escapeHtml(getNavLabel(item))}</a>`,
  ).join('');

  const relatedHeading = isWsdc
    ? L.relatedWsdc
    : isOverregionalPro
      ? L.relatedPro
      : cityName
        ? isEn
          ? `More West Coast Swing dates in &amp; around ${escapeHtml(cityName)}`
          : `Weitere West-Coast-Swing-Termine in &amp; um ${escapeHtml(cityName)}`
        : L.relatedRegional;
  const landingLinksHtml =
    Array.isArray(options.landingLinks) && options.landingLinks.length > 0
      ? `<p style="margin-top:0.85rem;font-size:0.82rem;color:var(--muted);">${options.landingLinks
          .map(
            (l) =>
              `<a href="${escapeHtml(l.href)}" style="font-weight:700;color:var(--pink-text);">${escapeHtml(l.label)} →</a>`,
          )
          .join(' · ')}</p>`
      : '';
  const relatedHtml =
    related.length > 0
      ? `<section aria-labelledby="related-heading">
      <h2 id="related-heading" class="section-title">${relatedHeading}</h2>
      <div class="related-grid">
        ${related
          .map((rel) => {
            const relPath = getEventDetailPath(rel, locale) || `${homeHref}#veranstaltungen`;
            const relCity = formatCityDisplayName(rel.region, rel.regionLabel);
            const relIsPro = isProEvent(rel);
            const relWsdcFlag = rel.wsdc ? 'ja' : 'nein';
            const relProFlag = relIsPro ? 'ja' : 'nein';
            const relClass = rel.wsdc
              ? 'related-card related-card-wsdc'
              : relIsPro
                ? 'related-card related-card-pro'
                : 'related-card';
            return `<a class="${relClass}" href="${escapeHtml(relPath)}" data-umami-event="Event-Detailseite" data-umami-event-bereich="Verwandte Termine" data-umami-event-wsdc="${relWsdcFlag}" data-umami-event-pro="${relProFlag}">
          <div class="related-date">${escapeHtml(formatEventDateDisplay(rel, locale))}${rel.uhrzeit ? ` · ${escapeHtml(rel.uhrzeit)}` : ''}</div>
          <div class="related-title">${escapeHtml(rel.titel)}</div>
          <div class="related-meta">${escapeHtml(relCity || rel.ort)}</div>
        </a>`;
          })
          .join('\n        ')}
      </div>
      ${landingLinksHtml}
    </section>`
      : landingLinksHtml;

  const year = new Date().getFullYear();

  const umamiTag =
    !isPreview && SITE_CONFIG.umamiWebsiteId
      ? buildUmamiScriptTag({
          websiteId: SITE_CONFIG.umamiWebsiteId,
          domains: ACTIVE_BRAND.umamiDomains,
        })
      : '';
  const brandLogoHtml =
    ACTIVE_BRAND.id === 'sugarpush'
      ? `<svg width="48" height="48" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#0F1A20"/><line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/><circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/><path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="60" cy="63" r="3.2" fill="#14B8A6"/></svg>`
      : `<img id="brand-logo-img" src="${escapeHtml(LOGO_URL_CANDIDATES[0])}" alt="Logo ${escapeHtml(ACTIVE_BRAND.title)}" width="48" height="48" />`;

  const previewCss = isPreview
    ? `\n    main.wrap { max-width: none; padding: 16px; }\n    .card { padding: 20px; border-radius: 18px; }\n    .card a, .actions button { pointer-events: none; cursor: default; }\n    .breadcrumb a { pointer-events: none; cursor: default; }\n  `
    : '';

  const themeScript = isPreview
    ? ''
    : `<script>
    (function () {
      try {
        var saved = localStorage.getItem('wcs-theme');
        var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (saved === 'dark' || (!saved && prefersDark)) {
          document.documentElement.classList.add('dark');
        }
      } catch (err) {}
    })();
  </script>`;

  const jsonLdScript = isPreview
    ? ''
    : `<script type="application/ld+json">
  ${JSON.stringify(jsonLdGraph, null, 2)}
  </script>`;

  const headerHtml = isPreview
    ? ''
    : `<header class="site-header">
    <div class="wrap header-inner">
      <a href="${escapeHtml(homeHref)}" class="brand">
        <span class="brand-logo" data-logo-variant="header">
          ${brandLogoHtml}
        </span>
        <span class="brand-text">
          <span class="brand-title">${escapeHtml(ACTIVE_BRAND.headerTitle)}</span>
          <span class="brand-sub">${
            ACTIVE_BRAND.headerSubtitleDe
              ? `${escapeHtml(ACTIVE_BRAND.headerSubtitleDe)}<span class="brand-sub-claim"> · ${escapeHtml(SITE_CONFIG.claim)}</span>`
              : escapeHtml(SITE_CONFIG.claim)
          }</span>
        </span>
      </a>
      <nav class="header-nav" aria-label="${L.mainNavAria}">${navHtml}</nav>
      <div class="header-actions">
        <div id="lang-switcher" class="lang-switcher" role="group" aria-label="${isEn ? 'Choose language' : 'Sprache wählen'}">${
          ACTIVE_BRAND.id === 'sugarpush' && options.hreflangAlternates?.length
            ? options.hreflangAlternates
                .filter((a) => ['en', 'de', 'fr', 'pl'].includes(a.hreflang))
                .map((a) => {
                  const code = a.hreflang;
                  const label = code.toUpperCase();
                  if (code === locale) {
                    return `<span aria-current="true" class="lang-switcher-active">${label}</span>`;
                  }
                  const aria =
                    code === 'de'
                      ? 'Auf Deutsch wechseln'
                      : code === 'fr'
                        ? 'Passer en français'
                        : code === 'pl'
                          ? 'Przełącz na polski'
                          : 'Switch to English';
                  return `<a href="${escapeHtml(a.href)}" class="lang-switch-link" hreflang="${code}" aria-label="${aria}">${label}</a>`;
                })
                .join('')
            : isEn
              ? `<a href="${escapeHtml(altDetailPath)}" class="lang-switch-link" hreflang="de" aria-label="Auf Deutsch wechseln">DE</a><span aria-current="true" class="lang-switcher-active">EN</span>`
              : `<span aria-current="true" class="lang-switcher-active">DE</span><a href="${escapeHtml(altDetailPath)}" class="lang-switch-link" hreflang="en" aria-label="Switch to English">EN</a>`
        }</div>
        <button type="button" id="theme-toggle-btn" class="theme-btn" aria-label="${L.darkToggle}">
          <svg class="theme-icon-sun" data-theme-icon="sun" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
          </svg>
          <svg class="theme-icon-moon" data-theme-icon="moon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
          </svg>
        </button>
        <button type="button" id="mobile-menu-btn" class="mobile-menu-btn" aria-label="${L.menuOpen}" aria-expanded="false" aria-controls="mobile-menu">
          <svg class="menu-icon-open" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5" />
          </svg>
          <svg class="menu-icon-close" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M6 18 18 6M6 6l12 12" />
          </svg>
        </button>
      </div>
    </div>
    <div id="mobile-menu" class="mobile-menu" hidden>
      <div class="mobile-menu-inner">
        <div class="mobile-planner-box">
          <span class="mobile-planner-title">${L.plannerLabel}</span>
          <div class="mobile-planner-grid">${mobilePlannerLinksHtml}</div>
        </div>
        ${mobileNavLinksHtml}
      </div>
    </div>
  </header>`;

  const htmlLang = isEn ? 'en' : 'de';
  const htmlClassAttr = isPreview && previewTheme === 'dark' ? ' class="dark"' : '';

  return `<!DOCTYPE html>
<html lang="${htmlLang}" data-brand="${escapeHtml(ACTIVE_BRAND.id)}"${htmlClassAttr}>
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}" />
  <meta name="robots" content="${robotsContent}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  ${
    !isPreview && options.hreflangAlternates && options.hreflangAlternates.length > 0
      ? options.hreflangAlternates
          .map(
            (alt) =>
              `<link rel="alternate" hreflang="${escapeHtml(alt.hreflang)}" href="${escapeHtml(alt.href)}" />`,
          )
          .join('\n  ')
      : shouldEmitHreflang
        ? `<link rel="alternate" hreflang="de" href="${escapeHtml(deCanonicalUrl)}" />
  <link rel="alternate" hreflang="en" href="${escapeHtml(enCanonicalUrl)}" />
  <link rel="alternate" hreflang="x-default" href="${escapeHtml(xDefaultUrl)}" />`
        : ''
  }

  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${isEn ? 'en_US' : 'de_DE'}" />
  <meta property="og:site_name" content="${escapeHtml(SITE_CONFIG.title)}" />
  <meta property="og:title" content="${escapeHtml(title)}" />
  <meta property="og:description" content="${escapeHtml(description)}" />
  <meta property="og:url" content="${escapeHtml(detailUrl)}" />
  <meta property="og:image" content="${escapeHtml(ACTIVE_BRAND.seo.defaultOgImage)}" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:type" content="image/png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(title)}" />
  <meta name="twitter:description" content="${escapeHtml(description)}" />
  <meta name="twitter:image" content="${escapeHtml(ACTIVE_BRAND.seo.defaultOgImage)}" />

  ${ACTIVE_BRAND.id === 'hannover'
    ? `<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`
    : `<link rel="icon" type="image/svg+xml" href="${escapeHtml(ACTIVE_BRAND.seo.faviconSvgDataUri)}" />
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />`}

  ${themeScript}
  ${umamiTag}

  ${jsonLdScript}

  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet" />
  ${
    options.externalAssets?.cssHref && !isPreview
      ? `<link rel="stylesheet" href="${escapeHtml(options.externalAssets.cssHref)}" />${previewCss ? `\n  <style>${previewCss}</style>` : ''}`
      : `<style>${SHARED_INLINE_CSS}${BOARD_INLINE_CSS}${previewCss}</style>`
  }
</head>
<body data-wsdc="${wsdcFlag}" data-pro="${proFlag}">
  ${headerHtml}

  <main class="wrap">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="${escapeHtml(homeHref)}">${L.home}</a>
      <span aria-hidden="true">/</span>
      <a href="${escapeHtml(sectionCrumbHref)}"${sectionCrumbHref.includes('?') ? ' rel="nofollow"' : ''}>${escapeHtml(sectionCrumbLabel)}</a>
      <span aria-hidden="true">/</span>
      <span>${escapeHtml(cityName)}</span>
    </nav>

    <article class="card${isWsdc ? ' card-wsdc' : isProWorkshop ? ' card-pro' : ''}">
      <div class="badge-row">
        <div class="badge-group">
          <span class="badge" style="background:${escapeHtml(badgeColor)}">${escapeHtml(badgeLabel)}</span>
          ${
            getInklPartyLabel(ev.inklParty, locale)
              ? `<span class="${ev.inklParty === 'offen' ? 'badge-social-open' : 'badge-social-internal'}" title="${escapeHtml(getInklPartyTooltip(ev.inklParty, locale))}">${escapeHtml(ev.inklParty === 'offen' ? L.openParty : L.internalSocial)}</span>`
              : ''
          }
          ${(() => {
            const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
            if (!ticketBadge) return '';
            if (isEarlyBirdStatus(ev.ticketStatus) && links.anmeldung) {
              return `<a class="badge-ticket badge-ticket-${ticketBadge.tone}" href="${escapeHtml(links.anmeldung)}" target="_blank" rel="noopener noreferrer" data-event-ticket-status="true" title="${escapeHtml(ticketBadge.fullLabel)}" data-umami-event="Event-Link" data-umami-event-typ="anmeldung" data-umami-event-bereich="Detailseite-Early-Bird" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${escapeHtml(ticketBadge.label)} ↗</a>`;
            }
            return `<span class="badge-ticket badge-ticket-${ticketBadge.tone}" data-event-ticket-status="true">${escapeHtml(ticketBadge.label)}</span>`;
          })()}
          ${
            !isPreview
              ? (() => {
                  const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
                  const isUrgentStatus = Boolean(
                    ticketBadge && (ticketBadge.tone === 'warning' || ticketBadge.tone === 'danger'),
                  );
                  const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
                  const pillClasses = `badge-board badge-board-ghost${isUrgentStatus ? ' badge-board-urgent' : ''}`;
                  const pillHref = isSugarPush ? '#board' : sugarPushBridgeUrl;
                  const pillText = isSugarPush
                    ? isUrgentStatus
                      ? locale === 'en'
                        ? 'Need a ticket? ↓'
                        : 'Ticket gesucht? ↓'
                      : locale === 'en'
                        ? 'Board ↓'
                        : 'Pinnwand ↓'
                    : isUrgentStatus
                      ? 'Ticket gesucht? ↗'
                      : 'Tickets & Partner ↗';
                  return `<a id="detail-board-badge" class="${pillClasses}" href="${escapeHtml(pillHref)}"${isSugarPush ? '' : ' target="_blank" rel="noopener"'} data-event-board-badge="true" data-umami-event="Pinnwand-Sprung" data-umami-event-quelle="ghost-pill">${isSugarPush ? PIN_ICON_SVG : ''}${pillText}</a>`;
                })()
              : ''
          }
        </div>
        ${cityName ? `<span class="region-pill">${escapeHtml(cityName)}</span>` : ''}
      </div>

      <h1>${escapeHtml(ev.titel)}</h1>
      ${
        ACTIVE_BRAND.id === 'sugarpush' && options.hreflangAlternates?.length
          ? (() => {
              const langAlts = options.hreflangAlternates.filter((a) =>
                ['en', 'de', 'fr', 'pl'].includes(a.hreflang),
              );
              if (langAlts.length === 0 || langAlts.length >= 4) return '';
              const prefix = isEn ? 'Available in:' : 'Verfügbar in:';
              const linksHtml = langAlts
                .map((a) =>
                  a.hreflang === locale
                    ? `<strong>${a.hreflang.toUpperCase()}</strong>`
                    : `<a href="${escapeHtml(a.href)}" hreflang="${a.hreflang}">${a.hreflang.toUpperCase()}</a>`,
                )
                .join(' · ');
              return `<p class="desc-german-hint" data-event-langs-note="true">${prefix} ${linksHtml}</p>`;
            })()
          : ''
      }

      ${(() => {
        const ctx = options.context;
        const pid = String(ev.parentId ?? '').trim();
        const parentEvent = ctx
          ? pid && pid !== ev.id
            ? (ctx.relations.byId.get(pid) ?? null)
            : null
          : getParentEvent(ev, allEvents);
        const childEvents = ctx
          ? (ctx.relations.childrenByParentId.get(ev.id) ?? [])
          : getChildEvents(ev, allEvents);
        if (!parentEvent && childEvents.length === 0) return '';
        const items: string[] = [];
        if (parentEvent) {
          const parentPath = getEventDetailPath(parentEvent, locale);
          const parentTitle = escapeHtml(parentEvent.titel);
          items.push(
            `<div class="relation-item"><span aria-hidden="true">🔗</span><span>${L.partOf}</span>${
              parentPath
                ? `<a href="${escapeHtml(parentPath)}">${parentTitle}</a>`
                : `<strong>${parentTitle}</strong>`
            }</div>`,
          );
        }
        for (const child of childEvents) {
          const childPath = getEventDetailPath(child, locale);
          const childTitle = escapeHtml(child.titel);
          const childMeta = [
            child.datum ? formatEventDateDisplay(child, locale) : '',
            child.uhrzeit || '',
            child.preis || '',
          ]
            .filter(Boolean)
            .join(' · ');
          const label = child.kategorie === 'party' ? L.relatedParty : L.relatedEvent;
          items.push(
            `<div class="relation-item">${PARTY_ICON_SVG}<span>${label}</span>${
              childPath
                ? `<a href="${escapeHtml(childPath)}">${childTitle}</a>`
                : `<strong>${childTitle}</strong>`
            }${childMeta ? `<span>(${escapeHtml(childMeta)})</span>` : ''}</div>`,
          );
        }
        return `<div class="relation-box" data-event-relations="true">${items.join('')}</div>`;
      })()}

      <div class="meta-grid">
        <div class="meta-row meta-row-date">
          ${CALENDAR_ICON_SVG}
          <div class="meta-row-body meta-date-text">
            <span class="sr-only">${isDated ? L.dateAndTime : L.scheduleAndTime}: </span>
            <span class="meta-value meta-value-date">${escapeHtml(dateDisplay)}${ev.uhrzeit ? `<span class="meta-date-sep">·</span><span class="meta-time-text">${escapeHtml(ev.uhrzeit)}</span>` : ''}</span>
          </div>
        </div>
        <div class="meta-row">
          ${LOCATION_PIN_ICON_SVG}
          <div class="meta-row-body meta-venue-wrap">
            <span class="sr-only">${L.venue}: </span>
            <span class="meta-value">${escapeHtml(ev.ort || cityName)}</span>
            <span class="meta-geo-actions">
              <a class="meta-geo-pill" href="${escapeHtml(mapsPlaceUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Google Maps (Detailseite)" data-umami-event-bereich="Kopfdaten" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">Google Maps ↗</a>
              <a class="meta-geo-pill" href="${escapeHtml(mapsDirUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Google Maps (Route)" data-umami-event-bereich="Detailseite-Kopfdaten" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${L.route} ↗</a>
            </span>
          </div>
        </div>
        ${
          showOrganizer
            ? `<div class="meta-row">
          ${USERS_ICON_SVG}
          <div class="meta-row-body">
            <span class="sr-only">${L.organizer}: </span>
            <span class="meta-value">${
              links.website
                ? `<a class="meta-link" href="${escapeHtml(links.website)}" target="_blank" rel="noopener noreferrer" data-umami-event="Event-Link" data-umami-event-typ="website" data-umami-event-bereich="Detailseite-Veranstalter" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${escapeHtml(ev.veranstalter)} ↗</a>`
                : escapeHtml(ev.veranstalter)
            }</span>
          </div>
        </div>`
            : ''
        }
        ${
          ev.preis
            ? `<div class="meta-row">
          ${BANKNOTE_ICON_SVG}
          <div class="meta-row-body">
            <span class="sr-only">${L.price}: </span>
            <span class="meta-value">${escapeHtml(ev.preis)}</span>
          </div>
        </div>`
            : ''
        }
        ${(() => {
          const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
          const chips: string[] = [];
          if (ev.hero) {
            chips.push(
              `<span class="badge-hero" data-event-hero="true" title="${escapeHtml(L.heroTooltip)}">${L.heroBadge}</span>`,
            );
          }
          if (ev.anmeldungModus) {
            chips.push(
              `<span class="meta-chip" data-event-partner-mode="true">${PARTNER_ICON_SVG}<span><span class="sr-only">${L.regMode}: </span>${escapeHtml(ev.anmeldungModus)}</span></span>`,
            );
          }
          if (ticketBadge?.deadlineIso) {
            if (isEarlyBirdStatus(ev.ticketStatus) && links.anmeldung) {
              chips.push(
                `<a class="meta-chip meta-chip-accent" href="${escapeHtml(links.anmeldung)}" target="_blank" rel="noopener noreferrer" data-event-ticket-deadline="true" data-umami-event="Event-Link" data-umami-event-typ="anmeldung" data-umami-event-bereich="Detailseite-Early-Bird-Chip" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${TICKET_ICON_SVG}<span><span class="sr-only">${L.ticketStatusLabel}: </span>${escapeHtml(ticketBadge.fullLabel)} ↗</span></a>`,
              );
            } else {
              chips.push(
                `<span class="meta-chip meta-chip-accent" data-event-ticket-deadline="true">${TICKET_ICON_SVG}<span><span class="sr-only">${L.ticketStatusLabel}: </span>${escapeHtml(ticketBadge.fullLabel)}</span></span>`,
              );
            }
          }
          if (chips.length === 0) return '';
          return `<div class="meta-chips-row">${chips.join('')}</div>`;
        })()}
      </div>

      <div class="actions">
        <div class="watchlist-split" id="detail-watchlist-split">
          <button type="button" id="detail-watchlist-btn" class="btn watchlist-split-main" data-watchlist-id="${escapeHtml(ev.id)}" aria-pressed="false" aria-label="${locale === 'en' ? 'Save event to watchlist' : 'Veranstaltung zur Merkliste hinzufügen'}"><span class="watchlist-star" aria-hidden="true">☆</span><span class="watchlist-label">${locale === 'en' ? 'Save' : 'Merken'}</span></button>
          <a id="detail-watchlist-link" class="watchlist-split-count" href="${escapeHtml(`${getLocalizedRoute('planer', locale)}?saved=mine`)}" rel="nofollow" hidden aria-label="${locale === 'en' ? 'View watchlist' : 'Merkliste ansehen'}">0 →</a>
        </div>
        <button type="button" id="share-event-btn" class="btn" data-share-title="${escapeHtml(sharePayload.title)}" data-share-text="${escapeHtml(sharePayload.text)}" data-share-url="${escapeHtml(sharePayload.url)}" aria-label="${L.shareAria}"><svg class="btn-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="14.5" cy="4.5" r="2.2"/><circle cx="5.5" cy="10" r="2.2"/><circle cx="14.5" cy="15.5" r="2.2"/><path stroke-linecap="round" d="M7.4 8.9l5.2-3.2M7.4 11.1l5.2 3.2"/></svg><span>${L.share}</span></button>
        ${
          isDated
            ? `<div class="cal-dropdown" id="detail-cal-dropdown">
          <button type="button" id="detail-cal-btn" class="btn calendar-menu-btn" aria-haspopup="menu" aria-expanded="false">
            <span>${L.addToCalendar}</span>
            <span class="cal-chevron" aria-hidden="true">▾</span>
          </button>
          <div id="detail-cal-menu" class="cal-menu" role="menu" hidden>
            <a role="menuitem" class="cal-menu-item" href="${escapeHtml(icsDataUri)}" download="${escapeHtml(icsFilename)}" data-umami-event="Kalender-Export (.ics)" data-umami-event-titel="${escapeHtml(ev.titel)}" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">
              <strong>${L.appleCal}</strong>
              <small>${L.appleCalSub}</small>
            </a>
            <a role="menuitem" class="cal-menu-item" href="${escapeHtml(googleCalUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Kalender-Export (Google)" data-umami-event-titel="${escapeHtml(ev.titel)}" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">
              <strong>${L.googleCal}</strong>
              <small>${L.googleCalSub}</small>
            </a>
          </div>
        </div>`
            : ''
        }
        ${
          links.website
            ? `<a class="btn" href="${escapeHtml(links.website)}" target="_blank" rel="noopener noreferrer" data-umami-event="Event-Link" data-umami-event-typ="website" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">Website ↗</a>`
            : ''
        }
        ${(() => {
          const scoringLink = getEventScoringLink(ev.id);
          const eventIsPast = isEventPast(ev);
          if (links.anmeldung && !(scoringLink && eventIsPast)) {
            return `<a class="btn btn-primary" href="${escapeHtml(links.anmeldung)}" target="_blank" rel="noopener noreferrer" data-umami-event="Event-Link" data-umami-event-typ="anmeldung" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${escapeHtml(getRegistrationLinkLabel(links.anmeldung, locale))} ↗</a>`;
          }
          return '';
        })()}
        <a class="btn btn-subtle" href="${escapeHtml(`${getLocalizedRoute('melden', locale)}?${new URLSearchParams({ mode: 'change', eventId: ev.id, intent: 'change', url: canonicalUrl }).toString()}`)}" rel="nofollow" aria-label="${L.reportChangeAria}" data-report-change-link="true" data-umami-event="Änderung melden" data-umami-event-titel="${escapeHtml(ev.titel)}" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${L.reportChange}</a>
      </div>

      ${(() => {
        const scoringLink = getEventScoringLink(ev.id);
        if (!scoringLink) return '';
        const eventIsPast = isEventPast(ev);
        const copy = getResultsBlockCopy(locale, scoringLink.source, eventIsPast);
        return `<div class="scoring-results-box" data-event-scoring-block="true" style="margin:14px 0;padding:12px 14px;border-radius:12px;border:1px solid var(--pink);background:var(--surface-soft,var(--surface));display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:12px;">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1 1 220px;">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--pink-text,var(--pink))" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" style="flex-shrink:0;"><path d="${TROPHY_ICON_PATH}"/></svg>
          <div style="min-width:0;">
            <div style="font-weight:700;font-size:0.95rem;color:var(--text);">${escapeHtml(copy.title)}</div>
            <div style="font-size:0.84rem;color:var(--muted);line-height:1.4;">${escapeHtml(copy.subtitle)}</div>
          </div>
        </div>
        <a class="btn btn-primary" href="${escapeHtml(resolveScoringUrl(scoringLink, eventIsPast))}" target="_blank" rel="noopener noreferrer" data-event-scoring-link="true" data-umami-event="Event-Link" data-umami-event-typ="ergebnisse" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${escapeHtml(copy.cta)} ↗</a>
      </div>`;
      })()}

      ${ev.beschreibung ? `<p class="desc">${escapeHtml(ev.beschreibung)}</p>${isEn && !hasEnTranslation ? `<p class="desc-german-hint" data-german-desc-hint="true">${L.germanDescHint}</p>` : ''}` : ''}

      ${(() => {
        const trainerGroups = parseProGroups(ev.trainer);
        const locationTags = parseLocationDetails(ev.locationDetails);
        const videoLink = parseVideoLink(ev.videoUrl);
        const highlightText = String(ev.highlight || '').trim();
        if (trainerGroups.length === 0 && locationTags.length === 0 && !videoLink && !highlightText) {
          return '';
        }
        const highlightHtml = highlightText
          ? `<div class="facts-row" data-event-highlight="true">
          <span class="facts-label">${L.highlightLabel}</span>
          <p class="fact-highlight">${escapeHtml(highlightText)}</p>
        </div>`
          : '';
        const isCourse = String(ev.kategorie || '').trim().toLowerCase() === 'kurs';
        const trainersHtml =
          trainerGroups.length > 0
            ? `<div class="facts-row" data-event-trainers="true">
          <span class="facts-label">${isWsdc || isProWorkshop ? L.guestPros : L.trainers}</span>
          <div class="chip-list">
            ${trainerGroups
              .map((group) => {
                const memberLinks = group.members
                  .map((member) => {
                    if (isCourse) {
                      return `<span>${escapeHtml(member.name)}</span>`;
                    }
                    const proUrl = getProRadarUrl(member.slug, locale);
                    const isExternal = proUrl.startsWith('http');
                    const extAttrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
                    const titleText = isEn
                      ? `All upcoming events with ${member.name} in Pro Radar`
                      : `Alle kommenden Termine mit ${member.name} im Pro-Radar`;
                    return `<a class="trainer-chip-link" href="${escapeHtml(proUrl)}"${extAttrs} title="${escapeHtml(titleText)}" data-umami-event="Pro-Radar (Detailseite)" data-umami-event-trainer="${escapeHtml(member.name)}">${escapeHtml(member.name)} <span aria-hidden="true">${isExternal ? '↗' : '→'}</span></a>`;
                  })
                  .join('<span class="trainer-chip-sep" aria-hidden="true"> &amp; </span>');
                return `<span class="trainer-chip" data-trainer-group="${group.members.length > 1 ? 'pair' : 'solo'}">${memberLinks}</span>`;
              })
              .join('')}
          </div>
        </div>`
            : '';
        const locationHtml =
          locationTags.length > 0
            ? `<div class="facts-row" data-event-location-details="true">
          <span class="facts-label">${L.locationDetailsLabel}</span>
          <div class="chip-list">
            ${locationTags.map((tag) => `<span class="fact-chip">${escapeHtml(tag)}</span>`).join('')}
          </div>
        </div>`
            : '';
        const quickLinksHtml = videoLink
          ? `<div class="facts-links">
            <a class="fact-link-pill" data-event-video-link="true" href="${escapeHtml(videoLink.url)}" target="_blank" rel="noopener noreferrer" data-umami-event="Event-Video" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${escapeHtml(videoLink.label)} ↗</a>
          </div>`
          : '';
        return `<section class="facts-box" aria-label="${L.atAGlance}" data-event-facts="true">
        ${highlightHtml}
        ${trainersHtml}
        ${locationHtml}
        ${quickLinksHtml}
      </section>`;
      })()}

      ${(() => {
        if (isPreview) return '';
        const ticketBadge = classifyTicketStatus(ev.ticketStatus, undefined, locale);
        const isUrgentStatus = Boolean(
          ticketBadge && (ticketBadge.tone === 'warning' || ticketBadge.tone === 'danger'),
        );
        const selfPath = getEventDetailPath(ev, locale) || '/';
        return renderBoardSectionHtml({
          brandId: ACTIVE_BRAND.id,
          eventId: ev.id,
          eventTitle: ev.titel,
          eventSlugPath: selfPath,
          eventEndDate: ev.endDatum || ev.datum || '',
          eventPrice: ev.preis || '',
          isUrgentStatus,
          locale,
          sugarPushBridgeUrl,
        });
      })()}

      ${(() => {
        const showHotels = shouldShowHotelSearch(ev);
        const showBahn = shouldShowBahnDeLink(ev, ACTIVE_BRAND.id);
        const stay = resolveHotelStayDates(ev);
        const staySub =
          showHotels && stay
            ? `${formatEventDateDisplay({ datum: stay.checkIn, endDatum: stay.checkOut }, locale)} (${stay.nights} ${stay.nights === 1 ? L.night : L.nights})`
            : '';
        const bahnUrl = showBahn
          ? buildBahnDeUrl(ev, locale, {
              preselectOriginHannover: ACTIVE_BRAND.id !== 'sugarpush',
            })
          : '';
        const googleHotelsUrl = showHotels ? buildGoogleHotelsUrl(ev, locale) : '';
        const bookingUrl = showHotels ? buildBookingComUrl(ev, locale) : '';
        return `<section class="travel-box" aria-labelledby="travel-heading" data-event-travel="true">
        <div class="travel-box-head">
          <h2 id="travel-heading" class="travel-box-title">${showHotels ? L.travelAndStay : L.travel}</h2>
          ${staySub ? `<span class="travel-box-sub">${escapeHtml(staySub)}</span>` : ''}
        </div>
        <div class="travel-actions">
          ${
            ev.hotelUrl
              ? `<a class="btn btn-hotel-official" data-hotel-link="official" href="${escapeHtml(ev.hotelUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Hotel-Link" data-umami-event-typ="offiziell" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${L.bookEventHotel} ↗</a>`
              : ''
          }
          ${
            googleHotelsUrl
              ? `<a class="btn" data-hotel-link="google-hotels" href="${escapeHtml(googleHotelsUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Hotel-Link" data-umami-event-typ="google-hotels" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">Google Hotels ↗</a>`
              : ''
          }
          ${
            bookingUrl
              ? `<a class="btn" data-hotel-link="booking" href="${escapeHtml(bookingUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Hotel-Link" data-umami-event-typ="booking" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">Booking.com ↗</a>`
              : ''
          }
          ${
            bahnUrl
              ? `<a class="btn" data-travel-link="bahn" href="${escapeHtml(bahnUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Bahn-Anreise" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${L.bahn} ↗</a>`
              : ''
          }
          <a class="btn" data-travel-link="maps" href="${escapeHtml(mapsPlaceUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Google Maps (Detailseite)" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">Google Maps ↗</a>
          <a class="btn" data-travel-link="route" href="${escapeHtml(mapsDirUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Google Maps (Route)" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${L.route} ↗</a>
        </div>
        ${
          showHotels
            ? `<p class="travel-box-note">${L.travelNote}</p>`
            : ''
        }
      </section>`;
      })()}

      ${
        ACTIVE_BRAND.id !== 'sugarpush' &&
        (ACTIVE_BRAND.features.whatsappJoin || ACTIVE_BRAND.features.facebookGroup)
          ? `<aside class="community-box" aria-labelledby="community-bridge-heading" data-community-bridge="true">
        <div class="community-box-text">
          <h2 id="community-bridge-heading" class="community-box-title">${HANDSHAKE_ICON_SVG}<span>${L.communityTitle}</span></h2>
          <p class="community-box-desc">${L.communityBody}</p>
        </div>
        <div class="community-box-actions">
          ${
            ACTIVE_BRAND.features.whatsappJoin
              ? `<a class="btn btn-whatsapp" href="${escapeHtml(`${getLocalizedRoute('home', locale)}?whatsapp=1`)}" data-umami-event="Community-Brücke (WhatsApp)" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}"><span aria-hidden="true">💬</span><span>${L.communityWa}</span></a>`
              : ''
          }
          ${
            ACTIVE_BRAND.features.facebookGroup && ACTIVE_BRAND.facebookGroupUrl
              ? `<a class="btn" href="${escapeHtml(ACTIVE_BRAND.facebookGroupUrl)}" target="_blank" rel="noopener noreferrer" data-umami-event="Community-Brücke (Facebook)" data-umami-event-bereich="Detailseite" data-umami-event-wsdc="${wsdcFlag}" data-umami-event-pro="${proFlag}">${L.communityFb} ↗</a>`
              : ''
          }
        </div>
      </aside>`
          : ''
      }

      ${(() => {
        const membershipSources = parseMembershipSources(ev.mitgliedschaftQuelle, locale);
        if (!ev.mitgliedschaft && membershipSources.length === 0) return '';
        const sourcesHtml =
          membershipSources.length > 0
            ? `<div class="membership-box-sources"><span>${
                membershipSources.length > 1 ? L.membershipSourceMany : L.membershipSourceOne
              }</span>${membershipSources
                .map(
                  (src) =>
                    `<a href="${escapeHtml(src.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(src.label)} ↗</a>`,
                )
                .join('<span aria-hidden="true">·</span>')}</div>`
            : '';
        return `<details class="membership-box" data-event-membership="true">
        <summary class="membership-box-summary">
          <span>${L.membershipHeading}</span>
          <span class="membership-box-chevron" aria-hidden="true">▾</span>
        </summary>
        <div class="membership-box-body">
          ${ev.mitgliedschaft ? `<p class="membership-box-text">${escapeHtml(ev.mitgliedschaft)}</p>` : ''}
          ${sourcesHtml}
          ${
            ACTIVE_BRAND.features.organizersDirectory
              ? `<p class="membership-box-sources"><a href="${escapeHtml(getOrganizerAnchorHref(ev.veranstalter))}" data-umami-event="Anbieter-Vergleich" data-umami-event-position="Detailseite">${L.membershipCompare}</a></p>`
              : ''
          }
          <p class="membership-box-note">${L.membershipNote}</p>
        </div>
      </details>`;
      })()}
    </article>

    ${isPreview ? '' : relatedHtml}
  </main>

  ${
    isPreview
      ? ''
      : `<footer class="site-footer">
    <div class="wrap">
      <div class="footer-top">
        <div>
          <strong>${escapeHtml(SITE_CONFIG.title)}</strong> · ${escapeHtml(SITE_CONFIG.claim)} · &copy; ${year}
        </div>
        <nav class="footer-nav" aria-label="${L.footerNavAria}">${footerNavHtml}</nav>
      </div>
      <div class="footer-tools-bar">
        <span>${L.footerToolsTitle}</span>
        <div class="footer-tools">
          <a href="${escapeHtml(getLocalizedRoute('events', locale))}" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="events">${escapeHtml(t('nav.planner.events.label', locale))}</a>
          <a href="${escapeHtml(getLocalizedRoute('kalender', locale))}" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="kalender">${escapeHtml(t('footer.tool.kalender', locale))}</a>
          <a href="${escapeHtml(getLocalizedRoute('karte', locale))}" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="karte">${escapeHtml(t('footer.tool.karte', locale))}</a>
          <a href="${escapeHtml(getLocalizedRoute('wsdc', locale))}" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="wsdc">${escapeHtml(t('footer.tool.wsdc', locale))}</a>
          ${
            ACTIVE_BRAND.features.organizersDirectory
              ? `<a href="/veranstalter/" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="veranstalter">${escapeHtml(t('footer.tool.veranstalter', locale))}</a>`
              : ''
          }
          <a href="${escapeHtml(getLocalizedRoute('bpm', locale))}" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="bpm">${escapeHtml(t('footer.tool.bpm', locale))}</a>
          ${
            ACTIVE_BRAND.id !== 'sugarpush'
              ? `<a href="${escapeHtml(getLocalizedRoute('netzwerk', locale))}" data-umami-event="Tool-Link (Footer)" data-umami-event-tool="netzwerk">${escapeHtml(t('footer.tool.netzwerk', locale))}</a>`
              : ''
          }
        </div>
      </div>
    </div>
  </footer>`
  }

  ${
    options.externalAssets?.scriptSrc && !isPreview
      ? `<script defer src="${escapeHtml(options.externalAssets.scriptSrc)}"></script>`
      : `<script>${buildEventDetailUiScript(locale, isPreview)}</script>${isPreview ? "" : `\n  <script>${getBoardInlineScript(ACTIVE_BRAND.id, locale)}</script>`}`
  }
  ${!isPreview && SITE_CONFIG.umamiWebsiteId ? buildInlineReadEngagementScript('Detailseite') : ''}
</body>
</html>
`;
}
