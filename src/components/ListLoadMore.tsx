import type { Locale } from '../lib/i18n.ts';

export const LIST_PAGE_SIZE = 50;

interface ListLoadMoreProps {
  total: number;
  visible: number;
  locale: Locale;
  pageSize?: number;
  onLoadMore: () => void;
  onShowAll: () => void;
}

export function ListLoadMore({
  total,
  visible,
  locale,
  pageSize = LIST_PAGE_SIZE,
  onLoadMore,
  onShowAll,
}: ListLoadMoreProps) {
  if (total <= visible) return null;

  const remaining = total - visible;
  const nextStep = Math.min(pageSize, remaining);
  const isEn = locale === 'en';

  return (
    <div
      data-list-load-more="true"
      class="mt-4 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 pt-3 border-t border-wcsNavy-200/70 dark:border-slate-700/70"
    >
      <span class="text-xs font-medium text-wcsNavy-600 dark:text-slate-400">
        {isEn ? `Showing ${visible} of ${total}` : `${visible} von ${total} angezeigt`}
      </span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          onClick={onLoadMore}
          class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 hover:bg-wcsPink-600 dark:hover:bg-wcsPink-500 dark:hover:text-white transition-colors shadow-xs cursor-pointer"
        >
          {isEn ? `Show ${nextStep} more` : `Weitere ${nextStep} anzeigen`}
        </button>
        {remaining > pageSize && (
          <button
            type="button"
            onClick={onShowAll}
            class="px-3 py-2 rounded-xl text-xs font-semibold text-wcsNavy-700 dark:text-slate-300 bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
          >
            {isEn ? `Show all (${total})` : `Alle anzeigen (${total})`}
          </button>
        )}
      </div>
    </div>
  );
}
