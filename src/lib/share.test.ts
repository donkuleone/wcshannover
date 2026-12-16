import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildEventPermalink,
  buildEventSharePayload,
  getWsdcRegionForEvent,
  shareEvent,
} from './share.ts';
import type { WcsEvent } from './types.ts';

const regionalEvent: WcsEvent = {
  id: 'ev-123',
  status: 'aktiv',
  datum: '2026-12-19',
  endDatum: '',
  uhrzeit: '20:00 Uhr',
  titel: 'WCS Weihnachtsparty Hannover',
  kategorie: 'party',
  region: 'hannover',
  regionLabel: 'Hannover',
  ort: 'Tanzschule Beispiel, Hannover',
  veranstalter: 'WCS Hannover',
  preis: '10 €',
  quelle: '',
  website: 'https://example.org',
  anmeldung: '',
  beschreibung: '',
  hinzugefuegt_am: '',
  wsdc: false,
  pro: false,
  countryCode: 'DE',
  lat: 52.3759,
  lng: 9.732,
  distanceKm: 0,
  wiederholung: '',
};

const wsdcDeEvent: WcsEvent = {
  ...regionalEvent,
  id: 'wsdc-de-1',
  titel: 'German Open WCS',
  kategorie: 'festival',
  region: 'ludwigsburg',
  regionLabel: 'Ludwigsburg · 460 km',
  wsdc: true,
  countryCode: 'DE',
};

const wsdcAtEvent: WcsEvent = {
  ...wsdcDeEvent,
  id: 'wsdc-at-1',
  titel: 'Vienna Swing',
  region: 'wien',
  regionLabel: 'Wien (AT)',
  countryCode: 'AT',
};

const wsdcEuEvent: WcsEvent = {
  ...wsdcDeEvent,
  id: 'wsdc-eu-1',
  titel: 'French Open WCS',
  region: 'paris',
  regionLabel: 'Paris (FR)',
  countryCode: 'FR',
};

describe('share helpers (Event-Permalink & Hybrid Teilen)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('ermittelt den kleinsten passenden WSDC-Raum aus countryCode', () => {
    expect(getWsdcRegionForEvent({ countryCode: 'DE' })).toBe('de');
    expect(getWsdcRegionForEvent({ countryCode: 'AT' })).toBe('dach');
    expect(getWsdcRegionForEvent({ countryCode: 'CH' })).toBe('dach');
    expect(getWsdcRegionForEvent({ countryCode: 'FR' })).toBe('eu');
  });

  it('erzeugt kanonische /events/<slug>/-Permalinks für regionale Angebote', () => {
    const url = buildEventPermalink(regionalEvent);
    expect(url).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/events\/2026-12-19-wcs-weihnachtsparty-hannover-[a-z0-9]{1,6}\/$/,
    );

    const ongoingCourse: WcsEvent = {
      ...regionalEvent,
      id: 'kurs-1',
      datum: '',
      kategorie: 'kurs',
      titel: 'WCS Einsteigerkurs',
    };
    expect(buildEventPermalink(ongoingCourse)).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/events\/kurs-wcs-einsteigerkurs-hannover-[a-z0-9]{1,6}\/$/,
    );
  });

  it('erzeugt kanonische /events/<slug>/-Permalinks für WSDC-Events und Deep-Link-Fallback ohne Titel', () => {
    expect(buildEventPermalink(wsdcDeEvent)).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/events\/2026-12-19-german-open-wcs-ludwigsburg-[a-z0-9]{1,6}\/$/,
    );
    expect(buildEventPermalink(wsdcAtEvent)).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/events\/2026-12-19-vienna-swing-wien-[a-z0-9]{1,6}\/$/,
    );
    expect(buildEventPermalink(wsdcEuEvent)).toMatch(
      /^https:\/\/www\.wcs-hannover\.de\/events\/2026-12-19-french-open-wcs-paris-[a-z0-9]{1,6}\/$/,
    );
    // Fallback ohne Detailseiten-Slug (leerer Titel) nutzt weiterhin den WSDC-Deep-Link
    expect(buildEventPermalink({ ...wsdcAtEvent, titel: '' })).toBe(
      'https://www.wcs-hannover.de/?wsdc=only&region=dach#event-wsdc-at-1',
    );
    expect(buildEventPermalink({ ...wsdcEuEvent, titel: '' })).toBe(
      'https://www.wcs-hannover.de/?wsdc=only&region=eu#event-wsdc-eu-1',
    );
  });

  it('formatiert Share-Payload mit Titel, Datum, Stadt und Permalink', () => {
    const payload = buildEventSharePayload(regionalEvent);
    expect(payload.title).toBe('WCS Weihnachtsparty Hannover – West Coast Swing Hannover & Region');
    expect(payload.text).toContain('WCS Weihnachtsparty Hannover');
    expect(payload.text).toContain('Hannover');
    expect(payload.url).toBe(buildEventPermalink(regionalEvent));
  });

  it('nutzt auf Desktop direkt die Zwischenablage, selbst wenn navigator.share existiert', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: false }),
      innerWidth: 1280,
    });

    const outcome = await shareEvent(regionalEvent);
    expect(outcome).toBe('clipboard');
    expect(shareMock).not.toHaveBeenCalled();
    expect(writeTextMock).toHaveBeenCalledWith(buildEventPermalink(regionalEvent));
  });

  it('nutzt mobil (pointer: coarse) das native Teilen-Menü', async () => {
    const shareMock = vi.fn().mockResolvedValue(undefined);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
      innerWidth: 375,
    });

    const outcome = await shareEvent(regionalEvent);
    expect(outcome).toBe('share');
    expect(shareMock).toHaveBeenCalledWith(buildEventSharePayload(regionalEvent));
    expect(writeTextMock).not.toHaveBeenCalled();
  });

  it('behandelt Nutzerabbruch im nativen Teilen-Menü ohne Clipboard-Fallback', async () => {
    const abortErr = Object.assign(new Error('Share canceled'), { name: 'AbortError' });
    const shareMock = vi.fn().mockRejectedValue(abortErr);
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
      innerWidth: 375,
    });

    const outcome = await shareEvent(regionalEvent);
    expect(outcome).toBe('aborted');
    expect(writeTextMock).not.toHaveBeenCalled();
  });

  it('fällt bei technischem Share-Fehler sauber auf die Zwischenablage zurück', async () => {
    const shareMock = vi.fn().mockRejectedValue(new Error('NotAllowedError'));
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      share: shareMock,
      clipboard: { writeText: writeTextMock },
    });
    vi.stubGlobal('window', {
      matchMedia: vi.fn().mockReturnValue({ matches: true }),
      innerWidth: 375,
    });

    const outcome = await shareEvent(regionalEvent);
    expect(outcome).toBe('clipboard');
    expect(writeTextMock).toHaveBeenCalledWith(buildEventPermalink(regionalEvent));
  });
});
