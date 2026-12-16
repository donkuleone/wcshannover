import { NAV_ITEMS, SITE_CONFIG } from '../lib/config';
import { WcsLogo } from './WcsLogo';

interface FooterProps {
  isSubpage?: boolean;
}

export function Footer({ isSubpage = false }: FooterProps) {
  const year = new Date().getFullYear();
  const resolveHref = (href: string, external: boolean) =>
    !external && isSubpage && href.startsWith('#') ? `/${href}` : href;

  return (
    <footer class="border-t border-wcsNavy-200 dark:border-slate-800 bg-wcsNavy-50 dark:bg-wcsNavy-900">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
        <div class="flex flex-col sm:flex-row items-center justify-between gap-4">
          <a
            href={isSubpage ? '/' : '#'}
            aria-label={isSubpage ? 'Zur Startseite' : 'Nach oben scrollen'}
            class="flex items-center gap-3 group"
          >
            <WcsLogo variant="footer" />
            <div class="text-xs sm:text-sm">
              <p class="font-bold text-wcsNavy-800 dark:text-white group-hover:text-wcsPink-500 transition-colors">
                {SITE_CONFIG.title}
              </p>
              <p class="text-wcsNavy-500 dark:text-slate-400">
                {SITE_CONFIG.claim} · www.wcs-hannover.de · &copy; {year}
              </p>
            </div>
          </a>

          <nav
            aria-label="Footer-Navigation"
            class="flex flex-wrap items-center gap-4 text-xs sm:text-sm font-medium text-wcsNavy-700 dark:text-slate-400"
          >
            {NAV_ITEMS.map((item) =>
              item.external ? (
                <a
                  key={item.label}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-umami-event="Shop (Footer)"
                  class="hover:text-wcsPink-500 transition-colors"
                >
                  {item.label}
                </a>
              ) : (
                <a
                  key={item.label}
                  href={resolveHref(item.href, item.external)}
                  class="hover:text-wcsPink-500 transition-colors"
                >
                  {item.label}
                </a>
              ),
            )}
          </nav>
        </div>

        {/* Direktlinks zu den eigenständigen Planer- & Tool-Seiten (außerhalb von footer nav) */}
        <div
          id="footer-tools-links"
          class="pt-4 border-t border-wcsNavy-200/70 dark:border-slate-800/80 flex flex-wrap items-center justify-center sm:justify-between gap-x-5 gap-y-2 text-xs text-wcsNavy-500 dark:text-slate-400"
        >
          <span class="font-semibold text-wcsNavy-700 dark:text-slate-300">
            Planung &amp; Werkzeuge:
          </span>
          <div class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 font-medium">
            <a
              href="/karte/"
              data-umami-event="Tool-Link (Footer)"
              data-umami-event-tool="karte"
              class="hover:text-wcsPink-500 transition-colors"
            >
              Event-Karte
            </a>
            <a
              href="/kalender/"
              data-umami-event="Tool-Link (Footer)"
              data-umami-event-tool="kalender"
              class="hover:text-wcsPink-500 transition-colors"
            >
              Monatskalender
            </a>
            <a
              href="/wsdc/"
              data-umami-event="Tool-Link (Footer)"
              data-umami-event-tool="wsdc"
              class="hover:text-wcsPink-500 transition-colors"
            >
              WSDC &amp; Pro-Timeline
            </a>
            <a
              href="/veranstalter/"
              data-umami-event="Tool-Link (Footer)"
              data-umami-event-tool="veranstalter"
              class="hover:text-wcsPink-500 transition-colors"
            >
              Anbieter &amp; Konditionen
            </a>
            <a
              href="/bpm/"
              data-umami-event="Tool-Link (Footer)"
              data-umami-event-tool="bpm"
              class="hover:text-wcsPink-500 transition-colors"
            >
              BPM-Zähler
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}
