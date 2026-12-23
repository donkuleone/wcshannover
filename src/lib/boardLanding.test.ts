import { describe, expect, it } from 'vitest';
import boardEmbedSource from '../../public/embed/board.js?raw';
import type { BoardPostPublic } from './board.ts';
import {
  BOARD_COUNTER_THRESHOLD,
  buildBoardLandingShareUrl,
  countBoardLandingPosts,
  filterBoardLandingPosts,
  formatBoardLandingCounter,
  getBoardLandingCanonicalUrl,
  getBoardLandingPath,
  getBoardLandingState,
  normalizeBoardLandingPreset,
  parseBoardLandingFilters,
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
    expect(getBoardLandingPath('tickets', 'de')).toBe('/de/ticket-swap/');
    expect(getBoardLandingPath('partner', 'en')).toBe('/partner-search/');
  });

  it('Canonical ist parameterlos, Share-Link trägt Filter', () => {
    expect(getBoardLandingCanonicalUrl('tickets', 'en')).toBe('https://sugarpush.dance/ticket-swap/');
    expect(buildBoardLandingShareUrl('tickets', 'de', { role: 'follower', event: 'abc-1' })).toBe(
      'https://sugarpush.dance/de/ticket-swap/?role=follower&event=abc-1',
    );
    expect(buildBoardLandingShareUrl('all', 'en')).toBe('https://sugarpush.dance/swap-board/');
    expect(buildBoardLandingShareUrl('all', 'en', { event: '<script>' })).toBe(
      'https://sugarpush.dance/swap-board/',
    );
  });

  it('liest Filter robust aus der Query', () => {
    expect(parseBoardLandingFilters('?role=Leader&event=e_1')).toEqual({ role: 'leader', event: 'e_1' });
    expect(parseBoardLandingFilters('?role=foo&event=a b')).toEqual({ role: '', event: '' });
    expect(parseBoardLandingFilters('')).toEqual({ role: '', event: '' });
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
      'https://sugarpush.dance/de/partner-search/?preview=empty',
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
