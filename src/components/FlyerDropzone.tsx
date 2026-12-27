import { useState } from 'preact/hooks';
import { compressFlyerImage, type CompressedFlyerResult } from '../lib/flyerUpload.ts';
import { getCurrentPublicLocale, pickPublic, type Locale } from '../lib/i18n.ts';

interface FlyerDropzoneProps {
  locale: Locale;
  value: CompressedFlyerResult | null;
  onChange: (next: CompressedFlyerResult | null) => void;
  disabled?: boolean;
}

export function FlyerDropzone({ value, onChange, disabled = false }: FlyerDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pubLocale = getCurrentPublicLocale();

  const processFile = async (file: File | undefined | null) => {
    if (!file || disabled) return;
    setError(null);
    setCompressing(true);
    try {
      const compressed = await compressFlyerImage(file);
      onChange(compressed);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : pickPublic(
              {
                de: 'Bild konnte nicht verarbeitet werden.',
                en: 'Could not process image.',
                fr: 'Impossible de traiter l’image.',
                pl: 'Nie udało się przetworzyć obrazu.',
              },
              pubLocale,
            ),
      );
    } finally {
      setCompressing(false);
    }
  };

  const handlePaste = (e: ClipboardEvent) => {
    if (disabled) return;
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          e.preventDefault();
          void processFile(file);
          return;
        }
      }
    }
  };

  return (
    <div class="space-y-1.5" onPaste={handlePaste}>
      <div class="flex items-baseline justify-between gap-2">
        <span class="block text-xs font-semibold text-wcsNavy-900 dark:text-white">
          {pickPublic(
            {
              de: 'Oder Flyer / Screenshot hochladen (optional)',
              en: 'Or upload a flyer / screenshot (optional)',
              fr: 'Ou importez un flyer / une capture d’écran (optionnel)',
              pl: 'Lub prześlij ulotkę / zrzut ekranu (opcjonalnie)',
            },
            pubLocale,
          )}
        </span>
        {value && (
          <span class="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {Math.round(value.sizeBytes / 1024)} KB
          </span>
        )}
      </div>

      {value ? (
        <div class="flex items-center gap-3 p-3 rounded-xl border border-emerald-500/40 bg-emerald-50/60 dark:bg-emerald-950/30">
          <img
            src={value.dataUrl}
            alt={pickPublic(
              {
                de: 'Flyer-Vorschau',
                en: 'Flyer preview',
                fr: 'Aperçu du flyer',
                pl: 'Podgląd ulotki',
              },
              pubLocale,
            )}
            class="h-20 w-16 object-cover rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div class="flex-1 min-w-0 text-xs space-y-1">
            <p class="font-bold text-wcsNavy-900 dark:text-white">
              {pickPublic(
                {
                  de: 'Flyer angehängt',
                  en: 'Flyer attached',
                  fr: 'Flyer joint',
                  pl: 'Załączono ulotkę',
                },
                pubLocale,
              )}
            </p>
            <p class="text-[11px] text-wcsNavy-600 dark:text-slate-300 leading-snug">
              {pickPublic(
                {
                  de: 'Wird komprimiert gespeichert und nach der Prüfung automatisch wieder gelöscht.',
                  en: 'Automatically compressed and deleted after review.',
                  fr: 'Compressé automatiquement et supprimé après vérification.',
                  pl: 'Automatycznie kompresowana i usuwana po weryfikacji.',
                },
                pubLocale,
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 cursor-pointer shrink-0 disabled:opacity-50"
          >
            {pickPublic(
              { de: 'Entfernen', en: 'Remove', fr: 'Supprimer', pl: 'Usuń' },
              pubLocale,
            )}
          </button>
        </div>
      ) : (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer?.files?.[0];
            void processFile(file);
          }}
          class={`flex flex-col items-center justify-center gap-1 p-4 rounded-xl border-2 border-dashed text-center transition-colors cursor-pointer ${
            dragging
              ? 'border-wcsPink-500 bg-wcsPink-500/10'
              : 'border-wcsNavy-300 dark:border-slate-600 bg-wcsNavy-50/70 dark:bg-wcsNavy-900/50 hover:border-wcsPink-400 dark:hover:border-wcsPink-500/70'
          } ${disabled || compressing ? 'opacity-60 pointer-events-none' : ''}`}
        >
          <span class="text-xs font-bold text-wcsNavy-900 dark:text-white">
            {compressing
              ? pickPublic(
                  {
                    de: 'Bild wird komprimiert…',
                    en: 'Compressing image…',
                    fr: 'Compression de l’image…',
                    pl: 'Kompresowanie obrazu…',
                  },
                  pubLocale,
                )
              : pickPublic(
                  {
                    de: 'Flyer hierher ziehen, auswählen oder einfügen (Strg+V)',
                    en: 'Drag & drop flyer here, click to pick, or paste (Ctrl+V)',
                    fr: 'Glissez le flyer ici, sélectionnez-le ou collez (Ctrl+V)',
                    pl: 'Przeciągnij ulotkę tutaj, wybierz lub wklej (Ctrl+V)',
                  },
                  pubLocale,
                )}
          </span>
          <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
            {pickPublic(
              {
                de: 'JPEG, PNG oder WebP · wird automatisch verkleinert & nach der Prüfung gelöscht',
                en: 'JPEG, PNG or WebP · automatically shrunk & deleted after review',
                fr: 'JPEG, PNG ou WebP · réduit automatiquement & supprimé après vérification',
                pl: 'JPEG, PNG lub WebP · automatycznie zmniejszana i usuwana po weryfikacji',
              },
              pubLocale,
            )}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            class="sr-only"
            disabled={disabled || compressing}
            onChange={(e) => {
              const input = e.currentTarget as HTMLInputElement;
              const file = input.files?.[0];
              input.value = '';
              void processFile(file);
            }}
          />
        </label>
      )}

      {error && (
        <p class="text-[11px] font-semibold text-rose-600 dark:text-rose-400">{error}</p>
      )}
    </div>
  );
}
