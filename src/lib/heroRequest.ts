/**
 * Community-Hero-Anfragen (technisch `author_admin`): Validierung & Berechtigungsprüfung (reine Funktionen).
 * Vision & Leitplanken: docs/community-heroes.md · Umsetzung: docs/autoren-admin.md
 */
import { analyzeUrl } from './urlRisk.ts';

export const HERO_REQUEST_COOLDOWN_DAYS = 30;

export const ENSURE_HERO_REQUESTS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS author_admin_requests (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  name TEXT NOT NULL,
  organisation TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL DEFAULT '',
  locale TEXT NOT NULL DEFAULT 'de',
  source_brand TEXT NOT NULL DEFAULT 'hannover',
  source_event_id TEXT NOT NULL DEFAULT '',
  url_risk TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  decided_at TEXT,
  decided_by TEXT NOT NULL DEFAULT '',
  decision_note TEXT NOT NULL DEFAULT ''
);`;

export interface HeroRequestInput {
  name: string;
  organisation: string;
  website: string;
  message: string;
}

function clean(value: unknown, max: number): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .trim()
    .slice(0, max);
}

/** Validiert das Antragsformular (datensparsam: Name Pflicht, Rest optional, Einwilligung Pflicht). */
export function validateHeroRequest(
  raw: Record<string, unknown>,
): { ok: true; data: HeroRequestInput } | { ok: false; error: string } {
  const name = clean(raw.name, 80);
  if (name.length < 2) return { ok: false, error: 'Bitte gib deinen Namen an (mindestens 2 Zeichen).' };
  if (raw.consent !== true) {
    return { ok: false, error: 'Bitte bestätige den Hinweis zur Speicherung deiner Angaben.' };
  }
  const website = clean(raw.website, 200);
  return {
    ok: true,
    data: {
      name,
      organisation: clean(raw.organisation, 100),
      website,
      message: clean(raw.message, 600),
    },
  };
}

export type HeroEligibility =
  | { ok: true }
  | { ok: false; reason: 'not_eligible' | 'already_hero' | 'blocked' | 'pending' | 'cooldown'; retryAfterDays?: number };

/** Darf diese Person (E-Mail aus dem Token) jetzt einen Hero-Antrag stellen? */
export function evaluateHeroEligibility(params: {
  hasApprovedSubmission: boolean;
  isHero: boolean;
  isBlocked: boolean;
  hasPending: boolean;
  lastRejectedAt?: string | null;
  now?: Date;
}): HeroEligibility {
  if (params.isHero) return { ok: false, reason: 'already_hero' };
  if (params.isBlocked) return { ok: false, reason: 'blocked' };
  if (!params.hasApprovedSubmission) return { ok: false, reason: 'not_eligible' };
  if (params.hasPending) return { ok: false, reason: 'pending' };
  if (params.lastRejectedAt) {
    const rejectedMs = Date.parse(params.lastRejectedAt);
    if (Number.isFinite(rejectedMs)) {
      const now = (params.now ?? new Date()).getTime();
      const waitMs = HERO_REQUEST_COOLDOWN_DAYS * 86_400_000 - (now - rejectedMs);
      if (waitMs > 0) return { ok: false, reason: 'cooldown', retryAfterDays: Math.ceil(waitMs / 86_400_000) };
    }
  }
  return { ok: true };
}

/** Phishing-Heuristik für die im Antrag angegebene Website (Anzeige im Admin-UI). */
export function analyzeHeroWebsite(website: string) {
  const value = String(website || '').trim();
  if (!value) return null;
  const risk = analyzeUrl(value);
  if (risk.level === 'none') return null;
  return { level: risk.level, findings: [{ field: 'website', url: value, host: '', level: risk.level, reasons: risk.reasons }] };
}
