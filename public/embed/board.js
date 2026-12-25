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
    '  gap: 10px; padding: 12px 14px; border-radius: 12px;',
    '  border: 1px solid var(--sp-border); background: var(--sp-bg);',
    '}',
    '.sp-entry-body { flex: 1 1 220px; min-width: 0; }',
    '.sp-badge {',
    '  display: inline-flex; align-items: center; padding: 2px 9px; border-radius: 9999px;',
    '  font-size: 11px; font-weight: 700; border: 1px solid var(--sp-accent-border);',
    '  background: var(--sp-accent-bg); color: var(--sp-accent);',
    '}',
    '.sp-badge-couple { border-color: var(--sp-couple-border); background: var(--sp-couple-bg); color: var(--sp-couple); }',
    '.sp-meta { margin-top: 6px; font-size: 13px; font-weight: 700; color: var(--sp-text); }',
    '.sp-note { margin: 3px 0 0; font-size: 13px; color: var(--sp-muted); }',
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
      lang: rawLang === 'de' ? 'de' : 'en',
      theme: rawTheme === 'dark' || rawTheme === 'light' ? rawTheme : 'auto',
      limit: Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(20, Math.floor(rawLimit)) : DEFAULT_LIMIT,
      showDisclaimer: rawDisclaimer !== 'false' && rawDisclaimer !== '0',
      apiBase: (attr('api-base').trim() || DEFAULT_API_BASE).replace(/\/+$/, ''),
    };
  }

  function badgeLabel(p, isEn) {
    var role = p.role === 'leader' ? 'Leader' : p.role === 'follower' ? 'Follower' : isEn ? 'Any role' : 'Egal';
    if (p.boardType === 'ticket') {
      if (p.ticketKind === 'couple_part') {
        return (
          (p.direction === 'offer'
            ? isEn
              ? 'Couple pass offer · '
              : 'Couple-Ticket Angebot · '
            : isEn
              ? 'Couple pass request · '
              : 'Couple-Ticket Gesuch · ') + role
        );
      }
      return (
        (p.direction === 'offer'
          ? isEn
            ? 'Ticket offer · '
            : 'Ticket-Angebot · '
          : isEn
            ? 'Ticket request · '
            : 'Ticket-Gesuch · ') + role
      );
    }
    return (
      (p.direction === 'offer'
        ? isEn
          ? 'Offering as '
          : 'Biete mich als '
        : isEn
          ? 'Looking for '
          : 'Suche ') +
      role +
      (p.direction === 'offer' && !isEn ? ' an' : '')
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

  function nudgeParts(c, show, isEn) {
    var parts = [];
    if (show !== 'partners' && c.tickets > 0) {
      var roles = [];
      if (c.tLeader > 0) roles.push(c.tLeader + ' Leader');
      if (c.tFollower > 0) roles.push(c.tFollower + ' Follower');
      var t = isEn
        ? c.tickets + (c.tickets === 1 ? ' ticket' : ' tickets') + ' available to take over'
        : c.tickets + (c.tickets === 1 ? ' Ticket' : ' Tickets') + ' zur Weitergabe';
      parts.push(t + (roles.length ? ' (' + roles.join(', ') + ')' : ''));
    }
    if (show !== 'tickets' && c.partners > 0) {
      if (c.pFollower > 0 && c.pLeader === 0 && c.pAny === 0) {
        parts.push(
          isEn
            ? c.pFollower + (c.pFollower === 1 ? ' Follower is' : ' Followers are') + ' looking for a Leader to register together'
            : c.pFollower + ' Follower ' + (c.pFollower === 1 ? 'sucht' : 'suchen') + ' einen Leader zum gemeinsamen Anmelden',
        );
      } else if (c.pLeader > 0 && c.pFollower === 0 && c.pAny === 0) {
        parts.push(
          isEn
            ? c.pLeader + (c.pLeader === 1 ? ' Leader is' : ' Leaders are') + ' looking for a Follower to register together'
            : c.pLeader + ' Leader ' + (c.pLeader === 1 ? 'sucht' : 'suchen') + ' eine:n Follower zum gemeinsamen Anmelden',
        );
      } else {
        parts.push(
          isEn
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

    function renderNudge(cfg, isEn, eventUrl) {
      var parts = [];
      if (cfg.eventId && !state.loading && !state.error) {
        var c = nudgeCounts(state.posts);
        var relevant =
          cfg.show === 'tickets' ? c.tickets : cfg.show === 'partners' ? c.partners : c.tickets + c.partners;
        if (relevant >= cfg.min) parts = nudgeParts(c, cfg.show, isEn);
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
      var isEn = cfg.lang === 'en';
      var eventUrl = esc(cfg.eventUrl);

      if (cfg.display === 'nudge') {
        renderNudge(cfg, isEn, eventUrl);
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

      var bodyHtml = '';
      if (!cfg.eventId) {
        bodyHtml =
          '<div class="sp-empty">' +
          (isEn ? 'Missing event-id attribute.' : 'Attribut event-id fehlt.') +
          '</div>';
      } else if (state.loading) {
        bodyHtml =
          '<div class="sp-empty">' +
          (isEn ? 'Loading live board…' : 'Lade aktuelle Pinnwand…') +
          '</div>';
      } else if (state.error) {
        bodyHtml =
          '<div class="sp-empty">' +
          (isEn
            ? 'Could not load entries right now. '
            : 'Einträge konnten gerade nicht geladen werden. ') +
          '<a class="sp-brand" href="' +
          eventUrl +
          '" target="_blank" rel="noopener noreferrer">' +
          (isEn ? 'Open on sugarpush.dance ↗' : 'Auf sugarpush.dance öffnen ↗') +
          '</a></div>';
      } else if (state.posts.length === 0) {
        bodyHtml =
          '<div class="sp-empty">' +
          (isEn
            ? 'No active ticket or pair-up posts yet. Need a spot or want to pass on a ticket?'
            : 'Aktuell noch keine offenen Einträge. Ticket abzugeben oder Anmeldepartner:in gesucht?') +
          '</div>';
      } else {
        if (cfg.showFilters && tCount > 0 && pCount > 0) {
          bodyHtml +=
            '<div class="sp-filters">' +
            '<button type="button" class="sp-pill" data-f="all" aria-pressed="' +
            (activeFilter === 'all') +
            '">' +
            (isEn ? 'All' : 'Alle') +
            ' (' +
            state.posts.length +
            ')</button>' +
            '<button type="button" class="sp-pill" data-f="ticket" aria-pressed="' +
            (activeFilter === 'ticket') +
            '">Tickets (' +
            tCount +
            ')</button>' +
            '<button type="button" class="sp-pill" data-f="pairup" aria-pressed="' +
            (activeFilter === 'pairup') +
            '">' +
            (isEn ? 'Pair Up' : 'Partner') +
            ' (' +
            pCount +
            ')</button>' +
            '</div>';
        }

        if (filtered.length === 0) {
          bodyHtml +=
            '<div class="sp-empty">' +
            (activeFilter === 'ticket'
              ? isEn
                ? 'No active ticket posts yet.'
                : 'Aktuell noch keine offenen Ticket-Einträge.'
              : isEn
                ? 'No active pair-up posts yet.'
                : 'Aktuell noch keine offenen Partnergesuche.') +
            '</div>';
        } else {
          bodyHtml +=
            '<div class="sp-list">' +
            visible
            .map(function (p) {
              var meta = [esc(p.displayName)];
              if (p.price) meta.push((isEn ? 'Price: ' : 'Preis: ') + esc(p.price));
              if (p.level) meta.push('Level: ' + esc(p.level));
              var cls = p.ticketKind === 'couple_part' ? 'sp-badge sp-badge-couple' : 'sp-badge';
              var summaryText = (isEn ? p.summaryEn : p.summaryDe) || p.summary || p.note || '';
              return (
                '<div class="sp-entry">' +
                '<div class="sp-entry-body">' +
                '<span class="' +
                cls +
                '">' +
                esc(badgeLabel(p, isEn)) +
                '</span>' +
                '<div class="sp-meta">' +
                meta.join(' · ') +
                '</div>' +
                (summaryText ? '<p class="sp-note">' + esc(summaryText) + '</p>' : '') +
                '</div>' +
                '<a class="sp-btn" href="' +
                esc(replyUrl(cfg.eventUrl, p.id)) +
                '" target="_blank" rel="noopener noreferrer">' +
                (isEn ? 'Message ↗' : 'Nachricht ↗') +
                '</a>' +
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
              (isEn
                ? 'View all ' + filtered.length + ' posts on sugarpush.dance ↗'
                : 'Alle ' + filtered.length + ' Einträge auf sugarpush.dance ↗') +
              '</a></div>';
          }
        }
      }

      var disclaimerHtml = cfg.showDisclaimer
        ? '<span>' +
          (isEn
            ? 'Community board: payment &amp; name transfer stay 100% with the organizer.'
            : 'Schwarzes Brett: Zahlung &amp; Umschreibung bleiben zu 100 % beim Veranstalter.') +
          '</span>'
        : '<span></span>';

      var lockedFilter = !cfg.showFilters ? activeFilter : 'all';
      var titleText =
        lockedFilter === 'ticket'
          ? isEn
            ? 'Ticket Swap'
            : 'Ticket-Weitergabe'
          : lockedFilter === 'pairup'
            ? isEn
              ? 'Partner Search'
              : 'Partnersuche'
            : isEn
              ? 'Waitlist &amp; Tickets Board'
              : 'Warteliste &amp; Tickets';
      var subText =
        lockedFilter === 'ticket'
          ? isEn
            ? 'Pass on or find a ticket at face value max.'
            : 'Ticket fair zum Originalpreis weitergeben oder finden.'
          : lockedFilter === 'pairup'
            ? isEn
              ? 'Find a registration partner for the waitlist.'
              : 'Anmeldepartner:in für die Warteliste finden.'
            : isEn
              ? 'Find a registration partner or pass on a ticket at face value max.'
              : 'Anmeldepartner:in finden oder Ticket fair zum Originalpreis weitergeben.';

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
        (isEn ? 'New post ↗' : 'Eintrag erstellen ↗') +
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
