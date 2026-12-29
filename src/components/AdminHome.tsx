import { useEffect, useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import type { AttentionCounts } from '../lib/adminAttention.ts';
import { summarizeAnalytics, summarizeStats, waitingDays, type AnalyticsSummary, type StatsSummary } from '../lib/adminHomeSummary.ts';
import { computeDatasetStats } from '../lib/stats.ts';
import type { WcsEvent } from '../lib/types.ts';
import type { AdminOverviewPayload, SubmissionRecord } from '../lib/d1Admin.ts';
import type { AdminTab } from './AdminNav.tsx';

type FetchJson = <T>(url: string, init?: RequestInit, timeoutMs?: number) => Promise<T>;

interface AdminHomeProps {
  fetchJson: FetchJson;
  overview: AdminOverviewPayload;
  attention: AttentionCounts;
  submissions: SubmissionRecord[];
  onNavigate: (tab: AdminTab) => void;
}

const MAX_INBOX_ITEMS = 5;

/** Startseite „Heute zu tun“: offene Moderationsfälle als Inbox + Kurzkarten der vier Bereiche. */
export function AdminHome({ fetchJson, overview, attention, submissions, onNavigate }: AdminHomeProps) {
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [stats, setStats] = useState<StatsSummary | null>(null);
  const [dataCounts, setDataCounts] = useState<{ pros?: number; board?: number }>({});

  useEffect(() => {
    let active = true;
    fetchJson<Parameters<typeof summarizeAnalytics>[0]>('/api/admin/analytics?days=7')
      .then((res) => active && setAnalytics(summarizeAnalytics(res)))
      .catch(() => undefined);
    fetchJson<{ count?: number }>('/api/admin/pro-profiles')
      .then((res) => active && setDataCounts((c) => ({ ...c, pros: Number(res.count ?? 0) })))
      .catch(() => undefined);
    fetchJson<{ counts?: { active?: number } }>('/api/admin/board')
      .then((res) => active && setDataCounts((c) => ({ ...c, board: Number(res.counts?.active ?? 0) })))
      .catch(() => undefined);
    Promise.all([
      fetch('/data/events.json').then((res) =>
        res.ok
          ? (res.json() as Promise<{ events?: WcsEvent[]; generatedAt?: string; todayIso?: string }>)
          : null,
      ),
      fetch('/data/courses.json')
        .then((res) => (res.ok ? (res.json() as Promise<{ events?: WcsEvent[] }>) : null))
        .catch(() => null),
    ])
      .then(([data, courses]) => {
        if (!active || !data) return;
        const merged = [...(data.events ?? []), ...(courses?.events ?? [])];
        setStats(summarizeStats(computeDatasetStats(merged, { generatedAt: data.generatedAt, todayIso: data.todayIso })));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [fetchJson]);

  const analyticsCard = useMemo(() => {
    if (!analytics) return { value: ta('Läufe & Automations'), hint: ta('Status, Fehler und Kosten der Prompt-Läufe') };
    const value =
      analytics.lastRunStatus === 'none'
        ? ta('Noch keine Läufe')
        : analytics.lastRunStatus === 'fehler'
          ? ta('Letzter Lauf mit Fehler')
          : analytics.lastRunStatus === 'running'
            ? ta('Lauf läuft')
            : ta('Letzter Lauf ok');
    return {
      value,
      hint: ta('{failed} Fehler (7 Tage) · {overdue} überfällig', {
        failed: analytics.failedRuns,
        overdue: analytics.overdueCount,
      }),
    };
  }, [analytics]);

  const statsCard = useMemo(() => {
    if (!stats) return { value: ta('Abdeckung & Seeding'), hint: ta('Datenqualität und nächste Seeding-Maßnahmen') };
    return {
      value: ta('Datenqualität {percent} %', { percent: stats.qualityPercent }),
      hint: [
        ta('{with} von {total} EU-Ländern mit Socials', { with: stats.euCountriesWithSocials, total: stats.euCountriesTracked }),
        stats.topSeedingCountry
          ? ta('Top-Seeding: {country}', { country: `${stats.topSeedingCountry.flag} ${stats.topSeedingCountry.name}`.trim() })
          : ta('Kein offenes Seeding-Land'),
      ].join(' · '),
    };
  }, [stats]);

  // Älteste zuerst: wer am längsten wartet, steht oben.
  const pending = submissions.filter((s) => s.status === 'pending').sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
  const open = overview.pendingSubmissions + overview.openWhatsappRequests + attention.proRequests + attention.liveChanges;
  const shown = pending.slice(0, MAX_INBOX_ITEMS);

  const areaCards: { tab: AdminTab; title: string; value: string; hint: string }[] = [
    {
      tab: 'submissions',
      title: ta('Moderation'),
      value: ta('{count} offen', { count: open }),
      hint: ta('{submissions} Event-Prüfung · {whatsapp} WhatsApp · {pro} Pro · {live} Live', {
        submissions: overview.pendingSubmissions,
        whatsapp: overview.openWhatsappRequests,
        pro: attention.proRequests,
        live: attention.liveChanges,
      }),
    },
    {
      tab: 'events',
      title: ta('Datenpflege'),
      value: ta('{count} Events', { count: overview.eventCount }),
      hint:
        dataCounts.pros === undefined || dataCounts.board === undefined
          ? ta('Events, Pro-Profile, Pinnwand')
          : ta('{pros} Pro-Profile · {board} aktive Pinnwand-Einträge', {
              pros: dataCounts.pros,
              board: dataCounts.board,
            }),
    },
    {
      tab: 'inventory',
      title: ta('Datenbestand & Seeding'),
      value: statsCard.value,
      hint: statsCard.hint,
    },
    {
      tab: 'automations',
      title: ta('Automations'),
      value: analyticsCard.value,
      hint: analyticsCard.hint,
    },
  ];

  return (
    <section data-admin-home class="space-y-6">
      <div class="flex items-center gap-3">
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">{ta('Heute zu tun')}</h2>
        <span
          class={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
            open > 0 ? 'bg-wcsPink-500 text-white' : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {open > 0 ? ta('{count} offen', { count: open }) : ta('Alles erledigt')}
        </span>
      </div>

      <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 overflow-hidden">
        <div class="px-4 py-3 border-b border-wcsNavy-200 dark:border-slate-700 text-sm font-bold text-wcsNavy-900 dark:text-white">
          {ta('Wartet auf dich')}
        </div>
        <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700">
          {shown.map((s) => (
            <li key={s.id} data-inbox-item="submission" data-inbox-kind={s.payload?.isEdit === true ? 'edit' : 'new'} class="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div class="min-w-0 flex-1 space-y-1">
                <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-wcsPink-500/10 text-wcsPink-600 dark:text-wcsPink-400">
                  {s.payload?.isEdit === true ? ta('Änderung') : ta('Neues Event')}
                </span>
                <p class="text-sm font-bold text-wcsNavy-900 dark:text-white truncate">{s.titel}</p>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-400 truncate">
                  {[s.ort, s.datum, s.veranstalter].filter(Boolean).join(' · ')}
                </p>
                <WaitingChip iso={s.submittedAt} />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('submissions')}
                class="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
              >
                {ta('Prüfen')}
              </button>
            </li>
          ))}
          {overview.openWhatsappRequests > 0 && (
            <li data-inbox-item="whatsapp" class="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div class="min-w-0 flex-1 space-y-1">
                <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                  {ta('WhatsApp')}
                </span>
                <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                  {ta('{count} offene WhatsApp-Anfragen', { count: overview.openWhatsappRequests })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('whatsapp')}
                class="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
              >
                {ta('Prüfen')}
              </button>
            </li>
          )}
          {attention.proRequests > 0 && (
            <InboxRow
              kind="pro"
              label={ta('Pro-Anfragen')}
              title={ta('{count} offene Pro-Anfragen', { count: attention.proRequests })}
              onOpen={() => onNavigate('proRequests')}
            />
          )}
          {attention.liveChanges > 0 && (
            <InboxRow
              kind="live"
              label={ta('Live-Änderungen')}
              title={ta('{count} Live-Änderungen warten auf Bestätigung', { count: attention.liveChanges })}
              onOpen={() => onNavigate('edits')}
            />
          )}
          {open === 0 && (
            <li class="p-6 text-sm text-center text-wcsNavy-600 dark:text-slate-400">
              {ta('Keine offenen Meldungen oder Anfragen.')}
            </li>
          )}
        </ul>
        {pending.length > MAX_INBOX_ITEMS && (
          <button
            type="button"
            onClick={() => onNavigate('submissions')}
            class="w-full px-4 py-3 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 border-t border-wcsNavy-200 dark:border-slate-700"
          >
            {ta('Alle {count} Einträge anzeigen', { count: pending.length })}
          </button>
        )}
      </div>

      {attention.recentLive.length > 0 && (
        <div data-admin-recent-live class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 overflow-hidden">
          <div class="px-4 py-3 border-b border-wcsNavy-200 dark:border-slate-700 text-sm font-bold text-wcsNavy-900 dark:text-white">
            {ta('Kürzlich live')}
            <span class="ml-2 text-xs font-normal text-wcsNavy-500 dark:text-slate-400">{ta('Änderungen der letzten Tage zur Nachkontrolle')}</span>
          </div>
          <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700">
            {attention.recentLive.map((item) => (
              <li key={item.id} class="px-4 py-3 flex items-center gap-3">
                <span class="min-w-0 flex-1 text-sm font-semibold text-wcsNavy-900 dark:text-white truncate">{item.titel}</span>
                <span class="text-xs text-wcsNavy-500 dark:text-slate-400 shrink-0">{formatAge(item.submittedAt)}</span>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => onNavigate('edits')}
            class="w-full px-4 py-3 text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 border-t border-wcsNavy-200 dark:border-slate-700"
          >
            {ta('Live-Änderungen ansehen')}
          </button>
        </div>
      )}

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {areaCards.map((card) => (
          <button
            key={card.title}
            type="button"
            data-admin-area-card={card.tab}
            onClick={() => onNavigate(card.tab)}
            class="text-left rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 p-4 space-y-1 transition-colors"
          >
            <p class="text-[11px] font-extrabold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">{card.title}</p>
            <p class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">{card.value}</p>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-400">{card.hint}</p>
          </button>
        ))}
      </div>
    </section>
  );
}

function InboxRow({ kind, label, title, onOpen }: { kind: string; label: string; title: string; onOpen: () => void }) {
  return (
    <li data-inbox-item={kind} class="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
      <div class="min-w-0 flex-1 space-y-1">
        <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-wcsNavy-200/80 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200">
          {label}
        </span>
        <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">{title}</p>
      </div>
      <button
        type="button"
        onClick={onOpen}
        class="w-full sm:w-auto min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
      >
        {ta('Prüfen')}
      </button>
    </li>
  );
}

function formatAge(iso: string): string {
  const days = waitingDays(iso);
  if (days === null) return '';
  return days === 0 ? ta('heute') : ta('vor {days} Tagen', { days });
}

const OVERDUE_DAYS = 3;

/** Wartezeit einer Einreichung; ab 3 Tagen als überfällig hervorgehoben. */
function WaitingChip({ iso }: { iso: string }) {
  const days = waitingDays(iso);
  if (days === null) return null;
  const overdue = days >= OVERDUE_DAYS;
  return (
    <span
      data-waiting-days={days}
      class={`inline-block mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${
        overdue ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300' : 'bg-wcsNavy-200/60 dark:bg-slate-700 text-wcsNavy-600 dark:text-slate-300'
      }`}
    >
      {days === 0 ? ta('heute eingegangen') : ta('seit {days} Tagen offen', { days })}
    </span>
  );
}
