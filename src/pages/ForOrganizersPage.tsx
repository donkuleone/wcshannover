import { useEffect, useState } from 'preact/hooks';
import { BpmModal } from '../components/BpmModal';
import { EmbedBuilder, type SelectedEmbedEvent } from '../components/EmbedBuilder';
import { ContactModal } from '../components/ContactModal.tsx';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import {
  DEFAULT_MOCKUP_FORMATS,
  DEFAULT_MOCKUP_SHOWS,
  OrganizerMockupLightbox,
  OrganizerSiteMockupPreviewCard,
  type OrganizerMockupFormat,
  type OrganizerMockupId,
} from '../components/OrganizerSiteMockups';
import { SubmitEventModal } from '../components/SubmitEventModal';
import { getCurrentLocale } from '../lib/i18n.ts';
import type { NudgeShow, PreviewDataMode } from '../lib/organizerEmbed.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

export function ForOrganizersPage() {
  const locale = getCurrentLocale();
  const isDe = locale === 'de';
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [activeMockup, setActiveMockup] = useState<OrganizerMockupId | null>(null);
  const [mockupFormats, setMockupFormats] = useState<Record<OrganizerMockupId, OrganizerMockupFormat>>(
    () => ({ ...DEFAULT_MOCKUP_FORMATS }),
  );
  const [mockupShows, setMockupShows] = useState<Record<OrganizerMockupId, NudgeShow>>(
    () => ({ ...DEFAULT_MOCKUP_SHOWS }),
  );
  const [dataMode, setDataMode] = useState<PreviewDataMode>('sample');
  const [selectedEvent, setSelectedEvent] = useState<SelectedEmbedEvent | null>(null);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isSubpage
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
      />

      <main class="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
        {/* Hero */}
        <section class="text-center space-y-3 max-w-3xl mx-auto">
          <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300 border border-wcsPink-200 dark:border-wcsPink-800">
            {isDe ? 'Für Event-Veranstalter:innen · Kostenlos & ohne Lock-in' : 'For event organizers · Free & no lock-in'}
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
            {isDe ? 'Warteliste & Tickets auf eurer Website einbinden' : 'Add the Waitlist & Tickets Board to your website'}
          </h1>
          <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {isDe
              ? 'Bezahlung, Role-Balance und Namensänderung bleiben zu 100 % bei euch. Wählt den Weg, der zu eurer Website passt – vom schnellen Link über den kompakten Nudge bis zur eingebetteten Live-Liste – und seht sofort, wie es aussieht.'
              : 'Payment, role balance, and name transfers stay 100% with you. Pick what fits your website – from a simple link to a compact nudge or an inline live list – and see instantly how it looks.'}
          </p>
        </section>

        <EmbedBuilder
          isDe={isDe}
          dataMode={dataMode}
          onDataModeChange={setDataMode}
          onSelectedEventChange={setSelectedEvent}
        />

        {/* Beispiele */}
        <section class="space-y-4">
          <div class="text-center space-y-1">
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white">
              {isDe ? 'So könnte es auf eurer Website aussehen' : 'How it can look on your website'}
            </h2>
            <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400">
              {isDe
                ? 'Zwei fiktive Beispiel-Websites in der Gesamtansicht. Klickt auf ein Bild zum Vergrößern.'
                : 'Two fictional full event websites. Click either preview to enlarge.'}
            </p>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <OrganizerSiteMockupPreviewCard
              id="midnight"
              isDe={isDe}
              onOpen={setActiveMockup}
              format={mockupFormats.midnight}
              onFormatChange={(next) =>
                setMockupFormats((prev) => ({ ...prev, midnight: next }))
              }
              show={mockupShows.midnight}
              onShowChange={(next) =>
                setMockupShows((prev) => ({ ...prev, midnight: next }))
              }
              dataMode={dataMode}
              selectedEvent={selectedEvent}
            />
            <OrganizerSiteMockupPreviewCard
              id="rivercity"
              isDe={isDe}
              onOpen={setActiveMockup}
              format={mockupFormats.rivercity}
              onFormatChange={(next) =>
                setMockupFormats((prev) => ({ ...prev, rivercity: next }))
              }
              show={mockupShows.rivercity}
              onShowChange={(next) =>
                setMockupShows((prev) => ({ ...prev, rivercity: next }))
              }
              dataMode={dataMode}
              selectedEvent={selectedEvent}
            />
          </div>
        </section>

        <section class="rounded-2xl bg-wcsNavy-50/80 dark:bg-wcsNavy-800/60 border border-wcsNavy-200 dark:border-slate-700/80 p-5 text-xs text-wcsNavy-600 dark:text-slate-300 space-y-1.5">
          <p>
            {isDe
              ? 'Die Pinnwand-Liste ist bewusst nur lesend (sicher & spamfrei): „Eintrag erstellen“ und „Nachricht“ öffnen eure Event-Seite auf sugarpush.dance.'
              : 'The board list is read-only by design (safe & spam-proof): “New post” and “Message” open your event page on sugarpush.dance.'}
          </p>
          <p>
            {isDe
              ? 'Datenschutz: Das Embed zählt ausschließlich anonyme Tagesaufrufe und Klicks pro Domain und Darstellungsform (Liste oder Nudge) – ohne Cookies, IP-Adressen oder Seitenpfade. Links tragen UTM-Parameter (utm_source=embed).'
              : 'Privacy: the embed only records anonymous daily load and click counts per domain and format (list or nudge) – no cookies, IP addresses, or page paths. Outgoing links carry UTM tags (utm_source=embed).'}
          </p>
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
                  <td class="py-2 pr-4 font-mono">show-filters</td>
                  <td class="py-2 pr-4 font-mono">data-show-filters</td>
                  <td class="py-2">{isDe ? 'Nur bei Pinnwand-Liste: true zeigt die Filter-Buttons (Alle / Tickets / Partner), false fixiert die Kategorie aus show (Standard: true).' : 'Board list only: true shows the filter buttons (All / Tickets / Pair Up), false locks the list to the category in show (default: true).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">mode</td>
                  <td class="py-2 pr-4 font-mono">data-mode</td>
                  <td class="py-2">{isDe ? 'nudge für den kompakten 1-Zeilen-Hinweis (Standard: volle Pinnwand-Karte).' : 'nudge for the compact one-line hint (default: full board card).'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">show</td>
                  <td class="py-2 pr-4 font-mono">data-show</td>
                  <td class="py-2">{isDe ? 'all, tickets oder partners (Standard: all). Im Nudge wird nur diese Kategorie gezählt; in der Pinnwand-Liste ist sie Vorauswahl (oder fest bei show-filters="false").' : 'all, tickets, or partners (default: all). In nudge mode only this category is counted; in board list mode it sets the initial filter (or locks it with show-filters="false").'}</td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">min</td>
                  <td class="py-2 pr-4 font-mono">data-min</td>
                  <td class="py-2">{isDe ? 'Nur mit mode="nudge": Hinweis erst ab dieser Anzahl relevanter Einträge (Standard: 1).' : 'Only with mode="nudge": show the hint only from this many relevant entries (default: 1).'}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pt-3 border-t border-wcsNavy-200 dark:border-slate-700/80 space-y-2">
            <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
              {isDe ? 'Parameter für das E-Mail-Badge (/api/board-badge.png & .svg)' : 'Parameters for the email badge (/api/board-badge.png & .svg)'}
            </h3>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed font-mono">
              event-id=&lt;id&gt; · lang=de|en · theme=light|dark · show=all|tickets|partners · layout=1|2 · empty=hint|hide
            </p>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {isDe
                ? 'layout=1 rendert eine kompakte 1-Zeilen-Pill, layout=2 eine 2-Zeilen-Karte mit Button. Bei empty=hide liefert der Endpoint bei 0 Einträgen ein 1×1 transparentes Pixel.'
                : 'layout=1 renders a compact one-line pill, layout=2 a two-line card with a button. With empty=hide, the endpoint returns a 1×1 transparent pixel when there are zero entries.'}
            </p>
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
        format={activeMockup ? mockupFormats[activeMockup] : undefined}
        onFormatChange={(next) => {
          if (!activeMockup) return;
          setMockupFormats((prev) => ({ ...prev, [activeMockup]: next }));
        }}
        show={activeMockup ? mockupShows[activeMockup] : undefined}
        onShowChange={(next) => {
          if (!activeMockup) return;
          setMockupShows((prev) => ({ ...prev, [activeMockup]: next }));
        }}
        dataMode={dataMode}
        onDataModeChange={setDataMode}
        selectedEvent={selectedEvent}
      />
    </div>
  );
}
