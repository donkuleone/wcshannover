import { describe, expect, it } from 'vitest';
import {
  buildDynamicFeedSearch,
  buildDynamicFeedUrls,
  describeDynamicFeed,
  parseDynamicFeedFilter,
} from './dynamicFeed.ts';
import type { PlannerFilterState } from './plannerFilter.ts';

const baseState: PlannerFilterState = {
  categories: ['party'],
  homeCity: 'paris',
  regionalScope: '50',
  proScope: 'off',
  wsdcScope: 'eu',
  country: 'FR',
  city: 'all',
  maxRadius: 150,
  club: 'all',
  search: 'swing',
  selectedDate: '2027-05-01',
};

describe('dynamicFeed helpers', () => {
  it('serializes filter state explicitly and omits selectedDate for live subscriptions', () => {
    const qs = buildDynamicFeedSearch(baseState, { locale: 'en' });
    expect(qs).toContain('cats=party');
    expect(qs).toContain('home=paris');
    expect(qs).toContain('reg=50');
    expect(qs).toContain('pro=off');
    expect(qs).toContain('wsdc=eu');
    expect(qs).toContain('country=FR');
    expect(qs).toContain('radius=150');
    expect(qs).toContain('q=swing');
    expect(qs).toContain('lang=en');
    expect(qs).not.toContain('date=');
  });

  it('round-trips serialized params via parseDynamicFeedFilter', () => {
    const qs = buildDynamicFeedSearch(baseState, { locale: 'en' });
    const parsed = parseDynamicFeedFilter(new URLSearchParams(qs), 'sugarpush');
    expect(parsed.categories).toEqual(['party']);
    expect(parsed.homeCity).toBe('paris');
    expect(parsed.regionalScope).toBe('50');
    expect(parsed.proScope).toBe('off');
    expect(parsed.wsdcScope).toBe('eu');
    expect(parsed.country).toBe('FR');
    expect(parsed.maxRadius).toBe(150);
    expect(parsed.search).toBe('swing');
    expect(parsed.selectedDate).toBeNull();
  });

  it('builds https, webcal, and google calendar subscription URLs', () => {
    const urls = buildDynamicFeedUrls('https://sugarpush.dance/', baseState, 'en');
    expect(urls.httpsUrl).toMatch(/^https:\/\/sugarpush\.dance\/api\/feed\.ics\?/);
    expect(urls.webcalUrl).toMatch(/^webcal:\/\/sugarpush\.dance\/api\/feed\.ics\?/);
    expect(urls.googleUrl).toBe(
      `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(urls.webcalUrl)}`,
    );
  });

  it('describes dynamic feeds cleanly in EN and DE', () => {
    const en = describeDynamicFeed(baseState, 'en', 'Sugar Push');
    expect(en.calendarName).toContain('Sugar Push – ');
    expect(en.summaryLabel).toContain('Paris ≤50 km');
    expect(en.summaryLabel).toContain('WSDC Europe');
    expect(en.summaryLabel).toContain('Parties & Socials');

    const de = describeDynamicFeed(
      { ...baseState, wsdcScope: 'all', categories: [] },
      'de',
      'WCS Hannover',
    );
    expect(de.calendarName).toContain('WCS Hannover – ');
    expect(de.summaryLabel).toContain('WSDC weltweit');

    const areaEn = describeDynamicFeed(
      {
        ...baseState,
        homeCity: '',
        regionalScope: 'fr-zone',
        proScope: 'country:FR',
        wsdcScope: 'continent:na',
      },
      'en',
      'Sugar Push',
    );
    expect(areaEn.summaryLabel).toContain('FR Zone (FR·CH·BE)');
    expect(areaEn.summaryLabel).toContain('Pro France (FR)');
    expect(areaEn.summaryLabel).toContain('WSDC North America');
  });
});
