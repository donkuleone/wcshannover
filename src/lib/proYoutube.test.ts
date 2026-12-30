import { describe, expect, it } from 'vitest';
import {
  auditExistingVideoHighlight,
  buildProYouTubeSearchQueries,
  decodeYouTubeHtmlEntities,
  evaluateYouTubeCandidate,
  extractEventSignature,
  extractEventYearFromTitle,
  formatDurationLabel,
  hasWcsContextSignal,
  isProEligibleForVideos,
  isTrustedWcsChannel,
  matchProNameInVideo,
  parseIsoDurationToSeconds,
  parseYouTubeVideoItem,
  selectBestVideoHighlights,
  type YouTubeVideoRaw,
} from './proYoutube.ts';

const NOW = new Date('2026-12-30T10:00:00Z');

function makeRaw(overrides: Partial<YouTubeVideoRaw> & { id: string }): YouTubeVideoRaw {
  return {
    id: overrides.id,
    snippet: {
      title: 'Sean & Alyssa McKeever - ProShow - Budafest 2026',
      description: 'West Coast Swing ProShow at Budafest 2026',
      channelId: 'ch1',
      channelTitle: 'Budafest Official',
      publishedAt: '2026-01-15T12:00:00Z',
      tags: ['WCS', 'West Coast Swing'],
      ...(overrides.snippet || {}),
    },
    contentDetails: {
      duration: 'PT3M24S',
      definition: 'hd',
      ...(overrides.contentDetails || {}),
    },
    statistics: {
      viewCount: '15000',
      likeCount: '620',
      ...(overrides.statistics || {}),
    },
    status: {
      uploadStatus: 'processed',
      privacyStatus: 'public',
      embeddable: true,
      ...(overrides.status || {}),
    },
  };
}

describe('proYoutube', () => {
  it('decodes HTML entities and formats ISO-8601 durations cleanly', () => {
    expect(decodeYouTubeHtmlEntities('Jack &amp; Jill &#39;Finals&#39; &quot;2026&quot;')).toBe(
      'Jack & Jill \'Finals\' "2026"',
    );
    expect(parseIsoDurationToSeconds('PT3M24S')).toBe(204);
    expect(parseIsoDurationToSeconds('PT1H02M05S')).toBe(3725);
    expect(parseIsoDurationToSeconds('PT45S')).toBe(45);
    expect(parseIsoDurationToSeconds('PT4M')).toBe(240);
    expect(parseIsoDurationToSeconds('PT0S')).toBeNull();
    expect(parseIsoDurationToSeconds('invalid')).toBeNull();
    expect(formatDurationLabel(204)).toBe('3:24');
    expect(formatDurationLabel(605)).toBe('10:05');
    expect(formatDurationLabel(3725)).toBe('1:02:05');
  });

  it('extracts event year from title to avoid marking reuploads as recent', () => {
    expect(extractEventYearFromTitle('Kyle & Sarah - US Open 2017 Classic Routine', 2026)).toBe('2017');
    expect(extractEventYearFromTitle('ProShow - Budafest 2026', 2026)).toBe('2026');
    expect(extractEventYearFromTitle('Showcase without year', 2026)).toBeNull();

    const parsed = parseYouTubeVideoItem(
      makeRaw({
        id: 'reupload123',
        snippet: {
          title: 'Sean & Alyssa McKeever - Classic Routine - US Open 2017',
          publishedAt: '2026-10-01T12:00:00Z',
        },
      }),
      NOW,
    );
    expect(parsed?.year).toBe('2017');
    expect((parsed?.effectiveAgeMonths || 0) > 100).toBe(true);
  });

  it('checks YT-E1 eligibility strictly (requires full name + staff or >= Advanced)', () => {
    expect(isProEligibleForVideos('Franzi', { wsdcCount: 2, proEventCount: 1 }, undefined)).toBe(false);
    expect(isProEligibleForVideos('Max Mustermann', { wsdcCount: 0, proEventCount: 0 }, undefined)).toBe(false);
    expect(isProEligibleForVideos('Max Mustermann', { wsdcCount: 1, proEventCount: 0 }, undefined)).toBe(true);
    expect(
      isProEligibleForVideos('Max Mustermann', { wsdcCount: 0, proEventCount: 0 }, { wsdcDivision: 'Advanced' }),
    ).toBe(true);
    expect(
      isProEligibleForVideos(
        'Max Mustermann',
        { wsdcCount: 0, proEventCount: 0 },
        {
          wsdcSummary: {
            wsdcId: 1,
            registryName: 'Max Mustermann',
            primaryRole: 'leader',
            primary: {
              role: 'leader',
              required: 'INT',
              allowed: 'INT',
              highestDivision: 'INT',
              highestDivisionName: 'Intermediate',
              highestPoints: 20,
              totalPoints: 20,
              totalComps: 5,
              divisions: [],
            },
            recentYear: '2026',
            syncedAt: '2026-12-30T00:00:00Z',
          },
        },
      ),
    ).toBe(false);
  });

  it('matches full names, birth-name aliases, umlaut digraphs, and shared-last-name pairs', () => {
    expect(matchProNameInVideo(['Sean McKeever'], 'Sean & Alyssa McKeever - ProShow', '')).toEqual({
      matched: true,
      inTitle: true,
      matchedAlias: 'Sean McKeever',
    });
    expect(matchProNameInVideo(['Alyssa McKeever'], 'Sean & Alyssa McKeever - ProShow', '')).toEqual({
      matched: true,
      inTitle: true,
      matchedAlias: 'Alyssa McKeever',
    });
    expect(
      matchProNameInVideo(
        ['Alyssa McKeever', 'Alyssa Glanville'],
        'Alyssa Glanville & Torri - Strictly 2019',
        '',
      ).matched,
    ).toBe(true);
    expect(
      matchProNameInVideo(['Florian Gräbe'], 'Florian Graebe & Partner - Bavarian Open 2026', '').matched,
    ).toBe(true);
    expect(matchProNameInVideo(['Alyssa McKeever'], 'Alyssa dancing at a party', '').matched).toBe(false);
  });

  it('rejects non-embeddable, private, shorts, long compilations, podcasts, and non-WCS videos', () => {
    const aliases = ['Alyssa McKeever', 'Alyssa Glanville'];
    const cases: Array<[YouTubeVideoRaw, string]> = [
      [makeRaw({ id: 'priv1234567', status: { privacyStatus: 'unlisted', embeddable: true } }), 'not_public'],
      [makeRaw({ id: 'noemb123456', status: { privacyStatus: 'public', embeddable: false } }), 'not_embeddable'],
      [makeRaw({ id: 'short123456', contentDetails: { duration: 'PT42S', definition: 'hd' } }), 'too_short'],
      [makeRaw({ id: 'long1234567', contentDetails: { duration: 'PT14M00S', definition: 'hd' } }), 'too_long'],
      [
        makeRaw({
          id: 'pod12345678',
          snippet: { title: 'Alyssa McKeever Interview & Podcast - Budafest 2026', description: 'WCS' },
        }),
        'negative_title_format',
      ],
      [
        makeRaw({
          id: 'nonwcs12345',
          snippet: {
            title: 'Alyssa McKeever Cooking Pasta',
            description: 'Recipe video',
            channelTitle: 'Kitchen TV',
            tags: ['cooking'],
          },
        }),
        'missing_wcs_context',
      ],
    ];

    for (const [raw, reason] of cases) {
      const parsed = parseYouTubeVideoItem(raw, NOW)!;
      const evalRes = evaluateYouTubeCandidate(parsed, aliases);
      expect(evalRes.eligible).toBe(false);
      expect(evalRes.rejectReasons).toContain(reason);
    }
  });

  it('handles hidden likeCount cleanly without zero penalty', () => {
    const parsed = parseYouTubeVideoItem(
      makeRaw({
        id: 'nolikes1234',
        statistics: { viewCount: '50000', likeCount: undefined },
      }),
      NOW,
    )!;
    expect(parsed.likeCount).toBeNull();
    const evalRes = evaluateYouTubeCandidate(parsed, ['Alyssa McKeever']);
    expect(evalRes.eligible).toBe(true);
    expect(evalRes.recentScore).toBeGreaterThan(4);
    expect(evalRes.classicScore).toBeGreaterThan(4);
  });

  it('selects diverse recent + classic slots, skips duplicate event angles, and favors choreo/improv contrast', () => {
    const aliases = ['Alyssa McKeever', 'Alyssa Glanville'];
    const candidates = [
      // Recent ProShow (choreo)
      makeRaw({
        id: 'recentShow1',
        snippet: {
          title: 'Sean & Alyssa McKeever - ProShow - Budafest 2026',
          publishedAt: '2026-02-01T12:00:00Z',
          channelTitle: 'Budafest Official',
        },
        statistics: { viewCount: '22000', likeCount: '980' },
      }),
      // Duplicate camera angle of the exact same Budafest 2026 show
      makeRaw({
        id: 'recentShow2',
        snippet: {
          title: 'Alyssa McKeever & Sean McKeever Pro Show Budafest 2026 Front Row',
          publishedAt: '2026-02-05T12:00:00Z',
          channelTitle: 'Random Fan Cam',
        },
        statistics: { viewCount: '18000', likeCount: '700' },
      }),
      // Classic J&J (improv) from 2022
      makeRaw({
        id: 'classicJJ12',
        snippet: {
          title: 'Alyssa Glanville & Torri - Champion Jack & Jill Finals - French Open 2022',
          publishedAt: '2022-07-10T12:00:00Z',
          channelTitle: 'French Open WCS',
        },
        statistics: { viewCount: '85000', likeCount: '3100' },
      }),
      // Classic Routine (choreo) slightly lower views than J&J
      makeRaw({
        id: 'classicCh12',
        snippet: {
          title: 'Sean & Alyssa McKeever - Classic Routine - US Open 2022',
          publishedAt: '2022-11-28T12:00:00Z',
          channelTitle: 'US Open Swing Dance Championships',
        },
        statistics: { viewCount: '70000', likeCount: '2500' },
      }),
    ].map((r) => evaluateYouTubeCandidate(parseYouTubeVideoItem(r, NOW)!, aliases));

    const selection = selectBestVideoHighlights(candidates);
    expect(selection.recent?.video.videoId).toBe('recentShow1');
    expect(selection.classic?.video.videoId).toBe('classicJJ12');
    expect(selection.highlights).toHaveLength(2);
    expect(selection.highlights[0]).toMatchObject({ kind: 'recent', year: '2026', duration: '3:24' });
    expect(selection.highlights[1]).toMatchObject({ kind: 'classic', year: '2022', duration: '3:24' });
    expect(selection.needsSecondSearch).toBe('none');
  });

  it('triggers adaptive second search when a slot is missing or weak', () => {
    const aliases = ['Florian Gräbe'];
    const onlyRecentWeak = [
      evaluateYouTubeCandidate(
        parseYouTubeVideoItem(
          makeRaw({
            id: 'florianRec1',
            snippet: {
              title: 'Florian Gräbe & Partner - WCS Workshop Recap - Bavarian Open 2026',
              publishedAt: '2026-03-01T12:00:00Z',
            },
            statistics: { viewCount: '200', likeCount: '8' },
          }),
          NOW,
        )!,
        aliases,
      ),
    ];
    const sel = selectBestVideoHighlights(onlyRecentWeak);
    expect(sel.needsSecondSearch).toBe('both');
  });

  it('audits existing highlights and builds search queries with alias fallback', () => {
    const deleted = auditExistingVideoHighlight(
      'alyssa-mckeever',
      'Alyssa McKeever',
      0,
      { title: 'Old link', url: 'https://www.youtube.com/watch?v=dead1234567', year: '2025', kind: 'recent' },
      undefined,
      ['Alyssa McKeever'],
      NOW,
    );
    expect(deleted.status).toBe('not_found');

    const recentClassic = auditExistingVideoHighlight(
      'alyssa-mckeever',
      'Alyssa McKeever',
      1,
      { title: 'Champion J&J 2026', url: 'https://www.youtube.com/watch?v=live1234567', year: '2026', kind: 'classic' },
      makeRaw({
        id: 'live1234567',
        snippet: { title: 'Alyssa McKeever - Champion Jack & Jill - Budafest 2026', publishedAt: '2026-02-01T00:00:00Z' },
      }),
      ['Alyssa McKeever'],
      NOW,
    );
    expect(recentClassic.status).toBe('ok');
    expect(recentClassic.issues).toContain('classic_is_recent_year');

    expect(hasWcsContextSignal('Strictly Finals 2026', '', 'Dance Channel')).toBe(true);
    expect(isTrustedWcsChannel('French Open WCS')).toBe(true);
    expect(extractEventSignature('Sean & Alyssa - ProShow - Budafest 2026', '2026')).toBe('budafest:2026');

    expect(buildProYouTubeSearchQueries('Alyssa McKeever', ['Alyssa McKeever', 'Alyssa Glanville'])).toEqual({
      primary: '"Alyssa McKeever" West Coast Swing',
      recent: 'Alyssa McKeever WCS',
      classic: '"Alyssa McKeever" West Coast Swing',
      aliasFallback: '"Alyssa Glanville" West Coast Swing',
    });
  });
});
