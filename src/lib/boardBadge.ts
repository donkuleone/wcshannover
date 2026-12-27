/**
 * Pure TypeScript generator for live Community Board badges (SVG & PNG).
 *
 * Used by:
 * - Cloudflare Pages Functions (`functions/api/board-badge.png.ts` and `.svg.ts`)
 *   with ZERO npm/WASM runtime dependencies (`CompressionStream` + embedded glyph atlas).
 * - EmbedBuilder live preview (`src/components/EmbedBuilder.tsx`) for instant offline/sample previews.
 *
 * Supports:
 * - `layout`: `'1'` (compact 1-line pill) or `'2'` (2-line card with CTA pill)
 * - `theme`: `'light'` | `'dark'` (images cannot react to CSS `prefers-color-scheme`)
 * - `show`: `'all'` | `'tickets'` | `'partners'`
 * - `empty`: `'hint'` (neutral fallback message) | `'hide'` (1×1 transparent PNG / empty SVG)
 * - `lang`: `'de'` | `'en'` | `'fr'` | `'pl'`
 */
import { BADGE_FONTS, type BadgeFontName, type BadgeFontStyle } from './badgeFontAtlas.ts';

export type BadgeLayout = '1' | '2';
export type BadgeEmpty = 'hint' | 'hide';
export type BadgeTheme = 'light' | 'dark';
export type BadgeShow = 'all' | 'tickets' | 'partners';
export type BadgeLang = 'de' | 'en' | 'fr' | 'pl';

export interface BadgeOptions {
  eventId: string;
  lang: BadgeLang;
  theme: BadgeTheme;
  show: BadgeShow;
  layout: BadgeLayout;
  empty: BadgeEmpty;
}

export interface BadgePostLike {
  boardType: string;
  direction: string;
  role: string;
}

export interface BadgeCounts {
  tickets: number;
  tLeader: number;
  tFollower: number;
  pFollower: number;
  pLeader: number;
  pAny: number;
  partners: number;
}

export interface BadgeCopy {
  primary: string;
  secondary: string;
  brand: string;
  cta: string;
  isEmpty: boolean;
  altText: string;
}

export const BADGE_PNG_CACHE_CONTROL = 'public, max-age=300, stale-while-revalidate=600';

/** Valid 1×1 fully transparent PNG (67 bytes) for `empty=hide`. */
export const TRANSPARENT_1X1_PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89, 0x00, 0x00, 0x00, 0x0b, 0x49, 0x44, 0x41,
  0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00,
  0x00, 0x00, 0x00, 0x49, 0x45, 0x4e, 0x44, 0xae,
  0x42, 0x60, 0x82,
]);

export function parseBadgeParams(params: URLSearchParams): BadgeOptions {
  const eventId = (params.get('event-id') || params.get('eventId') || '').trim().slice(0, 120);
  const rawLang = (params.get('lang') || '').toLowerCase();
  const lang: BadgeLang =
    rawLang === 'de' || rawLang === 'fr' || rawLang === 'pl' ? rawLang : 'en';
  const theme: BadgeTheme = params.get('theme') === 'dark' ? 'dark' : 'light';
  const rawShow = params.get('show');
  const show: BadgeShow = rawShow === 'tickets' || rawShow === 'partners' ? rawShow : 'all';
  const layout: BadgeLayout = params.get('layout') === '2' ? '2' : '1';
  const empty: BadgeEmpty = params.get('empty') === 'hide' || params.get('hide-empty') === '1' ? 'hide' : 'hint';
  return { eventId, lang, theme, show, layout, empty };
}

/** Matches `nudgeCounts()` in `public/embed/board.js` 1:1. */
export function computeBadgeCounts(posts: readonly BadgePostLike[]): BadgeCounts {
  const c: BadgeCounts = {
    tickets: 0,
    tLeader: 0,
    tFollower: 0,
    pFollower: 0,
    pLeader: 0,
    pAny: 0,
    partners: 0,
  };
  for (const p of posts) {
    if (p.boardType === 'ticket') {
      if (p.direction !== 'offer') continue;
      c.tickets += 1;
      if (p.role === 'leader') c.tLeader += 1;
      else if (p.role === 'follower') c.tFollower += 1;
      continue;
    }
    if (p.boardType === 'pairup') {
      let self = p.role === 'leader' || p.role === 'follower' ? p.role : '';
      if (self && p.direction === 'seek') self = self === 'leader' ? 'follower' : 'leader';
      if (self === 'follower') c.pFollower += 1;
      else if (self === 'leader') c.pLeader += 1;
      else c.pAny += 1;
    }
  }
  c.partners = c.pFollower + c.pLeader + c.pAny;
  return c;
}

function ticketLabel(c: BadgeCounts, lang: BadgeLang, verbose: boolean): string {
  if (!verbose) {
    if (lang === 'de') return `${c.tickets} ${c.tickets === 1 ? 'Ticket' : 'Tickets'}`;
    if (lang === 'fr') return `${c.tickets} ${c.tickets === 1 ? 'billet' : 'billets'}`;
    if (lang === 'pl') return `${c.tickets} ${c.tickets === 1 ? 'bilet' : 'bilety'}`;
    return `${c.tickets} ${c.tickets === 1 ? 'ticket' : 'tickets'}`;
  }
  const roles: string[] = [];
  if (c.tLeader > 0) roles.push(`${c.tLeader} Leader`);
  if (c.tFollower > 0) roles.push(`${c.tFollower} Follower`);
  const base =
    lang === 'de'
      ? `${c.tickets} ${c.tickets === 1 ? 'Ticket' : 'Tickets'} zur Weitergabe`
      : lang === 'fr'
        ? `${c.tickets} ${c.tickets === 1 ? 'billet disponible' : 'billets disponibles'}`
        : lang === 'pl'
          ? `${c.tickets} ${c.tickets === 1 ? 'bilet dostępny' : 'bilety dostępne'}`
          : `${c.tickets} ${c.tickets === 1 ? 'ticket' : 'tickets'} available`;
  return roles.length > 0 ? `${base} (${roles.join(', ')})` : base;
}

function partnerLabel(c: BadgeCounts, lang: BadgeLang, verbose: boolean): string {
  if (!verbose) {
    if (lang === 'de') return `${c.partners} ${c.partners === 1 ? 'Partnergesuch' : 'Partnergesuche'}`;
    if (lang === 'fr') return `${c.partners} ${c.partners === 1 ? 'demande de duo' : 'demandes de duo'}`;
    if (lang === 'pl') return `${c.partners} ${c.partners === 1 ? 'ogłoszenie pary' : 'ogłoszenia par'}`;
    return `${c.partners} ${c.partners === 1 ? 'partner request' : 'partner requests'}`;
  }
  if (c.pFollower > 0 && c.pLeader === 0 && c.pAny === 0) {
    if (lang === 'de') return `${c.pFollower} Follower ${c.pFollower === 1 ? 'sucht' : 'suchen'} Leader`;
    if (lang === 'fr') return `${c.pFollower} Follower ${c.pFollower === 1 ? 'cherche' : 'cherchent'} un Leader`;
    if (lang === 'pl') return `${c.pFollower} Follower ${c.pFollower === 1 ? 'szuka' : 'szukają'} Leadera`;
    return `${c.pFollower} ${c.pFollower === 1 ? 'Follower seeks' : 'Followers seek'} Leader`;
  }
  if (c.pLeader > 0 && c.pFollower === 0 && c.pAny === 0) {
    if (lang === 'de') return `${c.pLeader} Leader ${c.pLeader === 1 ? 'sucht' : 'suchen'} Follower`;
    if (lang === 'fr') return `${c.pLeader} Leader ${c.pLeader === 1 ? 'cherche' : 'cherchent'} un Follower`;
    if (lang === 'pl') return `${c.pLeader} Leader ${c.pLeader === 1 ? 'szuka' : 'szukają'} Followera`;
    return `${c.pLeader} ${c.pLeader === 1 ? 'Leader seeks' : 'Leaders seek'} Follower`;
  }
  if (lang === 'de') return `${c.partners} ${c.partners === 1 ? 'Tänzer:in sucht' : 'Tänzer:innen suchen'} Partner:in`;
  if (lang === 'fr') return `${c.partners} ${c.partners === 1 ? 'danseur cherche' : 'danseurs cherchent'} un partenaire`;
  if (lang === 'pl') return `${c.partners} ${c.partners === 1 ? 'tancerz szuka' : 'tancerzy szuka'} partnera`;
  return `${c.partners} ${c.partners === 1 ? 'dancer seeks' : 'dancers seek'} a partner`;
}

export function buildBadgeCopy(
  counts: BadgeCounts,
  opts: Pick<BadgeOptions, 'lang' | 'show' | 'layout'>,
): BadgeCopy {
  const lang = opts.lang;
  const showTickets = opts.show !== 'partners' && counts.tickets > 0;
  const showPartners = opts.show !== 'tickets' && counts.partners > 0;
  const isEmpty = !showTickets && !showPartners;
  const brand = 'sugarpush.dance';
  const cta =
    lang === 'de'
      ? 'Zur Pinnwand ↗'
      : lang === 'fr'
        ? 'Voir le tableau ↗'
        : lang === 'pl'
          ? 'Otwórz tablicę ↗'
          : 'Open board ↗';
  const prefix =
    lang === 'de'
      ? 'Community-Pinnwand'
      : lang === 'fr'
        ? 'Tableau communautaire'
        : lang === 'pl'
          ? 'Tablica społeczności'
          : 'Community board';

  if (isEmpty) {
    const primary =
      lang === 'de'
        ? 'Warteliste oder Ticket abzugeben?'
        : lang === 'fr'
          ? 'Liste d’attente ou billet à revendre ?'
          : lang === 'pl'
            ? 'Lista oczekujących lub bilet do oddania?'
            : 'On the waitlist or passing on a ticket?';
    const secondary =
      lang === 'de'
        ? 'Community-Pinnwand · Tickets & Partnergesuche'
        : lang === 'fr'
          ? 'Tableau communautaire · Billets & partenaires'
          : lang === 'pl'
            ? 'Tablica społeczności · Bilety i partnerzy'
            : 'Community board · Tickets & partner requests';
    return {
      primary,
      secondary,
      brand,
      cta,
      isEmpty: true,
      altText: `${prefix}: ${primary}`,
    };
  }

  if (opts.layout === '1') {
    const parts: string[] = [];
    if (showTickets) parts.push(ticketLabel(counts, lang, false));
    if (showPartners) parts.push(partnerLabel(counts, lang, false));
    const primary = parts.join(' · ');
    return {
      primary,
      secondary: '',
      brand,
      cta,
      isEmpty: false,
      altText: `${prefix}: ${primary}`,
    };
  }

  // 2-line layout: rich headline + subtle metadata line
  const parts: string[] = [];
  if (showTickets) parts.push(ticketLabel(counts, lang, true));
  if (showPartners) parts.push(partnerLabel(counts, lang, true));
  const primary = parts.join(' · ');
  const secondary =
    lang === 'de'
      ? 'Community-Pinnwand · Ohne Login · sugarpush.dance'
      : lang === 'fr'
        ? 'Tableau communautaire · Sans compte · sugarpush.dance'
        : lang === 'pl'
          ? 'Tablica społeczności · Bez logowania · sugarpush.dance'
          : 'Community board · No login · sugarpush.dance';
  return {
    primary,
    secondary,
    brand,
    cta,
    isEmpty: false,
    altText: `${prefix}: ${primary}`,
  };
}

/** Logical (1x CSS px) dimensions of the badge. PNG is rendered at 2× retina resolution. */
export function getBadgeLogicalSize(layout: BadgeLayout, primaryText = '', secondaryText = ''): {
  width: number;
  height: number;
} {
  if (layout === '1') {
    const textW = measureTextWidth('bold24', primaryText) / 2;
    const brandW = measureTextWidth('regular22', 'sugarpush.dance ↗') / 2;
    // padding-left(14) + icon(16) + gap(8) + text + gap(18) + brand + padding-right(14)
    const width = Math.max(300, Math.min(620, Math.ceil(14 + 16 + 8 + textW + 20 + brandW + 14)));
    return { width, height: 40 };
  }
  const primaryW = measureTextWidth('bold24', primaryText) / 2;
  const secondaryW = measureTextWidth('regular22', secondaryText) / 2;
  const textMax = Math.max(primaryW, secondaryW);
  // padding-left(16) + icon(22) + gap(10) + text + gap(20) + cta(118) + padding-right(16)
  const width = Math.max(400, Math.min(680, Math.ceil(16 + 22 + 10 + textMax + 20 + 116 + 16)));
  return { width, height: 68 };
}

interface Palette {
  bg: string;
  border: string;
  primary: string;
  secondary: string;
  accent: string;
  ctaBg: string;
  ctaText: string;
  iconBg: string;
}

function getPalette(theme: BadgeTheme): Palette {
  if (theme === 'dark') {
    return {
      bg: '#0f1a20',
      border: '#14b8a6',
      primary: '#f1f5f9',
      secondary: '#cbd5e1',
      accent: '#5eead4',
      ctaBg: '#14b8a6',
      ctaText: '#0f1a20',
      iconBg: '#133038',
    };
  }
  return {
    bg: '#f0fdfa',
    border: '#0d9488',
    primary: '#0f172a',
    secondary: '#475569',
    accent: '#0f766e',
    ctaBg: '#0d9488',
    ctaText: '#ffffff',
    iconBg: '#ccfbf1',
  };
}

function escXml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderBoardBadgeSvg(copy: BadgeCopy, opts: BadgeOptions): string {
  if (copy.isEmpty && opts.empty === 'hide') {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1" viewBox="0 0 1 1"></svg>';
  }
  const p = getPalette(opts.theme);
  const { width, height } = getBadgeLogicalSize(opts.layout, copy.primary, copy.secondary);
  const fontStack = "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif";

  if (opts.layout === '1') {
    const r = 10;
    const brandText = `${copy.brand} ↗`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(copy.altText)}">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${r}" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5" stroke-opacity="0.55"/>
  <circle cx="22" cy="${height / 2}" r="7.5" fill="${p.iconBg}"/>
  <circle cx="22" cy="${height / 2}" r="3.2" fill="${p.border}"/>
  <text x="38" y="${height / 2 + 4.2}" fill="${p.primary}" font-family="${fontStack}" font-size="12" font-weight="700">${escXml(copy.primary)}</text>
  <text x="${width - 14}" y="${height / 2 + 4}" text-anchor="end" fill="${p.accent}" font-family="${fontStack}" font-size="11" font-weight="600">${escXml(brandText)}</text>
</svg>`;
  }

  // 2-line card layout
  const r = 12;
  const ctaW = 108;
  const ctaH = 30;
  const ctaX = width - 16 - ctaW;
  const ctaY = Math.round((height - ctaH) / 2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escXml(copy.altText)}">
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="${r}" fill="${p.bg}" stroke="${p.border}" stroke-width="1.5" stroke-opacity="0.55"/>
  <rect x="16" y="${Math.round((height - 26) / 2)}" width="26" height="26" rx="8" fill="${p.iconBg}"/>
  <circle cx="29" cy="${Math.round(height / 2)}" r="4.5" fill="${p.border}"/>
  <text x="52" y="29" fill="${p.primary}" font-family="${fontStack}" font-size="12.5" font-weight="700">${escXml(copy.primary)}</text>
  <text x="52" y="48" fill="${p.secondary}" font-family="${fontStack}" font-size="11" font-weight="400">${escXml(copy.secondary)}</text>
  <rect x="${ctaX}" y="${ctaY}" width="${ctaW}" height="${ctaH}" rx="8" fill="${p.ctaBg}"/>
  <text x="${ctaX + ctaW / 2}" y="${ctaY + 19}" text-anchor="middle" fill="${p.ctaText}" font-family="${fontStack}" font-size="11" font-weight="700">${escXml(copy.cta)}</text>
</svg>`;
}

// ---------------------------------------------------------------------------
// Pure TypeScript 2× Retina PNG Renderer (zero runtime dependencies)
// ---------------------------------------------------------------------------

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function measureTextWidth(fontName: BadgeFontName, text: string): number {
  const font: BadgeFontStyle = BADGE_FONTS[fontName];
  const fallbackAdv = Math.round(font.size * 0.55);
  let w = 0;
  for (const ch of text) {
    const g = font.glyphs[ch];
    w += g ? g[0] : fallbackAdv;
  }
  return w;
}

const glyphDecodeCache = new Map<string, Uint8Array>();

function decodeBase64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

const MISSING_GLYPH_FALLBACK: Record<string, string> = {
  à: 'a', â: 'a', ą: 'a', À: 'A', Â: 'A', Ą: 'A',
  ç: 'c', ć: 'c', Ç: 'C', Ć: 'C',
  é: 'e', è: 'e', ê: 'e', ë: 'e', ę: 'e', É: 'E', È: 'E', Ê: 'E', Ë: 'E', Ę: 'E',
  î: 'i', ï: 'i', Î: 'I', Ï: 'I',
  ł: 'l', Ł: 'L',
  ń: 'n', Ń: 'N',
  ô: 'o', ó: 'o', Ô: 'O', Ó: 'O',
  ś: 's', Ś: 'S',
  ù: 'u', û: 'u', ü: 'u', Ù: 'U', Û: 'U', Ü: 'U',
  ź: 'z', ż: 'z', Ź: 'Z', Ż: 'Z',
  '’': "'", '‘': "'", '«': '"', '»': '"',
};

function getGlyphAlpha(fontName: BadgeFontName, ch: string): {
  adv: number;
  ox: number;
  oy: number;
  gw: number;
  gh: number;
  alpha: Uint8Array | null;
} | null {
  const font: BadgeFontStyle = BADGE_FONTS[fontName];
  const resolved = font.glyphs[ch] ? ch : MISSING_GLYPH_FALLBACK[ch] || ch;
  const g = font.glyphs[resolved];
  if (!g) return null;
  const [adv, ox, oy, gw, gh, b64] = g;
  if (!gw || !gh || !b64) {
    return { adv, ox, oy, gw: 0, gh: 0, alpha: null };
  }
  const key = `${fontName}:${resolved}`;
  let alpha = glyphDecodeCache.get(key);
  if (!alpha) {
    const packed = decodeBase64ToBytes(b64);
    alpha = new Uint8Array(gw * gh);
    for (let i = 0; i < packed.length; i++) {
      const idx = i * 2;
      alpha[idx] = ((packed[i] >> 4) & 0x0f) * 17;
      if (idx + 1 < alpha.length) {
        alpha[idx + 1] = (packed[i] & 0x0f) * 17;
      }
    }
    glyphDecodeCache.set(key, alpha);
  }
  return { adv, ox, oy, gw, gh, alpha };
}

class RgbaCanvas {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  blendPixel(x: number, y: number, r: number, g: number, b: number, aNorm: number): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height || aNorm <= 0) return;
    const i = (y * this.width + x) * 4;
    const dstA = this.data[i + 3] / 255;
    const outA = aNorm + dstA * (1 - aNorm);
    if (outA <= 0) return;
    this.data[i] = Math.round((r * aNorm + this.data[i] * dstA * (1 - aNorm)) / outA);
    this.data[i + 1] = Math.round((g * aNorm + this.data[i + 1] * dstA * (1 - aNorm)) / outA);
    this.data[i + 2] = Math.round((b * aNorm + this.data[i + 2] * dstA * (1 - aNorm)) / outA);
    this.data[i + 3] = Math.round(outA * 255);
  }

  /** Anti-aliased signed-distance-field rounded rectangle with optional border. */
  drawRoundedRect(
    x: number,
    y: number,
    w: number,
    h: number,
    radius: number,
    fillHex: string,
    strokeHex?: string,
    strokeWidth = 0,
    strokeAlpha = 1,
  ): void {
    const [fr, fg, fb] = parseHex(fillHex);
    const [sr, sg, sb] = strokeHex ? parseHex(strokeHex) : [0, 0, 0];
    const x0 = Math.max(0, Math.floor(x - 1));
    const y0 = Math.max(0, Math.floor(y - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(x + w + 1));
    const y1 = Math.min(this.height - 1, Math.ceil(y + h + 1));
    const hw = w / 2;
    const hh = h / 2;
    const cx = x + hw;
    const cy = y + hh;
    const r = Math.min(radius, hw, hh);

    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dx = Math.abs(px + 0.5 - cx) - (hw - r);
        const dy = Math.abs(py + 0.5 - cy) - (hh - r);
        const ox = Math.max(dx, 0);
        const oy = Math.max(dy, 0);
        const dist = Math.hypot(ox, oy) + Math.min(Math.max(dx, dy), 0) - r;

        const fillCov = Math.max(0, Math.min(1, 0.5 - dist));
        if (fillCov > 0) this.blendPixel(px, py, fr, fg, fb, fillCov);

        if (strokeHex && strokeWidth > 0) {
          const half = strokeWidth / 2;
          const ringDist = Math.abs(dist + half) - half;
          const strokeCov = Math.max(0, Math.min(1, 0.5 - ringDist)) * strokeAlpha;
          if (strokeCov > 0) this.blendPixel(px, py, sr, sg, sb, strokeCov);
        }
      }
    }
  }

  drawCircle(cx: number, cy: number, radius: number, fillHex: string): void {
    const [r, g, b] = parseHex(fillHex);
    const x0 = Math.max(0, Math.floor(cx - radius - 1));
    const y0 = Math.max(0, Math.floor(cy - radius - 1));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + radius + 1));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + radius + 1));
    for (let py = y0; py <= y1; py++) {
      for (let px = x0; px <= x1; px++) {
        const dist = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) - radius;
        const cov = Math.max(0, Math.min(1, 0.5 - dist));
        if (cov > 0) this.blendPixel(px, py, r, g, b, cov);
      }
    }
  }

  drawText(
    fontName: BadgeFontName,
    text: string,
    startX: number,
    topY: number,
    colorHex: string,
    align: 'left' | 'right' | 'center' = 'left',
  ): void {
    const [cr, cg, cb] = parseHex(colorHex);
    const font = BADGE_FONTS[fontName];
    const fallbackAdv = Math.round(font.size * 0.55);
    const totalW = measureTextWidth(fontName, text);
    let penX = Math.round(
      align === 'right' ? startX - totalW : align === 'center' ? startX - totalW / 2 : startX,
    );
    const baseTop = Math.round(topY);

    for (const ch of text) {
      const g = getGlyphAlpha(fontName, ch);
      if (!g) {
        penX += fallbackAdv;
        continue;
      }
      if (g.alpha && g.gw > 0 && g.gh > 0) {
        for (let gy = 0; gy < g.gh; gy++) {
          const py = baseTop + g.oy + gy;
          for (let gx = 0; gx < g.gw; gx++) {
            const a = g.alpha[gy * g.gw + gx];
            if (a > 0) this.blendPixel(penX + g.ox + gx, py, cr, cg, cb, a / 255);
          }
        }
      }
      penX += g.adv;
    }
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length, false);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  const crc = crc32(out.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc, false);
  return out;
}

async function zlibDeflate(raw: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream('deflate');
  const writer = cs.writable.getWriter();
  const chunk = new Uint8Array(raw.byteLength);
  chunk.set(raw);
  const readPromise = new Response(cs.readable).arrayBuffer();
  await writer.write(chunk);
  await writer.close();
  return new Uint8Array(await readPromise);
}

async function encodePng(canvas: RgbaCanvas): Promise<Uint8Array> {
  const { width, height, data } = canvas;
  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter byte: None
    raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  }
  const compressed = await zlibDeflate(raw);

  const ihdr = new Uint8Array(13);
  const iv = new DataView(ihdr.buffer);
  iv.setUint32(0, width, false);
  iv.setUint32(4, height, false);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const cIhdr = pngChunk('IHDR', ihdr);
  const cIdat = pngChunk('IDAT', compressed);
  const cIend = pngChunk('IEND', new Uint8Array(0));

  const out = new Uint8Array(sig.length + cIhdr.length + cIdat.length + cIend.length);
  let off = 0;
  for (const part of [sig, cIhdr, cIdat, cIend]) {
    out.set(part, off);
    off += part.length;
  }
  return out;
}

/** Renders the badge as a crisp 2× Retina RGBA PNG (`Uint8Array`). */
export async function renderBoardBadgePng(copy: BadgeCopy, opts: BadgeOptions): Promise<Uint8Array> {
  if (copy.isEmpty && opts.empty === 'hide') {
    return TRANSPARENT_1X1_PNG;
  }
  const p = getPalette(opts.theme);
  const logical = getBadgeLogicalSize(opts.layout, copy.primary, copy.secondary);
  const scale = 2;
  const W = logical.width * scale;
  const H = logical.height * scale;
  const canvas = new RgbaCanvas(W, H);

  if (opts.layout === '1') {
    canvas.drawRoundedRect(1.5, 1.5, W - 3, H - 3, 20, p.bg, p.border, 3, 0.55);
    canvas.drawCircle(44, H / 2, 15, p.iconBg);
    canvas.drawCircle(44, H / 2, 6.4, p.border);
    const primaryTop = Math.round((H - BADGE_FONTS.bold24.lineHeight) / 2);
    canvas.drawText('bold24', copy.primary, 76, primaryTop, p.primary, 'left');
    const brandTop = Math.round((H - BADGE_FONTS.regular22.lineHeight) / 2);
    canvas.drawText('regular22', `${copy.brand} ↗`, W - 28, brandTop, p.accent, 'right');
  } else {
    canvas.drawRoundedRect(1.5, 1.5, W - 3, H - 3, 24, p.bg, p.border, 3, 0.55);
    canvas.drawRoundedRect(32, Math.round((H - 52) / 2), 52, 52, 16, p.iconBg);
    canvas.drawCircle(58, Math.round(H / 2), 9, p.border);

    canvas.drawText('bold24', copy.primary, 104, 34, p.primary, 'left');
    canvas.drawText('regular22', copy.secondary, 104, 74, p.secondary, 'left');

    const ctaW = 216;
    const ctaH = 60;
    const ctaX = W - 32 - ctaW;
    const ctaY = Math.round((H - ctaH) / 2);
    canvas.drawRoundedRect(ctaX, ctaY, ctaW, ctaH, 16, p.ctaBg);
    const ctaTop = ctaY + Math.round((ctaH - BADGE_FONTS.bold24.lineHeight) / 2);
    canvas.drawText('bold24', copy.cta, ctaX + ctaW / 2, ctaTop, p.ctaText, 'center');
  }

  return encodePng(canvas);
}
