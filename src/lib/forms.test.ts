import { afterEach, describe, expect, it, vi } from 'vitest';
import codeGs from '../../Code.gs?raw';
import {
  buildSubmitModePath,
  FORM_LIMITS,
  MAX_FORM_PAYLOAD_BYTES,
  parseSubmitDeepLink,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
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

  it('hält die Feldlängen-Limits in Code.gs synchron zum Frontend', () => {
    expect(codeGs).toContain(`eventDescription: ${FORM_LIMITS.eventDescription}`);
    expect(codeGs).toContain(`waNote: ${FORM_LIMITS.waNote}`);
    expect(codeGs).toContain(`contactMessage: ${FORM_LIMITS.contactMessage}`);
    expect(codeGs).toContain(`MAX_PUBLIC_POST_CHARS = ${MAX_FORM_PAYLOAD_BYTES}`);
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
});
