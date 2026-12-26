import { useEffect, useMemo, useState } from 'preact/hooks';
import { ACTIVE_BRAND } from '../brands/index.ts';
import {
  EDITABLE_EVENT_FIELDS,
  buildEventEditDiff,
  extractEditableEventFields,
  type EditQuickAction,
  type EditableEventField,
  type EditableEventSnapshot,
} from '../lib/editTokens.ts';
import { postToWebApp } from '../lib/forms.ts';
import type { Locale } from '../lib/i18n.ts';
import type { WcsEvent } from '../lib/types.ts';

interface ChangeReportPanelProps {
  locale: Locale;
  initialEventId?: string;
  initialUrl?: string;
  onSuccess?: () => void;
}

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl text-sm border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-950 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/40 focus:border-wcsPink-500';

const LABEL_CLASS = 'block text-xs font-semibold mb-1 text-wcsNavy-800 dark:text-slate-200';

function eventToSnapshot(ev: WcsEvent): EditableEventSnapshot {
  return extractEditableEventFields(ev as unknown as Record<string, unknown>);
}

function getQuickActions(isEn: boolean): Array<{ id: EditQuickAction; label: string }> {
  return isEn
    ? [
        { id: 'none', label: 'Update details' },
        { id: 'sold_out', label: 'Sold out' },
        { id: 'waitlist', label: 'Waitlist' },
        { id: 'cancelled', label: 'Cancelled' },
        { id: 'postponed', label: 'Postponed' },
        { id: 'delete_request', label: 'Remove event' },
      ]
    : [
        { id: 'none', label: 'Details aktualisieren' },
        { id: 'sold_out', label: 'Ausverkauft' },
        { id: 'waitlist', label: 'Warteliste' },
        { id: 'cancelled', label: 'Abgesagt' },
        { id: 'postponed', label: 'Verschoben' },
        { id: 'delete_request', label: 'Entfernen' },
      ];
}

const FIELD_LABELS: Record<EditableEventField, { de: string; en: string }> = {
  titel: { de: 'Titel', en: 'Title' },
  datum: { de: 'Datum', en: 'Date' },
  endDatum: { de: 'Enddatum', en: 'End date' },
  uhrzeit: { de: 'Uhrzeit', en: 'Time' },
  wiederholung: { de: 'Wiederholung', en: 'Recurrence' },
  kategorie: { de: 'Kategorie', en: 'Category' },
  ort: { de: 'Ort', en: 'Location' },
  veranstalter: { de: 'Veranstalter', en: 'Organizer' },
  preis: { de: 'Preis', en: 'Price' },
  ticket_status: { de: 'Ticket-Status', en: 'Ticket status' },
  anmeldung_modus: { de: 'Anmeldemodus', en: 'Registration mode' },
  inkl_party: { de: 'Inkl. Party', en: 'Party included' },
  trainer: { de: 'Trainer:innen', en: 'Instructors' },
  website: { de: 'Website', en: 'Website' },
  anmeldung: { de: 'Anmelde-Link', en: 'Registration link' },
  hotel_url: { de: 'Event-Hotel', en: 'Event hotel' },
  video_url: { de: 'Video-Link', en: 'Video link' },
  location_details: { de: 'Location-Details', en: 'Venue details' },
  beschreibung: { de: 'Beschreibung', en: 'Description' },
};

function normalizeSearch(value: string): string {
  return value.toLowerCase().replace(/\s+/g, ' ').trim();
}

export function ChangeReportPanel({
  locale,
  initialEventId = '',
  initialUrl = '',
  onSuccess,
}: ChangeReportPanelProps) {
  const isEn = locale === 'en';
  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<WcsEvent | null>(null);
  const [before, setBefore] = useState<EditableEventSnapshot | null>(null);
  const [fields, setFields] = useState<Record<EditableEventField, string> | null>(null);
  const [quickAction, setQuickAction] = useState<EditQuickAction>('none');
  const [showMoreFields, setShowMoreFields] = useState(false);
  const [editorNote, setEditorNote] = useState('');
  const [editorName, setEditorName] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [done, setDone] = useState(false);

  const selectEvent = (ev: WcsEvent) => {
    const snap = eventToSnapshot(ev);
    setSelectedEvent(ev);
    setBefore(snap);
    setFields({ ...snap });
    setQuickAction('none');
    setErrorMsg('');
    setDone(false);
  };

  useEffect(() => {
    let active = true;
    setLoadingEvents(true);
    setLoadError('');
    Promise.all([
      fetch('/data/events.json').then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      }),
      fetch('/data/courses.json')
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([data, coursesData]) => {
        if (!active) return;
        const extractList = (d: unknown): WcsEvent[] =>
          Array.isArray(d)
            ? (d as WcsEvent[])
            : Array.isArray((d as { events?: unknown[] })?.events)
              ? ((d as { events: WcsEvent[] }).events)
              : [];
        const list = [...extractList(data), ...extractList(coursesData)];
        const activeEvents = list.filter(
          (ev) => ev && ev.id && (ev.status === 'aktiv' || ev.status === 'manuell'),
        );
        setEvents(activeEvents);

        if (initialEventId) {
          const byId = activeEvents.find((ev) => ev.id === initialEventId);
          if (byId) {
            selectEvent(byId);
          }
        } else if (initialUrl) {
          const urlLower = initialUrl.toLowerCase();
          const byUrl = activeEvents.find(
            (ev) =>
              (ev.website && ev.website.toLowerCase() === urlLower) ||
              (ev.quelle && ev.quelle.toLowerCase() === urlLower),
          );
          if (byUrl) {
            selectEvent(byUrl);
          }
        }
      })
      .catch(() => {
        if (!active) return;
        setLoadError(
          isEn
            ? 'Could not load the event list right now. Please try again.'
            : 'Die Event-Liste konnte gerade nicht geladen werden. Bitte versuche es erneut.',
        );
      })
      .finally(() => {
        if (active) setLoadingEvents(false);
      });

    return () => {
      active = false;
    };
  }, [initialEventId, initialUrl, isEn]);

  const searchResults = useMemo(() => {
    const q = normalizeSearch(searchQuery);
    const base = events
      .slice()
      .sort((a, b) => String(a.datum || '9999-99-99').localeCompare(String(b.datum || '9999-99-99')));
    if (!q) return base.slice(0, 8);
    const terms = q.split(' ').filter(Boolean);
    return base
      .filter((ev) => {
        const haystack = normalizeSearch(
          `${ev.titel || ''} ${ev.ort || ''} ${ev.veranstalter || ''} ${ev.datum || ''} ${ev.regionLabel || ''}`,
        );
        return terms.every((term) => haystack.includes(term));
      })
      .slice(0, 12);
  }, [events, searchQuery]);

  const diffPreview = useMemo(() => {
    if (!before || !fields) return [];
    const effectiveAfter = { ...fields };
    if (quickAction === 'sold_out' && !effectiveAfter.ticket_status) {
      effectiveAfter.ticket_status = 'Ausverkauft';
    } else if (quickAction === 'waitlist' && !effectiveAfter.ticket_status) {
      effectiveAfter.ticket_status = 'Warteliste';
    } else if (quickAction === 'cancelled') {
      effectiveAfter.ticket_status = 'Abgesagt';
    } else if (quickAction === 'postponed' && !effectiveAfter.ticket_status) {
      effectiveAfter.ticket_status = 'Verschoben';
    }
    return buildEventEditDiff(before, effectiveAfter);
  }, [before, fields, quickAction]);

  const setField = (key: EditableEventField, value: string) => {
    setFields((prev) => (prev ? { ...prev, [key]: value } : prev));
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!selectedEvent || !fields || !before) return;
    if (diffPreview.length === 0 && quickAction === 'none' && !editorNote.trim()) {
      setErrorMsg(
        isEn
          ? 'Please change at least one field or add a short note explaining what changed.'
          : 'Bitte ändere mindestens ein Feld oder gib einen kurzen Hinweis an, was sich geändert hat.',
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg('');
    try {
      const changedPayload: Partial<Record<EditableEventField, string>> = {};
      for (const field of EDITABLE_EVENT_FIELDS) {
        if ((fields[field] || '').trim() !== (before[field] || '').trim()) {
          changedPayload[field] = fields[field];
        }
      }

      await postToWebApp({
        action: 'event_change',
        eventId: selectedEvent.id,
        quickAction,
        fields: changedPayload,
        editorNote: editorNote.trim(),
        editorName: editorName.trim(),
        submitterEmail: submitterEmail.trim(),
        sourceBrand: ACTIVE_BRAND.id,
        locale,
      });

      setDone(true);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not send your change report.'
            : 'Änderungsvorschlag konnte nicht gesendet werden.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (done && selectedEvent) {
    return (
      <div
        data-change-report-success="true"
        class="p-5 rounded-2xl border border-emerald-400/40 bg-emerald-500/10 text-emerald-950 dark:text-emerald-100 space-y-2"
      >
        <p class="text-base font-extrabold">
          {isEn ? 'Thank you! Change report received.' : 'Danke! Dein Änderungsvorschlag ist eingegangen.'}
        </p>
        <p class="text-xs leading-relaxed">
          {isEn
            ? `We will review your update for “${selectedEvent.titel}” shortly and apply it.`
            : `Wir prüfen deine Meldung für „${selectedEvent.titel}“ zeitnah und übernehmen die Änderungen.`}
        </p>
        <button
          type="button"
          onClick={() => {
            setSelectedEvent(null);
            setBefore(null);
            setFields(null);
            setSearchQuery('');
            setEditorNote('');
            setDone(false);
          }}
          class="mt-2 px-3 py-1.5 rounded-xl text-xs font-bold border border-emerald-500/40 bg-white/70 dark:bg-wcsNavy-900 hover:bg-white transition-colors cursor-pointer"
        >
          {isEn ? 'Report another change' : 'Weitere Änderung melden'}
        </button>
      </div>
    );
  }

  if (loadingEvents) {
    return (
      <p class="text-xs text-wcsNavy-600 dark:text-slate-400 py-6 text-center">
        {isEn ? 'Loading events…' : 'Lade Veranstaltungen…'}
      </p>
    );
  }

  if (loadError) {
    return (
      <div class="p-4 rounded-xl border border-rose-400/40 bg-rose-500/10 text-xs text-rose-800 dark:text-rose-200">
        {loadError}
      </div>
    );
  }

  if (!selectedEvent || !fields || !before) {
    return (
      <div class="space-y-3" data-change-report-search="true">
        <div>
          <label for="change-event-search" class={LABEL_CLASS}>
            {isEn
              ? 'Which event would you like to update?'
              : 'Welche Veranstaltung möchtest du aktualisieren?'}
          </label>
          <input
            id="change-event-search"
            type="search"
            value={searchQuery}
            onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
            placeholder={
              isEn
                ? 'Search by title, city, organizer or date…'
                : 'Nach Titel, Stadt, Veranstalter oder Datum suchen…'
            }
            class={INPUT_CLASS}
            autoFocus
          />
        </div>

        <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
          {searchResults.length === 0 ? (
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400 py-3 text-center">
              {isEn
                ? 'No matching events found. Try another keyword.'
                : 'Keine passenden Veranstaltungen gefunden. Probiere einen anderen Begriff.'}
            </p>
          ) : (
            searchResults.map((ev) => (
              <button
                key={ev.id}
                type="button"
                data-change-event-option={ev.id}
                onClick={() => selectEvent(ev)}
                class="w-full text-left p-3 rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white/70 dark:bg-wcsNavy-900/70 hover:border-wcsPink-400 dark:hover:border-wcsPink-500/60 transition-colors cursor-pointer"
              >
                <div class="text-sm font-bold text-wcsNavy-900 dark:text-white leading-snug">
                  {ev.titel}
                </div>
                <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400 mt-0.5">
                  {ev.datum || ev.wiederholung || (isEn ? 'no date' : 'ohne Datum')}
                  {ev.endDatum ? ` – ${ev.endDatum}` : ''} · {ev.ort || '—'}
                  {ev.veranstalter ? ` · ${ev.veranstalter}` : ''}
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  const labelFor = (field: EditableEventField) => FIELD_LABELS[field][isEn ? 'en' : 'de'];

  return (
    <form onSubmit={handleSubmit} class="space-y-4" data-change-report-form="true">
      <div class="flex flex-wrap items-start justify-between gap-2 p-3 rounded-xl bg-sky-500/10 border border-sky-400/35">
        <div class="min-w-0">
          <div class="text-[11px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
            {isEn ? 'Propose an update' : 'Änderung vorschlagen'}
          </div>
          <div class="text-sm font-extrabold text-wcsNavy-900 dark:text-white truncate">
            {selectedEvent.titel}
          </div>
          <div class="text-[11px] text-wcsNavy-600 dark:text-slate-400">
            {selectedEvent.datum || selectedEvent.wiederholung || '—'} · {selectedEvent.ort || '—'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            setSelectedEvent(null);
            setBefore(null);
            setFields(null);
          }}
          class="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-wcsNavy-300 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200 hover:bg-white/70 dark:hover:bg-wcsNavy-800 cursor-pointer"
        >
          {isEn ? 'Change event' : 'Anderes Event'}
        </button>
      </div>

      <div>
        <div class={LABEL_CLASS}>
          {isEn ? 'What happened?' : 'Was hat sich geändert?'}
        </div>
        <div class="flex flex-wrap gap-1.5">
          {getQuickActions(isEn).map((qa) => {
            const active = quickAction === qa.id;
            return (
              <button
                key={qa.id}
                type="button"
                onClick={() => setQuickAction(qa.id)}
                class={`px-2.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                  active
                    ? qa.id === 'cancelled' || qa.id === 'delete_request'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-wcsPink-600 text-white border-wcsPink-600'
                    : 'bg-white dark:bg-wcsNavy-950 text-wcsNavy-700 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-400'
                }`}
              >
                {qa.label}
              </button>
            );
          })}
        </div>
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label for="chg-datum" class={LABEL_CLASS}>{labelFor('datum')}</label>
          <input
            id="chg-datum"
            type="date"
            value={fields.datum}
            onInput={(e) => setField('datum', (e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
        <div>
          <label for="chg-endDatum" class={LABEL_CLASS}>{labelFor('endDatum')}</label>
          <input
            id="chg-endDatum"
            type="date"
            value={fields.endDatum}
            onInput={(e) => setField('endDatum', (e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
        <div>
          <label for="chg-uhrzeit" class={LABEL_CLASS}>{labelFor('uhrzeit')}</label>
          <input
            id="chg-uhrzeit"
            type="text"
            value={fields.uhrzeit}
            onInput={(e) => setField('uhrzeit', (e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
        <div>
          <label for="chg-preis" class={LABEL_CLASS}>{labelFor('preis')}</label>
          <input
            id="chg-preis"
            type="text"
            value={fields.preis}
            onInput={(e) => setField('preis', (e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
        <div>
          <label for="chg-ort" class={LABEL_CLASS}>{labelFor('ort')}</label>
          <input
            id="chg-ort"
            type="text"
            value={fields.ort}
            onInput={(e) => setField('ort', (e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
        <div>
          <label for="chg-ticket-status" class={LABEL_CLASS}>{labelFor('ticket_status')}</label>
          <input
            id="chg-ticket-status"
            type="text"
            value={fields.ticket_status}
            onInput={(e) => setField('ticket_status', (e.target as HTMLInputElement).value)}
            placeholder={isEn ? 'e.g. Sold out, Waitlist' : 'z. B. Ausverkauft, Warteliste'}
            class={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label for="chg-beschreibung" class={LABEL_CLASS}>{labelFor('beschreibung')}</label>
        <textarea
          id="chg-beschreibung"
          rows={4}
          value={fields.beschreibung}
          onInput={(e) => setField('beschreibung', (e.target as HTMLTextAreaElement).value)}
          class={INPUT_CLASS}
        />
      </div>

      <div>
        <button
          type="button"
          onClick={() => setShowMoreFields((prev) => !prev)}
          class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
        >
          {showMoreFields
            ? isEn
              ? 'Hide additional fields'
              : 'Weitere Felder ausblenden'
            : isEn
              ? '+ Edit more fields (title, links, venue, instructors…)'
              : '+ Weitere Felder bearbeiten (Titel, Links, Location, Trainer:innen…)'}
        </button>

        {showMoreFields && (
          <div class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
            <div>
              <label for="chg-titel" class={LABEL_CLASS}>{labelFor('titel')}</label>
              <input
                id="chg-titel"
                type="text"
                value={fields.titel}
                onInput={(e) => setField('titel', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-veranstalter" class={LABEL_CLASS}>{labelFor('veranstalter')}</label>
              <input
                id="chg-veranstalter"
                type="text"
                value={fields.veranstalter}
                onInput={(e) => setField('veranstalter', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-kategorie" class={LABEL_CLASS}>{labelFor('kategorie')}</label>
              <select
                id="chg-kategorie"
                value={fields.kategorie}
                onChange={(e) => setField('kategorie', (e.target as HTMLSelectElement).value)}
                class={INPUT_CLASS}
              >
                <option value="party">{isEn ? 'Social / Party' : 'Social / Party'}</option>
                <option value="kurs">{isEn ? 'Weekly class' : 'Kurs'}</option>
                <option value="workshop">{isEn ? 'Workshop' : 'Workshop'}</option>
                <option value="festival">{isEn ? 'Festival / Event' : 'Festival / Event'}</option>
                <option value="sonstiges">{isEn ? 'Other' : 'Sonstiges'}</option>
              </select>
            </div>
            <div>
              <label for="chg-wiederholung" class={LABEL_CLASS}>{labelFor('wiederholung')}</label>
              <input
                id="chg-wiederholung"
                type="text"
                value={fields.wiederholung}
                onInput={(e) => setField('wiederholung', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-trainer" class={LABEL_CLASS}>{labelFor('trainer')}</label>
              <input
                id="chg-trainer"
                type="text"
                value={fields.trainer}
                onInput={(e) => setField('trainer', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-location-details" class={LABEL_CLASS}>{labelFor('location_details')}</label>
              <input
                id="chg-location-details"
                type="text"
                value={fields.location_details}
                onInput={(e) => setField('location_details', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-website" class={LABEL_CLASS}>{labelFor('website')}</label>
              <input
                id="chg-website"
                type="url"
                value={fields.website}
                onInput={(e) => setField('website', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-anmeldung" class={LABEL_CLASS}>{labelFor('anmeldung')}</label>
              <input
                id="chg-anmeldung"
                type="url"
                value={fields.anmeldung}
                onInput={(e) => setField('anmeldung', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-hotel" class={LABEL_CLASS}>{labelFor('hotel_url')}</label>
              <input
                id="chg-hotel"
                type="url"
                value={fields.hotel_url}
                onInput={(e) => setField('hotel_url', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
            <div>
              <label for="chg-video" class={LABEL_CLASS}>{labelFor('video_url')}</label>
              <input
                id="chg-video"
                type="url"
                value={fields.video_url}
                onInput={(e) => setField('video_url', (e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </div>

      <div>
        <label for="chg-note" class={LABEL_CLASS}>
          {isEn ? 'Short note / source (optional)' : 'Kurzer Hinweis / Quelle (optional)'}
        </label>
        <textarea
          id="chg-note"
          rows={2}
          value={editorNote}
          onInput={(e) => setEditorNote((e.target as HTMLTextAreaElement).value)}
          placeholder={
            isEn
              ? 'e.g. Announced on Instagram / rescheduled to 8 pm…'
              : 'z. B. Auf Instagram angekündigt / verschoben auf 20 Uhr…'
          }
          class={INPUT_CLASS}
        />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label for="chg-name" class={LABEL_CLASS}>
            {isEn ? 'Your name (optional)' : 'Dein Name (optional)'}
          </label>
          <input
            id="chg-name"
            type="text"
            value={editorName}
            onInput={(e) => setEditorName((e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
        <div>
          <label for="chg-email" class={LABEL_CLASS}>
            {isEn ? 'Email for follow-up (optional)' : 'E-Mail für Rückfragen (optional)'}
          </label>
          <input
            id="chg-email"
            type="email"
            value={submitterEmail}
            onInput={(e) => setSubmitterEmail((e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
      </div>

      {diffPreview.length > 0 && (
        <div
          data-change-diff-count={diffPreview.length}
          class="px-3 py-2 rounded-xl text-xs bg-emerald-500/10 border border-emerald-400/35 text-emerald-900 dark:text-emerald-200"
        >
          {isEn
            ? `${diffPreview.length} changed field${diffPreview.length === 1 ? '' : 's'} detected: ${diffPreview.map((d) => labelFor(d.field)).join(', ')}`
            : `${diffPreview.length} geänderte${diffPreview.length === 1 ? 's Feld' : ' Felder'} erkannt: ${diffPreview.map((d) => labelFor(d.field)).join(', ')}`}
        </div>
      )}

      {errorMsg && (
        <div class="px-3 py-2 rounded-xl text-xs bg-rose-500/10 border border-rose-400/40 text-rose-800 dark:text-rose-200">
          {errorMsg}
        </div>
      )}

      <div class="flex items-center justify-end gap-2 pt-1">
        <button
          type="submit"
          disabled={submitting}
          class="px-4 py-2 rounded-xl text-xs font-extrabold bg-wcsPink-600 hover:bg-wcsPink-700 text-white transition-colors disabled:opacity-50 cursor-pointer"
        >
          {submitting
            ? isEn
              ? 'Sending…'
              : 'Wird gesendet…'
            : isEn
              ? 'Send change report'
              : 'Änderung absenden'}
        </button>
      </div>
    </form>
  );
}
