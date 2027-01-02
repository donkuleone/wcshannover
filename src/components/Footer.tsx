import { useEffect } from 'preact/hooks';
import { initReadEngagementTracking, trackUmamiEvent } from '../lib/analytics';
import { ACTIVE_BRAND, getLocalizedClaim, NAV_ITEMS, SITE_CONFIG, TOOL_FOOTER_LINKS } from '../lib/config';
import { getCurrentLocale, getLocalizedRoute, pickPublic, t, type RouteKey } from '../lib/i18n';
import { WcsLogo } from './WcsLogo';

interface FooterProps {
  isSubpage?: boolean;
}

const NAV_LABEL_KEYS: Record<string, 'nav.events' | 'nav.history' | 'nav.about' | 'nav.imprint' | 'nav.shop'> = {
  '#veranstaltungen': 'nav.events',
  '#geschichte': 'nav.history',
  '/about/': 'nav.about',
  '#impressum': 'nav.imprint',
};

export function Footer({ isSubpage = false }: FooterProps) {
  useEffect(() => initReadEngagementTracking(), []);

  const locale = getCurrentLocale();
  const year = new Date().getFullYear();
  const homeHref = getLocalizedRoute('home', locale);
  const resolveHref = (href: string, external: boolean) => {
    if (external) return href;
    if (href === '/about/') return getLocalizedRoute('about', locale);
    return isSubpage && href.startsWith('#') ? `${homeHref}${href}` : href;
  };

  return (
    <footer class="border-t border-wcsNavy-200 dark:border-slate-800 bg-wcsNavy-50 dark:bg-wcsNavy-900">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
        <div class="flex flex-col sm:flex-row items-center justify-between gap-4">
          <a
            href={isSubpage ? homeHref : '#'}
            aria-label={isSubpage ? t('footer.toHome', locale) : t('footer.scrollTop', locale)}
            class="flex items-center gap-3 group"
          >
            <WcsLogo variant="footer" />
            <div class="text-xs sm:text-sm">
              <p class="font-bold text-wcsNavy-800 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                {SITE_CONFIG.title}
              </p>
              <p class="text-wcsNavy-500 dark:text-slate-400">
                {getLocalizedClaim(locale)} · {ACTIVE_BRAND.domain} · &copy; {year}
              </p>
            </div>
          </a>

          <nav
            aria-label={t('footer.ariaNav', locale)}
            class="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-medium text-wcsNavy-700 dark:text-slate-400"
          >
            {NAV_ITEMS.map((item) => {
              const labelKey = item.external ? 'nav.shop' : NAV_LABEL_KEYS[item.href];
              const label = labelKey ? t(labelKey, locale) : item.label;
              return item.external ? (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="Shop (Footer)"
                  class="hover:text-wcsPink-500 transition-colors"
                >
                  {label}
                </a>
              ) : (
                <a
                  key={item.label}
                  href={resolveHref(item.href, item.external)}
                  class="hover:text-wcsPink-500 transition-colors"
                >
                  {label}
                </a>
              );
            })}
            {ACTIVE_BRAND.id === 'sugarpush' && (
              <>
                <a
                  href={resolveHref('/about/', false)}
                  class="hover:text-wcsPink-500 transition-colors"
                >
                  {t('nav.about', locale)}
                </a>
                <a
                  href={resolveHref('#impressum', false)}
                  class="hover:text-wcsPink-500 transition-colors"
                >
                  {t('nav.imprint', locale)}
                </a>
              </>
            )}
          </nav>
        </div>

        {/* Direktlinks zu den eigenständigen Planer- & Tool-Seiten (außerhalb von footer nav) */}
        <div
          id="footer-tools-links"
          class="pt-4 border-t border-wcsNavy-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-center sm:justify-between gap-x-5 gap-y-2 text-xs text-wcsNavy-500 dark:text-slate-400"
        >
          <span class="font-semibold text-wcsNavy-700 dark:text-slate-300">
            {t('footer.toolsHeading', locale)}
          </span>
          <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 font-medium">
            {TOOL_FOOTER_LINKS.map((tool) => (
              <a
                key={tool.key}
                href={getLocalizedRoute(tool.key as RouteKey, locale)}
                onClick={() => trackUmamiEvent('Tool-Link (Footer)', { tool: tool.key })}
                class="hover:text-wcsPink-500 transition-colors"
              >
                {t(`footer.tool.${tool.key}` as Parameters<typeof t>[0], locale)}
              </a>
            ))}
          </div>
        </div>

        {ACTIVE_BRAND.id === 'hannover' ? (
          <div class="pt-3 border-t border-wcsNavy-200/50 dark:border-slate-800/60 text-center sm:text-left text-[11px] text-wcsNavy-500 dark:text-slate-400">
            {locale === 'en' ? (
              <>
                Looking for WCS events across Europe &amp; beyond? Visit our sister platform{' '}
                <a
                  href="https://sugarpush.dance/"
                  target="_blank"
                  rel="noopener"
                  data-umami-event="Partner-Link: Sugar Push"
                  class="font-semibold text-wcsNavy-700 dark:text-slate-200 hover:text-wcsPink-500 transition-colors underline decoration-wcsNavy-300 dark:decoration-slate-600 underline-offset-2"
                >
                  sugarpush.dance ↗
                </a>
                .
              </>
            ) : (
              <>
                WCS-Events in ganz Europa &amp; weltweit? Entdecke unsere Schwesterplattform{' '}
                <a
                  href="https://sugarpush.dance/de/"
                  target="_blank"
                  rel="noopener"
                  data-umami-event="Partner-Link: Sugar Push"
                  class="font-semibold text-wcsNavy-700 dark:text-slate-200 hover:text-wcsPink-500 transition-colors underline decoration-wcsNavy-300 dark:decoration-slate-600 underline-offset-2"
                >
                  sugarpush.dance ↗
                </a>
                .
              </>
            )}
          </div>
        ) : (
          <div class="pt-3 border-t border-wcsNavy-200/50 dark:border-slate-800/60 flex flex-wrap items-center justify-center sm:justify-between gap-2 text-[11px] text-wcsNavy-500 dark:text-slate-400">
            <div>
              Built in Hannover ·{' '}
              {pickPublic(
                {
                  de: 'Regionalszene:',
                  en: 'Local scene:',
                  fr: 'Scène locale :',
                  pl: 'Lokalna scena:',
                },
                locale,
              )}{' '}
              <a
                href="https://www.wcs-hannover.de/"
                target="_blank"
                rel="noopener"
                class="font-semibold text-wcsNavy-700 dark:text-slate-200 hover:text-wcsPink-500 transition-colors underline decoration-wcsNavy-300 dark:decoration-slate-600 underline-offset-2"
              >
                wcs-hannover.de ↗
              </a>
            </div>
            <a
              href={getLocalizedRoute('forOrganizers', locale)}
              class="font-semibold text-wcsNavy-700 dark:text-slate-200 hover:text-wcsPink-500 transition-colors underline decoration-wcsNavy-300 dark:decoration-slate-600 underline-offset-2"
            >
              {pickPublic({
                de: 'Für Veranstalter (Embed & Deep-Link)',
                en: 'For organizers (Embed & Deep Link)',
                fr: 'Pour les organisateurs (Embed & Deep Link)',
                pl: 'Dla organizatorów (Embed & Deep Link)',
              }, locale)}
            </a>
          </div>
        )}
      </div>
    </footer>
  );
}
