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
  WSDC_LEVELS,
  formatBoardPairupPurposeLabel,
  formatBoardPostAge,
  formatBoardPostSummary,
  formatStoredBoardPriceDisplay,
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
  getBoardPostPurposeMatchCount,
  groupBoardPostsByEvent,
  normalizeBoardCountryCode,
  parseBoardLandingPreview,
  parseBoardLandingSmartFilters,
  shouldShowBoardInvitation,
  splitBoardPostsByFocus,
  type BoardLandingDirection,
  type BoardLandingIDance,
  type BoardLandingIntent,
  type BoardLandingMatchMode,
  type BoardLandingPreviewMode,
  type BoardLandingPurposeTag,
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
import { getCountryName, getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic, type Locale } from '../lib/i18n.ts';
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
      badge: 'Community board · free · no account',
      h1: 'Ticket swap, partners & hangout for West Coast Swing',
      intro:
        'Spare pass? On the waitlist? Looking for a Strictly partner or friendly faces to travel with? Connect directly with other dancers – private by e-mail, free of fees and without free-text risk.',
      emptyTitle: 'Quiet here right now – your post starts the ball',
      emptyText:
        'Whether it’s a spare ticket, waitlist registration, Strictly partner or social hangout: posting takes about 30 seconds, no account needed.',
      faqQ: 'What is the swap board?',
      faqA: 'A community notice board attached to every event: dancers offer or request tickets and connect for waitlist registration, Strictly competitions or social hangout. Payment and name transfer always stay with the organizer.',
    },
    de: {
      badge: 'Community-Pinnwand · kostenlos · ohne Account',
      h1: 'Tickets, Partner & Anschluss für dein nächstes WCS-Event',
      intro:
        'Pass übrig? Auf der Warteliste? Strictly-Partner gesucht oder Lust, nicht allein anzureisen? Triff andere Tänzer:innen direkt – privat per E-Mail, ohne Gebühren und ohne Freitext-Risiko.',
      emptyTitle: 'Noch ruhig hier – dein Eintrag startet den Ball',
      emptyText:
        'Ob Ticket übrig, auf der Warteliste, Strictly-Partner gesucht oder einfach Lust auf Anschluss: In 30 Sekunden steht dein Eintrag – ohne Account.',
      faqQ: 'Was ist die Pinnwand?',
      faqA: 'Eine Community-Pinnwand an jedem Event: Tänzer:innen geben Tickets weiter oder suchen welche und finden Partner:innen für Warteliste, Strictly oder einfach Social & Anschluss. Zahlung und Umschreibung bleiben immer beim Veranstalter.',
    },
  },
  tickets: {
    en: {
      badge: 'Ticket swap · free · no fees',
      h1: 'Ticket swap for West Coast Swing events',
      intro:
        'A pass left over, or still looking for one? Offer your ticket or search flexibly across pass types – free of charge and without fees. The organizer handles the official name transfer.',
      emptyTitle: 'No tickets listed yet – be the first',
      emptyText:
        'Can’t make it? Don’t let your pass go to waste. Post it once and interested dancers contact you by e-mail.',
      faqQ: 'How does a ticket swap work?',
      faqA: 'Post your offer or request on the event’s board, agree on the details with the other person by e-mail, and ask the organizer to transfer the name. We never handle payments or assume liability.',
    },
    de: {
      badge: 'Ticket-Weitergabe · kostenlos · ohne Gebühren',
      h1: 'Ticket-Weitergabe für West-Coast-Swing-Events',
      intro:
        'Ein Pass übrig oder noch auf der Suche? Biete dein Ticket an oder suche flexibel über mehrere Ticket-Arten – kostenlos und ohne Gebühren. Die offizielle Umschreibung macht der Veranstalter.',
      emptyTitle: 'Noch keine Tickets eingetragen – sei die erste Person',
      emptyText:
        'Du kannst nicht kommen? Lass deinen Pass nicht verfallen. Einmal eintragen, interessierte Tänzer:innen melden sich per E-Mail bei dir.',
      faqQ: 'Wie funktioniert die Ticket-Weitergabe?',
      faqA: 'Du trägst Angebot oder Gesuch auf der Pinnwand des Events ein, klärst die Details per E-Mail mit der anderen Person und bittest den Veranstalter um die Umschreibung. Wir wickeln keine Zahlungen ab und übernehmen keine Haftung.',
    },
  },
  partner: {
    en: {
      badge: 'Registration · Strictly · Social hangout',
      h1: 'Find dance partners for your next WCS event',
      intro:
        'Register together to skip the waitlist, team up for Strictly Swing or meet friendly faces if you travel solo – smart role matching handles the pairing automatically.',
      emptyTitle: 'Nobody is searching yet – be the first',
      emptyText:
        'Registration, Strictly or travelling alone? One post lets matching dancers find you in seconds.',
      faqQ: 'How does the partner search work?',
      faqA: 'Pick why you’re looking (registration, Strictly, social hangout – multiple choices possible) and your role. Smart matching automatically pairs Leaders and Followers across offers and requests.',
    },
    de: {
      badge: 'Anmeldung · Strictly · Social & Anschluss',
      h1: 'Tanzpartner:innen für dein nächstes WCS-Event finden',
      intro:
        'Meldet euch gemeinsam gegen die Warteliste an, findet ein Paar für Strictly Swing oder knüpft vorab Kontakte für alleinige Anreisen – unser Rollen-Matching zeigt automatisch passende Treffer.',
      emptyTitle: 'Noch sucht niemand – sei die erste Person',
      emptyText:
        'Anmeldung, Strictly oder allein unterwegs? Mit einem Eintrag finden dich passende Tänzer:innen sofort.',
      faqQ: 'Wie funktioniert die Partnersuche?',
      faqA: 'Wähle deinen Zweck (Anmeldung, Strictly, Social & Anschluss – auch kombiniert) und deine Rolle. Das Smart-Matching zeigt dir automatisch passende Angebote und Gesuche in der Gegenrolle.',
    },
  },
};

const CTA_OFFER_TICKET = { en: 'Offer a ticket', de: 'Ticket anbieten' };
const CTA_FIND_PARTNER = { en: 'Find a partner', de: 'Partner:in finden' };

const SWITCH_LABELS: Record<BoardLandingPreset, Record<Locale, string>> = {
  all: { en: 'All', de: 'Alle' },
  tickets: { en: 'Tickets', de: 'Tickets' },
  partner: { en: 'Partner', de: 'Partner' },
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

function formatBoardCountryLabel(code: string, locale: Locale): string {
  const cc = normalizeBoardCountryCode(code);
  if (!cc) return '';
  if (cc === 'GB') {
    return pickPublic(
      {
        de: 'Großbritannien',
        en: 'United Kingdom',
        fr: 'Royaume-Uni',
        pl: 'Wielka Brytania',
      },
      getCurrentPublicLocale(),
    );
  }
  return getCountryName(cc, locale) || cc;
}

function readStoredFocusCountry(): string {
  try {
    return normalizeBoardCountryCode(window.localStorage.getItem(STORAGE_FOCUS_COUNTRY));
  } catch {
    return '';
  }
}

function detectPresetFromPath(pathname: string, fallback: BoardLandingPreset): BoardLandingPreset {
  if (pathname.includes('/ticket-swap')) return 'tickets';
  if (pathname.includes('/partner-search')) return 'partner';
  if (pathname.includes('/swap-board')) return 'all';
  return fallback;
}

export function BoardLandingPage({ preset: initialPreset }: BoardLandingPageProps) {
  const locale = getCurrentLocale();
  const isDe = locale === 'de';
  // Hero bleibt bewusst an der Einstiegs-URL (initialPreset), damit beim Umschalten nichts springt.
  const copy = COPY[initialPreset][locale];
  const [preset, setPreset] = useState<BoardLandingPreset>(initialPreset);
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
  const [filters, setFilters] = useState<{
    role: BoardLandingRole | '';
    event: string;
    country: string;
    radius: BoardRadiusKm | null;
    intent: BoardLandingIntent;
    purposes: BoardLandingPurposeTag[];
    matchMode: BoardLandingMatchMode;
    iDance: BoardLandingIDance;
    level: string;
    direction: BoardLandingDirection;
  }>(() => {
    if (typeof window === 'undefined') {
      return {
        role: '',
        event: '',
        country: '',
        radius: null,
        intent: 'all',
        purposes: [],
        matchMode: 'rank',
        iDance: 'any',
        level: '',
        direction: 'all',
      };
    }
    const parsed = parseBoardLandingFilters(window.location.search);
    const smart = parseBoardLandingSmartFilters(window.location.search);
    return {
      ...parsed,
      ...smart,
      country: !parsed.country && parsed.radius === null ? readStoredFocusCountry() : parsed.country,
    };
  });
  const [nearCoords, setNearCoords] = useState<[number, number] | null>(null);
  const [nearLoading, setNearLoading] = useState(false);
  const [nearError, setNearError] = useState('');
  const [openWsdcGroups, setOpenWsdcGroups] = useState<Record<string, boolean>>({});
  const [pickedEventId, setPickedEventId] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerType, setComposerType] = useState<BoardType>(initialPreset === 'partner' ? 'pairup' : 'ticket');
  const [composerEventId, setComposerEventId] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      setPreset(detectPresetFromPath(window.location.pathname, initialPreset));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [initialPreset]);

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
        includeGlobalWsdc: false,
      }),
    [visiblePosts, eventById, isNearMode, activeCountry, nearCoords, filters.radius],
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
    const pubLoc = getCurrentPublicLocale();
    const withPage = upcoming.filter((ev) => getEventDetailPath(ev, pubLoc) !== null);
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
  const pickedHref = pickedEvent ? getEventDetailPath(pickedEvent, getCurrentPublicLocale()) : null;
  const filteredEvent = filters.event ? eventById.get(filters.event) : undefined;

  const shareUrl = buildBoardLandingShareUrl(preset, locale, {
    ...filters,
    country: isNearMode ? '' : activeCountry,
  });

  const switchPreset = (next: BoardLandingPreset, e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (next === preset) return;
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, ziel: next });
    setPreset(next);
    setFilters((prev) => ({
      ...prev,
      intent: 'all',
      direction: next === 'tickets' ? prev.direction : 'all',
      purposes: next === 'tickets' ? [] : prev.purposes,
      matchMode: next === 'tickets' ? 'rank' : prev.matchMode,
    }));
    if (typeof window !== 'undefined') {
      const nextPath = getBoardLandingPath(next, locale);
      const nextUrl = `${nextPath}${window.location.search}`;
      window.history.pushState(null, '', nextUrl);
      const canonical = document.querySelector('link[rel="canonical"]');
      if (canonical) canonical.setAttribute('href', `https://sugarpush.dance${nextPath}`);
    }
  };

  const togglePurpose = (tag: BoardLandingPurposeTag) => {
    setFilters((prev) => {
      const exists = prev.purposes.includes(tag);
      const purposes = exists ? prev.purposes.filter((t) => t !== tag) : [...prev.purposes, tag];
      return {
        ...prev,
        intent: 'all',
        direction: 'all',
        purposes,
        matchMode: purposes.length < 2 ? 'rank' : prev.matchMode,
      };
    });
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, zweck: tag });
  };

  const setMatchMode = (matchMode: BoardLandingMatchMode) => {
    setFilters((prev) => ({ ...prev, matchMode }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, matchModus: matchMode });
  };

  const setIDance = (iDance: BoardLandingIDance) => {
    setFilters((prev) => ({ ...prev, iDance, role: '' }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, ichTanze: iDance });
  };

  const setLevel = (level: string) => {
    setFilters((prev) => ({ ...prev, level }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, level: level || 'all' });
  };

  const setDirection = (direction: BoardLandingDirection) => {
    setFilters((prev) => ({ ...prev, direction, purposes: [] }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, richtung: direction });
  };

  const resetSmartFilters = () => {
    setFilters((prev) => ({
      ...prev,
      intent: 'all',
      purposes: [],
      matchMode: 'rank',
      iDance: 'any',
      level: '',
      direction: 'all',
      role: '',
      event: '',
    }));
    trackUmamiEvent(BOARD_LANDING_EVENTS.filter, { preset, aktion: 'reset' });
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

      <main class="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8" data-board-landing={preset}>
        <section class="text-center space-y-4 max-w-3xl mx-auto">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300 border border-wcsPink-200 dark:border-wcsPink-800">
            <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
            </svg>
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
              ? '~30 Sek. · Magic-Link statt Passwort · keine Zahlungsabwicklung'
              : '~30 sec · Magic link instead of password · no payment handling'}
          </p>
        </section>

        <section class="space-y-4" aria-live="polite" data-board-posts>
          <div class="space-y-2.5" data-board-filters>
            <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700/80 px-3.5 py-2.5 space-y-2 text-xs">
              {/* Zeile 1: Was? */}
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-bold text-wcsNavy-500 dark:text-slate-400 w-8 shrink-0">
                    {isDe ? 'Was:' : 'What:'}
                  </span>
                  <nav aria-label={isDe ? 'Pinnwand-Bereiche' : 'Board sections'}>
                    <div class="inline-flex rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 p-0.5 gap-0.5" data-board-switcher>
                      {BOARD_LANDING_PRESETS.map((p) => (
                        <a
                          key={p}
                          href={getBoardLandingPath(p, locale)}
                          aria-current={p === preset ? 'page' : undefined}
                          data-switch={p}
                          onClick={(e) => switchPreset(p, e as unknown as MouseEvent)}
                          class={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                            p === preset
                              ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                              : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                          }`}
                        >
                          {SWITCH_LABELS[p][locale]}
                        </a>
                      ))}
                    </div>
                  </nav>

                  {preset === 'tickets' ? (
                    <div class="flex flex-wrap items-center gap-1" role="group" aria-label={isDe ? 'Ticket-Richtung' : 'Ticket direction'}>
                      {(
                        [
                          ['all', isDe ? 'Alle' : 'All'],
                          ['offer', isDe ? 'Abgeben' : 'Offers'],
                          ['seek', isDe ? 'Gesucht' : 'Requests'],
                        ] as Array<[BoardLandingDirection, string]>
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setDirection(value)}
                          aria-pressed={filters.direction === value}
                          class={`px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                            filters.direction === value
                              ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                              : 'bg-white dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-400'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div class="flex flex-wrap items-center gap-1" role="group" aria-label={isDe ? 'Zwecke (mehrere wählbar)' : 'Purposes (multi-select)'} data-board-purposes>
                      {(
                        [
                          ['registration', isDe ? 'Anmeldung' : 'Registration'],
                          ['strictly', 'Strictly'],
                          ['hangout', 'Social'],
                        ] as Array<[BoardLandingPurposeTag, string]>
                      ).map(([tag, label]) => {
                        const active = filters.purposes.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            data-purpose-chip={tag}
                            aria-pressed={active}
                            onClick={() => togglePurpose(tag)}
                            class={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border cursor-pointer whitespace-nowrap transition-colors ${
                              active
                                ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                                : 'bg-white dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-600 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-400'
                            }`}
                          >
                            {active && (
                              <svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={copyShare}
                  class="inline-flex items-center gap-1 text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline cursor-pointer shrink-0"
                >
                  <svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                  </svg>
                  {copied ? (isDe ? 'Kopiert ✓' : 'Copied ✓') : isDe ? 'Link teilen' : 'Share link'}
                </button>
              </div>

              {/* Zeile 2: Wo & Wer? */}
              <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-wcsNavy-200 dark:border-slate-700/80">
                <div class="flex flex-wrap items-center gap-2.5">
                  <span class="font-bold text-wcsNavy-500 dark:text-slate-400 w-8 shrink-0">
                    {isDe ? 'Wo:' : 'Where:'}
                  </span>
                  <div class="inline-flex items-center gap-1.5 shrink-0">
                    <svg
                      class="w-3.5 h-3.5 text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                      aria-hidden="true"
                    >
                      <circle cx="12" cy="12" r="9" />
                      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
                    </svg>
                    <select
                      id="board-focus-select"
                      aria-label={isDe ? 'Land auswählen' : 'Select country'}
                      data-board-focus-select
                      value={isNearMode ? 'NEAR' : activeCountry}
                      onChange={(e) => handleFocusSelect((e.currentTarget as HTMLSelectElement).value)}
                      class="rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 text-wcsNavy-900 dark:text-slate-100 px-2 py-1 text-xs font-semibold cursor-pointer"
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
                    <button
                      type="button"
                      data-board-geo-btn
                      aria-pressed={isNearMode}
                      aria-label={isDe ? 'In meiner Nähe (Standort ermitteln)' : 'Near me (use location)'}
                      title={isDe ? 'In meiner Nähe (Standort ermitteln)' : 'Near me (use location)'}
                      onClick={() => (isNearMode ? setFocusCountry('') : requestNearMe(filters.radius ?? 300))}
                      class={`inline-flex items-center justify-center w-7 h-7 rounded-lg border transition-colors cursor-pointer shrink-0 ${
                        isNearMode
                          ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                          : 'bg-white dark:bg-wcsNavy-900 border-wcsNavy-200 dark:border-slate-600 text-wcsPink-600 dark:text-wcsPink-400 hover:border-wcsPink-400'
                      }`}
                    >
                      <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_INNER_PATH} />
                        <path stroke-linecap="round" stroke-linejoin="round" d={LOCATION_PIN_OUTER_PATH} />
                      </svg>
                    </button>
                  </div>

                  <span class="hidden sm:inline-block h-4 w-px bg-wcsNavy-200 dark:bg-slate-600" aria-hidden="true" />

                  <div class="flex flex-col gap-1.5 shrink-0">
                    <div class="inline-flex items-center gap-1.5">
                      <span class="font-semibold text-wcsNavy-600 dark:text-slate-300 whitespace-nowrap">
                        {isDe ? 'Ich tanze:' : 'I dance:'}
                      </span>
                      <div class="inline-flex rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 p-0.5 gap-0.5" data-board-idance>
                        {(
                          [
                            ['any', isDe ? 'Egal' : 'Any'],
                            ['leader', 'Leader'],
                            ['follower', 'Follower'],
                          ] as Array<[BoardLandingIDance, string]>
                        ).map(([value, label]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setIDance(value)}
                            aria-pressed={filters.iDance === value}
                            data-idance-btn={value}
                            class={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                              filters.iDance === value
                                ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                                : 'text-wcsNavy-700 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                            }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div class="inline-flex items-center gap-1.5">
                      <label for="board-landing-level" class="font-semibold text-wcsNavy-600 dark:text-slate-300 whitespace-nowrap">
                        {isDe ? 'Im Level:' : 'In level:'}
                      </label>
                      <select
                        id="board-landing-level"
                        data-board-level
                        value={filters.level}
                        onChange={(e) => setLevel((e.currentTarget as HTMLSelectElement).value)}
                        class="rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 px-2.5 py-1 text-xs font-semibold text-wcsNavy-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/40 focus:border-wcsPink-500 cursor-pointer"
                      >
                        <option value="">{isDe ? 'Alle Level' : 'All levels'}</option>
                        {WSDC_LEVELS.map((lvl) => (
                          <option key={lvl} value={lvl}>
                            {lvl}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {(filters.event || filters.purposes.length > 0 || filters.iDance !== 'any' || filters.level || filters.direction !== 'all' || filters.role) && (
                  <button
                    type="button"
                    onClick={resetSmartFilters}
                    class="px-2 py-0.5 rounded-full text-xs font-semibold border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 cursor-pointer hover:border-wcsPink-400"
                  >
                    {isDe ? 'Zurücksetzen ✕' : 'Reset ✕'}
                  </button>
                )}
              </div>

              {(nearLoading || isNearMode || filters.iDance !== 'any' || filters.level || filters.purposes.length >= 2 || filters.event) && (
                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-wcsNavy-200 dark:border-slate-700/80">
                  <div class="flex flex-wrap items-center gap-2">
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
                            class={`px-2 py-0.5 rounded-md border text-xs font-semibold cursor-pointer ${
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
                    {filters.iDance !== 'any' && (
                      <span class="text-wcsNavy-700 dark:text-slate-200">
                        <strong class="text-wcsPink-700 dark:text-wcsPink-300">{isDe ? 'Smart-Match:' : 'Smart match:'}</strong>{' '}
                        {filters.matchMode === 'strict'
                          ? isDe
                            ? filters.iDance === 'leader'
                              ? 'Nur exakte Treffer (Leader-Gesuche, Follower-Angebote & Leader-Tickets)'
                              : 'Nur exakte Treffer (Follower-Gesuche, Leader-Angebote & Follower-Tickets)'
                            : filters.iDance === 'leader'
                              ? 'Exact matches only (Leader requests, Follower offers & Leader tickets)'
                              : 'Exact matches only (Follower requests, Leader offers & Follower tickets)'
                          : isDe
                            ? filters.iDance === 'leader'
                              ? 'Leader-Gesuche, Follower-Angebote, Switch & Leader-Tickets'
                              : 'Follower-Gesuche, Leader-Angebote, Switch & Follower-Tickets'
                            : filters.iDance === 'leader'
                              ? 'Leader requests, Follower offers, Switch & Leader tickets'
                              : 'Follower requests, Leader offers, Switch & Follower tickets'}
                      </span>
                    )}
                    {filters.iDance === 'any' && filters.purposes.length >= 2 && (
                      <span class="text-wcsNavy-700 dark:text-slate-200">
                        <strong class="text-wcsPink-700 dark:text-wcsPink-300">
                          {isDe ? `${filters.purposes.length} Zwecke aktiv:` : `${filters.purposes.length} purposes active:`}
                        </strong>{' '}
                        {filters.matchMode === 'strict'
                          ? isDe
                            ? 'Nur Einträge mit allen gewählten Zwecken'
                            : 'Only posts matching all selected purposes'
                          : isDe
                            ? 'Beste Kombi-Treffer zuerst'
                            : 'Best combined matches first'}
                      </span>
                    )}
                    {filters.event && (
                      <button
                        type="button"
                        onClick={() => setFilters((prev) => ({ ...prev, event: '' }))}
                        class="px-2 py-0.5 rounded-full text-xs font-semibold border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 cursor-pointer"
                      >
                        {isDe ? 'Event: ' : 'Event: '}
                        {filteredEvent?.titel || filters.event} ✕
                      </button>
                    )}
                  </div>

                  {(filters.iDance !== 'any' || filters.level || filters.purposes.length >= 2) && (
                    <div
                      class="inline-flex rounded-lg border border-wcsNavy-200 dark:border-slate-600 bg-white dark:bg-wcsNavy-900 p-0.5 gap-0.5 shrink-0"
                      data-board-match-mode
                    >
                      <button
                        type="button"
                        data-match-mode="rank"
                        aria-pressed={filters.matchMode === 'rank'}
                        onClick={() => setMatchMode('rank')}
                        class={`px-2.5 py-0.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                          filters.matchMode === 'rank'
                            ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                            : 'text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                        }`}
                      >
                        {isDe ? 'Beste zuerst' : 'Best first'}
                      </button>
                      <button
                        type="button"
                        data-match-mode="strict"
                        aria-pressed={filters.matchMode === 'strict'}
                        onClick={() => setMatchMode('strict')}
                        class={`px-2.5 py-0.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                          filters.matchMode === 'strict'
                            ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                            : 'text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                        }`}
                      >
                        {filters.purposes.length >= 2
                          ? isDe
                            ? `Nur alle (${filters.purposes.length}/${filters.purposes.length})`
                            : `All selected (${filters.purposes.length}/${filters.purposes.length})`
                          : isDe
                            ? 'Nur komplette Treffer'
                            : 'Exact matches only'}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {nearError && (
              <p class="text-xs text-amber-700 dark:text-amber-300 px-1" role="status">
                {nearError}
              </p>
            )}

            {!loading && !loadError && showFocusInfo && (
              <div class="flex flex-wrap items-center gap-1.5 px-1 text-xs" data-board-country-chips>
                <span class="font-semibold text-wcsNavy-700 dark:text-slate-200" data-board-focus-info>
                  {isDe
                    ? `${presetPosts.length} ${presetPosts.length === 1 ? 'Eintrag' : 'Einträge'} in ${countryCounts.length} ${countryCounts.length === 1 ? 'Land' : 'Ländern'}`
                    : `${presetPosts.length} ${presetPosts.length === 1 ? 'post' : 'posts'} in ${countryCounts.length} ${countryCounts.length === 1 ? 'country' : 'countries'}`}
                </span>
                {countryCounts.length > 0 && (
                  <button
                    type="button"
                    data-country-chip=""
                    onClick={() => setFocusCountry('')}
                    aria-pressed={!activeCountry && !isNearMode}
                    class={`px-2 py-0.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                      !activeCountry && !isNearMode
                        ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                        : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-400'
                    }`}
                  >
                    {isDe ? 'Alle' : 'All'}
                  </button>
                )}
                {countryCounts.slice(0, 6).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    data-country-chip={item.code}
                    aria-pressed={activeCountry === item.code && !isNearMode}
                    onClick={() => setFocusCountry(activeCountry === item.code && !isNearMode ? '' : item.code)}
                    class={`px-2 py-0.5 rounded-full border text-xs font-semibold cursor-pointer transition-colors ${
                      activeCountry === item.code && !isNearMode
                        ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950 border-transparent'
                        : 'bg-wcsNavy-50 dark:bg-wcsNavy-800 border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-700 dark:text-slate-200 hover:border-wcsPink-400'
                    }`}
                  >
                    {item.code} ({item.count})
                  </button>
                ))}
                {countryCounts.length > 6 && (
                  <span class="text-wcsNavy-500 dark:text-slate-400">
                    {isDe ? `+${countryCounts.length - 6} weitere` : `+${countryCounts.length - 6} more`}
                  </span>
                )}
              </div>
            )}
          </div>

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
                          const detailPath = ev ? getEventDetailPath(ev, getCurrentPublicLocale()) : null;
                          const href = detailPath ? `${detailPath}#board-reply=${encodeURIComponent(post.id)}` : null;
                          const distKm = focusSplit.distanceByPostId.get(post.id);
                          const meta = [post.level, formatStoredBoardPriceDisplay(post.price), post.displayName, formatBoardPostAge(post.createdAt, locale)].filter((v) => v && String(v).trim());
                          const locLabel = ev
                            ? [formatCityDisplayName(ev.region, ev.regionLabel), ev.countryCode].filter(Boolean).join(', ')
                            : '';
                          const totalSel = filters.purposes.length;
                          const matchHits = totalSel >= 2 ? getBoardPostPurposeMatchCount(post, filters.purposes) : 0;
                          const isFullMatch = totalSel >= 2 && matchHits === totalSel;
                          return (
                            <li
                              key={post.id}
                              class={`${card} ${isFullMatch ? 'border-amber-400 dark:border-amber-500/70' : ''}`}
                              data-board-entry
                            >
                              <div class="flex items-center justify-between gap-2">
                                <div class="flex flex-wrap items-center gap-1.5">
                                  <span class="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-wcsPink-100 text-wcsPink-700 dark:bg-wcsPink-900/50 dark:text-wcsPink-300">
                                    {getBoardPostBadgeLabel(post as BoardPostPublic, locale)}
                                  </span>
                                  {post.boardType === 'pairup' &&
                                    (post.pairupPurposes || []).map((purpose) => {
                                      const isHit = filters.purposes.includes(purpose as BoardLandingPurposeTag);
                                      return (
                                        <span
                                          key={purpose}
                                          class={`inline-block px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                                            isHit
                                              ? 'bg-wcsPink-50 text-wcsPink-700 border-wcsPink-300 dark:bg-wcsPink-900/40 dark:text-wcsPink-300 dark:border-wcsPink-700'
                                              : 'bg-slate-100 text-wcsNavy-700 dark:bg-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700'
                                          }`}
                                        >
                                          {formatBoardPairupPurposeLabel(purpose, locale)}
                                        </span>
                                      );
                                    })}
                                </div>
                                {totalSel >= 2 ? (
                                  <span
                                    data-board-match-badge
                                    class={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold border shrink-0 ${
                                      isFullMatch
                                        ? 'bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-900/40 dark:text-amber-200 dark:border-amber-500/60'
                                        : 'bg-wcsNavy-100 text-wcsNavy-600 border-wcsNavy-200 dark:bg-wcsNavy-900 dark:text-slate-300 dark:border-slate-700'
                                    }`}
                                  >
                                    {isFullMatch && (
                                      <svg class="w-3 h-3 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                      </svg>
                                    )}
                                    {matchHits}/{totalSel}
                                  </span>
                                ) : (
                                  locLabel && (
                                    <span class="text-xs text-wcsNavy-500 dark:text-slate-400 shrink-0">{locLabel}</span>
                                  )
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
                                    const detailPath = ev ? getEventDetailPath(ev, getCurrentPublicLocale()) : null;
                                    const href = detailPath ? `${detailPath}#board-reply=${encodeURIComponent(post.id)}` : null;
                                    const meta = [post.level, formatStoredBoardPriceDisplay(post.price), post.displayName, formatBoardPostAge(post.createdAt, locale)].filter((v) => v && String(v).trim());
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
                  <div
                    aria-hidden="true"
                    class="inline-flex w-14 h-14 rounded-2xl items-center justify-center mx-auto bg-white dark:bg-wcsNavy-800 border border-wcsPink-200 dark:border-wcsPink-800 text-wcsPink-600 dark:text-wcsPink-400"
                  >
                    <svg class="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="10" />
                      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
                    </svg>
                  </div>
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
                        ? 'Probiere eine andere Auswahl oder setze den Filter zurück.'
                        : 'Try another selection or reset the filter.'
                      : copy.emptyText}
                  </p>
                  {!hasPostsInPreset && (
                    <div
                      class="max-w-md mx-auto text-left rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-dashed border-wcsNavy-300 dark:border-slate-600 p-4"
                      data-board-example
                    >
                      <span class="inline-block text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded bg-wcsNavy-200 dark:bg-wcsNavy-700 text-wcsNavy-700 dark:text-slate-200">
                        {isDe ? 'So sieht dein Eintrag aus · fiktiv' : 'Example · fictional'}
                      </span>
                      <p class="mt-2 text-sm font-bold text-wcsNavy-900 dark:text-white">
                        {preset === 'partner'
                          ? isDe
                            ? 'Sucht Novice Leader für Strictly & Anmeldung'
                            : 'Looking for a Novice Leader for Strictly & registration'
                          : isDe
                            ? 'Ticket-Angebot · Follower'
                            : 'Ticket offer · Follower'}
                      </p>
                      <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                        Midnight Swing ·{' '}
                        {preset === 'partner'
                          ? isDe
                            ? 'Smooth Whip · ohne Account, E-Mail bleibt privat'
                            : 'Smooth Whip · no account, e-mail stays private'
                          : isDe
                            ? 'Fullpass · ohne Account, E-Mail bleibt privat'
                            : 'Full pass · no account, e-mail stays private'}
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
                  <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
                    {isDe
                      ? 'Kein Account · keine „0 Anfragen“-Anzeige · jederzeit mit 1 Klick erledigt'
                      : 'No account · no “0 inquiries” counter · mark as done in one click'}
                  </p>
                </div>
              )}
            </>
          )}
        </section>

        <section class={`${card} space-y-3`} data-board-trust aria-label={isDe ? 'Datenschutz & Vertrauen' : 'Privacy & trust'}>
          <h2 class="text-xs font-bold uppercase tracking-wider text-wcsPink-700 dark:text-wcsPink-300 flex items-center gap-1.5">
            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            {isDe ? 'So schützen wir deine Daten' : 'How we protect your data'}
          </h2>
          <div class="grid gap-4 sm:grid-cols-3">
            <div class="flex items-start gap-2.5">
              <span class="shrink-0 w-8 h-8 rounded-lg inline-flex items-center justify-center bg-wcsPink-100 dark:bg-wcsPink-900/50 text-wcsPink-700 dark:text-wcsPink-300">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              </span>
              <div>
                <p class="text-xs font-bold text-wcsNavy-900 dark:text-white">
                  {isDe ? 'Kein Account & kein Freitext' : 'No account & no free text'}
                </p>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isDe
                    ? 'Keine Telefonnummern oder Spam – nur klare, strukturierte Angaben.'
                    : 'No leaked phone numbers or spam – just clear structured details.'}
                </p>
              </div>
            </div>
            <div class="flex items-start gap-2.5">
              <span class="shrink-0 w-8 h-8 rounded-lg inline-flex items-center justify-center bg-wcsPink-100 dark:bg-wcsPink-900/50 text-wcsPink-700 dark:text-wcsPink-300">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <rect width="20" height="16" x="2" y="4" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
              </span>
              <div>
                <p class="text-xs font-bold text-wcsNavy-900 dark:text-white">
                  {isDe ? 'E-Mail bleibt 100 % privat' : 'E-mail stays 100% private'}
                </p>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isDe
                    ? 'Nachrichten werden weitergeleitet; erst bei Antwort seht ihr euch.'
                    : 'Messages are relayed; addresses stay hidden until you reply.'}
                </p>
              </div>
            </div>
            <div class="flex items-start gap-2.5">
              <span class="shrink-0 w-8 h-8 rounded-lg inline-flex items-center justify-center bg-wcsPink-100 dark:bg-wcsPink-900/50 text-wcsPink-700 dark:text-wcsPink-300">
                <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </span>
              <div>
                <p class="text-xs font-bold text-wcsNavy-900 dark:text-white">
                  {isDe ? 'Auto-Löschung & 1-Klick-Erledigt' : 'Auto-delete & one-click done'}
                </p>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {isDe
                    ? 'Verschwindet nach Event-Ende (oder 30 Tagen) automatisch.'
                    : 'Removed automatically after the event ends (or 30 days).'}
                </p>
              </div>
            </div>
          </div>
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
        existingPosts={posts}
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
