import { useCallback, useEffect, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import type { EmbedStatsSummary } from '../lib/embedStats.ts';

interface AdminEmbedStatsPayload extends EmbedStatsSummary {
  ok: boolean;
}

interface AdminEmbedStatsProps {
  fetchJson: <T>(url: string, init?: RequestInit) => Promise<T>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function variantLabel(variant: string): string {
  switch (variant) {
    case 'nudge':
      return ta('Nudge (alles)');
    case 'nudge:tickets':
      return ta('Nudge (Tickets)');
    case 'nudge:partners':
      return ta('Nudge (Partner)');
    default:
      return ta('Board (Liste)');
  }
}

export function AdminEmbedStats({ fetchJson, onFeedback }: AdminEmbedStatsProps) {
  const [data, setData] = useState<AdminEmbedStatsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [showInternal, setShowInternal] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await fetchJson<AdminEmbedStatsPayload>('/api/admin/embed-stats');
      setData(payload);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Fehler beim Laden der Embed-Statistiken.'), true);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, onFeedback]);

  useEffect(() => {
    void load();
  }, [load]);

  const entries = (data?.entries ?? []).filter((entry) => showInternal || !entry.isInternal);
  const hasInternal = (data?.entries ?? []).some((entry) => entry.isInternal);

  return (
    <section
      class="rounded-2xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-4 shadow-sm"
      data-admin-embed-stats
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm sm:text-base font-bold text-wcsNavy-900 dark:text-white">
            {ta('Embed-Nutzung (anonym)')}
          </h3>
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {ta('Tageszähler pro Domain und Event – ohne Cookies, IPs oder Pfade.')}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          {hasInternal && (
            <label class="inline-flex items-center gap-1.5 text-xs text-wcsNavy-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showInternal}
                onChange={(e) => setShowInternal((e.target as HTMLInputElement).checked)}
                class="rounded border-slate-300"
              />
              {ta('Eigene Domains & Tests anzeigen')}
            </label>
          )}
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            class="px-3 py-1.5 rounded-lg text-xs font-semibold border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-800 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-700 disabled:opacity-50"
          >
            {ta('Aktualisieren')}
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div class="rounded-xl bg-wcsNavy-50/80 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/70 dark:border-slate-700/70 p-3">
          <div class="text-[11px] font-semibold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
            {ta('Aufrufe (7 Tage)')}
          </div>
          <div class="mt-1 text-xl font-extrabold text-wcsNavy-900 dark:text-white">
            {loading ? '…' : data?.views7d ?? 0}
          </div>
        </div>
        <div class="rounded-xl bg-wcsNavy-50/80 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/70 dark:border-slate-700/70 p-3">
          <div class="text-[11px] font-semibold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
            {ta('Aufrufe (30 Tage)')}
          </div>
          <div class="mt-1 text-xl font-extrabold text-wcsNavy-900 dark:text-white">
            {loading ? '…' : data?.views30d ?? 0}
          </div>
        </div>
        <div class="rounded-xl bg-wcsNavy-50/80 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/70 dark:border-slate-700/70 p-3">
          <div class="text-[11px] font-semibold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
            {ta('Fremde Domains')}
          </div>
          <div class="mt-1 text-xl font-extrabold text-wcsNavy-900 dark:text-white">
            {loading ? '…' : data?.externalHosts ?? 0}
          </div>
        </div>
        <div class="rounded-xl bg-wcsNavy-50/80 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/70 dark:border-slate-700/70 p-3">
          <div class="text-[11px] font-semibold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
            {ta('Klicks (30 Tage)')}
          </div>
          <div class="mt-1 text-xl font-extrabold text-teal-600 dark:text-teal-300">
            {loading ? '…' : data?.clicks30d ?? 0}
          </div>
        </div>
      </div>

      {!loading && (data?.variantTotals?.length ?? 0) > 0 && (
        <div class="flex flex-wrap items-center gap-2 text-xs" data-admin-embed-variants>
          <span class="font-semibold text-wcsNavy-500 dark:text-slate-400">
            {ta('Darstellungsformen (30 Tage, extern):')}
          </span>
          {data?.variantTotals.map((v) => (
            <span
              key={v.variant}
              class="px-2 py-1 rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-50/70 dark:bg-wcsNavy-800/70 text-wcsNavy-800 dark:text-slate-200"
            >
              {variantLabel(v.variant)}: <b>{v.views30d}</b> {ta('Views')} · <b>{v.clicks30d}</b> {ta('Klicks')}
            </span>
          ))}
        </div>
      )}

      {loading ? (
        <div class="text-xs text-wcsNavy-500 dark:text-slate-400 py-2">
          {ta('Lade Embed-Statistiken…')}
        </div>
      ) : entries.length === 0 ? (
        <div class="rounded-xl border border-dashed border-wcsNavy-200 dark:border-slate-700 p-4 text-xs text-wcsNavy-500 dark:text-slate-400">
          {ta('Noch keine externen Embed-Aufrufe erfasst.')}
          {hasInternal && !showInternal && (
            <span>
              {' '}
              {ta('Interne/Test-Aufrufe (30 Tage): {count}', { count: data?.internalViews30d ?? 0 })}
            </span>
          )}
        </div>
      ) : (
        <div class="overflow-x-auto">
          <table class="w-full text-left text-xs border-collapse">
            <thead>
              <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-500 dark:text-slate-400">
                <th class="py-2 pr-3 font-semibold">{ta('Domain')}</th>
                <th class="py-2 pr-3 font-semibold">{ta('Event')}</th>
                <th class="py-2 pr-3 font-semibold text-right">{ta('Views (7 T.)')}</th>
                <th class="py-2 pr-3 font-semibold text-right">{ta('Views (30 T.)')}</th>
                <th class="py-2 pr-3 font-semibold text-right">{ta('Klicks (30 T.)')}</th>
                <th class="py-2 pr-3 font-semibold">{ta('Darstellung')}</th>
                <th class="py-2 pr-3 font-semibold">{ta('Modus')}</th>
                <th class="py-2 font-semibold">{ta('Zuletzt gesehen')}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-wcsNavy-100 dark:divide-slate-800">
              {entries.map((entry) => (
                <tr key={`${entry.embedHost}::${entry.eventId}`} class="hover:bg-wcsNavy-50/50 dark:hover:bg-wcsNavy-800/40">
                  <td class="py-2 pr-3 font-mono text-[11px] text-wcsNavy-900 dark:text-slate-100 whitespace-nowrap">
                    {entry.embedHost}
                    {entry.isInternal && (
                      <span class="ml-1.5 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-sans font-semibold text-slate-600 dark:text-slate-300">
                        {ta('intern')}
                      </span>
                    )}
                  </td>
                  <td class="py-2 pr-3 text-wcsNavy-700 dark:text-slate-300">
                    <div class="font-medium">{entry.eventTitle || entry.eventId}</div>
                    {entry.eventTitle && (
                      <div class="font-mono text-[10px] text-wcsNavy-400 dark:text-slate-500">
                        {entry.eventId}
                      </div>
                    )}
                  </td>
                  <td class="py-2 pr-3 text-right tabular-nums">{entry.views7d}</td>
                  <td class="py-2 pr-3 text-right tabular-nums font-semibold">{entry.views30d}</td>
                  <td class="py-2 pr-3 text-right tabular-nums text-teal-700 dark:text-teal-300">
                    {entry.clicks30d}
                  </td>
                  <td class="py-2 pr-3 text-[11px] text-wcsNavy-700 dark:text-slate-300">
                    {entry.variants.length === 0
                      ? '—'
                      : entry.variants.map((v) => (
                          <div key={v.variant} class="whitespace-nowrap">
                            {variantLabel(v.variant)}: {v.views30d} / {v.clicks30d}
                          </div>
                        ))}
                  </td>
                  <td class="py-2 pr-3 font-mono text-[11px] text-wcsNavy-500 dark:text-slate-400">
                    {entry.lastMode}
                  </td>
                  <td class="py-2 text-wcsNavy-500 dark:text-slate-400 whitespace-nowrap">
                    {formatDateTime(entry.lastSeenAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
