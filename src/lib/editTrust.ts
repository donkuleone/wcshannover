/**
 * Vertrauens- & Stufenlogik für Änderungen über den Magic-Edit-Link (Trust first).
 *
 * Stufen:
 * - A (immer direkt live): `ticket_status` (Ausverkauft/Warteliste/Abgesagt …), `uhrzeit`, `datum`, `endDatum`
 * - B (direkt live bei vertrauenswürdigen Melder:innen): Ort, Preis, Beschreibung, Trainer …
 *   sowie `Entfernen beantragen` (Archivierung)
 * - C (immer Admin-Prüfung): alle URL-Felder, Titel, Kategorie, Veranstalter
 *
 * Reine Funktionen (ohne DB-Zugriff), damit sie in Vitest und in Pages Functions nutzbar sind.
 */
import type { EditQuickAction, EditableEventField, EventDiffEntry } from './editTokens.ts';
import { analyzePayloadUrls } from './urlRisk.ts';

export const DEFAULT_TRUST_MIN_APPROVED = 5;
export const DEFAULT_LIVE_EDITS_PER_DAY = 5;
/** Community Heroes (technisch `author_admin`) pflegen oft viele Events – höheres Tageslimit. */
export const DEFAULT_HERO_LIVE_EDITS_PER_DAY = 25;
export const AUTO_REVIEWER = 'auto:edit-link';
export const PENDING_REVIEW_SUFFIX = ' (wird geprüft)';

export const TIER_A_FIELDS: readonly EditableEventField[] = ['uhrzeit', 'ticket_status', 'datum', 'endDatum'];
export const TIER_B_FIELDS: readonly EditableEventField[] = [
  'ort',
  'preis',
  'beschreibung',
  'trainer',
  'location_details',
  'anmeldung_modus',
  'wiederholung',
  'inkl_party',
];
export const TIER_C_FIELDS: readonly EditableEventField[] = [
  'titel',
  'kategorie',
  'veranstalter',
  'website',
  'anmeldung',
  'hotel_url',
  'video_url',
];

export type TrustReason = 'blocked' | 'hero' | 'whitelist' | 'domain' | 'approved_count' | 'none';

export interface TrustDecision {
  trusted: boolean;
  blocked: boolean;
  /** Community Hero (`author_admin`): alle Felder außer verdächtigen Links gehen live. */
  hero: boolean;
  reason: TrustReason;
  approvedCount: number;
}

export const FREEMAIL_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'gmx.de',
  'gmx.net',
  'gmx.at',
  'gmx.ch',
  'web.de',
  'outlook.com',
  'outlook.de',
  'hotmail.com',
  'hotmail.de',
  'live.com',
  'live.de',
  'yahoo.com',
  'yahoo.de',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'posteo.de',
  'mailbox.org',
  't-online.de',
  'freenet.de',
  'arcor.de',
  'online.de',
  'aol.com',
  'ymail.com',
  'bluewin.ch',
  'hispeed.ch',
  'msn.com',
]);

/** Domains, die als Veranstalter-Website nie ein Vertrauenssignal sind (Social, Ticketing, Plattformen). */
export const NON_ORGANIZER_DOMAINS = new Set([
  'facebook.com',
  'm.facebook.com',
  'instagram.com',
  'linktr.ee',
  'youtube.com',
  'youtu.be',
  'eventbrite.com',
  'eventbrite.de',
  'meetup.com',
  'tickettailor.com',
  'ticketino.com',
  'eventim.de',
  'reservix.de',
  'google.com',
  'forms.gle',
  'docs.google.com',
  'wix.com',
  'wixsite.com',
  'weebly.com',
  'squarespace.com',
  'whatsapp.com',
  'chat.whatsapp.com',
  't.me',
  'tiktok.com',
  'x.com',
  'twitter.com',
  'worldsdc.com',
  'points.worldsdc.com',
  'danceplace.com',
  'swingplanit.com',
  'eventlama.com',
  'tanzspass.de',
]);

export function normalizeEmailForTrust(email: unknown): string {
  const raw = String(email ?? '').trim().toLowerCase();
  const at = raw.lastIndexOf('@');
  if (at <= 0) return raw;
  let local = raw.slice(0, at);
  const domain = raw.slice(at + 1);
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    local = local.split('+')[0].replace(/\./g, '');
    return `${local}@gmail.com`;
  }
  return `${local}@${domain}`;
}

export function emailDomain(email: unknown): string {
  const raw = String(email ?? '').trim().toLowerCase();
  const at = raw.lastIndexOf('@');
  return at > 0 ? raw.slice(at + 1) : '';
}

export function isFreemailDomain(domain: string): boolean {
  return FREEMAIL_DOMAINS.has(String(domain || '').trim().toLowerCase());
}

export function hostFromUrl(url: unknown): string {
  const raw = String(url ?? '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
    return parsed.hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Registrierbare Domain (grob): letzte zwei Labels, bei `co.uk` & Co. die letzten drei. */
export function registrableDomain(host: string): string {
  const parts = String(host || '').toLowerCase().replace(/^www\./, '').split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const secondLevel = parts[parts.length - 2];
  if (['co', 'com', 'org', 'net', 'ac', 'gov'].includes(secondLevel) && parts[parts.length - 1].length === 2) {
    return parts.slice(-3).join('.');
  }
  return parts.slice(-2).join('.');
}

/** Stimmt die (Nicht-Freemail-)Mail-Domain mit der Event-Website überein? */
export function emailDomainMatchesWebsite(email: unknown, website: unknown): boolean {
  const mailDomain = emailDomain(email);
  if (!mailDomain || isFreemailDomain(mailDomain)) return false;
  const host = hostFromUrl(website);
  if (!host) return false;
  const mailReg = registrableDomain(mailDomain);
  if (NON_ORGANIZER_DOMAINS.has(mailReg) || NON_ORGANIZER_DOMAINS.has(registrableDomain(host))) return false;
  return mailReg === registrableDomain(host);
}

/** Anzahl verschiedener Events, für die der/die Absender:in freigegebene Erst-Meldungen hat. */
export function countApprovedFirstSubmissions(
  rows: Array<{ payload: Record<string, unknown>; publishedEventId: string }>,
  email: unknown,
): number {
  const target = normalizeEmailForTrust(email);
  if (!target) return 0;
  const events = new Set<string>();
  for (const row of rows) {
    if (!row.publishedEventId) continue;
    if (row.payload?.isEdit === true) continue;
    if (normalizeEmailForTrust(row.payload?.submitterEmail) !== target) continue;
    events.add(row.publishedEventId);
  }
  return events.size;
}

export function evaluateTrust(params: {
  email: string;
  eventWebsite: string;
  approvedCount: number;
  minApproved?: number;
  listed?: 'trusted' | 'blocked' | 'admin' | null;
}): TrustDecision {
  const minApproved = params.minApproved ?? DEFAULT_TRUST_MIN_APPROVED;
  const base = { approvedCount: params.approvedCount, hero: false };
  if (!params.email) return { ...base, trusted: false, blocked: false, reason: 'none' };
  if (params.listed === 'blocked') return { ...base, trusted: false, blocked: true, reason: 'blocked' };
  if (params.listed === 'admin') return { ...base, hero: true, trusted: true, blocked: false, reason: 'hero' };
  if (params.listed === 'trusted') return { ...base, trusted: true, blocked: false, reason: 'whitelist' };
  if (emailDomainMatchesWebsite(params.email, params.eventWebsite)) {
    return { ...base, trusted: true, blocked: false, reason: 'domain' };
  }
  if (params.approvedCount >= minApproved) {
    return { ...base, trusted: true, blocked: false, reason: 'approved_count' };
  }
  return { ...base, trusted: false, blocked: false, reason: 'none' };
}

export const TRUST_REASON_LABELS: Record<TrustReason, string> = {
  blocked: 'gesperrt',
  hero: 'Community Hero',
  whitelist: 'Whitelist',
  domain: 'Mail-Domain passt zur Event-Website',
  approved_count: 'mehrfach freigegebene Meldungen',
  none: 'kein Vertrauen',
};

export function isCancelledValue(value: unknown): boolean {
  return /abgesagt|cancel+ed|f[aä]llt\s+aus/i.test(String(value ?? ''));
}

export function withPendingSuffix(value: string): string {
  const v = String(value || '').trim();
  return v.endsWith(PENDING_REVIEW_SUFFIX.trim()) ? v : `${v}${PENDING_REVIEW_SUFFIX}`;
}

export function stripPendingSuffix(value: string): string {
  return String(value || '')
    .replace(/\s*\(wird gepr(?:ü|ue)ft\)\s*$/i, '')
    .trim();
}

export function hasPendingSuffix(value: unknown): boolean {
  return /\(wird gepr(?:ü|ue)ft\)\s*$/i.test(String(value ?? ''));
}

/** Neue URL/Domain im geänderten Text (Phishing-/Spam-Schutz für Freitextfelder). */
export function introducesNewUrl(before: string, after: string): boolean {
  const urlRe = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(?:com|de|ch|at|net|org|io|dance|info|eu|me|ly|co|app|link|xyz|shop|online)\b)/i;
  return urlRe.test(after) && !urlRe.test(before);
}

export interface EditPlan {
  live: EventDiffEntry[];
  review: EventDiffEntry[];
  liveArchive: boolean;
  reviewArchive: boolean;
  cancellationPending: boolean;
  /** Mindestens ein neuer Wert hat Phishing-Verdacht → nie live, egal welche Vertrauensstufe. */
  suspicious: boolean;
}

/**
 * Teilt einen Änderungsvorschlag in sofort live gehende und prüfpflichtige Felder auf.
 */
export function planEditApplication(params: {
  diff: EventDiffEntry[];
  quickAction: EditQuickAction;
  trust: Pick<TrustDecision, 'trusted' | 'blocked'> & { hero?: boolean };
  rateLimited?: boolean;
}): EditPlan {
  const { diff, quickAction, trust } = params;
  const live: EventDiffEntry[] = [];
  const review: EventDiffEntry[] = [];
  let cancellationPending = false;
  let suspicious = false;

  const noLive = trust.blocked || Boolean(params.rateLimited);

  for (const rawEntry of diff) {
    // Phishing-Heuristik: Verdacht geht IMMER in die Prüfung (auch für künftige Autoren-Admins)
    const risk = analyzePayloadUrls({ [rawEntry.field]: rawEntry.after });
    const entry: EventDiffEntry = risk.level === 'none' ? rawEntry : { ...rawEntry, risk };
    if (risk.level === 'suspicious') {
      suspicious = true;
      review.push(entry);
      continue;
    }
    if (noLive) {
      review.push(entry);
      continue;
    }
    if (TIER_C_FIELDS.includes(entry.field) && !trust.hero) {
      review.push(entry);
      continue;
    }
    if (introducesNewUrl(entry.before, entry.after) && !trust.hero) {
      review.push(entry);
      continue;
    }
    if (TIER_A_FIELDS.includes(entry.field)) {
      if (entry.field === 'ticket_status' && isCancelledValue(entry.after) && !trust.trusted) {
        cancellationPending = true;
        live.push({ ...entry, after: withPendingSuffix(entry.after) });
      } else {
        live.push(entry);
      }
      continue;
    }
    if (TIER_B_FIELDS.includes(entry.field) && trust.trusted) {
      live.push(entry);
      continue;
    }
    if (TIER_C_FIELDS.includes(entry.field) && trust.hero) {
      live.push(entry);
      continue;
    }
    review.push(entry);
  }

  const wantsArchive = quickAction === 'delete_request';
  const liveArchive = wantsArchive && trust.trusted && !noLive;
  const reviewArchive = wantsArchive && !liveArchive;

  return { live, review, liveArchive, reviewArchive, cancellationPending, suspicious };
}

export interface AuthorTrustRow {
  email: string;
  eventCount: number;
  lastEventTitle: string;
  lastApprovedAt: string;
  explicit: 'trusted' | 'blocked' | 'admin' | null;
  trusted: boolean;
  blocked: boolean;
  /** Community Hero (`author_admin`). */
  hero: boolean;
  reason: TrustReason;
}

/**
 * Autoren-Übersicht für den Admin: bekannte Melder-E-Mails (aus freigegebenen Erst-Meldungen)
 * inkl. effektivem Vertrauensstatus und ggf. expliziter Admin-Entscheidung.
 * `submissions` muss nach `reviewedAt` absteigend sortiert sein (neueste zuerst).
 */
export function buildAuthorTrustList(params: {
  submissions: Array<{ payload: Record<string, unknown>; publishedEventId: string; reviewedAt?: string }>;
  events: Array<{ id: string; titel?: string; website?: string }>;
  senders: Array<{ type: 'domain' | 'email'; value: string; level: 'trusted' | 'blocked' | 'admin' }>;
  minApproved?: number;
}): AuthorTrustRow[] {
  const eventById = new Map(params.events.map((e) => [e.id, e]));
  const groups = new Map<
    string,
    { email: string; eventIds: Set<string>; lastEventTitle: string; lastApprovedAt: string }
  >();

  for (const sub of params.submissions) {
    if (!sub.publishedEventId || sub.payload?.isEdit === true) continue;
    const raw = String(sub.payload?.submitterEmail ?? '').trim();
    const key = normalizeEmailForTrust(raw);
    if (!key || !key.includes('@')) continue;
    let group = groups.get(key);
    if (!group) {
      group = {
        email: key,
        eventIds: new Set<string>(),
        lastEventTitle: String(eventById.get(sub.publishedEventId)?.titel || sub.payload?.titel || ''),
        lastApprovedAt: String(sub.reviewedAt || ''),
      };
      groups.set(key, group);
    }
    group.eventIds.add(sub.publishedEventId);
  }

  const findListed = (email: string): 'trusted' | 'blocked' | 'admin' | null => {
    const domain = registrableDomain(emailDomain(email));
    const matches = params.senders.filter(
      (s) => (s.type === 'email' && s.value === email) || (s.type === 'domain' && s.value === domain),
    );
    if (matches.some((m) => m.level === 'blocked')) return 'blocked';
    if (matches.some((m) => m.level === 'admin')) return 'admin';
    if (matches.some((m) => m.level === 'trusted')) return 'trusted';
    return null;
  };

  const rows: AuthorTrustRow[] = [];
  for (const group of groups.values()) {
    const websites = [...group.eventIds].map((id) => String(eventById.get(id)?.website || ''));
    const matchingSite = websites.find((site) => emailDomainMatchesWebsite(group.email, site)) ?? websites[0] ?? '';
    const decision = evaluateTrust({
      email: group.email,
      eventWebsite: matchingSite,
      approvedCount: group.eventIds.size,
      minApproved: params.minApproved,
      listed: findListed(group.email),
    });
    const explicitEmail = params.senders.find((s) => s.type === 'email' && s.value === group.email);
    rows.push({
      email: group.email,
      eventCount: group.eventIds.size,
      lastEventTitle: group.lastEventTitle,
      lastApprovedAt: group.lastApprovedAt,
      explicit: explicitEmail ? explicitEmail.level : null,
      trusted: decision.trusted,
      blocked: decision.blocked,
      hero: decision.hero,
      reason: decision.reason,
    });
  }
  return rows.sort(
    (a, b) => b.lastApprovedAt.localeCompare(a.lastApprovedAt) || a.email.localeCompare(b.email),
  );
}

export interface SuggestedDomain {
  domain: string;
  veranstalter: string[];
  eventCount: number;
}

/** Leitet Vorschläge für die Domain-Whitelist aus Veranstalter-Websites ab. */
export function suggestTrustedDomains(
  rows: Array<{ veranstalter?: unknown; website?: unknown }>,
  existing: Iterable<string> = [],
): SuggestedDomain[] {
  const skip = new Set([...existing].map((d) => String(d).toLowerCase()));
  const byDomain = new Map<string, { names: Set<string>; count: number }>();
  for (const row of rows) {
    const domain = registrableDomain(hostFromUrl(row.website));
    if (!domain || isFreemailDomain(domain) || NON_ORGANIZER_DOMAINS.has(domain) || skip.has(domain)) continue;
    const entry = byDomain.get(domain) ?? { names: new Set<string>(), count: 0 };
    const name = String(row.veranstalter ?? '').trim();
    if (name) entry.names.add(name);
    entry.count += 1;
    byDomain.set(domain, entry);
  }
  return [...byDomain.entries()]
    .map(([domain, v]) => ({ domain, veranstalter: [...v.names].slice(0, 3), eventCount: v.count }))
    .sort((a, b) => b.eventCount - a.eventCount || a.domain.localeCompare(b.domain));
}
