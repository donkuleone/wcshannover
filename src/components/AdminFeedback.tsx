import { useCallback, useEffect, useState } from 'preact/hooks';
import {
  FEEDBACK_CATEGORIES,
  FEEDBACK_CATEGORY_LABELS,
  FEEDBACK_SEVERITY_LABELS,
  FEEDBACK_STATUS_LABELS,
  type FeedbackCategory,
  type FeedbackSeverity,
  type FeedbackStatus,
  type RunFeedbackRow,
} from '../lib/runFeedback.ts';
import { ta } from '../lib/adminI18n.ts';
import { getBcp47Locale, getCurrentLocale } from '../lib/i18n.ts';

type FetchJson = <T>(url: string, init?: RequestInit, timeoutMs?: number) => Promise<T>;

interface FeedbackResponse {
  ok: boolean;
  items: RunFeedbackRow[];
  counts: { open: number; applied: number; dismissed: number };
}

const CARD =
  'rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700';

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return '–';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(getBcp47Locale(getCurrentLocale()), {
    timeZone: 'Europe/Berlin',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function severityBadgeClass(sev: FeedbackSeverity): string {
  if (sev === 'wichtig') return 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200';
  if (sev === 'hinweis') return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200';
  return 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';
}

export function AdminFeedback({ fetchJson }: { fetchJson: FetchJson }) {
  const [statusFilter, setStatusFilter] = useState<FeedbackStatus | 'all'>('open');
  const [categoryFilter, setCategoryFilter] = useState<FeedbackCategory | ''>('');
  const [items, setItems] = useState<RunFeedbackRow[]>([]);
  const [counts, setCounts] = useState<{ open: number; applied: number; dismissed: number }>({
    open: 0,
    applied: 0,
    dismissed: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = new URLSearchParams({ status: statusFilter, limit: '100' });
      if (categoryFilter) qs.set('category', categoryFilter);
      const res = await fetchJson<FeedbackResponse>(`/api/admin/feedback?${qs.toString()}`);
      setItems(res.items || []);
      setCounts(res.counts || { open: 0, applied: 0, dismissed: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : ta('Fehler beim Laden des Feedbacks.'));
    } finally {
      setLoading(false);
    }
  }, [fetchJson, statusFilter, categoryFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const setItemStatus = async (id: number, status: FeedbackStatus) => {
    setBusyId(id);
    setError(null);
    try {
      await fetchJson('/api/admin/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, status }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : ta('Fehler beim Aktualisieren des Feedbacks.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div class={`${CARD} p-4 space-y-3`} data-testid="admin-feedback-panel">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-xs font-bold text-wcsNavy-900 dark:text-white">
            {ta('Automation-Feedback & Prompt-Verbesserungen ({n})', { n: counts.open })}
          </h3>
          <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
            {ta('Strukturierte Hinweise, neue Quellen, Regel-Lücken und Auffälligkeiten aus geplanten Läufen.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          class="rounded-full border border-wcsNavy-200 dark:border-slate-700 px-3 py-1 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-200 hover:bg-white dark:hover:bg-wcsNavy-900 cursor-pointer"
        >
          {ta('Aktualisieren')}
        </button>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        {(['open', 'applied', 'dismissed', 'all'] as const).map((s) => {
          const active = statusFilter === s;
          const label =
            s === 'all'
              ? ta('Alle')
              : `${ta(FEEDBACK_STATUS_LABELS[s])} (${counts[s]})`;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              class={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                active
                  ? 'bg-wcsPink-600 text-white'
                  : 'bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          );
        })}

        <select
          aria-label={ta('Kategorie filtern')}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter((e.currentTarget.value as FeedbackCategory | '') || '')}
          class="ml-auto rounded-full bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 px-3 py-1 text-[11px] text-wcsNavy-700 dark:text-slate-200"
        >
          <option value="">{ta('Alle Kategorien')}</option>
          {FEEDBACK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {ta(FEEDBACK_CATEGORY_LABELS[c])}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <p class="rounded-xl bg-rose-50 dark:bg-rose-900/30 border border-rose-200 dark:border-rose-800 px-3 py-2 text-xs text-rose-800 dark:text-rose-200">
          {error}
        </p>
      )}

      {loading ? (
        <p class="text-xs text-wcsNavy-500 dark:text-slate-400">{ta('Lade Feedback…')}</p>
      ) : items.length === 0 ? (
        <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
          {ta('Keine Feedback-Einträge für diesen Filter.')}
        </p>
      ) : (
        <ul class="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200/80 dark:border-slate-700 p-3 space-y-1.5 text-xs"
            >
              <div class="flex flex-wrap items-center gap-1.5">
                <span class={`rounded-full px-2 py-0.5 text-[10px] font-bold ${severityBadgeClass(item.severity)}`}>
                  {ta(FEEDBACK_SEVERITY_LABELS[item.severity])}
                </span>
                <span class="rounded-full bg-wcsNavy-100 dark:bg-wcsNavy-800 px-2 py-0.5 text-[10px] font-semibold text-wcsNavy-700 dark:text-slate-200">
                  {ta(FEEDBACK_CATEGORY_LABELS[item.category])}
                </span>
                <span class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                  {item.source}
                </span>
                <span class="ml-auto text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                  {fmtDate(item.created_at)}
                </span>
              </div>

              <p class="font-bold text-wcsNavy-900 dark:text-white">{item.title}</p>

              {item.detail && (
                <p class="text-wcsNavy-700 dark:text-slate-300 whitespace-pre-line">{item.detail}</p>
              )}

              {(item.target_file || item.suggested_change) && (
                <div class="rounded-lg bg-wcsNavy-50 dark:bg-wcsNavy-800/70 border border-wcsNavy-200/70 dark:border-slate-700 px-2.5 py-2 space-y-1">
                  {item.target_file && (
                    <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                      {ta('Zieldatei:')}{' '}<code>{item.target_file}</code>
                    </p>
                  )}
                  {item.suggested_change && (
                    <p class="text-[11px] text-wcsNavy-800 dark:text-slate-200 whitespace-pre-line">
                      <strong>{ta('Vorschlag:')}</strong>{' '}{item.suggested_change}
                    </p>
                  )}
                </div>
              )}

              {item.resolution_note && (
                <p class="text-[11px] text-emerald-700 dark:text-emerald-300">
                  <strong>{ta('Notiz:')}</strong>{' '}{item.resolution_note}
                </p>
              )}

              <div class="flex flex-wrap items-center gap-2 pt-1">
                {item.status !== 'applied' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void setItemStatus(item.id, 'applied')}
                    class="rounded-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 px-3 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    {ta('Als umgesetzt markieren')}
                  </button>
                )}
                {item.status !== 'dismissed' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void setItemStatus(item.id, 'dismissed')}
                    class="rounded-full border border-wcsNavy-200 dark:border-slate-700 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800 disabled:opacity-50 px-3 py-1 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-200 cursor-pointer"
                  >
                    {ta('Verwerfen')}
                  </button>
                )}
                {item.status !== 'open' && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void setItemStatus(item.id, 'open')}
                    class="rounded-full border border-wcsNavy-200 dark:border-slate-700 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800 disabled:opacity-50 px-3 py-1 text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-200 cursor-pointer"
                  >
                    {ta('Wieder öffnen')}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
