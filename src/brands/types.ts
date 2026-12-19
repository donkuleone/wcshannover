export type BrandId = 'hannover' | 'sugarpush';

export interface BrandFeatures {
  whatsappJoin: boolean;
  facebookGroup: boolean;
  spreadshop: boolean;
  spotifyPlaylist: boolean;
  hannoverHistory: boolean;
  organizersDirectory: boolean;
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
}

export interface TeaserVideoConfig {
  src: string;
  poster: string;
  subtitlesEn?: string;
  durationLabelDe: string;
  durationLabelEn: string;
  durationStamp: string;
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
  liveSheetId: string;
  stagingSheetId: string;
  sheetTab: string;
  appsScriptUrl: string;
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
}
