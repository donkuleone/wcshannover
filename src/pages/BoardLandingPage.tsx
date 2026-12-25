import {
  BOARD_LANDING_SETTINGS_DEFAULTS,
  normalizeBoardLandingSettings,
  type BoardLandingSettings,
} from '../lib/boardLandingSettings';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { BoardEventCombobox } from '../components/BoardEventCombobox';
import { BoardPostModal } from '../components/BoardPostModal';
import { BpmModal } from '../components/BpmModal';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { SubmitEventModal } from '../components/SubmitEventModal';
import { trackUmamiEvent } from '../lib/analytics';
import {
  formatBoardPairupPurposeLabel,
  formatBoardPostAge,
  formatBoardPostSummary,
  getBoardPostBadgeLabel,
  renderBoardAvatarSvg,
  type BoardPostPublic,
  type BoardType,
} from '../lib/board.ts';
import {
  BOARD_LANDING_EVENTS,
  BOARD_LANDING_PRESETS,
  BOARD_RADIUS_OPTIONS,
  buildBoardLandingShareUrl,
  computeBoardCountryCounts,
  countBoardLandingPosts,
  filterBoardLandingPosts,
  formatBoardLandingCounter,
  groupBoardPostsByEvent,
  normalizeBoardCountryCode,
  parseBoardLandingPreview,
  shouldShowBoardInvitation,
  splitBoardPostsByFocus,
  type BoardLandingPreviewMode,
  type BoardRadiusKm,
  getBoardLandingPath,
  getBoardLandingState,
  parseBoardLandingFilters,
  type BoardLandingPost,
  type BoardLandingPreset,
  type BoardLandingRole,
} from '../lib/boardLanding.ts';
import { LOCATION_PIN_INNER_PATH, LOCATION_PIN_OUTER_PATH } from '../lib/brandIcons.ts';
import { formatCityDisplayName } from '../lib/geo.ts';
import { getCountryName, getCurrentLocale, getLocalizedRoute, type Locale } from '../lib/i18n.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import type { EventsPayload, WcsEvent } from '../lib/types.ts';

interface BoardLandingPageProps {
  preset: BoardLandingPreset;
}

interface PresetCopy {
  badge: string;
  h1: string;
  intro: string;
  emptyTitle: string;
  emptyText: string;
  faqQ: string;
  faqA: string;
}

const COPY: Record<BoardLandingPreset, Record<Locale, PresetCopy>> = {
  all: {
    en: {
      badge: 'Community swap board · free',
      h1: 'Ticket swap & registration partners for West Coast Swing',
      intro:
        'Sold out? On the waitlist? Or a pass you can’t use? Dancers pass on tickets at face value and find registration partners here – free, without fees, organized by the community.',
      emptyTitle: 'It’s quiet here right now – be the first',
      emptyText:
        'Every ticket that finds a new dancer and every pair that gets off the waitlist starts with one post. It takes about 30 seconds.',
      faqQ: 'What is the swap board?',
      faqA: 'A community notice board attached to every event: dancers offer or request tickets at face value and look for a registration partner when a waitlist is split by role. Payment and name transfer always stay with the organizer.',
    },
    de: {
      badge: 'Community-Pinnwand · kostenlos',
      h1: 'Ticket-Weitergabe & Anmeldepartner:innen für West Coast Swing',
      intro:
        'Ausverkauft? Auf der Warteliste? Oder ein Pass, den du nicht nutzen kannst? Hier geben Tänzer:innen Tickets zum Originalpreis weiter und finden Anmeldepartner:innen – kostenlos, ohne Gebühren, von der Community.',
      emptyTitle: 'Noch ist es ruhig hier – sei die erste Person',
      emptyText:
        'Jedes Ticket, das eine neue Tänzer:in findet, und jedes Paar, das von der Warteliste kommt, beginnt mit einem Eintrag. Das dauert etwa 30 Sekunden.',
      faqQ: 'Was ist die Pinnwand?',
      faqA: 'Eine Community-Pinnwand an jedem Event: Tänzer:innen bieten Tickets zum Originalpreis an oder suchen welche und finden Anmeldepartner:innen, wenn eine Warteliste nach Rollen getrennt läuft. Zahlung und Umschreibung bleiben immer beim Veranstalter.',
    },
  },
  tickets: {
    en: {
      badge: 'Ticket swap · face value only',
      h1: 'Ticket swap for West Coast Swing events',
      intro:
        'A pass left over, or still looking for one? Offer your ticket or request one here – at face value, free of charge. The organizer handles the official name transfer.',
      emptyTitle: 'No tickets listed yet – be the first',
      emptyText:
        'Can’t make it? Don’t let your pass go to waste. Post it once and interested dancers contact you by e-mail.',
      faqQ: 'How does a ticket swap work?',
      faqA: 'Post your offer or request on the event’s board, agree on the details with the other person by e-mail, and ask the organizer to transfer the name. We never handle payments – prices stay at face value.',
    },
    de: {
      badge: 'Ticket-Weitergabe · nur zum Originalpreis',
      h1: 'Ticket-Weitergabe für West-Coast-Swing-Events',
      intro:
        'Ein Pass übrig oder noch auf der Suche? Biete dein Ticket an oder frag nach einem – zum Originalpreis und kostenlos. Die offizielle Umschreibung macht der Veranstalter.',
      emptyTitle: 'Noch keine Tickets eingetragen – sei die erste Person',
      emptyText:
        'Du kannst nicht kommen? Lass deinen Pass nicht verfallen. Einmal eintragen, interessierte Tänzer:innen melden sich per E-Mail bei dir.',
      faqQ: 'Wie funktioniert die Ticket-Weitergabe?',
      faqA: 'Du trägst Angebot oder Gesuch auf der Pinnwand des Events ein, klärst die Details per E-Mail mit der anderen Person und bittest den Veranstalter um die Umschreibung. Wir wickeln keine Zahlungen ab – der Preis bleibt der Originalpreis.',
    },
  },
  partner: {
    en: {
      badge: 'Registration partner search',
      h1: 'Find a registration partner and skip the waitlist',
      intro:
        'Many West Coast Swing events run separate Leader and Follower waitlists. Find a dancer in the missing role here and register together – no dance-partner obligation.',
      emptyTitle: 'Nobody is searching yet – be the first',
      emptyText:
        'On the waitlist as a Follower or Leader? One post tells everyone else that you’re ready to register together.',
      faqQ: 'How does the partner search help against waitlists?',
      faqA: 'Where registration is in pairs, a Follower waits for a Leader (or vice versa). Post your role, pass type and period; once someone matches, you register together on the organizer’s website. You are not obliged to dance together.',
    },
    de: {
      badge: 'Anmeldepartner:in gesucht',
      h1: 'Anmeldepartner:in finden und an der Warteliste vorbeikommen',
      intro:
        'Viele West-Coast-Swing-Events führen getrennte Leader- und Follower-Wartelisten. Finde hier eine Person in der fehlenden Rolle und meldet euch gemeinsam an – ohne Tanzpartner-Zwang.',
      emptyTitle: 'Noch sucht niemand – sei die erste Person',
      emptyText:
        'Als Follower oder Leader auf der Warteliste? Ein Eintrag zeigt allen anderen, dass du bereit bist, dich gemeinsam anzumelden.',
      faqQ: 'Wie hilft die Partnersuche gegen Wartelisten?',
      faqA: 'Wo paarweise angemeldet wird, wartet eine Follower:in auf eine Leader:in (oder umgekehrt). Trag Rolle, Pass-Typ und Zeitraum ein; sobald jemand passt, meldet ihr euch gemeinsam auf der Seite des Veranstalters an. Du bist nicht verpflichtet, miteinander zu tanzen.',
    },
  },
};

const CTA_OFFER_TICKET = { en: 'Offer a ticket', de: 'Ticket anbieten' };
const CTA_FIND_PARTNER = { en: 'Find a registration partner', de: 'Anmeldepartner:in suchen' };

const SWITCH_LABELS: Record<BoardLandingPreset, Record<Locale, string>> = {
  all: { en: 'All', de: 'Alle' },
  tickets: { en: 'Tickets', de: 'Tickets' },
  partner: { en: 'Partner search', de: 'Partnersuche' },
};

function formatDate(iso: string, locale: Locale): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(locale === 'de' ? 'de-DE' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const STORAGE_FOCUS_COUNTRY = 'wcs-board-focus-country';
const STORAGE_INCLUDE_GLOBAL_WSDC = 'wcs-board-include-global-wsdc';

function formatBoardCountryLabel(code: string, locale: Locale): string {
  const cc = normalizeBoardCountryCode(code);
  if (!cc) return '';
  if (cc === 'GB') return locale === 'en' ? 'United Kingdom' : 'Großbritannien';
  return getCountryName(cc, locale) || cc;
}

function readStoredFocusCountry(): string {
  try {
    return normalizeBoardCountryCode(window.localStorage.getItem(STORAGE_FOCUS_COUNTRY));
  } catch {
    return '';
  }
}

function readStoredIncludeGlobalWsdc(): boolean {
  try {
    const raw = window.localStorage.getItem(STORAGE_INCLUDE_GLOBAL_WSDC);
    return raw === null ? true : raw !== '0';
  } catch {
    return true;
  }
}

export function BoardLandingPage({ preset }: BoardLandingPageProps) {
  const locale = getCurrentLocale();
  const isDe = locale === 'de';
  const copy = COPY[preset][locale];
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [bpmModalOpen, setBpmModalOpen] = useState(false);
  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [todayIso, setTodayIso] = useState('');
  const [posts, setPosts] = useState<BoardLandingPost[]>([]);
  const [settings, setSettings] = useState<BoardLandingSettings>(BOARD_LANDING_SETTINGS_DEFAULTS);
  const [preview] = useState<BoardLandingPreviewMode>(() =>
    typeof window === 'undefined' ? '' : parseBoardLandingPreview(window.location.search),
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filters, setFilters] = useState(() => {
    if (typeof window === 'undefined') {
      return { role: '' as BoardLandingRole | '', event: '', country: '', radius: null as BoardRadiusKm | null };
    }
    const parsed = parseBoardLandingFilters(window.location.search);
    if (!parsed.country && parsed.radius === null) {
      return { ...parsed, country: readStoredFocusCountry() };
    }
    return parsed;
  });
  const [includeGlobalWsdc, setIncludeGlobalWsdc] = useState<boolean>(() =>
    typeof window === 'undefined' ? true : readStoredIncludeGlobalWsdc(),
  );
  const [nearCoords, setNearCoords] = useState<[number, number] | null>(null);
  const [nearLoading, setNearLoading] = useState(false);
  const [nearError, setNearError] = useState('');
  const [openWsdcGroups, setOpenWsdcGroups] = useState<Record<string, boolean>>({});
  const [pickedEventId, setPickedEventId] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerType, setComposerType] = useState<BoardType>(preset === 'partner' ? 'pairup' : 'ticket');
  const [composerEventId, setComposerEventId] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    trackUmamiEvent(BOARD_LANDING_EVENTS.view, { preset, sprache: locale });
  }, [preset, locale]);

  useEffect(() => {
    let active = true;
    const eventsReq = fetch('/data/events.json')
      .then((res) => (res.ok ? (res.json() as Promise<EventsPayload>) : null))
      .catch(() => null);
    const postsReq = fetch('/api/board?all=1', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? (res.json() as Promise<{ ok?: boolean; posts?: BoardLandingPost[]; settings?: Partial<BoardLandingSettings> }>) : null))
      .catch(() => null);
    Promise.all([eventsReq, postsReq]).then(([eventsPayload, postsPayload]) => {
      if (!active) return;
      if (eventsPayload && Array.isArray(eventsPayload.events)) {
        setEvents(eventsPayload.events);
        setTodayIso(eventsPayload.todayIso || '');
      }
      if (postsPayload && postsPayload.ok && Array.isArray(postsPayload.posts)) {
        setPosts(postsPayload.posts);
        setSettings(normalizeBoardLandingSettings(postsPayload.settings));
      } else {
        setLoadError(true);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const eventById = useMemo(() => {
    const map = new Map<string, WcsEvent>();
    for (const ev of events) map.set(ev.id, ev);
    return map;
  }, [events]);

  const effectivePosts = useMemo(() => (preview === 'empty' ? [] : posts), [posts, preview]);
  const visiblePosts = useMemo(
    () => filterBoardLandingPosts(effectivePosts, preset, filters),
    [effectivePosts, preset, filters],
  );
  const presetPosts = useMemo(() => filterBoardLandingPosts(effectivePosts, preset), [effectivePosts, preset]);
  const countryCounts = useMemo(() => computeBoardCountryCounts(presetPosts, eventById), [presetPosts, eventById]);
  const countryOptions = useMemo(
    () =>
      [...countryCounts].sort((a, b) =>
        formatBoardCountryLabel(a.code, locale).localeCompare(formatBoardCountryLabel(b.code, locale), locale),
      ),
    [countryCounts, locale],
  );
  // Ein gemerktes Land aus localStorage nur dann anwenden, wenn es tatsächlich aktive Einträge enthält
  // (verhindert einen „stummen“ leeren Zustand nach einem Seitenwechsel).
  const activeCountry = useMemo(() => {
    if (!filters.country) return '';
    return countryCounts.some((c) => c.code === filters.country) ? filters.country : '';
  }, [filters.country, countryCounts]);

  const isNearMode = filters.radius !== null && nearCoords !== null;
  const focusSplit = useMemo(
    () =>
      splitBoardPostsByFocus(visiblePosts, eventById, {
        country: isNearMode ? '' : activeCountry,
        nearCoords: isNearMode ? nearCoords : null,
        radiusKm: isNearMode ? filters.radius : null,
        includeGlobalWsdc,
      }),
    [visiblePosts, eventById, isNearMode, activeCountry, nearCoords, filters.radius, includeGlobalWsdc],
  );
  const wsdcGroups = useMemo(
    () => groupBoardPostsByEvent(focusSplit.globalWsdcPosts, eventById),
    [focusSplit.globalWsdcPosts, eventById],
  );
  const showFocusInfo = presetPosts.length >= settings.counterMin && countryCounts.length > 0;
  const totalRenderedCount = focusSplit.focusPosts.length + focusSplit.globalWsdcPosts.length;
  const hasVisiblePosts = totalRenderedCount > 0;

  const counterText = formatBoardLandingCounter(countBoardLandingPosts(presetPosts), locale, settings.counterMin);
  const showInvitation = shouldShowBoardInvitation(presetPosts.length, settings.inviteBelow, preview);
  const listState = getBoardLandingState(hasVisiblePosts ? totalRenderedCount : 0);
  const hasPostsInPreset = presetPosts.length > 0;
  const noMatch = listState === 'empty' && hasPostsInPreset;

  const pickableEvents = useMemo(() => {
    const upcoming = events.filter((ev) => {
      const end = ev.endDatum || ev.datum;
      return /^\d{4}-\d{2}-\d{2}$/.test(ev.datum) && (!todayIso || end >= todayIso);
    });
    const withPage = upcoming.filter((ev) => getEventDetailPath(ev, locale) !== null);
    return withPage.sort((a, b) => a.datum.localeCompare(b.datum));
  }, [events, todayIso, locale]);

  const postCountsByEvent = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of effectivePosts) {
      map.set(p.eventId, (map.get(p.eventId) ?? 0) + 1);
    }
    return map;
  }, [effectivePosts]);

  const pickedEvent = pickedEventId ? eventById.get(pickedEventId) : undefined;
  const pickedHref = pickedEvent ? getEventDetailPath(pickedEvent, locale) : null;
  const filteredEvent = filters.event ? eventById.get(filters.event) : undefined;

  const shareUrl = buildBoardLandingShareUrl(preset, locale, {
    ...filters,
    country: isNearMode ? '' : activeCountry,
  });

  const setRole = (role: BoardLandingRole | '') => {
    setFilters((prev) => ({ ...prev, role }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, rolle: role || 'alle' });
  };

  const persistCountry = (code: string) => {
    try {
      if (code) window.localStorage.setItem(STORAGE_FOCUS_COUNTRY, code);
      else window.localStorage.removeItem(STORAGE_FOCUS_COUNTRY);
    } catch {
      // Speicher optional (z. B. privater Modus).
    }
  };

  const setFocusCountry = (code: string) => {
    const cc = normalizeBoardCountryCode(code);
    setNearError('');
    setNearCoords(null);
    setFilters((prev) => ({ ...prev, country: cc, radius: null }));
    persistCountry(cc);
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, fokus: cc || 'weltweit' });
  };

  const requestNearMe = (radius: BoardRadiusKm = 300) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setNearError(
        isDe
          ? 'Dein Browser unterstützt keine Standortabfrage. Wähle einfach ein Land aus.'
          : 'Your browser does not support location access. Just pick a country instead.',
      );
      return;
    }
    setNearLoading(true);
    setNearError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNearLoading(false);
        setNearCoords([pos.coords.latitude, pos.coords.longitude]);
        setFilters((prev) => ({ ...prev, country: '', radius }));
        persistCountry('');
        trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, fokus: 'naehe' });
      },
      () => {
        setNearLoading(false);
        setNearError(
          isDe
            ? 'Standort nicht freigegeben. Wähle stattdessen ein Land aus dem Menü.'
            : 'Location access was denied. Pick a country from the menu instead.',
        );
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 },
    );
  };

  const handleFocusSelect = (value: string) => {
    if (value === 'NEAR') {
      requestNearMe(filters.radius ?? 300);
      return;
    }
    setFocusCountry(value);
  };

  const setNearRadius = (radius: BoardRadiusKm) => {
    setFilters((prev) => ({ ...prev, radius }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, radius: String(radius) });
  };

  const toggleIncludeGlobalWsdc = (checked: boolean) => {
    setIncludeGlobalWsdc(checked);
    try {
      window.localStorage.setItem(STORAGE_INCLUDE_GLOBAL_WSDC, checked ? '1' : '0');
    } catch {
      // Speicher optional.
    }
  };

  const toggleWsdcGroup = (eventId: string) => {
    setOpenWsdcGroups((prev) => ({ ...prev, [eventId]: !prev[eventId] }));
  };

  const copyShare = async () => {
    trackUmamiEvent(BOARD_LANDING_EVENTS.help, { preset, tipp: 'link_kopiert' });
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(isDe ? 'Link kopieren:' : 'Copy link:', shareUrl);
    }
  };

  const openComposer = (kind: 'ticket' | 'partner', preselectedEventId = '') => {
    trackUmamiEvent(BOARD_LANDING_EVENTS.cta, { preset, aktion: 'modal_open', typ: kind });
    setComposerType(kind === 'partner' ? 'pairup' : 'ticket');
    setComposerEventId(preselectedEventId);
    setComposerOpen(true);
  };

  const btnPrimary =
    'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 shadow-sm transition-colors cursor-pointer';
  const btnSecondary =
    'inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 text-wcsNavy-800 dark:text-slate-100 border border-wcsNavy-200 dark:border-slate-700 transition-colors cursor-pointer';
  const card =
    'rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-5';

  const showTicketCta = preset !== 'partner';
  const showPartnerCta = preset !== 'tickets';

  const steps = isDe
    ? [
        ['1', 'Event wählen & eintragen', 'Wähle dein Event und trag Angebot oder Gesuch ein – ohne Account, etwa 30 Sekunden.'],
        ['2', 'Passende Person meldet sich', 'Interessierte schreiben dir per E-Mail. Deine Adresse bleibt privat, bis du antwortest.'],
        ['3', 'Umschreibung beim Veranstalter', 'Zahlung und Namensänderung laufen direkt zwischen euch bzw. über den Veranstalter.'],
      ]
    : [
        ['1', 'Pick the event & post', 'Choose your event and post an offer or request – no account, about 30 seconds.'],
        ['2', 'A match gets in touch', 'Interested dancers write you by e-mail. Your address stays private until you reply.'],
        ['3', 'Transfer at the organizer', 'Payment and the name change happen directly between you or via the organizer.'],
      ];

  const tips = isDe
    ? [
        ['Link in deiner Gruppe teilen', 'Schick diese Seite in deine WCS-WhatsApp- oder Signal-Gruppe.', 'share'],
        ['Beim nächsten Social erzählen', 'Ein Satz auf der Tanzfläche reicht: „Ticket übrig? Es gibt eine Pinnwand.“', 'social'],
        ['Orga-Team ansprechen', 'Veranstalter:innen können die Pinnwand kostenlos auf ihrer Website einbinden.', 'orga'],
      ]
    : [
        ['Share the link in your group', 'Send this page to your WCS WhatsApp or Signal group.', 'share'],
        ['Mention it at the next social', 'One sentence on the dance floor is enough: “Got a spare ticket? There’s a board.”', 'social'],
        ['Talk to your organizers', 'Organizers can add the board to their website for free.', 'orga'],
      ];

  const faqs: Array<[string, string]> = [
    [copy.faqQ, copy.faqA],
    isDe
      ? ['Kostet das etwas?', 'Nein. Die Pinnwand ist kostenlos, werbefrei und ohne Vermittlungsgebühr. Es gibt keine Zahlungsabwicklung auf unserer Seite.']
      : ['Does it cost anything?', 'No. The board is free, ad-free and has no brokerage fee. We never process payments.'],
    isDe
      ? ['Wer schreibt das Ticket um?', 'Immer der Veranstalter. Sprecht die Umschreibung frühzeitig mit ihm ab; manche Events erlauben sie nur bis zu einer bestimmten Frist.']
      : ['Who transfers the ticket?', 'Always the organizer. Ask about the name change early – some events only allow it until a certain deadline.'],
  ];

  return (
    <div class="min-h-screen flex flex-col bg-wcsNavy-100 text-wcsNavy-800 dark:bg-wcsNavy-900 dark:text-slate-100">
      <Header
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        isSubpage
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        onOpenBpmModal={() => setBpmModalOpen(true)}
      />

      <main class="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10" data-board-landing={preset}>
        <section class="text-center space-y-4 max-w-3xl mx-auto">
          <span class="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300 border border-wcsPink-200 dark:border-wcsPink-800">
            {copy.badge}
          </span>
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
            {copy.h1}
          </h1>
          <p class="text-sm sm:text-base text-wcsNavy-600 dark:text-slate-300 leading-relaxed">{copy.intro}</p>
          <div class="flex flex-wrap justify-center gap-3 pt-1">
            {showTicketCta && (
              <button type="button" class={btnPrimary} data-cta="offer-ticket" onClick={() => openComposer('ticket')}>
                {CTA_OFFER_TICKET[locale]}
              </button>
            )}
            {showPartnerCta && (
              <button
                type="button"
                class={showTicketCta ? btnSecondary : btnPrimary}
                data-cta="find-partner"
                onClick={() => openComposer('partner')}
              >
                {CTA_FIND_PARTNER[locale]}
              </button>
            )}
          </div>
          <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
            {isDe
              ? 'Kostenlos · ohne Gebühren · keine Zahlungsabwicklung – Umschreibung bleibt beim Veranstalter'
              : 'Free · no fees · no payment handling – name transfer stays with the organizer'}
          </p>
        </section>

        <nav aria-label={isDe ? 'Pinnwand-Bereiche' : 'Board sections'} class="flex justify-center">
          <div class="inline-flex rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-wcsNavy-50 dark:bg-wcsNavy-800 p-1 gap-1" data-board-switcher>
            {BOARD_LANDING_PRESETS.map((p) => (
              <a
                key={p}
                href={getBoardLandingPath(p, locale)}
                aria-current={p === preset ? 'page' : undefined}
                data-switch={p}
                onClick={() => trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, ziel: p })}
                class={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
                  p === preset
                    ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                    : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700'
                }`}
              >
                {SWITCH_LABELS[p][locale]}
              </a>
            ))}
          </div>
        </nav>

        <section class="space-y-4" aria-live="polite" data-board-posts>
          {preview !== '' && (
            <div class={`${card} text-xs font-semibold text-wcsNavy-700 dark:text-slate-200`} data-board-preview-banner>
              {preview === 'empty'
                ? isDe
                  ? 'Vorschau (nur bei dir sichtbar): Leerzustand – echte Einträge werden ausgeblendet.'
                  : 'Preview (only visible to you): empty state – real posts are hidden.'
                : isDe
                  ? 'Vorschau (nur bei dir sichtbar): Liste mit Einladungsblock.'
                  : 'Preview (only visible to you): list with invitation block.'}
            </div>
          )}

          {loading && (
            <div class={`${card} text-sm text-wcsNavy-500 dark:text-slate-400`}>
              {isDe ? 'Lade aktuelle Einträge…' : 'Loading current posts…'}
            </div>
          )}

          {!loading && loadError && (
            <div class={`${card} text-sm text-wcsNavy-600 dark:text-slate-300`}>
              {isDe
                ? 'Die Einträge konnten gerade nicht geladen werden. Du kannst trotzdem über deine Event-Seite mitmachen.'
                : 'Posts couldn’t be loaded right now. You can still take part via your event page.'}
            </div>
          )}

          {!loading && !loadError && (
            <>
              {counterText && (
                <p class="text-center text-sm font-semibold text-wcsPink-700 dark:text-wcsPink-300" data-board-counter>
                  {counterText}
                </p>
              )}

              {hasPostsInPreset && (
                <div class="space-y-2.5" data-board-filters>
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                    <div class="flex flex-wrap items-center gap-2">
                      <svg
                        class="w-4 h-4 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2"
                        aria-hidden="true"
                      >
                        <circle cx="12" cy="12" r="9" />
                        <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                      </svg>
                      <label for="board-focus-select" class="font-semibold text-wcsNavy-700 dark:text-slate-200">
                        {isDe ? 'Fokus:' : 'Focus:'}
                      </label>
                      <select
                        id="board-focus-select"
                        data-board-focus-select
                        value={isNearMode ? 'NEAR' : activeCountry}
                        onChange={(e) => handleFocusSelect((e.currentTarget as HTMLSelectElement).value)}
                        class="rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-slate-100 px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                      >
                        <option value="">
                          {isDe ? `Weltweit (${presetPosts.length})` : `Worldwide (${presetPosts.length})`}
                        </option>
                        {countryOptions.map((item) => (
                          <option key={item.code} value={item.code}>
                            {formatBoardCountryLabel(item.code, locale)} ({item.count})
                          </option>
                        ))}
                        <option value="NEAR">
                          {isDe ? 'In meiner Nähe (Standort)' : 'Near me (location)'}
                        </option>
                      </select>
                      {nearLoading && (
                        <span class="text-wcsNavy-500 dark:text-slate-400">
                          {isDe ? 'Standort wird ermittelt…' : 'Finding location…'}
                        </span>
                      )}
                      {isNearMode && (
                        <div class="inline-flex items-center gap-1" role="group" aria-label={isDe ? 'Umkreis' : 'Radius'}>
                          {BOARD_RADIUS_OPTIONS.map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setNearRadius(r)}
                              aria-pressed={filters.radius === r}
                              class={`px-2 py-1 rounded-md border text-xs font-semibold cursor-pointer ${
                                filters.radius === r
                                  ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                                  : 'bg-white dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-600'
                              }`}
                            >
                              {r} km
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    <div class="flex flex-wrap items-center gap-2">
                      {focusSplit.hasFocus && (
                        <label
                          class="inline-flex items-center gap-1.5 cursor-pointer text-wcsNavy-600 dark:text-slate-300"
                          data-board-focus-wsdc-toggle
                        >
                          <input
                            type="checkbox"
                            checked={includeGlobalWsdc}
                            onChange={(e) => toggleIncludeGlobalWsdc((e.currentTarget as HTMLInputElement).checked)}
                            class="accent-wcsPink-600 dark:accent-wcsPink-500"
                          />
                          {isDe ? 'WSDC weltweit mitzeigen' : 'Include worldwide WSDC'}
                        </label>
                      )}
                      <span class="font-semibold text-wcsNavy-500 dark:text-slate-400">
                        {isDe ? 'Rolle:' : 'Role:'}
                      </span>
                      {(
                        [
                          ['', isDe ? 'Alle' : 'All'],
                          ['leader', 'Leader'],
                          ['follower', 'Follower'],
                          ['any', isDe ? 'Egal / Switch' : 'Any / Switch'],
                        ] as Array<[BoardLandingRole | '', string]>
                      ).map(([value, label]) => (
                        <button
                          key={value || 'all'}
                          type="button"
                          onClick={() => setRole(value)}
                          aria-pressed={filters.role === value}
                          class={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer ${
                            filters.role === value
                              ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                              : 'bg-white dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-600'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                      {filters.event && (
                        <button
                          type="button"
                          onClick={() => setFilters((prev) => ({ ...prev, event: '' }))}
                          class="px-2.5 py-1 rounded-full text-xs font-semibold border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 cursor-pointer"
                        >
                          {isDe ? 'Event: ' : 'Event: '}
                          {filteredEvent?.titel || filters.event} ✕
                        </button>
                      )}
                      <span
                        class="hidden sm:inline-block h-4 w-px bg-wcsNavy-200 dark:bg-slate-600 mx-0.5"
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        onClick={copyShare}
                        class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:bg-wcsPink-500/10 transition-colors cursor-pointer"
                      >
                        <svg
                          class="w-3.5 h-3.5 shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                        </svg>
                        {copied ? (isDe ? 'Kopiert ✓' : 'Copied ✓') : isDe ? 'Link teilen' : 'Share link'}
                      </button>
                    </div>
                  </div>

                  {nearError && (
                    <p class="text-xs text-amber-700 dark:text-amber-300 px-1" role="status">
                      {nearError}
                    </p>
                  )}

                  {showFocusInfo && (
                    <p
                      class="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-wcsNavy-600 dark:text-slate-300 px-1"
                      data-board-focus-info
                    >
                      <span class="font-semibold text-wcsNavy-800 dark:text-slate-100">
                        {isDe
                          ? `${presetPosts.length} ${presetPosts.length === 1 ? 'Eintrag' : 'Einträge'} in ${countryCounts.length} ${countryCounts.length === 1 ? 'Land' : 'Ländern'}`
                          : `${presetPosts.length} ${presetPosts.length === 1 ? 'post' : 'posts'} in ${countryCounts.length} ${countryCounts.length === 1 ? 'country' : 'countries'}`}
                      </span>
                      {countryCounts.slice(0, 3).map((item) => (
                        <button
                          key={item.code}
                          type="button"
                          onClick={() => setFocusCountry(activeCountry === item.code && !isNearMode ? '' : item.code)}
                          class={`hidden sm:inline-flex items-center px-2 py-0.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                            activeCountry === item.code && !isNearMode
                              ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                              : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-400'
                          }`}
                        >
                          {item.code} ({item.count})
                        </button>
                      ))}
                      {countryCounts.length > 3 && (
                        <span class="hidden sm:inline text-wcsNavy-500 dark:text-slate-400">
                          {isDe
                            ? `+${countryCounts.length - 3} weitere`
                            : `+${countryCounts.length - 3} more`}
                        </span>
                      )}
                    </p>
                  )}
                </div>
              )}

              {listState === 'list' && (
                <div class="space-y-6">
                  {focusSplit.focusPosts.length > 0 && (
                    <section class="space-y-3">
                      {(focusSplit.hasFocus || wsdcGroups.length > 0) && (
                        <div class="flex items-center justify-between gap-2 border-b border-wcsNavy-200 dark:border-slate-700 pb-2">
                          <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white flex items-center gap-2">
                            <svg
                              class="w-4 h-4 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              aria-hidden="true"
                            >
                              <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_INNER_PATH} />
                              <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_OUTER_PATH} />
                            </svg>
                            <span>
                              {focusSplit.hasFocus
                                ? isNearMode
                                  ? isDe
                                    ? `Im Umkreis ≤ ${filters.radius} km`
                                    : `Within ${filters.radius} km`
                                  : isDe
                                    ? `In ${formatBoardCountryLabel(activeCountry, locale)}`
                                    : `In ${formatBoardCountryLabel(activeCountry, locale)}`
                                : isDe
                                  ? 'Socials & Workshops weltweit'
                                  : 'Socials & workshops worldwide'}
                            </span>
                            <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300">
                              {focusSplit.focusPosts.length}
                            </span>
                          </h2>
                          <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
                            {isNearMode ? (isDe ? 'Nach Nähe' : 'By distance') : isDe ? 'Nach Datum' : 'By date'}
                          </span>
                        </div>
                      )}
                      <ul class="grid gap-3 sm:grid-cols-2" data-board-list>
                        {focusSplit.focusPosts.map((post) => {
                          const ev = eventById.get(post.eventId);
                          const detailPath = ev ? getEventDetailPath(ev, locale) : null;
                          const href = detailPath ? `${detailPath}#board-reply=${encodeURIComponent(post.id)}` : null;
                          const distKm = focusSplit.distanceByPostId.get(post.id);
                          const meta = [post.level, post.price, post.displayName, formatBoardPostAge(post.createdAt, locale)].filter((v) => v && String(v).trim());
                          const locLabel = ev
                            ? [formatCityDisplayName(ev.region, ev.regionLabel), ev.countryCode].filter(Boolean).join(', ')
                            : '';
                          return (
                            <li key={post.id} class={card} data-board-entry>
                              <div class="flex items-center justify-between gap-2">
                                <div class="flex flex-wrap items-center gap-1.5">
                                  <span class="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300">
                                    {getBoardPostBadgeLabel(post as BoardPostPublic, locale)}
                                  </span>
                                  {post.boardType === 'pairup' &&
                                    (post.pairupPurposes || []).map((purpose) => (
                                      <span
                                        key={purpose}
                                        class="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-wcsNavy-700 dark:bg-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                                      >
                                        {formatBoardPairupPurposeLabel(purpose, locale)}
                                      </span>
                                    ))}
                                </div>
                                {locLabel && (
                                  <span class="text-xs text-wcsNavy-500 dark:text-slate-400 shrink-0">{locLabel}</span>
                                )}
                              </div>
                              {ev && (
                                <p class="mt-2 text-sm font-bold text-wcsNavy-900 dark:text-white">
                                  {ev.titel}
                                  <span class="block text-xs font-normal text-wcsNavy-500 dark:text-slate-400">
                                    {formatDate(ev.datum, locale)}
                                    {ev.wsdc ? ' · WSDC' : ''}
                                    {typeof distKm === 'number' ? ` · ${distKm} km` : ''}
                                  </span>
                                </p>
                              )}
                              <div class="mt-2.5 flex items-start gap-3">
                                <span
                                  class="shrink-0 w-11 h-11 inline-flex items-center justify-center rounded-full [&_svg]:w-full [&_svg]:h-full"
                                  dangerouslySetInnerHTML={{ __html: renderBoardAvatarSvg(post) }}
                                />
                                <div class="min-w-0 flex-1">
                                  {meta.length > 0 && (
                                    <p class="text-xs text-wcsNavy-600 dark:text-slate-300">{meta.join(' · ')}</p>
                                  )}
                                  <p class="mt-1 text-sm text-wcsNavy-700 dark:text-slate-300">
                                    {formatBoardPostSummary(post, locale)}
                                  </p>
                                </div>
                              </div>
                              {href && (
                                <a
                                  href={href}
                                  onClick={() => trackUmamiEvent(BOARD_LANDING_EVENTS.entry, { preset })}
                                  class="mt-3 inline-flex text-sm font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline"
                                >
                                  {isDe ? 'Nachricht schreiben →' : 'Send a message →'}
                                </a>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  )}

                  {wsdcGroups.length > 0 && (
                    <section class="space-y-3" data-board-wsdc-section>
                      <div class="flex items-center justify-between gap-2 border-b border-wcsNavy-200 dark:border-slate-700 pb-2">
                        <h2 class="text-sm font-bold text-wcsNavy-900 dark:text-white flex items-center gap-2">
                          <svg
                            class="w-4 h-4 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                          >
                            <circle cx="12" cy="12" r="9" />
                            <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                          </svg>
                          <span>
                            {focusSplit.hasFocus
                              ? isDe
                                ? 'Weitere WSDC-Festivals weltweit'
                                : 'More WSDC festivals worldwide'
                              : isDe
                                ? 'WSDC-Festivals weltweit'
                                : 'WSDC festivals worldwide'}
                          </span>
                          <span class="px-2 py-0.5 rounded-full text-xs font-semibold bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700">
                            {focusSplit.globalWsdcPosts.length}
                          </span>
                        </h2>
                        <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
                          {isDe ? 'Gebündelt nach Event' : 'Grouped by event'}
                        </span>
                      </div>
                      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {wsdcGroups.map((group) => {
                          const isOpen = !!openWsdcGroups[group.eventId];
                          const summaryParts: string[] = [];
                          if (group.tickets > 0) {
                            summaryParts.push(
                              isDe
                                ? `${group.tickets} ${group.tickets === 1 ? 'Ticket' : 'Tickets'}`
                                : `${group.tickets} ${group.tickets === 1 ? 'ticket' : 'tickets'}`,
                            );
                          }
                          if (group.partner > 0) {
                            summaryParts.push(
                              isDe ? `${group.partner} Partner` : `${group.partner} partner`,
                            );
                          }
                          const evLoc = group.event
                            ? [formatCityDisplayName(group.event.region ?? '', group.event.regionLabel), group.event.countryCode]
                                .filter(Boolean)
                                .join(', ')
                            : '';
                          return (
                            <div
                              key={group.eventId}
                              class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-2"
                              data-board-wsdc-group={group.eventId}
                            >
                              <button
                                type="button"
                                onClick={() => toggleWsdcGroup(group.eventId)}
                                aria-expanded={isOpen}
                                class="w-full text-left flex items-start justify-between gap-2 cursor-pointer"
                              >
                                <div class="min-w-0">
                                  <p class="text-sm font-bold text-wcsNavy-900 dark:text-white truncate">
                                    {group.event?.titel || group.eventId}
                                  </p>
                                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                                    {evLoc ? `${evLoc} · ` : ''}
                                    {group.event?.datum ? formatDate(group.event.datum, locale) : ''}
                                  </p>
                                </div>
                                <span class="shrink-0 px-2 py-0.5 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300">
                                  {group.posts.length}×
                                </span>
                              </button>
                              <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                                {summaryParts.join(' · ')}
                                <button
                                  type="button"
                                  onClick={() => toggleWsdcGroup(group.eventId)}
                                  class="ml-2 font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline cursor-pointer"
                                >
                                  {isOpen ? (isDe ? 'Weniger' : 'Less') : isDe ? 'Anzeigen' : 'Show'}
                                </button>
                              </p>
                              {isOpen && (
                                <ul class="space-y-2 pt-2 border-t border-wcsNavy-200 dark:border-slate-700">
                                  {group.posts.map((post) => {
                                    const ev = eventById.get(post.eventId);
                                    const detailPath = ev ? getEventDetailPath(ev, locale) : null;
                                    const href = detailPath ? `${detailPath}#board-reply=${encodeURIComponent(post.id)}` : null;
                                    const meta = [post.level, post.price, post.displayName, formatBoardPostAge(post.createdAt, locale)].filter((v) => v && String(v).trim());
                                    return (
                                      <li key={post.id} class="text-xs space-y-0.5" data-board-entry>
                                        <p class="font-semibold text-wcsNavy-900 dark:text-white">
                                          {getBoardPostBadgeLabel(post as BoardPostPublic, locale)}
                                        </p>
                                        {meta.length > 0 && (
                                          <p class="text-wcsNavy-600 dark:text-slate-300">{meta.join(' · ')}</p>
                                        )}
                                        {href && (
                                          <a
                                            href={href}
                                            onClick={() => trackUmamiEvent(BOARD_LANDING_EVENTS.entry, { preset })}
                                            class="inline-flex font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline"
                                          >
                                            {isDe ? 'Nachricht schreiben →' : 'Send a message →'}
                                          </a>
                                        )}
                                      </li>
                                    );
                                  })}
                                </ul>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {(listState === 'empty' || showInvitation) && (
                <div
                  class="rounded-2xl border border-dashed border-wcsPink-300 dark:border-wcsPink-800 bg-wcsPink-50/60 dark:bg-wcsPink-900/20 p-6 sm:p-8 text-center space-y-4"
                  data-board-empty
                >
                  <div aria-hidden="true" class="text-4xl">🌙</div>
                  <h2 class="text-xl font-bold text-wcsNavy-900 dark:text-white">
                    {noMatch
                      ? isDe
                        ? 'Keine Treffer für diesen Filter'
                        : 'No matches for this filter'
                      : copy.emptyTitle}
                  </h2>
                  <p class="text-sm text-wcsNavy-600 dark:text-slate-300 max-w-xl mx-auto">
                    {noMatch
                      ? isDe
                        ? 'Probiere eine andere Rolle oder setze den Filter zurück.'
                        : 'Try another role or reset the filter.'
                      : copy.emptyText}
                  </p>
                  {!hasPostsInPreset && (
                    <div
                      class="max-w-md mx-auto text-left rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-dashed border-wcsNavy-300 dark:border-slate-600 p-4 opacity-80"
                      data-board-example
                    >
                      <span class="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-wcsNavy-200 dark:bg-wcsNavy-700">
                        {isDe ? 'Beispiel · fiktiv' : 'Example · fictional'}
                      </span>
                      <p class="mt-2 text-sm font-bold">
                        {preset === 'partner'
                          ? isDe
                            ? 'Suche Leader zum gemeinsamen Anmelden'
                            : 'Looking for a Leader to register together'
                          : isDe
                            ? 'Ticket-Angebot · Follower'
                            : 'Ticket offer · Follower'}
                      </p>
                      <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                        Midnight Swing · {isDe ? 'Fullpass zum Originalpreis' : 'Full pass at face value'}
                      </p>
                    </div>
                  )}
                  <button
                    type="button"
                    class={btnPrimary}
                    data-cta="empty-create-post"
                    onClick={() => openComposer(preset === 'partner' ? 'partner' : 'ticket')}
                  >
                    {isDe ? 'Als erste Person eintragen' : 'Be the first to post'}
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        <section id="find-event" class={`${card} space-y-3 scroll-mt-24`} data-board-picker>
          <h2 class="text-lg font-bold text-wcsNavy-900 dark:text-white">
            {isDe ? 'Event-Pinnwand öffnen oder direkt eintragen' : 'Open an event board or post right away'}
          </h2>
          <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
            {isDe
              ? 'Suche dein Event aus – dann kannst du sofort hier einen Eintrag erstellen oder zur Pinnwand dieses Events wechseln.'
              : 'Search for your event – then create a post right here or jump to that event’s board.'}
          </p>
          <div class="flex flex-col sm:flex-row gap-3">
            <BoardEventCombobox
              events={pickableEvents}
              selectedEvent={pickedEvent}
              onSelect={setPickedEventId}
              postCounts={postCountsByEvent}
              locale={locale}
              inputId="board-event-search"
            />
            <button
              type="button"
              data-cta="create-post-picked"
              onClick={() => openComposer(preset === 'partner' ? 'partner' : 'ticket', pickedEventId)}
              class={btnPrimary}
            >
              {isDe ? 'Eintrag erstellen' : 'Create post'}
            </button>
            <a
              href={pickedHref ? `${pickedHref}#board` : undefined}
              aria-disabled={!pickedHref}
              data-cta="go-to-event-board"
              onClick={(e) => {
                if (!pickedHref) {
                  e.preventDefault();
                  return;
                }
                trackUmamiEvent(BOARD_LANDING_EVENTS.cta, { preset, aktion: 'zum_event' });
              }}
              class={`${btnSecondary} ${pickedHref ? '' : 'opacity-50 pointer-events-none'}`}
            >
              {isDe ? 'Zur Pinnwand' : 'View board'}
            </a>
          </div>
        </section>

        <section class="space-y-4">
          <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white text-center">
            {isDe ? 'So funktioniert’s' : 'How it works'}
          </h2>
          <div class="grid gap-4 sm:grid-cols-3">
            {steps.map(([n, title, text]) => (
              <div key={n} class={card}>
                <span class="inline-flex w-8 h-8 items-center justify-center rounded-full bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 text-sm font-bold">
                  {n}
                </span>
                <h3 class="mt-3 text-sm font-bold text-wcsNavy-900 dark:text-white">{title}</h3>
                <p class="mt-1 text-sm text-wcsNavy-600 dark:text-slate-300">{text}</p>
              </div>
            ))}
          </div>
        </section>

        <section class="space-y-4" data-board-help>
          <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white text-center">
            {isDe ? 'Hilf mit, die Pinnwand zu beleben' : 'Help bring the board to life'}
          </h2>
          <div class="grid gap-4 sm:grid-cols-3">
            {tips.map(([title, text, kind]) => (
              <div key={kind} class={`${card} flex flex-col`}>
                <h3 class="text-sm font-bold text-wcsNavy-900 dark:text-white">{title}</h3>
                <p class="mt-1 text-sm text-wcsNavy-600 dark:text-slate-300 flex-1">{text}</p>
                {kind === 'share' && (
                  <button type="button" onClick={copyShare} class={`${btnSecondary} mt-3 !py-2`}>
                    {copied ? (isDe ? 'Kopiert ✓' : 'Copied ✓') : isDe ? 'Link kopieren' : 'Copy link'}
                  </button>
                )}
                {kind === 'orga' && (
                  <a
                    href={getLocalizedRoute('forOrganizers', locale)}
                    onClick={() => trackUmamiEvent(BOARD_LANDING_EVENTS.help, { preset, tipp: 'orga' })}
                    class={`${btnSecondary} mt-3 !py-2`}
                  >
                    {isDe ? 'Einbinden für Orgas' : 'For organizers'}
                  </a>
                )}
              </div>
            ))}
          </div>
        </section>

        <section class="space-y-3 max-w-3xl mx-auto w-full" data-board-faq>
          <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-wcsNavy-900 dark:text-white text-center">
            FAQ
          </h2>
          {faqs.map(([q, a]) => (
            <details key={q} class={`${card} group`}>
              <summary class="cursor-pointer text-sm font-semibold text-wcsNavy-900 dark:text-white">{q}</summary>
              <p class="mt-2 text-sm text-wcsNavy-600 dark:text-slate-300">{a}</p>
            </details>
          ))}
        </section>
      </main>

      <Footer isSubpage />

      <BoardPostModal
        open={composerOpen}
        onClose={() => setComposerOpen(false)}
        events={pickableEvents}
        postCounts={postCountsByEvent}
        locale={locale}
        preset={preset}
        initialEventId={composerEventId}
        initialBoardType={composerType}
      />
      <SubmitEventModal open={submitModalOpen} onClose={() => setSubmitModalOpen(false)} />
      <BpmModal open={bpmModalOpen} onClose={() => setBpmModalOpen(false)} />
    </div>
  );
}
