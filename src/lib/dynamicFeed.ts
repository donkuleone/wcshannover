import { getContinentLabel, type ContinentCode } from './geo.ts';
import { getCountryName, type Locale } from './i18n.ts';
import {
  getAreaScopeFullLabel,
  isAreaScope,
  isNoKursCategories,
  parseContinentFilterKey,
  readPlannerFilterFromSearch,
  type PlannerCategory,
  type PlannerFilterState,
} from './plannerFilter.ts';

export interface DynamicFeedUrls {
  queryString: string;
  httpsUrl: string;
  webcalUrl: string;
  googleUrl: string;
}

export interface DynamicFeedDescription {
  calendarName: string;
  description: string;
  summaryLabel: string;
}

const CATEGORY_LABELS: Record<PlannerCategory, { de: string; en: string }> = {
  party: { de: 'Partys & Socials', en: 'Parties & Socials' },
  kurs: { de: 'Kurse', en: 'Classes' },
  workshop: { de: 'Workshops', en: 'Workshops' },
  sonstiges: { de: 'Sonstiges', en: 'Other' },
};

const UMLAUT_CITY_LABELS: Record<string, string> = {
  zuerich: 'Zürich',
  muenchen: 'München',
  koeln: 'Köln',
  duesseldorf: 'Düsseldorf',
  nuernberg: 'Nürnberg',
  goettingen: 'Göttingen',
  muenster: 'Münster',
  wuerzburg: 'Würzburg',
  luebeck: 'Lübeck',
  osnabrueck: 'Osnabrück',
  saarbruecken: 'Saarbrücken',
  bruessel: 'Brüssel',
};

function formatCityLabel(cityKey: string): string {
  const normalized = cityKey.trim().toLowerCase();
  if (UMLAUT_CITY_LABELS[normalized]) return UMLAUT_CITY_LABELS[normalized];
  return cityKey
    .split(/[\s_-]+/)
    .filter(Boolean)
    .map((part) => {
      const lower = part.toLowerCase();
      return UMLAUT_CITY_LABELS[lower] ?? part.charAt(0).toUpperCase() + part.slice(1);
    })
    .join(' ');
}

/**
 * Serialisiert den aktuellen Filterzustand vollständig & deterministisch für /api/feed.ics.
 * Bewusst explizit (ohne implizite Brand-Defaults), damit abonnierte Kalender-URLs
 * stabil bleiben, auch wenn sich die UI-Startwerte später ändern.
 * `selectedDate` wird bewusst ausgelassen, da Abo-Feeds dauerhafte Zeitreihen sind.
 */
export function buildDynamicFeedSearch(
  state: PlannerFilterState,
  options?: { locale?: Locale },
): string {
  const params = new URLSearchParams();

  if (state.categories.length === 0) {
    params.set('cats', 'all');
  } else if (isNoKursCategories(state.categories)) {
    params.set('cats', 'no-kurs');
  } else {
    params.set('cats', state.categories.join(','));
  }

  if (state.homeCity) {
    params.set('home', state.homeCity);
  }
  params.set('reg', state.regionalScope);
  params.set('pro', state.proScope);
  params.set('wsdc', state.wsdcScope);

  if (state.country && state.country !== 'all') {
    params.set(
      'country',
      parseContinentFilterKey(state.country) ? state.country.toLowerCase() : state.country.toUpperCase(),
    );
  }
  if (state.city && state.city !== 'all') {
    params.set('city', state.city);
  }
  if (state.maxRadius !== null && Number.isFinite(state.maxRadius)) {
    params.set('radius', String(Math.round(state.maxRadius)));
  }
  if (state.club && state.club !== 'all') {
    params.set('club', state.club);
  }
  if (state.search.trim()) {
    params.set('q', state.search.trim());
  }
  if (options?.locale === 'de' || options?.locale === 'en') {
    params.set('lang', options.locale);
  }

  return params.toString();
}

/**
 * Parst Query-Parameter für GET /api/feed.ics in einen vollständigen PlannerFilterState.
 */
export function parseDynamicFeedFilter(
  searchParams: URLSearchParams,
  brandId: 'hannover' | 'sugarpush',
): PlannerFilterState {
  const hasExplicitArea =
    ['reg', 'pro', 'wsdc'].some((k) => {
      const v = searchParams.get(k);
      return Boolean(v && isAreaScope(v));
    }) || searchParams.get('home') === 'none';
  const fallback: Partial<PlannerFilterState> = {
    homeCity: brandId === 'sugarpush' ? (hasExplicitArea ? '' : 'berlin') : 'hannover',
    regionalScope: brandId === 'sugarpush' && hasExplicitArea ? 'off' : 'local',
    proScope: brandId === 'sugarpush' && hasExplicitArea ? 'all' : 'region',
    wsdcScope: brandId === 'sugarpush' && hasExplicitArea ? 'all' : 'region',
    selectedDate: null,
  };
  const parsed = readPlannerFilterFromSearch(searchParams.toString(), fallback);
  return { ...parsed, selectedDate: null };
}

/**
 * Baut HTTPS-, webcal://- und Google-Kalender-URLs für den dynamischen Abo-Feed.
 */
export function buildDynamicFeedUrls(
  baseOrigin: string,
  state: PlannerFilterState,
  locale: Locale,
): DynamicFeedUrls {
  const normalizedOrigin = baseOrigin.replace(/\/$/, '');
  const queryString = buildDynamicFeedSearch(state, { locale });
  const httpsUrl = `${normalizedOrigin}/api/feed.ics${queryString ? `?${queryString}` : ''}`;
  const webcalUrl = httpsUrl.replace(/^https?:\/\//i, 'webcal://');
  const googleUrl = `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl)}`;
  return { queryString, httpsUrl, webcalUrl, googleUrl };
}

/**
 * Erzeugt lesbare Namen & Beschreibungen für Kalender-App und Modal (DE/EN).
 */
export function describeDynamicFeed(
  state: PlannerFilterState,
  locale: Locale,
  brandTitle = 'Sugar Push',
  labels?: { homeCityLabel?: string; cityLabel?: string },
): DynamicFeedDescription {
  const parts: string[] = [];

  if (state.country && state.country !== 'all') {
    const contCode = parseContinentFilterKey(state.country);
    parts.push(
      contCode
        ? getContinentLabel(contCode as ContinentCode, locale)
        : getCountryName(state.country, locale),
    );
  }
  if (state.city && state.city !== 'all') {
    parts.push(labels?.cityLabel || formatCityLabel(state.city));
  } else if (isAreaScope(state.regionalScope)) {
    parts.push(`Socials (${getAreaScopeFullLabel(state.regionalScope, locale)})`);
  } else if (state.regionalScope === 'country') {
    parts.push(locale === 'en' ? 'Socials (country)' : 'Socials (Land)');
  } else if (state.regionalScope !== 'off' && state.regionalScope !== 'all') {
    const cityLabel = labels?.homeCityLabel || formatCityLabel(state.homeCity || 'hannover');
    const radiusSuffix =
      state.regionalScope === 'local'
        ? ' +15 km'
        : state.regionalScope === 'region'
          ? ' ≤175 km'
          : ` ≤${state.regionalScope} km`;
    parts.push(`${cityLabel}${radiusSuffix}`);
  } else if (state.regionalScope === 'all') {
    parts.push(locale === 'en' ? 'All socials' : 'Alle Socials');
  }

  if (state.wsdcScope !== 'off') {
    if (isAreaScope(state.wsdcScope)) {
      parts.push(`WSDC ${getAreaScopeFullLabel(state.wsdcScope, locale)}`);
    } else if (state.wsdcScope === 'region') {
      parts.push(locale === 'en' ? 'WSDC nearby' : 'WSDC Region');
    } else if (state.wsdcScope === 'country') {
      parts.push(locale === 'en' ? 'WSDC country' : 'WSDC Land');
    } else if (state.wsdcScope === 'continent') {
      parts.push(locale === 'en' ? 'WSDC continent' : 'WSDC Kontinent');
    } else {
      parts.push(locale === 'en' ? 'WSDC Worldwide' : 'WSDC weltweit');
    }
  }

  if (state.proScope !== 'off') {
    if (isAreaScope(state.proScope)) {
      parts.push(`Pro ${getAreaScopeFullLabel(state.proScope, locale)}`);
    } else if (state.proScope === 'region') {
      parts.push(locale === 'en' ? 'Pro nearby' : 'Pro Region');
    } else if (state.proScope === 'country') {
      parts.push(locale === 'en' ? 'Pro country' : 'Pro Land');
    } else if (state.proScope === 'continent') {
      parts.push(locale === 'en' ? 'Pro continent' : 'Pro Kontinent');
    } else {
      parts.push(locale === 'en' ? 'Pro Worldwide' : 'Pro weltweit');
    }
  }

  if (state.categories.length > 0 && !isNoKursCategories(state.categories)) {
    parts.push(state.categories.map((c) => CATEGORY_LABELS[c][locale]).join(', '));
  } else if (isNoKursCategories(state.categories)) {
    parts.push(locale === 'en' ? 'No classes' : 'Ohne Kurse');
  }

  if (state.maxRadius !== null && Number.isFinite(state.maxRadius)) {
    parts.push(`max. ${Math.round(state.maxRadius)} km`);
  }
  if (state.club && state.club !== 'all') {
    parts.push(state.club);
  }
  if (state.search.trim()) {
    parts.push(`"${state.search.trim()}"`);
  }

  const summaryLabel =
    parts.length > 0
      ? parts.join(' · ')
      : locale === 'en'
        ? 'All matching events'
        : 'Alle passenden Termine';

  const calendarName = `${brandTitle} – ${summaryLabel}`;
  const description =
    locale === 'en'
      ? `Live West Coast Swing calendar subscription (${summaryLabel}). Updates automatically via ${brandTitle}.`
      : `Dynamisches West-Coast-Swing-Kalender-Abo (${summaryLabel}). Aktualisiert sich automatisch über ${brandTitle}.`;

  return { calendarName, description, summaryLabel };
}
