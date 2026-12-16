import { getEventLinks, parseMembershipSources } from './events.ts';
import { isRegionalEvent } from './filter.ts';
import { formatCityDisplayName } from './geo.ts';
import type { EventCategory, MembershipSourceLink, WcsEvent } from './types.ts';

export type OrganizerScopeFilter = 'all' | 'membership' | 'kurs' | 'party' | 'workshop';
export type OrganizerSortOption = 'konditionen' | 'distance' | 'events' | 'name';

export interface OrganizerFilterState {
  scope: OrganizerScopeFilter;
  maxRadius: number | null;
  search: string;
  sortBy: OrganizerSortOption;
}

export const DEFAULT_ORGANIZER_FILTER: OrganizerFilterState = {
  scope: 'all',
  maxRadius: null,
  search: '',
  sortBy: 'konditionen',
};

export const ORGANIZER_RADIUS_OPTIONS: readonly number[] = [0, 20, 40, 70, 100];

const CATEGORY_ORDER: readonly EventCategory[] = [
  'kurs',
  'party',
  'workshop',
  'festival',
  'sonstiges',
];

export interface OrganizerSummary {
  slug: string;
  name: string;
  regions: string[];
  regionKeys: string[];
  minDistanceKm: number | null;
  categories: EventCategory[];
  eventCount: number;
  kursCount: number;
  partyCount: number;
  workshopCount: number;
  hasRecurring: boolean;
  hasMembershipInfo: boolean;
  mitgliedschaft: string;
  membershipSources: MembershipSourceLink[];
  priceHints: string[];
  website: string;
  eventsUrl: string;
  events: WcsEvent[];
}

/**
 * Erzeugt einen stabilen, URL-sicheren Anker-Slug für einen Veranstalternamen.
 */
export function buildOrganizerSlug(name: string): string {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

/**
 * Liefert den Direktlink auf die Veranstalter-Übersichtsseite (optional mit Anker zum Anbieter).
 */
export function getOrganizerAnchorHref(name?: string): string {
  const slug = buildOrganizerSlug(name || '');
  return slug ? `/veranstalter/#org-${slug}` : '/veranstalter/';
}

function extractCityShortName(ev: Pick<WcsEvent, 'region' | 'regionLabel'>): string {
  const formatted = formatCityDisplayName(ev.region, ev.regionLabel);
  return formatted || '';
}

function compareOrganizers(
  a: OrganizerSummary,
  b: OrganizerSummary,
  sortBy: OrganizerSortOption,
): number {
  if (sortBy === 'name') {
    return a.name.localeCompare(b.name, 'de');
  }
  if (sortBy === 'events') {
    if (b.eventCount !== a.eventCount) return b.eventCount - a.eventCount;
    return a.name.localeCompare(b.name, 'de');
  }
  if (sortBy === 'distance') {
    const da = a.minDistanceKm ?? 9999;
    const db = b.minDistanceKm ?? 9999;
    if (da !== db) return da - db;
    if (b.eventCount !== a.eventCount) return b.eventCount - a.eventCount;
    return a.name.localeCompare(b.name, 'de');
  }

  // Standard ('konditionen'): Anbieter mit verifizierten Mitgliedschafts-Infos zuerst,
  // dann nach Nähe zu Hannover, dann nach Angebotsanzahl und Alphabet.
  if (a.hasMembershipInfo !== b.hasMembershipInfo) {
    return a.hasMembershipInfo ? -1 : 1;
  }
  const da = a.minDistanceKm ?? 9999;
  const db = b.minDistanceKm ?? 9999;
  if (da !== db) return da - db;
  if (b.eventCount !== a.eventCount) return b.eventCount - a.eventCount;
  return a.name.localeCompare(b.name, 'de');
}

/**
 * Aggregiert alle regionalen Events (<= 175 km, nicht-WSDC) zu einer deduplizierten
 * Übersicht der bekannten Vereine, Tanzschulen und Veranstalter – direkt aus events.json.
 */
export function aggregateRegionalOrganizers(events: readonly WcsEvent[]): OrganizerSummary[] {
  interface Bucket {
    name: string;
    regionMap: Map<string, number>;
    regionKeys: Set<string>;
    minDistanceKm: number | null;
    categories: Set<EventCategory>;
    kursCount: number;
    partyCount: number;
    workshopCount: number;
    hasRecurring: boolean;
    membershipTexts: string[];
    membershipTextKeys: Set<string>;
    membershipSources: MembershipSourceLink[];
    membershipSourceUrls: Set<string>;
    priceHints: string[];
    priceHintKeys: Set<string>;
    website: string;
    fallbackUrl: string;
    events: WcsEvent[];
  }

  const buckets = new Map<string, Bucket>();

  for (const ev of events) {
    if (!isRegionalEvent(ev)) continue;
    const name = (ev.veranstalter || '').trim();
    if (!name) continue;
    const key = name.toLowerCase().replace(/\s+/g, ' ');

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        name,
        regionMap: new Map(),
        regionKeys: new Set(),
        minDistanceKm: null,
        categories: new Set(),
        kursCount: 0,
        partyCount: 0,
        workshopCount: 0,
        hasRecurring: false,
        membershipTexts: [],
        membershipTextKeys: new Set(),
        membershipSources: [],
        membershipSourceUrls: new Set(),
        priceHints: [],
        priceHintKeys: new Set(),
        website: '',
        fallbackUrl: '',
        events: [],
      };
      buckets.set(key, bucket);
    }

    bucket.events.push(ev);
    bucket.categories.add(ev.kategorie);
    if (ev.kategorie === 'kurs') bucket.kursCount += 1;
    if (ev.kategorie === 'party' || ev.inklParty === 'offen') bucket.partyCount += 1;
    if (ev.kategorie === 'workshop') bucket.workshopCount += 1;
    if (ev.wiederholung) bucket.hasRecurring = true;

    const cityName = extractCityShortName(ev);
    const dist = ev.distanceKm ?? 9999;
    if (cityName) {
      const existingDist = bucket.regionMap.get(cityName);
      if (existingDist === undefined || dist < existingDist) {
        bucket.regionMap.set(cityName, dist);
      }
    }
    if (ev.region) bucket.regionKeys.add(ev.region);

    if (ev.distanceKm !== null && ev.distanceKm !== undefined) {
      if (bucket.minDistanceKm === null || ev.distanceKm < bucket.minDistanceKm) {
        bucket.minDistanceKm = ev.distanceKm;
      }
    }

    const membershipText = (ev.mitgliedschaft || '').trim();
    if (membershipText) {
      const norm = membershipText.toLowerCase().replace(/\s+/g, ' ');
      if (!bucket.membershipTextKeys.has(norm)) {
        bucket.membershipTextKeys.add(norm);
        bucket.membershipTexts.push(membershipText);
      }
    }

    for (const src of parseMembershipSources(ev.mitgliedschaftQuelle)) {
      if (!bucket.membershipSourceUrls.has(src.url)) {
        bucket.membershipSourceUrls.add(src.url);
        bucket.membershipSources.push(src);
      }
    }

    const preis = (ev.preis || '').trim();
    if (preis) {
      const normPreis = preis.toLowerCase().replace(/\s+/g, ' ');
      if (!bucket.priceHintKeys.has(normPreis) && bucket.priceHints.length < 3) {
        bucket.priceHintKeys.add(normPreis);
        bucket.priceHints.push(preis);
      }
    }

    const links = getEventLinks(ev);
    if (!bucket.website && links.website) {
      bucket.website = links.website;
    }
    if (!bucket.fallbackUrl && (links.anmeldung || links.quelle)) {
      bucket.fallbackUrl = links.anmeldung || links.quelle;
    }
  }

  const summaries: OrganizerSummary[] = [];
  for (const bucket of buckets.values()) {
    const regions = [...bucket.regionMap.entries()]
      .sort((a, b) => (a[1] !== b[1] ? a[1] - b[1] : a[0].localeCompare(b[0], 'de')))
      .map(([label]) => label);
    const categories = CATEGORY_ORDER.filter((cat) => bucket.categories.has(cat));
    const mitgliedschaft = bucket.membershipTexts.join('\n\n');
    const hasMembershipInfo = Boolean(mitgliedschaft || bucket.membershipSources.length > 0);

    summaries.push({
      slug: buildOrganizerSlug(bucket.name),
      name: bucket.name,
      regions,
      regionKeys: [...bucket.regionKeys],
      minDistanceKm: bucket.minDistanceKm,
      categories,
      eventCount: bucket.events.length,
      kursCount: bucket.kursCount,
      partyCount: bucket.partyCount,
      workshopCount: bucket.workshopCount,
      hasRecurring: bucket.hasRecurring,
      hasMembershipInfo,
      mitgliedschaft,
      membershipSources: bucket.membershipSources,
      priceHints: bucket.priceHints,
      website: bucket.website || bucket.fallbackUrl,
      eventsUrl: `/?city=all&club=${encodeURIComponent(bucket.name)}#veranstaltungen`,
      events: bucket.events,
    });
  }

  return summaries.sort((a, b) => compareOrganizers(a, b, 'konditionen'));
}

/**
 * Filtert und sortiert die aggregierten Veranstalter gemäß Such-, Umkreis- und Angebotsfilter.
 */
export function filterOrganizers(
  organizers: readonly OrganizerSummary[],
  state: OrganizerFilterState,
): OrganizerSummary[] {
  const query = state.search.trim().toLowerCase();

  return organizers
    .filter((org) => {
      if (state.scope === 'membership' && !org.hasMembershipInfo) return false;
      if (state.scope === 'kurs' && org.kursCount === 0) return false;
      if (state.scope === 'party' && org.partyCount === 0) return false;
      if (state.scope === 'workshop' && org.workshopCount === 0) return false;

      if (state.maxRadius !== null) {
        if (org.minDistanceKm === null || org.minDistanceKm > state.maxRadius) return false;
      }

      if (query) {
        const haystack = [
          org.name,
          ...org.regions,
          org.mitgliedschaft,
          ...org.priceHints,
          ...org.events.map((ev) => `${ev.titel} ${ev.ort}`),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    })
    .sort((a, b) => compareOrganizers(a, b, state.sortBy));
}

export interface OrganizerCityOption {
  label: string;
  count: number;
  minDistanceKm: number;
}

/**
 * Liefert alle vorkommenden Orte einer Veranstalterliste samt Anbieter-Anzahl,
 * sortiert nach Nähe zu Hannover (und bei gleicher Entfernung alphabetisch).
 */
export function getOrganizerCityOptions(
  organizers: readonly OrganizerSummary[],
): OrganizerCityOption[] {
  const byCity = new Map<string, { count: number; minDistanceKm: number }>();

  for (const org of organizers) {
    const dist = org.minDistanceKm ?? 9999;
    const seenForOrg = new Set<string>();
    for (const region of org.regions) {
      const label = region.trim();
      if (!label || seenForOrg.has(label)) continue;
      seenForOrg.add(label);
      const existing = byCity.get(label);
      if (!existing) {
        byCity.set(label, { count: 1, minDistanceKm: dist });
      } else {
        existing.count += 1;
        if (dist < existing.minDistanceKm) existing.minDistanceKm = dist;
      }
    }
  }

  return [...byCity.entries()]
    .map(([label, info]) => ({
      label,
      count: info.count,
      minDistanceKm: info.minDistanceKm,
    }))
    .sort((a, b) =>
      a.minDistanceKm !== b.minDistanceKm
        ? a.minDistanceKm - b.minDistanceKm
        : a.label.localeCompare(b.label, 'de'),
    );
}

/**
 * Filtert eine Veranstalterliste nach einem ausgewählten Ort ('all' = alle Orte).
 */
export function filterOrganizersByCity(
  organizers: readonly OrganizerSummary[],
  city: string,
): OrganizerSummary[] {
  if (!city || city === 'all') return [...organizers];
  return organizers.filter((org) => org.regions.includes(city));
}

