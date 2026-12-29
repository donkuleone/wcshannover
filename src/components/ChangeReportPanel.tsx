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
import { getCurrentPublicLocale, pickPublic, type Locale, type PublicLocale } from '../lib/i18n.ts';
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

function getQuickActions(pubLocale: PublicLocale): Array<{ id: EditQuickAction; label: string }> {
  return [
    {
      id: 'none',
      label: pickPublic(
        { de: 'Details aktualisieren', en: 'Update details', fr: 'Mettre à jour', pl: 'Zaktualizuj szczegóły' },
        pubLocale,
      ),
    },
    {
      id: 'sold_out',
      label: pickPublic(
        { de: 'Ausverkauft', en: 'Sold out', fr: 'Complet', pl: 'Wyprzedane' },
        pubLocale,
      ),
    },
    {
      id: 'waitlist',
      label: pickPublic(
        { de: 'Warteliste', en: 'Waitlist', fr: 'Liste d’attente', pl: 'Lista rezerwowa' },
        pubLocale,
      ),
    },
    {
      id: 'cancelled',
      label: pickPublic(
        { de: 'Abgesagt', en: 'Cancelled', fr: 'Annulé', pl: 'Odwołane' },
        pubLocale,
      ),
    },
    {
      id: 'postponed',
      label: pickPublic(
        { de: 'Verschoben', en: 'Postponed', fr: 'Reporté', pl: 'Przełożone' },
        pubLocale,
      ),
    },
    {
      id: 'delete_request',
      label: pickPublic(
        { de: 'Entfernen', en: 'Remove event', fr: 'Supprimer', pl: 'Usuń' },
        pubLocale,
      ),
    },
  ];
}

const FIELD_LABELS: Record<EditableEventField, { de: string; en: string; fr: string; pl: string }> = {
  titel: { de: 'Titel', en: 'Title', fr: 'Titre', pl: 'Tytuł' },
  datum: { de: 'Datum', en: 'Date', fr: 'Date', pl: 'Data' },
  endDatum: { de: 'Enddatum', en: 'End date', fr: 'Date de fin', pl: 'Data zakończenia' },
  uhrzeit: { de: 'Uhrzeit', en: 'Time', fr: 'Horaire', pl: 'Godzina' },
  wiederholung: { de: 'Wiederholung', en: 'Recurrence', fr: 'Récurrence', pl: 'Cykliczność' },
  kategorie: { de: 'Kategorie', en: 'Category', fr: 'Catégorie', pl: 'Kategoria' },
  ort: { de: 'Ort', en: 'Location', fr: 'Lieu', pl: 'Miejsce' },
  veranstalter: { de: 'Veranstalter', en: 'Organizer', fr: 'Organisateur', pl: 'Organizator' },
  preis: { de: 'Preis', en: 'Price', fr: 'Prix', pl: 'Cena' },
  ticket_status: { de: 'Ticket-Status', en: 'Ticket status', fr: 'Statut des billets', pl: 'Status biletów' },
  anmeldung_modus: { de: 'Anmeldemodus', en: 'Registration mode', fr: 'Mode d’inscription', pl: 'Tryb zapisów' },
  inkl_party: { de: 'Inkl. Party', en: 'Social included', fr: 'Soirée incluse', pl: 'Z imprezą' },
  trainer: { de: 'Trainer:innen', en: 'Instructors', fr: 'Professeur·e·s', pl: 'Instruktorzy' },
  website: { de: 'Website', en: 'Website', fr: 'Site web', pl: 'Strona WWW' },
  anmeldung: { de: 'Anmelde-Link', en: 'Registration link', fr: 'Lien d’inscription', pl: 'Link do zapisów' },
  hotel_url: { de: 'Event-Hotel', en: 'Event hotel', fr: 'Hôtel de l’événement', pl: 'Hotel wydarzenia' },
  video_url: { de: 'Video-Link', en: 'Video link', fr: 'Lien vidéo', pl: 'Link do wideo' },
  location_details: { de: 'Location-Details', en: 'Venue details', fr: 'Détails du lieu', pl: 'Szczegóły miejsca' },
  beschreibung: { de: 'Beschreibung', en: 'Description', fr: 'Description', pl: 'Opis' },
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
  const pubLocale = getCurrentPublicLocale() === 'de' ? locale : getCurrentPublicLocale();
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
          pickPublic(
            {
              de: 'Die Event-Liste konnte gerade nicht geladen werden. Bitte versuche es erneut.',
              en: 'Could not load the event list right now. Please try again.',
              fr: 'Impossible de charger la liste des événements pour le moment. Veuillez réessayer.',
              pl: 'Nie udało się teraz wczytać listy wydarzeń. Spróbuj ponownie.',
            },
            pubLocale,
          ),
        );
      })
      .finally(() => {
        if (active) setLoadingEvents(false);
      });

    return () => {
      active = false;
    };
  }, [initialEventId, initialUrl, pubLocale]);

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
        pickPublic(
          {
            de: 'Bitte ändere mindestens ein Feld oder gib einen kurzen Hinweis an, was sich geändert hat.',
            en: 'Please change at least one field or add a short note explaining what changed.',
            fr: 'Veuillez modifier au moins un champ ou ajouter une courte note expliquant ce qui a changé.',
            pl: 'Zmień co najmniej jedno pole lub dodaj krótką notatkę z wyjaśnieniem zmian.',
          },
          pubLocale,
        ),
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
        locale: pubLocale,
      });

      setDone(true);
      onSuccess?.();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : pickPublic(
              {
                de: 'Änderungsvorschlag konnte nicht gesendet werden.',
                en: 'Could not send your change report.',
                fr: 'Impossible d’envoyer votre proposition de modification.',
                pl: 'Nie udało się wysłać zgłoszenia zmiany.',
              },
              pubLocale,
            ),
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
          {pickPublic(
            {
              de: 'Danke! Dein Änderungsvorschlag ist eingegangen.',
              en: 'Thank you! Change report received.',
              fr: 'Merci ! Votre proposition de modification a bien été reçue.',
              pl: 'Dziękujemy! Otrzymaliśmy Twoje zgłoszenie zmiany.',
            },
            pubLocale,
          )}
        </p>
        <p class="text-xs leading-relaxed">
          {pickPublic(
            {
              de: `Wir prüfen deine Meldung für „${selectedEvent.titel}“ zeitnah und übernehmen die Änderungen.`,
              en: `We will review your update for “${selectedEvent.titel}” shortly and apply it.`,
              fr: `Nous examinerons prochainement votre mise à jour pour « ${selectedEvent.titel} » et l’appliquerons.`,
              pl: `Wkrótce sprawdzimy Twoją aktualizację dla „${selectedEvent.titel}” i ją wprowadzimy.`,
            },
            pubLocale,
          )}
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
          {pickPublic(
            {
              de: 'Weitere Änderung melden',
              en: 'Report another change',
              fr: 'Signaler une autre modification',
              pl: 'Zgłoś kolejną zmianę',
            },
            pubLocale,
          )}
        </button>
      </div>
    );
  }

  if (loadingEvents) {
    return (
      <p class="text-xs text-wcsNavy-600 dark:text-slate-400 py-6 text-center">
        {pickPublic(
          {
            de: 'Lade Veranstaltungen…',
            en: 'Loading events…',
            fr: 'Chargement des événements…',
            pl: 'Wczytywanie wydarzeń…',
          },
          pubLocale,
        )}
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
            {pickPublic(
              {
                de: 'Welche Veranstaltung möchtest du aktualisieren?',
                en: 'Which event would you like to update?',
                fr: 'Quel événement souhaitez-vous mettre à jour ?',
                pl: 'Które wydarzenie chcesz zaktualizować?',
              },
              pubLocale,
            )}
          </label>
          <input
            id="change-event-search"
            type="search"
            value={searchQuery}
            onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
            placeholder={pickPublic(
              {
                de: 'Nach Titel, Stadt, Veranstalter oder Datum suchen…',
                en: 'Search by title, city, organizer or date…',
                fr: 'Rechercher par titre, ville, organisateur ou date…',
                pl: 'Szukaj po tytule, mieście, organizatorze lub dacie…',
              },
              pubLocale,
            )}
            class={INPUT_CLASS}
            autoFocus
          />
        </div>

        <div class="space-y-2 max-h-80 overflow-y-auto pr-1">
          {searchResults.length === 0 ? (
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400 py-3 text-center">
              {pickPublic(
                {
                  de: 'Keine passenden Veranstaltungen gefunden. Probiere einen anderen Begriff.',
                  en: 'No matching events found. Try another keyword.',
                  fr: 'Aucun événement correspondant trouvé. Essayez un autre mot-clé.',
                  pl: 'Nie znaleziono pasujących wydarzeń. Spróbuj innego słowa.',
                },
                pubLocale,
              )}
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
                  {ev.datum ||
                    ev.wiederholung ||
                    pickPublic(
                      { de: 'ohne Datum', en: 'no date', fr: 'sans date', pl: 'brak daty' },
                      pubLocale,
                    )}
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

  const labelFor = (field: EditableEventField) => FIELD_LABELS[field][pubLocale];

  return (
    <form onSubmit={handleSubmit} class="space-y-4" data-change-report-form="true">
      <div class="flex flex-wrap items-start justify-between gap-2 p-3 rounded-xl bg-sky-500/10 border border-sky-400/35">
        <div class="min-w-0">
          <div class="text-[11px] font-bold uppercase tracking-wide text-sky-700 dark:text-sky-300">
            {pickPublic(
              {
                de: 'Änderung vorschlagen',
                en: 'Propose an update',
                fr: 'Proposer une modification',
                pl: 'Zaproponuj zmianę',
              },
              pubLocale,
            )}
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
          {pickPublic(
            {
              de: 'Anderes Event',
              en: 'Change event',
              fr: 'Changer d’événement',
              pl: 'Inne wydarzenie',
            },
            pubLocale,
          )}
        </button>
      </div>

      <div>
        <div class={LABEL_CLASS}>
          {pickPublic(
            {
              de: 'Was hat sich geändert?',
              en: 'What happened?',
              fr: 'Que s’est-il passé ?',
              pl: 'Co się zmieniło?',
            },
            pubLocale,
          )}
        </div>
        <div class="flex flex-wrap gap-1.5">
          {getQuickActions(pubLocale).map((qa) => {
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
            placeholder={pickPublic(
              {
                de: 'z. B. Ausverkauft, Warteliste',
                en: 'e.g. Sold out, Waitlist',
                fr: 'ex. Complet, Liste d’attente',
                pl: 'np. Wyprzedane, Lista rezerwowa',
              },
              pubLocale,
            )}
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
            ? pickPublic(
                {
                  de: 'Weitere Felder ausblenden',
                  en: 'Hide additional fields',
                  fr: 'Masquer les champs supplémentaires',
                  pl: 'Ukryj dodatkowe pola',
                },
                pubLocale,
              )
            : pickPublic(
                {
                  de: '+ Weitere Felder bearbeiten (Titel, Links, Location, Trainer:innen…)',
                  en: '+ Edit more fields (title, links, venue, instructors…)',
                  fr: '+ Modifier plus de champs (titre, liens, lieu, profs…)',
                  pl: '+ Edytuj więcej pól (tytuł, linki, miejsce, instruktorzy…)',
                },
                pubLocale,
              )}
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
                <option value="party">
                  {pickPublic(
                    { de: 'Social / Party', en: 'Social / Party', fr: 'Soirée / Social', pl: 'Impreza / Social' },
                    pubLocale,
                  )}
                </option>
                <option value="kurs">
                  {pickPublic(
                    { de: 'Kurs', en: 'Weekly class', fr: 'Cours hebdomadaire', pl: 'Kurs cykliczny' },
                    pubLocale,
                  )}
                </option>
                <option value="workshop">
                  {pickPublic(
                    { de: 'Workshop', en: 'Workshop', fr: 'Stage / Workshop', pl: 'Warsztaty' },
                    pubLocale,
                  )}
                </option>
                <option value="festival">
                  {pickPublic(
                    { de: 'Festival / Event', en: 'Festival / Event', fr: 'Festival / Événement', pl: 'Festiwal / Wydarzenie' },
                    pubLocale,
                  )}
                </option>
                <option value="sonstiges">
                  {pickPublic(
                    { de: 'Sonstiges', en: 'Other', fr: 'Autre', pl: 'Inne' },
                    pubLocale,
                  )}
                </option>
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
          {pickPublic(
            {
              de: 'Kurzer Hinweis / Quelle (optional)',
              en: 'Short note / source (optional)',
              fr: 'Courte note / source (facultatif)',
              pl: 'Krótka notatka / źródło (opcjonalnie)',
            },
            pubLocale,
          )}
        </label>
        <textarea
          id="chg-note"
          rows={2}
          value={editorNote}
          onInput={(e) => setEditorNote((e.target as HTMLTextAreaElement).value)}
          placeholder={pickPublic(
            {
              de: 'z. B. Auf Instagram angekündigt / verschoben auf 20 Uhr…',
              en: 'e.g. Announced on Instagram / rescheduled to 8 pm…',
              fr: 'ex. Annoncé sur Instagram / décalé à 20 h…',
              pl: 'np. Ogłoszono na Instagramie / przesunięto na 20:00…',
            },
            pubLocale,
          )}
          class={INPUT_CLASS}
        />
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label for="chg-name" class={LABEL_CLASS}>
            {pickPublic(
              {
                de: 'Dein Name (optional)',
                en: 'Your name (optional)',
                fr: 'Votre nom (facultatif)',
                pl: 'Twoje imię (opcjonalnie)',
              },
              pubLocale,
            )}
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
            {pickPublic(
              {
                de: 'E-Mail für Rückfragen (optional)',
                en: 'Email for follow-up (optional)',
                fr: 'E-mail de suivi (facultatif)',
                pl: 'E-mail do kontaktu (opcjonalnie)',
              },
              pubLocale,
            )}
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
          {pickPublic(
            {
              de: `${diffPreview.length} geänderte${diffPreview.length === 1 ? 's Feld' : ' Felder'} erkannt: ${diffPreview.map((d) => labelFor(d.field)).join(', ')}`,
              en: `${diffPreview.length} changed field${diffPreview.length === 1 ? '' : 's'} detected: ${diffPreview.map((d) => labelFor(d.field)).join(', ')}`,
              fr: `${diffPreview.length} champ${diffPreview.length === 1 ? '' : 's'} modifié${diffPreview.length === 1 ? '' : 's'} détecté${diffPreview.length === 1 ? '' : 's'} : ${diffPreview.map((d) => labelFor(d.field)).join(', ')}`,
              pl: `Wykryto zmienione pola (${diffPreview.length}): ${diffPreview.map((d) => labelFor(d.field)).join(', ')}`,
            },
            pubLocale,
          )}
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
            ? pickPublic(
                { de: 'Wird gesendet…', en: 'Sending…', fr: 'Envoi…', pl: 'Wysyłanie…' },
                pubLocale,
              )
            : pickPublic(
                {
                  de: 'Änderung absenden',
                  en: 'Send change report',
                  fr: 'Envoyer la modification',
                  pl: 'Wyślij zmianę',
                },
                pubLocale,
              )}
        </button>
      </div>
    </form>
  );
}
