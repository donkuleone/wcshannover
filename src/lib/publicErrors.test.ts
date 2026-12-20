import { describe, expect, it } from 'vitest';
import { PUBLIC_ERRORS_EN, PUBLIC_ERROR_PATTERNS, localizeError } from './publicErrors.ts';

const sources = import.meta.glob(
  [
    '../../functions/api/{submit,edit-event,verify-submission,extract-flyer,extract-url,resolve-maps-link,_extractHelpers}.ts',
    './{d1Submit,urlExtract,flyerUpload,forms,heroRequest}.ts',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

function collectMessages(): Set<string> {
  const out = new Set<string>();
  const unescape = (s: string) => s.replace(/\\'/g, "'").replace(/\\"/g, '"');
  const sample = (s: string) => s.replace(/\$\{[^}]*\}/g, '1');
  for (const src of Object.values(sources)) {
    const quoted = [
      /(?:error|message)\s*[:=]\s*(?:err instanceof Error \? err\.message : )?'((?:[^'\\]|\\.)*)'/g,
      /new Error\(\s*(?:localizeError\()?'((?:[^'\\]|\\.)*)'/g,
      /localizeError\(\s*'((?:[^'\\]|\\.)*)'/g,
    ];
    for (const re of quoted) for (const m of src.matchAll(re)) out.add(unescape(m[1]));
    for (const m of src.matchAll(/(?:error|message)\s*[:=]\s*(?:err instanceof Error \? err\.message : )?`([^`]*)`/g)) out.add(sample(m[1]));
    for (const m of src.matchAll(/new Error\(\s*`([^`]*)`/g)) out.add(sample(m[1]));
  }
  return out;
}

describe('publicErrors', () => {
  const messages = collectMessages();

  it('finds the messages (guards against a broken extraction)', () => {
    expect(messages.size).toBeGreaterThan(40);
  });

  it('has an English translation for every German public error message', () => {
    const untranslated = [...messages].filter((m) => {
      if (!/[A-Za-zÄÖÜäöüß]{3,}/.test(m)) return false;
      if (m in PUBLIC_ERRORS_EN) return false;
      return !PUBLIC_ERROR_PATTERNS.some(([re]) => re.test(m));
    });
    expect(untranslated).toEqual([]);
  });

  it('keeps German untouched and translates composed messages recursively', () => {
    expect(localizeError('Ungültige Bildabmessungen.', 'de')).toBe('Ungültige Bildabmessungen.');
    expect(localizeError('Ungültige Bildabmessungen.', 'en')).toBe('Invalid image dimensions.');
    expect(localizeError('Flyer-Analyse fehlgeschlagen: Unbekannter Fehler.', 'en')).toBe('Flyer analysis failed: Unknown error.');
    expect(
      localizeError('Bitte eine gültige öffentliche HTTP/HTTPS-URL eingeben. Du kannst den Link trotzdem direkt als Tipp einsenden.', 'en'),
    ).toBe('Please enter a valid public HTTP/HTTPS URL. You can still submit the link directly as a tip.');
    expect(localizeError('Server-Antwort HTTP 502 – bitte erneut versuchen.', 'en')).toBe('Server responded with HTTP 502 – please try again.');
    expect(localizeError('Der Flyer ist nach der Komprimierung noch zu groß (max. 650 KB).', 'en')).toContain('max. 650 KB');
    expect(localizeError('Ein ganz neuer Fehler', 'en')).toBe('Ein ganz neuer Fehler');
  });
});
