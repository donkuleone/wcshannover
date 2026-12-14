import { describe, expect, it } from 'vitest';
import { getInitialTheme, readStoredTheme } from './theme';
import { STORAGE_KEYS } from './config';

function makeStorage(values: Record<string, string> = {}) {
  return {
    getItem(key: string) {
      return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : null;
    },
  };
}

describe('theme helpers', () => {
  it('reads valid stored theme values from wcs-theme key', () => {
    expect(readStoredTheme(makeStorage({ [STORAGE_KEYS.theme]: 'dark' }))).toBe('dark');
    expect(readStoredTheme(makeStorage({ [STORAGE_KEYS.theme]: 'light' }))).toBe('light');
    expect(readStoredTheme(makeStorage({ [STORAGE_KEYS.theme]: 'invalid' }))).toBeNull();
    expect(readStoredTheme(makeStorage({}))).toBeNull();
  });

  it('prefers stored theme over system preference', () => {
    expect(getInitialTheme(makeStorage({ 'wcs-theme': 'light' }), true)).toBe('light');
    expect(getInitialTheme(makeStorage({ 'wcs-theme': 'dark' }), false)).toBe('dark');
  });

  it('falls back to system preference when no value is stored', () => {
    expect(getInitialTheme(makeStorage(), true)).toBe('dark');
    expect(getInitialTheme(makeStorage(), false)).toBe('light');
  });
});
