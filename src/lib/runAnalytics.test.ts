import { describe, expect, it } from 'vitest';
import {
  buildChangeRecord,
  buildDeleteChangeRecord,
  buildSnapshot,
  classifyScope,
  clampDays,
  computeOverdue,
  countsFromActionRows,
  diffEventFields,
  isoWeekKey,
  normalizeRunId,
  normalizeRunSource,
  rankSources,
  resolveChangeSource,
  resolveFinishStatus,
  type RunRow,
} from './runAnalytics';
import { ensureWeeklySnapshot, markStaleRuns, runWithChangeLog } from '../../functions/api/_runLog';
import type { D1Database, D1PreparedStatement } from '../../functions/api/_types';

const baseRow = {
  id: 'e1',
  status: 'aktiv',
  titel: 'Party',
  kategorie: 'party',
  country_code: 'DE',
  distance_km: 10,
  wsdc: 0,
  pro: 0,
  beschreibung: 'a',
  lat: 52.1,
  lng: 9.7,
};

describe('diff & classification', () => {
  it('detects changed fields, ignoring id and number/string equality', () => {
    expect(diffEventFields(baseRow, { ...baseRow, lat: '52.1' })).toEqual([]);
    expect(diffEventFields(baseRow, { ...baseRow, titel: 'Party 2', beschreibung: 'b' })).toEqual([
      'titel',
      'beschreibung',
    ]);
  });

  it('classifies create/update/enrich/archive/reactivate and skips no-ops', () => {
    const ctx = { runId: 'run-12345678', source: 'regional' };
    expect(buildChangeRecord(null, baseRow, ctx)?.action).toBe('create');
    expect(buildChangeRecord(baseRow, { ...baseRow }, ctx)).toBeNull();
    expect(buildChangeRecord(baseRow, { ...baseRow, beschreibung: 'neu' }, ctx)?.action).toBe('enrich');
    expect(buildChangeRecord(baseRow, { ...baseRow, titel: 'Neu' }, ctx)?.action).toBe('update');
    expect(buildChangeRecord(baseRow, { ...baseRow, status: 'archiv' }, ctx)?.action).toBe('archive');
    expect(buildChangeRecord({ ...baseRow, status: 'archiv' }, baseRow, ctx)?.action).toBe('reactivate');
    expect(buildDeleteChangeRecord(baseRow, ctx).action).toBe('delete');
    const rec = buildChangeRecord(baseRow, { ...baseRow, titel: 'X' }, ctx);
    expect(rec).toMatchObject({ runId: 'run-12345678', source: 'regional', fields: ['titel'], country: 'DE', scope: 'regional' });
  });

  it('classifies scope with WSDC > Pro > distance', () => {
    expect(classifyScope({ wsdc: 1, pro: 1 })).toBe('wsdc');
    expect(classifyScope({ wsdc: 0, pro: 1 })).toBe('pro');
    expect(classifyScope({ distance_km: 300 })).toBe('beyond');
    expect(classifyScope({ distance_km: null })).toBe('regional');
  });
});

describe('helpers', () => {
  it('validates ids, sources and days', () => {
    expect(normalizeRunId('3f2c9a10-aaaa-bbbb-cccc-123456789abc')).not.toBe('');
    expect(normalizeRunId('x; DROP')).toBe('');
    expect(normalizeRunSource('Socials-EU Ost')).toBe('socials_eu_ost');
    expect(normalizeRunSource('')).toBe('');
    expect(clampDays('abc')).toBe(30);
    expect(clampDays(99999)).toBe(3650);
  });

  it('resolves change sources', () => {
    expect(resolveChangeSource('Regional', '', 'bearer-token')).toBe('regional');
    expect(resolveChangeSource(null, '', 'cloudflare-access')).toBe('manual_admin');
    expect(resolveChangeSource(null, '', 'bearer-token')).toBe('api_unassigned');
    expect(resolveChangeSource(null, 'run-12345678', 'bearer-token')).toBe('');
  });

  it('aggregates counts and status', () => {
    const counts = countsFromActionRows([
      { action: 'create', n: 3 },
      { action: 'enrich', n: 2 },
      { action: 'delete', n: 1 },
    ]);
    expect(counts).toMatchObject({ created: 3, enriched: 2, deleted: 1, updated: 0 });
    expect(resolveFinishStatus('ok', counts, 0)).toBe('ok');
    const empty = countsFromActionRows([]);
    expect(resolveFinishStatus('ok', empty, 0)).toBe('keine_aenderungen');
    expect(resolveFinishStatus(undefined, empty, 2)).toBe('fehler');
    expect(resolveFinishStatus('fehler', counts, 0)).toBe('fehler');
  });

  it('computes ISO week keys', () => {
    expect(isoWeekKey(new Date('2026-12-19T12:00:00Z'))).toBe('2026-W51');
    expect(isoWeekKey(new Date('2027-01-01T12:00:00Z'))).toBe('2026-W53');
  });

  it('ranks sources and flags overdue runs', () => {
    const mk = (source: string, created: number, status: RunRow['status'] = 'ok'): RunRow => ({
      run_id: source + created,
      source,
      started_at: '2026-12-10T10:00:00Z',
      finished_at: null,
      status,
      created,
      updated: 0,
      enriched: 0,
      archived: 0,
      reactivated: 0,
      deleted: 0,
      errors: 0,
      duration_ms: null,
      tokens_in: null,
      tokens_out: null,
      cost_estimate: null,
    });
    const ranking = rankSources([mk('a', 4), mk('a', 0, 'keine_aenderungen'), mk('b', 1), mk('c', 9, 'running')]);
    expect(ranking.map((r) => r.source)).toEqual(['a', 'b']);
    expect(ranking[0]).toMatchObject({ runs: 2, emptyRate: 50, avgChanges: 2, totalCreated: 4 });

    const overdue = computeOverdue({ regional: '2026-12-19T00:00:00Z' }, new Date('2026-12-19T12:00:00Z'), {
      regional: 36,
      wsdc_pro: 100,
    });
    expect(overdue.find((o) => o.source === 'regional')?.overdue).toBe(false);
    expect(overdue.find((o) => o.source === 'wsdc_pro')?.overdue).toBe(true);
  });

  it('builds weekly snapshots from active events only', () => {
    const snap = buildSnapshot([
      { ...baseRow, website: 'https://x' },
      { ...baseRow, id: 'e2', wsdc: 1, country_code: 'AT', trainer: 'A', beschreibung: '', lat: null, lng: null },
      { ...baseRow, id: 'e3', status: 'noinfo' },
    ]);
    expect(snap.activeTotal).toBe(2);
    expect(snap.data.byScope.wsdc).toBe(1);
    expect(snap.data.byCountry).toEqual({ DE: 1, AT: 1 });
    expect(snap.data.noinfo).toBe(1);
    expect(snap.data.completeness).toMatchObject({ beschreibung: 50, coords: 50, trainer: 100 });
  });
});

function fakeDb(opts: { failBatch?: Error; existingWeek?: boolean } = {}) {
  const log: { sql: string; params: unknown[] }[] = [];
  const stmt = (sql: string, params: unknown[] = []): D1PreparedStatement =>
    ({
      bind: (...p: unknown[]) => stmt(sql, p),
      all: async () => {
        log.push({ sql, params });
        return { success: true, results: [{ status: 'aktiv', kategorie: 'party', country_code: 'DE', wsdc: 0, pro: 0 }] };
      },
      first: async () => {
        log.push({ sql, params });
        return opts.existingWeek ? { week: 'x' } : null;
      },
      run: async () => {
        log.push({ sql, params });
        return { success: true, meta: { changes: 1 } };
      },
    }) as unknown as D1PreparedStatement;
  const db: D1Database = {
    prepare: (sql: string) => stmt(sql),
    batch: async (stmts) => {
      if (opts.failBatch) throw opts.failBatch;
      log.push({ sql: `BATCH(${stmts.length})`, params: [] });
      return stmts.map(() => ({ success: true, meta: { changes: 1 } }));
    },
  };
  return { db, log };
}

describe('runWithChangeLog', () => {
  const rec = buildChangeRecord(null, baseRow, { runId: 'run-12345678', source: 'regional' });

  it('writes mutation and change log atomically via batch', async () => {
    const { db, log } = fakeDb();
    const res = await runWithChangeLog(db, db.prepare('UPSERT'), rec);
    expect(res.changes).toBe(1);
    expect(log.map((l) => l.sql)).toEqual(['BATCH(2)']);
  });

  it('falls back to plain mutation if migration 004 is missing', async () => {
    const { db, log } = fakeDb({ failBatch: new Error('D1_ERROR: no such table: event_changes') });
    const res = await runWithChangeLog(db, db.prepare('UPSERT'), rec);
    expect(res.changes).toBe(1);
    expect(log.map((l) => l.sql)).toEqual(['UPSERT']);
  });

  it('rethrows unrelated batch errors', async () => {
    const { db } = fakeDb({ failBatch: new Error('constraint failed') });
    await expect(runWithChangeLog(db, db.prepare('UPSERT'), rec)).rejects.toThrow('constraint failed');
  });

  it('skips logging for no-op changes', async () => {
    const { db, log } = fakeDb();
    await runWithChangeLog(db, db.prepare('UPSERT'), null);
    expect(log.map((l) => l.sql)).toEqual(['UPSERT']);
  });
});

describe('housekeeping', () => {
  it('creates a weekly snapshot once per ISO week', async () => {
    const a = fakeDb();
    expect(await ensureWeeklySnapshot(a.db, new Date('2026-12-19T12:00:00Z'))).toBe(true);
    expect(a.log.some((l) => l.sql.startsWith('INSERT OR IGNORE INTO dataset_snapshots'))).toBe(true);
    const b = fakeDb({ existingWeek: true });
    expect(await ensureWeeklySnapshot(b.db, new Date('2026-12-19T12:00:00Z'))).toBe(false);
  });

  it('marks stale running runs as failed', async () => {
    const { db, log } = fakeDb();
    await markStaleRuns(db, new Date('2026-12-19T12:00:00Z'));
    expect(log[0].sql).toContain("SET status = 'fehler'");
    expect(log[0].params[1]).toBe('2026-12-19T06:00:00.000Z');
  });
});
