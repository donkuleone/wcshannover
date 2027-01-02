import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import {
  countAutomationAttention,
  countLiveAttention,
  countProRequests,
  recentLiveChanges,
  type AttentionCounts,
} from '../lib/adminAttention.ts';
import { AdminHome } from '../components/AdminHome.tsx';
import { AdminNav, type AdminTab } from '../components/AdminNav.tsx';
import { AdminAnalytics } from '../components/AdminAnalytics.tsx';
import { AdminEditActivity } from '../components/AdminEditActivity.tsx';
import { AdminProProfiles } from '../components/AdminProProfiles.tsx';
import { AdminProRateLimits } from '../components/AdminProRateLimits.tsx';
import { AdminProRequests } from '../components/AdminProRequests.tsx';
import { AdminBoard } from '../components/AdminBoard.tsx';
import { AdminStats, type AdminEventsFilter } from '../components/AdminStats.tsx';
import { AdminTournamentData } from '../components/AdminTournamentData.tsx';
import { AdminYouTubeCockpit } from '../components/AdminYouTubeCockpit.tsx';
import { DiffValue } from '../components/DiffValue.tsx';
import { UrlRiskBanner } from '../components/UrlRiskBanner.tsx';
import type { FieldsRisk } from '../lib/urlRisk.ts';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import type { EventMissingFilter } from '../lib/d1.ts';
import type { AdminOverviewPayload, SubmissionRecord } from '../lib/d1Admin.ts';
import { todayBerlinIso, type WhatsappRequestRecord, type WhatsappRequestStatus } from '../lib/d1Submit.ts';
import { downloadEventsCsv } from '../lib/csv.ts';
import type { EventDiffEntry } from '../lib/editTokens.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { compressFlyerImage } from '../lib/flyerUpload.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  buildAntigravityExtractDeepLink,
  createEmptyEventDraft,
  type ExtractedEventDraft,
} from '../lib/urlExtract.ts';
import { applyAdminLocale, resolveInitialAdminLocale, ta, translateRiskReason, translateServerMessage } from '../lib/adminI18n.ts';
import type { Locale } from '../lib/i18n.ts';


interface RateLimitEntry {
  bucketKey: string;
  day: string;
  count: number;
  updatedAt: string;
}

interface RateLimitsPayload {
  ok: boolean;
  today: string;
  ipLimit: number;
  globalLimit: number;
  entries: RateLimitEntry[];
}

interface BoardRateLimitConfig {
  createIpDaily: number;
  createEmailHourly: number;
  msgPostDaily: number;
  msgSenderPostDaily: number;
  msgIpHourly: number;
  reportIpDaily: number;
}

interface BoardRateLimitEntry {
  bucketKey: string;
  windowKey: string;
  count: number;
  updatedAt: string;
}

interface BoardRateLimitsPayload {
  ok: boolean;
  today: string;
  hour: string;
  limits: BoardRateLimitConfig;
  entries: BoardRateLimitEntry[];
}

function getBoardBucketMeta(
  bucketKey: string,
  limits: BoardRateLimitConfig,
): { label: string; limit: number | null } {
  if (bucketKey.startsWith('create-ip:')) return { label: ta('Beitrag (IP)'), limit: limits.createIpDaily };
  if (bucketKey.startsWith('create-email:')) return { label: ta('Beitrag (E-Mail)'), limit: limits.createEmailHourly };
  if (bucketKey.startsWith('msg-post:')) return { label: ta('Nachricht (Beitrag)'), limit: limits.msgPostDaily };
  if (bucketKey.startsWith('msg-sp:')) return { label: ta('Nachricht (Sender+Post)'), limit: limits.msgSenderPostDaily };
  if (bucketKey.startsWith('msg-ip:')) return { label: ta('Nachricht (IP)'), limit: limits.msgIpHourly };
  if (bucketKey.startsWith('report-ip:')) return { label: ta('Meldung (IP)'), limit: limits.reportIpDaily };
  return { label: ta('Sonstiges'), limit: null };
}

function formatSubmissionTimestamp(iso: string | null | undefined, locale: Locale): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(locale === 'en' ? 'en-GB' : 'de-DE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const SUBMISSION_MODE_BADGES: Record<string, { label: string; className: string }> = {
  link: {
    label: '🔗 Link-Tipp',
    className: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  },
  social: {
    label: '⚡ Schnellmeldung',
    className: 'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300',
  },
  kurs: {
    label: '🔄 Kurs',
    className: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  workshop: {
    label: '🎓 Workshop / Festival',
    className: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
  },
};

function getSubmissionUrl(sub: SubmissionRecord): string {
  const p = sub.payload || {};
  return String(p.quelle || p.website || p.anmeldung || '').trim();
}

interface EventFormState {
  id: string;
  titel: string;
  datum: string;
  endDatum: string;
  wiederholung: string;
  kategorie: string;
  status: string;
  ort: string;
  veranstalter: string;
  countryCode: string;
  website: string;
  preis: string;
  beschreibung: string;
  highlight: string;
  mitgliedschaft: string;
  courseWeekday: string;
  courseStartTime: string;
  courseEndTime: string;
  courseLevel: string;
  courseFormat: string;
  courseEntry: string;
  coursePartner: string;
  courseLanguage: string;
  lastVerifiedAt: string;
  verifyStatus: string;
  enPreis: string;
  enBeschreibung: string;
  enHighlight: string;
  enMitgliedschaft: string;
  enIsManual: boolean;
}

const EMPTY_FORM: EventFormState = {
  id: '',
  titel: '',
  datum: '',
  endDatum: '',
  wiederholung: '',
  kategorie: 'party',
  status: 'aktiv',
  ort: '',
  veranstalter: '',
  countryCode: 'DE',
  website: '',
  preis: '',
  beschreibung: '',
  highlight: '',
  mitgliedschaft: '',
  courseWeekday: '',
  courseStartTime: '',
  courseEndTime: '',
  courseLevel: '',
  courseFormat: '',
  courseEntry: '',
  coursePartner: '',
  courseLanguage: '',
  lastVerifiedAt: '',
  verifyStatus: '',
  enPreis: '',
  enBeschreibung: '',
  enHighlight: '',
  enMitgliedschaft: '',
  enIsManual: false,
};

async function fetchAdminJson<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = 30_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, {
      credentials: 'same-origin',
      ...init,
      signal: init?.signal || controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error(ta('Zeitüberschreitung nach {p0} s – bitte erneut versuchen.', { p0: Math.round(timeoutMs / 1000) }));
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
  const rawBody = await res.text().catch(() => '');
  let data: { error?: string } | null = null;
  if (rawBody) {
    try {
      data = JSON.parse(rawBody) as { error?: string };
    } catch {
      data = null;
    }
  }
  if (!res.ok) {
    const snippet =
      !data && rawBody && !/<html/i.test(rawBody) ? ` (${rawBody.trim().slice(0, 120)})` : '';
    const err = new Error(data?.error ? translateServerMessage(data.error) : `HTTP ${res.status}${snippet}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return (data ?? {}) as T;
}

function getInitialAdminTab(): AdminTab {
  if (typeof window === 'undefined') return 'home';
  const raw = new URLSearchParams(window.location.search).get('tab') ?? '';
  const param = raw.toLowerCase() === 'prorequests' ? 'proRequests' : raw.toLowerCase();
  if (param === 'stats') return 'inventory';
  if (param === 'analytics') return 'automations';
  if (
    param === 'home' ||
    param === 'proRequests' ||
    param === 'whatsapp' ||
    param === 'events' ||
    param === 'submissions' ||
    param === 'limits' ||
    param === 'inventory' ||
    param === 'tournaments' ||
    param === 'seeding' ||
    param === 'automations' ||
    param === 'youtube' ||
    param === 'edits' ||
    param === 'pros' ||
    param === 'board'
  ) {
    return param as AdminTab;
  }
  return 'home';
}

const VALID_MISSING_FILTERS = new Set<EventMissingFilter>([
  'trainer',
  'verified',
  'course_fields',
  'exact_coords',
]);

function getInitialEventsFilter(): AdminEventsFilter {
  if (typeof window === 'undefined') return {};
  const sp = new URLSearchParams(window.location.search);
  const filter: AdminEventsFilter = {};
  const rawMissing = (sp.get('missing') || '').toLowerCase() as EventMissingFilter;
  if (VALID_MISSING_FILTERS.has(rawMissing)) filter.missing = rawMissing;
  const rawWsdc = (sp.get('wsdc') || '').toLowerCase();
  if (rawWsdc === '1' || rawWsdc === 'true' || rawWsdc === 'ja') filter.wsdc = true;
  else if (rawWsdc === '0' || rawWsdc === 'false') filter.wsdc = false;
  const rawPro = (sp.get('pro') || '').toLowerCase();
  if (rawPro === '1' || rawPro === 'true' || rawPro === 'ja') filter.pro = true;
  else if (rawPro === '0' || rawPro === 'false') filter.pro = false;
  const kat = (sp.get('kategorie') || '').trim().toLowerCase();
  if (kat) filter.kategorie = kat;
  const rawCountries = (sp.get('countries') || '').trim();
  if (rawCountries) {
    const parsed = Array.from(
      new Set(
        rawCountries
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter((c) => /^[A-Z]{2}$/.test(c)),
      ),
    ).slice(0, 60);
    if (parsed.length > 0) filter.countries = parsed;
  }
  return filter;
}

function hasActiveEventsFilter(filter: AdminEventsFilter): boolean {
  return Boolean(
    filter.missing ||
      filter.wsdc !== undefined ||
      filter.pro !== undefined ||
      filter.kategorie ||
      (filter.countries && filter.countries.length > 0),
  );
}

export function AdminPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  // Sprache (DE/EN): nicht URL-basiert, siehe src/lib/adminI18n.ts. Wird vor dem ersten Render gesetzt.
  const [adminLocale, setAdminLocale] = useState<Locale>(() => {
    const initial = resolveInitialAdminLocale();
    applyAdminLocale(initial, false);
    return initial;
  });
  const changeAdminLocale = (next: Locale) => {
    applyAdminLocale(next);
    setAdminLocale(next);
  };
  useEffect(() => {
    document.title =
      ACTIVE_BRAND.id === 'sugarpush'
        ? ta('Admin & Freigabe (Intern) | Sugar Push')
        : ta('Admin & Freigabe (Intern) | Sugar Push / WCS Hannover');
  }, [adminLocale]);
  const [activeTab, setActiveTab] = useState<AdminTab>(() => getInitialAdminTab());
  const [eventsFilter, setEventsFilter] = useState<AdminEventsFilter>(() => getInitialEventsFilter());
  const [refreshNonce, setRefreshNonce] = useState(0);
  // `?tab=` und aktive Events-Filter aktuell halten (Deep-Links, Reload, Teilen).
  useEffect(() => {
    const url = new URL(window.location.href);
    const prevTab = url.searchParams.get('tab');
    const prevSearch = url.search;
    url.searchParams.set('tab', activeTab);
    if (activeTab === 'events') {
      if (eventsFilter.missing) url.searchParams.set('missing', eventsFilter.missing);
      else url.searchParams.delete('missing');
      if (eventsFilter.wsdc !== undefined) url.searchParams.set('wsdc', eventsFilter.wsdc ? 'ja' : '0');
      else url.searchParams.delete('wsdc');
      if (eventsFilter.pro !== undefined) url.searchParams.set('pro', eventsFilter.pro ? 'ja' : '0');
      else url.searchParams.delete('pro');
      if (eventsFilter.kategorie) url.searchParams.set('kategorie', eventsFilter.kategorie);
      else url.searchParams.delete('kategorie');
      if (eventsFilter.countries && eventsFilter.countries.length > 0) {
        url.searchParams.set('countries', eventsFilter.countries.join(','));
      } else {
        url.searchParams.delete('countries');
      }
    } else {
      url.searchParams.delete('missing');
      url.searchParams.delete('wsdc');
      url.searchParams.delete('pro');
      url.searchParams.delete('kategorie');
      url.searchParams.delete('countries');
    }
    if (url.search === prevSearch) return;
    window.history.replaceState(null, '', url);
    if (prevTab !== activeTab) {
      window.scrollTo({ top: 0 });
    }
  }, [activeTab, eventsFilter]);

  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [attention, setAttention] = useState<AttentionCounts>({
    proRequests: 0,
    liveChanges: 0,
    automations: 0,
    recentLive: [],
  });
  // Zusätzliche Zähler (Pro-Anfragen, Live-Änderungen, Automations) für „Heute zu tun“ und die Navigations-Badges.
  useEffect(() => {
    if (!overview) return;
    let active = true;
    Promise.all([
      fetchAdminJson<{ counts?: { pending?: number } }>('/api/admin/pro-requests').catch(() => null),
      fetchAdminJson<Parameters<typeof countLiveAttention>[0] & Parameters<typeof recentLiveChanges>[0]>('/api/admin/edit-activity').catch(() => null),
      fetchAdminJson<{ requests?: unknown[] }>('/api/admin/hero-requests').catch(() => null),
      fetchAdminJson<{ overdue?: { overdue?: boolean }[] }>('/api/admin/analytics?days=7').catch(() => null),
      fetchAdminJson<{ counts?: { open?: number } }>('/api/admin/feedback?status=open&limit=1').catch(() => null),
    ]).then(([pro, activity, heroes, analyticsData, feedbackData]) => {
      if (!active) return;
      setAttention({
        proRequests: countProRequests(pro),
        liveChanges: countLiveAttention(activity, heroes),
        automations: countAutomationAttention(analyticsData, feedbackData),
        recentLive: recentLiveChanges(activity),
      });
    });
    return () => {
      active = false;
    };
  }, [overview, refreshNonce, activeTab === 'home']); // eslint-disable-line react-hooks/exhaustive-deps
  const [authRequired, setAuthRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);
  const onProsFeedback = useCallback((msg: string, isError?: boolean) => {
    if (isError) {
      setErrorMsg(msg);
      setFeedbackMsg(null);
    } else {
      setFeedbackMsg(msg);
      setErrorMsg(null);
    }
  }, []);

  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [deselectedDiffFields, setDeselectedDiffFields] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [extractingId, setExtractingId] = useState<string | null>(null);
  const [extractingFlyerForm, setExtractingFlyerForm] = useState(false);
  const [storedFlyers, setStoredFlyers] = useState<
    Record<string, { dataUrl: string; sizeBytes: number }>
  >({});
  const [loadingFlyerId, setLoadingFlyerId] = useState<string | null>(null);
  const requestedFlyerIdsRef = useRef<Set<string>>(new Set());
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, ExtractedEventDraft>>({});
  const [extractMeta, setExtractMeta] = useState<
    Record<string, { source: string; warnings: string[] }>
  >({});
  const [whatsappRequests, setWhatsappRequests] = useState<WhatsappRequestRecord[]>([]);

  const [eventsQuery, setEventsQuery] = useState('');
  const [rateLimits, setRateLimits] = useState<RateLimitsPayload | null>(null);
  const [rateLimitsLoading, setRateLimitsLoading] = useState(false);
  const [boardRateLimits, setBoardRateLimits] = useState<BoardRateLimitsPayload | null>(null);
  const [boardRateLimitsLoading, setBoardRateLimitsLoading] = useState(false);
  const [boardResetEmail, setBoardResetEmail] = useState('');
  const [boardResetIncludeIp, setBoardResetIncludeIp] = useState(true);
  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [eventsTotal, setEventsTotal] = useState(0);
  const [eventsLoading, setEventsLoading] = useState(false);

  const [formState, setFormState] = useState<EventFormState>(EMPTY_FORM);
  const [editorLang, setEditorLang] = useState<'de' | 'en'>('de');
  const [translating, setTranslating] = useState(false);
  const [loadingEnTranslation, setLoadingEnTranslation] = useState(false);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const loadOverviewAndQueue = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    setAuthRequired(false);
    try {
      const ov = await fetchAdminJson<AdminOverviewPayload>('/api/admin/overview');
      setOverview(ov);
      const [subs, wa] = await Promise.all([
        fetchAdminJson<{ ok: true; submissions: SubmissionRecord[] }>(
          '/api/admin/submissions?status=pending',
        ),
        fetchAdminJson<{ ok: true; requests: WhatsappRequestRecord[] }>(
          '/api/admin/whatsapp?status=all',
        ),
      ]);
      setSubmissions(subs.submissions || []);
      setWhatsappRequests(wa.requests || []);
    } catch (err) {
      const status = (err as { status?: number }).status;
      if (status === 401) {
        setAuthRequired(true);
      } else {
        setErrorMsg(err instanceof Error ? err.message : ta('Fehler beim Laden des Admin-Bereichs.'));
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEvents = useCallback(
    async (query: string, filter: AdminEventsFilter = eventsFilter) => {
      setEventsLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({ limit: '50' });
        if (query.trim()) params.set('q', query.trim());
        if (filter.missing) params.set('missing', filter.missing);
        if (filter.wsdc !== undefined) params.set('wsdc', filter.wsdc ? 'ja' : '0');
        if (filter.pro !== undefined) params.set('pro', filter.pro ? 'ja' : '0');
        if (filter.kategorie) params.set('kategorie', filter.kategorie);
        if (filter.countries && filter.countries.length > 0) {
          params.set('countries', filter.countries.join(','));
        }
        const data = await fetchAdminJson<{ ok: true; total: number; events: WcsEvent[] }>(
          `/api/admin/events?${params.toString()}`,
        );
        setEvents(data.events || []);
        setEventsTotal(data.total ?? 0);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : ta('Events konnten nicht geladen werden.'));
      } finally {
        setEventsLoading(false);
      }
    },
    [eventsFilter],
  );

  useEffect(() => {
    loadOverviewAndQueue();
  }, [loadOverviewAndQueue]);


  useEffect(() => {
    const missing = submissions.filter(
      (s) => s.hasFlyer && !requestedFlyerIdsRef.current.has(s.id),
    );
    if (missing.length === 0) return;
    for (const sub of missing) {
      requestedFlyerIdsRef.current.add(sub.id);
      fetchAdminJson<{ ok: true; dataUrl: string; sizeBytes: number }>(
        `/api/admin/submission-flyer?id=${encodeURIComponent(sub.id)}`,
      )
        .then((res) => {
          setStoredFlyers((prev) =>
            prev[sub.id]
              ? prev
              : { ...prev, [sub.id]: { dataUrl: res.dataUrl, sizeBytes: res.sizeBytes } },
          );
        })
        .catch(() => {
          // Vorschau bleibt optional; Nutzer kann bei Bedarf manuell nachladen
        });
    }
  }, [submissions]);

  const loadRateLimits = useCallback(async () => {
    setRateLimitsLoading(true);
    try {
      const data = await fetchAdminJson<RateLimitsPayload>('/api/admin/extract-rate-limits');
      setRateLimits(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : ta('Fehler beim Laden der KI-Rate-Limits.'));
    } finally {
      setRateLimitsLoading(false);
    }
  }, []);

  const resetRateLimits = async (params?: { bucketKey?: string; day?: string }) => {
    const qs = new URLSearchParams();
    if (params?.bucketKey) qs.set('bucketKey', params.bucketKey);
    if (params?.day) qs.set('day', params.day);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    setRateLimitsLoading(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{ ok: boolean; deleted: number }>(
        `/api/admin/extract-rate-limits${suffix}`,
        { method: 'DELETE' },
      );
      setFeedbackMsg(
        res.deleted === 1
          ? ta('1 Rate-Limit-Eintrag zurückgesetzt.')
          : ta('{deleted} Rate-Limit-Einträge zurückgesetzt.', { deleted: res.deleted }),
      );
      await loadRateLimits();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : ta('Zurücksetzen fehlgeschlagen.'));
      setRateLimitsLoading(false);
    }
  };

  const loadBoardRateLimits = useCallback(async () => {
    setBoardRateLimitsLoading(true);
    try {
      const data = await fetchAdminJson<BoardRateLimitsPayload>('/api/admin/board-rate-limits');
      setBoardRateLimits(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : ta('Fehler beim Laden der Pinnwand-Rate-Limits.'));
    } finally {
      setBoardRateLimitsLoading(false);
    }
  }, []);

  /** Globales „Aktualisieren“: lädt alle Bereiche neu (Tab-Komponenten per key-Wechsel, Listen/Limits direkt). */
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const [refreshingAll, setRefreshingAll] = useState(false);
  const refreshAll = useCallback(async () => {
    setRefreshingAll(true);
    try {
      await Promise.all([
        loadOverviewAndQueue(),
        loadEvents(eventsQuery),
        loadRateLimits(),
        loadBoardRateLimits(),
      ]);
      setRefreshNonce((n) => n + 1);
      setLastRefreshedAt(new Date());
    } finally {
      setRefreshingAll(false);
    }
  }, [loadOverviewAndQueue, loadEvents, loadRateLimits, loadBoardRateLimits, eventsQuery]);

  const resetBoardRateLimits = async (params?: {
    bucketKey?: string;
    windowKey?: string;
    email?: string;
    includeIp?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.bucketKey) qs.set('bucketKey', params.bucketKey);
    if (params?.windowKey) qs.set('windowKey', params.windowKey);
    if (params?.email) qs.set('email', params.email);
    if (params?.includeIp) qs.set('includeIp', '1');
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    setBoardRateLimitsLoading(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{ ok: boolean; deleted: number; mode?: string }>(
        `/api/admin/board-rate-limits${suffix}`,
        { method: 'DELETE' },
      );
      setFeedbackMsg(
        res.deleted === 1
          ? ta('1 Pinnwand-Limit-Eintrag zurückgesetzt.')
          : ta('{deleted} Pinnwand-Limit-Einträge zurückgesetzt.', { deleted: res.deleted }),
      );
      await loadBoardRateLimits();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : ta('Zurücksetzen fehlgeschlagen.'));
      setBoardRateLimitsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'events' && overview) {
      loadEvents(eventsQuery);
    } else if (activeTab === 'limits' && overview) {
      loadRateLimits();
      loadBoardRateLimits();
    }
  }, [activeTab, overview, loadEvents, loadRateLimits, loadBoardRateLimits]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleExtractUrl = async (sub: SubmissionRecord) => {
    const url = getSubmissionUrl(sub);
    if (!url) {
      setErrorMsg(ta('Diese Meldung enthält keine gültige URL zum Auslesen.'));
      return;
    }
    setExtractingId(sub.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{
        ok: true;
        source: string;
        geminiConfigured: boolean;
        extracted: ExtractedEventDraft;
        warnings?: string[];
      }>('/api/admin/extract-url', {
        method: 'POST',
        body: JSON.stringify({ url }),
      });
      setSubmissionDrafts((prev) => ({ ...prev, [sub.id]: res.extracted }));
      setExtractMeta((prev) => ({
        ...prev,
        [sub.id]: {
          source: res.source,
          warnings: res.warnings || [],
        },
      }));
      setFeedbackMsg(
        res.source === 'gemini-vision'
          ? ta('Daten direkt aus der Bild-URL mit Gemini Vision ausgelesen – bitte kurz prüfen und freigeben.')
          : res.source === 'gemini-vision+meta'
            ? ta('Daten mit Gemini Vision (Vorschaubild/Flyer) + Metadaten ausgelesen – bitte kurz prüfen und freigeben.')
            : res.source === 'gemini+meta'
              ? ta('Daten mit Gemini Flash + Metadaten ausgelesen – bitte kurz prüfen und freigeben.')
              : ta('Strukturierte Daten aus der URL ausgelesen – bitte prüfen und ggf. ergänzen.'),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('URL-Extraktion fehlgeschlagen: {message}', { message: err.message })
          : ta('URL-Extraktion fehlgeschlagen – nutze ggf. den Antigravity-Button.'),
      );
    } finally {
      setExtractingId(null);
    }
  };

  const handleExtractFlyerForSubmission = async (sub: SubmissionRecord, file: File) => {
    setExtractingId(sub.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { dataUrl } = await compressFlyerImage(file);
      const res = await fetchAdminJson<{
        ok: true;
        source: string;
        extracted: ExtractedEventDraft;
        warnings?: string[];
      }>('/api/admin/extract-flyer', {
        method: 'POST',
        body: JSON.stringify({
          dataUrl,
          sourceUrl: getSubmissionUrl(sub),
          note: String(sub.payload?.beschreibung || ''),
        }),
      });
      setSubmissionDrafts((prev) => ({ ...prev, [sub.id]: res.extracted }));
      setExtractMeta((prev) => ({
        ...prev,
        [sub.id]: {
          source: res.source,
          warnings: res.warnings || [],
        },
      }));
      setFeedbackMsg(
        ta('Flyer per Gemini Vision ausgelesen – bitte kurz prüfen und freigeben.'),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Flyer-Analyse fehlgeschlagen: {message}', { message: err.message })
          : ta('Flyer-Analyse fehlgeschlagen.'),
      );
    } finally {
      setExtractingId(null);
    }
  };

  const handleLoadStoredFlyer = async (subId: string): Promise<string | null> => {
    const cached = storedFlyers[subId];
    if (cached) return cached.dataUrl;
    setLoadingFlyerId(subId);
    setErrorMsg(null);
    try {
      const res = await fetchAdminJson<{
        ok: true;
        dataUrl: string;
        sizeBytes: number;
      }>(`/api/admin/submission-flyer?id=${encodeURIComponent(subId)}`);
      setStoredFlyers((prev) => ({
        ...prev,
        [subId]: { dataUrl: res.dataUrl, sizeBytes: res.sizeBytes },
      }));
      return res.dataUrl;
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Flyer konnte nicht geladen werden: {message}', { message: err.message })
          : ta('Flyer konnte nicht geladen werden.'),
      );
      return null;
    } finally {
      setLoadingFlyerId(null);
    }
  };

  const handleExtractStoredFlyer = async (sub: SubmissionRecord) => {
    setExtractingId(sub.id);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{
        ok: true;
        source: string;
        extracted: ExtractedEventDraft;
        warnings?: string[];
      }>('/api/admin/extract-flyer', {
        method: 'POST',
        body: JSON.stringify({
          submissionId: sub.id,
          sourceUrl: getSubmissionUrl(sub),
          note: String(sub.payload?.beschreibung || ''),
        }),
      });
      setSubmissionDrafts((prev) => ({ ...prev, [sub.id]: res.extracted }));
      setExtractMeta((prev) => ({
        ...prev,
        [sub.id]: {
          source: res.source,
          warnings: res.warnings || [],
        },
      }));
      setFeedbackMsg(
        ta('Hochgeladener Flyer per Gemini Vision ausgelesen – bitte kurz prüfen und freigeben.'),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Flyer-Analyse fehlgeschlagen: {message}', { message: err.message })
          : ta('Flyer-Analyse fehlgeschlagen.'),
      );
    } finally {
      setExtractingId(null);
    }
  };

  const handleExtractFlyerForForm = async (file: File) => {
    setExtractingFlyerForm(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const { dataUrl } = await compressFlyerImage(file);
      const res = await fetchAdminJson<{
        ok: true;
        extracted: ExtractedEventDraft;
      }>('/api/admin/extract-flyer', {
        method: 'POST',
        body: JSON.stringify({ dataUrl }),
      });
      const ex = res.extracted;
      const hasUrl = Boolean(ex.website.trim() || ex.anmeldung.trim() || ex.quelle.trim());
      setFormState((prev) => ({
        ...prev,
        titel: ex.titel || prev.titel,
        datum: ex.datum || prev.datum,
        endDatum: ex.endDatum || prev.endDatum,
        kategorie: ex.kategorie || prev.kategorie,
        status: prev.id ? prev.status : hasUrl ? 'aktiv' : 'manuell',
        ort: ex.ort || prev.ort,
        veranstalter: ex.veranstalter || prev.veranstalter,
        website: ex.website || prev.website,
      }));
      setFeedbackMsg(
        ta('Flyer ausgelesen und ins Formular übernommen ({p0}). Bitte kurz prüfen.', { p0: hasUrl ? ta('Status: aktiv') : ta('Status: manuell, ohne URL') }),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Flyer-Analyse fehlgeschlagen: {message}', { message: err.message })
          : ta('Flyer-Analyse fehlgeschlagen.'),
      );
    } finally {
      setExtractingFlyerForm(false);
    }
  };

  const updateDraftField = (
    id: string,
    field: keyof ExtractedEventDraft,
    value: string,
  ) => {
    setSubmissionDrafts((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return { ...prev, [id]: { ...current, [field]: value } };
    });
  };

  const handleEditTokenAction = async (
    eventId: string,
    action: 'revoke' | 'rotate' | 'resend',
    sourceBrand?: string,
  ) => {
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{
        ok: true;
        revoked?: boolean;
        rotated?: boolean;
        resent?: boolean;
        email?: string;
        editUrl?: string;
        expiresAt?: string;
      }>('/api/admin/edit-tokens', {
        method: 'POST',
        body: JSON.stringify({ eventId, action, sourceBrand }),
      });
      if (action === 'rotate' && res.editUrl) {
        try {
          await navigator.clipboard.writeText(res.editUrl);
          setFeedbackMsg(ta('Neuer Bearbeitungs-Link erzeugt und kopiert (gültig bis {p0}): {editUrl}', { p0: String(res.expiresAt || '').slice(0, 10), editUrl: res.editUrl }));
        } catch {
          setFeedbackMsg(ta('Neuer Bearbeitungs-Link erzeugt: {editUrl}', { editUrl: res.editUrl }));
        }
      } else if (action === 'resend') {
        setFeedbackMsg(ta('Bearbeitungs-Link wurde erneut an {email} gesendet.', { email: res.email || '—' }));
      } else {
        setFeedbackMsg(ta('Bearbeitungs-Link(s) für {eventId} wurden gesperrt.', { eventId }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : ta('Fehler bei der Link-Verwaltung.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSubmissionAction = async (id: string, action: 'approve' | 'reject') => {
    if (action === 'approve') {
      const target = submissions.find((s) => s.id === id);
      const risk = target?.payload?.urlRisk as FieldsRisk | undefined;
      if (
        risk?.level === 'suspicious' &&
        !window.confirm(
          ta('⚠ Phishing-Verdacht bei dieser Meldung:\n\n{p0}\n\nTrotzdem freigeben?', { p0: risk.findings
            .map((f) => `• ${f.field}: ${f.url} – ${f.reasons.map((r) => translateRiskReason(r)).join('; ')}`)
            .join('\n') }),
        )
      ) {
        return;
      }
    }
    const draft = submissionDrafts[id];
    const targetSub = submissions.find((s) => s.id === id);
    const deselected = deselectedDiffFields[id] || {};
    const targetDiff = Array.isArray(targetSub?.payload?.diff)
      ? (targetSub.payload.diff as EventDiffEntry[])
      : [];
    const diffRevertOverrides: Record<string, string> = {};
    if (action === 'approve' && targetSub?.payload?.isEdit === true) {
      for (const d of targetDiff) {
        if (deselected[d.field]) {
          diffRevertOverrides[d.field] = d.before;
        }
      }
    }
    const mergedOverrides =
      action === 'approve' && (draft || Object.keys(diffRevertOverrides).length > 0)
        ? { ...(draft || {}), ...diffRevertOverrides }
        : undefined;
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{
        ok: true;
        publishedEventId?: string;
        publishedStatus?: 'aktiv' | 'manuell';
        editTokenCreated?: boolean;
        submitterNotified?: boolean;
      }>(
        '/api/admin/submissions',
        {
          method: 'POST',
          body: JSON.stringify({
            id,
            action,
            reviewNote: reviewNotes[id] || '',
            ...(mergedOverrides ? { eventOverrides: mergedOverrides } : {}),
          }),
        },
      );
      const notifyNote = res.submitterNotified
        ? res.editTokenCreated
          ? ta(' E-Mail inkl. Bearbeitungs-Link gesendet.')
          : ta(' E-Mail-Rückmeldung gesendet.')
        : '';
      const statusNote = res.publishedStatus === 'manuell' ? ta(', Status: manuell (ohne URL)') : '';
      setFeedbackMsg(
        action === 'approve'
          ? ta('Meldung freigegeben und veröffentlicht ({p0}{statusNote}).{notifyNote}', { p0: res.publishedEventId || id, statusNote, notifyNote })
          : ta('Meldung abgelehnt ({id}).{notifyNote}', { id, notifyNote }),
      );
      setSubmissionDrafts((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      setExtractMeta((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await loadOverviewAndQueue();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Aktion fehlgeschlagen – bitte erneut versuchen: {message}', { message: err.message })
          : ta('Aktion fehlgeschlagen – bitte erneut versuchen.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleWhatsappStatus = async (id: string, status: WhatsappRequestStatus) => {
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await fetchAdminJson<{ ok: true }>('/api/admin/whatsapp', {
        method: 'POST',
        body: JSON.stringify({ id, status }),
      });
      setFeedbackMsg(ta('WhatsApp-Anfrage auf „{status}“ gesetzt ({id}).', { status: ta(status), id }));
      await loadOverviewAndQueue();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Status-Update fehlgeschlagen – bitte erneut versuchen: {message}', { message: err.message })
          : ta('Status-Update fehlgeschlagen – bitte erneut versuchen.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditEvent = async (ev: WcsEvent) => {
    setFormState({
      id: ev.id,
      titel: ev.titel,
      datum: ev.datum || '',
      endDatum: ev.endDatum || '',
      wiederholung: ev.wiederholung || '',
      kategorie: ev.kategorie || 'party',
      status: ev.status || 'aktiv',
      ort: ev.ort || '',
      veranstalter: ev.veranstalter || '',
      countryCode: ev.countryCode || 'DE',
      website: ev.website || '',
      preis: ev.preis || '',
      beschreibung: ev.beschreibung || '',
      highlight: ev.highlight || '',
      mitgliedschaft: ev.mitgliedschaft || '',
      courseWeekday: ev.courseWeekday || '',
      courseStartTime: ev.courseStartTime || '',
      courseEndTime: ev.courseEndTime || '',
      courseLevel: ev.courseLevel || '',
      courseFormat: ev.courseFormat || '',
      courseEntry: ev.courseEntry || '',
      coursePartner: ev.coursePartner || '',
      courseLanguage: ev.courseLanguage || '',
      lastVerifiedAt: ev.lastVerifiedAt || '',
      verifyStatus: ev.verifyStatus || '',
      enPreis: '',
      enBeschreibung: '',
      enHighlight: '',
      enMitgliedschaft: '',
      enIsManual: false,
    });
    setEditorLang('de');
    setLoadingEnTranslation(true);
    try {
      const trRes = await fetchAdminJson<{
        ok: true;
        translation: {
          preis?: string;
          beschreibung?: string;
          highlight?: string;
          mitgliedschaft?: string;
          is_manual?: boolean;
        } | null;
      }>(`/api/admin/translations?event_id=${encodeURIComponent(ev.id)}&lang=en`);
      if (trRes.translation) {
        setFormState((prev) =>
          prev.id === ev.id
            ? {
                ...prev,
                enPreis: trRes.translation?.preis || '',
                enBeschreibung: trRes.translation?.beschreibung || '',
                enHighlight: trRes.translation?.highlight || '',
                enMitgliedschaft: trRes.translation?.mitgliedschaft || '',
                enIsManual: Boolean(trRes.translation?.is_manual),
              }
            : prev,
        );
      }
    } catch {
      // Wenn Tabelle noch nicht migriert ist oder offline: still ignorieren
    } finally {
      setLoadingEnTranslation(false);
    }
  };

  const handleAutoTranslate = async () => {
    setTranslating(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{
        ok: true;
        direction: 'de-to-en' | 'en-to-de';
        translated: {
          beschreibung?: string;
          highlight?: string;
          mitgliedschaft?: string;
          preis?: string;
        };
      }>('/api/admin/translate', {
        method: 'POST',
        body: JSON.stringify({
          direction: 'auto',
          titel: formState.titel,
          de: {
            beschreibung: formState.beschreibung,
            highlight: formState.highlight,
            mitgliedschaft: formState.mitgliedschaft,
            preis: formState.preis,
          },
          en: {
            beschreibung: formState.enBeschreibung,
            highlight: formState.enHighlight,
            mitgliedschaft: formState.enMitgliedschaft,
            preis: formState.enPreis,
          },
        }),
      });
      const tr = res.translated || {};
      if (res.direction === 'de-to-en') {
        setFormState((s) => ({
          ...s,
          enBeschreibung: tr.beschreibung || s.enBeschreibung,
          enHighlight: tr.highlight || s.enHighlight,
          enMitgliedschaft: tr.mitgliedschaft || s.enMitgliedschaft,
          enPreis: tr.preis || s.enPreis,
          enIsManual: true,
        }));
        setEditorLang('en');
        setFeedbackMsg(ta('EN-Felder automatisch aus DE übersetzt – bitte kurz prüfen und speichern.'));
      } else {
        setFormState((s) => ({
          ...s,
          beschreibung: tr.beschreibung || s.beschreibung,
          highlight: tr.highlight || s.highlight,
          mitgliedschaft: tr.mitgliedschaft || s.mitgliedschaft,
          preis: tr.preis || s.preis,
        }));
        setEditorLang('de');
        setFeedbackMsg(ta('DE-Felder automatisch aus EN übersetzt – bitte kurz prüfen und speichern.'));
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Automatische Übersetzung fehlgeschlagen: {message}', { message: err.message })
          : ta('Automatische Übersetzung fehlgeschlagen.'),
      );
    } finally {
      setTranslating(false);
    }
  };

  const handleSaveEvent = async (e: Event) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedbackMsg(null);
    const trimmedDatum = formState.datum.trim();
    const trimmedEndDatum = formState.endDatum.trim();
    if (!trimmedDatum) {
      setErrorMsg(ta('Bitte wähle ein Datum aus.'));
      return;
    }
    if (trimmedEndDatum && trimmedEndDatum < trimmedDatum) {
      setErrorMsg(ta('Das Enddatum darf nicht vor dem Startdatum liegen.'));
      return;
    }
    setSaving(true);
    try {
      const isEdit = Boolean(formState.id.trim());
      const res = await fetchAdminJson<{ ok: true; event: WcsEvent }>('/api/admin/events', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          id: formState.id,
          titel: formState.titel,
          datum: formState.datum,
          endDatum: formState.endDatum,
          wiederholung: formState.wiederholung,
          kategorie: formState.kategorie,
          status: formState.status,
          ort: formState.ort,
          veranstalter: formState.veranstalter,
          countryCode: formState.countryCode,
          website: formState.website,
          preis: formState.preis,
          beschreibung: formState.beschreibung,
          highlight: formState.highlight,
          mitgliedschaft: formState.mitgliedschaft,
          courseWeekday: formState.courseWeekday,
          courseStartTime: formState.courseStartTime,
          courseEndTime: formState.courseEndTime,
          courseLevel: formState.courseLevel,
          courseFormat: formState.courseFormat,
          courseEntry: formState.courseEntry,
          coursePartner: formState.coursePartner,
          courseLanguage: formState.courseLanguage,
          lastVerifiedAt: formState.lastVerifiedAt,
          verifyStatus: formState.verifyStatus,
        }),
      });

      const hasEnContent = Boolean(
        formState.enBeschreibung.trim() ||
          formState.enHighlight.trim() ||
          formState.enMitgliedschaft.trim() ||
          formState.enPreis.trim(),
      );
      if (hasEnContent && res.event?.id) {
        await fetchAdminJson<{ ok: true }>('/api/admin/translations', {
          method: 'PUT',
          body: JSON.stringify({
            event_id: res.event.id,
            lang: 'en',
            beschreibung: formState.enBeschreibung,
            highlight: formState.enHighlight,
            mitgliedschaft: formState.enMitgliedschaft,
            preis: formState.enPreis,
            is_manual: true,
          }),
        });
      }

      setFeedbackMsg(
        isEdit
          ? ta('Event aktualisiert: {titel}{p1}', { titel: res.event.titel, p1: hasEnContent ? ta(' (inkl. EN)') : '' })
          : ta('Neues Event angelegt: {titel}{p1}', { titel: res.event.titel, p1: hasEnContent ? ta(' (inkl. EN)') : '' }),
      );
      setFormState(EMPTY_FORM);
      setEditorLang('de');
      await Promise.all([loadEvents(eventsQuery), loadOverviewAndQueue()]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Speichern fehlgeschlagen – bitte erneut versuchen: {message}', { message: err.message })
          : ta('Speichern fehlgeschlagen – bitte erneut versuchen.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (ev: WcsEvent) => {
    if (!window.confirm(ta('Event „{titel}“ wirklich dauerhaft löschen?', { titel: ev.titel }))) return;
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const res = await fetchAdminJson<{ ok: true; syncTriggered?: boolean }>(
        `/api/admin/events?id=${encodeURIComponent(ev.id)}`,
        {
          method: 'DELETE',
        },
      );
      setFeedbackMsg(
        res.syncTriggered
          ? ta('Event gelöscht: {titel} – Live-Seite wird in wenigen Minuten aktualisiert.', {
              titel: ev.titel,
            })
          : ta('Event gelöscht: {titel} – Live-Seite wird beim nächsten Sync aktualisiert.', {
              titel: ev.titel,
            }),
      );
      await Promise.all([loadEvents(eventsQuery), loadOverviewAndQueue()]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Löschen fehlgeschlagen – bitte erneut versuchen: {message}', { message: err.message })
          : ta('Löschen fehlgeschlagen – bitte erneut versuchen.'),
      );
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerSync = async () => {
    setSyncing(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await fetchAdminJson<{ ok: true; triggered: boolean }>('/api/admin/sync', {
        method: 'POST',
      });
      setFeedbackMsg(
        ta('Live-Sync angestoßen – die Website wird in wenigen Minuten aktualisiert.'),
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? ta('Sync konnte nicht angestoßen werden: {message}', { message: err.message })
          : ta('Sync konnte nicht angestoßen werden.'),
      );
    } finally {
      setSyncing(false);
    }
  };

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-800 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenSubmitModal={() => {}}
        onOpenBpmModal={() => {}}
        isSubpage
        onLocaleChange={changeAdminLocale}
      />

      <main class="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div class="space-y-1.5">
            <div class="flex items-center gap-2 text-xs font-semibold">
              <a href="/" class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500">{ta('Startseite')}</a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">{ta('Admin')}</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-200/80 dark:bg-slate-800 text-wcsNavy-700 dark:text-slate-300">{ta('Intern')}</span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">{ta('Admin & Freigabe')}</h1>
            {overview && (
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">{ta('Angemeldet als')}{' '}<strong>{overview.adminEmail}</strong> ({overview.authMethod}) ·{' '}
                <strong>{overview.eventCount}</strong>{' '}{ta('Events ·')}{' '}
                <strong>{overview.pendingSubmissions}</strong>{' '}{ta('offene Meldungen ·')}{' '}
                <strong>{overview.openWhatsappRequests}</strong>{' '}{ta('WhatsApp-Anfragen')}</p>
            )}
          </div>
          {overview && (
            <div class="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                onClick={handleTriggerSync}
                disabled={syncing}
                title={ta('Löst den GitHub-Export von D1 in die Live-Website aus')}
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 disabled:opacity-60 text-white transition-colors"
              >
                {syncing ? ta('Starte Sync…') : ta('Live-Sync starten')}
              </button>
              <button
                type="button"
                data-admin-refresh-all
                onClick={() => void refreshAll()}
                disabled={refreshingAll}
                title={ta('Lädt alle Bereiche (Meldungen, Anfragen, Live-Änderungen, Bestand, Seeding, Automations, Limits) neu')}
                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 disabled:opacity-60 transition-colors"
              >{refreshingAll ? ta('Aktualisiere…') : ta('Aktualisieren')}</button>
              {lastRefreshedAt && (
                <span data-admin-last-refreshed class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {ta('Zuletzt aktualisiert: {time}', {
                    time: lastRefreshedAt.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
                  })}
                </span>
              )}
            </div>
          )}
        </div>

        {feedbackMsg && (
          <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 px-4 py-3 text-sm font-medium">
            {feedbackMsg}
          </div>
        )}

        {errorMsg && (
          <div class="rounded-xl border border-rose-500/30 bg-rose-500/10 text-rose-800 dark:text-rose-200 px-4 py-3 text-sm flex flex-wrap items-center justify-between gap-3">
            <span>{errorMsg}</span>
            <button
              type="button"
              onClick={loadOverviewAndQueue}
              class="px-3 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700"
            >{ta('Erneut versuchen')}</button>
          </div>
        )}

        {loading && (
          <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">{ta('Prüfe Anmeldung & lade Daten…')}</div>
        )}

        {!loading && authRequired && (
          <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-amber-500/40 p-6 sm:p-8 space-y-3">
            <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white">{ta('Anmeldung über Cloudflare Access erforderlich')}</h2>
            <p class="text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">{ta('Die Admin-API (')}<code>{ta('/api/admin/*')}</code>{ta(') ist standardmäßig gesperrt (fail-closed, HTTP 401). Bitte richte im Cloudflare-Dashboard unter')}{' '}<strong>{ta('Zero Trust → Access → Applications')}</strong>{' '}{ta('eine Anwendung für')}{' '}<code>{`${typeof window !== 'undefined' && window.location.host ? window.location.host : 'www.wcs-hannover.de'}/admin*`}</code>{' '}{ta('und')}{' '}<code>{`${typeof window !== 'undefined' && window.location.host ? window.location.host : 'www.wcs-hannover.de'}/api/admin/*`}</code>{' '}{ta('ein (Free Plan bis 50 Nutzer, Login per E-Mail-Einmalcode oder Google-Account).')}</p>
            <button
              type="button"
              onClick={loadOverviewAndQueue}
              class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
            >{ta('Erneut prüfen')}</button>
          </section>
        )}

        {!loading && overview && (
          <>
            <div class="lg:flex lg:gap-8 lg:items-start space-y-4 lg:space-y-0 pb-24 lg:pb-0">
            <AdminNav
              activeTab={activeTab}
              counts={{
                submissions: overview.pendingSubmissions,
                whatsapp: overview.openWhatsappRequests,
                events: overview.eventCount,
                proRequests: attention.proRequests,
                liveChanges: attention.liveChanges,
                automations: attention.automations,
              }}
              onSelect={setActiveTab}
            />
            <div class="flex-1 min-w-0 space-y-6">
            {activeTab === 'home' && (
              <AdminHome key={refreshNonce} fetchJson={fetchAdminJson} overview={overview} attention={attention} submissions={submissions} onNavigate={setActiveTab} />
            )}
            {activeTab === 'inventory' && (
              <AdminStats
                key={`inv-${refreshNonce}`}
                section="inventory"
                fetchJson={fetchAdminJson}
                onOpenEventsFilter={(filter) => {
                  setEventsFilter(filter);
                  setActiveTab('events');
                }}
                onNavigateTab={setActiveTab}
              />
            )}
            {activeTab === 'tournaments' && <AdminTournamentData />}
            {activeTab === 'seeding' && <AdminStats key={`seed-${refreshNonce}`} section="seeding" fetchJson={fetchAdminJson} />}
            {activeTab === 'automations' && <AdminAnalytics key={refreshNonce} fetchJson={fetchAdminJson} />}
            {activeTab === 'youtube' && <AdminYouTubeCockpit />}
            {activeTab === 'pros' && <AdminProProfiles key={refreshNonce} fetchJson={fetchAdminJson} onFeedback={onProsFeedback} />}
            {activeTab === 'proRequests' && <AdminProRequests key={refreshNonce} fetchJson={fetchAdminJson} onFeedback={onProsFeedback} onNavigate={setActiveTab} />}
            {activeTab === 'board' && (
              <AdminBoard
                key={refreshNonce}
                fetchJson={fetchAdminJson}
                onFeedback={(msg, isError) => {
                  if (isError) {
                    setErrorMsg(msg);
                    setFeedbackMsg(null);
                  } else {
                    setFeedbackMsg(msg);
                    setErrorMsg(null);
                  }
                }}
              />
            )}
            {activeTab === 'edits' && (
              <AdminEditActivity
                key={refreshNonce}
                fetchJson={fetchAdminJson}
                onFeedback={(msg, isError) => {
                  if (isError) {
                    setErrorMsg(msg);
                    setFeedbackMsg(null);
                  } else {
                    setFeedbackMsg(msg);
                    setErrorMsg(null);
                  }
                }}
              />
            )}

            {activeTab === 'limits' && (
              <section class="space-y-4">
                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 flex flex-wrap items-center justify-between gap-3">
                  <div class="space-y-1 text-xs text-wcsNavy-600 dark:text-slate-300">
                    <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{ta('Öffentliche Flyer- & URL-Analyse (Rate-Limits)')}</h2>
                    {rateLimits ? (
                      <p>{ta('Heute (UTC):')}{' '}<strong>{rateLimits.today}</strong>{' '}{ta('· Limit pro IP/Tag:')}{' '}
                        <strong>{rateLimits.ipLimit}</strong>{' '}{ta('· Globales Tageslimit:')}{' '}
                        <strong>{rateLimits.globalLimit}</strong>{' '}{ta('· Einträge:')}{' '}
                        <strong>{rateLimits.entries.length}</strong>
                      </p>
                    ) : (
                      <p>{ta('Lade aktuelle Rate-Limit-Einträge…')}</p>
                    )}
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={rateLimitsLoading || !rateLimits?.entries.length}
                      onClick={() => {
                        if (window.confirm(ta('Wirklich alle KI-Rate-Limits in D1 zurücksetzen?'))) {
                          void resetRateLimits();
                        }
                      }}
                      class="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 cursor-pointer disabled:opacity-50"
                    >{ta('Alle Limits zurücksetzen')}</button>
                  </div>
                </div>

                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 overflow-x-auto">
                  {rateLimits && rateLimits.entries.length > 0 ? (
                    <table class="w-full text-left text-xs">
                      <thead class="border-b border-wcsNavy-200 dark:border-slate-700 text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                        <tr>
                          <th class="px-4 py-3">{ta('Bucket-Key (gehashte IP / global)')}</th>
                          <th class="px-4 py-3">{ta('Tag (UTC)')}</th>
                          <th class="px-4 py-3">{ta('Zähler')}</th>
                          <th class="px-4 py-3">{ta('Zuletzt aktualisiert')}</th>
                          <th class="px-4 py-3 text-right">{ta('Aktion')}</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/70">
                        {rateLimits.entries.map((entry) => (
                          <tr key={`${entry.bucketKey}|${entry.day}`}>
                            <td class="px-4 py-2.5 font-mono text-[11px]">
                              {entry.bucketKey === '__global__' ? (
                                <span class="font-bold text-wcsPink-600 dark:text-wcsPink-400">{ta('__global__')}</span>
                              ) : (
                                entry.bucketKey
                              )}
                            </td>
                            <td class="px-4 py-2.5 tabular-nums">{entry.day}</td>
                            <td class="px-4 py-2.5 font-bold tabular-nums">{entry.count}</td>
                            <td class="px-4 py-2.5 text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                              {entry.updatedAt || '–'}
                            </td>
                            <td class="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                disabled={rateLimitsLoading}
                                onClick={() =>
                                  void resetRateLimits({
                                    bucketKey: entry.bucketKey,
                                    day: entry.day,
                                  })
                                }
                                class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 cursor-pointer disabled:opacity-50"
                              >{ta('Zurücksetzen')}</button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div class="p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
                      {rateLimitsLoading
                        ? ta('Lade Einträge…')
                        : ta('Aktuell keine gespeicherten Rate-Limit-Einträge vorhanden.')}
                    </div>
                  )}
                </div>

                {/* Pinnwand-Rate-Limits */}
                <div class="pt-4 space-y-4">
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 space-y-3">
                    <div class="flex flex-wrap items-start justify-between gap-3">
                      <div class="space-y-1 text-xs text-wcsNavy-600 dark:text-slate-300">
                        <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{ta('Pinnwand-Limits (Tickets & Tanzpartner)')}</h2>
                        {boardRateLimits ? (
                          <p>{ta('Heute (UTC):')}{' '}<strong>{boardRateLimits.today}</strong>{' '}{ta('· Aktive Buckets:')}{' '}
                            <strong>{boardRateLimits.entries.length}</strong>{' '}{ta('· Limit erreicht:')}{' '}
                            <strong class={boardRateLimits.entries.some((e) => {
                              const meta = getBoardBucketMeta(e.bucketKey, boardRateLimits.limits);
                              return meta.limit !== null && e.count >= meta.limit;
                            }) ? 'text-rose-600 dark:text-rose-400' : ''}>
                              {boardRateLimits.entries.filter((e) => {
                                const meta = getBoardBucketMeta(e.bucketKey, boardRateLimits.limits);
                                return meta.limit !== null && e.count >= meta.limit;
                              }).length}
                            </strong>
                          </p>
                        ) : (
                          <p>{ta('Lade aktuelle Pinnwand-Rate-Limits…')}</p>
                        )}
                      </div>
                      <div class="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={boardRateLimitsLoading || !boardRateLimits?.entries.length}
                          onClick={() => {
                            if (window.confirm(ta('Wirklich alle Pinnwand-Rate-Limits in D1 zurücksetzen?'))) {
                              void resetBoardRateLimits();
                            }
                          }}
                          class="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 cursor-pointer disabled:opacity-50"
                        >{ta('Alle Board-Limits zurücksetzen')}</button>
                      </div>
                    </div>

                    {boardRateLimits && (
                      <div class="flex flex-wrap gap-2 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                        <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700">
                          {ta('Beitrag erstellen:')}{' '}
                          <strong>{boardRateLimits.limits.createIpDaily} / IP / d</strong> ·{' '}
                          <strong>{boardRateLimits.limits.createEmailHourly} / E-Mail / h</strong>
                        </span>
                        <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700">
                          {ta('Nachrichten:')}{' '}
                          <strong>{boardRateLimits.limits.msgPostDaily} / Post / d</strong> ·{' '}
                          <strong>{boardRateLimits.limits.msgSenderPostDaily} / Sender+Post / d</strong> ·{' '}
                          <strong>{boardRateLimits.limits.msgIpHourly} / IP / h</strong>
                        </span>
                        <span class="px-2.5 py-1 rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700">
                          {ta('Meldungen:')}{' '}
                          <strong>{boardRateLimits.limits.reportIpDaily} / IP / d</strong>
                        </span>
                      </div>
                    )}

                    <form
                      class="pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = boardResetEmail.trim();
                        if (!trimmed && !boardResetIncludeIp) {
                          setErrorMsg(ta('Bitte gib eine E-Mail-Adresse ein oder aktiviere „Auch meine aktuelle IP zurücksetzen“.'));
                          return;
                        }
                        void resetBoardRateLimits({
                          email: trimmed || undefined,
                          includeIp: boardResetIncludeIp,
                        });
                      }}
                    >
                      <input
                        type="email"
                        value={boardResetEmail}
                        onInput={(e) => setBoardResetEmail((e.target as HTMLInputElement).value)}
                        placeholder={ta('E-Mail für gezielten Reset (optional)')}
                        class="flex-1 min-w-[220px] px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-white"
                      />
                      <label class="inline-flex items-center gap-2 text-xs text-wcsNavy-700 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={boardResetIncludeIp}
                          onChange={(e) => setBoardResetIncludeIp((e.target as HTMLInputElement).checked)}
                          class="accent-wcsPink-500"
                        />
                        {ta('Auch meine aktuelle IP zurücksetzen')}
                      </label>
                      <button
                        type="submit"
                        disabled={boardRateLimitsLoading || (!boardResetEmail.trim() && !boardResetIncludeIp)}
                        class="px-3 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white cursor-pointer disabled:opacity-50"
                      >{ta('Gezielt zurücksetzen')}</button>
                    </form>
                  </div>

                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 overflow-x-auto">
                    {boardRateLimits && boardRateLimits.entries.length > 0 ? (
                      <table class="w-full text-left text-xs">
                        <thead class="border-b border-wcsNavy-200 dark:border-slate-700 text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                          <tr>
                            <th class="px-4 py-3">{ta('Typ')}</th>
                            <th class="px-4 py-3">{ta('Bucket-Key (gehasht / Post-ID)')}</th>
                            <th class="px-4 py-3">{ta('Fenster (UTC)')}</th>
                            <th class="px-4 py-3">{ta('Zähler')}</th>
                            <th class="px-4 py-3">{ta('Zuletzt aktualisiert')}</th>
                            <th class="px-4 py-3 text-right">{ta('Aktion')}</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/70">
                          {boardRateLimits.entries.map((entry) => {
                            const meta = getBoardBucketMeta(entry.bucketKey, boardRateLimits.limits);
                            const isFull = meta.limit !== null && entry.count >= meta.limit;
                            return (
                              <tr key={`${entry.bucketKey}|${entry.windowKey}`}>
                                <td class="px-4 py-2.5 whitespace-nowrap">
                                  <span class="px-2 py-0.5 rounded-md bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-[11px] font-medium">
                                    {meta.label}
                                  </span>
                                </td>
                                <td class="px-4 py-2.5 font-mono text-[11px]">{entry.bucketKey}</td>
                                <td class="px-4 py-2.5 font-mono text-[11px] tabular-nums text-wcsNavy-500 dark:text-slate-400">{entry.windowKey}</td>
                                <td class={`px-4 py-2.5 font-bold tabular-nums ${isFull ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                                  {meta.limit !== null ? `${entry.count} / ${meta.limit}` : entry.count}
                                </td>
                                <td class="px-4 py-2.5 text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                                  {entry.updatedAt || '–'}
                                </td>
                                <td class="px-4 py-2.5 text-right">
                                  <button
                                    type="button"
                                    disabled={boardRateLimitsLoading}
                                    onClick={() =>
                                      void resetBoardRateLimits({
                                        bucketKey: entry.bucketKey,
                                        windowKey: entry.windowKey,
                                      })
                                    }
                                    class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 cursor-pointer disabled:opacity-50"
                                  >{ta('Zurücksetzen')}</button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    ) : (
                      <div class="p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
                        {boardRateLimitsLoading
                          ? ta('Lade Einträge…')
                          : ta('Aktuell keine gespeicherten Pinnwand-Rate-Limit-Einträge vorhanden.')}
                      </div>
                    )}
                  </div>
                </div>
              </section>
            )}

            {activeTab === 'limits' && <AdminProRateLimits key={refreshNonce} fetchJson={fetchAdminJson} onFeedback={onProsFeedback} />}
            {activeTab === 'whatsapp' && (
              <section class="space-y-3">
                {whatsappRequests.length === 0 ? (
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">{ta('Aktuell keine WhatsApp-Beitrittsanfragen.')}</div>
                ) : (
                  whatsappRequests.map((req) => (
                    <article
                      key={req.id}
                      class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 flex flex-wrap items-start justify-between gap-4"
                    >
                      <div class="space-y-1">
                        <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">{req.name}</h3>
                        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                          {req.phone} · {req.clubLevel || ta('ohne Verein/Level')}{' '}{ta('· Status:')}{' '}<strong>{ta(req.status)}</strong>
                        </p>
                        {req.note && (
                          <p class="text-xs text-wcsNavy-700 dark:text-slate-300 pt-1">{req.note}</p>
                        )}
                      </div>
                      <div class="flex flex-wrap gap-2">
                        {(['offen', 'eingeladen', 'erledigt'] as const).map((status) => (
                          <button
                            key={status}
                            type="button"
                            disabled={saving || req.status === status}
                            onClick={() => handleWhatsappStatus(req.id, status)}
                            class={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors disabled:opacity-50 ${
                              req.status === status
                                ? 'bg-wcsPink-500 text-white'
                                : 'bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                            }`}
                          >
                            {ta(status)}
                          </button>
                        ))}
                      </div>
                    </article>
                  ))
                )}
              </section>
            )}

            {activeTab === 'submissions' && (
              <section class="space-y-4">
                {submissions.length === 0 ? (
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">{ta('Aktuell keine offenen Event-Meldungen.')}</div>
                ) : (
                  submissions.map((sub) => {
                    const modeKey = String(sub.payload?.mode || '');
                    const modeBadge = SUBMISSION_MODE_BADGES[modeKey];
                    const isEdit = sub.payload?.isEdit === true;
                    const editEventId = String(sub.payload?.publishedEventId || '');
                    const editDiff = Array.isArray(sub.payload?.diff)
                      ? (sub.payload.diff as EventDiffEntry[])
                      : [];
                    const editQuickAction = String(sub.payload?.quickAction || 'none');
                    const editorName = String(sub.payload?.editorName || '').trim();
                    const editorNote = String(sub.payload?.editorNote || '').trim();
                    const subUrl = getSubmissionUrl(sub);
                    const isLinkOnly = modeKey === 'link';
                    const draft = submissionDrafts[sub.id];
                    const meta = extractMeta[sub.id];
                    const isExtracting = extractingId === sub.id;
                    const canApprove = !isLinkOnly || Boolean(draft && draft.titel.trim());

                    return (
                      <article
                        key={sub.id}
                        class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 space-y-3"
                      >
                        <div class="flex flex-wrap items-start justify-between gap-2">
                          <div class="space-y-0.5">
                            <div class="flex flex-wrap items-center gap-2">
                              <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">{sub.titel}</h3>
                              {isEdit && (
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                                  {sub.payload?.isAnonymousChangeReport
                                    ? ta('Änderungsvorschlag')
                                    : ta('Änderung')}
                                </span>
                              )}
                              {isEdit && editQuickAction !== 'none' && (
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                  {editQuickAction === 'sold_out'
                                    ? ta('Ausverkauft')
                                    : editQuickAction === 'waitlist'
                                      ? ta('Warteliste')
                                      : editQuickAction === 'cancelled'
                                        ? ta('Event abgesagt')
                                        : editQuickAction === 'postponed'
                                          ? ta('Termin verschoben')
                                          : editQuickAction === 'delete_request'
                                            ? ta('Entfernen beantragt')
                                            : editQuickAction}
                                </span>
                              )}
                              {modeBadge && (
                                <span
                                  class={`px-2 py-0.5 rounded-full text-[11px] font-bold ${modeBadge.className}`}
                                >
                                  {ta(modeBadge.label)}
                                </span>
                              )}
                              {sub.hasFlyer && (
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/15 text-violet-700 dark:text-violet-300">{ta('Flyer')}</span>
                              )}
                            </div>
                            {sub.payload?.urlRisk ? (
                              <UrlRiskBanner risk={sub.payload.urlRisk as FieldsRisk} />
                            ) : null}
                            {isEdit && (
                              <div class="mt-2 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 text-xs space-y-1.5">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                  <span class="font-bold text-indigo-800 dark:text-indigo-200">{ta('Event-ID:')}{' '}{editEventId || '—'}
                                    {editorName ? ta(' · von {editorName}', { editorName }) : ''}
                                  </span>
                                  {editEventId && (
                                    <div class="flex flex-wrap gap-1.5">
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() =>
                                          handleEditTokenAction(
                                            editEventId,
                                            'revoke',
                                            String(sub.payload?.sourceBrand || 'hannover'),
                                          )
                                        }
                                        class="px-2 py-0.5 rounded-lg border border-rose-300 dark:border-rose-800 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:opacity-50"
                                      >{ta('Link sperren')}</button>
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() =>
                                          handleEditTokenAction(
                                            editEventId,
                                            'resend',
                                            String(sub.payload?.sourceBrand || 'hannover'),
                                          )
                                        }
                                        class="px-2 py-0.5 rounded-lg border border-emerald-300 dark:border-emerald-700 text-[11px] font-semibold text-emerald-700 dark:text-emerald-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50"
                                      >{ta('Link erneut senden')}</button>
                                      <button
                                        type="button"
                                        disabled={saving}
                                        onClick={() =>
                                          handleEditTokenAction(
                                            editEventId,
                                            'rotate',
                                            String(sub.payload?.sourceBrand || 'hannover'),
                                          )
                                        }
                                        class="px-2 py-0.5 rounded-lg border border-indigo-300 dark:border-indigo-700 text-[11px] font-semibold text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/40 disabled:opacity-50"
                                      >{ta('Link neu erzeugen')}</button>
                                    </div>
                                  )}
                                </div>
                                {editorNote && (
                                  <p class="text-wcsNavy-700 dark:text-slate-300">{ta('Notiz:')}{' '}{editorNote}</p>
                                )}
                                {editDiff.length > 0 && (
                                  <div class="space-y-1.5 pt-2 border-t border-indigo-200/70 dark:border-indigo-900/50">
                                    <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-900 dark:text-indigo-200">
                                      <span class="font-bold">
                                        {ta('Geänderte Felder ({p0})', { p0: editDiff.length })}
                                      </span>
                                      <div class="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeselectedDiffFields((prev) => ({
                                              ...prev,
                                              [sub.id]: {},
                                            }))
                                          }
                                          class="underline hover:text-indigo-600 dark:hover:text-indigo-100 cursor-pointer"
                                        >
                                          {ta('Alle')}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setDeselectedDiffFields((prev) => ({
                                              ...prev,
                                              [sub.id]: Object.fromEntries(
                                                editDiff.map((d) => [d.field, true]),
                                              ),
                                            }))
                                          }
                                          class="underline hover:text-indigo-600 dark:hover:text-indigo-100 cursor-pointer"
                                        >
                                          {ta('Keine')}
                                        </button>
                                      </div>
                                    </div>
                                    {editDiff.map((d) => {
                                      const checked = !(deselectedDiffFields[sub.id]?.[d.field]);
                                      return (
                                        <label
                                          key={d.field}
                                          class={`flex items-start gap-2 rounded-lg p-1.5 border transition-colors cursor-pointer ${
                                            checked
                                              ? 'border-emerald-300/70 dark:border-emerald-800/70 bg-white/70 dark:bg-wcsNavy-900/60'
                                              : 'border-slate-300/60 dark:border-slate-700/60 bg-slate-100/60 dark:bg-slate-900/30 opacity-65'
                                          }`}
                                        >
                                          <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() =>
                                              setDeselectedDiffFields((prev) => {
                                                const current = prev[sub.id] || {};
                                                return {
                                                  ...prev,
                                                  [sub.id]: {
                                                    ...current,
                                                    [d.field]: checked,
                                                  },
                                                };
                                              })
                                            }
                                            class="mt-0.5 rounded border-slate-400 text-emerald-600 focus:ring-emerald-500"
                                          />
                                          <span class="min-w-0 flex-1 text-wcsNavy-700 dark:text-slate-300">
                                            <span class="font-semibold">{ta(d.label)}:</span>{' '}
                                            <DiffValue before={d.before} after={d.after} />
                                          </span>
                                        </label>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}
                            <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                              {sub.datum || ta('ohne Datum')} {sub.endDatum ? `– ${sub.endDatum}` : ''} ·{' '}
                              {sub.ort || ta('ohne Ort')} · {sub.veranstalter || ta('unbekannt')}
                            </p>
                            <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                              {ta('Eingereicht:')}{' '}
                              <span class="font-medium tabular-nums">
                                {formatSubmissionTimestamp(sub.submittedAt, adminLocale)}
                              </span>
                              {sub.payload?.sourceBrand === 'sugarpush'
                                ? ta(' · sugarpush.dance')
                                : ta(' · wcs-hannover.de')}
                              {' · '}
                              {ta('Rückmelde-E-Mail:')}{' '}
                              {typeof sub.payload?.submitterEmail === 'string' &&
                              sub.payload.submitterEmail.trim() ? (
                                <span class="font-semibold">{sub.payload.submitterEmail}</span>
                              ) : (
                                <span class="italic text-wcsNavy-500 dark:text-slate-400">
                                  {ta('keine angegeben')}
                                </span>
                              )}
                            </p>
                            {subUrl && (
                              <p class="text-xs">
                                <a
                                  href={subUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  class="text-sky-600 dark:text-sky-400 hover:underline break-all"
                                >
                                  {subUrl} ↗
                                </a>
                              </p>
                            )}
                            {typeof sub.payload?.beschreibung === 'string' &&
                              sub.payload.beschreibung.trim() && (
                                <p class="text-xs text-wcsNavy-700 dark:text-slate-300 pt-1">
                                  {sub.payload.beschreibung}
                                </p>
                              )}
                            {sub.hasFlyer && storedFlyers[sub.id] && (
                              <div class="pt-2 flex items-start gap-3">
                                <img
                                  src={storedFlyers[sub.id].dataUrl}
                                  alt={ta('Flyer {id}', { id: sub.id })}
                                  class="max-h-56 w-auto rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white"
                                />
                                <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                                  {Math.round(storedFlyers[sub.id].sizeBytes / 1024)}{' '}{ta('KB · wird nach Freigabe/Ablehnung gelöscht')}</span>
                              </div>
                            )}
                          </div>
                          <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300">
                            {sub.id}
                          </span>
                        </div>

                        <div class="flex flex-wrap gap-2 pt-1 items-center">
                          {isLinkOnly && subUrl && (
                            <>
                              <button
                                type="button"
                                disabled={isExtracting || saving}
                                onClick={() => handleExtractUrl(sub)}
                                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white disabled:opacity-50"
                              >
                                {isExtracting ? ta('Lese URL aus…') : ta('Daten aus URL auslesen')}
                              </button>
                              <a
                                href={buildAntigravityExtractDeepLink({
                                  submissionId: sub.id,
                                  url: subUrl,
                                  note: String(sub.payload?.beschreibung || ''),
                                })}
                                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-200/70 hover:bg-wcsNavy-200 dark:bg-wcsNavy-900 dark:hover:bg-slate-700 text-wcsNavy-900 dark:text-white border border-wcsNavy-300 dark:border-slate-600"
                              >{ta('In Antigravity extrahieren ↗')}</a>
                            </>
                          )}
                          {sub.hasFlyer && (
                            <>
                              <button
                                type="button"
                                disabled={isExtracting || saving}
                                onClick={() => void handleExtractStoredFlyer(sub)}
                                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-50"
                              >
                                {isExtracting ? ta('Analysiere Flyer…') : ta('Flyer auslesen (1 Klick)')}
                              </button>
                              {!storedFlyers[sub.id] && (
                                <button
                                  type="button"
                                  disabled={loadingFlyerId === sub.id}
                                  onClick={() => void handleLoadStoredFlyer(sub.id)}
                                  class="px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-200/70 hover:bg-wcsNavy-200 dark:bg-wcsNavy-900 dark:hover:bg-slate-700 text-wcsNavy-900 dark:text-white border border-wcsNavy-300 dark:border-slate-600 disabled:opacity-50"
                                >
                                  {loadingFlyerId === sub.id ? ta('Lade…') : ta('Vorschau laden')}
                                </button>
                              )}
                            </>
                          )}
                          <label
                            class={`px-3.5 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                              sub.hasFlyer
                                ? 'bg-wcsNavy-200/70 hover:bg-wcsNavy-200 dark:bg-wcsNavy-900 dark:hover:bg-slate-700 text-wcsNavy-900 dark:text-white border border-wcsNavy-300 dark:border-slate-600'
                                : 'bg-violet-600 hover:bg-violet-700 text-white'
                            } ${isExtracting || saving ? 'opacity-50 pointer-events-none' : ''}`}
                          >
                            {isExtracting
                              ? ta('Analysiere…')
                              : sub.hasFlyer
                                ? ta('Anderen Flyer hochladen')
                                : ta('Flyer auslesen')}
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              class="sr-only"
                              disabled={isExtracting || saving}
                              onChange={(e) => {
                                const input = e.currentTarget as HTMLInputElement;
                                const file = input.files?.[0];
                                input.value = '';
                                if (file) void handleExtractFlyerForSubmission(sub, file);
                              }}
                            />
                          </label>
                          {isLinkOnly && !draft && (
                            <button
                              type="button"
                              onClick={() =>
                                setSubmissionDrafts((prev) => ({
                                  ...prev,
                                  [sub.id]: createEmptyEventDraft(subUrl),
                                }))
                              }
                              class="px-3.5 py-2 rounded-xl text-xs font-semibold text-wcsNavy-600 dark:text-slate-300 hover:underline"
                            >{ta('Manuell ausfüllen')}</button>
                          )}
                        </div>

                        {draft && (
                          <div class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-4 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <p class="text-xs font-bold text-wcsNavy-800 dark:text-slate-200">{ta('Prüf-Entwurf vor Freigabe')}</p>
                              {meta && (
                                <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">{ta('Quelle:')}{' '}{meta.source}
                                </span>
                              )}
                            </div>
                            {meta && meta.warnings.length > 0 && (
                              <ul class="text-[11px] text-amber-700 dark:text-amber-300 list-disc pl-4 space-y-0.5">
                                {meta.warnings.map((w, idx) => (
                                  <li key={idx}>{w}</li>
                                ))}
                              </ul>
                            )}
                            <div class="grid sm:grid-cols-2 gap-2.5">
                              <input
                                type="text"
                                placeholder={ta('Titel *')}
                                value={draft.titel}
                                onInput={(e) =>
                                  updateDraftField(sub.id, 'titel', (e.currentTarget as HTMLInputElement).value)
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <select
                                value={draft.kategorie}
                                onChange={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'kategorie',
                                    (e.currentTarget as HTMLSelectElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              >
                                <option value="party">{ta('Party / Social')}</option>
                                <option value="kurs">{ta('Kurs')}</option>
                                <option value="workshop">{ta('Workshop')}</option>
                                <option value="festival">{ta('Festival / Weekender')}</option>
                                <option value="sonstiges">{ta('Sonstiges')}</option>
                              </select>
                              <input
                                type="date"
                                value={draft.datum}
                                onInput={(e) =>
                                  updateDraftField(sub.id, 'datum', (e.currentTarget as HTMLInputElement).value)
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="date"
                                value={draft.endDatum}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'endDatum',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Uhrzeit')}
                                value={draft.uhrzeit}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'uhrzeit',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Stadt / Region')}
                                value={draft.regionLabel}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'regionLabel',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Ort / Location *')}
                                value={draft.ort}
                                onInput={(e) =>
                                  updateDraftField(sub.id, 'ort', (e.currentTarget as HTMLInputElement).value)
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Veranstalter')}
                                value={draft.veranstalter}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'veranstalter',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Preis')}
                                value={draft.preis}
                                onInput={(e) =>
                                  updateDraftField(sub.id, 'preis', (e.currentTarget as HTMLInputElement).value)
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Trainer*innen / DJs')}
                                value={draft.trainer}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'trainer',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="url"
                                placeholder={ta('Website-URL')}
                                value={draft.website}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'website',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="url"
                                placeholder={ta('Anmelde-URL')}
                                value={draft.anmeldung}
                                onInput={(e) =>
                                  updateDraftField(
                                    sub.id,
                                    'anmeldung',
                                    (e.currentTarget as HTMLInputElement).value,
                                  )
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                            </div>
                            <textarea
                              rows={3}
                              placeholder={ta('Beschreibung')}
                              value={draft.beschreibung}
                              onInput={(e) =>
                                updateDraftField(
                                  sub.id,
                                  'beschreibung',
                                  (e.currentTarget as HTMLTextAreaElement).value,
                                )
                              }
                              class="w-full px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                            />
                          </div>
                        )}

                        <input
                          type="text"
                          placeholder={
                            typeof sub.payload?.submitterEmail === 'string' &&
                            sub.payload.submitterEmail.trim()
                              ? ta('Optionale Prüfnotiz (wird in der Rückmelde-E-Mail mitgesendet)…')
                              : ta('Optionale Prüfnotiz…')
                          }
                          value={reviewNotes[sub.id] || ''}
                          onInput={(e) =>
                            setReviewNotes((prev) => ({
                              ...prev,
                              [sub.id]: (e.currentTarget as HTMLInputElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <div class="flex flex-wrap gap-2 items-center">
                          <button
                            type="button"
                            disabled={saving || !canApprove}
                            title={
                              !canApprove
                                ? ta('Bitte zuerst URL auslesen oder manuell ausfüllen, damit kein leeres Event veröffentlicht wird.')
                                : undefined
                            }
                            onClick={() => handleSubmissionAction(sub.id, 'approve')}
                            class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40"
                          >{ta('Freigeben & veröffentlichen')}</button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSubmissionAction(sub.id, 'reject')}
                            class="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600/10 hover:bg-rose-600/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 disabled:opacity-50"
                          >{ta('Ablehnen')}</button>
                          {!canApprove && (
                            <span class="text-[11px] text-amber-700 dark:text-amber-300">{ta('Erst URL auslesen oder manuell ausfüllen, bevor dieser Link-Tipp live geht.')}</span>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}
              </section>
            )}

            {activeTab === 'events' && (
              <section class="grid lg:grid-cols-3 gap-6">
                <div class="lg:col-span-2 space-y-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      loadEvents(eventsQuery);
                    }}
                    class="flex gap-2"
                  >
                    <input
                      type="search"
                      placeholder={ta('Events durchsuchen (Titel, Ort, Veranstalter)…')}
                      value={eventsQuery}
                      onInput={(e) => setEventsQuery((e.currentTarget as HTMLInputElement).value)}
                      class="flex-1 px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                    />
                    <button
                      type="submit"
                      class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-800 dark:bg-slate-700 text-white"
                    >{ta('Suchen')}</button>
                  </form>

                  {hasActiveEventsFilter(eventsFilter) && (
                    <div
                      data-events-active-filter
                      class="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-wcsPink-500/10 border border-wcsPink-500/30 px-3.5 py-2 text-xs text-wcsNavy-900 dark:text-slate-100"
                    >
                      <span class="font-semibold">
                        {ta('Aktiver Filter:')}{' '}
                        {eventsFilter.label ||
                          [
                            eventsFilter.missing ? `missing=${eventsFilter.missing}` : null,
                            eventsFilter.wsdc !== undefined ? `wsdc=${eventsFilter.wsdc ? 'ja' : '0'}` : null,
                            eventsFilter.pro !== undefined ? `pro=${eventsFilter.pro ? 'ja' : '0'}` : null,
                            eventsFilter.kategorie ? eventsFilter.kategorie : null,
                            eventsFilter.countries?.length ? eventsFilter.countries.join(', ') : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                      </span>
                      <button
                        type="button"
                        data-events-filter-reset
                        onClick={() => {
                          setEventsFilter({});
                        }}
                        class="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 transition-colors cursor-pointer"
                      >
                        {ta('Filter zurücksetzen')}
                      </button>
                    </div>
                  )}

                  <div class="flex flex-wrap items-center justify-between gap-2">
                    <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                      {eventsLoading ? ta('Lade…') : ta('{length} von {eventsTotal} Treffern angezeigt', { length: events.length, eventsTotal })}
                    </p>
                    <button
                      type="button"
                      disabled={eventsLoading || events.length === 0}
                      onClick={() => downloadEventsCsv(events)}
                      class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-500 disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span>{ta('CSV-Export ({count})', { count: events.length })}</span>
                    </button>
                  </div>

                  <div class="space-y-2.5">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div class="min-w-0 flex-1">
                          <p class="text-sm font-bold text-wcsNavy-900 dark:text-white truncate">{ev.titel}</p>
                          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                            {ev.datum || ta('laufend')} · {ev.kategorie} · {ev.countryCode || '—'} · {ev.ort || ta('ohne Ort')}
                          </p>
                        </div>
                        <div class="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleEditEvent(ev)}
                            class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500"
                          >{ta('Bearbeiten')}</button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteEvent(ev)}
                            class="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50"
                          >{ta('Löschen')}</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={handleSaveEvent}
                  class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 space-y-3 h-fit"
                >
                  <div class="flex items-center justify-between gap-2">
                    <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                      {formState.id ? ta('Event bearbeiten') : ta('Neues Event anlegen')}
                    </h2>
                    <div class="flex items-center gap-2">
                      <label
                        class={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer bg-violet-600 hover:bg-violet-700 text-white ${
                          extractingFlyerForm || saving ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        {extractingFlyerForm ? ta('Analysiere…') : ta('Flyer auslesen')}
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          class="sr-only"
                          disabled={extractingFlyerForm || saving}
                          onChange={(e) => {
                            const input = e.currentTarget as HTMLInputElement;
                            const file = input.files?.[0];
                            input.value = '';
                            if (file) void handleExtractFlyerForForm(file);
                          }}
                        />
                      </label>
                      {formState.id && (
                        <button
                          type="button"
                          onClick={() => setFormState(EMPTY_FORM)}
                          class="text-xs text-wcsPink-600 dark:text-wcsPink-400 font-semibold"
                        >{ta('Abbrechen')}</button>
                      )}
                    </div>
                  </div>
                  <input
                    required
                    type="text"
                    placeholder={ta('Titel *')}
                    value={formState.titel}
                    onInput={(e) => setFormState((s) => ({ ...s, titel: (e.currentTarget as HTMLInputElement).value }))}
                    class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                  />
                  <div class="grid grid-cols-2 gap-2">
                    <label class="block space-y-1">
                      <span class="block text-[11px] font-semibold text-wcsNavy-600 dark:text-slate-300">
                        {formState.wiederholung.trim() ? ta('Datum') : ta('Datum *')}
                      </span>
                      <input
                        required={!formState.wiederholung.trim() && formState.status !== 'archiv'}
                        type="date"
                        aria-label={ta('Datum *')}
                        value={formState.datum}
                        onInput={(e) => setFormState((s) => ({ ...s, datum: (e.currentTarget as HTMLInputElement).value }))}
                        class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                      />
                    </label>
                    <label class="block space-y-1">
                      <span class="block text-[11px] font-semibold text-wcsNavy-600 dark:text-slate-300">
                        {ta('Enddatum')}
                      </span>
                      <input
                        type="date"
                        aria-label={ta('Enddatum')}
                        min={formState.datum || undefined}
                        value={formState.endDatum}
                        onInput={(e) =>
                          setFormState((s) => ({ ...s, endDatum: (e.currentTarget as HTMLInputElement).value }))
                        }
                        class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                      />
                    </label>
                  </div>
                  {(() => {
                    const today = todayBerlinIso();
                    const isPast =
                      (formState.datum && formState.datum < today) ||
                      (formState.endDatum && formState.endDatum < today);
                    if (!isPast) return null;
                    return (
                      <p class="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200">
                        {ta(
                          'Hinweis: Mindestens ein Datum liegt in der Vergangenheit. Du kannst es trotzdem speichern (z. B. historisch), es wird auf der Website aber ggf. ausgeblendet.',
                        )}
                      </p>
                    );
                  })()}
                  <div class="grid grid-cols-2 gap-2">
                    <select
                      required
                      value={formState.kategorie}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, kategorie: (e.currentTarget as HTMLSelectElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    >
                      <option value="party">{ta('party')}</option>
                      <option value="kurs">{ta('kurs')}</option>
                      <option value="workshop">{ta('workshop')}</option>
                      <option value="festival">{ta('festival')}</option>
                      <option value="sonstiges">{ta('sonstiges')}</option>
                    </select>
                    <select
                      value={formState.status}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, status: (e.currentTarget as HTMLSelectElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    >
                      <option value="aktiv">{ta('aktiv')}</option>
                      <option value="manuell">{ta('manuell')}</option>
                      <option value="prüfen">{ta('prüfen')}</option>
                      <option value="archiv">{ta('archiv')}</option>
                      <option value="noinfo">{ta('noinfo')}</option>
                    </select>
                  </div>
                  <input
                    required={formState.status !== 'archiv'}
                    type="text"
                    placeholder={ta('Ort *')}
                    aria-label={ta('Ort *')}
                    value={formState.ort}
                    onInput={(e) => setFormState((s) => ({ ...s, ort: (e.currentTarget as HTMLInputElement).value }))}
                    class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    placeholder={ta('Veranstalter')}
                    value={formState.veranstalter}
                    onInput={(e) =>
                      setFormState((s) => ({ ...s, veranstalter: (e.currentTarget as HTMLInputElement).value }))
                    }
                    class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                  />
                  <div class="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder={ta('Land (DE)')}
                      value={formState.countryCode}
                      onInput={(e) =>
                        setFormState((s) => ({ ...s, countryCode: (e.currentTarget as HTMLInputElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    />
                    <input
                      type="url"
                      placeholder={ta('Website URL')}
                      value={formState.website}
                      onInput={(e) =>
                        setFormState((s) => ({ ...s, website: (e.currentTarget as HTMLInputElement).value }))
                      }
                      class="col-span-2 w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    />
                  </div>

                  {/* Mehrsprachige Texte (DE / EN) + Automatisch übersetzen */}
                  <div class="pt-2 border-t border-wcsNavy-200 dark:border-slate-700 space-y-2.5">
                    <div class="flex flex-wrap items-center justify-between gap-2">
                      <div class="inline-flex rounded-lg bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setEditorLang('de')}
                          data-admin-lang-tab="de"
                          class={`px-2.5 py-1 rounded-md transition-colors ${
                            editorLang === 'de'
                              ? 'bg-wcsNavy-900 text-white dark:bg-white dark:text-wcsNavy-900'
                              : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                          }`}
                        >{ta('DE')}{' '}{formState.beschreibung.trim() ? '●' : '○'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorLang('en')}
                          data-admin-lang-tab="en"
                          class={`px-2.5 py-1 rounded-md transition-colors ${
                            editorLang === 'en'
                              ? 'bg-wcsNavy-900 text-white dark:bg-white dark:text-wcsNavy-900'
                              : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
                          }`}
                        >{ta('EN')}{' '}{loadingEnTranslation ? '…' : formState.enBeschreibung.trim() ? '●' : '○'}
                        </button>
                      </div>
                      <button
                        type="button"
                        data-admin-auto-translate="true"
                        disabled={translating || saving}
                        onClick={() => void handleAutoTranslate()}
                        class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
                        title={ta('Erkennt automatisch, welche Sprache fehlt (DE→EN oder EN→DE) und übersetzt per Gemini.')}
                      >
                        {translating ? ta('Übersetze…') : ta('Automatisch übersetzen')}
                      </button>
                    </div>

                    {editorLang === 'de' ? (
                      <div class="space-y-2">
                        <input
                          type="text"
                          placeholder={ta('Preis (DE)')}
                          value={formState.preis}
                          onInput={(e) =>
                            setFormState((s) => ({ ...s, preis: (e.currentTarget as HTMLInputElement).value }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={4}
                          placeholder={ta('Beschreibung (DE)')}
                          value={formState.beschreibung}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              beschreibung: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={2}
                          placeholder={ta('Highlight / Besonderheit (DE)')}
                          value={formState.highlight}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              highlight: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={2}
                          placeholder={ta('Mitgliedschaft (DE)')}
                          value={formState.mitgliedschaft}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              mitgliedschaft: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        {formState.kategorie === 'kurs' && (
                          <div class="pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70 space-y-2">
                            <div class="text-[11px] font-semibold text-wcsNavy-700 dark:text-slate-300">
                              {ta('Kurs-Details (strukturiert)')}
                            </div>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                placeholder={ta('Wochentag (z. B. mon,wed)')}
                                value={formState.courseWeekday}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseWeekday: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Level (z. B. beginner,improver)')}
                                value={formState.courseLevel}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseLevel: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Startzeit (HH:MM)')}
                                value={formState.courseStartTime}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseStartTime: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Endzeit (HH:MM)')}
                                value={formState.courseEndTime}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseEndTime: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Kursformat (z. B. laufend)')}
                                value={formState.courseFormat}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseFormat: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Einstieg (z. B. jederzeit)')}
                                value={formState.courseEntry}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseEntry: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Partner (rotation, egal, fester_partner)')}
                                value={formState.coursePartner}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    coursePartner: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Kurssprache (z. B. de,en)')}
                                value={formState.courseLanguage}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    courseLanguage: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Zuletzt geprüft (JJJJ-MM-TT)')}
                                value={formState.lastVerifiedAt}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    lastVerifiedAt: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder={ta('Prüfstatus (ok, stale, archived)')}
                                value={formState.verifyStatus}
                                onInput={(e) =>
                                  setFormState((s) => ({
                                    ...s,
                                    verifyStatus: (e.currentTarget as HTMLInputElement).value,
                                  }))
                                }
                                class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div class="space-y-2">
                        <input
                          type="text"
                          placeholder={ta('Price (EN)')}
                          value={formState.enPreis}
                          onInput={(e) =>
                            setFormState((s) => ({ ...s, enPreis: (e.currentTarget as HTMLInputElement).value }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={4}
                          placeholder={ta('Description (EN)')}
                          value={formState.enBeschreibung}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              enBeschreibung: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={2}
                          placeholder={ta('Highlight / Special note (EN)')}
                          value={formState.enHighlight}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              enHighlight: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={2}
                          placeholder={ta('Membership details (EN)')}
                          value={formState.enMitgliedschaft}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              enMitgliedschaft: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        {formState.enIsManual && (
                          <p class="text-[10px] text-wcsNavy-500 dark:text-slate-400">{ta('Manuell gepflegt – wird vom automatischen Batch-Sync nicht überschrieben.')}</p>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    class="w-full px-4 py-2.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white disabled:opacity-50"
                  >
                    {saving ? ta('Speichere…') : formState.id ? ta('Änderungen speichern') : ta('Event speichern')}
                  </button>
                </form>
              </section>
            )}
            </div>
            </div>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
