import { useState } from 'preact/hooks';
import { compressFlyerImage, type CompressedFlyerResult } from '../lib/flyerUpload.ts';
import type { Locale } from '../lib/i18n.ts';

interface FlyerDropzoneProps {
  locale: Locale;
  value: CompressedFlyerResult | null;
  onChange: (next: CompressedFlyerResult | null) => void;
  disabled?: boolean;
}

export function FlyerDropzone({ locale, value, onChange, disabled = false }: FlyerDropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isEn = locale === 'en';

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
          : isEn
            ? 'Could not process image.'
            : 'Bild konnte nicht verarbeitet werden.',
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
          {isEn ? 'Or upload a flyer / screenshot (optional)' : 'Oder Flyer / Screenshot hochladen (optional)'}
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
            alt={isEn ? 'Flyer preview' : 'Flyer-Vorschau'}
            class="h-20 w-16 object-cover rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white shrink-0"
          />
          <div class="flex-1 min-w-0 text-xs space-y-1">
            <p class="font-bold text-wcsNavy-900 dark:text-white">
              {isEn ? 'Flyer attached' : 'Flyer angehängt'}
            </p>
            <p class="text-[11px] text-wcsNavy-600 dark:text-slate-300 leading-snug">
              {isEn
                ? 'Automatically compressed and deleted after review.'
                : 'Wird komprimiert gespeichert und nach der Prüfung automatisch wieder gelöscht.'}
            </p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(null)}
            class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 cursor-pointer shrink-0 disabled:opacity-50"
          >
            {isEn ? 'Remove' : 'Entfernen'}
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
              ? isEn
                ? 'Compressing image…'
                : 'Bild wird komprimiert…'
              : isEn
                ? 'Drag & drop flyer here, click to pick, or paste (Ctrl+V)'
                : 'Flyer hierher ziehen, auswählen oder einfügen (Strg+V)'}
          </span>
          <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
            {isEn
              ? 'JPEG, PNG or WebP · automatically shrunk & deleted after review'
              : 'JPEG, PNG oder WebP · wird automatisch verkleinert & nach der Prüfung gelöscht'}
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
