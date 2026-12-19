/**
 * Hilfsfunktionen zum Auslesen strukturierter Event-Daten aus einer URL
 * für den Admin-Workflow (`/api/admin/extract-url` + `antigravity://`-Fallback).
 */

export interface ExtractedEventDraft {
  titel: string;
  datum: string;
  endDatum: string;
  uhrzeit: string;
  kategorie: 'party' | 'kurs' | 'workshop' | 'festival' | 'sonstiges';
  region: string;
  regionLabel: string;
  ort: string;
  veranstalter: string;
  preis: string;
  trainer: string;
  website: string;
  anmeldung: string;
  quelle: string;
  beschreibung: string;
  inklParty: '' | 'offen' | 'teilnehmer';
  anmeldungModus: string;
  wiederholung: string;
}

const ALLOWED_CATEGORIES = new Set(['party', 'kurs', 'workshop', 'festival', 'sonstiges']);

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^0\./,
  /^169\.254\./,
  /^\[?::1\]?$/,
  /\.local$/i,
  /\.internal$/i,
];

export function isSafePublicHttpUrl(rawUrl: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return false;
  }
  const host = parsed.hostname;
  if (!host || !host.includes('.')) return false;
  if (PRIVATE_HOST_PATTERNS.some((re) => re.test(host))) return false;
  return true;
}

function cleanText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function cleanMultiText(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, maxLen);
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => {
      const n = Number(code);
      return Number.isFinite(n) ? String.fromCharCode(n) : '';
    });
}

export function stripHtmlToText(html: string, maxChars = 14_000): string {
  const withoutNoise = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ');
  const withBreaks = withoutNoise.replace(/<\/(p|div|section|article|li|h[1-6]|tr|br)>/gi, '\n');
  const plain = decodeHtmlEntities(withBreaks.replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return plain.slice(0, maxChars);
}

function toIsoDate(raw: unknown): string {
  const str = String(raw ?? '').trim();
  if (!str) return '';
  const isoMatch = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function toTimeLabel(startRaw: unknown, endRaw: unknown): string {
  const extractTime = (val: unknown): string => {
    const s = String(val ?? '').trim();
    const m = s.match(/T(\d{2}:\d{2})/);
    return m ? m[1] : '';
  };
  const tStart = extractTime(startRaw);
  const tEnd = extractTime(endRaw);
  if (tStart && tEnd && tEnd !== tStart) return `${tStart} – ${tEnd} Uhr`;
  if (tStart) return `${tStart} Uhr`;
  return '';
}

function extractMetaContent(html: string, attrValue: string): string {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`,
    'i',
  );
  const re2 = new RegExp(
    `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`,
    'i',
  );
  const match = html.match(re1) || html.match(re2);
  return match ? decodeHtmlEntities(match[1]).trim() : '';
}

function collectJsonLdEvents(node: unknown, out: Array<Record<string, unknown>>): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectJsonLdEvents(item, out);
    return;
  }
  if (typeof node !== 'object') return;
  const obj = node as Record<string, unknown>;
  const typeField = obj['@type'];
  const types = Array.isArray(typeField) ? typeField : [typeField];
  if (types.some((t) => typeof t === 'string' && /event$/i.test(t))) {
    out.push(obj);
  }
  if (obj['@graph']) collectJsonLdEvents(obj['@graph'], out);
}

function formatSchemaLocation(loc: unknown): { ort: string; city: string } {
  if (!loc) return { ort: '', city: '' };
  if (typeof loc === 'string') return { ort: cleanText(loc, 180), city: '' };
  if (Array.isArray(loc)) return formatSchemaLocation(loc[0]);
  if (typeof loc !== 'object') return { ort: '', city: '' };
  const obj = loc as Record<string, unknown>;
  const name = cleanText(obj.name, 100);
  const addr = obj.address;
  let street = '';
  let zip = '';
  let city = '';
  if (typeof addr === 'string') {
    street = cleanText(addr, 120);
  } else if (addr && typeof addr === 'object') {
    const a = addr as Record<string, unknown>;
    street = cleanText(a.streetAddress, 100);
    zip = cleanText(a.postalCode, 16);
    city = cleanText(a.addressLocality, 60);
  }
  const cityLine = [zip, city].filter(Boolean).join(' ');
  const ort = [name, street, cityLine].filter(Boolean).join(', ').slice(0, 180);
  return { ort, city };
}

function formatSchemaPrice(offers: unknown): string {
  if (!offers) return '';
  const list = Array.isArray(offers) ? offers : [offers];
  const prices: string[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const rawPrice = o.price ?? o.lowPrice;
    if (rawPrice === undefined || rawPrice === null || rawPrice === '') continue;
    const currency = String(o.priceCurrency || 'EUR').toUpperCase();
    const label = currency === 'EUR' ? `${rawPrice} €` : `${rawPrice} ${currency}`;
    if (!prices.includes(label)) prices.push(label);
  }
  return prices.slice(0, 2).join(' – ').slice(0, 80);
}

function normalizeCategory(raw: unknown): ExtractedEventDraft['kategorie'] {
  const s = String(raw ?? '').trim().toLowerCase();
  if (ALLOWED_CATEGORIES.has(s)) return s as ExtractedEventDraft['kategorie'];
  if (/social|party|dance night/i.test(s)) return 'party';
  if (/kurs|class|course/i.test(s)) return 'kurs';
  if (/festival|weekender|convention/i.test(s)) return 'festival';
  if (/workshop|intensive|bootcamp/i.test(s)) return 'workshop';
  return 'sonstiges';
}

export function createEmptyEventDraft(sourceUrl: string): ExtractedEventDraft {
  return {
    titel: '',
    datum: '',
    endDatum: '',
    uhrzeit: '',
    kategorie: 'party',
    region: '',
    regionLabel: '',
    ort: '',
    veranstalter: '',
    preis: '',
    trainer: '',
    website: sourceUrl,
    anmeldung: '',
    quelle: sourceUrl,
    beschreibung: '',
    inklParty: '',
    anmeldungModus: '',
    wiederholung: '',
  };
}

export function extractStructuredFromHtml(
  html: string,
  sourceUrl: string,
): { draft: ExtractedEventDraft; hasSchemaEvent: boolean; hasMeta: boolean; pageText: string } {
  const draft = createEmptyEventDraft(sourceUrl);
  const events: Array<Record<string, unknown>> = [];

  const jsonLdMatches = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const match of jsonLdMatches) {
    try {
      const parsed = JSON.parse(match[1].trim()) as unknown;
      collectJsonLdEvents(parsed, events);
    } catch {
      // Malformed JSON-LD ignorieren
    }
  }

  let hasSchemaEvent = false;
  if (events.length > 0) {
    hasSchemaEvent = true;
    const ev = events[0];
    draft.titel = cleanText(ev.name, 120);
    draft.datum = toIsoDate(ev.startDate);
    const maybeEnd = toIsoDate(ev.endDate);
    draft.endDatum = maybeEnd && maybeEnd > draft.datum ? maybeEnd : '';
    draft.uhrzeit = toTimeLabel(ev.startDate, ev.endDate);
    const loc = formatSchemaLocation(ev.location);
    draft.ort = loc.ort;
    draft.regionLabel = loc.city;
    draft.region = loc.city.toLowerCase();
    const org = ev.organizer;
    if (typeof org === 'string') {
      draft.veranstalter = cleanText(org, 100);
    } else if (org && typeof org === 'object') {
      draft.veranstalter = cleanText((org as Record<string, unknown>).name, 100);
    }
    draft.preis = formatSchemaPrice(ev.offers);
    draft.beschreibung = cleanMultiText(decodeHtmlEntities(String(ev.description ?? '')), 500);
    if (typeof ev.url === 'string' && isSafePublicHttpUrl(ev.url)) {
      draft.website = ev.url.trim();
    }
    const inferredCat = normalizeCategory(`${draft.titel} ${draft.beschreibung}`);
    draft.kategorie = inferredCat;
  }

  const ogTitle = extractMetaContent(html, 'og:title');
  const ogDesc = extractMetaContent(html, 'og:description') || extractMetaContent(html, 'description');
  const htmlTitleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const htmlTitle = htmlTitleMatch ? cleanText(decodeHtmlEntities(htmlTitleMatch[1]), 120) : '';
  const hasMeta = Boolean(ogTitle || ogDesc || htmlTitle);

  if (!draft.titel) draft.titel = cleanText(ogTitle || htmlTitle, 120);
  if (!draft.beschreibung && ogDesc) draft.beschreibung = cleanMultiText(ogDesc, 500);

  return {
    draft,
    hasSchemaEvent,
    hasMeta,
    pageText: stripHtmlToText(html),
  };
}

export function buildGeminiExtractPrompt(url: string, pageText: string): string {
  return [
    'Extrahiere aus dem folgenden Webseiten-Text genau eine West-Coast-Swing-Veranstaltung als reines JSON-Objekt (ohne Markdown-Codeblock).',
    'Regeln:',
    '- Nur belegte Fakten übernehmen, niemals erfinden. Unbekannte Felder als leerer String "".',
    '- datum / endDatum im Format YYYY-MM-DD (endDatum nur setzen, wenn mehrtägig und > datum).',
    '- kategorie muss einer dieser Werte sein: "party", "kurs", "workshop", "festival", "sonstiges".',
    '- inklParty: "offen" nur wenn explizit auch ohne Workshop-Ticket besuchbar, sonst "".',
    '- beschreibung auf Deutsch, sachlich, max. 450 Zeichen.',
    '- trainer kommagetrennt, falls Gast-Trainer/DJs genannt sind.',
    `Quell-URL: ${url}`,
    '',
    'Gib exakt diese JSON-Keys zurück:',
    '{"titel":"","datum":"","endDatum":"","uhrzeit":"","kategorie":"party","regionLabel":"","ort":"","veranstalter":"","preis":"","trainer":"","website":"","anmeldung":"","beschreibung":"","inklParty":"","anmeldungModus":"","wiederholung":""}',
    '',
    '--- SEITENTEXT ---',
    pageText,
  ].join('\n');
}

export function parseGeminiJsonResponse(
  rawText: string,
  fallback: ExtractedEventDraft,
): ExtractedEventDraft | null {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start < 0 || end <= start) return null;
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  const pick = (val: unknown, prev: string, maxLen: number) => {
    const next = cleanText(val, maxLen);
    return next || prev;
  };
  const datum = toIsoDate(parsed.datum) || fallback.datum;
  const rawEnd = toIsoDate(parsed.endDatum);
  const endDatum = rawEnd && datum && rawEnd > datum ? rawEnd : fallback.endDatum;
  const regionLabel = pick(parsed.regionLabel, fallback.regionLabel, 60);
  const rawInkl = String(parsed.inklParty ?? '').trim().toLowerCase();
  const inklParty: ExtractedEventDraft['inklParty'] =
    rawInkl === 'offen' || rawInkl === 'teilnehmer' ? rawInkl : fallback.inklParty;
  const website = cleanText(parsed.website, 500);
  const anmeldung = cleanText(parsed.anmeldung, 500);

  return {
    titel: pick(parsed.titel, fallback.titel, 120),
    datum,
    endDatum,
    uhrzeit: pick(parsed.uhrzeit, fallback.uhrzeit, 80),
    kategorie: parsed.kategorie ? normalizeCategory(parsed.kategorie) : fallback.kategorie,
    region: regionLabel ? regionLabel.toLowerCase() : fallback.region,
    regionLabel,
    ort: pick(parsed.ort, fallback.ort, 180),
    veranstalter: pick(parsed.veranstalter, fallback.veranstalter, 100),
    preis: pick(parsed.preis, fallback.preis, 80),
    trainer: pick(parsed.trainer, fallback.trainer, 120),
    website: website && isSafePublicHttpUrl(website) ? website : fallback.website,
    anmeldung: anmeldung && isSafePublicHttpUrl(anmeldung) ? anmeldung : fallback.anmeldung,
    quelle: fallback.quelle,
    beschreibung: cleanMultiText(parsed.beschreibung, 500) || fallback.beschreibung,
    inklParty,
    anmeldungModus: pick(parsed.anmeldungModus, fallback.anmeldungModus, 60),
    wiederholung: pick(parsed.wiederholung, fallback.wiederholung, 80),
  };
}

export function buildAntigravityExtractDeepLink(params: {
  submissionId: string;
  url: string;
  note?: string;
}): string {
  const lines = [
    `Bitte extrahiere die Event-Daten aus folgender Link-Tipp-Meldung (${params.submissionId}) gemäß prompts/sheet_rules.md:`,
    `URL: ${params.url}`,
    ...(params.note ? [`Hinweis aus der Meldung: ${params.note}`] : []),
    'Prüfe Duplikate gegen das aktuelle Sheet/D1 und trage das Event vollständig mit verifizierten Angaben ein.',
  ];
  return `antigravity://open?prompt=${encodeURIComponent(lines.join('\n'))}`;
}

export const ALLOWED_FLYER_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export const MAX_FLYER_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded

export function extractOgImageUrl(html: string, baseUrl: string): string {
  const raw =
    extractMetaContent(html, 'og:image:secure_url') ||
    extractMetaContent(html, 'og:image') ||
    extractMetaContent(html, 'twitter:image') ||
    extractMetaContent(html, 'twitter:image:src');
  if (!raw) return '';
  try {
    const resolved = new URL(raw, baseUrl).toString();
    return isSafePublicHttpUrl(resolved) ? resolved : '';
  } catch {
    return '';
  }
}

export function buildGeminiFlyerPrompt(options: {
  note?: string;
  sourceUrl?: string;
  pageText?: string;
} = {}): string {
  const lines = [
    'Analysiere dieses Bild eines möglichen West-Coast-Swing-Event-Flyers (oder Screenshots) und extrahiere genau eine Veranstaltung als reines JSON-Objekt (ohne Markdown-Codeblock).',
    'Regeln:',
    '- Nur eindeutig auf dem Flyer bzw. im Begleittext lesbare Fakten übernehmen, niemals erfinden. Unbekannte Felder als leerer String "".',
    '- datum / endDatum im Format YYYY-MM-DD (endDatum nur setzen, wenn mehrtägig und > datum).',
    '- kategorie muss einer dieser Werte sein: "party", "kurs", "workshop", "festival", "sonstiges".',
    '- inklParty: "offen" nur wenn explizit auch ohne Workshop-Ticket besuchbar, sonst "".',
    '- beschreibung auf Deutsch, sachlich, max. 450 Zeichen.',
    '- trainer kommagetrennt, falls Gast-Trainer/DJs genannt sind.',
    '- website / anmeldung nur als vollständige https://-URL eintragen, falls eindeutig auf dem Flyer sichtbar.',
  ];
  if (options.sourceUrl) {
    lines.push(`Quell-URL: ${options.sourceUrl}`);
  }
  if (options.note) {
    lines.push(`Zusatzhinweis: ${cleanText(options.note, 300)}`);
  }
  lines.push(
    '',
    'Gib exakt diese JSON-Keys zurück:',
    '{"titel":"","datum":"","endDatum":"","uhrzeit":"","kategorie":"party","regionLabel":"","ort":"","veranstalter":"","preis":"","trainer":"","website":"","anmeldung":"","beschreibung":"","inklParty":"","anmeldungModus":"","wiederholung":""}',
  );
  if (options.pageText) {
    lines.push('', '--- BEGLEITTEXT DER SEITE ---', options.pageText.slice(0, 4_000));
  }
  return lines.join('\n');
}

export function validateFlyerImageInput(input: {
  dataUrl?: unknown;
  imageBase64?: unknown;
  mimeType?: unknown;
}): { ok: true; mimeType: string; base64: string } | { ok: false; error: string } {
  let mimeType = String(input.mimeType ?? '').trim().toLowerCase();
  let base64 = String(input.imageBase64 ?? '').trim();

  const rawDataUrl = String(input.dataUrl ?? '').trim();
  if (rawDataUrl) {
    const match = rawDataUrl.match(/^data:([^;,]+);base64,(.+)$/s);
    if (!match) {
      return { ok: false, error: 'Ungültige Bild-Data-URL.' };
    }
    mimeType = match[1].trim().toLowerCase();
    base64 = match[2].replace(/\s+/g, '');
  } else {
    base64 = base64.replace(/\s+/g, '');
  }

  if (mimeType === 'image/jpg') {
    mimeType = 'image/jpeg';
  }
  if (!ALLOWED_FLYER_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: 'Nicht unterstütztes Bildformat. Erlaubt sind JPEG, PNG, WebP oder GIF.',
    };
  }
  if (!base64 || !/^[A-Za-z0-9+/=]+$/.test(base64)) {
    return { ok: false, error: 'Bilddaten fehlen oder sind nicht gültig Base64-kodiert.' };
  }

  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const approxBytes = Math.floor((base64.length * 3) / 4) - padding;
  if (approxBytes <= 0 || approxBytes > MAX_FLYER_IMAGE_BYTES) {
    return {
      ok: false,
      error: `Das Bild ist zu groß (max. ${Math.round(MAX_FLYER_IMAGE_BYTES / (1024 * 1024))} MB).`,
    };
  }

  return { ok: true, mimeType, base64 };
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
