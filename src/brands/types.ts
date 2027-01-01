export type BrandId = 'hannover' | 'sugarpush';

export interface BrandFeatures {
  whatsappJoin: boolean;
  facebookGroup: boolean;
  spreadshop: boolean;
  spotifyPlaylist: boolean;
  hannoverHistory: boolean;
  organizersDirectory: boolean;
  /** Zeigt Kennzahlen aus öffentlichen Turnierergebnissen (eepro.com, scoring.dance) → eigener Datenschutz-Absatz im Impressum. */
  tournamentInsights: boolean;
}

export interface BrandSeoConfig {
  partnerDomain: string;
  partnerCanonicalUrl: string;
  defaultOgImage: string;
  faviconSvgDataUri: string;
  homeTitleDe: string;
  homeTitleEn: string;
  homeDescriptionDe: string;
  homeDescriptionEn: string;
  homeOgTitleDe: string;
  homeOgTitleEn: string;
  homeOgDescriptionDe: string;
  homeOgDescriptionEn: string;
  sameAs?: readonly string[];
}

export interface TeaserVideoVariant {
  src: string;
  poster: string;
  durationStamp?: string;
  subtitles?: Partial<Record<'de' | 'en' | 'fr' | 'pl', string>>;
  youtubeId?: string;
}

export interface TeaserVideoConfig {
  src: string;
  poster: string;
  subtitlesEn?: string;
  durationLabelDe: string;
  durationLabelEn: string;
  durationStamp: string;
  badgeDe?: string;
  badgeEn?: string;
  titleDe?: string;
  titleEn?: string;
  descriptionDe?: string;
  descriptionEn?: string;
  trackLabel?: string;
  variants?: Partial<Record<'de' | 'en', TeaserVideoVariant>>;
}

export interface BrandConfig {
  id: BrandId;
  domain: string;
  canonicalUrl: string;
  title: string;
  titleEn: string;
  headerTitle: string;
  headerSubtitleDe: string;
  headerSubtitleEn: string;
  claimDe: string;
  claimEn: string;
  defaultHeroCity: string;
  facebookGroupUrl: string;
  spreadshopUrl: string;
  spotifyPlaylistId: string;
  spotifyPlaylistUrl: string;
  umamiWebsiteId: string;
  umamiDomains: string;
  indexNowKey: string;
  features: BrandFeatures;
  seo: BrandSeoConfig;
  teaserVideo?: TeaserVideoConfig;
  whatsappVideo?: TeaserVideoConfig;
}
