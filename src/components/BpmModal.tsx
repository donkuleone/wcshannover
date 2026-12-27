import { getCurrentPublicLocale, pickPublic } from '../lib/i18n.ts';
import { BpmCounter, getWcsTempoMeta } from './BpmCounter.tsx';

export { getWcsTempoMeta };

interface BpmModalProps {
  open: boolean;
  onClose: () => void;
}

export function BpmModal({ open, onClose }: BpmModalProps) {
  if (!open) return null;
  const pubLocale = getCurrentPublicLocale();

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
              {pickPublic(
                { de: 'BPM-Zähler', en: 'BPM Counter', fr: 'Compteur BPM', pl: 'Licznik BPM' },
                pubLocale,
              )}
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {pickPublic(
                {
                  de: 'Tippe im Takt der Musik auf die Fläche.',
                  en: 'Tap the pad to the beat of the music.',
                  fr: 'Tapez sur la zone au rythme de la musique.',
                  pl: 'Stukaj w panel w rytm muzyki.',
                },
                pubLocale,
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickPublic(
              {
                de: 'BPM-Zähler schließen',
                en: 'Close BPM counter',
                fr: 'Fermer le compteur BPM',
                pl: 'Zamknij licznik BPM',
              },
              pubLocale,
            )}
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
