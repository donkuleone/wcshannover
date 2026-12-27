import { useEffect, useRef, useState } from 'preact/hooks';
import {
  EDITABLE_EVENT_FIELDS,
  EDITABLE_FIELD_LABELS,
  QUICK_ACTION_LABELS,
  buildEventEditDiff,
  type EditQuickAction,
  type EditableEventSnapshot,
} from '../lib/editTokens.ts';
import { getCurrentPublicLocale, pickPublic, type Locale } from '../lib/i18n';
import { localizeError } from '../lib/publicErrors.ts';
import { HeroRequestCard, type HeroUiStatus } from './HeroRequestCard.tsx';

function resolveEditApiUrl(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (host.endsWith('.pages.dev') || host === 'sugarpush.dance' || host === 'www.sugarpush.dance') {
      return '/api/edit-event';
    }
  }
  return 'https://sugarpush.dance/api/edit-event';
}

interface SubmitResult {
  appliedNow: boolean;
  archivedNow: boolean;
  liveFields: string[];
  reviewFields: string[];
  reviewArchive: boolean;
  cancellationPending: boolean;
  trusted: boolean;
}

interface EditEventPanelProps {
  token: string;
  locale: Locale;
  initialAction?: EditQuickAction;
}

export function EditEventPanel({ token, locale, initialAction = 'none' }: EditEventPanelProps) {
  const pubLocale = getCurrentPublicLocale() === 'de' ? locale : getCurrentPublicLocale();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [original, setOriginal] = useState<EditableEventSnapshot | null>(null);
  const [form, setForm] = useState<EditableEventSnapshot | null>(null);
  const [expiresAt, setExpiresAt] = useState('');
  const [quickAction, setQuickAction] = useState<EditQuickAction>('none');
  const [editorName, setEditorName] = useState('');
  const [editorNote, setEditorNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [trusted, setTrusted] = useState(false);
  const [isHero, setIsHero] = useState(false);
  const [heroStatus, setHeroStatus] = useState<HeroUiStatus>('unavailable');
  const [heroRetryDays, setHeroRetryDays] = useState<number | undefined>(undefined);
  const [reloadKey, setReloadKey] = useState(0);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const dateSectionRef = useRef<HTMLDivElement>(null);
  const initialActionAppliedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError('');

    fetch(resolveEditApiUrl(), {
      method: 'GET',
      headers: {
        'X-Edit-Token': token,
      },
    })
      .then(async (res) => {
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          error?: string;
          event?: EditableEventSnapshot;
          meta?: {
            expiresAt?: string;
            trusted?: boolean;
            isHero?: boolean;
            hero?: { status?: HeroUiStatus; retryAfterDays?: number };
          };
        };
        if (!res.ok || !data.ok || !data.event) {
          throw new Error(
            (data.error ? localizeError(data.error, locale) : '') ||
              pickPublic(
                {
                  de: 'Dieser Bearbeitungs-Link ist ungültig oder abgelaufen.',
                  en: 'This edit link is invalid or has expired.',
                  fr: 'Ce lien de modification est invalide ou expiré.',
                  pl: 'Ten link do edycji jest nieprawidłowy lub wygasł.',
                },
                pubLocale,
              ),
          );
        }
        if (!cancelled) {
          setOriginal(data.event);
          let nextForm: EditableEventSnapshot = { ...data.event };
          if (!initialActionAppliedRef.current && initialAction !== 'none') {
            initialActionAppliedRef.current = true;
            setQuickAction(initialAction);
            if (initialAction === 'sold_out') {
              nextForm = { ...nextForm, ticket_status: 'Ausverkauft' };
            } else if (initialAction === 'waitlist') {
              nextForm = {
                ...nextForm,
                ticket_status: nextForm.ticket_status.toLowerCase().includes('warteliste')
                  ? nextForm.ticket_status
                  : 'Warteliste',
              };
            } else if (initialAction === 'cancelled') {
              nextForm = { ...nextForm, ticket_status: 'Abgesagt' };
            }
          }
          setForm(nextForm);
          setExpiresAt(String(data.meta?.expiresAt || ''));
          setTrusted(Boolean(data.meta?.trusted));
          setIsHero(Boolean(data.meta?.isHero));
          setHeroStatus(data.meta?.hero?.status ?? 'unavailable');
          setHeroRetryDays(data.meta?.hero?.retryAfterDays);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : pickPublic(
                  {
                    de: 'Veranstaltungsdaten konnten nicht geladen werden.',
                    en: 'Could not load event data.',
                    fr: 'Impossible de charger les données de l’événement.',
                    pl: 'Nie udało się wczytać danych wydarzenia.',
                  },
                  pubLocale,
                ),
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, pubLocale, reloadKey]);

  const applyQuickAction = (action: EditQuickAction) => {
    setSubmitError('');
    setQuickAction((prev) => (prev === action ? 'none' : action));
    if (!form) return;

    if (action === 'sold_out') {
      setForm({ ...form, ticket_status: 'Ausverkauft' });
    } else if (action === 'waitlist') {
      setForm({
        ...form,
        ticket_status: form.ticket_status.toLowerCase().includes('warteliste')
          ? form.ticket_status
          : 'Warteliste',
      });
    } else if (action === 'cancelled') {
      setForm({ ...form, ticket_status: 'Abgesagt' });
    } else if (action === 'postponed') {
      dateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const updateField = (field: keyof EditableEventSnapshot, value: string) => {
    if (!form) return;
    setForm({ ...form, [field]: value });
  };

  const diff = original && form ? buildEventEditDiff(original, form) : [];

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!original || !form || submitting) return;

    if (diff.length === 0 && quickAction === 'none' && !editorNote.trim()) {
      setSubmitError(
        pickPublic(
          {
            de: 'Bitte ändere mindestens ein Feld oder ergänze eine kurze Notiz.',
            en: 'Please make at least one change or add a short note.',
            fr: 'Veuillez modifier au moins un champ ou ajouter une courte note.',
            pl: 'Wprowadź co najmniej jedną zmianę lub dodaj krótką notatkę.',
          },
          pubLocale,
        ),
      );
      return;
    }

    setSubmitting(true);
    setSubmitError('');

    const changes: Record<string, string> = {};
    for (const field of EDITABLE_EVENT_FIELDS) {
      changes[field] = form[field];
    }

    try {
      const res = await fetch(resolveEditApiUrl(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Edit-Token': token,
        },
        body: JSON.stringify({
          quickAction,
          editorName: editorName.trim(),
          editorNote: editorNote.trim(),
          changes,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as SubmitResult & { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(
          (data.error ? localizeError(data.error, locale) : '') ||
            pickPublic(
              {
                de: 'Änderungen konnten nicht gesendet werden.',
                en: 'Could not submit changes.',
                fr: 'Impossible d’envoyer les modifications.',
                pl: 'Nie udało się wysłać zmian.',
              },
              pubLocale,
            ),
        );
      }
      setResult(data);
      setSubmitted(true);
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : pickPublic(
              {
                de: 'Netzwerkfehler beim Senden der Änderung.',
                en: 'Network error while saving.',
                fr: 'Erreur réseau lors de l’enregistrement.',
                pl: 'Błąd sieci podczas zapisywania zmian.',
              },
              pubLocale,
            ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div class="rounded-2xl border border-wcsNavy-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-sm text-wcsNavy-600 dark:text-slate-400">
        {pickPublic(
          {
            de: 'Lade Veranstaltungsdaten…',
            en: 'Loading event data…',
            fr: 'Chargement des données de l’événement…',
            pl: 'Wczytywanie danych wydarzenia…',
          },
          pubLocale,
        )}
      </div>
    );
  }

  if (loadError || !form || !original) {
    return (
      <div class="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/30 p-6 space-y-3">
        <h2 class="text-base font-bold text-rose-900 dark:text-rose-200">
          {pickPublic(
            {
              de: 'Bearbeitungs-Link nicht verfügbar',
              en: 'Edit link not available',
              fr: 'Lien de modification indisponible',
              pl: 'Link do edycji niedostępny',
            },
            pubLocale,
          )}
        </h2>
        <p class="text-sm text-rose-800 dark:text-rose-300">{loadError}</p>
        <p class="text-xs text-rose-700/80 dark:text-rose-300/80">
          {pickPublic(
            {
              de: 'Falls der Link abgelaufen oder neu erzeugt wurde, antworte einfach kurz auf unsere Bestätigungsmail.',
              en: 'If your event link expired or was rotated, just reply to our confirmation email and we will send a new one.',
              fr: 'Si votre lien a expiré ou a été renouvelé, répondez simplement à notre e-mail de confirmation pour en recevoir un nouveau.',
              pl: 'Jeśli link wygasł lub został odnowiony, po prostu odpowiedz na nasz e-mail z potwierdzeniem, a wyślemy nowy.',
            },
            pubLocale,
          )}
        </p>
      </div>
    );
  }

  if (submitted) {
    const appliedNow = Boolean(result?.appliedNow);
    const hasReview = Boolean(result && (result.reviewFields.length > 0 || result.reviewArchive));
    const liveCount = result?.liveFields.length || 0;
    return (
      <div class="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/30 p-6 sm:p-8 space-y-3">
        <div class="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
          {appliedNow
            ? pickPublic(
                { de: 'Sofort live', en: 'Live now', fr: 'En ligne maintenant', pl: 'Już online' },
                pubLocale,
              )
            : pickPublic(
                { de: 'Änderung eingegangen', en: 'Change submitted', fr: 'Modification envoyée', pl: 'Zmiana wysłana' },
                pubLocale,
              )}
        </div>
        <h2 class="text-xl font-extrabold text-wcsNavy-900 dark:text-white">
          {appliedNow
            ? pickPublic(
                {
                  de: 'Danke! Deine Änderung ist bereits live.',
                  en: 'Thanks! Your update is already live.',
                  fr: 'Merci ! Votre mise à jour est déjà en ligne.',
                  pl: 'Dziękujemy! Twoja zmiana jest już online.',
                },
                pubLocale,
              )
            : pickPublic(
                {
                  de: 'Danke! Wir prüfen deine Änderung zeitnah.',
                  en: 'Thanks! We will review your update shortly.',
                  fr: 'Merci ! Nous examinerons votre mise à jour rapidement.',
                  pl: 'Dziękujemy! Wkrótce sprawdzimy Twoją zmianę.',
                },
                pubLocale,
              )}
        </h2>
        <p class="text-sm text-wcsNavy-700 dark:text-slate-300">
          {quickAction !== 'none' ? `${QUICK_ACTION_LABELS[quickAction]} · ` : ''}
          {appliedNow
            ? pickPublic(
                {
                  de: `${liveCount} Feld(er) aktualisiert${result?.archivedNow ? ', Event entfernt' : ''}. Die Event-Seite aktualisiert sich in wenigen Minuten.`,
                  en: `${liveCount} field(s) updated${result?.archivedNow ? ' and the event was removed' : ''}. The event page refreshes within a few minutes.`,
                  fr: `${liveCount} champ(s) mis à jour${result?.archivedNow ? ' et événement retiré' : ''}. La page se mettra à jour dans quelques minutes.`,
                  pl: `Zaktualizowano pola: ${liveCount}${result?.archivedNow ? ' (wydarzenie zostało usunięte)' : ''}. Strona wydarzenia odświeży się w ciągu kilku minut.`,
                },
                pubLocale,
              )
            : pickPublic(
                {
                  de: `${diff.length} Feld(er) geändert. Sobald wir die Änderung freigeben, wird die Event-Seite automatisch aktualisiert.`,
                  en: `${diff.length} field(s) changed. As soon as approved, the event page updates automatically.`,
                  fr: `${diff.length} champ(s) modifié(s). Dès validation, la page de l’événement sera mise à jour automatiquement.`,
                  pl: `Zmieniono pola: ${diff.length}. Po zatwierdzeniu strona wydarzenia zaktualizuje się automatycznie.`,
                },
                pubLocale,
              )}
        </p>
        {result?.cancellationPending && (
          <p class="text-xs text-amber-800 dark:text-amber-200">
            {pickPublic(
              {
                de: 'Die Absage wird sofort als „Abgesagt – wird geprüft“ angezeigt und zeitnah von uns bestätigt.',
                en: 'The cancellation is shown immediately as "under review" and will be confirmed shortly.',
                fr: 'L’annulation est immédiatement affichée comme « en cours de vérification » et sera confirmée rapidement.',
                pl: 'Odwołanie jest od razu widoczne jako „w trakcie weryfikacji” i wkrótce zostanie potwierdzone.',
              },
              pubLocale,
            )}
          </p>
        )}
        {appliedNow && hasReview && (
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            {pickPublic(
              {
                de: 'Links, Titel, Kategorie und Veranstalter-Änderungen werden vor der Veröffentlichung kurz geprüft.',
                en: 'Links, title, category and organizer changes are reviewed before they go live.',
                fr: 'Les modifications de liens, titre, catégorie et organisateur sont vérifiées avant publication.',
                pl: 'Zmiany linków, tytułu, kategorii i organizatora są sprawdzane przed publikacją.',
              },
              pubLocale,
            )}
          </p>
        )}
        <div class="pt-2">
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setResult(null);
              setQuickAction('none');
              setEditorNote('');
              setReloadKey((k) => k + 1);
            }}
            class="inline-flex items-center rounded-xl border border-wcsNavy-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-wcsNavy-800 dark:text-slate-200 hover:border-wcsPink-400 transition-colors"
          >
            {pickPublic(
              {
                de: 'Weitere Änderung einreichen',
                en: 'Edit again',
                fr: 'Soumettre une autre modification',
                pl: 'Wyślij kolejną zmianę',
              },
              pubLocale,
            )}
          </button>
        </div>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/40';
  const labelCls = 'block text-xs font-bold text-wcsNavy-700 dark:text-slate-300 mb-1';

  const quickButtons: Array<{ id: EditQuickAction; label: string; activeCls: string }> = [
    {
      id: 'sold_out',
      label: pickPublic(
        { de: 'Ausverkauft', en: 'Sold out', fr: 'Complet', pl: 'Wyprzedane' },
        pubLocale,
      ),
      activeCls: 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200',
    },
    {
      id: 'waitlist',
      label: pickPublic(
        { de: 'Warteliste', en: 'Waitlist', fr: 'Liste d’attente', pl: 'Lista rezerwowa' },
        pubLocale,
      ),
      activeCls: 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200',
    },
    {
      id: 'cancelled',
      label: pickPublic(
        { de: 'Event abgesagt', en: 'Event cancelled', fr: 'Événement annulé', pl: 'Wydarzenie odwołane' },
        pubLocale,
      ),
      activeCls: 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200',
    },
    {
      id: 'postponed',
      label: pickPublic(
        { de: 'Termin verschieben', en: 'Move date', fr: 'Déplacer la date', pl: 'Przenieś termin' },
        pubLocale,
      ),
      activeCls: 'border-sky-500 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200',
    },
    {
      id: 'delete_request',
      label: pickPublic(
        { de: 'Entfernen beantragen', en: 'Request removal', fr: 'Demander la suppression', pl: 'Poproś o usunięcie' },
        pubLocale,
      ),
      activeCls: 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200',
    },
  ];

  return (
    <form onSubmit={handleSubmit} class="space-y-6">
      <div class="rounded-2xl border border-wcsNavy-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div class="space-y-1">
          <div class="inline-flex items-center gap-2 rounded-full bg-wcsPink-50 dark:bg-wcsPink-950/40 px-2.5 py-0.5 text-[11px] font-bold text-wcsPink-700 dark:text-wcsPink-300">
            {pickPublic(
              {
                de: 'Bearbeitungs-Modus (ohne Account)',
                en: 'Team edit mode',
                fr: 'Mode édition équipe (sans compte)',
                pl: 'Tryb edycji zespołu (bez konta)',
              },
              pubLocale,
            )}
          </div>
          <h2 class="font-display text-xl font-extrabold text-wcsNavy-900 dark:text-white">
            {original.titel}
          </h2>
          <p class="text-xs text-wcsNavy-600 dark:text-slate-400">
            {pickPublic(
              {
                de: 'Tipp: Du kannst diesen Link einfach im Orga-Team teilen und ablegen, damit ihr das Event gemeinsam aktuell halten könnt. Ticket-Status und Uhrzeit gehen sofort live; Links, Titel und Kategorie werden vorab kurz geprüft.',
                en: 'Tip: Share this link with your organizing team so everyone can keep the event up to date. Ticket status and time changes go live immediately; links, title and category are reviewed first.',
                fr: 'Astuce : partagez ce lien avec votre équipe pour garder l’événement à jour ensemble. Le statut des billets et l’horaire sont mis à jour immédiatement ; les liens, le titre et la catégorie sont vérifiés au préalable.',
                pl: 'Wskazówka: udostępnij ten link zespołowi organizacyjnemu, aby wspólnie aktualizować wydarzenie. Status biletów i godzina zmieniają się od razu; linki, tytuł i kategoria są wcześniej sprawdzane.',
              },
              pubLocale,
            )}
            {expiresAt
              ? ` (${pickPublic(
                  { de: 'Gültig bis', en: 'Valid until', fr: 'Valable jusqu’au', pl: 'Ważny do' },
                  pubLocale,
                )} ${expiresAt.slice(0, 10)})`
              : ''}
          </p>
        </div>

        <div class="space-y-2">
          <div class="text-xs font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
            {pickPublic(
              { de: 'Quick Actions', en: 'Quick actions', fr: 'Actions rapides', pl: 'Szybkie akcje' },
              pubLocale,
            )}
          </div>
          <div class="flex flex-wrap gap-2">
            {quickButtons.map((btn) => {
              const active = quickAction === btn.id;
              return (
                <button
                  key={btn.id}
                  type="button"
                  onClick={() => applyQuickAction(btn.id)}
                  class={`rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors ${
                    active
                      ? btn.activeCls
                      : 'border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-50 dark:bg-slate-800/70 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-400'
                  }`}
                >
                  {btn.label}
                </button>
              );
            })}
          </div>
          {quickAction === 'delete_request' && (
            <p class="text-xs text-rose-700 dark:text-rose-300">
              {pickPublic(
                {
                  de: 'Sendet einen Antrag zum Archivieren/Entfernen an die Redaktion – kein sofortiges blindes Löschen.',
                  en: 'This sends a removal request for review. The event will be archived rather than blindly deleted.',
                  fr: 'Envoie une demande d’archivage/suppression à l’équipe éditoriale — pas de suppression immédiate à l’aveugle.',
                  pl: 'Wysyła prośbę o archiwizację/usunięcie do redakcji — wydarzenie nie zostanie usunięte od razu w ciemno.',
                },
                pubLocale,
              )}
            </p>
          )}
        </div>
      </div>

      <HeroRequestCard
        endpoint={resolveEditApiUrl()}
        token={token}
        locale={locale}
        status={isHero ? 'hero' : heroStatus}
        retryAfterDays={heroRetryDays}
        onRequested={() => setHeroStatus('pending')}
      />

      <div class="rounded-2xl border border-wcsNavy-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="sm:col-span-2">
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.titel} *</label>
            <input
              type="text"
              required
              value={form.titel}
              onInput={(e) => updateField('titel', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div ref={dateSectionRef}>
            <label class={labelCls}>
              {EDITABLE_FIELD_LABELS.datum}
              {form.wiederholung.trim() ? '' : ' *'}
            </label>
            <input
              type="date"
              required={!form.wiederholung.trim()}
              value={form.datum}
              onInput={(e) => updateField('datum', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.endDatum}</label>
            <input
              type="date"
              value={form.endDatum}
              onInput={(e) => updateField('endDatum', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.uhrzeit}</label>
            <input
              type="text"
              value={form.uhrzeit}
              onInput={(e) => updateField('uhrzeit', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.wiederholung}</label>
            <input
              type="text"
              value={form.wiederholung}
              onInput={(e) => updateField('wiederholung', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.ort} *</label>
            <input
              type="text"
              required
              value={form.ort}
              onInput={(e) => updateField('ort', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.veranstalter}</label>
            <input
              type="text"
              value={form.veranstalter}
              onInput={(e) => updateField('veranstalter', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.preis}</label>
            <input
              type="text"
              value={form.preis}
              onInput={(e) => updateField('preis', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.ticket_status}</label>
            <input
              type="text"
              placeholder={pickPublic(
                {
                  de: 'z. B. Early Bird, Warteliste, Ausverkauft',
                  en: 'e.g. Early Bird, Waitlist, Sold out',
                  fr: 'ex. Early Bird, Liste d’attente, Complet',
                  pl: 'np. Early Bird, Lista rezerwowa, Wyprzedane',
                },
                pubLocale,
              )}
              value={form.ticket_status}
              onInput={(e) => updateField('ticket_status', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.website}</label>
            <input
              type="url"
              value={form.website}
              onInput={(e) => updateField('website', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.anmeldung}</label>
            <input
              type="url"
              value={form.anmeldung}
              onInput={(e) => updateField('anmeldung', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.trainer}</label>
            <input
              type="text"
              value={form.trainer}
              onInput={(e) => updateField('trainer', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.anmeldung_modus}</label>
            <input
              type="text"
              value={form.anmeldung_modus}
              onInput={(e) => updateField('anmeldung_modus', (e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>

          <div class="sm:col-span-2">
            <label class={labelCls}>{EDITABLE_FIELD_LABELS.beschreibung}</label>
            <textarea
              rows={4}
              value={form.beschreibung}
              onInput={(e) => updateField('beschreibung', (e.target as HTMLTextAreaElement).value)}
              class={inputCls}
            />
          </div>
        </div>
      </div>

      <div class="rounded-2xl border border-wcsNavy-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class={labelCls}>
              {pickPublic(
                {
                  de: 'Wer reicht die Änderung ein? (optional)',
                  en: 'Who is submitting this update? (optional)',
                  fr: 'Qui soumet cette mise à jour ? (facultatif)',
                  pl: 'Kto zgłasza zmianę? (opcjonalnie)',
                },
                pubLocale,
              )}
            </label>
            <input
              type="text"
              placeholder={pickPublic(
                {
                  de: 'z. B. Lisa (Orga-Team)',
                  en: 'e.g. Sarah (orga team)',
                  fr: 'ex. Claire (équipe orga)',
                  pl: 'np. Anna (zespół organizacyjny)',
                },
                pubLocale,
              )}
              value={editorName}
              onInput={(e) => setEditorName((e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
          <div>
            <label class={labelCls}>
              {pickPublic(
                {
                  de: 'Kurze Notiz zur Änderung (optional)',
                  en: 'Short note for the team (optional)',
                  fr: 'Courte note pour l’équipe (facultatif)',
                  pl: 'Krótka notatka dla zespołu (opcjonalnie)',
                },
                pubLocale,
              )}
            </label>
            <input
              type="text"
              placeholder={pickPublic(
                {
                  de: 'z. B. Startzeit auf 20 Uhr geändert',
                  en: 'e.g. Moved start time to 8pm',
                  fr: 'ex. Horaire déplacé à 20 h',
                  pl: 'np. Przesunięto start na 20:00',
                },
                pubLocale,
              )}
              value={editorNote}
              onInput={(e) => setEditorNote((e.target as HTMLInputElement).value)}
              class={inputCls}
            />
          </div>
        </div>

        {diff.length > 0 && (
          <div class="rounded-xl bg-wcsNavy-50 dark:bg-slate-800/60 p-3 text-xs space-y-1">
            <div class="font-bold text-wcsNavy-700 dark:text-slate-200">
              {pickPublic(
                {
                  de: `Geänderte Felder (${diff.length})`,
                  en: `Changed fields (${diff.length})`,
                  fr: `Champs modifiés (${diff.length})`,
                  pl: `Zmienione pola (${diff.length})`,
                },
                pubLocale,
              )}
            </div>
            {diff.map((d) => (
              <div key={d.field} class="text-wcsNavy-600 dark:text-slate-300">
                <span class="font-semibold">{d.label}:</span>{' '}
                <span class="line-through opacity-70">{d.before || '—'}</span> →{' '}
                <span class="font-semibold text-emerald-700 dark:text-emerald-300">{d.after || '—'}</span>
              </div>
            ))}
          </div>
        )}

        {submitError && (
          <p class="text-sm font-medium text-rose-600 dark:text-rose-400">{submitError}</p>
        )}

        <div class="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {isHero
              ? pickPublic(
                  {
                    de: 'Community Hero: Deine Änderungen gehen sofort live (verdächtige Links werden vorab geprüft).',
                    en: 'Community Hero: your changes go live immediately (suspicious links are checked first).',
                    fr: 'Community Hero : vos modifications sont publiées immédiatement (les liens suspects sont vérifiés d’abord).',
                    pl: 'Community Hero: Twoje zmiany pojawiają się od razu online (podejrzane linki są wcześniej sprawdzane).',
                  },
                  pubLocale,
                )
              : trusted
                ? pickPublic(
                    {
                      de: 'Vertrauenswürdig: Die meisten Änderungen gehen sofort live; Links, Titel und Kategorie werden kurz geprüft.',
                      en: 'Trusted sender: most changes go live immediately; links, title and category are reviewed.',
                      fr: 'Expéditeur de confiance : la plupart des modifications sont publiées immédiatement ; liens, titre et catégorie sont vérifiés.',
                      pl: 'Zaufany nadawca: większość zmian pojawia się od razu; linki, tytuł i kategoria są sprawdzane.',
                    },
                    pubLocale,
                  )
                : pickPublic(
                    {
                      de: 'Ticket-Status und Uhrzeit gehen sofort live; andere Änderungen werden vorab kurz geprüft.',
                      en: 'Ticket status and time go live immediately; other changes are reviewed first.',
                      fr: 'Le statut des billets et l’horaire sont mis à jour immédiatement ; les autres changements sont vérifiés.',
                      pl: 'Status biletów i godzina zmieniają się od razu; pozostałe zmiany są sprawdzane.',
                    },
                    pubLocale,
                  )}
          </span>
          <button
            type="submit"
            disabled={submitting}
            class="inline-flex items-center justify-center rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 disabled:opacity-60 px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors"
          >
            {submitting
              ? pickPublic(
                  { de: 'Wird gesendet…', en: 'Sending…', fr: 'Envoi…', pl: 'Wysyłanie…' },
                  pubLocale,
                )
              : pickPublic(
                  {
                    de: 'Änderung zur Prüfung senden',
                    en: 'Submit update for review',
                    fr: 'Envoyer la modification pour validation',
                    pl: 'Wyślij zmianę do sprawdzenia',
                  },
                  pubLocale,
                )}
          </button>
        </div>
      </div>
    </form>
  );
}
