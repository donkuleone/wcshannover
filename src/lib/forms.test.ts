import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildPreviewEventFromFormState,
  buildSubmitModePath,
  FORM_LIMITS,
  MAX_FORM_PAYLOAD_BYTES,
  parseSubmitDeepLink,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
  supportsSubmitPreview,
} from './forms.ts';

describe('Formular-Limits & Sanitization (forms.ts)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('begrenzt alle mehrzeiligen Textfelder auf maximal 500 Zeichen', () => {
    expect(FORM_LIMITS.eventDescription).toBe(500);
    expect(FORM_LIMITS.waNote).toBe(500);
    expect(FORM_LIMITS.contactMessage).toBe(500);
  });

  it('bereinigt einzeilige Eingaben und kürzt strikt auf maxLength', () => {
    expect(sanitizeSingleLine('  Hallo\nWelt\tTest  ', 20)).toBe('Hallo Welt Test');
    expect(sanitizeSingleLine('a'.repeat(200), 80)).toHaveLength(80);
  });

  it('normalisiert Zeilenumbrüche in mehrzeiligen Eingaben und kürzt auf 500 Zeichen', () => {
    expect(sanitizeMultiLine('  Zeile 1\r\nZeile 2\rZeile 3  ', 500)).toBe(
      'Zeile 1\nZeile 2\nZeile 3',
    );
    expect(sanitizeMultiLine('x'.repeat(800), FORM_LIMITS.eventDescription)).toHaveLength(500);
  });

  it('blockiert überlange Payloads in postToWebApp vor dem Netzwerkaufruf', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await expect(
      postToWebApp({
        action: 'contact_message',
        message: 'A'.repeat(MAX_FORM_PAYLOAD_BYTES + 100),
      }),
    ).rejects.toThrow(/zu lang/i);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('parst Deep-Links für Veranstaltung melden inkl. Unteroptionen', () => {
    expect(parseSubmitDeepLink('', '')).toEqual({ open: false, mode: 'choose' });
    expect(parseSubmitDeepLink('?melden', '')).toEqual({ open: true, mode: 'choose' });
    expect(parseSubmitDeepLink('?submit', '')).toEqual({ open: true, mode: 'choose' });
    expect(parseSubmitDeepLink('?melden=link', '')).toEqual({ open: true, mode: 'link' });
    expect(parseSubmitDeepLink('?melden=social', '')).toEqual({ open: true, mode: 'social' });
    expect(parseSubmitDeepLink('?submit=party', '')).toEqual({ open: true, mode: 'social' });
    expect(parseSubmitDeepLink('?melden=kurs', '')).toEqual({ open: true, mode: 'kurs' });
    expect(parseSubmitDeepLink('?submit=class', '')).toEqual({ open: true, mode: 'kurs' });
    expect(parseSubmitDeepLink('?melden=workshop', '')).toEqual({ open: true, mode: 'workshop' });
    expect(parseSubmitDeepLink('?melden=festival', '')).toEqual({ open: true, mode: 'workshop' });
    expect(parseSubmitDeepLink('?melden=detailed', '')).toEqual({ open: true, mode: 'detailed' });
    expect(parseSubmitDeepLink('', '#melden=social')).toEqual({ open: true, mode: 'social' });
    expect(parseSubmitDeepLink('?melden=unknown', '')).toEqual({ open: true, mode: 'choose' });
  });

  it('builds and parses clean submit mode subpaths for DE and EN', () => {
    expect(buildSubmitModePath('/melden/', 'choose', 'de')).toBe('/melden/');
    expect(buildSubmitModePath('/melden/', 'social', 'de')).toBe('/melden/social/');
    expect(buildSubmitModePath('/melden/', 'kurs', 'de')).toBe('/melden/kurs/');
    expect(buildSubmitModePath('/melden/', 'detailed', 'de')).toBe('/melden/detail/');
    expect(buildSubmitModePath('/submit/', 'kurs', 'en')).toBe('/submit/class/');
    expect(buildSubmitModePath('/submit/', 'detailed', 'en')).toBe('/submit/details/');

    expect(parseSubmitDeepLink('', '', '/melden/social/')).toEqual({ open: false, mode: 'social' });
    expect(parseSubmitDeepLink('', '', '/de/melden/kurs/')).toEqual({ open: false, mode: 'kurs' });
    expect(parseSubmitDeepLink('', '', '/submit/class/')).toEqual({ open: false, mode: 'kurs' });
    expect(parseSubmitDeepLink('', '', '/en/submit/workshop/')).toEqual({ open: false, mode: 'workshop' });
    expect(parseSubmitDeepLink('', '', '/melden/detail/')).toEqual({ open: false, mode: 'detailed' });
    expect(parseSubmitDeepLink('', '', '/submit/details/')).toEqual({ open: false, mode: 'detailed' });
    expect(parseSubmitDeepLink('', '', '/melden/')).toEqual({ open: false, mode: 'choose' });
  });

  it('activates preview only for non-link submission modes', () => {
    expect(supportsSubmitPreview('choose')).toBe(false);
    expect(supportsSubmitPreview('link')).toBe(false);
    expect(supportsSubmitPreview('social')).toBe(true);
    expect(supportsSubmitPreview('kurs')).toBe(true);
    expect(supportsSubmitPreview('workshop')).toBe(true);
    expect(supportsSubmitPreview('detailed')).toBe(true);
  });

  it('builds sanitized preview events with placeholders and mode-specific fields', () => {
    const placeholders = {
      title: 'Titel deiner Veranstaltung',
      organizer: 'Veranstalter',
      location: 'Adresse oder Tanzschule',
      schedule: 'z. B. 19:30 – 23:00 Uhr',
    };

    const social = buildPreviewEventFromFormState({
      mode: 'social',
      title: '',
      club: 'Ignoriert',
      level: 'workshop',
      schedule: '',
      recurrence: 'Dienstags',
      customRecurrence: '',
      ongoing: true,
      date: '2026-12-20',
      endDate: '2026-12-22',
      city: 'hannover',
      customCity: '',
      regionLabel: 'Hannover',
      location: '',
      price: '20 €',
      trainers: 'Pro Trainer',
      registrationMode: 'Solo & Paar',
      openParty: true,
      website: 'https://example.org',
      registration: 'https://example.org/reg',
      url: 'https://example.org/src',
      description: 'Kurze Beschreibung',
      placeholders,
    });
    expect(social.titel).toBe(placeholders.title);
    expect(social.kategorie).toBe('party');
    expect(social.endDatum).toBe('');
    expect(social.preis).toBe('');
    expect(social.website).toBe('');
    expect(social.inklParty).toBe('');

    const workshop = buildPreviewEventFromFormState({
      mode: 'workshop',
      title: 'Winter WCS Intensive',
      club: 'Swing Hannover',
      level: 'workshop',
      schedule: '10:00 – 18:00 Uhr',
      recurrence: '',
      customRecurrence: '',
      ongoing: false,
      date: '2027-01-16',
      endDate: '2027-01-17',
      city: 'sonstige',
      customCity: 'Osnabrück',
      regionLabel: 'Hannover',
      location: 'Tanzhaus Musterstr. 1',
      price: '95 €',
      trainers: 'Max Mustermann, Erika Muster',
      registrationMode: 'Ohne Partner möglich',
      openParty: true,
      website: 'https://example.org/ws',
      registration: 'https://example.org/ws/reg',
      url: 'https://example.org/src',
      description: 'Absatz 1\n\nAbsatz 2',
      placeholders,
    });
    expect(workshop.titel).toBe('Winter WCS Intensive');
    expect(workshop.region).toBe('osnabrueck');
    expect(workshop.regionLabel).toBe('Osnabrück');
    expect(workshop.endDatum).toBe('2027-01-17');
    expect(workshop.inklParty).toBe('offen');
    expect(workshop.anmeldungModus).toBe('Ohne Partner möglich');
    expect(workshop.quelle).toBe('');
    expect(workshop.website).toBe('https://example.org/ws');
    expect(workshop.anmeldung).toBe('https://example.org/ws/reg');
  });
});

describe('resolveApiEndpoint', () => {
  it('uses relative paths on *.pages.dev and sugarpush.dance', async () => {
    const { resolveApiEndpoint } = await import('./forms.ts');
    expect(resolveApiEndpoint('/api/submit', 'feat-xyz.sugarpush.pages.dev')).toBe('/api/submit');
    expect(resolveApiEndpoint('/api/submit', 'feat-xyz.wcs-hannover.pages.dev')).toBe('/api/submit');
    expect(resolveApiEndpoint('/api/extract-url', 'sugarpush.dance')).toBe('/api/extract-url');
    expect(resolveApiEndpoint('/api/extract-flyer', 'www.sugarpush.dance')).toBe('/api/extract-flyer');
  });

  it('falls back to https://sugarpush.dance on other hosts', async () => {
    const { resolveApiEndpoint } = await import('./forms.ts');
    expect(resolveApiEndpoint('/api/submit', 'www.wcs-hannover.de')).toBe('https://sugarpush.dance/api/submit');
    expect(resolveApiEndpoint('/api/resolve-maps-link', 'localhost')).toBe(
      'https://sugarpush.dance/api/resolve-maps-link',
    );
  });

  it('honors explicit API base override and normalizes slashes', async () => {
    const { resolveApiEndpoint } = await import('./forms.ts');
    expect(resolveApiEndpoint('api/submit', 'www.wcs-hannover.de', 'https://staging.example/')).toBe(
      'https://staging.example/api/submit',
    );
  });
});
