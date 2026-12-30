import { describe, expect, it } from 'vitest';
import {
  buildEventListQuery,
  buildSyncSqlScript,
  buildUpsertEventQuery,
  getCorsHeaders,
  mapD1RowToApiEvent,
  mapEventToD1Row,
  parseEventQueryFilters,
  toSqlLiteral,
} from './d1';

describe('Cloudflare D1 helpers', () => {
  const sampleEvent = {
    id: 'han-party-test-1',
    status: 'aktiv',
    datum: '2026-12-20',
    endDatum: '2026-12-21',
    uhrzeit: '20:00 – 01:00 Uhr',
    titel: "Andy's WCS Night",
    kategorie: 'party',
    region: 'hannover',
    regionLabel: 'Hannover · ~0 km',
    distanceKm: 0.4,
    countryCode: 'de',
    ort: 'Tanzschule Test, Hannover',
    veranstalter: 'WCS Hannover e.V.',
    preis: '10 €',
    quelle: 'https://example.org/source',
    beschreibung: 'Schöne Party.',
    hinzugefuegt_am: '2026-12-18',
    wsdc: false,
    pro: true,
    inklParty: 'offen',
    parentId: '',
    mitgliedschaft: '',
    mitgliedschaftQuelle: '',
    hotelUrl: '',
    trainer: 'Max Mustermann',
    ticketStatus: 'Abendkasse',
    videoUrl: '',
    anmeldungModus: 'Ohne Partner möglich',
    locationDetails: 'Parkett | Parkplätze',
    highlight: 'Live-Musik',
    website: 'https://example.org',
    anmeldung: 'https://example.org/register',
    wiederholung: '',
    lat: 52.3759,
    lng: 9.732,
    coordSource: 'nominatim',
  };

  it('maps event JSON to D1 row and back without losing data', () => {
    const row = mapEventToD1Row(sampleEvent);
    expect(row.id).toBe('han-party-test-1');
    expect(row.country_code).toBe('DE');
    expect(row.distance_km).toBe(0);
    expect(row.wsdc).toBe(0);
    expect(row.pro).toBe(1);

    const apiEvent = mapD1RowToApiEvent(row as unknown as Record<string, unknown>);
    expect(apiEvent.id).toBe('han-party-test-1');
    expect(apiEvent.wsdc).toBe(false);
    expect(apiEvent.pro).toBe(true);
    expect(apiEvent.countryCode).toBe('DE');
    expect(apiEvent.lat).toBeCloseTo(52.3759, 4);
    expect(apiEvent.lng).toBeCloseTo(9.732, 4);
    expect(apiEvent.titel).toBe("Andy's WCS Night");
    expect('hero' in apiEvent).toBe(false);
  });

  it('exposes the Community Hero badge flag only when events.hero = 1', () => {
    const row = mapEventToD1Row(sampleEvent) as unknown as Record<string, unknown>;
    expect(mapD1RowToApiEvent({ ...row, hero: 1 }).hero).toBe(true);
    expect('hero' in mapD1RowToApiEvent({ ...row, hero: 0 })).toBe(false);
    expect('hero' in mapD1RowToApiEvent(row)).toBe(false);
  });

  it('throws if event has no id', () => {
    expect(() => mapEventToD1Row({ titel: 'Ohne ID' })).toThrow(/ohne id/i);
  });

  it('escapes SQLite literals safely', () => {
    expect(toSqlLiteral(null)).toBe('NULL');
    expect(toSqlLiteral(Number.NaN)).toBe('NULL');
    expect(toSqlLiteral(42)).toBe('42');
    expect(toSqlLiteral("O'Reilly's Party")).toBe("'O''Reilly''s Party'");
  });

  it('builds parameterized upsert query with all columns and preserves existing non-empty slug by default', () => {
    const row = mapEventToD1Row(sampleEvent);
    const { sql, params } = buildUpsertEventQuery(row);
    expect(sql).toContain('INSERT INTO events');
    expect(sql).toContain('ON CONFLICT(id) DO UPDATE SET');
    expect(sql).toContain("slug = CASE WHEN events.slug != '' THEN events.slug ELSE excluded.slug END");
    expect(params).toHaveLength(48);
    expect(params[0]).toBe('han-party-test-1');

    const forced = buildUpsertEventQuery(row, { forceSlugUpdate: true });
    expect(forced.sql).toContain('slug = excluded.slug');
    expect(forced.sql).not.toContain('CASE WHEN events.slug');
  });

  it('builds idempotent sync SQL script with metadata', () => {
    const row = mapEventToD1Row(sampleEvent);
    const script = buildSyncSqlScript([row], { event_count: '1', last_sync_at: '2026-12-18T12:00:00Z' });
    expect(script).toContain('DELETE FROM events;');
    expect(script).toContain("'Andy''s WCS Night'");
    expect(script).toContain("INSERT INTO sync_meta");
    expect(script).toContain("'event_count'");
  });

  it('parses and clamps /api/events query filters', () => {
    const filters = parseEventQueryFilters(
      new URLSearchParams('region=Hannover&kategorie=Party&land=de&wsdc=ja&pro=0&q=swing&limit=9999&offset=-5'),
    );
    expect(filters).toEqual({
      region: 'hannover',
      kategorie: 'party',
      country: 'DE',
      wsdc: true,
      pro: false,
      q: 'swing',
      limit: 500,
      offset: 0,
    });
  });

  it('parses validated missing and countries filters', () => {
    const filters = parseEventQueryFilters(
      new URLSearchParams('missing=course_fields&countries=us,CA,invalid,US,123'),
    );
    expect(filters.missing).toBe('course_fields');
    expect(filters.countries).toEqual(['US', 'CA']);

    const invalid = parseEventQueryFilters(new URLSearchParams('missing=unknown&countries=xx1,'));
    expect(invalid.missing).toBeUndefined();
    expect(invalid.countries).toBeUndefined();
  });

  it('builds parameterized list and count queries', () => {
    const filters = parseEventQueryFilters(new URLSearchParams('country=hu&kategorie=party&q=budapest&limit=20&offset=10'));
    const { sql, countSql, params, countParams } = buildEventListQuery(filters);
    expect(sql).toContain('WHERE LOWER(kategorie) = ? AND UPPER(country_code) = ?');
    expect(sql).toContain('LIMIT ? OFFSET ?');
    expect(countSql).toContain('SELECT COUNT(*) AS total FROM events');
    expect(countParams).toEqual(['party', 'HU', '%budapest%', '%budapest%', '%budapest%', '%budapest%']);
    expect(params).toEqual([...countParams, 20, 10]);
  });

  it('builds SQL for all missing filters and countries list', () => {
    const trainerQ = buildEventListQuery(parseEventQueryFilters(new URLSearchParams('missing=trainer&wsdc=ja&countries=US,CA')));
    expect(trainerQ.sql).toContain('UPPER(country_code) IN (?, ?)');
    expect(trainerQ.sql).toContain("LOWER(status) != 'archiv'");
    expect(trainerQ.sql).toContain("(trainer IS NULL OR TRIM(trainer) = '')");
    expect(trainerQ.countParams).toEqual(['US', 'CA', 1]);

    const verifiedQ = buildEventListQuery(parseEventQueryFilters(new URLSearchParams('missing=verified')));
    expect(verifiedQ.sql).toContain("(last_verified_at IS NULL OR TRIM(last_verified_at) = '')");

    const courseQ = buildEventListQuery(parseEventQueryFilters(new URLSearchParams('missing=course_fields')));
    expect(courseQ.sql).toContain("LOWER(kategorie) = 'kurs'");
    expect(courseQ.sql).toContain("TRIM(COALESCE(course_weekday, '')) = ''");

    const coordsQ = buildEventListQuery(parseEventQueryFilters(new URLSearchParams('missing=exact_coords')));
    expect(coordsQ.sql).toContain("LOWER(COALESCE(coord_source, '')) = 'city-fallback'");
  });

  it('returns proper CORS headers for allowed origins and localhost', () => {
    expect(getCorsHeaders('https://www.wcs-hannover.de')['Access-Control-Allow-Origin']).toBe(
      'https://www.wcs-hannover.de',
    );
    expect(getCorsHeaders('https://sugarpush.dance')['Access-Control-Allow-Origin']).toBe(
      'https://sugarpush.dance',
    );
    expect(getCorsHeaders('http://localhost:5173')['Access-Control-Allow-Origin']).toBe(
      'http://localhost:5173',
    );
    expect(getCorsHeaders('https://evil.example')['Access-Control-Allow-Origin']).toBe(
      'https://sugarpush.dance',
    );
  });
});
