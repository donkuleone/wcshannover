import { ta } from '../lib/adminI18n.ts';
import type { AdminOverviewPayload, SubmissionRecord } from '../lib/d1Admin.ts';
import type { AdminTab } from './AdminNav.tsx';

interface AdminHomeProps {
  overview: AdminOverviewPayload;
  submissions: SubmissionRecord[];
  onNavigate: (tab: AdminTab) => void;
}

const MAX_INBOX_ITEMS = 5;

/** Startseite „Heute zu tun“: offene Moderationsfälle als Inbox + Kurzkarten der vier Bereiche. */
export function AdminHome({ overview, submissions, onNavigate }: AdminHomeProps) {
  const pending = submissions.filter((s) => s.status === 'pending');
  const open = overview.pendingSubmissions + overview.openWhatsappRequests;
  const shown = pending.slice(0, MAX_INBOX_ITEMS);

  const areaCards: { tab: AdminTab; title: string; value: string; hint: string }[] = [
    {
      tab: 'submissions',
      title: ta('Moderation'),
      value: ta('{count} offen', { count: open }),
      hint: ta('{submissions} Meldungen · {whatsapp} WhatsApp', {
        submissions: overview.pendingSubmissions,
        whatsapp: overview.openWhatsappRequests,
      }),
    },
    {
      tab: 'events',
      title: ta('Datenpflege'),
      value: ta('{count} Events', { count: overview.eventCount }),
      hint: ta('Events, Pro-Profile, Pinnwand'),
    },
    {
      tab: 'analytics',
      title: ta('Analyse'),
      value: ta('Läufe & Automations'),
      hint: ta('Status, Fehler und Kosten der Prompt-Läufe'),
    },
    {
      tab: 'stats',
      title: ta('Statistik'),
      value: ta('Abdeckung & Seeding'),
      hint: ta('Datenqualität und nächste Seeding-Maßnahmen'),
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
          {ta('Prioritäts-Inbox')}
        </div>
        <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700">
          {shown.map((s) => (
            <li key={s.id} data-inbox-item="submission" class="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <div class="min-w-0 flex-1 space-y-1">
                <span class="inline-block px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-wcsPink-500/10 text-wcsPink-600 dark:text-wcsPink-400">
                  {ta('Meldung')}
                </span>
                <p class="text-sm font-bold text-wcsNavy-900 dark:text-white truncate">{s.titel}</p>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-400 truncate">
                  {[s.ort, s.datum, s.veranstalter].filter(Boolean).join(' · ')}
                </p>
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
            {ta('Alle {count} Meldungen anzeigen', { count: pending.length })}
          </button>
        )}
      </div>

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
