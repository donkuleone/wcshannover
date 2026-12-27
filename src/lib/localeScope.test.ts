import { describe, expect, it } from 'vitest';
import { BRAND_CONFIGS } from '../brands/index.ts';
import {
  isFrenchSpeakingLocalEvent,
  isPolishSpeakingLocalEvent,
  shouldBuildExtraLocaleEventPage,
  shouldTranslateEventToTargetLang,
} from './localeScope.ts';
import { getEventDetailPath } from './seo.ts';

describe('localeScope (FR & PL rollout)', () => {
  it('detects FR, Romandie (CH) and Wallonie/Brussels (BE) accurately', () => {
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'FR', regionLabel: 'Paris' })).toBe(true);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'CH', regionLabel: 'Genève' })).toBe(true);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'CH', regionLabel: 'Lausanne (CH)' })).toBe(true);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'CH', regionLabel: 'Neuchâtel' })).toBe(true);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'CH', regionLabel: 'Zürich' })).toBe(false);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'CH', regionLabel: 'Basel' })).toBe(false);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'CH', regionLabel: 'Bern' })).toBe(false);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'BE', regionLabel: 'Bruxelles' })).toBe(true);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'BE', regionLabel: 'Liège (BE)' })).toBe(true);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'BE', regionLabel: 'Antwerpen' })).toBe(false);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'BE', regionLabel: 'Gent' })).toBe(false);
    expect(isFrenchSpeakingLocalEvent({ countryCode: 'ES', sourceLang: 'fr' })).toBe(true);
  });

  it('detects PL accurately', () => {
    expect(isPolishSpeakingLocalEvent({ countryCode: 'PL', regionLabel: 'Kraków' })).toBe(true);
    expect(isPolishSpeakingLocalEvent({ countryCode: 'DE', sourceLang: 'pl' })).toBe(true);
    expect(isPolishSpeakingLocalEvent({ countryCode: 'CZ', regionLabel: 'Brno' })).toBe(false);
  });

  it('applies Global x All Languages, Local x 2 in shouldTranslateEventToTargetLang', () => {
    const wsdcParis = { wsdc: true, pro: false, countryCode: 'FR', regionLabel: 'Paris', sourceLang: 'de' };
    const proBerlin = { wsdc: false, pro: true, countryCode: 'DE', regionLabel: 'Berlin', sourceLang: 'de' };
    const frSocial = { wsdc: false, pro: false, countryCode: 'FR', regionLabel: 'Lyon', sourceLang: 'de' };
    const plSocial = { wsdc: false, pro: false, countryCode: 'PL', regionLabel: 'Warsaw', sourceLang: 'de' };
    const deSocial = { wsdc: false, pro: false, countryCode: 'DE', regionLabel: 'Hannover', sourceLang: 'de' };

    // WSDC & Pro -> all target languages
    for (const ev of [wsdcParis, proBerlin]) {
      expect(shouldTranslateEventToTargetLang(ev, 'en')).toBe(true);
      expect(shouldTranslateEventToTargetLang(ev, 'fr')).toBe(true);
      expect(shouldTranslateEventToTargetLang(ev, 'pl')).toBe(true);
    }

    // Local FR social -> EN + FR (not PL)
    expect(shouldTranslateEventToTargetLang(frSocial, 'en')).toBe(true);
    expect(shouldTranslateEventToTargetLang(frSocial, 'fr')).toBe(true);
    expect(shouldTranslateEventToTargetLang(frSocial, 'pl')).toBe(false);

    // Local PL social -> EN + PL (not FR)
    expect(shouldTranslateEventToTargetLang(plSocial, 'en')).toBe(true);
    expect(shouldTranslateEventToTargetLang(plSocial, 'pl')).toBe(true);
    expect(shouldTranslateEventToTargetLang(plSocial, 'fr')).toBe(false);

    // Local DE social -> EN only (not FR or PL)
    expect(shouldTranslateEventToTargetLang(deSocial, 'en')).toBe(true);
    expect(shouldTranslateEventToTargetLang(deSocial, 'fr')).toBe(false);
    expect(shouldTranslateEventToTargetLang(deSocial, 'pl')).toBe(false);

    // Never re-translate into own sourceLang
    expect(shouldTranslateEventToTargetLang({ countryCode: 'FR', sourceLang: 'fr' }, 'fr')).toBe(false);
    expect(shouldTranslateEventToTargetLang({ countryCode: 'PL', sourceLang: 'pl' }, 'pl')).toBe(false);
    expect(shouldTranslateEventToTargetLang({ countryCode: 'FR', sourceLang: 'fr' }, 'en')).toBe(true);
  });

  it('builds and routes native FR/PL courses, WSDC, and Pro events to matching language paths', () => {
    const sp = BRAND_CONFIGS.sugarpush;
    const plCourse = {
      id: 'pl-kurs-warszawa-open',
      wsdc: false,
      pro: false,
      kategorie: 'kurs' as const,
      datum: '2027-01-04',
      titel: 'WCS Open Warszawa',
      region: 'polen',
      regionLabel: 'Warszawa',
      countryCode: 'PL',
      sourceLang: 'pl' as const,
    };
    const frCourse = {
      id: 'fr-kurs-paris-open',
      wsdc: false,
      pro: false,
      kategorie: 'kurs' as const,
      datum: '2027-01-05',
      titel: 'WCS Open Paris',
      region: 'frankreich',
      regionLabel: 'Paris',
      countryCode: 'FR',
      sourceLang: 'fr' as const,
    };
    const wsdcEv = {
      id: 'wsdc-budafest-2027',
      wsdc: true,
      pro: false,
      kategorie: 'festival' as const,
      datum: '2027-01-05',
      titel: 'Budafest Open',
      region: 'europa',
      regionLabel: 'Budapest',
      countryCode: 'HU',
      sourceLang: 'en' as const,
    };
    const proEv = {
      id: 'pro-berlin-2027',
      wsdc: false,
      pro: true,
      kategorie: 'workshop' as const,
      datum: '2027-02-10',
      titel: 'Pro Intensive Berlin',
      region: 'berlin',
      regionLabel: 'Berlin',
      countryCode: 'DE',
      sourceLang: 'de' as const,
    };

    // Native PL/FR courses must get localized detail pages even without AI re-translation
    expect(shouldBuildExtraLocaleEventPage(plCourse, 'pl')).toBe(true);
    expect(shouldBuildExtraLocaleEventPage(plCourse, 'fr')).toBe(false);
    expect(shouldBuildExtraLocaleEventPage(frCourse, 'fr')).toBe(true);
    expect(shouldBuildExtraLocaleEventPage(frCourse, 'pl')).toBe(false);

    // Event detail path stays in the active language context on Sugar Push
    expect(getEventDetailPath(plCourse, 'pl', sp)).toMatch(/^\/pl\/events\/.+\/$/);
    expect(getEventDetailPath(plCourse, 'fr', sp)).toMatch(/^\/events\/.+\/$/);
    expect(getEventDetailPath(frCourse, 'fr', sp)).toMatch(/^\/fr\/events\/.+\/$/);
    expect(getEventDetailPath(frCourse, 'pl', sp)).toMatch(/^\/events\/.+\/$/);
    expect(getEventDetailPath(wsdcEv, 'pl', sp)).toMatch(/^\/pl\/events\/.+\/$/);
    expect(getEventDetailPath(wsdcEv, 'fr', sp)).toMatch(/^\/fr\/events\/.+\/$/);
    expect(getEventDetailPath(proEv, 'pl', sp)).toMatch(/^\/pl\/events\/.+\/$/);
    expect(getEventDetailPath(proEv, 'fr', sp)).toMatch(/^\/fr\/events\/.+\/$/);
  });
});
