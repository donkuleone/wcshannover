import { useCallback, useEffect, useState } from 'preact/hooks';
import type { EventDiffEntry } from '../lib/editTokens.ts';
import type { FieldsRisk } from '../lib/urlRisk.ts';
import { UrlRiskBanner } from './UrlRiskBanner.tsx';
import { ta } from '../lib/adminI18n.ts';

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
    autoPublished?: boolean;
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
  level: 'trusted' | 'blocked' | 'admin';
  note: string;
  created_at: string;
  revoked_at: string | null;
}

interface HeroRequest {
  id: string;
  email: string;
  name: string;
  organisation: string;
  website: string;
  message: string;
  locale: string;
  sourceBrand: string;
  createdAt: string;
  urlRisk: FieldsRisk | null;
  eventCount: number;
  events: Array<{ id: string; titel: string }>;
}

interface AuthorRow {
  email: string;
  eventCount: number;
  lastEventTitle: string;
  lastApprovedAt: string;
  explicit: 'trusted' | 'blocked' | 'admin' | null;
  trusted: boolean;
  blocked: boolean;
  hero?: boolean;
  reason: 'blocked' | 'hero' | 'whitelist' | 'domain' | 'approved_count' | 'none';
}

const REASON_LABELS: Record<AuthorRow['reason'], string> = {
  blocked: 'gesperrt',
  hero: 'Community Hero',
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
  const [heroRequests, setHeroRequests] = useState<HeroRequest[]>([]);
  const [heroNotes, setHeroNotes] = useState<Record<string, string>>({});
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
      const [activity, senders, heroes] = await Promise.all([
        fetchJson<{ items: LiveItem[] }>('/api/admin/edit-activity'),
        fetchJson<{ entries: SenderEntry[]; authors: AuthorRow[]; minApproved?: number }>('/api/admin/trusted-senders?authors=1'),
        fetchJson<{ requests: HeroRequest[] }>('/api/admin/hero-requests').catch(() => ({ requests: [] as HeroRequest[] })),
      ]);
      setItems(activity.items || []);
      setEntries(senders.entries || []);
      setAuthors(senders.authors || []);
      setHeroRequests(heroes.requests || []);
      if (senders.minApproved) setMinApproved(senders.minApproved);
    } catch (err) {
      say(err instanceof Error ? err.message : ta('Laden fehlgeschlagen.'), true);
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
      const revertedCount = (res.reverted || []).length;
      const skippedFields = (res.skipped || []).join(', ');
      say(
        action === 'revert'
          ? skippedFields
            ? ta('Änderung zurückgenommen ({count} Feld(er)); übersprungen, weil seither geändert: {fields}.', { count: revertedCount, fields: skippedFields })
            : ta('Änderung zurückgenommen ({count} Feld(er)).', { count: revertedCount })
          : ta('Absage bestätigt.'),
      );
      await load();
    } catch (err) {
      say(err instanceof Error ? err.message : ta('Aktion fehlgeschlagen.'), true);
    } finally {
      setBusy(false);
    }
  };

  const decideHero = async (id: string, action: 'approve' | 'reject') => {
    setBusy(true);
    try {
      const res = await fetchJson<{ notified?: boolean }>('/api/admin/hero-requests', {
        method: 'POST',
        body: JSON.stringify({ id, action, note: heroNotes[id] || '' }),
      });
      say(
        action === 'approve'
          ? res.notified
            ? ta('Community Hero freigeschaltet – Willkommens-Mail gesendet.')
            : ta('Community Hero freigeschaltet.')
          : res.notified
            ? ta('Anfrage abgelehnt – Mail gesendet.')
            : ta('Anfrage abgelehnt.'),
      );
      setHeroNotes((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await load();
    } catch (err) {
      say(err instanceof Error ? err.message : ta('Aktion fehlgeschlagen.'), true);
    } finally {
      setBusy(false);
    }
  };

  const saveSender = async (
    action: 'add' | 'revoke',
    type: 'domain' | 'email',
    value: string,
    level: 'trusted' | 'blocked' | 'admin' = 'trusted',
    note = '',
  ) => {
    setBusy(true);
    try {
      await fetchJson('/api/admin/trusted-senders', {
        method: 'POST',
        body: JSON.stringify({ action, type, value, level, note }),
      });
      const isDomain = type === 'domain';
      say(
        action === 'add'
          ? level === 'admin'
            ? ta('E-Mail {value} als Community Hero gespeichert.', { value })
            : level === 'blocked'
            ? isDomain
              ? ta('Domain {value} gesperrt.', { value })
              : ta('E-Mail {value} gesperrt.', { value })
            : isDomain
              ? ta('Domain {value} als vertrauenswürdig gespeichert.', { value })
              : ta('E-Mail {value} als vertrauenswürdig gespeichert.', { value })
          : ta('Eintrag {value} entfernt.', { value }),
      );
      setSuggestions((prev) => prev.filter((s) => s.domain !== value));
      await load();
    } catch (err) {
      say(err instanceof Error ? err.message : ta('Speichern fehlgeschlagen.'), true);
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
      say(err instanceof Error ? err.message : ta('Vorschläge konnten nicht geladen werden.'), true);
    } finally {
      setBusy(false);
    }
  };

  const card =
    'rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 space-y-3';

  return (
    <div class="space-y-8">
      <section class="space-y-3" id="hero-requests">
        <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">
          {ta('Community-Hero-Anfragen')}
          {heroRequests.length > 0 && (
            <span class="ml-2 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200">
              {heroRequests.length}
            </span>
          )}
        </h2>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
          {ta('Freiwillige, die den Community-Hero-Status beantragt haben. Nach Freigabe gehen alle ihre Änderungen sofort live (außer bei Phishing-Verdacht).')}
        </p>
        {heroRequests.length === 0 ? (
          <div class={`${card} text-sm text-wcsNavy-600 dark:text-slate-300`}>{ta('Aktuell keine offenen Hero-Anfragen.')}</div>
        ) : (
          heroRequests.map((r) => (
            <article key={r.id} class={card}>
              <div class="flex flex-wrap items-center gap-2">
                <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">🦸 {r.name}</h3>
                <span class="text-xs text-wcsNavy-600 dark:text-slate-400">{r.email}</span>
                <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-wcsNavy-200/70 dark:bg-slate-700 text-wcsNavy-700 dark:text-slate-200">
                  {r.sourceBrand} · {r.locale.toUpperCase()}
                </span>
              </div>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                {r.createdAt.slice(0, 16).replace('T', ' ')} · {r.eventCount} {ta('Event(s)')}
                {r.events.length > 0 ? `: ${r.events.map((e) => e.titel).join(', ')}` : ''}
              </p>
              {r.organisation && (
                <p class="text-xs">
                  <span class="font-semibold">{ta('Verein / Organisation:')}</span> {r.organisation}
                </p>
              )}
              {r.website && (
                <p class="text-xs break-all">
                  <span class="font-semibold">{ta('Website / Profil:')}</span> <code>{r.website}</code>
                </p>
              )}
              <UrlRiskBanner risk={r.urlRisk} />
              {r.message && <p class="text-xs text-wcsNavy-700 dark:text-slate-300 whitespace-pre-line">{r.message}</p>}
              <input
                type="text"
                value={heroNotes[r.id] || ''}
                placeholder={ta('Optionale persönliche Notiz an die Person (wird in der Mail mitgesendet)…')}
                onInput={(e) => setHeroNotes((prev) => ({ ...prev, [r.id]: (e.target as HTMLInputElement).value }))}
                class="w-full rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
              />
              <div class="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decideHero(r.id, 'approve')}
                  class={`${btn} bg-amber-500 border-amber-500 text-white`}
                >
                  {ta('Als Community Hero freischalten')}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void decideHero(r.id, 'reject')}
                  class={`${btn} border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300`}
                >
                  {ta('Ablehnen')}
                </button>
              </div>
            </article>
          ))
        )}
      </section>
      <section class="space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">{ta('Live übernommene Änderungen (Trust first)')}</h2>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading || busy}
            class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
          >{ta('Aktualisieren')}</button>
        </div>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">{ta('Änderungen über Edit-Links, die ohne Vorab-Prüfung live gingen. Jede lässt sich mit einem Klick zurücknehmen; Absagen von nicht vertrauten Absendern sind als „wird geprüft“ markiert.')}</p>
        {loading ? (
          <p class="text-sm text-wcsNavy-500">{ta('Lade…')}</p>
        ) : items.length === 0 ? (
          <div class={`${card} text-sm text-wcsNavy-600 dark:text-slate-300`}>{ta('Noch keine automatisch übernommenen Änderungen.')}</div>
        ) : (
          items.map((item) => {
            const p = item.payload || {};
            const reverted = Boolean(p.revertedAt);
            const action = p.quickAction && p.quickAction !== 'none' ? ta(QUICK_LABELS[p.quickAction]) : '';
            return (
              <article key={item.id} class={`${card} ${reverted ? 'opacity-60' : ''}`}>
                <div class="flex flex-wrap items-center gap-2">
                  <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{item.titel}</h3>
                  {p.autoPublished && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200">
                      {ta('Neues Event (Community Hero)')}
                    </span>
                  )}
                  {action && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300">
                      {action}
                    </span>
                  )}
                  {p.cancellationPending && !p.confirmedAt && !reverted && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-800 dark:text-amber-200">{ta('Absage wird geprüft')}</span>
                  )}
                  {reverted && (
                    <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-500/20 text-slate-700 dark:text-slate-300">{ta('zurückgenommen')}</span>
                  )}
                </div>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                  {item.submittedAt.slice(0, 16).replace('T', ' ')} · {item.publishedEventId} ·{' '}
                  {item.reviewNote}
                  {p.editorName ? ta(' · von {editorName}', { editorName: p.editorName }) : ''}
                  {item.submitterEmail ? ` · ${item.submitterEmail}` : ''}
                </p>
                {p.editorNote && <p class="text-xs text-wcsNavy-700 dark:text-slate-300">{ta('Notiz:')}{' '}{p.editorNote}</p>}
                <div class="space-y-0.5 text-xs">
                  {(p.diff || []).map((d) => (
                    <div key={d.field} class="text-wcsNavy-700 dark:text-slate-300">
                      <span class="font-semibold">{ta(d.label)}:</span>{' '}
                      <span class="line-through opacity-70">{d.before || '—'}</span> →{' '}
                      <span class="font-semibold text-emerald-700 dark:text-emerald-300">{d.after || '—'}</span>
                      {d.risk && <UrlRiskBanner risk={d.risk} />}
                    </div>
                  ))}
                  {p.archived && <div class="font-semibold text-rose-700 dark:text-rose-300">{ta('Event archiviert (Entfernen)')}</div>}
                </div>
                {!reverted && (
                  <div class="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void runActivity(item.id, 'revert')}
                      class={`${btn} border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50`}
                    >{ta('Zurücknehmen')}</button>
                    {p.cancellationPending && !p.confirmedAt && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void runActivity(item.id, 'confirm')}
                        class={`${btn} border-emerald-400 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40`}
                      >{ta('Absage bestätigen')}</button>
                    )}
                    {item.submitterEmail && (
                      <>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveSender('add', 'email', item.submitterEmail, 'trusted', 'aus Live-Änderung')}
                          class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
                        >{ta('Absender vertrauen')}</button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void saveSender('add', 'email', item.submitterEmail, 'blocked', 'aus Live-Änderung')}
                          class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
                        >{ta('Absender sperren')}</button>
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
        <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">{ta('Autoren (aus freigegebenen Meldungen)')}</h2>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">{ta('Alle erfassten Melder-E-Mail-Adressen.')}{' '}<strong>{ta('Vertrauen')}</strong>{' '}{ta('vergibt das Vertrauen sofort – auch wenn noch nicht genug Meldungen vorliegen.')}{' '}<strong>{ta('Nicht vertrauen')}</strong>{' '}{ta('sperrt (alles geht in die Prüfung).')}<strong>{' '}{ta('Automatisch')}</strong>{' '}{ta('nimmt die manuelle Entscheidung zurück (dann gelten Domain-Abgleich und Mindestanzahl).')}</p>
        <div class={card}>
          <input
            type="search"
            value={authorFilter}
            placeholder={ta('Autor:innen filtern (E-Mail oder Event)…')}
            onInput={(e) => setAuthorFilter((e.target as HTMLInputElement).value)}
            class="w-full rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
          />
          <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700 text-xs max-h-[28rem] overflow-y-auto">
            {authors.length === 0 && (
              <li class="py-2 text-wcsNavy-500 dark:text-slate-400">{ta('Noch keine erfassten Autor:innen.')}</li>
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
                      {a.eventCount}{' '}{ta('Event(s)')}{a.reason === 'none' || a.reason === 'approved_count' ? ta(' ({eventCount}/{minApproved} für Auto-Vertrauen)', { eventCount: a.eventCount, minApproved }) : ''}
                      {a.lastEventTitle ? ta(' · zuletzt: {lastEventTitle}', { lastEventTitle: a.lastEventTitle }) : ''} ·{' '}
                      <span
                        class={
                          a.blocked
                            ? 'text-rose-700 dark:text-rose-300 font-semibold'
                            : a.trusted
                              ? 'text-emerald-700 dark:text-emerald-300 font-semibold'
                              : ''
                        }
                      >
                        {ta(REASON_LABELS[a.reason])}
                      </span>
                    </div>
                  </div>
                  <div class="flex items-center gap-2" role="group" aria-label={ta('Vertrauen für {email}', { email: a.email })}>
                    {(
                      [
                        { id: 'auto', label: ta('Automatisch'), hint: ta('Es gelten die automatischen Regeln (Domain, Mindestanzahl Meldungen)') },
                        { id: 'trusted', label: ta('Vertrauen'), hint: ta('Sofort vertrauen – unabhängig von der Anzahl der Meldungen') },
                        { id: 'admin', label: ta('Community Hero'), hint: ta('Community Hero: alle Änderungen gehen sofort live (außer verdächtige Links)') },
                        { id: 'blocked', label: ta('Nicht vertrauen'), hint: ta('Gesperrt: alle Änderungen gehen in die Prüfung') },
                      ] as const
                    ).map((opt) => {
                      const active = (a.explicit ?? 'auto') === opt.id;
                      const tone =
                        opt.id === 'trusted'
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : opt.id === 'admin'
                            ? 'bg-amber-500 border-amber-500 text-white'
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
        <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">{ta('Vertrauenswürdige Absender')}</h2>
        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">{ta('Automatisch vertraut wird ab 5 freigegebenen Erst-Meldungen oder wenn die Mail-Domain zur Event-Website passt. Hier ergänzt du Domains/Adressen manuell (Sofort-Vertrauen) oder sperrst Absender.')}</p>
        <div class={card}>
          <div class="flex flex-wrap gap-2 items-end">
            <select
              value={newType}
              onChange={(e) => setNewType((e.target as HTMLSelectElement).value as 'domain' | 'email')}
              class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1.5 text-xs"
            >
              <option value="domain">{ta('Domain')}</option>
              <option value="email">{ta('E-Mail')}</option>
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
              placeholder={ta('Notiz (optional)')}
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
            >{ta('Vertrauen')}</button>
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
            >{ta('Sperren')}</button>
          </div>

          <ul class="divide-y divide-wcsNavy-200 dark:divide-slate-700 text-xs">
            {entries.filter((e) => !e.revoked_at).length === 0 && (
              <li class="py-2 text-wcsNavy-500 dark:text-slate-400">{ta('Noch keine Einträge.')}</li>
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
                          : e.level === 'admin'
                            ? 'bg-amber-500/20 text-amber-800 dark:text-amber-200'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {e.level === 'blocked' ? ta('gesperrt') : e.level === 'admin' ? ta('Community Hero') : ta('vertraut')}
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
                  >{ta('Entfernen')}</button>
                </li>
              ))}
          </ul>
        </div>

        <div class={card}>
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{ta('Vorschläge aus Veranstalter-Websites')}</h3>
            <button
              type="button"
              disabled={busy}
              onClick={() => void loadSuggestions()}
              class={`${btn} border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200`}
            >{ta('Vorschläge laden')}</button>
          </div>
          {suggestions.length > 0 && (
            <ul class="flex flex-wrap gap-2">
              {suggestions.map((s) => (
                <li key={s.domain}>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void saveSender('add', 'domain', s.domain, 'trusted', s.veranstalter.join(' / '))}
                    title={ta('{p0} · {eventCount} Event(s)', { p0: s.veranstalter.join(' / '), eventCount: s.eventCount })}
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
