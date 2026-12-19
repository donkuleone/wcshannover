import { useEffect, useState } from 'preact/hooks';
import { t, type Locale } from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';
import { EventCard } from './EventCard.tsx';

export type PreviewKind = 'detail' | 'card';

interface SubmitEventPreviewProps {
  event: WcsEvent;
  locale: Locale;
  previewKind: PreviewKind;
  onChangeKind: (kind: PreviewKind) => void;
}

function readIsDarkTheme(): boolean {
  if (typeof document === 'undefined') return false;
  return document.documentElement.classList.contains('dark');
}

export function SubmitEventPreview({
  event,
  locale,
  previewKind,
  onChangeKind,
}: SubmitEventPreviewProps) {
  const [isDark, setIsDark] = useState<boolean>(() => readIsDarkTheme());
  const [detailHtml, setDetailHtml] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<boolean>(false);

  useEffect(() => {
    if (typeof MutationObserver === 'undefined' || typeof document === 'undefined') return;
    setIsDark(readIsDarkTheme());
    const observer = new MutationObserver(() => setIsDark(readIsDarkTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (previewKind !== 'detail') return;
    let cancelled = false;
    setLoading(true);
    setError(false);

    import('../lib/eventPageTemplate.ts')
      .then(({ renderStaticEventDetailHtml }) => {
        if (cancelled) return;
        const html = renderStaticEventDetailHtml(event, [], {
          preview: true,
          theme: isDark ? 'dark' : 'light',
          locale,
        });
        setDetailHtml(html);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setError(true);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [event, isDark, locale, previewKind]);

  const handleCardClickCapture = (e: Event) => {
    const target = e.target as HTMLElement | null;
    if (target && target.closest('a')) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <div class="space-y-3" data-submit-preview="true">
      <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 rounded-2xl bg-amber-500/10 border border-amber-400/40 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
        <div>
          <p class="font-bold">{t('submit.preview.banner', locale)}</p>
          <p class="text-[11px] opacity-85">{t('submit.preview.openLinksHint', locale)}</p>
        </div>
        <div
          role="tablist"
          aria-label={t('submit.tab.preview', locale)}
          class="inline-flex shrink-0 rounded-xl bg-white/80 dark:bg-wcsNavy-900/80 border border-wcsNavy-200 dark:border-slate-700 p-0.5 self-start sm:self-center"
        >
          <button
            type="button"
            role="tab"
            aria-selected={previewKind === 'detail'}
            data-preview-kind="detail"
            onClick={() => onChangeKind('detail')}
            class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
              previewKind === 'detail'
                ? 'bg-wcsPink-500 text-white shadow-sm'
                : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white'
            }`}
          >
            {t('submit.preview.modeDetail', locale)}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={previewKind === 'card'}
            data-preview-kind="card"
            onClick={() => onChangeKind('card')}
            class={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
              previewKind === 'card'
                ? 'bg-wcsPink-500 text-white shadow-sm'
                : 'text-wcsNavy-700 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white'
            }`}
          >
            {t('submit.preview.modeCard', locale)}
          </button>
        </div>
      </div>

      {previewKind === 'detail' ? (
        <div class="rounded-2xl overflow-hidden border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-100 dark:bg-wcsNavy-950">
          {loading ? (
            <div class="p-8 text-center text-xs font-semibold text-wcsNavy-600 dark:text-slate-400">
              {t('submit.preview.loading', locale)}
            </div>
          ) : error ? (
            <div class="p-8 text-center text-xs font-semibold text-red-700 dark:text-red-300">
              {t('submit.preview.error', locale)}
            </div>
          ) : (
            <iframe
              title={t('submit.preview.modeDetail', locale)}
              sandbox=""
              srcDoc={detailHtml}
              class="w-full h-[540px] border-0 bg-transparent block"
              data-preview-iframe="true"
            />
          )}
        </div>
      ) : (
        <div
          onClickCapture={handleCardClickCapture}
          class="rounded-2xl border border-dashed border-wcsNavy-300 dark:border-slate-700 bg-wcsNavy-100/50 dark:bg-wcsNavy-950/50 p-3 sm:p-4"
          data-preview-card="true"
        >
          <EventCard
            event={event}
            allEvents={[]}
            onOpenCalendarMenu={() => {}}
          />
        </div>
      )}
    </div>
  );
}
