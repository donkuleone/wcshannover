import { describe, expect, it } from 'vitest';
import boardPostModalSrc from '../components/BoardPostModal.tsx?raw';
import { BOARD_INLINE_CSS, getBoardInlineScript, renderBoardSectionHtml } from './boardEmbed.ts';

describe('boardEmbed', () => {
  it('renders always-on Hannover bridge without hidden attribute', () => {
    const html = renderBoardSectionHtml({
      brandId: 'hannover',
      eventId: 'evt-1',
      eventTitle: 'Test Event',
      eventSlugPath: '/events/test-event/',
      eventEndDate: '2027-02-14',
      isUrgentStatus: false,
      locale: 'de',
      sugarPushBridgeUrl: 'https://sugarpush.dance/events/test-event/?utm_source=wcshannover&utm_medium=bridge#board',
    });

    expect(html).toContain('id="hannover-board-bridge"');
    expect(html).not.toContain(' hidden');
    expect(html).toContain('Pinnwand auf sugarpush.dance');
    expect(html).toContain('utm_source=wcshannover&amp;utm_medium=bridge#board');
    expect(html).not.toContain('board-bridge-urgent');
  });

  it('marks Hannover bridge as urgent for waitlist/sold-out events', () => {
    const html = renderBoardSectionHtml({
      brandId: 'hannover',
      eventId: 'evt-2',
      eventTitle: 'Sold Out Event',
      eventSlugPath: '/events/sold-out/',
      eventEndDate: '2027-02-14',
      isUrgentStatus: true,
      locale: 'de',
      sugarPushBridgeUrl: 'https://sugarpush.dance/events/sold-out/?utm_source=wcshannover&utm_medium=bridge#board',
    });

    expect(html).toContain('board-bridge-urgent');
    expect(html).toContain('Ausverkauft?');
  });

  it('renders Sugar Push sticky nudge initially hidden and with urgent state', () => {
    const html = renderBoardSectionHtml({
      brandId: 'sugarpush',
      eventId: 'evt-3',
      eventTitle: 'Midnight Swing',
      eventSlugPath: '/events/midnight-swing/',
      eventEndDate: '2027-02-14',
      isUrgentStatus: true,
      locale: 'en',
      sugarPushBridgeUrl: 'https://sugarpush.dance/events/midnight-swing/#board',
    });

    expect(html).toContain('id="board-sticky-nudge"');
    expect(html).toContain('class="board-sticky-nudge is-hidden is-urgent" hidden');
    expect(html).toContain('Sold out? Post on the board');
    expect(html).toContain('Board ↓');
    expect(html).toContain('btn btn-primary');
  });

  it('includes Ghost-Pill, teal board highlight, IntersectionObserver, and reduced-motion rules', () => {
    expect(BOARD_INLINE_CSS).toContain('.badge-board-ghost');
    expect(BOARD_INLINE_CSS).toContain('.badge-board-urgent');
    expect(BOARD_INLINE_CSS).toContain('.board-sticky-nudge');
    expect(BOARD_INLINE_CSS).toContain('html.dark .board-section');
    expect(BOARD_INLINE_CSS).toContain('ease-out 2');
    expect(BOARD_INLINE_CSS).toContain('prefers-reduced-motion');

    const spScript = getBoardInlineScript('sugarpush', 'de');
    expect(spScript).toContain('IntersectionObserver');
    expect(spScript).toContain('badge-board-ghost');
    expect(spScript).toContain('board-section-highlight');
    expect(spScript).toContain("window.location.hash === '#board'");
    expect(spScript).toContain("+ summary + ' ↓'");
    expect(spScript).toContain('class="pin-icon"');

    const hnScript = getBoardInlineScript('hannover', 'de');
    expect(hnScript).toContain("topBadge.classList.remove('badge-board-ghost')");
    expect(spScript).not.toContain("getElementById('board-status-banner')");
    expect(spScript).toContain('if (hashBanner) { hashBanner.hidden = true;');
    expect(spScript).toContain('board-post=([^&]+)');
    expect(spScript).toContain('if (pendingReplyOpenModal)');
    expect(spScript).toContain("pp.replace('Strictly', level + ' Strictly')");
    expect(spScript).not.toContain('\x08Strictly');
    expect(spScript).toContain('/^\\d+(?:[.,]\\d{1,2})?$/.test(raw)');
    expect(spScript).toContain('var displayPrice = formatDisplayPrice(p.price);');
  });

  it('hides inactive composer fields via .board-field[hidden] rule', () => {
    expect(BOARD_INLINE_CSS).toContain('.board-field[hidden] { display: none; }');
  });
});

describe('WSDC-Level-Dropdown', () => {
  it('bietet die Level in fester Reihenfolge an', async () => {
    const { WSDC_LEVELS } = await import('./boardEmbed.ts');
    expect([...WSDC_LEVELS]).toEqual(['Newcomer', 'Novice', 'Intermediate', 'Advanced', 'All Star', 'Champion']);
  });

  it('rendert WSDC-Level als natives <select> wie Rolle (ohne Custom-Combobox/datalist)', () => {
    const html = renderBoardSectionHtml({
      brandId: 'sugarpush',
      eventId: 'evt-4',
      eventTitle: 'Midnight Swing',
      eventSlugPath: '/events/midnight-swing/',
      eventEndDate: '2027-02-14',
      isUrgentStatus: false,
      locale: 'de',
      sugarPushBridgeUrl: 'https://sugarpush.dance/events/midnight-swing/#board',
    });

    expect(html).not.toContain('<datalist');
    expect(html).not.toContain('role="combobox"');
    expect(html).not.toContain('id="bf-level-toggle"');
    expect(html).not.toContain('id="bf-level-listbox"');
    expect(html).toContain('<select id="bf-level" name="level">');
    for (const lvl of ['Newcomer', 'Novice', 'Intermediate', 'Advanced', 'All Star', 'Champion']) {
      expect(html).toContain(
        lvl === 'Newcomer'
          ? `<option value="${lvl}" selected>${lvl}</option>`
          : `<option value="${lvl}">${lvl}</option>`,
      );
    }
    expect(BOARD_INLINE_CSS).not.toContain('.board-combo');
    expect(getBoardInlineScript('sugarpush', 'de')).not.toContain('openLevelMenu');
    expect(getBoardInlineScript('sugarpush', 'de')).not.toContain('closeLevelMenu');
  });

  it('hält Event-Detail-Modal und Landingpage-Modal (BoardPostModal) synchron', async () => {
    const { BOARD_ROLE_OPTIONS, BOARD_TICKET_KIND_OPTIONS, WSDC_LEVELS: SHARED_LEVELS } = await import('./board.ts');
    const { WSDC_LEVELS: EMBED_LEVELS } = await import('./boardEmbed.ts');

    expect(EMBED_LEVELS).toBe(SHARED_LEVELS);
    const html = renderBoardSectionHtml({
      brandId: 'sugarpush',
      eventId: 'evt-5',
      eventTitle: 'Midnight Swing',
      eventSlugPath: '/events/midnight-swing/',
      eventEndDate: '2027-02-14',
      isUrgentStatus: false,
      locale: 'de',
      sugarPushBridgeUrl: 'https://sugarpush.dance/events/midnight-swing/#board',
    });
    for (const k of BOARD_TICKET_KIND_OPTIONS) expect(html).toContain(`<option value="${k}">`);
    for (const r of BOARD_ROLE_OPTIONS) expect(html).toContain(`<option value="${r}">`);
    for (const lvl of SHARED_LEVELS) {
      expect(html).toContain(
        lvl === 'Newcomer'
          ? `<option value="${lvl}" selected>${lvl}</option>`
          : `<option value="${lvl}">${lvl}</option>`,
      );
    }

    // Segment-Schalter (Kategorie & Angebot / Gesuch) in beiden Modalen identisch
    expect(html).toContain('class="board-seg-group"');
    expect(html).toContain('data-btype="ticket"');
    expect(html).toContain('data-btype="pairup"');
    expect(html).toContain('data-bdir="offer"');
    expect(html).toContain('data-bdir="seek"');
    expect(html).not.toContain('<select id="bf-direction"');
    expect(html).toContain('Ohne Account · deine E-Mail bleibt privat');
    expect(html).toContain('id="board-composer-cancel"');
    expect(html).toContain('Nur schwarzes Brett:');

    expect(boardPostModalSrc).toContain('WSDC_LEVELS');
    expect(boardPostModalSrc).toContain('id="board-modal-level"');
    expect(boardPostModalSrc).not.toContain('BoardLevelCombobox');
    expect(boardPostModalSrc).toContain('BOARD_TICKET_KIND_OPTIONS');
    expect(boardPostModalSrc).toContain('BOARD_ROLE_OPTIONS');
    expect(boardPostModalSrc).toContain("boardType === 'pairup' ?");
    expect(boardPostModalSrc).toContain("level: boardType === 'pairup' ? level.trim() : ''");
    expect(boardPostModalSrc).toContain('data-modal-type={val}');
    expect(boardPostModalSrc).toContain('data-modal-direction={val}');
    expect(boardPostModalSrc).toContain('Ohne Account · deine E-Mail bleibt privat');
    expect(boardPostModalSrc).toContain('Nur schwarzes Brett:');
    expect(boardPostModalSrc).not.toContain("placeholder={isDe ? 'z. B. Novice / Open'");
  });
});
