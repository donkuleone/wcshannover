import { useEffect, useMemo, useState } from 'preact/hooks';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { loadEventsPayloadWithFallback } from '../lib/d1Client.ts';
import { formatEventDateDisplay, getEventLinks } from '../lib/events.ts';
import { isProEvent } from '../lib/filter.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute } from '../lib/i18n.ts';
import {
  aggregatePros,
  findProBySlug,
  getProEventExternalUrl,
  getProRadarLocalPath,
  mergeCuratedPros,
  normalizeProSearchText,
  type ProCuratedProfile,
  type ProProfilesPayload,
  type ProSummary,
} from '../lib/pros.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { buildTrainerYoutubeSearchUrl } from '../lib/travel.ts';
import type { WcsEvent } from '../lib/types.ts';

type ProFilterTab = 'all' | 'wsdc' | 'dach' | 'workshops';
type ProSortMode = 'count' | 'next' | 'name';

function readInitialProSlugFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const queryPro = params.get('pro')?.trim();
  if (queryPro) return queryPro;

  const clean = window.location.pathname.replace(/\/+$/, '');
  const match = clean.match(/^(?:\/(?:de|en|fr|pl))?\/pros\/([^/]+)$/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return null;
}

function getMonogramToneClass(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  const tones = [
    'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 border-wcsPink-500/35',
    'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
    'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
    'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  ];
  return tones[hash % tones.length];
}

export function ProsPage() {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const isEn = locale === 'en';
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [curatedProfiles, setCuratedProfiles] = useState<Record<string, ProCuratedProfile>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSlug, setActiveSlug] = useState<string | null>(() =>
    readInitialProSlugFromLocation(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<ProFilterTab>('all');
  const [sortMode, setSortMode] = useState<ProSortMode>('count');
  const [copiedLink, setCopiedLink] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editCategory, setEditCategory] = useState<'division' | 'bio' | 'homeBase' | 'source' | 'other' | 'remove'>('division');
  const [editMessage, setEditMessage] = useState('');
  const [editSourceUrl, setEditSourceUrl] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editHp, setEditHp] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editSuccess, setEditSuccess] = useState(false);
  const [editSuccessNeedsConfirm, setEditSuccessNeedsConfirm] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<'idle' | 'loading' | 'confirmed' | 'already' | 'error'>('idle');
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadEventsPayloadWithFallback(typeof window !== 'undefined' ? window.location.search : '')
      .then(({ payload }) => {
        if (!active) return;
        setEvents(payload.events || []);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    const pub = getCurrentPublicLocale();
    const profilesPromise = fetch('/data/pro-profiles.json')
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    const translationsPromise =
      pub === 'fr' || pub === 'pl'
        ? fetch(`/data/pro-profiles-translations-${pub}.json`)
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null)
        : Promise.resolve(null);

    Promise.all([profilesPromise, translationsPromise]).then(
      ([data, trData]: [
        ProProfilesPayload | null,
        {
          translations?: Record<
            string,
            { tagline?: string; bio?: string; teachingFocus?: string[] }
          >;
        } | null,
      ]) => {
        if (!active || !data || typeof data !== 'object' || !data.profiles) return;
        const trMap = trData && typeof trData.translations === 'object' ? trData.translations : null;
        if (!trMap) {
          setCuratedProfiles(data.profiles);
          return;
        }
        const merged: ProProfilesPayload['profiles'] = {};
        for (const [slug, profile] of Object.entries(data.profiles)) {
          const tr = trMap[slug];
          if (!tr) {
            merged[slug] = profile;
            continue;
          }
          merged[slug] = {
            ...profile,
            ...(tr.tagline ? { taglineEn: tr.tagline } : {}),
            ...(tr.bio ? { bioEn: tr.bio } : {}),
            ...(Array.isArray(tr.teachingFocus) && tr.teachingFocus.length > 0
              ? { teachingFocus: tr.teachingFocus }
              : {}),
          };
        }
        setCuratedProfiles(merged);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => setActiveSlug(readInitialProSlugFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const match = hash.match(/confirm-removal=([^&]+)/);
    if (!match?.[1]) return;
    let token = match[1];
    try {
      token = decodeURIComponent(token);
    } catch {
      // keep raw
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setConfirmState('loading');
    setConfirmMessage(null);
    fetch('/api/pro-edit-confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, locale }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          ok?: boolean;
          alreadyConfirmed?: boolean;
          proName?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          setConfirmState('error');
          setConfirmMessage(
            data.error ||
              (isEn
                ? 'Could not confirm your removal request.'
                : 'Der Löschantrag konnte nicht bestätigt werden.'),
          );
          return;
        }
        if (data.alreadyConfirmed) {
          setConfirmState('already');
          setConfirmMessage(
            isEn
              ? `Your removal request for ${data.proName || 'this profile'} was already confirmed.`
              : `Dein Löschantrag für ${data.proName || 'dieses Profil'} wurde bereits bestätigt.`,
          );
        } else {
          setConfirmState('confirmed');
          setConfirmMessage(
            isEn
              ? `Thank you! Your removal request for ${data.proName || 'this profile'} is confirmed and will be reviewed shortly.`
              : `Vielen Dank! Dein Löschantrag für ${data.proName || 'dieses Profil'} ist bestätigt und wird zeitnah geprüft.`,
          );
          trackUmamiEvent('Pro-Löschantrag bestätigt', { pro: data.proName || '' });
        }
      })
      .catch(() => {
        setConfirmState('error');
        setConfirmMessage(
          isEn
            ? 'Network error while confirming your request.'
            : 'Netzwerkfehler beim Bestätigen des Löschantrags.',
        );
      });
  }, [isEn, locale]);

  const allPros = useMemo(
    () => mergeCuratedPros(aggregatePros(events), curatedProfiles),
    [events, curatedProfiles],
  );

  const activePro = useMemo(
    () => (activeSlug ? findProBySlug(allPros, activeSlug) || null : null),
    [allPros, activeSlug],
  );

  const activeCuratedProfile = activePro ? curatedProfiles[activePro.slug] || null : null;

  const filteredPros = useMemo(() => {
    const q = normalizeProSearchText(searchQuery);
    const list = allPros.filter((p) => {
      if (filterTab === 'wsdc' && p.wsdcCount === 0) return false;
      if (filterTab === 'dach' && !p.hasDach) return false;
      if (filterTab === 'workshops' && p.workshopCount === 0) return false;
      if (q && !p.searchText.includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      if (sortMode === 'next') {
        const da = a.nextEvent?.datum || '9999-12-31';
        const db = b.nextEvent?.datum || '9999-12-31';
        return da.localeCompare(db) || b.eventCount - a.eventCount || a.name.localeCompare(b.name);
      }
      return b.eventCount - a.eventCount || a.name.localeCompare(b.name);
    });
  }, [allPros, filterTab, searchQuery, sortMode]);

  const totalTaggedEvents = useMemo(() => {
    const ids = new Set<string>();
    for (const p of allPros) {
      for (const ev of p.upcomingEvents) ids.add(ev.id);
    }
    return ids.size;
  }, [allPros]);

  const navigateToPro = (slug: string | null) => {
    setActiveSlug(slug);
    setCopiedLink(false);
    if (typeof window !== 'undefined') {
      const target = getProRadarLocalPath(slug || undefined, pubLocale);
      window.history.pushState(null, '', target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCopyShareLink = async (pro: ProSummary) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${getProRadarLocalPath(pro.slug, pubLocale)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      trackUmamiEvent('Pro-Profil Link geteilt', { pro: pro.name });
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Fallback: ignore if clipboard API unavailable
    }
  };

  const openEditModal = () => {
    setEditModalOpen(true);
    setEditSuccess(false);
    setEditSuccessNeedsConfirm(false);
    setEditError(null);
  };

  const isRemovalCategory = editCategory === 'remove';

  const handleSubmitEditRequest = async (e: Event) => {
    e.preventDefault();
    if (!activePro) return;
    setEditError(null);
    setEditSubmitting(true);
    try {
      const res = await fetch('/api/pro-edit-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proSlug: activePro.slug,
          proName: activePro.name,
          category: editCategory,
          message: editMessage.trim(),
          sourceUrl: editSourceUrl.trim(),
          email: editEmail.trim(),
          hp: editHp,
          locale,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        needsConfirmation?: boolean;
      };
      if (!res.ok || !data.ok) {
        setEditError(
          data.error ||
            (isEn ? 'Could not send request.' : 'Hinweis konnte nicht gesendet werden.'),
        );
      } else {
        setEditSuccess(true);
        setEditSuccessNeedsConfirm(Boolean(data.needsConfirmation));
        setEditMessage('');
        setEditSourceUrl('');
        setEditEmail('');
        trackUmamiEvent('Pro-Korrekturvorschlag gesendet', {
          pro: activePro.name,
          category: editCategory,
        });
      }
    } catch {
      setEditError(
        isEn
          ? 'Network error — please try again.'
          : 'Netzwerkfehler — bitte erneut versuchen.',
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const overviewPath = getProRadarLocalPath(undefined, pubLocale);

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        isSubpage
      />

      <main class="flex-1">
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-5">
            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              class="flex flex-wrap items-center gap-2 text-xs font-semibold"
            >
              <a
                href={getLocalizedRoute('home', locale)}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {isEn ? 'Home' : 'Startseite'}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              {activeSlug ? (
                <>
                  <a
                    href={overviewPath}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPro(null);
                    }}
                    class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                  >
                    {isEn ? 'Pros & Teachers' : 'Pro- & Trainer-Radar'}
                  </a>
                  <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
                  <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                    {activePro?.name || activeSlug}
                  </span>
                </>
              ) : (
                <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                  {isEn ? 'Pros & Teachers' : 'Pro- & Trainer-Radar'}
                </span>
              )}
            </nav>

            {!activeSlug ? (
              <div class="space-y-4">
                <div class="space-y-2 max-w-3xl">
                  <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                    {isEn ? 'Pro & Teacher Radar' : 'Pro- & Trainer-Radar'}
                  </h1>
                  <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                    {isEn
                      ? `Find upcoming workshops, intensives & WSDC festivals by guest pro — ${allPros.length} pros & couples across ${totalTaggedEvents} events.`
                      : `Finde kommende Workshops, Intensives & WSDC-Festivals nach Gast-Pro — ${allPros.length} Trainer:innen & Paare in ${totalTaggedEvents} Events.`}
                  </p>
                </div>

                {/* Suche & Filter */}
                <div class="space-y-3">
                  <div class="relative max-w-2xl">
                    <span
                      aria-hidden="true"
                      class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-wcsNavy-400 dark:text-slate-400 text-sm"
                    >
                      🔍
                    </span>
                    <input
                      type="search"
                      value={searchQuery}
                      onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
                      placeholder={
                        isEn
                          ? 'Search by pro, couple, or city (e.g. Lea Hörner, Maxence Martin)...'
                          : 'Nach Pro, Paar oder Stadt suchen (z. B. Lea Hörner, Maxence Martin)...'
                      }
                      aria-label={isEn ? 'Search pros' : 'Pros suchen'}
                      class="w-full pl-10 pr-4 py-3 rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                    />
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2">
                      {(
                        [
                          { id: 'all', label: isEn ? `All (${allPros.length})` : `Alle (${allPros.length})` },
                          { id: 'wsdc', label: isEn ? 'WSDC Festivals' : 'WSDC-Festivals' },
                          { id: 'dach', label: isEn ? 'DACH / Germany' : 'DACH / Deutschland' },
                          { id: 'workshops', label: isEn ? 'Workshops' : 'Workshops' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFilterTab(tab.id)}
                          class={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                            filterTab === tab.id
                              ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                              : 'bg-white/80 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-200 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <label class="inline-flex items-center gap-2 text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                      <span>{isEn ? 'Sort:' : 'Sortierung:'}</span>
                      <select
                        value={sortMode}
                        onChange={(e) =>
                          setSortMode((e.target as HTMLSelectElement).value as ProSortMode)
                        }
                        class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-wcsPink-500/50"
                      >
                        <option value="count">
                          {isEn ? 'Most events' : 'Meiste Termine'}
                        </option>
                        <option value="next">
                          {isEn ? 'Next upcoming' : 'Nächster Termin'}
                        </option>
                        <option value="name">{isEn ? 'Name (A–Z)' : 'Name (A–Z)'}</option>
                      </select>
                    </label>
                  </div>
                </div>
              </div>
            ) : activePro ? (
              /* Profil-Header */
              <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/95 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div class="flex items-center gap-4 min-w-0">
                  <div
                    aria-hidden="true"
                    class={`w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex items-center justify-center text-xl sm:text-2xl font-extrabold shrink-0 ${getMonogramToneClass(activePro.slug)}`}
                  >
                    {activePro.initials}
                  </div>
                  <div class="min-w-0 space-y-1">
                    <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight truncate">
                      {activePro.name}
                    </h1>
                    {activeCuratedProfile &&
                      (isEn ? activeCuratedProfile.taglineEn : activeCuratedProfile.taglineDe) && (
                        <p class="text-xs sm:text-sm font-medium text-wcsPink-600 dark:text-wcsPink-400">
                          {isEn ? activeCuratedProfile.taglineEn : activeCuratedProfile.taglineDe}
                        </p>
                      )}
                    <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300">
                      {isEn
                        ? `${activePro.eventCount} upcoming ${activePro.eventCount === 1 ? 'event' : 'events'}`
                        : `${activePro.eventCount} kommende ${activePro.eventCount === 1 ? 'Veranstaltung' : 'Termine'}`}
                      {activePro.countries.length > 0 && ` · ${activePro.countries.join(', ')}`}
                      {activePro.wsdcCount > 0 && ` · ${activePro.wsdcCount} WSDC`}
                      {activeCuratedProfile?.wsdcDivision &&
                        ` · ${activeCuratedProfile.wsdcDivision}`}
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildTrainerYoutubeSearchUrl(activePro.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackUmamiEvent('Trainer-Video (YouTube)', { trainer: activePro.name })
                    }
                    class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    YouTube <span aria-hidden="true">↗</span>
                  </a>
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(activePro)}
                      class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60 text-xs sm:text-sm font-bold text-wcsNavy-800 dark:text-slate-100 transition-colors"
                    >
                      {copiedLink
                        ? isEn
                          ? 'Copied ✓'
                          : 'Kopiert ✓'
                        : isEn
                          ? 'Share link'
                          : 'Link teilen'}
                    </button>
                    <button
                      type="button"
                      onClick={openEditModal}
                      class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60 text-xs sm:text-sm font-semibold text-wcsNavy-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      {isEn ? 'Suggest an edit' : 'Korrektur vorschlagen'}
                    </button>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {/* Hauptinhalt */}
        <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-5">
          {confirmState !== 'idle' && (
            <div
              role="status"
              class={`rounded-2xl border p-4 flex items-start justify-between gap-3 text-sm ${
                confirmState === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-200'
                  : confirmState === 'loading'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <span>
                {confirmState === 'loading'
                  ? isEn
                    ? 'Confirming your removal request…'
                    : 'Bestätige deinen Löschantrag…'
                  : confirmMessage}
              </span>
              {confirmState !== 'loading' && (
                <button
                  type="button"
                  onClick={() => setConfirmState('idle')}
                  aria-label={isEn ? 'Close' : 'Schließen'}
                  class="text-lg leading-none opacity-70 hover:opacity-100 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          )}
          {loading ? (
            <p class="text-sm text-wcsNavy-600 dark:text-slate-400">
              {isEn ? 'Loading pros & upcoming events…' : 'Lade Pros & kommende Termine…'}
            </p>
          ) : loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-700 dark:text-red-300">
              {isEn ? 'Could not load events:' : 'Termine konnten nicht geladen werden:'}{' '}
              {loadError}
            </div>
          ) : activeSlug && !activePro ? (
            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700 p-6 sm:p-8 text-center space-y-3">
              <h2 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                {isEn ? 'Pro profile not found' : 'Pro-Profil nicht gefunden'}
              </h2>
              <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
                {isEn
                  ? 'No upcoming events are currently listed for this name.'
                  : 'Für diesen Namen sind aktuell keine kommenden Termine eingetragen.'}
              </p>
              <button
                type="button"
                onClick={() => navigateToPro(null)}
                class="inline-flex items-center px-4 py-2 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-xs font-bold transition-colors"
              >
                {isEn ? '← Back to all pros' : '← Zurück zu allen Pros'}
              </button>
            </div>
          ) : activePro ? (
            /* Profil-Detailansicht */
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div class="lg:col-span-8 space-y-5">
                {activeCuratedProfile &&
                  ((isEn ? activeCuratedProfile.bioEn : activeCuratedProfile.bioDe) ||
                    (activeCuratedProfile.teachingFocus &&
                      activeCuratedProfile.teachingFocus.length > 0) ||
                    (activeCuratedProfile.communityVoices &&
                      activeCuratedProfile.communityVoices.length > 0)) && (
                    <section class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-4">
                      <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                        {isEn ? `About ${activePro.name}` : `Über ${activePro.name}`}
                      </h2>
                      {(isEn ? activeCuratedProfile.bioEn : activeCuratedProfile.bioDe) && (
                        <p class="text-sm text-wcsNavy-700 dark:text-slate-200 leading-relaxed">
                          {isEn ? activeCuratedProfile.bioEn : activeCuratedProfile.bioDe}
                        </p>
                      )}
                      {activeCuratedProfile.teachingFocus &&
                        activeCuratedProfile.teachingFocus.length > 0 && (
                          <div class="flex flex-wrap items-center gap-1.5">
                            {activeCuratedProfile.teachingFocus.map((tag) => (
                              <span
                                key={tag}
                                class="px-2.5 py-1 rounded-full bg-wcsPink-500/10 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/25 text-[11px] font-bold"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      {activeCuratedProfile.communityVoices &&
                        activeCuratedProfile.communityVoices.length > 0 && (
                          <div class="space-y-2.5 pt-2 border-t border-wcsNavy-100 dark:border-slate-700/60">
                            <h3 class="text-xs font-extrabold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                              {isEn
                                ? 'Community & workshop impressions'
                                : 'Stimmen aus Workshops & Community'}
                            </h3>
                            <ul class="space-y-2">
                              {activeCuratedProfile.communityVoices.map((voice, idx) => (
                                <li
                                  key={`${voice.sourceUrl}-${idx}`}
                                  class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700/60 px-3.5 py-2.5 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-200 leading-relaxed"
                                >
                                  <span>{isEn ? voice.summaryEn : voice.summaryDe}</span>{' '}
                                  <a
                                    href={voice.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="inline-flex items-center gap-0.5 text-wcsPink-600 dark:text-wcsPink-400 font-semibold hover:underline"
                                  >
                                    ({voice.sourceLabel} ↗)
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {activeCuratedProfile.updatedAt && (
                        <p class="text-[11px] text-wcsNavy-400 dark:text-slate-500">
                          {isEn
                            ? `Curated profile · Updated ${activeCuratedProfile.updatedAt}`
                            : `Kuratierter Profiltext · Stand ${activeCuratedProfile.updatedAt}`}
                        </p>
                      )}
                    </section>
                  )}
                {activePro.coTeachers.length > 0 && (
                  <section class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-3">
                    <h2 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white">
                      {isEn
                        ? 'Often on the same lineup'
                        : 'Häufig zusammen auf dem Lineup'}
                    </h2>
                    <div class="flex flex-wrap gap-2">
                      {activePro.coTeachers.slice(0, 12).map((co) => (
                        <a
                          key={co.slug}
                          href={getProRadarLocalPath(co.slug, pubLocale)}
                          onClick={(e) => {
                            e.preventDefault();
                            navigateToPro(co.slug);
                          }}
                          class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 text-xs font-semibold text-wcsNavy-800 dark:text-slate-200 transition-colors"
                        >
                          <span>{co.name}</span>
                          <span class="text-[10px] font-bold text-wcsNavy-400 dark:text-slate-400">
                            {co.count}
                          </span>
                        </a>
                      ))}
                    </div>
                  </section>
                )}
                <h2 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {isEn
                    ? `Upcoming events (${activePro.upcomingEvents.length})`
                    : `Kommende Termine (${activePro.upcomingEvents.length})`}
                </h2>
                {activePro.upcomingEvents.length === 0 ? (
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 p-5 text-sm text-wcsNavy-600 dark:text-slate-300">
                    {isEn
                      ? `No upcoming events are currently listed. As soon as a new event featuring ${activePro.name} is published, it will appear here automatically.`
                      : `Aktuell sind keine kommenden Termine eingetragen. Sobald ein neues Event mit ${activePro.name} veröffentlicht wird, erscheint es hier automatisch.`}
                  </div>
                ) : (
                <div class="space-y-3">
                  {activePro.upcomingEvents.map((ev) => {
                    const detailPath = getEventDetailPath(ev, locale);
                    const links = getEventLinks(ev);
                    const href = detailPath || getProEventExternalUrl(ev) || links.infoUrl;
                    const isExternal = !detailPath && Boolean(href);
                    const otherPros = activePro.coTeachers
                      .filter((c) => ev.trainer && ev.trainer.includes(c.name.split(' ')[0]))
                      .slice(0, 3);
                    return (
                      <article
                        key={ev.id}
                        class="rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/50 transition-colors p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div class="space-y-1.5 min-w-0">
                          <div class="flex flex-wrap items-center gap-2 text-xs">
                            <span class="font-bold text-wcsPink-600 dark:text-wcsPink-400">
                              {formatEventDateDisplay(ev, locale)}
                            </span>
                            {ev.wsdc ? (
                              <span class="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-bold text-[11px]">
                                ★ WSDC
                              </span>
                            ) : isProEvent(ev) ? (
                              <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold text-[11px]">
                                ★ Pro
                              </span>
                            ) : null}
                          </div>
                          <h3 class="text-base font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                            {href ? (
                              <a
                                href={href}
                                target={isExternal ? '_blank' : undefined}
                                rel={isExternal ? 'noopener noreferrer' : undefined}
                                class="hover:text-wcsPink-500 transition-colors"
                              >
                                {ev.titel}
                              </a>
                            ) : (
                              ev.titel
                            )}
                          </h3>
                          <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                            {[ev.ort || ev.regionLabel, ev.countryCode, ev.veranstalter]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                          {otherPros.length > 0 && (
                            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                              {isEn ? 'With:' : 'Mit:'} {otherPros.map((o) => o.name).join(', ')}
                            </p>
                          )}
                        </div>

                        {href && (
                          <a
                            href={href}
                            target={isExternal ? '_blank' : undefined}
                            rel={isExternal ? 'noopener noreferrer' : undefined}
                            class="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60 text-xs font-bold text-wcsNavy-800 dark:text-slate-100 shrink-0 transition-colors"
                          >
                            {isEn ? 'Details' : 'Details'}{' '}
                            <span aria-hidden="true">{isExternal ? '↗' : '→'}</span>
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
                )}
              </div>

              <aside class="lg:col-span-4 space-y-4">
                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-4 text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed space-y-2">
                  <p class="font-bold text-wcsNavy-900 dark:text-white">
                    {isEn ? 'Missing an event or lineup?' : 'Fehlt ein Termin oder Lineup?'}
                  </p>
                  <p>
                    {isEn
                      ? 'Submit a workshop or festival in seconds — we add guest pros directly to the Pro Radar.'
                      : 'Melde einen Workshop oder ein Festival in Sekunden — Gast-Pros erscheinen direkt im Pro-Radar.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitModalOpen(true)}
                    class="inline-flex items-center gap-1 text-wcsPink-600 dark:text-wcsPink-400 font-bold hover:underline"
                  >
                    {isEn ? 'Submit event →' : 'Event melden →'}
                  </button>
                </div>
              </aside>
            </div>
          ) : filteredPros.length === 0 ? (
            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center space-y-2">
              <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                {isEn ? 'No matching pros found.' : 'Keine passenden Pros gefunden.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterTab('all');
                }}
                class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
              >
                {isEn ? 'Reset filters' : 'Filter zurücksetzen'}
              </button>
            </div>
          ) : (
            /* Übersichts-Grid */
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPros.map((pro) => (
                <a
                  key={pro.slug}
                  href={getProRadarLocalPath(pro.slug, pubLocale)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPro(pro.slug);
                  }}
                  class="group rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div class="flex items-start gap-3.5 min-w-0">
                    <div
                      aria-hidden="true"
                      class={`w-11 h-11 rounded-full border flex items-center justify-center text-sm font-extrabold shrink-0 ${getMonogramToneClass(pro.slug)}`}
                    >
                      {pro.initials}
                    </div>
                    <div class="min-w-0 space-y-1">
                      <h2 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors leading-snug">
                        {pro.name}
                      </h2>
                      {curatedProfiles[pro.slug] &&
                        (isEn
                          ? curatedProfiles[pro.slug].taglineEn
                          : curatedProfiles[pro.slug].taglineDe) && (
                          <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 line-clamp-1">
                            {isEn
                              ? curatedProfiles[pro.slug].taglineEn
                              : curatedProfiles[pro.slug].taglineDe}
                          </p>
                        )}
                      <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                        {pro.eventCount === 0
                          ? isEn
                            ? 'No upcoming dates'
                            : 'Aktuell keine Termine'
                          : isEn
                            ? `${pro.eventCount} upcoming ${pro.eventCount === 1 ? 'event' : 'events'}`
                            : `${pro.eventCount} kommende ${pro.eventCount === 1 ? 'Veranstaltung' : 'Termine'}`}
                      </p>
                      {pro.nextEvent && (
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 truncate">
                          {isEn ? 'Next:' : 'Nächster:'}{' '}
                          {formatEventDateDisplay(pro.nextEvent, locale)}
                          {pro.nextEvent.ort ? ` · ${pro.nextEvent.ort}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-2 pt-2 border-t border-wcsNavy-100 dark:border-slate-700/60">
                    <div class="flex flex-wrap items-center gap-1.5">
                      {curatedProfiles[pro.slug]?.wsdcDivision === 'Champion' && (
                        <span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                          Champion
                        </span>
                      )}
                      {pro.wsdcCount > 0 && (
                        <span class="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-bold">
                          WSDC
                        </span>
                      )}
                      {pro.proEventCount > 0 && (
                        <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 text-[10px] font-bold">
                          Pro
                        </span>
                      )}
                      {pro.countries.slice(0, 3).map((code) => (
                        <span
                          key={code}
                          class="px-1.5 py-0.5 rounded bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 text-[10px] font-bold"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                    <span class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                      {isEn ? 'View →' : 'Termine →'}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />

      <SubmitEventModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
      />

      {editModalOpen && activePro && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pro-edit-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditModalOpen(false);
          }}
        >
          <div class="w-full max-w-md rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="pro-edit-modal-title"
                  class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white"
                >
                  {isEn ? 'Suggest an edit' : 'Korrektur vorschlagen'}
                </h2>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-0.5">
                  {activePro.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                aria-label={isEn ? 'Close' : 'Schließen'}
                class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500 text-lg leading-none px-1 cursor-pointer"
              >
                ×
              </button>
            </div>

            {editSuccess ? (
              <div class="space-y-4">
                <div class="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-sm text-emerald-800 dark:text-emerald-200">
                  {editSuccessNeedsConfirm
                    ? isEn
                      ? 'Almost done! Please check your email inbox (including spam) and click the confirmation link within 48 hours. Only after confirmation will we review your removal request.'
                      : 'Fast geschafft! Bitte prüfe dein Postfach (auch den Spam-Ordner) und klicke innerhalb von 48 Stunden auf den Bestätigungslink. Erst danach erhalten wir deinen Löschantrag zur Prüfung.'
                    : isEn
                      ? 'Thank you! Your suggestion has been sent privately for review.'
                      : 'Vielen Dank! Dein Hinweis wurde vertraulich zur Prüfung versendet.'}
                </div>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  class="w-full py-2.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  {isEn ? 'Done' : 'Fertig'}
                </button>
              </div>
            ) : (
              <form class="space-y-3" onSubmit={handleSubmitEditRequest}>
                <input
                  type="text"
                  name="website_hp"
                  value={editHp}
                  onInput={(e) => setEditHp((e.target as HTMLInputElement).value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  class="hidden"
                />
                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>{isEn ? 'What should be updated?' : 'Was soll angepasst werden?'}</span>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(
                        (e.target as HTMLSelectElement).value as
                          | 'division'
                          | 'bio'
                          | 'homeBase'
                          | 'source'
                          | 'other'
                          | 'remove',
                      )
                    }
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  >
                    <option value="division">
                      {isEn ? 'WSDC Division' : 'WSDC-Division'}
                    </option>
                    <option value="bio">
                      {isEn ? 'Bio / tagline / focus' : 'Bio / Tagline / Fokus'}
                    </option>
                    <option value="homeBase">
                      {isEn ? 'Home base / studio' : 'Heimatbasis / Tanzschule'}
                    </option>
                    <option value="source">
                      {isEn ? 'Source / link' : 'Quelle / Link'}
                    </option>
                    <option value="other">{isEn ? 'Other' : 'Sonstiges'}</option>
                    <option value="remove">
                      {isEn ? 'Request profile removal' : 'Profil entfernen / löschen'}
                    </option>
                  </select>
                </label>

                {isRemovalCategory && (
                  <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-900 dark:text-amber-200 leading-relaxed space-y-1.5">
                    <p>
                      {isEn
                        ? 'We review removal requests manually and send you a confirmation email first (double opt-in). Curated profile details are removed after review; event lineups remain unchanged unless noted.'
                        : 'Wir prüfen Löschanträge manuell und schicken dir zuerst einen Bestätigungslink per E-Mail (Double-Opt-In). Kuratierte Profildaten werden nach Prüfung entfernt.'}
                    </p>
                    <p class="opacity-90">
                      {isEn
                        ? 'Tip: If you are not using an email from your website or studio, add a link to your Instagram or web profile so we can verify your request easily.'
                        : 'Tipp: Falls du keine E-Mail deiner Website oder Tanzschule nutzt, gib kurz einen Link zu deinem Instagram- oder Web-Profil an, damit wir die Anfrage eindeutig zuordnen können.'}
                    </p>
                  </div>
                )}

                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {isRemovalCategory
                      ? isEn
                        ? 'Reason / comment *'
                        : 'Begründung / Kommentar *'
                      : isEn
                        ? 'Your correction or note *'
                        : 'Dein Hinweis / Korrektur *'}
                  </span>
                  <textarea
                    required
                    minLength={8}
                    maxLength={1500}
                    rows={4}
                    value={editMessage}
                    onInput={(e) => setEditMessage((e.target as HTMLTextAreaElement).value)}
                    placeholder={
                      isRemovalCategory
                        ? isEn
                          ? 'e.g. Please remove my profile from the Pro Radar, or duplicate/typo…'
                          : 'z. B. Bitte mein Profil aus dem Pro-Radar entfernen, oder Fehler/Duplikat…'
                        : isEn
                          ? 'e.g. Correct division is Advanced, or updated studio bio...'
                          : 'z. B. Richtige Division ist Advanced, oder aktualisierte Tanzschule…'
                    }
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  />
                </label>

                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {isRemovalCategory
                      ? isEn
                        ? 'Website / Instagram for verification (optional)'
                        : 'Website / Instagram zur Verifizierung (optional)'
                      : isEn
                        ? 'Source URL (optional)'
                        : 'Quellen-URL (optional)'}
                  </span>
                  <input
                    type="url"
                    value={editSourceUrl}
                    onInput={(e) => setEditSourceUrl((e.target as HTMLInputElement).value)}
                    placeholder="https://..."
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  />
                </label>

                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {isRemovalCategory
                      ? isEn
                        ? 'Your email (required for confirmation link) *'
                        : 'Deine E-Mail (Pflicht für Bestätigungslink) *'
                      : isEn
                        ? 'Your email for replies (optional)'
                        : 'Deine E-Mail für Rückfragen (optional)'}
                  </span>
                  <input
                    type="email"
                    required={isRemovalCategory}
                    value={editEmail}
                    onInput={(e) => setEditEmail((e.target as HTMLInputElement).value)}
                    placeholder="name@example.com"
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  />
                </label>

                {editError && (
                  <p class="text-xs font-semibold text-red-600 dark:text-red-400">{editError}</p>
                )}

                <div class="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    class="px-3.5 py-2 rounded-xl text-xs font-semibold text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-700 cursor-pointer"
                  >
                    {isEn ? 'Cancel' : 'Abbrechen'}
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    class={`px-4 py-2 rounded-xl disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      isRemovalCategory
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-wcsPink-500 hover:bg-wcsPink-600'
                    }`}
                  >
                    {editSubmitting
                      ? isEn
                        ? 'Sending…'
                        : 'Sende…'
                      : isRemovalCategory
                        ? isEn
                          ? 'Request removal'
                          : 'Löschung beantragen'
                        : isEn
                          ? 'Send suggestion'
                          : 'Hinweis senden'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
