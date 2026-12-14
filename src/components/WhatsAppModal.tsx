import { useEffect, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import { postToWebApp } from '../lib/forms.ts';

interface WhatsAppModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * WhatsApp-Beitrittsanfrage (bewusst kein öffentlicher Einladungslink – GEMINI.md Tabu #8).
 */
export function WhatsAppModal({ open, onClose }: WhatsAppModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [club, setClub] = useState('');
  const [note, setNote] = useState('');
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

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    setSubmitting(true);
    setFeedback(null);
    try {
      await postToWebApp({
        action: 'whatsapp_join',
        sheet: 'WhatsApp',
        name: name.trim(),
        phone: phone.trim(),
        club: club.trim(),
        note: note.trim(),
      });
      trackUmamiEvent('WhatsApp-Beitritt senden');
      setFeedback({
        ok: true,
        text: 'Anfrage eingegangen! Ein Admin fügt dich zeitnah zur WhatsApp-Community hinzu.',
      });
      setName('');
      setPhone('');
      setClub('');
      setNote('');
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text:
          err instanceof Error
            ? `Senden fehlgeschlagen: ${err.message}`
            : 'Senden fehlgeschlagen. Bitte versuche es später erneut.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      id="whatsapp-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whatsapp-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm"
    >
      <div class="w-full max-w-md rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-6 space-y-4">
        <div class="flex items-center justify-between gap-2">
          <div>
            <h3
              id="whatsapp-modal-title"
              class="text-lg font-extrabold text-wcsNavy-900 dark:text-white"
            >
              WhatsApp-Community beitreten
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              Zum Schutz vor Spam erfolgt die Aufnahme manuell durch die Community-Admins.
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

        <form id="whatsapp-join-form" onSubmit={handleSubmit} class="space-y-3">
          <div>
            <label for="wa-name" class="block text-xs font-semibold mb-1">
              Dein Name *
            </label>
            <input
              type="text"
              id="wa-name"
              required
              value={name}
              onInput={(e) => setName((e.target as HTMLInputElement).value)}
              class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label for="wa-phone" class="block text-xs font-semibold mb-1">
              Mobilnummer (für WhatsApp) *
            </label>
            <input
              type="tel"
              id="wa-phone"
              required
              placeholder="z. B. +49 170 1234567"
              value={phone}
              onInput={(e) => setPhone((e.target as HTMLInputElement).value)}
              class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label for="wa-club" class="block text-xs font-semibold mb-1">
              Verein / Tanzschule / Erfahrung (optional)
            </label>
            <input
              type="text"
              id="wa-club"
              placeholder="z. B. Einsteiger oder SPOKUSA"
              value={club}
              onInput={(e) => setClub((e.target as HTMLInputElement).value)}
              class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
            />
          </div>

          <div>
            <label for="wa-note" class="block text-xs font-semibold mb-1">
              Kurze Nachricht (optional)
            </label>
            <textarea
              id="wa-note"
              rows={2}
              value={note}
              onInput={(e) => setNote((e.target as HTMLTextAreaElement).value)}
              class="w-full px-3.5 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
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
            class="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-60 transition-colors cursor-pointer"
          >
            {submitting ? 'Wird gesendet...' : 'Beitrittsanfrage absenden'}
          </button>
        </form>
      </div>
    </div>
  );
}
