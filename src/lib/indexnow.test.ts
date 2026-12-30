import { describe, expect, it } from 'vitest';
import {
  INDEXNOW_DEFAULT_MAX_URLS_PER_RUN,
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  buildIndexNowPayload,
  chunkUrls,
  computeSitemapUrlDiff,
  extractSitemapUrls,
  isIndexNowSuccessStatus,
  planIndexNowSubmission,
} from './indexnow';
import {
  INDEXNOW_DEFAULT_MAX_URLS_PER_RUN as SCRIPT_DEFAULT_MAX_URLS,
  parseMaxUrlsFlag,
  planIndexNowSubmission as scriptPlanIndexNowSubmission,
  // @ts-expect-error ESM script without .d.ts declaration
} from '../../scripts/submit-indexnow.mjs';

describe('IndexNow submission helpers', () => {
  it('defines a valid IndexNow key and verification URL', () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-zA-Z0-9-]{8,128}$/);
    expect(INDEXNOW_KEY_LOCATION).toBe(`https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`);
    expect(INDEXNOW_DEFAULT_MAX_URLS_PER_RUN).toBe(250);
    expect(SCRIPT_DEFAULT_MAX_URLS).toBe(INDEXNOW_DEFAULT_MAX_URLS_PER_RUN);
  });

  it('extracts unique canonical HTTPS URLs for the expected host from sitemap XML', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
        <url><loc>https://www.wcs-hannover.de/</loc></url>
        <url><loc>https://www.wcs-hannover.de/events/</loc></url>
        <url><loc>https://www.wcs-hannover.de/</loc></url>
        <url><loc>http://www.wcs-hannover.de/insecure/</loc></url>
        <url><loc>https://other-domain.example/foo/</loc></url>
        <url><loc>https://www.wcs-hannover.de/events/test/?a=1&amp;b=2</loc></url>
      </urlset>`;

    expect(extractSitemapUrls(xml)).toEqual([
      'https://www.wcs-hannover.de/',
      'https://www.wcs-hannover.de/events/',
      'https://www.wcs-hannover.de/events/test/?a=1&b=2',
    ]);
  });

  it('chunks URLs into IndexNow-compatible batches', () => {
    const urls = ['u1', 'u2', 'u3', 'u4', 'u5'];
    expect(chunkUrls(urls, 2)).toEqual([['u1', 'u2'], ['u3', 'u4'], ['u5']]);
  });

  it('builds a valid IndexNow payload', () => {
    const payload = buildIndexNowPayload(['https://www.wcs-hannover.de/']);
    expect(payload).toEqual({
      host: INDEXNOW_HOST,
      key: INDEXNOW_KEY,
      keyLocation: INDEXNOW_KEY_LOCATION,
      urlList: ['https://www.wcs-hannover.de/'],
    });
  });

  it('treats HTTP 200 and 202 as IndexNow success responses', () => {
    expect(isIndexNowSuccessStatus(200)).toBe(true);
    expect(isIndexNowSuccessStatus(202)).toBe(true);
    expect(isIndexNowSuccessStatus(400)).toBe(false);
    expect(isIndexNowSuccessStatus(403)).toBe(false);
    expect(isIndexNowSuccessStatus(422)).toBe(false);
    expect(isIndexNowSuccessStatus(429)).toBe(false);
  });

  it('computes added and removed URLs for diff-based IndexNow submissions', () => {
    const prev = [
      'https://sugarpush.dance/',
      'https://sugarpush.dance/events/old-event/',
      'https://sugarpush.dance/events/same-event/',
    ];
    const curr = [
      'https://sugarpush.dance/',
      'https://sugarpush.dance/events/same-event/',
      'https://sugarpush.dance/events/new-event/',
    ];

    expect(computeSitemapUrlDiff(prev, curr)).toEqual({
      added: ['https://sugarpush.dance/events/new-event/'],
      removed: ['https://sugarpush.dance/events/old-event/'],
      changed: [
        'https://sugarpush.dance/events/new-event/',
        'https://sugarpush.dance/events/old-event/',
      ],
      unchangedCount: 2,
    });
  });

  it('returns empty changed list when sitemap URLs are identical', () => {
    const urls = ['https://sugarpush.dance/', 'https://sugarpush.dance/wsdc/'];
    expect(computeSitemapUrlDiff(urls, urls)).toEqual({
      added: [],
      removed: [],
      changed: [],
      unchangedCount: 2,
    });
  });

  it('submits all URLs on cold-start init when within safety cap', () => {
    const urls = ['https://sugarpush.dance/', 'https://sugarpush.dance/wsdc/'];
    const plan = planIndexNowSubmission({
      allUrls: urls,
      previousUrls: null,
      useState: true,
      maxUrlsPerRun: 5,
    });

    expect(plan).toEqual({
      mode: 'init',
      urlsToSubmit: urls,
      nextStateUrls: urls,
      shouldSaveState: true,
      deferredCount: 0,
      addedCount: 2,
      removedCount: 0,
      unchangedCount: 0,
    });
  });

  it('seeds state without API burst on cache miss when URL count exceeds safety cap', () => {
    const urls = [
      'https://sugarpush.dance/',
      'https://sugarpush.dance/a/',
      'https://sugarpush.dance/b/',
      'https://sugarpush.dance/c/',
    ];
    const input = {
      allUrls: urls,
      previousUrls: null,
      useState: true,
      maxUrlsPerRun: 2,
    };

    const plan = planIndexNowSubmission(input);
    expect(plan).toEqual({
      mode: 'init-seed-only',
      urlsToSubmit: [],
      nextStateUrls: urls,
      shouldSaveState: true,
      deferredCount: 4,
      addedCount: 4,
      removedCount: 0,
      unchangedCount: 0,
    });
    expect(scriptPlanIndexNowSubmission(input)).toEqual(plan);
  });

  it('submits full diff within safety cap and returns noop when unchanged', () => {
    const prev = ['https://sugarpush.dance/', 'https://sugarpush.dance/old/'];
    const curr = ['https://sugarpush.dance/', 'https://sugarpush.dance/new/'];

    const diffPlan = planIndexNowSubmission({
      allUrls: curr,
      previousUrls: prev,
      useState: true,
      maxUrlsPerRun: 5,
    });
    expect(diffPlan).toEqual({
      mode: 'diff',
      urlsToSubmit: ['https://sugarpush.dance/new/', 'https://sugarpush.dance/old/'],
      nextStateUrls: curr,
      shouldSaveState: true,
      deferredCount: 0,
      addedCount: 1,
      removedCount: 1,
      unchangedCount: 1,
    });

    const noopPlan = planIndexNowSubmission({
      allUrls: curr,
      previousUrls: curr,
      useState: true,
      maxUrlsPerRun: 5,
    });
    expect(noopPlan).toEqual({
      mode: 'noop',
      urlsToSubmit: [],
      nextStateUrls: curr,
      shouldSaveState: false,
      deferredCount: 0,
      addedCount: 0,
      removedCount: 0,
      unchangedCount: 2,
    });
  });

  it('caps large diffs, prioritizes additions, and advances state incrementally without loss', () => {
    const prev = [
      'https://sugarpush.dance/keep/',
      'https://sugarpush.dance/old-b/',
      'https://sugarpush.dance/old-a/',
    ];
    const curr = [
      'https://sugarpush.dance/keep/',
      'https://sugarpush.dance/new-b/',
      'https://sugarpush.dance/new-a/',
      'https://sugarpush.dance/new-c/',
    ];
    const input = {
      allUrls: curr,
      previousUrls: prev,
      useState: true,
      maxUrlsPerRun: 2,
    };

    const plan1 = planIndexNowSubmission(input);
    expect(plan1.mode).toBe('diff-capped');
    expect(plan1.urlsToSubmit).toEqual([
      'https://sugarpush.dance/new-a/',
      'https://sugarpush.dance/new-b/',
    ]);
    expect(plan1.deferredCount).toBe(3);
    expect(plan1.shouldSaveState).toBe(true);
    expect(scriptPlanIndexNowSubmission(input)).toEqual(plan1);

    const plan2 = planIndexNowSubmission({
      allUrls: curr,
      previousUrls: plan1.nextStateUrls,
      useState: true,
      maxUrlsPerRun: 2,
    });
    expect(plan2.mode).toBe('diff-capped');
    expect(plan2.urlsToSubmit).toEqual([
      'https://sugarpush.dance/new-c/',
      'https://sugarpush.dance/old-a/',
    ]);
    expect(plan2.deferredCount).toBe(1);

    const plan3 = planIndexNowSubmission({
      allUrls: curr,
      previousUrls: plan2.nextStateUrls,
      useState: true,
      maxUrlsPerRun: 2,
    });
    expect(plan3.mode).toBe('diff');
    expect(plan3.urlsToSubmit).toEqual(['https://sugarpush.dance/old-b/']);
    expect(plan3.deferredCount).toBe(0);
    expect(new Set(plan3.nextStateUrls)).toEqual(new Set(curr));
  });

  it('bypasses safety cap with forceFull and caps stateless runs without forceFull', () => {
    const urls = [
      'https://sugarpush.dance/1/',
      'https://sugarpush.dance/2/',
      'https://sugarpush.dance/3/',
    ];

    const fullPlan = planIndexNowSubmission({
      allUrls: urls,
      previousUrls: null,
      useState: true,
      forceFull: true,
      maxUrlsPerRun: 1,
    });
    expect(fullPlan.mode).toBe('full');
    expect(fullPlan.urlsToSubmit).toEqual(urls);
    expect(fullPlan.shouldSaveState).toBe(true);

    const cappedPlan = planIndexNowSubmission({
      allUrls: urls,
      previousUrls: null,
      useState: false,
      maxUrlsPerRun: 2,
    });
    expect(cappedPlan.mode).toBe('full-capped');
    expect(cappedPlan.urlsToSubmit).toEqual([
      'https://sugarpush.dance/1/',
      'https://sugarpush.dance/2/',
    ]);
    expect(cappedPlan.deferredCount).toBe(1);
    expect(cappedPlan.shouldSaveState).toBe(false);
  });

  it('parses and validates --max-urls and INDEXNOW_MAX_URLS', () => {
    expect(parseMaxUrlsFlag([], '')).toBe(INDEXNOW_DEFAULT_MAX_URLS_PER_RUN);
    expect(parseMaxUrlsFlag([], '120')).toBe(120);
    expect(parseMaxUrlsFlag(['--max-urls', '50'], '120')).toBe(50);
    expect(() => parseMaxUrlsFlag(['--max-urls', '0'])).toThrow();
    expect(() => parseMaxUrlsFlag(['--max-urls', 'abc'])).toThrow();
    expect(() => parseMaxUrlsFlag([], '-5')).toThrow();
  });
});
