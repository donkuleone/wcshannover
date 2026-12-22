import { useEffect, useMemo, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal';
import { ContactModal } from '../components/ContactModal.tsx';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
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

  const [eventId, setEventId] = useState(DEFAULT_EVENT_ID);
  const [eventUrl, setEventUrl] = useState(isDe ? DEFAULT_EVENT_URL_DE : DEFAULT_EVENT_URL_EN);
  const [embedLang, setEmbedLang] = useState<'de' | 'en'>(isDe ? 'de' : 'en');
  const [embedTheme, setEmbedTheme] = useState<'auto' | 'light' | 'dark'>('auto');
  const [embedLimit, setEmbedLimit] = useState('3');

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
                ? 'Zwei fiktive Beispiel-Mockups – links als dunkles Inline-Embed, rechts als schlichter Deep-Link.'
                : 'Two fictional example mockups – inline dark embed on the left, clean deep-link callout on the right.'}
            </p>
          </div>

          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Mockup 1: fictional dark-themed festival (inline embed) */}
            <div class="rounded-2xl overflow-hidden border border-slate-700 bg-black text-white shadow-sm flex flex-col">
              <div class="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-900 border-b border-slate-800 text-[11px] text-slate-400">
                <div class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                </div>
                <span class="font-mono truncate">midnightswing.example/tickets/</span>
                <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-300 font-semibold whitespace-nowrap">
                  {isDe ? 'Inline-Embed' : 'Inline embed'}
                </span>
              </div>
              <div class="p-5 space-y-4 flex-1">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <div class="text-xs tracking-[0.2em] uppercase text-amber-300/90 font-semibold">
                      Midnight Swing · Example City
                    </div>
                    <div class="text-base font-light text-white mt-0.5">
                      {isDe ? 'Tickets & Warteliste' : 'Tickets & Waitlist'}
                    </div>
                  </div>
                  <span class="text-[10px] uppercase tracking-wider px-2 py-0.5 rounded border border-amber-300/40 text-amber-200">
                    theme=&quot;dark&quot;
                  </span>
                </div>

                {/* Simulated dark <sugarpush-board> */}
                <div class="rounded-xl border border-slate-700/80 bg-[#111c2e] p-3.5 space-y-2.5">
                  <div class="flex items-center justify-between gap-2">
                    <div>
                      <div class="text-xs font-extrabold text-slate-100">
                        {isDe ? 'Warteliste & Tickets' : 'Waitlist & Tickets Board'}
                      </div>
                      <div class="text-[11px] text-slate-400">
                        {isDe ? 'Max. Originalpreis · ohne Login' : 'Face value max · no account'}
                      </div>
                    </div>
                    <span class="px-2.5 py-1 rounded-md bg-teal-400 text-slate-950 text-[11px] font-bold whitespace-nowrap">
                      + {isDe ? 'Eintrag ↗' : 'New post ↗'}
                    </span>
                  </div>
                  <div class="rounded-lg border border-slate-700/80 bg-slate-900 p-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-violet-500/20 text-violet-300 border border-violet-400/30">
                        {isDe ? 'Couple-Ticket · Follower' : 'Couple pass · Follower'}
                      </span>
                      <div class="text-[11px] font-semibold text-slate-100 mt-1 truncate">
                        Anna M. · 150 € · Intermediate
                      </div>
                      <p class="text-[10px] text-slate-400 mt-0.5 leading-snug">
                        {isDe
                          ? 'Tanzpartnerin fällt aus – offizielle Umschreibung über euer Event-Team.'
                          : 'Partner can’t make it – official transfer handled by your event team.'}
                      </p>
                    </div>
                    <span class="px-2 py-1 rounded border border-slate-700 text-[10px] font-semibold text-slate-200 whitespace-nowrap shrink-0">
                      {isDe ? 'Nachricht ↗' : 'Message ↗'}
                    </span>
                  </div>
                  <div class="rounded-lg border border-slate-700/80 bg-slate-900 p-2.5 flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <span class="inline-block px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-500/15 text-teal-300 border border-teal-400/30">
                        {isDe ? 'Suche Leader' : 'Looking for Leader'}
                      </span>
                      <div class="text-[11px] font-semibold text-slate-100 mt-1 truncate">
                        Lea K. · Novice
                      </div>
                      <p class="text-[10px] text-slate-400 mt-0.5 leading-snug">
                        {isDe
                          ? 'Suche Leader für die gemeinsame Full-Pass-Anmeldung gegen die Warteliste.'
                          : 'Looking for a leader to register together for a full pass off the waitlist.'}
                      </p>
                    </div>
                    <span class="px-2 py-1 rounded border border-slate-700 text-[10px] font-semibold text-slate-200 whitespace-nowrap shrink-0">
                      {isDe ? 'Nachricht ↗' : 'Message ↗'}
                    </span>
                  </div>
                </div>
              </div>
              <div class="px-5 py-2.5 bg-slate-950 border-t border-slate-800 text-[11px] text-slate-400">
                {isDe
                  ? 'Variante 2 oder 3: fügt sich nahtlos in dunkle Event-Seiten ein.'
                  : 'Option 2 or 3: blends right into dark-themed event sites.'}
              </div>
            </div>

            {/* Mockup 2: fictional light-themed event (deep-link callout) */}
            <div class="rounded-2xl overflow-hidden border border-wcsNavy-200 dark:border-slate-700 bg-white text-slate-900 shadow-sm flex flex-col">
              <div class="flex items-center justify-between gap-2 px-3.5 py-2 bg-slate-100 border-b border-slate-200 text-[11px] text-slate-500">
                <div class="flex items-center gap-1.5">
                  <span class="w-2.5 h-2.5 rounded-full bg-rose-400" />
                  <span class="w-2.5 h-2.5 rounded-full bg-amber-400" />
                  <span class="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                </div>
                <span class="font-mono truncate">rivercitywcs.example/registration/</span>
                <span class="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-semibold whitespace-nowrap">
                  Deep-Link
                </span>
              </div>
              <div class="bg-[#f36f21] px-5 py-3 text-white flex items-center justify-between gap-2">
                <div class="font-extrabold tracking-wide text-sm uppercase">River City WCS</div>
                <span class="text-[11px] font-semibold bg-[#0a1a4e] px-2.5 py-0.5 rounded-full">
                  Example Weekend
                </span>
              </div>
              <div class="p-5 space-y-4 flex-1">
                <div>
                  <div class="text-xs font-bold uppercase tracking-wider text-red-700">
                    Registration
                  </div>
                  <p class="text-xs text-slate-600 mt-1 leading-relaxed">
                    {isDe
                      ? 'Offizielle Anmeldung & Umschreibung bleiben komplett über unser Formular.'
                      : 'Official registration & name transfers stay entirely in our form.'}
                  </p>
                </div>

                {/* Simulated clean deep-link box */}
                <div class="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                  <div class="text-sm font-bold text-[#0a1a4e]">
                    {isDe
                      ? 'Auf der Warteliste oder Ticket abzugeben?'
                      : 'On the waitlist or passing on a ticket?'}
                  </div>
                  <p class="text-xs text-slate-600 leading-relaxed">
                    {isDe
                      ? 'Findet eine:n Anmeldepartner:in oder gebt euren Pass fair zum Originalpreis weiter – kostenlos auf unserer Community-Pinnwand.'
                      : 'Find a registration partner or pass on your ticket at face value max – free on our community board.'}
                  </p>
                  <div class="pt-1">
                    <span class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0d9488] text-white text-xs font-bold">
                      {isDe ? 'Pinnwand öffnen (sugarpush.dance) ↗' : 'Open board (sugarpush.dance) ↗'}
                    </span>
                  </div>
                </div>
              </div>
              <div class="px-5 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
                {isDe
                  ? 'Variante 1: 0 Code, passt in jede FAQ, Ticket-Seite oder Mail.'
                  : 'Option 1: zero code, fits any FAQ, ticket page, or waitlist email.'}
              </div>
            </div>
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
    </div>
  );
}
