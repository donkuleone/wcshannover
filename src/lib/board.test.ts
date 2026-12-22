import { describe, expect, it } from 'vitest';
import {
  buildBoardActionUrl,
  buildBoardConfirmEmail,
  buildBoardMessageEmail,
  formatBoardCountChipText,
  generateBoardPostId,
  generateBoardToken,
  getBoardPostBadgeLabel,
  hashBoardToken,
  isBoardPostExpired,
  isValidBoardToken,
  validateBoardMessage,
  validateNewBoardPost,
} from './board.ts';

describe('board helpers', () => {
  it('generates valid post IDs and tokens with deterministic SHA-256 hashing', async () => {
    const id = generateBoardPostId();
    expect(id).toMatch(/^bp_[0-9a-f]{16}$/);

    const token = generateBoardToken();
    expect(isValidBoardToken(token)).toBe(true);
    expect(isValidBoardToken('short')).toBe(false);

    const h1 = await hashBoardToken(token);
    const h2 = await hashBoardToken(token);
    expect(h1).toBe(h2);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
  });

  it('validates ticket & pairup posts strictly', () => {
    const okTicket = validateNewBoardPost({
      eventId: 'evt-1',
      eventTitle: 'Nordic Swing Classic',
      eventSlugPath: '/events/nordic-swing-classic/',
      eventEndDate: '2027-01-18',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'couple_part',
      role: 'leader',
      price: '145 €',
      note: 'Name transfer possible until Jan 10',
      displayName: 'Max',
      email: 'Max@Example.org',
      locale: 'en',
    });
    expect(okTicket.ok).toBe(true);
    if (okTicket.ok) {
      expect(okTicket.data.emailNormalized).toBe('max@example.org');
      expect(okTicket.data.ticketKind).toBe('couple_part');
    }

    const badEmail = validateNewBoardPost({
      eventId: 'evt-1',
      boardType: 'pairup',
      direction: 'seek',
      role: 'leader',
      displayName: 'Anna',
      email: 'not-an-email',
      locale: 'de',
    });
    expect(badEmail.ok).toBe(false);

    const badType = validateNewBoardPost({
      eventId: 'evt-1',
      boardType: 'roomie',
      direction: 'seek',
      displayName: 'Anna',
      email: 'anna@example.org',
    });
    expect(badType.ok).toBe(false);
  });

  it('validates contact relay messages', () => {
    const ok = validateBoardMessage({
      postId: 'bp_0123456789abcdef',
      senderName: 'Lena',
      senderEmail: 'lena@example.org',
      message: 'Hi! Is the leader spot still available?',
      locale: 'en',
    });
    expect(ok.ok).toBe(true);

    const tooShort = validateBoardMessage({
      postId: 'bp_0123456789abcdef',
      senderName: 'Lena',
      senderEmail: 'lena@example.org',
      message: 'Hi',
    });
    expect(tooShort.ok).toBe(false);
  });

  it('formats count chips and badges cleanly for both brands', () => {
    expect(formatBoardCountChipText({ tickets: 0, pairup: 0 }, 'en')).toBe('');
    expect(formatBoardCountChipText({ tickets: 2, pairup: 3 }, 'en')).toBe('2 Tickets · 3 Pair Up');
    expect(formatBoardCountChipText({ tickets: 1, pairup: 2 }, 'de', true)).toBe(
      '1 Ticket · 2 Partner auf sugarpush.dance',
    );

    expect(
      getBoardPostBadgeLabel(
        { boardType: 'ticket', direction: 'offer', ticketKind: 'couple_part', role: 'leader' },
        'en',
      ),
    ).toBe('Couple pass offer · Leader');
    expect(
      getBoardPostBadgeLabel(
        { boardType: 'ticket', direction: 'seek', ticketKind: 'couple_part', role: 'leader' },
        'de',
      ),
    ).toBe('Couple-Ticket Gesuch · Leader');
    expect(
      getBoardPostBadgeLabel(
        { boardType: 'pairup', direction: 'seek', ticketKind: '', role: 'leader' },
        'de',
      ),
    ).toBe('Suche Leader');
  });

  it('checks expiry and builds hash-fragment action URLs & emails', () => {
    expect(isBoardPostExpired('2026-12-20', '2026-12-22')).toBe(true);
    expect(isBoardPostExpired('2026-12-22', '2026-12-22')).toBe(false);
    expect(isBoardPostExpired('', '2026-12-22')).toBe(false);

    const url = buildBoardActionUrl('https://sugarpush.dance', '/events/test/', 'confirm', 'tok123');
    expect(url).toBe('https://sugarpush.dance/events/test/#board-confirm=tok123');

    const confirmMail = buildBoardConfirmEmail({
      locale: 'en',
      displayName: 'Max',
      eventTitle: 'Test Fest',
      badgeLabel: 'Couple pass · Leader',
      confirmUrl: url,
    });
    expect(confirmMail.subject).toContain('Test Fest');
    expect(confirmMail.text).toContain(url);

    const msgMail = buildBoardMessageEmail({
      locale: 'de',
      posterName: 'Max',
      eventTitle: 'Test Fest',
      badgeLabel: 'Couple-Ticket · Leader',
      senderName: 'Lena',
      senderEmail: 'lena@example.org',
      message: 'Ich würde das Ticket gern nehmen.',
      isTicket: true,
    });
    expect(msgMail.text).toContain('Originalpreis');
  });
});
