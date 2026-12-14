import { STORAGE_KEYS } from './config';

export type ThemeMode = 'light' | 'dark';

export function readStoredTheme(storage?: Pick<Storage, 'getItem'>): ThemeMode | null {
  try {
    const raw = (storage ?? window.localStorage).getItem(STORAGE_KEYS.theme);
    if (raw === 'dark' || raw === 'light') return raw;
  } catch {
    // Private browsing or blocked storage
  }
  return null;
}

export function getInitialTheme(
  storage?: Pick<Storage, 'getItem'>,
  prefersDark?: boolean,
): ThemeMode {
  const stored = readStoredTheme(storage);
  if (stored) return stored;

  if (typeof prefersDark === 'boolean') {
    return prefersDark ? 'dark' : 'light';
  }

  try {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Fallback to light mode
  }
  return 'light';
}

export function applyTheme(mode: ThemeMode, persist = true): void {
  if (typeof document !== 'undefined') {
    document.documentElement.classList.toggle('dark', mode === 'dark');
  }

  if (persist) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, mode);
    } catch {
      // Ignore storage errors
    }
  }
}
