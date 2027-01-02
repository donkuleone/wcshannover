import { ta } from '../lib/adminI18n.ts';

export type AdminTab =
  | 'home'
  | 'submissions'
  | 'whatsapp'
  | 'events'
  | 'limits'
  | 'inventory'
  | 'seeding'
  | 'automations'
  | 'tournaments'
  | 'edits'
  | 'pros'
  | 'proRequests'
  | 'board'
  | 'youtube';

export type AdminAreaId = 'home' | 'moderation' | 'data' | 'ops';

export interface AdminNavCounts {
  submissions: number;
  whatsapp: number;
  events: number;
  proRequests: number;
  liveChanges: number;
  automations: number;
}

interface NavItem {
  tab: AdminTab;
  label: string;
  count?: number;
}

interface NavArea {
  id: AdminAreaId;
  label: string;
  mobileLabel?: string;
  items: NavItem[];
}


const AREA_ICON_PATHS: Record<AdminAreaId, string> = {
  home: 'M2.25 12 11.2 3.05a1.13 1.13 0 0 1 1.6 0L21.75 12M4.5 9.75V19.5a.75.75 0 0 0 .75.75H9.75v-4.5h4.5v4.5h4.5a.75.75 0 0 0 .75-.75V9.75',
  moderation: 'M12 2.25 4.5 5.25v6c0 4.6 3.1 8.4 7.5 9.75 4.4-1.35 7.5-5.15 7.5-9.75v-6L12 2.25ZM9 12l2 2 4-4',
  data: 'M3.75 7.5A2.25 2.25 0 0 1 6 5.25h3.4l2 2.25H18A2.25 2.25 0 0 1 20.25 9.75v7.5A2.25 2.25 0 0 1 18 19.5H6a2.25 2.25 0 0 1-2.25-2.25V7.5Z',
  ops: 'M4.5 20.25V12m5.25 8.25V4.5M15 20.25v-6m5.25 6V8.25',
};

/** Outline-Icon je Admin-Bereich; Farbe über `currentColor` (Markenfarben per Tailwind-Klasse). */
function AdminAreaIcon({ id, class: className }: { id: AdminAreaId; class?: string }) {
  return (
    <svg
      class={className}
      fill="none"
      stroke="currentColor"
      stroke-width="1.8"
      stroke-linecap="round"
      stroke-linejoin="round"
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path d={AREA_ICON_PATHS[id]} />
    </svg>
  );
}

/** Gruppierung der Admin-Bereiche (Moderation, Datenpflege, Bestand & Betrieb) plus Startseite „Heute zu tun“. */
export function buildAdminAreas(counts: AdminNavCounts): NavArea[] {
  return [
    {
      id: 'home',
      label: ta('Heute zu tun'),
      items: [{ tab: 'home', label: ta('Heute zu tun') }],
    },
    {
      id: 'moderation',
      label: ta('Moderation'),
      items: [
        { tab: 'submissions', label: ta('Event-Prüfung'), count: counts.submissions },
        { tab: 'edits', label: ta('Live-Änderungen'), count: counts.liveChanges },
        { tab: 'whatsapp', label: ta('WhatsApp'), count: counts.whatsapp },
        { tab: 'proRequests', label: ta('Pro-Anfragen'), count: counts.proRequests },
      ],
    },
    {
      id: 'data',
      label: ta('Datenpflege'),
      items: [
        { tab: 'events', label: ta('Events'), count: counts.events },
        { tab: 'pros', label: ta('Pro-Profile') },
        { tab: 'board', label: ta('Pinnwand') },
        { tab: 'limits', label: ta('Rate-Limits') },
      ],
    },
    {
      id: 'ops',
      label: ta('Bestand & Betrieb'),
      mobileLabel: ta('Betrieb'),
      items: [
        { tab: 'inventory', label: ta('Datenbestand') },
        { tab: 'tournaments', label: ta('Turnierdaten') },
        { tab: 'seeding', label: ta('Seeding & Karte') },
        { tab: 'automations', label: ta('Automations'), count: counts.automations },
        { tab: 'youtube', label: ta('YouTube-Cockpit') },
      ],
    },
  ];
}

export function areaOfTab(areas: NavArea[], tab: AdminTab): NavArea {
  return areas.find((a) => a.items.some((i) => i.tab === tab)) ?? areas[0];
}

function Badge({ count }: { count?: number }) {
  if (!count) return null;
  return (
    <span class="ml-auto px-1.5 min-w-[1.25rem] text-center rounded-full text-[10px] font-extrabold bg-wcsPink-500 text-white">
      {count}
    </span>
  );
}

interface AdminNavProps {
  activeTab: AdminTab;
  counts: AdminNavCounts;
  onSelect: (tab: AdminTab) => void;
}

/**
 * Desktop (≥ lg): Sidebar mit gruppierten Bereichen.
 * Mobil (< lg): Chip-Leiste der Unterpunkte des aktiven Bereichs + fixe Bottom-Bar mit den Bereichen.
 */
export function AdminNav({ activeTab, counts, onSelect }: AdminNavProps) {
  const areas = buildAdminAreas(counts);
  const activeArea = areaOfTab(areas, activeTab);
  const areaBadge = (a: NavArea) => a.items.reduce((sum, i) => sum + (i.count && i.tab !== 'events' ? i.count : 0), 0);

  const renderItem = (area: NavArea, item: NavItem) => {
    const active = activeTab === item.tab;
    return (
      <button
        key={item.tab}
        type="button"
        data-admin-tab={item.tab}
        aria-current={active ? 'page' : undefined}
        onClick={() => onSelect(item.tab)}
        class={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-left transition-colors ${
          active
            ? 'bg-wcsPink-500 text-white'
            : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-800'
        }`}
      >
        {area.id === 'home' && <AdminAreaIcon id={area.id} class="w-4 h-4 shrink-0" />}
        <span>{item.label}</span>
        <Badge count={item.count} />
      </button>
    );
  };

  return (
    <>
      {/* Desktop-Sidebar */}
      <nav
        data-admin-nav="sidebar"
        aria-label={ta('Admin-Navigation')}
        class="hidden lg:block w-60 shrink-0 sticky top-4 self-start space-y-5"
      >
        {areas.map((area) =>
          area.id === 'home' ? (
            <div key={area.id}>{area.items.map((item) => renderItem(area, item))}</div>
          ) : (
            <section
              key={area.id}
              data-admin-area-group={area.id}
              class="rounded-2xl border border-wcsNavy-200 dark:border-slate-700 bg-white/60 dark:bg-wcsNavy-900/40 overflow-hidden"
            >
              <h3 class="flex items-center gap-2 px-3 py-2 bg-wcsNavy-100 dark:bg-wcsNavy-800 border-b border-wcsNavy-200 dark:border-slate-700 border-l-4 border-l-wcsPink-500 text-xs font-extrabold uppercase tracking-wider text-wcsNavy-900 dark:text-white">
                <span>{area.label}</span>
              </h3>
              <div class="p-1.5 space-y-0.5">{area.items.map((item) => renderItem(area, item))}</div>
            </section>
          ),
        )}
      </nav>

      {/* Mobil: Unterpunkte des aktiven Bereichs */}
      {activeArea.items.length > 1 && (
        <div
          data-admin-nav="chips"
          class="lg:hidden -mx-4 px-4 flex gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label={activeArea.label}
        >
          <span class="shrink-0 self-center flex items-center gap-1.5 pl-2 pr-3 py-1.5 rounded-lg bg-wcsNavy-100 dark:bg-wcsNavy-800 border-l-4 border-wcsPink-500 text-[11px] font-extrabold uppercase tracking-wider text-wcsNavy-900 dark:text-white">
            {activeArea.label}
          </span>
          {activeArea.items.map((item) => {
            const active = activeTab === item.tab;
            return (
              <button
                key={item.tab}
                type="button"
                role="tab"
                aria-selected={active}
                data-admin-tab={item.tab}
                onClick={() => onSelect(item.tab)}
                class={`shrink-0 flex items-center gap-1.5 px-3.5 py-2.5 rounded-full text-xs font-bold border transition-colors ${
                  active
                    ? 'bg-wcsNavy-900 dark:bg-white text-white dark:text-wcsNavy-900 border-transparent'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                {item.label}
                {item.count ? <span class="text-wcsPink-500 font-extrabold">{item.count}</span> : null}
              </button>
            );
          })}
        </div>
      )}

      {/* Mobil: Bottom-Bar */}
      <nav
        data-admin-nav="bottom"
        aria-label={ta('Admin-Navigation')}
        class="lg:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 bg-wcsNavy-50/95 dark:bg-wcsNavy-900/95 backdrop-blur border-t border-wcsNavy-200 dark:border-slate-700 pb-[env(safe-area-inset-bottom)]"
      >
        {areas.map((area) => {
          const active = activeArea.id === area.id;
          const badge = areaBadge(area);
          return (
            <button
              key={area.id}
              type="button"
              data-admin-area={area.id}
              aria-current={active ? 'page' : undefined}
              onClick={() => onSelect(area.items[0].tab)}
              class={`relative flex flex-col items-center justify-center gap-0.5 min-h-[56px] text-[10px] font-bold ${
                active ? 'text-wcsPink-600 dark:text-wcsPink-400' : 'text-wcsNavy-600 dark:text-slate-400'
              }`}
            >
              <AdminAreaIcon id={area.id} class="w-5 h-5 text-wcsPink-500 dark:text-wcsPink-400" />
              <span class="truncate max-w-full px-1">{area.mobileLabel ?? area.label}</span>
              {badge > 0 && (
                <span class="absolute top-1 left-1/2 ml-2 px-1 min-w-[1rem] text-center rounded-full text-[9px] font-extrabold bg-wcsPink-500 text-white">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </>
  );
}
