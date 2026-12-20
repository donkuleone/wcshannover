import { useEffect, useState } from 'preact/hooks';
import { EditEventPanel } from '../components/EditEventPanel.tsx';
import { VerifySubmissionPanel } from '../components/VerifySubmissionPanel.tsx';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { getCurrentLocale, getLocalizedRoute, t } from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

function readTokenFromHash(kind: 'edit' | 'verify'): string {
  if (typeof window === 'undefined') return '';
  const hash = window.location.hash || '';
  const match = hash.match(new RegExp(`^#${kind}=([^&]+)`));
  if (!match) return '';
  try {
    return decodeURIComponent(match[1]).trim();
  } catch {
    return match[1].trim();
  }
}

export function MeldenPage() {
  const locale = getCurrentLocale();
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [editToken, setEditToken] = useState<string>(() => readTokenFromHash('edit'));
  const [verifyToken, setVerifyToken] = useState<string>(() => readTokenFromHash('verify'));

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    const token = readTokenFromHash('edit');
    const verify = readTokenFromHash('verify');
    if (token) setEditToken(token);
    if (verify) setVerifyToken(verify);
    if (token || verify) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  return (
    <div class="min-h-screen flex flex-col">
      <Header theme={theme} onToggleTheme={toggleTheme} isSubpage />

      <main class="flex-1">
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-wcsPink-500/20 dark:bg-wcsPink-500/15 blur-3xl"
          />
          <div class="relative max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-3">
            <div class="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <a
                href={getLocalizedRoute('home', locale)}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {t('common.home', locale)}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                {t('melden.breadcrumb', locale)}
              </span>
            </div>
            <h1 class="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
              {t('melden.heading', locale)}
            </h1>
            <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed max-w-2xl">
              {t('melden.lead', locale)}
            </p>
          </div>
        </section>

        <section class="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
          {verifyToken ? (
            <VerifySubmissionPanel token={verifyToken} locale={locale} />
          ) : editToken ? (
            <EditEventPanel token={editToken} locale={locale} />
          ) : (
            <SubmitEventModal open inline />
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
