import { getCurrentPublicLocale, pickPublic, type Locale } from '../lib/i18n.ts';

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
  pageSize = LIST_PAGE_SIZE,
  onLoadMore,
  onShowAll,
}: ListLoadMoreProps) {
  if (total <= visible) return null;

  const remaining = total - visible;
  const nextStep = Math.min(pageSize, remaining);
  const pubLocale = getCurrentPublicLocale();

  return (
    <div
      data-list-load-more="true"
      class="mt-4 flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-3 pt-3 border-t border-wcsNavy-200/70 dark:border-slate-700/70"
    >
      <span class="text-xs font-medium text-wcsNavy-600 dark:text-slate-400">
        {pickPublic(
          {
            de: `${visible} von ${total} angezeigt`,
            en: `Showing ${visible} of ${total}`,
            fr: `${visible} sur ${total} affichés`,
            pl: `Wyświetlono ${visible} z ${total}`,
          },
          pubLocale,
        )}
      </span>
      <div class="flex items-center gap-2">
        <button
          type="button"
          onClick={onLoadMore}
          class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 hover:bg-wcsPink-600 dark:hover:bg-wcsPink-500 dark:hover:text-white transition-colors shadow-xs cursor-pointer"
        >
          {pickPublic(
            {
              de: `Weitere ${nextStep} anzeigen`,
              en: `Show ${nextStep} more`,
              fr: `Afficher ${nextStep} de plus`,
              pl: `Pokaż jeszcze ${nextStep}`,
            },
            pubLocale,
          )}
        </button>
        {remaining > pageSize && (
          <button
            type="button"
            onClick={onShowAll}
            class="px-3 py-2 rounded-xl text-xs font-semibold text-wcsNavy-700 dark:text-slate-300 bg-wcsNavy-100 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 transition-colors cursor-pointer"
          >
            {pickPublic(
              {
                de: `Alle anzeigen (${total})`,
                en: `Show all (${total})`,
                fr: `Tout afficher (${total})`,
                pl: `Pokaż wszystkie (${total})`,
              },
              pubLocale,
            )}
          </button>
        )}
      </div>
    </div>
  );
}
