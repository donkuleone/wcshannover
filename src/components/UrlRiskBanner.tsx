import type { FieldsRisk } from '../lib/urlRisk.ts';
import { ta, translateRiskReason } from '../lib/adminI18n.ts';

/**
 * Markierung für Phishing-Verdacht (`suspicious`) bzw. Hinweise (`notice`) aus der Offline-Heuristik
 * `src/lib/urlRisk.ts`. Verdächtige URLs werden bewusst NICHT als Link dargestellt (kein versehentlicher Klick).
 */
export function UrlRiskBanner({ risk, compact = false }: { risk?: FieldsRisk | null; compact?: boolean }) {
  if (!risk || risk.level === 'none' || !risk.findings || risk.findings.length === 0) return null;
  const suspicious = risk.level === 'suspicious';
  return (
    <div
      role={suspicious ? 'alert' : 'note'}
      class={`mt-2 rounded-xl border p-3 text-xs space-y-1.5 ${
        suspicious
          ? 'border-rose-400 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-100'
          : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-100'
      }`}
    >
      <div class="font-bold">
        {suspicious ? ta('⚠ Phishing-Verdacht – bitte genau prüfen (wird nie automatisch live geschaltet)') : ta('Link-Hinweis')}
      </div>
      {!compact && (
        <ul class="space-y-1">
          {risk.findings.map((f, idx) => (
            <li key={`${f.field}-${idx}`}>
              <span class="font-semibold">{f.field}:</span>{' '}
              {f.level === 'suspicious' ? (
                <code class="break-all select-all rounded bg-white/70 dark:bg-black/30 px-1">{f.url}</code>
              ) : (
                <a
                  href={/^https?:\/\//i.test(f.url) ? f.url : `https://${f.url}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  class="underline break-all"
                >
                  {f.url}
                </a>
              )}
              <span class="opacity-80"> – {f.reasons.map((r) => translateRiskReason(r)).join('; ')}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
