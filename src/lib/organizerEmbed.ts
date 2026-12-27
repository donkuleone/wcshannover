/**
 * Reine Logik für den Embed-Baukasten auf `/veranstalter/` (sugarpush.dance):
 * fiktive Beispiel-Events (Midnight Swing & River City WCS), Beispieldaten,
 * Snippet-Generatoren und das Vorschau-Dokument (iframe `srcdoc`).
 * Keine echten Events/IDs – Platzhalter sind bewusst fiktiv.
 */

import {
  buildBadgeCopy,
  computeBadgeCounts,
  getBadgeLogicalSize,
  renderBoardBadgeSvg,
  type BadgeEmpty,
  type BadgeLayout,
  type BadgeOptions,
} from './boardBadge.ts';
import { formatBoardPostSummary } from './board.ts';

export type EmbedFormat = 'link' | 'badge' | 'nudge' | 'board';
export type EmbedVariant = 'webcomponent' | 'loader';
export type EmbedLang = 'de' | 'en' | 'fr' | 'pl';
export type EmbedTheme = 'auto' | 'light' | 'dark';
export type NudgeShow = 'all' | 'tickets' | 'partners';
export type ExampleEventId = 'midnight' | 'rivercity';
export type { BadgeEmpty, BadgeLayout };

export interface ExampleEvent {
  id: ExampleEventId;
  name: string;
  place: Record<EmbedLang, string>;
  dateLabel: Record<EmbedLang, string>;
  eventId: string;
  slug: string;
  /** Passendes Theme der fiktiven Beispiel-Website. */
  theme: 'dark' | 'light';
}

export const EXAMPLE_EVENTS: Record<ExampleEventId, ExampleEvent> = {
  midnight: {
    id: 'midnight',
    name: 'Midnight Swing',
    place: { de: 'Beispielstadt', en: 'Example City', fr: 'Ville exemple', pl: 'Przykładowe miasto' },
    dateLabel: {
      de: '12.–14. Februar 2027',
      en: 'Feb 12–14, 2027',
      fr: '12–14 février 2027',
      pl: '12–14 lutego 2027',
    },
    eventId: 'ev-midnight-swing',
    slug: 'midnight-swing',
    theme: 'dark',
  },
  rivercity: {
    id: 'rivercity',
    name: 'River City WCS',
    place: { de: 'Beispiel-Wochenende', en: 'Example Weekend', fr: 'Week-end exemple', pl: 'Przykładowy weekend' },
    dateLabel: {
      de: '4.–6. Juni 2027',
      en: 'Jun 4–6, 2027',
      fr: '4–6 juin 2027',
      pl: '4–6 czerwca 2027',
    },
    eventId: 'ev-river-city-wcs',
    slug: 'river-city-wcs',
    theme: 'light',
  },
};

export const SCRIPT_URL = 'https://sugarpush.dance/embed/board.js';

export function exampleEventUrl(ex: ExampleEvent, lang: EmbedLang): string {
  const prefix = lang === 'en' ? '' : `${lang}/`;
  return `https://sugarpush.dance/${prefix}events/${ex.slug}/#board`;
}

export interface PreviewPost {
  id: string;
  boardType: 'ticket' | 'pairup';
  direction: 'offer' | 'seek';
  ticketKind: '' | 'single' | 'couple_part' | 'couple_both' | 'party';
  role: 'leader' | 'follower' | 'any';
  level: string;
  pairupPurposes?: Array<'registration' | 'strictly' | 'hangout'>;
  price: string;
  note: string;
  displayName: string;
  createdAt?: string;
  summaryDe: string;
  summaryEn: string;
  summaryFr?: string;
  summaryPl?: string;
}

const SAMPLE_SUMMARY_FR: Record<string, string> = {
  'demo-1': 'Alex revend 1 pass Leader (Intermediate) · 135 €.',
  'demo-2': 'Sam revend une place Follower sur un pass duo (Advanced) · 120 €.',
  'demo-3': 'Robin cherche un Leader pour une inscription en duo (Intermediate).',
  'demo-4': 'Charlie cherche un Leader pour l’inscription et un Strictly (Novice).',
  'demo-5': 'Jules cherche des danseurs pour les soirées sociales et le week-end.',
  'demo-6': 'Mika recherche un pass complet (tous rôles).',
};

const SAMPLE_SUMMARY_PL: Record<string, string> = {
  'demo-1': 'Alex odda 1 pass Leader (Intermediate) · 135 €.',
  'demo-2': 'Sam odda miejsce Follower z pasa w parze (Advanced) · 120 €.',
  'demo-3': 'Robin szuka Leadera do wspólnego zapisu (Intermediate).',
  'demo-4': 'Charlie szuka Leadera do zapisu oraz na Strictly (Novice).',
  'demo-5': 'Jules szuka towarzystwa na imprezy socialowe podczas weekendu.',
  'demo-6': 'Mika szuka pełnego pasa (dowolna rola).',
};

/** Fiktive Beispiel-Pinnwand (2 Ticket-Angebote, 3 Partnergesuche, 1 Ticket-Gesuch). */
export function samplePosts(_lang: EmbedLang): PreviewPost[] {
  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600_000).toISOString();
  const raw: Array<Omit<PreviewPost, 'summaryDe' | 'summaryEn' | 'summaryFr' | 'summaryPl'>> = [
    {
      id: 'demo-1',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'single',
      role: 'leader',
      level: 'Intermediate',
      price: '135 €',
      note: '',
      displayName: 'Alex',
      createdAt: hoursAgo(2),
    },
    {
      id: 'demo-2',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'couple_part',
      role: 'follower',
      level: 'Advanced',
      price: '120 €',
      note: '',
      displayName: 'Sam',
      createdAt: hoursAgo(5),
    },
    {
      id: 'demo-3',
      boardType: 'pairup',
      direction: 'seek',
      ticketKind: '',
      role: 'leader',
      level: 'Intermediate',
      pairupPurposes: ['registration'],
      price: '',
      note: '',
      displayName: 'Robin',
      createdAt: hoursAgo(8),
    },
    {
      id: 'demo-4',
      boardType: 'pairup',
      direction: 'seek',
      ticketKind: '',
      role: 'leader',
      level: 'Novice',
      pairupPurposes: ['registration', 'strictly'],
      price: '',
      note: '',
      displayName: 'Charlie',
      createdAt: hoursAgo(26),
    },
    {
      id: 'demo-5',
      boardType: 'pairup',
      direction: 'seek',
      ticketKind: '',
      role: 'leader',
      level: 'Advanced',
      pairupPurposes: ['hangout'],
      price: '',
      note: '',
      displayName: 'Jules',
      createdAt: hoursAgo(52),
    },
    {
      id: 'demo-6',
      boardType: 'ticket',
      direction: 'seek',
      ticketKind: 'single',
      role: 'any',
      level: '',
      price: '',
      note: '',
      displayName: 'Mika',
      createdAt: hoursAgo(75),
    },
  ];
  return raw.map((p) => ({
    ...p,
    summaryDe: formatBoardPostSummary(p, 'de'),
    summaryEn: formatBoardPostSummary(p, 'en'),
    summaryFr: SAMPLE_SUMMARY_FR[p.id],
    summaryPl: SAMPLE_SUMMARY_PL[p.id],
  }));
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
  showFilters?: boolean;
  nudgeShow: NudgeShow;
  nudgeMin: string;
  badgeLayout?: BadgeLayout;
  badgeEmpty?: BadgeEmpty;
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
    if (cfg.nudgeShow !== 'all') attrs.push(['show', cfg.nudgeShow]);
    if (cfg.showFilters === false) attrs.push(['show-filters', 'false']);
    if (!cfg.showDisclaimer) attrs.push(['show-disclaimer', 'false']);
  }
  return attrs;
}

function escAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

/** Markup des Embeds (Web Component oder DIV-Loader), optional mit `preview` (`"interactive"` erlaubt Klicks ohne Tracking). */
export function embedMarkup(cfg: EmbedConfig, opts: { preview?: boolean | 'interactive' } = {}): string {
  const attrs = embedAttributes(cfg);
  if (cfg.variant === 'loader') {
    const lines = attrs.map(([k, v]) => `  data-${k}="${escAttr(v)}"`);
    if (opts.preview === 'interactive') lines.push('  data-preview="interactive"');
    else if (opts.preview) lines.push('  data-preview');
    return `<div\n  data-sugarpush-board\n${lines.join('\n')}\n></div>`;
  }
  const lines = attrs.map(([k, v]) => `  ${k}="${escAttr(v)}"`);
  if (opts.preview === 'interactive') lines.push('  preview="interactive"');
  else if (opts.preview) lines.push('  preview');
  return `<sugarpush-board\n${lines.join('\n')}\n></sugarpush-board>`;
}

export const BADGE_API_BASE = 'https://sugarpush.dance/api/board-badge.png';

/** Baut die vollständige Bild-URL für das Live-PNG-Badge (E-Mail / CMS / Markdown). */
export function buildBadgeImageUrl(cfg: EmbedConfig): string {
  const params = new URLSearchParams();
  params.set('event-id', cfg.eventId.trim());
  params.set('lang', cfg.lang);
  params.set('theme', cfg.theme === 'dark' ? 'dark' : 'light');
  if (cfg.nudgeShow !== 'all') params.set('show', cfg.nudgeShow);
  params.set('layout', cfg.badgeLayout === '2' ? '2' : '1');
  if (cfg.badgeEmpty === 'hide') params.set('empty', 'hide');
  return `${BADGE_API_BASE}?${params.toString()}`;
}

export function buildBadgeHtml(cfg: EmbedConfig): string {
  const imgUrl = buildBadgeImageUrl(cfg);
  const alt =
    cfg.lang === 'de'
      ? 'Community-Pinnwand: Aktuelle Tickets & Partnergesuche'
      : cfg.lang === 'fr'
        ? 'Tableau communautaire : billets & demandes de partenaire'
        : cfg.lang === 'pl'
          ? 'Tablica społeczności: aktualne bilety i partnerzy'
          : 'Community board: Current tickets & partner requests';
  const height = cfg.badgeLayout === '2' ? 68 : 40;
  return `<a href="${escAttr(cfg.eventUrl.trim())}" target="_blank" rel="noopener">\n  <img src="${escAttr(imgUrl)}" alt="${escAttr(alt)}" height="${height}" style="border:0;max-width:100%;height:auto;display:inline-block;" />\n</a>`;
}

export function buildBadgeMarkdown(cfg: EmbedConfig): string {
  const alt =
    cfg.lang === 'de'
      ? 'Community-Pinnwand: Tickets & Partnergesuche'
      : cfg.lang === 'fr'
        ? 'Tableau communautaire : billets & partenaires'
        : cfg.lang === 'pl'
          ? 'Tablica społeczności: bilety i partnerzy'
          : 'Community board: Tickets & partner requests';
  return `[![${alt}](${buildBadgeImageUrl(cfg)})](${cfg.eventUrl.trim()})`;
}

/** Vollständiges, kopierbares Snippet. */
export function buildSnippet(cfg: EmbedConfig): string {
  if (cfg.format === 'link') return buildLinkHtml(cfg);
  if (cfg.format === 'badge') return buildBadgeHtml(cfg);
  const script = `<script src="${SCRIPT_URL}" async></script>`;
  const markup = embedMarkup(cfg);
  return cfg.variant === 'loader' ? `${markup}\n${script}` : `${script}\n${markup}`;
}

export function buildLinkHtml(cfg: Pick<EmbedConfig, 'eventUrl' | 'lang'>): string {
  const text =
    cfg.lang === 'de'
      ? 'Warteliste oder Ticket abzugeben? Zur Community-Pinnwand'
      : cfg.lang === 'fr'
        ? 'Liste d’attente ou billet à revendre ? Voir le tableau communautaire'
        : cfg.lang === 'pl'
          ? 'Lista oczekujących lub bilet do oddania? Otwórz tablicę społeczności'
          : 'Waitlist or ticket to pass on? Visit the community board';
  return `<a href="${escAttr(cfg.eventUrl.trim())}" target="_blank" rel="noopener">${text} ↗</a>`;
}

export function buildLinkText(cfg: Pick<EmbedConfig, 'eventUrl' | 'lang'>): string {
  const url = cfg.eventUrl.trim();
  if (cfg.lang === 'de') {
    return `Auf der Warteliste oder Ticket abzugeben?\nHier findet ihr unsere sachliche Community-Pinnwand (Bezahlung & Umschreibung bleiben komplett bei uns):\n${url}`;
  }
  if (cfg.lang === 'fr') {
    return `Sur liste d’attente ou un billet à revendre ?\nVoici notre tableau communautaire neutre (le paiement et le transfert restent à 100 % chez nous) :\n${url}`;
  }
  if (cfg.lang === 'pl') {
    return `Na liście oczekujących lub masz bilet do oddania?\nSkorzystaj z naszej neutralnej tablicy społeczności (płatność i przepisanie w 100% zostają u nas):\n${url}`;
  }
  return `On the waitlist or passing on a ticket?\nUse our neutral community board (payment & name transfer stay 100% with us):\n${url}`;
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export type PreviewDataMode = 'sample' | 'empty' | 'live';

function isNudgeBelowMin(cfg: EmbedConfig, posts: PreviewPost[]): boolean {
  const min = Number(cleanInt(cfg.nudgeMin, '1', 1, 99));
  const tickets = posts.filter((p) => p.boardType === 'ticket' && p.direction === 'offer').length;
  const partners = posts.filter((p) => p.boardType === 'pairup').length;
  const relevant = cfg.nudgeShow === 'tickets' ? tickets : cfg.nudgeShow === 'partners' ? partners : tickets + partners;
  return relevant < min;
}

/**
 * Dokument für den Vorschau-iframe (`srcdoc`): eigenständig gestaltete, fiktive Event-Seite
 * + das echte, generierte Snippet (mit `preview`-Attribut → kein Tracking, Klicks deaktiviert).
 */
export function buildPreviewDocument(
  cfg: EmbedConfig,
  ex: ExampleEvent,
  opts: { dark: boolean; data: PreviewDataMode; scriptSrc?: string; interactive?: boolean; isRealEvent?: boolean },
): string {
  const lang = cfg.lang;
  const dark = opts.dark;
  const interactive = Boolean(opts.interactive);
  const metaSuffix = opts.isRealEvent
    ? lang === 'de'
      ? 'Beispiel-Layout'
      : lang === 'fr'
        ? 'exemple de mise en page'
        : lang === 'pl'
          ? 'przykładowy układ'
          : 'example layout'
    : lang === 'de'
      ? 'fiktives Beispiel'
      : lang === 'fr'
        ? 'exemple fictif'
        : lang === 'pl'
          ? 'fikcyjny przykład'
          : 'fictional example';

  // Bewusst eigenständige Veranstalter-Looks (nicht Sugar-Push-Teal), damit sofort klar ist,
  // was zur fremden Event-Seite und was zum eingebetteten Widget gehört.
  const bg = dark ? '#141019' : '#f8f5ef';
  const fg = dark ? '#faf5ff' : '#262018';
  const muted = dark ? '#b8aac7' : '#6e6353';
  const card = dark ? '#1f1926' : '#fffdf9';
  const border = dark ? '#3a2e47' : '#dfd6c7';
  const hostAccent = dark ? '#f59e0b' : '#4338ca';
  const hostBtnBg = dark ? '#d97706' : '#3730a3';
  const hostBtnFg = dark ? '#fffbeb' : '#ffffff';
  const headFont = dark ? 'Georgia, "Times New Roman", serif' : 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  const navItems = dark
    ? lang === 'de'
      ? 'Programm · Hotel · Tickets'
      : lang === 'fr'
        ? 'Programme · Hôtel · Billets'
        : lang === 'pl'
          ? 'Program · Hotel · Bilety'
          : 'Schedule · Hotel · Tickets'
    : lang === 'de'
      ? 'Programm · Ort · Anmeldung'
      : lang === 'fr'
        ? 'Programme · Lieu · Inscription'
        : lang === 'pl'
          ? 'Program · Miejsce · Zapisy'
          : 'Schedule · Venue · Register';

  const scriptSrc = opts.scriptSrc ?? SCRIPT_URL;
  const previewPosts = opts.data === 'empty' ? [] : samplePosts(lang);
  const nudgeHidden = cfg.format === 'nudge' && opts.data !== 'live' && isNudgeBelowMin(cfg, previewPosts);

  const pillLabel =
    cfg.format === 'link'
      ? lang === 'de'
        ? 'Eingefügter Link (Sugar Push)'
        : lang === 'fr'
          ? 'Lien inséré (Sugar Push)'
          : lang === 'pl'
            ? 'Wstawiony link (Sugar Push)'
            : 'Inserted link (Sugar Push)'
      : cfg.format === 'badge'
        ? lang === 'de'
          ? 'E-Mail-Badge (PNG)'
          : lang === 'fr'
            ? 'Badge e-mail (PNG)'
            : lang === 'pl'
              ? 'Odznaka e-mail (PNG)'
              : 'Email badge (PNG)'
        : nudgeHidden
          ? lang === 'de'
            ? 'Nudge ausgeblendet'
            : lang === 'fr'
              ? 'Rappel masqué'
              : lang === 'pl'
                ? 'Wskazówka ukryta'
                : 'Nudge hidden'
          : lang === 'de'
            ? 'Dein Sugar-Push-Widget'
            : lang === 'fr'
              ? 'Votre widget Sugar Push'
              : lang === 'pl'
                ? 'Twój widget Sugar Push'
                : 'Your Sugar Push widget';

  const linkCalloutText =
    lang === 'de'
      ? 'Warteliste oder Ticket abzugeben? Zur Community-Pinnwand'
      : lang === 'fr'
        ? 'Liste d’attente ou billet à revendre ? Voir le tableau communautaire'
        : lang === 'pl'
          ? 'Lista oczekujących lub bilet do oddania? Otwórz tablicę społeczności'
          : 'Waitlist or ticket to pass on? Visit the community board';

  let body: string;
  if (cfg.format === 'link') {
    const linkAttrs = interactive
      ? `href="${escAttr(cfg.eventUrl.trim())}" target="_blank" rel="noopener noreferrer"`
      : 'href="#" onclick="return false"';
    body = `<div class="sp-frame"><span class="sp-pill">${pillLabel}</span><a class="callout" ${linkAttrs}>${linkCalloutText} ↗</a></div>`;
  } else if (cfg.format === 'badge') {
    const badgeOpts: BadgeOptions = {
      eventId: cfg.eventId.trim(),
      lang,
      theme: cfg.theme === 'dark' ? 'dark' : 'light',
      show: cfg.nudgeShow,
      layout: cfg.badgeLayout === '2' ? '2' : '1',
      empty: cfg.badgeEmpty === 'hide' ? 'hide' : 'hint',
    };
    const badgeCounts = computeBadgeCounts(previewPosts);
    const badgeCopy = buildBadgeCopy(badgeCounts, badgeOpts);
    const badgeHidden = opts.data !== 'live' && badgeCopy.isEmpty && badgeOpts.empty === 'hide';
    const linkAttrs = interactive
      ? `href="${escAttr(cfg.eventUrl.trim())}" target="_blank" rel="noopener noreferrer"`
      : 'href="#" onclick="return false"';
    let badgeInner: string;
    if (opts.data === 'live') {
      const liveParams = new URLSearchParams();
      liveParams.set('event-id', badgeOpts.eventId);
      liveParams.set('lang', badgeOpts.lang);
      liveParams.set('theme', badgeOpts.theme);
      if (badgeOpts.show !== 'all') liveParams.set('show', badgeOpts.show);
      liveParams.set('layout', badgeOpts.layout);
      if (badgeOpts.empty === 'hide') liveParams.set('empty', 'hide');
      const liveSrc = `/api/board-badge.png?${liveParams.toString()}`;
      const { height } = getBadgeLogicalSize(badgeOpts.layout);
      badgeInner = `<a ${linkAttrs} style="display:inline-block;text-decoration:none;"><img src="${escAttr(liveSrc)}" alt="${escAttr(badgeCopy.altText)}" height="${height}" style="display:block;max-width:100%;height:auto;border:0;" /></a>`;
    } else if (badgeHidden) {
      badgeInner = `<div class="sp-hidden-hint">${
        lang === 'de'
          ? '<strong>In der E-Mail wird hier ein 1×1 transparentes Pixel ausgeliefert.</strong><br>Sobald wieder ein Eintrag online ist, erscheint das Badge automatisch.'
          : lang === 'fr'
            ? '<strong>Dans l’e-mail, un pixel transparent 1×1 est renvoyé ici.</strong><br>Dès qu’une annonce est en ligne, le badge réapparaît automatiquement.'
            : lang === 'pl'
              ? '<strong>W e-mailu zwracany jest tutaj przezroczysty piksel 1×1.</strong><br>Gdy tylko pojawi się nowe ogłoszenie, odznaka wróci automatycznie.'
              : '<strong>In the email, a 1×1 transparent pixel is returned here.</strong><br>As soon as a post is live again, the badge appears automatically.'
      }</div>`;
    } else {
      const svg = renderBoardBadgeSvg(badgeCopy, badgeOpts);
      badgeInner = `<a ${linkAttrs} style="display:inline-block;max-width:100%;text-decoration:none;">${svg.replace('<svg ', '<svg style="display:block;max-width:100%;height:auto;" ')}</a>`;
    }
    const badgeHiddenPill =
      lang === 'de'
        ? 'Badge ausgeblendet (0)'
        : lang === 'fr'
          ? 'Badge masqué (0)'
          : lang === 'pl'
            ? 'Odznaka ukryta (0)'
            : 'Badge hidden (0)';
    body = `<div class="${badgeHidden ? 'sp-frame sp-frame-hidden' : 'sp-frame'}"><span class="${badgeHidden ? 'sp-pill sp-pill-muted' : 'sp-pill'}">${badgeHidden ? badgeHiddenPill : pillLabel}</span>${badgeInner}</div>`;
  } else {
    const markup = embedMarkup(cfg, { preview: interactive ? 'interactive' : true });
    const dataScript =
      opts.data === 'sample' || opts.data === 'empty'
        ? `<script>window.__SPB_PREVIEW_POSTS=${jsonForScript(previewPosts)};</script>`
        : '';
    const loadScript = `<script src="${escAttr(scriptSrc)}"></script>`;
    const widgetHtml = cfg.variant === 'loader' ? `${markup}${dataScript}${loadScript}` : `${dataScript}${loadScript}${markup}`;
    const hiddenHint = nudgeHidden
      ? `<div class="sp-hidden-hint">${
          lang === 'de'
            ? '<strong>Auf eurer echten Website ist hier nichts zu sehen.</strong><br>Erst sobald die Mindestanzahl (<code>min</code>) erreicht ist, blendet sich der Hinweis automatisch ein.'
            : lang === 'fr'
              ? '<strong>Rien ne s’affiche ici sur votre vrai site.</strong><br>Le rappel apparaît automatiquement dès que le nombre minimal (<code>min</code>) est atteint.'
              : lang === 'pl'
                ? '<strong>Na waszej prawdziwej stronie nic tu nie widać.</strong><br>Wskazówka pojawi się automatycznie po osiągnięciu minimum (<code>min</code>).'
                : '<strong>Nothing is shown here on your live website.</strong><br>The hint appears automatically once the minimum count (<code>min</code>) is reached.'
        }</div>`
      : '';
    body = `<div class="${nudgeHidden ? 'sp-frame sp-frame-hidden' : 'sp-frame'}"><span class="${nudgeHidden ? 'sp-pill sp-pill-muted' : 'sp-pill'}">${pillLabel}</span>${widgetHtml}${hiddenHint}</div>`;
  }

  const fineText = interactive
    ? lang === 'de'
      ? 'Interaktive Live-Vorschau: Klicks öffnen euer echtes Event in einem neuen Tab (ohne Tracking). Gestrichelter Rahmen & Labels erscheinen auf eurer echten Website nicht.'
      : lang === 'fr'
        ? 'Aperçu interactif en direct : les clics ouvrent votre vrai événement dans un nouvel onglet (sans suivi). Le cadre en pointillés et les étiquettes n’apparaissent pas sur votre site.'
        : lang === 'pl'
          ? 'Interaktywny podgląd na żywo: kliknięcia otwierają prawdziwe wydarzenie w nowej karcie (bez śledzenia). Przerywana ramka i etykiety nie pojawiają się na waszej stronie.'
          : 'Interactive live preview: clicks open your real event in a new tab (no tracking). Dashed frame & labels never appear on your live website.'
    : lang === 'de'
      ? 'Vorschau: Gestrichelter Rahmen & Labels dienen nur zur Orientierung und erscheinen auf eurer echten Website nicht. Klicks sind deaktiviert.'
      : lang === 'fr'
        ? 'Aperçu : le cadre en pointillés et les étiquettes servent uniquement de repère et n’apparaissent pas sur votre site. Les clics sont désactivés.'
        : lang === 'pl'
          ? 'Podgląd: przerywana ramka i etykiety służą tylko orientacji i nie pojawiają się na waszej stronie. Kliknięcia są wyłączone.'
          : 'Preview: Dashed frame & labels are for orientation only and never appear on your live website. Clicks are disabled.';

  const regHeading =
    lang === 'de' ? 'Anmeldung' : lang === 'fr' ? 'Inscription' : lang === 'pl' ? 'Rejestracja' : 'Registration';
  const statusBadge =
    lang === 'de'
      ? 'Ausverkauft · Warteliste'
      : lang === 'fr'
        ? 'Complet · Liste d’attente'
        : lang === 'pl'
          ? 'Wyprzedane · Lista oczekujących'
          : 'Sold out · Waitlist';
  const regBtn =
    lang === 'de'
      ? 'Anmeldung / auf die Warteliste'
      : lang === 'fr'
        ? 'Inscription / liste d’attente'
        : lang === 'pl'
          ? 'Rejestracja / lista oczekujących'
          : 'Registration / Join waitlist';

  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
*{box-sizing:border-box}html{color-scheme:${dark ? 'dark' : 'light'}}
body{margin:0;padding:18px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:${bg};color:${fg};line-height:1.5}
.site{max-width:640px;margin:0 auto}
.nav{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid ${border};font-size:11px}
.brand{font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:${hostAccent}}
.nav-links{color:${muted};white-space:nowrap}
h1{margin:0;font-family:${headFont};font-size:23px;line-height:1.15}
.meta{font-size:12px;color:${muted};margin:4px 0 14px}
.card{background:${card};border:1px solid ${border};border-radius:14px;padding:16px}
.row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px}
.status{font-size:11px;font-weight:700;padding:3px 10px;border-radius:999px;background:${dark ? 'rgba(245,158,11,.16)' : '#fef3c7'};color:${dark ? '#fcd34d' : '#92400e'}}
.btn{display:block;width:100%;text-align:center;padding:11px 14px;border-radius:10px;font-weight:700;font-size:13px;background:${hostBtnBg};color:${hostBtnFg};border:0}
.sp-frame{position:relative;margin-top:18px;padding:14px 10px 10px;border:2px dashed #14b8a6;border-radius:14px;background:rgba(20,184,166,.06)}
.sp-frame-hidden{border-color:rgba(148,163,184,.55);background:rgba(148,163,184,.08)}
.sp-pill{position:absolute;top:-10px;left:12px;padding:2px 9px;border-radius:999px;background:#0d9488;color:#fff;font-size:10px;font-weight:700;letter-spacing:.02em;white-space:nowrap}
.sp-pill-muted{background:#64748b}
.sp-hidden-hint{font-size:12px;color:${muted};line-height:1.45;padding:2px 2px 0}
.sp-hidden-hint code{font-family:ui-monospace,monospace;font-size:11px}
.callout{display:inline-block;margin-top:2px;font-size:13px;font-weight:700;color:#0d9488;text-decoration:underline}
.fine{font-size:11px;color:${muted};margin-top:12px;opacity:.9}
</style></head><body><div class="site">
<div class="nav"><span class="brand">${escAttr(ex.name)}</span><span class="nav-links">${navItems}</span></div>
<h1>${regHeading}</h1>
<div class="meta">${[escAttr(ex.dateLabel[lang]), escAttr(ex.place[lang]), metaSuffix].filter(Boolean).join(' · ')}</div>
<div class="card">
<div class="row"><strong>Full Weekend Pass</strong><span class="status">${statusBadge}</span></div>
<div class="btn">${regBtn}</div>
${body}
</div>
<div class="fine">${fineText}</div>
</div></body></html>`;
}
