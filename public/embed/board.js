/**
 * sugarpush.dance – Embeddable Read-Only Board Widget
 * Supports two integration modes with Shadow DOM isolation:
 *
 * 1) Web Component (recommended):
 *    <script src="https://sugarpush.dance/embed/board.js" async></script>
 *    <sugarpush-board
 *      event-id="ev-wsdc-dtownswing-jun27"
 *      event-url="https://sugarpush.dance/de/events/2027-06-10-d-townswing-2027-wsdc-registry-event-duesseldorf-xc8wmp/#board"
 *      lang="de"
 *      theme="auto"
 *      limit="3"
 *    ></sugarpush-board>
 *
 * 2) Classic <div> + JS-Loader:
 *    <div
 *      data-sugarpush-board
 *      data-event-id="ev-wsdc-dtownswing-jun27"
 *      data-event-url="https://sugarpush.dance/de/events/2027-06-10-d-townswing-2027-wsdc-registry-event-duesseldorf-xc8wmp/#board"
 *      data-lang="de"
 *      data-theme="auto"
 *      data-limit="3"
 *    ></div>
 *    <script src="https://sugarpush.dance/embed/board.js" async></script>
 *
 * Read-only by design: all write actions (create post, send message, report)
 * open the event's board page directly on sugarpush.dance.
 */
(function () {
  'use strict';

  var DEFAULT_API_BASE = 'https://sugarpush.dance';
  var DEFAULT_LIMIT = 3;

  var STYLES = [
    ':host { display: block; font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color-scheme: light dark; }',
    '.sp-card {',
    '  --sp-bg: #ffffff;',
    '  --sp-soft: #f8fafc;',
    '  --sp-border: #e2e8f0;',
    '  --sp-text: #0f172a;',
    '  --sp-muted: #475569;',
    '  --sp-accent: #0d9488;',
    '  --sp-accent-bg: rgba(13, 148, 136, 0.12);',
    '  --sp-accent-border: rgba(13, 148, 136, 0.35);',
    '  --sp-couple: #6d28d9;',
    '  --sp-couple-bg: rgba(124, 58, 237, 0.12);',
    '  --sp-couple-border: rgba(124, 58, 237, 0.35);',
    '  background: var(--sp-soft);',
    '  border: 1px solid var(--sp-border);',
    '  border-radius: 16px;',
    '  padding: 18px;',
    '  color: var(--sp-text);',
    '  box-sizing: border-box;',
    '  line-height: 1.45;',
    '}',
    '.sp-card[data-theme="dark"] {',
    '  --sp-bg: #0f172a;',
    '  --sp-soft: #111c2e;',
    '  --sp-border: #26354d;',
    '  --sp-text: #f1f5f9;',
    '  --sp-muted: #94a3b8;',
    '  --sp-accent: #2dd4bf;',
    '  --sp-accent-bg: rgba(45, 212, 191, 0.12);',
    '  --sp-accent-border: rgba(45, 212, 191, 0.35);',
    '  --sp-couple: #c4b5fd;',
    '  --sp-couple-bg: rgba(167, 139, 250, 0.16);',
    '  --sp-couple-border: rgba(167, 139, 250, 0.38);',
    '}',
    '@media (prefers-color-scheme: dark) {',
    '  .sp-card[data-theme="auto"] {',
    '    --sp-bg: #0f172a;',
    '    --sp-soft: #111c2e;',
    '    --sp-border: #26354d;',
    '    --sp-text: #f1f5f9;',
    '    --sp-muted: #94a3b8;',
    '    --sp-accent: #2dd4bf;',
    '    --sp-accent-bg: rgba(45, 212, 191, 0.12);',
    '    --sp-accent-border: rgba(45, 212, 191, 0.35);',
    '    --sp-couple: #c4b5fd;',
    '    --sp-couple-bg: rgba(167, 139, 250, 0.16);',
    '    --sp-couple-border: rgba(167, 139, 250, 0.38);',
    '  }',
    '}',
    '.sp-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }',
    '.sp-title { margin: 0; font-size: 16px; font-weight: 800; color: var(--sp-text); }',
    '.sp-sub { margin: 3px 0 0; font-size: 13px; color: var(--sp-muted); }',
    '.sp-btn {',
    '  display: inline-flex; align-items: center; justify-content: center; gap: 4px;',
    '  padding: 7px 13px; border-radius: 9px; font-size: 13px; font-weight: 700;',
    '  text-decoration: none; cursor: pointer; border: 1px solid var(--sp-border);',
    '  background: var(--sp-bg); color: var(--sp-text); white-space: nowrap;',
    '  transition: opacity 0.15s ease;',
    '}',
    '.sp-btn:hover { opacity: 0.85; }',
    '.sp-btn-primary { background: var(--sp-accent); border-color: var(--sp-accent); color: #042f2e; }',
    '.sp-card[data-theme="light"] .sp-btn-primary { color: #ffffff; }',
    '@media (prefers-color-scheme: light) { .sp-card[data-theme="auto"] .sp-btn-primary { color: #ffffff; } }',
    '.sp-filters { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }',
    '.sp-pill {',
    '  padding: 4px 10px; border-radius: 9999px; border: 1px solid var(--sp-border);',
    '  background: transparent; color: var(--sp-muted); font-size: 12px; font-weight: 700; cursor: pointer;',
    '}',
    '.sp-pill[aria-pressed="true"] { border-color: var(--sp-accent-border); background: var(--sp-accent-bg); color: var(--sp-accent); }',
    '.sp-list { display: flex; flex-direction: column; gap: 10px; margin-top: 14px; }',
    '.sp-entry {',
    '  display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between;',
    '  gap: 12px; padding: 12px 14px; border-radius: 12px;',
    '  border: 1px solid var(--sp-border); background: var(--sp-bg);',
    '}',
    '.sp-entry-main { display: flex; align-items: flex-start; gap: 11px; flex: 1 1 240px; min-width: 0; }',
    '.sp-avatar-wrap { flex: 0 0 auto; width: 44px; height: 44px; display: inline-flex; align-items: center; justify-content: center; }',
    '.sp-avatar-svg { width: 44px; height: 44px; display: block; }',
    '.sp-entry-body { flex: 1 1 220px; min-width: 0; }',
    '.sp-badge-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }',
    '.sp-badge {',
    '  display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 9999px;',
    '  font-size: 11.5px; font-weight: 700; border: 1px solid var(--sp-accent-border);',
    '  background: var(--sp-accent-bg); color: var(--sp-accent);',
    '}',
    '.sp-badge-couple { border-color: var(--sp-couple-border); background: var(--sp-couple-bg); color: var(--sp-couple); }',
    '.sp-badge-purpose {',
    '  display: inline-block; padding: 2px 8px; border-radius: 9999px;',
    '  font-size: 11px; font-weight: 600; border: 1px solid var(--sp-border);',
    '  background: var(--sp-soft); color: var(--sp-muted);',
    '}',
    '.sp-meta { margin-top: 6px; font-size: 12.8px; font-weight: 700; color: var(--sp-text); }',
    '.sp-note { margin: 3px 0 0; font-size: 12.8px; color: var(--sp-muted); line-height: 1.45; }',
    '.sp-entry-actions { display: flex; flex-wrap: nowrap; align-items: center; justify-content: flex-end; gap: 8px; flex-shrink: 0; }',
    '.sp-empty { margin-top: 12px; padding: 14px; border-radius: 12px; border: 1px dashed var(--sp-border); font-size: 13px; color: var(--sp-muted); background: var(--sp-bg); }',
    '.sp-foot { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 12px; font-size: 12px; color: var(--sp-muted); }',
    '.sp-brand { color: var(--sp-muted); text-decoration: none; font-weight: 700; }',
    '.sp-brand:hover { color: var(--sp-accent); }',
    '.sp-more { margin-top: 10px; }',
  ].join('\n');

  function esc(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    var s = String(raw || '').trim();
    if (/^https?:\/\//i.test(s) || s.startsWith('/')) return s;
    return DEFAULT_API_BASE + '/';
  }

  function withUtm(raw) {
    var safe = safeUrl(raw);
    try {
      var parsed = new URL(safe, DEFAULT_API_BASE);
      if (!parsed.searchParams.has('utm_source')) {
        parsed.searchParams.set('utm_source', 'embed');
      }
      if (!parsed.searchParams.has('utm_medium')) {
        parsed.searchParams.set('utm_medium', 'board');
      }
      return parsed.toString();
    } catch (e) {
      return safe;
    }
  }

  // Rücklink („Powered by“) auf die passende Themenseite: Tickets → ticket-swap, Partner → partner-search, sonst Hub.
  function topicUrl(cfg) {
    var slug = cfg.show === 'tickets' ? 'ticket-swap' : cfg.show === 'partners' ? 'partner-search' : 'swap-board';
    var path = (cfg.lang === 'de' ? '/de/' : '/') + slug + '/';
    var url = withUtm(DEFAULT_API_BASE + path);
    try {
      var parsed = new URL(url);
      parsed.searchParams.set('utm_content', 'powered-by');
      return parsed.toString();
    } catch (e) {
      return url;
    }
  }

  function detectMode(el) {
    if (el && el.tagName && String(el.tagName).toUpperCase() === 'SUGARPUSH-BOARD') {
      return 'webcomponent';
    }
    return 'loader';
  }

  function sendEmbedPing(cfg, mode, kind) {
    if (!cfg || !cfg.eventId || !cfg.apiBase || cfg.preview) return;
    try {
      var url = cfg.apiBase + '/api/embed-ping';
      var payload = JSON.stringify({
        kind: kind === 'click' ? 'click' : 'view',
        eventId: cfg.eventId,
        mode: mode || 'unknown',
      });
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        var blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
        if (navigator.sendBeacon(url, blob)) return;
      }
      if (typeof fetch === 'function') {
        fetch(url, {
          method: 'POST',
          mode: 'cors',
          keepalive: true,
          headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
          body: payload,
        }).catch(function () {});
      }
    } catch (e) {
      // Tracking darf das Widget niemals stören
    }
  }

  function replyUrl(rawEventUrl, postId) {
    var base = withUtm(rawEventUrl).split('#')[0];
    if (!postId) return withUtm(rawEventUrl);
    return base + '#board-reply=' + encodeURIComponent(String(postId));
  }

  function readConfig(el) {
    function attr(name) {
      return el.getAttribute(name) || el.getAttribute('data-' + name) || '';
    }
    var rawLang = attr('lang').toLowerCase();
    var rawTheme = attr('theme').toLowerCase();
    var rawLimit = Number(attr('limit'));
    var rawDisclaimer = attr('show-disclaimer').toLowerCase();
    var rawShowFilters = attr('show-filters').toLowerCase();
    var rawShow = attr('show').toLowerCase();
    var rawMin = Number(attr('min'));
    var hasPreview = el.hasAttribute('preview') || el.hasAttribute('data-preview');
    var rawPreview = attr('preview').toLowerCase();
    return {
      preview: hasPreview,
      blockLinks: hasPreview && rawPreview !== 'interactive',
      display: attr('mode').toLowerCase() === 'nudge' ? 'nudge' : 'board',
      show: rawShow === 'tickets' || rawShow === 'partners' ? rawShow : 'all',
      showFilters: rawShowFilters !== 'false' && rawShowFilters !== '0',
      min: Number.isFinite(rawMin) && rawMin > 0 ? Math.min(99, Math.floor(rawMin)) : 1,
      eventId: attr('event-id').trim(),
      eventUrl: withUtm(attr('event-url') || DEFAULT_API_BASE + '/'),
      lang: rawLang === 'de' || rawLang === 'fr' || rawLang === 'pl' ? rawLang : 'en',
      theme: rawTheme === 'dark' || rawTheme === 'light' ? rawTheme : 'auto',
      limit: Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(20, Math.floor(rawLimit)) : DEFAULT_LIMIT,
      showDisclaimer: rawDisclaimer !== 'false' && rawDisclaimer !== '0',
      apiBase: (attr('api-base').trim() || DEFAULT_API_BASE).replace(/\/+$/, ''),
    };
  }

  function langCode(langOrIsEn) {
    if (langOrIsEn === 'de' || langOrIsEn === 'en' || langOrIsEn === 'fr' || langOrIsEn === 'pl') return langOrIsEn;
    return langOrIsEn ? 'en' : 'de';
  }

  function badgeLabel(p, langOrIsEn) {
    var lang = langCode(langOrIsEn);
    var role =
      p.role === 'leader'
        ? 'Leader'
        : p.role === 'follower'
          ? 'Follower'
          : lang === 'de'
            ? 'Egal'
            : lang === 'fr'
              ? 'Peu importe'
              : lang === 'pl'
                ? 'Dowolna rola'
                : 'Any role';
    if (p.boardType === 'ticket') {
      if (p.ticketKind === 'couple_both') {
        if (lang === 'fr') return p.direction === 'offer' ? 'Pass duo offert · 2 places' : 'Pass duo recherché · 2 places';
        if (lang === 'pl') return p.direction === 'offer' ? 'Bilet w parze · oferta (2 miejsca)' : 'Bilet w parze · szukam (2 miejsca)';
        return p.direction === 'offer'
          ? lang === 'en'
            ? 'Couple pass offer · both spots'
            : 'Couple-Ticket Angebot · beide Plätze'
          : lang === 'en'
            ? 'Couple pass request · both spots'
            : 'Couple-Ticket Gesuch · beide Plätze';
      }
      if (p.ticketKind === 'couple_part') {
        if (lang === 'fr') return (p.direction === 'offer' ? 'Pass duo offert · ' : 'Pass duo recherché · ') + role;
        if (lang === 'pl') return (p.direction === 'offer' ? 'Bilet w parze · oferta · ' : 'Bilet w parze · szukam · ') + role;
        return (
          (p.direction === 'offer'
            ? lang === 'en'
              ? 'Couple pass offer · '
              : 'Couple-Ticket Angebot · '
            : lang === 'en'
              ? 'Couple pass request · '
              : 'Couple-Ticket Gesuch · ') + role
        );
      }
      if (lang === 'fr') return (p.direction === 'offer' ? 'Billet à vendre · ' : 'Billet recherché · ') + role;
      if (lang === 'pl') return (p.direction === 'offer' ? 'Bilet · oferta · ' : 'Bilet · szukam · ') + role;
      return (
        (p.direction === 'offer'
          ? lang === 'en'
            ? 'Ticket offer · '
            : 'Ticket-Angebot · '
          : lang === 'en'
            ? 'Ticket request · '
            : 'Ticket-Gesuch · ') + role
      );
    }
    if (lang === 'fr') return (p.direction === 'offer' ? 'Disponible en ' : 'Cherche ') + role;
    if (lang === 'pl') return (p.direction === 'offer' ? 'Oferuję rolę ' : 'Szukam ') + role;
    return (
      (p.direction === 'offer'
        ? lang === 'en'
          ? 'Offering as '
          : 'Biete mich als '
        : lang === 'en'
          ? 'Looking for '
          : 'Suche ') +
      role +
      (p.direction === 'offer' && lang === 'de' ? ' an' : '')
    );
  }

  /* __SP_BOARD_DATA_START__ */
  var PURPOSE_OPTS = ["registration","strictly","hangout"];
  var PURPOSE_LABELS_MAP = {"de":{"registration":"Anmeldung","strictly":"Strictly","hangout":"Social & Anschluss"},"en":{"registration":"Registration","strictly":"Strictly","hangout":"Social & hangout"}};
  var AVATAR_PALETTES = [{"bg":"#0f766e","accent":"#5eead4","fg":"#ffffff"},{"bg":"#be185d","accent":"#f9a8d4","fg":"#ffffff"},{"bg":"#1e3a8a","accent":"#93c5fd","fg":"#ffffff"},{"bg":"#7c2d12","accent":"#fdba74","fg":"#ffffff"},{"bg":"#4c1d95","accent":"#c4b5fd","fg":"#ffffff"},{"bg":"#065f46","accent":"#6ee7b7","fg":"#ffffff"}];
  var AVATAR_POOL_SVGS = {"single":["<path d=\"M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M14 6v12\" stroke-dasharray=\"2 2\"/>","<path d=\"M9 3l3 4 3-4\"/><rect x=\"6\" y=\"7\" width=\"12\" height=\"14\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.26\"/><circle cx=\"12\" cy=\"12\" r=\"2.2\" fill=\"{{A}}\"/><path d=\"M9 17h6\"/>","<rect x=\"3\" y=\"8\" width=\"18\" height=\"8\" rx=\"4\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><rect x=\"9\" y=\"8\" width=\"6\" height=\"8\" fill=\"{{A}}\" fill-opacity=\"0.5\"/><circle cx=\"12\" cy=\"12\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>","<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><path d=\"M7 9v6M10 9v6M12.5 9v6M15.5 9v6M17.5 9v6\" stroke-width=\"1.4\"/>","<path d=\"M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8z\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><path d=\"M12 8.8l1 2.1 2.2.3-1.6 1.6.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.6 2.2-.3z\" fill=\"{{A}}\" stroke-width=\"1.2\"/>","<rect x=\"3\" y=\"6\" width=\"14\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><path d=\"M17 9h3a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-3\"/><path d=\"M7 10h6M7 14h4\"/>","<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><path d=\"M3 8l9 5.5L21 8\"/><circle cx=\"17.5\" cy=\"14.5\" r=\"1.4\" fill=\"{{A}}\" stroke=\"none\"/>","<rect x=\"4\" y=\"4\" width=\"6.5\" height=\"6.5\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><rect x=\"13.5\" y=\"4\" width=\"6.5\" height=\"6.5\" rx=\"1\"/><rect x=\"4\" y=\"13.5\" width=\"6.5\" height=\"6.5\" rx=\"1\"/><path d=\"M14 14h2v2h-2zM18 14h2v2h-2zM14 18h6\" stroke-width=\"1.6\"/>","<path d=\"M4 12.5V6a2 2 0 0 1 2-2h6.5l7.5 7.5a2 2 0 0 1 0 2.8l-5.7 5.7a2 2 0 0 1-2.8 0z\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><circle cx=\"8.5\" cy=\"8.5\" r=\"1.4\" fill=\"currentColor\" stroke=\"none\"/>","<g transform=\"rotate(-18 12 12)\"><rect x=\"3\" y=\"7\" width=\"18\" height=\"10\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M8 7v10\" stroke-dasharray=\"2 2\"/><path d=\"M12 11h5M12 13.5h3\"/></g>","<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"{{A}}\" fill-opacity=\"0.2\"/><circle cx=\"12\" cy=\"12\" r=\"5.5\" stroke-dasharray=\"2 2\"/><path d=\"M9.5 12.2l1.8 1.8 3.6-3.8\"/>","<path d=\"M6 10h12v5a6 6 0 0 1-12 0v-5z\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><path d=\"M8 10V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v5\"/><path d=\"M11 7h2\"/>","<rect x=\"3\" y=\"9\" width=\"18\" height=\"10\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><path d=\"M7 9l5-5 5 5\"/><circle cx=\"12\" cy=\"14\" r=\"2\" fill=\"{{A}}\"/>","<rect x=\"4\" y=\"5\" width=\"16\" height=\"15\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><path d=\"M4 9.5h16M8.5 3v3.5M15.5 3v3.5\"/><path d=\"M9.5 14.5l2 2 3.5-3.8\"/>","<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.26\"/><path d=\"M3 10h18\"/><circle cx=\"7.5\" cy=\"14\" r=\"1.3\" fill=\"{{A}}\" stroke=\"none\"/><path d=\"M11 14h6\"/>"],"couple_part":["<path d=\"M6 7h4.2a2 2 0 1 1 3.6 0H18v4.2a2 2 0 1 0 0 3.6V19H6v-4.2a2 2 0 1 1 0-3.6V7z\" fill=\"{{A}}\" fill-opacity=\"0.3\"/>","<path d=\"M4 7h8v10H4a1 1 0 0 1-1-1v-2a2 2 0 0 0 0-4V8a1 1 0 0 1 1-1z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M15 7h5a1 1 0 0 1 1 1v2a2 2 0 0 0 0 4v2a1 1 0 0 1-1 1h-5\" stroke-dasharray=\"2 2\"/>","<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"{{A}}\" fill-opacity=\"0.26\"/><path d=\"M7.5 12h4M9.5 10v4\"/><path d=\"M14.5 9.5l1.5-1v7\"/>","<path d=\"M12 20s-7.5-4.8-7.5-10A4.5 4.5 0 0 1 12 6.8z\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><path d=\"M12 6.8A4.5 4.5 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10\" stroke-dasharray=\"2.2 2.2\"/>","<circle cx=\"9\" cy=\"12\" r=\"4.8\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><path d=\"M15 7.2a4.8 4.8 0 1 1-3.5 8\" stroke-dasharray=\"2 2\"/>","<circle cx=\"8\" cy=\"8.5\" r=\"2.2\" fill=\"{{A}}\"/><path d=\"M4.5 18v-2.5a3.5 3.5 0 0 1 7 0V18\"/><circle cx=\"16.5\" cy=\"8.5\" r=\"2.2\" stroke-dasharray=\"2 1.8\"/><path d=\"M13.5 18v-2.5a3.5 3.5 0 0 1 6 0V18\" stroke-dasharray=\"2 1.8\"/>","<rect x=\"3\" y=\"6\" width=\"11\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><path d=\"M14 9h4a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-4\"/><path d=\"M17 12h-1\"/>","<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"{{A}}\" fill-opacity=\"0.2\"/><path d=\"M15.8 8.2l-2.2 5.4-5.4 2.2 2.2-5.4z\" fill=\"{{A}}\" fill-opacity=\"0.6\"/>","<path d=\"M16.5 15.8A6.5 6.5 0 0 1 8.2 7.5 7.5 7.5 0 1 0 16.5 15.8z\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><path d=\"M16 5.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6z\" fill=\"currentColor\" stroke=\"none\"/>","<path d=\"M7 6v6a5 5 0 0 0 10 0V6\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><path d=\"M5 6h4M15 6h4\"/><path d=\"M12 19v2M9 18l-1 1.5M15 18l1 1.5\"/>","<path d=\"M10 4.5l1.6 3.9 3.9 1.6-3.9 1.6L10 15.5l-1.6-3.9-3.9-1.6 3.9-1.6z\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><circle cx=\"17.5\" cy=\"16.5\" r=\"2.2\" stroke-dasharray=\"1.8 1.6\"/>","<path d=\"M4 16c2-5 14-5 16 0\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><circle cx=\"5.5\" cy=\"16.5\" r=\"2\" fill=\"{{A}}\"/><circle cx=\"18.5\" cy=\"16.5\" r=\"2\"/><path d=\"M12 7v3M9.5 8.5L12 10l2.5-1.5\"/>"],"couple_both":["<rect x=\"3\" y=\"5\" width=\"14\" height=\"9\" rx=\"1.8\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><rect x=\"7\" y=\"10\" width=\"14\" height=\"9\" rx=\"1.8\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><path d=\"M15 10v9\" stroke-dasharray=\"1.8 1.8\"/>","<rect x=\"4\" y=\"8\" width=\"7.5\" height=\"11\" rx=\"1.6\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><rect x=\"12.5\" y=\"6\" width=\"7.5\" height=\"11\" rx=\"1.6\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><path d=\"M7.8 4v4M16.2 3v3\"/>","<rect x=\"4\" y=\"7\" width=\"8\" height=\"10\" rx=\"1.5\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><rect x=\"12\" y=\"7\" width=\"8\" height=\"10\" rx=\"1.5\" fill=\"{{A}}\" fill-opacity=\"0.48\"/><circle cx=\"12\" cy=\"12\" r=\"1.8\" fill=\"currentColor\" stroke=\"none\"/>","<path d=\"M12 20s-7.5-4.8-7.5-10a4.3 4.3 0 0 1 7.5-2.9A4.3 4.3 0 0 1 19.5 10c0 5.2-7.5 10-7.5 10z\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><path d=\"M12 7.5V19\" stroke-opacity=\"0.6\"/>","<rect x=\"3\" y=\"6\" width=\"18\" height=\"5\" rx=\"2.5\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><rect x=\"3\" y=\"13\" width=\"18\" height=\"5\" rx=\"2.5\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><path d=\"M12 6v5M12 13v5\"/>","<circle cx=\"9.2\" cy=\"12\" r=\"5\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><circle cx=\"14.8\" cy=\"12\" r=\"5\" fill=\"{{A}}\" fill-opacity=\"0.35\"/>","<g transform=\"rotate(-14 12 16)\"><rect x=\"6\" y=\"5\" width=\"9\" height=\"13\" rx=\"1.6\" fill=\"{{A}}\" fill-opacity=\"0.22\"/></g><g transform=\"rotate(14 12 16)\"><rect x=\"9\" y=\"5\" width=\"9\" height=\"13\" rx=\"1.6\" fill=\"{{A}}\" fill-opacity=\"0.42\"/></g>","<path d=\"M4 9h14M14 5l4 4-4 4\"/><path d=\"M20 15H6M10 11l-4 4 4 4\" stroke=\"{{A}}\"/>","<path d=\"M7 4l-3 15h6z\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M17 4l-3 15h6z\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><path d=\"M3 19h18\"/>","<path d=\"M4 17l1.5-8 3.5 3 3-5 3 5 3.5-3L20 17z\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><path d=\"M4 17h16\"/>","<path d=\"M9 17V6l9-2v11\" fill=\"none\"/><circle cx=\"6.8\" cy=\"17\" r=\"2.2\" fill=\"{{A}}\"/><circle cx=\"15.8\" cy=\"15\" r=\"2.2\" fill=\"{{A}}\"/><path d=\"M9 9.5l9-2\"/>","<path d=\"M12 4v16M8 20h8M5 8h14\"/><path d=\"M5 8l-2 5h4z\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><path d=\"M19 8l-2 5h4z\" fill=\"{{A}}\" fill-opacity=\"0.4\"/>"],"party":["<path d=\"M12 3v3\"/><circle cx=\"12\" cy=\"13\" r=\"6.8\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><path d=\"M5.5 13h13M12 6.2v13.6M7.2 8.8c2.8 1.5 6.8 1.5 9.6 0M7.2 17.2c2.8-1.5 6.8-1.5 9.6 0\" stroke-width=\"1.3\"/>","<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><circle cx=\"12\" cy=\"12\" r=\"5.2\" stroke-width=\"1.2\" stroke-opacity=\"0.7\"/><circle cx=\"12\" cy=\"12\" r=\"2.3\" fill=\"{{A}}\"/>","<path d=\"M4.5 14v-2a7.5 7.5 0 0 1 15 0v2\"/><rect x=\"3.5\" y=\"13\" width=\"4\" height=\"6\" rx=\"1.6\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><rect x=\"16.5\" y=\"13\" width=\"4\" height=\"6\" rx=\"1.6\" fill=\"{{A}}\" fill-opacity=\"0.45\"/>","<path d=\"M12.5 4c2 0 3.2 1.4 3 3.2-.3 2.5-3.8 3.6-4.4 6.1-.4 1.9.8 3.7 2.8 3.7 1.7 0 3-1.2 3-2.8 0-1.7-1.4-2.8-2.9-2.5\"/><path d=\"M13 4v14.2a2.2 2.2 0 1 1-2.2-2.2\"/>","<path d=\"M9 17.5V6.5l10-2v11\"/><circle cx=\"6.8\" cy=\"17.5\" r=\"2.3\" fill=\"{{A}}\"/><circle cx=\"16.8\" cy=\"15.5\" r=\"2.3\" fill=\"{{A}}\"/>","<path d=\"M5 5h14l-7 8z\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><path d=\"M12 13v6.5M8.5 19.5h7M15.5 5l2.5-2\"/>","<path d=\"M7 5h4l-.6 6.2a2 2 0 0 1-3.8 0z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M13 5h4l-.6 6.2a2 2 0 0 1-3.8 0z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M8.5 13v6M15.5 13v6M6.5 19h4M13.5 19h4M12 3v1.5\"/>","<path d=\"M5 19l4-10 6 6z\" fill=\"{{A}}\" fill-opacity=\"0.38\"/><path d=\"M13 5l1.5 2M18 8l-2 1.2M17 14l2 .8M11 4.5l-.5 2\" stroke-linecap=\"round\"/><circle cx=\"16.5\" cy=\"5.5\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/>","<rect x=\"4\" y=\"12\" width=\"3\" height=\"7\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.5\"/><rect x=\"8.5\" y=\"6\" width=\"3\" height=\"13\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><rect x=\"13\" y=\"9\" width=\"3\" height=\"10\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.5\"/><rect x=\"17.5\" y=\"14\" width=\"3\" height=\"5\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.35\"/>","<rect x=\"5\" y=\"3.5\" width=\"14\" height=\"17\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><circle cx=\"12\" cy=\"8.2\" r=\"1.6\" fill=\"{{A}}\"/><circle cx=\"12\" cy=\"14.5\" r=\"3.4\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><circle cx=\"12\" cy=\"14.5\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/>","<circle cx=\"12\" cy=\"12\" r=\"4\" fill=\"{{A}}\" fill-opacity=\"0.5\"/><path d=\"M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1\"/>","<rect x=\"3\" y=\"6\" width=\"18\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><circle cx=\"8.5\" cy=\"11.5\" r=\"2\" fill=\"{{A}}\"/><circle cx=\"15.5\" cy=\"11.5\" r=\"2\" fill=\"{{A}}\"/><path d=\"M6.5 18l1.2-2.5h8.6l1.2 2.5\"/>","<rect x=\"3\" y=\"5\" width=\"18\" height=\"14\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.2\"/><circle cx=\"10.2\" cy=\"12\" r=\"4.6\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><circle cx=\"10.2\" cy=\"12\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/><path d=\"M17.5 8v5.5L15 15\"/>","<rect x=\"9\" y=\"3.5\" width=\"6\" height=\"10\" rx=\"3\" fill=\"{{A}}\" fill-opacity=\"0.35\"/><path d=\"M6 10.5a6 6 0 0 0 12 0M12 16.5V20M9 20h6\"/>","<path d=\"M6 8l12-3\"/><rect x=\"3\" y=\"8\" width=\"18\" height=\"11\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><circle cx=\"8\" cy=\"14\" r=\"2.6\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><circle cx=\"16\" cy=\"14\" r=\"2.6\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><path d=\"M11 11h2\"/>","<path d=\"M15.8 14.5A5.8 5.8 0 0 1 9.5 6.2 6.8 6.8 0 1 0 15.8 14.5z\" fill=\"{{A}}\" fill-opacity=\"0.36\"/><path d=\"M17 5l.5 1.3 1.3.5-1.3.5L17 8.6l-.5-1.3-1.3-.5 1.3-.5zM19.5 10.5l.4 1 1 .4-1 .4-.4 1-.4-1-1-.4 1-.4z\" fill=\"currentColor\" stroke=\"none\"/>"],"strictly":["<path d=\"M7 4h10v5a5 5 0 0 1-10 0V4z\" fill=\"{{A}}\" fill-opacity=\"0.38\"/><path d=\"M7 6H4.5a2 2 0 0 0 2 3.2M17 6h2.5a2 2 0 0 1-2 3.2M12 14v4M8.5 20h7\"/>","<path d=\"M8.5 3.5l3.5 5 3.5-5\"/><circle cx=\"12\" cy=\"14.2\" r=\"5.5\" fill=\"{{A}}\" fill-opacity=\"0.36\"/><path d=\"M12 11.4l.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3z\" fill=\"currentColor\" stroke=\"none\"/>","<rect x=\"9\" y=\"6\" width=\"6\" height=\"14\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><rect x=\"3\" y=\"11\" width=\"6\" height=\"9\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><rect x=\"15\" y=\"13\" width=\"6\" height=\"7\" rx=\"1\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><path d=\"M12 9.5v3\"/>","<path d=\"M12 3.5l2.6 5.4 5.9.8-4.3 4.2 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.2 5.9-.8z\" fill=\"{{A}}\" fill-opacity=\"0.38\"/>","<path d=\"M4 17h15.5c1 0 1.2-1.4.2-2-2.4-1.3-4.5-3.4-6-6.5L11 5.5 8 10l-3 2.5V17z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M5.5 17v2.5\"/>","<path d=\"M4 15.5h16a1.5 1.5 0 0 1 0 3H4a1.5 1.5 0 0 1 0-3z\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><path d=\"M4.5 15.5V9.5l3.5-2 4.5 3.5 5 1.5a3 3 0 0 1 2 3\"/><path d=\"M11 10.5l1.2-1.2M13.2 11.4l1-1.2\"/>","<path d=\"M7.5 20L10 4.5h4L16.5 20z\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M12 16l4.8-8.2\"/><circle cx=\"15\" cy=\"10.8\" r=\"1.4\" fill=\"{{A}}\"/>","<path d=\"M8 3h8l-1 4H9z\" fill=\"{{A}}\" fill-opacity=\"0.5\"/><path d=\"M9 7L4 20h16L15 7z\" fill=\"{{A}}\" fill-opacity=\"0.2\"/><ellipse cx=\"12\" cy=\"19.5\" rx=\"6\" ry=\"1.6\"/>","<path d=\"M4 17.5l1.8-9.5L10 12l2-6 2 6 4.2-4L20 17.5z\" fill=\"{{A}}\" fill-opacity=\"0.38\"/><path d=\"M4 20h16\"/>","<path d=\"M9 19a7.5 7.5 0 0 1-3-11.5M15 19a7.5 7.5 0 0 0 3-11.5\"/><path d=\"M5.5 11.5l2-1M5.5 14.5l2-.5M18.5 11.5l-2-1M18.5 14.5l-2-.5\"/><circle cx=\"12\" cy=\"12\" r=\"3\" fill=\"{{A}}\" fill-opacity=\"0.4\"/>","<path d=\"M9.5 3h5M12 3v3\"/><circle cx=\"12\" cy=\"13\" r=\"7\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><path d=\"M12 9.5V13l2.6 1.8\"/>","<circle cx=\"12\" cy=\"9.5\" r=\"5\" fill=\"{{A}}\" fill-opacity=\"0.36\"/><path d=\"M9 13.8L7.5 20.5 12 18.2l4.5 2.3-1.5-6.7\"/>","<rect x=\"5\" y=\"4.5\" width=\"14\" height=\"16\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.24\"/><path d=\"M9 3h6v3H9z\"/><path d=\"M8.5 11h7M8.5 14.5h4.5\"/><path d=\"M15.5 14l1 1 2-2\"/>","<path d=\"M4 8l6 4-6 4V8zM20 8l-6 4 6 4V8z\" fill=\"{{A}}\" fill-opacity=\"0.38\"/><circle cx=\"12\" cy=\"12\" r=\"2.2\" fill=\"{{A}}\"/>","<path d=\"M12.5 3.5c2 3 5.5 5.4 5.5 10a6 6 0 1 1-12 0c0-2.5 1.4-4.5 2.8-5.8-.1 1.7.8 2.8 2 2.8.8-2.2 1.2-4.4 1.7-7z\" fill=\"{{A}}\" fill-opacity=\"0.36\"/>"],"hangout":["<path d=\"M5 9h11v5.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5V9z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M16 10h2a2.2 2.2 0 0 1 0 4.4h-2\"/><path d=\"M8.5 4.5c0 1.2 1 1.8 1 3M12.5 4.5c0 1.2 1 1.8 1 3\"/>","<path d=\"M5 10h14v3a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-3z\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M4 19h16M14 10v3.5l1.5 1.5\"/>","<path d=\"M12 3.5l8.5 15.5a12 12 0 0 1-17 0z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><circle cx=\"10.5\" cy=\"12\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"14\" cy=\"14.2\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"10\" cy=\"16\" r=\"1.1\" fill=\"currentColor\" stroke=\"none\"/>","<path d=\"M4 15c0-5 3.5-8.5 8-8.5s8 3.5 8 8.5c-1.8 1.4-4 2-8 2s-6.2-.6-8-2z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M8.5 7.5l1.5 8M15.5 7.5l-1.5 8\"/>","<path d=\"M8.5 12h7L12 20.5z\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><path d=\"M7.5 12a4.5 4.5 0 0 1 9 0\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><circle cx=\"12\" cy=\"6.2\" r=\"1.2\" fill=\"currentColor\" stroke=\"none\"/>","<rect x=\"3.5\" y=\"7\" width=\"17\" height=\"12\" rx=\"2.2\" fill=\"{{A}}\" fill-opacity=\"0.26\"/><path d=\"M8.5 7l1.5-2.5h4L15.5 7\"/><circle cx=\"12\" cy=\"13\" r=\"3.4\" fill=\"{{A}}\" fill-opacity=\"0.4\"/>","<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><ellipse cx=\"12\" cy=\"12\" rx=\"3.8\" ry=\"8.5\"/><path d=\"M3.8 12h16.4\"/>","<rect x=\"4\" y=\"7.5\" width=\"16\" height=\"12\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M9 7.5V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v2.5M8.5 7.5v12M15.5 7.5v12\"/>","<rect x=\"5.5\" y=\"4\" width=\"13\" height=\"12.5\" rx=\"2.5\" fill=\"{{A}}\" fill-opacity=\"0.26\"/><path d=\"M5.5 10.5h13M9 16.5l-2 3.5M15 16.5l2 3.5\"/><circle cx=\"9\" cy=\"13.5\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/><circle cx=\"15\" cy=\"13.5\" r=\"1\" fill=\"currentColor\" stroke=\"none\"/>","<circle cx=\"6.5\" cy=\"15.5\" r=\"3.5\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><circle cx=\"17.5\" cy=\"15.5\" r=\"3.5\" fill=\"{{A}}\" fill-opacity=\"0.22\"/><path d=\"M6.5 15.5l4-7h4.5l2.5 7M10.5 8.5l2 7M9 6.5h2.5\"/>","<path d=\"M20.5 4.5L3.5 11l6.5 2.5L12.5 20z\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><path d=\"M20.5 4.5L10 13.5\"/>","<path d=\"M4 12a8 8 0 0 1 16 0z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M12 4v14a2 2 0 0 1-4 0\"/>","<rect x=\"3\" y=\"9.5\" width=\"7.2\" height=\"5.5\" rx=\"2.5\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><rect x=\"13.8\" y=\"9.5\" width=\"7.2\" height=\"5.5\" rx=\"2.5\" fill=\"{{A}}\" fill-opacity=\"0.4\"/><path d=\"M10.2 12h3.6M3 10.5l2-3M21 10.5l-2-3\"/>","<path d=\"M12 4.5c2 2.5 4.5 4.5 4.5 7.8a4.5 4.5 0 0 1-9 0c0-2.1 1.1-3.6 2.2-4.8 0 1.4.8 2.2 1.6 2.2.4-1.7.5-3.4.7-5.2z\" fill=\"{{A}}\" fill-opacity=\"0.38\"/><path d=\"M5 19.5l14-2.5M5 17l14 2.5\"/>","<path d=\"M4 6.5a2.5 2.5 0 0 1 2.5-2.5h11A2.5 2.5 0 0 1 20 6.5v7a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 3.5V16A2.5 2.5 0 0 1 4 13.5v-7z\" fill=\"{{A}}\" fill-opacity=\"0.26\"/><path d=\"M12 13s-2.8-1.8-2.8-3.6a1.7 1.7 0 0 1 2.8-1.2 1.7 1.7 0 0 1 2.8 1.2C14.8 11.2 12 13 12 13z\" fill=\"{{A}}\" stroke-width=\"1.2\"/>"],"registration":["<rect x=\"5\" y=\"4.5\" width=\"14\" height=\"16\" rx=\"2\" fill=\"{{A}}\" fill-opacity=\"0.25\"/><path d=\"M9 3h6v3H9z\"/><path d=\"M9 12.8l2 2 4.2-4.4\"/>","<circle cx=\"6.5\" cy=\"12\" r=\"2.8\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><circle cx=\"17.5\" cy=\"12\" r=\"2.8\" fill=\"{{A}}\" fill-opacity=\"0.45\"/><path d=\"M9.3 12h5.4M12 7v2M12 15v2\"/>","<circle cx=\"8.5\" cy=\"8\" r=\"2.5\" fill=\"{{A}}\"/><circle cx=\"15.5\" cy=\"8\" r=\"2.5\" fill=\"{{A}}\"/><path d=\"M4.5 19v-2.5a4 4 0 0 1 7.5-1.9M19.5 19v-2.5a4 4 0 0 0-7.5-1.9\"/>","<path d=\"M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4\"/><circle cx=\"12\" cy=\"12\" r=\"2\" fill=\"{{A}}\"/>","<path d=\"M12 5a7 7 0 1 1-6.2 10.2\"/><path d=\"M5.5 11.5l.3 3.7 3.5-1.2\"/><circle cx=\"12\" cy=\"12\" r=\"2.4\" fill=\"{{A}}\" fill-opacity=\"0.5\"/>","<circle cx=\"12\" cy=\"6\" r=\"2\" fill=\"{{A}}\"/><path d=\"M12 8v11M8.5 11h7M5.5 14a6.5 6.5 0 0 0 13 0\"/>","<path d=\"M3 10c3-4 6 4 9 0s6 4 9 0\"/><path d=\"M3 15c3-4 6 4 9 0s6 4 9 0\" stroke=\"{{A}}\" stroke-opacity=\"0.9\"/>","<path d=\"M7.5 16c-2.5 0-4-1.8-4-4s1.5-4 4-4c3 0 6 8 9 8 2.5 0 4-1.8 4-4s-1.5-4-4-4c-3 0-6 8-9 8z\" fill=\"{{A}}\" fill-opacity=\"0.24\"/>","<circle cx=\"12\" cy=\"12\" r=\"8.5\" fill=\"{{A}}\" fill-opacity=\"0.2\"/><polygon points=\"16.2,7.8 13.7,13.7 7.8,16.2 10.3,10.3\" fill=\"{{A}}\" fill-opacity=\"0.55\"/>","<path d=\"M6.5 4.5h11a1.5 1.5 0 0 1 1.5 1.5v14l-7-4-7 4V6a1.5 1.5 0 0 1 1.5-1.5z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/>","<path d=\"M4 10v4a1 1 0 0 0 1 1h2l7.5 4V5L7 9H5a1 1 0 0 0-1 1z\" fill=\"{{A}}\" fill-opacity=\"0.32\"/><path d=\"M18 9.5a3 3 0 0 1 0 5M7 15l1 4.5\"/>","<circle cx=\"8\" cy=\"12\" r=\"4\" fill=\"{{A}}\" fill-opacity=\"0.3\"/><path d=\"M12 12h8.5M17.5 12v3M20 12v2\"/>","<path d=\"M16.5 8.5l-6.8 6.8a2 2 0 1 1-2.8-2.8l7.5-7.5a3.5 3.5 0 0 1 5 5l-7.5 7.5a5 5 0 0 1-7-7l6.2-6.2\"/>","<path d=\"M12 3.5l7.5 3v5.5c0 4.5-3.2 7.5-7.5 8.8-4.3-1.3-7.5-4.3-7.5-8.8V6.5z\" fill=\"{{A}}\" fill-opacity=\"0.28\"/><path d=\"M8.8 12.2l2.2 2.2 4.3-4.6\"/>","<circle cx=\"12\" cy=\"12\" r=\"5\" fill=\"{{A}}\" fill-opacity=\"0.38\"/><path d=\"M12 3.5v2M12 18.5v2M3.5 12h2M18.5 12h2M6 6l1.4 1.4M16.6 16.6L18 18M18 6l-1.4 1.4M7.4 16.6L6 18\"/>"]};
  /* __SP_BOARD_DATA_END__ */
  var EXTRA_PURPOSE_LABELS_MAP = {"fr":{"registration":"Inscription","strictly":"Strictly","hangout":"Social & sorties"},"pl":{"registration":"Rejestracja","strictly":"Strictly","hangout":"Social i spotkanie"}};
  var AVATAR_PATTERNS = ['dots', 'waves', 'slot', 'stripes', 'sparks'];

  function hashSummaryIdx(seed, mod) {
    if (mod <= 1) return 0;
    var h = 2166136261;
    var s = String(seed || '');
    for (var k = 0; k < s.length; k++) {
      h ^= s.charCodeAt(k);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % mod;
  }

  function normalizePurposes(raw) {
    var arr = Array.isArray(raw) ? raw : String(raw || '').split(',');
    var set = {};
    for (var i = 0; i < arr.length; i++) {
      var v = String(arr[i] || '').trim().toLowerCase();
      if (v) set[v] = true;
    }
    return PURPOSE_OPTS.filter(function (o) {
      return !!set[o];
    });
  }

  function formatDisplayPrice(rawPrice) {
    var raw = String(rawPrice || '').trim();
    if (!raw) return '';
    if (/^\d+(?:[.,]\d{1,2})?$/.test(raw)) {
      var num = Number.parseFloat(raw.replace(',', '.'));
      if (isFinite(num)) return (Number.isInteger(num) ? String(num) : num.toFixed(2)) + ' €';
    }
    return raw;
  }

  function parseBoardTs(iso) {
    var raw = String(iso || '').trim();
    var normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(raw)
      ? raw.replace(' ', 'T') + 'Z'
      : raw;
    return Date.parse(normalized);
  }

  function formatAge(iso, langOrIsEn) {
    var lang = langCode(langOrIsEn);
    var ts = parseBoardTs(iso);
    if (!isFinite(ts)) return '';
    var hrs = Math.floor(Math.max(0, Date.now() - ts) / 3600000);
    if (hrs < 1) {
      if (lang === 'fr') return 'à l’instant';
      if (lang === 'pl') return 'przed chwilą';
      return lang === 'en' ? 'just now' : 'gerade eben';
    }
    if (hrs < 24) {
      if (lang === 'fr') return 'il y a ' + hrs + ' h';
      if (lang === 'pl') return hrs + ' godz. temu';
      return lang === 'en' ? hrs + 'h ago' : 'vor ' + hrs + ' Std.';
    }
    var days = Math.floor(hrs / 24);
    if (lang === 'fr') return 'il y a ' + days + ' j';
    if (lang === 'pl') return days === 1 ? '1 dzień temu' : days + ' dni temu';
    if (lang === 'en') return days + 'd ago';
    return days === 1 ? 'vor 1 Tag' : 'vor ' + days + ' Tagen';
  }

  function avatarPoolKey(p) {
    if (p.boardType === 'ticket') {
      var toks = String(p.ticketKind || '')
        .split(',')
        .map(function (s) {
          return s.trim().toLowerCase();
        })
        .filter(Boolean);
      if (toks.length === 1 && toks[0] === 'couple_both') return 'couple_both';
      if (toks.indexOf('single') >= 0) return 'single';
      if (toks.indexOf('couple_part') >= 0) return 'couple_part';
      if (toks.indexOf('couple_both') >= 0) return 'couple_both';
      if (toks.indexOf('party') >= 0) return 'party';
      return 'single';
    }
    var purposes = normalizePurposes(p.pairupPurposes);
    if (purposes.indexOf('strictly') >= 0) return 'strictly';
    if (purposes.indexOf('hangout') >= 0) return 'hangout';
    return 'registration';
  }

  function boardAvatarSvg(p) {
    var seed = String(p.id || '').trim() || String(p.displayName || '').trim() || 'board';
    var pal = AVATAR_PALETTES[hashSummaryIdx(seed, AVATAR_PALETTES.length)] || {
      bg: '#ccfbf1',
      fg: '#115e59',
      accent: '#0d9488',
    };
    var pat = AVATAR_PATTERNS[hashSummaryIdx(seed + ':pat', AVATAR_PATTERNS.length)];
    var clipId = 'ba-' + hashSummaryIdx(seed + ':clip', 999999);
    var patSvg = '';
    if (pat === 'dots')
      patSvg =
        '<circle cx="9" cy="10" r="2.2" fill="' +
        pal.accent +
        '" opacity="0.24"/><circle cx="31" cy="12" r="1.6" fill="' +
        pal.accent +
        '" opacity="0.2"/><circle cx="11" cy="30" r="1.8" fill="' +
        pal.accent +
        '" opacity="0.2"/>';
    else if (pat === 'waves')
      patSvg =
        '<path d="M-2 13Q8 8 18 13T42 13" fill="none" stroke="' +
        pal.accent +
        '" stroke-width="1.5" opacity="0.22"/><path d="M-2 29Q8 24 18 29T42 29" fill="none" stroke="' +
        pal.accent +
        '" stroke-width="1.5" opacity="0.18"/>';
    else if (pat === 'slot')
      patSvg =
        '<line x1="2" y1="30" x2="38" y2="30" stroke="' +
        pal.accent +
        '" stroke-width="1.3" opacity="0.24"/><line x1="2" y1="10" x2="38" y2="10" stroke="' +
        pal.accent +
        '" stroke-width="1.1" opacity="0.16"/>';
    else if (pat === 'stripes')
      patSvg =
        '<path d="M-4 16L16 -4M6 44L44 6M-4 32L32 -4" stroke="' +
        pal.accent +
        '" stroke-width="1.8" opacity="0.16"/>';
    else
      patSvg =
        '<path d="M9 7l1 2.2 2.2 1-2.2 1-1 2.2-1-2.2-2.2-1 2.2-1z" fill="' +
        pal.accent +
        '" opacity="0.28"/><path d="M30 8l.7 1.6 1.6.7-1.6.7-.7 1.6-.7-1.6-1.6-.7 1.6-.7z" fill="' +
        pal.accent +
        '" opacity="0.22"/>';
    var poolKey = avatarPoolKey(p);
    var pool = AVATAR_POOL_SVGS[poolKey] || AVATAR_POOL_SVGS.registration || [];
    var variantSeed =
      typeof p.summaryVariant === 'number' && Math.floor(p.summaryVariant) === p.summaryVariant
        ? seed + ':m:' + p.summaryVariant
        : seed + ':m';
    var rawMotif = pool[hashSummaryIdx(variantSeed, pool.length)] || pool[0] || '';
    var motifSvg = String(rawMotif).replace(/\{\{A\}\}/g, pal.accent);
    var purposes = p.boardType === 'pairup' ? normalizePurposes(p.pairupPurposes) : [];
    var badgeKind =
      p.boardType === 'ticket'
        ? 'ticket'
        : purposes.indexOf('strictly') >= 0
          ? 'strictly'
          : purposes.indexOf('hangout') >= 0
            ? 'hangout'
            : 'registration';
    var badgeIcon =
      '<path d="M29 32.3l2 2 4.2-4.4" fill="none" stroke="' +
      pal.bg +
      '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>';
    if (badgeKind === 'ticket')
      badgeIcon =
        '<path d="M27.8 30.2h8.4v1.3a.8.8 0 0 0 0 1.6v1.3h-8.4v-1.3a.8.8 0 0 0 0-1.6z" fill="' +
        pal.bg +
        '"/>';
    else if (badgeKind === 'strictly')
      badgeIcon =
        '<path d="M32 27.6l1.2 2.5 2.7.4-2 1.9.5 2.7-2.4-1.3-2.4 1.3.5-2.7-2-1.9 2.7-.4z" fill="' +
        pal.bg +
        '"/>';
    else if (badgeKind === 'hangout')
      badgeIcon =
        '<path d="M33.6 28.2v5.1a1.5 1.5 0 1 1-1.1-1.45v-2.8l-2.4.7v4.1a1.5 1.5 0 1 1-1.1-1.45v-3.5l4.6-1.3z" fill="' +
        pal.bg +
        '"/>';
    return (
      '<svg class="sp-avatar-svg" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true" focusable="false"><defs><clipPath id="' +
      clipId +
      '"><circle cx="20" cy="20" r="19"/></clipPath></defs><g clip-path="url(#' +
      clipId +
      ')"><rect width="40" height="40" fill="' +
      pal.bg +
      '"/>' +
      patSvg +
      '<g transform="translate(8.4 7.8) scale(0.95)" fill="none" stroke="' +
      pal.fg +
      '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="' +
      pal.fg +
      '">' +
      motifSvg +
      '</g></g><circle cx="32" cy="32" r="7.5" fill="#ffffff" stroke="' +
      pal.bg +
      '" stroke-width="1.5"/>' +
      badgeIcon +
      '</svg>'
    );
  }

  function pingMode(cfg, fallback) {
    if (cfg && cfg.display === 'nudge') {
      return cfg.show === 'all' ? 'nudge' : 'nudge:' + cfg.show;
    }
    return fallback;
  }

  function nudgeCounts(posts) {
    var c = { tickets: 0, tLeader: 0, tFollower: 0, pFollower: 0, pLeader: 0, pAny: 0 };
    posts.forEach(function (p) {
      if (p.boardType === 'ticket') {
        if (p.direction !== 'offer') return;
        c.tickets += 1;
        if (p.role === 'leader') c.tLeader += 1;
        else if (p.role === 'follower') c.tFollower += 1;
        return;
      }
      // pairup: seek = gesuchte Rolle, offer = eigene Rolle
      var self = p.role === 'leader' || p.role === 'follower' ? p.role : '';
      if (self && p.direction === 'seek') self = self === 'leader' ? 'follower' : 'leader';
      if (self === 'follower') c.pFollower += 1;
      else if (self === 'leader') c.pLeader += 1;
      else c.pAny += 1;
    });
    c.partners = c.pFollower + c.pLeader + c.pAny;
    return c;
  }

  function nudgeParts(c, show, langOrIsEn) {
    var lang = langCode(langOrIsEn);
    var parts = [];
    if (show !== 'partners' && c.tickets > 0) {
      var roles = [];
      if (c.tLeader > 0) roles.push(c.tLeader + ' Leader');
      if (c.tFollower > 0) roles.push(c.tFollower + ' Follower');
      var t =
        lang === 'fr'
          ? c.tickets + (c.tickets === 1 ? ' billet disponible' : ' billets disponibles')
          : lang === 'pl'
            ? c.tickets + (c.tickets === 1 ? ' bilet dostępny' : ' bilety dostępne')
            : lang === 'en'
              ? c.tickets + (c.tickets === 1 ? ' ticket' : ' tickets') + ' available to take over'
              : c.tickets + (c.tickets === 1 ? ' Ticket' : ' Tickets') + ' zur Weitergabe';
      parts.push(t + (roles.length ? ' (' + roles.join(', ') + ')' : ''));
    }
    if (show !== 'tickets' && c.partners > 0) {
      if (c.pFollower > 0 && c.pLeader === 0 && c.pAny === 0) {
        parts.push(
          lang === 'fr'
            ? c.pFollower + ' Follower ' + (c.pFollower === 1 ? 'cherche' : 'cherchent') + ' un Leader pour s’inscrire ensemble'
            : lang === 'pl'
              ? c.pFollower + ' Follower ' + (c.pFollower === 1 ? 'szuka' : 'szukają') + ' Leadera do wspólnego zapisu'
              : lang === 'en'
                ? c.pFollower + (c.pFollower === 1 ? ' Follower is' : ' Followers are') + ' looking for a Leader to register together'
                : c.pFollower + ' Follower ' + (c.pFollower === 1 ? 'sucht' : 'suchen') + ' einen Leader zum gemeinsamen Anmelden',
        );
      } else if (c.pLeader > 0 && c.pFollower === 0 && c.pAny === 0) {
        parts.push(
          lang === 'fr'
            ? c.pLeader + ' Leader ' + (c.pLeader === 1 ? 'cherche' : 'cherchent') + ' un Follower pour s’inscrire ensemble'
            : lang === 'pl'
              ? c.pLeader + ' Leader ' + (c.pLeader === 1 ? 'szuka' : 'szukają') + ' Followera do wspólnego zapisu'
              : lang === 'en'
                ? c.pLeader + (c.pLeader === 1 ? ' Leader is' : ' Leaders are') + ' looking for a Follower to register together'
                : c.pLeader + ' Leader ' + (c.pLeader === 1 ? 'sucht' : 'suchen') + ' eine:n Follower zum gemeinsamen Anmelden',
        );
      } else {
        parts.push(
          lang === 'fr'
            ? c.partners + (c.partners === 1 ? ' danseur cherche' : ' danseurs cherchent') + ' un partenaire d’inscription'
            : lang === 'pl'
              ? c.partners + (c.partners === 1 ? ' tancerz szuka' : ' tancerzy szuka') + ' partnera do zapisu'
              : lang === 'en'
                ? c.partners + (c.partners === 1 ? ' dancer is' : ' dancers are') + ' looking for a registration partner'
                : c.partners + (c.partners === 1 ? ' Tänzer:in sucht' : ' Tänzer:innen suchen') + ' Anmeldepartner:in',
        );
      }
    }
    return parts;
  }

  function initialBoardFilter(show) {
    if (show === 'tickets') return 'ticket';
    if (show === 'partners') return 'pairup';
    return 'all';
  }

  function mountWidget(host) {
    if (!host || host.__spBoardMounted) return;
    host.__spBoardMounted = true;

    var shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    var initialCfg = readConfig(host);
    var state = { filter: initialBoardFilter(initialCfg.show), posts: [], loading: true, error: false };

    function renderNudge(cfg, lang, eventUrl) {
      var parts = [];
      if (cfg.eventId && !state.loading && !state.error) {
        var c = nudgeCounts(state.posts);
        var relevant =
          cfg.show === 'tickets' ? c.tickets : cfg.show === 'partners' ? c.partners : c.tickets + c.partners;
        if (relevant >= cfg.min) parts = nudgeParts(c, cfg.show, lang);
      }
      if (parts.length === 0) {
        shadow.innerHTML = '';
        host.style.display = 'none';
        return;
      }
      host.style.display = '';
      shadow.innerHTML =
        '<style>' +
        STYLES +
        '.sp-nudge { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; padding: 8px 12px; border-radius: 10px;' +
        ' border: 1px solid var(--sp-accent-border); background: var(--sp-accent-bg); color: var(--sp-text);' +
        ' font-size: 13px; font-weight: 600; text-decoration: none; }' +
        '.sp-nudge:hover { opacity: 0.85; }' +
        '.sp-nudge-brand { margin-left: auto; font-size: 11px; font-weight: 700; color: var(--sp-muted); }' +
        '</style>' +
        '<div class="sp-card sp-card-nudge" data-theme="' +
        esc(cfg.theme) +
        '" style="padding:0;border:0;background:transparent">' +
        '<a class="sp-nudge" href="' +
        eventUrl +
        '" target="_blank" rel="noopener noreferrer">' +
        '<span>' +
        esc(parts.join(' · ')) +
        '</span>' +
        '<span class="sp-nudge-brand">sugarpush.dance ↗</span>' +
        '</a></div>';
      shadow.querySelectorAll('a[href]').forEach(function (link) {
        link.addEventListener('click', function (ev) {
          if (cfg.blockLinks) ev.preventDefault();
          sendEmbedPing(cfg, pingMode(cfg, mode), 'click');
        });
      });
    }

    function render() {
      var cfg = readConfig(host);
      var lang = cfg.lang;
      var eventUrl = esc(cfg.eventUrl);

      if (cfg.display === 'nudge') {
        renderNudge(cfg, lang, eventUrl);
        return;
      }

      var tCount = 0;
      var pCount = 0;
      state.posts.forEach(function (p) {
        if (p.boardType === 'ticket') tCount += 1;
        else pCount += 1;
      });

      var activeFilter = cfg.showFilters ? state.filter : initialBoardFilter(cfg.show);
      var filtered = state.posts.filter(function (p) {
        return activeFilter === 'all' || p.boardType === activeFilter;
      });
      var visible = filtered.slice(0, cfg.limit);
      var remaining = Math.max(0, filtered.length - visible.length);

      var copy = {
        de: {
          missingId: 'Attribut event-id fehlt.',
          loading: 'Lade aktuelle Pinnwand…',
          loadErr: 'Einträge konnten gerade nicht geladen werden. ',
          openSite: 'Auf sugarpush.dance öffnen ↗',
          emptyAll: 'Aktuell noch keine offenen Einträge. Ticket abzugeben oder Anmeldepartner:in gesucht?',
          filterAll: 'Alle',
          filterTickets: 'Tickets',
          filterPair: 'Partner',
          emptyTicket: 'Aktuell noch keine offenen Ticket-Einträge.',
          emptyPair: 'Aktuell noch keine offenen Partnergesuche.',
          pricePrefix: 'Preis: ',
          message: 'Nachricht ↗',
          viewAll: function (n) { return 'Alle ' + n + ' Einträge auf sugarpush.dance ↗'; },
          disclaimer: 'Schwarzes Brett: Zahlung &amp; Umschreibung bleiben zu 100 % beim Veranstalter.',
          titleTicket: 'Ticket-Weitergabe',
          titlePair: 'Partnersuche',
          titleAll: 'Warteliste &amp; Tickets',
          subTicket: 'Ticket fair zum Originalpreis weitergeben oder finden.',
          subPair: 'Anmeldepartner:in für die Warteliste finden.',
          subAll: 'Anmeldepartner:in finden oder Ticket fair zum Originalpreis weitergeben.',
          newPost: 'Eintrag erstellen ↗',
        },
        en: {
          missingId: 'Missing event-id attribute.',
          loading: 'Loading live board…',
          loadErr: 'Could not load entries right now. ',
          openSite: 'Open on sugarpush.dance ↗',
          emptyAll: 'No active ticket or pair-up posts yet. Need a spot or want to pass on a ticket?',
          filterAll: 'All',
          filterTickets: 'Tickets',
          filterPair: 'Pair Up',
          emptyTicket: 'No active ticket posts yet.',
          emptyPair: 'No active pair-up posts yet.',
          pricePrefix: 'Price: ',
          message: 'Message ↗',
          viewAll: function (n) { return 'View all ' + n + ' posts on sugarpush.dance ↗'; },
          disclaimer: 'Community board: payment &amp; name transfer stay 100% with the organizer.',
          titleTicket: 'Ticket Swap',
          titlePair: 'Partner Search',
          titleAll: 'Waitlist &amp; Tickets Board',
          subTicket: 'Pass on or find a ticket at face value max.',
          subPair: 'Find a registration partner for the waitlist.',
          subAll: 'Find a registration partner or pass on a ticket at face value max.',
          newPost: 'New post ↗',
        },
        fr: {
          missingId: 'Attribut event-id manquant.',
          loading: 'Chargement du tableau en direct…',
          loadErr: 'Impossible de charger les annonces pour le moment. ',
          openSite: 'Ouvrir sur sugarpush.dance ↗',
          emptyAll: 'Aucune annonce ouverte pour le moment. Un billet à revendre ou besoin d’un partenaire ?',
          filterAll: 'Tout',
          filterTickets: 'Billets',
          filterPair: 'Duo',
          emptyTicket: 'Aucune annonce de billet pour le moment.',
          emptyPair: 'Aucune recherche de partenaire pour le moment.',
          pricePrefix: 'Prix : ',
          message: 'Message ↗',
          viewAll: function (n) { return 'Voir les ' + n + ' annonces sur sugarpush.dance ↗'; },
          disclaimer: 'Tableau communautaire : le paiement et le transfert restent à 100 % chez l’organisateur.',
          titleTicket: 'Revente de billets',
          titlePair: 'Recherche de partenaire',
          titleAll: 'Liste d’attente &amp; Billets',
          subTicket: 'Revendez ou trouvez un billet au prix d’origine max.',
          subPair: 'Trouvez un partenaire d’inscription pour la liste d’attente.',
          subAll: 'Trouvez un partenaire d’inscription ou revendez un billet au prix d’origine.',
          newPost: 'Nouvelle annonce ↗',
        },
        pl: {
          missingId: 'Brak atrybutu event-id.',
          loading: 'Ładowanie aktualnej tablicy…',
          loadErr: 'Nie udało się teraz wczytać ogłoszeń. ',
          openSite: 'Otwórz na sugarpush.dance ↗',
          emptyAll: 'Brak aktywnych ogłoszeń. Chcesz oddać bilet lub szukasz partnera do zapisu?',
          filterAll: 'Wszystkie',
          filterTickets: 'Bilety',
          filterPair: 'Para',
          emptyTicket: 'Brak aktywnych ogłoszeń biletów.',
          emptyPair: 'Brak aktywnych ogłoszeń partnerów.',
          pricePrefix: 'Cena: ',
          message: 'Wiadomość ↗',
          viewAll: function (n) { return 'Zobacz wszystkie ' + n + ' ogłoszeń na sugarpush.dance ↗'; },
          disclaimer: 'Tablica społeczności: płatność i przepisanie biletu w 100% zostają u organizatora.',
          titleTicket: 'Wymiana biletów',
          titlePair: 'Szukanie partnera',
          titleAll: 'Lista oczekujących i Bilety',
          subTicket: 'Przekaż lub znajdź bilet maksymalnie w cenie nominalnej.',
          subPair: 'Znajdź partnera do zapisu na listę oczekujących.',
          subAll: 'Znajdź partnera do zapisu lub przekaż bilet w cenie nominalnej.',
          newPost: 'Dodaj ogłoszenie ↗',
        },
      }[lang];

      var bodyHtml = '';
      if (!cfg.eventId) {
        bodyHtml = '<div class="sp-empty">' + copy.missingId + '</div>';
      } else if (state.loading) {
        bodyHtml = '<div class="sp-empty">' + copy.loading + '</div>';
      } else if (state.error) {
        bodyHtml =
          '<div class="sp-empty">' +
          copy.loadErr +
          '<a class="sp-brand" href="' +
          eventUrl +
          '" target="_blank" rel="noopener noreferrer">' +
          copy.openSite +
          '</a></div>';
      } else if (state.posts.length === 0) {
        bodyHtml = '<div class="sp-empty">' + copy.emptyAll + '</div>';
      } else {
        if (cfg.showFilters && tCount > 0 && pCount > 0) {
          bodyHtml +=
            '<div class="sp-filters">' +
            '<button type="button" class="sp-pill" data-f="all" aria-pressed="' +
            (activeFilter === 'all') +
            '">' +
            copy.filterAll +
            ' (' +
            state.posts.length +
            ')</button>' +
            '<button type="button" class="sp-pill" data-f="ticket" aria-pressed="' +
            (activeFilter === 'ticket') +
            '">' +
            copy.filterTickets +
            ' (' +
            tCount +
            ')</button>' +
            '<button type="button" class="sp-pill" data-f="pairup" aria-pressed="' +
            (activeFilter === 'pairup') +
            '">' +
            copy.filterPair +
            ' (' +
            pCount +
            ')</button>' +
            '</div>';
        }

        if (filtered.length === 0) {
          bodyHtml +=
            '<div class="sp-empty">' +
            (activeFilter === 'ticket' ? copy.emptyTicket : copy.emptyPair) +
            '</div>';
        } else {
          var purposeLabels = EXTRA_PURPOSE_LABELS_MAP[lang] || PURPOSE_LABELS_MAP[lang === 'de' ? 'de' : 'en'] || {};
          bodyHtml +=
            '<div class="sp-list">' +
            visible
            .map(function (p) {
              var meta = [esc(p.displayName)];
              var displayPrice = formatDisplayPrice(p.price);
              if (displayPrice) meta.push(copy.pricePrefix + esc(displayPrice));
              if (p.level) meta.push(esc(p.level));
              var age = formatAge(p.createdAt, lang);
              if (age) meta.push(esc(age));
              var cls = p.ticketKind === 'couple_part' || p.ticketKind === 'couple_both' ? 'sp-badge sp-badge-couple' : 'sp-badge';
              var purposeBadges = p.boardType === 'pairup'
                ? normalizePurposes(p.pairupPurposes).map(function (k) {
                    return '<span class="sp-badge-purpose">' + esc(purposeLabels[k] || k) + '</span>';
                  }).join('')
                : '';
              var summaryText =
                (lang === 'fr'
                  ? p.summaryFr || p.summaryEn
                  : lang === 'pl'
                    ? p.summaryPl || p.summaryEn
                    : lang === 'de'
                      ? p.summaryDe
                      : p.summaryEn) ||
                p.summary ||
                p.note ||
                '';
              return (
                '<div class="sp-entry">' +
                '<div class="sp-entry-main">' +
                '<span class="sp-avatar-wrap">' +
                boardAvatarSvg(p) +
                '</span>' +
                '<div class="sp-entry-body">' +
                '<div class="sp-badge-row"><span class="' +
                cls +
                '">' +
                esc(badgeLabel(p, lang)) +
                '</span>' +
                purposeBadges +
                '</div>' +
                '<div class="sp-meta">' +
                meta.join(' · ') +
                '</div>' +
                (summaryText ? '<p class="sp-note">' + esc(summaryText) + '</p>' : '') +
                '</div>' +
                '</div>' +
                '<div class="sp-entry-actions">' +
                '<a class="sp-btn" href="' +
                esc(replyUrl(cfg.eventUrl, p.id)) +
                '" target="_blank" rel="noopener noreferrer">' +
                copy.message +
                '</a>' +
                '</div>' +
                '</div>'
              );
            })
            .join('') +
          '</div>';

          if (remaining > 0) {
            bodyHtml +=
              '<div class="sp-more"><a class="sp-btn" href="' +
              eventUrl +
              '" target="_blank" rel="noopener noreferrer">' +
              copy.viewAll(filtered.length) +
              '</a></div>';
          }
        }
      }

      var disclaimerHtml = cfg.showDisclaimer ? '<span>' + copy.disclaimer + '</span>' : '<span></span>';

      var lockedFilter = !cfg.showFilters ? activeFilter : 'all';
      var titleText =
        lockedFilter === 'ticket'
          ? copy.titleTicket
          : lockedFilter === 'pairup'
            ? copy.titlePair
            : copy.titleAll;
      var subText =
        lockedFilter === 'ticket'
          ? copy.subTicket
          : lockedFilter === 'pairup'
            ? copy.subPair
            : copy.subAll;

      shadow.innerHTML =
        '<style>' +
        STYLES +
        '</style>' +
        '<div class="sp-card" data-theme="' +
        esc(cfg.theme) +
        '">' +
        '<div class="sp-head">' +
        '<div>' +
        '<h3 class="sp-title">' +
        titleText +
        '</h3>' +
        '<p class="sp-sub">' +
        subText +
        '</p>' +
        '</div>' +
        '<a class="sp-btn sp-btn-primary" href="' +
        eventUrl +
        '" target="_blank" rel="noopener noreferrer">+ ' +
        copy.newPost +
        '</a>' +
        '</div>' +
        bodyHtml +
        '<div class="sp-foot">' +
        disclaimerHtml +
        '<a class="sp-brand" href="' +
        esc(topicUrl(cfg)) +
        '" target="_blank" rel="noopener noreferrer">Powered by sugarpush.dance</a>' +
        '</div>' +
        '</div>';

      shadow.querySelectorAll('[data-f]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.filter = btn.getAttribute('data-f') || 'all';
          render();
        });
      });

      shadow.querySelectorAll('a[href]').forEach(function (link) {
        link.addEventListener('click', function (ev) {
          if (cfg.blockLinks) ev.preventDefault();
          sendEmbedPing(cfg, pingMode(cfg, mode), 'click');
        });
      });
    }

    var mode = detectMode(host);
    var pingedEventId = '';

    function load() {
      var cfg = readConfig(host);
      if (!cfg.eventId) {
        state.loading = false;
        render();
        return;
      }
      if (pingedEventId !== cfg.eventId) {
        pingedEventId = cfg.eventId;
        sendEmbedPing(cfg, pingMode(cfg, mode), 'view');
      }
      state.loading = true;
      state.error = false;
      render();
      if (cfg.preview && Array.isArray(window.__SPB_PREVIEW_POSTS)) {
        // Vorschau auf sugarpush.dance/veranstalter/: fiktive Beispieldaten, kein Netzwerkzugriff
        state.posts = window.__SPB_PREVIEW_POSTS;
        state.loading = false;
        render();
        return;
      }
      var url = cfg.apiBase + '/api/board?eventId=' + encodeURIComponent(cfg.eventId);
      fetch(url, { headers: { Accept: 'application/json' } })
        .then(function (r) {
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.json();
        })
        .then(function (data) {
          state.posts = data && data.ok && Array.isArray(data.posts) ? data.posts : [];
          state.loading = false;
          render();
        })
        .catch(function () {
          state.loading = false;
          state.error = true;
          render();
        });
    }

    host.__spBoardReload = load;
    load();
  }

  function mountAll() {
    document.querySelectorAll('sugarpush-board, [data-sugarpush-board]').forEach(mountWidget);
  }

  if (typeof window !== 'undefined' && window.customElements && !window.customElements.get('sugarpush-board')) {
    class SugarPushBoardElement extends HTMLElement {
      connectedCallback() {
        mountWidget(this);
      }
      static get observedAttributes() {
        return ['event-id', 'event-url', 'lang', 'theme', 'limit', 'show-disclaimer', 'show-filters', 'api-base', 'mode', 'show', 'min', 'preview'];
      }
      attributeChangedCallback() {
        if (this.__spBoardReload) this.__spBoardReload();
      }
    }
    window.customElements.define('sugarpush-board', SugarPushBoardElement);
  }

  if (typeof window !== 'undefined') {
    window.SugarPushBoard = {
      mount: mountWidget,
      mountAll: mountAll,
    };
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountAll);
    } else {
      mountAll();
    }
  }
})();
