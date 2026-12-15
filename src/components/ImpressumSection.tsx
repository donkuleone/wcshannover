import { useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  FORM_LIMITS,
  postToWebApp,
  sanitizeMultiLine,
  sanitizeSingleLine,
} from '../lib/forms.ts';

export function ImpressumSection() {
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
        text: 'Vielen Dank! Deine Nachricht wurde erfolgreich versendet.',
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
            ? `Senden fehlgeschlagen: ${err.message}`
            : 'Senden fehlgeschlagen. Bitte versuche es später erneut.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      id="impressum"
      class="py-12 sm:py-16 bg-wcsNavy-100 dark:bg-wcsNavy-950/80 border-t border-wcsNavy-200 dark:border-slate-800 scroll-mt-24"
    >
      <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div class="space-y-1">
          <span class="text-xs font-bold uppercase tracking-wider text-wcsPink-500">
            Rechtliches &amp; Transparenz
          </span>
          <h2 class="text-2xl font-extrabold text-wcsNavy-900 dark:text-white">
            Impressum &amp; Kontakt
          </h2>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Linke Spalte: Impressum & Datenschutz */}
          <div class="lg:col-span-7">
            <div class="h-full rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-6 space-y-4 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
              <div>
                <h3 class="font-bold text-wcsNavy-900 dark:text-white mb-1">
                  Angaben &amp; redaktionell Verantwortlicher gemäß § 5 DDG und § 18 Abs. 2 MStV
                </h3>
                <p>
                  Rolf Kulemann
                  <br />
                  Passweg 3
                  <br />
                  30659 Hannover
                </p>
              </div>

              <div>
                <h3 class="font-bold text-wcsNavy-900 dark:text-white mb-1">
                  Haftung für Veranstaltungsinhalte &amp; Links
                </h3>
                <p>
                  Alle Termine, Kurse und Workshops werden sorgfältig aus öffentlichen Vereins-,
                  Tanzschul- und Community-Ankündigungen zusammengetragen. Alle Angaben erfolgen
                  ohne Gewähr – verbindlich sind stets die Informationen auf den verlinkten Seiten
                  der jeweiligen Veranstalter.
                </p>
              </div>

              <div class="space-y-2 pt-2 border-t border-wcsNavy-200/80 dark:border-slate-700/70">
                <h3 class="font-bold text-wcsNavy-900 dark:text-white">Datenschutz</h3>
                <p>
                  <strong class="text-wcsNavy-900 dark:text-slate-200">
                    Formulare &amp; Kontaktanfragen:
                  </strong>{' '}
                  Wenn du freiwillig ein Formular absendest (Veranstaltung melden,
                  WhatsApp-Beitritt oder Kontaktformular), werden deine eingegebenen Daten
                  ausschließlich zur Bearbeitung deiner Anfrage verarbeitet. Die technische
                  Übermittlung und Speicherung erfolgt über Dienste der Google Ireland Limited.
                </p>
                <p>
                  <strong class="text-wcsNavy-900 dark:text-slate-200">
                    Zugriffsstatistiken (Umami):
                  </strong>{' '}
                  Zur datensparsamen Reichweitenmessung nutzt diese Webseite <em>Umami Analytics</em>
                  . Dabei werden <strong>keine Cookies</strong> gesetzt und keine personenbezogenen
                  Nutzerprofile erstellt; es werden lediglich anonymisierte, aggregierte
                  Nutzungsdaten (z.&nbsp;B. Seitenaufrufe, Gerätetyp und verweisende Webseite)
                  erfasst.
                </p>
                <p>
                  <strong class="text-wcsNavy-900 dark:text-slate-200">
                    Interaktive Karte &amp; Google Maps:
                  </strong>{' '}
                  Zur Anzeige der regionalen Veranstaltungskarte werden Kartenkacheln über
                  OpenStreetMap geladen. Über die Schaltflächen „Google Maps“ bzw. „Route“ verlässt
                  du diese Webseite und wechselst direkt zum externen Dienst Google Maps.
                </p>
              </div>
            </div>
          </div>

          {/* Rechte Spalte: Kontaktformular */}
          <div class="lg:col-span-5">
            <div class="h-full rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4 shadow-sm">
              <div>
                <h3 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                  Direkte Nachricht senden
                </h3>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
                  Fragen, Korrekturen zu einem Termin oder Anregungen zur Seite? Schreib uns gerne
                  direkt.
                </p>
              </div>

              <form id="contact-form" onSubmit={handleSubmit} class="space-y-3">
                <div>
                  <label
                    for="contact-name"
                    class="block text-xs font-semibold text-wcsNavy-800 dark:text-slate-300 mb-1"
                  >
                    Dein Name *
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
                    Deine E-Mail-Adresse *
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
                    Betreff
                  </label>
                  <input
                    type="text"
                    id="contact-subject"
                    maxLength={FORM_LIMITS.contactSubject}
                    placeholder="z. B. Termin-Korrektur oder Frage"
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
                      Nachricht *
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
                  {submitting ? 'Wird gesendet...' : 'Nachricht absenden'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
