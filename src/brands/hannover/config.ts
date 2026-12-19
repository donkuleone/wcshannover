import type { BrandConfig } from '../types.ts';

export const SHARED_SHEET_CONFIG = {
  liveSheetId: '1o-Ch6CUqoTkhTzzBKp9yQPDUae_hh8_sQsfkmf4Atv0',
  stagingSheetId: '1TSrEBU-tJ8zASPN_MDBWx9zRodBW2AmYsgQFLWWMkPc',
  sheetTab: 'Events',
  appsScriptUrl:
    'https://script.google.com/macros/s/AKfycbydXDLN5lzdJGtC9PARLYXIBQxnrPwWcIrkj4caauq8JKeaV2DmIJYcVH_F5yWmVEA6/exec',
} as const;

export const HANNOVER_BRAND_CONFIG: BrandConfig = {
  id: 'hannover',
  domain: 'www.wcs-hannover.de',
  canonicalUrl: 'https://www.wcs-hannover.de/',
  title: 'West Coast Swing Hannover & Region',
  titleEn: 'West Coast Swing Hannover & Region',
  headerTitle: 'West Coast Swing',
  headerSubtitleDe: 'Hannover & Region',
  headerSubtitleEn: 'Hannover & Region',
  claimDe: 'learn global. share local.',
  claimEn: 'learn global. share local.',
  defaultHeroCity: 'hannover',
  ...SHARED_SHEET_CONFIG,
  facebookGroupUrl: 'https://www.facebook.com/groups/wcshannover',
  spreadshopUrl: 'https://wcshannover.myspreadshop.de',
  spotifyPlaylistId: '2zIRu8PJjS73QEYPZwy9LO',
  spotifyPlaylistUrl:
    'https://open.spotify.com/playlist/2zIRu8PJjS73QEYPZwy9LO?si=8BQKosc-TpiXTQK4BP0AYg&utm_source=copy-link&pi=QsrQ3DWKQS61e',
  umamiWebsiteId: '966cde02-2075-4589-9dbb-56fde42b4f52',
  umamiDomains: 'www.wcs-hannover.de,wcs-hannover.de',
  indexNowKey: '5b2b3a9b0ef1213d5ae195af2c9dbd3d',
  features: {
    whatsappJoin: true,
    facebookGroup: true,
    spreadshop: true,
    spotifyPlaylist: true,
    hannoverHistory: true,
    organizersDirectory: true,
  },
  seo: {
    partnerDomain: 'sugarpush.dance',
    partnerCanonicalUrl: 'https://sugarpush.dance/',
    defaultOgImage: 'https://www.wcs-hannover.de/og/home.png',
    faviconSvgDataUri:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' rx='24' fill='%23161E31'/%3E%3Ccircle cx='44' cy='38' r='8' fill='none' stroke='%23FFFFFF' stroke-width='5'/%3E%3Cpath d='M44 46C44 63 39 75 33 93M44 67L54 93M44 53L62 60' fill='none' stroke='%23FFFFFF' stroke-width='5' stroke-linecap='round'/%3E%3Ccircle cx='76' cy='40' r='8' fill='none' stroke='%23FFFFFF' stroke-width='5'/%3E%3Cpath d='M67 36C73 27 87 28 92 38' fill='none' stroke='%23E83E8C' stroke-width='7' stroke-linecap='round'/%3E%3Cpath d='M76 48C74 64 79 76 86 93M75 68L64 93M76 54L62 60' fill='none' stroke='%23FFFFFF' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E",
    homeTitleDe: 'West Coast Swing Hannover & Region – Partys, Kurse, Workshops & Community',
    homeTitleEn: 'West Coast Swing Hannover & Region – Socials, Classes, Pro Events & WSDC Calendar',
    homeDescriptionDe:
      'Alle West Coast Swing (WCS) Partys, Kurse, Workshops und Vereine in Hannover, Garbsen, Gehrden, Hildesheim, Braunschweig und Umgebung im aktuellen Live-Kalender.',
    homeDescriptionEn:
      'West Coast Swing (WCS) socials, classes, workshops, Pro Events, and WSDC festivals in Hannover, Germany, and across Europe – live event planner, calendar, and map.',
    homeOgTitleDe: 'West Coast Swing Hannover & Region – Partys, Kurse & Kalender',
    homeOgTitleEn: 'West Coast Swing Hannover & Region – Socials, Classes & Event Planner',
    homeOgDescriptionDe:
      'Entdecke alle West Coast Swing Partys, Kurse, Workshops und Vereine in Hannover und Umgebung – mit Live-Kalender, Event-Karte und Community-Anschluss.',
    homeOgDescriptionEn:
      'Discover West Coast Swing socials, classes, workshops, Pro Events, and WSDC festivals in Hannover, Germany, and Europe.',
  },
  teaserVideo: {
    src: 'https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v1.mp4',
    poster: 'https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v1.webp',
    subtitlesEn: 'https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v1.en.vtt',
    durationLabelDe: '2 Min',
    durationLabelEn: '2 min',
    durationStamp: '1:52',
  },
};
