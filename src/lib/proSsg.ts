import type { BrandConfig } from '../brands/index.ts';
import { isValidHttpUrl } from './events.ts';
import { formatCityDisplayName } from './geo.ts';
import { escapeHtml } from './mailHtml.ts';
import {
  getProRadarLocalPath,
  type ProCuratedProfile,
  type ProSummary,
} from './pros.ts';
import { getEventDetailPath } from './seo.ts';

export type ProSsgLocale = 'de' | 'en' | 'fr' | 'pl';

export interface ProProfileTranslationEntry {
  tagline?: string;
  bio?: string;
  teachingFocus?: string[];
}

export interface ProSsgRenderParams {
  pro: ProSummary;
  locale: ProSsgLocale;
  brand: BrandConfig;
  canonicalUrl: string;
  description: string;
  curated?: ProCuratedProfile;
  translation?: ProProfileTranslationEntry;
  backLabel: string;
  backHref: string;
  maxUpcomingEvents?: number;
  maxPartners?: number;
  maxLineupPeers?: number;
  resolveEventPath?: (ev: ProSummary['upcomingEvents'][number]) => string | null;
}

interface ProSsgCopy {
  homeBase: string;
  wsdcDivision: string;
  upcomingEventsCount: (count: number) => string;
  countriesCount: (count: number) => string;
  wsdcCount: (count: number) => string;
  aboutHeading: (name: string) => string;
  focusHeading: string;
  teachingPartnersHeading: string;
  lineupPeersHeading: string;
  upcomingHeading: (name: string) => string;
  nextStopLabel: string;
  moreEventsNote: (count: number) => string;
  noUpcomingEvents: string;
  communityVoicesHeading: string;
  jobTitle: string;
  homeBreadcrumb: string;
  prosBreadcrumb: string;
  homePath: string;
  prosPath: string;
}

const COPY_BY_LOCALE: Record<ProSsgLocale, ProSsgCopy> = {
  de: {
    homeBase: 'Standort',
    wsdcDivision: 'WSDC Division',
    upcomingEventsCount: (n) => (n === 1 ? '1 kommender Termin' : `${n} kommende Termine`),
    countriesCount: (n) => (n === 1 ? '1 Land' : `${n} Länder`),
    wsdcCount: (n) => `${n} WSDC`,
    aboutHeading: (name) => `Über ${name}`,
    focusHeading: 'Unterrichtsschwerpunkte',
    teachingPartnersHeading: 'Unterrichtet zusammen mit',
    lineupPeersHeading: 'Häufig zusammen auf dem Lineup',
    upcomingHeading: (name) => `Kommende West-Coast-Swing-Termine mit ${name}`,
    nextStopLabel: 'Nächster Termin',
    moreEventsNote: (n) => `+ ${n} weitere Termine`,
    noUpcomingEvents:
      'Aktuell sind keine kommenden Termine hinterlegt – schau bald wieder vorbei für neue Workshops und Festivals.',
    communityVoicesHeading: 'Stimmen aus der Community',
    jobTitle: 'West Coast Swing Instructor & Pro',
    homeBreadcrumb: 'Startseite',
    prosBreadcrumb: 'Pros',
    homePath: '/de/',
    prosPath: '/de/pros/',
  },
  en: {
    homeBase: 'Based in',
    wsdcDivision: 'WSDC Division',
    upcomingEventsCount: (n) => (n === 1 ? '1 upcoming event' : `${n} upcoming events`),
    countriesCount: (n) => (n === 1 ? '1 country' : `${n} countries`),
    wsdcCount: (n) => `${n} WSDC`,
    aboutHeading: (name) => `About ${name}`,
    focusHeading: 'Teaching focus',
    teachingPartnersHeading: 'Teaching together with',
    lineupPeersHeading: 'Often on the same lineup',
    upcomingHeading: (name) => `Upcoming West Coast Swing events with ${name}`,
    nextStopLabel: 'Next stop',
    moreEventsNote: (n) => `+ ${n} more events`,
    noUpcomingEvents:
      'No upcoming events are currently listed – check back soon for new workshops and festivals.',
    communityVoicesHeading: 'Community voices',
    jobTitle: 'West Coast Swing Instructor & Pro',
    homeBreadcrumb: 'Home',
    prosBreadcrumb: 'Pros',
    homePath: '/',
    prosPath: '/pros/',
  },
  fr: {
    homeBase: 'Basé à',
    wsdcDivision: 'Division WSDC',
    upcomingEventsCount: (n) => (n === 1 ? '1 événement à venir' : `${n} événements à venir`),
    countriesCount: (n) => (n === 1 ? '1 pays' : `${n} pays`),
    wsdcCount: (n) => `${n} WSDC`,
    aboutHeading: (name) =>
      /^[aeiouàâéèêëîïôùûüÿh]/i.test(name.trim()) ? `À propos d’${name}` : `À propos de ${name}`,
    focusHeading: 'Spécialités',
    teachingPartnersHeading: 'Enseigne avec',
    lineupPeersHeading: 'Souvent sur le même lineup',
    upcomingHeading: (name) => `Prochains événements West Coast Swing avec ${name}`,
    nextStopLabel: 'Prochaine étape',
    moreEventsNote: (n) => `+ ${n} autres événements`,
    noUpcomingEvents:
      'Aucun événement à venir n’est actuellement répertorié – revenez bientôt pour de nouveaux workshops et festivals.',
    communityVoicesHeading: 'Voix de la communauté',
    jobTitle: 'Instructeur & Pro West Coast Swing',
    homeBreadcrumb: 'Accueil',
    prosBreadcrumb: 'Pros',
    homePath: '/fr/',
    prosPath: '/fr/pros/',
  },
  pl: {
    homeBase: 'Baza',
    wsdcDivision: 'Dywizja WSDC',
    upcomingEventsCount: (n) => {
      if (n === 1) return '1 nadchodzące wydarzenie';
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return `${n} nadchodzące wydarzenia`;
      }
      return `${n} nadchodzących wydarzeń`;
    },
    countriesCount: (n) => {
      if (n === 1) return '1 kraj';
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
        return `${n} kraje`;
      }
      return `${n} krajów`;
    },
    wsdcCount: (n) => `${n} WSDC`,
    aboutHeading: (name) => `Profil: ${name}`,
    focusHeading: 'Specjalizacje',
    teachingPartnersHeading: 'Uczy razem z',
    lineupPeersHeading: 'Często razem na lineupie',
    upcomingHeading: (name) => `Nadchodzące wydarzenia West Coast Swing: ${name}`,
    nextStopLabel: 'Następny przystanek',
    moreEventsNote: (n) => `+ ${n} kolejnych wydarzeń`,
    noUpcomingEvents:
      'Aktualnie brak zaplanowanych wydarzeń – zajrzyj ponownie wkrótce po nowe warsztaty i festiwale.',
    communityVoicesHeading: 'Opinie społeczności',
    jobTitle: 'Instruktor i Pro West Coast Swing',
    homeBreadcrumb: 'Strona główna',
    prosBreadcrumb: 'Pros',
    homePath: '/pl/',
    prosPath: '/pl/pros/',
  },
};

function resolveLocalizedTagline(
  locale: ProSsgLocale,
  description: string,
  curated?: ProCuratedProfile,
  translation?: ProProfileTranslationEntry,
): string {
  if (locale === 'fr' || locale === 'pl') {
    return (translation?.tagline || '').trim() || description;
  }
  if (locale === 'de') {
    return (curated?.taglineDe || '').trim() || description;
  }
  return (curated?.taglineEn || '').trim() || description;
}

function resolveLocalizedBio(
  locale: ProSsgLocale,
  curated?: ProCuratedProfile,
  translation?: ProProfileTranslationEntry,
): string {
  if (locale === 'fr' || locale === 'pl') {
    return (translation?.bio || '').trim();
  }
  if (locale === 'de') {
    return (curated?.bioDe || curated?.bioEn || '').trim();
  }
  return (curated?.bioEn || curated?.bioDe || '').trim();
}

function resolveLocalizedFocus(
  locale: ProSsgLocale,
  curated?: ProCuratedProfile,
  translation?: ProProfileTranslationEntry,
): string[] {
  if (locale === 'fr' || locale === 'pl') {
    const trFocus = Array.isArray(translation?.teachingFocus)
      ? translation.teachingFocus.map((s) => String(s || '').trim()).filter(Boolean)
      : [];
    if (trFocus.length > 0) return trFocus;
    // Fallback to short shared English focus keywords only when untranslated
    return [];
  }
  return Array.isArray(curated?.teachingFocus)
    ? curated.teachingFocus.map((s) => String(s || '').trim()).filter(Boolean)
    : [];
}

function formatStaticEventLocation(
  ev: ProSummary['upcomingEvents'][number],
): string {
  return formatCityDisplayName(ev.region, ev.regionLabel) || ev.ort || '';
}

/**
 * Generates semantic, crawlable static HTML for a Pro profile page inside `<div id="app">`.
 * Preact seamlessly replaces `#app` on hydration with the interactive Tourline view.
 */
export function buildProProfileStaticHtml(params: ProSsgRenderParams): string {
  const {
    pro,
    locale,
    brand,
    description,
    curated,
    translation,
    backLabel,
    backHref,
    maxUpcomingEvents = 25,
    maxPartners = 10,
    maxLineupPeers = 12,
    resolveEventPath,
  } = params;

  const copy = COPY_BY_LOCALE[locale];
  const nameEsc = escapeHtml(pro.name);
  const tagline = resolveLocalizedTagline(locale, description, curated, translation);
  const bio = resolveLocalizedBio(locale, curated, translation);
  const focus = resolveLocalizedFocus(locale, curated, translation);
  const homeBase = String(curated?.homeBase || '').trim();
  const wsdcDivision = String(curated?.wsdcDivision || '').trim();

  const metaParts: string[] = [];
  if (homeBase) metaParts.push(`${copy.homeBase}: ${homeBase}`);
  if (wsdcDivision) metaParts.push(`${copy.wsdcDivision}: ${wsdcDivision}`);
  if (pro.eventCount > 0) metaParts.push(copy.upcomingEventsCount(pro.eventCount));
  if (pro.countries.length > 0) metaParts.push(copy.countriesCount(pro.countries.length));
  if (pro.wsdcCount > 0) metaParts.push(copy.wsdcCount(pro.wsdcCount));

  const nextEvent = pro.upcomingEvents[0] ?? null;
  let nextStopHtml = '';
  if (nextEvent) {
    const city = formatStaticEventLocation(nextEvent);
    const date = nextEvent.datum && /^\d{4}-\d{2}-\d{2}$/.test(nextEvent.datum) ? nextEvent.datum : '';
    const locationPart = [city, date].filter(Boolean).join(', ');
    const summary = locationPart
      ? `${copy.nextStopLabel}: ${locationPart} – ${nextEvent.titel}.`
      : `${copy.nextStopLabel}: ${nextEvent.titel}.`;
    nextStopHtml = `<p>${escapeHtml(summary)}</p>`;
  }

  const sections: string[] = [
    `<header><h1>${nameEsc}</h1><p>${escapeHtml(tagline)}</p>${
      metaParts.length > 0 ? `<p>${escapeHtml(metaParts.join(' · '))}</p>` : ''
    }${nextStopHtml}</header>`,
  ];

  if (curated?.wsdcSummary) {
    const wsdc = curated.wsdcSummary;
    const roleLine = (r: NonNullable<typeof wsdc.secondary>) => {
      const roleLabel = r.role === 'leader' ? 'Leader' : 'Follower';
      const divLabel = r.highestDivisionName || r.required;
      const ptsLabel = `${r.highestPoints} ${r.highestPoints === 1 ? 'Pt' : 'Pts'}`;
      const divBreakdown = r.divisions.map((d) => `${d.name}: ${d.points}`).join(', ');
      return `<li><strong>${escapeHtml(roleLabel)}:</strong> ${escapeHtml(divLabel)} (${escapeHtml(ptsLabel)})${
        divBreakdown ? ` — ${escapeHtml(divBreakdown)}` : ''
      }</li>`;
    };
    const wsdcHeading =
      locale === 'de'
        ? 'WSDC-Punktestand'
        : locale === 'fr'
          ? 'Points WSDC'
          : locale === 'pl'
            ? 'Punkty WSDC'
            : 'WSDC Points';
    const items = [roleLine(wsdc.primary), ...(wsdc.secondary ? [roleLine(wsdc.secondary)] : [])].join('');
    sections.push(
      `<section data-wsdc-summary="true"><h2>${escapeHtml(wsdcHeading)} (WSDC #${wsdc.wsdcId})</h2><ul>${items}</ul></section>`,
    );
  }

  if (bio) {
    sections.push(
      `<section><h2>${escapeHtml(copy.aboutHeading(pro.name))}</h2><p>${escapeHtml(bio)}</p></section>`,
    );
  }

  if (focus.length > 0) {
    const focusItems = focus.map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    sections.push(
      `<section><h2>${escapeHtml(copy.focusHeading)}</h2><ul>${focusItems}</ul></section>`,
    );
  }

  const partnerSlugs = new Set(pro.teachingPartners.map((p) => p.slug));
  const lineupPeers = pro.coTeachers.filter((co) => !partnerSlugs.has(co.slug));

  if (pro.teachingPartners.length > 0) {
    const items = pro.teachingPartners
      .slice(0, maxPartners)
      .map(
        (partner) =>
          `<li><a href="${escapeHtml(getProRadarLocalPath(partner.slug, locale))}">${escapeHtml(partner.name)}</a> (${partner.count}×)</li>`,
      )
      .join('');
    sections.push(
      `<section><h2>${escapeHtml(copy.teachingPartnersHeading)}</h2><ul>${items}</ul></section>`,
    );
  }

  if (lineupPeers.length > 0) {
    const items = lineupPeers
      .slice(0, maxLineupPeers)
      .map(
        (co) =>
          `<li><a href="${escapeHtml(getProRadarLocalPath(co.slug, locale))}">${escapeHtml(co.name)}</a> (${co.count}×)</li>`,
      )
      .join('');
    sections.push(
      `<section><h2>${escapeHtml(copy.lineupPeersHeading)}</h2><ul>${items}</ul></section>`,
    );
  }

  if (pro.upcomingEvents.length > 0) {
    const shownEvents = pro.upcomingEvents.slice(0, maxUpcomingEvents);
    const items = shownEvents
      .map((ev) => {
        const path = resolveEventPath
          ? resolveEventPath(ev)
          : getEventDetailPath(ev, locale, brand);
        const titleHtml = path
          ? `<a href="${escapeHtml(path)}">${escapeHtml(ev.titel)}</a>`
          : escapeHtml(ev.titel);
        const datePrefix =
          ev.datum && /^\d{4}-\d{2}-\d{2}$/.test(ev.datum)
            ? `<time datetime="${escapeHtml(ev.datum)}">${escapeHtml(ev.datum)}</time> – `
            : '';
        const meta: string[] = [];
        const city = formatStaticEventLocation(ev);
        if (city) meta.push(city);
        if (ev.wsdc) meta.push('WSDC');
        const suffix = meta.length > 0 ? ` (${escapeHtml(meta.join(' · '))})` : '';
        return `<li>${datePrefix}${titleHtml}${suffix}</li>`;
      })
      .join('');
    const extraCount = pro.upcomingEvents.length - shownEvents.length;
    const moreNote =
      extraCount > 0 ? `<p>${escapeHtml(copy.moreEventsNote(extraCount))}</p>` : '';
    sections.push(
      `<section><h2>${escapeHtml(copy.upcomingHeading(pro.name))}</h2><ul>${items}</ul>${moreNote}</section>`,
    );
  } else {
    sections.push(
      `<section><h2>${escapeHtml(copy.upcomingHeading(pro.name))}</h2><p>${escapeHtml(copy.noUpcomingEvents)}</p></section>`,
    );
  }

  if ((locale === 'de' || locale === 'en') && Array.isArray(curated?.communityVoices)) {
    const voices = curated.communityVoices
      .map((voice) => {
        const text = String(locale === 'de' ? voice.summaryDe : voice.summaryEn || '').trim();
        if (!text) return '';
        const sourceLabel = String(voice.sourceLabel || '').trim();
        const safeUrl = isValidHttpUrl(voice.sourceUrl) ? voice.sourceUrl.trim() : '';
        const sourceHtml = sourceLabel
          ? safeUrl
            ? ` (<a href="${escapeHtml(safeUrl)}" rel="noopener noreferrer">${escapeHtml(sourceLabel)}</a>)`
            : ` (${escapeHtml(sourceLabel)})`
          : '';
        return `<li>${escapeHtml(text)}${sourceHtml}</li>`;
      })
      .filter(Boolean)
      .slice(0, 5);
    if (voices.length > 0) {
      sections.push(
        `<section><h2>${escapeHtml(copy.communityVoicesHeading)}</h2><ul>${voices.join('')}</ul></section>`,
      );
    }
  }

  sections.push(
    `<nav aria-label="${escapeHtml(copy.prosBreadcrumb)}"><p><a href="${escapeHtml(backHref)}">${escapeHtml(backLabel)}</a></p></nav>`,
  );

  return `<main>${sections.join('')}</main>`;
}

/**
 * Builds valid Schema.org JSON-LD (`Person` + `BreadcrumbList`) for a Pro profile page.
 * Escapes `<` so embedded text can never prematurely terminate a `<script>` tag.
 */
export function buildProProfileJsonLd(params: ProSsgRenderParams): string {
  const { pro, locale, brand, canonicalUrl, description, curated, translation } = params;
  const copy = COPY_BY_LOCALE[locale];
  const baseOrigin = brand.canonicalUrl.replace(/\/+$/, '');
  const homeBase = String(curated?.homeBase || '').trim();
  const wsdcDivision = String(curated?.wsdcDivision || '').trim();
  const focus = resolveLocalizedFocus(locale, curated, translation);
  const bio = resolveLocalizedBio(locale, curated, translation);
  const jobTitle = wsdcDivision ? `WSDC ${wsdcDivision} – ${copy.jobTitle}` : copy.jobTitle;

  const person: Record<string, unknown> = {
    '@type': 'Person',
    '@id': `${canonicalUrl}#person`,
    name: pro.name,
    url: canonicalUrl,
    jobTitle,
    description: bio || description,
  };
  if (homeBase) {
    person.homeLocation = {
      '@type': 'Place',
      name: homeBase,
    };
  }
  if (focus.length > 0) {
    person.knowsAbout = focus;
  }

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: copy.homeBreadcrumb,
            item: `${baseOrigin}${copy.homePath}`,
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: copy.prosBreadcrumb,
            item: `${baseOrigin}${copy.prosPath}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: pro.name,
            item: canonicalUrl,
          },
        ],
      },
    ],
  };

  return JSON.stringify(graph).replace(/</g, '\\u003c');
}

export const PRO_INDEXABLE_MIN_WORDS = 60;

/**
 * Counts visible words in an HTML snippet after stripping script/style/comments/tags.
 */
export function countVisibleHtmlWords(html: string): number {
  const withoutNoise = String(html || '')
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return withoutNoise ? withoutNoise.split(' ').length : 0;
}

/**
 * Returns true when a Pro display name appears to include both first and last name
 * (filtering out raw first-name-only entries like "Johannes", "Klara", "Tobias").
 */
export function hasFullProName(name: string): boolean {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter((p) => p.length >= 2);
  return parts.length >= 2;
}

export interface ProIndexabilityInput {
  pro: ProSummary;
  locale: ProSsgLocale;
  curated?: ProCuratedProfile;
  translation?: ProProfileTranslationEntry;
  staticHtml: string;
}

/**
 * Single source of truth for whether a Pro profile page is indexable (`index, follow`
 * + included in `sitemap.xml`) or held back as `noindex, follow` until richer content exists:
 * - EN / DE: curated bio in that locale OR (full name AND >= 60 static words)
 * - FR / PL: requires a real translated bio in `pro-profiles-translations-{fr,pl}.json`
 */
export function isProProfileIndexable(input: ProIndexabilityInput): boolean {
  const { pro, locale, curated, translation, staticHtml } = input;
  if (locale === 'fr' || locale === 'pl') {
    return Boolean(String(translation?.bio || '').trim());
  }
  const hasCuratedBio =
    locale === 'de'
      ? Boolean(String(curated?.bioDe || '').trim())
      : Boolean(String(curated?.bioEn || '').trim());
  if (hasCuratedBio) return true;
  if (!hasFullProName(pro.name)) return false;
  const htmlWithoutWsdcSummary = staticHtml.replace(/<section data-wsdc-summary="true">[\s\S]*?<\/section>/gi, ' ');
  return countVisibleHtmlWords(htmlWithoutWsdcSummary) >= PRO_INDEXABLE_MIN_WORDS;
}

function truncateAtWordBoundary(raw: string | undefined, maxLen = 155): string {
  const text = String(raw || '').replace(/\s+/g, ' ').trim();
  if (!text) return '';
  if (text.length <= maxLen) return text;
  const sliced = text.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const cut = lastSpace > maxLen * 0.6 ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.replace(/[,;:\-–—\s]+$/, '')}…`;
}

export function buildProFallbackDescription(
  pro: Pick<ProSummary, 'name' | 'eventCount'>,
  locale: ProSsgLocale,
  curated?: ProCuratedProfile,
  translation?: ProProfileTranslationEntry,
): string {
  const n = pro.eventCount;
  if (locale === 'en') {
    const label = n === 1 ? '1 event' : `${n} events`;
    return (
      curated?.taglineEn ||
      truncateAtWordBoundary(curated?.bioEn, 155) ||
      `Upcoming West Coast Swing workshops, intensives & festivals with ${pro.name} (${label}).`
    );
  }
  if (locale === 'de') {
    const label = n === 1 ? '1 Termin' : `${n} Termine`;
    return (
      curated?.taglineDe ||
      truncateAtWordBoundary(curated?.bioDe, 155) ||
      `Kommende West-Coast-Swing-Workshops, Intensives & Festivals mit ${pro.name} (${label}).`
    );
  }
  if (locale === 'fr') {
    const label = n === 1 ? '1 événement' : `${n} événements`;
    return (
      translation?.tagline ||
      truncateAtWordBoundary(translation?.bio, 155) ||
      `Prochains workshops, intensives & festivals West Coast Swing avec ${pro.name} (${label}).`
    );
  }
  const mod10 = n % 10;
  const mod100 = n % 100;
  const plUnit =
    n === 1
      ? 'wydarzenie'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)
        ? 'wydarzenia'
        : 'wydarzeń';
  return (
    translation?.tagline ||
    truncateAtWordBoundary(translation?.bio, 155) ||
    `Nadchodzące warsztaty, intensives i festiwale West Coast Swing z ${pro.name} (${n} ${plUnit}).`
  );
}

const PRO_INDEX_COPY: Record<
  ProSsgLocale,
  {
    title: string;
    intro: string;
    listHeading: string;
    backLabel: string;
    homePath: string;
    prosPath: string;
    eventsLabel: (n: number) => string;
    homeBreadcrumb: string;
    prosBreadcrumb: string;
  }
> = {
  de: {
    title: 'West Coast Swing Pros & Trainer',
    intro:
      'Entdecke kuratierte West-Coast-Swing-Pros, ihre Unterrichtsschwerpunkte, Teaching-Partner und alle kommenden Workshops, Intensives und WSDC-Festivals in Europa und weltweit.',
    listHeading: 'Alle West-Coast-Swing-Pros & Trainer:innen (A–Z)',
    backLabel: 'Startseite',
    homePath: '/de/',
    prosPath: '/de/pros/',
    eventsLabel: (n) => (n === 1 ? '1 Termin' : `${n} Termine`),
    homeBreadcrumb: 'Startseite',
    prosBreadcrumb: 'Pros',
  },
  en: {
    title: 'West Coast Swing Pros & Teachers',
    intro:
      'Discover curated West Coast Swing pros, their teaching focus, teaching partners, and upcoming workshops, intensives, and WSDC festivals across Europe and worldwide.',
    listHeading: 'All West Coast Swing Pros & Teachers (A–Z)',
    backLabel: 'Home',
    homePath: '/',
    prosPath: '/pros/',
    eventsLabel: (n) => (n === 1 ? '1 event' : `${n} events`),
    homeBreadcrumb: 'Home',
    prosBreadcrumb: 'Pros',
  },
  fr: {
    title: 'Pros & Enseignants West Coast Swing',
    intro:
      'Découvrez les profils West Coast Swing sélectionnés, leurs spécialités, partenaires d’enseignement et les prochains workshops, intensives et festivals WSDC en Europe et dans le monde.',
    listHeading: 'Pros & Enseignants West Coast Swing (A–Z)',
    backLabel: 'Accueil',
    homePath: '/fr/',
    prosPath: '/fr/pros/',
    eventsLabel: (n) => (n === 1 ? '1 événement' : `${n} événements`),
    homeBreadcrumb: 'Accueil',
    prosBreadcrumb: 'Pros',
  },
  pl: {
    title: 'Instruktorzy i Pros West Coast Swing',
    intro:
      'Odkryj kuratorowane profile West Coast Swing, ich specjalizacje, partnerów nauczania oraz nadchodzące warsztaty, intensives i festiwale WSDC w Europie i na świecie.',
    listHeading: 'Instruktorzy i Pros West Coast Swing (A–Z)',
    backLabel: 'Strona główna',
    homePath: '/pl/',
    prosPath: '/pl/pros/',
    eventsLabel: (n) => {
      if (n === 1) return '1 wydarzenie';
      const mod10 = n % 10;
      const mod100 = n % 100;
      if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} wydarzenia`;
      return `${n} wydarzeń`;
    },
    homeBreadcrumb: 'Strona główna',
    prosBreadcrumb: 'Pros',
  },
};

export interface ProIndexSsgParams {
  pros: ProSummary[];
  locale: ProSsgLocale;
  brand: BrandConfig;
  canonicalUrl: string;
  curatedProfiles: Record<string, ProCuratedProfile>;
}

/**
 * Generates a crawlable static HTML directory for `/pros/` hubs across EN/DE/FR/PL.
 * Preact seamlessly replaces `#app` on load with the interactive search & filter view.
 */
export function buildProIndexStaticHtml(params: ProIndexSsgParams): string {
  const { pros, locale, curatedProfiles } = params;
  const copy = PRO_INDEX_COPY[locale];
  const sorted = [...pros].sort((a, b) => a.name.localeCompare(b.name, locale));
  const items = sorted
    .map((pro) => {
      const homeBase = String(curatedProfiles[pro.slug]?.homeBase || '').trim();
      const meta: string[] = [];
      if (homeBase) meta.push(homeBase);
      if (pro.eventCount > 0) meta.push(copy.eventsLabel(pro.eventCount));
      const suffix = meta.length > 0 ? ` (${escapeHtml(meta.join(' · '))})` : '';
      return `<li><a href="${escapeHtml(getProRadarLocalPath(pro.slug, locale))}">${escapeHtml(pro.name)}</a>${suffix}</li>`;
    })
    .join('');

  return `<main><header><h1>${escapeHtml(copy.title)}</h1><p>${escapeHtml(copy.intro)}</p></header><section><h2>${escapeHtml(copy.listHeading)}</h2><ul>${items}</ul></section><nav aria-label="${escapeHtml(copy.homeBreadcrumb)}"><p><a href="${escapeHtml(copy.homePath)}">${escapeHtml(copy.backLabel)}</a></p></nav></main>`;
}

/**
 * Builds valid Schema.org JSON-LD (`CollectionPage` + `ItemList` + `BreadcrumbList`)
 * for `/pros/` hub pages.
 */
export function buildProIndexJsonLd(params: ProIndexSsgParams): string {
  const { pros, locale, brand, canonicalUrl } = params;
  const copy = PRO_INDEX_COPY[locale];
  const baseOrigin = brand.canonicalUrl.replace(/\/+$/, '');
  const sorted = [...pros].sort((a, b) => a.name.localeCompare(b.name, locale));

  const graph = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#collection`,
        name: copy.title,
        description: copy.intro,
        url: canonicalUrl,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: sorted.length,
          itemListElement: sorted.slice(0, 100).map((pro, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: pro.name,
            url: `${baseOrigin}${getProRadarLocalPath(pro.slug, locale)}`,
          })),
        },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: copy.homeBreadcrumb, item: `${baseOrigin}${copy.homePath}` },
          { '@type': 'ListItem', position: 2, name: copy.prosBreadcrumb, item: canonicalUrl },
        ],
      },
    ],
  };

  return JSON.stringify(graph).replace(/</g, '\\u003c');
}
