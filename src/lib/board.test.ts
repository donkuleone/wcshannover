import { describe, expect, it } from 'vitest';
import {
  BOARD_ALIAS_ADJECTIVES,
  BOARD_ALIAS_NOUNS,
  BOARD_AVATAR_MOTIFS,
  BOARD_AVATAR_MOTIF_COUNT,
  BOARD_AVATAR_POOLS,
  BOARD_DISPLAY_NAME_MAX_LENGTH,
  BOARD_LIVE_MATCH_MAX_RESULTS,
  BOARD_SUMMARY_TEMPLATES,
  buildBoardActionUrl,
  buildBoardConfirmEmail,
  buildBoardExpiredEmail,
  buildBoardManageEmail,
  buildBoardManageLinks,
  buildBoardMessageEmail,
  buildBoardReminderEmail,
  deriveBoardManageToken,
  evaluatePairupLevelMatch,
  extractDefaultBoardPrice,
  findMatchingBoardPosts,
  formatBoardCountChipText,
  formatBoardPairupPurposePhrase,
  formatBoardPostAge,
  formatBoardPostSummary,
  formatStoredBoardPriceDisplay,
  generateBoardAlias,
  generateBoardPostId,
  generateBoardToken,
  getBoardAvatarBadgeKind,
  getBoardAvatarInitials,
  getBoardAvatarPool,
  getBoardPostBadgeLabel,
  hashBoardToken,
  isBoardPostExpired,
  isValidBoardToken,
  normalizeBoardPairupPurposes,
  normalizeBoardSummaryVariant,
  parseAndFormatBoardPrice,
  parseStoredBoardPrice,
  renderBoardAvatarSvg,
  serializeBoardPairupPurposes,
  validateBoardDisplayName,
  validateBoardMessage,
  validateEditBoardPost,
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

  it('validates ticket & pairup posts strictly without free-text notes', () => {
    const okTicket = validateNewBoardPost({
      eventId: 'evt-1',
      eventTitle: 'Nordic Swing Classic',
      eventSlugPath: '/events/nordic-swing-classic/',
      eventEndDate: '2027-01-18',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'couple_part',
      role: 'leader',
      priceAmount: '145',
      currency: 'EUR',
      note: 'Should be ignored completely',
      displayName: 'Max',
      email: 'Max@Example.org',
      locale: 'en',
    });
    expect(okTicket.ok).toBe(true);
    if (okTicket.ok) {
      expect(okTicket.data.emailNormalized).toBe('max@example.org');
      expect(okTicket.data.ticketKind).toBe('couple_part');
      expect(okTicket.data.price).toBe('145 €');
      expect(okTicket.data.note).toBe('');
    }

    const zeroPrice = parseAndFormatBoardPrice('0', 'EUR', 'de', true);
    expect(zeroPrice).toEqual({ ok: true, price: '0 €', currency: 'EUR' });

    const missingRequiredPrice = parseAndFormatBoardPrice('', 'EUR', 'de', true);
    expect(missingRequiredPrice.ok).toBe(false);

    const decimalCommaPrice = parseAndFormatBoardPrice('145,50', 'CHF', 'de', true);
    expect(decimalCommaPrice.ok).toBe(false);

    const decimalDotPrice = parseAndFormatBoardPrice('145.50', 'CHF', 'en', true);
    expect(decimalDotPrice.ok).toBe(false);

    const textInPrice = parseAndFormatBoardPrice('145 EUR call me 01701234', 'EUR', 'de', true);
    expect(textInPrice.ok).toBe(false);

    const negativePrice = parseAndFormatBoardPrice('-10', 'EUR', 'en', true);
    expect(negativePrice.ok).toBe(false);

    const badCurrency = parseAndFormatBoardPrice('100', 'XYZ', 'en', true);
    expect(badCurrency.ok).toBe(false);

    expect(parseStoredBoardPrice('145 €')).toEqual({ amount: '145', currency: 'EUR' });
    expect(parseStoredBoardPrice('145.50 CHF')).toEqual({ amount: '145.50', currency: 'CHF' });
    expect(parseStoredBoardPrice('0 £')).toEqual({ amount: '0', currency: 'GBP' });

    const okEdit = validateEditBoardPost({
      boardType: 'ticket',
      direction: 'seek',
      ticketKind: 'party',
      role: 'follower',
      priceAmount: '0',
      currency: 'GBP',
      displayName: 'Max',
      locale: 'en',
    });
    expect(okEdit.ok).toBe(true);
    if (okEdit.ok) {
      expect(okEdit.data.price).toBe('0 £');
      expect(okEdit.data.ticketKind).toBe('party');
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
    expect(formatBoardCountChipText({ tickets: 1, pairup: 2 }, 'de')).toBe(
      '1 Ticket · 2 Partner',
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
        { boardType: 'ticket', direction: 'offer', ticketKind: 'couple_both', role: 'leader' },
        'en',
      ),
    ).toBe('Couple pass offer · both spots');
    expect(
      getBoardPostBadgeLabel(
        { boardType: 'ticket', direction: 'seek', ticketKind: 'couple_both', role: 'any' },
        'de',
      ),
    ).toBe('Couple-Ticket Gesuch · beide Plätze');
    const coupleBothValid = validateNewBoardPost({
      eventId: 'evt-1',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'couple_both',
      role: 'leader',
      priceAmount: '280',
      currency: 'EUR',
      displayName: 'Smooth Whip',
      email: 'pair@example.org',
      locale: 'de',
    });
    expect(coupleBothValid.ok).toBe(true);
    if (coupleBothValid.ok) {
      expect(coupleBothValid.data.ticketKind).toBe('couple_both');
      expect(coupleBothValid.data.role).toBe('leader');
      expect(coupleBothValid.data.price).toBe('280 €');
    }
    expect(
      getBoardPostBadgeLabel(
        { boardType: 'pairup', direction: 'seek', ticketKind: '', role: 'leader' },
        'de',
      ),
    ).toBe('Suche Leader');
  });

  it('checks expiry and builds hash-fragment action URLs & emails with only edit and delete links', () => {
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
      summary: 'Max offers 1 Leader spot of a Couple pass for 145 €.',
      details: ['Alias: Max', 'Category: Ticket (Offer)', 'Role: Leader', 'Price: 145 €'],
      confirmUrl: url,
    });
    expect(confirmMail.subject).toContain('Test Fest');
    expect(confirmMail.text).toContain(url);
    expect(confirmMail.text).toContain('Max offers 1 Leader spot of a Couple pass for 145 €.');
    expect(confirmMail.text).toContain('• Price: 145 €');
    expect(confirmMail.html).toContain('Max offers 1 Leader spot of a Couple pass for 145 €.');
    expect(confirmMail.html).toContain('Price: 145 €');

    const confirmMailDe = buildBoardConfirmEmail({
      locale: 'de',
      displayName: 'Lena',
      eventTitle: 'Test Fest',
      badgeLabel: 'Partner:in · Leader',
      summary: 'Lena sucht eine:n Novice Leader für Strictly.',
      details: ['Anzeigename: Lena', 'WSDC-Level: Novice', 'Zweck: Strictly'],
      confirmUrl: url,
    });
    expect(confirmMailDe.text).toContain('Lena sucht eine:n Novice Leader für Strictly.');
    expect(confirmMailDe.text).toContain('Details deines Eintrags:');
    expect(confirmMailDe.html).toContain('WSDC-Level: Novice');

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
    expect(manageLinks.editUrl).toBe('https://sugarpush.dance/events/test/#board-manage=mtok123&do=edit');
    expect(manageLinks.deleteUrl).toBe('https://sugarpush.dance/events/test/#board-manage=mtok123&do=delete');
    expect(manageLinks.manageUrl).toBe(manageLinks.editUrl);

    const manageMail = buildBoardManageEmail({
      locale: 'en',
      displayName: 'Max',
      eventTitle: 'Test Fest',
      badgeLabel: 'Couple pass · Leader',
      manageUrl: manageLinks.editUrl,
      manageLinks,
    });
    expect(manageMail.text).toContain(manageLinks.doneUrl);
    expect(manageMail.text).toContain(manageLinks.editUrl);
    expect(manageMail.text).toContain(manageLinks.deleteUrl);
    expect(manageMail.text).not.toContain('do=pause');
    expect(manageMail.text).not.toContain('do=remove');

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
    expect(msgMailWithLinks.text).toContain(manageLinks.doneUrl);
    expect(msgMailWithLinks.text).toContain(manageLinks.editUrl);
    expect(msgMailWithLinks.text).toContain(manageLinks.deleteUrl);
    expect(confirmMail.html).toContain('Confirm &amp; publish post');
    expect(manageMail.html).toContain('Mark as taken / done');
    expect(manageMail.html).toContain('Edit post');
    expect(manageMail.html).toContain('Delete permanently');
    expect(msgMailWithLinks.html).toContain('Mark as taken / done');
    expect(msgMailWithLinks.html).toContain('Edit post');
    expect(msgMailWithLinks.html).toContain('href="https://sugarpush.dance/events/test/#board-manage=mtok123&amp;do=delete"');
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

  it('adds DE/EN done-nudge to message emails only from the 3rd inquiry onwards', () => {
    const base = {
      posterName: 'Alex',
      eventTitle: 'Test Fest',
      badgeLabel: 'Ticket',
      senderName: 'Sam',
      senderEmail: 'sam@example.org',
      message: 'Is it still available?',
      isTicket: true,
    };

    const deLow = buildBoardMessageEmail({ ...base, locale: 'de', messageCount: 2 });
    expect(deLow.text).not.toContain('Du hast schon 2 Anfragen');
    expect(deLow.html).not.toContain('Du hast schon 2 Anfragen');

    const deHigh = buildBoardMessageEmail({ ...base, locale: 'de', messageCount: 3 });
    expect(deHigh.text).toContain('Du hast schon 3 Anfragen zu diesem Eintrag erhalten.');
    expect(deHigh.html).toContain('Du hast schon 3 Anfragen zu diesem Eintrag erhalten.');

    const enLow = buildBoardMessageEmail({ ...base, locale: 'en', messageCount: 2 });
    expect(enLow.text).not.toContain("You've already received");
    expect(enLow.html).not.toContain("already received");

    const enHigh = buildBoardMessageEmail({ ...base, locale: 'en', messageCount: 4 });
    expect(enHigh.text).toContain("You've already received 4 inquiries for this post.");
    expect(enHigh.html).toContain('4 inquiries for this post.');
  });

  it('derives deterministic HMAC manage tokens', async () => {
    const t1 = await deriveBoardManageToken('bp_0123456789abcdef', 'test-secret');
    const t2 = await deriveBoardManageToken('bp_0123456789abcdef', 'test-secret');
    const t3 = await deriveBoardManageToken('bp_fedcba9876543210', 'test-secret');
    expect(isValidBoardToken(t1)).toBe(true);
    expect(t1).toBe(t2);
    expect(t1).not.toBe(t3);
  });

  it('builds localized DE/EN HTML+text expiry notice emails with dynamic TTL days', () => {
    const de = buildBoardExpiredEmail({
      locale: 'de',
      displayName: '<b>Anna</b>',
      eventTitle: 'Donnerstags-Social',
      badgeLabel: 'Suche Leader',
      eventBoardUrl: 'https://sugarpush.dance/de/events/do-social/#board',
      ttlDays: 30,
    });
    expect(de.subject).toContain('nach 30 Tagen');
    expect(de.text).toContain('Datenschutzgründen');
    expect(de.text).toContain('https://sugarpush.dance/de/events/do-social/#board');
    expect(de.html).toContain('Neuen Eintrag erstellen');
    expect(de.html).not.toContain('<b>Anna</b>');
    expect(de.html).toContain('&lt;b&gt;Anna&lt;/b&gt;');

    const en = buildBoardExpiredEmail({
      locale: 'en',
      displayName: 'Sam',
      eventTitle: 'Friday Practice',
      badgeLabel: 'Looking for Follower',
      eventBoardUrl: 'https://sugarpush.dance/events/friday/#board',
      ttlDays: 45,
    });
    expect(en.subject).toContain('after 45 days');
    expect(en.text).toContain('privacy reasons');
    expect(en.html).toContain('Create a new post');
  });

  it('formats relative board post ages and builds DE/EN HTML+text reminder emails', () => {
    const now = Date.parse('2026-12-24T12:00:00Z');
    expect(formatBoardPostAge('2026-12-24T11:40:00Z', 'de', now)).toBe('gerade eben');
    expect(formatBoardPostAge('2026-12-24T11:40:00Z', 'en', now)).toBe('just now');
    expect(formatBoardPostAge('2026-12-24T09:00:00Z', 'de', now)).toBe('vor 3 Std.');
    expect(formatBoardPostAge('2026-12-24T09:00:00Z', 'en', now)).toBe('3h ago');
    expect(formatBoardPostAge('2026-12-23T12:00:00Z', 'de', now)).toBe('vor 1 Tag');
    expect(formatBoardPostAge('2026-12-19T12:00:00Z', 'de', now)).toBe('vor 5 Tagen');
    expect(formatBoardPostAge('2026-12-19T12:00:00Z', 'en', now)).toBe('5d ago');

    const links = buildBoardManageLinks('https://sugarpush.dance', '/de/events/test/', 'mtok123');
    expect(links.keepUrl).toBe('https://sugarpush.dance/de/events/test/#board-manage=mtok123&do=keep');

    const de = buildBoardReminderEmail({
      locale: 'de',
      displayName: 'Lisa',
      eventTitle: 'Donnerstags-Social',
      badgeLabel: 'Suche Leader',
      daysLive: 10,
      hasEndDate: false,
      ttlDays: 30,
      manageLinks: links,
    });
    expect(de.subject).toContain('noch aktuell');
    expect(de.text).toContain(links.keepUrl);
    expect(de.text).toContain(links.editUrl);
    expect(de.text).toContain(links.deleteUrl);
    expect(de.text).toContain('30-Tage-Timer neu');
    expect(de.html).toContain('Ja, noch aktuell');
    expect(de.html).toContain('Endgültig löschen');

    const en = buildBoardReminderEmail({
      locale: 'en',
      displayName: '<i>Tom</i>',
      eventTitle: 'Nordic Swing',
      badgeLabel: 'Ticket offer',
      daysLive: 10,
      hasEndDate: true,
      manageLinks: links,
    });
    expect(en.subject).toContain('still active');
    expect(en.text).toContain('right after the event');
    expect(en.html).toContain('Yes, still active');
    expect(en.html).not.toContain('<i>Tom</i>');
    expect(en.html).toContain('&lt;i&gt;Tom&lt;/i&gt;');
  });

  it('generates WCS aliases within max length and blocks contact details in displayName', () => {
    expect(BOARD_ALIAS_ADJECTIVES.length).toBe(24);
    expect(BOARD_ALIAS_NOUNS.length).toBe(24);
    for (const adj of BOARD_ALIAS_ADJECTIVES) {
      for (const noun of BOARD_ALIAS_NOUNS) {
        const alias = `${adj} ${noun}`;
        expect(alias.length).toBeLessThanOrEqual(BOARD_DISPLAY_NAME_MAX_LENGTH);
        expect(validateBoardDisplayName(alias, 'en').ok).toBe(true);
      }
    }

    const first = generateBoardAlias();
    const second = generateBoardAlias(first);
    expect(second).not.toBe(first);

    expect(validateBoardDisplayName('Alex', 'de')).toEqual({ ok: true, value: 'Alex' });
    expect(validateBoardDisplayName('A', 'de').ok).toBe(false);
    expect(validateBoardDisplayName('x'.repeat(25), 'en').ok).toBe(false);
    expect(validateBoardDisplayName('max@gmx.de', 'de').ok).toBe(false);
    expect(validateBoardDisplayName('@insta_user', 'en').ok).toBe(false);
    expect(validateBoardDisplayName('0170 123456', 'de').ok).toBe(false);
    expect(validateBoardDisplayName('https://example.com', 'en').ok).toBe(false);
    expect(validateBoardDisplayName('ticket.de', 'de').ok).toBe(false);
  });

  it('builds deterministic varied DE/EN 1-sentence summaries from 20 templates per bucket', () => {
    for (const locale of ['de', 'en'] as const) {
      for (const boardType of ['ticket', 'pairup'] as const) {
        for (const direction of ['offer', 'seek'] as const) {
          const list = BOARD_SUMMARY_TEMPLATES[locale][boardType][direction];
          expect(list).toHaveLength(20);
          expect(new Set(list).size).toBe(20);
        }
      }
    }

    const baseTicketDe = {
      id: 'bp_0000000000000001',
      displayName: 'Smooth Whip',
      boardType: 'ticket' as const,
      direction: 'offer' as const,
      ticketKind: 'couple_part' as const,
      role: 'leader' as const,
      level: '',
      price: '145 €',
    };
    const s1 = formatBoardPostSummary(baseTicketDe, 'de');
    const s2 = formatBoardPostSummary(baseTicketDe, 'de');
    expect(s1).toBe(s2);
    expect(s1).toContain('Smooth Whip');
    expect(s1).toContain('1 Leader-Platz eines Couple-Tickets');
    expect(s1).not.toContain('(Leader)');
    expect(s1).toContain('145 €');
    expect(s1).not.toMatch(/\{[a-z]+\}/);

    const distinctSummaries = new Set(
      Array.from({ length: 40 }, (_, i) =>
        formatBoardPostSummary({ ...baseTicketDe, id: `bp_post_${i}` }, 'de'),
      ),
    );
    expect(distinctSummaries.size).toBeGreaterThan(5);

    const coupleBothEn = formatBoardPostSummary(
      {
        id: 'bp_couple_both',
        displayName: 'Steady Tuck',
        boardType: 'ticket',
        direction: 'offer',
        ticketKind: 'couple_both',
        role: 'any',
        level: '',
        price: '280 €',
      },
      'en',
    );
    expect(coupleBothEn).toContain('Steady Tuck');
    expect(coupleBothEn).toContain('a full couple pass (both spots)');
    expect(coupleBothEn).toContain('280 €');
    expect(coupleBothEn).not.toMatch(/\{[a-z]+\}/);

    const pairupDe = formatBoardPostSummary(
      {
        id: 'bp_pairup_de',
        displayName: 'Playful Spark',
        boardType: 'pairup',
        direction: 'seek',
        ticketKind: '',
        role: 'follower',
        level: 'Novice',
        price: '',
      },
      'de',
    );
    expect(pairupDe).toContain('Playful Spark');
    expect(pairupDe).toContain('Novice Follower');
    expect(pairupDe).not.toContain('Level:');
    expect(pairupDe).not.toMatch(/\{[a-z]+\}/);

    expect(
      formatBoardPostSummary(
        {
          id: 'bp_pairup_en_offer',
          displayName: 'Electric Frame',
          boardType: 'pairup',
          direction: 'offer',
          ticketKind: '',
          role: 'leader',
          level: 'Novice',
          price: '',
          summaryVariant: 9,
        },
        'en',
      ),
    ).toBe('Electric Frame has plenty of energy for social rounds as Novice Leader.');

    expect(
      formatBoardPostSummary(
        {
          id: 'bp_pairup_en_seek',
          displayName: 'Electric Frame',
          boardType: 'pairup',
          direction: 'seek',
          ticketKind: '',
          role: 'leader',
          level: 'Novice',
          price: '',
          summaryVariant: 9,
        },
        'en',
      ),
    ).toBe('Electric Frame wants to partner up with a Novice Leader.');

    expect(normalizeBoardSummaryVariant(0)).toBe(0);
    expect(normalizeBoardSummaryVariant(19)).toBe(19);
    expect(normalizeBoardSummaryVariant('7')).toBe(7);
    expect(normalizeBoardSummaryVariant(-1)).toBeNull();
    expect(normalizeBoardSummaryVariant(20)).toBeNull();
    expect(normalizeBoardSummaryVariant('1.5')).toBeNull();
    expect(normalizeBoardSummaryVariant('')).toBeNull();
    expect(normalizeBoardSummaryVariant(null)).toBeNull();

    expect(formatBoardPostSummary({ ...baseTicketDe, summaryVariant: 2 }, 'de')).toBe(
      'Frisch aus dem Sugar Push: Smooth Whip bietet 1 Leader-Platz eines Couple-Tickets für 145 € an.',
    );
    expect(formatBoardPostSummary({ ...baseTicketDe, summaryVariant: 0 }, 'de')).toBe(
      'Smooth Whip gibt 1 Leader-Platz eines Couple-Tickets für 145 € ab.',
    );
    expect(
      formatBoardPostSummary(
        {
          id: 'bp_ticket_en_offer',
          displayName: 'Electric Frame',
          boardType: 'ticket',
          direction: 'offer',
          ticketKind: 'single',
          role: 'leader',
          level: '',
          price: '120 €',
          summaryVariant: 0,
        },
        'en',
      ),
    ).toBe('Electric Frame is offering a Leader ticket for 120 €.');
    expect(
      formatBoardPostSummary(
        {
          id: 'bp_ticket_en_seek',
          displayName: 'Electric Frame',
          boardType: 'ticket',
          direction: 'seek',
          ticketKind: 'couple_part',
          role: 'follower',
          level: '',
          price: '180 €',
          summaryVariant: 0,
        },
        'en',
      ),
    ).toBe('Electric Frame is looking for 1 Follower spot of a couple pass up to 180 €.');
  });

  it('extracts sensible integer default ticket prices from event price strings', () => {
    expect(extractDefaultBoardPrice('7 € (Mitglieder 5 €)')).toEqual({
      amount: '7',
      currency: 'EUR',
    });
    expect(extractDefaultBoardPrice('Kostenlos')).toEqual({
      amount: '0',
      currency: 'EUR',
    });
    expect(extractDefaultBoardPrice('3.990 Ft')).toEqual({
      amount: '3990',
      currency: 'HUF',
    });
    expect(
      extractDefaultBoardPrice('185 £ Full Pass (Late Bird bis 29.12.2026) · 165 £ Party Pass'),
    ).toEqual({
      amount: '185',
      currency: 'GBP',
    });
    expect(extractDefaultBoardPrice('CHF 10')).toEqual({
      amount: '10',
      currency: 'CHF',
    });
    expect(extractDefaultBoardPrice('200 SEK (Drop-in)')).toEqual({
      amount: '200',
      currency: 'SEK',
    });
    expect(extractDefaultBoardPrice('25 zł (1 Std.)')).toEqual({
      amount: '25',
      currency: 'PLN',
    });
    expect(extractDefaultBoardPrice('8,50€')).toEqual({
      amount: '9',
      currency: 'EUR',
    });
    expect(extractDefaultBoardPrice('Siehe Veranstalterseite')).toBeNull();
    expect(extractDefaultBoardPrice('Spende (Mitglieder frei)')).toBeNull();
    expect(extractDefaultBoardPrice('')).toBeNull();
  });

  it('normalizes pairup purposes canonically and integrates them naturally into summaries', () => {
    expect(normalizeBoardPairupPurposes(['hangout', 'strictly', 'hangout', 'invalid'])).toEqual([
      'strictly',
      'hangout',
    ]);
    expect(normalizeBoardPairupPurposes('strictly, registration')).toEqual([
      'registration',
      'strictly',
    ]);
    expect(serializeBoardPairupPurposes(['hangout', 'registration'])).toBe('registration,hangout');

    expect(formatBoardPairupPurposePhrase(['registration'], 'de')).toBe('für die Event-Anmeldung');
    expect(formatBoardPairupPurposePhrase(['strictly'], 'en')).toBe('for Strictly');
    expect(formatBoardPairupPurposePhrase(['registration', 'strictly'], 'de')).toBe(
      'für Anmeldung & Strictly',
    );
    expect(formatBoardPairupPurposePhrase(['registration', 'strictly', 'hangout'], 'en')).toBe(
      'for registration, Strictly & hanging out',
    );

    expect(
      formatBoardPostSummary(
        {
          id: 'bp_purpose_en',
          displayName: 'Electric Frame',
          boardType: 'pairup',
          direction: 'seek',
          ticketKind: '',
          role: 'leader',
          level: 'Novice',
          pairupPurposes: ['strictly'],
          price: '',
          summaryVariant: 9,
        },
        'en',
      ),
    ).toBe('Electric Frame wants to partner up with a Leader for Novice Strictly.');

    expect(
      formatBoardPostSummary(
        {
          id: 'bp_purpose_de',
          displayName: 'Smooth Whip',
          boardType: 'pairup',
          direction: 'offer',
          ticketKind: '',
          role: 'follower',
          level: 'Novice',
          pairupPurposes: ['registration', 'strictly'],
          price: '',
          summaryVariant: 1,
        },
        'de',
      ),
    ).toBe('Smooth Whip ist startklar als Follower für Anmeldung & Novice Strictly.');

    const validatedDefault = validateNewBoardPost({
      eventId: 'evt-1',
      boardType: 'pairup',
      direction: 'seek',
      role: 'leader',
      level: 'Newcomer',
      displayName: 'Playful Spark',
      email: 'spark@example.org',
      locale: 'de',
    });
    expect(validatedDefault.ok).toBe(true);
    if (validatedDefault.ok) {
      expect(validatedDefault.data.pairupPurposes).toEqual(['registration']);
    }
  });

  it('generates deterministic, XSS-safe inline SVG avatars with context corner badges', () => {
    expect(getBoardAvatarInitials('Smooth Whip')).toBe('SW');
    expect(getBoardAvatarInitials('Tina')).toBe('TI');
    expect(getBoardAvatarInitials('  ')).toBe('SW');

    expect(getBoardAvatarBadgeKind({ boardType: 'ticket', pairupPurposes: [] })).toBe('ticket');
    expect(getBoardAvatarBadgeKind({ boardType: 'pairup', pairupPurposes: ['strictly'] })).toBe('strictly');
    expect(getBoardAvatarBadgeKind({ boardType: 'pairup', pairupPurposes: ['hangout'] })).toBe('hangout');
    expect(getBoardAvatarBadgeKind({ boardType: 'pairup', pairupPurposes: ['registration'] })).toBe('registration');

    expect(BOARD_AVATAR_MOTIF_COUNT).toBe(100);
    expect(BOARD_AVATAR_MOTIFS.length).toBe(100);
    const motifIds = new Set(BOARD_AVATAR_MOTIFS.map((m) => m.id));
    expect(motifIds.size).toBe(100);
    for (const motif of BOARD_AVATAR_MOTIFS) {
      expect(motif.svg).not.toMatch(/<script|on\w+\s*=|href\s*=/i);
    }

    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'single' })).toBe('single');
    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'couple_part' })).toBe('couple_part');
    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'couple_both' })).toBe('couple_both');
    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'party' })).toBe('party');
    expect(getBoardAvatarPool({ boardType: 'pairup', pairupPurposes: ['strictly'] })).toBe('strictly');
    expect(getBoardAvatarPool({ boardType: 'pairup', pairupPurposes: ['hangout'] })).toBe('hangout');
    expect(getBoardAvatarPool({ boardType: 'pairup', pairupPurposes: ['registration'] })).toBe('registration');

    const a1 = renderBoardAvatarSvg({
      id: 'bp_avatar_1',
      displayName: 'Playful Coaster',
      boardType: 'pairup',
      pairupPurposes: ['registration', 'strictly'],
      summaryVariant: 3,
    });
    const a2 = renderBoardAvatarSvg({
      id: 'bp_avatar_1',
      displayName: 'Playful Coaster',
      boardType: 'pairup',
      pairupPurposes: ['registration', 'strictly'],
      summaryVariant: 3,
    });
    expect(a1).toBe(a2);
    expect(a1).toContain('<svg class="board-avatar-svg"');
    expect(a1).toContain('data-avatar-motif="str-');
    expect(a1).not.toContain('{{A}}');

    const strictIds = new Set(BOARD_AVATAR_POOLS.strictly.map((m) => m.id));
    const motifMatch = a1.match(/data-avatar-motif="([^"]+)"/);
    expect(motifMatch && strictIds.has(motifMatch[1])).toBe(true);

    const unsafe = renderBoardAvatarSvg({
      id: 'bp_xss',
      displayName: '<script>alert(1)</script>',
      boardType: 'ticket',
      ticketKind: 'party',
    });
    expect(unsafe).not.toContain('<script');
    expect(unsafe).toContain('data-avatar-motif="party-');
  });

  it('supports multi-select ticket kinds for seek requests and max budget wording', async () => {
    const {
      normalizeBoardTicketKinds,
      validateNewBoardPost,
      validateEditBoardPost,
      formatBoardPostSummary,
    } = await import('./board.ts');
    const { getBoardAvatarPool } = await import('./boardAvatars.ts');

    expect(normalizeBoardTicketKinds('single,couple_part')).toEqual(['couple_part', 'single']);
    expect(normalizeBoardTicketKinds(['party', 'couple_both'])).toEqual(['couple_both', 'party']);
    expect(normalizeBoardTicketKinds('')).toEqual([]);

    const seekMulti = validateNewBoardPost({
      eventId: 'ev-1',
      boardType: 'ticket',
      direction: 'seek',
      ticketKind: 'single,couple_part,couple_both',
      role: 'follower',
      priceAmount: '145',
      currency: 'EUR',
      displayName: 'Smooth Whip',
      email: 'test@example.com',
      locale: 'de',
    });
    expect(seekMulti.ok).toBe(true);
    if (seekMulti.ok) {
      expect(seekMulti.data.ticketKind).toBe('couple_part,couple_both,single');
      expect(seekMulti.data.role).toBe('follower');
    }

    const offerMulti = validateNewBoardPost({
      eventId: 'ev-1',
      boardType: 'ticket',
      direction: 'offer',
      ticketKind: 'single,couple_part',
      role: 'follower',
      priceAmount: '145',
      currency: 'EUR',
      displayName: 'Smooth Whip',
      email: 'test@example.com',
      locale: 'de',
    });
    expect(offerMulti.ok).toBe(false);

    const editMulti = validateEditBoardPost({
      boardType: 'ticket',
      direction: 'seek',
      ticketKinds: ['party', 'couple_part', 'single', 'couple_both'],
      role: 'follower',
      priceAmount: '180',
      currency: 'EUR',
      displayName: 'Smooth Whip',
      locale: 'en',
    });
    expect(editMulti.ok).toBe(true);
    if (editMulti.ok) {
      expect(editMulti.data.ticketKind).toBe('couple_part,couple_both,single,party');
    }

    const coupleBothNoRole = validateNewBoardPost({
      eventId: 'ev-1',
      boardType: 'ticket',
      direction: 'seek',
      ticketKind: 'couple_both',
      role: '',
      priceAmount: '280',
      currency: 'EUR',
      displayName: 'Smooth Whip',
      email: 'test@example.com',
      locale: 'de',
    });
    expect(coupleBothNoRole.ok).toBe(false);

    const sumDe = formatBoardPostSummary(
      {
        displayName: 'Smooth Whip',
        boardType: 'ticket',
        direction: 'seek',
        ticketKind: 'couple_part,single',
        role: 'follower',
        level: '',
        price: '145 €',
        summaryVariant: 0,
      },
      'de',
    );
    expect(sumDe).toBe(
      'Smooth Whip sucht 1 Follower-Ticket oder 1 Follower-Platz eines Couple-Tickets bis 145 €.',
    );

    const sumAllFourEn = formatBoardPostSummary(
      {
        displayName: 'Smooth Whip',
        boardType: 'ticket',
        direction: 'seek',
        ticketKind: 'couple_part,couple_both,single,party',
        role: 'follower',
        level: '',
        price: '145 €',
        summaryVariant: 0,
      },
      'en',
    );
    expect(sumAllFourEn).toBe(
      'Smooth Whip is looking for any matching Follower ticket (Full, Couple spot, Both spots, or Party Pass) up to 145 €.',
    );

    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'couple_part,single' })).toBe('single');
    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'couple_part,party' })).toBe('couple_part');
    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'couple_both' })).toBe('couple_both');
    expect(getBoardAvatarPool({ boardType: 'ticket', ticketKind: 'couple_both,single' })).toBe('single');
  });

  it('findMatchingBoardPosts respects required fields, ignores price, ranks by overlap/level/FIFO and caps at 3', () => {
    const posts = [
      {
        id: 'p_other_event',
        eventId: 'evt-other',
        boardType: 'pairup' as const,
        direction: 'offer' as const,
        ticketKind: '',
        role: 'leader' as const,
        level: 'Novice',
        pairupPurposes: ['registration' as const, 'strictly' as const],
        price: '',
        note: '',
        displayName: 'Other Event',
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 'p_same_dir',
        eventId: 'evt-1',
        boardType: 'pairup' as const,
        direction: 'seek' as const,
        ticketKind: '',
        role: 'leader' as const,
        level: 'Novice',
        pairupPurposes: ['registration' as const],
        price: '',
        note: '',
        displayName: 'Same Direction',
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 'p_one_newer',
        eventId: 'evt-1',
        boardType: 'pairup' as const,
        direction: 'offer' as const,
        ticketKind: '',
        role: 'leader' as const,
        level: 'Novice',
        pairupPurposes: ['registration' as const],
        price: '',
        note: '',
        displayName: 'One Newer',
        createdAt: '2026-12-03T10:00:00Z',
      },
      {
        id: 'p_one_older',
        eventId: 'evt-1',
        boardType: 'pairup' as const,
        direction: 'offer' as const,
        ticketKind: '',
        role: 'any' as const,
        level: 'Novice',
        pairupPurposes: ['strictly' as const],
        price: '',
        note: '',
        displayName: 'One Older Any',
        createdAt: '2026-12-02T10:00:00Z',
      },
      {
        id: 'p_two_far',
        eventId: 'evt-1',
        boardType: 'pairup' as const,
        direction: 'offer' as const,
        ticketKind: '',
        role: 'leader' as const,
        level: 'All Star',
        pairupPurposes: ['registration' as const, 'strictly' as const],
        price: '',
        note: '',
        displayName: 'Two Far',
        createdAt: '2026-12-01T08:00:00Z',
      },
      {
        id: 'p_two_close',
        eventId: 'evt-1',
        boardType: 'pairup' as const,
        direction: 'offer' as const,
        ticketKind: '',
        role: 'leader' as const,
        level: 'Novice',
        pairupPurposes: ['registration' as const, 'strictly' as const],
        price: '',
        note: '',
        displayName: 'Two Close',
        createdAt: '2026-12-04T08:00:00Z',
      },
      {
        id: 'p_wrong_role',
        eventId: 'evt-1',
        boardType: 'pairup' as const,
        direction: 'offer' as const,
        ticketKind: '',
        role: 'follower' as const,
        level: 'Novice',
        pairupPurposes: ['registration' as const, 'strictly' as const],
        price: '',
        note: '',
        displayName: 'Wrong Role',
        createdAt: '2026-12-01T01:00:00Z',
      },
    ];

    // Incomplete draft returns empty array
    expect(
      findMatchingBoardPosts(
        { eventId: 'evt-1', boardType: 'pairup', direction: 'seek', role: '' },
        posts,
      ),
    ).toEqual([]);
    expect(
      findMatchingBoardPosts(
        { eventId: 'evt-1', boardType: 'ticket', direction: 'seek', role: 'follower', ticketKind: '' },
        posts,
      ),
    ).toEqual([]);

    // Returns at most 3, sorted by overlap → levelDistance → FIFO
    const pairupMatches = findMatchingBoardPosts(
      {
        eventId: 'evt-1',
        boardType: 'pairup',
        direction: 'seek',
        role: 'leader',
        level: 'Novice',
        pairupPurposes: ['registration', 'strictly'],
      },
      posts,
      10,
    );
    expect(BOARD_LIVE_MATCH_MAX_RESULTS).toBe(3);
    expect(pairupMatches).toHaveLength(3);
    expect(pairupMatches.map((m) => m.post.id)).toEqual(['p_two_close', 'p_two_far', 'p_one_older']);
    expect(pairupMatches[0].overlapCount).toBe(2);
    expect(pairupMatches[0].levelDistance).toBe(0);
    expect(pairupMatches[2].overlapCount).toBe(1);

    // Ticket matching ignores price/budget completely
    const ticketPosts = [
      {
        id: 't_expensive',
        eventId: 'evt-1',
        boardType: 'ticket' as const,
        direction: 'offer' as const,
        ticketKind: 'single',
        role: 'follower' as const,
        level: '',
        price: '999 €',
        note: '',
        displayName: 'Expensive Single',
        createdAt: '2026-12-01T10:00:00Z',
      },
      {
        id: 't_couple_any',
        eventId: 'evt-1',
        boardType: 'ticket' as const,
        direction: 'offer' as const,
        ticketKind: 'couple_part',
        role: 'any' as const,
        level: '',
        price: '120 €',
        note: '',
        displayName: 'Couple Any',
        createdAt: '2026-12-02T10:00:00Z',
      },
      {
        id: 't_party',
        eventId: 'evt-1',
        boardType: 'ticket' as const,
        direction: 'offer' as const,
        ticketKind: 'party',
        role: 'follower' as const,
        level: '',
        price: '50 €',
        note: '',
        displayName: 'Party Pass',
        createdAt: '2026-12-01T09:00:00Z',
      },
    ];
    const ticketMatches = findMatchingBoardPosts(
      {
        eventId: 'evt-1',
        boardType: 'ticket',
        direction: 'seek',
        role: 'follower',
        ticketKind: 'single,couple_part',
      },
      ticketPosts,
    );
    expect(ticketMatches.map((m) => m.post.id)).toEqual(['t_expensive', 't_couple_any']);
  });

  it('includes up to 3 matching posts in buildBoardManageEmail (DE/EN, text + html) when present', () => {
    const emptyDe = buildBoardManageEmail({
      locale: 'de',
      displayName: 'Alex',
      eventTitle: 'German Open WCS',
      badgeLabel: 'Partner:in',
      manageUrl: 'https://sugarpush.dance/events/german-open/#board-manage=tok',
      matches: [],
      boardUrl: 'https://sugarpush.dance/events/german-open/#board',
    });
    expect(emptyDe.text).not.toContain('Gute Nachricht');
    expect(emptyDe.html).not.toContain('Gute Nachricht');

    const withMatchesDe = buildBoardManageEmail({
      locale: 'de',
      displayName: 'Alex',
      eventTitle: 'German Open WCS',
      badgeLabel: 'Partner:in',
      summary: 'Alex sucht eine:n Newcomer Leader für Strictly & Hangout.',
      details: ['Anzeigename: Alex', 'Suche Rolle: Leader', 'WSDC-Level: Newcomer', 'Zweck: Strictly, Hangout'],
      manageUrl: 'https://sugarpush.dance/events/german-open/#board-manage=tok',
      boardUrl: 'https://sugarpush.dance/events/german-open/#board',
      matches: [
        {
          summary: 'Smooth Whip bietet sich als Leader für Anmeldung an.',
          badges: ['Hangout', '1/2 Zwecke'],
          viewUrl: 'https://sugarpush.dance/events/german-open/#board-post=bp_1',
          replyUrl: 'https://sugarpush.dance/events/german-open/#board-reply=bp_1',
        },
        { summary: 'Steady Anchor bietet sich als Leader für Strictly an.' },
        { summary: 'Bright Slot bietet sich als Switch für Anmeldung an.' },
        { summary: 'Should be capped out.' },
      ],
    });
    expect(withMatchesDe.text).toContain('Alex sucht eine:n Newcomer Leader für Strictly & Hangout.');
    expect(withMatchesDe.text).toContain('Details deines Eintrags:');
    expect(withMatchesDe.text).toContain('• WSDC-Level: Newcomer');
    expect(withMatchesDe.text).toContain('Match-Kriterien: Hangout · 1/2 Zwecke');
    expect(withMatchesDe.text).toContain('3 bestehende Einträge');
    expect(withMatchesDe.text).toContain('Smooth Whip');
    expect(withMatchesDe.text).toContain('Zum Eintrag: https://sugarpush.dance/events/german-open/#board-post=bp_1');
    expect(withMatchesDe.text).toContain('Nachricht schreiben: https://sugarpush.dance/events/german-open/#board-reply=bp_1');
    expect(withMatchesDe.text).not.toContain('Should be capped out');
    expect(withMatchesDe.html).toContain('Alex sucht eine:n Newcomer Leader für Strictly &amp; Hangout.');
    expect(withMatchesDe.html).toContain('Hangout');
    expect(withMatchesDe.html).toContain('1/2 Zwecke');
    expect(withMatchesDe.html).toContain('#board-post=bp_1');
    expect(withMatchesDe.html).toContain('#board-reply=bp_1');
    expect(withMatchesDe.html).toContain('Alle Einträge auf der Pinnwand ansehen');
    expect(withMatchesDe.html).not.toContain('Should be capped out');

    const oneMatchEn = buildBoardManageEmail({
      locale: 'en',
      displayName: 'Alex',
      eventTitle: 'German Open WCS',
      badgeLabel: 'Partner',
      summary: 'Alex is looking for a Leader for Strictly.',
      details: ['Alias: Alex', 'Seek role: Leader', 'WSDC level: Novice'],
      manageUrl: 'https://sugarpush.dance/events/german-open/#board-manage=tok',
      boardUrl: 'https://sugarpush.dance/events/german-open/#board',
      matches: [
        {
          summary: 'Smooth Whip offers to join as a Leader.',
          badges: ['Strictly', 'Newcomer → Novice'],
          viewUrl: 'https://sugarpush.dance/events/german-open/#board-post=bp_2',
          replyUrl: 'https://sugarpush.dance/events/german-open/#board-reply=bp_2',
        },
      ],
    });
    expect(oneMatchEn.text).toContain('Alex is looking for a Leader for Strictly.');
    expect(oneMatchEn.text).toContain('Post details:');
    expect(oneMatchEn.text).toContain('Matched on: Strictly · Newcomer → Novice');
    expect(oneMatchEn.text).toContain('Good news: 1 existing post on the board already matches yours:');
    expect(oneMatchEn.text).toContain('View post: https://sugarpush.dance/events/german-open/#board-post=bp_2');
    expect(oneMatchEn.text).toContain('Send message: https://sugarpush.dance/events/german-open/#board-reply=bp_2');
    expect(oneMatchEn.html).toContain('Newcomer → Novice');
    expect(oneMatchEn.html).toContain('View post');
    expect(oneMatchEn.html).toContain('Send message');
    expect(oneMatchEn.html).toContain('View all posts on the board');
  });

  it('enforces WSDC level rules for strictly-only matches and allows Newcomer in Novice at lower priority', () => {
    expect(evaluatePairupLevelMatch('Newcomer', 'Newcomer')).toBe('exact');
    expect(evaluatePairupLevelMatch('Novice', 'Newcomer')).toBe('newcomer_in_novice');
    expect(evaluatePairupLevelMatch('Newcomer', 'Novice')).toBe('incompatible');
    expect(evaluatePairupLevelMatch('Intermediate', 'Intermediate')).toBe('exact');
    expect(evaluatePairupLevelMatch('Intermediate', 'Advanced')).toBe('incompatible');
    expect(evaluatePairupLevelMatch('Novice', 'Intermediate')).toBe('incompatible');
    expect(evaluatePairupLevelMatch('Intermediate', '')).toBe('unspecified');
    expect(evaluatePairupLevelMatch('', 'Novice')).toBe('unspecified');

    const base = {
      eventId: 'evt-1',
      boardType: 'pairup' as const,
      ticketKind: '',
      role: 'leader' as const,
      price: '',
      note: '',
    };
    const candidates = [
      { ...base, id: 'off_newcomer', direction: 'offer' as const, level: 'Newcomer', pairupPurposes: ['strictly' as const], displayName: 'Newc', createdAt: '2026-12-01T08:00:00Z' },
      { ...base, id: 'off_novice', direction: 'offer' as const, level: 'Novice', pairupPurposes: ['strictly' as const], displayName: 'Nov', createdAt: '2026-12-02T08:00:00Z' },
      { ...base, id: 'off_inter', direction: 'offer' as const, level: 'Intermediate', pairupPurposes: ['strictly' as const], displayName: 'Int', createdAt: '2026-12-01T07:00:00Z' },
      { ...base, id: 'off_empty', direction: 'offer' as const, level: '', pairupPurposes: ['strictly' as const], displayName: 'AnyLvl', createdAt: '2026-12-01T06:00:00Z' },
    ];

    // Seeking Novice Strictly: exact Novice first, Newcomer second (lower priority), empty third; Intermediate excluded
    const seekNovice = findMatchingBoardPosts(
      { eventId: 'evt-1', boardType: 'pairup', direction: 'seek', role: 'leader', level: 'Novice', pairupPurposes: ['strictly'] },
      candidates,
    );
    expect(seekNovice.map((m) => m.post.id)).toEqual(['off_novice', 'off_newcomer', 'off_empty']);
    expect(seekNovice[0].levelMatch).toBe('exact');
    expect(seekNovice[1].levelMatch).toBe('newcomer_in_novice');
    expect(seekNovice[2].levelMatch).toBe('unspecified');

    // Seeking Newcomer Strictly: Novice MUST NOT match
    const seekNewcomer = findMatchingBoardPosts(
      { eventId: 'evt-1', boardType: 'pairup', direction: 'seek', role: 'leader', level: 'Newcomer', pairupPurposes: ['strictly'] },
      candidates,
    );
    expect(seekNewcomer.map((m) => m.post.id)).toEqual(['off_newcomer', 'off_empty']);

    // Seeking Intermediate Strictly: only Intermediate and unspecified match
    const seekInter = findMatchingBoardPosts(
      { eventId: 'evt-1', boardType: 'pairup', direction: 'seek', role: 'leader', level: 'Intermediate', pairupPurposes: ['strictly'] },
      candidates,
    );
    expect(seekInter.map((m) => m.post.id)).toEqual(['off_inter', 'off_empty']);

    // Hangout / registration: NO hard level exclusion (all compatible roles match, exact level ranked higher)
    const hangoutCandidates = [
      { ...base, id: 'h_adv', direction: 'offer' as const, level: 'Advanced', pairupPurposes: ['hangout' as const], displayName: 'AdvH', createdAt: '2026-12-01T08:00:00Z' },
      { ...base, id: 'h_nov', direction: 'offer' as const, level: 'Novice', pairupPurposes: ['hangout' as const], displayName: 'NovH', createdAt: '2026-12-02T08:00:00Z' },
    ];
    const hangoutMatches = findMatchingBoardPosts(
      { eventId: 'evt-1', boardType: 'pairup', direction: 'seek', role: 'leader', level: 'Novice', pairupPurposes: ['hangout'] },
      hangoutCandidates,
    );
    expect(hangoutMatches.map((m) => m.post.id)).toEqual(['h_nov', 'h_adv']);
  });

  it('formatBoardPostAge handles SQLite space-separated UTC timestamps (iOS Safari safety)', () => {
    const now = Date.parse('2026-12-25T12:00:00Z');
    expect(formatBoardPostAge('2026-12-25 11:30:00', 'de', now)).toBe('gerade eben');
    expect(formatBoardPostAge('2026-12-25 09:00:00', 'de', now)).toBe('vor 3 Std.');
    expect(formatBoardPostAge('2026-12-23 12:00:00', 'en', now)).toBe('2d ago');
    expect(formatBoardPostAge('2026-12-24 12:00:00', 'de', now)).toBe('vor 1 Tag');
    expect(formatBoardPostAge('', 'de', now)).toBe('');
  });

  it('formatStoredBoardPriceDisplay appends default € to bare numeric prices only', () => {
    expect(formatStoredBoardPriceDisplay('90')).toBe('90 €');
    expect(formatStoredBoardPriceDisplay('90,5')).toBe('90.50 €');
    expect(formatStoredBoardPriceDisplay('67€')).toBe('67€');
    expect(formatStoredBoardPriceDisplay('120 GBP')).toBe('120 GBP');
    expect(formatStoredBoardPriceDisplay('')).toBe('');
    expect(formatStoredBoardPriceDisplay('   ')).toBe('');
  });
});



