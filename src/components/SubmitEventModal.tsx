import { useEffect, useMemo, useState } from 'preact/hooks';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  buildPreviewEventFromFormState,
  buildSubmitModePath,
  clearSubmitDeepLink,
  FORM_LIMITS,
  parseSubmitDeepLink,
  postToWebApp,
  resolveApiEndpoint,
  sanitizeMultiLine,
  sanitizeSingleLine,
  supportsSubmitPreview,
  type SubmitModalMode,
} from '../lib/forms.ts';
import type { ExtractedEventDraft } from '../lib/urlExtract.ts';
import {
  extractFirstUrl,
  formatFallbackLocationFromParsed,
  isGoogleMapsUrl,
  isShortGoogleMapsUrl,
  matchCityOptionKey,
  parseGoogleMapsUrl,
  type ResolvedGoogleMapsLocation,
} from '../lib/googleMapsLink.ts';
import { ACTIVE_BRAND } from '../lib/config.ts';
import { CITY_DISPLAY_NAMES, normalizeKey } from '../lib/geo.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic, t, type TranslationKey } from '../lib/i18n.ts';
import { localizeError } from '../lib/publicErrors.ts';
import { SearchableCityCombobox, type ComboboxOption } from './SearchableCityCombobox.tsx';
import { FlyerDropzone } from './FlyerDropzone.tsx';
import { ChangeReportPanel } from './ChangeReportPanel.tsx';
import { SubmitEventPreview, type PreviewKind } from './SubmitEventPreview.tsx';
import type { CompressedFlyerResult } from '../lib/flyerUpload.ts';

interface SubmitEventModalProps {
  open: boolean;
  onClose?: () => void;
  inline?: boolean;
}

type SubmitMode = SubmitModalMode;

const DEFAULT_SUBMIT_CITY = ACTIVE_BRAND.id === 'sugarpush' ? 'berlin' : 'hannover';
const DEFAULT_SUBMIT_CITY_LABEL = ACTIVE_BRAND.id === 'sugarpush' ? 'Berlin' : 'Hannover';

const SUBMIT_CITY_QUICK_PICKS: readonly string[] =
  ACTIVE_BRAND.id === 'sugarpush'
    ? ['berlin', 'hamburg', 'muenchen', 'wien', 'zuerich', 'paris', 'london']
    : ['hannover', 'garbsen', 'hildesheim', 'braunschweig', 'bremen', 'hamburg'];

/**
 * Erzeugt die durchsuchbare Städteliste für das Event-Melde-Modal auf Basis der
 * kuratierten CITY_DISPLAY_NAMES (dedupliziert nach Label, z. B. kein doppeltes Genf),
 * alphabetisch sortiert mit abschließendem Eintrag für „Sonstige Stadt...“.
 */
export function buildSubmitCityOptions(otherLabel: string): ComboboxOption[] {
  const seenLabels = new Set<string>();
  const cities: ComboboxOption[] = [];

  for (const [key, label] of Object.entries(CITY_DISPLAY_NAMES)) {
    const labelNorm = normalizeKey(label);
    if (seenLabels.has(labelNorm)) continue;
    seenLabels.add(labelNorm);
    cities.push({ key, label });
  }

  cities.sort((a, b) => a.label.localeCompare(b.label, 'de'));
  cities.push({ key: 'sonstige', label: otherLabel });
  return cities;
}

const WEEKDAY_PRESETS: Array<{ value: string; labelKey: TranslationKey }> = [
  { value: 'Montags', labelKey: 'submit.weekday.mon' },
  { value: 'Dienstags', labelKey: 'submit.weekday.tue' },
  { value: 'Mittwochs', labelKey: 'submit.weekday.wed' },
  { value: 'Donnerstags', labelKey: 'submit.weekday.thu' },
  { value: 'Freitags', labelKey: 'submit.weekday.fri' },
  { value: 'Samstags', labelKey: 'submit.weekday.sat' },
  { value: 'Sonntags', labelKey: 'submit.weekday.sun' },
];

const REGISTRATION_MODE_OPTIONS: Array<{ value: string; labelKey: TranslationKey }> = [
  { value: '', labelKey: 'submit.regMode.none' },
  { value: 'Ohne Partner möglich', labelKey: 'submit.regMode.soloOk' },
  { value: 'Paarweise Anmeldung', labelKey: 'submit.regMode.couple' },
  { value: 'Solo & Paar', labelKey: 'submit.regMode.both' },
];

const INPUT_CLASS =
  'w-full px-3 py-2 rounded-xl text-sm bg-wcsNavy-100/75 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700';

/**
 * Modal (bzw. Inline-Ansicht auf /melden/ & /en/submit/) „Veranstaltung oder Kurs melden“:
 * - Nur einen Link teilen (oben als Vollbreiten-Karte)
 * - Social / Party (Schnellmeldung)
 * - Regelmäßiger Kurs (Wochentag, befristet oder fortlaufend)
 * - Workshop / Festival (ein- oder mehrtägig)
 * - Ausführlich / Sonstiges (alle Felder, z. B. ohne eigene Website)
 * Bewusst KEINE WSDC-Auswahl (gemäß GEMINI.md Tabu #11).
 */
export function SubmitEventModal({ open, onClose, inline = false }: SubmitEventModalProps) {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale() === 'de' ? locale : getCurrentPublicLocale();
  const [mode, setMode] = useState<SubmitMode>('choose');
  const [title, setTitle] = useState('');
  const [club, setClub] = useState('');
  const [level, setLevel] = useState('party');
  const [schedule, setSchedule] = useState('');
  const [recurrence, setRecurrence] = useState('Dienstags');
  const [customRecurrence, setCustomRecurrence] = useState('');
  const [ongoing, setOngoing] = useState(true);
  const [date, setDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [city, setCity] = useState(DEFAULT_SUBMIT_CITY);
  const [customCity, setCustomCity] = useState('');
  const [location, setLocation] = useState('');
  const [price, setPrice] = useState('');
  const [trainers, setTrainers] = useState('');
  const [registrationMode, setRegistrationMode] = useState('');
  const [openParty, setOpenParty] = useState(false);
  const [website, setWebsite] = useState('');
  const [registration, setRegistration] = useState('');
  const [url, setUrl] = useState('');
  const [isChangeReport, setIsChangeReport] = useState(false);
  const [changeEventId, setChangeEventId] = useState('');
  const [changeEventUrl, setChangeEventUrl] = useState('');
  const [description, setDescription] = useState('');
  const [submitterEmail, setSubmitterEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'form' | 'preview'>('form');
  const [previewKind, setPreviewKind] = useState<PreviewKind>('detail');
  const [mapsUrl, setMapsUrl] = useState('');
  const [mapsCoords, setMapsCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [mapsStatus, setMapsStatus] = useState<'idle' | 'loading' | 'resolved' | 'error'>('idle');
  const [mapsResolvedAddress, setMapsResolvedAddress] = useState('');
  const [mapsMatchedCity, setMapsMatchedCity] = useState('');
  const [mapsUndoSnapshot, setMapsUndoSnapshot] = useState<{
    location: string;
    city: string;
    customCity: string;
  } | null>(null);
  const [flyer, setFlyer] = useState<CompressedFlyerResult | null>(null);
  const [extractStatus, setExtractStatus] = useState<
    'idle' | 'loading' | 'success' | 'fallback'
  >('idle');
  const [extractMessage, setExtractMessage] = useState('');
  const [extractSource, setExtractSource] = useState<'flyer' | 'url' | null>(null);
  const [reviewFromExtract, setReviewFromExtract] = useState(false);

  const cityOptions = useMemo(
    () => buildSubmitCityOptions(t('submit.evCityOther', locale)),
    [locale],
  );

  const handleClose = () => {
    clearSubmitDeepLink();
    onClose?.();
  };

  const getShareUrl = (targetMode: SubmitMode) => {
    if (typeof window === 'undefined') return '';
    const basePath = getLocalizedRoute('melden', locale);
    return `${window.location.origin}${buildSubmitModePath(basePath, targetMode, locale)}`;
  };

  const handleCopyLink = async () => {
    const shareUrl = getShareUrl(mode);
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      window.prompt(t('submit.copyLink', locale), shareUrl);
    }
  };

  useEffect(() => {
    if (!open && !inline) return;
    const initialMode =
      typeof window !== 'undefined'
        ? parseSubmitDeepLink(window.location.search, window.location.hash, window.location.pathname).mode
        : 'choose';
    setMode(initialMode);
    if (typeof window !== 'undefined') {
      const searchParams = new URLSearchParams(window.location.search);
      const prefillUrl = searchParams.get('url')?.trim() || '';
      const prefillTitle = searchParams.get('title')?.trim() || '';
      const prefillIntent = searchParams.get('intent')?.trim().toLowerCase() || '';
      const prefillEventId = searchParams.get('eventId')?.trim() || '';
      if (prefillUrl && /^https?:\/\//i.test(prefillUrl)) {
        setUrl(sanitizeSingleLine(prefillUrl, FORM_LIMITS.eventUrl));
        setChangeEventUrl(sanitizeSingleLine(prefillUrl, FORM_LIMITS.eventUrl));
      }
      if (prefillTitle) {
        setTitle(sanitizeSingleLine(prefillTitle, FORM_LIMITS.eventTitle));
      }
      if (prefillEventId) {
        setChangeEventId(prefillEventId);
      }
      if (prefillIntent === 'change' || prefillEventId) {
        setIsChangeReport(true);
        setMode('change');
      } else {
        setIsChangeReport(false);
      }
    }
    if (initialMode === 'social') {
      setLevel('party');
    } else if (initialMode === 'kurs') {
      setLevel('kurs');
    } else if (initialMode === 'workshop') {
      setLevel('workshop');
    }
    setFeedback(null);
    if (inline) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) handleClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, inline]);

  if (!open && !inline) return null;

  const isCustomCity = city === 'sonstige';
  const isCustomRecurrence = recurrence === 'custom';

  const selectMode = (nextMode: SubmitMode) => {
    setMode(nextMode);
    setActiveTab('form');
    setFeedback(null);
    if (inline && typeof window !== 'undefined') {
      const nextUrl = new URL(window.location.href);
      const basePath = getLocalizedRoute('melden', locale);
      nextUrl.pathname = buildSubmitModePath(basePath, nextMode, locale);
      nextUrl.searchParams.delete('mode');
      window.history.replaceState(null, '', `${nextUrl.pathname}${nextUrl.search}${nextUrl.hash}`);
    }
    if (nextMode === 'social') {
      setLevel('party');
    } else if (nextMode === 'kurs') {
      setLevel('kurs');
    } else if (nextMode === 'workshop') {
      if (level !== 'workshop' && level !== 'festival') setLevel('workshop');
    }
  };

  const resetFields = () => {
    setTitle('');
    setClub('');
    setSchedule('');
    setCustomRecurrence('');
    setOngoing(true);
    setDate('');
    setEndDate('');
    setCustomCity('');
    setLocation('');
    setPrice('');
    setTrainers('');
    setRegistrationMode('');
    setOpenParty(false);
    setWebsite('');
    setRegistration('');
    setUrl('');
    setDescription('');
    setSubmitterEmail('');
    setFlyer(null);
    setExtractStatus('idle');
    setExtractMessage('');
    setExtractSource(null);
    setReviewFromExtract(false);
    setActiveTab('form');
    setMapsUrl('');
    setMapsCoords(null);
    setMapsStatus('idle');
    setMapsResolvedAddress('');
    setMapsMatchedCity('');
    setMapsUndoSnapshot(null);
  };

  const applyResolvedMapsData = (
    originalUrl: string,
    address: string,
    matchedCityName: string,
    lat: number | null,
    lng: number | null,
  ) => {
    const cleanAddress = sanitizeSingleLine(address, FORM_LIMITS.eventLocation);
    if (cleanAddress) {
      setLocation(cleanAddress);
      setMapsResolvedAddress(cleanAddress);
    }
    setMapsUrl(originalUrl.slice(0, FORM_LIMITS.eventUrl));
    setMapsCoords(lat !== null && lng !== null ? { lat, lng } : null);

    let appliedCityLabel = '';
    if (matchedCityName) {
      const matchedKey = matchCityOptionKey(matchedCityName, cityOptions);
      if (matchedKey) {
        setCity(matchedKey);
        setCustomCity('');
        appliedCityLabel = cityOptions.find((c) => c.key === matchedKey)?.label || matchedCityName;
      }
    }
    setMapsMatchedCity(appliedCityLabel);
    setMapsStatus(cleanAddress ? 'resolved' : 'error');
  };

  const resolveMapsLinkInput = async (rawValue: string) => {
    if (!isGoogleMapsUrl(rawValue)) return;
    const extractedUrl = extractFirstUrl(rawValue);
    if (!extractedUrl) return;

    setMapsUndoSnapshot({ location, city, customCity });
    setMapsUrl(extractedUrl.slice(0, FORM_LIMITS.eventUrl));
    setMapsMatchedCity('');
    setMapsResolvedAddress('');
    setMapsStatus('loading');

    const localParsed = isShortGoogleMapsUrl(extractedUrl) ? null : parseGoogleMapsUrl(extractedUrl);
    const localFallback = localParsed ? formatFallbackLocationFromParsed(localParsed) : '';

    try {
      const res = await fetch(resolveApiEndpoint('/api/resolve-maps-link'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: extractedUrl }),
      });
      if (res.ok) {
        const data = (await res.json()) as Partial<ResolvedGoogleMapsLocation>;
        if (data.ok && (data.address || (data.lat != null && data.lng != null))) {
          applyResolvedMapsData(
            data.originalUrl || extractedUrl,
            data.address || localFallback,
            data.city || '',
            typeof data.lat === 'number' ? data.lat : localParsed?.lat ?? null,
            typeof data.lng === 'number' ? data.lng : localParsed?.lng ?? null,
          );
          return;
        }
      }
    } catch {
      // Netzwerk-/CORS-Fallback auf lokales URL-Parsing
    }

    if (localParsed && (localFallback || (localParsed.lat !== null && localParsed.lng !== null))) {
      applyResolvedMapsData(
        extractedUrl,
        localFallback,
        '',
        localParsed.lat,
        localParsed.lng,
      );
      return;
    }

    setLocation(sanitizeSingleLine(extractedUrl, FORM_LIMITS.eventLocation));
    setMapsStatus('error');
  };

  const applyExtractedDraft = (draft: ExtractedEventDraft, kind: 'flyer' | 'url') => {
    const cleanTitle = sanitizeSingleLine(draft.titel || '', FORM_LIMITS.eventTitle);
    const cleanClub = sanitizeSingleLine(draft.veranstalter || '', FORM_LIMITS.eventClub);
    const cleanSchedule = sanitizeSingleLine(draft.uhrzeit || '', FORM_LIMITS.eventSchedule);
    const cleanLocation = sanitizeSingleLine(draft.ort || '', FORM_LIMITS.eventLocation);
    const cleanPrice = sanitizeSingleLine(draft.preis || '', FORM_LIMITS.eventPrice);
    const cleanTrainers = sanitizeSingleLine(draft.trainer || '', FORM_LIMITS.eventTrainers);
    const cleanWebsite = sanitizeSingleLine(draft.website || '', FORM_LIMITS.eventUrl);
    const cleanReg = sanitizeSingleLine(draft.anmeldung || '', FORM_LIMITS.eventUrl);
    const cleanDesc = sanitizeMultiLine(draft.beschreibung || '', FORM_LIMITS.eventDescription);
    const cleanRec = sanitizeSingleLine(draft.wiederholung || '', 80);

    if (cleanTitle) setTitle(cleanTitle);
    if (cleanClub) setClub(cleanClub);
    if (draft.datum && /^\d{4}-\d{2}-\d{2}$/.test(draft.datum)) setDate(draft.datum);
    if (draft.endDatum && /^\d{4}-\d{2}-\d{2}$/.test(draft.endDatum)) {
      setEndDate(draft.endDatum);
      setOngoing(false);
    } else if (cleanRec) {
      setOngoing(true);
    }
    if (cleanSchedule) setSchedule(cleanSchedule);
    if (cleanLocation) setLocation(cleanLocation);
    if (cleanPrice) setPrice(cleanPrice);
    if (cleanTrainers) setTrainers(cleanTrainers);
    if (cleanWebsite) setWebsite(cleanWebsite);
    if (cleanReg) setRegistration(cleanReg);
    if (draft.anmeldungModus) setRegistrationMode(draft.anmeldungModus);
    if (draft.inklParty === 'offen') setOpenParty(true);
    if (cleanDesc) setDescription(cleanDesc);
    if (draft.quelle && !url.trim()) setUrl(sanitizeSingleLine(draft.quelle, FORM_LIMITS.eventUrl));

    const cityCandidate = (draft.regionLabel || draft.region || draft.ort || '').trim();
    if (cityCandidate) {
      const matchedKey = matchCityOptionKey(cityCandidate, cityOptions);
      if (matchedKey) {
        setCity(matchedKey);
        setCustomCity('');
      } else if (draft.regionLabel) {
        setCity('sonstige');
        setCustomCity(sanitizeSingleLine(draft.regionLabel, FORM_LIMITS.eventCity));
      }
    }

    let targetMode: SubmitMode = 'detailed';
    if (cleanRec) {
      targetMode = 'kurs';
      const preset = WEEKDAY_PRESETS.find(
        (w) => w.value.toLowerCase() === cleanRec.toLowerCase(),
      );
      if (preset) {
        setRecurrence(preset.value);
        setCustomRecurrence('');
      } else {
        setRecurrence('custom');
        setCustomRecurrence(cleanRec);
      }
      setLevel('kurs');
    } else if (draft.kategorie === 'party') {
      targetMode = 'social';
      setLevel('party');
    } else if (draft.kategorie === 'workshop' || draft.kategorie === 'festival') {
      targetMode = 'workshop';
      setLevel(draft.kategorie);
    } else {
      targetMode = 'detailed';
      setLevel(draft.kategorie || 'sonstiges');
    }

    setMode(targetMode);
    setActiveTab('form');
    setReviewFromExtract(true);
    setExtractSource(kind);
    setExtractStatus('success');
    setExtractMessage(
      kind === 'flyer'
        ? pickPublic(
            {
              de: 'Daten aus dem Flyer übernommen – bitte kurz prüfen und ggf. korrigieren.',
              en: 'Extracted from flyer – please review and adjust anything before submitting.',
              fr: 'Données extraites du flyer — veuillez vérifier et corriger si besoin avant d’envoyer.',
              pl: 'Dane pobrane z ulotki — sprawdź je i popraw w razie potrzeby przed wysłaniem.',
            },
            pubLocale,
          )
        : pickPublic(
            {
              de: 'Daten aus dem Link übernommen – bitte kurz prüfen und ggf. korrigieren.',
              en: 'Extracted from link – please review and adjust anything before submitting.',
              fr: 'Données extraites du lien — veuillez vérifier et corriger si besoin avant d’envoyer.',
              pl: 'Dane pobrane z linku — sprawdź je i popraw w razie potrzeby przed wysłaniem.',
            },
            pubLocale,
          ),
    );
  };

  const runPublicFlyerExtract = async (nextFlyer: CompressedFlyerResult) => {
    setExtractStatus('loading');
    setExtractSource('flyer');
    setExtractMessage(
      pickPublic(
        {
          de: 'Event-Daten werden aus dem Flyer ausgelesen…',
          en: 'Reading event details from flyer…',
          fr: 'Extraction des détails de l’événement depuis le flyer…',
          pl: 'Odczytywanie szczegółów wydarzenia z ulotki…',
        },
        pubLocale,
      ),
    );
    try {
      const res = await fetch(resolveApiEndpoint('/api/extract-flyer'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl: nextFlyer.dataUrl,
          note: sanitizeMultiLine(description, FORM_LIMITS.eventDescription),
          sourceUrl: sanitizeSingleLine(url, FORM_LIMITS.eventUrl),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        extracted?: ExtractedEventDraft;
        error?: string;
        reason?: string;
      } | null;

      if (res.ok && data?.ok && data.extracted) {
        applyExtractedDraft(data.extracted, 'flyer');
        return;
      }

      setExtractStatus('fallback');
      setExtractMessage(
        (data?.error ? localizeError(data.error, locale) : '') ||
          pickPublic(
            {
              de: `Daten konnten nicht automatisch ausgelesen werden (HTTP ${res.status}) – du kannst den Flyer einfach direkt einsenden.`,
              en: `Could not read details automatically (HTTP ${res.status}) – you can still submit the flyer directly.`,
              fr: `Lecture automatique impossible (HTTP ${res.status}) — vous pouvez tout de même envoyer le flyer directement.`,
              pl: `Nie udało się automatycznie odczytać danych (HTTP ${res.status}) — możesz mimo to wysłać ulotkę bezpośrednio.`,
            },
            pubLocale,
          ),
      );
    } catch {
      setExtractStatus('fallback');
      setExtractMessage(
        pickPublic(
          {
            de: 'Automatisches Auslesen ist gerade nicht erreichbar – du kannst den Flyer einfach direkt einsenden.',
            en: 'Auto-reading is temporarily unavailable – you can still submit the flyer directly.',
            fr: 'La lecture automatique est temporairement indisponible — vous pouvez tout de même envoyer le flyer directement.',
            pl: 'Automatyczny odczyt jest chwilowo niedostępny — możesz wysłać ulotkę bezpośrednio.',
          },
          pubLocale,
        ),
      );
    }
  };

  const runPublicUrlExtract = async () => {
    const cleanUrl = sanitizeSingleLine(url, FORM_LIMITS.eventUrl);
    if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) return;
    setExtractStatus('loading');
    setExtractSource('url');
    setExtractMessage(
      pickPublic(
        {
          de: 'Event-Daten werden aus dem Link ausgelesen…',
          en: 'Reading event details from link…',
          fr: 'Extraction des détails de l’événement depuis le lien…',
          pl: 'Odczytywanie szczegółów wydarzenia z linku…',
        },
        pubLocale,
      ),
    );
    try {
      const res = await fetch(resolveApiEndpoint('/api/extract-url'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: cleanUrl }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        extracted?: ExtractedEventDraft;
        error?: string;
      } | null;

      if (res.ok && data?.ok && data.extracted) {
        const hasAny = Boolean(
          data.extracted.titel ||
            data.extracted.datum ||
            data.extracted.ort ||
            data.extracted.beschreibung,
        );
        if (hasAny) {
          applyExtractedDraft(data.extracted, 'url');
          return;
        }
      }

      setExtractStatus('fallback');
      setExtractMessage(
        (data?.error ? localizeError(data.error, locale) : '') ||
          pickPublic(
            {
              de: 'Aus diesem Link konnten keine Details ausgelesen werden – du kannst ihn direkt als Tipp einsenden.',
              en: 'Could not read details from this link – you can submit it directly as a tip.',
              fr: 'Impossible de lire les détails depuis ce lien — vous pouvez l’envoyer directement comme suggestion.',
              pl: 'Nie udało się odczytać szczegółów z tego linku — możesz go wysłać bezpośrednio jako podpowiedź.',
            },
            pubLocale,
          ),
      );
    } catch {
      setExtractStatus('fallback');
      setExtractMessage(
        pickPublic(
          {
            de: 'Automatisches Auslesen ist gerade nicht erreichbar – du kannst den Link direkt als Tipp einsenden.',
            en: 'Auto-reading is temporarily unavailable – you can submit the link directly as a tip.',
            fr: 'La lecture automatique est temporairement indisponible — vous pouvez envoyer le lien directement comme suggestion.',
            pl: 'Automatyczny odczyt jest chwilowo niedostępny — możesz wysłać link bezpośrednio jako podpowiedź.',
          },
          pubLocale,
        ),
      );
    }
  };

  const handleUndoMapsLink = () => {
    if (mapsUndoSnapshot) {
      setLocation(mapsUndoSnapshot.location);
      setCity(mapsUndoSnapshot.city);
      setCustomCity(mapsUndoSnapshot.customCity);
    }
    setMapsUrl('');
    setMapsCoords(null);
    setMapsStatus('idle');
    setMapsResolvedAddress('');
    setMapsMatchedCity('');
    setMapsUndoSnapshot(null);
  };

  const handleSubmit = async (e: Event) => {
    e.preventDefault();
    if (mode === 'choose' || extractStatus === 'loading') return;

    const cleanTitle = sanitizeSingleLine(title, FORM_LIMITS.eventTitle);
    const cleanClub = sanitizeSingleLine(club, FORM_LIMITS.eventClub);
    const cleanSchedule = sanitizeSingleLine(schedule, FORM_LIMITS.eventSchedule);
    const cleanCustomCity = sanitizeSingleLine(customCity, FORM_LIMITS.eventCity);
    const cleanLocation = sanitizeSingleLine(location, FORM_LIMITS.eventLocation);
    const cleanUrl = sanitizeSingleLine(url, FORM_LIMITS.eventUrl);
    const cleanEmail = sanitizeSingleLine(submitterEmail, FORM_LIMITS.eventEmail);
    const cleanRecurrence =
      mode === 'kurs'
        ? sanitizeSingleLine(isCustomRecurrence ? customRecurrence : recurrence, 80)
        : '';

    const effectiveCityKey = isCustomCity
      ? (normalizeKey(cleanCustomCity) || 'sonstige').slice(0, FORM_LIMITS.eventCity)
      : city;
    const presetLabel =
      cityOptions.find((c) => c.key === city)?.label || CITY_DISPLAY_NAMES[city] || DEFAULT_SUBMIT_CITY_LABEL;
    const regionLabel = isCustomCity ? cleanCustomCity : presetLabel;

    if (mode !== 'link' && isCustomCity && !cleanCustomCity) return;

    if (mode === 'social') {
      if (!date || !cleanSchedule || !cleanLocation) return;
    } else if (mode === 'kurs') {
      if (!cleanTitle || !cleanClub || !cleanRecurrence || !cleanSchedule || !cleanLocation) return;
    } else if (mode === 'workshop') {
      if (!cleanTitle || !cleanClub || !date || !cleanSchedule || !cleanLocation) return;
    } else if (mode === 'detailed') {
      if (!cleanTitle || !cleanClub || !cleanSchedule) return;
    } else if (mode === 'link') {
      if (!cleanUrl && !flyer) {
        setFeedback({
          ok: false,
          text: pickPublic(
            {
              de: 'Bitte gib einen Event-Link ein oder lade einen Flyer hoch.',
              en: 'Please enter an event URL or upload a flyer image.',
              fr: 'Veuillez saisir un lien d’événement ou importer un flyer.',
              pl: 'Podaj link do wydarzenia lub wgraj ulotkę.',
            },
            pubLocale,
          ),
        });
        return;
      }
    }

    const resolvedCategory =
      mode === 'social' ? 'party' : mode === 'kurs' ? 'kurs' : mode === 'link' ? 'sonstiges' : level;

    const payload: Record<string, unknown> = {
      mode,
      sourceBrand: ACTIVE_BRAND.id,
      locale: getCurrentPublicLocale(),
      ...(cleanEmail ? { submitterEmail: cleanEmail } : {}),
      title: cleanTitle,
      club: cleanClub,
      level: resolvedCategory,
      kategorie: resolvedCategory,
      date: mode === 'link' ? '' : date,
      endDate:
        mode !== 'link' &&
        !(mode === 'kurs' && ongoing) &&
        mode !== 'social' &&
        date &&
        endDate &&
        endDate > date
          ? endDate
          : '',
      schedule: mode === 'link' ? '' : cleanSchedule,
      ...(cleanRecurrence ? { recurrence: cleanRecurrence } : {}),
      city: mode === 'link' ? '' : effectiveCityKey,
      regionLabel: mode === 'link' ? '' : regionLabel,
      location: mode === 'link' ? '' : cleanLocation,
      ...(mode !== 'link' && mapsUrl ? { mapsUrl } : {}),
      ...(mode !== 'link' && mapsCoords ? { lat: mapsCoords.lat, lng: mapsCoords.lng } : {}),
      price: mode === 'social' || mode === 'link' ? '' : sanitizeSingleLine(price, FORM_LIMITS.eventPrice),
      trainers:
        mode === 'social' || mode === 'link' ? '' : sanitizeSingleLine(trainers, FORM_LIMITS.eventTrainers),
      ...(registrationMode && (mode === 'workshop' || mode === 'detailed')
        ? { anmeldungModus: registrationMode }
        : {}),
      ...(openParty && mode === 'workshop' ? { inklParty: 'offen' } : {}),
      website:
        mode === 'social' || mode === 'link' ? '' : sanitizeSingleLine(website, FORM_LIMITS.eventUrl),
      registration:
        mode === 'social' || mode === 'link'
          ? ''
          : sanitizeSingleLine(registration, FORM_LIMITS.eventUrl),
      url: mode === 'workshop' || mode === 'kurs' || mode === 'social' ? '' : cleanUrl,
      description: sanitizeMultiLine(description, FORM_LIMITS.eventDescription),
      ...(flyer ? { flyerDataUrl: flyer.dataUrl } : {}),
    };

    setSubmitting(true);
    setFeedback(null);
    try {
      const response = await postToWebApp(payload);
      trackUmamiEvent('Veranstaltung melden', { mode });
      setFeedback({
        ok: true,
        text: t(response.needsEmailConfirmation ? 'submit.successHero' : 'submit.success', locale),
      });
      resetFields();
    } catch (err: unknown) {
      setFeedback({
        ok: false,
        text:
          err instanceof Error
            ? t('submit.errorWithMsg', locale, { msg: err.message })
            : t('submit.errorFallback', locale),
      });
    } finally {
      setSubmitting(false);
    }
  };

  const renderDescriptionField = (labelKey: TranslationKey, placeholder?: string, rows = 3) => (
    <div>
      <div class="flex items-baseline justify-between gap-2 mb-1">
        <label for="ev-description" class="block text-xs font-semibold">
          {t(labelKey, locale)}
        </label>
        <span
          class={`text-[11px] tabular-nums ${
            description.length >= FORM_LIMITS.eventDescription
              ? 'text-wcsPink-600 dark:text-wcsPink-400 font-semibold'
              : description.length >= FORM_LIMITS.eventDescription - 50
                ? 'text-amber-600 dark:text-amber-400 font-semibold'
                : 'text-wcsNavy-500 dark:text-slate-400'
          }`}
        >
          {description.length} / {FORM_LIMITS.eventDescription}
        </span>
      </div>
      <textarea
        id="ev-description"
        rows={rows}
        maxLength={FORM_LIMITS.eventDescription}
        placeholder={placeholder}
        value={description}
        onInput={(e) => setDescription((e.target as HTMLTextAreaElement).value)}
        class={INPUT_CLASS}
      />
    </div>
  );

  const renderCityAndLocation = (locationRequired: boolean) => (
    <>
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div class="flex items-baseline justify-between gap-2 mb-1">
            <label for="ev-city" class="block text-xs font-semibold">
              {t('submit.evCity', locale)}
            </label>
            <button
              type="button"
              onClick={() => setCity(isCustomCity ? DEFAULT_SUBMIT_CITY : 'sonstige')}
              class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
            >
              {t(isCustomCity ? 'submit.evCityBackToList' : 'submit.evCityAddNew', locale)}
            </button>
          </div>
          <SearchableCityCombobox
            id="ev-city"
            ariaLabel={t('submit.evCity', locale)}
            value={city}
            options={cityOptions}
            quickPickKeys={SUBMIT_CITY_QUICK_PICKS}
            fullWidth
            onChange={(nextKey) => setCity(nextKey)}
          />
        </div>
        <div>
          <label for="ev-location" class="block text-xs font-semibold mb-1">
            {t(locationRequired ? 'submit.evLocationRequired' : 'submit.evLocation', locale)}
          </label>
          <input
            type="text"
            id="ev-location"
            required={locationRequired}
            maxLength={FORM_LIMITS.eventLocation}
            placeholder={t('submit.evLocationPlaceholder', locale)}
            value={location}
            onInput={(e) => {
              const nextValue = (e.target as HTMLInputElement).value;
              setLocation(nextValue);
              if (mapsStatus !== 'idle' && !nextValue.trim()) {
                setMapsUrl('');
                setMapsCoords(null);
                setMapsStatus('idle');
                setMapsResolvedAddress('');
                setMapsMatchedCity('');
                setMapsUndoSnapshot(null);
              }
            }}
            onPaste={(e) => {
              const pastedText = e.clipboardData?.getData('text') || '';
              if (isGoogleMapsUrl(pastedText)) {
                e.preventDefault();
                void resolveMapsLinkInput(pastedText);
              }
            }}
            onBlur={(e) => {
              const currentValue = (e.target as HTMLInputElement).value;
              if (mapsStatus !== 'loading' && isGoogleMapsUrl(currentValue)) {
                void resolveMapsLinkInput(currentValue);
              }
            }}
            class={INPUT_CLASS}
          />
        </div>
      </div>

      {mapsStatus !== 'idle' && (
        <div
          role="status"
          aria-live="polite"
          data-maps-resolve-status={mapsStatus}
          class={`flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] leading-snug border ${
            mapsStatus === 'resolved'
              ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-400/35'
              : mapsStatus === 'error'
                ? 'bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-400/35'
                : 'bg-sky-500/10 text-sky-800 dark:text-sky-200 border-sky-400/35'
          }`}
        >
          <div class="space-y-0.5">
            {mapsStatus === 'loading' && <span>{t('submit.evMapsResolving', locale)}</span>}
            {mapsStatus === 'resolved' && (
              <>
                <p class="font-semibold">
                  {t('submit.evMapsResolved', locale, { address: mapsResolvedAddress })}
                </p>
                <p class="opacity-85">
                  {t('submit.evMapsOriginalSaved', locale)}
                  {mapsMatchedCity
                    ? ` ${t('submit.evMapsCityAutoSelected', locale, { city: mapsMatchedCity })}`
                    : ''}
                </p>
              </>
            )}
            {mapsStatus === 'error' && <span>{t('submit.evMapsError', locale)}</span>}
          </div>
          {mapsStatus !== 'loading' && (
            <button
              type="button"
              onClick={handleUndoMapsLink}
              class="shrink-0 font-semibold underline hover:opacity-80 cursor-pointer"
            >
              {t('submit.evMapsUndo', locale)}
            </button>
          )}
        </div>
      )}

      {isCustomCity && (
        <div>
          <label for="ev-custom-city" class="block text-xs font-semibold mb-1">
            {t('submit.evCustomCity', locale)}
          </label>
          <input
            type="text"
            id="ev-custom-city"
            required
            maxLength={FORM_LIMITS.eventCity}
            placeholder={t('submit.evCustomCityPlaceholder', locale)}
            value={customCity}
            onInput={(e) => setCustomCity((e.target as HTMLInputElement).value)}
            class={INPUT_CLASS}
          />
        </div>
      )}
    </>
  );

  const renderFeedbackAndSubmit = () => (
    <>
      <div>
        <label for="ev-submitter-email" class="block text-xs font-semibold mb-1">
          {t('submit.evEmail', locale)}
        </label>
        <input
          type="email"
          id="ev-submitter-email"
          autoComplete="email"
          maxLength={FORM_LIMITS.eventEmail}
          placeholder={t('submit.evEmailPlaceholder', locale)}
          value={submitterEmail}
          onInput={(e) => setSubmitterEmail((e.target as HTMLInputElement).value)}
          class={INPUT_CLASS}
        />
        <p class="mt-1 text-[11px] text-wcsNavy-500 dark:text-slate-400">
          {t('submit.evEmailHint', locale)}
        </p>
      </div>

      {feedback && (
        <div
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
        disabled={submitting || extractStatus === 'loading'}
        class="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-wcsPink-500 hover:bg-wcsPink-600 text-white disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
      >
        {submitting
          ? t('submit.submittingBtn', locale)
          : extractStatus === 'loading'
            ? pickPublic(
                extractSource === 'flyer'
                  ? {
                      de: 'Flyer wird noch ausgelesen…',
                      en: 'Still reading flyer…',
                      fr: 'Lecture du flyer en cours…',
                      pl: 'Odczytywanie ulotki…',
                    }
                  : {
                      de: 'Link wird noch ausgelesen…',
                      en: 'Still reading link…',
                      fr: 'Lecture du lien en cours…',
                      pl: 'Odczytywanie linku…',
                    },
                pubLocale,
              )
            : t('submit.submitBtn', locale)}
      </button>
    </>
  );

  const chooserCards: Array<{
    mode: Exclude<SubmitMode, 'choose' | 'link'>;
    titleKey: TranslationKey;
    badgeKey: TranslationKey;
    descKey: TranslationKey;
    accent: string;
  }> = [
    {
      mode: 'social',
      titleKey: 'submit.mode.social.title',
      badgeKey: 'submit.mode.social.badge',
      descKey: 'submit.mode.social.desc',
      accent: 'hover:border-wcsPink-400 dark:hover:border-wcsPink-500/70',
    },
    {
      mode: 'kurs',
      titleKey: 'submit.mode.kurs.title',
      badgeKey: 'submit.mode.kurs.badge',
      descKey: 'submit.mode.kurs.desc',
      accent: 'hover:border-emerald-400 dark:hover:border-emerald-500/70',
    },
    {
      mode: 'workshop',
      titleKey: 'submit.mode.workshop.title',
      badgeKey: 'submit.mode.workshop.badge',
      descKey: 'submit.mode.workshop.desc',
      accent: 'hover:border-amber-400 dark:hover:border-amber-500/70',
    },
    {
      mode: 'detailed',
      titleKey: 'submit.mode.detailed.title',
      badgeKey: 'submit.mode.detailed.badge',
      descKey: 'submit.mode.detailed.desc',
      accent: 'hover:border-sky-400 dark:hover:border-sky-500/70',
    },
  ];

  const activeModeTitleKey: TranslationKey | null =
    mode === 'social'
      ? 'submit.mode.social.title'
      : mode === 'kurs'
        ? 'submit.mode.kurs.title'
        : mode === 'workshop'
          ? 'submit.mode.workshop.title'
          : mode === 'detailed'
            ? 'submit.mode.detailed.title'
            : mode === 'link'
              ? 'submit.mode.link.title'
              : null;

  const canPreview = supportsSubmitPreview(mode);
  const presetCityLabel =
    cityOptions.find((c) => c.key === city)?.label || CITY_DISPLAY_NAMES[city] || DEFAULT_SUBMIT_CITY_LABEL;
  const previewEvent = useMemo(() => {
    if (!canPreview) return null;
    return buildPreviewEventFromFormState({
      mode,
      title,
      club,
      level,
      schedule,
      recurrence,
      customRecurrence,
      ongoing,
      date,
      endDate,
      city,
      customCity,
      regionLabel: presetCityLabel,
      location,
      price,
      trainers,
      registrationMode,
      openParty,
      website,
      registration,
      url,
      description,
      placeholders: {
        title: t('submit.preview.placeholderTitle', locale),
        organizer: t('submit.preview.placeholderOrganizer', locale),
        location: t('submit.preview.placeholderLocation', locale),
        schedule: t('submit.preview.placeholderSchedule', locale),
      },
    });
  }, [
    canPreview,
    mode,
    title,
    club,
    level,
    schedule,
    recurrence,
    customRecurrence,
    ongoing,
    date,
    endDate,
    city,
    customCity,
    presetCityLabel,
    location,
    price,
    trainers,
    registrationMode,
    openParty,
    website,
    registration,
    url,
    description,
    locale,
  ]);

  const isPreviewOpen = canPreview && activeTab === 'preview' && Boolean(previewEvent);

  return (
    <div
      id={inline ? 'submit-event-inline' : 'submit-event-modal'}
      role={inline ? undefined : 'dialog'}
      aria-modal={inline ? undefined : 'true'}
      aria-labelledby="submit-modal-title"
      onClick={
        inline
          ? undefined
          : (e) => {
              if (e.target === e.currentTarget) handleClose();
            }
      }
      class={
        inline
          ? 'w-full'
          : 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm'
      }
    >
      <div
        class={
          inline
            ? 'w-full rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-lg p-6 sm:p-8 space-y-5'
            : `w-full ${isPreviewOpen ? 'max-w-3xl' : 'max-w-xl'} max-h-[90vh] overflow-y-auto rounded-3xl bg-wcsNavy-50 dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-6 space-y-4 transition-[max-width]`
        }
      >
        <div class="flex items-start justify-between gap-2">
          <div class="space-y-1">
            {mode !== 'choose' && (
              <button
                type="button"
                onClick={() => selectMode('choose')}
                class="text-xs font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline cursor-pointer"
              >
                {t('submit.backToChooser', locale)}
              </button>
            )}
            <h3 id="submit-modal-title" class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
              {mode === 'change'
                ? pickPublic(
                    {
                      de: 'Vorhandene Veranstaltung ändern',
                      en: 'Update existing event',
                      fr: 'Modifier un événement existant',
                      pl: 'Zaktualizuj istniejące wydarzenie',
                    },
                    pubLocale,
                  )
                : activeModeTitleKey
                  ? t(activeModeTitleKey, locale)
                  : t('submit.title', locale)}
            </h3>
            <p class="text-xs text-wcsNavy-500 dark:text-slate-400">
              {mode === 'choose'
                ? t('submit.chooseSubtitle', locale)
                : mode === 'change'
                  ? pickPublic(
                      {
                        de: 'Suche die Veranstaltung und schlage Änderungen vor. Wir prüfen jede Meldung vor der Übernahme.',
                        en: 'Search for an event and propose corrections. We review every change before publishing.',
                        fr: 'Recherchez un événement et proposez des corrections. Nous vérifions chaque modification avant publication.',
                        pl: 'Wyszukaj wydarzenie i zaproponuj poprawki. Sprawdzamy każdą zmianę przed publikacją.',
                      },
                      pubLocale,
                    )
                  : t('submit.subtitle', locale)}
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyLink}
              class={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                linkCopied
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                  : 'bg-wcsNavy-100/80 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400'
              }`}
            >
              {t(linkCopied ? 'submit.linkCopied' : 'submit.copyLink', locale)}
            </button>
            {!inline && (
              <button
                type="button"
                onClick={handleClose}
                aria-label={t('common.close', locale)}
                class="p-2 rounded-xl bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-500 hover:text-wcsNavy-900 dark:hover:text-white cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {canPreview && (
          <div
            role="tablist"
            aria-label={t('submit.tab.preview', locale)}
            class="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'form'}
              data-submit-tab="form"
              onClick={() => setActiveTab('form')}
              class={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'form'
                  ? 'bg-white dark:bg-wcsNavy-800 text-wcsNavy-900 dark:text-white shadow-sm'
                  : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
              }`}
            >
              {t('submit.tab.form', locale)}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'preview'}
              data-submit-tab="preview"
              onClick={() => setActiveTab('preview')}
              class={`py-2 px-3 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                activeTab === 'preview'
                  ? 'bg-white dark:bg-wcsNavy-800 text-wcsPink-600 dark:text-wcsPink-400 shadow-sm'
                  : 'text-wcsNavy-600 dark:text-slate-400 hover:text-wcsNavy-900 dark:hover:text-white'
              }`}
            >
              {t('submit.tab.preview', locale)}
            </button>
          </div>
        )}

        {isPreviewOpen && previewEvent && (
          <SubmitEventPreview
            event={previewEvent}
            locale={locale}
            previewKind={previewKind}
            onChangeKind={setPreviewKind}
          />
        )}

        {reviewFromExtract && mode !== 'choose' && mode !== 'link' && (
          <div
            role="status"
            aria-live="polite"
            class="flex items-start gap-3 p-3 rounded-2xl border border-emerald-500/40 bg-emerald-50/70 dark:bg-emerald-950/30 text-xs"
          >
            {flyer && (
              <img
                src={flyer.dataUrl}
                alt={pickPublic(
                  { de: 'Flyer-Vorschau', en: 'Flyer preview', fr: 'Aperçu du flyer', pl: 'Podgląd ulotki' },
                  pubLocale,
                )}
                class="h-16 w-12 object-cover rounded-lg border border-wcsNavy-200 dark:border-slate-700 bg-white shrink-0"
              />
            )}
            <div class="flex-1 min-w-0 space-y-1">
              <p class="font-bold text-emerald-900 dark:text-emerald-200">
                {extractMessage ||
                  pickPublic(
                    {
                      de: 'Automatisch übernommen – bitte kurz prüfen und ggf. korrigieren.',
                      en: 'Extracted automatically – please review before submitting.',
                      fr: 'Extrait automatiquement — veuillez vérifier avant d’envoyer.',
                      pl: 'Pobrano automatycznie — sprawdź przed wysłaniem.',
                    },
                    pubLocale,
                  )}
              </p>
              <p class="text-[11px] text-emerald-800/85 dark:text-emerald-300/85">
                {flyer
                  ? pickPublic(
                      {
                        de: 'Der Flyer bleibt zur Gegenprüfung angehängt und wird danach automatisch gelöscht.',
                        en: 'The flyer stays attached for admin review and is deleted afterwards.',
                        fr: 'Le flyer reste joint pour vérification et est supprimé ensuite.',
                        pl: 'Ulotka pozostaje załączona do weryfikacji, a potem jest usuwana.',
                      },
                      pubLocale,
                    )
                  : pickPublic(
                      {
                        de: 'Du kannst oben auch auf „Vorschau“ wechseln, um das Ergebnis anzusehen.',
                        en: 'You can also switch to the Preview tab to verify everything.',
                        fr: 'Vous pouvez aussi passer à l’onglet Aperçu pour tout vérifier.',
                        pl: 'Możesz też przełączyć się na zakładkę Podgląd, aby wszystko sprawdzić.',
                      },
                      pubLocale,
                    )}
              </p>
              <div class="flex flex-wrap gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setReviewFromExtract(false);
                    selectMode('link');
                  }}
                  class="text-[11px] font-semibold text-emerald-900 dark:text-emerald-200 underline hover:opacity-80 cursor-pointer"
                >
                  {pickPublic(
                    {
                      de: 'Zurück zu Link/Flyer',
                      en: 'Back to link/flyer',
                      fr: 'Retour au lien/flyer',
                      pl: 'Wróć do linku/ulotki',
                    },
                    pubLocale,
                  )}
                </button>
                {flyer && (
                  <button
                    type="button"
                    onClick={() => setFlyer(null)}
                    class="text-[11px] font-semibold text-rose-700 dark:text-rose-300 underline hover:opacity-80 cursor-pointer"
                  >
                    {pickPublic(
                      {
                        de: 'Flyer entfernen',
                        en: 'Remove flyer',
                        fr: 'Retirer le flyer',
                        pl: 'Usuń ulotkę',
                      },
                      pubLocale,
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {(mode === 'choose' || mode === 'change') && (
          <div
            role="tablist"
            aria-label={pickPublic(
              { de: 'Aktion wählen', en: 'Choose action', fr: 'Choisir une action', pl: 'Wybierz akcję' },
              pubLocale,
            )}
            class="grid grid-cols-2 p-1 mb-3 rounded-2xl bg-wcsNavy-100/80 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'choose'}
              data-submit-tab="new"
              onClick={() => selectMode('choose')}
              class={`py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                mode === 'choose'
                  ? 'bg-wcsPink-600 text-white shadow-sm'
                  : 'text-wcsNavy-600 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white'
              }`}
            >
              {pickPublic(
                { de: '＋ Neu melden', en: '＋ Submit new', fr: '＋ Ajouter', pl: '＋ Dodaj nowe' },
                pubLocale,
              )}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'change'}
              data-submit-mode="change"
              data-submit-tab="change"
              onClick={() => {
                setChangeEventId('');
                setChangeEventUrl('');
                selectMode('change');
              }}
              class={`py-2 px-3 rounded-xl text-xs sm:text-sm font-extrabold transition-colors cursor-pointer ${
                mode === 'change'
                  ? 'bg-wcsPink-600 text-white shadow-sm'
                  : 'text-wcsNavy-600 dark:text-slate-300 hover:text-wcsNavy-900 dark:hover:text-white'
              }`}
            >
              {pickPublic(
                { de: '✏️ Ändern', en: '✏️ Report change', fr: '✏️ Modifier', pl: '✏️ Zmień' },
                pubLocale,
              )}
            </button>
          </div>
        )}

        {mode === 'choose' && (
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-submit-mode="link"
              onClick={() => selectMode('link')}
              class="sm:col-span-2 text-left p-4 rounded-2xl border border-wcsNavy-200 dark:border-slate-700 bg-white/70 dark:bg-wcsNavy-900/70 hover:border-indigo-400 dark:hover:border-indigo-500/70 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
            >
              <div class="flex flex-col gap-1">
                <span class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                  {t('submit.mode.link.title', locale)}
                </span>
                <span class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                  {t('submit.mode.link.badge', locale)}
                </span>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-snug">
                  {t('submit.mode.link.desc', locale)}
                </p>
              </div>
              <span aria-hidden="true" class="hidden sm:inline-block text-lg font-bold text-wcsPink-600 dark:text-wcsPink-400 pl-2">
                →
              </span>
            </button>
            {chooserCards.map((card) => (
              <button
                key={card.mode}
                type="button"
                data-submit-mode={card.mode}
                onClick={() => selectMode(card.mode)}
                class={`text-left p-4 rounded-2xl border border-wcsNavy-200 dark:border-slate-700 bg-white/70 dark:bg-wcsNavy-900/70 transition-colors cursor-pointer flex flex-col gap-1.5 ${card.accent}`}
              >
                <div class="flex items-center justify-between gap-2">
                  <span class="text-base font-extrabold text-wcsNavy-900 dark:text-white">
                    {t(card.titleKey, locale)}
                  </span>
                </div>
                <span class="text-[11px] font-semibold text-wcsPink-600 dark:text-wcsPink-400">
                  {t(card.badgeKey, locale)}
                </span>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 leading-snug">
                  {t(card.descKey, locale)}
                </p>
              </button>
            ))}
          </div>
        )}

        {mode === 'change' && (
          <ChangeReportPanel
            locale={locale}
            initialEventId={changeEventId}
            initialUrl={changeEventUrl}
          />
        )}

        <div class={isPreviewOpen ? 'hidden' : ''}>
        {mode === 'social' && (
          <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-date" class="block text-xs font-semibold mb-1">
                  {t('submit.evDateRequired', locale)}
                </label>
                <input
                  type="date"
                  id="ev-date"
                  required
                  value={date}
                  onInput={(e) => setDate((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-schedule" class="block text-xs font-semibold mb-1">
                  {t('submit.evScheduleTime', locale)}
                </label>
                <input
                  type="text"
                  id="ev-schedule"
                  required
                  maxLength={FORM_LIMITS.eventSchedule}
                  placeholder={t('submit.evScheduleTimePlaceholder', locale)}
                  value={schedule}
                  onInput={(e) => setSchedule((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            {renderCityAndLocation(true)}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-title" class="block text-xs font-semibold mb-1">
                  {t('submit.evTitleOptional', locale)}
                </label>
                <input
                  type="text"
                  id="ev-title"
                  maxLength={FORM_LIMITS.eventTitle}
                  placeholder={t('submit.evTitleSocialPlaceholder', locale)}
                  value={title}
                  onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-club" class="block text-xs font-semibold mb-1">
                  {t('submit.evClubOptional', locale)}
                </label>
                <input
                  type="text"
                  id="ev-club"
                  maxLength={FORM_LIMITS.eventClub}
                  placeholder={t('submit.evClubPlaceholder', locale)}
                  value={club}
                  onInput={(e) => setClub((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            {renderDescriptionField(
              'submit.evNoteOptional',
              t('submit.evNoteSocialPlaceholder', locale),
              2,
            )}

            {renderFeedbackAndSubmit()}

            <div class="text-center">
              <button
                type="button"
                onClick={() => selectMode('detailed')}
                class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 hover:underline cursor-pointer"
              >
                {t('submit.switchToDetailed', locale)}
              </button>
            </div>
          </form>
        )}

        {mode === 'kurs' && (
          <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-title" class="block text-xs font-semibold mb-1">
                  {t('submit.evTitle', locale)}
                </label>
                <input
                  type="text"
                  id="ev-title"
                  required
                  maxLength={FORM_LIMITS.eventTitle}
                  placeholder={t('submit.evTitlePlaceholder', locale)}
                  value={title}
                  onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-club" class="block text-xs font-semibold mb-1">
                  {t('submit.evClub', locale)}
                </label>
                <input
                  type="text"
                  id="ev-club"
                  required
                  maxLength={FORM_LIMITS.eventClub}
                  placeholder={t('submit.evClubPlaceholder', locale)}
                  value={club}
                  onInput={(e) => setClub((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-recurrence" class="block text-xs font-semibold mb-1">
                  {t('submit.evRecurrence', locale)}
                </label>
                <select
                  id="ev-recurrence"
                  value={recurrence}
                  onChange={(e) => setRecurrence((e.target as HTMLSelectElement).value)}
                  class={INPUT_CLASS}
                >
                  {WEEKDAY_PRESETS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {t(d.labelKey, locale)}
                    </option>
                  ))}
                  <option value="custom">{t('submit.evRecurrenceOther', locale)}</option>
                </select>
              </div>
              <div>
                <label for="ev-schedule" class="block text-xs font-semibold mb-1">
                  {t('submit.evScheduleTime', locale)}
                </label>
                <input
                  type="text"
                  id="ev-schedule"
                  required
                  maxLength={FORM_LIMITS.eventSchedule}
                  placeholder={t('submit.evScheduleTimePlaceholder', locale)}
                  value={schedule}
                  onInput={(e) => setSchedule((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            {isCustomRecurrence && (
              <div>
                <label for="ev-custom-recurrence" class="block text-xs font-semibold mb-1">
                  {t('submit.evCustomRecurrence', locale)}
                </label>
                <input
                  type="text"
                  id="ev-custom-recurrence"
                  required
                  maxLength={80}
                  placeholder={t('submit.evCustomRecurrencePlaceholder', locale)}
                  value={customRecurrence}
                  onInput={(e) => setCustomRecurrence((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            )}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label for="ev-date" class="block text-xs font-semibold mb-1">
                  {t('submit.evStartDateOptional', locale)}
                </label>
                <input
                  type="date"
                  id="ev-date"
                  value={date}
                  onInput={(e) => setDate((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <label class="flex items-center gap-2 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  id="ev-ongoing"
                  checked={ongoing}
                  onChange={(e) => setOngoing((e.target as HTMLInputElement).checked)}
                  class="rounded border-wcsNavy-300 text-wcsPink-500 focus:ring-wcsPink-500"
                />
                <span>{t('submit.evOngoing', locale)}</span>
              </label>
            </div>

            {!ongoing && (
              <div>
                <label for="ev-end-date" class="block text-xs font-semibold mb-1">
                  {t('submit.evEndDateCourse', locale)}
                </label>
                <input
                  type="date"
                  id="ev-end-date"
                  min={date || undefined}
                  value={endDate}
                  onInput={(e) => setEndDate((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            )}

            {renderCityAndLocation(true)}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-price" class="block text-xs font-semibold mb-1">
                  {t('submit.evPrice', locale)}
                </label>
                <input
                  type="text"
                  id="ev-price"
                  maxLength={FORM_LIMITS.eventPrice}
                  placeholder={t('submit.evPricePlaceholder', locale)}
                  value={price}
                  onInput={(e) => setPrice((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-trainers" class="block text-xs font-semibold mb-1">
                  {t('submit.evTrainers', locale)}
                </label>
                <input
                  type="text"
                  id="ev-trainers"
                  maxLength={FORM_LIMITS.eventTrainers}
                  value={trainers}
                  onInput={(e) => setTrainers((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-website" class="block text-xs font-semibold mb-1">
                  {t('submit.evWebsite', locale)}
                </label>
                <input
                  type="url"
                  id="ev-website"
                  maxLength={FORM_LIMITS.eventUrl}
                  placeholder="https://..."
                  value={website}
                  onInput={(e) => setWebsite((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-registration" class="block text-xs font-semibold mb-1">
                  {t('submit.evRegistration', locale)}
                </label>
                <input
                  type="url"
                  id="ev-registration"
                  maxLength={FORM_LIMITS.eventUrl}
                  placeholder="https://..."
                  value={registration}
                  onInput={(e) => setRegistration((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            {renderDescriptionField('submit.evDescription')}
            {renderFeedbackAndSubmit()}
          </form>
        )}

        {mode === 'workshop' && (
          <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-3">
            <div class="flex gap-2">
              {(['workshop', 'festival'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setLevel(cat)}
                  class={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                    level === cat
                      ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                      : 'bg-wcsNavy-100/75 dark:bg-wcsNavy-900 text-wcsNavy-700 dark:text-slate-200 border-wcsNavy-200 dark:border-slate-700'
                  }`}
                >
                  {t(cat === 'workshop' ? 'submit.cat.workshop' : 'submit.cat.festival', locale)}
                </button>
              ))}
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-title" class="block text-xs font-semibold mb-1">
                  {t('submit.evTitle', locale)}
                </label>
                <input
                  type="text"
                  id="ev-title"
                  required
                  maxLength={FORM_LIMITS.eventTitle}
                  placeholder={t('submit.evTitlePlaceholder', locale)}
                  value={title}
                  onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-club" class="block text-xs font-semibold mb-1">
                  {t('submit.evClub', locale)}
                </label>
                <input
                  type="text"
                  id="ev-club"
                  required
                  maxLength={FORM_LIMITS.eventClub}
                  placeholder={t('submit.evClubPlaceholder', locale)}
                  value={club}
                  onInput={(e) => setClub((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-date" class="block text-xs font-semibold mb-1">
                  {t('submit.evStartDateRequired', locale)}
                </label>
                <input
                  type="date"
                  id="ev-date"
                  required
                  value={date}
                  onInput={(e) => setDate((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-end-date" class="block text-xs font-semibold mb-1">
                  {t('submit.evEndDate', locale)}
                </label>
                <input
                  type="date"
                  id="ev-end-date"
                  min={date || undefined}
                  value={endDate}
                  onInput={(e) => setEndDate((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label for="ev-schedule" class="block text-xs font-semibold mb-1">
                {t('submit.evSchedule', locale)}
              </label>
              <input
                type="text"
                id="ev-schedule"
                required
                maxLength={FORM_LIMITS.eventSchedule}
                placeholder={t('submit.evScheduleTimePlaceholder', locale)}
                value={schedule}
                onInput={(e) => setSchedule((e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>

            {renderCityAndLocation(true)}

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-trainers" class="block text-xs font-semibold mb-1">
                  {t('submit.evTrainers', locale)}
                </label>
                <input
                  type="text"
                  id="ev-trainers"
                  maxLength={FORM_LIMITS.eventTrainers}
                  value={trainers}
                  onInput={(e) => setTrainers((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-registration-mode" class="block text-xs font-semibold mb-1">
                  {t('submit.evRegistrationMode', locale)}
                </label>
                <select
                  id="ev-registration-mode"
                  value={registrationMode}
                  onChange={(e) => setRegistrationMode((e.target as HTMLSelectElement).value)}
                  class={INPUT_CLASS}
                >
                  {REGISTRATION_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value || 'none'} value={opt.value}>
                      {t(opt.labelKey, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label class="flex items-center gap-2 text-xs font-semibold text-wcsNavy-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                id="ev-open-party"
                checked={openParty}
                onChange={(e) => setOpenParty((e.target as HTMLInputElement).checked)}
                class="rounded border-wcsNavy-300 text-wcsPink-500 focus:ring-wcsPink-500"
              />
              <span>{t('submit.evOpenParty', locale)}</span>
            </label>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label for="ev-price" class="block text-xs font-semibold mb-1">
                  {t('submit.evPrice', locale)}
                </label>
                <input
                  type="text"
                  id="ev-price"
                  maxLength={FORM_LIMITS.eventPrice}
                  placeholder={t('submit.evPricePlaceholder', locale)}
                  value={price}
                  onInput={(e) => setPrice((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
              <div>
                <label for="ev-website" class="block text-xs font-semibold mb-1">
                  {t('submit.evWebsite', locale)}
                </label>
                <input
                  type="url"
                  id="ev-website"
                  maxLength={FORM_LIMITS.eventUrl}
                  placeholder="https://..."
                  value={website}
                  onInput={(e) => setWebsite((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label for="ev-registration" class="block text-xs font-semibold mb-1">
                {t('submit.evRegistration', locale)}
              </label>
              <input
                type="url"
                id="ev-registration"
                maxLength={FORM_LIMITS.eventUrl}
                placeholder="https://..."
                value={registration}
                onInput={(e) => setRegistration((e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>

            {renderDescriptionField('submit.evDescription')}
            {renderFeedbackAndSubmit()}
          </form>
        )}

        {mode === 'detailed' && (
          <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-4">
            <fieldset class="space-y-3">
              <legend class="text-xs font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                {t('submit.section.basics', locale)}
              </legend>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="ev-title" class="block text-xs font-semibold mb-1">
                    {t('submit.evTitle', locale)}
                  </label>
                  <input
                    type="text"
                    id="ev-title"
                    required
                    maxLength={FORM_LIMITS.eventTitle}
                    placeholder={t('submit.evTitlePlaceholder', locale)}
                    value={title}
                    onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label for="ev-club" class="block text-xs font-semibold mb-1">
                    {t('submit.evClub', locale)}
                  </label>
                  <input
                    type="text"
                    id="ev-club"
                    required
                    maxLength={FORM_LIMITS.eventClub}
                    placeholder={t('submit.evClubPlaceholder', locale)}
                    value={club}
                    onInput={(e) => setClub((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="ev-category" class="block text-xs font-semibold mb-1">
                    {t('submit.evCategory', locale)}
                  </label>
                  <select
                    id="ev-category"
                    value={level}
                    onChange={(e) => setLevel((e.target as HTMLSelectElement).value)}
                    class={INPUT_CLASS}
                  >
                    <option value="party">{t('submit.cat.party', locale)}</option>
                    <option value="kurs">{t('submit.cat.kurs', locale)}</option>
                    <option value="workshop">{t('submit.cat.workshop', locale)}</option>
                    <option value="festival">{t('submit.cat.festival', locale)}</option>
                    <option value="sonstiges">{t('submit.cat.sonstiges', locale)}</option>
                  </select>
                </div>
                <div>
                  <label for="ev-schedule" class="block text-xs font-semibold mb-1">
                    {t('submit.evSchedule', locale)}
                  </label>
                  <input
                    type="text"
                    id="ev-schedule"
                    required
                    maxLength={FORM_LIMITS.eventSchedule}
                    placeholder={t('submit.evSchedulePlaceholder', locale)}
                    value={schedule}
                    onInput={(e) => setSchedule((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="ev-date" class="block text-xs font-semibold mb-1">
                    {t('submit.evDate', locale)}
                    {recurrence.trim() ? '' : ' *'}
                  </label>
                  <input
                    type="date"
                    id="ev-date"
                    required={!recurrence.trim()}
                    value={date}
                    onInput={(e) => setDate((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label for="ev-end-date" class="block text-xs font-semibold mb-1">
                    {t('submit.evEndDate', locale)}
                  </label>
                  <input
                    type="date"
                    id="ev-end-date"
                    min={date || undefined}
                    value={endDate}
                    onInput={(e) => setEndDate((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
              </div>
            </fieldset>

            <fieldset class="space-y-3 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
              <legend class="text-xs font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                {t('submit.section.venue', locale)}
              </legend>
              {renderCityAndLocation(true)}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="ev-price" class="block text-xs font-semibold mb-1">
                    {t('submit.evPrice', locale)}
                  </label>
                  <input
                    type="text"
                    id="ev-price"
                    maxLength={FORM_LIMITS.eventPrice}
                    placeholder={t('submit.evPricePlaceholder', locale)}
                    value={price}
                    onInput={(e) => setPrice((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label for="ev-trainers" class="block text-xs font-semibold mb-1">
                    {t('submit.evTrainers', locale)}
                  </label>
                  <input
                    type="text"
                    id="ev-trainers"
                    maxLength={FORM_LIMITS.eventTrainers}
                    value={trainers}
                    onInput={(e) => setTrainers((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label for="ev-registration-mode" class="block text-xs font-semibold mb-1">
                  {t('submit.evRegistrationMode', locale)}
                </label>
                <select
                  id="ev-registration-mode"
                  value={registrationMode}
                  onChange={(e) => setRegistrationMode((e.target as HTMLSelectElement).value)}
                  class={INPUT_CLASS}
                >
                  {REGISTRATION_MODE_OPTIONS.map((opt) => (
                    <option key={opt.value || 'none'} value={opt.value}>
                      {t(opt.labelKey, locale)}
                    </option>
                  ))}
                </select>
              </div>
            </fieldset>

            <fieldset class="space-y-3 pt-2 border-t border-wcsNavy-200/70 dark:border-slate-700/70">
              <legend class="text-xs font-bold uppercase tracking-wide text-wcsNavy-500 dark:text-slate-400">
                {t('submit.section.details', locale)}
              </legend>
              <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 -mt-1">
                {t('submit.section.detailsHint', locale)}
              </p>
              {renderDescriptionField('submit.evDescription')}
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label for="ev-website" class="block text-xs font-semibold mb-1">
                    {t('submit.evWebsite', locale)}
                  </label>
                  <input
                    type="url"
                    id="ev-website"
                    maxLength={FORM_LIMITS.eventUrl}
                    placeholder="https://..."
                    value={website}
                    onInput={(e) => setWebsite((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label for="ev-registration" class="block text-xs font-semibold mb-1">
                    {t('submit.evRegistration', locale)}
                  </label>
                  <input
                    type="url"
                    id="ev-registration"
                    maxLength={FORM_LIMITS.eventUrl}
                    placeholder="https://..."
                    value={registration}
                    onInput={(e) => setRegistration((e.target as HTMLInputElement).value)}
                    class={INPUT_CLASS}
                  />
                </div>
              </div>
              <div>
                <label for="ev-url" class="block text-xs font-semibold mb-1">
                  {t('submit.evUrl', locale)}
                </label>
                <input
                  type="url"
                  id="ev-url"
                  maxLength={FORM_LIMITS.eventUrl}
                  placeholder="https://..."
                  value={url}
                  onInput={(e) => setUrl((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
              </div>
            </fieldset>

            {renderFeedbackAndSubmit()}
          </form>
        )}

        </div>

        {mode === 'link' && (
          <form id="submit-event-form" onSubmit={handleSubmit} class="space-y-3">
            {isChangeReport && (
              <div
                data-change-report-hint="true"
                class="px-3 py-2.5 rounded-xl text-xs leading-relaxed bg-sky-500/10 text-sky-900 dark:text-sky-100 border border-sky-400/35"
              >
                {pickPublic(
                  {
                    de: 'Änderung melden: Titel und Event-Link sind bereits vorausgefüllt. Schreib unten kurz rein, was sich geändert hat (z. B. Absage, Uhrzeit, Preis, Warteliste).',
                    en: 'Report a change: Title and event link are prefilled. Briefly note what changed below (e.g. cancellation, time, price, waitlist).',
                    fr: 'Signaler un changement : le titre et le lien sont préremplis. Indiquez brièvement ce qui a changé ci-dessous (ex. annulation, horaire, prix, liste d’attente).',
                    pl: 'Zgłoś zmianę: tytuł i link są już uzupełnione. Napisz krótko poniżej, co się zmieniło (np. odwołanie, godzina, cena, lista rezerwowa).',
                  },
                  pubLocale,
                )}
              </div>
            )}
            <div>
              <label for="ev-url" class="block text-xs font-semibold mb-1">
                {flyer
                  ? t('submit.evUrl', locale)
                  : t('submit.evUrlRequired', locale)}
              </label>
              <div class="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  id="ev-url"
                  required={!flyer}
                  maxLength={FORM_LIMITS.eventUrl}
                  placeholder="https://..."
                  value={url}
                  onInput={(e) => setUrl((e.target as HTMLInputElement).value)}
                  class={INPUT_CLASS}
                />
                <button
                  type="button"
                  disabled={submitting || extractStatus === 'loading' || !/^https?:\/\//i.test(url.trim())}
                  onClick={() => void runPublicUrlExtract()}
                  class="px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap bg-wcsNavy-200/80 dark:bg-wcsNavy-900 hover:bg-wcsPink-500/15 text-wcsNavy-900 dark:text-white border border-wcsNavy-300 dark:border-slate-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {extractStatus === 'loading' && extractSource === 'url'
                    ? pickPublic(
                        { de: 'Lese aus…', en: 'Reading…', fr: 'Lecture…', pl: 'Odczyt…' },
                        pubLocale,
                      )
                    : pickPublic(
                        { de: 'Daten auslesen', en: 'Read link', fr: 'Lire le lien', pl: 'Odczytaj link' },
                        pubLocale,
                      )}
                </button>
              </div>
            </div>

            <FlyerDropzone
              locale={locale}
              value={flyer}
              onChange={(next) => {
                setFlyer(next);
                if (next && feedback && !feedback.ok) setFeedback(null);
                if (next) {
                  void runPublicFlyerExtract(next);
                } else {
                  setExtractStatus('idle');
                  setExtractMessage('');
                  setExtractSource(null);
                }
              }}
              disabled={submitting || extractStatus === 'loading'}
            />

            {extractStatus !== 'idle' && extractMessage && (
              <div
                role="status"
                aria-live="polite"
                class={`px-3 py-2 rounded-xl text-[11px] leading-snug border ${
                  extractStatus === 'loading'
                    ? 'bg-sky-500/10 text-sky-800 dark:text-sky-200 border-sky-400/35'
                    : extractStatus === 'fallback'
                      ? 'bg-amber-500/10 text-amber-800 dark:text-amber-200 border-amber-400/35'
                      : 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 border-emerald-400/35'
                }`}
              >
                {extractMessage}
              </div>
            )}

            <div>
              <label for="ev-title" class="block text-xs font-semibold mb-1">
                {t('submit.evTitleOptional', locale)}
              </label>
              <input
                type="text"
                id="ev-title"
                maxLength={FORM_LIMITS.eventTitle}
                placeholder={
                  ACTIVE_BRAND.id === 'sugarpush'
                    ? pickPublic(
                        {
                          de: 'z. B. Sommer-Party in Berlin',
                          en: 'e.g. Summer Social in Berlin',
                          fr: 'ex. Soirée d’été à Paris',
                          pl: 'np. Letnie social w Warszawie',
                        },
                        pubLocale,
                      )
                    : t('submit.evTitleLinkPlaceholder', locale)
                }
                value={title}
                onInput={(e) => setTitle((e.target as HTMLInputElement).value)}
                class={INPUT_CLASS}
              />
            </div>

            {renderDescriptionField(
              'submit.evNoteOptional',
              t('submit.evNoteLinkPlaceholder', locale),
              2,
            )}

            {renderFeedbackAndSubmit()}
          </form>
        )}
      </div>
    </div>
  );
}
