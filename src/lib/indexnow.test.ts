import { describe, expect, it } from 'vitest';
import {
  INDEXNOW_HOST,
  INDEXNOW_KEY,
  INDEXNOW_KEY_LOCATION,
  buildIndexNowPayload,
  chunkUrls,
  extractSitemapUrls,
  isIndexNowSuccessStatus,
} from './indexnow';

describe('IndexNow submission helpers', () => {
  it('defines a valid IndexNow key and verification URL', () => {
    expect(INDEXNOW_KEY).toMatch(/^[a-zA-Z0-9-]{8,128}$/);
    expect(INDEXNOW_KEY_LOCATION).toBe(`https://${INDEXNOW_HOST}/${INDEXNOW_KEY}.txt`);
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
});
