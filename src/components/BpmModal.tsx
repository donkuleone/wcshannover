import { getCurrentLocale } from '../lib/i18n.ts';
import { BpmCounter, getWcsTempoMeta } from './BpmCounter.tsx';

export { getWcsTempoMeta };

interface BpmModalProps {
  open: boolean;
  onClose: () => void;
}

export function BpmModal({ open, onClose }: BpmModalProps) {
  if (!open) return null;
  const locale = getCurrentLocale();

  return (
    <div
      id="bpm-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="bpm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-md rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 id="bpm-modal-title" class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              {locale === 'en' ? 'BPM Counter' : 'BPM-Zähler'}
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {locale === 'en'
                ? 'Tap the pad to the beat of the music.'
                : 'Tippe im Takt der Musik auf die Fläche.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={locale === 'en' ? 'Close BPM counter' : 'BPM-Zähler schließen'}
            class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <BpmCounter active={open} variant="modal" onEscape={onClose} showStandaloneLink />
      </div>
    </div>
  );
}
