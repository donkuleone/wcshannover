/**
 * Reine Logik für den Embed-Baukasten auf `/veranstalter/` (sugarpush.dance):
 * fiktive Beispiel-Events (Midnight Swing & River City WCS), Beispieldaten,
 * Snippet-Generatoren und das Vorschau-Dokument (iframe `srcdoc`).
 * Keine echten Events/IDs – Platzhalter sind bewusst fiktiv.
 */

export type EmbedFormat = 'link' | 'nudge' | 'board';
export type EmbedVariant = 'webcomponent' | 'loader';
export type EmbedLang = 'de' | 'en';
export type EmbedTheme = 'auto' | 'light' | 'dark';
export type NudgeShow = 'all' | 'tickets' | 'partners';
export type ExampleEventId = 'midnight' | 'rivercity';

export interface ExampleEvent {
  id: ExampleEventId;
  name: string;
  place: { de: string; en: string };
  dateLabel: { de: string; en: string };
  eventId: string;
  slug: string;
  /** Passendes Theme der fiktiven Beispiel-Website. */
  theme: 'dark' | 'light';
}

export const EXAMPLE_EVENTS: Record<ExampleEventId, ExampleEvent> = {
  midnight: {
    id: 'midnight',
    name: 'Midnight Swing',
    place: { de: 'Beispielstadt', en: 'Example City' },
    dateLabel: { de: '12.–14. Februar 2027', en: 'Feb 12–14, 2027' },
    eventId: 'ev-midnight-swing',
    slug: 'midnight-swing',
    theme: 'dark',
  },
  rivercity: {
    id: 'rivercity',
    name: 'River City WCS',
    place: { de: 'Beispiel-Wochenende', en: 'Example Weekend' },
    dateLabel: { de: '4.–6. Juni 2027', en: 'Jun 4–6, 2027' },
    eventId: 'ev-river-city-wcs',
    slug: 'river-city-wcs',
    theme: 'light',
  },
};

export const SCRIPT_URL = 'https://sugarpush.dance/embed/board.js';

export function exampleEventUrl(ex: ExampleEvent, lang: EmbedLang): string {
  return `https://sugarpush.dance/${lang === 'de' ? 'de/' : ''}events/${ex.slug}/#board`;
}

export interface PreviewPost {
  id: string;
  boardType: 'ticket' | 'pairup';
  direction: 'offer' | 'seek';
  ticketKind: '' | 'single' | 'couple_part' | 'party';
  role: 'leader' | 'follower' | 'any';
  level: string;
  price: string;
  note: string;
  displayName: string;
}

/** Fiktive Beispiel-Pinnwand (2 Ticket-Angebote, 3 Partnergesuche, 1 Ticket-Gesuch). */
export function samplePosts(lang: EmbedLang): PreviewPost[] {
  const de = lang === 'de';
  return [
    {
      id: 'demo-1',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'single',
      role: 'leader',
      level: 'Intermediate',
      price: '135 €',
      note: de ? 'Muss leider absagen – Umschreibung über den Veranstalter.' : 'Sadly cannot make it – transfer via the organizer.',
      displayName: 'Alex',
    },
    {
      id: 'demo-2',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'couple_part',
      role: 'follower',
      level: 'Advanced',
      price: '120 €',
      note: de ? 'Partner:in ist verletzt, Ticket zum Originalpreis.' : 'Partner injured, ticket at face value.',
      displayName: 'Sam',
    },
    {
      id: 'demo-3',
      boardType: 'pairup',
      direction: 'seek',
      ticketKind: '',
      role: 'leader',
      level: 'Intermediate',
      price: '',
      note: de ? 'Suche Leader zum gemeinsamen Anmelden.' : 'Looking for a Leader to register together.',
      displayName: 'Robin',
    },
    {
      id: 'demo-4',
      boardType: 'pairup',
      direction: 'seek',
      ticketKind: '',
      role: 'leader',
      level: 'Novice',
      price: '',
      note: '',
      displayName: 'Charlie',
    },
    {
      id: 'demo-5',
      boardType: 'pairup',
      direction: 'seek',
      ticketKind: '',
      role: 'leader',
      level: 'Advanced',
      price: '',
      note: de ? 'Gerne auch spontan!' : 'Spontaneous is fine!',
      displayName: 'Jules',
    },
    {
      id: 'demo-6',
      boardType: 'ticket',
      direction: 'seek',
      ticketKind: 'single',
      role: 'any',
      level: '',
      price: '',
      note: de ? 'Suche ein Ticket, Rolle egal.' : 'Looking for a ticket, any role.',
      displayName: 'Mika',
    },
  ];
}

export interface EmbedConfig {
  format: EmbedFormat;
  variant: EmbedVariant;
  eventId: string;
  eventUrl: string;
  lang: EmbedLang;
  theme: EmbedTheme;
  limit: string;
  showDisclaimer: boolean;
  nudgeShow: NudgeShow;
  nudgeMin: string;
}

function cleanInt(raw: string, fallback: string, min: number, max: number): string {
  const t = raw.trim();
  if (!/^\d+$/.test(t)) return fallback;
  const n = Number(t);
  if (n < min) return fallback;
  return String(Math.min(max, n));
}

/** Attribut-Liste des Embeds (ohne `preview`), Reihenfolge wie dokumentiert. */
export function embedAttributes(cfg: EmbedConfig): Array<[string, string]> {
  const attrs: Array<[string, string]> = [];
  if (cfg.format === 'nudge') {
    attrs.push(['mode', 'nudge']);
    attrs.push(['show', cfg.nudgeShow]);
    attrs.push(['min', cleanInt(cfg.nudgeMin, '1', 1, 99)]);
  }
  attrs.push(['event-id', cfg.eventId.trim()]);
  attrs.push(['event-url', cfg.eventUrl.trim()]);
  attrs.push(['lang', cfg.lang]);
  attrs.push(['theme', cfg.theme]);
  if (cfg.format === 'board') {
    attrs.push(['limit', cleanInt(cfg.limit, '3', 1, 20)]);
    if (!cfg.showDisclaimer) attrs.push(['show-disclaimer', 'false']);
  }
  return attrs;
}

function escAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** Markup des Embeds (Web Component oder DIV-Loader), optional mit `preview`. */
export function embedMarkup(cfg: EmbedConfig, opts: { preview?: boolean } = {}): string {
  const attrs = embedAttributes(cfg);
  if (cfg.variant === 'loader') {
    const lines = attrs.map(([k, v]) => `  data-${k}="${escAttr(v)}"`);
    if (opts.preview) lines.push('  data-preview');
    return `<div\n  data-sugarpush-board\n${lines.join('\n')}\n></div>`;
  }
  const lines = attrs.map(([k, v]) => `  ${k}="${escAttr(v)}"`);
  if (opts.preview) lines.push('  preview');
  return `<sugarpush-board\n${lines.join('\n')}\n></sugarpush-board>`;
}

/** Vollständiges, kopierbares Snippet. */
export function buildSnippet(cfg: EmbedConfig): string {
  if (cfg.format === 'link') return buildLinkHtml(cfg);
  const script = `<script src="${SCRIPT_URL}" async></script>`;
  const markup = embedMarkup(cfg);
  return cfg.variant === 'loader' ? `${markup}\n${script}` : `${script}\n${markup}`;
}

export function buildLinkHtml(cfg: Pick<EmbedConfig, 'eventUrl' | 'lang'>): string {
  const text =
    cfg.lang === 'de' ? 'Warteliste oder Ticket abzugeben? Zur Community-Pinnwand' : 'Waitlist or ticket to pass on? Visit the community board';
  return `<a href="${escAttr(cfg.eventUrl.trim())}" target="_blank" rel="noopener">${text} ↗</a>`;
}

export function buildLinkText(cfg: Pick<EmbedConfig, 'eventUrl' | 'lang'>): string {
  const url = cfg.eventUrl.trim();
  return cfg.lang === 'de'
    ? `Auf der Warteliste oder Ticket abzugeben?\nHier findet ihr unsere sachliche Community-Pinnwand (Bezahlung & Umschreibung bleiben komplett bei uns):\n${url}`
    : `On the waitlist or passing on a ticket?\nUse our neutral community board (payment & name transfer stay 100% with us):\n${url}`;
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export type PreviewDataMode = 'sample' | 'live';

/**
 * Dokument für den Vorschau-iframe (`srcdoc`): fiktive Event-Seite + das echte, generierte Snippet
 * (mit `preview`-Attribut → kein Tracking, Klicks deaktiviert; Beispieldaten ohne Netzwerkzugriff).
 */
export function buildPreviewDocument(
  cfg: EmbedConfig,
  ex: ExampleEvent,
  opts: { dark: boolean; data: PreviewDataMode; scriptSrc?: string },
): string {
  const de = cfg.lang === 'de';
  const dark = opts.dark;
  const bg = dark ? '#090d14' : '#f8fafc';
  const fg = dark ? '#f1f5f9' : '#0f172a';
  const muted = dark ? '#94a3b8' : '#475569';
  const card = dark ? '#111827' : '#ffffff';
  const border = dark ? '#1f2937' : '#e2e8f0';
  const accent = dark ? '#fbbf24' : '#0d9488';
  const scriptSrc = opts.scriptSrc ?? SCRIPT_URL;

  let body: string;
  if (cfg.format === 'link') {
    body = `<a class="callout" href="#" onclick="return false">${de ? 'Warteliste oder Ticket abzugeben? Zur Community-Pinnwand' : 'Waitlist or ticket to pass on? Visit the community board'} ↗</a>`;
  } else {
    const markup = embedMarkup(cfg, { preview: true });
    const dataScript =
      opts.data === 'sample' ? `<script>window.__SPB_PREVIEW_POSTS=${jsonForScript(samplePosts(cfg.lang))};</script>` : '';
    const loadScript = `<script src="${escAttr(scriptSrc)}"></script>`;
    body = cfg.variant === 'loader' ? `${markup}${dataScript}${loadScript}` : `${dataScript}${loadScript}${markup}`;
  }

  return `<!doctype html><html lang="${cfg.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}html{color-scheme:${dark ? 'dark' : 'light'}}
body{margin:0;padding:18px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:${bg};color:${fg};line-height:1.5}
.site{max-width:640px;margin:0 auto}
.brand{font-weight:800;letter-spacing:.06em;text-transform:uppercase;font-size:13px;color:${accent}}
h1{margin:4px 0 2px;font-size:22px}
.meta{font-size:13px;color:${muted};margin-bottom:14px}
.card{background:${card};border:1px solid ${border};border-radius:14px;padding:16px}
.row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
.status{font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;background:${dark ? 'rgba(251,191,36,.18)' : '#fef3c7'};color:${dark ? '#fde68a' : '#92400e'}}
.btn{display:block;width:100%;text-align:center;padding:11px 14px;border-radius:10px;font-weight:700;font-size:14px;background:${accent};color:${dark ? '#1c1303' : '#fff'};border:0;margin-bottom:10px}
.callout{display:inline-block;margin-top:2px;font-size:13px;font-weight:700;color:${accent};text-decoration:underline}
.fine{font-size:11px;color:${muted};margin-top:12px}
</style></head><body><div class="site">
<div class="brand">${escAttr(ex.name)}</div>
<h1>${de ? 'Anmeldung' : 'Registration'}</h1>
<div class="meta">${escAttr(ex.dateLabel[cfg.lang])} · ${escAttr(ex.place[cfg.lang])} · ${de ? 'fiktives Beispiel' : 'fictional example'}</div>
<div class="card">
<div class="row"><strong>Full Weekend Pass</strong><span class="status">${de ? 'Ausverkauft · Warteliste' : 'Sold out · Waitlist'}</span></div>
<div class="btn">${de ? 'Auf die Warteliste' : 'Join the waitlist'}</div>
${body}
</div>
<div class="fine">${de ? 'Vorschau mit Beispieldaten – Klicks sind deaktiviert.' : 'Preview with sample data – clicks are disabled.'}</div>
</div></body></html>`;
}
