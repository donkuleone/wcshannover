import { describe, expect, it } from 'vitest';
import { formatDateDe, formatEventDateDisplay, getRegistrationLinkLabel } from './events.ts';
import { getCategoryLabel, getInklPartyLabel, getInklPartyTooltip } from './filter.ts';
import {
  BILINGUAL_ROUTES,
  detectPreferredBrowserLocale,
  getAlternateLocalePath,
  getBcp47Locale,
  getCountryName,
  getLocaleFromPath,
  getLocalizedRoute,
  getMonthNames,
  getMonthShortNames,
  getWeekdayShortNames,
  hasAlternateLocaleRoute,
  t,
  translateLocationDetailTag,
  translateRecurrence,
  translateRegistrationMode,
} from './i18n.ts';
import { SUGARPUSH_BRAND_CONFIG } from '../brands/index.ts';
import { buildSitemapXml } from './seo.ts';
import { formatTimelineDateBadge, groupTimelineEventsByMonth } from './timeline.ts';
import {
  buildBahnDeUrl,
  buildBookingComUrl,
  buildGoogleHotelsUrl,
  classifyTicketStatus,
  parseVideoLink,
} from './travel.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'test-1',
    status: 'aktiv',
    datum: '2027-03-19',
    endDatum: '2027-03-21',
    uhrzeit: '18:00',
    titel: 'Spring Swing Weekend',
    kategorie: 'festival',
    region: 'hannover',
    regionLabel: 'Hannover',
    ort: 'Tanzhaus Hannover',
    veranstalter: 'WCS Hannover',
    preis: '120 €',
    quelle: '',
    beschreibung: 'Ein tolles Event.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: true,
    pro: false,
    inklParty: 'offen',
    website: 'https://example.com',
    anmeldung: 'https://example.com/register',
    countryCode: 'DE',
    lat: 52.3759,
    lng: 9.732,
    coordSource: 'sheet',
    distanceKm: 0,
    wiederholung: '',
    ...overrides,
  };
}

describe('i18n core & route mapping', () => {
  it('detects locale from URL pathname', () => {
    expect(getLocaleFromPath('/')).toBe('de');
    expect(getLocaleFromPath('/planer/')).toBe('de');
    expect(getLocaleFromPath('/en')).toBe('en');
    expect(getLocaleFromPath('/en/')).toBe('en');
    expect(getLocaleFromPath('/en/planner/')).toBe('en');
    expect(getLocaleFromPath('/en/map/')).toBe('en');
  });

  it('maps localized routes bidirectionally with localized English slugs', () => {
    expect(getLocalizedRoute('planer', 'de')).toBe('/events/');
    expect(getLocalizedRoute('planer', 'en')).toBe('/en/events/');
    expect(getLocalizedRoute('karte', 'en')).toBe('/en/map/');
    expect(getLocalizedRoute('kalender', 'en')).toBe('/en/calendar/');
    expect(getLocalizedRoute('wsdc', 'en')).toBe('/en/wsdc/');
    expect(getLocalizedRoute('bpm', 'en')).toBe('/en/bpm/');
    expect(getLocalizedRoute('netzwerk', 'en')).toBe('/en/network/');
    expect(getLocalizedRoute('veranstalter', 'en')).toBe('/veranstalter/');

    expect(getAlternateLocalePath('/events/', 'en', '?wsdc=eu')).toBe('/en/events/?wsdc=eu');
    expect(getAlternateLocalePath('/en/events/', 'de', '?wsdc=eu')).toBe('/events/?wsdc=eu');
    expect(getAlternateLocalePath('/karte/', 'en')).toBe('/en/map/');
    expect(getAlternateLocalePath('/en/map/', 'de')).toBe('/karte/');
    expect(getAlternateLocalePath('/kalender/', 'en')).toBe('/en/calendar/');
    expect(getAlternateLocalePath('/en/calendar/', 'de')).toBe('/kalender/');
    expect(getAlternateLocalePath('/netzwerk/', 'en')).toBe('/en/network/');
    expect(getAlternateLocalePath('/en/network/', 'de')).toBe('/netzwerk/');
    expect(getAlternateLocalePath('/veranstalter/', 'en')).toBe('/en/');
    expect(getAlternateLocalePath('/events/2027-03-19-test/', 'en')).toBe(
      '/en/events/2027-03-19-test/',
    );
    expect(getAlternateLocalePath('/en/events/2027-03-19-test/', 'de')).toBe(
      '/events/2027-03-19-test/',
    );
  });

  it('supports typed translation lookup and interpolation', () => {
    expect(t('nav.planner', 'de')).toBe('Event-Planer');
    expect(t('nav.planner', 'en')).toBe('Event Planner');
    expect(t('planner.resultsCountPlural', 'de', { count: 12 })).toBe('12 Veranstaltungen');
    expect(t('planner.resultsCountPlural', 'en', { count: 12 })).toBe('12 events');
  });

  it('translates structured Sheet fields deterministically into English', () => {
    expect(getCountryName('DE', 'de')).toBe('Deutschland');
    expect(getCountryName('DE', 'en')).toBe('Germany');
    expect(getCountryName('CH', 'en')).toBe('Switzerland');
    expect(getCountryName('AT', 'en')).toBe('Austria');

    expect(translateRecurrence('Dienstags', 'en')).toBe('Tuesdays');
    expect(translateRecurrence('Jeden 1. Freitag im Monat', 'en')).toBe(
      'Every 1st Friday of the month',
    );
    expect(translateRecurrence('Jeden 1. und 3. Samstag im Monat', 'en')).toBe(
      'Every 1st & 3rd Saturday of the month',
    );
    expect(translateRecurrence('Dienstags', 'de')).toBe('Dienstags');

    expect(translateRegistrationMode('Ohne Partner möglich', 'en')).toBe('No partner required');
    expect(translateRegistrationMode('Paarweise Anmeldung', 'en')).toBe(
      'Partner registration required',
    );
    expect(translateRegistrationMode('Solo & Paar', 'en')).toBe('Solo & couple');

    expect(translateLocationDetailTag('Parkett', 'en')).toBe('Hardwood floor');
    expect(translateLocationDetailTag('Klimaanlage', 'en')).toBe('Air conditioning');
    expect(translateLocationDetailTag('Parkplätze', 'en')).toBe('Parking');
  });

  it('localizes dates, badges, ticket status, and travel deep-links', () => {
    expect(formatDateDe('2027-03-19', 'de')).toBe('Fr. 19.03.2027');
    expect(formatDateDe('2027-03-19', 'en')).toBe('Fri 19 Mar 2027');

    const ev = makeEvent();
    expect(formatEventDateDisplay(ev, 'en')).toBe('Fri 19 Mar – Sun 21 Mar 2027');
    expect(formatTimelineDateBadge(ev, 'en')).toEqual({
      dateText: '19–21 Mar',
      weekdayText: 'Fri–Sun',
    });

    const groups = groupTimelineEventsByMonth([ev], 'en');
    expect(groups[0]?.label).toBe('March 2027');
    expect(groups[0]?.items[0]?.countryName).toBe('Germany');

    expect(getCategoryLabel('kurs', 'en')).toBe('Class');
    expect(getInklPartyLabel('offen', 'en')).toBe('♪ Open social');
    expect(getRegistrationLinkLabel('https://example.com/register', 'en')).toBe('Register');

    const badge = classifyTicketStatus('Early Bird bis 15.02.2027', '2027-01-10', 'en');
    expect(badge?.label).toBe('Early Bird until 15 Feb');
    expect(classifyTicketStatus('Warteliste Follower', '2027-01-10', 'en')?.label).toBe(
      'Waitlist Follower',
    );
    expect(classifyTicketStatus('Ausverkauft', '2027-01-10', 'en')?.label).toBe('Sold out');

    expect(buildGoogleHotelsUrl(ev, 'en')).toContain('hl=en');
    expect(buildGoogleHotelsUrl(ev, 'en')).toContain('Hotels+near+');
    expect(buildBookingComUrl(ev, 'en')).toContain('searchresults.en-gb.html');
    expect(buildBahnDeUrl(ev, 'en')).toContain('https://int.bahn.de/en/buchung/fahrplan/suche#');
    expect(parseVideoLink('https://youtu.be/abc', 'en')?.label).toBe(
      'Aftermovie / Video on YouTube',
    );
  });

  it('emits bilingual /en/ routes with hreflang alternates in sitemap.xml', () => {
    const xml = buildSitemapXml([], '2026-12-18');
    expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    for (const route of BILINGUAL_ROUTES) {
      // Split-Indexing: /pros/ und /about/ gehören kanonisch ausschließlich zu sugarpush.dance
      if (route.key === 'pros' || route.key === 'about') {
        expect(xml).not.toContain(`<loc>https://www.wcs-hannover.de${route.de}</loc>`);
        continue;
      }
      expect(xml).toContain(`<loc>https://www.wcs-hannover.de${route.de}</loc>`);
      expect(xml).toContain(`<loc>https://www.wcs-hannover.de${route.en}</loc>`);
      expect(xml).toContain(
        `hreflang="en" href="https://www.wcs-hannover.de${route.en}"`,
      );
    }
  });

  it('uses EN root + /de/ routes and x-default EN root on Sugar Push', () => {
    expect(getLocaleFromPath('/', 'sugarpush')).toBe('en');
    expect(getLocaleFromPath('/planner/', 'sugarpush')).toBe('en');
    expect(getLocaleFromPath('/de', 'sugarpush')).toBe('de');
    expect(getLocaleFromPath('/de/', 'sugarpush')).toBe('de');
    expect(getLocaleFromPath('/de/planer/', 'sugarpush')).toBe('de');

    expect(getLocalizedRoute('home', 'en', 'sugarpush')).toBe('/');
    expect(
      getAlternateLocalePath('/de/pros/emeline-rochefeuille/', 'en', '', '', 'sugarpush'),
    ).toBe('/pros/emeline-rochefeuille/');
    expect(
      getAlternateLocalePath('/pros/emeline-rochefeuille/', 'de', '', '', 'sugarpush'),
    ).toBe('/de/pros/emeline-rochefeuille/');
    expect(getLocalizedRoute('home', 'de', 'sugarpush')).toBe('/de/');
    expect(getLocalizedRoute('planer', 'en', 'sugarpush')).toBe('/events/');
    expect(getLocalizedRoute('planer', 'de', 'sugarpush')).toBe('/de/events/');

    expect(getAlternateLocalePath('/', 'de', '?q=berlin', '#veranstaltungen', 'sugarpush')).toBe(
      '/de/?q=berlin#veranstaltungen',
    );
    expect(getAlternateLocalePath('/de/events/', 'en', '?wsdc=eu', '', 'sugarpush')).toBe(
      '/events/?wsdc=eu',
    );

    expect(hasAlternateLocaleRoute('/', 'sugarpush')).toBe(true);
    expect(hasAlternateLocaleRoute('/de/events/', 'sugarpush')).toBe(true);
    expect(hasAlternateLocaleRoute('/events/2027-03-19-test/', 'sugarpush')).toBe(true);
    expect(hasAlternateLocaleRoute('/de/events/2027-03-19-test/', 'sugarpush')).toBe(true);
    expect(getLocaleFromPath('/events/2027-03-19-test/', 'sugarpush')).toBe('en');
    expect(getLocaleFromPath('/de/events/2027-03-19-test/', 'sugarpush')).toBe('de');
    expect(getAlternateLocalePath('/events/2027-03-19-test/', 'de', '', '', 'sugarpush')).toBe(
      '/de/events/2027-03-19-test/',
    );
    expect(getAlternateLocalePath('/de/events/2027-03-19-test/', 'en', '', '', 'sugarpush')).toBe(
      '/events/2027-03-19-test/',
    );
    expect(hasAlternateLocaleRoute('/stats/', 'sugarpush')).toBe(false);

    expect(detectPreferredBrowserLocale(['de-DE', 'en-US'])).toBe('de');
    expect(detectPreferredBrowserLocale(['en-GB', 'de'])).toBe('en');
    expect(detectPreferredBrowserLocale(['fr-FR', 'de-AT'])).toBe('de');
    expect(detectPreferredBrowserLocale(['fr-FR', 'es-ES'])).toBeNull();

    const spXml = buildSitemapXml([], '2026-12-18', SUGARPUSH_BRAND_CONFIG);
    expect(spXml).toContain('<loc>https://sugarpush.dance/</loc>');
    expect(spXml).toContain('<loc>https://sugarpush.dance/de/</loc>');
    expect(spXml).toContain('<loc>https://sugarpush.dance/insights/</loc>');
    expect(spXml).toContain('<loc>https://sugarpush.dance/de/insights/</loc>');
    expect(spXml).toContain('<loc>https://sugarpush.dance/insights/wsdc-progression/</loc>');
    expect(spXml).toContain('<loc>https://sugarpush.dance/de/insights/wsdc-progression/</loc>');
    expect(spXml).toContain('hreflang="x-default" href="https://sugarpush.dance/"');
    expect(spXml).toContain('hreflang="de" href="https://sugarpush.dance/de/"');
    expect(spXml).toContain('hreflang="en" href="https://sugarpush.dance/"');
    expect(spXml).not.toContain('https://sugarpush.dance/en/');
  });

  it('localizes category/inklParty badges and date helpers for DE/EN/FR/PL', () => {
    expect(getCategoryLabel('kurs', 'de')).toBe('Kurs');
    expect(getCategoryLabel('kurs', 'en')).toBe('Class');
    expect(getCategoryLabel('kurs', 'fr')).toBe('Cours');
    expect(getCategoryLabel('kurs', 'pl')).toBe('Kurs');

    expect(getCategoryLabel('party', 'fr')).toBe('Soirée / Social');
    expect(getCategoryLabel('party', 'pl')).toBe('Impreza / Social');
    expect(getCategoryLabel('workshop', 'pl')).toBe('Warsztaty');
    expect(getCategoryLabel('sonstiges', 'fr')).toBe('Autre');
    expect(getCategoryLabel('sonstiges', 'pl')).toBe('Inne');

    expect(getInklPartyLabel('offen', 'de')).toBe('♪ Offene Party');
    expect(getInklPartyLabel('offen', 'en')).toBe('♪ Open social');
    expect(getInklPartyLabel('offen', 'fr')).toBe('♪ Social ouvert');
    expect(getInklPartyLabel('teilnehmer', 'fr')).toBe('♪ social inclus');
    expect(getInklPartyLabel('offen', 'pl')).toBe('♪ Otwarty social');
    expect(getInklPartyLabel('teilnehmer', 'pl')).toBe('♪ w tym social');

    expect(getInklPartyTooltip('offen', 'fr')).toContain('Soirée ouverte');
    expect(getInklPartyTooltip('offen', 'pl')).toContain('Otwarta impreza');
    expect(getInklPartyTooltip('teilnehmer', 'fr')).toContain('participants');
    expect(getInklPartyTooltip('teilnehmer', 'pl')).toContain('uczestników');

    expect(getBcp47Locale('de')).toBe('de-DE');
    expect(getBcp47Locale('en')).toBe('en-GB');
    expect(getBcp47Locale('fr')).toBe('fr-FR');
    expect(getBcp47Locale('pl')).toBe('pl-PL');

    expect(getMonthNames('fr')[1]).toBe('Février');
    expect(getMonthNames('pl')[1]).toBe('Luty');
    expect(getMonthShortNames('pl')[11]).toBe('gru');
    expect(getWeekdayShortNames('fr')[1]).toBe('lun.');
    expect(getWeekdayShortNames('pl')[1]).toBe('pon.');
  });

  it('guards public UI files against new binary isDe?/isEn? ternaries', () => {
    const rawFiles = import.meta.glob<string>(
      ['/src/App.tsx', '/src/components/*.tsx', '/src/pages/*.tsx'],
      { query: '?raw', import: 'default', eager: true },
    );

    // Explicitly allowed legacy/data-fallback ternaries only (e.g. DE/EN curated bios, GeoJSON names, OSM tile URL, embedLang fallback).
    const allowedMaxByFile: Record<string, number> = {
      'src/pages/ProsPage.tsx': 8,
      'src/pages/WorldMapPage.tsx': 2,
      'src/components/EmbedBuilder.tsx': 1,
      'src/components/OrganizerSiteMockups.tsx': 3,
    };

    const pattern = /\bisDe\s*\?|\bisEn\s*\?/g;
    const violations: string[] = [];

    for (const [globPath, content] of Object.entries(rawFiles)) {
      const rel = globPath.replace(/^\//, '');
      const base = rel.split('/').pop() ?? '';
      if (base.startsWith('Admin') || base.includes('.test.')) continue;
      const matches = content.match(pattern)?.length ?? 0;
      const maxAllowed = allowedMaxByFile[rel] ?? 0;
      if (matches > maxAllowed) {
        violations.push(`${rel}: found ${matches} (max allowed ${maxAllowed}) — use pickPublic(..., publicLocale) instead`);
      }
    }

    expect(violations).toEqual([]);
  });
});
