import { useEffect, useState } from 'preact/hooks';
import {
  detectPreferredBrowserLocale,
  getAlternateLocalePath,
  getCurrentLocale,
  hasAlternateLocaleRoute,
  type Locale,
} from '../lib/i18n';
import { trackUmamiEvent } from '../lib/analytics';

export const LANG_BANNER_DISMISSED_KEY = 'wcs-lang-banner-dismissed';

export function markLanguageBannerDismissed(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(LANG_BANNER_DISMISSED_KEY, '1');
    }
  } catch {
    // Ignore storage errors (private mode / blocked storage)
  }
}

export function LanguageBanner() {
  const [suggested, setSuggested] = useState<Locale | null>(null);
  const [targetHref, setTargetHref] = useState('');

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.localStorage?.getItem(LANG_BANNER_DISMISSED_KEY) === '1') return;
    } catch {
      // Ignore storage access errors
    }

    const pathname = window.location.pathname;
    if (!hasAlternateLocaleRoute(pathname)) return;

    const current = getCurrentLocale();
    const preferred = detectPreferredBrowserLocale();
    if (!preferred || preferred === current) return;

    setTargetHref(
      getAlternateLocalePath(pathname, preferred, window.location.search, window.location.hash),
    );
    setSuggested(preferred);
  }, []);

  if (!suggested || !targetHref) return null;

  const isGerman = suggested === 'de';
  const text = isGerman
    ? 'Diese Seite ist auch auf Deutsch verfügbar.'
    : 'This page is also available in English.';
  const ctaLabel = isGerman ? 'Auf Deutsch anzeigen' : 'View in English';
  const dismissLabel = isGerman ? 'Hinweis schließen' : 'Dismiss notice';

  return (
    <div
      id="language-banner"
      role="region"
      aria-label={isGerman ? 'Sprachhinweis' : 'Language suggestion'}
      class="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-1.5rem)] max-w-xl rounded-2xl bg-wcsNavy-900/95 dark:bg-wcsNavy-800/95 text-white border border-slate-700/80 shadow-xl backdrop-blur-md"
    >
      <div class="px-4 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 min-w-0">
          <span class="text-slate-100">{text}</span>
          <a
            href={targetHref}
            hreflang={suggested}
            onClick={() => {
              markLanguageBannerDismissed();
              trackUmamiEvent('Sprache wechseln', { ziel: suggested, position: 'Banner' });
            }}
            class="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-bold bg-wcsPink-500 text-white hover:bg-wcsPink-600 transition-colors whitespace-nowrap"
          >
            {ctaLabel}
          </a>
        </div>
        <button
          type="button"
          id="language-banner-dismiss"
          aria-label={dismissLabel}
          onClick={() => {
            markLanguageBannerDismissed();
            setSuggested(null);
          }}
          class="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              stroke-width="2"
              d="M6 18L18 6M6 6l12 12"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}
