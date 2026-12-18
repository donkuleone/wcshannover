/**
 * Feste URLs, Ressourcen-IDs und Konfigurationskonstanten für wcs-hannover.de
 * (Single Source of Truth gemäß GEMINI.md).
 */
export const SITE_CONFIG = {
  canonicalUrl: 'https://www.wcs-hannover.de/',
  title: 'West Coast Swing Hannover & Region',
  claim: 'learn global. share local.',
  liveSheetId: '1o-Ch6CUqoTkhTzzBKp9yQPDUae_hh8_sQsfkmf4Atv0',
  stagingSheetId: '1TSrEBU-tJ8zASPN_MDBWx9zRodBW2AmYsgQFLWWMkPc',
  sheetTab: 'Events',
  appsScriptUrl:
    'https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec',
  facebookGroupUrl: 'https://www.facebook.com/groups/wcshannover',
  spreadshopUrl: 'https://wcshannover.myspreadshop.de',
  spotifyPlaylistId: '2zIRu8PJjS73QEYPZwy9LO',
  spotifyPlaylistUrl:
    'https://open.spotify.com/playlist/2zIRu8PJjS73QEYPZwy9LO?si=8BQKosc-TpiXTQK4BP0AYg&utm_source=copy-link&pi=QsrQ3DWKQS61e',
  umamiWebsiteId: '966cde02-2075-4589-9dbb-56fde42b4f52',
} as const;

export const LOGO_FILE_ID = '1IJL3oubfPS54iuk1KyBRGfUN5qKGZAjP';

export const LOGO_URL_CANDIDATES: readonly string[] = [
  `https://lh3.googleusercontent.com/d/${LOGO_FILE_ID}`,
  `https://drive.google.com/thumbnail?id=${LOGO_FILE_ID}&sz=w1000`,
  `https://drive.google.com/uc?export=view&id=${LOGO_FILE_ID}`,
];

/** Bewusst stabile localStorage-Keys (nicht umbenennen!) */
export const STORAGE_KEYS = {
  theme: 'wcs-theme',
  geocodeCache: 'wcs-geocode-cache-v1',
  appsScriptUrl: 'wcs-apps-script-url',
} as const;

export const CATEGORY_COLORS = {
  party: '#E83E8C',
  kurs: '#0ea5e9',
  workshop: '#f59e0b',
  festival: '#4f46e5',
  sonstiges: '#10b981',
  wsdc: '#7c3aed',
  proWorkshop: '#0d9488',
} as const;

export const NAV_ITEMS = [
  { label: 'Veranstaltungen', href: '#veranstaltungen', external: false },
  { label: 'Geschichte', href: '#geschichte', external: false },
  { label: 'Impressum & Kontakt', href: '#impressum', external: false },
  { label: 'Shop', href: SITE_CONFIG.spreadshopUrl, external: true },
] as const;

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
] as const;

export const TOOL_FOOTER_LINKS = [
  { key: 'planer', label: 'Event-Planer', href: '/planer/' },
  { key: 'events', label: 'Alle Events', href: '/events/' },
  { key: 'kalender', label: 'Monatskalender', href: '/kalender/' },
  { key: 'karte', label: 'Event-Karte', href: '/karte/' },
  { key: 'wsdc', label: 'WSDC-Übersicht', href: '/wsdc/' },
  { key: 'veranstalter', label: 'Anbieter & Konditionen', href: '/veranstalter/' },
  { key: 'bpm', label: 'BPM-Zähler', href: '/bpm/' },
  { key: 'netzwerk', label: 'Szene & Netzwerk', href: '/netzwerk/' },
] as const;
