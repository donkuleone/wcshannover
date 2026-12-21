/**
 * Gemeinsame Typen, Konstanten, Token-/Hash-Helfer und Mail-Templates für
 * Änderungs- & Löschanträge im Pro- & Trainer-Radar (`pro_edit_requests`).
 */

export type ProEditCategory = 'division' | 'bio' | 'homeBase' | 'source' | 'other' | 'remove';
export type ProEditStatus = 'awaiting_confirmation' | 'pending' | 'done' | 'rejected';

export const ALLOWED_PRO_EDIT_CATEGORIES = new Set<ProEditCategory>([
  'division',
  'bio',
  'homeBase',
  'source',
  'other',
  'remove',
]);

export const PRO_EDIT_CATEGORY_LABELS_DE: Record<ProEditCategory, string> = {
  division: 'WSDC-Division',
  bio: 'Bio / Tagline / Fokus',
  homeBase: 'Heimatbasis / Tanzschule',
  source: 'Quelle / Link',
  other: 'Sonstiges',
  remove: 'Löschantrag',
};

export const PRO_EDIT_CATEGORY_LABELS_EN: Record<ProEditCategory, string> = {
  division: 'WSDC Division',
  bio: 'Bio / tagline / focus',
  homeBase: 'Home base / studio',
  source: 'Source / link',
  other: 'Other',
  remove: 'Removal request',
};

export const DEFAULT_PRO_EDIT_IP_DAILY_LIMIT = 5;
export const DEFAULT_PRO_EDIT_GLOBAL_DAILY_LIMIT = 25;
export const DEFAULT_PRO_REMOVAL_EMAIL_DAILY_LIMIT = 3;
export const DEFAULT_PRO_REMOVAL_TOKEN_TTL_HOURS = 48;

export interface ProEditRateLimitConfig {
  ipDailyLimit: number;
  globalDailyLimit: number;
  emailDailyLimit: number;
  tokenTtlHours: number;
}

export interface ProEditRequestRecord {
  id: string;
  proSlug: string;
  proName: string;
  category: ProEditCategory;
  message: string;
  sourceUrl: string;
  email: string;
  locale: 'de' | 'en';
  status: ProEditStatus;
  tokenExpiresAt: string | null;
  confirmedAt: string | null;
  reviewedAt: string | null;
  reviewedBy: string;
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export function isValidProEditCategory(raw: string): raw is ProEditCategory {
  return ALLOWED_PRO_EDIT_CATEGORIES.has(raw as ProEditCategory);
}

export function normalizeProEditEmail(email: string): string {
  return String(email || '').trim().toLowerCase();
}

export function parsePositiveLimit(raw: string | undefined, fallback: number): number {
  const n = Number(String(raw ?? '').trim());
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.floor(n);
}

export function getProEditRateLimitConfig(env: {
  PRO_EDIT_IP_DAILY_LIMIT?: string;
  PRO_EDIT_GLOBAL_DAILY_LIMIT?: string;
  PRO_REMOVAL_EMAIL_DAILY_LIMIT?: string;
  PRO_REMOVAL_TOKEN_TTL_HOURS?: string;
}): ProEditRateLimitConfig {
  return {
    ipDailyLimit: parsePositiveLimit(env.PRO_EDIT_IP_DAILY_LIMIT, DEFAULT_PRO_EDIT_IP_DAILY_LIMIT),
    globalDailyLimit: parsePositiveLimit(
      env.PRO_EDIT_GLOBAL_DAILY_LIMIT,
      DEFAULT_PRO_EDIT_GLOBAL_DAILY_LIMIT,
    ),
    emailDailyLimit: parsePositiveLimit(
      env.PRO_REMOVAL_EMAIL_DAILY_LIMIT,
      DEFAULT_PRO_REMOVAL_EMAIL_DAILY_LIMIT,
    ),
    tokenTtlHours: parsePositiveLimit(
      env.PRO_REMOVAL_TOKEN_TTL_HOURS,
      DEFAULT_PRO_REMOVAL_TOKEN_TTL_HOURS,
    ),
  };
}

export function buildProEditRequestId(): string {
  const rand = new Uint8Array(6);
  crypto.getRandomValues(rand);
  const hex = Array.from(rand, (b) => b.toString(16).padStart(2, '0')).join('');
  return `pro-${Date.now().toString(36)}-${hex}`;
}

export function generateProConfirmToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hashProConfirmToken(token: string): Promise<string> {
  return sha256Hex(`wcs-pro-removal-token:${String(token || '').trim()}`);
}

export function escapeMailHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildProRemovalConfirmUrl(
  proSlug: string,
  token: string,
  locale: 'de' | 'en',
  origin = 'https://sugarpush.dance',
): string {
  const base = origin.replace(/\/+$/, '');
  const prefix = locale === 'de' ? '/de/pros' : '/pros';
  return `${base}${prefix}/${encodeURIComponent(proSlug)}/#confirm-removal=${encodeURIComponent(token)}`;
}

export function buildProRemovalConfirmEmail(opts: {
  proName: string;
  confirmUrl: string;
  locale: 'de' | 'en';
  ttlHours: number;
}): { subject: string; text: string; html: string } {
  const isEn = opts.locale === 'en';
  if (isEn) {
    const subject = `Please confirm your removal request for ${opts.proName}`;
    const text = [
      `Hi,`,
      ``,
      `We received a request to remove "${opts.proName}" from the Sugar Push Pro & Teacher Radar.`,
      ``,
      `To confirm that this request was intentionally sent from your email address, please open this link within ${opts.ttlHours} hours:`,
      opts.confirmUrl,
      ``,
      `Once confirmed, we will review your request manually (nothing is deleted automatically).`,
      `Tip: If you are not using an email address from your official website or dance studio, feel free to reply later with a link to your Instagram or web profile so we can verify your request easily.`,
      ``,
      `If you did not request this, you can safely ignore this email.`,
    ].join('\n');
    const html = `
      <div style="font-family:Inter,system-ui,sans-serif;line-height:1.55;color:#161E31;">
        <h2 style="margin:0 0 12px;">Confirm removal request</h2>
        <p style="margin:0 0 12px;">We received a request to remove <strong>${escapeMailHtml(opts.proName)}</strong> from the Sugar Push Pro &amp; Teacher Radar.</p>
        <p style="margin:0 0 16px;">Please confirm within <strong>${opts.ttlHours} hours</strong> that this request came from you:</p>
        <p style="margin:0 0 20px;">
          <a href="${escapeMailHtml(opts.confirmUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#e11d48;color:#ffffff;font-weight:700;text-decoration:none;">Confirm removal request</a>
        </p>
        <p style="font-size:13px;color:#4c5c79;margin:0 0 10px;">Once confirmed, we will review your request manually. Nothing is deleted automatically.</p>
        <p style="font-size:13px;color:#4c5c79;margin:0 0 10px;">If the button doesn't work, copy this link into your browser:<br /><a href="${escapeMailHtml(opts.confirmUrl)}">${escapeMailHtml(opts.confirmUrl)}</a></p>
        <p style="font-size:12px;color:#64748b;margin:16px 0 0;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `;
    return { subject, text, html };
  }

  const subject = `Bitte bestätige deinen Löschantrag für ${opts.proName}`;
  const text = [
    `Hallo,`,
    ``,
    `für "${opts.proName}" ist ein Antrag auf Entfernung aus dem Pro- & Trainer-Radar auf sugarpush.dance eingegangen.`,
    ``,
    `Bitte bestätige innerhalb von ${opts.ttlHours} Stunden, dass dieser Antrag wirklich von dir stammt:`,
    opts.confirmUrl,
    ``,
    `Erst nach deiner Bestätigung landet der Antrag zur manuellen Prüfung bei uns (es wird nichts automatisch gelöscht).`,
    `Tipp: Falls du keine E-Mail deiner Website oder Tanzschule nutzt, halte für Rückfragen ggf. kurz einen Link zu deinem Instagram- oder Web-Profil bereit.`,
    ``,
    `Falls du diese Anfrage nicht gestellt hast, kannst du diese E-Mail einfach ignorieren.`,
  ].join('\n');
  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;line-height:1.55;color:#161E31;">
      <h2 style="margin:0 0 12px;">Löschantrag bestätigen</h2>
      <p style="margin:0 0 12px;">Für <strong>${escapeMailHtml(opts.proName)}</strong> ist ein Antrag auf Entfernung aus dem Pro- &amp; Trainer-Radar eingegangen.</p>
      <p style="margin:0 0 16px;">Bitte bestätige innerhalb von <strong>${opts.ttlHours} Stunden</strong>, dass dieser Antrag wirklich von dir stammt:</p>
      <p style="margin:0 0 20px;">
        <a href="${escapeMailHtml(opts.confirmUrl)}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#e11d48;color:#ffffff;font-weight:700;text-decoration:none;">Löschantrag bestätigen</a>
      </p>
      <p style="font-size:13px;color:#4c5c79;margin:0 0 10px;">Erst nach deiner Bestätigung erhalten wir den Antrag zur manuellen Prüfung. Es wird nichts automatisch gelöscht.</p>
      <p style="font-size:13px;color:#4c5c79;margin:0 0 10px;">Falls der Button nicht funktioniert, kopiere diesen Link in deinen Browser:<br /><a href="${escapeMailHtml(opts.confirmUrl)}">${escapeMailHtml(opts.confirmUrl)}</a></p>
      <p style="font-size:12px;color:#64748b;margin:16px 0 0;">Falls du diesen Antrag nicht gestellt hast, kannst du diese E-Mail einfach ignorieren.</p>
    </div>
  `;
  return { subject, text, html };
}

export function buildProEditAdminEmail(opts: {
  id: string;
  proSlug: string;
  proName: string;
  category: ProEditCategory;
  message: string;
  sourceUrl?: string;
  email?: string;
  confirmedAt?: string | null;
}): { subject: string; text: string; html: string } {
  const isRemoval = opts.category === 'remove';
  const categoryLabel = PRO_EDIT_CATEGORY_LABELS_DE[opts.category] || 'Sonstiges';
  const profileUrl = `https://sugarpush.dance/de/pros/${encodeURIComponent(opts.proSlug)}/`;
  const adminUrl = `https://sugarpush.dance/admin/?tab=pros`;
  const subject = isRemoval
    ? `[Pro-Radar] LÖSCHANTRAG (bestätigt): ${opts.proName}`
    : `[Pro-Radar] Korrekturvorschlag: ${opts.proName} (${categoryLabel})`;

  const lines = [
    isRemoval
      ? 'Bestätigter Löschantrag im Pro- & Trainer-Radar (Double-Opt-In abgeschlossen)'
      : 'Neuer Korrekturvorschlag im Pro- & Trainer-Radar',
    '',
    `ID: ${opts.id}`,
    `Pro: ${opts.proName} (${opts.proSlug})`,
    `Profil: ${profileUrl}`,
    `Kategorie: ${categoryLabel}`,
    opts.confirmedAt ? `Bestätigt am: ${opts.confirmedAt}` : null,
    opts.sourceUrl ? `Quelle / Verifizierung: ${opts.sourceUrl}` : null,
    opts.email ? `Rückmelde-E-Mail: ${opts.email}` : null,
    '',
    isRemoval ? 'Begründung / Kommentar:' : 'Nachricht:',
    opts.message,
    '',
    `Admin-Übersicht: ${adminUrl}`,
    `Pflege-Datei: public/data/pro-profiles.json`,
  ].filter((l) => l !== null);

  const html = `
    <div style="font-family:Inter,system-ui,sans-serif;line-height:1.5;color:#161E31;">
      <h2 style="margin:0 0 12px;${isRemoval ? 'color:#be123c;' : ''}">${
        isRemoval ? 'Pro-Radar: Bestätigter Löschantrag' : 'Pro-Radar: Korrekturvorschlag'
      }</h2>
      <p style="margin:0 0 6px;"><strong>Pro:</strong> ${escapeMailHtml(opts.proName)} (<code>${escapeMailHtml(opts.proSlug)}</code>)</p>
      <p style="margin:0 0 6px;"><strong>Profil:</strong> <a href="${escapeMailHtml(profileUrl)}">${escapeMailHtml(profileUrl)}</a></p>
      <p style="margin:0 0 6px;"><strong>Kategorie:</strong> ${escapeMailHtml(categoryLabel)}</p>
      ${opts.confirmedAt ? `<p style="margin:0 0 6px;"><strong>Double-Opt-In bestätigt:</strong> ${escapeMailHtml(opts.confirmedAt)}</p>` : ''}
      ${opts.sourceUrl ? `<p style="margin:0 0 6px;"><strong>Quelle / Verifizierung:</strong> <a href="${escapeMailHtml(opts.sourceUrl)}">${escapeMailHtml(opts.sourceUrl)}</a></p>` : ''}
      ${opts.email ? `<p style="margin:0 0 6px;"><strong>Rückmeldung an:</strong> ${escapeMailHtml(opts.email)}</p>` : ''}
      <hr style="border:none;border-top:1px solid #d8e1f0;margin:16px 0;" />
      <p style="white-space:pre-line;margin:0 0 16px;">${escapeMailHtml(opts.message)}</p>
      <p style="margin:0 0 8px;"><a href="${escapeMailHtml(adminUrl)}" style="font-weight:700;color:#db2777;">Im Admin-Dashboard öffnen →</a></p>
      <p style="font-size:12px;color:#4c5c79;margin:0;">Pflege-Datei: <code>public/data/pro-profiles.json</code> · ID: <code>${escapeMailHtml(opts.id)}</code></p>
    </div>
  `;

  return { subject, text: lines.join('\n'), html };
}
