import { useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  FORM_LIMITS,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from '../lib/forms.ts';
import { ACTIVE_BRAND } from '../lib/config.ts';
import { getCurrentLocale, t } from '../lib/i18n.ts';

export function ImpressumSection() {
  const locale = getCurrentLocale();
  const usesUmami = Boolean(ACTIVE_BRAND.umamiWebsiteId);
  const hasWhatsappJoin = ACTIVE_BRAND.features.whatsappJoin;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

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
      trackUmamiEvent('Kontaktformular senden');
      setFeedback({
        ok: true,
        text: t('imprint.contactSuccess', locale),
      });
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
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

  const legalNoticeEn = t('imprint.legalNoticeEn', locale);

  return (
    <section
      id="impressum"
      class="py-12 sm:py-16 bg-wcsNavy-100 dark:bg-wcsNavy-950/80 border-t border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div class="space-y-1">
          <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
            {t('imprint.eyebrow', locale)}
          </span>
          <h2 class="text-2xl font-extrabold text-wcsNavy-900 dark:text-white">
            {t('imprint.heading', locale)}
          </h2>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Linke Spalte: Impressum & Datenschutz */}
          <div class="lg:col-span-7">
            <div class="h-full rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-6 space-y-4 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              <div>
                <h3 class="font-bold text-wcsNavy-900 dark:text-white mb-1">
                  {t('imprint.legalTitle', locale)}
                </h3>
                <p>
                  Rolf Kulemann
                  <br />
                  Passweg 3
                  <br />
                  30659 Hannover
                  <br />
                  {t('imprint.country', locale)}
                </p>
              </div>

              <div>
                <h3 class="font-bold text-wcsNavy-900 dark:text-white mb-1">
                  {t('imprint.liabilityTitle', locale)}
                </h3>
                <p>{t('imprint.liabilityBody', locale)}</p>
              </div>

              <div class="space-y-2 pt-2 border-t border-wcsNavy-200/80 dark:border-slate-700/70">
                <h3 class="font-bold text-wcsNavy-900 dark:text-white">
                  {t('imprint.privacyTitle', locale)}
                </h3>
                <p>
                  <strong class="text-wcsNavy-900 dark:text-slate-200">
                    {t('imprint.privacyFormsLabel', locale)}
                  </strong>{' '}
                  {hasWhatsappJoin
                    ? t('imprint.privacyFormsBody', locale)
                    : t('imprint.privacyFormsBodyNoWhatsApp', locale)}
                </p>
                <p>
                  <strong class="text-wcsNavy-900 dark:text-slate-200">
                    {usesUmami
                      ? t('imprint.privacyUmamiLabel', locale)
                      : t('imprint.privacyCloudflareLabel', locale)}
                  </strong>{' '}
                  {t('imprint.privacyUmamiBodyPre', locale)}
                  <em>{usesUmami ? 'Umami Analytics' : 'Cloudflare Web Analytics'}</em>
                  {usesUmami
                    ? t('imprint.privacyUmamiBodyMid', locale)
                    : t('imprint.privacyCloudflareBodyMid', locale)}
                  <strong>{t('imprint.privacyUmamiNoCookies', locale)}</strong>
                  {t('imprint.privacyUmamiBodyPost', locale)}
                </p>
                <p>
                  <strong class="text-wcsNavy-900 dark:text-slate-200">
                    {t('imprint.privacyMapsLabel', locale)}
                  </strong>{' '}
                  {t('imprint.privacyMapsBody', locale)}
                </p>
                {legalNoticeEn && (
                  <p class="pt-1 text-[11px] italic text-wcsNavy-500 dark:text-slate-400">
                    {legalNoticeEn}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Rechte Spalte: Kontaktformular */}
          <div class="lg:col-span-5">
            <div class="h-full rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4 shadow-sm">
              <div>
                <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  {t('imprint.contactTitle', locale)}
                </h3>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                  {t('imprint.contactSub', locale)}
                </p>
              </div>

              <form id="contact-form" onSubmit={handleSubmit} class="space-y-3">
                <div>
                  <label
                    for="contact-name"
                    class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
                  >
                    {t('imprint.contactName', locale)}
                  </label>
                  <input
                    type="text"
                    id="contact-name"
                    required
                    maxLength={FORM_LIMITS.contactName}
                    value={name}
                    onInput={(e) => setName((e.target as HTMLInputElement).value)}
                    class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
                  />
                </div>

                <div>
                  <label
                    for="contact-email"
                    class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
                  >
                    {t('imprint.contactEmail', locale)}
                  </label>
                  <input
                    type="email"
                    id="contact-email"
                    required
                    maxLength={FORM_LIMITS.contactEmail}
                    value={email}
                    onInput={(e) => setEmail((e.target as HTMLInputElement).value)}
                    class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-900 dark:text-slate-100 focus:outline-none focus:border-wcsPink-500"
                  />
                </div>

                <div>
                  <label
                    for="contact-subject"
                    class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
                  >
                    {t('imprint.contactSubject', locale)}
                  </label>
                  <input
                    type="text"
                    id="contact-subject"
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
                      for="contact-message"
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
                    id="contact-message"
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
                    id="contact-feedback"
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
                  id="contact-submit-btn"
                  disabled={submitting}
                  class="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-wcsNavy-800 hover:bg-wcsPink-500 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-600 text-white disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {submitting
                    ? t('imprint.contactSubmitting', locale)
                    : t('imprint.contactSubmit', locale)}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
