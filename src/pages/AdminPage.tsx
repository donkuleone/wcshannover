import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import { AdminAnalytics } from '../components/AdminAnalytics.tsx';
import { AdminEditActivity } from '../components/AdminEditActivity.tsx';
import { UrlRiskBanner } from '../components/UrlRiskBanner.tsx';
import type { FieldsRisk } from '../lib/urlRisk.ts';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import type { AdminOverviewPayload, SubmissionRecord } from '../lib/d1Admin.ts';
import type { WhatsappRequestRecord, WhatsappRequestStatus } from '../lib/d1Submit.ts';
import type { EventDiffEntry } from '../lib/editTokens.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { compressFlyerImage } from '../lib/flyerUpload.ts';
import type { WcsEvent } from '../lib/types.ts';
import {
  buildAntigravityExtractDeepLink,
  createEmptyEventDraft,
  type ExtractedEventDraft,
} from '../lib/urlExtract.ts';

type AdminTab = 'submissions' | 'whatsapp' | 'events' | 'limits' | 'analytics' | 'edits';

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
      throw new Error(`Zeitüberschreitung nach ${Math.round(timeoutMs / 1000)} s – bitte erneut versuchen.`);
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
    const err = new Error(data?.error || `HTTP ${res.status}${snippet}`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return (data ?? {}) as T;
}

function getInitialAdminTab(): AdminTab {
  if (typeof window === 'undefined') return 'submissions';
  const param = new URLSearchParams(window.location.search).get('tab')?.toLowerCase();
  if (
    param === 'whatsapp' ||
    param === 'events' ||
    param === 'submissions' ||
    param === 'analytics' ||
    param === 'edits'
  ) {
    return param;
  }
  return 'submissions';
}

export function AdminPage() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [activeTab, setActiveTab] = useState<AdminTab>(() => getInitialAdminTab());

  const [overview, setOverview] = useState<AdminOverviewPayload | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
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
  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [eventsTotal, setEventsTotal] = useState(0);
  const [eventsLoading, setEventsLoading] = useState(false);

  const [formState, setFormState] = useState<EventFormState>(EMPTY_FORM);
  const [editorLang, setEditorLang] = useState<'de' | 'en'>('de');
  const [translating, setTranslating] = useState(false);
  const [loadingEnTranslation, setLoadingEnTranslation] = useState(false);
  const [saving, setSaving] = useState(false);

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
        setErrorMsg(err instanceof Error ? err.message : 'Fehler beim Laden des Admin-Bereichs.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEvents = useCallback(async (query: string) => {
    setEventsLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams({ limit: '50' });
      if (query.trim()) params.set('q', query.trim());
      const data = await fetchAdminJson<{ ok: true; total: number; events: WcsEvent[] }>(
        `/api/admin/events?${params.toString()}`,
      );
      setEvents(data.events || []);
      setEventsTotal(data.total ?? 0);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Events konnten nicht geladen werden.');
    } finally {
      setEventsLoading(false);
    }
  }, []);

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
      setErrorMsg(err instanceof Error ? err.message : 'Fehler beim Laden der KI-Rate-Limits.');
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
      setFeedbackMsg(`${res.deleted} Rate-Limit-Eintrag${res.deleted === 1 ? '' : 'e'} zurückgesetzt.`);
      await loadRateLimits();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Zurücksetzen fehlgeschlagen.');
      setRateLimitsLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'events' && overview) {
      loadEvents(eventsQuery);
    } else if (activeTab === 'limits' && overview) {
      loadRateLimits();
    }
  }, [activeTab, overview, loadEvents, loadRateLimits]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleExtractUrl = async (sub: SubmissionRecord) => {
    const url = getSubmissionUrl(sub);
    if (!url) {
      setErrorMsg('Diese Meldung enthält keine gültige URL zum Auslesen.');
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
          ? 'Daten direkt aus der Bild-URL mit Gemini Vision ausgelesen – bitte kurz prüfen und freigeben.'
          : res.source === 'gemini-vision+meta'
            ? 'Daten mit Gemini Vision (Vorschaubild/Flyer) + Metadaten ausgelesen – bitte kurz prüfen und freigeben.'
            : res.source === 'gemini+meta'
              ? 'Daten mit Gemini Flash + Metadaten ausgelesen – bitte kurz prüfen und freigeben.'
              : 'Strukturierte Daten aus der URL ausgelesen – bitte prüfen und ggf. ergänzen.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `URL-Extraktion fehlgeschlagen: ${err.message}`
          : 'URL-Extraktion fehlgeschlagen – nutze ggf. den Antigravity-Button.',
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
        'Flyer per Gemini Vision ausgelesen – bitte kurz prüfen und freigeben.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Flyer-Analyse fehlgeschlagen: ${err.message}`
          : 'Flyer-Analyse fehlgeschlagen.',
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
          ? `Flyer konnte nicht geladen werden: ${err.message}`
          : 'Flyer konnte nicht geladen werden.',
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
        'Hochgeladener Flyer per Gemini Vision ausgelesen – bitte kurz prüfen und freigeben.',
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Flyer-Analyse fehlgeschlagen: ${err.message}`
          : 'Flyer-Analyse fehlgeschlagen.',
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
        `Flyer ausgelesen und ins Formular übernommen (${hasUrl ? 'Status: aktiv' : 'Status: manuell, ohne URL'}). Bitte kurz prüfen.`,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Flyer-Analyse fehlgeschlagen: ${err.message}`
          : 'Flyer-Analyse fehlgeschlagen.',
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
    action: 'revoke' | 'rotate',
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
        editUrl?: string;
        expiresAt?: string;
      }>('/api/admin/edit-tokens', {
        method: 'POST',
        body: JSON.stringify({ eventId, action, sourceBrand }),
      });
      if (action === 'rotate' && res.editUrl) {
        try {
          await navigator.clipboard.writeText(res.editUrl);
          setFeedbackMsg(`Neuer Bearbeitungs-Link erzeugt und kopiert (gültig bis ${String(res.expiresAt || '').slice(0, 10)}): ${res.editUrl}`);
        } catch {
          setFeedbackMsg(`Neuer Bearbeitungs-Link erzeugt: ${res.editUrl}`);
        }
      } else {
        setFeedbackMsg(`Bearbeitungs-Link(s) für ${eventId} wurden gesperrt.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Fehler bei der Link-Verwaltung.');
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
          `⚠ Phishing-Verdacht bei dieser Meldung:\n\n${risk.findings
            .map((f) => `• ${f.field}: ${f.url} – ${f.reasons.join('; ')}`)
            .join('\n')}\n\nTrotzdem freigeben?`,
        )
      ) {
        return;
      }
    }
    const draft = submissionDrafts[id];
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
            ...(action === 'approve' && draft ? { eventOverrides: draft } : {}),
          }),
        },
      );
      const notifyNote = res.submitterNotified
        ? res.editTokenCreated
          ? ' E-Mail inkl. Bearbeitungs-Link gesendet.'
          : ' E-Mail-Rückmeldung gesendet.'
        : '';
      const statusNote = res.publishedStatus === 'manuell' ? ', Status: manuell (ohne URL)' : '';
      setFeedbackMsg(
        action === 'approve'
          ? `Meldung freigegeben und veröffentlicht (${res.publishedEventId || id}${statusNote}).${notifyNote}`
          : `Meldung abgelehnt (${id}).${notifyNote}`,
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
          ? `Aktion fehlgeschlagen – bitte erneut versuchen: ${err.message}`
          : 'Aktion fehlgeschlagen – bitte erneut versuchen.',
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
      setFeedbackMsg(`WhatsApp-Anfrage auf „${status}“ gesetzt (${id}).`);
      await loadOverviewAndQueue();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Status-Update fehlgeschlagen – bitte erneut versuchen: ${err.message}`
          : 'Status-Update fehlgeschlagen – bitte erneut versuchen.',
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
        setFeedbackMsg('EN-Felder automatisch aus DE übersetzt – bitte kurz prüfen und speichern.');
      } else {
        setFormState((s) => ({
          ...s,
          beschreibung: tr.beschreibung || s.beschreibung,
          highlight: tr.highlight || s.highlight,
          mitgliedschaft: tr.mitgliedschaft || s.mitgliedschaft,
          preis: tr.preis || s.preis,
        }));
        setEditorLang('de');
        setFeedbackMsg('DE-Felder automatisch aus EN übersetzt – bitte kurz prüfen und speichern.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Automatische Übersetzung fehlgeschlagen: ${err.message}`
          : 'Automatische Übersetzung fehlgeschlagen.',
      );
    } finally {
      setTranslating(false);
    }
  };

  const handleSaveEvent = async (e: Event) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      const isEdit = Boolean(formState.id.trim());
      const res = await fetchAdminJson<{ ok: true; event: WcsEvent }>('/api/admin/events', {
        method: isEdit ? 'PUT' : 'POST',
        body: JSON.stringify({
          id: formState.id,
          titel: formState.titel,
          datum: formState.datum,
          endDatum: formState.endDatum,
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
          ? `Event aktualisiert: ${res.event.titel}${hasEnContent ? ' (inkl. EN)' : ''}`
          : `Neues Event angelegt: ${res.event.titel}${hasEnContent ? ' (inkl. EN)' : ''}`,
      );
      setFormState(EMPTY_FORM);
      setEditorLang('de');
      await Promise.all([loadEvents(eventsQuery), loadOverviewAndQueue()]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Speichern fehlgeschlagen – bitte erneut versuchen: ${err.message}`
          : 'Speichern fehlgeschlagen – bitte erneut versuchen.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (ev: WcsEvent) => {
    if (!window.confirm(`Event „${ev.titel}“ wirklich dauerhaft löschen?`)) return;
    setSaving(true);
    setErrorMsg(null);
    setFeedbackMsg(null);
    try {
      await fetchAdminJson<{ ok: true }>(`/api/admin/events?id=${encodeURIComponent(ev.id)}`, {
        method: 'DELETE',
      });
      setFeedbackMsg(`Event gelöscht: ${ev.titel}`);
      await Promise.all([loadEvents(eventsQuery), loadOverviewAndQueue()]);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Löschen fehlgeschlagen – bitte erneut versuchen: ${err.message}`
          : 'Löschen fehlgeschlagen – bitte erneut versuchen.',
      );
    } finally {
      setSaving(false);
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
      />

      <main class="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-6">
        <div class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div class="space-y-1.5">
            <div class="flex items-center gap-2 text-xs font-semibold">
              <a href="/" class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500">
                Startseite
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">Admin</span>
              <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-wcsNavy-200/80 dark:bg-slate-800 text-wcsNavy-700 dark:text-slate-300">
                Intern
              </span>
            </div>
            <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white">
              Admin &amp; Freigabe
            </h1>
            {overview && (
              <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                Angemeldet als <strong>{overview.adminEmail}</strong> ({overview.authMethod}) ·{' '}
                <strong>{overview.eventCount}</strong> Events ·{' '}
                <strong>{overview.pendingSubmissions}</strong> offene Meldungen ·{' '}
                <strong>{overview.openWhatsappRequests}</strong> WhatsApp-Anfragen
              </p>
            )}
          </div>
          {overview && (
            <button
              type="button"
              onClick={loadOverviewAndQueue}
              class="self-start sm:self-auto px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 transition-colors"
            >
              Aktualisieren
            </button>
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
            >
              Erneut versuchen
            </button>
          </div>
        )}

        {loading && (
          <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
            Prüfe Anmeldung &amp; lade Daten…
          </div>
        )}

        {!loading && authRequired && (
          <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-amber-500/40 p-6 sm:p-8 space-y-3">
            <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white">
              Anmeldung über Cloudflare Access erforderlich
            </h2>
            <p class="text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              Die Admin-API (<code>/api/admin/*</code>) ist standardmäßig gesperrt (fail-closed, HTTP 401).
              Bitte richte im Cloudflare-Dashboard unter <strong>Zero Trust → Access → Applications</strong> eine
              Anwendung für <code>sugarpush.dance/admin*</code> und <code>sugarpush.dance/api/admin/*</code> ein
              (Free Plan bis 50 Nutzer, Login per E-Mail-Einmalcode oder Google-Account).
            </p>
            <button
              type="button"
              onClick={loadOverviewAndQueue}
              class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white"
            >
              Erneut prüfen
            </button>
          </section>
        )}

        {!loading && overview && (
          <>
            <div class="flex gap-2 border-b border-wcsNavy-200 dark:border-slate-700 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('submissions')}
                class={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === 'submissions'
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                Freigabe-Warteschlange ({overview.pendingSubmissions})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('whatsapp')}
                class={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === 'whatsapp'
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                WhatsApp-Anfragen ({overview.openWhatsappRequests})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('events')}
                class={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === 'events'
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                Events verwalten ({overview.eventCount})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('limits')}
                class={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === 'limits'
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                KI-Rate-Limits
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                class={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === 'analytics'
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                Analytics
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('edits')}
                class={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  activeTab === 'edits'
                    ? 'bg-wcsPink-500 text-white'
                    : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-300 border border-wcsNavy-200 dark:border-slate-700'
                }`}
              >
                Live-Änderungen &amp; Vertrauen
              </button>
            </div>

            {activeTab === 'analytics' && <AdminAnalytics fetchJson={fetchAdminJson} />}
            {activeTab === 'edits' && (
              <AdminEditActivity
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
                    <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                      Öffentliche Flyer- &amp; URL-Analyse (Rate-Limits)
                    </h2>
                    {rateLimits ? (
                      <p>
                        Heute (UTC): <strong>{rateLimits.today}</strong> · Limit pro IP/Tag:{' '}
                        <strong>{rateLimits.ipLimit}</strong> · Globales Tageslimit:{' '}
                        <strong>{rateLimits.globalLimit}</strong> · Einträge:{' '}
                        <strong>{rateLimits.entries.length}</strong>
                      </p>
                    ) : (
                      <p>Lade aktuelle Rate-Limit-Einträge…</p>
                    )}
                  </div>
                  <div class="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={rateLimitsLoading}
                      onClick={() => void loadRateLimits()}
                      class="px-3 py-2 rounded-xl text-xs font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-400 cursor-pointer disabled:opacity-50"
                    >
                      Aktualisieren
                    </button>
                    <button
                      type="button"
                      disabled={rateLimitsLoading || !rateLimits?.entries.length}
                      onClick={() => {
                        if (window.confirm('Wirklich alle KI-Rate-Limits in D1 zurücksetzen?')) {
                          void resetRateLimits();
                        }
                      }}
                      class="px-3 py-2 rounded-xl text-xs font-bold bg-rose-500/15 hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-500/30 cursor-pointer disabled:opacity-50"
                    >
                      Alle Limits zurücksetzen
                    </button>
                  </div>
                </div>

                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 overflow-x-auto">
                  {rateLimits && rateLimits.entries.length > 0 ? (
                    <table class="w-full text-left text-xs">
                      <thead class="border-b border-wcsNavy-200 dark:border-slate-700 text-[11px] uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                        <tr>
                          <th class="px-4 py-3">Bucket-Key (gehashte IP / global)</th>
                          <th class="px-4 py-3">Tag (UTC)</th>
                          <th class="px-4 py-3">Zähler</th>
                          <th class="px-4 py-3">Zuletzt aktualisiert</th>
                          <th class="px-4 py-3 text-right">Aktion</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/70">
                        {rateLimits.entries.map((entry) => (
                          <tr key={`${entry.bucketKey}|${entry.day}`}>
                            <td class="px-4 py-2.5 font-mono text-[11px]">
                              {entry.bucketKey === '__global__' ? (
                                <span class="font-bold text-wcsPink-600 dark:text-wcsPink-400">
                                  __global__
                                </span>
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
                              >
                                Zurücksetzen
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <div class="p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
                      {rateLimitsLoading
                        ? 'Lade Einträge…'
                        : 'Aktuell keine gespeicherten Rate-Limit-Einträge vorhanden.'}
                    </div>
                  )}
                </div>
              </section>
            )}

            {activeTab === 'whatsapp' && (
              <section class="space-y-3">
                {whatsappRequests.length === 0 ? (
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
                    Aktuell keine WhatsApp-Beitrittsanfragen.
                  </div>
                ) : (
                  whatsappRequests.map((req) => (
                    <article
                      key={req.id}
                      class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-5 flex flex-wrap items-start justify-between gap-4"
                    >
                      <div class="space-y-1">
                        <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">{req.name}</h3>
                        <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                          {req.phone} · {req.clubLevel || 'ohne Verein/Level'} · Status: <strong>{req.status}</strong>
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
                            {status}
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
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
                    Aktuell keine offenen Event-Meldungen.
                  </div>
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
                                  Änderung
                                </span>
                              )}
                              {isEdit && editQuickAction !== 'none' && (
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300">
                                  {editQuickAction === 'sold_out'
                                    ? 'Ausverkauft'
                                    : editQuickAction === 'waitlist'
                                      ? 'Warteliste'
                                      : editQuickAction === 'cancelled'
                                        ? 'Event abgesagt'
                                        : editQuickAction === 'postponed'
                                          ? 'Termin verschoben'
                                          : editQuickAction === 'delete_request'
                                            ? 'Entfernen beantragt'
                                            : editQuickAction}
                                </span>
                              )}
                              {modeBadge && (
                                <span
                                  class={`px-2 py-0.5 rounded-full text-[11px] font-bold ${modeBadge.className}`}
                                >
                                  {modeBadge.label}
                                </span>
                              )}
                              {sub.hasFlyer && (
                                <span class="px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-500/15 text-violet-700 dark:text-violet-300">
                                  Flyer
                                </span>
                              )}
                            </div>
                            {sub.payload?.urlRisk ? (
                              <UrlRiskBanner risk={sub.payload.urlRisk as FieldsRisk} />
                            ) : null}
                            {isEdit && (
                              <div class="mt-2 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/60 dark:bg-indigo-950/30 p-3 text-xs space-y-1.5">
                                <div class="flex flex-wrap items-center justify-between gap-2">
                                  <span class="font-bold text-indigo-800 dark:text-indigo-200">
                                    Event-ID: {editEventId || '—'}
                                    {editorName ? ` · von ${editorName}` : ''}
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
                                      >
                                        Link sperren
                                      </button>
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
                                      >
                                        Link neu erzeugen
                                      </button>
                                    </div>
                                  )}
                                </div>
                                {editorNote && (
                                  <p class="text-wcsNavy-700 dark:text-slate-300">Notiz: {editorNote}</p>
                                )}
                                {editDiff.length > 0 && (
                                  <div class="space-y-0.5 pt-1 border-t border-indigo-200/70 dark:border-indigo-900/50">
                                    {editDiff.map((d) => (
                                      <div key={d.field} class="text-wcsNavy-700 dark:text-slate-300">
                                        <span class="font-semibold">{d.label}:</span>{' '}
                                        <span class="line-through opacity-70">{d.before || '—'}</span> →{' '}
                                        <span class="font-semibold text-emerald-700 dark:text-emerald-300">
                                          {d.after || '—'}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                            <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                              {sub.datum || 'ohne Datum'} {sub.endDatum ? `– ${sub.endDatum}` : ''} ·{' '}
                              {sub.ort || 'ohne Ort'} · {sub.veranstalter || 'unbekannt'}
                            </p>
                            {typeof sub.payload?.submitterEmail === 'string' &&
                              sub.payload.submitterEmail.trim() && (
                                <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                                  Rückmelde-E-Mail:{' '}
                                  <span class="font-semibold">{sub.payload.submitterEmail}</span>
                                  {sub.payload?.sourceBrand === 'sugarpush'
                                    ? ' · sugarpush.dance'
                                    : ' · wcs-hannover.de'}
                                </p>
                              )}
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
                                  alt={`Flyer ${sub.id}`}
                                  class="max-h-56 w-auto rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white"
                                />
                                <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400 tabular-nums">
                                  {Math.round(storedFlyers[sub.id].sizeBytes / 1024)} KB · wird nach Freigabe/Ablehnung gelöscht
                                </span>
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
                                {isExtracting ? 'Lese URL aus…' : 'Daten aus URL auslesen'}
                              </button>
                              <a
                                href={buildAntigravityExtractDeepLink({
                                  submissionId: sub.id,
                                  url: subUrl,
                                  note: String(sub.payload?.beschreibung || ''),
                                })}
                                class="px-3.5 py-2 rounded-xl text-xs font-bold bg-wcsNavy-200/70 hover:bg-wcsNavy-200 dark:bg-wcsNavy-900 dark:hover:bg-slate-700 text-wcsNavy-900 dark:text-white border border-wcsNavy-300 dark:border-slate-600"
                              >
                                In Antigravity extrahieren ↗
                              </a>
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
                                {isExtracting ? 'Analysiere Flyer…' : 'Flyer auslesen (1 Klick)'}
                              </button>
                              {!storedFlyers[sub.id] && (
                                <button
                                  type="button"
                                  disabled={loadingFlyerId === sub.id}
                                  onClick={() => void handleLoadStoredFlyer(sub.id)}
                                  class="px-3 py-2 rounded-xl text-xs font-semibold bg-wcsNavy-200/70 hover:bg-wcsNavy-200 dark:bg-wcsNavy-900 dark:hover:bg-slate-700 text-wcsNavy-900 dark:text-white border border-wcsNavy-300 dark:border-slate-600 disabled:opacity-50"
                                >
                                  {loadingFlyerId === sub.id ? 'Lade…' : 'Vorschau laden'}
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
                              ? 'Analysiere…'
                              : sub.hasFlyer
                                ? 'Anderen Flyer hochladen'
                                : 'Flyer auslesen'}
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
                            >
                              Manuell ausfüllen
                            </button>
                          )}
                        </div>

                        {draft && (
                          <div class="rounded-xl bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 p-4 space-y-3">
                            <div class="flex flex-wrap items-center justify-between gap-2">
                              <p class="text-xs font-bold text-wcsNavy-800 dark:text-slate-200">
                                Prüf-Entwurf vor Freigabe
                              </p>
                              {meta && (
                                <span class="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                                  Quelle: {meta.source}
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
                                placeholder="Titel *"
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
                                <option value="party">Party / Social</option>
                                <option value="kurs">Kurs</option>
                                <option value="workshop">Workshop</option>
                                <option value="festival">Festival / Weekender</option>
                                <option value="sonstiges">Sonstiges</option>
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
                                placeholder="Uhrzeit"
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
                                placeholder="Stadt / Region"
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
                                placeholder="Ort / Location"
                                value={draft.ort}
                                onInput={(e) =>
                                  updateDraftField(sub.id, 'ort', (e.currentTarget as HTMLInputElement).value)
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder="Veranstalter"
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
                                placeholder="Preis"
                                value={draft.preis}
                                onInput={(e) =>
                                  updateDraftField(sub.id, 'preis', (e.currentTarget as HTMLInputElement).value)
                                }
                                class="px-3 py-1.5 rounded-lg text-xs bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                              />
                              <input
                                type="text"
                                placeholder="Trainer*innen / DJs"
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
                                placeholder="Website-URL"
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
                                placeholder="Anmelde-URL"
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
                              placeholder="Beschreibung"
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
                              ? 'Optionale Prüfnotiz (wird in der Rückmelde-E-Mail mitgesendet)…'
                              : 'Optionale Prüfnotiz…'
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
                                ? 'Bitte zuerst URL auslesen oder manuell ausfüllen, damit kein leeres Event veröffentlicht wird.'
                                : undefined
                            }
                            onClick={() => handleSubmissionAction(sub.id, 'approve')}
                            class="px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-40"
                          >
                            Freigeben &amp; veröffentlichen
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleSubmissionAction(sub.id, 'reject')}
                            class="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600/10 hover:bg-rose-600/20 text-rose-700 dark:text-rose-300 border border-rose-500/30 disabled:opacity-50"
                          >
                            Ablehnen
                          </button>
                          {!canApprove && (
                            <span class="text-[11px] text-amber-700 dark:text-amber-300">
                              Erst URL auslesen oder manuell ausfüllen, bevor dieser Link-Tipp live geht.
                            </span>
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
                      placeholder="Events durchsuchen (Titel, Ort, Veranstalter)…"
                      value={eventsQuery}
                      onInput={(e) => setEventsQuery((e.currentTarget as HTMLInputElement).value)}
                      class="flex-1 px-3.5 py-2 rounded-xl text-sm bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700"
                    />
                    <button
                      type="submit"
                      class="px-4 py-2 rounded-xl text-xs font-bold bg-wcsNavy-800 dark:bg-slate-700 text-white"
                    >
                      Suchen
                    </button>
                  </form>

                  <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                    {eventsLoading ? 'Lade…' : `${events.length} von ${eventsTotal} Treffern angezeigt`}
                  </p>

                  <div class="space-y-2.5">
                    {events.map((ev) => (
                      <div
                        key={ev.id}
                        class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div class="min-w-0 flex-1">
                          <p class="text-sm font-bold text-wcsNavy-900 dark:text-white truncate">{ev.titel}</p>
                          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
                            {ev.datum || 'laufend'} · {ev.kategorie} · {ev.countryCode || '—'} · {ev.ort || 'ohne Ort'}
                          </p>
                        </div>
                        <div class="flex gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleEditEvent(ev)}
                            class="px-3 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500"
                          >
                            Bearbeiten
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => handleDeleteEvent(ev)}
                            class="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-50"
                          >
                            Löschen
                          </button>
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
                      {formState.id ? 'Event bearbeiten' : 'Neues Event anlegen'}
                    </h2>
                    <div class="flex items-center gap-2">
                      <label
                        class={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer bg-violet-600 hover:bg-violet-700 text-white ${
                          extractingFlyerForm || saving ? 'opacity-50 pointer-events-none' : ''
                        }`}
                      >
                        {extractingFlyerForm ? 'Analysiere…' : 'Flyer auslesen'}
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
                        >
                          Abbrechen
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    required
                    type="text"
                    placeholder="Titel *"
                    value={formState.titel}
                    onInput={(e) => setFormState((s) => ({ ...s, titel: (e.currentTarget as HTMLInputElement).value }))}
                    class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                  />
                  <div class="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Datum (YYYY-MM-DD)"
                      value={formState.datum}
                      onInput={(e) => setFormState((s) => ({ ...s, datum: (e.currentTarget as HTMLInputElement).value }))}
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    />
                    <input
                      type="text"
                      placeholder="Enddatum"
                      value={formState.endDatum}
                      onInput={(e) =>
                        setFormState((s) => ({ ...s, endDatum: (e.currentTarget as HTMLInputElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    />
                  </div>
                  <div class="grid grid-cols-2 gap-2">
                    <select
                      value={formState.kategorie}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, kategorie: (e.currentTarget as HTMLSelectElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    >
                      <option value="party">party</option>
                      <option value="kurs">kurs</option>
                      <option value="workshop">workshop</option>
                      <option value="festival">festival</option>
                      <option value="sonstiges">sonstiges</option>
                    </select>
                    <select
                      value={formState.status}
                      onChange={(e) =>
                        setFormState((s) => ({ ...s, status: (e.currentTarget as HTMLSelectElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    >
                      <option value="aktiv">aktiv</option>
                      <option value="manuell">manuell</option>
                      <option value="prüfen">prüfen</option>
                      <option value="archiv">archiv</option>
                      <option value="noinfo">noinfo</option>
                    </select>
                  </div>
                  <input
                    type="text"
                    placeholder="Ort"
                    value={formState.ort}
                    onInput={(e) => setFormState((s) => ({ ...s, ort: (e.currentTarget as HTMLInputElement).value }))}
                    class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                  />
                  <input
                    type="text"
                    placeholder="Veranstalter"
                    value={formState.veranstalter}
                    onInput={(e) =>
                      setFormState((s) => ({ ...s, veranstalter: (e.currentTarget as HTMLInputElement).value }))
                    }
                    class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                  />
                  <div class="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder="Land (DE)"
                      value={formState.countryCode}
                      onInput={(e) =>
                        setFormState((s) => ({ ...s, countryCode: (e.currentTarget as HTMLInputElement).value }))
                      }
                      class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                    />
                    <input
                      type="url"
                      placeholder="Website URL"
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
                        >
                          DE {formState.beschreibung.trim() ? '●' : '○'}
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
                        >
                          EN {loadingEnTranslation ? '…' : formState.enBeschreibung.trim() ? '●' : '○'}
                        </button>
                      </div>
                      <button
                        type="button"
                        data-admin-auto-translate="true"
                        disabled={translating || saving}
                        onClick={() => void handleAutoTranslate()}
                        class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-teal-600 hover:bg-teal-700 text-white disabled:opacity-50"
                        title="Erkennt automatisch, welche Sprache fehlt (DE→EN oder EN→DE) und übersetzt per Gemini."
                      >
                        {translating ? 'Übersetze…' : 'Automatisch übersetzen'}
                      </button>
                    </div>

                    {editorLang === 'de' ? (
                      <div class="space-y-2">
                        <input
                          type="text"
                          placeholder="Preis (DE)"
                          value={formState.preis}
                          onInput={(e) =>
                            setFormState((s) => ({ ...s, preis: (e.currentTarget as HTMLInputElement).value }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={4}
                          placeholder="Beschreibung (DE)"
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
                          placeholder="Highlight / Besonderheit (DE)"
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
                          placeholder="Mitgliedschaft (DE)"
                          value={formState.mitgliedschaft}
                          onInput={(e) =>
                            setFormState((s) => ({
                              ...s,
                              mitgliedschaft: (e.currentTarget as HTMLTextAreaElement).value,
                            }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                      </div>
                    ) : (
                      <div class="space-y-2">
                        <input
                          type="text"
                          placeholder="Price (EN)"
                          value={formState.enPreis}
                          onInput={(e) =>
                            setFormState((s) => ({ ...s, enPreis: (e.currentTarget as HTMLInputElement).value }))
                          }
                          class="w-full px-3 py-2 rounded-xl text-xs bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
                        />
                        <textarea
                          rows={4}
                          placeholder="Description (EN)"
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
                          placeholder="Highlight / Special note (EN)"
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
                          placeholder="Membership details (EN)"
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
                          <p class="text-[10px] text-wcsNavy-500 dark:text-slate-400">
                            Manuell gepflegt – wird vom automatischen Batch-Sync nicht überschrieben.
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={saving}
                    class="w-full px-4 py-2.5 rounded-xl text-xs font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white disabled:opacity-50"
                  >
                    {saving ? 'Speichere…' : formState.id ? 'Änderungen speichern' : 'Event speichern'}
                  </button>
                </form>
              </section>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
