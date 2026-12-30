import { describe, expect, it } from 'vitest';
import {
  auditExistingVideoHighlight,
  buildProYouTubeAliases,
  buildProYouTubeSearchQueries,
  decideVideoHighlightUpdate,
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

  it('applies FT-1..FT-5 fine-tuning and J&J / Paris Swing Classic classification cleanly', () => {
    // FT-1: The Open with dance context matches, Golf "The Open" does not
    expect(hasWcsContextSignal('KP Rutland & Bryn Anderson - The Open 2026 - 1st Place Classic Division', '', 'Dance')).toBe(true);
    expect(hasWcsContextSignal('Rising Star - 1st Place', '', 'Dance')).toBe(true);
    expect(hasWcsContextSignal('Tiger Woods - The Open 2026 Golf Highlights', '', 'Sports TV')).toBe(false);

    // FT-2: curatedName + hyphenated split + extra aliases
    expect(buildProYouTubeAliases('conny-ibrakovic', 'Conny Ibrakovic', 'Conny Leban-Ibrakovic')).toEqual([
      'Conny Ibrakovic',
      'Conny Leban-Ibrakovic',
      'Conny Leban',
    ]);
    expect(buildProYouTubeAliases('kenneth-rutland', 'Kenneth Rutland')).toContain('KP Rutland');
    expect(buildProYouTubeAliases('maina-vila-cobarsi', 'Maïna Vila Cobarsi')).toContain('Maina Villa Cobarsi');

    // FT-4: Prelims / Heat excluded
    const prelimEval = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'prelim12345',
          snippet: { title: 'Abi Vogels - Best Of The Best 2026 | JnJ | Prelims | Heat 1', description: 'WCS' },
          statistics: { viewCount: '117', likeCount: '0' },
        }),
        NOW,
      )!,
      ['Abi Vogels', 'Abigail Vogels'],
    );
    expect(prelimEval.eligible).toBe(false);
    expect(prelimEval.rejectReasons).toContain('negative_title_format');

    // FT-5: Hidden likeCount uses 0.78 weight (not overly inflated vs visible likes)
    const hiddenLikes = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'hid12345678',
          snippet: { title: 'Alyssa McKeever - 1st Place West Coast Swing 2025', publishedAt: '2025-06-01T00:00:00Z' },
          statistics: { viewCount: '153660', likeCount: undefined },
        }),
        NOW,
      )!,
      ['Alyssa McKeever'],
    );
    const visibleLikes = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'vis12345678',
          snippet: { title: 'Alyssa McKeever - 1st Place West Coast Swing 2025', publishedAt: '2025-06-01T00:00:00Z' },
          statistics: { viewCount: '153660', likeCount: '4500' },
        }),
        NOW,
      )!,
      ['Alyssa McKeever'],
    );
    expect(hiddenLikes.recentScore).toBeLessThan(visibleLikes.recentScore);

    // Bonus fix: "J&J" (normalized to "j j") and "Strictly ... Paris Swing Classic" classify as improv
    const jjEval = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'jjwil123456',
          snippet: { title: 'WEST IN LYON 2026 - J&J CHAMPIONS FINAL - Nicole & Thibault RAMIREZ - 1st place' },
        }),
        NOW,
      )!,
      ['Thibault Ramirez'],
    );
    expect(jjEval.formatKind).toBe('improv');

    const parisEval = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'paris123456',
          snippet: { title: 'Zac Skinner & Fernanda Dubiel - 1st place Strictly All-Stars Finals - Paris Swing Classic 2025' },
        }),
        NOW,
      )!,
      ['Fernanda Dubiel'],
    );
    expect(parisEval.formatKind).toBe('improv');
  });

  it('applies YT-E4 fresh rollout vs anti-churn (+25%) update decisions safely', () => {
    const aliases = ['Maxime Zzaoui'];
    const oldRecent = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'oldRec12345',
          snippet: { title: 'Maxime Zzaoui - ProShow - Budafest 2026', publishedAt: '2026-02-01T00:00:00Z' },
          statistics: { viewCount: '2000', likeCount: '80' },
        }),
        NOW,
      )!,
      aliases,
    );
    const slightlyBetterRecent = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'midRec12345',
          snippet: { title: 'Maxime Zzaoui - ProShow - German Open 2026', publishedAt: '2026-04-01T00:00:00Z' },
          statistics: { viewCount: '3500', likeCount: '130' },
        }),
        NOW,
      )!,
      aliases,
    );
    const muchBetterRecent = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'topRec12345',
          snippet: { title: 'Maxime Zzaoui - 1st Place Invitational - TAP 2026', publishedAt: '2026-05-01T00:00:00Z' },
          statistics: { viewCount: '200000', likeCount: '9000' },
        }),
        NOW,
      )!,
      aliases,
    );
    const brokenClassic = evaluateYouTubeCandidate(
      parseYouTubeVideoItem(
        makeRaw({
          id: 'brkCls12345',
          snippet: { title: 'Maxime Zzaoui - Interview - Budafest 2019', publishedAt: '2019-01-01T00:00:00Z' },
          contentDetails: { duration: 'PT17M06S', definition: 'hd' },
        }),
        NOW,
      )!,
      aliases,
    );
    const existingById = new Map([
      ['oldRec12345', oldRecent],
      ['brkCls12345', brokenClassic],
    ]);

    // 1) Erst-Rollout (videosSyncedAt leer) wählt frisch aus
    const rollout = decideVideoHighlightUpdate({
      existingHighlights: [
        { title: oldRecent.video.title, url: oldRecent.video.url, year: '2026', kind: 'recent', duration: '3:24' },
      ],
      existingEvaluationsById: existingById,
      proposedSelection: selectBestVideoHighlights([slightlyBetterRecent]),
      videosSyncedAt: '',
    });
    expect(rollout.changed).toBe(true);
    expect(rollout.reason).toBe('fresh_rollout');
    expect(rollout.highlights[0].url).toBe(slightlyBetterRecent.video.url);

    // 2) Dauerbetrieb (< +25 %): behält gesundes Video
    const kept = decideVideoHighlightUpdate({
      existingHighlights: [
        { title: oldRecent.video.title, url: oldRecent.video.url, year: '2026', kind: 'recent', duration: '3:24' },
      ],
      existingEvaluationsById: existingById,
      proposedSelection: selectBestVideoHighlights([slightlyBetterRecent]),
      videosSyncedAt: '2026-12-01T00:00:00Z',
    });
    expect(kept.changed).toBe(false);
    expect(kept.highlights[0].url).toBe(oldRecent.video.url);

    // 3) Dauerbetrieb (>= +25 %): tauscht auf deutlich stärkeres Video
    const upgraded = decideVideoHighlightUpdate({
      existingHighlights: [
        { title: oldRecent.video.title, url: oldRecent.video.url, year: '2026', kind: 'recent', duration: '3:24' },
      ],
      existingEvaluationsById: existingById,
      proposedSelection: selectBestVideoHighlights([muchBetterRecent]),
      videosSyncedAt: '2026-12-01T00:00:00Z',
    });
    expect(upgraded.changed).toBe(true);
    expect(upgraded.reason).toBe('recent_upgraded_25pct');
    expect(upgraded.highlights[0].url).toBe(muchBetterRecent.video.url);

    // 4) Leere Suche im Erst-Rollout behält gesunde Videos und entfernt nur defekte
    const emptySearch = decideVideoHighlightUpdate({
      existingHighlights: [
        { title: oldRecent.video.title, url: oldRecent.video.url, year: '2026', kind: 'recent', duration: '3:24' },
        { title: brokenClassic.video.title, url: brokenClassic.video.url, year: '2019', kind: 'classic' },
      ],
      existingEvaluationsById: existingById,
      proposedSelection: { recent: null, classic: null, highlights: [], needsSecondSearch: 'both' },
      videosSyncedAt: '',
    });
    expect(emptySearch.changed).toBe(true);
    expect(emptySearch.highlights).toHaveLength(1);
    expect(emptySearch.highlights[0].url).toBe(oldRecent.video.url);
  });
});
