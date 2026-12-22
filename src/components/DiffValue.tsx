import { computeWordDiff, shouldUseWordDiff } from '../lib/wordDiff.ts';

interface DiffValueProps {
  before: string;
  after: string;
}

/**
 * Rendert ein Vorher/Nachher-Diff kompakt für kurze Felder (`Vorher → Nachher`)
 * und als Inline-Wort-Diff für längere bzw. mehrzeilige Texte.
 */
export function DiffValue({ before, after }: DiffValueProps) {
  if (shouldUseWordDiff(before, after)) {
    const parts = computeWordDiff(before, after);
    return (
      <span class="whitespace-pre-wrap break-words leading-relaxed" data-word-diff="true">
        {parts.map((part, idx) => {
          if (part.type === 'removed') {
            return (
              <del
                key={idx}
                class="bg-rose-500/15 text-rose-800 dark:text-rose-200 line-through rounded px-0.5"
              >
                {part.value}
              </del>
            );
          }
          if (part.type === 'added') {
            return (
              <ins
                key={idx}
                class="bg-emerald-500/20 text-emerald-900 dark:text-emerald-200 no-underline font-semibold rounded px-0.5"
              >
                {part.value}
              </ins>
            );
          }
          return (
            <span key={idx} class="text-wcsNavy-600/85 dark:text-slate-400">
              {part.value}
            </span>
          );
        })}
      </span>
    );
  }

  return (
    <span class="break-words">
      <span class="line-through opacity-70">{before || '—'}</span>{' '}
      <span aria-hidden="true">→</span>{' '}
      <span class="font-semibold text-emerald-700 dark:text-emerald-300">{after || '—'}</span>
    </span>
  );
}
