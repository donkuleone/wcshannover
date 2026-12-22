import { describe, expect, it } from 'vitest';
import {
  buildBoardActionUrl,
  buildBoardConfirmEmail,
  buildBoardManageEmail,
  buildBoardManageLinks,
  buildBoardMessageEmail,
  deriveBoardManageToken,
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
    expect(msgMail.text).toContain('Dein Pinnwand-Eintrag ist live');

    const manageLinks = buildBoardManageLinks('https://sugarpush.dance', '/events/test/', 'mtok123');
    expect(manageLinks.doneUrl).toBe('https://sugarpush.dance/events/test/#board-manage=mtok123&do=done');
    expect(manageLinks.pauseUrl).toBe('https://sugarpush.dance/events/test/#board-manage=mtok123&do=pause');
    expect(manageLinks.removeUrl).toBe('https://sugarpush.dance/events/test/#board-manage=mtok123&do=remove');

    const manageMail = buildBoardManageEmail({
      locale: 'en',
      displayName: 'Max',
      eventTitle: 'Test Fest',
      badgeLabel: 'Couple pass · Leader',
      manageUrl: 'https://sugarpush.dance/events/test/#board-manage=mtok123',
      manageLinks,
    });
    expect(manageMail.text).toContain(manageLinks.doneUrl);
    expect(manageMail.text).toContain(manageLinks.pauseUrl);
    expect(manageMail.text).toContain(manageLinks.manageUrl);
    expect(manageMail.text.indexOf(manageLinks.manageUrl)).toBeLessThan(
      manageMail.text.indexOf(manageLinks.doneUrl),
    );
    expect(manageMail.text).toContain(manageLinks.removeUrl);

    const msgMailWithLinks = buildBoardMessageEmail({
      locale: 'en',
      posterName: 'Max',
      eventTitle: 'Test Fest',
      badgeLabel: 'Couple pass · Leader',
      senderName: 'Lena',
      senderEmail: 'lena@example.org',
      message: 'Is the spot still available?',
      isTicket: true,
      manageLinks,
    });
    expect(msgMailWithLinks.text).toContain(manageLinks.manageUrl);
    expect(msgMailWithLinks.text.indexOf(manageLinks.manageUrl)).toBeLessThan(
      msgMailWithLinks.text.indexOf(manageLinks.doneUrl),
    );
    expect(msgMailWithLinks.text).toContain(manageLinks.doneUrl);
    expect(msgMailWithLinks.text).toContain(manageLinks.pauseUrl);
    expect(msgMailWithLinks.text).toContain(manageLinks.removeUrl);
    expect(confirmMail.html).toContain('Confirm &amp; publish post');
    expect(manageMail.html).toContain('Manage post');
    expect(manageMail.html).toContain('Mark as taken / done');
    expect(msgMailWithLinks.html).toContain('Manage post');
    expect(msgMailWithLinks.html).toContain('href="https://sugarpush.dance/events/test/#board-manage=mtok123&amp;do=done"');
  });

  it('escapes user content in HTML board message emails', () => {
    const mail = buildBoardMessageEmail({
      locale: 'de',
      posterName: '<b>Max</b>',
      eventTitle: 'Test Fest',
      badgeLabel: 'Ticket',
      senderName: 'Lena',
      senderEmail: 'lena@example.org',
      message: '<img src=x onerror=alert(1)>\nHallo!',
      isTicket: true,
    });
    expect(mail.html).not.toContain('<img ');
    expect(mail.html).not.toContain('<b>Max</b>');
    expect(mail.html).toContain('&lt;img src=x onerror=alert(1)&gt;<br>Hallo!');
  });

  it('derives deterministic HMAC manage tokens', async () => {
    const t1 = await deriveBoardManageToken('bp_0123456789abcdef', 'test-secret');
    const t2 = await deriveBoardManageToken('bp_0123456789abcdef', 'test-secret');
    const t3 = await deriveBoardManageToken('bp_fedcba9876543210', 'test-secret');
    expect(isValidBoardToken(t1)).toBe(true);
    expect(t1).toBe(t2);
    expect(t1).not.toBe(t3);
  });
});
