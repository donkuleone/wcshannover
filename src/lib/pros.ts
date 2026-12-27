import type { BrandConfig } from '../brands/index.ts';
import { ACTIVE_BRAND } from './config.ts';
import { getTodayIso, isValidHttpUrl } from './events.ts';
import { detectEventCountryCode } from './geo.ts';
import type { PublicLocale } from './i18n.ts';
import { isProEvent } from './filter.ts';
import type { WcsEvent } from './types.ts';

export interface ProCoTeacher {
  slug: string;
  name: string;
  count: number;
}

export interface ProCommunityVoice {
  summaryDe: string;
  summaryEn: string;
  sourceLabel: string;
  sourceUrl: string;
}

export interface ProCuratedProfile {
  name?: string;
  homeBase?: string;
  wsdcDivision?: 'Champion' | 'All-Star' | 'Advanced';
  taglineDe?: string;
  taglineEn?: string;
  bioDe?: string;
  bioEn?: string;
  teachingFocus?: string[];
  communityVoices?: ProCommunityVoice[];
  sources?: string[];
  updatedAt?: string;
}

export interface ProProfilesPayload {
  updatedAt: string;
  profiles: Record<string, ProCuratedProfile>;
}

export interface ProSummary {
  slug: string;
  name: string;
  initials: string;
  searchText: string;
  eventCount: number;
  wsdcCount: number;
  proEventCount: number;
  workshopCount: number;
  countries: string[];
  hasDach: boolean;
  upcomingEvents: WcsEvent[];
  nextEvent: WcsEvent | null;
  coTeachers: ProCoTeacher[];
}

export interface ProRadarOptions {
  todayIso?: string;
}

const DACH_COUNTRIES = new Set(['DE', 'AT', 'CH']);

/**
 * Optionale Alias-Tabelle für bekannte Schreibvarianten.
 * Schlüssel = slugifizierte Variante, Wert = bevorzugter Anzeigename.
 */
const PRO_ALIAS_DISPLAY_NAMES: Record<string, string> = {
  'jerome-speck': 'Jérôme Speck',
  'lea-horner': 'Lea Hörner',
  'lea-hoerner': 'Lea Hörner',
  'raphael-pile': 'Raphaël Pile',
  'helene-and-matt': 'Hélène & Matt',
  'helene-matt': 'Hélène & Matt',
  'inga-kurcisa': 'Inga Kurciša',
};

/**
 * Normalisiert Text für Vergleiche/Suche: entfernt Akzente, konvertiert Umlaute, kleingeschrieben.
 */
export function normalizeProSearchText(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

/**
 * Erzeugt einen stabilen URL-Slug für einen Pro-/Trainer-Namen (inkl. Paare).
 */
export function buildProSlug(name: string): string {
  const cleaned = stripParenthetical(name);
  const normalized = normalizeProSearchText(cleaned)
    .replace(/\s*&\s*/g, '-and-')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-+/g, '-');
  return normalized || 'pro';
}

function stripParenthetical(raw: string): string {
  return String(raw || '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Erzeugt ein sauberes 1–2-stelliges Monogramm für die Avatar-Kreise (ohne Fotos).
 * Beispiele:
 *  - "Lea Hörner" -> "LH"
 *  - "Maxence Martin & Virginie Grondin" -> "MV"
 *  - "Sean & Alyssa McKeever" -> "SA"
 */
export function getProInitials(name: string): string {
  const clean = stripParenthetical(name);
  if (!clean) return 'P';

  if (clean.includes('&')) {
    const [left, right] = clean.split('&').map((s) => s.trim());
    const a = left?.[0] || '';
    const b = right?.[0] || '';
    const combined = `${a}${b}`.toUpperCase();
    return combined || 'P';
  }

  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Zerlegt das `trainer`-Feld sauber in deduplizierte Pro-/Paar-Einträge.
 * Bewahrt `&`-Paare absichtlich zusammen (z. B. "Sean & Alyssa McKeever",
 * "Hélène & Matt", "Paul Warden & Coleen Man"), damit keine kaputten Fragmente entstehen.
 */
export function parseProEntries(raw?: string): string[] {
  if (!raw) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of String(raw).split(/[,;|\n]+/)) {
    const stripped = stripParenthetical(part);
    if (!stripped) continue;

    const slug = buildProSlug(stripped);
    const displayName = PRO_ALIAS_DISPLAY_NAMES[slug] || stripped;
    const dedupeKey = buildProSlug(displayName);
    if (!dedupeKey || seen.has(dedupeKey)) continue;

    seen.add(dedupeKey);
    result.push(displayName);
  }
  return result;
}

/**
 * Liefert den lokalen Pfad zur Pro-Radar-Übersichts- oder Profilseite auf Sugar Push.
 * EN liegt auf Sugar Push im Root (`/pros/`), DE unter `/de/pros/`.
 */
export function getProRadarLocalPath(slug?: string, locale: PublicLocale = 'en'): string {
  const prefix =
    locale === 'de'
      ? '/de/pros'
      : locale === 'fr'
        ? '/fr/pros'
        : locale === 'pl'
          ? '/pl/pros'
          : '/pros';
  if (!slug) return `${prefix}/`;
  return `${prefix}/${encodeURIComponent(slug)}/`;
}

/**
 * Liefert die klickbare URL zu einem Pro-Profil unter Wahrung der Split-Indexing-Grenzen:
 * - Auf `sugarpush.dance`: relativer Pfad (`/pros/<slug>/`, `/de/pros/<slug>/`, `/fr/pros/<slug>/`, `/pl/pros/<slug>/`)
 * - Auf `wcs-hannover.de`: direkter Cross-Brand-Link zu `https://sugarpush.dance/...`
 */
export function getProRadarUrl(
  slug?: string,
  locale: PublicLocale = 'de',
  brand: BrandConfig = ACTIVE_BRAND,
): string {
  const path = getProRadarLocalPath(slug, locale);
  if (brand.id === 'sugarpush') return path;
  return `https://sugarpush.dance${path}`;
}

function getEventSortDate(ev: WcsEvent): string {
  return ev.datum || ev.endDatum || '9999-12-31';
}

function getProEventCountry(ev: WcsEvent): string {
  const code = detectEventCountryCode(
    ev.region || '',
    ev.regionLabel || '',
    ev.ort || '',
    ev.countryCode || '',
  );
  return code ? code.toUpperCase() : '';
}

export function isProEventVisible(ev: WcsEvent, todayIso: string): boolean {
  const status = String(ev.status || '').trim().toLowerCase();
  if (status !== 'aktiv' && status !== 'manuell') return false;
  const endOrStart = ev.endDatum || ev.datum || '';
  if (ev.wiederholung && String(ev.wiederholung).trim()) {
    return !ev.endDatum || ev.endDatum >= todayIso;
  }
  if (!endOrStart) return true;
  return endOrStart >= todayIso;
}

/**
 * Aggregiert alle sichtbaren, zukünftigen Events mit `trainer`-Angaben zu Pro-Profilen.
 */
export function aggregatePros(
  events: readonly WcsEvent[],
  options: ProRadarOptions = {},
): ProSummary[] {
  const todayIso = options.todayIso || getTodayIso();
  const visible = events.filter((ev) => isProEventVisible(ev, todayIso));

  interface Acc {
    slug: string;
    name: string;
    events: WcsEvent[];
    countries: Set<string>;
    coTeachers: Map<string, { slug: string; name: string; count: number }>;
  }

  const bySlug = new Map<string, Acc>();

  for (const ev of visible) {
    const entries = parseProEntries(ev.trainer);
    if (entries.length === 0) continue;

    const country = getProEventCountry(ev);
    const eventPros = entries.map((name) => ({ slug: buildProSlug(name), name }));

    for (const pro of eventPros) {
      let acc = bySlug.get(pro.slug);
      if (!acc) {
        acc = {
          slug: pro.slug,
          name: pro.name,
          events: [],
          countries: new Set(),
          coTeachers: new Map(),
        };
        bySlug.set(pro.slug, acc);
      } else if (pro.name.length > acc.name.length && PRO_ALIAS_DISPLAY_NAMES[pro.slug]) {
        acc.name = PRO_ALIAS_DISPLAY_NAMES[pro.slug];
      }

      if (!acc.events.some((e) => e.id === ev.id)) {
        acc.events.push(ev);
      }
      if (country) acc.countries.add(country);

      for (const other of eventPros) {
        if (other.slug === pro.slug) continue;
        const prev = acc.coTeachers.get(other.slug);
        if (prev) {
          prev.count += 1;
        } else {
          acc.coTeachers.set(other.slug, { slug: other.slug, name: other.name, count: 1 });
        }
      }
    }
  }

  const summaries: ProSummary[] = [];

  for (const acc of bySlug.values()) {
    const upcomingEvents = [...acc.events].sort((a, b) =>
      getEventSortDate(a).localeCompare(getEventSortDate(b)),
    );
    const countries = [...acc.countries].sort();
    const wsdcCount = upcomingEvents.filter((e) => Boolean(e.wsdc)).length;
    const proEventCount = upcomingEvents.filter((e) => isProEvent(e)).length;
    const workshopCount = upcomingEvents.filter(
      (e) => e.kategorie === 'workshop' || e.kategorie === 'festival',
    ).length;

    const coTeachers = [...acc.coTeachers.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );

    const searchParts = [
      acc.name,
      ...countries,
      ...upcomingEvents.map((e) => `${e.titel} ${e.ort || ''}`),
    ];

    summaries.push({
      slug: acc.slug,
      name: acc.name,
      initials: getProInitials(acc.name),
      searchText: normalizeProSearchText(searchParts.join(' ')),
      eventCount: upcomingEvents.length,
      wsdcCount,
      proEventCount,
      workshopCount,
      countries,
      hasDach: countries.some((c) => DACH_COUNTRIES.has(c)),
      upcomingEvents,
      nextEvent: upcomingEvents[0] || null,
      coTeachers,
    });
  }

  return summaries.sort(
    (a, b) =>
      b.eventCount - a.eventCount ||
      getEventSortDate(a.nextEvent || ({} as WcsEvent)).localeCompare(
        getEventSortDate(b.nextEvent || ({} as WcsEvent)),
      ) ||
      a.name.localeCompare(b.name),
  );
}

export function findProBySlug(
  pros: readonly ProSummary[],
  slug: string,
): ProSummary | undefined {
  const normalized = buildProSlug(slug);
  return pros.find((p) => p.slug === normalized);
}

/**
 * Erzeugt einen lesbaren Anzeigenamen aus einem Slug, falls ein kuratiertes Profil
 * aktuell keine kommenden Events mehr hat (z. B. "lea-hoerner" -> "Lea Hoerner").
 */
export function buildProSlugFallbackName(slug: string): string {
  return String(slug || '')
    .split('-')
    .filter(Boolean)
    .map((part) => (part === 'and' ? '&' : part[0].toUpperCase() + part.slice(1)))
    .join(' ');
}

/**
 * Ergänzt Pros aus `pro-profiles.json`, die aktuell 0 kommende Events haben,
 * damit ihre kuratierten Profilseiten, Links & SEO-Rankings dauerhaft erhalten bleiben.
 */
export function mergeCuratedPros(
  pros: readonly ProSummary[],
  curatedProfiles: Record<string, ProCuratedProfile>,
): ProSummary[] {
  const bySlug = new Set(pros.map((p) => p.slug));
  const merged = [...pros];

  for (const [slug, profile] of Object.entries(curatedProfiles || {})) {
    if (!slug || bySlug.has(slug)) continue;
    const name = profile?.name?.trim() || buildProSlugFallbackName(slug);
    merged.push({
      slug,
      name,
      initials: getProInitials(name),
      searchText: normalizeProSearchText(
        [name, profile?.homeBase || '', profile?.taglineDe || '', profile?.taglineEn || ''].join(' '),
      ),
      eventCount: 0,
      wsdcCount: 0,
      proEventCount: 0,
      workshopCount: 0,
      countries: [],
      hasDach: Boolean(
        profile?.homeBase && /(deutschland|germany|österreich|austria|schweiz|switzerland)/i.test(profile.homeBase),
      ),
      upcomingEvents: [],
      nextEvent: null,
      coTeachers: [],
    });
  }

  return merged;
}

/**
 * Bestimmt eine sinnvolle Fallback-URL für ein Event, falls keine Detailseite existiert.
 */
export function getProEventExternalUrl(ev: WcsEvent): string {
  if (isValidHttpUrl(ev.website)) return ev.website!.trim();
  if (isValidHttpUrl(ev.anmeldung)) return ev.anmeldung!.trim();
  if (isValidHttpUrl(ev.quelle)) return ev.quelle!.trim();
  return '';
}
