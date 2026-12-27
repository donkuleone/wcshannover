import { useEffect, useMemo, useState } from 'preact/hooks';
import { BoardEventCombobox } from './BoardEventCombobox';
import {
  EXAMPLE_EVENTS,
  buildBadgeImageUrl,
  buildBadgeMarkdown,
  buildLinkText,
  buildPreviewDocument,
  buildSnippet,
  exampleEventUrl,
  type BadgeEmpty,
  type BadgeLayout,
  type EmbedConfig,
  type EmbedFormat,
  type EmbedLang,
  type EmbedTheme,
  type EmbedVariant,
  type ExampleEventId,
  type NudgeShow,
  type PreviewDataMode,
} from '../lib/organizerEmbed.ts';
import { formatEventDateDisplay } from '../lib/events.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import { pickPublic, type PublicLocale } from '../lib/i18n.ts';
import { buildEventSlug, hasEventDetailPage } from '../lib/seo.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';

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

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} class="inline-flex rounded-lg border border-wcsNavy-200 dark:border-slate-700 overflow-hidden text-xs font-semibold">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          class={`px-3 py-1.5 cursor-pointer transition-colors ${
            value === o.value
              ? 'bg-wcsNavy-900 text-white dark:bg-wcsPink-500 dark:text-wcsNavy-950'
              : 'bg-white dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-800'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

const FIELD_CLASS =
  'rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-xs text-wcsNavy-900 dark:text-slate-100';
const READONLY_FIELD_CLASS =
  'rounded-lg border border-wcsNavy-200/80 dark:border-slate-700/80 bg-wcsNavy-100/80 dark:bg-wcsNavy-950/60 px-3 py-2 text-xs text-wcsNavy-700 dark:text-slate-300 cursor-default select-all focus:outline-none focus:ring-2 focus:ring-wcsPink-500/30';

const EMPTY_POST_COUNTS = new Map<string, number>();

function buildSugarpushBoardUrl(ev: WcsEvent, lang: EmbedLang): string {
  const prefix = lang === 'en' ? '/events/' : `/${lang}/events/`;
  return `https://sugarpush.dance${prefix}${buildEventSlug(ev)}/#board`;
}

function PreviewFrame({
  doc,
  width,
  height,
  title,
  interactive = false,
}: {
  doc: string;
  width: number | null;
  height: number;
  title: string;
  interactive?: boolean;
}) {
  return (
    <div class="rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-slate-200/60 dark:bg-slate-950/60 p-2 overflow-auto">
      <iframe
        key={interactive ? 'interactive' : 'static'}
        title={title}
        srcDoc={doc}
        sandbox={interactive ? 'allow-scripts allow-popups allow-popups-to-escape-sandbox' : 'allow-scripts'}
        loading="lazy"
        class="block mx-auto rounded-lg bg-white border-0"
        style={{ width: width ? `${width}px` : '100%', maxWidth: '100%', height: `${height}px` }}
        data-embed-preview-frame
      />
    </div>
  );
}

export interface SelectedEmbedEvent {
  id: string;
  url: string;
  title: string;
  dateLabel: { de: string; en: string };
  place: string;
}

export function EmbedBuilder({
  isDe,
  initialLang,
  dataMode: controlledDataMode,
  onDataModeChange,
  onSelectedEventChange,
}: {
  isDe: boolean;
  initialLang?: EmbedLang;
  dataMode?: PreviewDataMode;
  onDataModeChange?: (mode: PreviewDataMode) => void;
  onSelectedEventChange?: (ev: SelectedEmbedEvent | null) => void;
}) {
  const uiLocale: PublicLocale = initialLang ?? (isDe ? 'de' : 'en');
  const [exampleId, setExampleId] = useState<ExampleEventId>('midnight');
  const example = EXAMPLE_EVENTS[exampleId];

  const [format, setFormat] = useState<EmbedFormat>('nudge');
  const [variant, setVariant] = useState<EmbedVariant>('webcomponent');
  const [embedLang, setEmbedLang] = useState<EmbedLang>(uiLocale);
  const [theme, setTheme] = useState<EmbedTheme>('auto');
  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [limit, setLimit] = useState('3');
  const [showDisclaimer, setShowDisclaimer] = useState(true);
  const [showFilters, setShowFilters] = useState(true);
  const [nudgeShow, setNudgeShow] = useState<NudgeShow>('all');
  const [nudgeMin, setNudgeMin] = useState('1');
  const [badgeLayout, setBadgeLayout] = useState<BadgeLayout>('1');
  const [badgeEmpty, setBadgeEmpty] = useState<BadgeEmpty>('hint');
  const [badgeOutput, setBadgeOutput] = useState<'html' | 'url' | 'markdown'>('html');

  const [previewDark, setPreviewDark] = useState(example.theme === 'dark');
  const [mobile, setMobile] = useState(false);
  const [localDataMode, setLocalDataMode] = useState<PreviewDataMode>('sample');
  const dataMode = controlledDataMode ?? localDataMode;
  const setDataMode = onDataModeChange ?? setLocalDataMode;
  const [popupOpen, setPopupOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/data/events.json')
      .then((res) => (res.ok ? (res.json() as Promise<EventsPayload>) : null))
      .then((payload) => {
        if (!active || !payload || !Array.isArray(payload.events)) return;
        setEvents(payload.events);
      })
      .catch(() => {
        // Offline/Fehler: Beispiel-Events bleiben nutzbar
      });
    return () => {
      active = false;
    };
  }, []);

  const pickableEvents = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return events
      .filter((ev) => {
        const end = ev.endDatum || ev.datum;
        return /^\d{4}-\d{2}-\d{2}$/.test(ev.datum) && end >= todayIso && hasEventDetailPage(ev);
      })
      .sort((a, b) => a.datum.localeCompare(b.datum));
  }, [events]);

  const selectedEvent = useMemo(
    () => (selectedEventId ? pickableEvents.find((ev) => ev.id === selectedEventId) : undefined),
    [pickableEvents, selectedEventId],
  );

  const eventId = selectedEvent ? selectedEvent.id : example.eventId;
  const eventUrl = selectedEvent
    ? buildSugarpushBoardUrl(selectedEvent, embedLang)
    : exampleEventUrl(example, embedLang);

  const selectedEventMeta: SelectedEmbedEvent | null = useMemo(() => {
    if (!selectedEvent) return null;
    const city = formatCityDisplayName(selectedEvent.region, selectedEvent.regionLabel);
    const place = [city, selectedEvent.countryCode].filter(Boolean).join(', ');
    return {
      id: selectedEvent.id,
      url: eventUrl,
      title: selectedEvent.titel,
      dateLabel: {
        de: formatEventDateDisplay(selectedEvent, 'de'),
        en: formatEventDateDisplay(selectedEvent, 'en'),
      },
      place,
    };
  }, [selectedEvent, eventUrl]);

  const displayExample = useMemo(
    () =>
      selectedEventMeta && selectedEvent
        ? {
            ...example,
            name: selectedEventMeta.title,
            dateLabel: {
              de: selectedEventMeta.dateLabel.de,
              en: selectedEventMeta.dateLabel.en,
              fr: formatEventDateDisplay(selectedEvent, 'fr'),
              pl: formatEventDateDisplay(selectedEvent, 'pl'),
            },
            place: {
              de: selectedEventMeta.place,
              en: selectedEventMeta.place,
              fr: selectedEventMeta.place,
              pl: selectedEventMeta.place,
            },
          }
        : example,
    [example, selectedEventMeta, selectedEvent],
  );

  useEffect(() => {
    if (!onSelectedEventChange) return;
    onSelectedEventChange(selectedEventMeta);
  }, [selectedEventMeta, onSelectedEventChange]);

  const pickExample = (id: ExampleEventId) => {
    const ex = EXAMPLE_EVENTS[id];
    setExampleId(id);
    setSelectedEventId('');
    setPreviewDark(ex.theme === 'dark');
    setDataMode('sample');
  };

  const handleSelectEvent = (id: string) => {
    setSelectedEventId(id);
    setDataMode(id ? 'live' : 'sample');
  };

  const changeLang = (next: EmbedLang) => {
    setEmbedLang(next);
  };

  const isInteractive = Boolean(selectedEvent) && (format === 'link' || dataMode === 'live');

  const cfg: EmbedConfig = {
    format,
    variant,
    eventId,
    eventUrl,
    lang: embedLang,
    theme: format === 'badge' && theme === 'auto' ? (previewDark ? 'dark' : 'light') : theme,
    limit,
    showDisclaimer,
    showFilters,
    nudgeShow,
    nudgeMin,
    badgeLayout,
    badgeEmpty,
  };

  const snippet =
    format === 'badge'
      ? badgeOutput === 'url'
        ? buildBadgeImageUrl(cfg)
        : badgeOutput === 'markdown'
          ? buildBadgeMarkdown(cfg)
          : buildSnippet(cfg)
      : buildSnippet(cfg);

  const previewDoc = useMemo(() => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    // Bei `auto` folgt die Vorschau dem gewählten Hell/Dunkel der Beispiel-Seite
    const previewCfg: EmbedConfig = { ...cfg, theme: theme === 'auto' ? (previewDark ? 'dark' : 'light') : theme };
    return buildPreviewDocument(previewCfg, displayExample, {
      dark: previewDark,
      data: dataMode,
      scriptSrc: `${origin}/embed/board.js`,
      interactive: isInteractive,
      isRealEvent: Boolean(selectedEventMeta),
    });
  }, [format, variant, eventId, eventUrl, embedLang, theme, limit, showDisclaimer, showFilters, nudgeShow, nudgeMin, badgeLayout, badgeEmpty, previewDark, dataMode, displayExample, isInteractive, selectedEventMeta]);

  useEffect(() => {
    if (!popupOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPopupOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [popupOpen]);

  const frameHeight = format === 'board' ? 560 : format === 'nudge' ? 370 : 340;
  const frameWidth = mobile ? 375 : null;

  const formats: Array<{ value: EmbedFormat; label: string; hint: string }> = [
    {
      value: 'link',
      label: pickPublic({ de: 'Link', en: 'Link', fr: 'Lien', pl: 'Link' }, uiLocale),
      hint: pickPublic(
        { de: 'Kein Code nötig', en: 'No code needed', fr: 'Sans code', pl: 'Bez kodu' },
        uiLocale,
      ),
    },
    {
      value: 'badge',
      label: pickPublic(
        { de: 'E-Mail-Badge', en: 'Email badge', fr: 'Badge e-mail', pl: 'Badge e-mail' },
        uiLocale,
      ),
      hint: pickPublic(
        { de: 'Live-Bild (PNG)', en: 'Live image (PNG)', fr: 'Image live (PNG)', pl: 'Obrazek live (PNG)' },
        uiLocale,
      ),
    },
    {
      value: 'nudge',
      label: 'Nudge',
      hint: pickPublic(
        { de: '1-Zeilen-Hinweis', en: 'One-line hint', fr: 'Info sur 1 ligne', pl: 'Wskazówka 1-linijkowa' },
        uiLocale,
      ),
    },
    {
      value: 'board',
      label: pickPublic(
        { de: 'Pinnwand-Liste', en: 'Board list', fr: 'Liste du tableau', pl: 'Lista ogłoszeń' },
        uiLocale,
      ),
      hint: pickPublic(
        { de: 'Live-Liste inline', en: 'Inline live list', fr: 'Liste live intégrée', pl: 'Lista live inline' },
        uiLocale,
      ),
    },
  ];

  const formatTitle: Record<EmbedFormat, string> = {
    link: pickPublic(
      {
        de: 'Direktlink zur Pinnwand (#board)',
        en: 'Direct link to the board (#board)',
        fr: 'Lien direct vers le tableau (#board)',
        pl: 'Bezpośredni link do tablicy (#board)',
      },
      uiLocale,
    ),
    badge: pickPublic(
      {
        de: 'E-Mail-Badge: Live-Bild für Mail & CMS',
        en: 'Email badge: live image for email & CMS',
        fr: 'Badge e-mail : image live pour e-mail & CMS',
        pl: 'Badge e-mail: obrazek live do maila i CMS',
      },
      uiLocale,
    ),
    nudge: pickPublic(
      {
        de: 'Nudge: Hinweis neben dem Anmelde-Button',
        en: 'Nudge: hint next to your register button',
        fr: 'Nudge : indication près de votre bouton d’inscription',
        pl: 'Nudge: wskazówka obok przycisku rejestracji',
      },
      uiLocale,
    ),
    board: pickPublic(
      {
        de: 'Pinnwand-Liste auf eurer Seite',
        en: 'Board list on your page',
        fr: 'Liste du tableau sur votre site',
        pl: 'Lista ogłoszeń na Twojej stronie',
      },
      uiLocale,
    ),
  };
  const formatDesc: Record<EmbedFormat, string> = {
    link: pickPublic(
      {
        de: 'Verlinkt direkt auf #board eurer Event-Seite – in der Wartelisten-Mail, den Ticket-FAQ, der Instagram-Bio oder in Community-Gruppen.',
        en: 'Link straight to #board on your event page – in waitlist emails, ticket FAQs, your Instagram bio, or community groups.',
        fr: 'Renvoie directement vers #board sur la page de votre événement : e-mails de liste d’attente, FAQ billetterie, bio Instagram ou groupes.',
        pl: 'Linkuje bezpośrednio do #board na stronie wydarzenia — w mailu o liście rezerwowej, FAQ biletowym, bio na Instagramie lub grupach.',
      },
      uiLocale,
    ),
    badge: pickPublic(
      {
        de: 'Ein automatisch aktualisiertes PNG-Bild (kein JavaScript nötig) – funktioniert in Gmail, Outlook, Apple Mail, Newsletter-Tools und Markdown. Wählt kompakt (1 Zeile) oder Karte mit Button (2 Zeilen).',
        en: 'An auto-updating PNG image (no JavaScript needed) – works in Gmail, Outlook, Apple Mail, newsletter tools, and Markdown. Choose compact (1 line) or card with button (2 lines).',
        fr: 'Une image PNG mise à jour automatiquement (sans JavaScript) — compatible Gmail, Outlook, Apple Mail, newsletters et Markdown. Format compact (1 ligne) ou carte avec bouton (2 lignes).',
        pl: 'Automatycznie aktualizowany obrazek PNG (bez JavaScriptu) — działa w Gmail, Outlook, Apple Mail, newsletterach i Markdown. Wybierz kompakt (1 linia) lub kartę z przyciskiem (2 linie).',
      },
      uiLocale,
    ),
    nudge: pickPublic(
      {
        de: 'Eine Zeile wie „2 Tickets zur Weitergabe · 3 Follower suchen einen Leader“. Gibt es nichts zu zeigen, verschwindet sie komplett.',
        en: 'One line like “2 tickets available · 3 Followers looking for a Leader”. If there is nothing to show, it disappears entirely.',
        fr: 'Une ligne du type « 2 billets disponibles · 3 Followers cherchent un Leader ». S’il n’y a rien à afficher, elle disparaît totalement.',
        pl: 'Jedna linijka, np. „2 bilety dostępne · 3 Follower szukają Leadera”. Jeśli nie ma nic do pokazania, znika całkowicie.',
      },
      uiLocale,
    ),
    board: pickPublic(
      {
        de: 'Die aktuelle Pinnwand als Liste, mit Filter und Links zu „Eintrag erstellen“ und „Nachricht“. Schreibaktionen laufen auf sugarpush.dance.',
        en: 'The current board as a list with filters and links to “New post” and “Message”. Write actions happen on sugarpush.dance.',
        fr: 'Le tableau actuel sous forme de liste avec filtres et liens vers « Nouvelle annonce » et « Message ». Les actions se font sur sugarpush.dance.',
        pl: 'Aktualna tablica jako lista z filtrami i linkami do „Nowe ogłoszenie” oraz „Wiadomość”. Wysyłanie działa na sugarpush.dance.',
      },
      uiLocale,
    ),
  };

  return (
    <section class="space-y-5" data-embed-builder>
      <div class="text-center space-y-1">
        <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white">
          {pickPublic(
            {
              de: 'Einbindung zusammenstellen',
              en: 'Build your integration',
              fr: 'Configurer votre intégration',
              pl: 'Skonfiguruj integrację',
            },
            uiLocale,
          )}
        </h2>
        <p class="text-xs sm:text-sm text-wcsNavy-500 dark:text-slate-400">
          {pickPublic(
            {
              de: '1 Format wählen · 2 Event suchen & Einstellungen anpassen · 3 Code kopieren.',
              en: '1 Choose a format · 2 Search your event & adjust settings · 3 Copy the code.',
              fr: '1 Choisissez un format · 2 Recherchez votre événement & ajustez les options · 3 Copiez le code.',
              pl: '1 Wybierz format · 2 Wyszukaj wydarzenie i ustaw opcje · 3 Skopiuj kod.',
            },
            uiLocale,
          )}
        </p>
      </div>

      {/* Schritt 1: Format + Beispiel-Event */}
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div role="tablist" aria-label="Format" class="flex flex-wrap gap-2">
          {formats.map((f) => (
            <button
              key={f.value}
              type="button"
              role="tab"
              aria-selected={format === f.value}
              data-embed-format={f.value}
              onClick={() => setFormat(f.value)}
              class={`px-4 py-2 rounded-xl text-sm font-semibold border transition-colors cursor-pointer text-left ${
                format === f.value
                  ? 'bg-wcsNavy-900 text-white border-wcsNavy-900 dark:bg-wcsPink-500 dark:text-wcsNavy-950 dark:border-wcsPink-500'
                  : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700'
              }`}
            >
              <span class="block">{f.label}</span>
              <span class="block text-[11px] font-normal opacity-80">{f.hint}</span>
            </button>
          ))}
        </div>
        <div class="flex items-center gap-2 text-xs text-wcsNavy-600 dark:text-slate-300">
          <span class="font-semibold">
            {pickPublic(
              {
                de: 'Beispiel-Event:',
                en: 'Example event:',
                fr: 'Événement d’exemple :',
                pl: 'Przykładowe wydarzenie:',
              },
              uiLocale,
            )}
          </span>
          <Segmented<ExampleEventId>
            label={pickPublic(
              {
                de: 'Beispiel-Event',
                en: 'Example event',
                fr: 'Événement d’exemple',
                pl: 'Przykładowe wydarzenie',
              },
              uiLocale,
            )}
            value={exampleId}
            onChange={pickExample}
            options={[
              { value: 'midnight', label: 'Midnight Swing' },
              { value: 'rivercity', label: 'River City WCS' },
            ]}
          />
        </div>
      </div>

      <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm overflow-hidden">
        <div class="px-5 pt-5">
          <h3 class="text-lg font-bold text-wcsNavy-900 dark:text-white">{formatTitle[format]}</h3>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300 mt-1 leading-relaxed">{formatDesc[format]}</p>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 p-5">
          {/* Links: Einstellungen + Code */}
          <div class="space-y-4 min-w-0">
            <div class="space-y-1.5 text-xs">
              <label
                htmlFor="embed-event-search"
                class="block font-semibold text-wcsNavy-700 dark:text-slate-300"
              >
                {pickPublic(
                  {
                    de: 'Event auswählen',
                    en: 'Select your event',
                    fr: 'Choisissez votre événement',
                    pl: 'Wybierz swoje wydarzenie',
                  },
                  uiLocale,
                )}
              </label>
              <BoardEventCombobox
                events={pickableEvents}
                selectedEvent={selectedEvent}
                onSelect={handleSelectEvent}
                postCounts={EMPTY_POST_COUNTS}
                locale={uiLocale}
                inputId="embed-event-search"
              />
              <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                {selectedEvent
                  ? pickPublic(
                      {
                        de: 'Event-ID und Event-URL werden automatisch im Code eingetragen.',
                        en: 'Event ID and Event URL are filled into the code automatically.',
                        fr: 'L’identifiant et l’URL de l’événement sont renseignés automatiquement dans le code.',
                        pl: 'ID oraz URL wydarzenia są uzupełniane w kodzie automatycznie.',
                      },
                      uiLocale,
                    )
                  : pickPublic(
                      {
                        de: 'Aktuell wird ein fiktives Beispiel-Event verwendet. Suche oben nach eurem Event für den fertigen Code.',
                        en: 'Currently using a fictional example event. Search for your event above to generate your real code.',
                        fr: 'Un événement fictif est utilisé pour le moment. Recherchez votre événement ci-dessus pour générer votre code.',
                        pl: 'Obecnie używane jest przykładowe wydarzenie. Wyszukaj swoje wydarzenie powyżej, aby wygenerować gotowy kod.',
                      },
                      uiLocale,
                    )}
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              {format !== 'link' && (
                <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                  <span>
                    {pickPublic(
                      {
                        de: 'Event-ID (automatisch)',
                        en: 'Event ID (automatic)',
                        fr: 'ID de l’événement (auto)',
                        pl: 'ID wydarzenia (auto)',
                      },
                      uiLocale,
                    )}
                  </span>
                  <input
                    type="text"
                    value={eventId}
                    readOnly
                    aria-readonly="true"
                    class={`${READONLY_FIELD_CLASS} font-mono`}
                    data-embed-field="event-id"
                  />
                </label>
              )}
              <div class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                <span>
                  {pickPublic(
                    { de: 'Sprache', en: 'Language', fr: 'Langue', pl: 'Język' },
                    uiLocale,
                  )}
                </span>
                <Segmented<EmbedLang>
                  label={pickPublic(
                    { de: 'Sprache', en: 'Language', fr: 'Langue', pl: 'Język' },
                    uiLocale,
                  )}
                  value={embedLang}
                  onChange={changeLang}
                  options={[
                    { value: 'de', label: 'DE' },
                    { value: 'en', label: 'EN' },
                    { value: 'fr', label: 'FR' },
                    { value: 'pl', label: 'PL' },
                  ]}
                />
              </div>
              <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300 sm:col-span-2">
                <span>
                  {pickPublic(
                    {
                      de: 'Event-URL auf sugarpush.dance (automatisch, mit #board)',
                      en: 'Event URL on sugarpush.dance (automatic, with #board)',
                      fr: 'URL de l’événement sur sugarpush.dance (auto, avec #board)',
                      pl: 'URL wydarzenia na sugarpush.dance (auto, z #board)',
                    },
                    uiLocale,
                  )}
                </span>
                <input
                  type="url"
                  value={eventUrl}
                  readOnly
                  aria-readonly="true"
                  class={`${READONLY_FIELD_CLASS} font-mono`}
                  data-embed-field="event-url"
                />
              </label>

              {format !== 'link' && (
                <div class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                  <span>
                    {pickPublic(
                      { de: 'Theme', en: 'Theme', fr: 'Thème', pl: 'Motyw' },
                      uiLocale,
                    )}
                  </span>
                  {format === 'badge' ? (
                    <Segmented<'light' | 'dark'>
                      label="Theme"
                      value={theme === 'dark' ? 'dark' : 'light'}
                      onChange={setTheme}
                      options={[
                        { value: 'light', label: 'light' },
                        { value: 'dark', label: 'dark' },
                      ]}
                    />
                  ) : (
                    <Segmented<EmbedTheme>
                      label="Theme"
                      value={theme}
                      onChange={setTheme}
                      options={[
                        { value: 'auto', label: 'auto' },
                        { value: 'light', label: 'light' },
                        { value: 'dark', label: 'dark' },
                      ]}
                    />
                  )}
                </div>
              )}

              {(format === 'badge' || format === 'nudge' || format === 'board') && (
                <div class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                  <span>
                    {pickPublic(
                      {
                        de: 'Anzeigen (show)',
                        en: 'Show (show)',
                        fr: 'Afficher (show)',
                        pl: 'Pokaż (show)',
                      },
                      uiLocale,
                    )}
                  </span>
                  <Segmented<NudgeShow>
                    label="show"
                    value={nudgeShow}
                    onChange={setNudgeShow}
                    options={[
                      {
                        value: 'all',
                        label: pickPublic(
                          { de: 'alles', en: 'all', fr: 'tout', pl: 'wszystko' },
                          uiLocale,
                        ),
                      },
                      {
                        value: 'tickets',
                        label: pickPublic(
                          { de: 'Tickets', en: 'Tickets', fr: 'Billets', pl: 'Bilety' },
                          uiLocale,
                        ),
                      },
                      {
                        value: 'partners',
                        label: pickPublic(
                          { de: 'Partner', en: 'Partners', fr: 'Partenaires', pl: 'Partnerzy' },
                          uiLocale,
                        ),
                      },
                    ]}
                  />
                </div>
              )}

              {format === 'badge' && (
                <>
                  <div class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                    <span>
                      {pickPublic(
                        { de: 'Layout', en: 'Layout', fr: 'Disposition', pl: 'Układ' },
                        uiLocale,
                      )}
                    </span>
                    <Segmented<BadgeLayout>
                      label="Layout"
                      value={badgeLayout}
                      onChange={setBadgeLayout}
                      options={[
                        {
                          value: '1',
                          label: pickPublic(
                            { de: '1 Zeile', en: '1 line', fr: '1 ligne', pl: '1 linia' },
                            uiLocale,
                          ),
                        },
                        {
                          value: '2',
                          label: pickPublic(
                            { de: '2 Zeilen', en: '2 lines', fr: '2 lignes', pl: '2 linie' },
                            uiLocale,
                          ),
                        },
                      ]}
                    />
                  </div>
                  <div class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                    <span>
                      {pickPublic(
                        {
                          de: 'Bei 0 Einträgen',
                          en: 'When empty',
                          fr: 'Si vide',
                          pl: 'Gdy puste',
                        },
                        uiLocale,
                      )}
                    </span>
                    <Segmented<BadgeEmpty>
                      label={pickPublic(
                        {
                          de: 'Bei 0 Einträgen',
                          en: 'When empty',
                          fr: 'Si vide',
                          pl: 'Gdy puste',
                        },
                        uiLocale,
                      )}
                      value={badgeEmpty}
                      onChange={setBadgeEmpty}
                      options={[
                        {
                          value: 'hint',
                          label: pickPublic(
                            { de: 'Hinweis', en: 'Hint', fr: 'Info', pl: 'Podpowiedź' },
                            uiLocale,
                          ),
                        },
                        {
                          value: 'hide',
                          label: pickPublic(
                            { de: 'Ausblenden', en: 'Hide', fr: 'Masquer', pl: 'Ukryj' },
                            uiLocale,
                          ),
                        },
                      ]}
                    />
                  </div>
                </>
              )}

              {format === 'nudge' && (
                <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                  <span>
                    {pickPublic(
                      {
                        de: 'Erst ab Anzahl (min)',
                        en: 'Only from count (min)',
                        fr: 'À partir de (min)',
                        pl: 'Pokaż od liczby (min)',
                      },
                      uiLocale,
                    )}
                  </span>
                  <input
                    type="number"
                    min="1"
                    max="99"
                    value={nudgeMin}
                    onInput={(e) => setNudgeMin((e.target as HTMLInputElement).value)}
                    class={FIELD_CLASS}
                  />
                </label>
              )}

              {format === 'board' && (
                <>
                  <label class="flex flex-col gap-1 font-semibold text-wcsNavy-700 dark:text-slate-300">
                    <span>
                      {pickPublic(
                        {
                          de: 'Max. Einträge (limit)',
                          en: 'Max entries (limit)',
                          fr: 'Max. d’annonces (limit)',
                          pl: 'Maks. wpisów (limit)',
                        },
                        uiLocale,
                      )}
                    </span>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={limit}
                      onInput={(e) => setLimit((e.target as HTMLInputElement).value)}
                      class={FIELD_CLASS}
                    />
                  </label>
                  <label class="flex items-center gap-2 font-semibold text-wcsNavy-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={showFilters}
                      onChange={(e) => setShowFilters((e.target as HTMLInputElement).checked)}
                      class="rounded border-slate-300"
                      data-embed-field="show-filters"
                    />
                    <span>
                      {pickPublic(
                        {
                          de: 'Filter-Buttons anzeigen',
                          en: 'Show filter buttons',
                          fr: 'Afficher les filtres',
                          pl: 'Pokaż przyciski filtrów',
                        },
                        uiLocale,
                      )}
                    </span>
                  </label>
                  <label class="flex items-center gap-2 font-semibold text-wcsNavy-700 dark:text-slate-300">
                    <input
                      type="checkbox"
                      checked={showDisclaimer}
                      onChange={(e) => setShowDisclaimer((e.target as HTMLInputElement).checked)}
                      class="rounded border-slate-300"
                    />
                    <span>
                      {pickPublic(
                        {
                          de: 'Hinweistext anzeigen',
                          en: 'Show disclaimer',
                          fr: 'Afficher l’avertissement',
                          pl: 'Pokaż informację prawną',
                        },
                        uiLocale,
                      )}
                    </span>
                  </label>
                </>
              )}
            </div>

            {format !== 'link' && format !== 'badge' && (
              <div class="flex flex-wrap items-center gap-2 text-xs text-wcsNavy-700 dark:text-slate-300">
                <span class="font-semibold">
                  {pickPublic(
                    {
                      de: 'Einbindung:',
                      en: 'Integration:',
                      fr: 'Intégration :',
                      pl: 'Integracja:',
                    },
                    uiLocale,
                  )}
                </span>
                <Segmented<EmbedVariant>
                  label={pickPublic(
                    {
                      de: 'Einbindung',
                      en: 'Integration',
                      fr: 'Intégration',
                      pl: 'Integracja',
                    },
                    uiLocale,
                  )}
                  value={variant}
                  onChange={setVariant}
                  options={[
                    { value: 'webcomponent', label: 'Web Component' },
                    {
                      value: 'loader',
                      label: pickPublic(
                        {
                          de: 'JS-Loader (DIV)',
                          en: 'JS loader (DIV)',
                          fr: 'Chargeur JS (DIV)',
                          pl: 'JS loader (DIV)',
                        },
                        uiLocale,
                      ),
                    },
                  ]}
                />
              </div>
            )}
            {format !== 'link' && format !== 'badge' && (
              <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                {variant === 'webcomponent'
                  ? pickPublic(
                      {
                        de: 'Empfohlen: eigenes Tag mit Shadow DOM, keine CSS-Konflikte.',
                        en: 'Recommended: custom tag with Shadow DOM, no CSS clashes.',
                        fr: 'Recommandé : balise dédiée avec Shadow DOM, sans conflit CSS.',
                        pl: 'Zalecane: własny tag z Shadow DOM, brak konfliktów CSS.',
                      },
                      uiLocale,
                    )
                  : pickPublic(
                      {
                        de: 'Fallback, falls euer CMS unbekannte HTML-Tags entfernt – gleiche Optik.',
                        en: 'Fallback if your CMS strips unknown HTML tags – same look.',
                        fr: 'Alternative si votre CMS supprime les balises inconnues — rendu identique.',
                        pl: 'Alternatywa, jeśli Twój CMS usuwa nieznane tagi HTML — identyczny wygląd.',
                      },
                      uiLocale,
                    )}
              </p>
            )}

            <div class="space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                {format === 'badge' ? (
                  <Segmented<'html' | 'url' | 'markdown'>
                    label={pickPublic(
                      {
                        de: 'Ausgabeformat',
                        en: 'Output format',
                        fr: 'Format de sortie',
                        pl: 'Format wyjściowy',
                      },
                      uiLocale,
                    )}
                    value={badgeOutput}
                    onChange={setBadgeOutput}
                    options={[
                      { value: 'html', label: 'HTML' },
                      {
                        value: 'url',
                        label: pickPublic(
                          { de: 'Bild-URL', en: 'Image URL', fr: 'URL de l’image', pl: 'URL obrazka' },
                          uiLocale,
                        ),
                      },
                      { value: 'markdown', label: 'Markdown' },
                    ]}
                  />
                ) : (
                  <span class="text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
                    {format === 'link'
                      ? pickPublic(
                          { de: 'HTML-Link', en: 'HTML link', fr: 'Lien HTML', pl: 'Link HTML' },
                          uiLocale,
                        )
                      : pickPublic(
                          { de: 'Code', en: 'Code', fr: 'Code', pl: 'Kod' },
                          uiLocale,
                        )}
                  </span>
                )}
                <CopyButton
                  text={snippet}
                  label={pickPublic(
                    {
                      de: 'Code kopieren',
                      en: 'Copy code',
                      fr: 'Copier le code',
                      pl: 'Kopiuj kod',
                    },
                    uiLocale,
                  )}
                  copiedLabel={pickPublic(
                    { de: 'Kopiert!', en: 'Copied!', fr: 'Copié !', pl: 'Skopiowano!' },
                    uiLocale,
                  )}
                />
              </div>
              <pre
                class="rounded-xl bg-wcsNavy-950 text-slate-100 p-4 text-xs leading-relaxed overflow-x-auto"
                data-embed-snippet
              >
                <code>{snippet}</code>
              </pre>
              {format === 'badge' && (
                <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                  {pickPublic(
                    {
                      de: 'Funktioniert als PNG in Gmail, Outlook & Apple Mail. E-Mail-Clients cachen Bilder kurzzeitig (5 Min Cache).',
                      en: 'Works as PNG in Gmail, Outlook & Apple Mail. Email clients cache images briefly (5 min cache).',
                      fr: 'Fonctionne en PNG dans Gmail, Outlook et Apple Mail. Les clients e-mail mettent l’image en cache brièvement (5 min).',
                      pl: 'Działa jako PNG w Gmailu, Outlooku i Apple Mail. Klienci poczty krótko buforują obrazki (5 min cache).',
                    },
                    uiLocale,
                  )}
                </p>
              )}
              {format === 'link' && (
                <div class="space-y-2 pt-1">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-xs font-semibold text-wcsNavy-700 dark:text-slate-300">
                      {pickPublic(
                        {
                          de: 'Textbaustein (Mail, Social Media)',
                          en: 'Text snippet (email, social media)',
                          fr: 'Texte prêt à l’emploi (e-mail, réseaux)',
                          pl: 'Gotowy tekst (e-mail, social media)',
                        },
                        uiLocale,
                      )}
                    </span>
                    <CopyButton
                      text={buildLinkText(cfg)}
                      label={pickPublic(
                        {
                          de: 'Text kopieren',
                          en: 'Copy text',
                          fr: 'Copier le texte',
                          pl: 'Kopiuj tekst',
                        },
                        uiLocale,
                      )}
                      copiedLabel={pickPublic(
                        { de: 'Kopiert!', en: 'Copied!', fr: 'Copié !', pl: 'Skopiowano!' },
                        uiLocale,
                      )}
                    />
                  </div>
                  <pre class="rounded-xl bg-wcsNavy-950 text-slate-100 p-4 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
                    {buildLinkText(cfg)}
                  </pre>
                </div>
              )}
            </div>
          </div>

          {/* Rechts: Live-Vorschau */}
          <div class="space-y-3 min-w-0" data-embed-preview>
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h4 class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Live-Vorschau',
                    en: 'Live preview',
                    fr: 'Aperçu en direct',
                    pl: 'Podgląd na żywo',
                  },
                  uiLocale,
                )}
              </h4>
              <div class="flex flex-wrap items-center gap-2">
                <Segmented<'light' | 'dark'>
                  label={pickPublic(
                    {
                      de: 'Hell/Dunkel',
                      en: 'Light/Dark',
                      fr: 'Clair/Sombre',
                      pl: 'Jasny/Ciemny',
                    },
                    uiLocale,
                  )}
                  value={previewDark ? 'dark' : 'light'}
                  onChange={(v) => setPreviewDark(v === 'dark')}
                  options={[
                    {
                      value: 'light',
                      label: pickPublic(
                        { de: 'Hell', en: 'Light', fr: 'Clair', pl: 'Jasny' },
                        uiLocale,
                      ),
                    },
                    {
                      value: 'dark',
                      label: pickPublic(
                        { de: 'Dunkel', en: 'Dark', fr: 'Sombre', pl: 'Ciemny' },
                        uiLocale,
                      ),
                    },
                  ]}
                />
                <Segmented<'desktop' | 'mobile'>
                  label={pickPublic(
                    { de: 'Breite', en: 'Width', fr: 'Largeur', pl: 'Szerokość' },
                    uiLocale,
                  )}
                  value={mobile ? 'mobile' : 'desktop'}
                  onChange={(v) => setMobile(v === 'mobile')}
                  options={[
                    { value: 'desktop', label: 'Desktop' },
                    {
                      value: 'mobile',
                      label: pickPublic(
                        { de: 'Mobil', en: 'Mobile', fr: 'Mobile', pl: 'Telefon' },
                        uiLocale,
                      ),
                    },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => setPopupOpen(true)}
                  data-embed-popup-open
                  class="px-3 py-1.5 rounded-lg text-xs font-semibold border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 cursor-pointer"
                >
                  {pickPublic(
                    {
                      de: 'Im Pop-up öffnen ↗',
                      en: 'Open in pop-up ↗',
                      fr: 'Ouvrir en pop-up ↗',
                      pl: 'Otwórz w oknie ↗',
                    },
                    uiLocale,
                  )}
                </button>
              </div>
            </div>
            {format !== 'link' && (
              <div class="flex flex-wrap items-center justify-between gap-2" data-embed-data-toggle>
                <span class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                  {pickPublic(
                    {
                      de: 'Datenstand:',
                      en: 'Data state:',
                      fr: 'État des données :',
                      pl: 'Stan danych:',
                    },
                    uiLocale,
                  )}
                </span>
                <Segmented<PreviewDataMode>
                  label={pickPublic(
                    {
                      de: 'Vorschaudaten',
                      en: 'Preview data',
                      fr: 'Données d’aperçu',
                      pl: 'Dane podglądu',
                    },
                    uiLocale,
                  )}
                  value={dataMode}
                  onChange={setDataMode}
                  options={[
                    {
                      value: 'sample',
                      label: pickPublic(
                        {
                          de: 'Mit Einträgen',
                          en: 'With entries',
                          fr: 'Avec annonces',
                          pl: 'Z wpisami',
                        },
                        uiLocale,
                      ),
                    },
                    {
                      value: 'empty',
                      label: pickPublic(
                        {
                          de: 'Leer / < min',
                          en: 'Empty / < min',
                          fr: 'Vide / < min',
                          pl: 'Puste / < min',
                        },
                        uiLocale,
                      ),
                    },
                    ...(selectedEvent
                      ? [
                          {
                            value: 'live' as const,
                            label: pickPublic(
                              { de: 'Live', en: 'Live', fr: 'En direct', pl: 'Na żywo' },
                              uiLocale,
                            ),
                          },
                        ]
                      : []),
                  ]}
                />
              </div>
            )}
            <PreviewFrame
              doc={previewDoc}
              width={frameWidth}
              height={frameHeight}
              title={pickPublic(
                {
                  de: 'Live-Vorschau der Einbindung',
                  en: 'Live preview of the integration',
                  fr: 'Aperçu en direct de l’intégration',
                  pl: 'Podgląd integracji na żywo',
                },
                uiLocale,
              )}
              interactive={isInteractive}
            />
            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
              {isInteractive
                ? pickPublic(
                    {
                      de: 'Interaktive Live-Vorschau: Klicks öffnen euer echtes Event in einem neuen Tab (ohne Tracking).',
                      en: 'Interactive live preview: clicks open your real event in a new tab (no tracking).',
                      fr: 'Aperçu interactif : les clics ouvrent votre vrai événement dans un nouvel onglet (sans suivi).',
                      pl: 'Interaktywny podgląd: kliknięcia otwierają prawdziwe wydarzenie w nowej karcie (bez śledzenia).',
                    },
                    uiLocale,
                  )
                : dataMode === 'sample'
                  ? pickPublic(
                      {
                        de: 'Fiktive Beispieldaten. Klicks sind in der Vorschau deaktiviert.',
                        en: 'Fictional sample data. Clicks are disabled in the preview.',
                        fr: 'Données d’exemple fictives. Les clics sont désactivés dans l’aperçu.',
                        pl: 'Przykładowe fikcyjne dane. Kliknięcia w podglądzie są wyłączone.',
                      },
                      uiLocale,
                    )
                  : pickPublic(
                      {
                        de: 'Zustand ohne Einträge bzw. unter der Mindestanzahl (min).',
                        en: 'State with zero entries or below minimum count (min).',
                        fr: 'État sans annonce ou sous le nombre minimal (min).',
                        pl: 'Stan bez wpisów lub poniżej minimalnej liczby (min).',
                      },
                      uiLocale,
                    )}
            </p>
          </div>
        </div>
      </div>

      {popupOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={pickPublic(
            {
              de: 'Große Vorschau',
              en: 'Large preview',
              fr: 'Grand aperçu',
              pl: 'Duży podgląd',
            },
            uiLocale,
          )}
          data-embed-popup
          class="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPopupOpen(false);
          }}
        >
          <div class="w-full max-w-[980px] max-h-[92vh] flex flex-col rounded-2xl overflow-hidden shadow-2xl border border-slate-700 bg-slate-900">
            <div class="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 text-xs text-slate-300 border-b border-slate-800">
              <span class="font-semibold truncate">
                {[
                  displayExample.name,
                  displayExample.place[embedLang],
                  selectedEventMeta
                    ? pickPublic(
                        {
                          de: 'Beispiel-Layout',
                          en: 'example layout',
                          fr: 'mise en page d’exemple',
                          pl: 'przykładowy układ',
                        },
                        uiLocale,
                      )
                    : pickPublic(
                        {
                          de: 'fiktives Beispiel',
                          en: 'fictional example',
                          fr: 'exemple fictif',
                          pl: 'fikcyjny przykład',
                        },
                        uiLocale,
                      ),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
              <div class="flex flex-wrap items-center gap-2">
                {format !== 'link' && (
                  <div data-embed-popup-data-toggle>
                    <Segmented<PreviewDataMode>
                      label={pickPublic(
                        {
                          de: 'Vorschaudaten im Pop-up',
                          en: 'Popup preview data',
                          fr: 'Données d’aperçu du pop-up',
                          pl: 'Dane podglądu w oknie',
                        },
                        uiLocale,
                      )}
                      value={dataMode}
                      onChange={setDataMode}
                      options={[
                        {
                          value: 'sample',
                          label: pickPublic(
                            {
                              de: 'Mit Einträgen',
                              en: 'With entries',
                              fr: 'Avec annonces',
                              pl: 'Z wpisami',
                            },
                            uiLocale,
                          ),
                        },
                        {
                          value: 'empty',
                          label: pickPublic(
                            {
                              de: 'Leer / < min',
                              en: 'Empty / < min',
                              fr: 'Vide / < min',
                              pl: 'Puste / < min',
                            },
                            uiLocale,
                          ),
                        },
                        ...(selectedEvent
                          ? [
                              {
                                value: 'live' as const,
                                label: pickPublic(
                                  { de: 'Live', en: 'Live', fr: 'En direct', pl: 'Na żywo' },
                                  uiLocale,
                                ),
                              },
                            ]
                          : []),
                      ]}
                    />
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setPopupOpen(false)}
                  class="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold cursor-pointer"
                >
                  {pickPublic(
                    { de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' },
                    uiLocale,
                  )}{' '}
                  ×
                </button>
              </div>
            </div>
            <div class="flex-1 overflow-auto p-3 bg-slate-950">
              <PreviewFrame
                doc={previewDoc}
                width={mobile ? 375 : null}
                height={format === 'board' ? 640 : 380}
                title={pickPublic(
                  {
                    de: 'Große Live-Vorschau',
                    en: 'Large live preview',
                    fr: 'Grand aperçu en direct',
                    pl: 'Duży podgląd na żywo',
                  },
                  uiLocale,
                )}
                interactive={isInteractive}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
