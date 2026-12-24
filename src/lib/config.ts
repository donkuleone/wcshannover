import { ACTIVE_BRAND, type BrandConfig } from '../brands/index.ts';
import type { Locale } from './i18n.ts';

export { ACTIVE_BRAND, BRAND_CONFIGS, getBrandConfig, resolveBrandId } from '../brands/index.ts';
export type { BrandConfig, BrandFeatures, BrandId, BrandSeoConfig } from '../brands/index.ts';

export function getLocalizedClaim(locale: Locale = 'de', brand: BrandConfig = ACTIVE_BRAND): string {
  return locale === 'en' ? brand.claimEn : brand.claimDe;
}

export function getLocalizedTitle(locale: Locale = 'de', brand: BrandConfig = ACTIVE_BRAND): string {
  return locale === 'en' ? brand.titleEn : brand.title;
}

/**
 * Feste URLs, Ressourcen-IDs und Konfigurationskonstanten des aktiven Brands
 * (Single Source of Truth gemäß GEMINI.md).
 */
export const SITE_CONFIG = {
  canonicalUrl: ACTIVE_BRAND.canonicalUrl,
  domain: ACTIVE_BRAND.domain,
  title: ACTIVE_BRAND.title,
  claim: ACTIVE_BRAND.claimDe,
  facebookGroupUrl: ACTIVE_BRAND.facebookGroupUrl,
  spreadshopUrl: ACTIVE_BRAND.spreadshopUrl,
  spotifyPlaylistId: ACTIVE_BRAND.spotifyPlaylistId,
  spotifyPlaylistUrl: ACTIVE_BRAND.spotifyPlaylistUrl,
  umamiWebsiteId: ACTIVE_BRAND.umamiWebsiteId,
  umamiDomains: ACTIVE_BRAND.umamiDomains,
  indexNowKey: ACTIVE_BRAND.indexNowKey,
} as const;

export const LOGO_FILE_ID = '1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP';

export const LOGO_URL_CANDIDATES: readonly string[] = [
  '/logo-hannover.jpg',
  `https://lh3.googleusercontent.com/d/${LOGO_FILE_ID}`,
  `https://drive.google.com/thumbnail?id=${LOGO_FILE_ID}&sz=w1000`,
  `https://drive.google.com/uc?export=view&id=${LOGO_FILE_ID}`,
];

/** Bewusst stabile localStorage-Keys (nicht umbenennen!) */
export const STORAGE_KEYS = {
  theme: 'wcs-theme',
  geocodeCache: 'wcs-geocode-cache-v1',
} as const;

export const CATEGORY_COLORS = {
  party: '#E83E8C',
  kurs: '#0ea5e9',
  workshop: '#f59e0b',
  festival: '#4f46e5',
  sonstiges: '#10b981',
  wsdc: '#7c3aed',
  proWorkshop: ACTIVE_BRAND.id === 'sugarpush' ? '#d97706' : '#0d9488',
} as const;

const ALL_NAV_ITEMS = [
  { label: 'Veranstaltungen', href: '#veranstaltungen', external: false },
  ...(ACTIVE_BRAND.features.hannoverHistory
    ? [{ label: 'Geschichte', href: '#geschichte', external: false }]
    : []),
  ...(ACTIVE_BRAND.id === 'sugarpush'
    ? [{ label: 'Über uns', href: '/about/', external: false }]
    : []),
  { label: 'Impressum & Kontakt', href: '#impressum', external: false },
  ...(ACTIVE_BRAND.features.spreadshop && ACTIVE_BRAND.spreadshopUrl
    ? [{ label: 'Shop', href: ACTIVE_BRAND.spreadshopUrl, external: true }]
    : []),
] as const;

export const NAV_ITEMS = ALL_NAV_ITEMS;

export const PLANNER_NAV_ITEMS = [
  {
    key: 'planer',
    label: 'Event-Planer',
    subtitle: 'Jahres-Timeline & Überschneidungs-Check',
    href: '/planer/',
    dividerBefore: false,
  },
  {
    key: 'events',
    label: 'Alle Events & Termine',
    subtitle: 'Filterbare Liste (Regional, Pro & WSDC)',
    href: '/events/',
    dividerBefore: false,
  },
  {
    key: 'kalender',
    label: 'Monatskalender',
    subtitle: 'Großes Monatsraster & Kalender-Export',
    href: '/kalender/',
    dividerBefore: false,
  },
  {
    key: 'karte',
    label: 'Event-Karte',
    subtitle: 'Interaktive Karte & Umkreissuche',
    href: '/karte/',
    dividerBefore: false,
  },
  {
    key: 'wsdc',
    label: 'WSDC & Pro-Events',
    subtitle: 'Festivals in DE, DACH & Europa',
    href: '/wsdc/',
    dividerBefore: true,
  },
  ...(ACTIVE_BRAND.id === 'sugarpush'
    ? [
        {
          key: 'worldMap',
          label: 'WSDC-Weltkarte',
          subtitle: 'Globale Karte mit Multi-Select-Filtern',
          href: '/de/weltkarte/',
          dividerBefore: false,
        } as const,
        {
          key: 'pros',
          label: 'Pro- & Trainer-Radar',
          subtitle: 'Workshops & Profile nach Gast-Pro',
          href: '/pros/',
          dividerBefore: false,
        } as const,
      ]
    : []),
] as const;

const ALL_TOOL_FOOTER_LINKS = [
  { key: 'planer', label: 'Event-Planer', href: '/planer/' },
  { key: 'events', label: 'Alle Events', href: '/events/' },
  { key: 'kalender', label: 'Monatskalender', href: '/kalender/' },
  { key: 'karte', label: 'Event-Karte', href: '/karte/' },
  { key: 'wsdc', label: 'WSDC-Übersicht', href: '/wsdc/' },
  ...(ACTIVE_BRAND.id === 'sugarpush'
    ? [
        { key: 'worldMap', label: 'WSDC-Weltkarte', href: '/de/weltkarte/' } as const,
        { key: 'pros', label: 'Pro- & Trainer-Radar', href: '/pros/' } as const,
      ]
    : []),
  ...(ACTIVE_BRAND.features.organizersDirectory
    ? [{ key: 'veranstalter', label: 'Anbieter & Konditionen', href: '/veranstalter/' }]
    : []),
  ...(ACTIVE_BRAND.id === 'sugarpush'
    ? [{ key: 'swapBoard', label: 'Swap Board', href: '/swap-board/' } as const]
    : []),
  { key: 'bpm', label: 'BPM-Zähler', href: '/bpm/' },
  ...(ACTIVE_BRAND.id !== 'sugarpush'
    ? [{ key: 'netzwerk', label: 'Szene & Netzwerk', href: '/netzwerk/' } as const]
    : []),
] as const;

export const TOOL_FOOTER_LINKS = ALL_TOOL_FOOTER_LINKS;
