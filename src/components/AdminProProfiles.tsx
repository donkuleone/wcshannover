import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import { ta } from '../lib/adminI18n.ts';
import type { ProCommunityVoice, ProVideoHighlight } from '../lib/pros.ts';
import type { ProProfileField } from '../lib/proProfiles.ts';

interface AdminProfile {
  slug: string;
  name?: string;
  homeBase?: string;
  wsdcDivision?: string;
  taglineDe?: string;
  taglineEn?: string;
  bioDe?: string;
  bioEn?: string;
  teachingFocus?: string[];
  communityVoices?: ProCommunityVoice[];
  videoHighlights?: ProVideoHighlight[];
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
