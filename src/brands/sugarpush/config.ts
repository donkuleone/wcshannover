import { SHARED_SHEET_CONFIG } from '../hannover/config.ts';
import type { BrandConfig } from '../types.ts';

export const SUGARPUSH_BRAND_CONFIG: BrandConfig = {
  id: 'sugarpush',
  domain: 'sugarpush.dance',
  canonicalUrl: 'https://sugarpush.dance/',
  title: 'Sugar Push',
  titleEn: 'Sugar Push',
  headerTitle: 'Sugar Push',
  headerSubtitleDe: '',
  headerSubtitleEn: '',
  claimDe: 'West Coast Swing Events & Socials in Europa & weltweit.',
  claimEn: 'West Coast Swing Events & Socials across Europe & beyond.',
  defaultHeroCity: 'all',
  ...SHARED_SHEET_CONFIG,
  facebookGroupUrl: '',
  spreadshopUrl: '',
  spotifyPlaylistId: '2zIRu8PJjS73QEYPZwy9LO',
  spotifyPlaylistUrl:
    'https://open.spotify.com/playlist/2zIRu8PJjS73QEYPZwy9LO?si=8BQKosc-TpiXTQK4BP0AYg&utm_source=copy-link&pi=QsrQ3DWKQS61e',
  umamiWebsiteId: 'f29703f1-a41b-40f1-88f1-f707d50a1d36',
  umamiDomains: 'sugarpush.dance,www.sugarpush.dance',
  indexNowKey: '8e4c1a7f3b9d2056e1c4a8b7d3f9021e',
  features: {
    whatsappJoin: false,
    facebookGroup: false,
    spreadshop: false,
    spotifyPlaylist: false,
    hannoverHistory: false,
    organizersDirectory: false,
  },
  seo: {
    partnerDomain: 'www.wcs-hannover.de',
    partnerCanonicalUrl: 'https://www.wcs-hannover.de/',
    defaultOgImage: 'https://sugarpush.dance/og/home.png',
    faviconSvgDataUri:
      "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Crect width='120' height='120' rx='24' fill='%230F1A20'/%3E%3Cline x1='22' y1='96' x2='98' y2='96' stroke='%2314B8A6' stroke-width='5' stroke-linecap='round'/%3E%3Ccircle cx='44' cy='38' r='8' fill='none' stroke='%23F7FAFA' stroke-width='5'/%3E%3Cpath d='M44 46C46 62 41 75 35 90M44 65L54 90M45 53L60 61' fill='none' stroke='%23F7FAFA' stroke-width='5' stroke-linecap='round'/%3E%3Ccircle cx='76' cy='40' r='8' fill='none' stroke='%23F7FAFA' stroke-width='5'/%3E%3Cpath d='M69 36C74 28 87 29 91 38' fill='none' stroke='%2314B8A6' stroke-width='6.5' stroke-linecap='round'/%3E%3Cpath d='M76 48C73 63 78 75 85 90M75 66L65 90M75 54L60 61' fill='none' stroke='%23F7FAFA' stroke-width='5' stroke-linecap='round'/%3E%3C/svg%3E",
    homeTitleDe: 'Sugar Push – West Coast Swing Events, Socials & WSDC-Kalender (Europa & weltweit)',
    homeTitleEn: 'Sugar Push – West Coast Swing Events & Socials across Europe & beyond',
    homeDescriptionDe:
      'Kuratierter West Coast Swing Event-Kalender für Europa & weltweit: WSDC-Festivals, Pro-Workshops, Socials, Jahres-Timeline, Event-Karte und BPM-Zähler.',
    homeDescriptionEn:
      'Curated West Coast Swing event calendar across Europe & beyond: WSDC festivals, Pro workshops, local socials, annual timeline, interactive map, and BPM counter.',
    homeOgTitleDe: 'Sugar Push – West Coast Swing Events & Socials in Europa & weltweit',
    homeOgTitleEn: 'Sugar Push – West Coast Swing Events & Socials across Europe & beyond',
    homeOgDescriptionDe:
      'Entdecke kuratierte West Coast Swing Socials, Pro-Workshops und WSDC-Festivals in Europa & weltweit – mit Jahres-Planer, Karte und Kalender-Export.',
    homeOgDescriptionEn:
      'Discover curated West Coast Swing socials, Pro workshops, and WSDC festivals across Europe & beyond – with annual planner, map, and calendar export.',
  },
};
