import { describe, expect, it } from 'vitest';
import {
  TRANSPARENT_1X1_PNG,
  buildBadgeCopy,
  computeBadgeCounts,
  parseBadgeParams,
  renderBoardBadgePng,
  renderBoardBadgeSvg,
} from './boardBadge.ts';

function readPngSize(png: Uint8Array): { width: number; height: number } {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  return {
    width: view.getUint32(16, false),
    height: view.getUint32(20, false),
  };
}

describe('boardBadge', () => {
  it('parst Query-Parameter mit sicheren Defaults', () => {
    expect(parseBadgeParams(new URLSearchParams(''))).toEqual({
      eventId: '',
      lang: 'en',
      theme: 'light',
      show: 'all',
      layout: '1',
      empty: 'hint',
    });

    expect(
      parseBadgeParams(
        new URLSearchParams('event-id=ev-1&lang=de&theme=dark&show=tickets&layout=2&empty=hide'),
      ),
    ).toEqual({
      eventId: 'ev-1',
      lang: 'de',
      theme: 'dark',
      show: 'tickets',
      layout: '2',
      empty: 'hide',
    });
  });

  it('zählt Tickets (nur offers) und Partnergesuche konsistent zu board.js', () => {
    const counts = computeBadgeCounts([
      { boardType: 'ticket', direction: 'offer', role: 'leader' },
      { boardType: 'ticket', direction: 'seek', role: 'follower' },
      { boardType: 'ticket', direction: 'offer', role: 'follower' },
      { boardType: 'pairup', direction: 'seek', role: 'leader' }, // eigene Rolle = follower
      { boardType: 'pairup', direction: 'seek', role: 'leader' },
    ]);
    expect(counts.tickets).toBe(2);
    expect(counts.tLeader).toBe(1);
    expect(counts.tFollower).toBe(1);
    expect(counts.pFollower).toBe(2);
    expect(counts.partners).toBe(2);
  });

  it('erzeugt 1-Zeilen- und 2-Zeilen-Texte in DE und EN', () => {
    const counts = computeBadgeCounts([
      { boardType: 'ticket', direction: 'offer', role: 'leader' },
      { boardType: 'pairup', direction: 'seek', role: 'leader' },
    ]);
    const oneDe = buildBadgeCopy(counts, { lang: 'de', show: 'all', layout: '1' });
    expect(oneDe.primary).toBe('1 Ticket · 1 Partnergesuch');
    expect(oneDe.secondary).toBe('');

    const twoDe = buildBadgeCopy(counts, { lang: 'de', show: 'all', layout: '2' });
    expect(twoDe.primary).toContain('1 Ticket zur Weitergabe (1 Leader)');
    expect(twoDe.primary).toContain('1 Follower sucht Leader');
    expect(twoDe.secondary).toContain('Ohne Login');
    expect(twoDe.cta).toBe('Zur Pinnwand ↗');

    const emptyEn = buildBadgeCopy(computeBadgeCounts([]), { lang: 'en', show: 'all', layout: '2' });
    expect(emptyEn.isEmpty).toBe(true);
    expect(emptyEn.primary).toContain('waitlist');
  });

  it('rendert gültige 1-Zeilen- und 2-Zeilen-SVGs', () => {
    const opts1 = parseBadgeParams(new URLSearchParams('event-id=ev-1&lang=de&theme=light&layout=1'));
    const opts2 = parseBadgeParams(new URLSearchParams('event-id=ev-1&lang=de&theme=dark&layout=2'));
    const counts = computeBadgeCounts([
      { boardType: 'ticket', direction: 'offer', role: 'leader' },
    ]);
    const svg1 = renderBoardBadgeSvg(buildBadgeCopy(counts, opts1), opts1);
    expect(svg1).toContain('<svg');
    expect(svg1).toContain('height="40"');
    expect(svg1).toContain('1 Ticket');

    const svg2 = renderBoardBadgeSvg(buildBadgeCopy(counts, opts2), opts2);
    expect(svg2).toContain('height="68"');
    expect(svg2).toContain('Zur Pinnwand ↗');
  });

  it('rendert echte 2x-Retina-PNGs für Layout 1 & 2 und 1x1-Pixel bei empty=hide', async () => {
    const counts = computeBadgeCounts([
      { boardType: 'ticket', direction: 'offer', role: 'leader' },
      { boardType: 'pairup', direction: 'seek', role: 'leader' },
    ]);

    const opts1 = parseBadgeParams(new URLSearchParams('event-id=ev-1&lang=de&theme=light&layout=1'));
    const png1 = await renderBoardBadgePng(buildBadgeCopy(counts, opts1), opts1);
    expect(Array.from(png1.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(readPngSize(png1).height).toBe(80); // 40 * 2x retina

    const opts2 = parseBadgeParams(new URLSearchParams('event-id=ev-1&lang=en&theme=dark&layout=2'));
    const png2 = await renderBoardBadgePng(buildBadgeCopy(counts, opts2), opts2);
    expect(Array.from(png2.slice(0, 8))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(readPngSize(png2).height).toBe(136); // 68 * 2x retina

    const optsHide = parseBadgeParams(new URLSearchParams('event-id=ev-1&empty=hide'));
    const pngHide = await renderBoardBadgePng(buildBadgeCopy(computeBadgeCounts([]), optsHide), optsHide);
    expect(pngHide).toBe(TRANSPARENT_1X1_PNG);
    expect(readPngSize(pngHide)).toEqual({ width: 1, height: 1 });
  });
});
