import { describe, expect, it } from 'vitest';
import {
  UNKNOWN_EMBED_HOST,
  buildEmbedEventUrlWithUtm,
  embedVariantFromMode,
  extractEmbedHostFromHeaders,
  isOwnOrLocalEmbedHost,
  normalizeEmbedHost,
  summarizeEmbedStats,
  validateEmbedPing,
} from './embedStats.ts';

describe('embedStats', () => {
  it('akzeptiert Nudge-Modi und verwirft unbekannte Werte', () => {
    const headers = new Headers({ Origin: 'https://example.org' });
    for (const mode of ['nudge', 'nudge:tickets', 'nudge:partners']) {
      const r = validateEmbedPing({ kind: 'view', eventId: 'ev-123', mode }, headers);
      expect(r.ok && r.data.mode).toBe(mode);
    }
    const bad = validateEmbedPing({ kind: 'view', eventId: 'ev-123', mode: 'nudge:foo' }, headers);
    expect(bad.ok && bad.data.mode).toBe('unknown');
  });

  it('normalizes hosts without scheme, path, query, or port', () => {
    expect(normalizeEmbedHost('https://WWW.Example.org:8443/event/123?foo=bar')).toBe('www.example.org');
    expect(normalizeEmbedHost('https://dtownswing.de/tickets/')).toBe('dtownswing.de');
    expect(normalizeEmbedHost('null')).toBe(UNKNOWN_EMBED_HOST);
    expect(normalizeEmbedHost('')).toBe(UNKNOWN_EMBED_HOST);
    expect(normalizeEmbedHost(undefined)).toBe(UNKNOWN_EMBED_HOST);
  });

  it('prefers Origin over Referer when extracting embed host', () => {
    const h = new Headers({
      Origin: 'https://organizer.example',
      Referer: 'https://fallback.example/page',
    });
    expect(extractEmbedHostFromHeaders(h)).toBe('organizer.example');

    const refOnly = new Headers({ Referer: 'https://fallback.example/sub/page?a=1' });
    expect(extractEmbedHostFromHeaders(refOnly)).toBe('fallback.example');
  });

  it('detects own, local, and preview deployment hosts as internal', () => {
    expect(isOwnOrLocalEmbedHost('sugarpush.dance')).toBe(true);
    expect(isOwnOrLocalEmbedHost('www.wcs-hannover.de')).toBe(true);
    expect(isOwnOrLocalEmbedHost('localhost')).toBe(true);
    expect(isOwnOrLocalEmbedHost('abc123.wcshannover.pages.dev')).toBe(true);
    expect(isOwnOrLocalEmbedHost('dtownswing.de')).toBe(false);
    expect(isOwnOrLocalEmbedHost(UNKNOWN_EMBED_HOST)).toBe(false);
  });

  it('validates ping payloads strictly', () => {
    const headers = new Headers({ Origin: 'https://swing.example' });
    const ok = validateEmbedPing({ kind: 'view', eventId: 'ev-123', mode: 'webcomponent' }, headers);
    expect(ok).toEqual({
      ok: true,
      data: {
        kind: 'view',
        eventId: 'ev-123',
        mode: 'webcomponent',
        embedHost: 'swing.example',
      },
    });

    const badKind = validateEmbedPing({ kind: 'hover', eventId: 'ev-123' }, headers);
    expect(badKind.ok).toBe(false);

    const badId = validateEmbedPing({ kind: 'click', eventId: '../etc/passwd' }, headers);
    expect(badId.ok).toBe(false);
  });

  it('appends UTM parameters without losing existing query params or hash', () => {
    expect(buildEmbedEventUrlWithUtm('https://sugarpush.dance/de/events/foo/#board')).toBe(
      'https://sugarpush.dance/de/events/foo/?utm_source=embed&utm_medium=board#board',
    );
    expect(buildEmbedEventUrlWithUtm('https://sugarpush.dance/events/foo/?ref=1#board')).toBe(
      'https://sugarpush.dance/events/foo/?ref=1&utm_source=embed&utm_medium=board#board',
    );
    expect(buildEmbedEventUrlWithUtm('https://sugarpush.dance/events/foo/?utm_source=custom#board')).toBe(
      'https://sugarpush.dance/events/foo/?utm_source=custom&utm_medium=board#board',
    );
  });

  it('trennt Nutzung je Darstellungsform pro Host/Event und gesamt (ohne eigene Domains)', () => {
    const row = (host: string, variant: string, views: number, clicks: number, day = '2026-12-22') => ({
      day,
      event_id: 'ev-a',
      embed_host: host,
      variant,
      views,
      clicks,
    });
    const summary = summarizeEmbedStats(
      [
        {
          day: '2026-12-22',
          event_id: 'ev-a',
          embed_host: 'dtownswing.de',
          views: 14,
          clicks: 3,
          last_mode: 'nudge',
          last_seen_at: '2026-12-22T12:00:00.000Z',
        },
      ],
      '2026-12-22',
      [
        row('dtownswing.de', 'board', 10, 1),
        row('dtownswing.de', 'nudge', 4, 2),
        row('sugarpush.dance', 'board', 50, 5),
        row('dtownswing.de', 'board', 99, 9, '2026-10-01'),
      ],
    );
    expect(summary.entries[0].variants).toEqual([
      { variant: 'board', views30d: 10, clicks30d: 1 },
      { variant: 'nudge', views30d: 4, clicks30d: 2 },
    ]);
    expect(summary.variantTotals).toEqual([
      { variant: 'board', views30d: 10, clicks30d: 1 },
      { variant: 'nudge', views30d: 4, clicks30d: 2 },
    ]);
    expect(embedVariantFromMode('webcomponent')).toBe('board');
    expect(embedVariantFromMode('nudge:tickets')).toBe('nudge:tickets');
  });

  it('summarizes external vs internal daily rows accurately', () => {
    const summary = summarizeEmbedStats(
      [
        {
          day: '2026-12-22',
          event_id: 'ev-a',
          embed_host: 'dtownswing.de',
          views: 10,
          clicks: 2,
          last_mode: 'webcomponent',
          last_seen_at: '2026-12-22T12:00:00.000Z',
          event_title: 'D-TownSwing',
        },
        {
          day: '2026-12-01',
          event_id: 'ev-a',
          embed_host: 'dtownswing.de',
          views: 5,
          clicks: 1,
          last_mode: 'loader',
          last_seen_at: '2026-12-01T08:00:00.000Z',
          event_title: null,
        },
        {
          day: '2026-12-22',
          event_id: 'ev-a',
          embed_host: 'sugarpush.dance',
          views: 99,
          clicks: 4,
          last_mode: 'webcomponent',
          last_seen_at: '2026-12-22T13:00:00.000Z',
          event_title: 'D-TownSwing',
        },
      ],
      '2026-12-22',
    );

    expect(summary.views7d).toBe(10);
    expect(summary.views30d).toBe(15);
    expect(summary.viewsTotal).toBe(15);
    expect(summary.clicks30d).toBe(3);
    expect(summary.externalHosts).toBe(1);
    expect(summary.externalEvents).toBe(1);
    expect(summary.internalViews30d).toBe(99);
    expect(summary.entries[0].embedHost).toBe('dtownswing.de');
    expect(summary.entries[0].eventTitle).toBe('D-TownSwing');
    expect(summary.entries[0].lastMode).toBe('webcomponent');
    expect(summary.entries[1].isInternal).toBe(true);
  });
});
