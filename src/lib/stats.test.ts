import { describe, expect, it } from 'vitest';
import {
  computeDatasetStats,
  formatStatsOneLineSummary,
  formatStatsPlainTextReport,
  normalizeStatsCountryCode,
} from './stats.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: 'evt-1',
    status: 'aktiv',
    datum: '2026-12-20',
    endDatum: '',
    uhrzeit: '19:00',
    titel: 'Test WCS Event',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 0,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'Test Club',
    preis: '10 €',
    quelle: 'https://example.com/source',
    beschreibung: 'Testbeschreibung für ein WCS Event.',
    hinzugefuegt_am: '2026-12-01',
    wsdc: false,
    pro: false,
    inklParty: '',
    website: 'https://example.com',
    anmeldung: '',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    coordSource: 'sheet',
    ...overrides,
  };
}

describe('normalizeStatsCountryCode', () => {
  it('normalisiert UK zu GB und leere Werte zu DE', () => {
    expect(normalizeStatsCountryCode('uk')).toBe('GB');
    expect(normalizeStatsCountryCode('GB')).toBe('GB');
    expect(normalizeStatsCountryCode('')).toBe('DE');
    expect(normalizeStatsCountryCode('ch')).toBe('CH');
  });
});

describe('computeDatasetStats', () => {
  it('aggregiert Länder, Städte, Kategorien, Pro/WSDC, Seeding-Hinweise und Datenqualität korrekt', () => {
    const events: WcsEvent[] = [
      // Hannover Party (regional)
      makeEvent({ id: '1', kategorie: 'party', region: 'hannover', regionLabel: 'Hannover', distanceKm: 0 }),
      // Hannover Kurs (wiederkehrend, manuell)
      makeEvent({
        id: '2',
        status: 'manuell',
        kategorie: 'kurs',
        wiederholung: 'Dienstags',
        region: 'hannover',
        regionLabel: 'Hannover',
        distanceKm: 0,
      }),
      // Berlin Pro-Workshop (> 175 km) mit offener Party
      makeEvent({
        id: '3',
        kategorie: 'workshop',
        pro: true,
        inklParty: 'offen',
        region: 'berlin',
        regionLabel: 'Berlin (250 km)',
        distanceKm: 250,
      }),
      // München WSDC-Festival
      makeEvent({
        id: '4',
        kategorie: 'festival',
        wsdc: true,
        region: 'muenchen',
        regionLabel: 'München (488 km)',
        distanceKm: 488,
      }),
      // Irland WSDC ohne Socials -> Seeding-Kandidat wsdc-no-socials
      makeEvent({
        id: '5',
        kategorie: 'festival',
        wsdc: true,
        countryCode: 'IE',
        region: 'dundalk',
        regionLabel: 'Dundalk (IE)',
        distanceKm: 1100,
        lat: null,
        lng: null,
        beschreibung: '',
        website: '',
        quelle: '',
      }),
      // UK + GB zusammenführen -> GB mit 1 Social (low-socials)
      makeEvent({
        id: '6',
        kategorie: 'party',
        countryCode: 'UK',
        region: 'london',
        regionLabel: 'London (UK)',
        distanceKm: 700,
        coordSource: 'city-fallback',
      }),
      // USA Global WSDC -> kein europäischer Seeding-Kandidat
      makeEvent({
        id: '7',
        kategorie: 'festival',
        wsdc: true,
        countryCode: 'US',
        region: 'boston',
        regionLabel: 'Boston (US)',
        distanceKm: 6000,
      }),
    ];

    const stats = computeDatasetStats(events, {
      generatedAt: '2026-12-18T12:00:00.000Z',
      todayIso: '2026-12-18',
    });

    expect(stats.totals.total).toBe(7);
    expect(stats.countryCount).toBe(4); // DE, IE, GB, US
    expect(stats.cityCount).toBe(6); // hannover, berlin, muenchen, dundalk, london, boston

    expect(stats.totals.socials).toBe(2);
    expect(stats.totals.openWorkshopParties).toBe(1);
    expect(stats.totals.socialsTotal).toBe(3);
    expect(stats.totals.kurse).toBe(1);
    expect(stats.totals.workshops).toBe(1);
    expect(stats.totals.proEvents).toBe(1);
    expect(stats.totals.wsdcEvents).toBe(3);
    expect(stats.totals.recurring).toBe(1);

    expect(stats.scopes.regionalHannover).toBe(2);
    expect(stats.scopes.overregionalDe).toBe(1);
    expect(stats.scopes.dach).toBe(4);
    expect(stats.scopes.europe).toBe(6);
    expect(stats.scopes.globalNonEurope).toBe(1);

    const ie = stats.countries.find((c) => c.countryCode === 'IE');
    expect(ie?.seedingHint).toBe('wsdc-no-socials');
    expect(ie?.seedingRecommendation?.reason).toContain('Irland');
    expect(ie?.seedingRecommendation?.reason).toContain('0 offene Socials');
    expect(ie?.seedingRecommendation?.clusterPrompt).toBe('prompts/update_socials_eu_west_uk_es.txt');
    expect(ie?.seedingRecommendation?.actions.length).toBeGreaterThanOrEqual(1);
    expect(ie?.seedingRecommendation?.actions.length).toBeLessThanOrEqual(3);
    expect(stats.euCountriesWithoutSocials.map((c) => c.countryCode)).toEqual(['IE']);

    const gb = stats.countries.find((c) => c.countryCode === 'GB');
    expect(gb?.seedingHint).toBe('low-socials');
    expect(gb?.seedingRecommendation?.actions.length).toBeLessThanOrEqual(3);
    expect(stats.euCountriesLowSocials.map((c) => c.countryCode)).toEqual(['GB', 'DE']);

    const us = stats.countries.find((c) => c.countryCode === 'US');
    expect(us?.seedingRecommendation).toBeNull();

    // Fehlende EU-Länder enthalten z. B. AT, CH, NL (mit Empfehlung), aber nicht DE, GB, IE
    const missingCodes = stats.missingEuCountries.map((c) => c.countryCode);
    expect(missingCodes).toContain('AT');
    expect(missingCodes).toContain('NL');
    expect(missingCodes).not.toContain('DE');
    expect(missingCodes).not.toContain('GB');
    expect(missingCodes).not.toContain('IE');
    const missingDk = stats.missingEuCountries.find((c) => c.countryCode === 'DK');
    expect(missingDk?.seedingRecommendation.reason).toContain('Dänemark');
    expect(missingDk?.seedingRecommendation.actions.length).toBeLessThanOrEqual(3);

    expect(stats.quality).toEqual({
      missingCoords: 1,
      cityFallbackCoords: 1,
      missingDescription: 1,
      missingLinks: 1,
      manualStatus: 1,
    });
  });

  it('erzeugt kompakte Einzeiler- und Klartext-Berichte inkl. Live-Link', () => {
    const stats = computeDatasetStats(
      [
        makeEvent({ id: '1', kategorie: 'party' }),
        makeEvent({ id: '2', kategorie: 'kurs', wiederholung: 'Montags' }),
      ],
      { todayIso: '2026-12-18' },
    );

    const oneLine = formatStatsOneLineSummary(stats);
    expect(oneLine).toContain('2 Events');
    expect(oneLine).toContain('1 Länder');
    expect(oneLine).toContain('1 Socials');
    expect(oneLine).toContain('1 Kurse');

    const report = formatStatsPlainTextReport(stats);
    expect(report).toContain('https://www.wcs-hannover.de/stats/');
    expect(report).toContain('SEEDING-RADAR (EUROPA)');
    expect(report).toContain('DE Deutschland');
  });
});
