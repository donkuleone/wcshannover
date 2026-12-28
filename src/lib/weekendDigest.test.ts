import { describe, expect, it } from 'vitest';
import { HANNOVER_BRAND_CONFIG, SUGARPUSH_BRAND_CONFIG } from '../brands/index.ts';
import type { WcsEvent } from './types.ts';
import {
  buildDigestFooterUrl,
  formatDigestFilterSummary,
  formatWhatsAppDigest,
  getDigestMaxItems,
  resolveDigestWindow,
  selectDigestEvents,
} from './weekendDigest.ts';

function makeEvent(overrides: Partial<WcsEvent>): WcsEvent {
  return {
    id: overrides.id || 'evt-1',
    status: 'aktiv',
    datum: '2026-12-25',
    endDatum: '',
    uhrzeit: '20:00 – 23:00 Uhr',
    titel: 'WCS Social Night',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'SPOKUSA, Hannover',
    veranstalter: 'SPOKUSA',
    preis: '10 €',
    quelle: 'https://example.com/social',
    beschreibung: '',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    website: 'https://example.com/social',
    anmeldung: '',
    wiederholung: '',
    lat: 52.37,
    lng: 9.73,
    ...overrides,
  };
}

describe('resolveDigestWindow', () => {
  it('computes upcoming Fri–Sun when called Mon–Thu', () => {
    const monday = new Date(2026, 11, 21, 10, 0); // Mon Dec 21, 2026
    expect(resolveDigestWindow(monday, 'weekend')).toEqual({
      mode: 'weekend',
      startIso: '2026-12-25',
      endIso: '2026-12-27',
    });

    const thursday = new Date(2026, 11, 24, 18, 0); // Thu Dec 24, 2026
    expect(resolveDigestWindow(thursday, 'weekend')).toEqual({
      mode: 'weekend',
      startIso: '2026-12-25',
      endIso: '2026-12-27',
    });
  });

  it('starts from today when called Fri–Sun so past days are skipped', () => {
    const friday = new Date(2026, 11, 25, 9, 0);
    expect(resolveDigestWindow(friday, 'weekend')).toEqual({
      mode: 'weekend',
      startIso: '2026-12-25',
      endIso: '2026-12-27',
    });

    const saturday = new Date(2026, 11, 26, 12, 0);
    expect(resolveDigestWindow(saturday, 'weekend')).toEqual({
      mode: 'weekend',
      startIso: '2026-12-26',
      endIso: '2026-12-27',
    });

    const sunday = new Date(2026, 11, 27, 15, 0);
    expect(resolveDigestWindow(sunday, 'weekend')).toEqual({
      mode: 'weekend',
      startIso: '2026-12-27',
      endIso: '2026-12-27',
    });
  });

  it('computes inclusive 7-, 14-, and 30-day ranges with dynamic limits', () => {
    const monday = new Date(2026, 11, 21, 12, 0);
    expect(resolveDigestWindow(monday, 'next7days')).toEqual({
      mode: 'next7days',
      startIso: '2026-12-21',
      endIso: '2026-12-28',
    });
    expect(resolveDigestWindow(monday, 'next14days')).toEqual({
      mode: 'next14days',
      startIso: '2026-12-21',
      endIso: '2027-01-04',
    });
    expect(resolveDigestWindow(monday, 'next30days')).toEqual({
      mode: 'next30days',
      startIso: '2026-12-21',
      endIso: '2027-01-20',
    });
    expect(getDigestMaxItems('weekend')).toBe(12);
    expect(getDigestMaxItems('next7days')).toBe(12);
    expect(getDigestMaxItems('next14days')).toBe(18);
    expect(getDigestMaxItems('next30days')).toBe(25);
  });
});

describe('selectDigestEvents', () => {
  it('deduplicates multi-day events and adds span label', () => {
    const window = resolveDigestWindow(new Date(2026, 11, 21), 'weekend');
    const festival = makeEvent({
      id: 'fest-1',
      titel: 'Winter WCS Festival',
      datum: '2026-12-25',
      endDatum: '2026-12-27',
      kategorie: 'festival',
      wsdc: true,
    });

    const result = selectDigestEvents([festival], window, { locale: 'de' });
    expect(result.totalCount).toBe(1);
    expect(result.groups).toHaveLength(1);
    expect(result.groups[0].isoDate).toBe('2026-12-25');
    expect(result.groups[0].entries[0].spanLabel).toBe('Fr–So');
    expect(result.groups[0].entries[0].tag).toBe('WSDC');
  });

  it('resolves recurring events and filters partiesOnly', () => {
    const window = resolveDigestWindow(new Date(2026, 11, 21), 'next7days');
    const recurringSocial = makeEvent({
      id: 'rec-1',
      titel: 'Dienstags-Social',
      datum: '2026-11-03',
      wiederholung: 'Dienstags',
      kategorie: 'party',
    });
    const workshop = makeEvent({
      id: 'ws-1',
      titel: 'Pro Workshop',
      datum: '2026-12-26',
      kategorie: 'workshop',
      pro: true,
    });

    const all = selectDigestEvents([recurringSocial, workshop], window, { locale: 'de' });
    expect(all.totalCount).toBe(2);
    expect(all.groups[0].isoDate).toBe('2026-12-22');

    const partiesOnly = selectDigestEvents([recurringSocial, workshop], window, {
      partiesOnly: true,
      locale: 'de',
    });
    expect(partiesOnly.totalCount).toBe(1);
    expect(partiesOnly.groups[0].entries[0].event.id).toBe('rec-1');
  });

  it('caps output at maxItems and reports omittedCount', () => {
    const window = resolveDigestWindow(new Date(2026, 11, 21), 'next7days');
    const events = Array.from({ length: 15 }, (_, idx) =>
      makeEvent({
        id: `e-${idx}`,
        titel: `Event ${idx}`,
        datum: '2026-12-22',
      }),
    );

    const result = selectDigestEvents(events, window, { maxItems: 12 });
    expect(result.totalCount).toBe(15);
    expect(result.shownCount).toBe(12);
    expect(result.omittedCount).toBe(3);
  });
});

describe('formatWhatsAppDigest & buildDigestFooterUrl', () => {
  it('keeps only one footer link by default and formats DE/EN properly', () => {
    const window = resolveDigestWindow(new Date(2026, 11, 21), 'weekend');
    const ev = makeEvent({
      id: 'social-1',
      titel: 'Christmas Social',
      datum: '2026-12-25',
      uhrzeit: '20:00 – 23:30 Uhr',
      ticketStatus: 'Abendkasse',
    });

    const deSelection = selectDigestEvents([ev], window, {
      locale: 'de',
      brand: HANNOVER_BRAND_CONFIG,
    });
    const deUrl = buildDigestFooterUrl(HANNOVER_BRAND_CONFIG, 'de', { city: 'hannover' });
    expect(deUrl).toBe('https://www.wcs-hannover.de/events/hannover/');

    const deText = formatWhatsAppDigest(deSelection, {
      locale: 'de',
      brand: HANNOVER_BRAND_CONFIG,
      footerUrl: deUrl,
      includeEventLinks: false,
    });
    expect(deText).toContain('*WCS Wochenende* (');
    expect(deText).not.toContain('Hannover & Region');
    expect(deText).toContain('• 20:00 · *Christmas Social* – Hannover (SPOKUSA) · Abendkasse');
    expect(deText.match(/https?:\/\//g)).toHaveLength(1);

    const enSelection = selectDigestEvents([ev], window, {
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
    });
    const enUrl = buildDigestFooterUrl(SUGARPUSH_BRAND_CONFIG, 'en', { city: 'berlin' });
    expect(enUrl).toBe('https://sugarpush.dance/events/berlin/');

    const enText = formatWhatsAppDigest(enSelection, {
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
      footerUrl: enUrl,
      areaLabel: 'Berlin & Area',
      includeEventLinks: true,
    });
    expect(enText).toContain('*WCS Weekend – Berlin & Area*');
    expect(enText).toContain('Door tickets');
    expect(enText.match(/https?:\/\//g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('returns empty string when no events match', () => {
    const window = resolveDigestWindow(new Date(2026, 11, 21), 'weekend');
    const empty = selectDigestEvents([], window);
    expect(
      formatWhatsAppDigest(empty, {
        locale: 'de',
        brand: HANNOVER_BRAND_CONFIG,
        footerUrl: 'https://www.wcs-hannover.de/',
      }),
    ).toBe('');
  });

  it('formats 14d/30d headings and filter context summaries', () => {
    const ev = makeEvent({ datum: '2026-12-25' });
    const w7 = resolveDigestWindow(new Date(2026, 11, 21), 'next7days');
    const t7 = formatWhatsAppDigest(selectDigestEvents([ev], w7, { locale: 'de' }), {
      locale: 'de',
      brand: SUGARPUSH_BRAND_CONFIG,
      footerUrl: 'https://sugarpush.dance/de/',
    });
    expect(t7).toContain('*WCS in den nächsten 7 Tagen* (');
    expect(t7).not.toContain('Europa & mehr');

    const w14 = resolveDigestWindow(new Date(2026, 11, 21), 'next14days');
    const t14 = formatWhatsAppDigest(selectDigestEvents([ev], w14, { locale: 'de' }), {
      locale: 'de',
      brand: HANNOVER_BRAND_CONFIG,
      footerUrl: 'https://www.wcs-hannover.de/',
    });
    expect(t14).toContain('*WCS in den nächsten 14 Tagen* (');

    const w30 = resolveDigestWindow(new Date(2026, 11, 21), 'next30days');
    const t30 = formatWhatsAppDigest(selectDigestEvents([ev], w30, { locale: 'en' }), {
      locale: 'en',
      brand: SUGARPUSH_BRAND_CONFIG,
      footerUrl: 'https://sugarpush.dance/',
    });
    expect(t30).toContain('*WCS Next 30 Days* (');
    expect(t30).not.toContain('Europe & beyond');

    expect(formatDigestFilterSummary(['party', 'workshop', 'sonstiges'], 'de')).toBe('Ohne Kurse');
    expect(formatDigestFilterSummary([], 'en', { areaLabel: 'Europe' })).toBe(
      'All categories · Europe',
    );
    expect(formatDigestFilterSummary(['party'], 'de', { areaLabel: 'Hannover' })).toBe(
      'Partys · Hannover',
    );
  });

  it('supports watchlist mode ("all") with ?saved= footer link and intro line', () => {
    const soon = makeEvent({ id: 'ev-1', datum: '2026-12-26', titel: 'Party Near' });
    const later = makeEvent({ id: 'ev-2', datum: '2027-06-15', titel: 'Summer Festival', wsdc: true });
    const past = makeEvent({ id: 'ev-past', datum: '2026-11-01', titel: 'Old Event' });

    const wAll = resolveDigestWindow(new Date(2026, 11, 21), 'all');
    const sel = selectDigestEvents([soon, later, past], wAll, { locale: 'de' });
    expect(sel.shownCount).toBe(2);
    expect(sel.groups.map((g) => g.isoDate)).toEqual(['2026-12-26', '2027-06-15']);

    const deUrl = buildDigestFooterUrl(HANNOVER_BRAND_CONFIG, 'de', {
      savedIds: ['ev-1', 'ev-2'],
    });
    expect(deUrl).toBe('https://www.wcs-hannover.de/events/?saved=ev-1,ev-2');

    const enUrl = buildDigestFooterUrl(SUGARPUSH_BRAND_CONFIG, 'en', {
      savedIds: ['ev-1', 'ev-2'],
    });
    expect(enUrl).toBe('https://sugarpush.dance/events/?saved=ev-1,ev-2');

    const deSugarUrl = buildDigestFooterUrl(SUGARPUSH_BRAND_CONFIG, 'de', {
      savedIds: ['ev-1'],
    });
    expect(deSugarUrl).toBe('https://sugarpush.dance/de/events/?saved=ev-1');

    const withMissingHome = buildDigestFooterUrl(HANNOVER_BRAND_CONFIG, 'de', {
      city: 'all',
      homeCity: 'hannover',
      currentUrl: 'https://www.wcs-hannover.de/?cats=party&reg=75',
    });
    expect(withMissingHome).toBe('https://www.wcs-hannover.de/?cats=party&reg=75&home=hannover');

    const withExistingHome = buildDigestFooterUrl(HANNOVER_BRAND_CONFIG, 'de', {
      city: 'all',
      homeCity: 'hannover',
      currentUrl: 'https://www.wcs-hannover.de/?cats=party&reg=75&home=braunschweig',
    });
    expect(withExistingHome).toBe('https://www.wcs-hannover.de/?cats=party&reg=75&home=braunschweig');

    const msg = formatWhatsAppDigest(sel, {
      locale: 'de',
      brand: HANNOVER_BRAND_CONFIG,
      footerUrl: deUrl,
      isWatchlist: true,
      introLine: 'Hey! Wer ist dabei?',
    });
    expect(msg).toContain('Hey! Wer ist dabei?');
    expect(msg).toContain('⭐ *Mein WCS-Plan* (2 Termine)');
    expect(msg).toContain('📌 Plan öffnen, übernehmen & als .ics exportieren:');
    expect(msg).toContain(deUrl);
    expect(msg.match(/https?:\/\//g)).toHaveLength(1);
  });
});
