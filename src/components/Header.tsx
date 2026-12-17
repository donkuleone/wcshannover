import { useState } from 'preact/hooks';
import { NAV_ITEMS } from '../lib/config';
import type { ThemeMode } from '../lib/theme';
import { trackUmamiEvent } from '../lib/analytics';
import { WcsLogo } from './WcsLogo';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSubmitModal?: () => void;
  onOpenBpmModal?: (position: 'Header' | 'Mobil-Menü') => void;
  isSubpage?: boolean;
}

export function Header({
  theme,
  onToggleTheme,
  onOpenSubmitModal,
  onOpenBpmModal,
  isSubpage = false,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const resolveHref = (href: string, external: boolean) =>
    !external && isSubpage && href.startsWith('#') ? `/${href}` : href;

  return (
    <header class="sticky top-0 z-40 bg-wcsNavy-50/95 dark:bg-wcsNavy-900/90 backdrop-blur-md border-b border-wcsNavy-200/90 dark:border-slate-800">
      <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
        {/* Logo & Titel (Mobil-Header-Fix: min-w-0 flex-1 + truncate) */}
        <a
          href={isSubpage ? '/' : '#'}
          class="flex items-center gap-2.5 sm:gap-3 group min-w-0 flex-1 xl:flex-initial overflow-hidden"
        >
          <WcsLogo variant={isSubpage ? 'header-subpage' : 'header'} />
          <div class="leading-tight min-w-0">
            <span class="block text-sm sm:text-base font-extrabold tracking-tight text-wcsNavy-800 dark:text-white group-hover:text-wcsPink-500 transition-colors truncate">
              West Coast Swing
            </span>
            <span class="block text-[11px] sm:text-xs font-medium text-wcsNavy-500 dark:text-slate-400 truncate">
              Hannover &amp; Region
              <span class="hidden sm:inline"> · learn global. share local.</span>
            </span>
          </div>
        </a>

        {/* Desktop Navigation (exakte Reihenfolge gemäß GEMINI.md, ab xl: damit sie nie ins Logo läuft) */}
        <nav
          class="hidden xl:flex items-center gap-6 text-sm font-semibold text-wcsNavy-700 dark:text-slate-300 shrink-0"
          aria-label="Hauptnavigation"
        >
          {NAV_ITEMS.map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Shop (Navigation)"
                class="whitespace-nowrap hover:text-wcsPink-500 transition-colors"
              >
                {item.label}
              </a>
            ) : (
              <a
                key={item.label}
                href={resolveHref(item.href, item.external)}
                class="whitespace-nowrap hover:text-wcsPink-500 transition-colors"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        {/* Rechte Aktionen (shrink-0 schützt vor mobilem Umbruch) */}
        <div class="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <button
            type="button"
            id="open-submit-modal-nav"
            onClick={() => {
              trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Header' });
              onOpenSubmitModal?.();
            }}
            class="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-all cursor-pointer"
          >
            <svg
              class="w-4 h-4"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            <span>Veranstaltung melden</span>
          </button>

          {/* BPM-Zähler Schnellzugriff (Soft-Navy mit pinker EKG-Linie) */}
          <button
            type="button"
            id="open-bpm-modal-nav"
            title="BPM-Zähler (Tap-Tempo) öffnen"
            aria-label="BPM-Zähler öffnen"
            onClick={() => {
              trackUmamiEvent('BPM-Zähler öffnen', { position: 'Header' });
              onOpenBpmModal?.('Header');
            }}
            class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 sm:py-2.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-100 hover:bg-wcsPink-50 hover:text-wcsPink-600 dark:hover:bg-wcsNavy-700 dark:hover:text-wcsPink-400 border border-wcsNavy-200 dark:border-slate-700/80 text-xs font-extrabold tracking-tight transition-colors cursor-pointer"
          >
            <svg
              class="w-4 h-4 text-wcsPink-500 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 12h3.5l2.2-6.5 3.6 13 2.5-8.5L16.8 12H21"
              />
            </svg>
            <span>BPM</span>
          </button>

          {/* Dark/Light Mode Toggle */}
          <button
            type="button"
            id="theme-toggle-btn"
            aria-label={theme === 'dark' ? 'Zum Hellmodus wechseln' : 'Zum Dunkelmodus wechseln'}
            onClick={onToggleTheme}
            class="p-2 sm:p-2.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-transparent hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <svg
                class="w-5 h-5"
                data-theme-icon="sun"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M12 3v2.25m6.364.386-1.591 1.591M21 12h-2.25m-.386 6.364-1.591-1.591M12 18.75V21m-4.773-4.227-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0Z"
                />
              </svg>
            ) : (
              <svg
                class="w-5 h-5"
                data-theme-icon="moon"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M21.752 15.002A9.72 9.72 0 0 1 18 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 0 0 3 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 0 0 9.002-5.998Z"
                />
              </svg>
            )}
          </button>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            id="mobile-menu-btn"
            aria-label="Menü öffnen"
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
            class="xl:hidden p-2 sm:p-2.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-transparent hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 transition-colors cursor-pointer"
          >
            <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d={
                  mobileMenuOpen
                    ? 'M6 18 18 6M6 6l12 12'
                    : 'M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5'
                }
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu"
          class="xl:hidden pb-4 pt-2 border-t border-wcsNavy-200/80 dark:border-slate-800 bg-wcsNavy-50 dark:bg-wcsNavy-900 px-4 space-y-2"
        >
          {NAV_ITEMS.map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Shop (Mobil-Menü)"
                onClick={() => setMobileMenuOpen(false)}
                class="block px-3 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800"
              >
                {item.label}
              </a>
            ) : (
              <a
                key={item.label}
                href={resolveHref(item.href, item.external)}
                onClick={() => setMobileMenuOpen(false)}
                class="block px-3 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800"
              >
                {item.label}
              </a>
            ),
          )}

          <button
            type="button"
            id="open-bpm-modal-mobile"
            onClick={() => {
              setMobileMenuOpen(false);
              trackUmamiEvent('BPM-Zähler öffnen', { position: 'Mobil-Menü' });
              onOpenBpmModal?.('Mobil-Menü');
            }}
            class="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-transparent hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 cursor-pointer"
          >
            <svg
              class="w-4 h-4 text-wcsPink-500 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2.2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                stroke-linecap="round"
                stroke-linejoin="round"
                d="M3 12h3.5l2.2-6.5 3.6 13 2.5-8.5L16.8 12H21"
              />
            </svg>
            <span>BPM-Zähler (Tap-Tempo)</span>
          </button>

          <button
            type="button"
            id="open-submit-modal-mobile"
            onClick={() => {
              setMobileMenuOpen(false);
              trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Mobil-Menü' });
              onOpenSubmitModal?.();
            }}
            class="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-500 text-white hover:bg-wcsPink-600 cursor-pointer"
          >
            + Veranstaltung melden
          </button>
        </div>
      )}
    </header>
  );
}
