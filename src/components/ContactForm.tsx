import { useEffect, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  FORM_LIMITS,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from '../lib/forms.ts';
import { getCurrentLocale, t } from '../lib/i18n.ts';

interface ContactFormProps {
  /** Präfix für HTML-IDs (Standard: 'contact', erhält bestehende IDs unter #impressum). */
  idPrefix?: string;
  /** Optionaler vorausgefüllter Betreff (z. B. beim Öffnen aus einem Hero-CTA). */
  initialSubject?: string;
  /** Optionaler Callback nach erfolgreichem Versand. */
  onSuccess?: () => void;
  /** Umami-Kontext für Nachvollziehbarkeit (z. B. 'Impressum' oder 'About-Modal'). */
  trackingContext?: string;
}

export function ContactForm({
  idPrefix = 'contact',
  initialSubject = '',
  onSuccess,
  trackingContext,
}: ContactFormProps) {
  const locale = getCurrentLocale();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState(initialSubject);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    setSubject(initialSubject);
  }, [initialSubject]);

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    const cleanName = sanitizeSingleLine(name, FORM_LIMITS.contactName);
    const cleanEmail = sanitizeSingleLine(email, FORM_LIMITS.contactEmail);
    const cleanMessage = sanitizeMultiLine(message, FORM_LIMITS.contactMessage);
    if (!cleanName || !cleanEmail || !cleanMessage) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await postToWebApp({
        action: 'contact_message',
        name: cleanName,
        email: cleanEmail,
        subject: sanitizeSingleLine(subject, FORM_LIMITS.contactSubject),
        message: cleanMessage,
      });
      trackUmamiEvent(
        'Kontaktformular senden',
        trackingContext ? { quelle: trackingContext } : undefined,
      );
      setFeedback({
        ok: true,
        text: t('imprint.contactSuccess', locale),
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
      onSuccess?.();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text:
          err instanceof Error
            ? t('imprint.contactErrorWithMsg', locale, { msg: err.message })
            : t('imprint.contactErrorFallback', locale),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form id={`${idPrefix}-form`} onSubmit={handleSubmit} class="space-y-3">
      <div>
        <label
          for={`${idPrefix}-name`}
          class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
        >
          {t('imprint.contactName', locale)}
        </label>
        <input
          type="text"
          id={`${idPrefix}-name`}
          required
          maxLength={FORM_LIMITS.contactName}
          value={name}
          onInput={(e) => setName((e.target as HTMLInputElement).value)}
          class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
        />
      </div>

      <div>
        <label
          for={`${idPrefix}-email`}
          class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
        >
          {t('imprint.contactEmail', locale)}
        </label>
        <input
          type="email"
          id={`${idPrefix}-email`}
          required
          maxLength={FORM_LIMITS.contactEmail}
          value={email}
          onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
          class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
        />
      </div>

      <div>
        <label
          for={`${idPrefix}-subject`}
          class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
        >
          {t('imprint.contactSubject', locale)}
        </label>
        <input
          type="text"
          id={`${idPrefix}-subject`}
          maxLength={FORM_LIMITS.contactSubject}
          placeholder={t('imprint.contactSubjectPlaceholder', locale)}
          value={subject}
          onInput={(e) => setSubject((e.target as HTMLInputElement).value)}
          class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 placeholder-wcsNavy-500/70 dark:placeholder-slate-400 focus:outline-none focus:border-wcsPink-500"
        />
      </div>

      <div>
        <div class="flex items-baseline justify-between gap-2 mb-1">
          <label
            for={`${idPrefix}-message`}
            class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300"
          >
            {t('imprint.contactMessage', locale)}
          </label>
          <span
            class={`text-[11px] tabular-nums ${
              message.length >= FORM_LIMITS.contactMessage
                ? 'text-wcsPink-600 dark:text-wcsPink-400 font-semibold'
                : message.length >= FORM_LIMITS.contactMessage - 50
                  ? 'text-amber-600 dark:text-amber-400 font-semibold'
                  : 'text-wcsNavy-500 dark:text-slate-400'
            }`}
          >
            {message.length} / {FORM_LIMITS.contactMessage}
          </span>
        </div>
        <textarea
          id={`${idPrefix}-message`}
          rows={3}
          required
          maxLength={FORM_LIMITS.contactMessage}
          value={message}
          onInput={(e) => setMessage((e.target as HTMLTextAreaElement).value)}
          class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
        />
      </div>

      {feedback && (
        <div
          id={`${idPrefix}-feedback`}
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
        id={`${idPrefix}-submit-btn`}
        disabled={submitting}
        class="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-wcsNavy-800 hover:bg-wcsPink-500 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-600 text-white disabled:opacity-60 transition-colors cursor-pointer"
      >
        {submitting
          ? t('imprint.contactSubmitting', locale)
          : t('imprint.contactSubmit', locale)}
      </button>
    </form>
  );
}
