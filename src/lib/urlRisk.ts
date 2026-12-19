/**
 * Offline-Heuristik gegen Phishing-/Spam-Links in Event-Meldungen und Änderungen.
 * Bewusst ohne externe API (keine API-Keys, kein Tracking): reine Mustererkennung.
 *
 * Stufen:
 * - `suspicious`: Phishing-Verdacht → geht **immer** in die Admin-Prüfung (auch bei Autoren-Admins) und wird markiert
 * - `notice`:     Hinweis (z. B. unverschlüsselt, ungewöhnliche Endung) → nur Markierung, keine Sperre
 * - `none`:       unauffällig
 */

export type UrlRiskLevel = 'none' | 'notice' | 'suspicious';

export interface UrlRisk {
  level: UrlRiskLevel;
  score: number;
  reasons: string[];
}

export interface UrlFinding {
  field: string;
  url: string;
  host: string;
  level: UrlRiskLevel;
  reasons: string[];
}

export interface FieldsRisk {
  level: UrlRiskLevel;
  findings: UrlFinding[];
}

export const SUSPICIOUS_SCORE = 3;

export const URL_SHORTENER_HOSTS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'buff.ly',
  'cutt.ly',
  'rb.gy',
  'shorturl.at',
  'tiny.cc',
  'rebrand.ly',
  'lnkd.in',
  'bl.ink',
  'short.io',
  'v.gd',
  's.id',
  'qr.net',
  'qrco.de',
  'adf.ly',
]);

/** Marken, die gern imitiert werden → echte Domains. Enthält der Host das Wort, gehört aber nicht zur echten Domain: Verdacht. */
const BRAND_DOMAINS: Record<string, string[]> = {
  paypal: ['paypal.com', 'paypal.me'],
  apple: ['apple.com', 'icloud.com'],
  google: ['google.com', 'google.de', 'goo.gl', 'forms.gle', 'withgoogle.com', 'googleusercontent.com'],
  microsoft: ['microsoft.com', 'live.com', 'office.com', 'outlook.com'],
  amazon: ['amazon.com', 'amazon.de'],
  facebook: ['facebook.com', 'fb.com', 'fb.me'],
  instagram: ['instagram.com'],
  whatsapp: ['whatsapp.com', 'wa.me'],
  telegram: ['telegram.org', 't.me'],
  sparkasse: ['sparkasse.de'],
  volksbank: ['volksbank.de'],
  commerzbank: ['commerzbank.de'],
  postbank: ['postbank.de'],
  deutsche_bank: ['deutsche-bank.de'],
  dkb: ['dkb.de'],
  ing: ['ing.de'],
  dhl: ['dhl.de', 'dhl.com'],
  netflix: ['netflix.com'],
  spotify: ['spotify.com'],
  ebay: ['ebay.de', 'ebay.com'],
  binance: ['binance.com'],
  coinbase: ['coinbase.com'],
};

const PHISHING_WORDS = /(login|log-in|signin|sign-in|verify|verification|secure|security|account|update|confirm|wallet|password|passwort|recover|suspend|gewinn|prize|claim)/i;

const RISKY_TLDS = new Set([
  'zip',
  'mov',
  'top',
  'xyz',
  'click',
  'link',
  'tk',
  'ml',
  'ga',
  'cf',
  'gq',
  'work',
  'loan',
  'review',
  'rest',
  'monster',
  'cyou',
  'icu',
  'cam',
  'country',
  'kim',
  'support',
  'buzz',
  'bid',
  'win',
  'men',
  'stream',
  'download',
  'racing',
  'party',
  'gdn',
]);

const TWO_PART_TLDS = new Set(['co.uk', 'org.uk', 'ac.uk', 'com.au', 'co.nz', 'com.br', 'co.jp', 'co.za']);

function registrable(host: string): string {
  const parts = host.split('.').filter(Boolean);
  if (parts.length <= 2) return parts.join('.');
  const lastTwo = parts.slice(-2).join('.');
  return TWO_PART_TLDS.has(lastTwo) ? parts.slice(-3).join('.') : lastTwo;
}

function isIpHost(host: string): boolean {
  return /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) || host.startsWith('[') || /^0x[0-9a-f]+$/i.test(host);
}

function parseLoose(raw: string): { url: URL; hadScheme: boolean } | null {
  const text = String(raw || '').trim();
  if (!text) return null;
  const hadScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) && !/^[a-z0-9.-]+:\d+(?:\/|$)/i.test(text);
  try {
    return { url: new URL(hadScheme ? text : `https://${text}`), hadScheme };
  } catch {
    return null;
  }
}

/** Bewertet eine einzelne URL (mit oder ohne Schema). */
export function analyzeUrl(raw: string): UrlRisk {
  const parsed = parseLoose(raw);
  if (!parsed) return { level: 'none', score: 0, reasons: [] };
  const { url, hadScheme } = parsed;
  const reasons: string[] = [];
  let score = 0;
  const add = (points: number, reason: string) => {
    score += points;
    reasons.push(reason);
  };

  const scheme = url.protocol.replace(':', '').toLowerCase();
  if (!['http', 'https'].includes(scheme)) {
    add(5, `Ungewöhnliches Schema „${scheme}:“`);
  } else if (hadScheme && scheme === 'http') {
    add(1, 'Unverschlüsselt (http)');
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, '');
  if (!host) return { level: score >= SUSPICIOUS_SCORE ? 'suspicious' : score > 0 ? 'notice' : 'none', score, reasons };

  if (url.username || url.password) add(3, 'Zugangsdaten/„@“ in der Adresse (Verschleierung)');
  if (isIpHost(host)) add(3, 'IP-Adresse statt Domain');
  if (host.split('.').some((label) => label.startsWith('xn--'))) add(3, 'Internationalisierte Domain (Punycode, Verwechslungsgefahr)');
  if (URL_SHORTENER_HOSTS.has(host)) add(3, 'Link-Verkürzer (Ziel verborgen)');
  if (url.port && !['80', '443'].includes(url.port)) add(1, `Ungewöhnlicher Port ${url.port}`);

  const reg = registrable(host);
  const tld = host.split('.').pop() || '';
  if (RISKY_TLDS.has(tld)) add(1, `Häufig missbrauchte Endung „.${tld}“`);

  const labels = host.split('.');
  if (labels.length > 4) add(1, 'Sehr viele Subdomains');
  if ((host.match(/-/g) || []).length >= 3) add(1, 'Viele Bindestriche im Domainnamen');
  if (host.length > 45) add(1, 'Sehr langer Domainname');

  const hostNoTld = host.slice(0, Math.max(0, host.length - tld.length - 1));
  for (const [brand, realDomains] of Object.entries(BRAND_DOMAINS)) {
    const needle = brand.replace(/_/g, '');
    const haystack = hostNoTld.replace(/[-.]/g, '');
    if (haystack.includes(needle) && !realDomains.some((d) => host === d || host.endsWith(`.${d}`))) {
      add(3, `Imitiert möglicherweise „${brand.replace(/_/g, ' ')}“`);
      break;
    }
  }

  if (PHISHING_WORDS.test(hostNoTld) && !reasons.some((r) => r.startsWith('Imitiert'))) {
    add(2, 'Typische Phishing-Begriffe im Domainnamen (z. B. login, verify, secure)');
  }
  if (/(redirect|url|link|goto|continue|next)=https?%3a|[?&](?:redirect|url|u|goto|target|continue|next)=https?:\/\//i.test(url.search)) {
    add(3, 'Weiterleitungs-Parameter auf fremde Adresse');
  }

  void reg;
  const level: UrlRiskLevel = score >= SUSPICIOUS_SCORE ? 'suspicious' : score > 0 ? 'notice' : 'none';
  return { level, score, reasons };
}

const BARE_DOMAIN_TLDS =
  'com|de|ch|at|net|org|io|dance|info|eu|me|ly|co|app|link|xyz|shop|online|top|click|zip|mov|tk|ml|ga|cf|gq|work|site|live|club|fr|nl|be|uk|es|it|pl|dk|se|no|cz';

/** Findet URLs und „nackte“ Domains (www.…, bit.ly/…) in Freitext. */
export function extractUrls(text: string): string[] {
  const source = String(text || '');
  if (!source) return [];
  const re = new RegExp(
    `(?:https?:\\/\\/[^\\s<>"')\\]]+|(?:javascript|data):[^\\s<>"')\\]]+|www\\.[^\\s<>"')\\]]+|\\b[a-z0-9][a-z0-9-]*(?:\\.[a-z0-9-]+)*\\.(?:${BARE_DOMAIN_TLDS})\\b(?:\\/[^\\s<>"')\\]]*)?)`,
    'gi',
  );
  const found = new Set<string>();
  for (const match of source.matchAll(re)) {
    found.add(match[0].replace(/[.,;:!?]+$/, ''));
  }
  return [...found];
}

function worst(a: UrlRiskLevel, b: UrlRiskLevel): UrlRiskLevel {
  const rank: Record<UrlRiskLevel, number> = { none: 0, notice: 1, suspicious: 2 };
  return rank[a] >= rank[b] ? a : b;
}

/**
 * Analysiert mehrere Felder: `urlFields` enthalten eine URL, `textFields` Freitext mit evtl. Links.
 */
export function analyzeFields(
  values: Record<string, unknown>,
  urlFields: readonly string[],
  textFields: readonly string[],
): FieldsRisk {
  const findings: UrlFinding[] = [];
  let level: UrlRiskLevel = 'none';

  const push = (field: string, url: string) => {
    const risk = analyzeUrl(url);
    if (risk.level === 'none') return;
    const parsed = parseLoose(url);
    findings.push({ field, url, host: parsed?.url.hostname.toLowerCase() || '', level: risk.level, reasons: risk.reasons });
    level = worst(level, risk.level);
  };

  for (const field of urlFields) {
    const value = String(values[field] ?? '').trim();
    if (!value) continue;
    // Mehrere URLs (z. B. `|`-getrennt) einzeln prüfen
    for (const part of value.split(/[|\s]+/).filter(Boolean)) push(field, part);
  }
  for (const field of textFields) {
    const value = String(values[field] ?? '');
    if (!value) continue;
    for (const url of extractUrls(value)) push(field, url);
  }
  return { level, findings };
}

export const URL_RISK_URL_FIELDS = [
  'website',
  'anmeldung',
  'quelle',
  'hotel_url',
  'video_url',
  'mapsUrl',
  'mitgliedschaft_quelle',
] as const;

export const URL_RISK_TEXT_FIELDS = [
  'beschreibung',
  'highlight',
  'trainer',
  'location_details',
  'preis',
  'ort',
  'ticket_status',
  'mitgliedschaft',
  'titel',
] as const;

/** Komfortfunktion für komplette Meldungs-/Event-Payloads. */
export function analyzePayloadUrls(payload: Record<string, unknown>): FieldsRisk {
  return analyzeFields(payload, URL_RISK_URL_FIELDS, URL_RISK_TEXT_FIELDS);
}

export function formatRiskSummary(risk: FieldsRisk): string[] {
  return risk.findings.map(
    (f) => `${f.level === 'suspicious' ? '⚠ VERDACHT' : 'Hinweis'} (${f.field}): ${f.url} – ${f.reasons.join('; ')}`,
  );
}
