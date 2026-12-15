import { useEffect, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  FORM_LIMITS,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from '../lib/forms.ts';
import { normalizeKey } from '../lib/geo.ts';

interface SubmitEventModalProps {
  open: boolean;
  onClose: () => void;
}

const CITY_PRESETS = [
  { key: 'hannover', label: 'Hannover' },
  { key: 'garbsen', label: 'Garbsen' },
  { key: 'gehrden', label: 'Gehrden' },
  { key: 'burgdorf', label: 'Burgdorf' },
  { key: 'neustadt', label: 'Neustadt a. Rbge.' },
  { key: 'hildesheim', label: 'Hildesheim' },
  { key: 'celle', label: 'Celle' },
  { key: 'hameln', label: 'Hameln' },
  { key: 'braunschweig', label: 'Braunschweig' },
  { key: 'wolfsburg', label: 'Wolfsburg' },
  { key: 'bielefeld', label: 'Bielefeld' },
  { key: 'goettingen', label: 'Göttingen' },
  { key: 'bremen', label: 'Bremen' },
  { key: 'hamburg', label: 'Hamburg' },
  { key: 'sonstige', label: 'Sonstige Stadt...' },
] as const;

/**
 * Modal „Veranstaltung oder Kurs melden“.
 * Bewusst KEINE WSDC-Auswahl (gemäß GEMINI.md Tabu #11).
 */
export function SubmitEventModal({ open, onClose }: SubmitEventModalProps) {
  const [title, setTitle] = useState('');
  const [club, setClub] = useState('');
  const [level, setLevel] = useState('party');
  const [schedule, setSchedule] = useState('');
  const [date, setDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [city, setCity] = useState('hannover');
  const [customCity, setCustomCity] = useState('');
  const [location, setLocation] = useState('');
  const [price, setPrice] = useState('');
  const [trainers, setTrainers] = useState('');
  const [website, setWebsite] = useState('');
  const [registration, setRegistration] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isCustomCity = city === 'sonstige';

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    const cleanTitle = sanitizeSingleLine(title, FORM_LIMITS.eventTitle);
    const cleanClub = sanitizeSingleLine(club, FORM_LIMITS.eventClub);
    const cleanSchedule = sanitizeSingleLine(schedule, FORM_LIMITS.eventSchedule);
    const cleanCustomCity = sanitizeSingleLine(customCity, FORM_LIMITS.eventCity);
    if (!cleanTitle || !cleanClub || !cleanSchedule) return;
    if (isCustomCity && !cleanCustomCity) return;

    const effectiveCityKey = isCustomCity
      ? (normalizeKey(cleanCustomCity) || 'sonstige').slice(0, FORM_LIMITS.eventCity)
      : city;
    const presetLabel = CITY_PRESETS.find((c) => c.key === city)?.label || 'Hannover';
    const regionLabel = isCustomCity ? cleanCustomCity : presetLabel;

    setSubmitting(true);
    setFeedback(null);
    try {
      await postToWebApp({
        title: cleanTitle,
        club: cleanClub,
        level,
        date,
        endDate: date && endDate && endDate > date ? endDate : '',
        schedule: cleanSchedule,
        city: effectiveCityKey,
        regionLabel,
        location: sanitizeSingleLine(location, FORM_LIMITS.eventLocation),
        price: sanitizeSingleLine(price, FORM_LIMITS.eventPrice),
        trainers: sanitizeSingleLine(trainers, FORM_LIMITS.eventTrainers),
        website: sanitizeSingleLine(website, FORM_LIMITS.eventUrl),
        registration: sanitizeSingleLine(registration, FORM_LIMITS.eventUrl),
        url: sanitizeSingleLine(url, FORM_LIMITS.eventUrl),
        description: sanitizeMultiLine(description, FORM_LIMITS.eventDescription),
      });
      trackUmamiEvent('Veranstaltung melden');
      setFeedback({
        ok: true,
        text: 'Vielen Dank! Dein Vorschlag wurde gespeichert (Status „prüfen“) und wird bald freigeschaltet.',
      });
      setTitle('');
      setClub('');
      setSchedule('');
      setDate('');
      setEndDate('');
      setCustomCity('');
      setLocation('');
      setPrice('');
      setTrainers('');
      setWebsite('');
      setRegistration('');
      setUrl('');
      setDescription('');
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text:
          err instanceof Error
            ? `Fehler beim Senden: ${err.message}`
            : 'Fehler beim Senden. Bitte versuche es später erneut.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="submit-event-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3 id="submit-modal-title" class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              Veranstaltung oder Kurs melden
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              Dein Vorschlag wird geprüft und anschließend im Live-Kalender freigeschaltet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Schließen"
            class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-title" class="block text-xs font-semibold mb-1">
                Titel der Veranstaltung / des Kurses *
              </label>
              <input
                type="text"
                id="ev-title"
                required
                maxLength={FORM_LIMITS.eventTitle}
                placeholder="z. B. WCS Social Dance"
                value={title}
                onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label for="ev-club" class="block text-xs font-semibold mb-1">
                Verein / Tanzschule / Organisator *
              </label>
              <input
                type="text"
                id="ev-club"
                required
                maxLength={FORM_LIMITS.eventClub}
                placeholder="z. B. SPOKUSA e.V."
                value={club}
                onInput={(e) => setClub((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-category" class="block text-xs font-semibold mb-1">
                Kategorie
              </label>
              <select
                id="ev-category"
                value={level}
                onChange={(e) => setLevel((e.target as HTMLSelectElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              >
                <option value="party">Party / Social</option>
                <option value="kurs">Kurs</option>
                <option value="workshop">Workshop</option>
                <option value="festival">Festival / Weekender</option>
                <option value="sonstiges">Sonstiges</option>
              </select>
            </div>
            <div>
              <label for="ev-schedule" class="block text-xs font-semibold mb-1">
                Uhrzeit / Rhythmus *
              </label>
              <input
                type="text"
                id="ev-schedule"
                required
                maxLength={FORM_LIMITS.eventSchedule}
                placeholder="z. B. 20:00 – 00:00 Uhr oder dienstags 19:30"
                value={schedule}
                onInput={(e) => setSchedule((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-date" class="block text-xs font-semibold mb-1">
                Startdatum (leer bei laufendem Kurs)
              </label>
              <input
                type="date"
                id="ev-date"
                value={date}
                onInput={(e) => setDate((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label for="ev-end-date" class="block text-xs font-semibold mb-1">
                Enddatum (optional, Mehrtages-Event)
              </label>
              <input
                type="date"
                id="ev-end-date"
                min={date || undefined}
                value={endDate}
                onInput={(e) => setEndDate((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-city" class="block text-xs font-semibold mb-1">
                Stadt / Region
              </label>
              <select
                id="ev-city"
                value={city}
                onChange={(e) => setCity((e.target as HTMLSelectElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              >
                {CITY_PRESETS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label for="ev-location" class="block text-xs font-semibold mb-1">
                Veranstaltungsort / Adresse
              </label>
              <input
                type="text"
                id="ev-location"
                maxLength={FORM_LIMITS.eventLocation}
                placeholder="z. B. Straße, PLZ, Stadt"
                value={location}
                onInput={(e) => setLocation((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          {isCustomCity && (
            <div>
              <label for="ev-custom-city" class="block text-xs font-semibold mb-1">
                Stadtname *
              </label>
              <input
                type="text"
                id="ev-custom-city"
                required
                maxLength={FORM_LIMITS.eventCity}
                placeholder="z. B. Lüneburg oder Paderborn"
                value={customCity}
                onInput={(e) => setCustomCity((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          )}

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-price" class="block text-xs font-semibold mb-1">
                Preis / Eintritt
              </label>
              <input
                type="text"
                id="ev-price"
                maxLength={FORM_LIMITS.eventPrice}
                placeholder="z. B. 10 € oder Vereinsmitgliedschaft"
                value={price}
                onInput={(e) => setPrice((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label for="ev-trainers" class="block text-xs font-semibold mb-1">
                Trainer*innen / DJs (optional)
              </label>
              <input
                type="text"
                id="ev-trainers"
                maxLength={FORM_LIMITS.eventTrainers}
                value={trainers}
                onInput={(e) => setTrainers((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-website" class="block text-xs font-semibold mb-1">
                Website-Link (optional)
              </label>
              <input
                type="url"
                id="ev-website"
                maxLength={FORM_LIMITS.eventUrl}
                placeholder="https://..."
                value={website}
                onInput={(e) => setWebsite((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label for="ev-registration" class="block text-xs font-semibold mb-1">
                Anmelde- / Ticket-Link (optional)
              </label>
              <input
                type="url"
                id="ev-registration"
                maxLength={FORM_LIMITS.eventUrl}
                placeholder="https://..."
                value={registration}
                onInput={(e) => setRegistration((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div>
            <label for="ev-url" class="block text-xs font-semibold mb-1">
              Weitere Quelle (z. B. Facebook-Post, optional)
            </label>
            <input
              type="url"
              id="ev-url"
              maxLength={FORM_LIMITS.eventUrl}
              placeholder="https://..."
              value={url}
              onInput={(e) => setUrl((e.target as HTMLInputElement).value)}
              class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
            />
          </div>

          <div>
            <div class="flex items-baseline justify-between gap-2 mb-1">
              <label for="ev-description" class="block text-xs font-semibold">
                Kurzbeschreibung
              </label>
              <span
                class={`text-[11px] tabular-nums ${
                  description.length >= FORM_LIMITS.eventDescription
                    ? 'text-wcsPink-600 dark:text-wcsPink-400 font-semibold'
                    : description.length >= FORM_LIMITS.eventDescription - 50
                      ? 'text-amber-600 dark:text-amber-400 font-semibold'
                      : 'text-wcsNavy-500 dark:text-slate-400'
                }`}
              >
                {description.length} / {FORM_LIMITS.eventDescription}
              </span>
            </div>
            <textarea
              id="ev-description"
              rows={3}
              maxLength={FORM_LIMITS.eventDescription}
              value={description}
              onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
              class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
            />
          </div>

          {feedback && (
            <div
              class={`text-xs font-semibold p-3 rounded-xl ${
                feedback.ok
                  ? 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-400/40'
                  : 'bg-red-500/15 text-red-700 dark:text-red-300 border border-red-400/40'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            class="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Wird gesendet...' : 'Vorschlag zur Prüfung einreichen'}
          </button>
        </form>
      </div>
    </div>
  );
}
