import { describe, expect, it } from 'vitest';
import {
  NETWORK_LINKS,
  NETWORK_SECTIONS,
  groupNetworkLinksBySection,
} from './network';

describe('network links data', () => {
  it('enthält west-coast-swing.net, westcoastswing-hamburg.net, wcsstuttgart.dance und swing-hannover.de mit gültigen HTTPS-URLs', () => {
    const ids = NETWORK_LINKS.map((item) => item.id);
    expect(ids).toContain('west-coast-swing-net');
    expect(ids).toContain('wcs-hamburg');
    expect(ids).toContain('wcs-stuttgart');
    expect(ids).toContain('swing-hannover');

    for (const item of NETWORK_LINKS) {
      expect(item.url).toMatch(/^https:\/\//);
      expect(item.displayHost.length).toBeGreaterThan(3);
      expect(item.description.trim().length).toBeGreaterThanOrEqual(80);
      expect(item.topics.length).toBeGreaterThan(0);
    }
  });

  it('hat eindeutige IDs und verweist ausschließlich auf definierte Rubriken', () => {
    const uniqueIds = new Set(NETWORK_LINKS.map((item) => item.id));
    expect(uniqueIds.size).toBe(NETWORK_LINKS.length);

    const validSections = new Set(NETWORK_SECTIONS.map((s) => s.id));
    for (const item of NETWORK_LINKS) {
      expect(validSections.has(item.section)).toBe(true);
    }
  });

  it('gruppiert Einträge nach Rubrik und blendet leere Rubriken aus', () => {
    const groups = groupNetworkLinksBySection();
    expect(groups.length).toBe(2);
    expect(groups[0].section.id).toBe('wcs-portale');
    expect(groups[0].items.map((i) => i.id)).toEqual([
      'west-coast-swing-net',
      'wcs-hamburg',
      'wcs-stuttgart',
    ]);
    expect(groups[1].section.id).toBe('region-swing');
    expect(groups[1].items.map((i) => i.id)).toEqual(['swing-hannover']);
  });
});
