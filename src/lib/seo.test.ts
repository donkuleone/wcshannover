import { describe, expect, it } from 'vitest';
import { renderStaticEventDetailHtml } from './eventPageTemplate.ts';
import {
  SEO_TITLE_MAX_LEN,
  buildEventEndDateIso,
  buildEventSeoTitle,
  buildEventSlug,
  buildEventStartDateIso,
  buildSingleDanceEventJsonLd,
  buildSingleEventDetailJsonLd,
  buildSitemapXml,
  buildWsdcTimelineJsonLd,
  fitSeoTitle,
  getBerlinOffsetForDate,
  getEventDetailPath,
  getEventGeneratedLocales,
  getShortBrandTitle,
  hasEventDetailPage,
  isDatedRegionalEvent,
  isIndexableEventPage,
  isIndexableRegionalEvent,
  isNonDachLocalSocial,
  parseOfferFromPrice,
} from './seo.ts';
import { HANNOVER_BRAND_CONFIG } from '../brands/hannover/config.ts';
import { SUGARPUSH_BRAND_CONFIG } from '../brands/sugarpush/config.ts';
import { withHomeCityDistances } from './plannerFilter.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    status: 'aktiv',
    id: 'ev-101',
    datum: '2026-12-19',
    endDatum: '',
    uhrzeit: '19:30 – 23:30 Uhr',
    titel: 'WCS Weihnachts-Party Hannover',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · 0 km',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Tanzschule Beispiel, Lister Meile 10, 30161 Hannover',
    veranstalter: 'WCS Hannover',
    preis: '10 €',
    quelle: 'https://example.com/quelle',
    beschreibung: 'Gemütliche West Coast Swing Party in Hannover.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    website: 'https://example.com/party',
    anmeldung: 'https://example.com/register',
    wiederholung: '',
    lat: 52.38,
    lng: 9.74,
    ...overrides,
  };
}

describe('seo helpers (Paket 2 + WSDC Option 2)', () => {
  it('builds detail pages for all active offerings, indexes regional + DACH WSDC, and marks non-DACH EU WSDC as noindex', () => {
    const regional = makeEvent();
    const ongoing = makeEvent({ datum: '', kategorie: 'kurs' });
    const wsdcDe = makeEvent({
      id: 'wsdc-de',
      wsdc: true,
      titel: 'Swing Creation Hamburg',
      region: 'hamburg',
      regionLabel: 'Hamburg · ~155 km',
      countryCode: 'DE',
    });
    const wsdcCh = makeEvent({
      id: 'wsdc-ch',
      wsdc: true,
      titel: 'Swiss Open WCS',
      region: 'geneva',
      regionLabel: 'Genf (CH) · ~835 km',
      ort: 'Genf (Schweiz)',
      countryCode: 'DE',
    });
    const wsdcUk = makeEvent({
      id: 'wsdc-uk',
      wsdc: true,
      titel: 'New Years Swing Fling',
      region: 'london',
      regionLabel: 'London (UK) · ~890 km',
      ort: 'London (Vereinigtes Königreich)',
      countryCode: 'DE',
    });

    expect(isIndexableRegionalEvent(regional)).toBe(true);
    expect(isIndexableRegionalEvent(ongoing)).toBe(true);
    expect(isDatedRegionalEvent(ongoing)).toBe(false);
    expect(isIndexableRegionalEvent(wsdcDe)).toBe(false);

    expect(hasEventDetailPage(regional)).toBe(true);
    expect(hasEventDetailPage(wsdcDe)).toBe(true);
    expect(hasEventDetailPage(wsdcUk)).toBe(true);
    expect(getEventDetailPath(wsdcDe)).toMatch(/^\/events\/2026-12-19-swing-creation-hamburg-/);
    expect(getEventDetailPath(wsdcUk)).toMatch(/^\/events\/2026-12-19-new-years-swing-fling-london-/);

    expect(isIndexableEventPage(regional)).toBe(true);
    expect(isIndexableEventPage(ongoing)).toBe(true);
    expect(isIndexableEventPage(wsdcDe)).toBe(true);
    expect(isIndexableEventPage(wsdcCh)).toBe(true);
    expect(isIndexableEventPage(wsdcUk)).toBe(false);
  });

  it('excludes non-DACH local socials from hannover and emits EN-only on sugarpush (Stufe 0)', () => {
    const frSocial = makeEvent({
      id: 'fr-soc-1',
      titel: 'Paris Social Night',
      region: 'paris',
      regionLabel: 'Paris (FR)',
      countryCode: 'FR',
      distanceKm: 750,
      wsdc: false,
      pro: false,
      kategorie: 'party',
    });
    const frPro = makeEvent({
      id: 'fr-pro-1',
      titel: 'Lyon Pro Intensive',
      region: 'lyon',
      regionLabel: 'Lyon (FR)',
      countryCode: 'FR',
      distanceKm: 850,
      wsdc: false,
      pro: true,
      kategorie: 'workshop',
    });
    const atSocial = makeEvent({
      id: 'at-soc-1',
      titel: 'Wien Social',
      region: 'wien',
      regionLabel: 'Wien (AT)',
      countryCode: 'AT',
      distanceKm: 650,
      wsdc: false,
      pro: false,
      kategorie: 'party',
    });

    expect(isNonDachLocalSocial(frSocial)).toBe(true);
    expect(isNonDachLocalSocial(frPro)).toBe(false);
    expect(isNonDachLocalSocial(atSocial)).toBe(false);

    // Hannover: ausländisches Social wird weder gebaut noch indexiert
    expect(getEventGeneratedLocales(frSocial, HANNOVER_BRAND_CONFIG)).toEqual([]);
    expect(isIndexableEventPage(frSocial, HANNOVER_BRAND_CONFIG)).toBe(false);
    expect(isIndexableEventPage(frPro, HANNOVER_BRAND_CONFIG)).toBe(true);
    expect(isIndexableEventPage(atSocial, HANNOVER_BRAND_CONFIG)).toBe(true);

    // Sugar Push: ausländisches Social nur in EN (kein /de/, kein totes hreflang="de")
    expect(getEventGeneratedLocales(frSocial, SUGARPUSH_BRAND_CONFIG)).toEqual(['en']);
    expect(getEventGeneratedLocales(frPro, SUGARPUSH_BRAND_CONFIG)).toEqual(['de', 'en']);
    expect(getEventGeneratedLocales(atSocial, SUGARPUSH_BRAND_CONFIG)).toEqual(['de', 'en']);

    const frSlug = buildEventSlug(frSocial);
    expect(getEventDetailPath(frSocial, 'de', SUGARPUSH_BRAND_CONFIG)).toBe(`/events/${frSlug}/`);
    expect(getEventDetailPath(frSocial, 'en', SUGARPUSH_BRAND_CONFIG)).toBe(`/events/${frSlug}/`);
    expect(getEventDetailPath(frSocial, 'de', HANNOVER_BRAND_CONFIG)).toBe(
      `https://sugarpush.dance/events/${frSlug}/`,
    );
    expect(getEventDetailPath(frSocial, 'en', HANNOVER_BRAND_CONFIG)).toBe(
      `https://sugarpush.dance/events/${frSlug}/`,
    );
    expect(getEventDetailPath(frPro, 'de', SUGARPUSH_BRAND_CONFIG)).toBe(
      `/de/events/${buildEventSlug(frPro)}/`,
    );

    const spXml = buildSitemapXml([frSocial, frPro], '2026-12-27', SUGARPUSH_BRAND_CONFIG);
    expect(spXml).toContain(`https://sugarpush.dance/events/${frSlug}/`);
    expect(spXml).not.toContain(`https://sugarpush.dance/de/events/${frSlug}/`);

    const hanXml = buildSitemapXml([frSocial, frPro], '2026-12-27', HANNOVER_BRAND_CONFIG);
    expect(hanXml).not.toContain(frSlug);
    expect(hanXml).toContain(buildEventSlug(frPro));
  });

  it('keeps EN fallback path for non-DACH socials even when distanceKm is remapped to 0 or null', () => {
    const plSocial = makeEvent({
      id: 'pl-social-krakow-test',
      titel: 'Praktis WCS Kraków',
      region: 'krakow',
      regionLabel: 'Kraków',
      countryCode: 'PL',
      distanceKm: 755,
      wsdc: false,
      pro: false,
      kategorie: 'party',
      lat: 50.0647,
      lng: 19.945,
    });
    const slug = buildEventSlug(plSocial);
    expect(isNonDachLocalSocial(plSocial)).toBe(true);
    expect(getEventDetailPath(plSocial, 'de', SUGARPUSH_BRAND_CONFIG)).toBe(`/events/${slug}/`);

    const nullDist = { ...plSocial, distanceKm: null };
    expect(isNonDachLocalSocial(nullDist)).toBe(true);
    expect(getEventDetailPath(nullDist, 'de', SUGARPUSH_BRAND_CONFIG)).toBe(`/events/${slug}/`);

    // Simulate user choosing Kraków as home city in the client-side filter (remaps distanceKm -> 0)
    const [remapped] = withHomeCityDistances([plSocial], 'krakow', [50.0647, 19.945]);
    expect(remapped.distanceKm).toBe(0);
    expect(isNonDachLocalSocial(remapped)).toBe(true);
    expect(getEventDetailPath(remapped, 'de', SUGARPUSH_BRAND_CONFIG)).toBe(`/events/${slug}/`);
  });

  it('builds deterministic German URL-safe slugs for dated, ongoing courses, and recurring socials', () => {
    const slugA = buildEventSlug(makeEvent({ id: 'ev-1', titel: 'Übungsabend & Party Grüße' }));
    const slugB = buildEventSlug(makeEvent({ id: 'ev-2', titel: 'Übungsabend & Party Grüße' }));
    expect(slugA).toMatch(/^2026-12-19-uebungsabend-party-gruesse-hannover-[a-z0-9]+$/);
    expect(slugA).not.toBe(slugB);

    const courseSlug = buildEventSlug(
      makeEvent({ id: 'k-1', datum: '', kategorie: 'kurs', titel: 'WCS Level 1 (Fortlaufend)' }),
    );
    expect(courseSlug).toMatch(/^kurs-wcs-level-1-fortlaufend-hannover-[a-z0-9]+$/);

    const socialSlug = buildEventSlug(
      makeEvent({ id: 's-1', datum: '', kategorie: 'party', titel: 'Weekly Social' }),
    );
    expect(socialSlug).toMatch(/^laufend-weekly-social-hannover-[a-z0-9]+$/);
  });

  it('prefers valid persisted event slug over recomputed slug even after date/title/city edits', () => {
    const frozen = '2027-06-25-swing-fiction-2027-wsdc-registry-event-brno-hoidl9';
    const edited = makeEvent({
      id: 'ev-sf',
      datum: '2027-06-24',
      titel: 'Swing Fiction 2027 (Updated Title)',
      region: 'brno',
      regionLabel: 'Brünn / Brno',
      slug: frozen,
    });
    expect(buildEventSlug(edited)).toBe(frozen);

    const invalidSlug = makeEvent({
      id: 'ev-sf',
      datum: '2027-06-24',
      titel: 'Swing Fiction 2027',
      region: 'brno',
      regionLabel: 'Brünn / Brno',
      slug: 'BAD SLUG/!!',
    });
    expect(buildEventSlug(invalidSlug)).toMatch(/^2027-06-24-swing-fiction-2027-brno-[a-z0-9]+$/);
  });

  it('computes accurate Europe/Berlin DST offsets and ISO startDate with time', () => {
    expect(getBerlinOffsetForDate('2026-12-19')).toBe('+01:00');
    expect(getBerlinOffsetForDate('2026-07-15')).toBe('+02:00');
    expect(buildEventStartDateIso('2026-12-19', '19:30 – 23:00 Uhr')).toBe(
      '2026-12-19T19:30:00+01:00',
    );
    expect(buildEventStartDateIso('2026-07-15', 'ab 9:00 Uhr')).toBe('2026-07-15T09:00:00+02:00');
    expect(buildEventStartDateIso('2026-12-19', '')).toBe('2026-12-19');

    expect(buildEventEndDateIso('2026-12-19', '', '19:30 – 23:30 Uhr')).toBe(
      '2026-12-19T23:30:00+01:00',
    );
    expect(buildEventEndDateIso('2026-12-19', '', '20:00 – 01:00 Uhr')).toBe(
      '2026-12-20T01:00:00+01:00',
    );
    expect(buildEventEndDateIso('2026-12-19', '', 'ab 20:00 Uhr')).toBe('2026-12-19');
    expect(buildEventEndDateIso('2026-12-30', '2027-01-03', '')).toBe('2027-01-03');
  });

  it('parses structured Offers for free, Euro, CHF, validFrom and SoldOut events', () => {
    expect(parseOfferFromPrice('Eintritt frei', 'https://wcs-hannover.de/')).toMatchObject({
      '@type': 'Offer',
      price: 0,
      priceCurrency: 'EUR',
      availability: 'https://schema.org/InStock',
    });
    expect(
      parseOfferFromPrice('12,50 € pro Person', 'https://wcs-hannover.de/', {
        validFrom: '2026-12-01',
      }),
    ).toMatchObject({
      '@type': 'Offer',
      price: 12.5,
      priceCurrency: 'EUR',
      validFrom: '2026-12-01',
    });
    expect(
      parseOfferFromPrice('190–250 CHF Full Pass', 'https://wcs-hannover.de/', {
        validFrom: '2026-12-01',
        ticketStatus: 'Ausverkauft',
      }),
    ).toMatchObject({
      '@type': 'Offer',
      price: 190,
      priceCurrency: 'CHF',
      availability: 'https://schema.org/SoldOut',
      validFrom: '2026-12-01',
    });
    expect(parseOfferFromPrice('auf Anfrage', 'https://wcs-hannover.de/')).toBeNull();
  });

  it('generates DanceEvent for dated regional & WSDC events, Course for ongoing courses, and EventSeries for recurring socials', () => {
    const ev = makeEvent();
    const ld = buildSingleDanceEventJsonLd(ev, { includeContext: true });
    expect(ld['@type']).toBe('DanceEvent');
    expect(ld.startDate).toBe('2026-12-19T19:30:00+01:00');
    expect(ld.endDate).toBe('2026-12-19T23:30:00+01:00');
    expect(ld.performer).toEqual({ '@type': 'PerformingGroup', name: 'WCS Hannover' });
    expect(String(ld.url)).toMatch(/^https:\/\/www\.wcs-hannover\.de\/events\/2026-12-19-/);
    expect(ld.offers).toMatchObject({
      price: 10,
      priceCurrency: 'EUR',
      validFrom: '2026-12-01',
    });

    const proWithTrainers = buildSingleDanceEventJsonLd(
      makeEvent({ trainer: 'Maxence Martin, Virginie Grondin' }),
    );
    expect(proWithTrainers.performer).toEqual([
      { '@type': 'Person', name: 'Maxence Martin' },
      { '@type': 'Person', name: 'Virginie Grondin' },
    ]);
    const location = ld.location as Record<string, unknown>;
    expect(location.geo).toEqual({
      '@type': 'GeoCoordinates',
      latitude: 52.38,
      longitude: 9.74,
    });

    const wsdcUkLd = buildSingleEventDetailJsonLd(
      makeEvent({
        id: 'wsdc-uk-1',
        wsdc: true,
        titel: 'New Years Swing Fling',
        datum: '2026-12-30',
        endDatum: '2027-01-03',
        uhrzeit: '',
        region: 'london',
        regionLabel: 'London (UK) · ~890 km',
        ort: 'London (Vereinigtes Königreich)',
        countryCode: 'DE',
      }),
    );
    expect(wsdcUkLd['@type']).toBe('DanceEvent');
    expect(wsdcUkLd.endDate).toBe('2027-01-03');
    const ukAddress = (wsdcUkLd.location as Record<string, unknown>).address as Record<string, unknown>;
    expect(ukAddress.addressCountry).toBe('GB');

    const courseLd = buildSingleEventDetailJsonLd(
      makeEvent({ id: 'k-1', datum: '', kategorie: 'kurs', titel: 'WCS Kurs Fortlaufend' }),
    );
    expect(courseLd['@type']).toBe('Course');
    expect(courseLd.startDate).toBeUndefined();
    expect((courseLd.hasCourseInstance as Record<string, unknown>)['@type']).toBe('CourseInstance');

    const seriesLd = buildSingleEventDetailJsonLd(
      makeEvent({ id: 's-1', datum: '', kategorie: 'party', titel: 'WCS Practice Lounge' }),
    );
    expect(seriesLd['@type']).toBe('EventSeries');
    expect(seriesLd.startDate).toBeUndefined();
  });

  it('renders WSDC detail HTML with index for DACH, noindex for EU, WSDC badge, and WSDC deep links', () => {
    const wsdcDe = makeEvent({
      id: 'wsdc-de-1',
      wsdc: true,
      kategorie: 'festival',
      titel: 'Swing Creation Hamburg 2027',
      datum: '2027-08-26',
      endDatum: '2027-08-29',
      uhrzeit: '',
      region: 'hamburg',
      regionLabel: 'Hamburg · ~155 km',
      ort: 'Hamburg',
      countryCode: 'DE',
    });
    const wsdcEu = makeEvent({
      id: 'wsdc-fr-1',
      wsdc: true,
      kategorie: 'festival',
      titel: 'French Open WCS',
      datum: '2027-05-01',
      endDatum: '2027-05-04',
      uhrzeit: '',
      region: 'paris',
      regionLabel: 'Paris (FR) · ~775 km',
      ort: 'Paris (Frankreich)',
      countryCode: 'FR',
    });

    const htmlDe = renderStaticEventDetailHtml(wsdcDe, [wsdcDe, wsdcEu]);
    expect(htmlDe).toContain('<meta name="robots" content="index, follow" />');
    expect(htmlDe).toContain('★ WSDC-Festival');
    expect(htmlDe).toContain('class="card card-wsdc"');
    expect(htmlDe).toContain('data-umami-event-wsdc="ja"');
    expect(htmlDe).toContain('data-umami-event-pro="nein"');
    expect(htmlDe).toContain('data-umami-event-titel="Swing Creation Hamburg 2027"');
    expect(htmlDe).toContain('data-umami-event="Event-Detailseite" data-umami-event-bereich="Verwandte Termine"');
    expect(htmlDe).toContain('data-umami-event="Tool-Link (Footer)" data-umami-event-tool="events">Alle Events &amp; Termine</a>');
    expect(htmlDe).toContain('data-umami-event="Tool-Link (Footer)" data-umami-event-tool="kalender">Monatskalender</a>');
    expect(htmlDe).toContain('data-umami-event="Tool-Link (Footer)" data-umami-event-tool="karte">Event-Karte</a>');
    expect(htmlDe).toContain('data-umami-event="Tool-Link (Footer)" data-umami-event-tool="wsdc">WSDC-Übersicht</a>');
    expect(htmlDe).toContain('id="detail-cal-btn"');
    expect(htmlDe).toContain('id="detail-cal-menu"');
    expect(htmlDe).toContain('class="btn-icon"');
    expect(htmlDe).not.toContain('Auf der Event-Karte');
    expect(htmlDe).not.toContain('Im Live-Kalender');
    expect(htmlDe).toContain('class="meta-value meta-value-date"');
    expect(htmlDe).toContain('.meta-value-date { font-weight: 700; color: var(--pink-text); }');
    expect(htmlDe).toContain('href="/?wsdc=only&amp;region=de#veranstaltungen" rel="nofollow"');
    expect(htmlDe).toContain('"item": "https://www.wcs-hannover.de/wsdc/"');
    expect(htmlDe).not.toContain('"item": "https://www.wcs-hannover.de/?wsdc=');

    const htmlEu = renderStaticEventDetailHtml(wsdcEu, [wsdcDe, wsdcEu]);
    expect(htmlEu).toContain('<meta name="robots" content="noindex, follow" />');
    expect(htmlEu).not.toContain('rel="alternate" hreflang="de"');
    expect(htmlEu).not.toContain('rel="alternate" hreflang="en"');
    expect(htmlEu).not.toContain('rel="alternate" hreflang="x-default"');
    expect(htmlEu).toContain('★ WSDC-Festival');
    expect(htmlEu).toContain('class="meta-value meta-value-date"');
    expect(htmlEu).toContain('href="/?wsdc=only&amp;region=eu#veranstaltungen" rel="nofollow"');
  });

  it('renders Pro-Event detail HTML with index, teal ★ Pro-Event badge, and breadcrumb', () => {
    const proDresden = makeEvent({
      id: 'pro-dd-1',
      wsdc: false,
      pro: true,
      kategorie: 'workshop',
      titel: 'Oster-Intensive Dresden',
      datum: '2027-03-26',
      endDatum: '2027-03-28',
      region: 'dresden',
      regionLabel: 'Dresden · ~370 km',
      distanceKm: 370,
      ort: 'Tanzschule Lax, Dresden',
      countryCode: 'DE',
    });

    const htmlPro = renderStaticEventDetailHtml(proDresden, [proDresden]);
    expect(htmlPro).toContain('<meta name="robots" content="index, follow" />');
    expect(htmlPro).toContain('★ Pro-Event');
    expect(htmlPro).toContain('class="card card-pro"');
    expect(htmlPro).toContain('class="meta-value meta-value-date"');
    expect(htmlPro).toContain('.meta-value-date { font-weight: 700; color: var(--pink-text); }');
    expect(htmlPro).toContain('data-umami-event-pro="ja"');
    expect(htmlPro).toContain('data-pro="ja"');
    expect(htmlPro).toContain('data-umami-event-titel="Oster-Intensive Dresden"');
    expect(htmlPro).toContain('href="/?pro=only#veranstaltungen" rel="nofollow"');
    expect(htmlPro).toContain('"item": "https://www.wcs-hannover.de/events/"');
    expect(htmlPro).not.toContain('"item": "https://www.wcs-hannover.de/?pro=');
    expect(htmlPro).toContain('Pro-Events');

    // Regionales Pro-Event (<= 175 km): trägt ★ Pro-Event
    const proHannover = makeEvent({
      id: 'pro-han-1',
      wsdc: false,
      pro: true,
      kategorie: 'workshop',
      titel: 'Dance Dates Weekend Hannover',
      datum: '2027-04-17',
      endDatum: '2027-04-18',
      region: 'hannover',
      regionLabel: 'Hannover · 0 km',
      distanceKm: 0,
      countryCode: 'DE',
    });
    const htmlRegionalPro = renderStaticEventDetailHtml(proHannover, [proHannover]);
    expect(htmlRegionalPro).toContain('★ Pro-Event');
    expect(htmlRegionalPro).toContain('class="card card-pro"');
    expect(htmlRegionalPro).toContain('href="/?pro=only#veranstaltungen" rel="nofollow"');
    expect(htmlPro).toContain('class="brand-logo" data-logo-variant="header"');
    expect(htmlPro).not.toContain('0 0 0 3px rgba(232, 62, 140');
    expect(htmlPro).toContain('object-fit: cover');
    expect(htmlPro).toContain('transform: scale(1.1)');
    expect(htmlPro).toContain('id="brand-logo-img"');
    expect(htmlPro).toContain('data-theme-icon="sun"');
    expect(htmlPro).toContain('data-theme-icon="moon"');
    expect(htmlPro).toContain('Zum Dunkelmodus wechseln');
    expect(htmlPro).toContain('Zum Hellmodus wechseln');
    expect(htmlPro).toContain('rgba(15, 21, 36, 0.9)');
    expect(htmlPro).not.toContain('◐');
  });

  it('renders regional event detail HTML with pink bold date formatting matching related regional events', () => {
    const regionalA = makeEvent({ id: 'reg-a' });
    const regionalB = makeEvent({ id: 'reg-b', titel: 'WCS Social Hildesheim', region: 'hildesheim' });
    const html = renderStaticEventDetailHtml(regionalA, [regionalA, regionalB]);

    expect(html).toContain('--pink-text: #d12976;');
    expect(html).toContain('--pink-text: #f472b6;');
    expect(html).toContain('.meta-value-date { font-weight: 700; color: var(--pink-text); }');
    expect(html).toContain('class="meta-value meta-value-date"');
    expect(html).toContain('.related-date { font-size: 0.75rem; font-weight: 700; color: var(--pink-text); }');
    expect(html).toContain('.wrap { width: 100%; max-width: 1024px; margin: 0 auto; padding-left: 1rem; padding-right: 1rem; }');
    expect(html).toContain('main { flex: 1; padding-top: 1.5rem; padding-bottom: 3rem; }');
  });

  it('generates sitemap.xml with core pages + regional offerings + DACH WSDC, excluding EU non-DACH WSDC', () => {
    const xml = buildSitemapXml(
      [
        makeEvent({ id: 'reg-1' }),
        makeEvent({
          id: 'wsdc-de',
          wsdc: true,
          titel: 'German Open',
          region: 'berlin',
          regionLabel: 'Berlin · ~285 km',
          countryCode: 'DE',
        }),
        makeEvent({
          id: 'wsdc-at',
          wsdc: true,
          titel: 'SwingVester',
          region: 'wels',
          regionLabel: 'Wels (AT) · ~675 km',
          ort: 'Wels (Österreich)',
          countryCode: 'AT',
        }),
        makeEvent({
          id: 'wsdc-fr',
          wsdc: true,
          titel: 'French Open',
          region: 'paris',
          regionLabel: 'Paris (FR) · ~775 km',
          ort: 'Paris (Frankreich)',
          countryCode: 'FR',
        }),
        makeEvent({ id: 'undated-1', datum: '', kategorie: 'kurs', titel: 'WCS Fortlaufend' }),
      ],
      '2026-12-15',
    );
    expect(xml).toContain('https://www.wcs-hannover.de/</loc>');
    expect(xml).not.toContain('https://www.wcs-hannover.de/planer/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/events/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/karte/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/kalender/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/wsdc/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/veranstalter/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/bpm/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/netzwerk/</loc>');
    expect(xml).toContain('https://www.wcs-hannover.de/events/2026-12-19-wcs-weihnachts-party-hannover-');
    expect(xml).toContain('https://www.wcs-hannover.de/en/events/2026-12-19-wcs-weihnachts-party-hannover-');
    expect(xml).toContain('hreflang="en" href="https://www.wcs-hannover.de/en/events/2026-12-19-wcs-weihnachts-party-hannover-');
    expect(xml).toContain('https://www.wcs-hannover.de/events/kurs-wcs-fortlaufend-');
    expect(xml).toContain('https://www.wcs-hannover.de/en/events/kurs-wcs-fortlaufend-');
    expect(xml).toContain('german-open');
    expect(xml).toContain('swingvester');
    expect(xml).not.toContain('french-open');
  });

  it('rendert englische Event-Detailseiten mit hreflang, Sprachwechsler und optionalem DE-Hinweis', () => {
    const ev = makeEvent({
      id: 'en-detail-1',
      beschreibung: 'English workshop description.',
      preis: '25 €',
    });
    const htmlWithEn = renderStaticEventDetailHtml(ev, [ev], {
      locale: 'en',
      hasEnTranslation: true,
    });
    expect(htmlWithEn).toContain('<html lang="en"');
    expect(htmlWithEn).toContain('hreflang="de" href="https://www.wcs-hannover.de/events/');
    expect(htmlWithEn).toContain('hreflang="en" href="https://www.wcs-hannover.de/en/events/');
    expect(htmlWithEn).toContain('"url": "https://www.wcs-hannover.de/en/events/');
    expect(htmlWithEn).toContain('"inLanguage": "en-GB"');
    expect(htmlWithEn).toContain('class="lang-switch-link"');
    expect(htmlWithEn).toContain('English workshop description.');
    expect(htmlWithEn).not.toContain('data-german-desc-hint="true"');

    const htmlWithoutEn = renderStaticEventDetailHtml(ev, [ev], {
      locale: 'en',
      hasEnTranslation: false,
    });
    expect(htmlWithoutEn).toContain('data-german-desc-hint="true"');
    expect(htmlWithoutEn).toContain('Description currently in German.');

    const nativeEnEv = makeEvent({
      id: 'en-native-1',
      sourceLang: 'en',
      beschreibung: 'Native English class description.',
    });
    const htmlNativeEn = renderStaticEventDetailHtml(nativeEnEv, [nativeEnEv], {
      locale: 'en',
      hasEnTranslation: false,
    });
    expect(htmlNativeEn).toContain('Native English class description.');
    expect(htmlNativeEn).not.toContain('data-german-desc-hint="true"');
  });

  it('rendert das anonyme Hero-Badge nur bei Events von Community Heroes (DE/EN, mit Tooltip)', () => {
    const heroEvent = makeEvent({ hero: true });
    const de = renderStaticEventDetailHtml(heroEvent, [heroEvent]);
    expect(de).toContain('data-event-hero="true"');
    expect(de).toContain('🦸 Hero');
    expect(de).toContain('Dieses Event wird von einem Community Hero betreut');

    const en = renderStaticEventDetailHtml(heroEvent, [heroEvent], { locale: 'en' });
    expect(en).toContain('This event is run by a Community Hero');

    const normal = makeEvent();
    expect(renderStaticEventDetailHtml(normal, [normal])).not.toContain('data-event-hero="true"');
  });

  it('generates locale- and brand-aware WSDC timeline JSON-LD (DACH on Hannover, worldwide on Sugar Push)', () => {
    const deWsdc = makeEvent({
      id: 'wsdc-de',
      wsdc: true,
      titel: 'German Open WCS',
      datum: '2027-04-09',
      countryCode: 'DE',
      region: 'berlin',
      regionLabel: 'Berlin',
      beschreibung: 'English description for Berlin.',
    });
    const frWsdc = makeEvent({
      id: 'wsdc-fr',
      wsdc: true,
      titel: 'French Open WCS',
      datum: '2027-05-01',
      countryCode: 'FR',
      region: 'paris',
      regionLabel: 'Paris',
      beschreibung: 'English description for Paris.',
    });

    const hannoverDe = buildWsdcTimelineJsonLd([deWsdc, frWsdc]);
    expect(hannoverDe.name).toBe('WSDC Events Deutschland & DACH sowie West Coast Swing Pro-Workshops');
    expect(hannoverDe.itemListElement).toHaveLength(1);
    expect((hannoverDe.itemListElement[0].item as Record<string, unknown>).inLanguage).toBe('de-DE');

    const sugarEn = buildWsdcTimelineJsonLd([deWsdc, frWsdc], {
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
    });
    expect(sugarEn.name).toBe('WSDC Festivals & West Coast Swing Pro Workshops Worldwide');
    expect(sugarEn.itemListElement).toHaveLength(2);
    const firstItem = sugarEn.itemListElement[0].item as Record<string, unknown>;
    expect(firstItem.inLanguage).toBe('en-GB');
    expect(firstItem.description).toBe('English description for Berlin.');
    expect(String(firstItem.url)).toMatch(/^https:\/\/sugarpush\.dance\/events\//);

    const sugarDe = buildWsdcTimelineJsonLd([deWsdc, frWsdc], {
      locale: 'de',
      brand: SUGARPUSH_BRAND_CONFIG,
    });
    expect(sugarDe.name).toBe('WSDC-Festivals & West Coast Swing Pro-Workshops weltweit');
    expect((sugarDe.itemListElement[0].item as Record<string, unknown>).inLanguage).toBe('de-DE');
  });

  it('builds SEO-safe titles within 70 characters with progressive fallback and word truncation', () => {
    expect(getShortBrandTitle(SUGARPUSH_BRAND_CONFIG)).toBe('Sugar Push');
    expect(getShortBrandTitle(HANNOVER_BRAND_CONFIG)).toBe('WCS Hannover');

    const normal = buildEventSeoTitle({
      titel: 'BudaFest Open',
      cityName: 'Budapest',
      dateDisplay: '07.–11.01.2027',
      isDated: true,
      brand: SUGARPUSH_BRAND_CONFIG,
    });
    expect(normal).toBe('BudaFest Open – 07.–11.01.2027, Budapest | Sugar Push');
    expect(normal.length).toBeLessThanOrEqual(SEO_TITLE_MAX_LEN);

    const dropDate = buildEventSeoTitle({
      titel: 'West Coast Swing Winter Intensive & Party',
      cityName: 'Hamburg',
      dateDisplay: '15.–17.01.2027',
      isDated: true,
      brand: HANNOVER_BRAND_CONFIG,
    });
    expect(dropDate).toBe('West Coast Swing Winter Intensive & Party – Hamburg | WCS Hannover');
    expect(dropDate.length).toBeLessThanOrEqual(SEO_TITLE_MAX_LEN);

    const ultraLong = buildEventSeoTitle({
      titel: 'International West Coast Swing Open Championship and All-Star Weekend Festival Experience',
      cityName: 'Frankfurt am Main',
      dateDisplay: '20.–23.05.2027',
      isDated: true,
      brand: SUGARPUSH_BRAND_CONFIG,
    });
    expect(ultraLong.length).toBeLessThanOrEqual(SEO_TITLE_MAX_LEN);
    expect(ultraLong.endsWith('… | Sugar Push')).toBe(true);

    const fitted = fitSeoTitle(
      ['This First Candidate Is Definitely Longer Than Thirty-Five Characters'],
      'Fallback Longer Event Name Here',
      ' | Sugar Push',
      35,
    );
    expect(fitted.length).toBeLessThanOrEqual(35);
    expect(fitted).toBe('Fallback Longer… | Sugar Push');
  });
});
