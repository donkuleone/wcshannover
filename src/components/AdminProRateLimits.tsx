import { useCallback, useEffect, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';

interface ProLimitsPayload {
  today: string;
  limits: {
    ipDailyLimit: number;
    globalDailyLimit: number;
    emailDailyLimit: number;
    tokenTtlHours: number;
    globalUsedToday: number;
    ipBucketsToday: number;
    emailBucketsToday: number;
  };
}

interface AdminProRateLimitsProps {
  fetchJson: <T>(url: string, init?: RequestInit) => Promise<T>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

/** Schutz- & Rate-Limit-Einstellungen des Pro-Radars (Änderungs- und Löschanträge), gezeigt im Admin-Tab „Rate-Limits“. */
export function AdminProRateLimits({ fetchJson, onFeedback }: AdminProRateLimitsProps) {
  const [data, setData] = useState<ProLimitsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await fetchJson<ProLimitsPayload>('/api/admin/pro-requests'));
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Pro-Anfragen konnten nicht geladen werden.'), true);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, onFeedback]);

  const [resetting, setResetting] = useState(false);
  const resetLimits = useCallback(async () => {
    if (!window.confirm(ta('Wirklich alle Pro-Radar-Rate-Limits (Zähler von heute und früher) zurücksetzen?'))) return;
    setResetting(true);
    try {
      const res = await fetchJson<{ ok: boolean; deleted: number }>('/api/admin/pro-rate-limits', { method: 'DELETE' });
      onFeedback(
        res.deleted === 1
          ? ta('1 Rate-Limit-Eintrag zurückgesetzt.')
          : ta('{deleted} Rate-Limit-Einträge zurückgesetzt.', { deleted: res.deleted }),
      );
      await load();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Zurücksetzen fehlgeschlagen.'), true);
    } finally {
      setResetting(false);
    }
  }, [fetchJson, onFeedback, load]);

  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section data-admin-pro-limits>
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
            data-pro-limits-reset
            onClick={() => void resetLimits()}
            disabled={loading || resetting}
            class="px-3 py-1.5 rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-500/60 cursor-pointer disabled:opacity-50"
          >
            {ta('Alle Limits zurücksetzen')}
          </button>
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
    </section>
  );
}
