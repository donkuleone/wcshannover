import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import type { ProEditCategory, ProEditRequestRecord, ProEditStatus } from '../lib/proEditRequests.ts';

interface ProRequestsPayload {
  ok: boolean;
  today: string;
  counts: {
    awaiting_confirmation: number;
    pending: number;
    done: number;
    rejected: number;
    total: number;
  };
  limits: {
    ipDailyLimit: number;
    globalDailyLimit: number;
    emailDailyLimit: number;
    tokenTtlHours: number;
    globalUsedToday: number;
    ipBucketsToday: number;
    emailBucketsToday: number;
  };
  requests: ProEditRequestRecord[];
}

interface AdminProRequestsProps {
  fetchJson: <T>(url: string, init?: RequestInit) => Promise<T>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

type FilterStatus = 'all' | ProEditStatus;

const CATEGORY_LABELS: Record<ProEditCategory, string> = {
  division: 'WSDC-Division',
  bio: 'Bio / Tagline / Fokus',
  homeBase: 'Heimatbasis / Tanzschule',
  source: 'Quelle / Link',
  other: 'Sonstiges',
  remove: 'Löschantrag',
};

const STATUS_LABELS: Record<ProEditStatus, string> = {
  awaiting_confirmation: 'Wartet auf Bestätigung',
  pending: 'Offen',
  done: 'Erledigt',
  rejected: 'Abgelehnt',
};

function getStatusBadgeClass(status: ProEditStatus): string {
  switch (status) {
    case 'awaiting_confirmation':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    case 'pending':
      return 'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 border-wcsPink-500/30';
    case 'done':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'rejected':
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
  }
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

export function AdminProRequests({ fetchJson, onFeedback }: AdminProRequestsProps) {
  const [data, setData] = useState<ProRequestsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await fetchJson<ProRequestsPayload>('/api/admin/pro-requests');
      setData(payload);
      setNotes((prev) => {
        const next = { ...prev };
        for (const r of payload.requests || []) {
          if (next[r.id] === undefined) next[r.id] = r.adminNote || '';
        }
        return next;
      });
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Pro-Anfragen konnten nicht geladen werden.'), true);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, onFeedback]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredRequests = useMemo(() => {
    const list = data?.requests || [];
    if (filterStatus === 'all') return list;
    return list.filter((r) => r.status === filterStatus);
  }, [data, filterStatus]);

  const updateStatus = async (req: ProEditRequestRecord, status: 'pending' | 'done' | 'rejected') => {
    setBusyId(req.id);
    try {
      await fetchJson('/api/admin/pro-requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: req.id,
          status,
          adminNote: notes[req.id] ?? req.adminNote ?? '',
        }),
      });
      onFeedback(ta('Status für "{name}" aktualisiert.', { name: req.proName }));
      await load();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Aktualisierung fehlgeschlagen.'), true);
    } finally {
      setBusyId(null);
    }
  };

  const deleteRequest = async (req: ProEditRequestRecord) => {
    setBusyId(req.id);
    try {
      await fetchJson(`/api/admin/pro-requests?id=${encodeURIComponent(req.id)}`, {
        method: 'DELETE',
      });
      onFeedback(ta('Pro-Anfrage gelöscht.'));
      await load();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Löschen fehlgeschlagen.'), true);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section class="space-y-5">
      {/* Limit- & Schutz-Einstellungen */}
      <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 space-y-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
              {ta('Aktuelle Schutz- & Rate-Limit-Einstellungen (Pro-Radar)')}
            </h2>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
              {ta('Löschanträge erfordern Double-Opt-In per E-Mail; Zähler speichern nur SHA-256-Hashes mit Tages-Salt.')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            class="px-3 py-1.5 rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500/60 cursor-pointer disabled:opacity-50"
          >
            {ta('Aktualisieren')}
          </button>
        </div>

        {data?.limits ? (
          <>
            <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
              <div class="rounded-xl bg-white dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3">
                <div class="text-wcsNavy-500 dark:text-slate-400">{ta('IP-Limit / Tag')}</div>
                <div class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {data.limits.ipDailyLimit}
                </div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {ta('{count} aktive IPs heute', { count: data.limits.ipBucketsToday })}
                </div>
              </div>
              <div class="rounded-xl bg-white dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3">
                <div class="text-wcsNavy-500 dark:text-slate-400">{ta('E-Mail-Limit / Tag')}</div>
                <div class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {data.limits.emailDailyLimit}
                </div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {ta('{count} Adressen heute', { count: data.limits.emailBucketsToday })}
                </div>
              </div>
              <div class="rounded-xl bg-white dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3">
                <div class="text-wcsNavy-500 dark:text-slate-400">{ta('Globales Limit / Tag')}</div>
                <div class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {data.limits.globalUsedToday} / {data.limits.globalDailyLimit}
                </div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {ta('Heute (UTC):')} {data.today}
                </div>
              </div>
              <div class="rounded-xl bg-white dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3">
                <div class="text-wcsNavy-500 dark:text-slate-400">{ta('Token-Gültigkeit')}</div>
                <div class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {data.limits.tokenTtlHours} h
                </div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {ta('Double-Opt-In Link')}
                </div>
              </div>
              <div class="rounded-xl bg-white dark:bg-wcsNavy-900/80 border border-wcsNavy-200/80 dark:border-slate-700/70 p-3">
                <div class="text-wcsNavy-500 dark:text-slate-400">{ta('Deduplizierung')}</div>
                <div class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {ta('Aktiv')}
                </div>
                <div class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {ta('1 offener Antrag / E-Mail + Pro')}
                </div>
              </div>
            </div>
            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
              {ta('Anpassbar über Env-Variablen:')}{' '}
              <code>PRO_EDIT_IP_DAILY_LIMIT</code>, <code>PRO_REMOVAL_EMAIL_DAILY_LIMIT</code>,{' '}
              <code>PRO_EDIT_GLOBAL_DAILY_LIMIT</code>, <code>PRO_REMOVAL_TOKEN_TTL_HOURS</code>
            </p>
          </>
        ) : loading ? (
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">{ta('Lade Einstellungen…')}</p>
        ) : null}
      </div>

      {/* Filter-Pills */}
      <div class="flex flex-wrap items-center gap-2">
        {(
          [
            { id: 'all', label: ta('Alle'), count: data?.counts.total ?? 0 },
            { id: 'pending', label: ta('Offen'), count: data?.counts.pending ?? 0 },
            {
              id: 'awaiting_confirmation',
              label: ta('Wartet auf Bestätigung'),
              count: data?.counts.awaiting_confirmation ?? 0,
            },
            { id: 'done', label: ta('Erledigt'), count: data?.counts.done ?? 0 },
            { id: 'rejected', label: ta('Abgelehnt'), count: data?.counts.rejected ?? 0 },
          ] as const
        ).map((pill) => (
          <button
            key={pill.id}
            type="button"
            onClick={() => setFilterStatus(pill.id)}
            class={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
              filterStatus === pill.id
                ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                : 'bg-white dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-200 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60'
            }`}
          >
            {pill.label} ({pill.count})
          </button>
        ))}
      </div>

      {/* Anfragen-Liste */}
      {loading && !data ? (
        <p class="text-sm text-wcsNavy-500 dark:text-slate-400">{ta('Lade Pro-Anfragen…')}</p>
      ) : filteredRequests.length === 0 ? (
        <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-6 text-center text-sm text-wcsNavy-600 dark:text-slate-300">
          {ta('Keine Pro-Anfragen in dieser Ansicht.')}
        </div>
      ) : (
        <div class="space-y-3">
          {filteredRequests.map((req) => {
            const isRemoval = req.category === 'remove';
            const isAwaiting = req.status === 'awaiting_confirmation';
            const busy = busyId === req.id;
            return (
              <article
                key={req.id}
                class="rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-4 sm:p-5 space-y-3"
              >
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div class="space-y-1">
                    <div class="flex flex-wrap items-center gap-2">
                      <a
                        href={`https://sugarpush.dance/de/pros/${encodeURIComponent(req.proSlug)}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white hover:text-wcsPink-500"
                      >
                        {req.proName} ↗
                      </a>
                      <span
                        class={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                          isRemoval
                            ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30'
                            : 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30'
                        }`}
                      >
                        {ta(CATEGORY_LABELS[req.category] || 'Sonstiges')}
                      </span>
                      <span
                        class={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${getStatusBadgeClass(req.status)}`}
                      >
                        {ta(STATUS_LABELS[req.status])}
                      </span>
                    </div>
                    <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                      {ta('Eingegangen:')} {formatDateTime(req.createdAt)}
                      {req.confirmedAt && ` · ${ta('Bestätigt:')} ${formatDateTime(req.confirmedAt)}`}
                      {isAwaiting && req.tokenExpiresAt && ` · ${ta('Läuft ab:')} ${formatDateTime(req.tokenExpiresAt)}`}
                    </p>
                  </div>
                  <code class="text-[11px] text-wcsNavy-400 dark:text-slate-500">{req.id}</code>
                </div>

                <p class="text-sm text-wcsNavy-800 dark:text-slate-100 whitespace-pre-line bg-wcsNavy-50/70 dark:bg-wcsNavy-900/60 rounded-xl p-3 border border-wcsNavy-100 dark:border-slate-700/60">
                  {req.message}
                </p>

                <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-wcsNavy-600 dark:text-slate-300">
                  {req.email && (
                    <span>
                      <strong>{ta('E-Mail:')}</strong> {req.email}
                    </span>
                  )}
                  {req.sourceUrl && (
                    <a
                      href={req.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      class="text-wcsPink-600 dark:text-wcsPink-400 hover:underline font-semibold"
                    >
                      {ta('Quelle / Link öffnen ↗')}
                    </a>
                  )}
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-1 border-t border-wcsNavy-100 dark:border-slate-700/60">
                  <input
                    type="text"
                    value={notes[req.id] ?? ''}
                    onInput={(e) =>
                      setNotes((prev) => ({
                        ...prev,
                        [req.id]: (e.target as HTMLInputElement).value,
                      }))
                    }
                    placeholder={ta('Interne Notiz (optional)…')}
                    class="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs text-wcsNavy-900 dark:text-white"
                  />
                  {req.status !== 'done' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updateStatus(req, 'done')}
                      class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {ta('Als erledigt markieren')}
                    </button>
                  )}
                  {req.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updateStatus(req, 'rejected')}
                      class="px-3 py-1.5 rounded-xl bg-slate-600 hover:bg-slate-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {ta('Ablehnen')}
                    </button>
                  )}
                  {(req.status === 'done' || req.status === 'rejected') && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void updateStatus(req, 'pending')}
                      class="px-3 py-1.5 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-700 hover:bg-wcsNavy-200 dark:hover:bg-wcsNavy-600 disabled:opacity-50 text-wcsNavy-800 dark:text-white text-xs font-bold cursor-pointer"
                    >
                      {ta('Wieder öffnen')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void deleteRequest(req)}
                    class="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-50 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer"
                  >
                    {ta('Eintrag löschen')}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
