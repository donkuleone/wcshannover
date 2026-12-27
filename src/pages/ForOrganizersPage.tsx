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
import { getCurrentPublicLocale, pickPublic } from '../lib/i18n.ts';
import type { NudgeShow, PreviewDataMode } from '../lib/organizerEmbed.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';

export function ForOrganizersPage() {
  const pubLocale = getCurrentPublicLocale();
  const locale = pubLocale === 'de' ? 'de' : 'en';
  const isDe = pubLocale === 'de';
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
            {pickPublic({
              de: 'Für Event-Veranstalter:innen · Kostenlos & ohne Lock-in',
              en: 'For event organizers · Free & no lock-in',
              fr: 'Pour les organisateurs · Gratuit & sans engagement',
              pl: 'Dla organizatorów · Bezpłatnie i bez zobowiązań',
            }, locale)}
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
            {pickPublic({
              de: 'Warteliste & Tickets auf eurer Website einbinden',
              en: 'Add the Waitlist & Tickets Board to your website',
              fr: 'Intégrez le tableau Liste d’attente & Billets sur votre site',
              pl: 'Dodaj tablicę List oczekujących i Biletów na swoją stronę',
            }, locale)}
          </h1>
          <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">
            {pickPublic({
              de: 'Bezahlung, Role-Balance und Namensänderung bleiben zu 100 % bei euch. Wählt den Weg, der zu eurer Website passt – vom schnellen Link über den kompakten Nudge bis zur eingebetteten Live-Liste – und seht sofort, wie es aussieht.',
              en: 'Payment, role balance, and name transfers stay 100% with you. Pick what fits your website – from a simple link to a compact nudge or an inline live list – and see instantly how it looks.',
              fr: 'Paiement, équilibre des rôles et changements de nom restent à 100 % entre vos mains. Choisissez le format adapté à votre site – du simple lien au rappel compact ou à la liste intégrée en direct – et voyez immédiatement le rendu.',
              pl: 'Płatności, balans ról i zmiany nazwisk w 100% zostają u was. Wybierzcie formę pasującą do waszej strony – od prostego linku, przez zwięzłą wskazówkę, po osadzoną listę na żywo – i od razu zobaczcie podgląd.',
            }, locale)}
          </p>
        </section>

        <EmbedBuilder
          isDe={isDe}
          initialLang={pubLocale}
          dataMode={dataMode}
          onDataModeChange={setDataMode}
          onSelectedEventChange={setSelectedEvent}
        />

        {/* Beispiele */}
        <section class="space-y-4">
          <div class="text-center space-y-1">
            <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white">
              {pickPublic({
                de: 'So könnte es auf eurer Website aussehen',
                en: 'How it can look on your website',
                fr: 'Aperçu sur votre site web',
                pl: 'Tak może to wyglądać na waszej stronie',
              }, locale)}
            </h2>
            <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400">
              {pickPublic({
                de: 'Zwei fiktive Beispiel-Websites in der Gesamtansicht. Klickt auf ein Bild zum Vergrößern.',
                en: 'Two fictional full event websites. Click either preview to enlarge.',
                fr: 'Deux sites d’événements fictifs en vue complète. Cliquez sur un aperçu pour l’agrandir.',
                pl: 'Dwie przykładowe, fikcyjne strony wydarzeń. Kliknij podgląd, aby powiększyć.',
              }, locale)}
            </p>
          </div>
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <OrganizerSiteMockupPreviewCard
              id="midnight"
              isDe={isDe}
              embedLang={pubLocale}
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
              embedLang={pubLocale}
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
            {pickPublic({
              de: 'Die Pinnwand-Liste ist bewusst nur lesend (sicher & spamfrei): „Eintrag erstellen“ und „Nachricht“ öffnen eure Event-Seite auf sugarpush.dance.',
              en: 'The board list is read-only by design (safe & spam-proof): “New post” and “Message” open your event page on sugarpush.dance.',
              fr: 'La liste du tableau est volontairement en lecture seule (sûre & sans spam) : « Nouvelle annonce » et « Message » ouvrent votre page d’événement sur sugarpush.dance.',
              pl: 'Lista na tablicy jest celowo tylko do odczytu (bezpieczna i bez spamu): „Dodaj ogłoszenie” oraz „Wiadomość” otwierają stronę wydarzenia na sugarpush.dance.',
            }, locale)}
          </p>
          <p>
            {pickPublic({
              de: 'Datenschutz: Das Embed zählt ausschließlich anonyme Tagesaufrufe und Klicks pro Domain und Darstellungsform (Liste oder Nudge) – ohne Cookies, IP-Adressen oder Seitenpfade. Links tragen UTM-Parameter (utm_source=embed).',
              en: 'Privacy: the embed only records anonymous daily load and click counts per domain and format (list or nudge) – no cookies, IP addresses, or page paths. Outgoing links carry UTM tags (utm_source=embed).',
              fr: 'Confidentialité : le widget ne compte que des affichages et clics journaliers anonymes par domaine et format (liste ou rappel) – sans cookies, adresses IP ni chemins de page. Les liens sortants portent un paramètre UTM (utm_source=embed).',
              pl: 'Prywatność: widget zlicza wyłącznie anonimowe dzienne wyświetlenia i kliknięcia dla domeny i formatu (lista lub wskazówka) – bez cookies, adresów IP i ścieżek stron. Linki wychodzące zawierają tag UTM (utm_source=embed).',
            }, locale)}
          </p>
        </section>

        {/* Attribute table */}
        <section class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-6 space-y-3">
          <h2 class="text-base font-bold text-wcsNavy-900 dark:text-white">
            {pickPublic({
              de: 'Verfügbare Attribute',
              en: 'Available attributes',
              fr: 'Attributs disponibles',
              pl: 'Dostępne atrybuty',
            }, locale)}
          </h2>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr class="border-b border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-500 dark:text-slate-400">
                  <th class="py-2 pr-4 font-semibold">
                    {pickPublic({
                      de: 'Attribut',
                      en: 'Attribute',
                      fr: 'Attribut',
                      pl: 'Atrybut',
                    }, locale)}
                  </th>
                  <th class="py-2 pr-4 font-semibold">
                    {pickPublic({
                      de: 'DIV-Variante',
                      en: 'DIV variant',
                      fr: 'Variante DIV',
                      pl: 'Wariant DIV',
                    }, locale)}
                  </th>
                  <th class="py-2 font-semibold">
                    {pickPublic({
                      de: 'Beschreibung',
                      en: 'Description',
                      fr: 'Description',
                      pl: 'Opis',
                    }, locale)}
                  </th>
                </tr>
              </thead>
              <tbody class="divide-y divide-wcsNavy-200/70 dark:divide-slate-700/60 text-wcsNavy-700 dark:text-slate-300">
                <tr>
                  <td class="py-2 pr-4 font-mono">event-id</td>
                  <td class="py-2 pr-4 font-mono">data-event-id</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'Pflichtfeld. Eindeutige Event-ID aus sugarpush.dance.',
                      en: 'Required. Unique event ID from sugarpush.dance.',
                      fr: 'Obligatoire. Identifiant unique de l’événement sur sugarpush.dance.',
                      pl: 'Wymagane. Unikalne ID wydarzenia z sugarpush.dance.',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">event-url</td>
                  <td class="py-2 pr-4 font-mono">data-event-url</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'Linkziel für „Eintrag erstellen“ / „Nachricht“ (am besten mit #board).',
                      en: 'Target URL for “New post” / “Message” (ideally ending in #board).',
                      fr: 'URL cible pour « Nouvelle annonce » / « Message » (idéalement terminée par #board).',
                      pl: 'Docelowy URL dla „Dodaj ogłoszenie” / „Wiadomość” (najlepiej zakończony #board).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">lang</td>
                  <td class="py-2 pr-4 font-mono">data-lang</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'de, en, fr oder pl (Standard: en).',
                      en: 'de, en, fr, or pl (default: en).',
                      fr: 'de, en, fr ou pl (par défaut : en).',
                      pl: 'de, en, fr lub pl (domyślnie: en).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">theme</td>
                  <td class="py-2 pr-4 font-mono">data-theme</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'auto, light oder dark (Standard: auto).',
                      en: 'auto, light, or dark (default: auto).',
                      fr: 'auto, light ou dark (par défaut : auto).',
                      pl: 'auto, light lub dark (domyślnie: auto).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">limit</td>
                  <td class="py-2 pr-4 font-mono">data-limit</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'Anzahl sichtbarer Einträge vor dem Link „Alle ansehen“ (1–20, Standard: 3).',
                      en: 'Visible entries before “View all” link (1–20, default: 3).',
                      fr: 'Nombre d’annonces visibles avant le lien « Tout voir » (1–20, par défaut : 3).',
                      pl: 'Liczba widocznych wpisów przed linkiem „Zobacz wszystkie” (1–20, domyślnie: 3).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">show-disclaimer</td>
                  <td class="py-2 pr-4 font-mono">data-show-disclaimer</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'true oder false (Standard: true).',
                      en: 'true or false (default: true).',
                      fr: 'true ou false (par défaut : true).',
                      pl: 'true lub false (domyślnie: true).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">show-filters</td>
                  <td class="py-2 pr-4 font-mono">data-show-filters</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'Nur bei Pinnwand-Liste: true zeigt die Filter-Buttons (Alle / Tickets / Partner), false fixiert die Kategorie aus show (Standard: true).',
                      en: 'Board list only: true shows the filter buttons (All / Tickets / Pair Up), false locks the list to the category in show (default: true).',
                      fr: 'Liste uniquement : true affiche les filtres (Tout / Billets / Duo), false verrouille la catégorie définie dans show (par défaut : true).',
                      pl: 'Tylko dla listy: true pokazuje przyciski filtrów (Wszystkie / Bilety / Para), false blokuje listę na kategorii z show (domyślnie: true).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">mode</td>
                  <td class="py-2 pr-4 font-mono">data-mode</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'nudge für den kompakten 1-Zeilen-Hinweis (Standard: volle Pinnwand-Karte).',
                      en: 'nudge for the compact one-line hint (default: full board card).',
                      fr: 'nudge pour le rappel compact sur une ligne (par défaut : carte complète).',
                      pl: 'nudge dla zwięzłej wskazówki w jednej linii (domyślnie: pełna karta tablicy).',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">show</td>
                  <td class="py-2 pr-4 font-mono">data-show</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'all, tickets oder partners (Standard: all). Im Nudge wird nur diese Kategorie gezählt; in der Pinnwand-Liste ist sie Vorauswahl (oder fest bei show-filters="false").',
                      en: 'all, tickets, or partners (default: all). In nudge mode only this category is counted; in board list mode it sets the initial filter (or locks it with show-filters="false").',
                      fr: 'all, tickets ou partners (par défaut : all). En mode rappel, seule cette catégorie est comptée ; en mode liste, elle définit le filtre initial (ou le verrouille avec show-filters="false").',
                      pl: 'all, tickets lub partners (domyślnie: all). W trybie nudge zliczana jest tylko ta kategoria; w liście ustawia filtr początkowy (lub blokuje go przy show-filters="false").',
                    }, locale)}
                  </td>
                </tr>
                <tr>
                  <td class="py-2 pr-4 font-mono">min</td>
                  <td class="py-2 pr-4 font-mono">data-min</td>
                  <td class="py-2">
                    {pickPublic({
                      de: 'Nur mit mode="nudge": Hinweis erst ab dieser Anzahl relevanter Einträge (Standard: 1).',
                      en: 'Only with mode="nudge": show the hint only from this many relevant entries (default: 1).',
                      fr: 'Uniquement avec mode="nudge" : afficher le rappel à partir de ce nombre d’annonces pertinentes (par défaut : 1).',
                      pl: 'Tylko z mode="nudge": pokazuj wskazówkę dopiero od tej liczby wpisów (domyślnie: 1).',
                    }, locale)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div class="pt-3 border-t border-wcsNavy-200 dark:border-slate-700/80 space-y-2">
            <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
              {pickPublic({
                de: 'Parameter für das E-Mail-Badge (/api/board-badge.png & .svg)',
                en: 'Parameters for the email badge (/api/board-badge.png & .svg)',
                fr: 'Paramètres du badge e-mail (/api/board-badge.png & .svg)',
                pl: 'Parametry odznaki e-mail (/api/board-badge.png & .svg)',
              }, locale)}
            </h3>
            <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed font-mono">
              event-id=&lt;id&gt; · lang=de|en|fr|pl · theme=light|dark · show=all|tickets|partners · layout=1|2 · empty=hint|hide
            </p>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {pickPublic({
                de: 'layout=1 rendert eine kompakte 1-Zeilen-Pill, layout=2 eine 2-Zeilen-Karte mit Button. Bei empty=hide liefert der Endpoint bei 0 Einträgen ein 1×1 transparentes Pixel.',
                en: 'layout=1 renders a compact one-line pill, layout=2 a two-line card with a button. With empty=hide, the endpoint returns a 1×1 transparent pixel when there are zero entries.',
                fr: 'layout=1 affiche une pilule compacte sur une ligne, layout=2 une carte sur deux lignes avec bouton. Avec empty=hide, le point de terminaison renvoie un pixel transparent 1×1 lorsqu’il n’y a aucune annonce.',
                pl: 'layout=1 renderuje zwięzłą pigułkę w jednej linii, layout=2 dwuliniową kartę z przyciskiem. Przy empty=hide endpoint zwraca przezroczysty piksel 1×1 przy braku wpisów.',
              }, locale)}
            </p>
          </div>
        </section>

        {/* CTA */}
        <section class="text-center space-y-3 pb-2">
          <p class="text-sm font-semibold text-wcsNavy-800 dark:text-slate-200">
            {pickPublic({
              de: 'Euer Event fehlt noch oder ihr braucht kurz eure Event-ID?',
              en: 'Event missing or need your event ID?',
              fr: 'Votre événement manque ou vous avez besoin de votre ID ?',
              pl: 'Brakuje waszego wydarzenia lub potrzebujecie jego ID?',
            }, locale)}
          </p>
          <div class="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setContactModalOpen(true)}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 shadow-sm transition-colors cursor-pointer"
            >
              {pickPublic({
                de: 'Kurz schreiben',
                en: 'Get in touch',
                fr: 'Nous écrire',
                pl: 'Napisz do nas',
              }, locale)}
            </button>
            <button
              type="button"
              onClick={() => setSubmitModalOpen(true)}
              class="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer"
            >
              {pickPublic({
                de: 'Event eintragen / ändern',
                en: 'Submit or update event',
                fr: 'Ajouter / modifier un événement',
                pl: 'Dodaj / zaktualizuj wydarzenie',
              }, locale)}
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
        initialSubject={pickPublic({
          de: 'Veranstalter-Integration / Event-ID',
          en: 'Organizer integration / Event ID',
          fr: 'Intégration organisateur / ID événement',
          pl: 'Integracja organizatora / ID wydarzenia',
        }, locale)}
        trackingContext="ForOrganizers-Modal"
      />
      <OrganizerMockupLightbox
        id={activeMockup}
        isDe={isDe}
        embedLang={pubLocale}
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
