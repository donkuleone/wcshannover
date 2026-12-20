import { useCallback, useEffect, useState } from 'preact/hooks';
import type { EventDiffEntry } from '../lib/editTokens.ts';
import { UrlRiskBanner } from './UrlRiskBanner.tsx';

type FetchJson = <T>(url: string, init?: RequestInit, timeoutMs?: number) => Promise<T>;

interface LiveItem {
  id: string;
  titel: string;
  submittedAt: string;
  publishedEventId: string;
  reviewNote: string;
  submitterEmail: string;
  payload: {
    quickAction?: string;
    editorName?: string;
    editorNote?: string;
    trustReason?: string;
    cancellationPending?: boolean;
    archived?: boolean;
    revertedAt?: string;
    revertedBy?: string;
    confirmedAt?: string;
    diff?: EventDiffEntry[];
  };
}

interface SenderEntry {
  type: 'domain' | 'email';
  value: string;
  level: 'trusted' | 'blocked';
  note: string;
  created_at: string;
  revoked_at: string | null;
}

interface AuthorRow {
  email: string;
  eventCount: number;
  lastEventTitle: string;
  lastApprovedAt: string;
  explicit: 'trusted' | 'blocked' | null;
  trusted: boolean;
  blocked: boolean;
  reason: 'blocked' | 'whitelist' | 'domain' | 'approved_count' | 'none';
}

const REASON_LABELS: Record<AuthorRow['reason'], string> = {
  blocked: 'gesperrt',
  whitelist: 'manuell / Whitelist',
  domain: 'Mail-Domain passt',
  approved_count: 'ab 5 freigegebenen Meldungen',
  none: 'noch nicht vertraut',
};

interface Suggestion {
  domain: string;
  veranstalter: string[];
  eventCount: number;
}

const QUICK_LABELS: Record<string, string> = {
  sold_out: 'Ausverkauft',
  waitlist: 'Warteliste',
  cancelled: 'Abgesagt',
  postponed: 'Termin verschoben',
  delete_request: 'Entfernt',
};

const btn =
  'px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-colors disabled:opacity-50';

export function AdminEditActivity({
  fetchJson,
  onFeedback,
}: {
  fetchJson: FetchJson;
  onFeedback?: (msg: string, isError?: boolean) => void;
}) {
  const [items, setItems] = useState<LiveItem[]>([]);
  const [entries, setEntries] = useState<SenderEntry[]>([]);
  const [authors, setAuthors] = useState<AuthorRow[]>([]);
  const [minApproved, setMinApproved] = useState(5);
  const [authorFilter, setAuthorFilter] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [newType, setNewType] = useState<'domain' | 'email'>('domain');
  const [newValue, setNewValue] = useState('');
  const [newNote, setNewNote] = useState('');

  const say = useCallback(
    (msg: string, isError = false) => {
      onFeedback?.(msg, isError);
    },
    [onFeedback],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [activity, senders] = await Promise.all([
        fetchJson<{ items: LiveItem[] }>('/api/admin/edit-activity'),
        fetchJson<{ entries: SenderEntry[]; authors: AuthorRow[]; minApproved?: number }>('/api/admin/trusted-senders?authors=1'),
      ]);
      setItems(activity.items || []);
      setEntries(senders.entries || []);
      setAuthors(senders.authors || []);
      if (senders.minApproved) setMinApproved(senders.minApproved);
    } catch (err) {
      say(err instanceof Error ? err.message : 'Laden fehlgeschlagen.', true);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, say]);

  useEffect(() => {
    void load();
  }, [load]);

  const runActivity = async (id: string, action: 'revert' | 'confirm') => {
    setBusy(true);
    try {
      const res = await fetchJson<{ reverted?: string[]; skipped?: string[] }>('/api/admin/edit-activity', {
        method: 'POST',
        body: JSON.stringify({ submissionId: id, action }),
      });
      say(
        action === 'revert'
          ? `Änderung zurückgenommen (${(res.reverted || []).length} Feld(er)${
              res.skipped && res.skipped.length ? `, übersprungen weil seither geändert: ${res.skipped.join(', ')}` : ''
            }).`
          : 'Absage bestätigt.',
      );
      await load();
    } catch (err) {
      say(err instanceof Error ? err.message : 'Aktion fehlgeschlagen.', true);
    } finally {
      setBusy(false);
    }
  };

  const saveSender = async (
    action: 'add' | 'revoke',
    type: 'domain' | 'email',
    value: string,
    level: 'trusted' | 'blocked' = 'trusted',
    note = '',
  ) => {
    setBusy(true);
    try {
      await fetchJson('/api/admin/trusted-senders', {
        method: 'POST',
        body: JSON.stringify({ action, type, value, level, note }),
      });
      say(
        action === 'add'
          ? `${type === 'domain' ? 'Domain' : 'E-Mail'} ${value} ${level === 'blocked' ? 'gesperrt' : 'als vertrauenswürdig gespeichert'}.`
          : `Eintrag ${value} entfernt.`,
      );
      setSuggestions((prev) => prev.filter((s) => s.domain !== value));
      await load();
    } catch (err) {
      say(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.', true);
    } finally {
      setBusy(false);
    }
  };

  const loadSuggestions = async () => {
    setBusy(true);
    try {
      const res = await fetchJson<{ suggestions: Suggestion[] }>('/api/admin/trusted-senders?suggest=1');
      setSuggestions(res.suggestions || []);
    } catch (err) {
      say(err instanceof Error ? err.message : 'Vorschläge konnten nicht geladen werden.', true);
    } finally {
      setBusy(false);
    }
  };

  const card =
    'rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 space-y-3';

  return (
    <div class="space-y-8">
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">
            Live übernommene Änderungen (Trust first)
          </h2>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading || busy}
            class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
          >
            Aktualisieren
          </button>
        </div>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
          Änderungen über Edit-Links, die ohne Vorab-Prüfung live gingen. Jede lässt sich mit einem Klick
          zurücknehmen; Absagen von nicht vertrauten Absendern sind als „wird geprüft“ markiert.
        </p>
        {loading ? (
          <p class="text-sm text-wcsNavy-500">Lade…</p>
        ) : items.length === 0 ? (
          <div class={`${card} text-sm text-wcsNavy-600 dark:text-slate-300`}>
            Noch keine automatisch übernommenen Änderungen.
          </div>
        ) : (
          items.map((item) => {
            const p = item.payload || {};
            const reverted = Boolean(p.revertedAt);
            const action = p.quickAction && p.quickAction !== 'none' ? QUICK_LABELS[p.quickAction] : '';
            return (
              <article key={item.id} class={`${card} ${reverted ? 'opacity-60' : ''}`}>
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{item.titel}</h3>
                  {action && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300">
                      {action}
                    </span>
                  )}
                  {p.cancellationPending && !p.confirmedAt && !reverted && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200">
                      Absage wird geprüft
                    </span>
                  )}
                  {reverted && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-500/20 text-slate-700 dark:text-slate-300">
                      zurückgenommen
                    </span>
                  )}
                </div>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                  {item.submittedAt.slice(0, 16).replace('T', ' ')} · {item.publishedEventId} ·{' '}
                  {item.reviewNote}
                  {p.editorName ? ` · von ${p.editorName}` : ''}
                  {item.submitterEmail ? ` · ${item.submitterEmail}` : ''}
                </p>
                {p.editorNote && <p class="text-xs text-wcsNavy-700 dark:text-slate-300">Notiz: {p.editorNote}</p>}
                <div class="space-y-0.5 text-xs">
                  {(p.diff || []).map((d) => (
                    <div key={d.field} class="text-wcsNavy-700 dark:text-slate-300">
                      <span class="font-semibold">{d.label}:</span>{' '}
                      <span class="line-through opacity-70">{d.before || '—'}</span> →{' '}
                      <span class="font-semibold text-emerald-700 dark:text-emerald-300">{d.after || '—'}</span>
                      {d.risk && <UrlRiskBanner risk={d.risk} />}
                    </div>
                  ))}
                  {p.archived && <div class="font-semibold text-rose-700 dark:text-rose-300">Event archiviert (Entfernen)</div>}
                </div>
                {!reverted && (
                  <div class="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runActivity(item.id, 'revert')}
                      class={`${btn} border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50`}
                    >
                      Zurücknehmen
                    </button>
                    {p.cancellationPending && !p.confirmedAt && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runActivity(item.id, 'confirm')}
                        class={`${btn} border-emerald-400 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40`}
                      >
                        Absage bestätigen
                      </button>
                    )}
                    {item.submitterEmail && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveSender('add', 'email', item.submitterEmail, 'trusted', 'aus Live-Änderung')}
                          class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
                        >
                          Absender vertrauen
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveSender('add', 'email', item.submitterEmail, 'blocked', 'aus Live-Änderung')}
                          class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
                        >
                          Absender sperren
                        </button>
                      </>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      <section class="space-y-3">
        <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">Autoren (aus freigegebenen Meldungen)</h2>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
          Alle erfassten Melder-E-Mail-Adressen. <strong>Vertrauen</strong> vergibt das Vertrauen sofort – auch wenn noch
          nicht genug Meldungen vorliegen. <strong>Nicht vertrauen</strong> sperrt (alles geht in die Prüfung).
          <strong> Automatisch</strong> nimmt die manuelle Entscheidung zurück (dann gelten Domain-Abgleich und
          Mindestanzahl).
        </p>
        <div class={card}>
          <input
            type="search"
            value={authorFilter}
            placeholder="Autor:innen filtern (E-Mail oder Event)…"
            onInput={(e) => setAuthorFilter((e.target as HTMLInputElement).value)}
            class="w-full rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700 text-xs max-h-[28rem] overflow-y-auto">
            {authors.length === 0 && (
              <li class="py-2 text-wcsNavy-500 dark:text-slate-400">Noch keine erfassten Autor:innen.</li>
            )}
            {authors
              .filter((a) => {
                const q = authorFilter.trim().toLowerCase();
                return !q || a.email.includes(q) || a.lastEventTitle.toLowerCase().includes(q);
              })
              .map((a) => (
                <li key={a.email} class="py-2 flex flex-wrap items-center justify-between gap-3">
                  <div class="min-w-0">
                    <div class="font-semibold truncate">{a.email}</div>
                    <div class="text-wcsNavy-500 dark:text-slate-400">
                      {a.eventCount} Event(s)
                      {a.reason === 'none' || a.reason === 'approved_count' ? ` (${a.eventCount}/${minApproved} für Auto-Vertrauen)` : ''}
                      {a.lastEventTitle ? ` · zuletzt: ${a.lastEventTitle}` : ''} ·{' '}
                      <span
                        class={
                          a.blocked
                            ? 'text-rose-700 dark:text-rose-300 font-semibold'
                            : a.trusted
                              ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                              : ''
                        }
                      >
                        {REASON_LABELS[a.reason]}
                      </span>
                    </div>
                  </div>
                  <div class="flex items-center gap-2" role="group" aria-label={`Vertrauen für ${a.email}`}>
                    {(
                      [
                        { id: 'auto', label: 'Automatisch', hint: 'Es gelten die automatischen Regeln (Domain, Mindestanzahl Meldungen)' },
                        { id: 'trusted', label: 'Vertrauen', hint: 'Sofort vertrauen – unabhängig von der Anzahl der Meldungen' },
                        { id: 'blocked', label: 'Nicht vertrauen', hint: 'Gesperrt: alle Änderungen gehen in die Prüfung' },
                      ] as const
                    ).map((opt) => {
                      const active = (a.explicit ?? 'auto') === opt.id;
                      const tone =
                        opt.id === 'trusted'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : opt.id === 'blocked'
                            ? 'bg-rose-600 border-rose-600 text-white'
                            : 'bg-wcsNavy-700 border-wcsNavy-700 text-white dark:bg-slate-500 dark:border-slate-500';
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          title={opt.hint}
                          aria-pressed={active}
                          disabled={busy || active}
                          onClick={() =>
                            opt.id === 'auto'
                              ? void saveSender('revoke', 'email', a.email)
                              : void saveSender('add', 'email', a.email, opt.id, 'manuell (Autorenliste)')
                          }
                          class={`${btn} ${
                            active
                              ? tone
                              : 'border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-400'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </li>
              ))}
          </ul>
        </div>
      </section>

      <section class="space-y-3">
        <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">Vertrauenswürdige Absender</h2>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
          Automatisch vertraut wird ab 5 freigegebenen Erst-Meldungen oder wenn die Mail-Domain zur Event-Website
          passt. Hier ergänzt du Domains/Adressen manuell (Sofort-Vertrauen) oder sperrst Absender.
        </p>
        <div class={card}>
          <div class="flex flex-wrap gap-2 items-end">
            <select
              value={newType}
              onChange={(e) => setNewType((e.target as HTMLSelectElement).value as 'domain' | 'email')}
              class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
            >
              <option value="domain">Domain</option>
              <option value="email">E-Mail</option>
            </select>
            <input
              type="text"
              value={newValue}
              placeholder={newType === 'domain' ? 'kressler.de' : 'name@example.org'}
              onInput={(e) => setNewValue((e.target as HTMLInputElement).value)}
              class="flex-1 min-w-[12rem] rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
            />
            <input
              type="text"
              value={newNote}
              placeholder="Notiz (optional)"
              onInput={(e) => setNewNote((e.target as HTMLInputElement).value)}
              class="w-44 rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
            />
            <button
              type="button"
              disabled={busy || !newValue.trim()}
              onClick={() => {
                void saveSender('add', newType, newValue.trim(), 'trusted', newNote.trim()).then(() => {
                  setNewValue('');
                  setNewNote('');
                });
              }}
              class={`${btn} bg-wcsPink-500 border-wcsPink-500 text-white`}
            >
              Vertrauen
            </button>
            <button
              type="button"
              disabled={busy || !newValue.trim()}
              onClick={() => {
                void saveSender('add', newType, newValue.trim(), 'blocked', newNote.trim()).then(() => {
                  setNewValue('');
                  setNewNote('');
                });
              }}
              class={`${btn} border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300`}
            >
              Sperren
            </button>
          </div>

          <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700 text-xs">
            {entries.filter((e) => !e.revoked_at).length === 0 && (
              <li class="py-2 text-wcsNavy-500 dark:text-slate-400">Noch keine Einträge.</li>
            )}
            {entries
              .filter((e) => !e.revoked_at)
              .map((e) => (
                <li key={`${e.type}:${e.value}`} class="py-2 flex flex-wrap items-center gap-2 justify-between">
                  <span>
                    <span
                      class={`px-1.5 py-0.5 rounded-full text-[10px] font-bold mr-2 ${
                        e.level === 'blocked'
                          ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {e.level === 'blocked' ? 'gesperrt' : 'vertraut'}
                    </span>
                    <span class="font-semibold">{e.value}</span>{' '}
                    <span class="text-wcsNavy-500 dark:text-slate-400">
                      ({e.type}){e.note ? ` · ${e.note}` : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveSender('revoke', e.type, e.value)}
                    class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
                  >
                    Entfernen
                  </button>
                </li>
              ))}
          </ul>
        </div>

        <div class={card}>
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">Vorschläge aus Veranstalter-Websites</h3>
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadSuggestions()}
              class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
            >
              Vorschläge laden
            </button>
          </div>
          {suggestions.length > 0 && (
            <ul class="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <li key={s.domain}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveSender('add', 'domain', s.domain, 'trusted', s.veranstalter.join(' / '))}
                    title={`${s.veranstalter.join(' / ')} · ${s.eventCount} Event(s)`}
                    class="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-400"
                  >
                    + {s.domain} <span class="opacity-60">({s.eventCount})</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
