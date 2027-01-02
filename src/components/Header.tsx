import { useEffect, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND, getLocalizedClaim, NAV_ITEMS, PLANNER_NAV_ITEMS } from '../lib/config';
import {
  PUBLIC_LOCALE_META,
  getAlternateLocalePath,
  getAlternatePublicLocalePath,
  getAvailablePublicLocales,
  getCurrentLocale,
  getCurrentPublicLocale,
  getLocalizedRoute,
  t,
  type Locale,
  type RouteKey,
} from '../lib/i18n';
import type { ThemeMode } from '../lib/theme';
import { trackUmamiEvent } from '../lib/analytics';
import { parseSubmitDeepLink } from '../lib/forms';
import { LanguageBanner, markLanguageBannerDismissed } from './LanguageBanner';
import { WcsLogo } from './WcsLogo';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenSubmitModal?: () => void;
  onOpenBpmModal?: (position: 'Header' | 'Mobil-Menü') => void;
  isSubpage?: boolean;
  /** Wenn gesetzt, wechselt der DE/EN-Umschalter die Sprache ohne Seitenwechsel (Admin-UI). */
  onLocaleChange?: (locale: Locale) => void;
}

const NAV_LABEL_KEYS: Record<string, 'nav.events' | 'nav.history' | 'nav.about' | 'nav.imprint' | 'nav.shop'> = {
  '#veranstaltungen': 'nav.events',
  '#geschichte': 'nav.history',
  '/about/': 'nav.about',
  '#impressum': 'nav.imprint',
};

export function Header({
  theme,
  onToggleTheme,
  onOpenSubmitModal,
  onOpenBpmModal,
  isSubpage = false,
  onLocaleChange,
}: HeaderProps) {
  const locale = getCurrentLocale();
  const publicLocale = getCurrentPublicLocale();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [plannerMenuOpen, setPlannerMenuOpen] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [logoActive, setLogoActive] = useState(false);
  const logoFlashTimerRef = useRef<number | null>(null);
  const plannerDropdownRef = useRef<HTMLDivElement>(null);
  const langDropdownRef = useRef<HTMLDivElement>(null);
  const useMultilangDropdown = ACTIVE_BRAND.id === 'sugarpush' && !onLocaleChange;
  const availablePublicLocales = getAvailablePublicLocales(ACTIVE_BRAND.id);
  const homeHref = getLocalizedRoute('home', locale);
  const resolveHref = (href: string, external: boolean) => {
    if (external) return href;
    if (href === '/about/') return getLocalizedRoute('about', locale);
    if (href === '/insights/') {
      return publicLocale === 'en' ? '/insights/' : `/${publicLocale}/insights/`;
    }
    if (isSubpage && href.startsWith('#')) {
      return `${homeHref}${href}`;
    }
    return href;
  };

  const triggerLogoFlash = () => {
    setLogoActive(true);
    if (logoFlashTimerRef.current !== null) {
      window.clearTimeout(logoFlashTimerRef.current);
    }
    logoFlashTimerRef.current = window.setTimeout(() => {
      setLogoActive(false);
      logoFlashTimerRef.current = null;
    }, 280);
  };

  useEffect(() => {
    if (!onOpenSubmitModal || typeof window === 'undefined') return;
    if (parseSubmitDeepLink(window.location.search, window.location.hash).open) {
      onOpenSubmitModal();
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    return () => {
      if (logoFlashTimerRef.current !== null) {
        window.clearTimeout(logoFlashTimerRef.current);
      }
    };
  }, []);

  const currentPath = typeof window !== 'undefined' ? window.location.pathname : homeHref;
  const currentSearch = typeof window !== 'undefined' ? window.location.search : '';
  const currentHash = typeof window !== 'undefined' ? window.location.hash : '';
  const deHref = getAlternateLocalePath(currentPath, 'de', currentSearch, currentHash);
  const enHref = getAlternateLocalePath(currentPath, 'en', currentSearch, currentHash);
  const resolvePublicLocaleHref = (target: 'de' | 'en' | 'fr' | 'pl'): string => {
    if (typeof document !== 'undefined' && /^(?:\/(de|fr|pl))?\/events\/([^/]+)\/$/.test(currentPath)) {
      const altNodes = document.querySelectorAll('head link[rel="alternate"][hreflang]');
      if (altNodes.length > 0) {
        const byLang = new Map<string, string>();
        altNodes.forEach((node) => {
          const lang = node.getAttribute('hreflang');
          const href = node.getAttribute('href');
          if (lang && href && lang !== 'x-default') byLang.set(lang, href);
        });
        const match = byLang.get(target) || byLang.get('en');
        if (match) {
          try {
            const url = new URL(match, window.location.origin);
            return `${url.pathname}${currentSearch}${currentHash}`;
          } catch {
            return `${match}${currentSearch}${currentHash}`;
          }
        }
      }
    }
    return getAlternatePublicLocalePath(currentPath, target, currentSearch, currentHash);
  };

  useEffect(() => {
    if (!plannerMenuOpen && !langMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (plannerDropdownRef.current && !plannerDropdownRef.current.contains(e.target as Node)) {
        setPlannerMenuOpen(false);
      }
      if (langDropdownRef.current && !langDropdownRef.current.contains(e.target as Node)) {
        setLangMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPlannerMenuOpen(false);
        setLangMenuOpen(false);
      }
    };
    const handlePageHide = () => {
      setPlannerMenuOpen(false);
      setLangMenuOpen(false);
    };
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setPlannerMenuOpen(false);
        setLangMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pagehide', handlePageHide);
    window.addEventListener('pageshow', handlePageShow);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pagehide', handlePageHide);
      window.removeEventListener('pageshow', handlePageShow);
    };
  }, [plannerMenuOpen, langMenuOpen]);

  return (
    <>
    <header class="sticky top-0 z-40 bg-wcsNavy-50/98 dark:bg-wcsNavy-900/95 border-b border-wcsNavy-200/90 dark:border-slate-800">
      <div class="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-2 sm:gap-4">
        {/* Logo & Titel (Mobil-Header-Fix: min-w-0 flex-1 + truncate) */}
        <a
          href={isSubpage ? homeHref : '#'}
          onClick={triggerLogoFlash}
          data-brand-active={logoActive ? 'true' : undefined}
          class="flex items-center gap-2.5 sm:gap-3 group min-w-0 flex-1 lg:flex-initial overflow-hidden"
        >
          <WcsLogo variant="header" />
          <div class="leading-tight min-w-0">
            <span
              class={`block text-sm sm:text-base font-extrabold tracking-tight transition-colors truncate ${
                logoActive
                  ? 'text-wcsPink-500'
                  : 'text-wcsNavy-800 dark:text-white group-hover:text-wcsPink-500 group-active:text-wcsPink-500 group-focus-visible:text-wcsPink-500'
              }`}
            >
              {ACTIVE_BRAND.headerTitle}
            </span>
            <span class="block text-[11px] sm:text-xs font-medium text-wcsNavy-500 dark:text-slate-400 truncate">
              {(locale === 'en' ? ACTIVE_BRAND.headerSubtitleEn : ACTIVE_BRAND.headerSubtitleDe) ? (
                <>
                  {locale === 'en' ? ACTIVE_BRAND.headerSubtitleEn : ACTIVE_BRAND.headerSubtitleDe}
                  <span class="hidden sm:inline lg:hidden xl:inline"> · {getLocalizedClaim(locale)}</span>
                </>
              ) : (
                getLocalizedClaim(locale)
              )}
            </span>
          </div>
        </a>

        {/* Navigation: ab lg (iPad quer, >= 1024px) Event-Planer + Veranstaltungen sichtbar, ab xl (>= 1280px) komplett */}
        <nav
          class="hidden lg:flex items-center gap-4 xl:gap-5 text-sm font-semibold text-wcsNavy-700 dark:text-slate-300 shrink-0"
          aria-label={t('nav.ariaMain', locale)}
        >
          {/* Event-Planer Dropdown */}
          <div ref={plannerDropdownRef} class="relative">
            <button
              type="button"
              id="nav-planner-dropdown-btn"
              aria-haspopup="menu"
              aria-expanded={plannerMenuOpen}
              aria-controls="nav-planner-dropdown-menu"
              onClick={() => setPlannerMenuOpen((open) => !open)}
              class={`inline-flex items-center gap-1 whitespace-nowrap hover:text-wcsPink-500 transition-colors cursor-pointer ${
                plannerMenuOpen ? 'text-wcsPink-500' : ''
              }`}
            >
              <span>{t('nav.planner', locale)}</span>
              <svg
                class={`w-3.5 h-3.5 transition-transform duration-150 ${plannerMenuOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                stroke-width="2.2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path stroke-linecap="round" stroke-linejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
              </svg>
            </button>

            {plannerMenuOpen && (
              <div
                id="nav-planner-dropdown-menu"
                role="menu"
                aria-label={t('nav.plannerViewsAria', locale)}
                class="absolute left-0 top-full mt-2.5 w-72 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-xl p-1.5 z-50"
              >
                {PLANNER_NAV_ITEMS.map((item) => {
                  const routeHref = getLocalizedRoute(item.key as RouteKey, locale);
                  const label = t(`nav.planner.${item.key}.label` as Parameters<typeof t>[0], locale);
                  const subtitle = t(
                    `nav.planner.${item.key}.sub` as Parameters<typeof t>[0],
                    locale,
                  );
                  return (
                    <div key={item.key}>
                      {item.dividerBefore && (
                        <div class="my-1 border-t border-wcsNavy-200/80 dark:border-slate-700/80" />
                      )}
                      <a
                        href={routeHref}
                        role="menuitem"
                        onClick={() => {
                          trackUmamiEvent('Navigation: Event-Planer', { ziel: item.key });
                          window.setTimeout(() => setPlannerMenuOpen(false), 0);
                        }}
                        class="block px-3 py-2 rounded-xl hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-900/80 transition-colors group"
                      >
                        <span class="block text-xs font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                          {label}
                        </span>
                        <span class="block text-[11px] font-normal text-wcsNavy-500 dark:text-slate-400 leading-snug">
                          {subtitle}
                        </span>
                      </a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {NAV_ITEMS.map((item, index) => {
            const visibilityClass = index === 0 ? '' : 'hidden xl:inline';
            const labelKey = item.external ? 'nav.shop' : NAV_LABEL_KEYS[item.href];
            const label = labelKey ? t(labelKey, locale) : item.label;
            return item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Shop (Navigation)"
                class={`${visibilityClass} whitespace-nowrap hover:text-wcsPink-500 transition-colors`}
              >
                {label}
              </a>
            ) : (
              <a
                key={item.label}
                href={resolveHref(item.href, item.external)}
                class={`${visibilityClass} whitespace-nowrap hover:text-wcsPink-500 transition-colors`}
              >
                {label}
              </a>
            );
          })}
        </nav>

        {/* Rechte Aktionen (shrink-0 schützt vor mobilem Umbruch) */}
        <div class="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <button
            type="button"
            id="open-submit-modal-nav"
            onClick={() => {
              trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Header' });
              onOpenSubmitModal?.();
            }}
            class="hidden sm:inline-flex items-center gap-1.5 h-9 sm:h-10 px-3.5 rounded-xl text-xs sm:text-sm font-semibold bg-wcsPink-500 hover:bg-wcsPink-600 text-white shadow-sm transition-all cursor-pointer"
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
            <span>{t('nav.submitEvent', locale)}</span>
          </button>

          {/* BPM-Zähler Schnellzugriff (Soft-Navy mit pinker EKG-Linie) */}
          <button
            type="button"
            id="open-bpm-modal-nav"
            title={t('nav.bpmTitle', locale)}
            aria-label={t('nav.bpmAria', locale)}
            onClick={() => {
              trackUmamiEvent('BPM-Zähler öffnen', { position: 'Header' });
              onOpenBpmModal?.('Header');
            }}
            class={`${useMultilangDropdown ? 'hidden sm:inline-flex' : 'inline-flex'} items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-100 hover:bg-wcsPink-50 hover:text-wcsPink-600 dark:hover:bg-wcsNavy-700 dark:hover:text-wcsPink-400 border border-wcsNavy-200 dark:border-slate-700/80 text-xs font-extrabold tracking-tight transition-colors cursor-pointer`}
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

          {/* Sprachumschalter: Hannover/Admin = binär DE|EN, Sugar Push = Globe-Dropdown (EN, DE, FR, PL, mobil immer sichtbar) */}
          {useMultilangDropdown ? (
            <div ref={langDropdownRef} id="lang-switcher" class="relative block">
              <button
                type="button"
                id="lang-switcher-trigger"
                aria-haspopup="menu"
                aria-expanded={langMenuOpen}
                aria-label={t('nav.langSwitchAria', locale)}
                onClick={() => setLangMenuOpen((prev) => !prev)}
                class="inline-flex items-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 text-xs font-extrabold text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-400 transition-colors cursor-pointer"
              >
                <svg
                  class="w-4 h-4 text-wcsPink-500 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="9" />
                  <path
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"
                  />
                </svg>
                <span>{publicLocale.toUpperCase()}</span>
                <svg
                  class={`w-3 h-3 transition-transform ${langMenuOpen ? 'rotate-180' : ''}`}
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path stroke-linecap="round" stroke-linejoin="round" d="m6 9 6 6 6-6" />
                </svg>
              </button>
              {langMenuOpen && (
                <div
                  role="menu"
                  aria-label={t('nav.langSwitchAria', locale)}
                  class="absolute right-0 mt-2 w-48 rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 shadow-xl py-1.5 z-50"
                >
                  {availablePublicLocales.map((code) => {
                    const meta = PUBLIC_LOCALE_META[code];
                    const isActive = code === publicLocale;
                    if (meta.comingSoon) {
                      return (
                        <div
                          key={code}
                          role="menuitem"
                          aria-disabled="true"
                          class="flex items-center justify-between gap-2 px-3 py-2 text-xs text-slate-400 dark:text-slate-500 cursor-default select-none"
                        >
                          <span class="font-semibold">
                            <span class="font-extrabold mr-1.5">{meta.shortLabel}</span>
                            {meta.nativeLabel}
                          </span>
                          <span class="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 dark:bg-wcsNavy-800 text-slate-500 dark:text-slate-400">
                            {meta.comingSoonLabel}
                          </span>
                        </div>
                      );
                    }
                    const targetHref = resolvePublicLocaleHref(code);
                    const ariaLabel =
                      code === 'de'
                        ? t('nav.langSwitchToDe', locale)
                        : code === 'en'
                          ? t('nav.langSwitchToEn', locale)
                          : code === 'fr'
                            ? 'Passer en français'
                            : 'Przełącz na polski';
                    return isActive ? (
                      <span
                        key={code}
                        role="menuitem"
                        aria-current="true"
                        class="flex items-center justify-between px-3 py-2 text-xs font-extrabold bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsPink-600 dark:text-wcsPink-400"
                      >
                        <span>
                          <span class="mr-1.5">{meta.shortLabel}</span>
                          {meta.nativeLabel}
                        </span>
                        <span aria-hidden="true">✓</span>
                      </span>
                    ) : (
                      <a
                        key={code}
                        role="menuitem"
                        href={targetHref}
                        hreflang={code}
                        aria-label={ariaLabel}
                        onClick={() => {
                          setLangMenuOpen(false);
                          markLanguageBannerDismissed();
                          trackUmamiEvent('Sprache wechseln', { ziel: code, position: 'Header' });
                        }}
                        class="flex items-center justify-between px-3 py-2 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-800 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                      >
                        <span>
                          <span class="font-extrabold mr-1.5">{meta.shortLabel}</span>
                          {meta.nativeLabel}
                        </span>
                      </a>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div
              id="lang-switcher"
              role="group"
              aria-label={t('nav.langSwitchAria', locale)}
              class="hidden sm:inline-flex items-center h-9 sm:h-10 p-0.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 text-[11px] font-extrabold"
            >
              {locale === 'de' ? (
                <span
                  aria-current="true"
                  class="px-2 py-1.5 rounded-lg bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900"
                >
                  DE
                </span>
              ) : (
                <a
                  href={deHref}
                  hreflang="de"
                  aria-label={t('nav.langSwitchToDe', locale)}
                  onClick={(e) => {
                    markLanguageBannerDismissed();
                    if (onLocaleChange) {
                      e.preventDefault();
                      onLocaleChange('de');
                    }
                    trackUmamiEvent('Sprache wechseln', { ziel: 'de', position: 'Header' });
                  }}
                  class="px-2 py-1.5 rounded-lg text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500 transition-colors"
                >
                  DE
                </a>
              )}
              {locale === 'en' ? (
                <span
                  aria-current="true"
                  class="px-2 py-1.5 rounded-lg bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900"
                >
                  EN
                </span>
              ) : (
                <a
                  href={enHref}
                  hreflang="en"
                  aria-label={t('nav.langSwitchToEn', locale)}
                  onClick={(e) => {
                    markLanguageBannerDismissed();
                    if (onLocaleChange) {
                      e.preventDefault();
                      onLocaleChange('en');
                    }
                    trackUmamiEvent('Sprache wechseln', { ziel: 'en', position: 'Header' });
                  }}
                  class="px-2 py-1.5 rounded-lg text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500 transition-colors"
                >
                  EN
                </a>
              )}
            </div>
          )}

          {/* Dark/Light Mode Toggle */}
          <button
            type="button"
            id="theme-toggle-btn"
            aria-label={
              theme === 'dark' ? t('nav.themeToLight', locale) : t('nav.themeToDark', locale)
            }
            onClick={onToggleTheme}
            class="inline-flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-transparent hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 transition-colors cursor-pointer"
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
            aria-label={t('nav.menuOpen', locale)}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
            class="xl:hidden inline-flex items-center justify-center h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-800 text-wcsNavy-800 dark:text-slate-200 border border-wcsNavy-200 dark:border-transparent hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 transition-colors cursor-pointer"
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

      {/* Mobile / Overflow Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          id="mobile-menu"
          class="xl:hidden pb-4 pt-2 border-t border-wcsNavy-200/80 dark:border-slate-800 bg-wcsNavy-50 dark:bg-wcsNavy-900 px-4 space-y-2"
        >
          {/* Mobiler Sprachumschalter (auf Sugar Push dauerhaft als Globe-Dropdown im Header sichtbar) */}
          {!useMultilangDropdown && (
          <div class="sm:hidden flex items-center justify-between px-2 py-1.5 rounded-xl bg-wcsNavy-100/75 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/80 dark:border-slate-700/80">
            <span class="text-xs font-bold text-wcsNavy-700 dark:text-slate-300">
              {t('nav.langSwitchAria', locale)}
            </span>
            <div class="inline-flex items-center p-0.5 rounded-lg bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs font-extrabold">
              {locale === 'de' ? (
                <span class="px-2.5 py-1 rounded-md bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900">
                  DE
                </span>
              ) : (
                <a
                  href={deHref}
                  hreflang="de"
                  onClick={(e) => {
                    markLanguageBannerDismissed();
                    if (onLocaleChange) {
                      e.preventDefault();
                      onLocaleChange('de');
                    }
                    trackUmamiEvent('Sprache wechseln', { ziel: 'de', position: 'Mobil-Menü' });
                  }}
                  class="px-2.5 py-1 rounded-md text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500"
                >
                  DE
                </a>
              )}
              {publicLocale === 'en' ? (
                <span class="px-2.5 py-1 rounded-md bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900">
                  EN
                </span>
              ) : (
                <a
                  href={
                    useMultilangDropdown
                      ? resolvePublicLocaleHref('en')
                      : enHref
                  }
                  hreflang="en"
                  onClick={(e) => {
                    markLanguageBannerDismissed();
                    if (onLocaleChange) {
                      e.preventDefault();
                      onLocaleChange('en');
                    }
                    trackUmamiEvent('Sprache wechseln', { ziel: 'en', position: 'Mobil-Menü' });
                  }}
                  class="px-2.5 py-1 rounded-md text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500"
                >
                  EN
                </a>
              )}
              {useMultilangDropdown &&
                (['fr', 'pl'] as const).map((code) => {
                  const meta = PUBLIC_LOCALE_META[code];
                  const isActive = publicLocale === code;
                  return (
                    <a
                      key={code}
                      href={resolvePublicLocaleHref(code)}
                      hreflang={code}
                      aria-current={isActive ? 'true' : undefined}
                      onClick={() => {
                        markLanguageBannerDismissed();
                        trackUmamiEvent('Sprache wechseln', { ziel: code, position: 'Mobil-Menü' });
                      }}
                      class={`px-2 py-1 rounded-md ${
                        isActive
                          ? 'bg-wcsPink-500 text-white font-bold'
                          : 'text-wcsNavy-600 dark:text-slate-300 hover:text-wcsPink-500'
                      }`}
                    >
                      {meta.shortLabel}
                    </a>
                  );
                })}
            </div>
          </div>
          )}

          {/* Event-Planer Unterpunkte mobil (< lg, ab lg direkt im Header) */}
          <div class="lg:hidden rounded-2xl bg-wcsNavy-100/75 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/80 dark:border-slate-700/80 p-2 space-y-1">
            <span class="block px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
              {t('nav.planner', locale)}
            </span>
            <div class="grid grid-cols-2 gap-1">
              {PLANNER_NAV_ITEMS.map((item) => {
                const routeHref = getLocalizedRoute(item.key as RouteKey, locale);
                const label = t(`nav.planner.${item.key}.label` as Parameters<typeof t>[0], locale);
                return (
                  <a
                    key={item.key}
                    href={routeHref}
                    onClick={() => {
                      trackUmamiEvent('Navigation: Event-Planer', { ziel: item.key });
                      setMobileMenuOpen(false);
                    }}
                    class="block px-2.5 py-2 rounded-xl text-xs font-bold text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-900 hover:text-wcsPink-500 transition-colors"
                  >
                    {label}
                  </a>
                );
              })}
            </div>
          </div>

          {NAV_ITEMS.map((item, index) => {
            const visibilityClass = index === 0 ? 'lg:hidden' : '';
            const labelKey = item.external ? 'nav.shop' : NAV_LABEL_KEYS[item.href];
            const label = labelKey ? t(labelKey, locale) : item.label;
            return item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                data-umami-event="Shop (Mobil-Menü)"
                onClick={() => setMobileMenuOpen(false)}
                class={`${visibilityClass} block px-3 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800`}
              >
                {label}
              </a>
            ) : (
              <a
                key={item.label}
                href={resolveHref(item.href, item.external)}
                onClick={() => setMobileMenuOpen(false)}
                class={`${visibilityClass} block px-3 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800`}
              >
                {label}
              </a>
            );
          })}

          <button
            type="button"
            id="open-bpm-modal-mobile"
            onClick={() => {
              setMobileMenuOpen(false);
              trackUmamiEvent('BPM-Zähler öffnen', { position: 'Mobil-Menü' });
              onOpenBpmModal?.('Mobil-Menü');
            }}
            class="lg:hidden w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200/80 dark:border-transparent hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 cursor-pointer"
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
            <span>{t('nav.bpmMobile', locale)}</span>
          </button>

          <button
            type="button"
            id="open-submit-modal-mobile"
            onClick={() => {
              setMobileMenuOpen(false);
              trackUmamiEvent('Veranstaltung melden öffnen', { position: 'Mobil-Menü' });
              onOpenSubmitModal?.();
            }}
            class="lg:hidden w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-500 text-white hover:bg-wcsPink-600 cursor-pointer"
          >
            {t('nav.submitEventMobile', locale)}
          </button>
        </div>
      )}
    </header>
    <LanguageBanner />
    </>
  );
}
