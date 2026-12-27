import { useEffect } from 'preact/hooks';
import { getCurrentLocale, getCurrentPublicLocale, pickPublic, t } from '../lib/i18n.ts';
import { ContactForm } from './ContactForm.tsx';

interface ContactModalProps {
  open: boolean;
  onClose: () => void;
  initialSubject?: string;
  trackingContext?: string;
}

export function ContactModal({
  open,
  onClose,
  initialSubject = '',
  trackingContext = 'Modal',
}: ContactModalProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      id="contact-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h3 id="contact-modal-title" class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              {t('imprint.contactTitle', locale)}
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
              {t('imprint.contactSub', locale)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickPublic(
              {
                de: 'Kontaktformular schließen',
                en: 'Close contact form',
                fr: 'Fermer le formulaire de contact',
                pl: 'Zamknij formularz kontaktowy',
              },
              pubLocale,
            )}
            class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer shrink-0"
          >
            ✕
          </button>
        </div>

        <ContactForm
          idPrefix="contact-modal"
          initialSubject={initialSubject}
          trackingContext={trackingContext}
        />
      </div>
    </div>
  );
}
