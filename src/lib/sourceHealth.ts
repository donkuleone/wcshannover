/**
 * Pure domain logic for `source_health` (D1 migration 037).
 * Tracks reachability (`last_ok_at`) separately from actual content updates (`last_update_at`),
 * flags broken sources (5 consecutive errors) and stale sources (365 days without updates),
 * and supports automatic reactivation on monthly heartbeat checks or radar/submission hits.
 */

export type SourceHealthStatus = 'active' | 'stale_1y' | 'broken' | 'paused';
export type SourceCheckOutcome = 'ok' | 'updated' | 'error' | 'skipped';

export const BROKEN_ERROR_THRESHOLD = 5;
export const STALE_UPDATE_DAYS = 365;
export const RECHECK_INTERVAL_DAYS = 30;
export const FLAG_COOLDOWN_DAYS = 90;

const DAY_MS = 86_400_000;

export interface SourceHealthRow {
  domain: string;
  cluster: string;
  status: SourceHealthStatus;
  last_checked_at: string | null;
  last_ok_at: string | null;
  last_update_at: string | null;
  last_error_at: string | null;
  last_http_status: number | null;
  consecutive_errors: number;
  diagnosis: string;
  flagged_at: string | null;
  updated_at?: string | null;
}

export interface SourceReportItem {
  domain: string;
  outcome: SourceCheckOutcome;
  httpStatus?: number | null;
  diagnosis?: string;
}

export interface SourceTransitionResult {
  row: SourceHealthRow;
  needsDiagnosis: boolean;
  flagReason: 'broken' | 'stale_1y' | null;
  reactivated: boolean;
}

export function normalizeSourceDomain(input: unknown): string | null {
  const raw = String(input ?? '').trim().toLowerCase();
  if (!raw) return null;
  let host = raw;
  if (raw.startsWith('http://') || raw.startsWith('https://')) {
    try {
      host = new URL(raw).hostname.toLowerCase();
    } catch {
      return null;
    }
  } else {
    host = host.split('/')[0].split('?')[0].split('#')[0];
  }
  host = host.replace(/^www\./, '').replace(/\.+$/, '');
  if (!host || !host.includes('.') || host.length > 190 || /\s/.test(host)) {
    return null;
  }
  return host;
}

export function normalizeSourceStatus(input: unknown): SourceHealthStatus | null {
  const v = String(input ?? '').trim().toLowerCase();
  if (v === 'active' || v === 'stale_1y' || v === 'broken' || v === 'paused') return v;
  return null;
}

export function normalizeSourceOutcome(input: unknown): SourceCheckOutcome | null {
  const v = String(input ?? '').trim().toLowerCase();
  if (v === 'ok' || v === 'updated' || v === 'error' || v === 'skipped') return v;
  return null;
}

function isWithinCooldown(flaggedAt: string | null, nowMs: number): boolean {
  if (!flaggedAt) return false;
  const ts = Date.parse(flaggedAt);
  if (Number.isNaN(ts)) return false;
  return nowMs - ts < FLAG_COOLDOWN_DAYS * DAY_MS;
}

function isOlderThanDays(iso: string | null, days: number, nowMs: number): boolean {
  if (!iso) return false;
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return false;
  return nowMs - ts >= days * DAY_MS;
}

/** True when a `broken`, `stale_1y`, or `paused` source is due for its monthly heartbeat check. */
export function shouldRecheckInactiveSource(lastCheckedAt: string | null | undefined, nowMs = Date.now()): boolean {
  if (!lastCheckedAt) return true;
  const ts = Date.parse(lastCheckedAt);
  if (Number.isNaN(ts)) return true;
  return nowMs - ts >= RECHECK_INTERVAL_DAYS * DAY_MS;
}

export function evaluateSourceTransition(
  existing: SourceHealthRow | null,
  cluster: string,
  item: SourceReportItem,
  nowIso: string,
): SourceTransitionResult {
  const nowMs = Date.parse(nowIso);
  const domain = normalizeSourceDomain(item.domain) || item.domain.toLowerCase();
  const base: SourceHealthRow = existing
    ? { ...existing }
    : {
        domain,
        cluster,
        status: 'active',
        last_checked_at: null,
        last_ok_at: null,
        last_update_at: nowIso,
        last_error_at: null,
        last_http_status: null,
        consecutive_errors: 0,
        diagnosis: '',
        flagged_at: null,
      };

  if (cluster && !base.cluster) base.cluster = cluster;
  base.last_checked_at = nowIso;
  if (item.diagnosis !== undefined && item.diagnosis.trim()) {
    base.diagnosis = item.diagnosis.trim().slice(0, 400);
  }

  let needsDiagnosis = false;
  let flagReason: 'broken' | 'stale_1y' | null = null;
  let reactivated = false;

  if (item.outcome === 'skipped') {
    if (typeof item.httpStatus === 'number') base.last_http_status = item.httpStatus;
    return { row: base, needsDiagnosis: false, flagReason: null, reactivated: false };
  }

  if (item.outcome === 'ok' || item.outcome === 'updated') {
    const prevStatus = base.status;
    base.consecutive_errors = 0;
    base.last_ok_at = nowIso;
    base.last_http_status = typeof item.httpStatus === 'number' ? item.httpStatus : 200;

    if (item.outcome === 'updated') {
      base.last_update_at = nowIso;
    }

    if (prevStatus === 'broken' || prevStatus === 'paused' || (prevStatus === 'stale_1y' && item.outcome === 'updated')) {
      base.status = 'active';
      base.flagged_at = null;
      reactivated = true;
    } else if (base.status === 'active' && isOlderThanDays(base.last_update_at, STALE_UPDATE_DAYS, nowMs)) {
      base.status = 'stale_1y';
      if (!isWithinCooldown(base.flagged_at, nowMs)) {
        base.flagged_at = nowIso;
        needsDiagnosis = true;
        flagReason = 'stale_1y';
      }
    }

    return { row: base, needsDiagnosis, flagReason, reactivated };
  }

  // item.outcome === 'error'
  base.consecutive_errors = (base.consecutive_errors || 0) + 1;
  base.last_error_at = nowIso;
  base.last_http_status = typeof item.httpStatus === 'number' ? item.httpStatus : null;

  if (base.status !== 'paused' && base.consecutive_errors >= BROKEN_ERROR_THRESHOLD) {
    base.status = 'broken';
    if (!isWithinCooldown(base.flagged_at, nowMs)) {
      base.flagged_at = nowIso;
      needsDiagnosis = true;
      flagReason = 'broken';
    }
  }

  return { row: base, needsDiagnosis, flagReason, reactivated };
}
