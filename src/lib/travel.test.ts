import { describe, expect, it } from 'vitest';
import { renderStaticEventDetailHtml } from './eventPageTemplate.ts';
import { formatInlinePrice, parseRowsToEvents } from './events.ts';
import {
  addDaysIso,
  buildBahnDeUrl,
  buildBookingComUrl,
  buildGoogleHotelsUrl,
  classifyTicketStatus,
  isEarlyBirdStatus,
  parseLocationDetails,
  parseTrainerList,
  parseVideoLink,
  resolveHotelStayDates,
  shouldShowBahnDeLink,
  shouldShowHotelSearch,
} from './travel.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'test-evt-1',
    status: 'aktiv',
    datum: '2027-07-09',
    endDatum: '2027-07-11',
    uhrzeit: 'ab 18:00 Uhr',
    titel: 'Summer Swing Festival',
    kategorie: 'festival',
    region: 'hamburg',
    regionLabel: 'Hamburg · ~150 km',
    distanceKm: 150,
    countryCode: 'DE',
    ort: 'Hotel Hafen Hamburg, Seewartenstraße 9, 20459 Hamburg',
    veranstalter: 'Swing Team Hamburg',
    preis: 'ab 140 €',
    quelle: 'https://www.worldsdc.com/events/summer-swing/',
    beschreibung: 'Großes internationales Festival mit starkem Pro-Lineup.',
    hinzugefuegt_am: '2026-12-16',
    wsdc: true,
    pro: false,
    website: 'https://example.com/summer-swing',
    anmeldung: 'https://example.com/summer-swing/register',
    wiederholung: '',
    lat: 53.5461,
    lng: 9.9661,
    ...overrides,
  };
}

describe('travel & enrichment helpers', () => {
  it('calculates hotel check-in/check-out for multi-day and single-day events', () => {
    expect(addDaysIso('2027-07-09', 1)).toBe('2027-07-10');
    expect(resolveHotelStayDates({ datum: '2027-07-09', endDatum: '2027-07-11' })).toEqual({
      checkIn: '2027-07-09',
      checkOut: '2027-07-11',
      nights: 2,
    });
    expect(resolveHotelStayDates({ datum: '2027-07-09', endDatum: '' })).toEqual({
      checkIn: '2027-07-09',
      checkOut: '2027-07-10',
      nights: 1,
    });
    expect(resolveHotelStayDates({ datum: '', endDatum: '' })).toBeNull();
  });

  it('shows hotel search for WSDC, Pro, multi-day, >50km or explicit hotelUrl, but not local weekly classes', () => {
    expect(shouldShowHotelSearch(makeEvent())).toBe(true);
    expect(
      shouldShowHotelSearch(
        makeEvent({
          wsdc: false,
          pro: false,
          kategorie: 'kurs',
          datum: '',
          endDatum: '',
          distanceKm: 0,
          hotelUrl: '',
        }),
      ),
    ).toBe(false);
    expect(
      shouldShowHotelSearch(
        makeEvent({
          wsdc: false,
          pro: false,
          kategorie: 'party',
          datum: '2027-05-01',
          endDatum: '',
          distanceKm: 0,
        }),
      ),
    ).toBe(false);
    expect(
      shouldShowHotelSearch(
        makeEvent({
          wsdc: false,
          pro: false,
          kategorie: 'workshop',
          datum: '2027-05-01',
          endDatum: '',
          distanceKm: 65,
        }),
      ),
    ).toBe(true);
  });

  it('builds neutral, cookie-free deep-links for Google Hotels, Booking.com, and bahn.de', () => {
    const ev = makeEvent({ coordSource: 'nominatim' });
    const googleHotels = buildGoogleHotelsUrl(ev);
    expect(googleHotels).toContain('https://www.google.com/travel/hotels?');
    expect(googleHotels).toContain('Hotels+nahe+Hotel+Hafen+Hamburg');
    expect(googleHotels).toContain('checkin=2027-07-09');
    expect(googleHotels).toContain('checkout=2027-07-11');

    const booking = buildBookingComUrl(ev);
    expect(booking).toContain('https://www.booking.com/searchresults.de.html?');
    expect(booking).toContain('ss=Hotel+Hafen+Hamburg');
    expect(booking).toContain('latitude=53.5461');
    expect(booking).toContain('longitude=9.9661');
    expect(booking).toContain('order=distance_from_search');
    expect(booking).toContain('checkin=2027-07-09');
    expect(booking).toContain('checkout=2027-07-11');
    expect(booking).not.toContain('aid=');

    const bahn = buildBahnDeUrl(ev);
    expect(bahn).toContain('https://www.bahn.de/buchung/fahrplan/suche#');
    expect(bahn).toContain('sts=true');
    expect(bahn).toContain('so=Hannover%20Hbf');
    expect(bahn).toContain('zo=Hamburg%20Hbf');
    expect(bahn).toContain('soei=8000152');
    expect(bahn).toContain('zoei=8002549');
    expect(bahn).toContain('hd=2027-07-09T12%3A00%3A00');

    const bahnHannover = buildBahnDeUrl({
      datum: '2027-07-09',
      region: 'hannover',
      regionLabel: 'Hannover',
    });
    expect(bahnHannover).toContain('sts=false');
    expect(bahnHannover).not.toContain('so=');
    expect(bahnHannover).toContain('zo=Hannover%20Hbf');
    expect(bahnHannover).toContain('zoei=8000152');
  });

  it('strips country suffix from city name in bahn.de and Booking.com URLs', () => {
    const ev = makeEvent({
      region: 'wien',
      regionLabel: 'Wien (AT) · ~780 km',
      ort: 'Wien',
      countryCode: 'AT',
    });
    expect(buildBahnDeUrl(ev)).toContain('zo=Wien%20Hbf');
    expect(buildBahnDeUrl(ev)).toContain('zoei=8103000');
    expect(buildBookingComUrl(ev)).toContain('ss=Wien');
    expect(buildBookingComUrl(ev)).not.toContain('order=distance_from_search');
  });

  it('omits Hannover origin when preselectOriginHannover is false and limits bahn.de to DACH on sugarpush', () => {
    const evHamburg = makeEvent({ region: 'hamburg', countryCode: 'DE' });
    const bahnSugarPush = buildBahnDeUrl(evHamburg, 'en', { preselectOriginHannover: false });
    expect(bahnSugarPush).toContain('https://int.bahn.de/en/buchung/fahrplan/suche#');
    expect(bahnSugarPush).toContain('sts=false');
    expect(bahnSugarPush).not.toContain('so=');
    expect(bahnSugarPush).not.toContain('soei=');
    expect(bahnSugarPush).toContain('zo=Hamburg%20Hbf');
    expect(bahnSugarPush).toContain('zoei=8002549');

    const evParis = makeEvent({ region: 'paris', regionLabel: 'Paris (FR)', countryCode: 'FR' });
    expect(shouldShowBahnDeLink(evHamburg, 'hannover')).toBe(true);
    expect(shouldShowBahnDeLink(evParis, 'hannover')).toBe(true);
    expect(shouldShowBahnDeLink(evHamburg, 'sugarpush')).toBe(true);
    expect(shouldShowBahnDeLink(makeEvent({ region: 'wien', countryCode: 'AT' }), 'sugarpush')).toBe(true);
    expect(shouldShowBahnDeLink(evParis, 'sugarpush')).toBe(false);
  });

  it('passes active locale to Google Hotels, Booking.com, and bahn.de links on EN detail pages', () => {
    const ev = makeEvent({ coordSource: 'nominatim' });
    const html = renderStaticEventDetailHtml(ev, [ev], { locale: 'en' });
    expect(html).toContain('https://www.google.com/travel/hotels?q=Hotels+near+');
    expect(html).toContain('hl=en');
    expect(html).toContain('https://www.booking.com/searchresults.en-gb.html?');
    expect(html).toContain('https://int.bahn.de/en/buchung/fahrplan/suche#');
  });

  it('parses trainers, location details, video links, and ticket statuses', () => {
    expect(parseTrainerList('Maxence Martin, Virginie Grondin; maxence martin | Browly')).toEqual([
      'Maxence Martin',
      'Virginie Grondin',
      'Browly',
    ]);
    expect(parseLocationDetails('Parkett | Kostenlose Parkplätze · Klimaanlage')).toEqual([
      'Parkett',
      'Kostenlose Parkplätze',
      'Klimaanlage',
    ]);
    expect(parseVideoLink('https://youtu.be/dQw4w9WgXcQ')).toEqual({
      url: 'https://youtu.be/dQw4w9WgXcQ',
      label: 'Aftermovie / Video auf YouTube',
      platform: 'youtube',
    });
    expect(parseVideoLink('not-a-url')).toBeNull();
    expect(classifyTicketStatus('Early Bird')).toEqual({
      label: 'Early Bird',
      fullLabel: 'Early Bird',
      tone: 'positive',
    });
    expect(classifyTicketStatus('Early Bird bis 15.02.2027', '2026-12-16')).toEqual({
      label: 'Early Bird bis 15.02.',
      fullLabel: 'Early Bird bis 15.02.2027',
      tone: 'positive',
      deadlineIso: '2027-02-15',
      daysLeft: 61,
    });
    expect(classifyTicketStatus('Early Bird bis 20.12.2026', '2026-12-16')).toEqual({
      label: 'Early Bird bis 20.12.',
      fullLabel: 'Early Bird bis 20.12.2026',
      tone: 'warning',
      deadlineIso: '2026-12-20',
      daysLeft: 4,
    });
    expect(classifyTicketStatus('Early Bird bis 10.12.2026', '2026-12-16')).toBeNull();
    expect(classifyTicketStatus('Warteliste Follower')).toEqual({
      label: 'Warteliste Follower',
      fullLabel: 'Warteliste Follower',
      tone: 'warning',
    });
    expect(classifyTicketStatus('Abgesagt')).toEqual({
      label: 'Abgesagt',
      fullLabel: 'Abgesagt',
      tone: 'danger',
    });
    expect(classifyTicketStatus('Abgesagt (wird geprüft)', undefined, 'en')).toEqual({
      label: 'Cancelled (under review)',
      fullLabel: 'Cancelled (under review)',
      tone: 'danger',
    });
    expect(classifyTicketStatus('Ausverkauft')).toEqual({
      label: 'Ausverkauft',
      fullLabel: 'Ausverkauft',
      tone: 'danger',
    });
    expect(classifyTicketStatus('Verfügbar')).toBeNull();
    expect(classifyTicketStatus('')).toBeNull();
  });

  it('detects Early Bird statuses regardless of deadline warning tone', () => {
    expect(isEarlyBirdStatus('Early Bird')).toBe(true);
    expect(isEarlyBirdStatus('Early Bird bis 20.12.2026')).toBe(true);
    expect(isEarlyBirdStatus('early-bird')).toBe(false);
    expect(isEarlyBirdStatus('earlybird')).toBe(true);
    expect(isEarlyBirdStatus('Ausverkauft')).toBe(false);
    expect(isEarlyBirdStatus('Warteliste Follower')).toBe(false);
    expect(isEarlyBirdStatus('')).toBe(false);
  });

  it('links Early Bird badges to registration page with external arrow on detail pages', () => {
    const htmlWithReg = renderStaticEventDetailHtml(
      makeEvent({
        ticketStatus: 'Early Bird bis 15.02.2099',
        anmeldung: 'https://example.com/register',
      }),
      [],
      { locale: 'de' },
    );
    expect(htmlWithReg).toContain(
      'href="https://example.com/register" target="_blank" rel="noopener noreferrer" data-event-ticket-status="true"',
    );
    expect(htmlWithReg).toContain('↗</a>');

    const htmlWithoutReg = renderStaticEventDetailHtml(
      makeEvent({
        ticketStatus: 'Early Bird bis 15.02.2099',
        anmeldung: '',
      }),
      [],
      { locale: 'de' },
    );
    expect(htmlWithoutReg).toContain(
      '<span class="badge-ticket badge-ticket-positive" data-event-ticket-status="true">',
    );
  });

  it('parses columns AB–AH in parseRowsToEvents', () => {
    const header = [
      'status', 'datum', 'enddatum', 'uhrzeit', 'titel', 'kategorie', 'region',
      'regionLabel', 'ort', 'veranstalter', 'preis', 'quelle', 'beschreibung',
      'id', 'hinzugefuegt_am', 'wsdc', 'website', 'anmeldung', 'land', 'lat',
      'lng', 'wiederholung', 'pro', 'inkl_party', 'parent_id', 'mitgliedschaft',
      'mitgliedschaft_quelle', 'hotel_url', 'trainer', 'ticket_status',
      'video_url', 'anmeldung_modus', 'location_details', 'highlight',
    ];
    const row = [
      'aktiv', '2027-07-09', '2027-07-11', 'ab 18:00 Uhr', 'Summer Swing', 'festival', 'hamburg',
      'Hamburg · ~150 km', 'Hotel Hafen Hamburg', 'Swing Team', 'ab 140 €',
      'https://www.worldsdc.com/events/', 'Tolles Festival.', 'sum-2027', '2026-12-16', 'ja',
      'https://example.com', 'https://example.com/reg', 'DE', '', '', '', '', '', '', '', '',
      'https://hotel.example.com/wcs', 'Maxence Martin, Virginie Grondin', 'Warteliste Follower',
      'https://www.youtube.com/watch?v=abc123', 'Ohne Partner möglich', 'Parkett | Klimaanlage',
      'Briefumschlag-Ritual: Beim Check-in bekommt jeder einen eigenen Umschlag für kleine Dankes-Nachrichten.',
    ];

    const events = parseRowsToEvents([header, row], { todayIso: '2026-12-16' });
    expect(events).toHaveLength(1);
    expect(events[0].hotelUrl).toBe('https://hotel.example.com/wcs');
    expect(events[0].trainer).toBe('Maxence Martin, Virginie Grondin');
    expect(events[0].ticketStatus).toBe('Warteliste Follower');
    expect(events[0].videoUrl).toBe('https://www.youtube.com/watch?v=abc123');
    expect(events[0].anmeldungModus).toBe('Ohne Partner möglich');
    expect(events[0].locationDetails).toBe('Parkett | Klimaanlage');
    expect(events[0].highlight).toContain('Briefumschlag-Ritual');
  });

  it('renders facts box, highlight, ticket status, and travel/hotel box on static detail pages', () => {
    const ev = makeEvent({
      hotelUrl: 'https://hotel.example.com/kontingent',
      trainer: 'Maxence Martin, Virginie Grondin',
      ticketStatus: 'Warteliste Follower',
      videoUrl: 'https://www.youtube.com/watch?v=abc123',
      anmeldungModus: 'Ohne Partner möglich',
      locationDetails: 'Parkett | Klimaanlage',
      highlight: 'Briefumschlag-Ritual für persönliche Nachrichten an einer eigenen Wand.',
    });
    const html = renderStaticEventDetailHtml(ev, [ev]);

    expect(html).toContain('data-event-ticket-status="true"');
    expect(html).toContain('Warteliste Follower');
    expect(html).toContain('data-event-partner-mode="true"');
    expect(html).toContain('Ohne Partner möglich');
    expect(html).toContain('data-event-highlight="true"');
    expect(html).toContain('Briefumschlag-Ritual');
    expect(html).toContain('data-event-trainers="true"');
    expect(html).toContain('href="https://sugarpush.dance/de/pros/maxence-martin/"');
    expect(html).toContain('target="_blank" rel="noopener noreferrer"');
    expect(html).toContain('data-umami-event="Pro-Radar (Detailseite)"');
    expect(html).toContain('Maxence Martin');
    expect(html).not.toContain('youtube.com/results?search_query=Maxence');
    expect(html).toContain('data-event-location-details="true"');
    expect(html).toContain('Klimaanlage');
    expect(html).toContain('data-event-video-link="true"');
    expect(html).toContain('>Aftermovie / Video auf YouTube ↗</a>');
    expect(html).toContain('data-event-travel="true"');
    expect(html).toContain('Anreise &amp; Übernachtung');
    expect(html).toContain('data-hotel-link="official"');
    expect(html).toContain('>Event-Hotel buchen ↗</a>');
    expect(html).toContain('data-hotel-link="google-hotels"');
    expect(html).toContain('data-hotel-link="booking"');
    expect(html).toContain('data-travel-link="bahn"');
    expect(html).toContain('>Bahn-Anreise (bahn.de) ↗</a>');
    expect(html).toContain('>Google Maps ↗</a>');
    expect(html).toContain('>Route (Maps) ↗</a>');
    expect(html).toContain('</svg><span>Teilen</span></button>');
    expect(html).not.toContain('▶');
    expect(html).not.toContain('🏨');
    expect(html).not.toContain('🚆');
    expect(html).not.toContain('📍');
    expect(html).not.toContain('🚗');
    expect(html).not.toContain('🪪');
    expect(html).not.toContain('Quelle ↗');
    expect(html.indexOf('class="desc"')).toBeLessThan(html.indexOf('data-event-facts="true"'));
  });

  it('prefixes "Siehe ..." price placeholders with "Preis:" for inline cards', () => {
    expect(formatInlinePrice('Siehe Veranstalterseite')).toBe('Preis: Siehe Veranstalterseite');
    expect(formatInlinePrice('siehe btsc.de')).toBe('Preis: siehe btsc.de');
    expect(formatInlinePrice('ab 140 €')).toBe('ab 140 €');
    expect(formatInlinePrice('Eintritt frei')).toBe('Eintritt frei');
    expect(formatInlinePrice('')).toBe('');
  });
});
