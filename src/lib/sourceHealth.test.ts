import { describe, expect, it } from 'vitest';
import {
  BROKEN_ERROR_THRESHOLD,
  evaluateSourceTransition,
  normalizeSourceDomain,
  shouldRecheckInactiveSource,
  type SourceHealthRow,
} from './sourceHealth.ts';

const NOW = '2027-01-02T12:00:00Z';

function makeRow(overrides: Partial<SourceHealthRow> = {}): SourceHealthRow {
  return {
    domain: 'example.com',
    cluster: 'maintain_de_west',
    status: 'active',
    last_checked_at: '2026-12-31T12:00:00Z',
    last_ok_at: '2026-12-31T12:00:00Z',
    last_update_at: '2026-12-20T12:00:00Z',
    last_error_at: null,
    last_http_status: 200,
    consecutive_errors: 0,
    diagnosis: '',
    flagged_at: null,
    ...overrides,
  };
}

describe('normalizeSourceDomain', () => {
  it('strips protocol, www., path, and trailing dots', () => {
    expect(normalizeSourceDomain('https://www.Example.COM/agenda?x=1')).toBe('example.com');
    expect(normalizeSourceDomain('example.org.')).toBe('example.org');
    expect(normalizeSourceDomain('invalid')).toBeNull();
    expect(normalizeSourceDomain('')).toBeNull();
  });
});

describe('evaluateSourceTransition', () => {
  it('marks source broken and flags diagnosis after 5 consecutive errors', () => {
    let row: SourceHealthRow | null = null;
    for (let i = 1; i < BROKEN_ERROR_THRESHOLD; i++) {
      const res = evaluateSourceTransition(row, 'maintain_fr', { domain: 'dead.fr', outcome: 'error', httpStatus: 404 }, NOW);
      expect(res.row.status).toBe('active');
      expect(res.needsDiagnosis).toBe(false);
      row = res.row;
    }
    const fifth = evaluateSourceTransition(row, 'maintain_fr', { domain: 'dead.fr', outcome: 'error', httpStatus: 404 }, NOW);
    expect(fifth.row.status).toBe('broken');
    expect(fifth.row.consecutive_errors).toBe(5);
    expect(fifth.needsDiagnosis).toBe(true);
    expect(fifth.flagReason).toBe('broken');

    // Subsequent error within cooldown must NOT re-flag
    const sixth = evaluateSourceTransition(fifth.row, 'maintain_fr', { domain: 'dead.fr', outcome: 'error', httpStatus: 404 }, NOW);
    expect(sixth.needsDiagnosis).toBe(false);
  });

  it('flags active source as stale_1y when last_update_at >= 365 days ago', () => {
    const old = makeRow({ last_update_at: '2025-12-01T12:00:00Z' });
    const res = evaluateSourceTransition(old, 'maintain_de_west', { domain: 'example.com', outcome: 'ok', httpStatus: 200 }, NOW);
    expect(res.row.status).toBe('stale_1y');
    expect(res.needsDiagnosis).toBe(true);
    expect(res.flagReason).toBe('stale_1y');
    expect(res.row.last_ok_at).toBe(NOW);
  });

  it('auto-reactivates broken source on HTTP 200 and stale_1y source on updated', () => {
    const broken = makeRow({ status: 'broken', consecutive_errors: 6, flagged_at: '2026-12-20T00:00:00Z' });
    const r1 = evaluateSourceTransition(broken, 'maintain_de_west', { domain: 'example.com', outcome: 'ok', httpStatus: 200 }, NOW);
    expect(r1.row.status).toBe('active');
    expect(r1.row.consecutive_errors).toBe(0);
    expect(r1.row.flagged_at).toBeNull();
    expect(r1.reactivated).toBe(true);

    const stale = makeRow({ status: 'stale_1y', last_update_at: '2025-11-01T00:00:00Z', flagged_at: '2026-11-15T00:00:00Z' });
    const r2 = evaluateSourceTransition(stale, 'maintain_de_west', { domain: 'example.com', outcome: 'updated', httpStatus: 200 }, NOW);
    expect(r2.row.status).toBe('active');
    expect(r2.row.last_update_at).toBe(NOW);
    expect(r2.reactivated).toBe(true);
  });

  it('does not increment errors when outcome is skipped (e.g. Cloudflare 403)', () => {
    const active = makeRow({ consecutive_errors: 2 });
    const res = evaluateSourceTransition(active, 'maintain_de_west', { domain: 'example.com', outcome: 'skipped', httpStatus: 403 }, NOW);
    expect(res.row.consecutive_errors).toBe(2);
    expect(res.row.status).toBe('active');
  });
});

describe('shouldRecheckInactiveSource', () => {
  it('returns true only when missing or >= 30 days old', () => {
    const now = Date.parse(NOW);
    expect(shouldRecheckInactiveSource(null, now)).toBe(true);
    expect(shouldRecheckInactiveSource('2026-12-20T12:00:00Z', now)).toBe(false);
    expect(shouldRecheckInactiveSource('2026-12-01T12:00:00Z', now)).toBe(true);
  });
});
