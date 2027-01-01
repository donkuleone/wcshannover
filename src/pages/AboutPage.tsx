import { useEffect, useState } from 'preact/hooks';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { BpmModal } from '../components/BpmModal';
import { ContactModal } from '../components/ContactModal.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { getCurrentPublicLocale, getLocalizedRoute, pickPublic } from '../lib/i18n.ts';
import { ABOUT_COPY, ABOUT_TAGLINE_EN } from '../lib/aboutCopy.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';

function CheckIcon() {
  return (
    <svg
      class="w-4 h-4 shrink-0 text-wcsPink-600 dark:text-wcsPink-400 mt-0.5"
      fill="none"
      stroke="currentColor"
      stroke-width="2.5"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

export function AboutPage() {
  const pubLocale = getCurrentPublicLocale();
  const locale = pubLocale === 'de' ? 'de' : 'en';
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [contactSubject, setContactSubject] = useState('');

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const openContactModal = (subject: string, position: 'Hero' | 'Footer') => {
    setContactSubject(subject);
    setContactModalOpen(true);
    trackUmamiEvent('About: Kontaktformular öffnen', { locale: pubLocale, position });
  };

  const copy = ABOUT_COPY[pubLocale];
  const dancersItems = copy.dancersItems;
  const organizerItems = copy.organizersItems;
  const principles = copy.principles;

  const openSubmitModal = (position: 'Hero' | 'Footer') => {
    setSubmitModalOpen(true);
    trackUmamiEvent('About: Änderung melden öffnen', { locale: pubLocale, position });
  };

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        isSubpage
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
      />

      <main class="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10 sm:space-y-12">
        {/* Hero */}
        <section class="text-center space-y-4 max-w-3xl mx-auto">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300 border border-wcsPink-200 dark:border-wcsPink-800">
            <svg
              class="w-3.5 h-3.5 shrink-0"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path stroke-linecap="round" d="M3 12h18M12 3a13 13 0 010 18M12 3a13 13 0 000 18" />
            </svg>
            {copy.badge}
          </span>

          <h1 class="text-3xl sm:text-5xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
            You are West Coast Swing
          </h1>

          <p class="text-base sm:text-lg font-semibold text-wcsPink-600 dark:text-wcsPink-400 tracking-tight">
            {ABOUT_TAGLINE_EN}
          </p>

          {pubLocale !== 'en' && (
            <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400 -mt-2">
              {copy.taglineLocalized}
            </p>
          )}

          <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto pt-1">
            {copy.lead}
          </p>

          <div class="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openContactModal('', 'Hero')}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 shadow-sm transition-colors cursor-pointer"
            >
              <svg
                class="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 7l9 6 9-6" />
              </svg>
              {pickPublic({
                de: 'Kontakt aufnehmen',
                en: 'Get in touch',
                fr: 'Nous contacter',
                pl: 'Skontaktuj się',
              }, locale)}
            </button>
            <button
              type="button"
              onClick={() => openSubmitModal('Hero')}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {pickPublic({
                de: 'Änderung / Event melden',
                en: 'Report update or event',
                fr: 'Signaler une mise à jour / un événement',
                pl: 'Zgłoś zmianę / wydarzenie',
              }, locale)}
            </button>
          </div>
        </section>

        {/* Auf einen Blick: Tänzer:innen & Veranstalter:innen */}
        <section class="space-y-4">
          <div class="text-center space-y-1">
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white">
              {copy.overviewHeading}
            </h2>
            <p class="text-sm text-wcsNavy-500 dark:text-slate-400">
              {copy.overviewSubtitle}
            </p>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Für Tänzer:innen */}
            <div class="flex flex-col gap-5 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm">
              <div class="flex items-center gap-3 pb-4 border-b border-wcsNavy-200/80 dark:border-slate-700/80">
                <div class="w-10 h-10 rounded-xl bg-wcsPink-50 dark:bg-wcsPink-900/40 border border-wcsPink-200 dark:border-wcsPink-800 text-wcsPink-600 dark:text-wcsPink-400 flex items-center justify-center shrink-0">
                  <svg
                    class="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <circle cx="9" cy="8" r="3" />
                    <path stroke-linecap="round" d="M3 19a6 6 0 0112 0" />
                    <circle cx="17" cy="9" r="2.5" />
                    <path stroke-linecap="round" d="M16 14a4.5 4.5 0 015 4.5" />
                  </svg>
                </div>
                <div>
                  <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">
                    {copy.dancersHeading}
                  </h3>
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    {copy.dancersSubtitle}
                  </p>
                </div>
              </div>
              <ul class="space-y-3.5">
                {dancersItems.map((item) => (
                  <li key={item.title} class="flex items-start gap-2.5">
                    <CheckIcon />
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-wcsNavy-900 dark:text-white leading-snug">
                        {item.title}
                      </div>
                      <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400 leading-relaxed mt-0.5">
                        {item.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <div class="mt-auto pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                <a
                  href={getLocalizedRoute('planer', locale)}
                  class="inline-flex items-center gap-1.5 text-sm font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  {pickPublic({
                    de: 'Event-Planer, Merkliste & Jahres-Timeline →',
                    en: 'Event Planner, watchlist & year timeline →',
                    fr: 'Planificateur, favoris & frise annuelle →',
                    pl: 'Planer wydarzeń, ulubione i oś roku →',
                  }, locale)}
                </a>
              </div>
            </div>

            {/* Für Veranstalter:innen */}
            <div class="flex flex-col gap-5 rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 shadow-sm">
              <div class="flex items-center gap-3 pb-4 border-b border-wcsNavy-200/80 dark:border-slate-700/80">
                <div class="w-10 h-10 rounded-xl bg-wcsPink-50 dark:bg-wcsPink-900/40 border border-wcsPink-200 dark:border-wcsPink-800 text-wcsPink-600 dark:text-wcsPink-400 flex items-center justify-center shrink-0">
                  <svg
                    class="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <rect x="3" y="5" width="18" height="16" rx="2" />
                    <path stroke-linecap="round" d="M16 3v4M8 3v4M3 10h18" />
                  </svg>
                </div>
                <div>
                  <h3 class="text-base font-bold text-wcsNavy-900 dark:text-white">
                    {pickPublic({
                      de: 'Für Veranstalter:innen',
                      en: 'For event organizers',
                      fr: 'Pour les organisateurs',
                      pl: 'Dla organizatorów',
                    }, locale)}
                  </h3>
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    {pickPublic({
                      de: 'Entlastung statt zusätzlicher Plattform-Pflicht',
                      en: 'Relief without another platform to manage',
                      fr: 'Un allègement, sans plateforme de plus à gérer',
                      pl: 'Odciążenie zamiast kolejnej platformy do obsługi',
                    }, locale)}
                  </p>
                </div>
              </div>
              <ul class="space-y-3.5">
                {organizerItems.map((item) => (
                  <li key={item.title} class="flex items-start gap-2.5">
                    <CheckIcon />
                    <div class="min-w-0">
                      <div class="text-sm font-semibold text-wcsNavy-900 dark:text-white leading-snug">
                        {item.title}
                      </div>
                      <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400 leading-relaxed mt-0.5">
                        {item.text}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <div class="mt-auto pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
                <a
                  href={getLocalizedRoute('forOrganizers', locale)}
                  class="inline-flex items-center gap-1.5 text-sm font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
                >
                  {pickPublic({
                    de: 'Integrations-Guide: Deep-Link & Embed-Code →',
                    en: 'Integration guide: deep link & embed code →',
                    fr: 'Guide d’intégration : lien direct & code Embed →',
                    pl: 'Poradnik integracji: link bezpośredni i kod Embed →',
                  }, locale)}
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Grundsätze */}
        <section class="space-y-4">
          <h2 class="text-xs font-bold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400 text-center">
            {pickPublic({
              de: 'Unsere Grundsätze – keine versteckten Haken',
              en: 'Our principles – no hidden catch',
              fr: 'Nos principes – aucun piège caché',
              pl: 'Nasze zasady – żadnych ukrytych haczyków',
            }, locale)}
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {principles.map((item) => (
              <div
                key={item.title}
                class="rounded-xl bg-wcsNavy-50/90 dark:bg-wcsNavy-800/80 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-1.5"
              >
                <div class="text-sm font-bold text-wcsNavy-900 dark:text-white">{item.title}</div>
                <p class="text-xs text-wcsNavy-500 dark:text-slate-400 leading-relaxed">
                  {item.text}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Finanzierung & Transparenz */}
        <section class="rounded-2xl bg-wcsPink-50 dark:bg-wcsPink-900/25 border border-wcsPink-200 dark:border-wcsPink-800/70 p-6 sm:p-7 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-700 dark:text-wcsPink-300">
                {pickPublic({
                  de: 'Finanzierung & Transparenz',
                  en: 'Funding & transparency',
                  fr: 'Financement & transparence',
                  pl: 'Finansowanie i przejrzystość',
                }, locale)}
              </div>
              <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white mt-0.5">
                {pickPublic({
                  de: 'Kein Start-up, kein Geschäftsmodell',
                  en: 'Not a startup, not a business model',
                  fr: 'Pas une start-up, pas un modèle commercial',
                  pl: 'To nie start-up i nie model biznesowy',
                }, locale)}
              </h2>
            </div>
            <span class="text-xs font-semibold px-3 py-1 rounded-full bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/60 dark:text-wcsPink-300">
              {pickPublic({
                de: 'Aktuell: 0 € Gebühren',
                en: 'Currently: €0 fees',
                fr: 'Actuellement : 0 € de frais',
                pl: 'Obecnie: 0 € opłat',
              }, locale)}
            </span>
          </div>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {pickPublic({
              de: 'sugarpush.dance entsteht in der Freizeit und läuft aktuell bewusst schlank auf kostenloser bzw. minimaler Infrastruktur – deshalb gibt es auch keinen Zahlungs-Button. Sollten durch Wachstum spürbare Fixkosten entstehen (Server, Datenbank, Mail-Versand für Ticket-Alarme), setzen wir nicht auf Paywalls oder Werbung, sondern auf transparente Kostendeckung aus der Community – offen aufgeschlüsselt und ohne Dauer-Aufrufe, sobald eine Periode gedeckt ist.',
              en: 'sugarpush.dance is built in spare time and intentionally runs lean on free or minimal infrastructure – which is why there is no payment button today. If real running costs grow (servers, database, email delivery for ticket alerts), we’ll rely on transparent community cost-sharing rather than paywalls or ads – openly itemized and paused once a period is covered.',
              fr: 'sugarpush.dance est développé sur notre temps libre et tourne volontairement sur une infrastructure gratuite ou minimale – d’où l’absence de bouton de paiement aujourd’hui. Si la croissance entraîne des coûts fixes réels (serveurs, base de données, envoi d’e-mails pour les alertes billets), nous miserons sur une participation communautaire transparente plutôt que sur des paywalls ou de la publicité – détaillée ouvertement et mise en pause dès que la période est couverte.',
              pl: 'sugarpush.dance powstaje w wolnym czasie i celowo działa lekko na darmowej lub minimalnej infrastrukturze – dlatego nie ma tu przycisku płatności. Jeśli rozwój przyniesie realne koszty stałe (serwery, baza danych, wysyłka e-maili dla alertów biletowych), postawimy na przejrzyste wsparcie społeczności zamiast paywalli czy reklam – jawnie rozpisane i wstrzymane po pokryciu danego okresu.',
            }, locale)}
          </p>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div class="rounded-xl bg-wcsNavy-50/90 dark:bg-wcsNavy-800/80 border border-wcsPink-200/80 dark:border-wcsPink-800/60 p-3.5 space-y-1">
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-700 dark:text-wcsPink-300">
                {pickPublic({
                  de: 'Heute · ~2 €/Mo.',
                  en: 'Today · ~€2/mo',
                  fr: 'Aujourd’hui · ~2 €/mois',
                  pl: 'Dziś · ~2 €/mies.',
                }, locale)}
              </div>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic({
                  de: 'Nur die Domain. Hosting, Datenbank und Dateien laufen im kostenlosen Rahmen.',
                  en: 'Just the domain. Hosting, database, and assets stay within free tiers.',
                  fr: 'Uniquement le nom de domaine. L’hébergement, la base de données et les fichiers restent dans les offres gratuites.',
                  pl: 'Tylko domena. Hosting, baza danych i pliki mieszczą się w darmowych limitach.',
                }, locale)}
              </p>
            </div>
            <div class="rounded-xl bg-wcsNavy-50/90 dark:bg-wcsNavy-800/80 border border-wcsPink-200/80 dark:border-wcsPink-800/60 p-3.5 space-y-1">
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-700 dark:text-wcsPink-300">
                {pickPublic({
                  de: 'Aktive Nutzung · ~5–25 €/Mo.',
                  en: 'Active growth · ~€5–25/mo',
                  fr: 'Usage actif · ~5–25 €/mois',
                  pl: 'Aktywny wzrost · ~5–25 €/mies.',
                }, locale)}
              </div>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic({
                  de: 'Erst sobald Ticket-Alarme und Mail-Versand das Tageslimit (100 Mails/Tag) erreichen.',
                  en: 'Only once ticket alerts and emails hit the daily cap (100 emails/day).',
                  fr: 'Seulement lorsque les alertes billets et les e-mails atteignent la limite quotidienne (100 e-mails/jour).',
                  pl: 'Dopiero gdy alerty biletowe i e-maile przekroczą dzienny limit (100 wiadomości/dzień).',
                }, locale)}
              </p>
            </div>
            <div class="rounded-xl bg-wcsNavy-50/90 dark:bg-wcsNavy-800/80 border border-wcsPink-200/80 dark:border-wcsPink-800/60 p-3.5 space-y-1">
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-700 dark:text-wcsPink-300">
                {pickPublic({
                  de: 'EU- bis weltweit · ~25–90 €/Mo.',
                  en: 'EU to worldwide · ~€25–90/mo',
                  fr: 'Europe & monde · ~25–90 €/mois',
                  pl: 'Europa i świat · ~25–90 €/mies.',
                }, locale)}
              </div>
              <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
                {pickPublic({
                  de: 'Selbst wenn die aktive internationale Szene regelmäßig Events, Alarme und Tickets nutzt – vor allem getrieben vom E-Mail-Volumen.',
                  en: 'Even if the active international scene regularly uses events, alerts, and transfers – mainly driven by email volume.',
                  fr: 'Même si la scène internationale utilise régulièrement les événements, alertes et reventes – principalement lié au volume d’e-mails.',
                  pl: 'Nawet gdy aktywna scena międzynarodowa regularnie korzysta z wydarzeń, alertów i biletów – głównie z powodu liczby e-maili.',
                }, locale)}
              </p>
            </div>
          </div>
        </section>

        {/* Ruhiger Kontakt-Abschluss */}
        <section class="text-center space-y-3 pb-2">
          <p class="text-sm font-semibold text-wcsNavy-800 dark:text-slate-200">
            {pickPublic({
              de: 'Fragen, Event-Hinweis oder einfach Feedback?',
              en: 'Questions, event tip, or feedback?',
              fr: 'Des questions, un événement à signaler ou un retour ?',
              pl: 'Pytania, wskazówka o wydarzeniu albo feedback?',
            }, locale)}
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => openContactModal('', 'Footer')}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 shadow-sm transition-colors cursor-pointer"
            >
              <svg
                class="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path stroke-linecap="round" stroke-linejoin="round" d="M3 7l9 6 9-6" />
              </svg>
              {pickPublic({
                de: 'Kontakt aufnehmen',
                en: 'Get in touch',
                fr: 'Nous contacter',
                pl: 'Skontaktuj się',
              }, locale)}
            </button>
            <button
              type="button"
              onClick={() => openSubmitModal('Footer')}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {pickPublic({
                de: 'Änderung / Event melden',
                en: 'Report update or event',
                fr: 'Signaler une mise à jour / un événement',
                pl: 'Zgłoś zmianę / wydarzenie',
              }, locale)}
            </button>
          </div>
        </section>
      </main>

      <Footer isSubpage />

      <SubmitEventModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
      />
      <BpmModal
        open={bpmModalOpen}
        onClose={() => setBpmModalOpen(false)}
      />
      <ContactModal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        initialSubject={contactSubject}
        trackingContext="About-Modal"
      />
    </div>
  );
}
