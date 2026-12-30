/**
 * Reine Kernlogik für die automatisierte Bewertung, Filterung und Prüfung von
 * YouTube-Video-Highlights im Pro-Radar (`sugarpush.dance/pros/`).
 *
 * Bewusst erasable TypeScript (keine enums / Parameter-Properties), damit
 * Node 22 (`node scripts/fetch-pro-youtube-highlights.mjs`), Vite, Vitest und
 * Cloudflare Workers das Modul identisch importieren können.
 */
import type { ProCuratedProfile, ProSummary, ProVideoHighlight } from './pros.ts';
import { extractYouTubeVideoId, getProWsdcSearchAliases } from './pros.ts';

export type ProVideoFormatKind = 'choreo' | 'improv' | 'demo' | 'recap' | 'other';

export interface YouTubeVideoRaw {
  id: string;
  snippet?: {
    title?: string;
    description?: string;
    channelId?: string;
    channelTitle?: string;
    publishedAt?: string;
    tags?: string[];
  };
  contentDetails?: {
    duration?: string;
    definition?: string;
  };
  statistics?: {
    viewCount?: string;
    likeCount?: string;
  };
  status?: {
    uploadStatus?: string;
    privacyStatus?: string;
    embeddable?: boolean;
  };
}

export interface ParsedYouTubeVideo {
  videoId: string;
  url: string;
  title: string;
  description: string;
  channelId: string;
  channelTitle: string;
  tags: string[];
  publishedAt: string;
  publishedYear: number;
  year: string;
  ageMonths: number;
  effectiveAgeMonths: number;
  durationSec: number | null;
  durationLabel: string;
  isHd: boolean;
  viewCount: number;
  likeCount: number | null;
  embeddable: boolean;
  privacyStatus: string;
  uploadStatus: string;
}

export interface ProVideoCandidateEvaluation {
  video: ParsedYouTubeVideo;
  eligible: boolean;
  rejectReasons: string[];
  recentScore: number;
  classicScore: number;
  formatKind: ProVideoFormatKind;
  eventSignature: string | null;
  isTrustedChannel: boolean;
  matchedName: string | null;
  inTitle: boolean;
  hasWcsContext: boolean;
}

export interface ProVideoSelectionResult {
  recent: ProVideoCandidateEvaluation | null;
  classic: ProVideoCandidateEvaluation | null;
  highlights: ProVideoHighlight[];
  needsSecondSearch: 'none' | 'recent' | 'classic' | 'both';
}

export type ProVideoAuditStatus =
  | 'ok'
  | 'invalid_url'
  | 'not_found'
  | 'not_public'
  | 'not_embeddable'
  | 'too_short'
  | 'too_long'
  | 'negative_format';

export interface ProVideoAuditEntry {
  slug: string;
  name: string;
  existingIndex: number;
  title: string;
  url: string;
  kind?: 'recent' | 'classic';
  year?: string;
  videoId: string | null;
  status: ProVideoAuditStatus;
  issues: string[];
  parsed?: ParsedYouTubeVideo;
  evaluation?: ProVideoCandidateEvaluation;
}

export interface ProYouTubeSearchQueries {
  primary: string;
  recent: string;
  classic: string;
  aliasFallback: string | null;
}

const ELIGIBLE_CURATED_DIVISIONS = new Set(['Champion', 'All-Star', 'Advanced']);
const ELIGIBLE_WSDC_CODES = new Set(['CHMP', 'ALS', 'ADV']);

const MIN_DURATION_SEC = 75;
const MAX_DURATION_SEC = 600;
const SWEET_SPOT_MIN_SEC = 90;
const SWEET_SPOT_MAX_SEC = 360;
const RECENT_MAX_AGE_MONTHS = 24;
const CLASSIC_PREFERRED_MIN_AGE_MONTHS = 18;

const NAMED_HTML_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const KNOWN_WCS_EVENTS: ReadonlyArray<{ slug: string; pattern: RegExp }> = [
  { slug: 'budafest', pattern: /\bbudafest\b/ },
  { slug: 'french-open', pattern: /\b(?:french open|fowcs)\b/ },
  { slug: 'german-open', pattern: /\bgerman open\b/ },
  { slug: 'bavarian-open', pattern: /\bbavarian open\b/ },
  { slug: 'swingtacular', pattern: /\bswingtacular\b/ },
  { slug: 'us-open', pattern: /\bus open\b/ },
  { slug: 'the-open', pattern: /\bthe open\b/ },
  { slug: 'swingdiego', pattern: /\bswingdiego\b/ },
  { slug: 'madjam', pattern: /\bmadjam\b/ },
  { slug: 'boogie-by-the-bay', pattern: /\bboogie by the bay\b|\bbbtb\b/ },
  { slug: 'winter-white', pattern: /\bwinter white\b/ },
  { slug: 'king-swing', pattern: /\bking swing\b/ },
  { slug: 'baltic-swing', pattern: /\bbaltic swing\b/ },
  { slug: 'warsaw-halloween-swing', pattern: /\bwarsaw halloween swing\b/ },
  { slug: 'west-in-lyon', pattern: /\bwest in lyon\b|\bwil\b/ },
  { slug: 'milan-modern-swing', pattern: /\bmilan modern swing\b/ },
  { slug: 'dutch-open', pattern: /\bdutch open\b/ },
  { slug: 'uk-wcs-champs', pattern: /\buk wcs(?:\s+champs?)?\b/ },
  { slug: 'tap', pattern: /\btap\b/ },
  { slug: 'wild-wild-westie', pattern: /\bwild wild westie\b|\bwww\b/ },
  { slug: 'easter-swing', pattern: /\beaster swing\b/ },
  { slug: 'swingfling', pattern: /\bswingfling\b/ },
  { slug: 'capital-swing', pattern: /\bcapital swing\b/ },
  { slug: 'sea-to-sky', pattern: /\bsea to sky\b/ },
  { slug: 'finnfest', pattern: /\bfinnfest\b/ },
  { slug: 'nordic-wcs', pattern: /\bnordic wcs\b|\bnordic west coast swing\b/ },
  { slug: 'hungarian-open', pattern: /\bhungarian open\b/ },
  { slug: 'swedish-open', pattern: /\bswedish open\b/ },
  { slug: 'swingin-new-england', pattern: /\bswingin new england\b|\bsne\b/ },
  { slug: 'btp', pattern: /\bbtp\b|\bboston tea party\b/ },
  { slug: 'swing-it-up', pattern: /\bswing it up\b/ },
  { slug: 'high-on-swing', pattern: /\bhigh on swing\b/ },
  { slug: 'austrian-open', pattern: /\baustrian open\b/ },
  { slug: 'swiss-swing', pattern: /\bswiss swing\b/ },
  { slug: 'polish-open', pattern: /\bpolish open\b/ },
  { slug: 'spring-swing', pattern: /\bspring swing\b/ },
  { slug: 'midnight-madness', pattern: /\bmidnight madness\b/ },
  { slug: 'westie-pro-show', pattern: /\bwestie pro show\b/ },
  { slug: 'west-coast-swing-paris', pattern: /\bwcs paris\b|\bparis open\b/ },
  { slug: 'swing-city-chicago', pattern: /\bswing city chicago\b/ },
  { slug: 'dallas-dance', pattern: /\bdallas dance\b/ },
  { slug: 'desert-city-swing', pattern: /\bdesert city swing\b/ },
  { slug: 'spokane-swing', pattern: /\bspokane swing\b/ },
  { slug: 'rose-city-swing', pattern: /\brose city swing\b/ },
  { slug: 'seattle-swing', pattern: /\bseattle swing\b/ },
  { slug: 'atlanta-swing-classic', pattern: /\batlanta swing classic\b/ },
  { slug: 'liberty-swing', pattern: /\bliberty swing\b/ },
  { slug: 'essence-of-swing', pattern: /\bessence of swing\b/ },
  { slug: 'mediterranean-open', pattern: /\bmediterranean open\b/ },
  { slug: 'spanish-open', pattern: /\bspanish open\b/ },
  { slug: 'lyon-swing', pattern: /\blyon swing\b/ },
  { slug: 'bordeaux-swing', pattern: /\bbordeaux swing\b/ },
  { slug: 'summer-hummer', pattern: /\bsummer hummer\b/ },
];

const WCS_CONTEXT_RE =
  /\b(?:west coast swing|wcs|wsdc|jack\s*(?:&|and|\+)?\s*jill|j\s*(?:&|n)?\s*j|jnj|strictly|pro\s*show|proshow|invitational|classic routine|classic division|showcase division|cabaret division|rising star|swing classic|all\s*star|westie|improv|budafest|french open|fowcs|german open|bavarian open|swingtacular|us open|the open\b(?=.*\b(?:classic|showcase|cabaret|routine|rising star|swing|finals?|division|place)\b)|swingdiego|madjam|boogie by the bay|winter white|king swing|baltic swing|warsaw halloween swing|west in lyon|milan modern swing|dutch open|uk wcs|wild wild westie|easter swing|swingfling|capital swing|sea to sky|finnfest|nordic wcs|hungarian open|swedish open|swingin new england|boston tea party)\b/;

const HARD_NEGATIVE_TITLE_RE =
  /\b(?:interview|podcast|livestream|live stream|awards?|award ceremony|audio only|reaction|promo|trailer|q\s*(?:&|a)|talk show|playlist|compilation|full finals?|all couples|all rounds|prelims?|preliminary|heat\s*\d+|all\s+skate)\b|#shorts?\b|\bshorts\b/;

const RECAP_OR_CLASS_RE =
  /\b(?:recap|workshop recap|class recap|tutorial|lesson|drill|walkthrough|technique|how to|combo)\b/;

const CHOREO_STRONG_RE =
  /\b(?:pro\s*show|proshow|routine|showcase|cabaret|classic division|classic routine|classic finals?|rising star|choreo|choreography)\b/;

const IMPROV_FORMAT_RE =
  /\b(?:jack\s*(?:&|and|\+)?\s*jill|j\s*(?:&|n)?\s*j|jnj|invitational|strictly|social dance|social\s+wcs|improv|jam|all\s*star\s+(?:j|strictly))\b/;

const DEMO_FORMAT_RE = /\b(?:demo|demonstration|teachers?\s+demo|instructor\s+demo|spotlight)\b/;

const TOP_SIGNAL_RE =
  /\b(?:1st place|first place|winner|champion|champions|invitational|pro\s*show|proshow|finals?)\b/;

const HIGHLIGHT_BOOST_RE =
  /\b(?:invitational|champion|champions|all\s*star|pro\s*show|proshow|classic|showcase|cabaret|routine|strictly|jack\s*(?:&|and|\+)?\s*jill|j\s*(?:&|n)?\s*j|jnj|improv|finals?|1st place|first place)\b/;

const TRUSTED_CHANNEL_PATTERNS: readonly RegExp[] = [
  /\bbudafest\b/,
  /\bfrench open\b|\bfowcs\b/,
  /\bus open swing dance\b/,
  /\bgerman open\b/,
  /\bbavarian open\b/,
  /\bswingtacular\b/,
  /\bwest coast swing videos?\b/,
  /\bwcs hungary\b/,
  /\bglobal wcs\b/,
  /\bbaltic swing\b/,
  /\bwinter white\b/,
  /\bking swing\b/,
  /\bwest in lyon\b/,
  /\bmilan modern swing\b/,
  /\bdutch open\b/,
  /\buk wcs\b/,
  /\bswingdiego\b/,
  /\bmadjam\b/,
  /\bboogie by the bay\b/,
  /\bwarsaw halloween swing\b/,
  /\bthe open swing\b|\bopen swing dance\b/,
  /\bglobal dance\b/,
  /\bsea to sky\b/,
  /\bcapital swing\b/,
  /\bwild wild westie\b/,
  /\bboston tea party\b/,
  /\bwcs world\b/,
  /\bwestie\b/,
];

const STOP_SIGNATURE_TOKENS = new Set([
  'the',
  'and',
  'with',
  'for',
  'from',
  'wcs',
  'west',
  'coast',
  'swing',
  'pro',
  'show',
  'proshow',
  'routine',
  'showcase',
  'cabaret',
  'classic',
  'invitational',
  'strictly',
  'jack',
  'jill',
  'jnj',
  'all',
  'star',
  'allstar',
  'champion',
  'champions',
  'advanced',
  'finals',
  'final',
  '1st',
  '2nd',
  '3rd',
  'place',
  'winner',
  'demo',
  'open',
  'dance',
  'video',
  'official',
  'hd',
  '4k',
  'vs',
  'ft',
  'feat',
]);

/** Dekodiert gängige HTML-Entities aus YouTube-API-Antworten (`&amp;`, `&#39;`, …). */
export function decodeYouTubeHtmlEntities(raw: string): string {
  const s = String(raw || '');
  if (!s.includes('&')) return s;
  return s.replace(/&(#x[0-9a-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith('#x') || entity.startsWith('#X')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : full;
    }
    const named = NAMED_HTML_ENTITIES[entity.toLowerCase()];
    return named !== undefined ? named : full;
  });
}

/** Parst ISO-8601-Dauerstrings der YouTube API (z. B. `PT3M24S`, `PT1H02M05S`) in Sekunden. */
export function parseIsoDurationToSeconds(iso: string): number | null {
  const raw = String(iso || '').trim();
  const m = raw.match(/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/i);
  if (!m) return null;
  const days = m[1] ? Number(m[1]) : 0;
  const hours = m[2] ? Number(m[2]) : 0;
  const minutes = m[3] ? Number(m[3]) : 0;
  const seconds = m[4] ? Number(m[4]) : 0;
  const total = days * 86400 + hours * 3600 + minutes * 60 + seconds;
  return Number.isFinite(total) && total > 0 ? total : null;
}

/** Formatiert Sekunden als kompaktes Label (`3:24`, `10:05`, `1:02:05`). */
export function formatDurationLabel(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad2 = (n: number) => String(n).padStart(2, '0');
  if (h > 0) return `${h}:${pad2(m)}:${pad2(s)}`;
  return `${m}:${pad2(s)}`;
}

function foldDiacritics(raw: string): string {
  return String(raw || '')
    .replace(/ø/gi, 'o')
    .replace(/ł/gi, 'l')
    .replace(/ß/g, 'ss')
    .replace(/đ/gi, 'd')
    .replace(/æ/gi, 'ae')
    .replace(/œ/gi, 'oe')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

/** ASCII-normalisierte Textform ohne Satzzeichen für robustes Matching. */
export function normalizeYouTubeText(raw: string): string {
  return foldDiacritics(raw)
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Deutsche Umlaut-Digraph-Variante (`ä→ae`, `ö→oe`, `ü→ue`) für Namens-Matching. */
export function normalizeYouTubeGermanDigraphText(raw: string): string {
  return foldDiacritics(
    String(raw || '')
      .replace(/ä/gi, 'ae')
      .replace(/ö/gi, 'oe')
      .replace(/ü/gi, 'ue'),
  )
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeTextKeepingPairConnectors(raw: string): string {
  return foldDiacritics(raw)
    .replace(/(?:&|\+|\s\/\s|\band\b|\bund\b|\bet\b)/g, ' & ')
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDigraphKeepingPairConnectors(raw: string): string {
  return foldDiacritics(
    String(raw || '')
      .replace(/ä/gi, 'ae')
      .replace(/ö/gi, 'oe')
      .replace(/ü/gi, 'ue'),
  )
    .replace(/(?:&|\+|\s\/\s|\band\b|\bund\b|\bet\b)/g, ' & ')
    .replace(/[^a-z0-9&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Extrahiert ein plausibles Event-Jahr (`1995..publishedYear`) aus dem Videotitel.
 * Verhindert, dass ein älterer Klassiker, der Jahre später erneut hochgeladen wird,
 * fälschlicherweise im Slot `recent` landet.
 */
export function extractEventYearFromTitle(title: string, publishedYear: number): string | null {
  const maxYear = Number.isFinite(publishedYear) && publishedYear >= 1995 ? publishedYear : new Date().getUTCFullYear();
  const matches = String(title || '').match(/\b(199[5-9]|20[0-3]\d)\b/g);
  if (!matches) return null;
  const years = matches.map(Number).filter((y) => y >= 1995 && y <= maxYear);
  if (years.length === 0) return null;
  return String(Math.min(...years));
}

function monthsBetween(fromIso: string, nowDate: Date): number {
  const parsed = new Date(fromIso);
  if (Number.isNaN(parsed.getTime())) return 999;
  const diffMs = nowDate.getTime() - parsed.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor((diffMs / (1000 * 60 * 60 * 24 * 30.4375)) * 10) / 10;
}

/** Wandelt einen rohen Eintrag aus `videos.list` in ein geprüftes Objekt um. */
export function parseYouTubeVideoItem(raw: YouTubeVideoRaw, now: Date = new Date()): ParsedYouTubeVideo | null {
  const videoId = String(raw?.id || '').trim();
  if (!/^[a-zA-Z0-9_-]{11}$/.test(videoId)) return null;

  const snippet = raw.snippet || {};
  const title = decodeYouTubeHtmlEntities(snippet.title || '').trim();
  const description = decodeYouTubeHtmlEntities(snippet.description || '').trim();
  const channelId = String(snippet.channelId || '').trim();
  const channelTitle = decodeYouTubeHtmlEntities(snippet.channelTitle || '').trim();
  const tags = Array.isArray(snippet.tags)
    ? snippet.tags.map((t) => decodeYouTubeHtmlEntities(String(t || '')).trim()).filter(Boolean)
    : [];

  const publishedAt = String(snippet.publishedAt || '').trim();
  const publishedDate = new Date(publishedAt);
  const publishedYear = Number.isNaN(publishedDate.getTime())
    ? now.getUTCFullYear()
    : publishedDate.getUTCFullYear();
  const ageMonths = monthsBetween(publishedAt, now);

  const titleYearStr = extractEventYearFromTitle(title, publishedYear);
  const titleYear = titleYearStr ? Number(titleYearStr) : null;
  const year = titleYearStr || String(publishedYear);
  // Für ein Event-Jahr im Titel nehmen wir konservativ Mitte des jeweiligen Jahres an.
  const titleYearAgeMonths =
    titleYear !== null ? monthsBetween(`${titleYear}-06-15T00:00:00Z`, now) : 0;
  const effectiveAgeMonths = Math.max(ageMonths, titleYearAgeMonths);

  const durationSec = parseIsoDurationToSeconds(raw.contentDetails?.duration || '');
  const durationLabel = durationSec !== null ? formatDurationLabel(durationSec) : '';
  const isHd = String(raw.contentDetails?.definition || '').toLowerCase() === 'hd';

  const viewCountRaw = Number(raw.statistics?.viewCount);
  const viewCount = Number.isFinite(viewCountRaw) && viewCountRaw >= 0 ? Math.trunc(viewCountRaw) : 0;

  const likeCountExists =
    raw.statistics !== undefined &&
    raw.statistics.likeCount !== undefined &&
    raw.statistics.likeCount !== null &&
    String(raw.statistics.likeCount).trim() !== '';
  const likeCountRaw = likeCountExists ? Number(raw.statistics?.likeCount) : NaN;
  const likeCount =
    likeCountExists && Number.isFinite(likeCountRaw) && likeCountRaw >= 0
      ? Math.trunc(likeCountRaw)
      : null;

  const embeddable = raw.status?.embeddable !== false;
  const privacyStatus = String(raw.status?.privacyStatus || '').toLowerCase();
  const uploadStatus = String(raw.status?.uploadStatus || '').toLowerCase();

  return {
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    title,
    description,
    channelId,
    channelTitle,
    tags,
    publishedAt,
    publishedYear,
    year,
    ageMonths,
    effectiveAgeMonths,
    durationSec,
    durationLabel,
    isHd,
    viewCount,
    likeCount,
    embeddable,
    privacyStatus,
    uploadStatus,
  };
}

/**
 * Berechtigungsprüfung gemäß `YT-E1` (analog `WSDC-E7`):
 * Nur vollständige Namen (≥ 2 Wörter) mit WSDC-/Pro-Event-Staff-Status oder
 * verifizierter WSDC-Division ≥ Advanced.
 */
export function isProEligibleForVideos(
  displayName: string,
  pro: Pick<ProSummary, 'wsdcCount' | 'proEventCount'> | null,
  curated: ProCuratedProfile | undefined,
): boolean {
  const tokens = normalizeYouTubeText(displayName).split(' ').filter(Boolean);
  if (tokens.length < 2) return false;
  if ((pro?.wsdcCount || 0) > 0 || (pro?.proEventCount || 0) > 0) return true;
  if (curated?.wsdcDivision && ELIGIBLE_CURATED_DIVISIONS.has(curated.wsdcDivision)) return true;
  const primaryHighest = curated?.wsdcSummary?.primary?.highestDivision;
  const secondaryHighest = curated?.wsdcSummary?.secondary?.highestDivision;
  if (primaryHighest && ELIGIBLE_WSDC_CODES.has(primaryHighest)) return true;
  if (secondaryHighest && ELIGIBLE_WSDC_CODES.has(secondaryHighest)) return true;
  return false;
}

function matchesAliasInNormalizedText(aliasTokens: string[], normText: string, connText: string): boolean {
  if (aliasTokens.length < 2) return false;
  const first = aliasTokens[0];
  const last = aliasTokens[aliasTokens.length - 1];
  const fullPhrase = aliasTokens.join(' ');

  // 1) Exakter vollständiger Name (z. B. "alyssa mckeever", "tschen fung wang")
  if (new RegExp(`(?:^| )${escapeRegExp(fullPhrase)}(?: |$)`).test(normText)) return true;

  // 2) Vorname + Nachname direkt (falls Mittelname im Video fehlt, z. B. "tschen wang")
  if (aliasTokens.length >= 3) {
    if (new RegExp(`(?:^| )${escapeRegExp(`${first} ${last}`)}(?: |$)`).test(normText)) return true;
  }

  // 3) Umgekehrte Reihenfolge ("mckeever alyssa")
  if (new RegExp(`(?:^| )${escapeRegExp(`${last} ${first}`)}(?: |$)`).test(normText)) return true;

  // 4) Paar-Titel mit gemeinsamem Nachnamen ("sean & alyssa mckeever" / "maxime & torri zzaoui")
  const firstEsc = escapeRegExp(first);
  const lastEsc = escapeRegExp(last);
  const sharedLastBefore = new RegExp(`(?:^| )${firstEsc} & [a-z0-9]+(?: [a-z0-9]+)? ${lastEsc}(?: |$)`);
  if (sharedLastBefore.test(connText)) return true;

  const sharedLastAfter = new RegExp(`(?:^| )[a-z0-9]+(?: [a-z0-9]+)? & ${firstEsc} ${lastEsc}(?: |$)`);
  if (sharedLastAfter.test(connText)) return true;

  return false;
}

/**
 * Prüft, ob einer der vollständigen Pro-Aliase (≥ 2 Wörter, inkl. Geburtsnamen,
 * Umlaut-Digraphen und Paar-Nachnamen) im Titel oder in der Beschreibung vorkommt.
 */
export function matchProNameInVideo(
  aliases: string[],
  title: string,
  description: string,
): { matched: boolean; inTitle: boolean; matchedAlias: string | null } {
  const validAliases = aliases
    .map((a) => String(a || '').trim())
    .filter((a) => normalizeYouTubeText(a).split(' ').filter(Boolean).length >= 2);

  if (validAliases.length === 0) {
    return { matched: false, inTitle: false, matchedAlias: null };
  }

  const titleNorm = normalizeYouTubeText(title);
  const titleDigraph = normalizeYouTubeGermanDigraphText(title);
  const titleConn = normalizeTextKeepingPairConnectors(title);
  const titleDigraphConn = normalizeDigraphKeepingPairConnectors(title);

  for (const alias of validAliases) {
    const tokens = normalizeYouTubeText(alias).split(' ').filter(Boolean);
    const digraphTokens = normalizeYouTubeGermanDigraphText(alias).split(' ').filter(Boolean);
    if (
      matchesAliasInNormalizedText(tokens, titleNorm, titleConn) ||
      matchesAliasInNormalizedText(digraphTokens, titleDigraph, titleDigraphConn)
    ) {
      return { matched: true, inTitle: true, matchedAlias: alias };
    }
  }

  const descNorm = normalizeYouTubeText(description);
  const descDigraph = normalizeYouTubeGermanDigraphText(description);
  const descConn = normalizeTextKeepingPairConnectors(description);
  const descDigraphConn = normalizeDigraphKeepingPairConnectors(description);

  for (const alias of validAliases) {
    const tokens = normalizeYouTubeText(alias).split(' ').filter(Boolean);
    const digraphTokens = normalizeYouTubeGermanDigraphText(alias).split(' ').filter(Boolean);
    if (
      matchesAliasInNormalizedText(tokens, descNorm, descConn) ||
      matchesAliasInNormalizedText(digraphTokens, descDigraph, descDigraphConn)
    ) {
      return { matched: true, inTitle: false, matchedAlias: alias };
    }
  }

  return { matched: false, inTitle: false, matchedAlias: null };
}

/** Prüft, ob Titel, Beschreibung, Kanal oder Tags einen WCS-Kontext enthalten. */
export function hasWcsContextSignal(
  title: string,
  description: string,
  channelTitle: string,
  tags: string[] = [],
): boolean {
  const combined = normalizeYouTubeText(`${title} ${channelTitle} ${tags.join(' ')} ${description.slice(0, 600)}`);
  return WCS_CONTEXT_RE.test(combined);
}

/** Erkennt etablierte WCS-Event-/Video-Kanäle für einen leichten Qualitäts-Bonus. */
export function isTrustedWcsChannel(channelTitle: string): boolean {
  const norm = normalizeYouTubeText(channelTitle);
  if (!norm) return false;
  return TRUSTED_CHANNEL_PATTERNS.some((re) => re.test(norm));
}

function classifyFormatKind(title: string): ProVideoFormatKind {
  const norm = normalizeYouTubeText(title);
  if (RECAP_OR_CLASS_RE.test(norm)) return 'recap';
  if (CHOREO_STRONG_RE.test(norm)) return 'choreo';
  if (IMPROV_FORMAT_RE.test(norm)) return 'improv';
  if (/\bclassic\b/.test(norm)) return 'choreo';
  if (DEMO_FORMAT_RE.test(norm)) return 'demo';
  return 'other';
}

/**
 * Erzeugt eine Event+Jahr-Signatur (z. B. `budafest:2026`), um doppelte
 * Kamerawinkel derselben Show zwischen Slot 1 und Slot 2 auszuschließen.
 */
export function extractEventSignature(title: string, year: string): string | null {
  const norm = normalizeYouTubeText(title);
  const y = String(year || '').trim();
  if (!norm || !y) return null;

  for (const ev of KNOWN_WCS_EVENTS) {
    if (ev.pattern.test(norm)) return `${ev.slug}:${y}`;
  }

  const tokens = norm
    .split(' ')
    .filter((t) => t.length >= 4 && !/^\d+$/.test(t) && !STOP_SIGNATURE_TOKENS.has(t));
  if (tokens.length === 0) return null;
  return `${tokens.slice(0, 3).join('-')}:${y}`;
}

function computeTitleTokenOverlap(a: string, b: string): number {
  const toSet = (s: string) =>
    new Set(
      normalizeYouTubeText(s)
        .split(' ')
        .filter((t) => t.length >= 2 && !STOP_SIGNATURE_TOKENS.has(t) && !/^\d{4}$/.test(t)),
    );
  const setA = toSet(a);
  const setB = toSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const t of setA) {
    if (setB.has(t)) shared += 1;
  }
  return shared / Math.min(setA.size, setB.size);
}

/** Bewertet ein YouTube-Video anhand harter Gate-Filter und Dual-Scoring (`recent` / `classic`). */
export function evaluateYouTubeCandidate(
  video: ParsedYouTubeVideo,
  aliases: string[],
): ProVideoCandidateEvaluation {
  const rejectReasons: string[] = [];

  if (video.privacyStatus !== 'public') rejectReasons.push('not_public');
  if (video.uploadStatus && video.uploadStatus !== 'processed') rejectReasons.push('not_processed');
  if (!video.embeddable) rejectReasons.push('not_embeddable');
  if (video.durationSec === null || video.durationSec < MIN_DURATION_SEC) {
    rejectReasons.push('too_short');
  } else if (video.durationSec > MAX_DURATION_SEC) {
    rejectReasons.push('too_long');
  }

  const nameMatch = matchProNameInVideo(aliases, video.title, video.description);
  if (!nameMatch.matched) rejectReasons.push('pro_name_missing');

  const wcsContext = hasWcsContextSignal(video.title, video.description, video.channelTitle, video.tags);
  if (!wcsContext) rejectReasons.push('missing_wcs_context');

  const titleLower = video.title.toLowerCase();
  const titleNorm = normalizeYouTubeText(video.title);
  if (HARD_NEGATIVE_TITLE_RE.test(titleLower) || HARD_NEGATIVE_TITLE_RE.test(titleNorm)) {
    rejectReasons.push('negative_title_format');
  }

  const formatKind = classifyFormatKind(video.title);
  const trusted = isTrustedWcsChannel(video.channelTitle);
  const eventSignature = extractEventSignature(video.title, video.year);
  const eligible = rejectReasons.length === 0;

  if (!eligible) {
    return {
      video,
      eligible: false,
      rejectReasons,
      recentScore: 0,
      classicScore: 0,
      formatKind,
      eventSignature,
      isTrustedChannel: trusted,
      matchedName: nameMatch.matchedAlias,
      inTitle: nameMatch.inTitle,
      hasWcsContext: wcsContext,
    };
  }

  let engagement = 0;
  if (video.likeCount !== null) {
    engagement = 0.6 * Math.log10(video.likeCount + 1) + 0.4 * Math.log10(video.viewCount + 1);
    if (video.viewCount >= 300) {
      const ratio = video.likeCount / video.viewCount;
      // Gedeckelter Bonus (max +0.45 bei >= 4.5 % Like-Quote)
      engagement += Math.min(0.45, Math.max(0, ratio * 10));
    }
  } else {
    // Fallback bei ausgeblendetem likeCount ohne Null-Strafe (gedrosselt auf 0.78 gemäß FT-5)
    engagement = 0.78 * Math.log10(video.viewCount + 1);
  }

  let common = engagement;
  if (video.durationSec !== null) {
    if (video.durationSec >= SWEET_SPOT_MIN_SEC && video.durationSec <= SWEET_SPOT_MAX_SEC) {
      common += 0.35;
    } else if (video.durationSec >= 481 && video.durationSec <= MAX_DURATION_SEC) {
      common -= 0.35;
    }
  }

  common += nameMatch.inTitle ? 0.5 : -0.4;

  if (formatKind === 'recap') {
    common -= 1.2;
  } else if (formatKind === 'demo') {
    common += 0.15;
  } else if (HIGHLIGHT_BOOST_RE.test(titleNorm)) {
    common += 0.45;
    if (TOP_SIGNAL_RE.test(titleNorm)) common += 0.15;
  }

  if (trusted) common += 0.25;

  // Recent-Score (nur für Videos bis 24 Monate effektives Alter)
  let recentScore = 0;
  if (video.effectiveAgeMonths <= RECENT_MAX_AGE_MONTHS) {
    let freshnessBonus = 0.05;
    if (video.effectiveAgeMonths <= 12) freshnessBonus = 0.45;
    else if (video.effectiveAgeMonths <= 18) freshnessBonus = 0.25;

    const tractionProxy = video.likeCount !== null ? video.likeCount : video.viewCount * 0.02;
    const velocity = 0.25 * Math.log10(tractionProxy / Math.max(1, video.effectiveAgeMonths) + 1);
    const hdAdj = video.isHd ? 0.3 : -0.8;
    const lowViewsPenalty = video.viewCount < 150 ? -0.4 : 0;

    recentScore = Math.max(0.01, round2(common + freshnessBonus + velocity + hdAdj + lowViewsPenalty));
  }

  // Classic-Score (All-Time-Favorit)
  const numericYear = Number(video.year);
  const classicHdAdj = video.isHd ? 0.2 : Number.isFinite(numericYear) && numericYear <= 2014 ? 0 : -0.35;
  const vintageBonus = video.effectiveAgeMonths >= CLASSIC_PREFERRED_MIN_AGE_MONTHS ? 0.35 : 0;
  const classicScore = Math.max(0.01, round2(common + classicHdAdj + vintageBonus));

  return {
    video,
    eligible: true,
    rejectReasons: [],
    recentScore,
    classicScore,
    formatKind,
    eventSignature,
    isTrustedChannel: trusted,
    matchedName: nameMatch.matchedAlias,
    inTitle: nameMatch.inTitle,
    hasWcsContext: wcsContext,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toHighlight(ev: ProVideoCandidateEvaluation, kind: 'recent' | 'classic'): ProVideoHighlight {
  const entry: ProVideoHighlight = {
    title: ev.video.title,
    url: ev.video.url,
    year: ev.video.year,
    kind,
  };
  if (ev.video.durationLabel) entry.duration = ev.video.durationLabel;
  return entry;
}

function isDuplicateEventOrTitle(a: ProVideoCandidateEvaluation, b: ProVideoCandidateEvaluation): boolean {
  if (a.video.videoId === b.video.videoId) return true;
  if (a.eventSignature && b.eventSignature && a.eventSignature === b.eventSignature) return true;
  return computeTitleTokenOverlap(a.video.title, b.video.title) > 0.7;
}

function hasFormatContrast(a: ProVideoFormatKind, b: ProVideoFormatKind): boolean {
  return (a === 'choreo' && b === 'improv') || (a === 'improv' && b === 'choreo');
}

/**
 * Wählt aus bewerteten Kandidaten optimal `1× recent` + `1× classic`
 * inkl. Anti-Duplikat-, Format-Kontrast- und adaptiver 2.-Such-Entscheidung (`YT-E3`).
 */
export function selectBestVideoHighlights(
  evaluations: ProVideoCandidateEvaluation[],
): ProVideoSelectionResult {
  const eligible = evaluations.filter((e) => e.eligible);

  // Slot 1: recent (≤ 24 Monate)
  const recentCandidates = eligible
    .filter((e) => e.recentScore > 0 && e.video.effectiveAgeMonths <= RECENT_MAX_AGE_MONTHS)
    .sort((a, b) => b.recentScore - a.recentScore || b.video.viewCount - a.video.viewCount);
  const recent = recentCandidates[0] || null;

  // Slot 2: classic (All-Time, bevorzugt ≥ 18 Monate oder ≥ 2× Traktion)
  let classic: ProVideoCandidateEvaluation | null = null;
  let bestClassicRank = -Infinity;

  for (const cand of eligible) {
    if (recent && isDuplicateEventOrTitle(recent, cand)) continue;

    const isOldEnough = cand.video.effectiveAgeMonths >= CLASSIC_PREFERRED_MIN_AGE_MONTHS;
    const muchStrongerTraction =
      !recent ||
      cand.video.viewCount >= recent.video.viewCount * 2 ||
      (cand.video.likeCount !== null &&
        recent.video.likeCount !== null &&
        recent.video.likeCount > 0 &&
        cand.video.likeCount >= recent.video.likeCount * 2);

    if (!isOldEnough && !muchStrongerTraction) {
      // Ohne Alter und ohne starke Traktion lieber kein künstlicher "Klassiker".
      const hasStrongModernSignal =
        cand.video.viewCount >= 1000 || (cand.video.likeCount !== null && cand.video.likeCount >= 25);
      if (!hasStrongModernSignal) continue;
    }

    const contrastBonus = recent && hasFormatContrast(recent.formatKind, cand.formatKind) ? 0.45 : 0;
    const modernPenalty = isOldEnough ? 0 : muchStrongerTraction ? -0.15 : -0.45;
    const rankScore = cand.classicScore + contrastBonus + modernPenalty;
    if (rankScore > bestClassicRank) {
      bestClassicRank = rankScore;
      classic = cand;
    }
  }

  // Fallback ohne recent: wenigstens stärkstes eligible-Video als classic aufnehmen
  const highlights: ProVideoHighlight[] = [];
  if (recent) highlights.push(toHighlight(recent, 'recent'));
  if (classic) highlights.push(toHighlight(classic, 'classic'));

  const recentStrong =
    recent !== null &&
    recent.recentScore >= 3.2 &&
    recent.video.viewCount >= 500 &&
    recent.formatKind !== 'recap';
  const classicStrong =
    classic !== null &&
    classic.classicScore >= 3.6 &&
    classic.video.effectiveAgeMonths >= CLASSIC_PREFERRED_MIN_AGE_MONTHS &&
    classic.video.viewCount >= 2000 &&
    classic.formatKind !== 'recap';

  let needsSecondSearch: ProVideoSelectionResult['needsSecondSearch'] = 'none';
  if (!recentStrong && !classicStrong) needsSecondSearch = 'both';
  else if (!recentStrong) needsSecondSearch = 'recent';
  else if (!classicStrong) needsSecondSearch = 'classic';

  return {
    recent,
    classic,
    highlights,
    needsSecondSearch,
  };
}

/** Erzeugt gezielte YouTube-Suchanfragen (primär + adaptiver Nachschub für Slot 1/2). */
export function buildProYouTubeSearchQueries(
  displayName: string,
  aliases: string[] = [],
): ProYouTubeSearchQueries {
  const cleanName = String(displayName || '').trim();
  const displayNorm = normalizeYouTubeText(cleanName);
  const altAlias =
    aliases.find((a) => {
      const n = normalizeYouTubeText(a);
      return n !== displayNorm && n.split(' ').filter(Boolean).length >= 2;
    }) || null;

  return {
    primary: `"${cleanName}" West Coast Swing`,
    recent: `${cleanName} WCS`,
    classic: `"${cleanName}" West Coast Swing`,
    aliasFallback: altAlias ? `"${altAlias}" West Coast Swing` : null,
  };
}

/** Prüft ein bestehendes `ProVideoHighlight` gegen das Live-Ergebnis aus `videos.list`. */
export function auditExistingVideoHighlight(
  slug: string,
  name: string,
  existingIndex: number,
  highlight: ProVideoHighlight,
  rawVideo: YouTubeVideoRaw | undefined,
  aliases: string[],
  now: Date = new Date(),
): ProVideoAuditEntry {
  const videoId = extractYouTubeVideoId(highlight.url);
  const base: ProVideoAuditEntry = {
    slug,
    name,
    existingIndex,
    title: highlight.title,
    url: highlight.url,
    kind: highlight.kind,
    year: highlight.year,
    videoId,
    status: 'ok',
    issues: [],
  };

  if (!videoId) {
    return { ...base, status: 'invalid_url', issues: ['invalid_youtube_url'] };
  }
  if (!rawVideo) {
    return { ...base, status: 'not_found', issues: ['video_not_found_or_deleted'] };
  }

  const parsed = parseYouTubeVideoItem(rawVideo, now);
  if (!parsed) {
    return { ...base, status: 'not_found', issues: ['video_unparseable'] };
  }

  const evaluation = evaluateYouTubeCandidate(parsed, aliases);
  const issues: string[] = [];
  let status: ProVideoAuditStatus = 'ok';

  if (parsed.privacyStatus !== 'public') {
    status = 'not_public';
    issues.push(`privacy:${parsed.privacyStatus || 'unknown'}`);
  } else if (!parsed.embeddable) {
    status = 'not_embeddable';
    issues.push('not_embeddable');
  } else if (parsed.durationSec === null || parsed.durationSec < MIN_DURATION_SEC) {
    status = 'too_short';
    issues.push(`too_short:${parsed.durationSec ?? 0}s`);
  } else if (parsed.durationSec > MAX_DURATION_SEC) {
    status = 'too_long';
    issues.push(`too_long:${parsed.durationSec}s`);
  } else if (evaluation.rejectReasons.includes('negative_title_format')) {
    status = 'negative_format';
    issues.push('negative_title_format');
  }

  if (evaluation.rejectReasons.includes('pro_name_missing')) issues.push('pro_name_missing');
  if (evaluation.rejectReasons.includes('missing_wcs_context')) issues.push('missing_wcs_context');
  if (evaluation.formatKind === 'recap') issues.push('is_recap');
  if (!parsed.isHd && Number(parsed.year) > 2014) issues.push('sd_quality');
  if (evaluation.matchedName && !evaluation.inTitle) issues.push('pro_name_not_in_title');
  if (highlight.kind === 'classic' && Number(parsed.year) >= now.getUTCFullYear() - 1) {
    issues.push('classic_is_recent_year');
  }
  if (highlight.kind === 'recent' && parsed.effectiveAgeMonths > RECENT_MAX_AGE_MONTHS) {
    issues.push('recent_older_than_24m');
  }

  return {
    ...base,
    status,
    issues,
    parsed,
    evaluation,
  };
}

/**
 * Verifizierte Zusatz-Aliase für die YouTube-Suche und das Titel-Matching
 * (Ergebnisse aus dem Live-Audit & Dry-Run vom 30.12.2026).
 */
const PRO_YOUTUBE_EXTRA_ALIASES: Record<string, readonly string[]> = {
  'kenneth-rutland': ['KP Rutland'],
  'kp-rutland': ['Kenneth Rutland'],
  'alex-glover': ['Alexander Glover'],
  'maina-vila-cobarsi': ['Maina Villa Cobarsi'],
};

/**
 * Baut alle vollständigen Such- und Match-Aliase (≥ 2 Wörter) für einen Pro:
 * `displayName`, WSDC-/Geburtsnamen-Aliase (`getProWsdcSearchAliases`),
 * `curatedName` (inkl. gesplitteter Bindestrich-Nachnamen wie
 * `Conny Leban-Ibrakovic` → `Conny Leban`, `Conny Ibrakovic`) sowie
 * verifizierte YouTube-Sonderfälle (`PRO_YOUTUBE_EXTRA_ALIASES`).
 */
export function buildProYouTubeAliases(
  slug: string,
  displayName: string,
  curatedName?: string,
): string[] {
  const targetSlug = String(slug || '').trim().toLowerCase();
  const seen = new Set<string>();
  const out: string[] = [];

  const add = (raw: string | undefined) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const norm = normalizeYouTubeText(clean);
    if (norm.split(' ').filter(Boolean).length < 2) return;
    if (seen.has(norm)) return;
    seen.add(norm);
    out.push(clean);
  };

  for (const a of getProWsdcSearchAliases(targetSlug, displayName)) add(a);
  if (curatedName) {
    add(curatedName);
    const parts = curatedName.trim().split(/\s+/);
    if (parts.length >= 2) {
      const first = parts[0];
      const last = parts[parts.length - 1];
      if (last.includes('-')) {
        for (const sub of last.split('-')) {
          if (sub.trim().length >= 2) add(`${first} ${sub.trim()}`);
        }
      }
    }
  }
  const extra = PRO_YOUTUBE_EXTRA_ALIASES[targetSlug];
  if (extra) {
    for (const a of extra) add(a);
  }
  return out;
}

export interface DecideVideoHighlightUpdateParams {
  existingHighlights: ProVideoHighlight[];
  existingEvaluationsById: Map<string, ProVideoCandidateEvaluation>;
  proposedSelection: ProVideoSelectionResult;
  videosSyncedAt: string;
  forceFresh?: boolean;
}

export interface DecideVideoHighlightUpdateResult {
  highlights: ProVideoHighlight[];
  changed: boolean;
  reason: string;
}

function normalizeHighlightArray(list: ProVideoHighlight[]): ProVideoHighlight[] {
  return list.map((h) => {
    const out: ProVideoHighlight = {
      title: String(h.title || '').trim(),
      url: String(h.url || '').trim(),
    };
    const year = String(h.year || '').trim();
    const duration = String(h.duration || '').trim();
    if (year) out.year = year;
    if (h.kind === 'recent' || h.kind === 'classic') out.kind = h.kind;
    if (duration) out.duration = duration;
    return out;
  });
}

function highlightsEqual(a: ProVideoHighlight[], b: ProVideoHighlight[]): boolean {
  return JSON.stringify(normalizeHighlightArray(a)) === JSON.stringify(normalizeHighlightArray(b));
}

function keepWithDurationBackfill(
  h: ProVideoHighlight,
  ev: ProVideoCandidateEvaluation | null,
): ProVideoHighlight {
  if (!ev || h.duration || !ev.video.durationLabel) return h;
  return { ...h, duration: ev.video.durationLabel };
}

/**
 * Entscheidet gemäß `YT-E4`, ob Bestands-Videos frisch ersetzt (Erst-Rollout / `--fresh`)
 * oder per Anti-Churn-Hysterese (≥ +25 %, Defekt, `recent > 24 Monate`, fehlende Dauer)
 * behalten bzw. aktualisiert werden.
 */
export function decideVideoHighlightUpdate(
  params: DecideVideoHighlightUpdateParams,
): DecideVideoHighlightUpdateResult {
  const {
    existingHighlights,
    existingEvaluationsById,
    proposedSelection,
    videosSyncedAt,
    forceFresh = false,
  } = params;

  const isFreshRollout = !String(videosSyncedAt || '').trim() || forceFresh;

  const checkExisting = (h: ProVideoHighlight | undefined) => {
    if (!h) return { highlight: null as ProVideoHighlight | null, ev: null as ProVideoCandidateEvaluation | null, healthy: false };
    const id = extractYouTubeVideoId(h.url);
    if (!id) return { highlight: h, ev: null, healthy: false };
    const ev = existingEvaluationsById.get(id) || null;
    if (!ev) return { highlight: h, ev: null, healthy: false };
    return { highlight: h, ev, healthy: ev.eligible };
  };

  if (isFreshRollout) {
    if (proposedSelection.highlights.length > 0) {
      const next = normalizeHighlightArray(proposedSelection.highlights);
      return {
        highlights: next,
        changed: !highlightsEqual(existingHighlights, next),
        reason: forceFresh ? 'force_fresh' : 'fresh_rollout',
      };
    }

    // Niemals gesunde Bestands-Videos löschen, wenn die Suche leer blieb.
    const kept: ProVideoHighlight[] = [];
    for (const h of existingHighlights) {
      const st = checkExisting(h);
      if (st.healthy) kept.push(keepWithDurationBackfill(h, st.ev));
    }
    const next = normalizeHighlightArray(kept);
    const changed = !highlightsEqual(existingHighlights, next);
    return {
      highlights: next,
      changed,
      reason: changed ? 'dropped_broken_on_empty_search' : 'kept_healthy_on_empty_search',
    };
  }

  // Wöchentlicher Dauerbetrieb mit Anti-Churn-Hysterese (≥ +25 %)
  const existingRecent = existingHighlights.find((h) => h.kind === 'recent');
  const existingClassic = existingHighlights.find((h) => h.kind === 'classic');
  const recentState = checkExisting(existingRecent);
  const classicState = checkExisting(existingClassic);

  const reasons: string[] = [];
  const next: ProVideoHighlight[] = [];
  const chosenIds = new Set<string>();

  // Slot 1: recent
  const propRecent = proposedSelection.recent;
  if (!recentState.highlight || !recentState.healthy) {
    if (propRecent) {
      next.push(toHighlight(propRecent, 'recent'));
      chosenIds.add(propRecent.video.videoId);
      reasons.push(recentState.highlight ? 'recent_repaired' : 'recent_filled');
    }
  } else if (recentState.ev && recentState.ev.video.effectiveAgeMonths > RECENT_MAX_AGE_MONTHS) {
    if (propRecent) {
      next.push(toHighlight(propRecent, 'recent'));
      chosenIds.add(propRecent.video.videoId);
      reasons.push('recent_expired');
    } else {
      next.push(keepWithDurationBackfill(recentState.highlight, recentState.ev));
      chosenIds.add(recentState.ev.video.videoId);
      reasons.push('recent_kept_no_replacement');
    }
  } else if (
    propRecent &&
    recentState.ev &&
    propRecent.video.videoId !== recentState.ev.video.videoId &&
    propRecent.recentScore >= recentState.ev.recentScore * 1.25
  ) {
    next.push(toHighlight(propRecent, 'recent'));
    chosenIds.add(propRecent.video.videoId);
    reasons.push('recent_upgraded_25pct');
  } else if (recentState.ev) {
    const kept = keepWithDurationBackfill(recentState.highlight, recentState.ev);
    if (!recentState.highlight.duration && kept.duration) reasons.push('recent_duration_backfilled');
    next.push(kept);
    chosenIds.add(recentState.ev.video.videoId);
  }

  // Slot 2: classic
  const propClassic =
    proposedSelection.classic && !chosenIds.has(proposedSelection.classic.video.videoId)
      ? proposedSelection.classic
      : null;

  if (!classicState.highlight || !classicState.healthy) {
    if (propClassic) {
      next.push(toHighlight(propClassic, 'classic'));
      chosenIds.add(propClassic.video.videoId);
      reasons.push(classicState.highlight ? 'classic_repaired' : 'classic_filled');
    }
  } else if (classicState.ev && chosenIds.has(classicState.ev.video.videoId)) {
    if (propClassic) {
      next.push(toHighlight(propClassic, 'classic'));
      chosenIds.add(propClassic.video.videoId);
      reasons.push('classic_deduped');
    }
  } else if (
    propClassic &&
    classicState.ev &&
    propClassic.video.videoId !== classicState.ev.video.videoId &&
    propClassic.classicScore >= classicState.ev.classicScore * 1.25
  ) {
    next.push(toHighlight(propClassic, 'classic'));
    chosenIds.add(propClassic.video.videoId);
    reasons.push('classic_upgraded_25pct');
  } else if (classicState.ev) {
    const kept = keepWithDurationBackfill(classicState.highlight, classicState.ev);
    if (!classicState.highlight.duration && kept.duration) reasons.push('classic_duration_backfilled');
    next.push(kept);
    chosenIds.add(classicState.ev.video.videoId);
  }

  const normalized = normalizeHighlightArray(next);
  return {
    highlights: normalized,
    changed: !highlightsEqual(existingHighlights, normalized),
    reason: reasons.length > 0 ? reasons.join(',') : 'anti_churn_kept',
  };
}

