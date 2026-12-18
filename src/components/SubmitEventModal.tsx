import { useEffect, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  FORM_LIMITS,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from '../lib/forms.ts';
import { normalizeKey } from '../lib/geo.ts';
import { getCurrentLocale, t } from '../lib/i18n.ts';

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
  const locale = getCurrentLocale();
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
        text: t('submit.success', locale),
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
            ? t('submit.errorWithMsg', locale, { msg: err.message })
            : t('submit.errorFallback', locale),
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
              {t('submit.title', locale)}
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {t('submit.subtitle', locale)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close', locale)}
            class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
          >
            ✕
          </button>
        </div>

        <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-title" class="block text-xs font-semibold mb-1">
                {t('submit.evTitle', locale)}
              </label>
              <input
                type="text"
                id="ev-title"
                required
                maxLength={FORM_LIMITS.eventTitle}
                placeholder={t('submit.evTitlePlaceholder', locale)}
                value={title}
                onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label for="ev-club" class="block text-xs font-semibold mb-1">
                {t('submit.evClub', locale)}
              </label>
              <input
                type="text"
                id="ev-club"
                required
                maxLength={FORM_LIMITS.eventClub}
                placeholder={t('submit.evClubPlaceholder', locale)}
                value={club}
                onInput={(e) => setClub((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-category" class="block text-xs font-semibold mb-1">
                {t('submit.evCategory', locale)}
              </label>
              <select
                id="ev-category"
                value={level}
                onChange={(e) => setLevel((e.target as HTMLSelectElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              >
                <option value="party">{t('submit.cat.party', locale)}</option>
                <option value="kurs">{t('submit.cat.kurs', locale)}</option>
                <option value="workshop">{t('submit.cat.workshop', locale)}</option>
                <option value="festival">{t('submit.cat.festival', locale)}</option>
                <option value="sonstiges">{t('submit.cat.sonstiges', locale)}</option>
              </select>
            </div>
            <div>
              <label for="ev-schedule" class="block text-xs font-semibold mb-1">
                {t('submit.evSchedule', locale)}
              </label>
              <input
                type="text"
                id="ev-schedule"
                required
                maxLength={FORM_LIMITS.eventSchedule}
                placeholder={t('submit.evSchedulePlaceholder', locale)}
                value={schedule}
                onInput={(e) => setSchedule((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-date" class="block text-xs font-semibold mb-1">
                {t('submit.evDate', locale)}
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
                {t('submit.evEndDate', locale)}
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
                {t('submit.evCity', locale)}
              </label>
              <select
                id="ev-city"
                value={city}
                onChange={(e) => setCity((e.target as HTMLSelectElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              >
                {CITY_PRESETS.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.key === 'sonstige' ? t('submit.evCityOther', locale) : c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label for="ev-location" class="block text-xs font-semibold mb-1">
                {t('submit.evLocation', locale)}
              </label>
              <input
                type="text"
                id="ev-location"
                maxLength={FORM_LIMITS.eventLocation}
                placeholder={t('submit.evLocationPlaceholder', locale)}
                value={location}
                onInput={(e) => setLocation((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          </div>

          {isCustomCity && (
            <div>
              <label for="ev-custom-city" class="block text-xs font-semibold mb-1">
                {t('submit.evCustomCity', locale)}
              </label>
              <input
                type="text"
                id="ev-custom-city"
                required
                maxLength={FORM_LIMITS.eventCity}
                placeholder={t('submit.evCustomCityPlaceholder', locale)}
                value={customCity}
                onInput={(e) => setCustomCity((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
          )}

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label for="ev-price" class="block text-xs font-semibold mb-1">
                {t('submit.evPrice', locale)}
              </label>
              <input
                type="text"
                id="ev-price"
                maxLength={FORM_LIMITS.eventPrice}
                placeholder={t('submit.evPricePlaceholder', locale)}
                value={price}
                onInput={(e) => setPrice((e.target as HTMLInputElement).value)}
                class="w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
              />
            </div>
            <div>
              <label for="ev-trainers" class="block text-xs font-semibold mb-1">
                {t('submit.evTrainers', locale)}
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
                {t('submit.evWebsite', locale)}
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
                {t('submit.evRegistration', locale)}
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
              {t('submit.evUrl', locale)}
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
                {t('submit.evDescription', locale)}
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
            {submitting ? t('submit.submittingBtn', locale) : t('submit.submitBtn', locale)}
          </button>
        </form>
      </div>
    </div>
  );
}
