import { describe, expect, it } from 'vitest';
import {
  buildBrandEventRedirectLines,
  resolveEventSlugRedirects,
} from './eventSlugRedirects';

describe('eventSlugRedirects helpers', () => {
  it('flattens transitive chains, avoids cycles, prunes expired targets, and protects active sources', () => {
    const active = new Set([
      '2027-06-24-swing-fiction-2027-brno-final1',
      '2027-05-27-usa-grand-national-atlanta-live11',
      '2027-08-26-symphony-swing-2027-bonn-h6d62d',
    ]);

    const resolved = resolveEventSlugRedirects([
      // Chain: old-a -> mid-b -> final1
      { oldSlug: '2027-06-25-swing-fiction-2027-brno-olda11', newSlug: '2027-06-25-swing-fiction-2027-brno-midb22', eventId: 'ev-1' },
      { oldSlug: '2027-06-25-swing-fiction-2027-brno-midb22', newSlug: '2027-06-24-swing-fiction-2027-brno-final1', eventId: 'ev-1' },
      // Cycle: cyc-1 <-> cyc-2 (must be dropped)
      { oldSlug: '2027-01-01-cycle-event-one-aaaaa1', newSlug: '2027-01-01-cycle-event-two-bbbbb2' },
      { oldSlug: '2027-01-01-cycle-event-two-bbbbb2', newSlug: '2027-01-01-cycle-event-one-aaaaa1' },
      // Expired target (must be pruned)
      { oldSlug: '2026-12-19-old-christmas-swing-111111', newSlug: '2026-12-19-expired-christmas-swing-222222' },
      // Active source (must NOT redirect a live page)
      { oldSlug: '2027-08-26-symphony-swing-2027-bonn-h6d62d', newSlug: '2027-05-27-usa-grand-national-atlanta-live11' },
      // Invalid slug (must be dropped)
      { oldSlug: 'bad slug!!', newSlug: '2027-05-27-usa-grand-national-atlanta-live11' },
      // Valid direct redirect
      { oldSlug: '2027-05-27-usa-grand-national-atlanta-us-1uku60', newSlug: '2027-05-27-usa-grand-national-atlanta-live11', eventId: 'ev-2' },
    ], active);

    expect(resolved).toEqual([
      { oldSlug: '2027-05-27-usa-grand-national-atlanta-us-1uku60', newSlug: '2027-05-27-usa-grand-national-atlanta-live11', eventId: 'ev-2' },
      { oldSlug: '2027-06-25-swing-fiction-2027-brno-midb22', newSlug: '2027-06-24-swing-fiction-2027-brno-final1', eventId: 'ev-1' },
      { oldSlug: '2027-06-25-swing-fiction-2027-brno-olda11', newSlug: '2027-06-24-swing-fiction-2027-brno-final1', eventId: 'ev-1' },
    ]);
  });

  it('respects maxEntries cap', () => {
    const active = new Set(['2027-06-24-target-event-city-abc123']);
    const rows = Array.from({ length: 5 }, (_, i) => ({
      oldSlug: `2027-06-24-old-event-${i}-city-xyz12${i}`,
      newSlug: '2027-06-24-target-event-city-abc123',
    }));
    expect(resolveEventSlugRedirects(rows, active, 3)).toHaveLength(3);
  });

  it('generates brand-specific 301 lines only for missing sources with live targets', () => {
    const existingFiles = new Set([
      '/events/2027-06-24-swing-fiction-2027-brno-final1/index.html',
      '/de/events/2027-06-24-swing-fiction-2027-brno-final1/index.html',
      '/fr/events/2027-06-24-swing-fiction-2027-brno-final1/index.html',
      '/en/events/2027-06-24-swing-fiction-2027-brno-final1/index.html',
      // Simulate existing file on /pl/ blocking redirect
      '/pl/events/2027-06-25-swing-fiction-2027-brno-olda11/index.html',
      '/pl/events/2027-06-24-swing-fiction-2027-brno-final1/index.html',
    ]);
    const existingSources = new Set(['/de/events/2027-06-25-swing-fiction-2027-brno-olda11/']);

    const spLines = buildBrandEventRedirectLines(
      [{ oldSlug: '2027-06-25-swing-fiction-2027-brno-olda11', newSlug: '2027-06-24-swing-fiction-2027-brno-final1' }],
      {
        brandId: 'sugarpush',
        existingFileExists: (rel) => existingFiles.has(rel),
        existingRedirectSources: existingSources,
      },
    );
    expect(spLines).toEqual([
      '/events/2027-06-25-swing-fiction-2027-brno-olda11/ /events/2027-06-24-swing-fiction-2027-brno-final1/ 301',
      '/fr/events/2027-06-25-swing-fiction-2027-brno-olda11/ /fr/events/2027-06-24-swing-fiction-2027-brno-final1/ 301',
    ]);

    const hanLines = buildBrandEventRedirectLines(
      [{ oldSlug: '2027-06-25-swing-fiction-2027-brno-olda11', newSlug: '2027-06-24-swing-fiction-2027-brno-final1' }],
      {
        brandId: 'hannover',
        existingFileExists: (rel) => existingFiles.has(rel),
        existingRedirectSources: new Set(),
      },
    );
    expect(hanLines).toEqual([
      '/events/2027-06-25-swing-fiction-2027-brno-olda11/ /events/2027-06-24-swing-fiction-2027-brno-final1/ 301',
      '/en/events/2027-06-25-swing-fiction-2027-brno-olda11/ /en/events/2027-06-24-swing-fiction-2027-brno-final1/ 301',
    ]);
  });
});
