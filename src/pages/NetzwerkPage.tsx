import { useEffect, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { ACTIVE_BRAND } from '../lib/config.ts';
import { getCurrentLocale, getLocalizedRoute, t } from '../lib/i18n.ts';
import { groupNetworkLinksBySection, NETWORK_LINKS } from '../lib/network.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

export function NetzwerkPage() {
  const locale = getCurrentLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const groups = groupNetworkLinksBySection(NETWORK_LINKS, locale);
  const homeHref = getLocalizedRoute('home', locale);

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
        isSubpage
      />

      <main class="flex-1">
        {/* Kopfzeile */}
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/25 dark:bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-9 space-y-2.5">
            <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <a
                href={homeHref}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {t('common.home', locale)}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                {t('network.breadcrumb', locale)}
              </span>
            </div>
            <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
              {t('network.heading', locale)}
            </h1>
            <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed max-w-2xl">
              {t('network.lead', locale)}
            </p>
          </div>
        </section>

        {/* Kuratierte Link-Rubriken */}
        <section class="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
          {groups.map(({ section, items }) => (
            <div key={section.id} id={section.id} class="space-y-4">
              <div class="space-y-1">
                <h2 class="text-lg sm:text-xl font-bold text-wcsNavy-900 dark:text-white">
                  {section.title}
                </h2>
                <p class="text-sm text-wcsNavy-600 dark:text-slate-400">{section.subtitle}</p>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                {items.map((item) => (
                  <article
                    key={item.id}
                    data-network-id={item.id}
                    class="flex flex-col justify-between rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 shadow-sm hover:border-wcsPink-400/70 dark:hover:border-wcsPink-500/60 transition-colors"
                  >
                    <div class="space-y-3">
                      <div class="flex items-start justify-between gap-3">
                        <h3 class="text-base sm:text-lg font-bold text-wcsNavy-900 dark:text-white leading-snug">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() =>
                              trackUmamiEvent('Netzwerk-Link', {
                                ziel: item.id,
                                rubrik: item.section,
                              })
                            }
                            class="hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                          >
                            {item.name} <span aria-hidden="true">↗</span>
                          </a>
                        </h3>
                        <span class="shrink-0 inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-wcsNavy-150 text-wcsNavy-700 dark:bg-wcsNavy-900 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700">
                          {item.scopeLabel}
                        </span>
                      </div>

                      <p class="text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                        {item.description}
                      </p>

                      {item.topics.length > 0 && (
                        <ul class="flex flex-wrap gap-1.5 pt-1" aria-label={t('network.topicsAria', locale)}>
                          {item.topics.map((topic) => (
                            <li
                              key={topic}
                              class="text-xs px-2.5 py-0.5 rounded-md bg-wcsNavy-100 dark:bg-wcsNavy-900/80 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200/80 dark:border-slate-700/70"
                            >
                              {topic}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <div class="pt-4 mt-4 border-t border-wcsNavy-200/70 dark:border-slate-700/70 flex items-center justify-between gap-3">
                      <span class="text-xs font-medium text-wcsNavy-500 dark:text-slate-400 truncate">
                        {item.displayHost}
                      </span>
                      <a
                        href={item.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackUmamiEvent('Netzwerk-Link', {
                            ziel: item.id,
                            rubrik: item.section,
                          })
                        }
                        class="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                      >
                        {t('network.visitWebsite', locale)} <span aria-hidden="true">↗</span>
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}

          {/* Querverweis zu Anbietern & Vorschlagsmöglichkeit */}
          <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/60 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div class="space-y-1 max-w-xl">
              <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">
                {t('network.ctaHeading', locale)}
              </h2>
              <p class="text-sm text-wcsNavy-600 dark:text-slate-400 leading-relaxed">
                {t('network.ctaBody', locale)}
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2.5 shrink-0">
              {ACTIVE_BRAND.features.organizersDirectory && (
                <a
                  href="/veranstalter/"
                  data-umami-event="Feature-Showcase"
                  data-umami-event-feature="veranstalter"
                  class="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors"
                >
                  {t('network.ctaOrganizers', locale)}
                </a>
              )}
              <a
                href={`${homeHref}#impressum`}
                class="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-wcsPink-500 hover:bg-wcsPink-600 text-white transition-colors"
              >
                {t('network.ctaSuggest', locale)}
              </a>
            </div>
          </div>
        </section>
      </main>

      <Footer isSubpage />

      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
