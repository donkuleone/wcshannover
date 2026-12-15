import { NAV_ITEMS, SITE_CONFIG } from '../lib/config';
import { WcsLogo } from './WcsLogo';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer class="border-t border-wcsNavy-200 dark:border-slate-800 bg-wcsNavy-50 dark:bg-wcsNavy-900">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <a
          href="#"
          aria-label="Nach oben scrollen"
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
              <a key={item.label} href={item.href} class="hover:text-wcsPink-500 transition-colors">
                {item.label}
              </a>
            ),
          )}
        </nav>
      </div>
    </footer>
  );
}
