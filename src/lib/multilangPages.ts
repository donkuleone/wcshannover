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
import { shouldBuildExtraLocaleEventPage } from './localeScope.ts';
import { formatEventDateDisplay } from './events.ts';
import {
  SEO_DESC_MAX_LEN,
  SEO_DESC_MIN_LEN,
  buildEventSeoTitle,
  buildEventSlug,
  buildSingleDanceEventJsonLd,
  getEventGeneratedLocales,
  isDatedEvent,
} from './seo.ts';
import {
  buildInlineReadEngagementScript,
  buildUmamiScriptTag,
  derivePageEngagementArea,
} from './analytics.ts';
import type { EventTranslationFields } from './translations.ts';
import type { WcsEvent } from './types.ts';

export type ExtraSeoLocale = 'fr' | 'pl';

export interface HreflangAlternate {
  hreflang: string;
  href: string;
}

export const EXTRA_SEO_CORE_ROUTES: readonly RouteKey[] = [
  'home',
  'events',
  'kalender',
  'karte',
  'wsdc',
  'worldMap',
  'pros',
  'insights',
  'wsdcProgression',
  'noviceDivision',
  'bpm',
  'about',
  'forOrganizers',
  'swapBoard',
  'ticketSwap',
  'partnerSearch',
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
        'Pensé avec soin pour le West Coast Swing : cours & socials locaux, festivals WSDC, profils Pro, histoires de données et échanges – gratuit.',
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
        insights: 'Insights & Analyses WCS',
        wsdcProgression: 'Progression WSDC des Pros',
        bpm: 'BPM Counter WCS',
        about: 'À propos de sugarpush.dance',
        forOrganizers: 'Pour les organisateurs',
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
      'Starannie i z sercem dla West Coast Swing: lokalne kursy i sociale, festiwale WSDC, profile Pro, historie z danych i uczciwe wymiany – za darmo.',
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
      insights: 'Analizy i dane WCS',
      wsdcProgression: 'Progresja WSDC Prosów',
      bpm: 'BPM Counter WCS',
      about: 'O sugarpush.dance',
      forOrganizers: 'Dla organizatorów',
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
  if (shouldBuildExtraLocaleEventPage(ev, 'fr')) ordered.push('fr');
  if (shouldBuildExtraLocaleEventPage(ev, 'pl')) ordered.push('pl');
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
  onlyAvailable = false,
): string {
  const altByLang = new Map(alternates.map((a) => [a.hreflang, a.href]));
  const items: Array<{ code: 'en' | 'de' | 'fr' | 'pl'; label: string }> = [
    { code: 'en', label: 'EN' },
    { code: 'de', label: 'DE' },
    { code: 'fr', label: 'FR' },
    { code: 'pl', label: 'PL' },
  ];
  return items
    .filter(({ code }) => !onlyAvailable || code === currentLocale || altByLang.has(code))
    .map(({ code, label }) => {
      if (code === currentLocale) {
        return `<span aria-current="true" class="lang-switcher-active">${label}</span>`;
      }
      const href = altByLang.get(code) || fallbackLinks[code];
      return `<a href="${escapeHtml(href)}" class="lang-switch-link" hreflang="${code}">${label}</a>`;
    })
    .join('');
}

const SUGARPUSH_LOGO_SVG = `<svg width="48" height="48" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect width="120" height="120" rx="18" fill="#0F1A20"/><line x1="22" y1="96" x2="98" y2="96" stroke="#14B8A6" stroke-width="4.5" stroke-linecap="round"/><circle cx="44" cy="36" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M44 44C46 60 42 74 36 90M44 64L53 90M45 52L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="76" cy="38" r="7.5" stroke="#F7FAFA" stroke-width="3.8"/><path d="M68 34C74 26 86 27 90 36" stroke="#14B8A6" stroke-width="5" stroke-linecap="round"/><path d="M76 46C73 61 77 74 84 90M75 65L66 90M75 53L60 63" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="60" cy="63" r="3.2" fill="#14B8A6"/></svg>`;

const SUGARPUSH_HERO_LOGO_SVG = `<div class="ml-hero-logo" data-logo-variant="hero" data-brand-logo="sugarpush"><svg viewBox="0 0 220 220" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="sugar push. – West Coast Swing"><rect width="220" height="220" rx="22" fill="#0F1A20"/><text x="110" y="34" text-anchor="middle" fill="#86A4AD" font-family="Inter, sans-serif" font-weight="700" font-size="10.5" letter-spacing="2.2">WEST COAST SWING</text><line x1="44" y1="156" x2="176" y2="156" stroke="#14B8A6" stroke-width="4" stroke-linecap="round"/><circle cx="84" cy="76" r="10.5" stroke="#F7FAFA" stroke-width="4"/><path d="M84 87C87 108 82 128 73 150M84 114L96 150M85 97L108 112" stroke="#F7FAFA" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M84 97L66 113" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="134" cy="79" r="10.5" stroke="#F7FAFA" stroke-width="4"/><path d="M123 73C131 62 148 64 153 76C155 82 149 87 143 85" stroke="#14B8A6" stroke-width="5.5" stroke-linecap="round"/><path d="M134 90C130 110 135 129 144 150M133 116L121 150M133 99L108 112" stroke="#F7FAFA" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M133 99L151 114" stroke="#F7FAFA" stroke-width="3.8" stroke-linecap="round"/><circle cx="108" cy="112" r="4" fill="#14B8A6"/><text x="110" y="192" text-anchor="middle" fill="#F7FAFA" font-family="Plus Jakarta Sans, Inter, sans-serif" font-weight="800" font-size="22" letter-spacing="-0.4">sugar push<tspan fill="#14B8A6">.</tspan></text></svg></div>`;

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
  onlyAvailableLangs?: boolean;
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

  const navItems = [
    { href: slugs.events![params.locale], label: dict['nav.allEvents'] },
    { href: slugs.kalender![params.locale], label: dict['nav.calendar'] },
    { href: slugs.karte![params.locale], label: dict['nav.map'] },
    { href: slugs.wsdc![params.locale], label: dict['nav.wsdc'] },
    { href: slugs.pros![params.locale], label: dict['nav.pros'] },
  ];
  const navLinks = navItems.map((n) => `<a href="${n.href}">${escapeHtml(n.label)}</a>`).join('');
  const mobilePlannerLinks = navItems
    .slice(0, 5)
    .map((n) => `<a href="${n.href}" class="mobile-planner-link">${escapeHtml(n.label)}</a>`)
    .join('');
  const mobileExtraLinks = [
    { href: slugs.worldMap![params.locale], label: copy.toolTitles.worldMap },
    { href: slugs.pros![params.locale], label: dict['nav.pros'] },
    { href: slugs.bpm![params.locale], label: copy.toolTitles.bpm },
  ]
    .map((n) => `<a href="${n.href}" class="mobile-nav-link">${escapeHtml(n.label)}</a>`)
    .join('');

  const darkToggleLabel = params.locale === 'fr' ? 'Changer le thème' : 'Zmień motyw';
  const menuOpenLabel = params.locale === 'fr' ? 'Ouvrir le menu' : 'Otwórz menu';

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
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
  <link rel="stylesheet" href="${escapeHtml(params.cssHref)}" />
  ${
    params.brand.umamiWebsiteId
      ? buildUmamiScriptTag({
          websiteId: params.brand.umamiWebsiteId,
          domains: params.brand.umamiDomains,
        })
      : ''
  }
  <script>
    (function () {
      try {
        var saved = localStorage.getItem('wcs-theme');
        var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (saved === 'dark' || (!saved && prefersDark)) {
          document.documentElement.classList.add('dark');
        }
      } catch (err) {}
    })();
  </script>
  <script type="application/ld+json">${params.jsonLd}</script>
  <style>
    .ml-main { max-width: 1024px; margin: 0 auto; padding: 24px 16px 56px; }
    .ml-hero-banner {
      position: relative; overflow: hidden; border-radius: 24px; padding: 32px 26px; margin-bottom: 24px;
      background: linear-gradient(135deg, #edf2f8 0%, #f4f7fb 52%, #e6f6f4 100%);
      border: 1px solid #cbd5e1; color: #0f172a;
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.08);
    }
    html.dark .ml-hero-banner {
      background: linear-gradient(135deg, #0b1623 0%, #102033 55%, #0c3d40 100%);
      border-color: #1e293b; color: #f8fafc;
      box-shadow: 0 20px 44px rgba(2, 6, 23, 0.42);
    }
    .ml-hero-banner::after {
      content: ''; position: absolute; right: -90px; top: -90px; width: 320px; height: 320px;
      background: radial-gradient(circle, rgba(20, 184, 166, 0.24) 0%, transparent 70%); pointer-events: none;
    }
    .ml-hero-row {
      position: relative; z-index: 1; display: flex; flex-direction: column; align-items: center; gap: 24px; text-align: center;
    }
    @media (min-width: 640px) {
      .ml-hero-row { flex-direction: row; align-items: center; text-align: left; gap: 28px; }
    }
    .ml-hero-logo {
      width: 168px; height: 168px; border-radius: 24px; background: #0f1a20; flex-shrink: 0;
      border: 2px solid #cbd5e1; box-shadow: 0 16px 36px rgba(15, 23, 42, 0.24), 0 0 0 4px rgba(20, 184, 166, 0.25);
      display: flex; align-items: center; justify-content: center; overflow: hidden;
    }
    html.dark .ml-hero-logo {
      border-color: #334155; box-shadow: 0 20px 44px rgba(0, 0, 0, 0.5), 0 0 0 4px rgba(20, 184, 166, 0.35);
    }
    @media (min-width: 640px) { .ml-hero-logo { width: 196px; height: 196px; } }
    .ml-hero-logo svg { width: 100%; height: 100%; padding: 10px; display: block; }
    .ml-hero-copy { min-width: 0; flex: 1; }
    .ml-hero-banner h1 {
      font-size: clamp(1.65rem, 3.4vw, 2.35rem); font-weight: 800; line-height: 1.15; letter-spacing: -0.025em;
      margin: 0 0 8px; color: #0f172a;
    }
    html.dark .ml-hero-banner h1 { color: #ffffff; }
    .ml-hero-accent { color: #0d9488; }
    html.dark .ml-hero-accent { color: #2dd4bf; }
    .ml-hero-claim {
      margin: 0 0 10px; font-size: 0.96rem; font-weight: 700; color: #0d9488;
    }
    html.dark .ml-hero-claim { color: #2dd4bf; }
    .ml-hero-banner p.ml-hero-lead {
      margin: 0; font-size: 0.92rem; line-height: 1.6; color: #334155; max-width: 620px;
    }
    html.dark .ml-hero-banner p.ml-hero-lead { color: #cbd5e1; }
    .ml-hero-about {
      display: inline-block; margin-left: 4px; text-decoration: underline; text-decoration-style: dotted;
      text-underline-offset: 4px; font-weight: 600; color: #475569;
    }
    html.dark .ml-hero-about { color: #94a3b8; }
    .ml-hero-about:hover { color: #14b8a6; }
    .ml-hero-stats {
      position: relative; z-index: 1; display: flex; flex-wrap: wrap; justify-content: center; gap: 22px;
      margin-top: 22px; padding-top: 16px; border-top: 1px solid rgba(15, 23, 42, 0.1);
    }
    @media (min-width: 640px) { .ml-hero-stats { justify-content: flex-start; } }
    html.dark .ml-hero-stats { border-top-color: rgba(255, 255, 255, 0.12); }
    .ml-hero-stat { display: flex; flex-direction: column; }
    .ml-hero-stat strong { font-size: 1.35rem; font-weight: 800; color: #0f172a; line-height: 1.1; }
    html.dark .ml-hero-stat strong { color: #ffffff; }
    .ml-hero-stat span { font-size: 0.75rem; font-weight: 600; color: #64748b; margin-top: 2px; }
    html.dark .ml-hero-stat span { color: #94a3b8; }
    .ml-hero { background: var(--card, #fff); border: 1px solid var(--border, #e2e8f0); border-radius: 18px; padding: 28px 24px; margin-bottom: 24px; }
    .ml-hero h1 { font-size: clamp(1.55rem, 3vw, 2.2rem); line-height: 1.2; margin: 0 0 10px; color: var(--text-strong); }
    .ml-hero p { margin: 0; color: var(--muted, #475569); line-height: 1.6; }
    .ml-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 16px; }
    @media (min-width: 640px) { .ml-actions { justify-content: flex-start; } }
    .ml-btn { display: inline-flex; align-items: center; padding: 8px 14px; border-radius: 11px; font-weight: 700; font-size: 0.85rem; text-decoration: none; border: 1px solid #cbd5e1; color: #0f172a; background: rgba(255,255,255,0.75); transition: transform 0.12s ease, border-color 0.15s ease, background 0.15s ease; }
    html.dark .ml-btn { border-color: rgba(255, 255, 255, 0.22); color: #f8fafc; background: rgba(255, 255, 255, 0.07); }
    .ml-btn:hover { transform: translateY(-1px); border-color: #14b8a6; }
    .ml-btn-primary, html.dark .ml-btn-primary { background: #14b8a6; border-color: #14b8a6; color: #0b1623; font-weight: 800; }
    .ml-btn-primary:hover, html.dark .ml-btn-primary:hover { background: #2dd4bf; border-color: #2dd4bf; color: #0b1623; }
    .ml-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; margin-top: 16px; }
    .ml-card { display: flex; flex-direction: column; gap: 6px; padding: 16px; border-radius: 14px; background: var(--card, #fff); border: 1px solid var(--border, #e2e8f0); text-decoration: none; color: inherit; transition: border-color 0.15s ease, transform 0.12s ease; }
    .ml-card:hover { border-color: var(--pink, #14b8a6); transform: translateY(-1px); }
    .ml-card-meta { font-size: 0.78rem; font-weight: 700; color: var(--pink-text, #0f766e); }
    .ml-card-title { font-size: 1rem; font-weight: 800; line-height: 1.3; margin: 0; color: var(--text-strong); }
    .ml-card-city { font-size: 0.85rem; color: var(--muted, #475569); }
    .ml-badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.72rem; font-weight: 800; background: rgba(20,184,166,.12); color: var(--pink-text, #0f766e); }
    .ml-note { font-size: 0.84rem; color: var(--muted, #64748b); background: rgba(148,163,184,.12); border-radius: 10px; padding: 10px 12px; margin: 14px 0; }
    .ml-desc { line-height: 1.68; white-space: pre-line; margin: 16px 0; color: var(--text); }
    .ml-footer { max-width: 1024px; margin: 0 auto; padding: 20px 16px 40px; border-top: 1px solid var(--border, #e2e8f0); font-size: 0.82rem; color: var(--muted, #64748b); display: flex; flex-wrap: wrap; justify-content: space-between; gap: 10px; }
    .ml-footer a { color: inherit; }
    .ml-footer a:hover { color: var(--pink); }
    .mobile-nav-link { display: block; padding: 0.55rem 0.75rem; font-size: 0.875rem; font-weight: 600; color: var(--text-strong); border-radius: 0.75rem; }
    .mobile-nav-link:hover { background: var(--card-soft); color: var(--pink); }
    @media (max-width: 640px) { .ml-hero-banner { padding: 24px 18px; border-radius: 18px; } }
  </style>
</head>
<body>
  <header class="site-header">
    <div class="wrap header-inner">
      <a href="${homeSlug}" class="brand" aria-label="${escapeHtml(dict['nav.homeAria'])}">
        <span class="brand-logo" data-logo-variant="header">
          ${SUGARPUSH_LOGO_SVG}
        </span>
        <span class="brand-text">
          <span class="brand-title">${escapeHtml(params.brand.headerTitle)}</span>
          <span class="brand-sub">${escapeHtml(copy.tagline)}</span>
        </span>
      </a>
      <nav class="header-nav" aria-label="${escapeHtml(dict['nav.mainNavAria'])}">${navLinks}</nav>
      <div class="header-actions">
        <div id="lang-switcher" class="lang-switcher" role="group" aria-label="${escapeHtml(copy.langMenuLabel)}">${renderLangNav(params.locale, params.alternates, params.fallbackLangLinks, params.onlyAvailableLangs)}</div>
        <button type="button" id="theme-toggle-btn" class="theme-btn" aria-label="${escapeHtml(darkToggleLabel)}">
          <svg class="theme-icon-sun" data-theme-icon="sun" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z" />
          </svg>
          <svg class="theme-icon-moon" data-theme-icon="moon" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z" />
          </svg>
        </button>
        <button type="button" id="mobile-menu-btn" class="mobile-menu-btn" aria-label="${escapeHtml(menuOpenLabel)}" aria-expanded="false" aria-controls="mobile-menu">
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
          <span class="mobile-planner-title">${escapeHtml(dict['nav.planner'])}</span>
          <div class="mobile-planner-grid">${mobilePlannerLinks}</div>
        </div>
        ${mobileExtraLinks}
      </div>
    </div>
  </header>
  <main class="ml-main">${params.bodyHtml}</main>
  <footer class="ml-footer">
    <span>${escapeHtml(copy.footerNote)}</span>
    <span><a href="/">English</a> · <a href="/de/">Deutsch</a> · <a href="/fr/">Français</a> · <a href="/pl/">Polski</a></span>
  </footer>
  <script>
    (function () {
      var themeBtn = document.getElementById('theme-toggle-btn');
      if (themeBtn) {
        themeBtn.addEventListener('click', function () {
          var isDark = document.documentElement.classList.toggle('dark');
          try { localStorage.setItem('wcs-theme', isDark ? 'dark' : 'light'); } catch (e) {}
        });
      }
      var menuBtn = document.getElementById('mobile-menu-btn');
      var menu = document.getElementById('mobile-menu');
      if (menuBtn && menu) {
        menuBtn.addEventListener('click', function () {
          var expanded = menuBtn.getAttribute('aria-expanded') === 'true';
          menuBtn.setAttribute('aria-expanded', expanded ? 'false' : 'true');
          menu.hidden = expanded;
        });
      }
    })();
  </script>
  ${
    params.brand.umamiWebsiteId
      ? buildInlineReadEngagementScript(
          (() => {
            try {
              const pathname = new URL(params.canonicalUrl).pathname;
              return derivePageEngagementArea(pathname);
            } catch {
              return 'Sonstiges';
            }
          })(),
        )
      : ''
  }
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
    .filter((ev) => shouldBuildExtraLocaleEventPage(ev, locale) || ev.wsdc || ev.pro)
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

  const wsdcCount = scopedEvents.filter((ev) => ev.wsdc).length;
  const proCount = scopedEvents.filter((ev) => ev.pro).length;
  const statLabels =
    locale === 'fr'
      ? { total: 'Événements', wsdc: 'Festivals WSDC', pro: 'Workshops Pro' }
      : { total: 'Wydarzenia', wsdc: 'Festiwale WSDC', pro: 'Warsztaty Pro' };
  const aboutLabel = locale === 'fr' ? 'À propos du projet →' : 'O projekcie →';
  const heroHeadingHtml =
    routeKey === 'home'
      ? `Sugar Push <span class="ml-hero-accent">You are West Coast Swing</span>`
      : escapeHtml(h1);
  const heroClaimHtml =
    routeKey === 'home'
      ? `<p class="ml-hero-claim">Every floor matters – from your hometown to global events.</p>`
      : '';

  const bodyHtml = `
    <section class="ml-hero-banner">
      <div class="ml-hero-row">
        ${SUGARPUSH_HERO_LOGO_SVG}
        <div class="ml-hero-copy">
          <h1>${heroHeadingHtml}</h1>
          ${heroClaimHtml}
          <p class="ml-hero-lead">${escapeHtml(description)}${routeKey === 'home' ? ` <a class="ml-hero-about" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.about![locale]}">${escapeHtml(aboutLabel)}</a>` : ''}</p>
          <div class="ml-actions">
            ${interactiveLink}
            <a class="ml-btn" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.wsdc![locale]}">WSDC</a>
            <a class="ml-btn" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.pros![locale]}">Pro Events</a>
            <a class="ml-btn" href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.karte![locale]}">${escapeHtml(dict['nav.map'])}</a>
          </div>
          <div class="ml-hero-stats" aria-label="${escapeHtml(copy.upcomingCount(scopedEvents.length))}">
            <div class="ml-hero-stat"><strong>${scopedEvents.length}</strong><span>${escapeHtml(statLabels.total)}</span></div>
            ${wsdcCount > 0 ? `<div class="ml-hero-stat"><strong>${wsdcCount}</strong><span>${escapeHtml(statLabels.wsdc)}</span></div>` : ''}
            ${proCount > 0 ? `<div class="ml-hero-stat"><strong>${proCount}</strong><span>${escapeHtml(statLabels.pro)}</span></div>` : ''}
          </div>
        </div>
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
  const dateStr = formatEventDateDisplay(event, locale);
  const badge = event.wsdc
    ? 'WSDC'
    : event.pro
      ? 'Pro'
      : dict[`cat.${event.kategorie}`] || event.kategorie;

  const altLangLinks = alternates
    .filter((a) => ['en', 'de', 'fr', 'pl'].includes(a.hreflang))
    .map((a) => ({ code: a.hreflang as 'en' | 'de' | 'fr' | 'pl', href: a.href }));
  const availableLangsNoteHtml =
    altLangLinks.length > 0 && altLangLinks.length < 4
      ? `<p class="ml-note" data-event-langs-note="true">${
          locale === 'fr' ? 'Disponible en :' : 'Dostępne w:'
        } ${altLangLinks
          .map(({ code, href }) =>
            code === locale
              ? `<strong>${code.toUpperCase()}</strong>`
              : `<a href="${escapeHtml(href)}">${code.toUpperCase()}</a>`,
          )
          .join(' · ')}</p>`
      : '';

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
  const rawMetaDesc = descriptionText.replace(/\s+/g, ' ').trim();
  const baseMetaDesc =
    rawMetaDesc.length >= SEO_DESC_MIN_LEN
      ? rawMetaDesc
      : `${event.titel}${dateStr ? ` (${dateStr})` : ''}${city ? ` – ${city}` : ''}: ${rawMetaDesc || `${badge} West Coast Swing – ${copy.brandName}`}`.replace(/\s+/g, ' ').trim();
  const metaDesc =
    baseMetaDesc.length <= SEO_DESC_MAX_LEN
      ? baseMetaDesc
      : `${baseMetaDesc.slice(0, 157).replace(/\s+\S*$/, '').trim()}…`;
  const title = buildEventSeoTitle({
    titel: event.titel,
    cityName: city,
    dateDisplay: dateStr,
    isDated: Boolean(dateStr),
    brand: { id: 'sugarpush', title: copy.brandName },
  });

  const websiteHref = event.website || event.quelle || '';
  const bodyHtml = `
    <p><a href="${SUGARPUSH_MULTILANG_ROUTE_SLUGS.events![locale]}" class="ml-btn">${escapeHtml(copy.backToList)}</a></p>
    <article class="ml-hero">
      <span class="ml-badge">${escapeHtml(badge)}</span>
      <h1 style="margin-top:10px">${escapeHtml(event.titel)}</h1>
      <p><strong>${escapeHtml([dateStr, city, event.ort].filter(Boolean).join(' · '))}</strong></p>
      ${availableLangsNoteHtml}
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
    onlyAvailableLangs: true,
    fallbackLangLinks: {
      en: `/events/${slug}/`,
      de: `/events/${slug}/`,
      fr: `/events/${slug}/`,
      pl: `/events/${slug}/`,
    },
  });
}
