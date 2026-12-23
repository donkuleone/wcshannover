import { useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal';
import { ContactModal } from '../components/ContactModal.tsx';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import {
  OrganizerMockupLightbox,
  OrganizerSiteMockupPreviewCard,
  type OrganizerMockupId,
} from '../components/OrganizerSiteMockups';
import { SubmitEventModal } from '../components/SubmitEventModal';
import { getCurrentLocale } from '../lib/i18n.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

const DEFAULT_EVENT_ID = 'ev-wsdc-dtownswing-jun27';
const DEFAULT_EVENT_URL_DE =
  'https://sugarpush.dance/de/events/2027-06-10-d-townswing-2027-wsdc-registry-event-duesseldorf-xc8wmp/#board';
const DEFAULT_EVENT_URL_EN =
  'https://sugarpush.dance/events/2027-06-10-d-townswing-2027-wsdc-registry-event-duesseldorf-xc8wmp/#board';

function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignorieren
    }
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-50 dark:bg-wcsNavy-800 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 transition-colors cursor-pointer shrink-0"
    >
      {copied ? copiedLabel : label}
    </button>
  );
}

export function ForOrganizersPage() {
  const locale = getCurrentLocale();
  const isDe = locale === 'de';
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [activeMockup, setActiveMockup] = useState<OrganizerMockupId | null>(null);

  const [eventId, setEventId] = useState(DEFAULT_EVENT_ID);
  const [eventUrl, setEventUrl] = useState(isDe ? DEFAULT_EVENT_URL_DE : DEFAULT_EVENT_URL_EN);
  const [embedLang, setEmbedLang] = useState<'de' | 'en'>(isDe ? 'de' : 'en');
  const [embedTheme, setEmbedTheme] = useState<'auto' | 'light' | 'dark'>('auto');
  const [embedLimit, setEmbedLimit] = useState('3');
  const [nudgeShow, setNudgeShow] = useState<'all' | 'tickets' | 'partners'>('all');
  const [nudgeMin, setNudgeMin] = useState('1');

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  const cleanEventId = eventId.trim() || DEFAULT_EVENT_ID;
  const cleanEventUrl = eventUrl.trim() || (embedLang === 'de' ? DEFAULT_EVENT_URL_DE : DEFAULT_EVENT_URL_EN);
  const cleanLimit = /^\d+$/.test(embedLimit.trim()) ? embedLimit.trim() : '3';

  const webComponentSnippet = useMemo(
    () => `<script src="https://sugarpush.dance/embed/board.js" async></script>
<sugarpush-board
  event-id="${cleanEventId}"
  event-url="${cleanEventUrl}"
  lang="${embedLang}"
  theme="${embedTheme}"
  limit="${cleanLimit}"
></sugarpush-board>`,
    [cleanEventId, cleanEventUrl, embedLang, embedTheme, cleanLimit],
  );

  const divLoaderSnippet = useMemo(
    () => `<div
  data-sugarpush-board
  data-event-id="${cleanEventId}"
  data-event-url="${cleanEventUrl}"
  data-lang="${embedLang}"
  data-theme="${embedTheme}"
  data-limit="${cleanLimit}"
></div>
<script src="https://sugarpush.dance/embed/board.js" async></script>`,
    [cleanEventId, cleanEventUrl, embedLang, embedTheme, cleanLimit],
  );

  const cleanNudgeMin = /^\d+$/.test(nudgeMin.trim()) && Number(nudgeMin.trim()) > 0 ? nudgeMin.trim() : '1';

  const nudgeSnippet = useMemo(
    () => `<script src="https://sugarpush.dance/embed/board.js" async></script>
<sugarpush-board
  mode="nudge"
  show="${nudgeShow}"
  min="${cleanNudgeMin}"
  event-id="${cleanEventId}"
  event-url="${cleanEventUrl}"
  lang="${embedLang}"
  theme="${embedTheme}"
></sugarpush-board>`,
    [nudgeShow, cleanNudgeMin, cleanEventId, cleanEventUrl, embedLang, embedTheme],
  );

  const mailTemplate = isDe
    ? `Auf der Warteliste oder Ticket abzugeben?\nHier findet ihr unsere sachliche Community-Pinnwand (Bezahlung & Umschreibung bleiben komplett bei uns):\n${cleanEventUrl}`
    : `On the waitlist or passing on a ticket?\nUse our neutral community board (payment & name transfer stay 100% with us):\n${cleanEventUrl}`;

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isSubpage
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
      />

      <main class="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
        {/* Hero */}
        <section class="text-center space-y-3 max-w-3xl mx-auto">
          <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300 border border-wcsPink-200 dark:border-wcsPink-800">
            {isDe ? 'Für Event-Veranstalter:innen · Kostenlos & ohne Lock-in' : 'For event organizers · Free & no lock-in'}
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
            {isDe
              ? 'Warteliste & Tickets auf eurer Website einbinden'
              : 'Add the Waitlist & Tickets Board to your website'}
          </h1>
          <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {isDe
              ? 'Bezahlung, Role-Balance und Namensänderung bleiben zu 100 % bei euch. Wählt einfach den Weg, der am besten zu eurer Website und Kommunikation passt – vom schnellen Link bis zum eingebetteten Live-Widget.'
              : 'Payment, role balance, and name transfers stay 100% with you. Pick whichever option fits your website and workflow best – from a simple link to an inline live widget.'}
          </p>
        </section>

        {/* Visual Mockup Examples */}
        <section class="space-y-4">
          <div class="text-center space-y-1">
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white">
              {isDe ? 'So könnte es auf eurer Website aussehen' : 'How it can look on your website'}
            </h2>
            <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400">
              {isDe
                ? 'Zwei fiktive Beispiel-Websites in der Gesamtansicht – links als schlichter Deep-Link, rechts als helles Inline-Embed. Klickt auf ein Bild zum Vergrößern.'
                : 'Two fictional full event websites – clean deep-link callout on the left, inline light embed on the right. Click either preview to enlarge.'}
            </p>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <OrganizerSiteMockupPreviewCard
              id="midnight"
              isDe={isDe}
              onOpen={setActiveMockup}
            />
            <OrganizerSiteMockupPreviewCard
              id="rivercity"
              isDe={isDe}
              onOpen={setActiveMockup}
            />
          </div>
        </section>

        {/* Option 1: Deep-Link */}
        <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                {isDe ? 'Option 1 · Einfachster Start' : 'Option 1 · Easiest start'}
              </div>
              <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white mt-0.5">
                {isDe ? 'Direktlink zur Pinnwand (#board)' : 'Direct deep link to the board (#board)'}
              </h2>
            </div>
            <CopyButton
              text={mailTemplate}
              label={isDe ? 'Textbaustein kopieren' : 'Copy snippet'}
              copiedLabel={isDe ? 'Kopiert!' : 'Copied!'}
            />
          </div>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {isDe
              ? 'Kein Code nötig: Verlinkt einfach direkt auf #board eurer Event-Seite – z. B. in der Wartelisten-Mail, in den Ticket-FAQ, in eurer Instagram-Bio oder in Facebook-/WhatsApp-Gruppen.'
              : 'No code needed: link straight to #board on your event page – e.g. in waitlist emails, ticket FAQs, your Instagram bio, or community groups.'}
          </p>
          <pre class="rounded-xl bg-wcsNavy-950 text-slate-100 p-4 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
            {mailTemplate}
          </pre>
        </section>

        {/* Mini-Generator für Option 2 & 3 */}
        <section class="rounded-2xl bg-wcsNavy-50/80 dark:bg-wcsNavy-800/60 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4">
          <div>
            <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">
              {isDe ? 'Snippets für euer Event anpassen' : 'Customize snippets for your event'}
            </h2>
            <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400 mt-0.5">
              {isDe
                ? 'Die Live-Einbindung ist bewusst read-only (sicher & ohne Spam-Risiko). Klicks auf „Eintrag erstellen“ oder „Nachricht“ führen direkt zur Pinnwand auf sugarpush.dance.'
                : 'The inline embed is read-only by design (safe & spam-proof). Clicking “New post” or “Message” opens your event board directly on sugarpush.dance.'}
            </p>
            <p class="text-[11px] sm:text-xs text-wcsNavy-400 dark:text-slate-400/90 mt-1">
              {isDe
                ? 'Datenschutz: Das Embed zählt ausschließlich anonyme Tagesaufrufe und Klicks pro Domain und Darstellungsform (Liste oder Nudge) – ohne Cookies, IP-Adressen oder Seitenpfade. Links tragen UTM-Parameter (utm_source=embed).'
                : 'Privacy: the embed only records anonymous daily load and click counts per domain and format (list or nudge) – no cookies, IP addresses, or page paths. Outgoing links carry UTM tags (utm_source=embed).'}
            </p>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300 sm:col-span-2">
              <span>{isDe ? 'Event-ID' : 'Event ID'}</span>
              <input
                type="text"
                value={eventId}
                onInput={(e) => setEventId((e.target as HTMLInputElement).value)}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 font-mono text-xs text-wcsNavy-900 dark:text-slate-100"
              />
            </label>
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
              <span>{isDe ? 'Sprache' : 'Language'}</span>
              <select
                value={embedLang}
                onChange={(e) => setEmbedLang((e.target as HTMLSelectElement).value as 'de' | 'en')}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100"
              >
                <option value="en">EN</option>
                <option value="de">DE</option>
              </select>
            </label>
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
              <span>Theme</span>
              <select
                value={embedTheme}
                onChange={(e) => setEmbedTheme((e.target as HTMLSelectElement).value as 'auto' | 'light' | 'dark')}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100"
              >
                <option value="auto">auto</option>
                <option value="light">light</option>
                <option value="dark">dark</option>
              </select>
            </label>
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300 sm:col-span-3">
              <span>{isDe ? 'Event-URL auf sugarpush.dance (mit #board)' : 'Event URL on sugarpush.dance (with #board)'}</span>
              <input
                type="url"
                value={eventUrl}
                onInput={(e) => setEventUrl((e.target as HTMLInputElement).value)}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 font-mono text-xs text-wcsNavy-900 dark:text-slate-100"
              />
            </label>
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
              <span>{isDe ? 'Max. Einträge' : 'Max entries'}</span>
              <input
                type="number"
                min="1"
                max="20"
                value={embedLimit}
                onInput={(e) => setEmbedLimit((e.target as HTMLInputElement).value)}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100"
              />
            </label>
          </div>
        </section>

        {/* Option 2: Web Component */}
        <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                {isDe ? 'Option 2 · Empfohlenes Embed' : 'Option 2 · Recommended embed'}
              </div>
              <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white mt-0.5">
                {isDe ? 'Web Component (Shadow DOM)' : 'Web Component (Shadow DOM)'}
              </h2>
            </div>
            <div class="flex items-center gap-2">
              <a
                href="/embed/demo-dtownswing-webcomponent.html"
                target="_blank"
                rel="noopener noreferrer"
                class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
              >
                {isDe ? 'Live-Demo ↗' : 'Live demo ↗'}
              </a>
              <CopyButton
                text={webComponentSnippet}
                label={isDe ? 'Code kopieren' : 'Copy code'}
                copiedLabel={isDe ? 'Kopiert!' : 'Copied!'}
              />
            </div>
          </div>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {isDe
              ? 'Rendert direkt inline ohne iFrame-Scrollbalken. Dank Shadow DOM gibt es keine CSS-Konflikte mit eurem WordPress-, Webflow- oder Custom-Design.'
              : 'Renders inline with no iframe scrollbars. Shadow DOM isolates styles cleanly so it never clashes with your WordPress, Webflow, or custom theme.'}
          </p>
          <pre class="rounded-xl bg-wcsNavy-950 text-slate-100 p-4 text-xs leading-relaxed overflow-x-auto">
            <code>{webComponentSnippet}</code>
          </pre>
        </section>

        {/* Option 2b: Nudge */}
        <section
          class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4 shadow-sm"
          data-organizer-nudge
        >
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                {isDe ? 'Option 2b · Kompakter Hinweis' : 'Option 2b · Compact nudge'}
              </div>
              <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white mt-0.5">
                {isDe ? 'Nudge: 1-Zeilen-Hinweis neben dem Anmelde-Button' : 'Nudge: one-line hint next to your register button'}
              </h2>
            </div>
            <CopyButton
              text={nudgeSnippet}
              label={isDe ? 'Code kopieren' : 'Copy code'}
              copiedLabel={isDe ? 'Kopiert!' : 'Copied!'}
            />
          </div>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {isDe
              ? 'Statt der Liste zeigt der Nudge nur eine Zeile, z. B. „2 Tickets zur Weitergabe (1 Leader, 1 Follower) · 3 Follower suchen einen Leader zum gemeinsamen Anmelden“. Gibt es nichts zu zeigen, verschwindet er komplett – kein leeres Regal. Ideal direkt unter eurem Anmelde-Button, vor allem bei Warteliste oder „Ausverkauft“.'
              : 'Instead of the list, the nudge shows a single line, e.g. “2 tickets available to take over (1 Leader, 1 Follower) · 3 Followers are looking for a Leader to register together”. If there is nothing to show it disappears entirely – no empty shelf. Ideal right below your register button, especially for waitlist or “sold out”.'}
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
              <span>{isDe ? 'Anzeigen (show)' : 'Show (show)'}</span>
              <select
                value={nudgeShow}
                onChange={(e) => setNudgeShow((e.target as HTMLSelectElement).value as 'all' | 'tickets' | 'partners')}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100"
              >
                <option value="all">{isDe ? 'all – Tickets & Partner' : 'all – tickets & partners'}</option>
                <option value="tickets">{isDe ? 'tickets – nur Ticketweitergaben' : 'tickets – ticket hand-overs only'}</option>
                <option value="partners">{isDe ? 'partners – nur Partnergesuche' : 'partners – partner requests only'}</option>
              </select>
            </label>
            <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
              <span>{isDe ? 'Erst ab Anzahl (min)' : 'Only from count (min)'}</span>
              <input
                type="number"
                min="1"
                max="99"
                value={nudgeMin}
                onInput={(e) => setNudgeMin((e.target as HTMLInputElement).value)}
                class="rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100"
              />
            </label>
          </div>
          <pre class="rounded-xl bg-wcsNavy-950 text-slate-100 p-4 text-xs leading-relaxed overflow-x-auto">
            <code>{nudgeSnippet}</code>
          </pre>
        </section>

        {/* Option 3: DIV + JS-Loader */}
        <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-4 shadow-sm">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div class="text-xs font-bold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                {isDe ? 'Option 3 · Klassischer Fallback' : 'Option 3 · Classic fallback'}
              </div>
              <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white mt-0.5">
                {isDe ? 'DIV + JS-Loader' : 'DIV + JS loader'}
              </h2>
            </div>
            <div class="flex items-center gap-2">
              <a
                href="/embed/demo-dtownswing-loader.html"
                target="_blank"
                rel="noopener noreferrer"
                class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
              >
                {isDe ? 'Live-Demo ↗' : 'Live demo ↗'}
              </a>
              <CopyButton
                text={divLoaderSnippet}
                label={isDe ? 'Code kopieren' : 'Copy code'}
                copiedLabel={isDe ? 'Kopiert!' : 'Copied!'}
              />
            </div>
          </div>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {isDe
              ? 'Gleiche Optik und Shadow-DOM-Isolation wie Option 2 – praktisch, falls euer CMS unbekannte Custom-HTML-Tags herausfiltert.'
              : 'Same look and Shadow DOM isolation as Option 2 – handy if your CMS strips unknown custom HTML tags.'}
          </p>
          <pre class="rounded-xl bg-wcsNavy-950 text-slate-100 p-4 text-xs leading-relaxed overflow-x-auto">
            <code>{divLoaderSnippet}</code>
          </pre>
        </section>

        {/* Attribute table */}
        <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-3">
          <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">
            {isDe ? 'Verfügbare Attribute' : 'Available attributes'}
          </h2>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-500 dark:text-slate-400">
                  <th class="py-2 pr-4 font-semibold">{isDe ? 'Attribut' : 'Attribute'}</th>
                  <th class="py-2 pr-4 font-semibold">{isDe ? 'DIV-Variante' : 'DIV variant'}</th>
                  <th class="py-2 font-semibold">{isDe ? 'Beschreibung' : 'Description'}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/60 text-wcsNavy-700 dark:text-slate-300">
                <tr>
                  <td class="py-2 pr-4 font-mono">event-id</td>
                  <td class="py-2 pr-4 font-mono">data-event-id</td>
                  <td class="py-2">{isDe ? 'Pflichtfeld. Eindeutige Event-ID aus sugarpush.dance.' : 'Required. Unique event ID from sugarpush.dance.'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">event-url</td>
                  <td class="py-2 pr-4 font-mono">data-event-url</td>
                  <td class="py-2">{isDe ? 'Linkziel für „Eintrag erstellen“ / „Nachricht“ (am besten mit #board).' : 'Target URL for “New post” / “Message” (ideally ending in #board).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">lang</td>
                  <td class="py-2 pr-4 font-mono">data-lang</td>
                  <td class="py-2">{isDe ? 'de oder en (Standard: en).' : 'de or en (default: en).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">theme</td>
                  <td class="py-2 pr-4 font-mono">data-theme</td>
                  <td class="py-2">{isDe ? 'auto, light oder dark (Standard: auto).' : 'auto, light, or dark (default: auto).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">limit</td>
                  <td class="py-2 pr-4 font-mono">data-limit</td>
                  <td class="py-2">{isDe ? 'Anzahl sichtbarer Einträge vor dem Link „Alle ansehen“ (1–20, Standard: 3).' : 'Visible entries before “View all” link (1–20, default: 3).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">show-disclaimer</td>
                  <td class="py-2 pr-4 font-mono">data-show-disclaimer</td>
                  <td class="py-2">{isDe ? 'true oder false (Standard: true).' : 'true or false (default: true).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">mode</td>
                  <td class="py-2 pr-4 font-mono">data-mode</td>
                  <td class="py-2">{isDe ? 'nudge für den kompakten 1-Zeilen-Hinweis (Standard: volle Pinnwand-Karte).' : 'nudge for the compact one-line hint (default: full board card).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">show</td>
                  <td class="py-2 pr-4 font-mono">data-show</td>
                  <td class="py-2">{isDe ? 'Nur mit mode="nudge": all, tickets oder partners (Standard: all).' : 'Only with mode="nudge": all, tickets, or partners (default: all).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">min</td>
                  <td class="py-2 pr-4 font-mono">data-min</td>
                  <td class="py-2">{isDe ? 'Nur mit mode="nudge": Hinweis erst ab dieser Anzahl relevanter Einträge (Standard: 1).' : 'Only with mode="nudge": show the hint only from this many relevant entries (default: 1).'}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* CTA */}
        <section class="text-center space-y-3 pb-2">
          <p class="text-sm font-semibold text-wcsNavy-800 dark:text-slate-200">
            {isDe
              ? 'Euer Event fehlt noch oder ihr braucht kurz eure Event-ID?'
              : 'Event missing or need your event ID?'}
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setContactModalOpen(true)}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 shadow-sm transition-colors cursor-pointer"
            >
              {isDe ? 'Kurz schreiben' : 'Get in touch'}
            </button>
            <button
              type="button"
              onClick={() => setSubmitModalOpen(true)}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {isDe ? 'Event eintragen / ändern' : 'Submit or update event'}
            </button>
          </div>
        </section>
      </main>

      <Footer isSubpage />

      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
      <ContactModal
        open={contactModalOpen}
        onClose={() => setContactModalOpen(false)}
        initialSubject={isDe ? 'Veranstalter-Integration / Event-ID' : 'Organizer integration / Event ID'}
        trackingContext="ForOrganizers-Modal"
      />
      <OrganizerMockupLightbox
        id={activeMockup}
        isDe={isDe}
        onClose={() => setActiveMockup(null)}
      />
    </div>
  );
}
