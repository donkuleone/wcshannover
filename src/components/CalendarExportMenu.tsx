import { useEffect, useRef } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { buildGoogleCalendarUrl, triggerEventIcsDownload } from '../lib/calendar.ts';
import { isProEvent } from '../lib/filter.ts';
import { getCurrentLocale } from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';

export type CalendarArea = 'Liste' | 'Highlight' | 'Karte' | 'Kalender' | 'Timeline';

export interface ActiveCalendarMenu {
  event: WcsEvent;
  area: CalendarArea;
  anchorRect: DOMRect;
  anchorEl?: HTMLElement;
}

interface CalendarExportMenuProps {
  menu: ActiveCalendarMenu | null;
  onClose: () => void;
}

export function CalendarExportMenu({ menu, onClose }: CalendarExportMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menu) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (menuRef.current?.contains(target)) return;
      if (menu.anchorEl?.contains(target)) return;
      if (target instanceof Element && target.closest('.calendar-menu-btn')) return;
      onClose();
    };
    const onScrollOrResize = () => onClose();

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [menu, onClose]);

  if (!menu) return null;

  const menuWidth = 228;
  const menuHeight = 112;
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;

  let left = menu.anchorRect.right - menuWidth;
  if (left < 12) left = Math.min(menu.anchorRect.left, vw - menuWidth - 12);
  left = Math.max(12, Math.min(left, vw - menuWidth - 12));

  let top = menu.anchorRect.bottom + 6;
  if (top + menuHeight > vh - 12) {
    top = Math.max(12, menu.anchorRect.top - menuHeight - 6);
  }

  const locale = getCurrentLocale();
  const gcalUrl = buildGoogleCalendarUrl(menu.event);
  const wsdcFlag = menu.event.wsdc ? 'ja' : 'nein';
  const proFlag = isProEvent(menu.event) ? 'ja' : 'nein';

  return (
    <div
      ref={menuRef}
      id="calendar-export-menu"
      role="menu"
      style={{ top: `${top}px`, left: `${left}px`, width: `${menuWidth}px` }}
      class="fixed z-[80] rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-xl p-1.5 space-y-1 text-xs"
    >
      <button
        type="button"
        role="menuitem"
        onClick={() => {
          trackUmamiEvent('Kalender-Export (.ics)', {
            titel: menu.event.titel,
            bereich: menu.area,
            wsdc: wsdcFlag,
            pro: proFlag,
          });
          triggerEventIcsDownload(menu.event);
          onClose();
        }}
        class="w-full text-left px-3 py-2 rounded-xl hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-700 text-wcsNavy-900 dark:text-slate-100 transition-colors cursor-pointer"
      >
        <span class="block font-bold">
          {locale === 'en' ? 'Apple Calendar (.ics)' : 'Apple Kalender (.ics)'}
        </span>
        <span class="block text-[11px] text-wcsNavy-500 dark:text-slate-400">
          iPhone, Mac &amp; Outlook
        </span>
      </button>

      <a
        href={gcalUrl}
        target="_blank"
        rel="noopener noreferrer"
        role="menuitem"
        onClick={() => {
          trackUmamiEvent('Kalender-Export (Google)', {
            titel: menu.event.titel,
            bereich: menu.area,
            wsdc: wsdcFlag,
            pro: proFlag,
          });
          onClose();
        }}
        class="block w-full text-left px-3 py-2 rounded-xl hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-700 text-wcsNavy-900 dark:text-slate-100 transition-colors"
      >
        <span class="block font-bold">
          {locale === 'en' ? 'Google Calendar ↗' : 'Google Kalender ↗'}
        </span>
        <span class="block text-[11px] text-wcsNavy-500 dark:text-slate-400">
          {locale === 'en' ? 'Save directly in browser' : 'Direkt im Browser speichern'}
        </span>
      </a>
    </div>
  );
}
