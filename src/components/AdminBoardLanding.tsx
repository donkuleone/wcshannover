import { useCallback, useEffect, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import {
  BOARD_LANDING_PRESETS,
  buildBoardLandingPreviewUrl,
  getBoardLandingCanonicalUrl,
  type BoardLandingPreset,
} from '../lib/boardLanding.ts';
import { BOARD_LANDING_SETTINGS_DEFAULTS, type BoardLandingSettings } from '../lib/boardLandingSettings.ts';

interface AdminBoardLandingProps {
  fetchJson: <T>(url: string, init?: RequestInit) => Promise<T>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

const PAGE_NAMES: Record<BoardLandingPreset, string> = {
  all: 'Swap Board',
  tickets: 'Ticket Swap',
  partner: 'Partner Search',
};

const linkClass = 'text-wcsPink-700 dark:text-wcsPink-300 underline font-semibold';
const inputClass =
  'w-24 rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-950 px-3 py-2 text-sm';

export function AdminBoardLanding({ fetchJson, onFeedback }: AdminBoardLandingProps) {
  const [locale, setLocale] = useState<'en' | 'de'>('en');
  const [inviteBelow, setInviteBelow] = useState(String(BOARD_LANDING_SETTINGS_DEFAULTS.inviteBelow));
  const [counterMin, setCounterMin] = useState(String(BOARD_LANDING_SETTINGS_DEFAULTS.counterMin));
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const payload = await fetchJson<{ ok: boolean; settings: BoardLandingSettings }>(
        '/api/admin/board-landing-settings',
      );
      setInviteBelow(String(payload.settings.inviteBelow));
      setCounterMin(String(payload.settings.counterMin));
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Fehler beim Laden der Landingpage-Einstellungen.'), true);
    }
  }, [fetchJson, onFeedback]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      const payload = await fetchJson<{ ok: boolean; settings: BoardLandingSettings }>(
        '/api/admin/board-landing-settings',
        {
          method: 'PUT',
          body: JSON.stringify({ inviteBelow: Number(inviteBelow), counterMin: Number(counterMin) }),
        },
      );
      setInviteBelow(String(payload.settings.inviteBelow));
      setCounterMin(String(payload.settings.counterMin));
      onFeedback(ta('Einstellungen gespeichert.'));
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Fehler beim Speichern der Landingpage-Einstellungen.'), true);
    } finally {
      setSaving(false);
    }
  };

  const reset = () => {
    setInviteBelow(String(BOARD_LANDING_SETTINGS_DEFAULTS.inviteBelow));
    setCounterMin(String(BOARD_LANDING_SETTINGS_DEFAULTS.counterMin));
  };

  return (
    <section
      class="rounded-2xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-4 shadow-sm"
      data-admin-board-landing
    >
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 class="text-sm sm:text-base font-bold text-wcsNavy-900 dark:text-white">
            {ta('Landingpages der Pinnwand')}
          </h3>
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400 max-w-2xl">
            {ta(
              'Hier findest du die öffentlichen Themenseiten samt Vorschau-Links. Die Vorschau gilt nur in deinem Browser und ändert nichts für Besucher:innen.',
            )}
          </p>
        </div>
        <div class="inline-flex rounded-lg border border-wcsNavy-200 dark:border-slate-700 overflow-hidden text-xs font-semibold">
          {(['en', 'de'] as const).map((l) => (
            <button
              key={l}
              type="button"
              onClick={() => setLocale(l)}
              aria-pressed={locale === l}
              class={`px-3 py-1.5 cursor-pointer ${
                locale === l ? 'bg-wcsPink-600 text-white dark:bg-wcsPink-500 dark:text-wcsNavy-950' : ''
              }`}
            >
              {l.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div class="overflow-x-auto">
        <table class="w-full text-sm text-left">
          <thead>
            <tr class="text-xs text-wcsNavy-500 dark:text-slate-400">
              <th class="py-1 pr-4">{ta('Seite')}</th>
              <th class="py-1 pr-4"> </th>
              <th class="py-1 pr-4"> </th>
              <th class="py-1"> </th>
            </tr>
          </thead>
          <tbody>
            {BOARD_LANDING_PRESETS.map((preset) => (
              <tr key={preset} class="border-t border-wcsNavy-100 dark:border-slate-800" data-landing-row={preset}>
                <td class="py-2 pr-4 font-semibold">{PAGE_NAMES[preset]}</td>
                <td class="py-2 pr-4">
                  <a href={getBoardLandingCanonicalUrl(preset, locale)} target="_blank" rel="noopener" class={linkClass}>
                    {ta('Öffnen')}
                  </a>
                </td>
                <td class="py-2 pr-4">
                  <a
                    href={buildBoardLandingPreviewUrl(preset, locale, 'empty')}
                    target="_blank"
                    rel="noopener"
                    class={linkClass}
                  >
                    {ta('Vorschau Leerzustand')}
                  </a>
                </td>
                <td class="py-2">
                  <a
                    href={buildBoardLandingPreviewUrl(preset, locale, 'invite')}
                    target="_blank"
                    rel="noopener"
                    class={linkClass}
                  >
                    {ta('Vorschau Einladung')}
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div class="space-y-3 border-t border-wcsNavy-100 dark:border-slate-800 pt-4">
        <h4 class="text-sm font-bold">{ta('Schwellen für alle drei Seiten')}</h4>
        <label class="flex flex-wrap items-center gap-3 text-sm">
          <input
            type="number"
            min={1}
            max={50}
            value={inviteBelow}
            onInput={(e) => setInviteBelow((e.currentTarget as HTMLInputElement).value)}
            class={inputClass}
            data-setting="inviteBelow"
          />
          <span>
            {ta('Einladungsblock zeigen, solange weniger als … Einträge passen')}
            <span class="block text-xs text-wcsNavy-500 dark:text-slate-400">
              {ta('Standard 1 = nur wenn die Seite leer ist.')}
            </span>
          </span>
        </label>
        <label class="flex flex-wrap items-center gap-3 text-sm">
          <input
            type="number"
            min={1}
            max={50}
            value={counterMin}
            onInput={(e) => setCounterMin((e.currentTarget as HTMLInputElement).value)}
            class={inputClass}
            data-setting="counterMin"
          />
          <span>
            {ta('Zähler zeigen ab … Einträgen')}
            <span class="block text-xs text-wcsNavy-500 dark:text-slate-400">
              {ta('Standard 3. Darunter wird kein Zähler angezeigt.')}
            </span>
          </span>
        </label>
        <div class="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void save()}
            class="px-4 py-2 rounded-lg text-sm font-semibold bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 cursor-pointer disabled:opacity-50"
          >
            {ta('Speichern')}
          </button>
          <button type="button" onClick={reset} class="px-4 py-2 rounded-lg text-sm font-semibold underline cursor-pointer">
            {ta('Standard zurücksetzen')}
          </button>
        </div>
      </div>
    </section>
  );
}
