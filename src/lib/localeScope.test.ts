import { describe, expect, it } from 'vitest';
import {
  isFrenchSpeakingLocalEvent,
  isPolishSpeakingLocalEvent,
  shouldTranslateEventToTargetLang,
} from './localeScope.ts';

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
});
