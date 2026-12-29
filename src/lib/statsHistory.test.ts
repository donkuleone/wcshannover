import { describe, expect, it } from 'vitest';
import { computeDatasetStats } from './stats.ts';
import {
  buildStatsHistorySnapshot,
  computeStatsDelta,
  computeTimelineMomentumSummary,
  filterSnapshotsByRange,
  formatDeltaSummaryLine,
  formatSignedDelta,
  getSnapshotActiveContinentCount,
  getSnapshotContinentTotal,
  getSnapshotCountriesWithSocials,
  upsertStatsHistorySnapshot,
  type StatsHistoryPayload,
  type StatsHistorySnapshot,
} from './statsHistory.ts';
import type { WcsEvent } from './types.ts';

function makeEvent(overrides: Partial<WcsEvent> = {}): WcsEvent {
  return {
    id: overrides.id ?? 'ev-1',
    status: 'aktiv',
    datum: '2026-12-20',
    endDatum: '',
    uhrzeit: '20:00',
    titel: 'WCS Social Hannover',
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover',
    distanceKm: 2,
    countryCode: 'DE',
    ort: 'Hannover',
    veranstalter: 'Test Club',
    preis: '10 €',
    quelle: 'https://example.com',
    beschreibung: 'Ein tolles WCS Social in Hannover.',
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

function makeSnapshot(date: string, total: number, socialsTotal = 10, euNoSocials = 5): StatsHistorySnapshot {
  return {
    date,
    totals: {
      total,
      socials: socialsTotal,
      openWorkshopParties: 0,
      socialsTotal,
      kurse: 2,
      workshops: 3,
      festivals: 1,
      sonstiges: 0,
      proEvents: 2,
      wsdcEvents: 4,
      recurring: 2,
    },
    scopes: {
      regionalHannover: 10,
      overregionalDe: 10,
      dach: 25,
      europe: total - 5,
      globalNonEurope: 5,
    },
    coverage: {
      countries: 12,
      cities: 30,
      euWithSocials: 8,
      euNoSocials,
      euLowSocials: 3,
      euMissing: 4,
    },
    quality: {
      missingCoords: 1,
      cityFallbackCoords: 2,
      missingDescription: 0,
      missingLinks: 0,
      manualStatus: 1,
    },
    byCountry: { DE: [20, 8], FR: [5, 2] },
  };
}

describe('statsHistory', () => {
  it('erzeugt einen kompakten Snapshot inkl. byCountry aus DatasetStats', () => {
    const events: WcsEvent[] = [
      makeEvent({ id: '1', countryCode: 'DE', kategorie: 'party' }),
      makeEvent({
        id: '2',
        countryCode: 'FR',
        ort: 'Paris',
        region: 'paris',
        regionLabel: 'Paris',
        kategorie: 'festival',
        wsdc: true,
        lat: 48.8566,
        lng: 2.3522,
        distanceKm: 650,
      }),
    ];
    const stats = computeDatasetStats(events, {
      generatedAt: '2026-12-18T12:00:00Z',
      todayIso: '2026-12-18',
    });

    const snap = buildStatsHistorySnapshot(stats);
    expect(snap.date).toBe('2026-12-18');
    expect(snap.totals.total).toBe(2);
    expect(snap.totals.socialsTotal).toBe(1);
    expect(snap.totals.wsdcEvents).toBe(1);
    expect(snap.coverage.countries).toBe(2);
    expect(snap.coverage.euWithSocials).toBe(1);
    expect(snap.coverage.euNoSocials).toBe(1);
    expect(snap.byCountry).toEqual({ DE: [1, 1], FR: [1, 0] });
  });

  it('überschreibt Snapshots desselben Tages und erkennt unveränderte Daten', () => {
    const s1 = makeSnapshot('2026-12-17', 100);
    const s2 = makeSnapshot('2026-12-18', 110);
    const s2Updated = makeSnapshot('2026-12-18', 115);

    const r1 = upsertStatsHistorySnapshot(null, s1, '2026-12-17T10:00:00Z');
    expect(r1.changed).toBe(true);
    expect(r1.payload.snapshots).toHaveLength(1);

    const r2 = upsertStatsHistorySnapshot(r1.payload, s2, '2026-12-18T10:00:00Z');
    expect(r2.changed).toBe(true);
    expect(r2.payload.snapshots.map((s) => s.date)).toEqual(['2026-12-17', '2026-12-18']);

    // Identischer Snapshot am selben Tag -> changed === false
    const rSame = upsertStatsHistorySnapshot(r2.payload, s2, '2026-12-18T14:00:00Z');
    expect(rSame.changed).toBe(false);
    expect(rSame.payload.updatedAt).toBe('2026-12-18T10:00:00Z');

    // Aktualisierter Snapshot am selben Tag -> überschreibt statt anzuhängen
    const rUpd = upsertStatsHistorySnapshot(r2.payload, s2Updated, '2026-12-18T16:00:00Z');
    expect(rUpd.changed).toBe(true);
    expect(rUpd.payload.snapshots).toHaveLength(2);
    expect(rUpd.payload.snapshots[1].totals.total).toBe(115);
  });

  it('filtert Snapshots korrekt nach Zeitraum', () => {
    const snaps = [
      makeSnapshot('2026-10-01', 50),
      makeSnapshot('2026-11-25', 80),
      makeSnapshot('2026-12-06', 90),
      makeSnapshot('2026-12-18', 120),
    ];

    expect(filterSnapshotsByRange(snaps, '14d').map((s) => s.date)).toEqual([
      '2026-12-06',
      '2026-12-18',
    ]);
    expect(filterSnapshotsByRange(snaps, '30d').map((s) => s.date)).toEqual([
      '2026-11-25',
      '2026-12-06',
      '2026-12-18',
    ]);
    expect(filterSnapshotsByRange(snaps, '90d')).toHaveLength(4);
    expect(filterSnapshotsByRange(snaps, 'all')).toHaveLength(4);
  });

  it('berechnet 7-Tage-Delta und fällt bei kurzer Historie sauber auf den ältesten Snapshot zurück', () => {
    const sOld = makeSnapshot('2026-12-14', 100, 20, 8);
    const sCur = makeSnapshot('2026-12-18', 142, 35, 6);

    const fallbackDelta = computeStatsDelta([sOld, sCur], sCur, 7);
    expect(fallbackDelta).not.toBeNull();
    expect(fallbackDelta?.isFallbackWindow).toBe(true);
    expect(fallbackDelta?.daysSpan).toBe(4);
    expect(fallbackDelta?.total).toBe(42);
    expect(fallbackDelta?.socialsTotal).toBe(15);
    expect(fallbackDelta?.euGaps).toBe(-2);

    const sWeekAgo = makeSnapshot('2026-12-10', 90, 18, 9);
    const exactDelta = computeStatsDelta([sWeekAgo, sOld, sCur], sCur, 7);
    expect(exactDelta?.isFallbackWindow).toBe(false);
    expect(exactDelta?.baselineDate).toBe('2026-12-10');
    expect(exactDelta?.daysSpan).toBe(8);
    expect(exactDelta?.total).toBe(52);

    expect(formatSignedDelta(5)).toBe('+5');
    expect(formatSignedDelta(-3)).toBe('−3');
    expect(formatSignedDelta(0)).toBe('±0');
    expect(formatDeltaSummaryLine(fallbackDelta!)).toContain('+42 aktiv');
    expect(formatDeltaSummaryLine(fallbackDelta!)).toContain('EU-Lücken −2');
  });

  it('gibt null zurück, wenn es keinen älteren Snapshot gibt', () => {
    const only = makeSnapshot('2026-12-18', 100);
    expect(computeStatsDelta([only], only, 7)).toBeNull();
    const emptyPayload: StatsHistoryPayload = {
      schemaVersion: 1,
      updatedAt: '2026-12-18T12:00:00Z',
      snapshots: [],
    };
    expect(computeStatsDelta(emptyPayload.snapshots, only, 7)).toBeNull();
  });

  it('aggregiert Kontinente, aktive Kontinente und Länder mit Socials aus byCountry', () => {
    const snap = makeSnapshot('2026-12-29', 100);
    snap.byCountry = {
      DE: [50, 20],
      FR: [15, 5],
      US: [30, 10],
      JP: [4, 2],
      BR: [1, 0],
    };
    expect(getSnapshotContinentTotal(snap, 'eu')).toBe(65);
    expect(getSnapshotContinentTotal(snap, 'na')).toBe(30);
    expect(getSnapshotContinentTotal(snap, 'as')).toBe(4);
    expect(getSnapshotContinentTotal(snap, 'sa')).toBe(1);
    expect(getSnapshotContinentTotal(snap, 'oc')).toBe(0);
    expect(getSnapshotContinentTotal(snap, 'af')).toBe(0);
    expect(getSnapshotActiveContinentCount(snap)).toBe(4);
    expect(getSnapshotCountriesWithSocials(snap)).toBe(4);
  });

  it('filtert 7d korrekt und berechnet Momentum-Kennzahlen inkl. Treiber & Peak-Tag', () => {
    const s1 = makeSnapshot('2026-12-20', 100, 20);
    s1.totals.kurse = 10;
    s1.coverage.countries = 10;
    s1.coverage.cities = 40;
    s1.byCountry = { DE: [60, 15], US: [40, 5] };

    const s2 = makeSnapshot('2026-12-25', 140, 30);
    s2.totals.kurse = 35;
    s2.coverage.countries = 12;
    s2.coverage.cities = 52;
    s2.byCountry = { DE: [70, 20], US: [65, 8], JP: [5, 2] };

    const s3 = makeSnapshot('2026-12-27', 200, 45);
    s3.totals.kurse = 70;
    s3.coverage.countries = 14;
    s3.coverage.cities = 68;
    s3.byCountry = { DE: [80, 25], US: [110, 15], JP: [10, 5] };

    const sevenDays = filterSnapshotsByRange([s1, s2, s3], '7d');
    expect(sevenDays.map((s) => s.date)).toEqual(['2026-12-25', '2026-12-27']);

    expect(computeTimelineMomentumSummary([s3])).toBeNull();
    const summary = computeTimelineMomentumSummary([s1, s2, s3]);
    expect(summary).not.toBeNull();
    expect(summary?.daysSpan).toBe(7);
    expect(summary?.netTotal).toBe(100);
    expect(summary?.pctTotal).toBe(100);
    expect(summary?.avgPerDay).toBe(14);
    expect(summary?.peakDay).toEqual({ date: '2026-12-27', delta: 60 });
    expect(summary?.countriesDelta).toBe(4);
    expect(summary?.citiesDelta).toBe(28);
    expect(summary?.countriesWithSocialsDelta).toBe(1);
    expect(summary?.topCategoryDriver).toEqual({ id: 'kurse', label: 'Kurse', delta: 60 });
    expect(summary?.topContinentDriver).toEqual({ continentCode: 'na', delta: 70 });
    expect(summary?.dailyDeltas.map((d) => d.delta)).toEqual([0, 40, 60]);
  });
});

