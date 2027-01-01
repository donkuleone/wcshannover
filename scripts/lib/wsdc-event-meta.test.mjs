import { describe, it, expect } from 'vitest';
import {
  parseEventDate,
  computeDaysCount,
  computeEventEditions,
  computeCollisionCounts,
  computeAdvAlsPyramid,
  buildEventMeta,
} from './wsdc-event-meta.mjs';

describe('wsdc-event-meta helpers', () => {
  it('parses full dates and year-only dates safely', () => {
    const full = parseEventDate('2026-03-06');
    expect(full.isYearOnly).toBe(false);
    expect(full.year).toBe(2026);
    expect(full.seasonQuarter).toBe('Q1');
    expect(full.weekday).toBe('Fri');
    expect(full.weekendKey).toBe('2026-W10');

    const yr = parseEventDate('2024');
    expect(yr.isYearOnly).toBe(true);
    expect(yr.year).toBe(2024);
    expect(yr.seasonQuarter).toBeNull();
    expect(yr.weekday).toBeNull();
    expect(yr.weekendKey).toBeNull();
  });

  it('computes daysCount from start and end dates', () => {
    expect(computeDaysCount('2026-03-06', '2026-03-08')).toBe(3);
    expect(computeDaysCount('2026-03-06', null)).toBeNull();
    expect(computeDaysCount('2026', '2026')).toBeNull();
  });

  it('computes series editions chronologically', () => {
    const events = [
      { source: 'scoring.dance', sourceId: '2', name: 'Sample Swing Fest 2025', date: '2025-05-01' },
      { source: 'scoring.dance', sourceId: '1', name: 'Sample Swing Fest 2024', date: '2024-05-02' },
      { source: 'scoring.dance', sourceId: '3', name: 'Sample Swing Fest 2026', date: '2026-05-03' },
    ];
    const editions = computeEventEditions(events);
    expect(editions.get('scoring.dance:1')).toBe(1);
    expect(editions.get('scoring.dance:2')).toBe(2);
    expect(editions.get('scoring.dance:3')).toBe(3);
  });

  it('counts collision weekends within the same region and +/-2 days', () => {
    const events = [
      { source: 'scoring.dance', sourceId: '10', region: 'EU', date: '2026-05-01' },
      { source: 'scoring.dance', sourceId: '11', region: 'EU', date: '2026-05-02' },
      { source: 'eepro.com', sourceId: 'na1', region: 'NA', date: '2026-05-01' },
      { source: 'scoring.dance', sourceId: '12', region: 'EU', date: '2026-06-01' },
      { source: 'scoring.dance', sourceId: '13', region: 'EU', date: '2026' }, // year-only ignored
    ];
    const collisions = computeCollisionCounts(events);
    expect(collisions.get('scoring.dance:10')).toBe(1);
    expect(collisions.get('scoring.dance:11')).toBe(1);
    expect(collisions.get('eepro.com:na1')).toBe(0);
    expect(collisions.get('scoring.dance:12')).toBe(0);
    expect(collisions.has('scoring.dance:13')).toBe(false);
  });

  it('computes ADV+ALS pyramid from both parsed rounds and legacy divisions', () => {
    const parsedRounds = [
      { division: 'NOV', kind: 'callback', round: 'prelim', tables: [{ rows: new Array(60).fill({}) }] },
      { division: 'INT', kind: 'callback', round: 'prelim', tables: [{ rows: new Array(20).fill({}) }] },
      { division: 'ADV', kind: 'callback', round: 'prelim', tables: [{ rows: new Array(12).fill({}) }] },
      { division: 'ALS', kind: 'callback', round: 'prelim', tables: [{ rows: new Array(8).fill({}) }] },
    ];
    expect(computeAdvAlsPyramid(parsedRounds)).toEqual({ advAlsCount: 20, advAlsShare: 0.2 });

    const legacyDivs = [
      { division: 'NOV', roles: { L: { prelim: 30 }, F: { prelim: 30 } } },
      { division: 'INT', roles: { L: { prelim: 10 }, F: { prelim: 10 } } },
      { division: 'ADV', roles: { L: { prelim: 6 }, F: { prelim: 6 } } },
      { division: 'ALS', roles: { L: { prelim: 4 }, F: { prelim: 4 } } },
    ];
    expect(computeAdvAlsPyramid(legacyDivs)).toEqual({ advAlsCount: 20, advAlsShare: 0.2 });
  });

  it('assembles a complete meta object for Dataset A and B', () => {
    const ev = {
      source: 'eepro.com',
      sourceId: 'madjam2026',
      name: 'MADjam 2026',
      region: 'NA',
      usSubRegion: 'East',
      countryCode: 'US',
      date: '2026-03-06',
      endDate: '2026-03-08',
      sizeBucket: 'large',
    };
    const editions = computeEventEditions([ev]);
    const collisions = computeCollisionCounts([ev]);
    const meta = buildEventMeta(ev, { editions, collisions, advAlsCount: 40, advAlsShare: 0.25 });
    expect(meta).toMatchObject({
      eventId: 'eepro.com:madjam2026',
      eventDate: '2026-03-06',
      weekendKey: '2026-W10',
      daysCount: 3,
      weekday: 'Fri',
      seasonQuarter: 'Q1',
      edition: 1,
      countryCode: 'US',
      region: 'NA',
      usSubRegion: 'East',
      subRegion: 'East',
      eventSize: 'large',
      advAlsCount: 40,
      advAlsShare: 0.25,
      collisionEventsCount: 0,
    });
  });
});
