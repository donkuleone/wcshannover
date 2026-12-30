import { useEffect, useMemo, useState } from 'preact/hooks';
import { Footer } from '../components/Footer.tsx';
import { Header } from '../components/Header.tsx';
import {
  ProWsdcSection,
  formatWsdcPts,
  formatWsdcRoleLabel,
  getWsdcDivisionBadgeClasses,
} from '../components/ProWsdcSection.tsx';
import { SubmitEventModal } from '../components/SubmitEventModal.tsx';
import { ACTIVE_BRAND } from '../brands/index.ts';
import { trackUmamiEvent } from '../lib/analytics.ts';
import {
  CALENDAR_ICON_PATH,
  INSIGHTS_CHART_ICON_PATH,
  LOCATION_PIN_INNER_PATH,
  LOCATION_PIN_OUTER_PATH,
  SEARCH_ICON_PATH,
  USERS_ICON_PATH,
} from '../lib/brandIcons.ts';
import { loadEventsPayloadWithFallback } from '../lib/d1Client.ts';
import { formatEventDateDisplay, getEventLinks } from '../lib/events.ts';
import { isProEvent } from '../lib/filter.ts';
import {
  detectEventCountryCode,
  formatCityDisplayName,
  getContinentLabel,
  resolveContinentCode,
  type ContinentCode,
} from '../lib/geo.ts';
import { getCurrentLocale, getCurrentPublicLocale, getLocalizedRoute, pickPublic } from '../lib/i18n.ts';
import {
  aggregatePros,
  extractYouTubeVideoId,
  findProBySlug,
  getProEventExternalUrl,
  getProRadarLocalPath,
  mergeCuratedPros,
  normalizeProSearchText,
  type ProCuratedProfile,
  type ProProfilesPayload,
  type ProSummary,
  type ProVideoHighlight,
} from '../lib/pros.ts';
import { getEventDetailPath } from '../lib/seo.ts';
import { applyTheme, getInitialTheme, type ThemeMode } from '../lib/theme.ts';
import { buildTrainerYoutubeSearchUrl } from '../lib/travel.ts';
import type { WcsEvent } from '../lib/types.ts';

type ProFilterTab = 'all' | 'wsdc' | 'workshops';
type ProSortMode = 'count' | 'next' | 'name';

const CONTINENT_FILTER_PREFIX = 'continent:';

function getLocalizedCountryLabel(code: string, pubLocale: ReturnType<typeof getCurrentPublicLocale>): string {
  try {
    const display = new Intl.DisplayNames([pubLocale], { type: 'region' });
    return display.of(code) || code;
  } catch {
    return code;
  }
}

function readInitialProSlugFromLocation(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const queryPro = params.get('pro')?.trim();
  if (queryPro) return queryPro;

  const clean = window.location.pathname.replace(/\/+$/, '');
  const match = clean.match(/^(?:\/(?:de|en|fr|pl))?\/pros\/([^/]+)$/);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch {
      return match[1];
    }
  }
  return null;
}

function getMonogramToneClass(slug: string): string {
  let hash = 0;
  for (let i = 0; i < slug.length; i++) {
    hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  }
  const tones = [
    'bg-wcsPink-500/15 text-wcsPink-700 dark:text-wcsPink-300 border-wcsPink-500/35',
    'bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-500/35',
    'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/35',
    'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/35',
    'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  ];
  return tones[hash % tones.length];
}

function ProVideoHighlightCard({
  vid,
  proSlug,
  pubLocale,
}: {
  vid: ProVideoHighlight;
  proSlug: string;
  pubLocale: ReturnType<typeof getCurrentPublicLocale>;
}) {
  const [loaded, setLoaded] = useState(false);
  const videoId = extractYouTubeVideoId(vid.url);
  const kindLabel =
    vid.kind === 'recent'
      ? pickPublic({ de: 'Neu', en: 'Recent', fr: 'Récent', pl: 'Nowe' }, pubLocale)
      : vid.kind === 'classic'
        ? pickPublic({ de: 'Klassiker', en: 'Classic', fr: 'Classique', pl: 'Klasyk' }, pubLocale)
        : '';
  const metaLabel = [kindLabel, vid.year, vid.duration].filter(Boolean).join(' · ');

  if (!videoId) {
    return (
      <a
        href={vid.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() =>
          trackUmamiEvent('Pro-Video-Highlight', {
            pro: proSlug,
            kind: vid.kind || 'highlight',
            action: 'external',
          })
        }
        class="inline-flex items-center gap-1.5 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-900/70 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 px-3 py-1.5 text-xs font-semibold text-wcsNavy-800 dark:text-slate-200 transition-colors"
      >
        <span aria-hidden="true" class="text-wcsPink-500">▶</span>
        <span>{vid.title}</span>
        {metaLabel && (
          <span class="text-[10px] font-bold text-wcsNavy-500 dark:text-slate-400">
            ({metaLabel})
          </span>
        )}
        <span aria-hidden="true" class="text-wcsNavy-400">↗</span>
      </a>
    );
  }

  return (
    <div
      class="rounded-xl overflow-hidden border border-wcsNavy-200 dark:border-slate-700/80 bg-wcsNavy-50 dark:bg-wcsNavy-900/70 flex flex-col"
      data-youtube-two-click={loaded ? 'loaded' : 'idle'}
    >
      <div class="relative aspect-video w-full bg-wcsNavy-900/95">
        {loaded ? (
          <iframe
            class="w-full h-full border-0"
            src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&rel=0`}
            title={vid.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setLoaded(true);
              trackUmamiEvent('Pro-Video-Highlight', {
                pro: proSlug,
                kind: vid.kind || 'highlight',
                action: 'play',
              });
            }}
            class="w-full h-full flex flex-col items-center justify-center gap-2.5 px-4 text-center text-white hover:bg-wcsNavy-800/90 transition-colors cursor-pointer group"
          >
            <span
              aria-hidden="true"
              class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-wcsPink-500 text-white shadow-md group-hover:scale-105 transition-transform"
            >
              <svg viewBox="0 0 24 24" class="w-5 h-5 fill-current ml-0.5">
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
            <span class="text-xs sm:text-sm font-bold leading-snug line-clamp-2 max-w-[260px]">
              {vid.title}
            </span>
            <span class="text-[11px] font-semibold text-white/85">
              {pickPublic(
                {
                  de: 'Video laden (YouTube)',
                  en: 'Load video (YouTube)',
                  fr: 'Charger la vidéo (YouTube)',
                  pl: 'Wczytaj wideo (YouTube)',
                },
                pubLocale,
              )}
            </span>
          </button>
        )}
      </div>
      <div class="px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-wcsNavy-600 dark:text-slate-300">
        <span class="truncate font-semibold">
          {metaLabel ||
            pickPublic(
              {
                de: 'Erst bei Klick Verbindung zu YouTube',
                en: 'Connects to YouTube only on click',
                fr: 'Connexion à YouTube au clic',
                pl: 'Połączenie z YouTube po kliknięciu',
              },
              pubLocale,
            )}
        </span>
        <a
          href={vid.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={() =>
            trackUmamiEvent('Pro-Video-Highlight', {
              pro: proSlug,
              kind: vid.kind || 'highlight',
              action: 'external',
            })
          }
          class="shrink-0 font-semibold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
        >
          {pickPublic(
            {
              de: 'YouTube ↗',
              en: 'YouTube ↗',
              fr: 'YouTube ↗',
              pl: 'YouTube ↗',
            },
            pubLocale,
          )}
        </a>
      </div>
    </div>
  );
}

interface TravelLineStop {
  event: WcsEvent;
  anchorId: string;
  shortDate: string;
  city: string;
  countryCode: string;
  gapLabel: string | null;
  isCountryChange: boolean;
}

function parseIsoUtcMs(iso?: string): number | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function buildTravelLineStops(
  upcomingEvents: readonly WcsEvent[],
  pubLocale: ReturnType<typeof getCurrentPublicLocale>,
): TravelLineStop[] {
  const intlLocale =
    pubLocale === 'de' ? 'de-DE' : pubLocale === 'fr' ? 'fr-FR' : pubLocale === 'pl' ? 'pl-PL' : 'en-GB';
  const shortFmt = new Intl.DateTimeFormat(intlLocale, { day: 'numeric', month: 'short' });
  const dayMs = 86_400_000;

  return upcomingEvents.map((ev, idx) => {
    const startMs = parseIsoUtcMs(ev.datum);
    const shortDate = startMs !== null ? shortFmt.format(new Date(startMs)) : ev.datum || '';
    const city = formatCityDisplayName(ev.region, ev.regionLabel) || ev.ort || '';
    const countryCode = detectEventCountryCode(
      ev.region || '',
      ev.regionLabel || '',
      ev.ort || '',
      ev.countryCode,
    );

    let gapLabel: string | null = null;
    let isCountryChange = false;
    if (idx > 0) {
      const prev = upcomingEvents[idx - 1];
      const prevEndMs = parseIsoUtcMs(prev.endDatum || prev.datum);
      const prevCc = detectEventCountryCode(
        prev.region || '',
        prev.regionLabel || '',
        prev.ort || '',
        prev.countryCode,
      );
      const diffDays =
        prevEndMs !== null && startMs !== null ? Math.round((startMs - prevEndMs) / dayMs) : null;
      isCountryChange = Boolean(prevCc && countryCode && prevCc !== countryCode);
      const parts: string[] = [];
      if (diffDays !== null && diffDays > 0) {
        parts.push(`${diffDays}d`);
      }
      if (isCountryChange) {
        parts.push(`${prevCc} → ${countryCode}`);
      }
      gapLabel = parts.length > 0 ? parts.join(' · ') : null;
    }

    return {
      event: ev,
      anchorId: `pro-event-${ev.id}`,
      shortDate,
      city,
      countryCode,
      gapLabel,
      isCountryChange,
    };
  });
}

export function ProsPage() {
  const locale = getCurrentLocale();
  const pubLocale = getCurrentPublicLocale();
  const isEn = locale === 'en';
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const [events, setEvents] = useState<WcsEvent[]>([]);
  const [curatedProfiles, setCuratedProfiles] = useState<Record<string, ProCuratedProfile>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [activeSlug, setActiveSlug] = useState<string | null>(() =>
    readInitialProSlugFromLocation(),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<ProFilterTab>('all');
  const [countryFilter, setCountryFilter] = useState('');
  const [sortMode, setSortMode] = useState<ProSortMode>('count');
  const [activeTravelEventId, setActiveTravelEventId] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string>('pro-about');
  const [copiedLink, setCopiedLink] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editCategory, setEditCategory] = useState<'division' | 'bio' | 'homeBase' | 'source' | 'other' | 'remove'>('division');
  const [editMessage, setEditMessage] = useState('');
  const [editSourceUrl, setEditSourceUrl] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editHp, setEditHp] = useState('');
  const [editSubmitting, setEditSubmitting] = useState(false);
  const [editSuccess, setEditSuccess] = useState(false);
  const [editSuccessNeedsConfirm, setEditSuccessNeedsConfirm] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [confirmState, setConfirmState] = useState<'idle' | 'loading' | 'confirmed' | 'already' | 'error'>('idle');
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);

  useEffect(() => {
    applyTheme(theme, true);
  }, [theme]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadEventsPayloadWithFallback(
      typeof window !== 'undefined' ? window.location.search : '',
      undefined,
      undefined,
      { includeCourses: false },
    )
      .then(({ payload }) => {
        if (!active) return;
        setEvents(payload.events || []);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : String(err));
        setLoading(false);
      });
    const pub = getCurrentPublicLocale();
    const profilesPromise = fetch('/data/pro-profiles.json')
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null);
    const translationsPromise =
      pub === 'fr' || pub === 'pl'
        ? fetch(`/data/pro-profiles-translations-${pub}.json`)
            .then((res) => (res.ok ? res.json() : null))
            .catch(() => null)
        : Promise.resolve(null);

    Promise.all([profilesPromise, translationsPromise]).then(
      ([data, trData]: [
        ProProfilesPayload | null,
        {
          translations?: Record<
            string,
            { tagline?: string; bio?: string; teachingFocus?: string[] }
          >;
        } | null,
      ]) => {
        if (!active || !data || typeof data !== 'object' || !data.profiles) return;
        const trMap = trData && typeof trData.translations === 'object' ? trData.translations : null;
        if (!trMap) {
          setCuratedProfiles(data.profiles);
          return;
        }
        const merged: ProProfilesPayload['profiles'] = {};
        for (const [slug, profile] of Object.entries(data.profiles)) {
          const tr = trMap[slug];
          if (!tr) {
            merged[slug] = profile;
            continue;
          }
          merged[slug] = {
            ...profile,
            ...(tr.tagline ? { taglineEn: tr.tagline } : {}),
            ...(tr.bio ? { bioEn: tr.bio } : {}),
            ...(Array.isArray(tr.teachingFocus) && tr.teachingFocus.length > 0
              ? { teachingFocus: tr.teachingFocus }
              : {}),
          };
        }
        setCuratedProfiles(merged);
      },
    );
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => setActiveSlug(readInitialProSlugFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash || '';
    const match = hash.match(/confirm-removal=([^&]+)/);
    if (!match?.[1]) return;
    let token = match[1];
    try {
      token = decodeURIComponent(token);
    } catch {
      // keep raw
    }
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    setConfirmState('loading');
    setConfirmMessage(null);
    fetch('/api/pro-edit-confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, locale }),
    })
      .then(async (res) => {
        const data = (await res.json()) as {
          ok?: boolean;
          alreadyConfirmed?: boolean;
          proName?: string;
          error?: string;
        };
        if (!res.ok || !data.ok) {
          setConfirmState('error');
          setConfirmMessage(
            data.error ||
              pickPublic(
                {
                  de: 'Der Löschantrag konnte nicht bestätigt werden.',
                  en: 'Could not confirm your removal request.',
                  fr: 'Impossible de confirmer votre demande de suppression.',
                  pl: 'Nie udało się potwierdzić wniosku o usunięcie.',
                },
                pubLocale,
              ),
          );
          return;
        }
        if (data.alreadyConfirmed) {
          setConfirmState('already');
          setConfirmMessage(
            pickPublic(
              {
                de: `Dein Löschantrag für ${data.proName || 'dieses Profil'} wurde bereits bestätigt.`,
                en: `Your removal request for ${data.proName || 'this profile'} was already confirmed.`,
                fr: `Votre demande de suppression pour ${data.proName || 'ce profil'} a déjà été confirmée.`,
                pl: `Twój wniosek o usunięcie profilu ${data.proName || 'tego profilu'} został już potwierdzony.`,
              },
              pubLocale,
            ),
          );
        } else {
          setConfirmState('confirmed');
          setConfirmMessage(
            pickPublic(
              {
                de: `Vielen Dank! Dein Löschantrag für ${data.proName || 'dieses Profil'} ist bestätigt und wird zeitnah geprüft.`,
                en: `Thank you! Your removal request for ${data.proName || 'this profile'} is confirmed and will be reviewed shortly.`,
                fr: `Merci ! Votre demande de suppression pour ${data.proName || 'ce profil'} est confirmée et sera examinée prochainement.`,
                pl: `Dziękujemy! Twój wniosek o usunięcie profilu ${data.proName || 'tego profilu'} został potwierdzony i zostanie wkrótce rozpatrzony.`,
              },
              pubLocale,
            ),
          );
          trackUmamiEvent('Pro-Löschantrag bestätigt', { pro: data.proName || '' });
        }
      })
      .catch(() => {
        setConfirmState('error');
        setConfirmMessage(
          pickPublic(
            {
              de: 'Netzwerkfehler beim Bestätigen des Löschantrags.',
              en: 'Network error while confirming your request.',
              fr: 'Erreur réseau lors de la confirmation de votre demande.',
              pl: 'Błąd sieci podczas potwierdzania wniosku.',
            },
            pubLocale,
          ),
        );
      });
  }, [isEn, locale, pubLocale]);

  const allPros = useMemo(
    () => mergeCuratedPros(aggregatePros(events), curatedProfiles),
    [events, curatedProfiles],
  );

  const activePro = useMemo(
    () => (activeSlug ? findProBySlug(allPros, activeSlug) || null : null),
    [allPros, activeSlug],
  );

  const activeCuratedProfile = activePro ? curatedProfiles[activePro.slug] || null : null;

  const hasAboutSection = Boolean(
    activeCuratedProfile &&
      ((isEn ? activeCuratedProfile.bioEn : activeCuratedProfile.bioDe) ||
        (activeCuratedProfile.teachingFocus && activeCuratedProfile.teachingFocus.length > 0) ||
        (activeCuratedProfile.videoHighlights && activeCuratedProfile.videoHighlights.length > 0) ||
        (activeCuratedProfile.communityVoices && activeCuratedProfile.communityVoices.length > 0)),
  );

  const partnerSlugs = useMemo(
    () => new Set((activePro?.teachingPartners || []).map((p) => p.slug)),
    [activePro],
  );
  const lineupPeers = useMemo(
    () => (activePro?.coTeachers || []).filter((co) => !partnerSlugs.has(co.slug)),
    [activePro, partnerSlugs],
  );
  const hasPartnersSection = Boolean(
    activePro && (activePro.teachingPartners.length > 0 || lineupPeers.length > 0),
  );
  const hasWsdcSection = Boolean(activeCuratedProfile?.wsdcSummary);

  const proJumpItems = useMemo(() => {
    if (!activePro) return [] as Array<{ id: string; label: string; count?: number }>;
    const items: Array<{ id: string; label: string; count?: number }> = [];
    if (hasAboutSection) {
      items.push({
        id: 'pro-about',
        label: pickPublic(
          { de: 'Über', en: 'About', fr: 'À propos', pl: 'Profil' },
          pubLocale,
        ),
      });
    }
    if (hasPartnersSection) {
      items.push({
        id: 'pro-partners',
        label: pickPublic(
          { de: 'Partner', en: 'Partners', fr: 'Partenaires', pl: 'Partnerzy' },
          pubLocale,
        ),
      });
    }
    if (hasWsdcSection) {
      items.push({
        id: 'pro-wsdc',
        label: pickPublic(
          { de: 'WSDC-Punkte', en: 'WSDC Points', fr: 'Points WSDC', pl: 'Punkty WSDC' },
          pubLocale,
        ),
      });
    }
    items.push({
      id: 'pro-events',
      label: pickPublic(
        { de: 'Termine', en: 'Events', fr: 'Dates', pl: 'Terminy' },
        pubLocale,
      ),
      count: activePro.upcomingEvents.length,
    });
    return items;
  }, [activePro, hasAboutSection, hasPartnersSection, hasWsdcSection, pubLocale]);

  const scrollToProSection = (sectionId: string) => {
    setActiveSectionId(sectionId);
    if (typeof document === 'undefined') return;
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const firstId = proJumpItems[0]?.id || 'pro-about';
    if (!proJumpItems.some((item) => item.id === activeSectionId)) {
      setActiveSectionId(firstId);
    }
  }, [activeSlug, proJumpItems, activeSectionId]);

  useEffect(() => {
    if (typeof window === 'undefined' || !activePro || proJumpItems.length < 2) return;
    const handleScroll = () => {
      const threshold = 168;
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      if (atBottom) {
        const lastId = proJumpItems[proJumpItems.length - 1].id;
        setActiveSectionId((prev) => (prev === lastId ? prev : lastId));
        return;
      }
      let current = proJumpItems[0].id;
      for (const item of proJumpItems) {
        const el = document.getElementById(item.id);
        if (el && el.getBoundingClientRect().top <= threshold) {
          current = item.id;
        }
      }
      setActiveSectionId((prev) => (prev === current ? prev : current));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [activePro, proJumpItems]);

  const travelStops = useMemo(
    () => (activePro ? buildTravelLineStops(activePro.upcomingEvents, pubLocale) : []),
    [activePro, pubLocale],
  );

  const scrollToTravelEvent = (evId: string, anchorId: string) => {
    setActiveTravelEventId(evId);
    const el = document.getElementById(anchorId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
    window.setTimeout(() => {
      setActiveTravelEventId((curr) => (curr === evId ? null : curr));
    }, 2200);
  };

  const continentOptions = useMemo(() => {
    const counts = new Map<ContinentCode, number>();
    for (const p of allPros) {
      const seenForPro = new Set<ContinentCode>();
      for (const cc of p.countries) {
        const cont = resolveContinentCode(cc);
        if (cont) seenForPro.add(cont);
      }
      for (const cont of seenForPro) {
        counts.set(cont, (counts.get(cont) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([code, count]) => ({
        value: `${CONTINENT_FILTER_PREFIX}${code}`,
        code,
        count,
        label: getContinentLabel(code, pubLocale),
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, pubLocale));
  }, [allPros, pubLocale]);

  const countryOptions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of allPros) {
      for (const cc of p.countries) {
        if (!cc) continue;
        counts.set(cc, (counts.get(cc) || 0) + 1);
      }
    }
    return [...counts.entries()]
      .map(([code, count]) => ({
        code,
        count,
        label: getLocalizedCountryLabel(code, pubLocale),
      }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, pubLocale));
  }, [allPros, pubLocale]);

  const filteredPros = useMemo(() => {
    const q = normalizeProSearchText(searchQuery);
    const selectedContinent = countryFilter.startsWith(CONTINENT_FILTER_PREFIX)
      ? (countryFilter.slice(CONTINENT_FILTER_PREFIX.length) as ContinentCode)
      : null;

    const list = allPros.filter((p) => {
      if (filterTab === 'wsdc' && p.wsdcCount === 0) return false;
      if (filterTab === 'workshops' && p.workshopCount === 0) return false;
      if (selectedContinent) {
        if (!p.countries.some((cc) => resolveContinentCode(cc) === selectedContinent)) return false;
      } else if (countryFilter && !p.countries.includes(countryFilter)) {
        return false;
      }
      if (q && !p.searchText.includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'name') return a.name.localeCompare(b.name);
      if (sortMode === 'next') {
        const da = a.nextEvent?.datum || '9999-12-31';
        const db = b.nextEvent?.datum || '9999-12-31';
        return da.localeCompare(db) || b.eventCount - a.eventCount || a.name.localeCompare(b.name);
      }
      return b.eventCount - a.eventCount || a.name.localeCompare(b.name);
    });
  }, [allPros, filterTab, countryFilter, searchQuery, sortMode]);

  const totalTaggedEvents = useMemo(() => {
    const ids = new Set<string>();
    for (const p of allPros) {
      for (const ev of p.upcomingEvents) ids.add(ev.id);
    }
    return ids.size;
  }, [allPros]);

  const navigateToPro = (
    slug: string | null,
    quelle?: 'uebersicht' | 'partner' | 'lineup',
  ) => {
    setActiveSlug(slug);
    setCopiedLink(false);
    if (slug && slug !== activeSlug) {
      const targetPro = allPros.find((p) => p.slug === slug);
      trackUmamiEvent('Pro-Radar (Profil geöffnet)', {
        pro: targetPro?.name || slug,
        quelle: quelle ?? 'uebersicht',
        sprache: pubLocale,
      });
    }
    if (typeof window !== 'undefined') {
      const target = getProRadarLocalPath(slug || undefined, pubLocale);
      window.history.pushState(null, '', target);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleCopyShareLink = async (pro: ProSummary) => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}${getProRadarLocalPath(pro.slug, pubLocale)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      trackUmamiEvent('Pro-Profil Link geteilt', { pro: pro.name });
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Fallback: ignore if clipboard API unavailable
    }
  };

  const openEditModal = () => {
    setEditModalOpen(true);
    setEditSuccess(false);
    setEditSuccessNeedsConfirm(false);
    setEditError(null);
  };

  const isRemovalCategory = editCategory === 'remove';

  const handleSubmitEditRequest = async (e: Event) => {
    e.preventDefault();
    if (!activePro) return;
    setEditError(null);
    setEditSubmitting(true);
    try {
      const res = await fetch('/api/pro-edit-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          proSlug: activePro.slug,
          proName: activePro.name,
          category: editCategory,
          message: editMessage.trim(),
          sourceUrl: editSourceUrl.trim(),
          email: editEmail.trim(),
          hp: editHp,
          locale,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        needsConfirmation?: boolean;
      };
      if (!res.ok || !data.ok) {
        setEditError(
          data.error ||
            pickPublic(
              {
                de: 'Hinweis konnte nicht gesendet werden.',
                en: 'Could not send request.',
                fr: 'Impossible d’envoyer la demande.',
                pl: 'Nie udało się wysłać zgłoszenia.',
              },
              pubLocale,
            ),
        );
      } else {
        setEditSuccess(true);
        setEditSuccessNeedsConfirm(Boolean(data.needsConfirmation));
        setEditMessage('');
        setEditSourceUrl('');
        setEditEmail('');
        trackUmamiEvent('Pro-Korrekturvorschlag gesendet', {
          pro: activePro.name,
          category: editCategory,
        });
      }
    } catch {
      setEditError(
        pickPublic(
          {
            de: 'Netzwerkfehler — bitte erneut versuchen.',
            en: 'Network error — please try again.',
            fr: 'Erreur réseau — veuillez réessayer.',
            pl: 'Błąd sieci — spróbuj ponownie.',
          },
          pubLocale,
        ),
      );
    } finally {
      setEditSubmitting(false);
    }
  };

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const overviewPath = getProRadarLocalPath(undefined, pubLocale);

  return (
    <div class="min-h-screen flex flex-col">
      <Header
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenSubmitModal={() => setSubmitModalOpen(true)}
        isSubpage
      />

      <main class="flex-1">
        <section class="relative overflow-hidden bg-wcsNavy-150 dark:bg-wcsNavy-950/60 border-b border-wcsNavy-200 dark:border-slate-800/80">
          <div
            aria-hidden="true"
            class="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-wcsPink-500/20 blur-3xl"
          />
          <div class="relative max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9 space-y-5">
            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              class="flex flex-wrap items-center gap-2 text-xs font-semibold"
            >
              <a
                href={getLocalizedRoute('home', locale)}
                class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
              >
                {pickPublic(
                  { de: 'Startseite', en: 'Home', fr: 'Accueil', pl: 'Strona główna' },
                  pubLocale,
                )}
              </a>
              <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
              {activeSlug ? (
                <>
                  <a
                    href={overviewPath}
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToPro(null);
                    }}
                    class="text-wcsNavy-600 dark:text-slate-400 hover:text-wcsPink-500 transition-colors"
                  >
                    {pickPublic(
                      {
                        de: 'Pro- & Trainer-Radar',
                        en: 'Pros & Teachers',
                        fr: 'Pros & Enseignants',
                        pl: 'Pros i instruktorzy',
                      },
                      pubLocale,
                    )}
                  </a>
                  <span class="text-wcsNavy-400 dark:text-slate-600">/</span>
                  <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                    {activePro?.name || activeSlug}
                  </span>
                </>
              ) : (
                <span class="text-wcsPink-600 dark:text-wcsPink-400 font-bold">
                  {pickPublic(
                    {
                      de: 'Pro- & Trainer-Radar',
                      en: 'Pros & Teachers',
                      fr: 'Pros & Enseignants',
                      pl: 'Pros i instruktorzy',
                    },
                    pubLocale,
                  )}
                </span>
              )}
            </nav>

            {!activeSlug ? (
              <div class="space-y-4">
                <div class="space-y-2 max-w-3xl">
                  <h1 class="text-2xl sm:text-4xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight">
                    {pickPublic(
                      {
                        de: 'Pro- & Trainer-Radar',
                        en: 'Pro & Teacher Radar',
                        fr: 'Radar Pros & Enseignants',
                        pl: 'Radar Pros i instruktorów',
                      },
                      pubLocale,
                    )}
                  </h1>
                  <p class="text-sm sm:text-base text-wcsNavy-700 dark:text-slate-300 leading-relaxed">
                    {pickPublic(
                      {
                        de: `Finde kommende Workshops, Intensives & WSDC-Festivals nach Gast-Pro — ${allPros.length} Trainer:innen & Paare in ${totalTaggedEvents} Events.`,
                        en: `Find upcoming workshops, intensives & WSDC festivals by guest pro — ${allPros.length} pros & couples across ${totalTaggedEvents} events.`,
                        fr: `Trouvez les prochains workshops, intensifs et festivals WSDC par pro invité — ${allPros.length} pros & couples sur ${totalTaggedEvents} événements.`,
                        pl: `Znajdź nadchodzące warsztaty, intensywy i festiwale WSDC według zaproszonych prosów — ${allPros.length} prosów i par w ${totalTaggedEvents} wydarzeniach.`,
                      },
                      pubLocale,
                    )}
                  </p>
                  {ACTIVE_BRAND.id === 'sugarpush' && (
                    <a
                      href={getLocalizedRoute('wsdcProgression', locale)}
                      data-insights-link="pros"
                      onClick={() => trackUmamiEvent('Insights-Link', { quelle: 'Pros' })}
                      class="inline-flex flex-wrap items-center gap-2 mt-1 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/85 dark:bg-wcsNavy-800/85 border border-wcsNavy-200 dark:border-slate-700/80 text-wcsNavy-800 dark:text-slate-100 hover:border-wcsPink-500/70 hover:text-wcsPink-600 dark:hover:text-wcsPink-400 shadow-xs transition-colors"
                    >
                      <svg
                        class="w-3.5 h-3.5 text-wcsPink-500 dark:text-wcsPink-400 shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        stroke-width="2.2"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        aria-hidden="true"
                      >
                        <path d={INSIGHTS_CHART_ICON_PATH} />
                      </svg>
                      <span>
                        {pickPublic(
                          {
                            de: 'Data Story: Wie lange brauchen WCS-Pros bis All-Star? →',
                            en: 'Data Story: How long does it take WCS Pros to reach All-Star? →',
                            fr: 'Data Story : Combien de temps pour devenir All-Star ? →',
                            pl: 'Data Story: Ile zajmuje Prosom droga do All-Star? →',
                          },
                          pubLocale,
                        )}
                      </span>
                    </a>
                  )}
                </div>

                {/* Suche & Filter */}
                <div class="space-y-3">
                  <div class="relative max-w-2xl">
                    <svg
                      aria-hidden="true"
                      class="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-wcsPink-500 dark:text-wcsPink-400"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    >
                      <path d={SEARCH_ICON_PATH} />
                    </svg>
                    <input
                      type="search"
                      value={searchQuery}
                      onInput={(e) => setSearchQuery((e.target as HTMLInputElement).value)}
                      placeholder={pickPublic(
                        {
                          de: 'Nach Pro, Paar oder Stadt suchen (z. B. Lea Hörner, Maxence Martin)...',
                          en: 'Search by pro, couple, or city (e.g. Lea Hörner, Maxence Martin)...',
                          fr: 'Rechercher par pro, couple ou ville (ex. Maxence Martin)...',
                          pl: 'Szukaj po prosie, parze lub mieście (np. Maxence Martin)...',
                        },
                        pubLocale,
                      )}
                      aria-label={pickPublic(
                        {
                          de: 'Pros suchen',
                          en: 'Search pros',
                          fr: 'Rechercher des pros',
                          pl: 'Szukaj prosów',
                        },
                        pubLocale,
                      )}
                      class="w-full pl-10 pr-4 py-3 rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 dark:placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                    />
                  </div>

                  <div class="flex flex-wrap items-center justify-between gap-3">
                    <div class="flex flex-wrap items-center gap-2">
                      {(
                        [
                          {
                            id: 'all',
                            label: pickPublic(
                              {
                                de: `Alle (${allPros.length})`,
                                en: `All (${allPros.length})`,
                                fr: `Tous (${allPros.length})`,
                                pl: `Wszyscy (${allPros.length})`,
                              },
                              pubLocale,
                            ),
                          },
                          {
                            id: 'wsdc',
                            label: pickPublic(
                              {
                                de: 'WSDC-Festivals',
                                en: 'WSDC Festivals',
                                fr: 'Festivals WSDC',
                                pl: 'Festiwale WSDC',
                              },
                              pubLocale,
                            ),
                          },
                          {
                            id: 'workshops',
                            label: pickPublic(
                              {
                                de: 'Workshops',
                                en: 'Workshops',
                                fr: 'Workshops',
                                pl: 'Warsztaty',
                              },
                              pubLocale,
                            ),
                          },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setFilterTab(tab.id)}
                          class={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors border ${
                            filterTab === tab.id
                              ? 'bg-wcsPink-500 text-white border-wcsPink-500'
                              : 'bg-white/80 dark:bg-wcsNavy-800 text-wcsNavy-700 dark:text-slate-200 border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    <div class="flex flex-wrap items-center gap-3">
                      {(continentOptions.length > 0 || countryOptions.length > 0) && (
                        <label class="inline-flex items-center gap-2 text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                          <span class="sr-only">
                            {pickPublic(
                              {
                                de: 'Region oder Land:',
                                en: 'Region or country:',
                                fr: 'Région ou pays :',
                                pl: 'Region lub kraj:',
                              },
                              pubLocale,
                            )}
                          </span>
                          <select
                            value={countryFilter}
                            onChange={(e) => setCountryFilter((e.target as HTMLSelectElement).value)}
                            aria-label={pickPublic(
                              {
                                de: 'Nach Kontinent oder Land filtern',
                                en: 'Filter by continent or country',
                                fr: 'Filtrer par continent ou pays',
                                pl: 'Filtruj według kontynentu lub kraju',
                              },
                              pubLocale,
                            )}
                            class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-wcsPink-500/50"
                          >
                            <option value="">
                              {pickPublic(
                                {
                                  de: 'Alle Länder',
                                  en: 'All countries',
                                  fr: 'Tous les pays',
                                  pl: 'Wszystkie kraje',
                                },
                                pubLocale,
                              )}
                            </option>
                            {continentOptions.length > 0 && (
                              <optgroup
                                label={pickPublic(
                                  {
                                    de: 'Kontinente',
                                    en: 'Continents',
                                    fr: 'Continents',
                                    pl: 'Kontynenty',
                                  },
                                  pubLocale,
                                )}
                              >
                                {continentOptions.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label} ({opt.count})
                                  </option>
                                ))}
                              </optgroup>
                            )}
                            {countryOptions.length > 0 && (
                              <optgroup
                                label={pickPublic(
                                  {
                                    de: 'Länder',
                                    en: 'Countries',
                                    fr: 'Pays',
                                    pl: 'Kraje',
                                  },
                                  pubLocale,
                                )}
                              >
                                {countryOptions.map((opt) => (
                                  <option key={opt.code} value={opt.code}>
                                    {opt.label} ({opt.count})
                                  </option>
                                ))}
                              </optgroup>
                            )}
                          </select>
                        </label>
                      )}

                      <label class="inline-flex items-center gap-2 text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                        <span>
                          {pickPublic(
                            { de: 'Sortierung:', en: 'Sort:', fr: 'Trier :', pl: 'Sortuj:' },
                            pubLocale,
                          )}
                        </span>
                        <select
                          value={sortMode}
                          onChange={(e) =>
                            setSortMode((e.target as HTMLSelectElement).value as ProSortMode)
                          }
                          class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 text-xs font-semibold text-wcsNavy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-wcsPink-500/50"
                        >
                          <option value="count">
                            {pickPublic(
                              {
                                de: 'Meiste Termine',
                                en: 'Most events',
                                fr: 'Plus d’événements',
                                pl: 'Najwięcej wydarzeń',
                              },
                              pubLocale,
                            )}
                          </option>
                          <option value="next">
                            {pickPublic(
                              {
                                de: 'Nächster Termin',
                                en: 'Next upcoming',
                                fr: 'Prochain événement',
                                pl: 'Najbliższe wydarzenie',
                              },
                              pubLocale,
                            )}
                          </option>
                          <option value="name">
                            {pickPublic(
                              {
                                de: 'Name (A–Z)',
                                en: 'Name (A–Z)',
                                fr: 'Nom (A–Z)',
                                pl: 'Nazwa (A–Z)',
                              },
                              pubLocale,
                            )}
                          </option>
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            ) : activePro ? (
              /* Profil-Header */
              <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/95 border border-wcsNavy-200 dark:border-slate-700/80 shadow-sm p-5 sm:p-7 flex flex-col md:flex-row md:items-center justify-between gap-5">
                <div class="flex items-center gap-4 min-w-0">
                  <div
                    aria-hidden="true"
                    class={`w-16 h-16 sm:w-20 sm:h-20 rounded-full border-2 flex items-center justify-center text-xl sm:text-2xl font-extrabold shrink-0 ${getMonogramToneClass(activePro.slug)}`}
                  >
                    {activePro.initials}
                  </div>
                  <div class="min-w-0 space-y-1">
                    <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-wcsNavy-900 dark:text-white leading-tight truncate">
                      {activePro.name}
                    </h1>
                    {activeCuratedProfile &&
                      (isEn ? activeCuratedProfile.taglineEn : activeCuratedProfile.taglineDe) && (
                        <p class="text-xs sm:text-sm font-medium text-wcsPink-600 dark:text-wcsPink-400">
                          {isEn ? activeCuratedProfile.taglineEn : activeCuratedProfile.taglineDe}
                        </p>
                      )}
                    {(() => {
                      const wsdc = activeCuratedProfile?.wsdcSummary;
                      if (wsdc) {
                        const primDivLabel =
                          wsdc.primary.highestDivisionName || wsdc.primary.required || '';
                        if (!primDivLabel) return null;
                        const sec = wsdc.secondary;
                        const secDivLabel = sec
                          ? sec.highestDivisionName || sec.required || ''
                          : '';
                        return (
                          <button
                            type="button"
                            onClick={() => scrollToProSection('pro-wsdc')}
                            data-pro-detail-wsdc-badge="true"
                            title={pickPublic(
                              {
                                de: 'Zu WSDC-Punkten & Verlauf springen',
                                en: 'Jump to WSDC points & history',
                                fr: 'Aller aux points et à l’historique WSDC',
                                pl: 'Przejdź do punktów i historii WSDC',
                              },
                              pubLocale,
                            )}
                            class="block text-left space-y-1 pt-1 cursor-pointer hover:opacity-85 transition-opacity"
                          >
                            <div class="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                              <span
                                class={`px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold ${getWsdcDivisionBadgeClasses(wsdc.primary.highestDivision || wsdc.primary.required)}`}
                              >
                                {primDivLabel}
                              </span>
                              <span class="font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                                {formatWsdcPts(wsdc.primary.highestPoints)}
                              </span>
                              <span class="text-xs font-medium text-wcsNavy-500 dark:text-slate-400">
                                · {formatWsdcRoleLabel(wsdc.primaryRole, pubLocale)}
                              </span>
                            </div>
                            {sec && secDivLabel && (
                              <div class="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm">
                                <span
                                  class={`px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-semibold ${getWsdcDivisionBadgeClasses(sec.highestDivision || sec.required)}`}
                                >
                                  {secDivLabel}
                                </span>
                                <span class="font-semibold tabular-nums text-wcsNavy-700 dark:text-slate-200">
                                  {formatWsdcPts(sec.highestPoints)}
                                </span>
                                <span class="text-xs text-wcsNavy-500 dark:text-slate-400">
                                  · {formatWsdcRoleLabel(sec.role, pubLocale)}
                                </span>
                              </div>
                            )}
                          </button>
                        );
                      }
                      if (activeCuratedProfile?.wsdcDivision) {
                        return (
                          <div class="pt-1" data-pro-detail-wsdc-badge="true">
                            <span
                              class={`inline-block px-2.5 py-0.5 rounded-full text-[11px] sm:text-xs font-bold ${getWsdcDivisionBadgeClasses(activeCuratedProfile.wsdcDivision)}`}
                            >
                              {activeCuratedProfile.wsdcDivision}
                            </span>
                          </div>
                        );
                      }
                      return null;
                    })()}
                    <p class="text-xs sm:text-sm text-wcsNavy-600 dark:text-slate-300 pt-0.5">
                      {pickPublic(
                        {
                          de: `${activePro.eventCount} kommende ${activePro.eventCount === 1 ? 'Veranstaltung' : 'Termine'}`,
                          en: `${activePro.eventCount} upcoming ${activePro.eventCount === 1 ? 'event' : 'events'}`,
                          fr: `${activePro.eventCount} ${activePro.eventCount === 1 ? 'événement à venir' : 'événements à venir'}`,
                          pl: `${activePro.eventCount} ${activePro.eventCount === 1 ? 'nadchodzące wydarzenie' : 'nadchodzących wydarzeń'}`,
                        },
                        pubLocale,
                      )}
                      {activePro.countries.length > 0 && ` · ${activePro.countries.join(', ')}`}
                      {activePro.wsdcCount > 0 && ` · ${activePro.wsdcCount} WSDC`}
                    </p>
                  </div>
                </div>

                <div class="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={buildTrainerYoutubeSearchUrl(activePro.name)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() =>
                      trackUmamiEvent('Trainer-Video (YouTube)', { trainer: activePro.name })
                    }
                    class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-xs sm:text-sm font-bold transition-colors"
                  >
                    YouTube <span aria-hidden="true">↗</span>
                  </a>
                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(activePro)}
                      class="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60 text-xs sm:text-sm font-bold text-wcsNavy-800 dark:text-slate-100 transition-colors"
                    >
                      {copiedLink
                        ? pickPublic(
                            { de: 'Kopiert ✓', en: 'Copied ✓', fr: 'Copié ✓', pl: 'Skopiowano ✓' },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: 'Link teilen',
                              en: 'Share link',
                              fr: 'Partager le lien',
                              pl: 'Udostępnij link',
                            },
                            pubLocale,
                          )}
                    </button>
                    <button
                      type="button"
                      onClick={openEditModal}
                      class="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60 text-xs sm:text-sm font-semibold text-wcsNavy-700 dark:text-slate-200 transition-colors cursor-pointer"
                    >
                      {pickPublic(
                        {
                          de: 'Korrektur vorschlagen',
                          en: 'Suggest an edit',
                          fr: 'Suggérer une correction',
                          pl: 'Zaproponuj poprawkę',
                        },
                        pubLocale,
                      )}
                    </button>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        {!loading && !loadError && activePro && proJumpItems.length >= 2 && (
          <nav
            data-pro-section-nav="true"
            aria-label={pickPublic(
              {
                de: 'Abschnitte auf dieser Seite',
                en: 'On this page',
                fr: 'Sections de cette page',
                pl: 'Sekcje na tej stronie',
              },
              pubLocale,
            )}
            class="sticky top-16 sm:top-20 z-30 bg-wcsNavy-50/95 dark:bg-wcsNavy-900/95 backdrop-blur-sm border-b border-wcsNavy-200 dark:border-slate-800/80"
          >
            <div class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center gap-1 overflow-x-auto whitespace-nowrap">
              {proJumpItems.map((item) => {
                const isActive = activeSectionId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToProSection(item.id)}
                    aria-current={isActive ? 'location' : undefined}
                    class={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs transition-colors cursor-pointer shrink-0 ${
                      isActive
                        ? 'bg-wcsPink-500 text-white font-bold'
                        : 'font-semibold text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-200/60 dark:hover:bg-wcsNavy-800 hover:text-wcsNavy-900 dark:hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.count !== undefined && (
                      <span
                        class={`tabular-nums font-medium ${
                          isActive ? 'text-white/85' : 'text-wcsNavy-400 dark:text-slate-400'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* Hauptinhalt */}
        <section class="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-5">
          {confirmState !== 'idle' && (
            <div
              role="status"
              class={`rounded-2xl border p-4 flex items-start justify-between gap-3 text-sm ${
                confirmState === 'error'
                  ? 'bg-red-500/10 border-red-500/30 text-red-800 dark:text-red-200'
                  : confirmState === 'loading'
                    ? 'bg-sky-500/10 border-sky-500/30 text-sky-800 dark:text-sky-200'
                    : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800 dark:text-emerald-200'
              }`}
            >
              <span>
                {confirmState === 'loading'
                  ? pickPublic(
                      {
                        de: 'Bestätige deinen Löschantrag…',
                        en: 'Confirming your removal request…',
                        fr: 'Confirmation de votre demande de suppression…',
                        pl: 'Potwierdzanie wniosku o usunięcie…',
                      },
                      pubLocale,
                    )
                  : confirmMessage}
              </span>
              {confirmState !== 'loading' && (
                <button
                  type="button"
                  onClick={() => setConfirmState('idle')}
                  aria-label={pickPublic(
                    { de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' },
                    pubLocale,
                  )}
                  class="text-lg leading-none opacity-70 hover:opacity-100 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>
          )}
          {loading ? (
            <p class="text-sm text-wcsNavy-600 dark:text-slate-400">
              {pickPublic(
                {
                  de: 'Lade Pros & kommende Termine…',
                  en: 'Loading pros & upcoming events…',
                  fr: 'Chargement des pros et événements à venir…',
                  pl: 'Ładowanie prosów i nadchodzących wydarzeń…',
                },
                pubLocale,
              )}
            </p>
          ) : loadError ? (
            <div class="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 text-sm text-red-700 dark:text-red-300">
              {pickPublic(
                {
                  de: 'Termine konnten nicht geladen werden:',
                  en: 'Could not load events:',
                  fr: 'Impossible de charger les événements :',
                  pl: 'Nie udało się załadować wydarzeń:',
                },
                pubLocale,
              )}{' '}
              {loadError}
            </div>
          ) : activeSlug && !activePro ? (
            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700 p-6 sm:p-8 text-center space-y-3">
              <h2 class="text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Pro-Profil nicht gefunden',
                    en: 'Pro profile not found',
                    fr: 'Profil pro introuvable',
                    pl: 'Nie znaleziono profilu pro',
                  },
                  pubLocale,
                )}
              </h2>
              <p class="text-sm text-wcsNavy-600 dark:text-slate-300">
                {pickPublic(
                  {
                    de: 'Für diesen Namen sind aktuell keine kommenden Termine eingetragen.',
                    en: 'No upcoming events are currently listed for this name.',
                    fr: 'Aucun événement à venir n’est actuellement répertorié pour ce nom.',
                    pl: 'Obecnie brak nadchodzących wydarzeń dla tego nazwiska.',
                  },
                  pubLocale,
                )}
              </p>
              <button
                type="button"
                onClick={() => navigateToPro(null)}
                class="inline-flex items-center px-4 py-2 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-xs font-bold transition-colors"
              >
                {pickPublic(
                  {
                    de: '← Zurück zu allen Pros',
                    en: '← Back to all pros',
                    fr: '← Retour à tous les pros',
                    pl: '← Powrót do wszystkich prosów',
                  },
                  pubLocale,
                )}
              </button>
            </div>
          ) : activePro ? (
            /* Profil-Detailansicht */
            <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div class="lg:col-span-8 space-y-5">
                {hasAboutSection && activeCuratedProfile && (
                    <section
                      id="pro-about"
                      class="scroll-mt-32 sm:scroll-mt-36 rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-4"
                    >
                      <h2 class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                        {pickPublic(
                          {
                            de: `Über ${activePro.name}`,
                            en: `About ${activePro.name}`,
                            fr: `À propos de ${activePro.name}`,
                            pl: `O ${activePro.name}`,
                          },
                          pubLocale,
                        )}
                      </h2>
                      {(isEn ? activeCuratedProfile.bioEn : activeCuratedProfile.bioDe) && (
                        <p class="text-sm text-wcsNavy-700 dark:text-slate-200 leading-relaxed">
                          {isEn ? activeCuratedProfile.bioEn : activeCuratedProfile.bioDe}
                        </p>
                      )}
                      {activeCuratedProfile.teachingFocus &&
                        activeCuratedProfile.teachingFocus.length > 0 && (
                          <div class="flex flex-wrap items-center gap-1.5">
                            {activeCuratedProfile.teachingFocus.map((tag) => (
                              <span
                                key={tag}
                                class="px-2.5 py-1 rounded-full bg-wcsPink-500/10 text-wcsPink-700 dark:text-wcsPink-300 border border-wcsPink-500/25 text-[11px] font-bold"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}
                      {activeCuratedProfile.videoHighlights &&
                        activeCuratedProfile.videoHighlights.length > 0 && (
                          <div
                            class="space-y-2.5 pt-2 border-t border-wcsNavy-100 dark:border-slate-700/60"
                            data-pro-video-highlights="true"
                          >
                            <h3 class="text-xs font-extrabold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                              {pickPublic(
                                {
                                  de: 'YouTube-Highlights',
                                  en: 'YouTube highlights',
                                  fr: 'Sélection YouTube',
                                  pl: 'Polecane wideo na YouTube',
                                },
                                pubLocale,
                              )}
                            </h3>
                            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              {activeCuratedProfile.videoHighlights.map((vid, idx) => (
                                <ProVideoHighlightCard
                                  key={`${vid.url}-${idx}`}
                                  vid={vid}
                                  proSlug={activePro.slug}
                                  pubLocale={pubLocale}
                                />
                              ))}
                            </div>
                            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                              {pickPublic(
                                {
                                  de: 'Hinweis: Erst beim Klick auf ein Video wird eine Verbindung zu YouTube (youtube-nocookie.com) hergestellt.',
                                  en: 'Note: A connection to YouTube (youtube-nocookie.com) is only established after clicking a video.',
                                  fr: 'Remarque : la connexion à YouTube (youtube-nocookie.com) n’est établie qu’après un clic sur la vidéo.',
                                  pl: 'Uwaga: połączenie z YouTube (youtube-nocookie.com) jest nawiązywane dopiero po kliknięciu wideo.',
                                },
                                pubLocale,
                              )}
                            </p>
                          </div>
                        )}
                      {activeCuratedProfile.communityVoices &&
                        activeCuratedProfile.communityVoices.length > 0 && (
                          <div class="space-y-2.5 pt-2 border-t border-wcsNavy-100 dark:border-slate-700/60">
                            <h3 class="text-xs font-extrabold uppercase tracking-wider text-wcsNavy-500 dark:text-slate-400">
                              {pickPublic(
                                {
                                  de: 'Stimmen aus Workshops & Community',
                                  en: 'Community & workshop impressions',
                                  fr: 'Échos des workshops & de la communauté',
                                  pl: 'Wrażenia z warsztatów i społeczności',
                                },
                                pubLocale,
                              )}
                            </h3>
                            <ul class="space-y-2">
                              {activeCuratedProfile.communityVoices.map((voice, idx) => (
                                <li
                                  key={`${voice.sourceUrl}-${idx}`}
                                  class="rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/70 dark:border-slate-700/60 px-3.5 py-2.5 text-xs sm:text-sm text-wcsNavy-700 dark:text-slate-200 leading-relaxed"
                                >
                                  <span>{isEn ? voice.summaryEn : voice.summaryDe}</span>{' '}
                                  <a
                                    href={voice.sourceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    class="inline-flex items-center gap-0.5 text-wcsPink-600 dark:text-wcsPink-400 font-semibold hover:underline"
                                  >
                                    ({voice.sourceLabel} ↗)
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      {activeCuratedProfile.updatedAt && (
                        <p class="text-[11px] text-wcsNavy-400 dark:text-slate-500">
                          {pickPublic(
                            {
                              de: `Kuratierter Profiltext · Stand ${activeCuratedProfile.updatedAt}`,
                              en: `Curated profile · Updated ${activeCuratedProfile.updatedAt}`,
                              fr: `Profil vérifié · Mis à jour le ${activeCuratedProfile.updatedAt}`,
                              pl: `Profil opracowany · Stan na ${activeCuratedProfile.updatedAt}`,
                            },
                            pubLocale,
                          )}
                        </p>
                      )}
                    </section>
                  )}
                {hasPartnersSection && (
                    <section
                      id="pro-partners"
                      class="scroll-mt-32 sm:scroll-mt-36 rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 sm:p-5 space-y-3"
                    >
                      {activePro.teachingPartners.length > 0 && (
                        <div class={lineupPeers.length > 0 ? 'space-y-2 pb-3 border-b border-wcsNavy-200/80 dark:border-slate-700/80' : 'space-y-2'}>
                          <h2 class="flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white">
                            <svg
                              class="w-4 h-4 shrink-0 text-wcsPink-500"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              aria-hidden="true"
                            >
                              <path d={USERS_ICON_PATH} />
                            </svg>
                            <span>
                              {pickPublic(
                                {
                                  de: 'Unterrichtet zusammen mit',
                                  en: 'Teaching together with',
                                  fr: 'Enseigne avec',
                                  pl: 'Uczy razem z',
                                },
                                pubLocale,
                              )}
                            </span>
                          </h2>
                          <div class="flex flex-wrap gap-2">
                            {activePro.teachingPartners.slice(0, 8).map((partner) => (
                              <a
                                key={partner.slug}
                                href={getProRadarLocalPath(partner.slug, pubLocale)}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigateToPro(partner.slug, 'partner');
                                }}
                                class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-wcsPink-500/10 border border-wcsPink-500/35 hover:border-wcsPink-500 text-xs font-semibold text-wcsNavy-900 dark:text-white transition-colors"
                              >
                                <span>{partner.name}</span>
                                <span class="text-[10px] font-extrabold text-wcsPink-600 dark:text-wcsPink-400">
                                  {partner.count}×
                                </span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                      {lineupPeers.length > 0 && (
                        <div class="space-y-2">
                          <h2
                            class={
                              activePro.teachingPartners.length > 0
                                ? 'flex items-center gap-1.5 text-xs sm:text-sm font-bold text-wcsNavy-600 dark:text-slate-300'
                                : 'flex items-center gap-1.5 text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white'
                            }
                          >
                            <svg
                              class="w-4 h-4 shrink-0 text-wcsPink-500"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              stroke-width="2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                              aria-hidden="true"
                            >
                              <path d={CALENDAR_ICON_PATH} />
                            </svg>
                            <span>
                              {pickPublic(
                                {
                                  de: 'Häufig zusammen auf dem Lineup',
                                  en: 'Often on the same lineup',
                                  fr: 'Souvent sur le même lineup',
                                  pl: 'Często razem na lineupie',
                                },
                                pubLocale,
                              )}
                            </span>
                          </h2>
                          <div class="flex flex-wrap gap-2">
                            {lineupPeers.slice(0, 12).map((co) => (
                              <a
                                key={co.slug}
                                href={getProRadarLocalPath(co.slug, pubLocale)}
                                onClick={(e) => {
                                  e.preventDefault();
                                  navigateToPro(co.slug, 'lineup');
                                }}
                                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500 text-xs font-semibold text-wcsNavy-800 dark:text-slate-200 transition-colors"
                              >
                                <span>{co.name}</span>
                                <span class="text-[10px] font-bold text-wcsNavy-400 dark:text-slate-400">
                                  {co.count}
                                </span>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  )}
                {activeCuratedProfile?.wsdcSummary && (
                  <ProWsdcSection
                    id="pro-wsdc"
                    slug={activePro.slug}
                    summary={activeCuratedProfile.wsdcSummary}
                    events={events}
                    pubLocale={pubLocale}
                  />
                )}
                <section id="pro-events" class="scroll-mt-32 sm:scroll-mt-36 space-y-4">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h2 class="flex items-center gap-1.5 text-lg font-extrabold text-wcsNavy-900 dark:text-white">
                    <svg
                      class="w-4 h-4 shrink-0 text-wcsPink-500"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.1"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      aria-hidden="true"
                    >
                      <path d={LOCATION_PIN_INNER_PATH} />
                      <path d={LOCATION_PIN_OUTER_PATH} />
                    </svg>
                    <span>
                      {pickPublic(
                        {
                          de: `Kommende Termine (${activePro.upcomingEvents.length})`,
                          en: `Upcoming events (${activePro.upcomingEvents.length})`,
                          fr: `Événements à venir (${activePro.upcomingEvents.length})`,
                          pl: `Nadchodzące wydarzenia (${activePro.upcomingEvents.length})`,
                        },
                        pubLocale,
                      )}
                    </span>
                  </h2>
                  {travelStops.length >= 2 && activePro.countries.length > 1 && (
                    <span class="text-xs font-semibold text-wcsNavy-500 dark:text-slate-400">
                      {pickPublic(
                        {
                          de: `${activePro.countries.length} Länder`,
                          en: `${activePro.countries.length} countries`,
                          fr: `${activePro.countries.length} pays`,
                          pl: `${activePro.countries.length} krajów`,
                        },
                        pubLocale,
                      )}
                    </span>
                  )}
                </div>
                {activePro.upcomingEvents.length === 0 ? (
                  <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-800/70 border border-wcsNavy-200 dark:border-slate-700/80 p-5 text-sm text-wcsNavy-600 dark:text-slate-300">
                    {pickPublic(
                      {
                        de: `Aktuell sind keine kommenden Termine eingetragen. Sobald ein neues Event mit ${activePro.name} veröffentlicht wird, erscheint es hier automatisch.`,
                        en: `No upcoming events are currently listed. As soon as a new event featuring ${activePro.name} is published, it will appear here automatically.`,
                        fr: `Aucun événement à venir n’est actuellement répertorié. Dès qu’un nouvel événement avec ${activePro.name} est publié, il apparaîtra ici automatiquement.`,
                        pl: `Obecnie brak nadchodzących wydarzeń. Gdy tylko opublikowane zostanie nowe wydarzenie z udziałem ${activePro.name}, pojawi się ono tutaj automatycznie.`,
                      },
                      pubLocale,
                    )}
                  </div>
                ) : (
                <div class={travelStops.length >= 2 ? 'space-y-0' : 'space-y-3'}>
                  {travelStops.map((stop, idx) => {
                    const ev = stop.event;
                    const isNext = idx === 0;
                    const isLast = idx === travelStops.length - 1;
                    const isHighlighted = activeTravelEventId === ev.id;
                    const showRail = travelStops.length >= 2;
                    const detailPath = getEventDetailPath(ev, pubLocale);
                    const links = getEventLinks(ev);
                    const href = detailPath || getProEventExternalUrl(ev) || links.infoUrl;
                    const isExternal = !detailPath && Boolean(href);
                    const otherPros = activePro.coTeachers
                      .filter((c) => ev.trainer && ev.trainer.includes(c.name.split(' ')[0]))
                      .slice(0, 3);
                    const card = (
                      <article
                        id={stop.anchorId}
                        class={`scroll-mt-32 sm:scroll-mt-36 rounded-2xl bg-white dark:bg-wcsNavy-800/90 border transition-all p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isHighlighted
                            ? 'border-wcsPink-500 ring-2 ring-wcsPink-500/25'
                            : isNext && showRail
                              ? 'border-wcsPink-500/45 hover:border-wcsPink-500/70'
                              : 'border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/50'
                        }`}
                      >
                        <div class="space-y-1.5 min-w-0">
                          <div class="flex flex-wrap items-center gap-2 text-xs">
                            <span class="font-bold text-wcsPink-600 dark:text-wcsPink-400">
                              {formatEventDateDisplay(ev, locale)}
                            </span>
                            {isNext && showRail && (
                              <span class="text-[11px] font-bold text-wcsPink-600 dark:text-wcsPink-400">
                                {pickPublic(
                                  {
                                    de: 'Nächster Stopp',
                                    en: 'Next stop',
                                    fr: 'Prochaine étape',
                                    pl: 'Następny przystanek',
                                  },
                                  pubLocale,
                                )}
                              </span>
                            )}
                            {ev.wsdc ? (
                              <span class="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 font-bold text-[11px]">
                                ★ WSDC
                              </span>
                            ) : isProEvent(ev) ? (
                              <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 font-bold text-[11px]">
                                ★ Pro
                              </span>
                            ) : null}
                          </div>
                          <h3 class="text-base font-extrabold text-wcsNavy-900 dark:text-white leading-snug">
                            {href ? (
                              <a
                                href={href}
                                target={isExternal ? '_blank' : undefined}
                                rel={isExternal ? 'noopener noreferrer' : undefined}
                                class="hover:text-wcsPink-500 transition-colors"
                              >
                                {ev.titel}
                              </a>
                            ) : (
                              ev.titel
                            )}
                          </h3>
                          <p class="text-xs text-wcsNavy-600 dark:text-slate-300">
                            {[stop.city || ev.ort, stop.countryCode, ev.veranstalter]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                          {otherPros.length > 0 && (
                            <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                              {pickPublic(
                                { de: 'Mit:', en: 'With:', fr: 'Avec :', pl: 'Z:' },
                                pubLocale,
                              )}{' '}
                              {otherPros.map((o) => o.name).join(', ')}
                            </p>
                          )}
                        </div>

                        {href && (
                          <a
                            href={href}
                            target={isExternal ? '_blank' : undefined}
                            rel={isExternal ? 'noopener noreferrer' : undefined}
                            class="inline-flex items-center justify-center gap-1 px-3.5 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 hover:border-wcsPink-500/60 text-xs font-bold text-wcsNavy-800 dark:text-slate-100 shrink-0 transition-colors"
                          >
                            {pickPublic(
                              { de: 'Details', en: 'Details', fr: 'Détails', pl: 'Szczegóły' },
                              pubLocale,
                            )}{' '}
                            <span aria-hidden="true">{isExternal ? '↗' : '→'}</span>
                          </a>
                        )}
                      </article>
                    );

                    if (!showRail) return <div key={ev.id}>{card}</div>;

                    return (
                      <div
                        key={ev.id}
                        class="grid grid-cols-[88px_18px_1fr] sm:grid-cols-[136px_24px_1fr] gap-x-2 sm:gap-x-3 items-stretch"
                      >
                        <div class="py-3 text-right pr-0.5 min-w-0">
                          <div
                            class={`text-xs font-extrabold ${
                              isNext || isHighlighted
                                ? 'text-wcsPink-600 dark:text-wcsPink-400'
                                : 'text-wcsNavy-900 dark:text-white'
                            }`}
                          >
                            {stop.shortDate}
                          </div>
                          {(stop.city || stop.countryCode) && (
                            <div class="mt-0.5 flex flex-wrap items-center justify-end gap-1 text-[11px] text-wcsNavy-600 dark:text-slate-300">
                              {stop.city && (
                                <span class="truncate max-w-full font-medium">{stop.city}</span>
                              )}
                              {stop.countryCode && (
                                <span class="inline-flex items-center px-1 py-px rounded bg-wcsNavy-100 dark:bg-wcsNavy-900 border border-wcsNavy-200/80 dark:border-slate-700 font-mono text-[10px] font-bold text-wcsNavy-600 dark:text-slate-300">
                                  {stop.countryCode}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                        <div class="relative flex flex-col items-center" aria-hidden="true">
                          <div
                            class={`w-px flex-1 ${
                              idx === 0
                                ? 'bg-transparent'
                                : 'bg-wcsNavy-200 dark:bg-slate-700'
                            }`}
                          />
                          <div
                            class={`w-3.5 h-3.5 rounded-full shrink-0 border-2 transition-transform ${
                              isNext
                                ? 'bg-wcsPink-500 border-wcsPink-500 ring-4 ring-wcsPink-500/20'
                                : isHighlighted
                                  ? 'bg-wcsPink-500 border-wcsPink-500 scale-110 ring-4 ring-wcsPink-500/20'
                                  : ev.wsdc
                                    ? 'bg-white dark:bg-wcsNavy-900 border-wcsPink-500'
                                    : 'bg-white dark:bg-wcsNavy-900 border-wcsNavy-400 dark:border-slate-500'
                            }`}
                          />
                          <div
                            class={`w-px flex-1 ${
                              isLast
                                ? 'bg-transparent'
                                : 'bg-wcsNavy-200 dark:bg-slate-700'
                            }`}
                          />
                        </div>
                        <div class="py-1.5 min-w-0">
                          {stop.gapLabel && (
                            <div class="mb-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                              <svg
                                class={`w-3 h-3 shrink-0 ${
                                  stop.isCountryChange ? 'text-wcsPink-500' : 'text-wcsNavy-400 dark:text-slate-500'
                                }`}
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                stroke-width="2.2"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                aria-hidden="true"
                              >
                                <path d="M5 12h14" />
                                <path d="m12 5 7 7-7 7" />
                              </svg>
                              <span class="font-mono">{stop.gapLabel}</span>
                            </div>
                          )}
                          {card}
                        </div>
                      </div>
                    );
                  })}
                </div>
                )}
                </section>
              </div>

              <aside class="lg:col-span-4 space-y-4">
                {travelStops.length >= 2 && (
                  <nav
                    aria-label={pickPublic(
                      {
                        de: 'Reiseroute',
                        en: 'Travel route',
                        fr: 'Itinéraire',
                        pl: 'Trasa podróży',
                      },
                      pubLocale,
                    )}
                    class={`hidden lg:block lg:sticky ${proJumpItems.length >= 2 ? 'lg:top-36' : 'lg:top-24'} rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 p-4 space-y-3`}
                  >
                    <div class="flex items-center justify-between gap-2">
                      <h2 class="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-wcsPink-600 dark:text-wcsPink-400">
                        <svg
                          class="w-3.5 h-3.5 shrink-0 text-wcsPink-500"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          stroke-width="2.2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                          aria-hidden="true"
                        >
                          <path d={LOCATION_PIN_INNER_PATH} />
                          <path d={LOCATION_PIN_OUTER_PATH} />
                        </svg>
                        <span>
                          {pickPublic(
                            {
                              de: 'Reiseroute',
                              en: 'Travel route',
                              fr: 'Itinéraire',
                              pl: 'Trasa',
                            },
                            pubLocale,
                          )}
                        </span>
                      </h2>
                      <span class="text-[11px] font-semibold text-wcsNavy-500 dark:text-slate-400">
                        {travelStops.length}
                      </span>
                    </div>
                    <ol class="space-y-0">
                      {travelStops.map((stop, idx) => {
                        const isNext = idx === 0;
                        const isLast = idx === travelStops.length - 1;
                        const isHighlighted = activeTravelEventId === stop.event.id;
                        return (
                          <li key={stop.event.id}>
                            <button
                              type="button"
                              onClick={() => scrollToTravelEvent(stop.event.id, stop.anchorId)}
                              class={`w-full text-left flex items-stretch gap-2.5 rounded-lg px-1.5 transition-colors ${
                                isHighlighted
                                  ? 'bg-wcsPink-500/10'
                                  : 'hover:bg-wcsNavy-50 dark:hover:bg-wcsNavy-900/70'
                              }`}
                            >
                              <span class="flex flex-col items-center w-3 shrink-0" aria-hidden="true">
                                <span
                                  class={`w-px flex-1 ${
                                    idx === 0 ? 'bg-transparent' : 'bg-wcsNavy-200 dark:bg-slate-700'
                                  }`}
                                />
                                <span
                                  class={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                    isNext || isHighlighted
                                      ? 'bg-wcsPink-500 ring-4 ring-wcsPink-500/20'
                                      : stop.event.wsdc
                                        ? 'border-2 border-wcsPink-500 bg-white dark:bg-wcsNavy-900'
                                        : 'border-2 border-wcsNavy-400 dark:border-slate-500 bg-white dark:bg-wcsNavy-900'
                                  }`}
                                />
                                <span
                                  class={`w-px flex-1 ${
                                    isLast ? 'bg-transparent' : 'bg-wcsNavy-200 dark:bg-slate-700'
                                  }`}
                                />
                              </span>
                              <span class="py-1.5 min-w-0 flex-1">
                                <span class="flex items-center justify-between gap-2 text-xs">
                                  <span
                                    class={`font-bold ${
                                      isNext || isHighlighted
                                        ? 'text-wcsPink-600 dark:text-wcsPink-400'
                                        : 'text-wcsNavy-900 dark:text-white'
                                    }`}
                                  >
                                    {stop.shortDate}
                                  </span>
                                  {stop.countryCode && (
                                    <span class="font-mono text-[10px] font-bold text-wcsNavy-500 dark:text-slate-400">
                                      {stop.countryCode}
                                    </span>
                                  )}
                                </span>
                                <span class="block text-[11px] text-wcsNavy-600 dark:text-slate-300 truncate">
                                  {stop.city || stop.event.titel}
                                </span>
                              </span>
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </nav>
                )}
                <div class="rounded-2xl bg-wcsNavy-50 dark:bg-wcsNavy-900/70 border border-wcsNavy-200/80 dark:border-slate-700/70 p-4 text-xs text-wcsNavy-600 dark:text-slate-300 leading-relaxed space-y-2">
                  <p class="font-bold text-wcsNavy-900 dark:text-white">
                    {pickPublic(
                      {
                        de: 'Fehlt ein Termin oder Lineup?',
                        en: 'Missing an event or lineup?',
                        fr: 'Un événement ou un lineup manque ?',
                        pl: 'Brakuje wydarzenia lub lineupu?',
                      },
                      pubLocale,
                    )}
                  </p>
                  <p>
                    {pickPublic(
                      {
                        de: 'Melde einen Workshop oder ein Festival in Sekunden — Gast-Pros erscheinen direkt im Pro-Radar.',
                        en: 'Submit a workshop or festival in seconds — guest pros appear directly in the Pro Radar.',
                        fr: 'Ajoutez un workshop ou un festival en quelques secondes — les pros invités apparaissent directement dans le Radar.',
                        pl: 'Dodaj warsztaty lub festiwal w kilka sekund — zaproszeni prosi pojawią się od razu w Radarze.',
                      },
                      pubLocale,
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSubmitModalOpen(true)}
                    class="inline-flex items-center gap-1 text-wcsPink-600 dark:text-wcsPink-400 font-bold hover:underline"
                  >
                    {pickPublic(
                      {
                        de: 'Event melden →',
                        en: 'Submit event →',
                        fr: 'Ajouter un événement →',
                        pl: 'Dodaj wydarzenie →',
                      },
                      pubLocale,
                    )}
                  </button>
                </div>
              </aside>
            </div>
          ) : filteredPros.length === 0 ? (
            <div class="rounded-3xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700 p-8 text-center space-y-2">
              <p class="text-sm font-bold text-wcsNavy-900 dark:text-white">
                {pickPublic(
                  {
                    de: 'Keine passenden Pros gefunden.',
                    en: 'No matching pros found.',
                    fr: 'Aucun pro correspondant trouvé.',
                    pl: 'Nie znaleziono pasujących prosów.',
                  },
                  pubLocale,
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterTab('all');
                }}
                class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 hover:underline"
              >
                {pickPublic(
                  {
                    de: 'Filter zurücksetzen',
                    en: 'Reset filters',
                    fr: 'Réinitialiser les filtres',
                    pl: 'Resetuj filtry',
                  },
                  pubLocale,
                )}
              </button>
            </div>
          ) : (
            /* Übersichts-Grid */
            <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPros.map((pro) => (
                <a
                  key={pro.slug}
                  href={getProRadarLocalPath(pro.slug, pubLocale)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateToPro(pro.slug, 'uebersicht');
                  }}
                  class="group rounded-2xl bg-white dark:bg-wcsNavy-800/90 border border-wcsNavy-200 dark:border-slate-700/80 hover:border-wcsPink-500/60 p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div class="flex items-start gap-3.5 min-w-0">
                    <div
                      aria-hidden="true"
                      class={`w-11 h-11 rounded-full border flex items-center justify-center text-sm font-extrabold shrink-0 ${getMonogramToneClass(pro.slug)}`}
                    >
                      {pro.initials}
                    </div>
                    <div class="min-w-0 space-y-1">
                      <h2 class="text-sm sm:text-base font-extrabold text-wcsNavy-900 dark:text-white group-hover:text-wcsPink-500 transition-colors leading-snug">
                        {pro.name}
                      </h2>
                      {curatedProfiles[pro.slug] &&
                        (isEn
                          ? curatedProfiles[pro.slug].taglineEn
                          : curatedProfiles[pro.slug].taglineDe) && (
                          <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 line-clamp-1">
                            {isEn
                              ? curatedProfiles[pro.slug].taglineEn
                              : curatedProfiles[pro.slug].taglineDe}
                          </p>
                        )}
                      {(() => {
                        const wsdc = curatedProfiles[pro.slug]?.wsdcSummary;
                        if (!wsdc) return null;
                        const primDivLabel =
                          wsdc.primary.highestDivisionName || wsdc.primary.required || '';
                        if (!primDivLabel) return null;
                        const sec = wsdc.secondary;
                        const secDivLabel = sec
                          ? sec.highestDivisionName || sec.required || ''
                          : '';
                        return (
                          <div class="space-y-1 pt-1" data-pro-card-wsdc="true">
                            <div class="flex flex-wrap items-center gap-1.5 text-xs">
                              <span
                                class={`px-2 py-0.5 rounded-full text-[11px] font-bold ${getWsdcDivisionBadgeClasses(wsdc.primary.highestDivision || wsdc.primary.required)}`}
                              >
                                {primDivLabel}
                              </span>
                              <span class="text-xs font-extrabold tabular-nums text-wcsNavy-900 dark:text-white">
                                {formatWsdcPts(wsdc.primary.highestPoints)}
                              </span>
                              <span class="text-[11px] font-medium text-wcsNavy-500 dark:text-slate-400">
                                · {formatWsdcRoleLabel(wsdc.primaryRole, pubLocale)}
                              </span>
                            </div>
                            {sec && secDivLabel && (
                              <div class="flex flex-wrap items-center gap-1.5 text-xs">
                                <span
                                  class={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${getWsdcDivisionBadgeClasses(sec.highestDivision || sec.required)}`}
                                >
                                  {secDivLabel}
                                </span>
                                <span class="text-xs font-semibold tabular-nums text-wcsNavy-700 dark:text-slate-200">
                                  {formatWsdcPts(sec.highestPoints)}
                                </span>
                                <span class="text-[11px] text-wcsNavy-500 dark:text-slate-400">
                                  · {formatWsdcRoleLabel(sec.role, pubLocale)}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      <p class="text-xs font-semibold text-wcsNavy-600 dark:text-slate-300">
                        {pro.eventCount === 0
                          ? pickPublic(
                              {
                                de: 'Aktuell keine Termine',
                                en: 'No upcoming dates',
                                fr: 'Aucune date à venir',
                                pl: 'Brak nadchodzących terminów',
                              },
                              pubLocale,
                            )
                          : pickPublic(
                              {
                                de: `${pro.eventCount} kommende ${pro.eventCount === 1 ? 'Veranstaltung' : 'Termine'}`,
                                en: `${pro.eventCount} upcoming ${pro.eventCount === 1 ? 'event' : 'events'}`,
                                fr: `${pro.eventCount} ${pro.eventCount === 1 ? 'événement à venir' : 'événements à venir'}`,
                                pl: `${pro.eventCount} ${pro.eventCount === 1 ? 'nadchodzące wydarzenie' : 'nadchodzących wydarzeń'}`,
                              },
                              pubLocale,
                            )}
                      </p>
                      {pro.nextEvent && (
                        <p class="text-[11px] text-wcsNavy-500 dark:text-slate-400 truncate">
                          {pickPublic(
                            { de: 'Nächster:', en: 'Next:', fr: 'Prochain :', pl: 'Następny:' },
                            pubLocale,
                          )}{' '}
                          {formatEventDateDisplay(pro.nextEvent, locale)}
                          {pro.nextEvent.ort ? ` · ${pro.nextEvent.ort}` : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  <div class="flex items-center justify-between gap-2 pt-2 border-t border-wcsNavy-100 dark:border-slate-700/60">
                    <div class="flex flex-wrap items-center gap-1.5">
                      {!curatedProfiles[pro.slug]?.wsdcSummary &&
                        curatedProfiles[pro.slug]?.wsdcDivision === 'Champion' && (
                          <span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                            Champion
                          </span>
                        )}
                      {pro.wsdcCount > 0 && (
                        <span class="px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-700 dark:text-violet-300 text-[10px] font-bold">
                          WSDC
                        </span>
                      )}
                      {pro.proEventCount > 0 && (
                        <span class="px-2 py-0.5 rounded-full bg-teal-500/15 text-teal-700 dark:text-teal-300 text-[10px] font-bold">
                          Pro
                        </span>
                      )}
                      {pro.countries.slice(0, 3).map((code) => (
                        <span
                          key={code}
                          class="px-1.5 py-0.5 rounded bg-wcsNavy-100 dark:bg-wcsNavy-900 text-wcsNavy-600 dark:text-slate-300 text-[10px] font-bold"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                    <span class="text-xs font-bold text-wcsPink-600 dark:text-wcsPink-400 shrink-0 group-hover:translate-x-0.5 transition-transform">
                      {pickPublic(
                        { de: 'Termine →', en: 'View →', fr: 'Voir →', pl: 'Zobacz →' },
                        pubLocale,
                      )}
                    </span>
                  </div>
                </a>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />

      <SubmitEventModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
      />

      {editModalOpen && activePro && (
        <div
          class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pro-edit-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditModalOpen(false);
          }}
        >
          <div class="w-full max-w-md rounded-2xl bg-white dark:bg-wcsNavy-800 border border-wcsNavy-200 dark:border-slate-700 shadow-2xl p-5 sm:p-6 space-y-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="pro-edit-modal-title"
                  class="text-base sm:text-lg font-extrabold text-wcsNavy-900 dark:text-white"
                >
                  {pickPublic(
                    {
                      de: 'Korrektur vorschlagen',
                      en: 'Suggest an edit',
                      fr: 'Suggérer une correction',
                      pl: 'Zaproponuj poprawkę',
                    },
                    pubLocale,
                  )}
                </h2>
                <p class="text-xs text-wcsNavy-600 dark:text-slate-300 mt-0.5">
                  {activePro.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                aria-label={pickPublic(
                  { de: 'Schließen', en: 'Close', fr: 'Fermer', pl: 'Zamknij' },
                  pubLocale,
                )}
                class="text-wcsNavy-500 dark:text-slate-400 hover:text-wcsPink-500 text-lg leading-none px-1 cursor-pointer"
              >
                ×
              </button>
            </div>

            {editSuccess ? (
              <div class="space-y-4">
                <div class="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 text-sm text-emerald-800 dark:text-emerald-200">
                  {editSuccessNeedsConfirm
                    ? pickPublic(
                        {
                          de: 'Fast geschafft! Bitte prüfe dein Postfach (auch den Spam-Ordner) und klicke innerhalb von 48 Stunden auf den Bestätigungslink. Erst danach erhalten wir deinen Löschantrag zur Prüfung.',
                          en: 'Almost done! Please check your email inbox (including spam) and click the confirmation link within 48 hours. Only after confirmation will we review your removal request.',
                          fr: 'Presque fini ! Veuillez vérifier votre boîte mail (et les spams) et cliquer sur le lien de confirmation dans les 48 heures. Nous examinerons votre demande uniquement après confirmation.',
                          pl: 'Prawie gotowe! Sprawdź skrzynkę e-mail (również spam) i kliknij link potwierdzający w ciągu 48 godzin. Dopiero po potwierdzeniu rozpatrzymy Twój wniosek o usunięcie.',
                        },
                        pubLocale,
                      )
                    : pickPublic(
                        {
                          de: 'Vielen Dank! Dein Hinweis wurde vertraulich zur Prüfung versendet.',
                          en: 'Thank you! Your suggestion has been sent privately for review.',
                          fr: 'Merci ! Votre suggestion a été envoyée de manière confidentielle pour vérification.',
                          pl: 'Dziękujemy! Twoja propozycja została wysłana prywatnie do weryfikacji.',
                        },
                        pubLocale,
                      )}
                </div>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  class="w-full py-2.5 rounded-xl bg-wcsPink-500 hover:bg-wcsPink-600 text-white text-sm font-bold transition-colors cursor-pointer"
                >
                  {pickPublic(
                    { de: 'Fertig', en: 'Done', fr: 'Terminé', pl: 'Gotowe' },
                    pubLocale,
                  )}
                </button>
              </div>
            ) : (
              <form class="space-y-3" onSubmit={handleSubmitEditRequest}>
                <input
                  type="text"
                  name="website_hp"
                  value={editHp}
                  onInput={(e) => setEditHp((e.target as HTMLInputElement).value)}
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  class="hidden"
                />
                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {pickPublic(
                      {
                        de: 'Was soll angepasst werden?',
                        en: 'What should be updated?',
                        fr: 'Que faut-il modifier ?',
                        pl: 'Co należy zaktualizować?',
                      },
                      pubLocale,
                    )}
                  </span>
                  <select
                    value={editCategory}
                    onChange={(e) =>
                      setEditCategory(
                        (e.target as HTMLSelectElement).value as
                          | 'division'
                          | 'bio'
                          | 'homeBase'
                          | 'source'
                          | 'other'
                          | 'remove',
                      )
                    }
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  >
                    <option value="division">
                      {pickPublic(
                        {
                          de: 'WSDC-Division',
                          en: 'WSDC Division',
                          fr: 'Division WSDC',
                          pl: 'Dywizja WSDC',
                        },
                        pubLocale,
                      )}
                    </option>
                    <option value="bio">
                      {pickPublic(
                        {
                          de: 'Bio / Tagline / Fokus',
                          en: 'Bio / tagline / focus',
                          fr: 'Bio / slogan / spécialité',
                          pl: 'Bio / opis / specjalizacja',
                        },
                        pubLocale,
                      )}
                    </option>
                    <option value="homeBase">
                      {pickPublic(
                        {
                          de: 'Heimatbasis / Tanzschule',
                          en: 'Home base / studio',
                          fr: 'Ville / école de danse',
                          pl: 'Miasto / szkoła tańca',
                        },
                        pubLocale,
                      )}
                    </option>
                    <option value="source">
                      {pickPublic(
                        {
                          de: 'Quelle / Link',
                          en: 'Source / link',
                          fr: 'Source / lien',
                          pl: 'Źródło / link',
                        },
                        pubLocale,
                      )}
                    </option>
                    <option value="other">
                      {pickPublic(
                        { de: 'Sonstiges', en: 'Other', fr: 'Autre', pl: 'Inne' },
                        pubLocale,
                      )}
                    </option>
                    <option value="remove">
                      {pickPublic(
                        {
                          de: 'Profil entfernen / löschen',
                          en: 'Request profile removal',
                          fr: 'Demander la suppression du profil',
                          pl: 'Zgłoś usunięcie profilu',
                        },
                        pubLocale,
                      )}
                    </option>
                  </select>
                </label>

                {isRemovalCategory && (
                  <div class="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 text-xs text-amber-900 dark:text-amber-200 leading-relaxed space-y-1.5">
                    <p>
                      {pickPublic(
                        {
                          de: 'Wir prüfen Löschanträge manuell und schicken dir zuerst einen Bestätigungslink per E-Mail (Double-Opt-In). Kuratierte Profildaten werden nach Prüfung entfernt.',
                          en: 'We review removal requests manually and send you a confirmation email first (double opt-in). Curated profile details are removed after review; event lineups remain unchanged unless noted.',
                          fr: 'Nous examinons les demandes de suppression manuellement et envoyons d’abord un e-mail de confirmation (double opt-in). Les informations du profil sont supprimées après vérification.',
                          pl: 'Wnioski o usunięcie sprawdzamy ręcznie i najpierw wysyłamy link potwierdzający e-mailem (double opt-in). Dane profilu usuwamy po weryfikacji.',
                        },
                        pubLocale,
                      )}
                    </p>
                    <p class="opacity-90">
                      {pickPublic(
                        {
                          de: 'Tipp: Falls du keine E-Mail deiner Website oder Tanzschule nutzt, gib kurz einen Link zu deinem Instagram- oder Web-Profil an, damit wir die Anfrage eindeutig zuordnen können.',
                          en: 'Tip: If you are not using an email from your website or studio, add a link to your Instagram or web profile so we can verify your request easily.',
                          fr: 'Astuce : si vous n’utilisez pas l’e-mail de votre site ou studio, ajoutez un lien vers votre profil Instagram ou web pour faciliter la vérification.',
                          pl: 'Wskazówka: jeśli nie używasz e-maila ze swojej strony lub szkoły tańca, dodaj link do profilu na Instagramie lub strony, aby ułatwić weryfikację.',
                        },
                        pubLocale,
                      )}
                    </p>
                  </div>
                )}

                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {isRemovalCategory
                      ? pickPublic(
                          {
                            de: 'Begründung / Kommentar *',
                            en: 'Reason / comment *',
                            fr: 'Motif / commentaire *',
                            pl: 'Powód / komentarz *',
                          },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: 'Dein Hinweis / Korrektur *',
                            en: 'Your correction or note *',
                            fr: 'Votre correction ou remarque *',
                            pl: 'Twoja poprawka lub uwaga *',
                          },
                          pubLocale,
                        )}
                  </span>
                  <textarea
                    required
                    minLength={8}
                    maxLength={1500}
                    rows={4}
                    value={editMessage}
                    onInput={(e) => setEditMessage((e.target as HTMLTextAreaElement).value)}
                    placeholder={
                      isRemovalCategory
                        ? pickPublic(
                            {
                              de: 'z. B. Bitte mein Profil aus dem Pro-Radar entfernen, oder Fehler/Duplikat…',
                              en: 'e.g. Please remove my profile from the Pro Radar, or duplicate/typo…',
                              fr: 'ex. Veuillez retirer mon profil du Radar, ou doublon/erreur…',
                              pl: 'np. Proszę usunąć mój profil z Radaru, albo duplikat/błąd…',
                            },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: 'z. B. Richtige Division ist Advanced, oder aktualisierte Tanzschule…',
                              en: 'e.g. Correct division is Advanced, or updated studio bio...',
                              fr: 'ex. La bonne division est Advanced, ou école mise à jour…',
                              pl: 'np. Prawidłowa dywizja to Advanced, albo zaktualizowana szkoła…',
                            },
                            pubLocale,
                          )
                    }
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  />
                </label>

                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {isRemovalCategory
                      ? pickPublic(
                          {
                            de: 'Website / Instagram zur Verifizierung (optional)',
                            en: 'Website / Instagram for verification (optional)',
                            fr: 'Site web / Instagram pour vérification (optionnel)',
                            pl: 'Strona / Instagram do weryfikacji (opcjonalnie)',
                          },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: 'Quellen-URL (optional)',
                            en: 'Source URL (optional)',
                            fr: 'URL de source (optionnel)',
                            pl: 'Link do źródła (opcjonalnie)',
                          },
                          pubLocale,
                        )}
                  </span>
                  <input
                    type="url"
                    value={editSourceUrl}
                    onInput={(e) => setEditSourceUrl((e.target as HTMLInputElement).value)}
                    placeholder="https://..."
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  />
                </label>

                <label class="block space-y-1 text-xs font-bold text-wcsNavy-700 dark:text-slate-200">
                  <span>
                    {isRemovalCategory
                      ? pickPublic(
                          {
                            de: 'Deine E-Mail (Pflicht für Bestätigungslink) *',
                            en: 'Your email (required for confirmation link) *',
                            fr: 'Votre e-mail (requis pour le lien de confirmation) *',
                            pl: 'Twój e-mail (wymagany do linku potwierdzającego) *',
                          },
                          pubLocale,
                        )
                      : pickPublic(
                          {
                            de: 'Deine E-Mail für Rückfragen (optional)',
                            en: 'Your email for replies (optional)',
                            fr: 'Votre e-mail pour réponse (optionnel)',
                            pl: 'Twój e-mail do kontaktu (opcjonalnie)',
                          },
                          pubLocale,
                        )}
                  </span>
                  <input
                    type="email"
                    required={isRemovalCategory}
                    value={editEmail}
                    onInput={(e) => setEditEmail((e.target as HTMLInputElement).value)}
                    placeholder="name@example.com"
                    class="w-full px-3 py-2 rounded-xl bg-wcsNavy-50 dark:bg-wcsNavy-900 border border-wcsNavy-200 dark:border-slate-700 text-sm text-wcsNavy-900 dark:text-white placeholder:text-wcsNavy-400 focus:outline-none focus:ring-2 focus:ring-wcsPink-500/60"
                  />
                </label>

                {editError && (
                  <p class="text-xs font-semibold text-red-600 dark:text-red-400">{editError}</p>
                )}

                <div class="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    class="px-3.5 py-2 rounded-xl text-xs font-semibold text-wcsNavy-600 dark:text-slate-300 hover:bg-wcsNavy-100 dark:hover:bg-wcsNavy-700 cursor-pointer"
                  >
                    {pickPublic(
                      { de: 'Abbrechen', en: 'Cancel', fr: 'Annuler', pl: 'Anuluj' },
                      pubLocale,
                    )}
                  </button>
                  <button
                    type="submit"
                    disabled={editSubmitting}
                    class={`px-4 py-2 rounded-xl disabled:opacity-60 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                      isRemovalCategory
                        ? 'bg-rose-600 hover:bg-rose-700'
                        : 'bg-wcsPink-500 hover:bg-wcsPink-600'
                    }`}
                  >
                    {editSubmitting
                      ? pickPublic(
                          { de: 'Sende…', en: 'Sending…', fr: 'Envoi…', pl: 'Wysyłanie…' },
                          pubLocale,
                        )
                      : isRemovalCategory
                        ? pickPublic(
                            {
                              de: 'Löschung beantragen',
                              en: 'Request removal',
                              fr: 'Demander la suppression',
                              pl: 'Zgłoś usunięcie',
                            },
                            pubLocale,
                          )
                        : pickPublic(
                            {
                              de: 'Hinweis senden',
                              en: 'Send suggestion',
                              fr: 'Envoyer la suggestion',
                              pl: 'Wyślij propozycję',
                            },
                            pubLocale,
                          )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
