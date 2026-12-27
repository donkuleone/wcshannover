/**
 * Statische SEO-Seiten-Generatoren für zusätzliche Sprachen auf `sugarpush.dance`
 * (`/fr/` & `/pl/`, Rollout `v5.0.0`).
 *
 * Architektur:
 * - Nutzt das bereits gehashte CSS der Event-Detailseiten (`event-detail.<hash>.css`) → 0 extra Bundle-Bloat.
 * - Strikt reziproke `hreflang`-Alternates (nur tatsächlich generierte Sprachversionen).
 * - Volle Schema.org-Auszeichnung (`CollectionPage` / `DanceEvent`) + Open Graph / Twitter Cards.
 * - `wcs-hannover.de` bleibt vollständig unberührt.
 */
import type { BrandConfig } from '../brands/index.ts';
import { formatCityDisplayName } from './geo.ts';
import { SUGARPUSH_MULTILANG_ROUTE_SLUGS, type RouteKey } from './i18n.ts';
import { FR_DICT } from './i18n.fr.ts';
import { PL_DICT } from './i18n.pl.ts';
import { shouldTranslateEventToTargetLang } from './localeScope.ts';
import { formatEventDateDisplay } from './events.ts';
import {
  buildEventSlug,
  buildSingleDanceEventJsonLd,
  getEventGeneratedLocales,
  isDatedEvent,
} from './seo.ts';
import type { EventTranslationFields } from './translations.ts';
import type { WcsEvent } from './types.ts';

export type ExtraSeoLocale = 'fr' | 'pl';

export interface HreflangAlternate {
  hreflang: string;
  href: string;
}

export const EXTRA_SEO_CORE_ROUTES: readonly RouteKey[] = [
  'home',
  'planer',
  'events',
  'kalender',
  'karte',
  'wsdc',
  'worldMap',
  'pros',
  'bpm',
] as const;

function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getDict(locale: ExtraSeoLocale): Record<string, string> {
  return locale === 'fr' ? FR_DICT : PL_DICT;
}

function getCoreCopy(locale: ExtraSeoLocale) {
  if (locale === 'fr') {
    return {
      langAttr: 'fr',
      ogLocale: 'fr_FR',
      brandName: 'Sugar Push',
      tagline: 'Europe & beyond',
      allEventsTitle: 'Événements West Coast Swing (WSDC, Pro & Socials)',
      allEventsDesc:
        'Calendrier West Coast Swing en français : festivals WSDC internationaux, ateliers Pro et soirées sociales en France, Romandie, Wallonie & au-delà.',
      homeH1: 'Événements West Coast Swing, Festivals WSDC & Socials',
      homeLead:
        'Retrouvez les festivals WSDC mondiaux, les workshops Pro et les soirées West Coast Swing locales en France, en Suisse romande et en Belgique francophone.',
      wsdcH1: 'Festivals WSDC West Coast Swing',
      wsdcDesc:
        'Tous les événements WSDC Registry et Trial dans le monde, réunis sur Sugar Push avec dates, villes et liens officiels.',
      proH1: 'Workshops Pro & Intensives',
      proDesc: 'Les stages et intensives Pro West Coast Swing en Europe et à l’international.',
      fallbackDescBadge: 'EN',
      fallbackDescNote:
        'Description affichée en anglais / allemand en attendant la traduction française.',
      officialWebsite: 'Site officiel',
      backToList: '← Tous les événements',
      viewDetails: 'Voir les détails →',
      upcomingCount: (n: number) => `${n} événements disponibles`,
      langMenuLabel: 'Langue',
      footerNote: 'Conçu à Hanovre · Fait pour la communauté West Coast Swing',
      openInteractiveTool: 'Ouvrir la version interactive (EN) →',
      toolTitles: {
        planer: 'Planificateur West Coast Swing',
        events: 'Tous les événements WCS',
        kalender: 'Calendrier mensuel WCS',
        karte: 'Carte des événements WCS',
        wsdc: 'Festivals WSDC',
        worldMap: 'Carte mondiale WCS',
        pros: 'Pros & Enseignants WCS',
        bpm: 'BPM Counter WCS',
      } as Record<string, string>,
      ogImage: '/og/fr.png',
    };
  }
  return {
    langAttr: 'pl',
    ogLocale: 'pl_PL',
    brandName: 'Sugar Push',
    tagline: 'Europe & beyond',
    allEventsTitle: 'Wydarzenia West Coast Swing (WSDC, Pro i Socials)',
    allEventsDesc:
      'Kalendarz West Coast Swing po polsku: światowe festiwale WSDC, warsztaty Pro oraz lokalne imprezy i sociale w Polsce i Europie.',
    homeH1: 'Wydarzenia West Coast Swing, Festiwale WSDC i Socials',
    homeLead:
      'Odkryj światowe festiwale WSDC, warsztaty Pro oraz lokalne imprezy West Coast Swing w Polsce i całej Europie.',
    wsdcH1: 'Festiwale WSDC West Coast Swing',
    wsdcDesc:
      'Wszystkie wydarzenia WSDC Registry i Trial na świecie zebrane w jednym miejscu z datami, miastami i oficjalnymi linkami.',
    proH1: 'Warsztaty Pro i Intensives',
    proDesc: 'Warsztaty oraz intensives Pro West Coast Swing w Europie i na świecie.',
    fallbackDescBadge: 'EN',
    fallbackDescNote:
      'Opis wyświetlany po angielsku / niemiecku w oczekiwaniu na tłumaczenie na język polski.',
    officialWebsite: 'Oficjalna strona',
    backToList: '← Wszystkie wydarzenia',
    viewDetails: 'Szczegóły →',
    upcomingCount: (n: number) => `${n} dostępnych wydarzeń`,
    langMenuLabel: 'Język',
    footerNote: 'Stworzone w Hanowerze · Dla społeczności West Coast Swing',
    openInteractiveTool: 'Otwórz wersję interaktywną (EN) →',
    toolTitles: {
      planer: 'Planer West Coast Swing',
      events: 'Wszystkie wydarzenia WCS',
      kalender: 'Kalendarz miesięczny WCS',
      karte: 'Mapa wydarzeń WCS',
      wsdc: 'Festiwale WSDC',
      worldMap: 'Mapa świata WCS',
      pros: 'Pros i instruktorzy WCS',
      bpm: 'BPM Counter WCS',
    } as Record<string, string>,
    ogImage: '/og/pl.png',
  };
}

/**
 * Liefert alle tatsächlich generierten Sprachversionen für ein Event auf `sugarpush.dance`
 * (inkl. `fr` und `pl` gemäß `shouldTranslateEventToTargetLang`).
 */
export function getSugarPushEventLocales(ev: WcsEvent, brand: BrandConfig): Array<'en' | 'de' | 'fr' | 'pl'> {
  if (brand.id !== 'sugarpush') return getEventGeneratedLocales(ev, brand) as Array<'en' | 'de'>;
  const base = getEventGeneratedLocales(ev, brand);
  const ordered: Array<'en' | 'de' | 'fr' | 'pl'> = [];
  if (base.includes('en')) ordered.push('en');
  if (base.includes('de')) ordered.push('de');
  if (shouldTranslateEventToTargetLang(ev, 'fr')) ordered.push('fr');
  if (shouldTranslateEventToTargetLang(ev, 'pl')) ordered.push('pl');
  return ordered;
}

/**
 * Baut die strikt reziproken `hreflang`-Alternates für ein Event auf `sugarpush.dance`.
 */
export function buildSugarPushEventAlternates(
  ev: WcsEvent,
  brand: BrandConfig,
): HreflangAlternate[] {
  const baseOrigin = brand.canonicalUrl.replace(/\/$/, '');
  const slug = buildEventSlug(ev);
  const locales = getSugarPushEventLocales(ev, brand);
  if (locales.length <= 1) return [];
  const alts: HreflangAlternate[] = locales.map((loc) => ({
    hreflang: loc,
    href: loc === 'en' ? `${baseOrigin}/events/${slug}/` : `${baseOrigin}/${loc}/events/${slug}/`,
  }));
  alts.push({ hreflang: 'x-default', href: `${baseOrigin}/events/${slug}/` });
  return alts;
}

/**
 * Baut die `hreflang`-Alternates für eine Kernseite auf `sugarpush.dance` (EN, DE, FR, PL).
 */
export function buildSugarPushCoreRouteAlternates(
  key: RouteKey,
  enPath: string,
  dePath: string,
  brand: BrandConfig,
): HreflangAlternate[] {
  const baseOrigin = brand.canonicalUrl.replace(/\/$/, '');
  const extra = SUGARPUSH_MULTILANG_ROUTE_SLUGS[key];
  const alts: HreflangAlternate[] = [
    { hreflang: 'en', href: `${baseOrigin}${enPath}` },
    { hreflang: 'de', href: `${baseOrigin}${dePath}` },
  ];
  if (extra?.fr) alts.push({ hreflang: 'fr', href: `${baseOrigin}${extra.fr}` });
  if (extra?.pl) alts.push({ hreflang: 'pl', href: `${baseOrigin}${extra.pl}` });
  alts.push({ hreflang: 'x-default', href: `${baseOrigin}${enPath}` });
  return alts;
}

function renderLangNav(
  currentLocale: ExtraSeoLocale,
  alternates: HreflangAlternate[],
  fallbackLinks: Record<'en' | 'de' | 'fr' | 'pl', string>,
): string {
  const altByLang = new Map(alternates.map((a) => [a.hreflang, a.href]));
  const items: Array<{ code: 'en' | 'de' | 'fr' | 'pl'; label: string }> = [
    { code: 'en', label: 'EN' },
    { code: 'de', label: 'DE' },
    { code: 'fr', label: 'FR' },
    { code: 'pl', label: 'PL' },
  ];
  return items
    .map(({ code, label }) => {
      if (code === currentLocale) {
        return `<span aria-current="true" class="lang-switcher-active">${label}</span>`;
      }
      const href = altByLang.get(code) || fallbackLinks[code];
      return `<a href="${escapeHtml(href)}" class="lang-switch-link" hreflang="${code}">${label}</a>`;
    })
    .join('');
}

function renderShell(params: {
  locale: ExtraSeoLocale;
  title: string;
  description: string;
  canonicalUrl: string;
  alternates: HreflangAlternate[];
  cssHref: string;
  jsonLd: string;
  bodyHtml: string;
  fallbackLangLinks: Record<'en' | 'de' | 'fr' | 'pl', string>;
  brand: BrandConfig;
}): string {
  const copy = getCoreCopy(params.locale);
  const dict = getDict(params.locale);
  const homeSlug = SUGARPUSH_MULTILANG_ROUTE_SLUGS.home![params.locale];
  const slugs = SUGARPUSH_MULTILANG_ROUTE_SLUGS;
  const baseOrigin = params.brand.canonicalUrl.replace(/\/$/, '');
  const ogImg = `${baseOrigin}${copy.ogImage}`;
  const hreflangHtml = params.alternates
    .map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${escapeHtml(a.href)}" />`)
    .join('\n  ');

  const navLinks = [
    { href: slugs.planer![params.locale], label: dict['nav.planner'] },
    { href: slugs.events![params.locale], label: dict['nav.allEvents'] },
    { href: slugs.kalender![params.locale], label: dict['nav.calendar'] },
    { href: slugs.karte![params.locale], label: dict['nav.map'] },
    { href: slugs.wsdc![params.locale], label: dict['nav.wsdc'] },
    { href: slugs.pros![params.locale], label: dict['nav.pros'] },
  ]
    .map((n) => `<a href="${n.href}" class="header-nav-link">${escapeHtml(n.label)}</a>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="${copy.langAttr}" data-brand="${escapeHtml(params.brand.id)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(params.title)}</title>
  <meta name="description" content="${escapeHtml(params.description)}" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${escapeHtml(params.canonicalUrl)}" />
  ${hreflangHtml}
  <meta property="og:type" content="website" />
  <meta property="og:locale" content="${copy.ogLocale}" />
  <meta property="og:site_name" content="${escapeHtml(copy.brandName)}" />
  <meta property="og:title" content="${escapeHtml(params.title)}" />
  <meta property="og:description" content="${escapeHtml(params.description)}" />
  <meta property="og:url" content="${escapeHtml(params.canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(ogImg)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(params.title)}" />
  <meta name="twitter:description" content="${escapeHtml(params.description)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImg)}" />
  <link rel="stylesheet" href="${escapeHtml(params.cssHref)}" />
  <script type="application/ld+json">${params.jsonLd}</script>
  <style>
    .ml-main { max-width: 980px; margin: 0 auto; padding: 28px 16px 56px; }
    .ml-hero { background: var(--card-bg, #fff); border: 1px solid var(--border, #e2e8f0); border-radius: 18px; padding: 28px 24px; margin-bottom: 24px; }
    .ml-hero h1 { font-size: clamp(1.55rem, 3vw, 2.2rem); line-height: 1.2; margin: 0 0 10px; }
    .ml-hero p { margin: 0; color: var(--muted, #475569); line-height: 1.6; }
    .ml-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; }
    .ml-btn { display: inline-flex; align-items: center; padding: 9px 14px; border-radius: 10px; font-weight: 700; font-size: 0.9rem; text-decoration: none; border: 1px solid var(--border, #cbd5e1); color: inherit; }
    .ml-btn-primary { background: var(--pink, #14b8a6); border-color: var(--pink, #14b8a6); color: #fff; }
    .ml-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; margin-top: 16px; }
    .ml-card { display: flex; flex-direction: column; gap: 6px; padding: 16px; border-radius: 14px; background: var(--card-bg, #fff); border: 1px solid var(--border, #e2e8f0); text-decoration: none; color: inherit; }
    .ml-card:hover { border-color: var(--pink, #14b8a6); }
    .ml-card-meta { font-size: 0.8rem; font-weight: 700; color: var(--pink-text, #0f766e); }
    .ml-card-title { font-size: 1rem; font-weight: 800; line-height: 1.3; margin: 0; }
    .ml-card-city { font-size: 0.86rem; color: var(--muted, #475569); }
    .ml-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; background: rgba(20,184,166,.12); color: var(--pink-text, #0f766e); }
    .ml-note { font-size: 0.82rem; color: var(--muted, #64748b); background: rgba(148,163,184,.12); border-radius: 10px; padding: 10px 12px; margin: 14px 0; }
    .ml-desc { line-height: 1.68; white-space: pre-line; margin: 16px 0; }
    .ml-footer { max-width: 980px; margin: 0 auto; padding: 20px 16px 40px; border-top: 1px solid var(--border, #e2e8f0); font-size: 0.82rem; color: var(--muted, #64748b); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
    .ml-footer a { color: inherit; }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="site-header-inner">
      <a href="${homeSlug}" class="brand-link" aria-label="${escapeHtml(dict['nav.homeAria'])}">
        <span class="brand-title">${escapeHtml(copy.brandName)}</span>
        <span class="brand-sub">${escapeHtml(copy.tagline)}</span>
      </a>
      <nav class="header-nav" aria-label="${escapeHtml(dict['nav.mainNavAria'])}">${navLinks}</nav>
      <div class="header-actions">
        <div id="lang-switcher" class="lang-switcher" role="group" aria-label="${escapeHtml(copy.langMenuLabel)}">${renderLangNav(params.locale, params.alternates, params.fallbackLangLinks)}</div>
      </div>
    </div>
  </header>
  <main class="ml-main">${params.bodyHtml}</main>
  <footer class="ml-footer">
    <span>${escapeHtml(copy.footerNote)}</span>
    <span><a href="/">English</a> · <a href="/de/">Deutsch</a> · <a href="/fr/">Français</a> · <a href="/pl/">Polski</a></span>
  </footer>
</body>
</html>`;
}

export function renderExtraLocaleCorePageHtml(params: {
  locale: ExtraSeoLocale;
  routeKey: RouteKey;
  events: WcsEvent[];
  brand: BrandConfig;
  cssHref: string;
  enPath: string;
  dePath: string;
}): string {
  const { locale, routeKey, events, brand, cssHref, enPath, dePath } = params;
  const copy = getCoreCopy(locale);
  const dict = getDict(locale);
  const baseOrigin = brand.canonicalUrl.replace(/\/$/, '');
  const relPath = SUGARPUSH_MULTILANG_ROUTE_SLUGS[routeKey]![locale];
  const canonicalUrl = `${baseOrigin}${relPath}`;
  const alternates = buildSugarPushCoreRouteAlternates(routeKey, enPath, dePath, brand);

  const scopedEvents = events
    .filter((ev) => shouldTranslateEventToTargetLang(ev, locale) || ev.wsdc || ev.pro)
    .filter((ev) => (routeKey === 'wsdc' ? Boolean(ev.wsdc) : true))
    .filter((ev) => (routeKey === 'pros' ? Boolean(ev.pro) : true));

  const title =
    routeKey === 'home'
      ? `${copy.brandName} – ${copy.allEventsTitle}`
      : routeKey === 'wsdc'
        ? `${copy.wsdcH1} – ${copy.brandName}`
        : `${copy.toolTitles[routeKey] || copy.allEventsTitle} – ${copy.brandName}`;
  const description =
    routeKey === 'wsdc'
      ? copy.wsdcDesc
      : routeKey === 'pros'
        ? copy.proDesc
        : routeKey === 'home'
          ? copy.homeLead
          : copy.allEventsDesc;
  const h1 =
    routeKey === 'home'
      ? copy.homeH1
      : routeKey === 'wsdc'
        ? copy.wsdcH1
        : routeKey === 'pros'
          ? copy.proH1
          : copy.toolTitles[routeKey] || copy.allEventsTitle;

  const listToShow = routeKey === 'home' ? scopedEvents.slice(0, 36) : scopedEvents.slice(0, 180);
  const cardsHtml = listToShow
    .map((ev) => {
      const slug = buildEventSlug(ev);
      const city = formatCityDisplayName(ev.region, ev.regionLabel);
      const dateStr = formatEventDateDisplay(ev, 'en');
      const badge = ev.wsdc ? 'WSDC' : ev.pro ? 'Pro' : dict[`cat.${ev.kategorie}`] || ev.kategorie;
      return `<a class="ml-card" href="/${locale}/events/${slug}/">
        <span class="ml-card-meta">${escapeHtml(badge)}${dateStr ? ` · ${escapeHtml(dateStr)}` : ''}</span>
        <h2 class="ml-card-title">${escapeHtml(ev.titel)}</h2>
        <span class="ml-card-city">${escapeHtml(city || ev.ort || '')}</span>
      </a>`;
    })
    .join('\n');

  const interactiveLink =
    routeKey !== 'home' && routeKey !== 'events'
      ? `<a class="ml-btn ml-btn-primary" href="${escapeHtml(enPath)}">${escapeHtml(copy.openInteractiveTool)}</a>`
      : `<a class="ml-btn ml-btn-primary" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.events![locale]}">${escapeHtml(dict['nav.allEvents'])}</a>`;

  const bodyHtml = `
    <section class="ml-hero">
      <h1>${escapeHtml(h1)}</h1>
      <p>${escapeHtml(description)}</p>
      <div class="ml-actions">
        ${interactiveLink}
        <a class="ml-btn" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.wsdc![locale]}">WSDC</a>
        <a class="ml-btn" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.pros![locale]}">Pro Events</a>
        <a class="ml-btn" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.karte![locale]}">${escapeHtml(dict['nav.map'])}</a>
      </div>
    </section>
    <p class="ml-note">${escapeHtml(copy.upcomingCount(scopedEvents.length))}</p>
    <section class="ml-grid" aria-label="${escapeHtml(h1)}">${cardsHtml}</section>
  `;

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: title,
    description,
    url: canonicalUrl,
    inLanguage: copy.langAttr,
  });

  return renderShell({
    locale,
    title,
    description,
    canonicalUrl,
    alternates,
    cssHref,
    jsonLd,
    bodyHtml,
    brand,
    fallbackLangLinks: {
      en: enPath,
      de: dePath,
      fr: SUGARPUSH_MULTILANG_ROUTE_SLUGS[routeKey]!.fr,
      pl: SUGARPUSH_MULTILANG_ROUTE_SLUGS[routeKey]!.pl,
    },
  });
}

export function renderExtraLocaleEventDetailHtml(params: {
  locale: ExtraSeoLocale;
  event: WcsEvent;
  localizedFields?: EventTranslationFields;
  fallbackEnFields?: EventTranslationFields;
  brand: BrandConfig;
  cssHref: string;
}): string {
  const { locale, event, localizedFields, fallbackEnFields, brand, cssHref } = params;
  const copy = getCoreCopy(locale);
  const dict = getDict(locale);
  const baseOrigin = brand.canonicalUrl.replace(/\/$/, '');
  const slug = buildEventSlug(event);
  const canonicalUrl = `${baseOrigin}/${locale}/events/${slug}/`;
  const alternates = buildSugarPushEventAlternates(event, brand);
  const city = formatCityDisplayName(event.region, event.regionLabel);
  const dateStr = formatEventDateDisplay(event, 'en');
  const badge = event.wsdc
    ? 'WSDC'
    : event.pro
      ? 'Pro'
      : dict[`cat.${event.kategorie}`] || event.kategorie;

  const hasNativeDesc = Boolean(
    (localizedFields?.beschreibung || '').trim() ||
      String(event.sourceLang || '').toLowerCase() === locale,
  );
  const descriptionText =
    localizedFields?.beschreibung?.trim() ||
    (String(event.sourceLang || '').toLowerCase() === locale ? event.beschreibung : '') ||
    fallbackEnFields?.beschreibung?.trim() ||
    event.beschreibung ||
    '';
  const metaDesc = descriptionText.replace(/\s+/g, ' ').trim().slice(0, 155) || `${event.titel} – ${city}`;
  const title = `${event.titel}${city ? ` · ${city}` : ''} – ${copy.brandName}`;

  const websiteHref = event.website || event.quelle || '';
  const bodyHtml = `
    <p><a href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.events![locale]}" class="ml-btn">${escapeHtml(copy.backToList)}</a></p>
    <article class="ml-hero">
      <span class="ml-badge">${escapeHtml(badge)}</span>
      <h1 style="margin-top:10px">${escapeHtml(event.titel)}</h1>
      <p><strong>${escapeHtml([dateStr, city, event.ort].filter(Boolean).join(' · '))}</strong></p>
      ${
        !hasNativeDesc && descriptionText
          ? `<div class="ml-note"><span class="ml-badge">${copy.fallbackDescBadge}</span> ${escapeHtml(copy.fallbackDescNote)}</div>`
          : ''
      }
      ${descriptionText ? `<div class="ml-desc">${escapeHtml(descriptionText)}</div>` : ''}
      ${
        isDatedEvent(event) && event.preis
          ? `<p><strong>${escapeHtml(localizedFields?.preis || fallbackEnFields?.preis || event.preis)}</strong></p>`
          : ''
      }
      <div class="ml-actions">
        ${
          websiteHref
            ? `<a class="ml-btn ml-btn-primary" href="${escapeHtml(websiteHref)}" target="_blank" rel="noopener noreferrer">${escapeHtml(copy.officialWebsite)} →</a>`
            : ''
        }
        <a class="ml-btn" href="/events/${slug}/">EN</a>
      </div>
    </article>
  `;

  const jsonLd = JSON.stringify(
    buildSingleDanceEventJsonLd(
      { ...event, beschreibung: descriptionText || event.beschreibung },
      { locale: 'en', brand },
    ),
  );

  return renderShell({
    locale,
    title,
    description: metaDesc,
    canonicalUrl,
    alternates,
    cssHref,
    jsonLd,
    bodyHtml,
    brand,
    fallbackLangLinks: {
      en: `/events/${slug}/`,
      de: `/de/events/`,
      fr: SUGARPUSH_MULTILANG_ROUTE_SLUGS.events!.fr,
      pl: SUGARPUSH_MULTILANG_ROUTE_SLUGS.events!.pl,
    },
  });
}
