import { describe, expect, it } from 'vitest';
import {
  analyzeFields,
  analyzePayloadUrls,
  analyzeUrl,
  extractUrls,
  formatRiskSummary,
} from './urlRisk.ts';

describe('urlRisk', () => {
  it('keeps normal organizer, social and ticket links unflagged', () => {
    for (const url of [
      'https://www.kressler.de/events',
      'https://www.facebook.com/groups/wcshannover',
      'https://www.instagram.com/wcs',
      'https://forms.gle/abc123',
      'https://wcszh.ch/agenda',
      'https://points.worldsdc.com/',
      'tanzschule-wichtrup.de',
    ]) {
      expect(analyzeUrl(url).level, url).toBe('none');
    }
  });

  it('flags classic phishing patterns as suspicious', () => {
    const cases: Array<[string, string]> = [
      ['http://192.168.0.1/login', 'IP-Adresse'],
      ['https://paypal.com@evil.example/pay', 'Zugangsdaten'],
      ['https://xn--pypal-4ve.com/', 'Punycode'],
      ['https://bit.ly/3abcdef', 'Link-Verkürzer'],
      ['https://paypal-secure-login.xyz/verify', 'Imitiert'],
      ['https://sparkasse-online.top/', 'Imitiert'],
      ['javascript:alert(1)', 'Schema'],
      ['https://example.com/?redirect=https://evil.example', 'Weiterleitung'],
      ['https://secure-account-verify.example.click', 'Phishing-Begriffe'],
    ];
    for (const [url, hint] of cases) {
      const risk = analyzeUrl(url);
      expect(risk.level, url).toBe('suspicious');
      expect(risk.reasons.join(' | '), url).toContain(hint);
    }
  });

  it('only notices weak signals without blocking', () => {
    expect(analyzeUrl('http://meine-tanzschule.de').level).toBe('notice');
    expect(analyzeUrl('https://tanzen.xyz').level).toBe('notice');
  });

  it('extracts urls and bare domains from free text', () => {
    expect(extractUrls('Infos: https://a.de/x, www.b.de und bit.ly/abc. Danke!')).toEqual([
      'https://a.de/x',
      'www.b.de',
      'bit.ly/abc',
    ]);
    expect(extractUrls('Preis 10.50 EUR, 20:00 Uhr')).toEqual([]);
  });

  it('analyzes url and text fields and summarizes findings', () => {
    const risk = analyzeFields(
      { website: 'https://ok.de', anmeldung: 'https://bit.ly/x', beschreibung: 'Tickets bei http://paypal-login.top' },
      ['website', 'anmeldung'],
      ['beschreibung'],
    );
    expect(risk.level).toBe('suspicious');
    expect(risk.findings.map((f) => f.field)).toEqual(['anmeldung', 'beschreibung']);
    expect(formatRiskSummary(risk)[0]).toContain('VERDACHT');

    expect(analyzePayloadUrls({ website: 'https://ok.de', beschreibung: 'Schöne Party' }).level).toBe('none');
  });
});
