import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import type { ProCommunityVoice, ProVideoHighlight } from '../lib/pros.ts';
import type { ProProfileField } from '../lib/proProfiles.ts';
import type { WsdcMatchCandidate, WsdcPointsSummary } from '../lib/wsdcPoints.ts';

interface AdminProfile {
  slug: string;
  name?: string;
  homeBase?: string;
  wsdcDivision?: string;
  wsdcSummary?: WsdcPointsSummary;
  wsdcId?: number | null;
  wsdcMatchStatus?: string;
  wsdcCandidates?: WsdcMatchCandidate[];
  wsdcSyncedAt?: string;
  hideWsdcPoints?: boolean;
  taglineDe?: string;
  taglineEn?: string;
  bioDe?: string;
  bioEn?: string;
  teachingFocus?: string[];
  communityVoices?: ProCommunityVoice[];
  videoHighlights?: ProVideoHighlight[];
  videosSyncedAt?: string;
  sources?: string[];
  updatedAtIso: string;
  isManual: boolean;
  lockedFields: ProProfileField[];
  removed: boolean;
}

interface ProfilesPayload {
  ok: boolean;
  profiles: AdminProfile[];
  migrationPending?: boolean;
}

interface AdminProProfilesProps {
  fetchJson: <T>(url: string, init?: RequestInit) => Promise<T>;
  onFeedback: (msg: string, isError?: boolean) => void;
}

interface FormState {
  slug: string;
  name: string;
  homeBase: string;
  wsdcDivision: string;
  wsdcId: string;
  wsdcSummary: WsdcPointsSummary | null;
  wsdcCandidates: WsdcMatchCandidate[];
  hideWsdcPoints: boolean;
  taglineDe: string;
  taglineEn: string;
  bioDe: string;
  bioEn: string;
  teachingFocus: string;
  sources: string;
  communityVoices: string;
  videoHighlights: string;
  isManual: boolean;
  removed: boolean;
  lockedFields: ProProfileField[];
}

const EMPTY_FORM: FormState = {
  slug: '',
  name: '',
  homeBase: '',
  wsdcDivision: '',
  wsdcId: '',
  wsdcSummary: null,
  wsdcCandidates: [],
  hideWsdcPoints: false,
  taglineDe: '',
  taglineEn: '',
  bioDe: '',
  bioEn: '',
  teachingFocus: '',
  sources: '',
  communityVoices: '[]',
  videoHighlights: '[]',
  isManual: false,
  removed: false,
  lockedFields: [],
};

function toForm(p: AdminProfile): FormState {
  return {
    slug: p.slug,
    name: p.name || '',
    homeBase: p.homeBase || '',
    wsdcDivision: p.wsdcDivision || '',
    wsdcId: p.wsdcId === null || p.wsdcId === undefined ? '' : String(p.wsdcId),
    wsdcSummary: p.wsdcSummary || null,
    wsdcCandidates: p.wsdcCandidates || [],
    hideWsdcPoints: Boolean(p.hideWsdcPoints),
    taglineDe: p.taglineDe || '',
    taglineEn: p.taglineEn || '',
    bioDe: p.bioDe || '',
    bioEn: p.bioEn || '',
    teachingFocus: (p.teachingFocus || []).join(', '),
    sources: (p.sources || []).join('\n'),
    communityVoices: JSON.stringify(p.communityVoices || [], null, 2),
    videoHighlights: JSON.stringify(p.videoHighlights || [], null, 2),
    isManual: p.isManual,
    removed: p.removed,
    lockedFields: p.lockedFields || [],
  };
}

const INPUT_CLASS =
  'w-full rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-950 px-2.5 py-1.5 text-sm text-wcsNavy-900 dark:text-slate-100';

export function AdminProProfiles({ fetchJson, onFeedback }: AdminProProfilesProps) {
  const [profiles, setProfiles] = useState<AdminProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [query, setQuery] = useState('');
  const [showRemoved, setShowRemoved] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wsdcChecking, setWsdcChecking] = useState(false);
  const [wsdcPreviewMsg, setWsdcPreviewMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const payload = await fetchJson<ProfilesPayload>('/api/admin/pro-profiles?removed=1');
      setProfiles(payload.profiles || []);
      setPending(Boolean(payload.migrationPending));
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Pro-Profile konnten nicht geladen werden.'), true);
    } finally {
      setLoading(false);
    }
  }, [fetchJson, onFeedback]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return profiles.filter((p) => {
      if (p.removed && !showRemoved) return false;
      if (!q) return true;
      return `${p.slug} ${p.name || ''} ${p.homeBase || ''}`.toLowerCase().includes(q);
    });
  }, [profiles, query, showRemoved]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => (prev ? { ...prev, [key]: value } : prev));

  const toggleLock = (field: ProProfileField) =>
    setForm((prev) => {
      if (!prev) return prev;
      const has = prev.lockedFields.includes(field);
      return {
        ...prev,
        lockedFields: has ? prev.lockedFields.filter((f) => f !== field) : [...prev.lockedFields, field],
      };
    });

  const ambiguousProfiles = useMemo(
    () => profiles.filter((p) => !p.removed && p.wsdcMatchStatus === 'ambiguous'),
    [profiles],
  );

  const confirmWsdcId = async (p: AdminProfile, wscid: number) => {
    setBusy(true);
    try {
      let wsdcSummary: WsdcPointsSummary | undefined;
      if (wscid > 0) {
        try {
          const preview = await fetchJson<{ ok: boolean; summary?: WsdcPointsSummary }>(
            `/api/admin/wsdc-lookup?id=${encodeURIComponent(String(wscid))}`,
          );
          if (preview.summary) wsdcSummary = preview.summary;
        } catch {
          // Best-effort Vorschau; der nächste wöchentliche Sync lädt die Summary nach.
        }
      }
      await fetchJson('/api/admin/pro-profiles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: p.slug,
          wsdcId: wscid,
          ...(wsdcSummary ? { wsdcSummary } : {}),
        }),
      });
      onFeedback(
        wscid === 0
          ? ta('Profil "{slug}" als ohne WSDC-Eintrag markiert.', { slug: p.slug })
          : ta('WSDC-ID #{id} für "{slug}" bestätigt.', { id: wscid, slug: p.slug }),
      );
      await load();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('WSDC-ID konnte nicht gespeichert werden.'), true);
    } finally {
      setBusy(false);
    }
  };

  const checkWsdcLive = async () => {
    if (!form) return;
    const rawId = form.wsdcId.trim();
    if (!rawId || !/^\d+$/.test(rawId) || Number(rawId) <= 0) {
      setWsdcPreviewMsg(ta('Bitte eine gültige numerische WSDC-ID eingeben.'));
      return;
    }
    setWsdcChecking(true);
    setWsdcPreviewMsg(null);
    try {
      const res = await fetchJson<{ ok: boolean; summary?: WsdcPointsSummary }>(
        `/api/admin/wsdc-lookup?id=${encodeURIComponent(rawId)}`,
      );
      if (res.summary) {
        setForm((prev) => (prev ? { ...prev, wsdcSummary: res.summary! } : prev));
        const prim = res.summary.primary;
        const sec = res.summary.secondary;
        const label = `${res.summary.registryName} · ${prim.role}: ${prim.highestDivision || prim.required || '—'} ${prim.highestPoints} Pts${
          sec ? ` · ${sec.role}: ${sec.highestDivision || sec.required || '—'} ${sec.highestPoints} Pts` : ''
        }`;
        setWsdcPreviewMsg(label);
      } else {
        setWsdcPreviewMsg(ta('Keine WSDC-Daten für diese ID gefunden.'));
      }
    } catch (err) {
      setWsdcPreviewMsg(err instanceof Error ? err.message : ta('Fehler bei der WSDC-Abfrage.'));
    } finally {
      setWsdcChecking(false);
    }
  };

  const save = async () => {
    if (!form) return;
    let voices: unknown;
    try {
      voices = JSON.parse(form.communityVoices || '[]');
    } catch {
      onFeedback(ta('Community Voices: ungültiges JSON.'), true);
      return;
    }
    let videoHighlights: unknown;
    try {
      videoHighlights = JSON.parse(form.videoHighlights || '[]');
    } catch {
      onFeedback(ta('YouTube-Highlights: ungültiges JSON.'), true);
      return;
    }
    const rawWsdcId = form.wsdcId.trim();
    const parsedWsdcId = rawWsdcId === '' ? null : Number(rawWsdcId);
    if (parsedWsdcId !== null && (!Number.isInteger(parsedWsdcId) || parsedWsdcId < 0)) {
      onFeedback(ta('Ungültige WSDC-ID (leer, 0 oder positive Ganzzahl).'), true);
      return;
    }
    setBusy(true);
    try {
      await fetchJson('/api/admin/pro-profiles', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: form.slug.trim().toLowerCase(),
          name: form.name,
          homeBase: form.homeBase,
          wsdcDivision: form.wsdcDivision,
          wsdcId: parsedWsdcId,
          ...(parsedWsdcId && parsedWsdcId > 0 && form.wsdcSummary ? { wsdcSummary: form.wsdcSummary } : {}),
          hideWsdcPoints: form.hideWsdcPoints,
          taglineDe: form.taglineDe,
          taglineEn: form.taglineEn,
          bioDe: form.bioDe,
          bioEn: form.bioEn,
          teachingFocus: form.teachingFocus.split(',').map((s) => s.trim()).filter(Boolean),
          sources: form.sources.split('\n').map((s) => s.trim()).filter(Boolean),
          communityVoices: voices,
          videoHighlights,
          isManual: form.isManual,
          removed: form.removed,
          lockedFields: form.lockedFields,
        }),
      });
      onFeedback(ta('Profil "{slug}" gespeichert – Live-Seite wird beim nächsten Sync aktualisiert.', { slug: form.slug }));
      setForm(null);
      setWsdcPreviewMsg(null);
      await load();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Profil konnte nicht gespeichert werden.'), true);
    } finally {
      setBusy(false);
    }
  };

  const remove = async (p: AdminProfile) => {
    setBusy(true);
    try {
      await fetchJson(`/api/admin/pro-profiles?slug=${encodeURIComponent(p.slug)}`, { method: 'DELETE' });
      onFeedback(ta('Profil "{slug}" entfernt (Tombstone).', { slug: p.slug }));
      if (form?.slug === p.slug) setForm(null);
      await load();
    } catch (err) {
      onFeedback(err instanceof Error ? err.message : ta('Profil konnte nicht entfernt werden.'), true);
    } finally {
      setBusy(false);
    }
  };

  const lockRows: { field: ProProfileField; label: string }[] = form
    ? [
        { field: 'name', label: ta('Name') },
        { field: 'homeBase', label: ta('Heimatbasis') },
        { field: 'wsdcDivision', label: ta('WSDC-Division') },
        { field: 'taglineDe', label: ta('Tagline (DE)') },
        { field: 'taglineEn', label: ta('Tagline (EN)') },
        { field: 'bioDe', label: ta('Bio (DE)') },
        { field: 'bioEn', label: ta('Bio (EN)') },
        { field: 'teachingFocus', label: ta('Unterrichtsfokus') },
        { field: 'communityVoices', label: ta('Community Voices') },
        { field: 'videoHighlights', label: ta('YouTube-Highlights') },
        { field: 'sources', label: ta('Quellen') },
      ]
    : [];

  const labelOf = (field: ProProfileField) => lockRows.find((r) => r.field === field)?.label || field;

  const lockBox = (field: ProProfileField) => (
    <label class="inline-flex items-center gap-1 text-[11px] text-wcsNavy-500 dark:text-slate-400 cursor-pointer select-none">
      <input
        type="checkbox"
        checked={form?.lockedFields.includes(field) ?? false}
        onChange={() => toggleLock(field)}
        class="rounded border-slate-300"
      />
      🔒 {ta('Feld sperren')}
    </label>
  );

  return (
    <section
      class="rounded-2xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-4 shadow-sm"
      data-admin-pro-profiles
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-sm sm:text-base font-bold text-wcsNavy-900 dark:text-white">{ta('Kuratierte Pro-Profile')}</h3>
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {ta('Quelle: Cloudflare D1 – manuelle Änderungen schützen vor Überschreiben durch den Profil-Prompt.')}
          </p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <input
            type="search"
            value={query}
            onInput={(e) => setQuery((e.target as HTMLInputElement).value)}
            placeholder={ta('Suchen …')}
            class={`${INPUT_CLASS} !w-44`}
          />
          <label class="inline-flex items-center gap-1.5 text-xs text-wcsNavy-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={showRemoved}
              onChange={(e) => setShowRemoved((e.target as HTMLInputElement).checked)}
              class="rounded border-slate-300"
            />
            {ta('Entfernte anzeigen')}
          </label>
          <button
            type="button"
            onClick={() => {
              setForm({ ...EMPTY_FORM });
              setIsNew(true);
            }}
            class="rounded-lg bg-wcsNavy-900 text-white dark:bg-white dark:text-wcsNavy-900 px-3 py-1.5 text-xs font-semibold"
          >
            {ta('Neues Profil')}
          </button>
        </div>
      </div>

      {pending && (
        <p class="text-xs rounded-lg bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 p-2">
          {ta('Migration 017 (pro_profiles) ist in D1 noch nicht angewendet.')}
        </p>
      )}

      {ambiguousProfiles.length > 0 && (
        <div
          class="rounded-xl border border-amber-300/70 dark:border-amber-700/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 space-y-2.5"
          data-admin-wsdc-ambiguous
        >
          <div class="flex items-center justify-between gap-2">
            <h4 class="text-xs font-bold text-amber-900 dark:text-amber-200">
              {ta('Offene WSDC-Zuordnungen ({n})', { n: ambiguousProfiles.length })}
            </h4>
            <span class="text-[11px] text-amber-800/80 dark:text-amber-300/80">
              {ta('Bitte Kandidaten per Klick bestätigen oder als ohne WSDC-Eintrag markieren.')}
            </span>
          </div>
          <div class="space-y-2">
            {ambiguousProfiles.map((p) => (
              <div
                key={p.slug}
                class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white dark:bg-wcsNavy-900 border border-amber-200/80 dark:border-amber-800/50 px-3 py-2 text-xs"
              >
                <div class="min-w-0">
                  <span class="font-bold text-wcsNavy-900 dark:text-white">{p.name || p.slug}</span>
                  {p.wsdcDivision && (
                    <span class="ml-1.5 text-[11px] text-wcsNavy-500 dark:text-slate-400">({p.wsdcDivision})</span>
                  )}
                </div>
                <div class="flex flex-wrap items-center gap-1.5">
                  {(p.wsdcCandidates || []).map((cand) => (
                    <button
                      key={cand.wscid}
                      type="button"
                      disabled={busy}
                      onClick={() => void confirmWsdcId(p, cand.wscid)}
                      class="rounded-md border border-wcsPink-400/60 bg-wcsPink-500/10 hover:bg-wcsPink-500/20 text-wcsPink-700 dark:text-wcsPink-300 px-2 py-1 text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {cand.name} (#{cand.wscid}
                      {cand.division ? ` · ${cand.division}${cand.points !== undefined ? ` ${cand.points}` : ''}` : ''})
                    </button>
                  ))}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void confirmWsdcId(p, 0)}
                    class="rounded-md border border-slate-300 dark:border-slate-700 px-2 py-1 text-[11px] text-wcsNavy-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                  >
                    {ta('Kein WSDC-Profil')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <p class="text-sm text-wcsNavy-500 dark:text-slate-400">{ta('Lade Pro-Profile…')}</p>
      ) : visible.length === 0 ? (
        <p class="text-sm text-wcsNavy-500 dark:text-slate-400">{ta('Keine Profile gefunden.')}</p>
      ) : (
        <div class="overflow-x-auto">
          <table class="w-full text-xs text-left">
            <thead class="text-wcsNavy-500 dark:text-slate-400">
              <tr>
                <th class="py-1 pr-3">{ta('Profil')}</th>
                <th class="py-1 pr-3">{ta('Division')}</th>
                <th class="py-1 pr-3">WSDC</th>
                <th class="py-1 pr-3">{ta('Aktualisiert')}</th>
                <th class="py-1 pr-3">{ta('Schutz')}</th>
                <th class="py-1" />
              </tr>
            </thead>
            <tbody>
              {visible.map((p) => (
                <tr key={p.slug} class="border-t border-wcsNavy-100 dark:border-slate-800" data-pro-profile-row={p.slug}>
                  <td class="py-1.5 pr-3">
                    <span class={p.removed ? 'line-through opacity-60' : 'font-semibold'}>{p.name || p.slug}</span>
                    <span class="block text-[11px] text-wcsNavy-400">{p.slug}</span>
                  </td>
                  <td class="py-1.5 pr-3">{p.wsdcDivision || '—'}</td>
                  <td class="py-1.5 pr-3 whitespace-nowrap">
                    {p.wsdcId && p.wsdcId > 0 ? (
                      <span class={p.hideWsdcPoints ? 'line-through opacity-60' : 'font-mono text-[11px]'}>
                        #{p.wsdcId}
                      </span>
                    ) : p.wsdcMatchStatus === 'ambiguous' ? (
                      <span class="text-amber-700 dark:text-amber-300 font-semibold">{ta('prüfen')}</span>
                    ) : p.wsdcId === 0 ? (
                      <span class="text-wcsNavy-400">{ta('kein')}</span>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td class="py-1.5 pr-3">{p.updatedAtIso.slice(0, 10)}</td>
                  <td class="py-1.5 pr-3">
                    {p.removed && <span class="mr-1">🪦 {ta('entfernt')}</span>}
                    {p.isManual && <span class="mr-1">✋ {ta('manuell')}</span>}
                    {p.lockedFields.length > 0 && (
                      <span>🔒 {ta('{n} Felder', { n: p.lockedFields.length })}</span>
                    )}
                  </td>
                  <td class="py-1.5 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setForm(toForm(p));
                        setWsdcPreviewMsg(null);
                        setIsNew(false);
                      }}
                      class="underline mr-3"
                    >
                      {ta('Bearbeiten')}
                    </button>
                    {!p.removed && (
                      <button type="button" disabled={busy} onClick={() => void remove(p)} class="underline text-red-600">
                        {ta('Entfernen')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div class="rounded-xl border border-wcsNavy-200 dark:border-slate-700 p-3 space-y-3" data-pro-profile-form>
          <h4 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
            {isNew ? ta('Neues Profil anlegen') : ta('Profil bearbeiten')}
          </h4>
          <div class="grid gap-3 sm:grid-cols-2">
            <label class="text-xs space-y-1">
              <span>{ta('Slug (z. B. vorname-nachname)')}</span>
              <input
                class={INPUT_CLASS}
                value={form.slug}
                disabled={!isNew}
                onInput={(e) => setField('slug', (e.target as HTMLInputElement).value)}
              />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('Name')} {lockBox('name')}
              </span>
              <input class={INPUT_CLASS} value={form.name} onInput={(e) => setField('name', (e.target as HTMLInputElement).value)} />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('Heimatbasis')} {lockBox('homeBase')}
              </span>
              <input
                class={INPUT_CLASS}
                value={form.homeBase}
                onInput={(e) => setField('homeBase', (e.target as HTMLInputElement).value)}
              />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('WSDC-Division')} {lockBox('wsdcDivision')}
              </span>
              <select
                class={INPUT_CLASS}
                value={form.wsdcDivision}
                onChange={(e) => setField('wsdcDivision', (e.target as HTMLSelectElement).value)}
              >
                <option value="">—</option>
                <option value="Champion">Champion</option>
                <option value="All-Star">All-Star</option>
                <option value="Advanced">Advanced</option>
              </select>
            </label>
            <div class="text-xs space-y-1 sm:col-span-2">
              <div class="flex flex-wrap items-end gap-2">
                <label class="flex-1 min-w-[160px] space-y-1">
                  <span>{ta('WSDC-ID (0 = kein WSDC-Profil)')}</span>
                  <input
                    class={`${INPUT_CLASS} font-mono`}
                    value={form.wsdcId}
                    placeholder="z. B. 18678"
                    onInput={(e) => setField('wsdcId', (e.target as HTMLInputElement).value)}
                  />
                </label>
                <button
                  type="button"
                  disabled={wsdcChecking}
                  onClick={() => void checkWsdcLive()}
                  class="rounded-lg border border-wcsPink-400/60 bg-wcsPink-500/10 hover:bg-wcsPink-500/20 text-wcsPink-700 dark:text-wcsPink-300 px-3 py-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {wsdcChecking ? ta('Prüfe…') : ta('Bei WSDC prüfen')}
                </button>
                <label class="inline-flex items-center gap-1.5 py-1.5 text-xs cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.hideWsdcPoints}
                    onChange={(e) => setField('hideWsdcPoints', (e.target as HTMLInputElement).checked)}
                    class="rounded border-slate-300"
                  />
                  {ta('WSDC-Punkte öffentlich ausblenden')}
                </label>
              </div>
              {wsdcPreviewMsg && (
                <p class="text-[11px] text-wcsNavy-600 dark:text-slate-300 font-medium">{wsdcPreviewMsg}</p>
              )}
              {form.wsdcCandidates.length > 0 && (
                <div class="flex flex-wrap items-center gap-1.5 pt-1">
                  <span class="text-[11px] text-wcsNavy-500">{ta('Vorschläge:')}</span>
                  {form.wsdcCandidates.map((cand) => (
                    <button
                      key={cand.wscid}
                      type="button"
                      onClick={() => setField('wsdcId', String(cand.wscid))}
                      class="rounded border border-amber-400/60 bg-amber-50 dark:bg-amber-900/30 px-2 py-0.5 text-[11px] cursor-pointer"
                    >
                      {cand.name} (#{cand.wscid})
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label class="text-xs space-y-1 sm:col-span-2">
              <span>
                {ta('Tagline (DE)')} {lockBox('taglineDe')}
              </span>
              <input
                class={INPUT_CLASS}
                value={form.taglineDe}
                onInput={(e) => setField('taglineDe', (e.target as HTMLInputElement).value)}
              />
            </label>
            <label class="text-xs space-y-1 sm:col-span-2">
              <span>
                {ta('Tagline (EN)')} {lockBox('taglineEn')}
              </span>
              <input
                class={INPUT_CLASS}
                value={form.taglineEn}
                onInput={(e) => setField('taglineEn', (e.target as HTMLInputElement).value)}
              />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('Bio (DE)')} {lockBox('bioDe')}
              </span>
              <textarea
                rows={6}
                class={INPUT_CLASS}
                value={form.bioDe}
                onInput={(e) => setField('bioDe', (e.target as HTMLTextAreaElement).value)}
              />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('Bio (EN)')} {lockBox('bioEn')}
              </span>
              <textarea
                rows={6}
                class={INPUT_CLASS}
                value={form.bioEn}
                onInput={(e) => setField('bioEn', (e.target as HTMLTextAreaElement).value)}
              />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('Unterrichtsfokus (kommagetrennt)')} {lockBox('teachingFocus')}
              </span>
              <input
                class={INPUT_CLASS}
                value={form.teachingFocus}
                onInput={(e) => setField('teachingFocus', (e.target as HTMLInputElement).value)}
              />
            </label>
            <label class="text-xs space-y-1">
              <span>
                {ta('Quellen (eine URL pro Zeile)')} {lockBox('sources')}
              </span>
              <textarea
                rows={3}
                class={INPUT_CLASS}
                value={form.sources}
                onInput={(e) => setField('sources', (e.target as HTMLTextAreaElement).value)}
              />
            </label>
            <label class="text-xs space-y-1 sm:col-span-2">
              <span>
                {ta('Community Voices (JSON)')} {lockBox('communityVoices')}
              </span>
              <textarea
                rows={4}
                class={`${INPUT_CLASS} font-mono`}
                value={form.communityVoices}
                onInput={(e) => setField('communityVoices', (e.target as HTMLTextAreaElement).value)}
              />
            </label>
            <label class="text-xs space-y-1 sm:col-span-2">
              <span>
                {ta('YouTube-Highlights (JSON)')} {lockBox('videoHighlights')}
                {(() => {
                  const syncedAt = profiles.find((p) => p.slug === form.slug)?.videosSyncedAt;
                  return syncedAt ? (
                    <span class="ml-2 text-[11px] font-normal text-wcsNavy-500 dark:text-slate-400">
                      {ta('YouTube-Sync:')} {syncedAt.slice(0, 10)}
                    </span>
                  ) : null;
                })()}
              </span>
              <textarea
                rows={4}
                class={`${INPUT_CLASS} font-mono`}
                value={form.videoHighlights}
                onInput={(e) => setField('videoHighlights', (e.target as HTMLTextAreaElement).value)}
              />
            </label>
          </div>
          <div class="flex flex-wrap items-center gap-4 text-xs">
            <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.isManual}
                onChange={(e) => setField('isManual', (e.target as HTMLInputElement).checked)}
                class="rounded border-slate-300"
              />
              ✋ {ta('Manuell gepflegt (Prompt überschreibt nichts)')}
            </label>
            <label class="inline-flex items-center gap-1.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={form.removed}
                onChange={(e) => setField('removed', (e.target as HTMLInputElement).checked)}
                class="rounded border-slate-300"
              />
              🪦 {ta('Entfernt (Tombstone, nicht öffentlich)')}
            </label>
            {form.lockedFields.length > 0 && (
              <span class="text-wcsNavy-500 dark:text-slate-400">
                🔒 {form.lockedFields.map(labelOf).join(', ')}
              </span>
            )}
          </div>
          <div class="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void save()}
              class="rounded-lg bg-wcsNavy-900 text-white dark:bg-white dark:text-wcsNavy-900 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
            >
              {ta('Speichern')}
            </button>
            <button type="button" onClick={() => setForm(null)} class="rounded-lg border px-3 py-1.5 text-xs">
              {ta('Abbrechen')}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
