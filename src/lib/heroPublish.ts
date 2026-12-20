/**
 * Phase 3 der Community-Hero-Rolle: neue Events direkt live (nach Mail-Bestätigung).
 * Reine Funktionen (Duplikat-Erkennung, Zulässigkeitsprüfung, Bestätigungs-Link).
 * Siehe docs/autoren-admin.md (Phase 3) und docs/community-heroes.md.
 */
import { getLocalizedRoute, type Locale } from './i18n.ts';

export const HERO_PUBLISH_REVIEWER = 'auto:hero-publish';
export const DEFAULT_HERO_NEW_EVENTS_PER_DAY = 10;
export const VERIFY_TOKEN_TTL_HOURS = 48;

export const ENSURE_EMAIL_VERIFICATIONS_TABLE_SQL = `CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash TEXT PRIMARY KEY,
  submission_id TEXT NOT NULL,
  email_normalized TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  verified_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);`;

const STOPWORDS = new Set([
  'der', 'die', 'das', 'und', 'im', 'in', 'am', 'an', 'mit', 'the', 'and', 'at', 'of', 'a', 'wcs', 'west', 'coast', 'swing', 'social', 'party',
]);

export function normalizeCompareText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function words(value: unknown, dropStopwords: boolean): Set<string> {
  const list = normalizeCompareText(value).split(' ').filter(Boolean);
  return new Set(dropStopwords ? list.filter((w) => !STOPWORDS.has(w) && w.length > 1) : list);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter += 1;
  return inter / (a.size + b.size - inter);
}

export interface DuplicateCandidate {
  datum: string;
  titel: string;
  ort?: string;
}

/** Gleiches Datum und (gleicher/ähnlicher Titel oder gleicher Ort bei halbwegs ähnlichem Titel). */
export function isLikelyDuplicate(a: DuplicateCandidate, b: DuplicateCandidate): boolean {
  if (!a.datum || a.datum !== b.datum) return false;
  const titleA = normalizeCompareText(a.titel);
  const titleB = normalizeCompareText(b.titel);
  if (titleA && titleA === titleB) return true;
  const similarity = jaccard(words(a.titel, true), words(b.titel, true));
  if (similarity >= 0.7) return true;
  const placeA = normalizeCompareText(a.ort);
  const placeB = normalizeCompareText(b.ort);
  return Boolean(placeA && placeA === placeB && similarity >= 0.34);
}

export function findLikelyDuplicate<T extends DuplicateCandidate>(candidate: DuplicateCandidate, existing: T[]): T | null {
  return existing.find((e) => isLikelyDuplicate(candidate, e)) ?? null;
}

export type AutoPublishDecision =
  | { ok: true }
  | { ok: false; reason: 'not_hero' | 'blocked' | 'suspicious' | 'duplicate' | 'limit' };

export function evaluateAutoPublish(params: {
  isHero: boolean;
  isBlocked: boolean;
  suspicious: boolean;
  duplicate: boolean;
  publishedLast24h: number;
  limit?: number;
}): AutoPublishDecision {
  if (params.isBlocked) return { ok: false, reason: 'blocked' };
  if (!params.isHero) return { ok: false, reason: 'not_hero' };
  if (params.suspicious) return { ok: false, reason: 'suspicious' };
  if (params.duplicate) return { ok: false, reason: 'duplicate' };
  if (params.publishedLast24h >= (params.limit ?? DEFAULT_HERO_NEW_EVENTS_PER_DAY)) return { ok: false, reason: 'limit' };
  return { ok: true };
}

/** Bestätigungs-Link (Hash-Fragment, Seite der passenden Sprache/Brand). */
export function buildVerifySubmissionUrl(
  baseUrl: string,
  brand: 'hannover' | 'sugarpush',
  locale: Locale,
  rawToken: string,
): string {
  const path = getLocalizedRoute('melden', locale, brand);
  return `${String(baseUrl).replace(/\/+$/g, '')}${path}#verify=${encodeURIComponent(rawToken)}`;
}
