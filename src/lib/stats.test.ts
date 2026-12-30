import { describe, expect, it } from 'vitest';
import {
  buildAntigravityDeepLink,
  buildBatchSeedingPrompt,
  buildEnrichmentLeverPrompt,
  computeDatasetStats,
  computeEnrichmentSummary,
  findSeedingActionById,
  formatSeedingActionIdsPrompt,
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

    expect(stats.continentCount).toBe(2);
    expect(stats.continents).toHaveLength(6);
    expect(stats.continents[0]).toMatchObject({
      continentCode: 'eu',
      total: 6,
      countriesCount: 3,
      citiesCount: 5,
    });
    expect(stats.continents[1]).toMatchObject({
      continentCode: 'na',
      total: 1,
      countriesCount: 1,
      citiesCount: 1,
      wsdcEvents: 1,
    });
    expect(stats.continents.slice(2).every((c) => c.total === 0)).toBe(true);

    const ie = stats.countries.find((c) => c.countryCode === 'IE');
    expect(ie?.seedingHint).toBe('wsdc-no-socials');
    expect(ie?.seedingRecommendation?.reason).toContain('Irland');
    expect(ie?.seedingRecommendation?.reason).toContain('0 offene Socials');
    expect(ie?.seedingRecommendation?.clusterPrompt).toBe('prompts/update_socials_eu_west_uk_es.txt');
    expect(ie?.seedingRecommendation?.actions.map((a) => a.id)).toEqual([
      'IE-SEED',
      'IE-CLUSTER',
      'IE-ORGS',
    ]);
    expect(ie?.seedingRecommendation?.actions[0].prompt).toContain('[IE-SEED]');
    expect(ie?.seedingRecommendation?.actions[0].deepLink).toMatch(/^antigravity:\/\/open\?prompt=/);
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
    expect(missingDk?.seedingRecommendation.actions.map((a) => a.id)).toEqual([
      'DK-CHECK',
      'DK-SEED',
      'DK-CLUSTER',
    ]);

    // ID-Lookup & Sammel-Prompt-Helfer
    const resolvedIe = findSeedingActionById(stats, 'ie-seed');
    expect(resolvedIe?.countryCode).toBe('IE');
    expect(resolvedIe?.action.id).toBe('IE-SEED');
    const resolvedDk = findSeedingActionById(stats, 'DK-CHECK');
    expect(resolvedDk?.countryCode).toBe('DK');
    expect(findSeedingActionById(stats, 'ZZ-NONE')).toBeNull();

    const batchActions = [resolvedIe!.action, resolvedDk!.action];
    const batchPrompt = buildBatchSeedingPrompt(batchActions);
    expect(batchPrompt).toContain('[IE-SEED]');
    expect(batchPrompt).toContain('[DK-CHECK]');
    expect(formatSeedingActionIdsPrompt(batchActions)).toBe(
      'Führe bitte folgende Seeding-Maßnahmen aus: IE-SEED, DK-CHECK',
    );
    expect(buildAntigravityDeepLink('Hallo Welt')).toBe('antigravity://open?prompt=Hallo%20Welt');

    expect(stats.quality).toEqual({
      missingCoords: 1,
      cityFallbackCoords: 1,
      missingDescription: 1,
      missingLinks: 1,
      manualStatus: 1,
    });
  });

  it('erzeugt kompakte Einzeiler- und Klartext-Berichte inkl. Live-Link und Maßnahmen-IDs', () => {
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
    expect(report).toContain('https://www.wcs-hannover.de/admin/?tab=stats');
    expect(report).toContain('Kontinente (1/6):');
    expect(report).toContain('Europa 2');
    expect(report).not.toContain('Region Hannover (≤');
    expect(report).toContain('SEEDING-RADAR (EUROPA)');
    expect(report).toContain('DE Deutschland');
    expect(report).toContain('[DE-SEED]');
    expect(report).toContain('Schnellstart im Antigravity-Chat');
  });
});

describe('computeEnrichmentSummary', () => {
  it('berechnet Sprachabdeckung nach Ziel-Scope, Kursfelder, Koordinaten und Trainer-Lineups', () => {
    const events: WcsEvent[] = [
      makeEvent({
        id: 'wsdc-de',
        wsdc: true,
        sourceLang: 'de',
        trainer: 'Max & Anna',
        coordSource: 'nominatim',
        lastVerifiedAt: '2026-12-20T00:00:00Z',
      }),
      makeEvent({
        id: 'course-us',
        kategorie: 'kurs',
        countryCode: 'US',
        sourceLang: 'en',
        courseWeekday: 'Monday',
        coordSource: 'city-fallback',
      }),
      makeEvent({
        id: 'pro-fr',
        kategorie: 'workshop',
        pro: true,
        countryCode: 'FR',
        sourceLang: 'fr',
        trainer: '',
        lat: null,
        lng: null,
      }),
    ];

    const summary = computeEnrichmentSummary(events, {
      en: {
        'wsdc-de': { beschreibung: 'WSDC event in Germany' },
        'pro-fr': { beschreibung: 'Pro workshop in France' },
      },
      de: {
        'pro-fr': { beschreibung: 'Pro-Workshop in Frankreich' },
      },
      fr: {
        'wsdc-de': { beschreibung: 'Événement WSDC en Allemagne' },
      },
      pl: {
        'wsdc-de': { beschreibung: 'Wydarzenie WSDC w Niemczech' },
      },
    });

    expect(summary.totalActive).toBe(3);
    expect(summary.sourceLangCounts).toEqual({ en: 1, de: 1, fr: 1, pl: 0 });
    expect(summary.wsdcTotal).toBe(1);
    expect(summary.wsdcWithTrainer).toBe(1);
    expect(summary.proTotal).toBe(1);
    expect(summary.proWithTrainer).toBe(0);
    expect(summary.coursesTotal).toBe(1);
    expect(summary.coursesWithStructuredFields).toBe(1);
    expect(summary.exactCoordsCount).toBe(1);
    expect(summary.cityFallbackCoordsCount).toBe(1);
    expect(summary.missingCoordsCount).toBe(1);
    expect(summary.missingDescriptionCount).toBe(0);
    expect(summary.missingLinksCount).toBe(0);
    expect(summary.hygieneClean).toBe(false);
    expect(summary.verifiedCount).toBe(1);

    expect(summary.byContinent).toHaveLength(6);
    expect(summary.byContinent[0]).toMatchObject({
      continentCode: 'eu',
      total: 2,
      exactCoordsCount: 1,
      cityFallbackCoordsCount: 0,
      missingCoordsCount: 1,
      coursesTotal: 0,
      wsdcTotal: 1,
      wsdcWithTrainer: 1,
      proTotal: 1,
      proWithTrainer: 0,
      verifiedCount: 1,
    });
    expect(summary.byContinent[1]).toMatchObject({
      continentCode: 'na',
      total: 1,
      exactCoordsCount: 0,
      cityFallbackCoordsCount: 1,
      missingCoordsCount: 0,
      coursesTotal: 1,
      coursesWithStructuredFields: 1,
      wsdcTotal: 0,
      proTotal: 0,
      verifiedCount: 0,
    });
    expect(summary.byContinent.slice(2).every((c) => c.total === 0)).toBe(true);

    const en = summary.languages.find((l) => l.lang === 'en')!;
    expect(en).toMatchObject({ nativeCount: 1, eligibleCount: 2, translatedCount: 2, missingCount: 0, availableCount: 3, scopeTotal: 3 });

    const pl = summary.languages.find((l) => l.lang === 'pl')!;
    expect(pl).toMatchObject({ nativeCount: 0, eligibleCount: 2, translatedCount: 1, missingCount: 1, availableCount: 1, scopeTotal: 2 });
  });

  it('builds actionable prompts for all enrichment levers', () => {
    const levers = [
      'wsdc-lineups',
      'pro-lineups',
      'verified',
      'course-fields',
      'exact-coords',
      'pro-profiles',
    ] as const;

    for (const id of levers) {
      const prompt = buildEnrichmentLeverPrompt(id, {
        missing: 12,
        continentCode: 'eu',
      });
      expect(prompt).toContain('12');
      expect(prompt).toContain('X-Run-Id');
      expect(prompt).toContain('sync-events.yml');
      expect(buildAntigravityDeepLink(prompt).startsWith('antigravity://open?prompt=')).toBe(true);
    }

    const wsdcPrompt = buildEnrichmentLeverPrompt('wsdc-lineups', {
      missing: 29,
      continentCode: 'all',
      hotspots: [{ code: 'na', missing: 74 }, { code: 'eu', missing: 29 }],
    });
    expect(wsdcPrompt).toContain('Schwerpunkt: NA');
    expect(wsdcPrompt).toContain('missing=trainer');

    const coursePrompt = buildEnrichmentLeverPrompt('course-fields', {
      missing: 112,
      continentCode: 'na',
    });
    expect(coursePrompt).toContain('Schwerpunkt: NA');
    expect(coursePrompt).toContain('missing=course_fields');
  });
});
