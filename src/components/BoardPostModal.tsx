import { useEffect, useMemo, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics';
import {
  BOARD_CURRENCY_OPTIONS,
  BOARD_DISPLAY_NAME_MAX_LENGTH,
  BOARD_LIVE_MATCH_MAX_RESULTS,
  BOARD_PAIRUP_PURPOSE_OPTIONS,
  BOARD_ROLE_OPTIONS,
  BOARD_SUMMARY_VARIANT_COUNT,
  BOARD_TICKET_KIND_OPTIONS,
  WSDC_LEVELS,
  extractDefaultBoardPrice,
  findMatchingBoardPosts,
  formatBoardPairupPurposeLabel,
  formatBoardPostAge,
  formatBoardPostSummary,
  generateBoardAlias,
  normalizeBoardTicketKinds,
  parseAndFormatBoardPrice,
  serializeBoardTicketKinds,
  validateBoardDisplayName,
  type BoardCurrency,
  type BoardDirection,
  type BoardMatchResult,
  type BoardPairupPurpose,
  type BoardPostPublic,
  type BoardRole,
  type BoardSingleTicketKind,
  type BoardTicketKind,
  type BoardType,
} from '../lib/board.ts';
import { DICE_ICON_SVG, INFO_ICON_SVG, SPARKLE_ICON_SVG } from '../lib/brandIcons.ts';
import { BOARD_LANDING_EVENTS, type BoardLandingPreset } from '../lib/boardLanding.ts';
import { getCurrentPublicLocale, pickPublic, type Locale } from '../lib/i18n.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import type { WcsEvent } from '../lib/types.ts';
import { BoardEventCombobox } from './BoardEventCombobox';

function pickRandomSummaryVariant(exclude?: number): number {
  if (BOARD_SUMMARY_VARIANT_COUNT <= 1) return 0;
  let next = Math.floor(Math.random() * BOARD_SUMMARY_VARIANT_COUNT);
  if (exclude !== undefined && next === exclude) {
    next = (next + 1 + Math.floor(Math.random() * (BOARD_SUMMARY_VARIANT_COUNT - 1))) % BOARD_SUMMARY_VARIANT_COUNT;
  }
  return next;
}

interface BoardPostModalProps {
  open: boolean;
  onClose: () => void;
  events: WcsEvent[];
  postCounts: Map<string, number>;
  existingPosts?: readonly BoardPostPublic[];
  locale: Locale;
  preset: BoardLandingPreset;
  initialEventId?: string;
  initialBoardType?: BoardType;
}

const INPUT_CLASS =
  'w-full rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 px-3 py-2 text-sm text-wcsNavy-900 dark:text-slate-100 placeholder:text-wcsNavy-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/40 focus:border-wcsPink-500';
const LABEL_CLASS = 'block text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 mb-1';

export function BoardPostModal({
  open,
  onClose,
  events,
  postCounts,
  existingPosts = [],
  locale,
  preset,
  initialEventId = '',
  initialBoardType = 'ticket',
}: BoardPostModalProps) {
  const publicLocale = getCurrentPublicLocale();
  const [eventId, setEventId] = useState(initialEventId);
  const [boardType, setBoardType] = useState<'' | BoardType>('');
  const [direction, setDirection] = useState<'' | BoardDirection>('');
  const [ticketKind, setTicketKind] = useState<BoardTicketKind>('');
  const [ticketKinds, setTicketKinds] = useState<BoardSingleTicketKind[]>([]);
  const [role, setRole] = useState<BoardRole>('');
  const [level, setLevel] = useState('Newcomer');
  const [pairupPurposes, setPairupPurposes] = useState<BoardPairupPurpose[]>(['registration']);
  const [price, setPrice] = useState('');
  const [priceAutoFilled, setPriceAutoFilled] = useState(false);
  const [currency, setCurrency] = useState<BoardCurrency>('EUR');
  const [displayName, setDisplayName] = useState('');
  const [summaryVariant, setSummaryVariant] = useState<number>(() => pickRandomSummaryVariant());
  const [email, setEmail] = useState('');
  const [showPrivacyInfo, setShowPrivacyInfo] = useState(false);
  const [matchesExpanded, setMatchesExpanded] = useState(false);
  const [hp, setHp] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [doneEvent, setDoneEvent] = useState<{ title: string; href: string | null } | null>(null);

  useEffect(() => {
    if (!open) return;
    setEventId(initialEventId);
    setBoardType('');
    setDirection('');
    setTicketKind('');
    setTicketKinds([]);
    setRole('');
    setLevel('Newcomer');
    setPairupPurposes(['registration']);
    setPrice('');
    setPriceAutoFilled(false);
    setCurrency('EUR');
    setDisplayName((prev) => prev.trim() || generateBoardAlias());
    setSummaryVariant(pickRandomSummaryVariant());
    setShowPrivacyInfo(false);
    setMatchesExpanded(false);
    setError('');
    setDoneEvent(null);
    setHp('');
  }, [open, initialEventId, initialBoardType]);

  useEffect(() => {
    if (!open || !eventId) return;
    const ev = events.find((item) => item.id === eventId);
    if (!ev) return;
    const suggested = extractDefaultBoardPrice(ev.preis);
    if (suggested && (!price.trim() || priceAutoFilled)) {
      setPrice(suggested.amount);
      setCurrency(suggested.currency);
      setPriceAutoFilled(true);
    } else if (!suggested && priceAutoFilled) {
      setPrice('');
      setCurrency('EUR');
      setPriceAutoFilled(false);
    }
  }, [open, eventId, events]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const selectedEvent = eventId ? events.find((ev) => ev.id === eventId) : undefined;
  const selectedHref = selectedEvent ? getEventDetailPath(selectedEvent, getCurrentPublicLocale()) : null;

  const resetForAnother = () => {
    setLevel('Newcomer');
    setPairupPurposes(['registration']);
    const suggested = selectedEvent ? extractDefaultBoardPrice(selectedEvent.preis) : null;
    setPrice(suggested?.amount || '');
    setCurrency(suggested?.currency || 'EUR');
    setPriceAutoFilled(Boolean(suggested));
    setDisplayName(generateBoardAlias(displayName));
    setSummaryVariant((prev) => pickRandomSummaryVariant(prev));
    setError('');
    setDoneEvent(null);
  };

  const togglePairupPurpose = (purpose: BoardPairupPurpose) => {
    setPairupPurposes((prev) => {
      if (prev.includes(purpose)) {
        if (prev.length <= 1) return prev;
        return prev.filter((item) => item !== purpose);
      }
      return BOARD_PAIRUP_PURPOSE_OPTIONS.filter((opt) => prev.includes(opt) || opt === purpose);
    });
  };

  const toggleSeekTicketKind = (kind: BoardSingleTicketKind) => {
    setTicketKinds((prev) => {
      if (prev.includes(kind)) {
        return prev.filter((item) => item !== kind);
      }
      return BOARD_TICKET_KIND_OPTIONS.filter((opt) => prev.includes(opt) || opt === kind);
    });
  };

  const handleDirectionChange = (nextDir: BoardDirection) => {
    if (nextDir === direction) return;
    if (nextDir === 'seek' && ticketKind) {
      setTicketKinds(normalizeBoardTicketKinds(ticketKind));
    } else if (nextDir === 'offer') {
      setTicketKind(ticketKinds.length === 1 ? ticketKinds[0] : '');
    }
    setDirection(nextDir);
  };

  const ticketKindLabel = (k: BoardSingleTicketKind): string =>
    k === 'couple_part'
      ? pickPublic(
          {
            de: 'Couple-Ticket (1 Teil frei)',
            en: 'Couple pass (1 spot free)',
            fr: 'Pass couple (1 place libre)',
            pl: 'Pass w parze (1 miejsce wolne)',
          },
          publicLocale,
        )
      : k === 'couple_both'
        ? pickPublic(
            {
              de: 'Couple-Ticket (beide Plätze)',
              en: 'Couple pass (both spots)',
              fr: 'Pass couple (les 2 places)',
              pl: 'Pass w parze (oba miejsca)',
            },
            publicLocale,
          )
        : k === 'single'
          ? pickPublic(
              {
                de: 'Einzelticket / Full Pass',
                en: 'Single / Full Pass',
                fr: 'Pass individuel / Full Pass',
                pl: 'Pojedynczy / Full Pass',
              },
              publicLocale,
            )
          : 'Party Pass';

  const effectiveTicketKind: BoardTicketKind =
    boardType === 'ticket'
      ? direction === 'seek'
        ? serializeBoardTicketKinds(ticketKinds)
        : ticketKind
      : '';

  const selectionComplete = boardType !== '' && direction !== '';
  const liveMatches = useMemo(
    () =>
      findMatchingBoardPosts(
        {
          eventId,
          boardType,
          direction,
          ticketKind: effectiveTicketKind,
          role,
          level: boardType === 'pairup' ? level : '',
          pairupPurposes: boardType === 'pairup' ? pairupPurposes : [],
        },
        existingPosts,
        BOARD_LIVE_MATCH_MAX_RESULTS,
      ),
    [eventId, boardType, direction, effectiveTicketKind, role, level, pairupPurposes, existingPosts],
  );

  useEffect(() => {
    setMatchesExpanded(false);
  }, [eventId, boardType, direction, effectiveTicketKind, role, level, pairupPurposes]);

  const roleDisplayLabel = (r: BoardRole): string =>
    r === 'leader'
      ? 'Leader'
      : r === 'follower'
        ? 'Follower'
        : pickPublic({ de: 'Switch / Egal', en: 'Switch / Any', fr: 'Switch / Peu importe', pl: 'Switch / Dowolna' }, publicLocale);

  const renderLiveMatchCard = (m: BoardMatchResult) => {
    const p = m.post;
    const baseTag =
      p.boardType === 'pairup'
        ? pickPublic(
            {
              de: `${m.overlapCount}/${m.draftCount} Zwecke`,
              en: `${m.overlapCount}/${m.draftCount} purposes`,
              fr: `${m.overlapCount}/${m.draftCount} objectifs`,
              pl: `${m.overlapCount}/${m.draftCount} cele`,
            },
            publicLocale,
          )
        : (() => {
            const firstKind = normalizeBoardTicketKinds(p.ticketKind)[0];
            return firstKind ? ticketKindLabel(firstKind) : pickPublic({ de: 'Ticket', en: 'Ticket', fr: 'Billet', pl: 'Bilet' }, publicLocale);
          })();
    const tag =
      p.boardType === 'pairup' && m.levelMatch === 'newcomer_in_novice'
        ? `${baseTag} · Newcomer → Novice`
        : baseTag;
    const metaParts: string[] = [];
    if (p.boardType === 'pairup' && p.level) metaParts.push(p.level);
    metaParts.push(roleDisplayLabel(p.role));
    const age = formatBoardPostAge(p.createdAt, locale);
    if (age) metaParts.push(age);

    return (
      <div
        key={p.id}
        data-board-match-card={p.id}
        class="rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 p-2.5 flex items-start justify-between gap-2.5"
      >
        <div class="min-w-0 space-y-0.5">
          <div class="flex flex-wrap items-center gap-1.5">
            <span class="text-xs font-bold text-wcsNavy-900 dark:text-white">{p.displayName}</span>
            <span class="text-[11px] px-1.5 py-0.5 rounded-md bg-wcsPink-500/10 text-wcsPink-700 dark:text-wcsPink-300 font-semibold">
              {tag}
            </span>
          </div>
          <p class="text-xs text-wcsNavy-700 dark:text-slate-200 leading-snug">
            {formatBoardPostSummary(p, locale)}
          </p>
          <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">{metaParts.join(' · ')}</p>
        </div>
        {selectedHref && (
          <a
            href={`${selectedHref}#board`}
            onClick={onClose}
            class="shrink-0 inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 transition-colors whitespace-nowrap"
          >
            {pickPublic({ de: 'Ansehen', en: 'View', fr: 'Voir', pl: 'Zobacz' }, publicLocale)}
          </a>
        )}
      </div>
    );
  };
  const previewPrice =
    boardType === 'ticket'
      ? (() => {
          const parsed = parseAndFormatBoardPrice(price, currency, locale, false);
          return parsed.ok ? parsed.price : '';
        })()
      : '';
  const summaryPreview = selectionComplete
    ? formatBoardPostSummary(
        {
          displayName: displayName.trim() || pickPublic({ de: 'Dein Name', en: 'Your name', fr: 'Votre nom', pl: 'Twoje imię' }, publicLocale),
          boardType,
          direction,
          ticketKind: effectiveTicketKind,
          role,
          level: boardType === 'pairup' ? level.trim() : '',
          pairupPurposes: boardType === 'pairup' ? pairupPurposes : [],
          price: previewPrice,
          summaryVariant,
        },
        locale,
      )
    : '';

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    setError('');

    if (!selectedEvent) {
      setError(
        pickPublic(
          {
            de: 'Bitte wähle zuerst ein Event aus.',
            en: 'Please select an event first.',
            fr: 'Veuillez d’abord sélectionner un événement.',
            pl: 'Najpierw wybierz wydarzenie.',
          },
          publicLocale,
        ),
      );
      return;
    }
    if (!boardType || !direction) {
      setError(
        pickPublic(
          {
            de: 'Bitte wähle zuerst Kategorie (Ticket/Partner:in) und Angebot oder Gesuch.',
            en: 'Please choose a category (Ticket/Partner) and Offer or Request first.',
            fr: 'Veuillez d’abord choisir une catégorie (Billet/Partenaire) et Offre ou Recherche.',
            pl: 'Najpierw wybierz kategorię (Bilet/Partner) oraz Ofertę lub Poszukiwanie.',
          },
          publicLocale,
        ),
      );
      return;
    }
    if (boardType === 'ticket' && !effectiveTicketKind) {
      setError(
        direction === 'seek'
          ? pickPublic(
              {
                de: 'Bitte wähle mindestens eine passende Ticket-Art.',
                en: 'Please choose at least one matching ticket type.',
                fr: 'Veuillez choisir au moins un type de billet compatible.',
                pl: 'Wybierz co najmniej jeden pasujący typ biletu.',
              },
              publicLocale,
            )
          : pickPublic(
              {
                de: 'Bitte wähle eine Ticket-Art.',
                en: 'Please choose a ticket type.',
                fr: 'Veuillez choisir un type de billet.',
                pl: 'Wybierz typ biletu.',
              },
              publicLocale,
            ),
      );
      return;
    }
    if (!role) {
      setError(
        pickPublic(
          {
            de: 'Bitte wähle eine Rolle.',
            en: 'Please choose a role.',
            fr: 'Veuillez choisir un rôle.',
            pl: 'Wybierz rolę.',
          },
          publicLocale,
        ),
      );
      return;
    }
    const cleanPrice = price.trim();
    if (boardType === 'ticket') {
      if (!cleanPrice) {
        setError(
          direction === 'seek'
            ? pickPublic(
                {
                  de: 'Bitte gib ein ganzzahliges Max.-Budget ein (z. B. 120 oder 0).',
                  en: 'Please enter a whole-number max budget (e.g. 120 or 0).',
                  fr: 'Veuillez indiquer un budget max. entier (ex. 120 ou 0).',
                  pl: 'Podaj maksymalny budżet jako liczbę całkowitą (np. 120 lub 0).',
                },
                publicLocale,
              )
            : pickPublic(
                {
                  de: 'Bitte gib einen ganzzahligen Preis ein (z. B. 120 oder 0).',
                  en: 'Please enter a whole-number price (e.g. 120 or 0).',
                  fr: 'Veuillez indiquer un prix entier (ex. 120 ou 0).',
                  pl: 'Podaj cenę jako liczbę całkowitą (np. 120 lub 0).',
                },
                publicLocale,
              ),
        );
        return;
      }
      if (!/^[0-9]+$/.test(cleanPrice)) {
        setError(
          direction === 'seek'
            ? pickPublic(
                {
                  de: 'Bitte gib das Max.-Budget als ganze Zahl ohne Komma oder Punkt ein (z. B. 0 oder 120).',
                  en: 'Please enter the max budget as a whole number without decimals (e.g. 0 or 120).',
                  fr: 'Veuillez saisir le budget max. en nombre entier sans décimales (ex. 0 ou 120).',
                  pl: 'Podaj maksymalny budżet jako liczbę całkowitą bez przecinka i kropki (np. 0 lub 120).',
                },
                publicLocale,
              )
            : pickPublic(
                {
                  de: 'Bitte gib den Preis als ganze Zahl ohne Komma oder Punkt ein (z. B. 0 oder 120).',
                  en: 'Please enter the price as a whole number without decimals (e.g. 0 or 120).',
                  fr: 'Veuillez saisir le prix en nombre entier sans décimales (ex. 0 ou 120).',
                  pl: 'Podaj cenę jako liczbę całkowitą bez przecinka i kropki (np. 0 lub 120).',
                },
                publicLocale,
              ),
        );
        return;
      }
    }
    const parsedName = validateBoardDisplayName(displayName, locale);
    if (!parsedName.ok) {
      setError(parsedName.error);
      return;
    }
    const cleanName = parsedName.value;
    const cleanEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      setError(
        pickPublic(
          {
            de: 'Bitte gib eine gültige E-Mail-Adresse an.',
            en: 'Please enter a valid email address.',
            fr: 'Veuillez saisir une adresse e-mail valide.',
            pl: 'Podaj prawidłowy adres e-mail.',
          },
          publicLocale,
        ),
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/board', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          eventId: selectedEvent.id,
          eventTitle: selectedEvent.titel,
          eventSlugPath: selectedHref || '',
          eventEndDate: selectedEvent.endDatum || selectedEvent.datum || '',
          boardType,
          direction,
          ticketKind: effectiveTicketKind,
          role,
          level: boardType === 'pairup' ? level.trim() : '',
          pairupPurposes: boardType === 'pairup' ? pairupPurposes : [],
          priceAmount: boardType === 'ticket' ? cleanPrice : '',
          currency: boardType === 'ticket' ? currency : 'EUR',
          displayName: cleanName,
          summaryVariant,
          email: cleanEmail,
          locale: getCurrentPublicLocale(),
          hp,
        }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) {
        setError(
          data?.error ||
            pickPublic(
              {
                de: 'Der Eintrag konnte nicht gespeichert werden. Bitte versuche es erneut.',
                en: 'Could not save your post. Please try again.',
                fr: 'Impossible d’enregistrer votre annonce. Veuillez réessayer.',
                pl: 'Nie udało się zapisać wpisu. Spróbuj ponownie.',
              },
              publicLocale,
            ),
        );
        return;
      }
      trackUmamiEvent(BOARD_LANDING_EVENTS.cta, {
        preset,
        aktion: 'modal_submit',
        typ: boardType,
      });
      setDoneEvent({ title: selectedEvent.titel, href: selectedHref });
    } catch {
      setError(
        pickPublic(
          {
            de: 'Netzwerkfehler. Bitte prüfe deine Verbindung und versuche es erneut.',
            en: 'Network error. Please check your connection and try again.',
            fr: 'Erreur réseau. Vérifiez votre connexion et réessayez.',
            pl: 'Błąd sieci. Sprawdź połączenie i spróbuj ponownie.',
          },
          publicLocale,
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      class="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-wcsNavy-950/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="board-post-modal-title"
      data-board-post-modal
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div class="relative w-full sm:max-w-lg max-h-[92svh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 space-y-4">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 id="board-post-modal-title" class="text-lg font-bold text-wcsNavy-900 dark:text-white leading-snug">
              {pickPublic(
                {
                  de: 'Neuen Pinnwand-Eintrag erstellen',
                  en: 'Create a new board post',
                  fr: 'Créer une nouvelle annonce',
                  pl: 'Dodaj nowy wpis na tablicy',
                },
                publicLocale,
              )}
            </h2>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400 mt-0.5">
              {pickPublic(
                {
                  de: 'Ohne Account · deine E-Mail bleibt privat',
                  en: 'No account needed · your email stays private',
                  fr: 'Sans compte · votre e-mail reste privé',
                  pl: 'Bez konta · Twój e-mail pozostaje prywatny',
                },
                publicLocale,
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={pickPublic({ de: 'Dialog schließen', en: 'Close dialog', fr: 'Fermer la boîte de dialogue', pl: 'Zamknij okno' }, publicLocale)}
            data-board-modal-close
            class="shrink-0 w-8 h-8 inline-flex items-center justify-center rounded-lg text-wcsNavy-500 hover:text-wcsNavy-900 hover:bg-wcsNavy-150 dark:text-slate-400 dark:hover:text-white dark:hover:bg-wcsNavy-700 transition-colors cursor-pointer"
          >
            <span aria-hidden="true" class="text-xl leading-none">
              ×
            </span>
          </button>
        </div>

        {doneEvent ? (
          <div class="space-y-4 py-2" data-board-modal-success>
            <div class="rounded-xl border border-emerald-400/40 bg-emerald-500/10 p-4 space-y-1.5 text-emerald-950 dark:text-emerald-100">
              <p class="text-sm font-bold">
                {pickPublic(
                  {
                    de: 'Fast geschafft – bestätige kurz per E-Mail',
                    en: 'Almost done – confirm via email',
                    fr: 'Presque terminé – confirmez par e-mail',
                    pl: 'Prawie gotowe – potwierdź przez e-mail',
                  },
                  publicLocale,
                )}
              </p>
              <p class="text-xs leading-relaxed">
                {pickPublic(
                  {
                    de: `Wir haben dir einen Bestätigungslink für deinen Eintrag bei „${doneEvent.title}“ geschickt. Sobald du darauf klickst, geht der Eintrag live.`,
                    en: `We sent a confirmation link for your post on “${doneEvent.title}”. Once you click it, your post goes live.`,
                    fr: `Nous avons envoyé un lien de confirmation pour votre annonce sur « ${doneEvent.title} ». Dès que vous cliquez dessus, elle est publiée.`,
                    pl: `Wysłaliśmy link potwierdzający dla Twojego wpisu na „${doneEvent.title}”. Po kliknięciu wpis pojawi się na tablicy.`,
                  },
                  publicLocale,
                )}
              </p>
            </div>
            <div class="flex flex-wrap gap-2.5">
              {doneEvent.href && (
                <a
                  href={`${doneEvent.href}#board`}
                  class="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 transition-colors"
                >
                  {pickPublic(
                    {
                      de: 'Zur Event-Pinnwand',
                      en: 'View event board',
                      fr: 'Voir le tableau de l’événement',
                      pl: 'Zobacz tablicę wydarzenia',
                    },
                    publicLocale,
                  )}
                </a>
              )}
              <button
                type="button"
                onClick={resetForAnother}
                class="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-semibold bg-white dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500 transition-colors cursor-pointer"
              >
                {pickPublic(
                  {
                    de: 'Weiteren Eintrag erstellen',
                    en: 'Create another post',
                    fr: 'Créer une autre annonce',
                    pl: 'Dodaj kolejny wpis',
                  },
                  publicLocale,
                )}
              </button>
              <button
                type="button"
                onClick={onClose}
                class="inline-flex items-center justify-center px-4 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-600 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white transition-colors cursor-pointer"
              >
                {pickPublic({ de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' }, publicLocale)}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} class="space-y-3.5" noValidate>
            <div>
              <label for="board-modal-event-search" class={LABEL_CLASS}>
                {pickPublic({ de: 'Event *', en: 'Event *', fr: 'Événement *', pl: 'Wydarzenie *' }, publicLocale)}
              </label>
              <BoardEventCombobox
                events={events}
                selectedEvent={selectedEvent}
                onSelect={setEventId}
                postCounts={postCounts}
                locale={publicLocale}
                inputId="board-modal-event-search"
              />
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <span class={LABEL_CLASS}>{pickPublic({ de: 'Kategorie', en: 'Category', fr: 'Catégorie', pl: 'Kategoria' }, publicLocale)}</span>
                <div class="grid grid-cols-2 rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 p-0.5 gap-0.5">
                  {(
                    [
                      ['ticket', pickPublic({ de: 'Ticket', en: 'Ticket', fr: 'Billet', pl: 'Bilet' }, publicLocale)],
                      ['pairup', pickPublic({ de: 'Partner:in', en: 'Partner', fr: 'Partenaire', pl: 'Partner' }, publicLocale)],
                    ] as Array<[BoardType, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      data-modal-type={val}
                      onClick={() => setBoardType(val)}
                      class={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        boardType === val
                          ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                          : 'text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span class={LABEL_CLASS}>{pickPublic({ de: 'Angebot / Gesuch', en: 'Offer / Request', fr: 'Offre / Recherche', pl: 'Oferta / Szukam' }, publicLocale)}</span>
                <div class="grid grid-cols-2 rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 p-0.5 gap-0.5">
                  {(
                    [
                      ['offer', pickPublic({ de: 'Biete an', en: 'Offer', fr: 'Propose', pl: 'Oferuję' }, publicLocale)],
                      ['seek', pickPublic({ de: 'Suche', en: 'Request', fr: 'Recherche', pl: 'Szukam' }, publicLocale)],
                    ] as Array<[BoardDirection, string]>
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      data-modal-direction={val}
                      onClick={() => handleDirectionChange(val)}
                      class={`py-1.5 px-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        direction === val
                          ? 'bg-wcsPink-600 dark:bg-wcsPink-500 text-white dark:text-wcsNavy-950'
                          : 'text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-800'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {!selectionComplete ? (
              <p class="rounded-xl border border-dashed border-wcsNavy-200 dark:border-slate-700 bg-slate-50/70 dark:bg-wcsNavy-900/40 px-3 py-2.5 text-xs text-wcsNavy-600 dark:text-slate-300">
                {pickPublic(
                  {
                    de: 'Wähle zuerst oben Kategorie (Ticket / Partner:in) und Angebot oder Gesuch, um die nächsten Felder zu öffnen.',
                    en: 'First choose a category (Ticket / Partner) and Offer or Request above to open the next fields.',
                    fr: 'Choisissez d’abord une catégorie (Billet / Partenaire) et Offre ou Recherche ci-dessus pour afficher la suite.',
                    pl: 'Najpierw wybierz powyżej kategorię (Bilet / Partner) oraz Ofertę lub Szukam, aby otworzyć kolejne pola.',
                  },
                  publicLocale,
                )}
              </p>
            ) : (
            <>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {boardType === 'ticket' && direction === 'seek' && (
                <div class="sm:col-span-2">
                  <span class={LABEL_CLASS}>
                    {pickPublic(
                      {
                        de: 'Welche Ticket-Arten passen? (Mehrfachauswahl) *',
                        en: 'Which ticket types work? (multi-select) *',
                        fr: 'Quels types de billets conviennent ? (choix multiple) *',
                        pl: 'Jakie typy biletów pasują? (wielokrotny wybór) *',
                      },
                      publicLocale,
                    )}
                  </span>
                  <div
                    class="flex flex-wrap items-center gap-1.5"
                    role="group"
                    aria-label={pickPublic({ de: 'Passende Ticket-Arten', en: 'Matching ticket types', fr: 'Types de billets compatibles', pl: 'Pasujące typy biletów' }, publicLocale)}
                  >
                    {BOARD_TICKET_KIND_OPTIONS.map((k) => {
                      const active = ticketKinds.includes(k);
                      return (
                        <button
                          key={k}
                          type="button"
                          data-modal-ticket-kind={k}
                          aria-pressed={active}
                          onClick={() => toggleSeekTicketKind(k)}
                          class={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-wcsPink-600 text-white border-wcsPink-600 dark:bg-wcsPink-500 dark:text-wcsNavy-950 dark:border-wcsPink-500'
                              : 'bg-white dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                          }`}
                        >
                          {ticketKindLabel(k)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {boardType === 'ticket' && direction === 'offer' && (
                <div>
                  <label for="board-modal-ticket-kind" class={LABEL_CLASS}>
                    {pickPublic({ de: 'Ticket-Art *', en: 'Ticket type *', fr: 'Type de billet *', pl: 'Typ biletu *' }, publicLocale)}
                  </label>
                  <select
                    id="board-modal-ticket-kind"
                    required
                    value={ticketKind}
                    onChange={(e) => setTicketKind((e.currentTarget as HTMLSelectElement).value as BoardTicketKind)}
                    class={INPUT_CLASS}
                  >
                    <option value="">{pickPublic({ de: 'Bitte wählen …', en: 'Please select …', fr: 'Veuillez choisir …', pl: 'Wybierz …' }, publicLocale)}</option>
                    {BOARD_TICKET_KIND_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {ticketKindLabel(k)}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label for="board-modal-role" class={LABEL_CLASS}>
                  {direction === 'offer'
                    ? pickPublic({ de: 'Biete Rolle *', en: 'Offer role *', fr: 'Rôle proposé *', pl: 'Oferowana rola *' }, publicLocale)
                    : direction === 'seek'
                      ? pickPublic({ de: 'Suche Rolle *', en: 'Seek role *', fr: 'Rôle recherché *', pl: 'Szukana rola *' }, publicLocale)
                      : pickPublic({ de: 'Rolle *', en: 'Role *', fr: 'Rôle *', pl: 'Rola *' }, publicLocale)}
                </label>
                <select
                  id="board-modal-role"
                  required
                  value={role}
                  onChange={(e) => setRole((e.currentTarget as HTMLSelectElement).value as BoardRole)}
                  class={INPUT_CLASS}
                >
                  <option value="">{pickPublic({ de: 'Bitte wählen …', en: 'Please select …', fr: 'Veuillez choisir …', pl: 'Wybierz …' }, publicLocale)}</option>
                  {BOARD_ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r === 'leader'
                        ? 'Leader'
                        : r === 'follower'
                          ? 'Follower'
                          : pickPublic({ de: 'Egal / Switch', en: 'Any / Switch', fr: 'Peu importe / Switch', pl: 'Dowolna / Switch' }, publicLocale)}
                    </option>
                  ))}
                </select>
              </div>
              {boardType === 'pairup' ? (
                <div>
                  <label for="board-modal-level" class={LABEL_CLASS}>
                    {pickPublic({ de: 'WSDC-Level (optional)', en: 'WSDC level (optional)', fr: 'Niveau WSDC (optionnel)', pl: 'Poziom WSDC (opcjonalnie)' }, publicLocale)}
                  </label>
                  <select
                    id="board-modal-level"
                    value={level}
                    onChange={(e) => setLevel((e.currentTarget as HTMLSelectElement).value)}
                    class={INPUT_CLASS}
                  >
                    <option value="">{pickPublic({ de: 'Keine Angabe', en: 'Not specified', fr: 'Non précisé', pl: 'Brak danych' }, publicLocale)}</option>
                    {WSDC_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div class="sm:col-span-2 grid grid-cols-3 gap-2.5">
                  <div class="col-span-2">
                    <label for="board-modal-price" class={LABEL_CLASS}>
                      {direction === 'seek'
                        ? pickPublic({ de: 'Max. Budget *', en: 'Max budget *', fr: 'Budget max. *', pl: 'Maks. budżet *' }, publicLocale)
                        : pickPublic(
                            {
                              de: 'Preis (max. Originalpreis) *',
                              en: 'Price (max. face value) *',
                              fr: 'Prix (max. valeur faciale) *',
                              pl: 'Cena (maks. nominalna) *',
                            },
                            publicLocale,
                          )}
                    </label>
                    <input
                      id="board-modal-price"
                      type="number"
                      required
                      min="0"
                      max="99999"
                      step="1"
                      inputMode="numeric"
                      value={price}
                      onInput={(e) => {
                        setPrice((e.currentTarget as HTMLInputElement).value);
                        setPriceAutoFilled(false);
                      }}
                      placeholder={pickPublic({ de: 'z. B. 145 oder 0', en: 'e.g. 145 or 0', fr: 'ex. 145 ou 0', pl: 'np. 145 lub 0' }, publicLocale)}
                      class={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label for="board-modal-currency" class={LABEL_CLASS}>
                      {pickPublic({ de: 'Währung', en: 'Currency', fr: 'Devise', pl: 'Waluta' }, publicLocale)}
                    </label>
                    <select
                      id="board-modal-currency"
                      value={currency}
                      onChange={(e) => {
                        setCurrency((e.currentTarget as HTMLSelectElement).value as BoardCurrency);
                        setPriceAutoFilled(false);
                      }}
                      class={INPUT_CLASS}
                    >
                      {BOARD_CURRENCY_OPTIONS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {boardType === 'pairup' && (
              <div>
                <span class={LABEL_CLASS}>
                  {pickPublic(
                    {
                      de: 'Wofür? (Mehrfachauswahl möglich)',
                      en: 'What for? (multiple possible)',
                      fr: 'Pour quoi ? (choix multiple possible)',
                      pl: 'W jakim celu? (możliwy wielokrotny wybór)',
                    },
                    publicLocale,
                  )}
                </span>
                <div class="flex flex-wrap gap-1.5" role="group" aria-label={pickPublic({ de: 'Zweck der Partnersuche', en: 'Partner search purpose', fr: 'Objectif de la recherche', pl: 'Cel szukania partnera' }, publicLocale)}>
                  {BOARD_PAIRUP_PURPOSE_OPTIONS.map((purpose) => {
                    const active = pairupPurposes.includes(purpose);
                    return (
                      <button
                        key={purpose}
                        type="button"
                        data-board-purpose={purpose}
                        aria-pressed={active}
                        onClick={() => togglePairupPurpose(purpose)}
                        class={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-wcsPink-600 text-white border-wcsPink-600 dark:bg-wcsPink-500 dark:text-wcsNavy-950 dark:border-wcsPink-500'
                            : 'bg-white dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500'
                        }`}
                      >
                        {formatBoardPairupPurposeLabel(purpose, locale)}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {liveMatches.length > 0 && (
              <div
                data-board-live-matches
                class="rounded-xl border border-wcsPink-500/35 bg-wcsPink-500/10 p-3 space-y-2"
              >
                <div class="flex items-center gap-1.5 text-xs font-bold text-wcsNavy-900 dark:text-white">
                  <span
                    class="inline-flex text-wcsPink-600 dark:text-wcsPink-400 shrink-0"
                    dangerouslySetInnerHTML={{ __html: SPARKLE_ICON_SVG }}
                  />
                  <span>
                    {liveMatches.length === 1
                      ? pickPublic(
                          {
                            de: 'Schon 1 passender Eintrag',
                            en: '1 matching post already live',
                            fr: 'Déjà 1 annonce correspondante',
                            pl: 'Już 1 pasujący wpis',
                          },
                          publicLocale,
                        )
                      : pickPublic(
                          {
                            de: `Schon ${liveMatches.length} passende Einträge – bester Treffer:`,
                            en: `${liveMatches.length} matching posts already live – best match:`,
                            fr: `Déjà ${liveMatches.length} annonces correspondantes – meilleur résultat :`,
                            pl: `Już ${liveMatches.length} pasujących wpisów – najlepsze dopasowanie:`,
                          },
                          publicLocale,
                        )}
                  </span>
                </div>
                <div class="space-y-2">
                  {renderLiveMatchCard(liveMatches[0])}
                  {matchesExpanded && liveMatches.slice(1).map(renderLiveMatchCard)}
                </div>
                {liveMatches.length > 1 && (
                  <button
                    type="button"
                    data-board-live-matches-toggle
                    aria-expanded={matchesExpanded}
                    onClick={() => setMatchesExpanded((prev) => !prev)}
                    class="text-xs font-semibold text-wcsPink-700 dark:text-wcsPink-300 hover:underline cursor-pointer"
                  >
                    {matchesExpanded
                      ? pickPublic({ de: 'Weniger anzeigen', en: 'Show less', fr: 'Afficher moins', pl: 'Pokaż mniej' }, publicLocale)
                      : pickPublic(
                          {
                            de: `+ ${liveMatches.length - 1} weitere passende Einträge anzeigen`,
                            en: `+ Show ${liveMatches.length - 1} more matching ${liveMatches.length - 1 === 1 ? 'post' : 'posts'}`,
                            fr: `+ Afficher ${liveMatches.length - 1} autre${liveMatches.length - 1 === 1 ? '' : 's'} annonce${liveMatches.length - 1 === 1 ? '' : 's'}`,
                            pl: `+ Pokaż jeszcze ${liveMatches.length - 1} pasujących wpisów`,
                          },
                          publicLocale,
                        )}
                  </button>
                )}
              </div>
            )}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label for="board-modal-name" class={LABEL_CLASS}>
                  {pickPublic({ de: 'Vorname / Anzeigename *', en: 'First name / alias *', fr: 'Prénom / pseudo *', pl: 'Imię / pseudonim *' }, publicLocale)}
                </label>
                <div class="flex items-center gap-1.5">
                  <input
                    id="board-modal-name"
                    type="text"
                    required
                    maxLength={BOARD_DISPLAY_NAME_MAX_LENGTH}
                    value={displayName}
                    onInput={(e) => setDisplayName((e.currentTarget as HTMLInputElement).value)}
                    placeholder={pickPublic({ de: 'z. B. Smooth Whip', en: 'e.g. Smooth Whip', fr: 'ex. Smooth Whip', pl: 'np. Smooth Whip' }, publicLocale)}
                    class={INPUT_CLASS}
                  />
                  <button
                    type="button"
                    data-board-alias-roll
                    onClick={() => setDisplayName((prev) => generateBoardAlias(prev))}
                    title={pickPublic({ de: 'Neuen WCS-Namen würfeln', en: 'Roll a new WCS alias', fr: 'Tirer un nouveau pseudo WCS', pl: 'Wylosuj nowy pseudonim WCS' }, publicLocale)}
                    aria-label={pickPublic({ de: 'Neuen WCS-Namen würfeln', en: 'Roll a new WCS alias', fr: 'Tirer un nouveau pseudo WCS', pl: 'Wylosuj nowy pseudonim WCS' }, publicLocale)}
                    class="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 text-wcsPink-600 dark:text-wcsPink-400 hover:border-wcsPink-500 hover:bg-wcsPink-500/10 transition-colors cursor-pointer"
                    dangerouslySetInnerHTML={{ __html: DICE_ICON_SVG }}
                  />
                </div>
              </div>
              <div>
                <div class="flex items-center gap-1 mb-1">
                  <label for="board-modal-email" class="text-xs font-semibold text-wcsNavy-700 dark:text-slate-200">
                    {pickPublic({ de: 'E-Mail (bleibt privat) *', en: 'Email (stays private) *', fr: 'E-mail (reste privé) *', pl: 'E-mail (pozostaje prywatny) *' }, publicLocale)}
                  </label>
                  <button
                    type="button"
                    data-board-privacy-toggle
                    aria-expanded={showPrivacyInfo}
                    aria-controls="board-modal-privacy-info"
                    onClick={() => setShowPrivacyInfo((prev) => !prev)}
                    title={pickPublic({ de: 'Datenschutzhinweis anzeigen', en: 'Show privacy notice', fr: 'Afficher la notice de confidentialité', pl: 'Pokaż informację o prywatności' }, publicLocale)}
                    aria-label={pickPublic({ de: 'Datenschutzhinweis anzeigen', en: 'Show privacy notice', fr: 'Afficher la notice de confidentialité', pl: 'Pokaż informację o prywatności' }, publicLocale)}
                    class="inline-flex items-center justify-center rounded-full text-wcsPink-600 dark:text-wcsPink-400 hover:bg-wcsPink-500/10 p-0.5 transition-colors cursor-pointer"
                    dangerouslySetInnerHTML={{ __html: INFO_ICON_SVG }}
                  />
                </div>
                <input
                  id="board-modal-email"
                  type="email"
                  required
                  maxLength={160}
                  value={email}
                  onInput={(e) => setEmail((e.currentTarget as HTMLInputElement).value)}
                  placeholder="name@example.com"
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            {showPrivacyInfo && (
              <div
                id="board-modal-privacy-info"
                role="note"
                class="rounded-xl border border-wcsPink-500/25 bg-wcsPink-500/5 px-3 py-2 text-[11px] leading-relaxed text-wcsNavy-700 dark:text-slate-200"
              >
                {publicLocale === 'de' ? (
                  <>
                    <strong>Datenschutz:</strong> Deine E-Mail bleibt privat und wird nur für Bestätigung, Anfragen (per Reply-To) und deine Verwaltungslinks genutzt. Sie wird automatisch nach Event-Ende gelöscht – bei Einträgen ohne Enddatum nach <strong>30 Tagen</strong> (auf Wunsch per Erinnerungs-Mail verlängerbar) oder jederzeit sofort über deinen Löschlink.
                  </>
                ) : publicLocale === 'fr' ? (
                  <>
                    <strong>Confidentialité :</strong> Votre e-mail reste privé et sert uniquement à la confirmation, aux demandes (via Reply-To) et à vos liens de gestion. Il est supprimé automatiquement après l’événement – ou après <strong>30 jours</strong> sans date de fin (prolongeable par e-mail) ou immédiatement via votre lien de suppression.
                  </>
                ) : publicLocale === 'pl' ? (
                  <>
                    <strong>Prywatność:</strong> Twój e-mail pozostaje prywatny i służy wyłącznie do potwierdzenia, zapytań (przez Reply-To) oraz linków do zarządzania. Jest automatycznie usuwany po zakończeniu wydarzenia – lub po <strong>30 dniach</strong> bez daty końcowej (z możliwością przedłużenia mailem) albo od razu przez link usuwający.
                  </>
                ) : (
                  <>
                    <strong>Privacy:</strong> Your email stays private and is only used for confirmation, inquiries (via Reply-To), and your management links. It is deleted automatically after the event ends – for posts without an end date after <strong>30 days</strong> (extendable via reminder email) or anytime immediately via your delete link.
                  </>
                )}
              </div>
            )}

            <div>
              <label for="board-modal-summary-preview" class={LABEL_CLASS}>
                {pickPublic({ de: 'Vorschau-Text (automatisch)', en: 'Preview text (automatic)', fr: 'Texte d’aperçu (automatique)', pl: 'Tekst podglądu (automatyczny)' }, publicLocale)}
              </label>
              <div class="flex items-start gap-1.5">
                <textarea
                  id="board-modal-summary-preview"
                  readOnly
                  rows={2}
                  value={summaryPreview}
                  class="w-full rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-slate-50 dark:bg-wcsNavy-900/60 px-3 py-2 text-xs text-wcsNavy-700 dark:text-slate-200 resize-none cursor-default focus:outline-none"
                />
                <button
                  type="button"
                  data-board-summary-roll
                  onClick={() => setSummaryVariant((prev) => pickRandomSummaryVariant(prev))}
                  title={pickPublic({ de: 'Andere Formulierung würfeln', en: 'Roll a different phrasing', fr: 'Tirer une autre formulation', pl: 'Wylosuj inne sformułowanie' }, publicLocale)}
                  aria-label={pickPublic({ de: 'Andere Formulierung würfeln', en: 'Roll a different phrasing', fr: 'Tirer une autre formulation', pl: 'Wylosuj inne sformułowanie' }, publicLocale)}
                  class="shrink-0 w-9 h-9 inline-flex items-center justify-center rounded-xl border border-wcsNavy-200 dark:border-slate-700 bg-white dark:bg-wcsNavy-900 text-wcsPink-600 dark:text-wcsPink-400 hover:border-wcsPink-500 hover:bg-wcsPink-500/10 transition-colors cursor-pointer"
                  dangerouslySetInnerHTML={{ __html: DICE_ICON_SVG }}
                />
              </div>
            </div>
            </>
            )}

            {/* Honeypot gegen Spam-Bots */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={hp}
              onInput={(e) => setHp((e.currentTarget as HTMLInputElement).value)}
              class="hidden"
            />

            <p class="text-[11px] leading-relaxed text-wcsNavy-500 dark:text-slate-400">
              {pickPublic(
                {
                  de: 'Nur schwarzes Brett: Zahlung & Namensänderung direkt mit dem Veranstalter klären. Max. Originalpreis. Keine Haftung.',
                  en: 'Community board only: pay directly & verify name transfer with the organizer. Max. face value. No payment handling or liability.',
                  fr: 'Tableau communautaire uniquement : paiement et transfert directement auprès de l’organisateur. Valeur faciale max. Sans responsabilité.',
                  pl: 'Wyłącznie tablica społecznościowa: płatność i zmianę nazwiska ustalasz bezpośrednio z organizatorem. Maks. cena nominalna. Brak odpowiedzialności.',
                },
                publicLocale,
              )}
            </p>

            {error && (
              <p
                role="alert"
                data-board-modal-error
                class="rounded-xl border border-rose-400/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-800 dark:text-rose-200"
              >
                {error}
              </p>
            )}

            <div class="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                class="px-4 py-2.5 rounded-xl text-sm font-semibold text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-150 dark:hover:bg-wcsNavy-700 transition-colors cursor-pointer"
              >
                {pickPublic({ de: 'Abbrechen', en: 'Cancel', fr: 'Annuler', pl: 'Anuluj' }, publicLocale)}
              </button>
              <button
                type="submit"
                disabled={submitting || !selectionComplete}
                data-board-modal-submit
                class="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-wcsPink-600 hover:bg-wcsPink-700 dark:bg-wcsPink-500 dark:hover:bg-wcsPink-400 text-white dark:text-wcsNavy-950 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                {submitting
                  ? pickPublic({ de: 'Wird gesendet …', en: 'Sending …', fr: 'Envoi …', pl: 'Wysyłanie …' }, publicLocale)
                  : pickPublic({ de: 'Eintrag absenden', en: 'Post entry', fr: 'Publier l’annonce', pl: 'Wyślij wpis' }, publicLocale)}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
