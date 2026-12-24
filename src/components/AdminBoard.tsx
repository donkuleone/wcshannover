import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import { getBoardPostBadgeLabel } from '../lib/board.ts';
import { AdminBoardLanding } from './AdminBoardLanding.tsx';
import { AdminEmbedStats } from './AdminEmbedStats.tsx';

interface AdminBoardPost {
  id: string;
  event_id: string;
  board_type: 'ticket' | 'pairup';
  direction: 'offer' | 'seek';
  ticket_kind: '' | 'single' | 'couple_part' | 'couple_both' | 'party';
  role: '' | 'leader' | 'follower' | 'any';
  level: string;
  price: string;
  note: string;
  display_name: string;
  email: string;
  locale: 'de' | 'en';
  status: 'pending' | 'active' | 'paused' | 'done' | 'reported' | 'removed';
  event_end_date: string;
  report_count: number;
  last_report_reason: string;
  last_reported_at: string | null;
  created_at: string;
  updated_at: string;
  event_title?: string | null;
  event_url?: string | null;
}

interface AdminBoardEventStat {
  event_id: string;
  event_title: string | null;
  ticket_offer: number;
  ticket_seek: number;
  pairup_offer: number;
  pairup_seek: number;
  total_done: number;
  total_posts: number;
  total_reports: number;
}

interface AdminBoardPayload {
  ok: boolean;
  counts: {
    total: number;
    active: number;
    paused: number;
    reported: number;
    pending: number;
    removed: number;
  };
  posts: AdminBoardPost[];
  eventStats?: AdminBoardEventStat[];
}

interface AdminBoardProps {
  fetchJson: <T>(url: string, init?: RequestInit) => Promise<T>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

type BoardFilter = 'all' | 'reported' | 'active' | 'paused' | 'pending' | 'closed';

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

function getStatusClass(status: AdminBoardPost['status'], reportCount: number): string {
  if (reportCount > 0 && status === 'active') {
    return 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/35';
  }
  switch (status) {
    case 'active':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30';
    case 'paused':
      return 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30';
    case 'pending':
      return 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-500/30';
    default:
      return 'bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30';
  }
}

function computeBoardCounts(posts: AdminBoardPost[]): AdminBoardPayload['counts'] {
  return {
    total: posts.length,
    active: posts.filter((p) => p.status === 'active').length,
    paused: posts.filter((p) => p.status === 'paused').length,
    reported: posts.filter((p) => p.report_count > 0 && p.status === 'active').length,
    pending: posts.filter((p) => p.status === 'pending').length,
    removed: posts.filter((p) => p.status === 'removed' || p.status === 'done').length,
  };
}

function getInitialBoardFilter(): BoardFilter {
  if (typeof window === 'undefined') return 'all';
  const param = new URLSearchParams(window.location.search).get('filter')?.toLowerCase();
  if (param === 'reported' || param === 'active' || param === 'paused' || param === 'pending' || param === 'closed' || param === 'all') {
    return param;
  }
  return 'all';
}

export function AdminBoard({ fetchJson, onFeedback }: AdminBoardProps) {
  const [data, setData] = useState<AdminBoardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resettingLimits, setResettingLimits] = useState(false);
  const [filter, setFilter] = useState<BoardFilter>(() => getInitialBoardFilter());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await fetchJson<AdminBoardPayload>('/api/admin/board');
      setData(payload);
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Fehler beim Laden der Pinnwand-Einträge.'), true);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, onFeedback]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAction = async (
    id: string,
    action: 'remove' | 'done' | 'pause' | 'restore' | 'delete' | 'resend_link',
  ) => {
    if (action === 'delete' && !window.confirm(ta('Eintrag wirklich endgültig aus D1 löschen?'))) {
      return;
    }
    setBusyId(id);
    try {
      const res = await fetchJson<{ ok: boolean; email?: string; status?: AdminBoardPost['status'] }>('/api/admin/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      if (action === 'resend_link') {
        onFeedback(ta('Verwaltungs-Link wurde erneut an {email} gesendet.', { email: res.email || '—' }));
      } else {
        setData((prev) => {
          if (!prev) return prev;
          if (action === 'delete') {
            const posts = prev.posts.filter((p) => p.id !== id);
            return { ...prev, posts, counts: computeBoardCounts(posts) };
          }
          const statusMap: Record<'remove' | 'done' | 'pause' | 'restore', AdminBoardPost['status']> = {
            remove: 'removed',
            done: 'done',
            pause: 'paused',
            restore: 'active',
          };
          const nextStatus = res.status ?? statusMap[action];
          const nowIso = new Date().toISOString();
          const posts = prev.posts.map((p) =>
            p.id === id
              ? {
                  ...p,
                  status: nextStatus,
                  report_count: nextStatus === 'active' ? 0 : p.report_count,
                  updated_at: nowIso,
                }
              : p,
          );
          return { ...prev, posts, counts: computeBoardCounts(posts) };
        });
        onFeedback(ta('Pinnwand-Eintrag aktualisiert.'));
      }
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Moderation fehlgeschlagen.'), true);
    } finally {
      setBusyId(null);
    }
  };

  const handleResetLimits = async () => {
    if (!window.confirm(ta('Wirklich alle Pinnwand-Rate-Limits in D1 zurücksetzen?'))) {
      return;
    }
    setResettingLimits(true);
    try {
      const res = await fetchJson<{ ok: boolean; deleted: number }>('/api/admin/board-rate-limits', {
        method: 'DELETE',
      });
      onFeedback(
        res.deleted === 1
          ? ta('1 Pinnwand-Limit-Eintrag zurückgesetzt.')
          : ta('{deleted} Pinnwand-Limit-Einträge zurückgesetzt.', { deleted: res.deleted }),
      );
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Zurücksetzen fehlgeschlagen.'), true);
    } finally {
      setResettingLimits(false);
    }
  };

  const filtered = useMemo(() => {
    const posts = data?.posts ?? [];
    if (filter === 'reported') return posts.filter((p) => p.report_count > 0 && p.status === 'active');
    if (filter === 'active') return posts.filter((p) => p.status === 'active');
    if (filter === 'paused') return posts.filter((p) => p.status === 'paused');
    if (filter === 'pending') return posts.filter((p) => p.status === 'pending');
    if (filter === 'closed') return posts.filter((p) => p.status === 'removed' || p.status === 'done');
    return posts;
  }, [data, filter]);

  const counts = data?.counts ?? { total: 0, active: 0, paused: 0, reported: 0, pending: 0, removed: 0 };

  return (
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
            {ta('Pinnwand-Moderation')}
          </h2>
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {ta('Tickets & Anmeldepartner-Gesuche prüfen, Meldegründe sehen und Einträge per Klick entfernen.')}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={resettingLimits}
            onClick={() => void handleResetLimits()}
            class="px-3 py-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300 text-xs font-bold cursor-pointer hover:bg-rose-500/20 disabled:opacity-50"
          >
            {ta('Limits zurücksetzen')}
          </button>
        </div>
      </div>

      <div class="flex flex-wrap gap-2 text-xs">
        {(
          [
            ['all', ta('Alle'), counts.total],
            ['reported', ta('Gemeldet'), counts.reported],
            ['active', ta('Aktiv'), counts.active],
            ['paused', ta('Pausiert'), counts.paused],
            ['pending', ta('Unbestätigt'), counts.pending],
            ['closed', ta('Entfernt / Erledigt'), counts.removed],
          ] as Array<[BoardFilter, string, number]>
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            class={`px-3 py-1.5 rounded-full border font-bold cursor-pointer transition-colors ${
              filter === key
                ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700'
            }`}
          >
            {label} ({count})
          </button>
        ))}
      </div>

      {loading ? (
        <div class="p-6 rounded-2xl border border-wcsNavy-200 dark:border-slate-700 text-xs text-wcsNavy-500 dark:text-slate-400">
          {ta('Lade Pinnwand-Einträge …')}
        </div>
      ) : filtered.length === 0 ? (
        <div class="p-6 rounded-2xl border border-dashed border-wcsNavy-200 dark:border-slate-700 text-xs text-wcsNavy-500 dark:text-slate-400">
          {ta('Keine Pinnwand-Einträge in dieser Ansicht.')}
        </div>
      ) : (
        <div class="space-y-3">
          {filtered.map((post) => {
            const isBusy = busyId === post.id;
            const badgeText = getBoardPostBadgeLabel(
              {
                boardType: post.board_type,
                direction: post.direction,
                ticketKind: post.ticket_kind,
                role: post.role,
              },
              post.locale,
            );
            return (
              <div
                key={post.id}
                class="rounded-2xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 p-4 space-y-2.5"
              >
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex flex-wrap items-center gap-2 text-xs">
                    <span class={`px-2 py-0.5 rounded-full border font-bold ${getStatusClass(post.status, post.report_count)}`}>
                      {post.status}
                    </span>
                    <span class="px-2 py-0.5 rounded-full border border-teal-500/35 bg-teal-500/10 text-teal-700 dark:text-teal-300 font-bold">
                      {badgeText}
                    </span>
                    {post.report_count > 0 && (
                      <span class="px-2 py-0.5 rounded-full border border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300 font-bold">
                        {ta('{count}× gemeldet', { count: post.report_count })}
                      </span>
                    )}
                  </div>
                  <span class="text-[11px] font-mono text-wcsNavy-500 dark:text-slate-400">
                    {post.id} · {formatDateTime(post.created_at)}
                  </span>
                </div>

                {post.report_count > 0 && (
                  <div class="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-800 dark:text-red-200">
                    <strong>{ta('Letzter Meldegrund:')}</strong>{' '}
                    {post.last_report_reason || ta('(kein Grund angegeben)')}
                    {post.last_reported_at && (
                      <span class="opacity-75"> · {formatDateTime(post.last_reported_at)}</span>
                    )}
                  </div>
                )}

                <div class="text-xs text-wcsNavy-800 dark:text-slate-200 space-y-1">
                  <div>
                    <strong>{post.display_name}</strong> ({post.email})
                    {post.price ? ` · ${post.price}` : ''}
                    {post.level ? ` · ${post.level}` : ''}
                    {' · '}
                    {post.event_url ? (
                      <a
                        href={post.event_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={post.event_id}
                        class="font-semibold text-teal-700 dark:text-teal-300 hover:underline"
                      >
                        {post.event_title || post.event_id} ↗
                      </a>
                    ) : (
                      <span title={post.event_id}>{post.event_title || `Event: ${post.event_id}`}</span>
                    )}
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 pt-1">
                  {post.status !== 'removed' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAction(post.id, 'remove')}
                      class="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {ta('Entfernen')}
                    </button>
                  )}
                  {post.status === 'active' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAction(post.id, 'pause')}
                      class="px-3 py-1 rounded-lg border border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {ta('Pausieren')}
                    </button>
                  )}
                  {post.status === 'active' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAction(post.id, 'done')}
                      class="px-3 py-1 rounded-lg border border-wcsNavy-200 dark:border-slate-700 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {ta('Als erledigt markieren')}
                    </button>
                  )}
                  {post.status !== 'active' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAction(post.id, 'restore')}
                      class="px-3 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {ta('Wieder freigeben')}
                    </button>
                  )}
                  {(post.status === 'active' || post.status === 'paused') && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAction(post.id, 'resend_link')}
                      class="px-3 py-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {ta('Link erneut senden')}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleAction(post.id, 'delete')}
                    class="px-3 py-1 rounded-lg text-xs font-semibold text-red-600 dark:text-red-400 underline cursor-pointer disabled:opacity-50"
                  >
                    {ta('Endgültig löschen')}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <section class="rounded-2xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 p-4 sm:p-5 space-y-3">
        <div>
          <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
            {ta('Pinnwand-Statistik je Event (anonym)')}
          </h3>
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
            {ta('Gezählt beim Selbst-Löschen und beim 4h-Cleanup – ohne personenbezogene Daten.')}
          </p>
        </div>
        {(data?.eventStats?.length ?? 0) === 0 ? (
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {ta('Noch keine abgeschlossenen Pinnwand-Einträge gezählt.')}
          </p>
        ) : (
          <div class="overflow-x-auto">
            <table class="w-full text-xs text-left border-collapse">
              <thead>
                <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-500 dark:text-slate-400">
                  <th class="py-1.5 pr-3 font-semibold">{ta('Event')}</th>
                  <th class="py-1.5 px-2 text-right font-semibold">{ta('Ticket-Ang.')}</th>
                  <th class="py-1.5 px-2 text-right font-semibold">{ta('Ticket-Ges.')}</th>
                  <th class="py-1.5 px-2 text-right font-semibold">{ta('Partner-Ang.')}</th>
                  <th class="py-1.5 px-2 text-right font-semibold">{ta('Partner-Ges.')}</th>
                  <th class="py-1.5 px-2 text-right font-semibold">{ta('Erfolgreich')}</th>
                  <th class="py-1.5 px-2 text-right font-semibold">{ta('Meldungen')}</th>
                  <th class="py-1.5 pl-2 text-right font-semibold">{ta('Gesamt')}</th>
                </tr>
              </thead>
              <tbody>
                {data?.eventStats?.map((stat) => (
                  <tr
                    key={stat.event_id}
                    class="border-b border-wcsNavy-100 dark:border-slate-800 last:border-b-0 text-wcsNavy-800 dark:text-slate-200"
                  >
                    <td class="py-1.5 pr-3 font-medium" title={stat.event_id}>
                      {stat.event_title || stat.event_id}
                    </td>
                    <td class="py-1.5 px-2 text-right tabular-nums">{stat.ticket_offer}</td>
                    <td class="py-1.5 px-2 text-right tabular-nums">{stat.ticket_seek}</td>
                    <td class="py-1.5 px-2 text-right tabular-nums">{stat.pairup_offer}</td>
                    <td class="py-1.5 px-2 text-right tabular-nums">{stat.pairup_seek}</td>
                    <td class="py-1.5 px-2 text-right tabular-nums text-emerald-700 dark:text-emerald-300 font-semibold">{stat.total_done ?? 0}</td>
                    <td class="py-1.5 px-2 text-right tabular-nums">{stat.total_reports}</td>
                    <td class="py-1.5 pl-2 text-right tabular-nums font-bold">{stat.total_posts}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <AdminBoardLanding fetchJson={fetchJson} onFeedback={onFeedback} />

      <AdminEmbedStats fetchJson={fetchJson} onFeedback={onFeedback} />
    </div>
  );
}
