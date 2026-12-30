import type { BrandConfig } from '../brands/index.ts';
import { ACTIVE_BRAND } from './config.ts';
import { getTodayIso, isValidHttpUrl } from './events.ts';
import { detectEventCountryCode } from './geo.ts';
import type { PublicLocale } from './i18n.ts';
import { isProEvent } from './filter.ts';
import type { WcsEvent } from './types.ts';
import type { WsdcPointsSummary } from './wsdcPoints.ts';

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

export interface ProVideoHighlight {
  title: string;
  url: string;
  year?: string;
  kind?: 'recent' | 'classic';
  duration?: string;
}

export interface ProCuratedProfile {
  name?: string;
  homeBase?: string;
  wsdcDivision?: 'Champion' | 'All-Star' | 'Advanced';
  wsdcSummary?: WsdcPointsSummary;
  taglineDe?: string;
  taglineEn?: string;
  bioDe?: string;
  bioEn?: string;
  teachingFocus?: string[];
  communityVoices?: ProCommunityVoice[];
  videoHighlights?: ProVideoHighlight[];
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
  teachingPartners: ProCoTeacher[];
  coTeachers: ProCoTeacher[];
}

export interface ProRadarOptions {
  todayIso?: string;
}

const DACH_COUNTRIES = new Set(['DE', 'AT', 'CH']);

/**
 * Optionale Alias-Tabelle für bekannte Schreib- und Namensvarianten (Einzelpersonen).
 * Schlüssel = slugifizierte Variante, Wert = bevorzugter Anzeigename.
 */
const PRO_ALIAS_DISPLAY_NAMES: Record<string, string> = {
  'jerome-speck': 'Jérôme Speck',
  'lea-horner': 'Lea Hörner',
  'lea-hoerner': 'Lea Hörner',
  'raphael-pile': 'Raphaël Pile',
  'inga-kurcisa': 'Inga Kurciša',
  'joao-parada': 'João Parada',
  'dianeva-poirson': 'Dianéva Poirson',
  'joelle-navarre': 'Joëlle Navarre',
  'christopher-piffel': 'Chris Piffel',
  'stella-maria-schletterer': 'Stella Schletterer',
  'alyssa-glanville': 'Alyssa McKeever',
  'maddy-platts': 'Maddy Skinner',
  'madeleine-platts': 'Maddy Skinner',
  'zack-skinner': 'Zac Skinner',
  'zac-skinner': 'Zac Skinner',
  'zachary-skinner': 'Zac Skinner',
  'tschen-wang': 'Tschen Fung Wang',
  'ardena-gojani': 'Ardena Neumayr',
  'agnieszka-powell': 'Aggie Powell',
  'aggi-powell': 'Aggie Powell',
  'stella-noldin': 'Stella Schletterer',
  'stella-maria-noldin': 'Stella Schletterer',
  'chris-dumond': 'Christopher Dumond',
  'kyle-fitzgerald': 'Kyle FitzGerald',
};

/**
 * Verifizierte Auflösungen für bekannte Paare, die in Event-Lineups oft nur mit
 * Vornamen, Spitznamen oder Geburtsnamen auftauchen.
 * Schlüssel = slugifizierter Paar-String, Wert = volle Einzelnamen in Team-Reihenfolge.
 */
const PRO_PAIR_SPLIT_OVERRIDES: Record<string, readonly string[]> = {
  'sean-and-alyssa-mckeever': ['Sean McKeever', 'Alyssa McKeever'],
  'sean-mckeever-and-alyssa-glanville': ['Sean McKeever', 'Alyssa McKeever'],
  'markus-and-tren': ['Markus Smith', 'Tren Veal'],
  'helene-and-matt': ['Hélène Mickle', 'Matt Mickle'],
  'helene-matt': ['Hélène Mickle', 'Matt Mickle'],
  'joel-and-chantelle': ['Joel Torgeson', 'Chantelle Pianetta'],
  'keerigan-and-mia': ['Keerigan Rudd', 'Mia Primavera'],
  'jesse-and-ariel': ['Jesse Lopez', 'Ariel Peck'],
  'tuomas-and-reetta': ['Tuomas Sillanpää', 'Reetta Koivuniemi'],
  'conny-and-dado': ['Conny Ibrakovic', 'Dado Ibrakovic'],
  'flo-and-michelle': ['Florian Gräbe', 'Michelle Braun'],
  'joao-and-nana': ['João Parada', 'Savana Barreau'],
  'teddy-and-dianeva': ['Teddy Sanchez', 'Dianéva Poirson'],
  'bret-and-joelle': ['Bret Navarre', 'Joëlle Navarre'],
  'philippe-and-florencia': ['Philippe Amar', 'Florencia Diaz'],
  'joshua-and-rachel': ['Joshua Schubert', 'Rachel Schubert'],
  'kyle-and-melodie': ['Kyle FitzGerald', 'Melodie Paletta'],
  'lionel-and-amandine': ['Lionel Giannone', 'Amandine Giannone'],
  'zac-and-maddy': ['Zac Skinner', 'Maddy Skinner'],
  'zac-skinner-and-maddy-platts': ['Zac Skinner', 'Maddy Skinner'],
  'zack-and-maddy-skinner': ['Zac Skinner', 'Maddy Skinner'],
  'wiltrud-and-jason': ['Wiltrud Schneider', 'Jason Cheung'],
  'alexandre-and-christelle': ['Alexandre Peducasse', 'Christelle Antenucci'],
  'ludovic-and-karin': ['Ludovic Pelegrin', 'Karin Kakun'],
  'zsolt-and-timea': ['Zsolt Vajda', 'Timea Gombos'],
  'jerome-and-aymie': ['Jérôme Fernandez', 'Aymeline Felmy'],
  'arnaud-and-marina': ['Arnaud Perga', 'Marina Motronenko'],
  'guillaume-and-barbara': ['Guillaume Perez', 'Barbara Oliva Lanza'],
  'olivier-and-natasha': ['Olivier Harouard', 'Natasha Devyatkina'],
  'chris-and-alexis': ['Christopher Dumond', 'Alexis Garrish'],
};

export interface ProMember {
  slug: string;
  name: string;
}

export interface ProGroup {
  members: ProMember[];
}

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

function normalizeSingleProMember(rawName: string): ProMember | null {
  const stripped = stripParenthetical(rawName);
  if (!stripped) return null;
  const slug = buildProSlug(stripped);
  if (!slug || slug === 'pro') return null;
  const displayName = PRO_ALIAS_DISPLAY_NAMES[slug] || stripped;
  const canonicalSlug = buildProSlug(displayName);
  return { slug: canonicalSlug, name: displayName };
}

/**
 * Zerlegt einen einzelnen Team-Eintrag (z. B. "Maxime & Torri Zzaoui") in Einzelnamen
 * unter Berücksichtigung verifizierter Paar-Overrides und Nachnamensvererbung.
 * Unaufgelöste reine Vornamens-Paare (z. B. "Wiltrud & Jason") bleiben sicher zusammen,
 * damit keine kaputten Ein-Wort-Profile entstehen.
 */
function splitProTeamNames(rawEntry: string): string[] {
  const stripped = stripParenthetical(rawEntry);
  if (!stripped) return [];

  const entrySlug = buildProSlug(stripped);
  const override = PRO_PAIR_SPLIT_OVERRIDES[entrySlug];
  if (override) {
    return [...override];
  }

  const hasSeparator = /\s*&\s*|\s+(?:and|und|\+)\s+/i.test(stripped);
  if (!hasSeparator) {
    return [stripped];
  }

  const rawParts = stripped
    .split(/\s*&\s*|\s+(?:and|und|\+)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);

  if (rawParts.length < 2) {
    return [stripped];
  }

  const lastWords = rawParts[rawParts.length - 1].split(/\s+/).filter(Boolean);
  const inheritedSurname = lastWords.length >= 2 ? lastWords[lastWords.length - 1] : '';

  const expanded = rawParts.map((part) => {
    const words = part.split(/\s+/).filter(Boolean);
    if (words.length === 1 && inheritedSurname) {
      return `${part} ${inheritedSurname}`;
    }
    return part;
  });

  // Sicherheitsnetz: Wenn nach der Nachnamensvererbung noch ein reiner Vorname übrig ist,
  // lieber als Paar behalten statt ein mehrdeutiges Vornamens-Profil zu erzeugen.
  if (expanded.some((name) => name.split(/\s+/).filter(Boolean).length < 2)) {
    return [stripped];
  }

  return expanded;
}

/**
 * Zerlegt das `trainer`-Feld in Teaching-Gruppen (`ProGroup[]`).
 * Die Team-Semantik von `&` bleibt in jeder Gruppe erhalten (z. B. `[[X, Y], [Z]]`),
 * sodass Events weiterhin anzeigen können, wer **zusammen** unterrichtet — während
 * jedes Mitglied seinen eigenen Einzel-Slug für das Pro-Radar erhält.
 */
export function parseProGroups(raw?: string): ProGroup[] {
  if (!raw) return [];
  const groups: ProGroup[] = [];
  const seenTeamKeys = new Set<string>();

  for (const part of String(raw).split(/[,;|\n]+/)) {
    const stripped = stripParenthetical(part);
    if (!stripped) continue;

    const memberNames = splitProTeamNames(stripped);
    const members: ProMember[] = [];
    const seenInGroup = new Set<string>();

    for (const memberName of memberNames) {
      const member = normalizeSingleProMember(memberName);
      if (!member || seenInGroup.has(member.slug)) continue;
      seenInGroup.add(member.slug);
      members.push(member);
    }

    if (members.length === 0) continue;
    const teamKey = members.map((m) => m.slug).join('&');
    if (seenTeamKeys.has(teamKey)) continue;
    seenTeamKeys.add(teamKey);
    groups.push({ members });
  }

  return groups;
}

/**
 * Zerlegt das `trainer`-Feld sauber in deduplizierte Einzel-Pro-Namen.
 * Paare mit `&` werden auf Einzelpersonen aufgesplittet (inkl. Nachnamensvererbung),
 * damit jede Person ihr eigenes Profil, vollständige Event-Zahlen und Co-Teacher erhält.
 */
export function parseProEntries(raw?: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const group of parseProGroups(raw)) {
    for (const member of group.members) {
      if (seen.has(member.slug)) continue;
      seen.add(member.slug);
      result.push(member.name);
    }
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
  if (String(ev.kategorie || '').trim().toLowerCase() === 'kurs') return false;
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
    teachingPartners: Map<string, ProCoTeacher>;
    coTeachers: Map<string, ProCoTeacher>;
  }

  const bySlug = new Map<string, Acc>();

  for (const ev of visible) {
    const groups = parseProGroups(ev.trainer);
    if (groups.length === 0) continue;

    const country = getProEventCountry(ev);
    const eventProsMap = new Map<string, ProMember>();
    const partnerPairsBySlug = new Map<string, Map<string, ProMember>>();

    for (const group of groups) {
      for (const member of group.members) {
        if (!eventProsMap.has(member.slug)) {
          eventProsMap.set(member.slug, member);
        }
      }
      if (group.members.length >= 2) {
        for (const member of group.members) {
          let partnerMap = partnerPairsBySlug.get(member.slug);
          if (!partnerMap) {
            partnerMap = new Map();
            partnerPairsBySlug.set(member.slug, partnerMap);
          }
          for (const partner of group.members) {
            if (partner.slug === member.slug) continue;
            if (!partnerMap.has(partner.slug)) {
              partnerMap.set(partner.slug, partner);
            }
          }
        }
      }
    }

    const eventPros = [...eventProsMap.values()];

    for (const pro of eventPros) {
      let acc = bySlug.get(pro.slug);
      if (!acc) {
        acc = {
          slug: pro.slug,
          name: pro.name,
          events: [],
          countries: new Set(),
          teachingPartners: new Map(),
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

      const partnersForEvent = partnerPairsBySlug.get(pro.slug);
      if (partnersForEvent) {
        for (const partner of partnersForEvent.values()) {
          const prev = acc.teachingPartners.get(partner.slug);
          if (prev) {
            prev.count += 1;
          } else {
            acc.teachingPartners.set(partner.slug, {
              slug: partner.slug,
              name: partner.name,
              count: 1,
            });
          }
        }
      }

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

    const teachingPartners = [...acc.teachingPartners.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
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
      teachingPartners,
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
  const merged = pros.map((pro) => {
    const curatedName = curatedProfiles?.[pro.slug]?.name?.trim();
    if (!curatedName || curatedName === pro.name) return pro;
    const normalizedCurated = normalizeProSearchText(curatedName);
    const searchText = pro.searchText.includes(normalizedCurated)
      ? pro.searchText
      : `${pro.searchText} ${normalizedCurated}`.trim();
    return {
      ...pro,
      name: curatedName,
      initials: getProInitials(curatedName),
      searchText,
    };
  });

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
      teachingPartners: [],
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

/**
 * Extrahiert die 11-stellige YouTube-Video-ID aus gängigen URL-Formaten
 * (`watch?v=`, `youtu.be/`, `shorts/`, `embed/`) für die 2-Klick-Lösung
 * via `youtube-nocookie.com`. Liefert `null` für andere URLs.
 */
export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const u = new URL(String(rawUrl || '').trim());
    const host = u.hostname.toLowerCase().replace(/^www\./, '').replace(/^m\./, '');
    let candidate = '';
    if (host === 'youtu.be') {
      candidate = u.pathname.replace(/^\/+/, '').split('/')[0] || '';
    } else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
      if (u.pathname === '/watch') {
        candidate = u.searchParams.get('v') || '';
      } else {
        const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/);
        candidate = m?.[1] || '';
      }
    }
    return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
  } catch {
    return null;
  }
}

/**
 * Verifizierte Spitznamen-, Rufnamen- und Geburtsnamen-Aliase für die WSDC Registry
 * (live geprüft am 30.12.2026 gegen `lookup2020/find` und kuratierte Bios).
 */
const PRO_WSDC_REGISTRY_ALIASES: Record<string, readonly string[]> = {
  'kenneth-rutland': ['Ken Rutland'], // #12638, Champion 2026
  'kp-rutland': ['Ken Rutland'], // #12638, Champion 2026
  'nick-king': ['Nicholas King'], // #3961, Champion 2026
  'lizzy-spann': ['Elizabeth Spann'], // #10719, Champion 2026
  'cameo-mchenry': ['Cameo Cross'], // #5748, Champion 2026
  'tashina-beckmann-king': ['Tashina Beckmann'], // #7358, Champion 2026
  'lemery-rollinscott': ['Lemery Rollins'], // #6612, Champion 2026
  'gregory-rollinscott': ['Gregory Scott'], // #3390, Champion 2024
  'giulia-kohlrusch': ['Giulia Rusch'], // #11956, All-Star 2026
  'dani-mullin-darasz': ['Dani Darasz'], // #8593, All-Star 2026
  'manuel-ibirocay': ['Ibirocay Alsen'], // #9058, All-Star 2026
  'nastia-lion': ['Anastasia Lokshina'], // #9110, All-Star 2026
  'mejrem-imer': ['Mejrem Halidovic'], // #12180, Advanced 2026
  'abi-vogels': ['Abigail Vogels'], // #12720, All-Star 2026
  'tren-veal': ['Trendlyon Veal'], // #5372, Champion 2026
};

/**
 * Verifizierte WSDC-IDs ausschließlich für Fälle mit echten Namensvettern oder
 * Bindestrich-/Tippfehler-Abweichungen in der WSDC Registry (live geprüft am 30.12.2026).
 * Eine manuelle Admin-Entscheidung (`wsdc_id = 0` oder andere ID in D1) hat immer Vorrang.
 */
export const PRO_VERIFIED_WSDC_IDS: Record<string, number> = {
  'emily-huang': 16071, // Emily J. Huang (Champion 2026; grenzt ab von #6328 Newcomer 0 Pts)
  'jessica-mccurdy': 1584, // Jessica Cox (Champion, Hall of Fame; grenzt ab von #19885 Novice)
  'matt-davis': 10894, // Matthew Davis (All-Star 2026; grenzt ab von #23562 Intermediate)
  'jp-masson': 9229, // John-Paul Masson (All-Star 2026; Bindestrich-Vorname in Registry)
  'jean-nicolas-winter': 14904, // Jean-Nicola Winter (All-Star 2026; ohne Schluss-"s" in Registry)
};

/**
 * Liefert bekannte Namensvarianten / Geburtsnamen für einen Pro-Slug
 * (z. B. `alyssa-mckeever` → `['Alyssa McKeever', 'Alyssa Glanville']`),
 * damit die WSDC-Suche auch verheiratete oder umbenannte Pros findet.
 */
export function getProWsdcSearchAliases(slug: string, displayName: string): string[] {
  const targetSlug = String(slug || '').trim().toLowerCase();
  const seen = new Set<string>();
  const aliases: string[] = [];

  const add = (raw: string) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    aliases.push(clean);
  };

  add(displayName);
  const registryAliases = PRO_WSDC_REGISTRY_ALIASES[targetSlug];
  if (registryAliases) {
    for (const a of registryAliases) add(a);
  }
  const targetDisplayNorm = normalizeProSearchText(displayName);

  for (const [aliasSlug, canonical] of Object.entries(PRO_ALIAS_DISPLAY_NAMES)) {
    if (
      buildProSlug(canonical) === targetSlug ||
      normalizeProSearchText(canonical) === targetDisplayNorm
    ) {
      add(canonical);
      add(buildProSlugFallbackName(aliasSlug));
    }
  }

  // Bei bekannten Paar-Overrides (z. B. "Sean McKeever & Alyssa Glanville")
  for (const [pairKey, members] of Object.entries(PRO_PAIR_SPLIT_OVERRIDES)) {
    const memberIdx = members.findIndex(
      (m) =>
        buildProSlug(m) === targetSlug || normalizeProSearchText(m) === targetDisplayNorm,
    );
    if (memberIdx === -1) continue;
    add(members[memberIdx]);
    const parts = pairKey.split('-and-');
    if (parts.length === 2 && parts[memberIdx]) {
      const partName = buildProSlugFallbackName(parts[memberIdx]);
      if (partName.includes(' ')) add(partName);
    }
  }

  return aliases;
}

