import { ACTIVE_BRAND } from '../lib/config.ts';
import { getCurrentLocale, t } from '../lib/i18n.ts';
import { ContactForm } from './ContactForm.tsx';

export function ImpressumSection() {
  const locale = getCurrentLocale();
  const usesUmami = Boolean(ACTIVE_BRAND.umamiWebsiteId);
  const hasWhatsappJoin = ACTIVE_BRAND.features.whatsappJoin;
  const hasTournamentInsights = ACTIVE_BRAND.features.tournamentInsights;

  const legalNoticeEn = t('imprint.legalNoticeEn', locale);

  return (
    <section
      id="impressum"
      class="py-12 sm:py-16 bg-wcsNavy-100 dark:bg-wcsNavy-950/80 border-t border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div class="space-y-1">
          <span class="text-xs font-semibold text-wcsPink-500">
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
                {hasTournamentInsights && (
                  <p>
                    <strong class="text-wcsNavy-900 dark:text-slate-200">
                      {t('imprint.privacyResultsLabel', locale)}
                    </strong>{' '}
                    {t('imprint.privacyResultsBody', locale)}
                  </p>
                )}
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

              <ContactForm idPrefix="contact" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
