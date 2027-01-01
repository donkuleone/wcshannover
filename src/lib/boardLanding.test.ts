import { describe, expect, it } from 'vitest';
import boardEmbedSource from '../../public/embed/board.js?raw';
import {
  BOARD_AVATAR_PALETTES,
  BOARD_PAIRUP_PURPOSE_LABELS,
  BOARD_PAIRUP_PURPOSE_OPTIONS,
  type BoardPostPublic,
} from './board.ts';
import { BOARD_AVATAR_POOL_SVGS } from './boardAvatars.ts';
import {
  BOARD_COUNTER_THRESHOLD,
  buildBoardLandingShareUrl,
  computeBoardCountryCounts,
  countBoardLandingIntents,
  countBoardLandingPosts,
  filterBoardLandingPosts,
  formatBoardLandingCounter,
  getBoardLandingCanonicalUrl,
  getBoardLandingPath,
  getBoardLandingState,
  groupBoardPostsByEvent,
  matchesBoardLandingIDance,
  matchesBoardLandingIntent,
  normalizeBoardLandingPreset,
  parseBoardLandingFilters,
  parseBoardLandingSmartFilters,
  splitBoardPostsByFocus,
} from './boardLanding.ts';

function post(partial: Partial<BoardPostPublic>): BoardPostPublic {
  return {
    id: 'p1',
    eventId: 'e1',
    boardType: 'ticket',
    direction: 'offer',
    ticketKind: 'single',
    role: 'follower',
    level: '',
    price: '',
    note: '',
    displayName: '',
    createdAt: '2026-12-01T00:00:00Z',
    ...partial,
  };
}

describe('boardLanding', () => {
  it('normalisiert Presets und liefert Pfade je Sprache', () => {
    expect(normalizeBoardLandingPreset('tickets')).toBe('tickets');
    expect(normalizeBoardLandingPreset('partner')).toBe('partner');
    expect(normalizeBoardLandingPreset('x')).toBe('all');
    expect(getBoardLandingPath('all', 'en')).toBe('/swap-board/');
    expect(getBoardLandingPath('tickets', 'de')).toBe('/de/ticket-tausch/');
    expect(getBoardLandingPath('partner', 'en')).toBe('/partner-search/');
  });

  it('Canonical ist parameterlos, Share-Link trägt Filter', () => {
    expect(getBoardLandingCanonicalUrl('tickets', 'en')).toBe('https://sugarpush.dance/ticket-swap/');
    expect(
      buildBoardLandingShareUrl('tickets', 'de', { role: 'follower', event: 'abc-1', country: 'jp', radius: 300 }),
    ).toBe('https://sugarpush.dance/de/ticket-tausch/?role=follower&event=abc-1&country=JP&radius=300');
    expect(buildBoardLandingShareUrl('all', 'en')).toBe('https://sugarpush.dance/swap-board/');
    expect(buildBoardLandingShareUrl('all', 'en', { event: '<script>', country: 'invalid', radius: 999 as 150 })).toBe(
      'https://sugarpush.dance/swap-board/',
    );
  });

  it('liest Filter robust aus der Query', () => {
    expect(parseBoardLandingFilters('?role=Leader&event=e_1&country=us&radius=300')).toEqual({
      role: 'leader',
      event: 'e_1',
      country: 'US',
      radius: 300,
    });
    expect(parseBoardLandingFilters('?role=foo&event=a b&country=DE1&radius=42')).toEqual({
      role: '',
      event: '',
      country: '',
      radius: null,
    });
    expect(parseBoardLandingFilters('?role=any')).toEqual({ role: 'any', event: '', country: '', radius: null });
    expect(parseBoardLandingFilters('')).toEqual({ role: '', event: '', country: '', radius: null });
  });

  it('filtert nach Preset, Rolle (egal passt immer) und Event', () => {
    const posts = [
      post({ id: 'a', boardType: 'ticket', role: 'follower' }),
      post({ id: 'b', boardType: 'pairup', role: 'leader' }),
      post({ id: 'c', boardType: 'pairup', role: 'any', eventId: 'e2' }),
    ];
    expect(filterBoardLandingPosts(posts, 'all').map((p) => p.id)).toEqual(['a', 'b', 'c']);
    expect(filterBoardLandingPosts(posts, 'tickets').map((p) => p.id)).toEqual(['a']);
    expect(filterBoardLandingPosts(posts, 'partner').map((p) => p.id)).toEqual(['b', 'c']);
    expect(filterBoardLandingPosts(posts, 'partner', { role: 'leader', event: '' }).map((p) => p.id)).toEqual([
      'b',
      'c',
    ]);
    expect(filterBoardLandingPosts(posts, 'all', { role: 'any', event: '' }).map((p) => p.id)).toEqual(['c']);
    expect(filterBoardLandingPosts(posts, 'all', { role: '', event: 'e2' }).map((p) => p.id)).toEqual(['c']);
  });

  it('zeigt den Zähler erst ab der Schwelle', () => {
    const below = countBoardLandingPosts([post({ id: 'a' }), post({ id: 'b', boardType: 'pairup' })]);
    expect(below.total).toBe(2);
    expect(formatBoardLandingCounter(below, 'de')).toBe('');

    const posts = [
      post({ id: 'a' }),
      post({ id: 'b' }),
      post({ id: 'c', boardType: 'pairup' }),
    ];
    const counts = countBoardLandingPosts(posts);
    expect(counts.total).toBe(BOARD_COUNTER_THRESHOLD);
    expect(formatBoardLandingCounter(counts, 'de')).toBe('2 Tickets verfügbar · 1 suchen Anmeldepartner:in');
    expect(formatBoardLandingCounter(counts, 'en')).toBe(
      '2 tickets available · 1 looking for a registration partner',
    );
  });

  it('unterscheidet Leerzustand und Liste', () => {
    expect(getBoardLandingState(0)).toBe('empty');
    expect(getBoardLandingState(1)).toBe('list');
  });
});

describe('Embed-Rücklinks (board.js)', () => {
  it('verlinkt „Powered by“ auf die passenden Themenseiten mit UTM', () => {
    expect(boardEmbedSource).toContain("'ticket-swap'");
    expect(boardEmbedSource).toContain("'partner-search'");
    expect(boardEmbedSource).toContain("'swap-board'");
    expect(boardEmbedSource).toContain("'powered-by'");
    expect(boardEmbedSource).toContain('esc(topicUrl(cfg))');
  });

  it('zeigt den generierten Eintragstext (summaryDe/summaryEn/summaryFr/summaryPl) mit Fallback auf summary/note', () => {
    expect(boardEmbedSource).toContain('p.summaryFr || p.summaryEn');
    expect(boardEmbedSource).toContain('p.summaryPl || p.summaryEn');
    expect(boardEmbedSource).toContain('p.summaryDe');
    expect(boardEmbedSource).toContain("'<p class=\"sp-note\">' + esc(summaryText) + '</p>'");
  });

  it('spiegelt das Eintrags-Layout der Detailseite (Avatar, Badge-Reihe, Purpose-Pills, Alter, Actions, couple_both)', () => {
    expect(boardEmbedSource).toContain('sp-entry-main');
    expect(boardEmbedSource).toContain('sp-avatar-svg');
    expect(boardEmbedSource).toContain('sp-badge-row');
    expect(boardEmbedSource).toContain('sp-badge-purpose');
    expect(boardEmbedSource).toContain('sp-entry-actions');
    expect(boardEmbedSource).toContain("p.ticketKind === 'couple_both'");
    expect(boardEmbedSource).toContain('formatAge(p.createdAt, lang)');
    expect(boardEmbedSource).toContain('formatDisplayPrice(p.price)');
  });

  it('hält Avatar-Paletten, SVG-Motive und Purpose-Labels exakt synchron zu board.ts/boardAvatars.ts', () => {
    expect(boardEmbedSource).toContain(`var PURPOSE_OPTS = ${JSON.stringify(BOARD_PAIRUP_PURPOSE_OPTIONS)};`);
    expect(boardEmbedSource).toContain(`var PURPOSE_LABELS_MAP = ${JSON.stringify(BOARD_PAIRUP_PURPOSE_LABELS)};`);
    expect(boardEmbedSource).toContain(`var AVATAR_PALETTES = ${JSON.stringify(BOARD_AVATAR_PALETTES)};`);
    expect(boardEmbedSource).toContain(`var AVATAR_POOL_SVGS = ${JSON.stringify(BOARD_AVATAR_POOL_SVGS)};`);
  });
});

import {
  buildBoardLandingPreviewUrl,
  parseBoardLandingPreview,
  shouldShowBoardInvitation,
} from './boardLanding.ts';
import {
  boardLandingSettingsFromRows,
  isValidBoardLandingSetting,
  normalizeBoardLandingSettings,
} from './boardLandingSettings.ts';

describe('Vorschau & Einstellungen', () => {
  it('liest den Vorschau-Parameter und baut Vorschau-Links', () => {
    expect(parseBoardLandingPreview('?preview=empty')).toBe('empty');
    expect(parseBoardLandingPreview('?preview=INVITE')).toBe('invite');
    expect(parseBoardLandingPreview('?preview=x')).toBe('');
    expect(buildBoardLandingPreviewUrl('partner', 'de', 'empty')).toBe(
      'https://sugarpush.dance/de/partnersuche/?preview=empty',
    );
  });

  it('zeigt die Einladung unter der Schwelle oder per Vorschau', () => {
    expect(shouldShowBoardInvitation(0, 1)).toBe(true);
    expect(shouldShowBoardInvitation(1, 1)).toBe(false);
    expect(shouldShowBoardInvitation(2, 3)).toBe(true);
    expect(shouldShowBoardInvitation(5, 3)).toBe(false);
    expect(shouldShowBoardInvitation(9, 1, 'invite')).toBe(true);
  });

  it('normalisiert Einstellungen mit Standardwerten', () => {
    expect(normalizeBoardLandingSettings(null)).toEqual({ inviteBelow: 1, counterMin: 3 });
    expect(normalizeBoardLandingSettings({ inviteBelow: '4', counterMin: 0 })).toEqual({
      inviteBelow: 4,
      counterMin: 3,
    });
    expect(isValidBoardLandingSetting(51)).toBe(false);
    expect(isValidBoardLandingSetting(1.5)).toBe(false);
    expect(
      boardLandingSettingsFromRows([
        { key: 'board_landing_invite_below', value: '5' },
        { key: 'board_landing_counter_min', value: 'abc' },
      ]),
    ).toEqual({ inviteBelow: 5, counterMin: 3 });
  });
});

describe('Fokus-Wähler & globale Neutralität (AB2)', () => {
  const eventMap = new Map([
    [
      'ev-de-social',
      { id: 'ev-de-social', titel: 'Hannover Social', datum: '2027-02-01', region: 'hannover', regionLabel: 'Hannover', countryCode: 'DE', wsdc: false, lat: 52.37, lng: 9.73 },
    ],
    [
      'ev-jp-social',
      { id: 'ev-jp-social', titel: 'Osaka Night', datum: '2027-02-10', region: 'osaka', regionLabel: 'Osaka', countryCode: 'JP', wsdc: false, lat: 34.69, lng: 135.5 },
    ],
    [
      'ev-us-wsdc',
      { id: 'ev-us-wsdc', titel: 'US Open', datum: '2027-11-25', region: 'burbank', regionLabel: 'Burbank', countryCode: 'US', wsdc: true, lat: 34.18, lng: -118.31 },
    ],
    [
      'ev-jp-wsdc',
      { id: 'ev-jp-wsdc', titel: 'Tokyo Weekend', datum: '2027-03-01', region: 'tokio', regionLabel: 'Tokio', countryCode: 'JP', wsdc: true, lat: 35.68, lng: 139.69 },
    ],
  ]);
  const samplePosts = [
    post({ id: 'p-de', eventId: 'ev-de-social', boardType: 'ticket' }),
    post({ id: 'p-jp-s', eventId: 'ev-jp-social', boardType: 'ticket' }),
    post({ id: 'p-jp-w', eventId: 'ev-jp-wsdc', boardType: 'pairup' }),
    post({ id: 'p-us-1', eventId: 'ev-us-wsdc', boardType: 'ticket' }),
    post({ id: 'p-us-2', eventId: 'ev-us-wsdc', boardType: 'pairup' }),
  ];

  it('zählt Länder datengetrieben und sortiert nach Häufigkeit, dann Code', () => {
    expect(computeBoardCountryCounts(samplePosts, eventMap)).toEqual([
      { code: 'JP', count: 2 },
      { code: 'US', count: 2 },
      { code: 'DE', count: 1 },
    ]);
  });

  it('trennt im Fokus-Modus Land und optionale globale WSDC-Festivals sauber', () => {
    const withGlobal = splitBoardPostsByFocus(samplePosts, eventMap, {
      country: 'JP',
      nearCoords: null,
      radiusKm: null,
      includeGlobalWsdc: true,
    });
    expect(withGlobal.hasFocus).toBe(true);
    expect(withGlobal.focusPosts.map((p) => p.id)).toEqual(['p-jp-s', 'p-jp-w']);
    expect(withGlobal.globalWsdcPosts.map((p) => p.id)).toEqual(['p-us-1', 'p-us-2']);

    const onlyFocus = splitBoardPostsByFocus(samplePosts, eventMap, {
      country: 'JP',
      nearCoords: null,
      radiusKm: null,
      includeGlobalWsdc: false,
    });
    expect(onlyFocus.focusPosts.map((p) => p.id)).toEqual(['p-jp-s', 'p-jp-w']);
    expect(onlyFocus.globalWsdcPosts).toEqual([]);
  });

  it('teilt weltweit in Non-WSDC und WSDC, bündelt WSDC nach Event', () => {
    const world = splitBoardPostsByFocus(samplePosts, eventMap, {
      country: '',
      nearCoords: null,
      radiusKm: null,
      includeGlobalWsdc: true,
    });
    expect(world.hasFocus).toBe(false);
    expect(world.focusPosts.map((p) => p.id)).toEqual(['p-de', 'p-jp-s']);
    const groups = groupBoardPostsByEvent(world.globalWsdcPosts, eventMap);
    expect(groups.map((g) => [g.eventId, g.tickets, g.partner])).toEqual([
      ['ev-jp-wsdc', 0, 1],
      ['ev-us-wsdc', 1, 1],
    ]);
  });

  it('filtert per Umkreis (Luftlinie) um den Standort des Nutzers', () => {
    const near = splitBoardPostsByFocus(samplePosts, eventMap, {
      country: '',
      nearCoords: [35.0, 136.0],
      radiusKm: 500,
      includeGlobalWsdc: true,
    });
    expect(near.hasFocus).toBe(true);
    expect(near.focusPosts.map((p) => p.id)).toEqual(['p-jp-s', 'p-jp-w']);
    expect(near.globalWsdcPosts.map((p) => p.id)).toEqual(['p-us-1', 'p-us-2']);
  });
});

describe('Motivations-Kacheln & Smart-Match („Ich tanze …“)', () => {
  const samplePosts = [
    post({ id: 't-l', boardType: 'ticket', direction: 'offer', role: 'leader' }),
    post({ id: 't-f', boardType: 'ticket', direction: 'seek', role: 'follower' }),
    post({ id: 'p-seek-l', boardType: 'pairup', direction: 'seek', role: 'leader', pairupPurposes: ['registration', 'hangout'] }),
    post({ id: 'p-offer-f', boardType: 'pairup', direction: 'offer', role: 'follower', pairupPurposes: ['strictly'] }),
    post({ id: 'p-offer-l', boardType: 'pairup', direction: 'offer', role: 'leader', pairupPurposes: ['hangout'] }),
    post({ id: 'p-any', boardType: 'pairup', direction: 'seek', role: 'any', pairupPurposes: [] }),
  ];

  it('liest Smart-Match- & Mehrfachauswahl-Parameter robust aus der Query', () => {
    expect(
      parseBoardLandingSmartFilters('?intent=Strictly&purposes=registration,strictly,invalid,strictly&match=strict&iDance=Leader&direction=seek'),
    ).toEqual({
      intent: 'strictly',
      purposes: ['registration', 'strictly'],
      matchMode: 'strict',
      iDance: 'leader',
      level: '',
      direction: 'seek',
    });
    expect(parseBoardLandingSmartFilters('?intent=foo&iDance=bar&direction=baz&match=other')).toEqual({
      intent: 'all',
      purposes: [],
      matchMode: 'rank',
      iDance: 'any',
      level: '',
      direction: 'all',
    });
  });

  it('zählt die 4 Motivationen korrekt (Mehrfachzwecke inklusive Fallback ohne Zweck)', () => {
    expect(countBoardLandingIntents(samplePosts)).toEqual({
      ticket: 2,
      registration: 2, // p-seek-l + p-any (Fallback)
      strictly: 1,     // p-offer-f
      hangout: 2,      // p-seek-l + p-offer-l
    });
  });

  it('filtert nach Motivation (intent)', () => {
    expect(samplePosts.filter((p) => matchesBoardLandingIntent(p, 'ticket')).map((p) => p.id)).toEqual(['t-l', 't-f']);
    expect(samplePosts.filter((p) => matchesBoardLandingIntent(p, 'strictly')).map((p) => p.id)).toEqual(['p-offer-f']);
    expect(samplePosts.filter((p) => matchesBoardLandingIntent(p, 'hangout')).map((p) => p.id)).toEqual(['p-seek-l', 'p-offer-l']);
  });

  it('dreht seek/offer bei „Ich tanze Leader / Follower“ für pairup korrekt um', () => {
    expect(samplePosts.filter((p) => matchesBoardLandingIDance(p, 'leader')).map((p) => p.id)).toEqual([
      't-l',       // Leader-Ticket
      'p-seek-l',  // sucht Leader
      'p-offer-f', // bietet sich als Follower an
      'p-any',     // egal / Switch
    ]);
    expect(samplePosts.filter((p) => matchesBoardLandingIDance(p, 'follower')).map((p) => p.id)).toEqual([
      't-f',       // Follower-Ticket
      'p-offer-l', // bietet sich als Leader an
      'p-any',     // egal / Switch
    ]);
  });

  it('unterstützt Mehrfachauswahl mit Volltreffer-Sortierung (rank) und Nur-alle-Filter (strict)', () => {
    const multiPosts = [
      post({ id: 'only-reg', boardType: 'pairup', direction: 'seek', role: 'leader', pairupPurposes: ['registration'] }),
      post({ id: 'both', boardType: 'pairup', direction: 'seek', role: 'leader', pairupPurposes: ['registration', 'strictly'] }),
      post({ id: 'only-hang', boardType: 'pairup', direction: 'offer', role: 'follower', pairupPurposes: ['hangout'] }),
    ];
    expect(
      filterBoardLandingPosts(multiPosts, 'all', { role: '', event: '', purposes: ['registration', 'strictly'], matchMode: 'rank' }).map((p) => p.id),
    ).toEqual(['both', 'only-reg']);
    expect(
      filterBoardLandingPosts(multiPosts, 'all', { role: '', event: '', purposes: ['registration', 'strictly'], matchMode: 'strict' }).map((p) => p.id),
    ).toEqual(['both']);
  });

  it('sortiert bei iDance in „rank“ exakte Treffer vor Switch und filtert Switch in „strict“ aus', () => {
    const rolePosts = [
      post({ id: 'switch', boardType: 'pairup', direction: 'seek', role: 'any', pairupPurposes: ['strictly'] }),
      post({ id: 'exact', boardType: 'pairup', direction: 'seek', role: 'leader', pairupPurposes: ['strictly'] }),
    ];
    expect(
      filterBoardLandingPosts(rolePosts, 'all', { role: '', event: '', iDance: 'leader', matchMode: 'rank' }).map((p) => p.id),
    ).toEqual(['exact', 'switch']);
    expect(
      filterBoardLandingPosts(rolePosts, 'all', { role: '', event: '', iDance: 'leader', matchMode: 'strict' }).map((p) => p.id),
    ).toEqual(['exact']);
  });

  it('baut Share-URL inklusive intent, purposes, matchMode, iDance und direction', () => {
    expect(
      buildBoardLandingShareUrl('all', 'de', {
        intent: 'strictly',
        purposes: ['registration', 'strictly'],
        matchMode: 'strict',
        iDance: 'leader',
        direction: 'seek',
      }),
    ).toBe('https://sugarpush.dance/de/pinnwand/?intent=strictly&purposes=registration%2Cstrictly&match=strict&iDance=leader&direction=seek');
  });

  it('filtert und teilt nach WSDC-Level (inkl. Newcomer → Novice im rank-Modus)', () => {
    expect(parseBoardLandingSmartFilters('?level=newcomer').level).toBe('Newcomer');
    expect(parseBoardLandingSmartFilters('?level=invalid').level).toBe('');
    expect(buildBoardLandingShareUrl('partner', 'en', { iDance: 'follower', level: 'Novice' })).toBe(
      'https://sugarpush.dance/partner-search/?iDance=follower&level=Novice',
    );

    const posts = [
      { id: 't1', eventId: 'e1', boardType: 'ticket' as const, direction: 'offer' as const, ticketKind: 'single', role: 'leader' as const, level: '', price: '120 €', note: '', displayName: 'T', createdAt: '2026-12-20T10:00:00Z' },
      { id: 'p_nov', eventId: 'e1', boardType: 'pairup' as const, direction: 'seek' as const, ticketKind: '', role: 'leader' as const, level: 'Novice', pairupPurposes: ['strictly' as const], price: '', note: '', displayName: 'Nov', createdAt: '2026-12-20T10:00:00Z' },
      { id: 'p_new', eventId: 'e1', boardType: 'pairup' as const, direction: 'seek' as const, ticketKind: '', role: 'leader' as const, level: 'Newcomer', pairupPurposes: ['strictly' as const], price: '', note: '', displayName: 'New', createdAt: '2026-12-21T10:00:00Z' },
      { id: 'p_int', eventId: 'e1', boardType: 'pairup' as const, direction: 'seek' as const, ticketKind: '', role: 'leader' as const, level: 'Intermediate', pairupPurposes: ['strictly' as const], price: '', note: '', displayName: 'Int', createdAt: '2026-12-22T10:00:00Z' },
      { id: 'p_empty', eventId: 'e1', boardType: 'pairup' as const, direction: 'seek' as const, ticketKind: '', role: 'leader' as const, level: '', pairupPurposes: ['strictly' as const], price: '', note: '', displayName: 'Empty', createdAt: '2026-12-23T10:00:00Z' },
    ];

    expect(
      filterBoardLandingPosts(posts, 'partner', { role: '', event: '', level: 'Newcomer', matchMode: 'rank' }).map((p) => p.id),
    ).toEqual(['p_new', 'p_nov', 'p_empty']);

    expect(
      filterBoardLandingPosts(posts, 'partner', { role: '', event: '', level: 'Newcomer', matchMode: 'strict' }).map((p) => p.id),
    ).toEqual(['p_new']);

    expect(
      filterBoardLandingPosts(posts, 'all', { role: '', event: '', level: 'Intermediate', matchMode: 'strict' }).map((p) => p.id),
    ).toEqual(['p_int', 't1']);
  });
});



