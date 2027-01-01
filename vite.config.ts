import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { buildUmamiScriptTag } from './src/lib/analytics.ts';
import {
  CALENDAR_FEEDS,
  buildAllCalendarFeeds,
  buildCalendarFeedIcs,
  buildMultiEventIcsContent,
} from './src/lib/calendarFeeds.ts';
import { ACTIVE_BRAND, getLocalizedClaim } from './src/lib/config.ts';
import { formatEventDateDisplay, getEventLinks } from './src/lib/events.ts';
import {
  buildEventDetailRenderContext,
  getEventDetailSharedCss,
  getEventDetailSharedScript,
  renderStaticEventDetailHtml,
} from './src/lib/eventPageTemplate.ts';
import { renderAboutStaticMainHtml } from './src/lib/aboutCopy.ts';
import {
  buildBoardLandingFaqJsonLd,
  renderBoardLandingStaticMainHtml,
} from './src/lib/boardLandingCopy.ts';
import { isRegionalEvent } from './src/lib/filter.ts';
import { renderForOrganizersStaticMainHtml } from './src/lib/forOrganizersCopy.ts';
import { getLocalizedRoute, t, type Locale, type PublicLocale } from './src/lib/i18n.ts';
import { groupNetworkLinksBySection, NETWORK_LINKS } from './src/lib/network.ts';
import { aggregateRegionalOrganizers } from './src/lib/organizers.ts';
import {
  aggregatePros,
  getProRadarLocalPath,
  mergeCuratedPros,
  type ProCuratedProfile,
  type ProProfilesPayload,
  type ProSummary,
} from './src/lib/pros.ts';
import {
  buildProFallbackDescription,
  buildProIndexJsonLd,
  buildProIndexStaticHtml,
  buildProProfileJsonLd,
  buildProProfileStaticHtml,
  isProProfileIndexable,
  type ProProfileTranslationEntry,
  type ProSsgLocale,
} from './src/lib/proSsg.ts';
import {
  findCityLandingForEvent,
  findWsdcCountryLandingForEvent,
  getCityLandingLocales,
  getCityLandingPath,
  getWsdcCountryLandingLocales,
  getWsdcCountryLandingPath,
  renderLandingPageHtml,
  selectCityLandingPages,
  selectWsdcCountryLandingPages,
} from './src/lib/landingPages.ts';
import {
  buildEventSlug,
  buildHomepageEventsJsonLd,
  buildSitemapXml,
  buildWsdcTimelineJsonLd,
  fitSeoTitle,
  getEventDetailPath,
  getEventGeneratedLocales,
  hasEventDetailPage,
  isIndexableEventPage,
  type SitemapExtraEntry,
} from './src/lib/seo.ts';
import {
  buildBrandEventRedirectLines,
  type EventSlugRedirectsPayload,
} from './src/lib/eventSlugRedirects.ts';
import {
  DEFAULT_TIMELINE_FILTER,
  filterTimelineEvents,
  groupTimelineEventsByMonth,
} from './src/lib/timeline.ts';
import {
  EXTRA_SEO_CORE_ROUTES,
  buildSugarPushCoreRouteAlternates,
  buildSugarPushEventAlternates,
  getSugarPushEventLocales,
  renderExtraLocaleCorePageHtml,
  renderExtraLocaleEventDetailHtml,
  type ExtraSeoLocale,
} from './src/lib/multilangPages.ts';
import { SUGARPUSH_MULTILANG_ROUTE_SLUGS, getLocalizedRoute } from './src/lib/i18n.ts';
import {
  applyEventTranslation,
  type EventTranslationFields,
  type TranslationsPayload,
} from './src/lib/translations.ts';
import type { EventsPayload, WcsEvent } from './src/lib/types.ts';
import type { WsdcHistoryPayload } from './src/lib/wsdcPoints.ts';
import {
  computeWsdcProgressionInsights,
  type WsdcProgressionInsights,
} from './src/lib/wsdcInsights.ts';
import type { WsdcCommunityInsightsPayload } from './src/lib/wsdcCommunityInsights.ts';
import {
  INSIGHTS_SEO_META,
  buildInsightsHubJsonLd,
  buildInsightsHubStaticHtml,
  buildNoviceDivisionJsonLd,
  buildNoviceDivisionStaticHtml,
  buildWsdcProgressionJsonLd,
  buildWsdcProgressionStaticHtml,
} from './src/lib/insightsSsg.ts';

const OUT_DIR = path.resolve(process.cwd(), process.env.VITE_OUT_DIR || 'dist');

let cachedWsdcInsights: WsdcProgressionInsights | null | undefined;
function loadCachedWsdcInsights(): WsdcProgressionInsights | null {
  if (cachedWsdcInsights !== undefined) return cachedWsdcInsights;
  const historyPath = path.resolve(process.cwd(), 'public/data/pro-wsdc-history.json');
  if (!fs.existsSync(historyPath)) {
    cachedWsdcInsights = null;
    return null;
  }
  try {
    const payload = JSON.parse(fs.readFileSync(historyPath, 'utf8')) as WsdcHistoryPayload;
    cachedWsdcInsights = computeWsdcProgressionInsights(payload);
    return cachedWsdcInsights;
  } catch (err) {
    console.warn('⚠ Konnte pro-wsdc-history.json für Insights-SSG nicht lesen:', err);
    cachedWsdcInsights = null;
    return null;
  }
}

let cachedWsdcCommunityInsightsPayload: WsdcCommunityInsightsPayload | null | undefined;
function loadCachedWsdcCommunityInsightsPayload(): WsdcCommunityInsightsPayload | null {
  if (cachedWsdcCommunityInsightsPayload !== undefined) return cachedWsdcCommunityInsightsPayload;
  const filePath = path.resolve(process.cwd(), 'public/data/wsdc-community-insights.json');
  if (!fs.existsSync(filePath)) {
    cachedWsdcCommunityInsightsPayload = null;
    return null;
  }
  try {
    cachedWsdcCommunityInsightsPayload = JSON.parse(
      fs.readFileSync(filePath, 'utf8'),
    ) as WsdcCommunityInsightsPayload;
    return cachedWsdcCommunityInsightsPayload;
  } catch (err) {
    console.warn('⚠ Konnte wsdc-community-insights.json für Novice-SSG nicht lesen:', err);
    cachedWsdcCommunityInsightsPayload = null;
    return null;
  }
}

let cachedCityRegistry: { hannover: Set<string>; sugarpush: Set<string> } | null = null;
function loadPublishedCityLandingSlugs(brandId: 'hannover' | 'sugarpush'): ReadonlySet<string> {
  if (!cachedCityRegistry) {
    const registryPath = path.resolve(process.cwd(), 'public', 'data', 'city-landing-registry.json');
    try {
      const raw = JSON.parse(fs.readFileSync(registryPath, 'utf8')) as {
        hannover?: unknown;
        sugarpush?: unknown;
      };
      cachedCityRegistry = {
        hannover: new Set(Array.isArray(raw.hannover) ? raw.hannover.map(String) : []),
        sugarpush: new Set(Array.isArray(raw.sugarpush) ? raw.sugarpush.map(String) : []),
      };
    } catch {
      cachedCityRegistry = { hannover: new Set(), sugarpush: new Set() };
    }
  }
  return brandId === 'sugarpush' ? cachedCityRegistry.sugarpush : cachedCityRegistry.hannover;
}

function loadMergedEventsFromDisk(eventsPath: string): EventsPayload {
  const payload = JSON.parse(fs.readFileSync(eventsPath, 'utf8')) as EventsPayload;
  const baseEvents = Array.isArray(payload.events) ? payload.events : [];
  const coursesPath = path.join(path.dirname(eventsPath), 'courses.json');
  if (!fs.existsSync(coursesPath)) return { ...payload, events: baseEvents };
  try {
    const coursesPayload = JSON.parse(fs.readFileSync(coursesPath, 'utf8')) as EventsPayload;
    const extraCourses = Array.isArray(coursesPayload.events) ? coursesPayload.events : [];
    const seenIds = new Set(baseEvents.map((ev) => ev.id));
    const merged = [...baseEvents, ...extraCourses.filter((ev) => !seenIds.has(ev.id))];
    return {
      ...payload,
      count: merged.length,
      regionalCount: merged.filter((ev) => !ev.wsdc).length,
      wsdcCount: merged.filter((ev) => ev.wsdc).length,
      proCount: merged.filter((ev) => !ev.wsdc && ev.pro).length,
      events: merged,
    };
  } catch (err) {
    console.warn('⚠ Konnte courses.json nicht lesen:', err);
    return { ...payload, events: baseEvents };
  }
}

function loadMergedEnTranslationsFromDisk(
  translationsPath: string,
): Record<string, EventTranslationFields> {
  const merged: Record<string, EventTranslationFields> = {};
  for (const filePath of [
    translationsPath,
    path.join(path.dirname(translationsPath), 'courses-translations-en.json'),
  ]) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const trPayload = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<TranslationsPayload>;
      if (trPayload && typeof trPayload.translations === 'object' && trPayload.translations) {
        Object.assign(merged, trPayload.translations);
      }
    } catch (trErr) {
      console.warn(`⚠ Konnte ${path.basename(filePath)} nicht laden:`, trErr);
    }
  }
  return merged;
}

function loadMergedLangTranslationsFromDisk(
  dataDir: string,
  lang: 'de' | 'en' | 'fr' | 'pl',
): Record<string, EventTranslationFields> {
  const merged: Record<string, EventTranslationFields> = {};
  for (const fileName of [`translations-${lang}.json`, `courses-translations-${lang}.json`]) {
    const filePath = path.join(dataDir, fileName);
    if (!fs.existsSync(filePath)) continue;
    try {
      const trPayload = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<TranslationsPayload>;
      if (trPayload && typeof trPayload.translations === 'object' && trPayload.translations) {
        Object.assign(merged, trPayload.translations);
      }
    } catch (trErr) {
      console.warn(`⚠ Konnte ${fileName} nicht laden:`, trErr);
    }
  }
  return merged;
}

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStaticRegionalHtmlSnapshot(
  events: readonly WcsEvent[],
  locale: Locale = 'de',
): string {
  const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
  const snapshotEvents = isSugarPush
    ? events
        .filter((ev) => Boolean(ev.wsdc || ev.pro))
        .slice(0, 30)
    : events.filter((ev) => isRegionalEvent(ev)).slice(0, 30);
  const itemsHtml = snapshotEvents
    .map((ev) => {
      const dateText = formatEventDateDisplay(ev, locale);
      const meta = [dateText, ev.uhrzeit, ev.ort || ev.regionLabel, ev.veranstalter]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      const detailPath = getEventDetailPath(ev);
      const links = getEventLinks(ev);
      const titleHtml = detailPath
        ? `<a href="${escapeHtml(detailPath)}">${escapeHtml(ev.titel)}</a>`
        : escapeHtml(ev.titel);
      const linkHtml = detailPath
        ? ` <a href="${escapeHtml(detailPath)}">Details</a>`
        : links.infoUrl
          ? ` <a href="${escapeHtml(links.infoUrl)}" rel="noopener noreferrer">Details</a>`
          : '';
      return `      <article><h3>${titleHtml}</h3><p>${meta}${linkHtml}</p></article>`;
    })
    .join('\n');

  if (isSugarPush) {
    if (locale === 'en') {
      return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>${escapeHtml(ACTIVE_BRAND.title)} – You are West Coast Swing</h1>
      <p>Thoughtfully curated for the West Coast Swing community: local classes and socials, WSDC festivals, Pro profiles, data stories, and fair ticket &amp; partner swaps. Free, ad-free, no account needed.</p>
    </header>
    <section id="funktionen">
      <h2>Planning &amp; Tools for West Coast Swing</h2>
      <ul>
        <li><a href="/events/">All West Coast Swing Events &amp; Dates</a> – Annual timeline with filters, overlap check, monthly calendar and interactive map in one tool.</li>
        <li><a href="/calendar/">Monthly Calendar &amp; Schedule</a> – All dates in a monthly grid with daily details and export for Apple &amp; Google Calendar.</li>
        <li><a href="/map/">Interactive Event Map &amp; Search</a> – Socials, workshops, pro events and WSDC festivals on the map with directions.</li>
        <li><a href="/wsdc/">WSDC &amp; Pro Event Annual Overview</a> – WSDC festivals and pro workshops grouped by month with overlap check.</li>
        <li><a href="/pros/">Pro &amp; Teacher Radar</a> – Curated profiles and upcoming workshops, intensives and festivals by guest pro.</li>
        <li><a href="/insights/">WCS Data Insights</a> – Calm data stories from the community, starting with how long WCS Pros take to reach All-Star.</li>
        <li><a href="/bpm/">West Coast Swing BPM Counter</a> – Tap tempo by touch or spacebar including WCS tempo zones.</li>
      </ul>
    </section>
    <section id="veranstaltungen">
      <h2>Upcoming WSDC Festivals &amp; Pro Events</h2>
${itemsHtml}
    </section>
    <section id="impressum">
      <h2>Legal Notice &amp; Contact</h2>
      <p>Responsible according to § 5 DDG and § 18 Abs. 2 MStV: Rolf Kulemann, Passweg 3, 30659 Hannover, Germany.</p>
    </section>
  </main>`;
    }

    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>${escapeHtml(ACTIVE_BRAND.title)} – You are West Coast Swing</h1>
      <p>Achtsam kuratiert für die West-Coast-Swing-Community: lokale Kurse und Socials, WSDC-Festivals, Pro-Profile, Daten-Geschichten sowie faire Ticket- &amp; Partnersuche. Kostenlos, werbefrei und ohne Account.</p>
    </header>
    <section id="funktionen">
      <h2>Planung &amp; Werkzeuge für West Coast Swing</h2>
      <ul>
        <li><a href="/de/planer/">West Coast Swing Event-Planer</a> – Jahres-Timeline mit Überschneidungs-Check, Liste, Monatskalender und Event-Karte in einem Werkzeug.</li>
        <li><a href="/de/events/">Alle West Coast Swing Events &amp; Termine</a> – Filterbare Liste aller Socials, Kurse, Workshops, Pro-Events und WSDC-Festivals.</li>
        <li><a href="/de/kalender/">Monatskalender &amp; Terminplanung</a> – Alle Termine im Monatsraster mit Tagesdetails und Export für Apple &amp; Google Kalender.</li>
        <li><a href="/de/karte/">Interaktive Event-Karte</a> – Socials, Workshops, Pro-Events und WSDC-Festivals auf der Karte mit Routenplanung.</li>
        <li><a href="/de/wsdc/">WSDC- &amp; Pro-Event-Jahresübersicht</a> – WSDC-Festivals und Pro-Workshops kompakt nach Monaten mit Überschneidungs-Check.</li>
        <li><a href="/de/pros/">Pro- &amp; Trainer-Radar</a> – Kuratierte Profile und kommende Workshops, Intensives und Festivals nach Gast-Pro.</li>
        <li><a href="/de/insights/">WCS Daten-Insights</a> – Ruhige Daten-Stories aus der Community, u. a. wie lange WCS-Pros bis All-Star brauchen.</li>
        <li><a href="/de/bpm/">West Coast Swing BPM-Zähler</a> – Tap-Tempo per Touch oder Leertaste inklusive WCS-Tempo-Zonen.</li>
      </ul>
    </section>
    <section id="veranstaltungen">
      <h2>Kommende WSDC-Festivals &amp; Pro-Events</h2>
${itemsHtml}
    </section>
    <section id="impressum">
      <h2>Impressum &amp; Kontakt</h2>
      <p>Angaben &amp; redaktionell Verantwortlicher gemäß § 5 DDG und § 18 Abs. 2 MStV: Rolf Kulemann, Passweg 3, 30659 Hannover.</p>
    </section>
  </main>`;
  }

  if (locale === 'en') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>West Coast Swing Hannover &amp; Region</h1>
      <p>learn global. share local. All West Coast Swing socials, classes, workshops and clubs in Hannover, Garbsen, Gehrden, Hildesheim, Braunschweig, Bremen and surrounding areas.</p>
    </header>
    <section id="funktionen">
      <h2>Planning &amp; Tools for West Coast Swing</h2>
      <ul>
        <li><a href="/en/planner/">West Coast Swing Event Planner</a> – Annual timeline with overlap check, list, monthly calendar and interactive map in one tool.</li>
        <li><a href="/en/events/">All West Coast Swing Events &amp; Dates</a> – Filterable list of all socials, classes, workshops, pro events and WSDC festivals.</li>
        <li><a href="/en/calendar/">Monthly Calendar &amp; Schedule</a> – All dates in a monthly grid with daily details and export for Apple &amp; Google Calendar.</li>
        <li><a href="/en/map/">Interactive Event Map &amp; Radius Search</a> – Socials, classes, workshops and WSDC festivals by distance from Hannover with directions.</li>
        <li><a href="/en/wsdc/">WSDC &amp; Pro Event Annual Overview</a> – All WSDC festivals in Germany, DACH &amp; Europe plus pro workshops grouped by month with overlap check.</li>
        ${ACTIVE_BRAND.features.organizersDirectory ? '<li><a href="/veranstalter/">Clubs, Dance Schools &amp; Conditions (DE)</a> – Regional WCS organizers around Hannover including membership conditions and official sources.</li>' : '<li><a href="/pros/">Pro &amp; Teacher Radar</a> – Curated profiles and upcoming workshops, intensives and festivals by guest pro.</li>'}
        <li><a href="/en/bpm/">West Coast Swing BPM Counter</a> – Tap tempo by touch or spacebar including WCS tempo zones.</li>
        <li><a href="/en/network/">Scene, Partners &amp; Useful Links</a> – Curated recommendations around West Coast Swing and the Hannover swing scene.</li>
      </ul>
    </section>
    <section id="veranstaltungen">
      <h2>Upcoming Regional Events &amp; Classes</h2>
${itemsHtml}
    </section>
    <section id="impressum">
      <h2>Legal Notice &amp; Contact</h2>
      <p>Responsible according to § 5 DDG and § 18 Abs. 2 MStV: Rolf Kulemann, Passweg 3, 30659 Hannover, Germany.</p>
    </section>
  </main>`;
  }

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>West Coast Swing Hannover &amp; Region</h1>
      <p>learn global. share local. Alle West Coast Swing Partys, Kurse, Workshops und Vereine in Hannover, Garbsen, Gehrden, Hildesheim, Braunschweig, Bremen und Umgebung.</p>
    </header>
    <section id="funktionen">
      <h2>Planung &amp; Werkzeuge für West Coast Swing</h2>
      <ul>
        <li><a href="/events/">Alle West Coast Swing Events &amp; Termine</a> – Jahres-Timeline mit Filtern, Überschneidungs-Check, Monatskalender und Event-Karte in einem Werkzeug.</li>
        <li><a href="/kalender/">Monatskalender &amp; Terminplanung</a> – Alle Termine im Monatsraster mit Tagesdetails und Export für Apple &amp; Google Kalender.</li>
        <li><a href="/karte/">Interaktive Event-Karte &amp; Umkreisplanung</a> – Partys, Kurse, Workshops und WSDC-Festivals nach Entfernung ab Hannover mit Routenplanung.</li>
        <li><a href="/wsdc/">WSDC- &amp; Pro-Event-Jahresübersicht</a> – Alle WSDC-Festivals in Deutschland, DACH &amp; Europa sowie Pro-Workshops kompakt nach Monaten mit Überschneidungs-Check.</li>
        ${ACTIVE_BRAND.features.organizersDirectory ? '<li><a href="/veranstalter/">Vereine, Tanzschulen &amp; Konditionen im Vergleich</a> – Alle regionalen WCS-Anbieter rund um Hannover inklusive Mitgliedschafts-Konditionen und offiziellen Quellen.</li>' : '<li><a href="/de/pros/">Pro- &amp; Trainer-Radar</a> – Kuratierte Profile und kommende Workshops, Intensives und Festivals nach Gast-Pro.</li>'}
        <li><a href="/bpm/">West Coast Swing BPM-Zähler</a> – Tap-Tempo per Touch oder Leertaste inklusive WCS-Tempo-Zonen.</li>
        <li><a href="/netzwerk/">Szene, Partner &amp; weiterführende Links</a> – Kuratierte Empfehlungen rund um West Coast Swing und die Swing-Szene in Hannover.</li>
      </ul>
    </section>
    <section id="veranstaltungen">
      <h2>Aktuelle regionale Veranstaltungen &amp; Kurse</h2>
${itemsHtml}
    </section>
    <section id="impressum">
      <h2>Impressum &amp; Kontakt</h2>
      <p>Angaben &amp; redaktionell Verantwortlicher gemäß § 5 DDG und § 18 Abs. 2 MStV: Rolf Kulemann, Passweg 3, 30659 Hannover.</p>
    </section>
  </main>`;
}

function buildStaticWsdcTimelineHtmlSnapshot(
  events: readonly WcsEvent[],
  locale: Locale = 'de',
): string {
  const dachEvents = filterTimelineEvents(events, DEFAULT_TIMELINE_FILTER);
  const groups = groupTimelineEventsByMonth(dachEvents, locale);
  const sectionsHtml = groups
    .map((group) => {
      const listHtml = group.items
        .map((item) => {
          const ev = item.event;
          const detailPath = getEventDetailPath(ev);
          const typeLabel = ev.wsdc
            ? locale === 'en'
              ? 'WSDC Festival'
              : 'WSDC-Festival'
            : locale === 'en'
              ? 'Pro Event'
              : 'Pro-Event';
          const titleHtml = detailPath
            ? `<a href="${escapeHtml(detailPath)}">${escapeHtml(ev.titel)}</a>`
            : escapeHtml(ev.titel);
          return `        <li><strong>${escapeHtml(formatEventDateDisplay(ev, locale))}</strong> · ${escapeHtml(item.countryFlag)} ${escapeHtml(item.city)} · ${titleHtml} (${typeLabel})</li>`;
        })
        .join('\n');
      return `    <section>\n      <h2>${escapeHtml(group.label)}</h2>\n      <ul>\n${listHtml}\n      </ul>\n    </section>`;
    })
    .join('\n');

  const countryPages = selectWsdcCountryLandingPages(events, ACTIVE_BRAND);
  const countryRowHtml =
    countryPages.length > 0
      ? `\n    <nav aria-label="${locale === 'en' ? 'WSDC by country' : 'WSDC nach Land'}"><p>${locale === 'en' ? 'WSDC by country:' : 'WSDC nach Land:'} ${countryPages
          .map(
            (p) =>
              `<a href="${escapeHtml(getWsdcCountryLandingPath(p, locale, ACTIVE_BRAND))}">${escapeHtml(locale === 'en' ? p.nameEn : p.nameDe)} (${p.events.length})</a>`,
          )
          .join(' · ')}</p></nav>`
      : '';
  if (locale === 'en') {
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>WSDC Events Germany &amp; Europe – Annual Timeline &amp; Pro Workshops</h1>
      <p>All upcoming WSDC Registry events in Germany, Austria and Switzerland plus curated West Coast Swing pro workshops grouped by month.</p>
    </header>
${sectionsHtml}${countryRowHtml}
    <footer><p><a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/' : '/en/'}">Home</a> · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/events/' : '/en/events/'}">All Events &amp; Dates</a> · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/calendar/' : '/en/calendar/'}">Monthly Calendar</a> · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/map/' : '/en/map/'}">Event Map</a>${ACTIVE_BRAND.id === 'sugarpush' ? ' · <a href="/insights/wsdc-progression/">WSDC Progression Insights</a>' : ''}${ACTIVE_BRAND.features.organizersDirectory ? ' · <a href="/veranstalter/">Organizers &amp; Conditions (DE)</a>' : ''} · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/bpm/' : '/en/bpm/'}">BPM Counter</a>${ACTIVE_BRAND.id !== 'sugarpush' ? ' · <a href="/netzwerk/">Scene &amp; Network (DE)</a>' : ''}</p></footer>
  </main>`;
  }

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>WSDC Events Deutschland 2027 &amp; West Coast Swing Pro-Workshops Jahresübersicht</h1>
      <p>Alle kommenden WSDC-Registry-Events in Deutschland, Österreich und der Schweiz sowie kuratierte West-Coast-Swing-Pro-Workshops kompakt nach Monaten sortiert.</p>
    </header>
${sectionsHtml}${countryRowHtml}
    <footer><p><a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/de/' : '/'}">Zur Startseite</a> · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/de/events/' : '/events/'}">Alle Events &amp; Termine</a> · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/de/kalender/' : '/kalender/'}">Monatskalender</a> · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/de/karte/' : '/karte/'}">Event-Karte</a>${ACTIVE_BRAND.id === 'sugarpush' ? ' · <a href="/de/insights/wsdc-progression/">WSDC-Aufstiegsanalyse</a>' : ''}${ACTIVE_BRAND.features.organizersDirectory ? ' · <a href="/veranstalter/">Anbieter &amp; Konditionen</a>' : ''} · <a href="${ACTIVE_BRAND.id === 'sugarpush' ? '/de/bpm/' : '/bpm/'}">BPM-Zähler</a>${ACTIVE_BRAND.id !== 'sugarpush' ? ' · <a href="/netzwerk/">Szene &amp; Netzwerk</a>' : ''}</p></footer>
  </main>`;
}

function buildStaticEventsHtmlSnapshot(
  events: readonly WcsEvent[],
  locale: Locale = 'de',
): string {
  const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
  const dated = events
    .filter((ev) => /^\d{4}-\d{2}-\d{2}$/.test(ev.datum || ''))
    .filter((ev) =>
      isSugarPush ? !isRegionalEvent(ev) : true,
    )
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.titel.localeCompare(b.titel, locale))
    .slice(0, 40);

  const itemsHtml = dated
    .map((ev) => {
      const dateText = formatEventDateDisplay(ev, locale);
      const detailPath = getEventDetailPath(ev, locale, ACTIVE_BRAND);
      const meta = [dateText, ev.uhrzeit, ev.regionLabel || ev.ort, ev.veranstalter]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      const titleHtml = detailPath
        ? `<a href="${escapeHtml(detailPath)}">${escapeHtml(ev.titel)}</a>`
        : escapeHtml(ev.titel);
      return `      <li><strong>${titleHtml}</strong> – ${meta}</li>`;
    })
    .join('\n');

  const homeHref = getLocalizedRoute('home', locale);
  const plannerHref = getLocalizedRoute('planer', locale);
  const calendarHref = getLocalizedRoute('kalender', locale);
  const mapHref = getLocalizedRoute('karte', locale);
  const wsdcHref = getLocalizedRoute('wsdc', locale);

  const cityPages = selectCityLandingPages(
    events,
    ACTIVE_BRAND,
    loadPublishedCityLandingSlugs(ACTIVE_BRAND.id),
  );
  const cityRowHtml =
    cityPages.length > 0
      ? `\n    <nav aria-label="${locale === 'en' ? 'Events by city' : 'Events nach Stadt'}"><p>${locale === 'en' ? 'By city:' : 'Nach Stadt:'} ${cityPages
          .map(
            (p) =>
              `<a href="${escapeHtml(getCityLandingPath(p.slug, locale, ACTIVE_BRAND))}">${escapeHtml(p.cityName)} (${p.events.length})</a>`,
          )
          .join(' · ')}</p></nav>`
      : '';

  if (locale === 'en') {
    const heading = isSugarPush
      ? 'West Coast Swing Events &amp; Socials across Europe &amp; beyond'
      : 'West Coast Swing Events &amp; Socials';
    const intro = isSugarPush
      ? 'Upcoming WSDC festivals, Pro workshops, and West Coast Swing socials across Europe and beyond.'
      : 'Upcoming West Coast Swing socials, classes, workshops, Pro Events, and WSDC festivals in Hannover, Germany, and Europe.';
    const extraNav = !isSugarPush
      ? ' · <a href="/veranstalter/">Organizers &amp; Conditions (DE)</a>'
      : '';
    return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>${heading}</h1>
      <p>${intro}</p>
      <p><a href="${homeHref}">Home</a> · <a href="${plannerHref}">Event Planner</a> · <a href="${calendarHref}">Calendar</a> · <a href="${mapHref}">Map</a> · <a href="${wsdcHref}">WSDC Overview</a>${extraNav}</p>
    </header>
    <section>
      <h2>Upcoming Events</h2>
      <ul>
${itemsHtml}
      </ul>
    </section>${cityRowHtml}
  </main>`;
  }

  const heading = isSugarPush
    ? 'West Coast Swing Events &amp; Socials in Europa &amp; weltweit'
    : 'West Coast Swing Events &amp; Termine';
  const intro = isSugarPush
    ? 'Kommende WSDC-Festivals, Pro-Workshops und West-Coast-Swing-Socials in Europa und weltweit.'
    : 'Kommende West-Coast-Swing-Partys, Kurse, Workshops, Pro-Events und WSDC-Festivals in Hannover, Region, Deutschland und Europa.';
  const extraNav = !isSugarPush
    ? ' · <a href="/veranstalter/">Anbieter &amp; Konditionen</a>'
    : '';
  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>${heading}</h1>
      <p>${intro}</p>
      <p><a href="${homeHref}">Zur Startseite</a> · <a href="${plannerHref}">Event-Planer</a> · <a href="${calendarHref}">Monatskalender</a> · <a href="${mapHref}">Event-Karte</a> · <a href="${wsdcHref}">WSDC-Übersicht</a>${extraNav}</p>
    </header>
    <section>
      <h2>Kommende Termine</h2>
      <ul>
${itemsHtml}
      </ul>
    </section>${cityRowHtml}
  </main>`;
}

function buildStaticOrganizersHtmlSnapshot(events: readonly WcsEvent[]): string {
  const organizers = aggregateRegionalOrganizers(events);
  const cardsHtml = organizers
    .map((org) => {
      const meta = [
        org.regions.join(', '),
        `${org.eventCount} ${org.eventCount === 1 ? 'Angebot' : 'Angebote'}`,
      ]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      const membershipHtml = org.mitgliedschaft
        ? `\n        <p><strong>Mitgliedschaft &amp; Konditionen:</strong> ${escapeHtml(org.mitgliedschaft)}</p>`
        : '';
      const sourcesHtml =
        org.membershipSources.length > 0
          ? `\n        <p>Quellen: ${org.membershipSources
              .map(
                (src) =>
                  `<a href="${escapeHtml(src.url)}" rel="noopener noreferrer">${escapeHtml(src.label)}</a>`,
              )
              .join(' · ')}</p>`
          : '';
      const websiteHtml = org.website
        ? ` · <a href="${escapeHtml(org.website)}" rel="noopener noreferrer">Website</a>`
        : '';
      return `      <article id="org-${escapeHtml(org.slug)}">
        <h2>${escapeHtml(org.name)}</h2>
        <p>${meta}${websiteHtml}</p>${membershipHtml}${sourcesHtml}
      </article>`;
    })
    .join('\n');

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>West Coast Swing Vereine, Tanzschulen &amp; Veranstalter im Überblick</h1>
      <p>Vergleiche ${organizers.length} regionale West-Coast-Swing-Vereine, Tanzschulen und Veranstalter rund um Hannover – inklusive Mitgliedschafts-Konditionen, Beitragsordnungen und direktem Einstieg zu allen aktuellen Terminen.</p>
      <p><a href="/">Zur Startseite</a> · <a href="/events/">Alle Events</a> · <a href="/karte/">Event-Karte</a> · <a href="/kalender/">Monatskalender</a> · <a href="/bpm/">BPM-Zähler</a></p>
    </header>
    <section>
${cardsHtml}
    </section>
  </main>`;
}

/**
 * Bettet beim Build für Startseite (index.html, en/index.html), WSDC-Jahresübersicht (wsdc/index.html, en/wsdc/index.html),
 * Events-Übersicht (events/index.html, en/events/index.html) und Veranstalter-Übersicht (veranstalter/index.html):
 * 1) angereichertes Schema.org JSON-LD (ItemList aus DanceEvent-Einträgen) ein
 * 2) einen semantischen HTML-Snapshot in #app ein, der von Preact beim Mount ersetzt wird.
 */
function injectStaticSeoSnapshot(): Plugin {
  return {
    name: 'wcs-inject-static-seo',
    transformIndexHtml(html, ctx) {
      const rootIndex = path.resolve(process.cwd(), 'index.html');
      const enRootIndex = path.resolve(process.cwd(), 'en/index.html');
      const wsdcIndex = path.resolve(process.cwd(), 'wsdc/index.html');
      const enWsdcIndex = path.resolve(process.cwd(), 'en/wsdc/index.html');
      const eventsIndex = path.resolve(process.cwd(), 'events/index.html');
      const enEventsIndex = path.resolve(process.cwd(), 'en/events/index.html');
      const veranstalterIndex = path.resolve(process.cwd(), 'veranstalter/index.html');
      const insightsIndex = path.resolve(process.cwd(), 'insights/index.html');
      const enInsightsIndex = path.resolve(process.cwd(), 'en/insights/index.html');
      const wsdcProgressionIndex = path.resolve(process.cwd(), 'insights/wsdc-progression/index.html');
      const enWsdcProgressionIndex = path.resolve(process.cwd(), 'en/insights/wsdc-progression/index.html');
      const noviceDivisionIndex = path.resolve(process.cwd(), 'insights/novice-division/index.html');
      const enNoviceDivisionIndex = path.resolve(process.cwd(), 'en/insights/novice-division/index.html');
      const resolvedFile = ctx.filename ? path.resolve(ctx.filename) : '';
      const isInsightsHub =
        ACTIVE_BRAND.id === 'sugarpush' &&
        (resolvedFile === insightsIndex || resolvedFile === enInsightsIndex);
      const isWsdcProgression =
        ACTIVE_BRAND.id === 'sugarpush' &&
        (resolvedFile === wsdcProgressionIndex || resolvedFile === enWsdcProgressionIndex);
      const isNoviceDivision =
        ACTIVE_BRAND.id === 'sugarpush' &&
        (resolvedFile === noviceDivisionIndex || resolvedFile === enNoviceDivisionIndex);
      if (isNoviceDivision) {
        const community = loadCachedWsdcCommunityInsightsPayload();
        if (!community) return html;
        const insLocale: PublicLocale = resolvedFile === enNoviceDivisionIndex ? 'en' : 'de';
        const jsonLd = buildNoviceDivisionJsonLd(community, insLocale);
        let nextHtml = html.replace(
          /<script type="application\/ld\+json" id="dynamic-insights-jsonld">[\s\S]*?<\/script>/,
          `<script type="application/ld+json" id="dynamic-insights-jsonld">${jsonLd}</script>`,
        );
        if (ctx.bundle) {
          const snapshot = buildNoviceDivisionStaticHtml(community, insLocale);
          nextHtml = nextHtml.replace(
            /<div id="app">[\s\S]*?<\/div>/,
            `<div id="app">\n${snapshot}\n    </div>`,
          );
        }
        return nextHtml;
      }
      if (isInsightsHub || isWsdcProgression) {
        const insights = loadCachedWsdcInsights();
        if (!insights) return html;
        const insLocale: PublicLocale =
          resolvedFile === enInsightsIndex || resolvedFile === enWsdcProgressionIndex ? 'en' : 'de';
        const baseOrigin = ACTIVE_BRAND.canonicalUrl.replace(/\/+$/, '');
        const rel = isInsightsHub
          ? insLocale === 'en'
            ? '/insights/'
            : '/de/insights/'
          : insLocale === 'en'
            ? '/insights/wsdc-progression/'
            : '/de/insights/wsdc-progression/';
        const canonicalUrl = `${baseOrigin}${rel}`;
        const jsonLd = isInsightsHub
          ? buildInsightsHubJsonLd(insLocale, canonicalUrl)
          : buildWsdcProgressionJsonLd(insights, insLocale, canonicalUrl);
        let nextHtml = html.replace(
          /<script type="application\/ld\+json" id="dynamic-insights-jsonld">[\s\S]*?<\/script>/,
          `<script type="application/ld+json" id="dynamic-insights-jsonld">${jsonLd}</script>`,
        );
        if (ctx.bundle) {
          const snapshot = isInsightsHub
            ? buildInsightsHubStaticHtml(insights, insLocale)
            : buildWsdcProgressionStaticHtml(insights, insLocale);
          nextHtml = nextHtml.replace(
            /<div id="app">[\s\S]*?<\/div>/,
            `<div id="app">\n${snapshot}\n    </div>`,
          );
        }
        return nextHtml;
      }
      const isHome = !resolvedFile || resolvedFile === rootIndex || resolvedFile === enRootIndex;
      const isWsdc = resolvedFile === wsdcIndex || resolvedFile === enWsdcIndex;
      const isEvents = resolvedFile === eventsIndex || resolvedFile === enEventsIndex;
      const isVeranstalter =
        resolvedFile === veranstalterIndex && ACTIVE_BRAND.features.organizersDirectory;
      if (!isHome && !isWsdc && !isEvents && !isVeranstalter) {
        return html;
      }
      const locale: Locale =
        resolvedFile === enRootIndex ||
        resolvedFile === enWsdcIndex ||
        resolvedFile === enEventsIndex
          ? 'en'
          : 'de';

      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return html;

      try {
        const payload = loadMergedEventsFromDisk(eventsPath);
        if (!Array.isArray(payload.events) || payload.events.length === 0) return html;

        let eventsForLocale = payload.events;
        if (locale === 'en') {
          const translationsPath = path.resolve(process.cwd(), 'public/data/translations-en.json');
          const enTranslations = loadMergedEnTranslationsFromDisk(translationsPath);
          if (Object.keys(enTranslations).length > 0) {
            eventsForLocale = payload.events.map(
              (ev) => applyEventTranslation(ev, enTranslations[ev.id]).event,
            );
          }
        } else {
          const dataDir = path.resolve(process.cwd(), 'public/data');
          const deTranslations = loadMergedLangTranslationsFromDisk(dataDir, 'de');
          if (Object.keys(deTranslations).length > 0) {
            eventsForLocale = payload.events.map(
              (ev) => applyEventTranslation(ev, deTranslations[ev.id]).event,
            );
          }
        }

        if (isEvents && ctx.bundle) {
          const snapshot = buildStaticEventsHtmlSnapshot(eventsForLocale, locale);
          return html.replace(
            /<div id="app">[\s\S]*?<\/div>/,
            `<div id="app">\n${snapshot}\n    </div>`,
          );
        }

        if (isVeranstalter && ctx.bundle) {
          const snapshot = buildStaticOrganizersHtmlSnapshot(eventsForLocale);
          return html.replace(
            /<div id="app">[\s\S]*?<\/div>/,
            `<div id="app">\n${snapshot}\n    </div>`,
          );
        }

        if (isWsdc && html.includes('id="dynamic-wsdc-jsonld"')) {
          const jsonLd = JSON.stringify(
            buildWsdcTimelineJsonLd(eventsForLocale, { locale }),
            null,
            2,
          );
          let nextHtml = html.replace(
            /<script type="application\/ld\+json" id="dynamic-wsdc-jsonld">[\s\S]*?<\/script>/,
            `<script type="application/ld+json" id="dynamic-wsdc-jsonld">\n    ${jsonLd}\n    </script>`,
          );

          if (ctx.bundle) {
            const snapshot = buildStaticWsdcTimelineHtmlSnapshot(eventsForLocale, locale);
            nextHtml = nextHtml.replace(
              /<div id="app">[\s\S]*?<\/div>/,
              `<div id="app">\n${snapshot}\n    </div>`,
            );
          }

          return nextHtml;
        }

        if (!html.includes('id="dynamic-events-jsonld"')) {
          return html;
        }

        const jsonLd = JSON.stringify(
          buildHomepageEventsJsonLd(eventsForLocale, { locale }),
          null,
          2,
        );
        let nextHtml = html.replace(
          /<script type="application\/ld\+json" id="dynamic-events-jsonld">[\s\S]*?<\/script>/,
          `<script type="application/ld+json" id="dynamic-events-jsonld">\n    ${jsonLd}\n    </script>`,
        );

        // Statischen HTML-Snapshot nur im Production-Build in #app injizieren
        if (ctx.bundle) {
          const snapshot = buildStaticRegionalHtmlSnapshot(eventsForLocale, locale);
          nextHtml = nextHtml.replace(
            '<div id="app"></div>',
            `<div id="app">\n${snapshot}\n    </div>`,
          );
        }

        return nextHtml;
      } catch {
        return html;
      }
    },
  };
}

/**
 * Passt HTML-Metadaten, data-brand, Favicon, Umami-Skript und Kanonische URLs
 * an das aktive Brand (VITE_BRAND=hannover|sugarpush) an.
 */
function applyBrandHtmlTransform(): Plugin {
  return {
    name: 'wcs-brand-html-transform',
    transformIndexHtml(html, ctx) {
      let next = html.replace(/<html\s+([^>]*?)>/i, (full, attrs: string) => {
        if (/data-brand=/i.test(attrs)) return full;
        return `<html ${attrs} data-brand="${ACTIVE_BRAND.id}">`;
      });

      const resolvedFile = ctx.filename ? path.resolve(ctx.filename) : '';
      const isAdminPage =
        resolvedFile === path.resolve(process.cwd(), 'admin/index.html') ||
        /(^|[\\/])admin[\\/]index\.html$/i.test(resolvedFile);
      const umamiTagRegex =
        /<script\s+defer\s+src="https:\/\/cloud\.umami\.is\/script\.js"[^>]*><\/script>\s*/i;
      const desiredUmamiTag =
        !isAdminPage && ACTIVE_BRAND.umamiWebsiteId
          ? buildUmamiScriptTag({
              websiteId: ACTIVE_BRAND.umamiWebsiteId,
              domains: ACTIVE_BRAND.umamiDomains,
            })
          : '';

      if (!desiredUmamiTag) {
        next = next.replace(umamiTagRegex, '');
      } else if (umamiTagRegex.test(next)) {
        next = next.replace(umamiTagRegex, `${desiredUmamiTag}\n    `);
      } else if (/<\/head>/i.test(next)) {
        next = next.replace(/<\/head>/i, `    ${desiredUmamiTag}\n</head>`);
      }

      if (ACTIVE_BRAND.id !== 'sugarpush') {
        return next;
      }

      const rootIndex = path.resolve(process.cwd(), 'index.html');
      const enRootIndex = path.resolve(process.cwd(), 'en/index.html');
      const isEn = resolvedFile.includes(`${path.sep}en${path.sep}`) || resolvedFile === enRootIndex;
      const isHome = !resolvedFile || resolvedFile === rootIndex || resolvedFile === enRootIndex;

      next = next.replace(/https:\/\/www\.wcs-hannover\.de/g, 'https://sugarpush.dance');
      next = next.replace(
        /<meta property="og:site_name" content="[^"]*"\s*\/>/i,
        `<meta property="og:site_name" content="${escapeHtml(ACTIVE_BRAND.title)}" />`,
      );
      next = next.replace(/<link rel="icon"[^>]*>\s*/gi, '');
      next = next.replace(/<link rel="apple-touch-icon"[^>]*>\s*/gi, '');
      next = next.replace(
        /<\/head>/i,
        `    <link rel="icon" type="image/svg+xml" href="${escapeHtml(ACTIVE_BRAND.seo.faviconSvgDataUri)}" />\n    <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />\n    <link rel="icon" type="image/png" sizes="64x64" href="/favicon-64x64.png" />\n    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />\n</head>`,
      );

      // Sugar Push Root-Tausch: EN auf /, DE auf /de/, x-default auf EN-Root
      const sugarPushRouteMap: Array<{ deOld: string; enOld: string; deNew: string; enNew: string }> = [
        { deOld: '/', enOld: '/en/', deNew: '/de/', enNew: '/' },
        { deOld: '/planer/', enOld: '/en/planner/', deNew: '/de/planer/', enNew: '/planner/' },
        { deOld: '/events/', enOld: '/en/events/', deNew: '/de/events/', enNew: '/events/' },
        { deOld: '/kalender/', enOld: '/en/calendar/', deNew: '/de/kalender/', enNew: '/calendar/' },
        { deOld: '/karte/', enOld: '/en/map/', deNew: '/de/karte/', enNew: '/map/' },
        { deOld: '/wsdc/', enOld: '/en/wsdc/', deNew: '/de/wsdc/', enNew: '/wsdc/' },
        { deOld: '/world-map/', enOld: '/en/world-map/', deNew: '/de/weltkarte/', enNew: '/world-map/' },
        { deOld: '/pros/', enOld: '/en/pros/', deNew: '/de/pros/', enNew: '/pros/' },
        {
          deOld: '/insights/wsdc-progression/',
          enOld: '/en/insights/wsdc-progression/',
          deNew: '/de/insights/wsdc-progression/',
          enNew: '/insights/wsdc-progression/',
        },
        {
          deOld: '/insights/novice-division/',
          enOld: '/en/insights/novice-division/',
          deNew: '/de/insights/novice-division/',
          enNew: '/insights/novice-division/',
        },
        {
          deOld: '/insights/wcs-regions/',
          enOld: '/en/insights/wcs-regions/',
          deNew: '/de/insights/wcs-regions/',
          enNew: '/insights/wcs-regions/',
        },
        {
          deOld: '/insights/',
          enOld: '/en/insights/',
          deNew: '/de/insights/',
          enNew: '/insights/',
        },
        { deOld: '/bpm/', enOld: '/en/bpm/', deNew: '/de/bpm/', enNew: '/bpm/' },
        { deOld: '/melden/', enOld: '/en/submit/', deNew: '/de/melden/', enNew: '/submit/' },
        { deOld: '/netzwerk/', enOld: '/en/network/', deNew: '/de/netzwerk/', enNew: '/network/' },
        { deOld: '/about/', enOld: '/en/about/', deNew: '/de/ueber-uns/', enNew: '/about/' },
        {
          deOld: '/for-organizers/',
          enOld: '/en/for-organizers/',
          deNew: '/de/fuer-veranstalter/',
          enNew: '/for-organizers/',
        },
        {
          deOld: '/swap-board/',
          enOld: '/en/swap-board/',
          deNew: '/de/pinnwand/',
          enNew: '/swap-board/',
        },
        {
          deOld: '/ticket-swap/',
          enOld: '/en/ticket-swap/',
          deNew: '/de/ticket-tausch/',
          enNew: '/ticket-swap/',
        },
        {
          deOld: '/partner-search/',
          enOld: '/en/partner-search/',
          deNew: '/de/partnersuche/',
          enNew: '/partner-search/',
        },
      ];
      for (const mapping of sugarPushRouteMap) {
        const deOldUrl = `https://sugarpush.dance${mapping.deOld}`;
        const enOldUrl = `https://sugarpush.dance${mapping.enOld}`;
        const deNewUrl = `https://sugarpush.dance${mapping.deNew}`;
        const enNewUrl = `https://sugarpush.dance${mapping.enNew}`;
        next = next
          .replace(
            new RegExp(`hreflang="de" href="${deOldUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g'),
            `hreflang="de" href="${deNewUrl}"`,
          )
          .replace(
            new RegExp(`hreflang="en" href="${enOldUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g'),
            `hreflang="en" href="${enNewUrl}"`,
          )
          .replace(
            new RegExp(`hreflang="x-default" href="${deOldUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g'),
            `hreflang="x-default" href="${enNewUrl}"`,
          );
        const targetCanonical = isEn ? enNewUrl : deNewUrl;
        const oldCanonical = isEn ? enOldUrl : deOldUrl;
        next = next
          .replace(
            new RegExp(`<link rel="canonical" href="${oldCanonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g'),
            `<link rel="canonical" href="${targetCanonical}"`,
          )
          .replace(
            new RegExp(`<meta property="og:url" content="${oldCanonical.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g'),
            `<meta property="og:url" content="${targetCanonical}"`,
          );
      }

      // Reziproke FR/PL-hreflang-Tags auf den Sugar-Push-Kernseiten (EN & DE) ergänzen
      const coreRouteByFile: Array<{ file: string; key: keyof typeof SUGARPUSH_MULTILANG_ROUTE_SLUGS }> = [
        { file: path.resolve(process.cwd(), 'index.html'), key: 'home' },
        { file: path.resolve(process.cwd(), 'en/index.html'), key: 'home' },
        { file: path.resolve(process.cwd(), 'events/index.html'), key: 'events' },
        { file: path.resolve(process.cwd(), 'en/events/index.html'), key: 'events' },
        { file: path.resolve(process.cwd(), 'kalender/index.html'), key: 'kalender' },
        { file: path.resolve(process.cwd(), 'en/calendar/index.html'), key: 'kalender' },
        { file: path.resolve(process.cwd(), 'karte/index.html'), key: 'karte' },
        { file: path.resolve(process.cwd(), 'en/map/index.html'), key: 'karte' },
        { file: path.resolve(process.cwd(), 'wsdc/index.html'), key: 'wsdc' },
        { file: path.resolve(process.cwd(), 'en/wsdc/index.html'), key: 'wsdc' },
        { file: path.resolve(process.cwd(), 'world-map/index.html'), key: 'worldMap' },
        { file: path.resolve(process.cwd(), 'en/world-map/index.html'), key: 'worldMap' },
        { file: path.resolve(process.cwd(), 'pros/index.html'), key: 'pros' },
        { file: path.resolve(process.cwd(), 'en/pros/index.html'), key: 'pros' },
        { file: path.resolve(process.cwd(), 'insights/index.html'), key: 'insights' },
        { file: path.resolve(process.cwd(), 'en/insights/index.html'), key: 'insights' },
        { file: path.resolve(process.cwd(), 'insights/wsdc-progression/index.html'), key: 'wsdcProgression' },
        { file: path.resolve(process.cwd(), 'en/insights/wsdc-progression/index.html'), key: 'wsdcProgression' },
        { file: path.resolve(process.cwd(), 'insights/novice-division/index.html'), key: 'noviceDivision' },
        { file: path.resolve(process.cwd(), 'en/insights/novice-division/index.html'), key: 'noviceDivision' },
        { file: path.resolve(process.cwd(), 'bpm/index.html'), key: 'bpm' },
        { file: path.resolve(process.cwd(), 'en/bpm/index.html'), key: 'bpm' },
        { file: path.resolve(process.cwd(), 'about/index.html'), key: 'about' },
        { file: path.resolve(process.cwd(), 'en/about/index.html'), key: 'about' },
        { file: path.resolve(process.cwd(), 'for-organizers/index.html'), key: 'forOrganizers' },
        { file: path.resolve(process.cwd(), 'en/for-organizers/index.html'), key: 'forOrganizers' },
        { file: path.resolve(process.cwd(), 'swap-board/index.html'), key: 'swapBoard' },
        { file: path.resolve(process.cwd(), 'en/swap-board/index.html'), key: 'swapBoard' },
        { file: path.resolve(process.cwd(), 'ticket-swap/index.html'), key: 'ticketSwap' },
        { file: path.resolve(process.cwd(), 'en/ticket-swap/index.html'), key: 'ticketSwap' },
        { file: path.resolve(process.cwd(), 'partner-search/index.html'), key: 'partnerSearch' },
        { file: path.resolve(process.cwd(), 'en/partner-search/index.html'), key: 'partnerSearch' },
      ];
      const matchedCore = coreRouteByFile.find((entry) => entry.file === resolvedFile);
      if (matchedCore) {
        const extraSlugs = SUGARPUSH_MULTILANG_ROUTE_SLUGS[matchedCore.key];
        if (extraSlugs) {
          const extraLinks: string[] = [];
          if (extraSlugs.fr && !/hreflang="fr"/i.test(next)) {
            extraLinks.push(`    <link rel="alternate" hreflang="fr" href="https://sugarpush.dance${extraSlugs.fr}" />`);
          }
          if (extraSlugs.pl && !/hreflang="pl"/i.test(next)) {
            extraLinks.push(`    <link rel="alternate" hreflang="pl" href="https://sugarpush.dance${extraSlugs.pl}" />`);
          }
          if (extraLinks.length > 0) {
            next = next.replace(
              /(<link\s+rel="alternate"\s+hreflang="x-default"\s+href="[^"]*"\s*\/?>)/i,
              `${extraLinks.join('\n')}\n    $1`,
            );
          }
        }
      }

      if (isHome) {
        const title = isEn ? ACTIVE_BRAND.seo.homeTitleEn : ACTIVE_BRAND.seo.homeTitleDe;
        const desc = isEn ? ACTIVE_BRAND.seo.homeDescriptionEn : ACTIVE_BRAND.seo.homeDescriptionDe;
        const ogTitle = isEn ? ACTIVE_BRAND.seo.homeOgTitleEn : ACTIVE_BRAND.seo.homeOgTitleDe;
        const ogDesc = isEn
          ? ACTIVE_BRAND.seo.homeOgDescriptionEn
          : ACTIVE_BRAND.seo.homeOgDescriptionDe;
        next = next
          .replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`)
          .replace(
            /<meta name="description" content="[^"]*"\s*\/>/i,
            `<meta name="description" content="${escapeHtml(desc)}" />`,
          )
          .replace(
            /<meta property="og:title" content="[^"]*"\s*\/>/i,
            `<meta property="og:title" content="${escapeHtml(ogTitle)}" />`,
          )
          .replace(
            /<meta property="og:description" content="[^"]*"\s*\/>/i,
            `<meta property="og:description" content="${escapeHtml(ogDesc)}" />`,
          )
          .replace(
            /<meta property="og:image:alt" content="[^"]*"\s*\/>/i,
            `<meta property="og:image:alt" content="${escapeHtml(ogTitle)}" />`,
          )
          .replace(
            /<meta name="twitter:title" content="[^"]*"\s*\/>/i,
            `<meta name="twitter:title" content="${escapeHtml(ACTIVE_BRAND.title)}" />`,
          )
          .replace(
            /<meta name="twitter:description" content="[^"]*"\s*\/>/i,
            `<meta name="twitter:description" content="${escapeHtml(ogDesc)}" />`,
          );

        const sugarPushHomeUrl = isEn ? 'https://sugarpush.dance/' : 'https://sugarpush.dance/de/';
        const sugarPushJsonLd = JSON.stringify(
          {
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebSite',
                '@id': `${sugarPushHomeUrl}#website`,
                url: sugarPushHomeUrl,
                name: 'sugarpush.dance',
                alternateName: ['SugarPush', 'Sugar Push'],
                inLanguage: isEn ? 'en-GB' : 'de-DE',
                potentialAction: {
                  '@type': 'SearchAction',
                  target: {
                    '@type': 'EntryPoint',
                    urlTemplate: `${sugarPushHomeUrl}?q={search_term_string}`,
                  },
                  'query-input': 'required name=search_term_string',
                },
              },
              {
                '@type': 'Organization',
                '@id': 'https://sugarpush.dance/#organization',
                name: 'sugarpush.dance',
                alternateName: ['SugarPush', 'Sugar Push'],
                url: 'https://sugarpush.dance/',
                logo: 'https://sugarpush.dance/logo-512.png',
                image: ACTIVE_BRAND.seo.defaultOgImage,
                description: desc,
                ...(ACTIVE_BRAND.seo.sameAs?.length
                  ? { sameAs: [...ACTIVE_BRAND.seo.sameAs] }
                  : {}),
              },
            ],
          },
          null,
          2,
        );
        next = next.replace(
          /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
          `<script type="application/ld+json">\n    ${sugarPushJsonLd}\n    </script>`,
        );
      } else {
        const eventsIndex = path.resolve(process.cwd(), 'events/index.html');
        const enEventsIndex = path.resolve(process.cwd(), 'en/events/index.html');
        const karteIndex = path.resolve(process.cwd(), 'karte/index.html');
        const kalenderIndex = path.resolve(process.cwd(), 'kalender/index.html');
        const planerIndex = path.resolve(process.cwd(), 'planer/index.html');
        const netzwerkIndex = path.resolve(process.cwd(), 'netzwerk/index.html');
        const enMapIndex = path.resolve(process.cwd(), 'en/map/index.html');
        const enCalendarIndex = path.resolve(process.cwd(), 'en/calendar/index.html');
        const enPlannerIndex = path.resolve(process.cwd(), 'en/planner/index.html');
        const enNetworkIndex = path.resolve(process.cwd(), 'en/network/index.html');
        next = next
          .replace(/West Coast Swing Hannover &amp; Region/g, ACTIVE_BRAND.title)
          .replace(/West Coast Swing Hannover & Region/g, ACTIVE_BRAND.title)
          .replace(/\|\s*WCS Hannover\b/g, `| ${ACTIVE_BRAND.title}`);
        if (resolvedFile === eventsIndex) {
          next = next
            .replace(
              /in Hannover, Region(?:, Deutschland)? &amp; Europa/g,
              'in Europa &amp; weltweit',
            )
            .replace(/in Hannover, Deutschland und Europa/g, 'in Europa und weltweit')
            .replace(
              /West Coast Swing Events &amp; Termine Hannover, Deutschland &amp; Europa/g,
              'Sugar Push – West Coast Swing Events &amp; Socials in Europa &amp; weltweit',
            );
        } else if (resolvedFile === enEventsIndex) {
          next = next.replace(/in Hannover, Germany, and across Europe/g, 'across Europe and beyond');
        } else if (resolvedFile === karteIndex) {
          next = next
            .replace(/in Hannover & Umgebung/g, 'in Europa & weltweit')
            .replace(/in Hannover, Niedersachsen (?:und|&amp;) Europa/g, 'in Europa &amp; weltweit')
            .replace(/Umkreissuche Hannover &amp; Region/g, 'Event-Suche in Europa &amp; weltweit')
            .replace(/nach Entfernung ab Hannover/g, 'nach Stadt, Land und Entfernung')
            .replace(/<a href="\/">Zur Startseite<\/a>/g, '<a href="/de/">Zur Startseite</a>')
            .replace(/<a href="\/kalender\/">/g, '<a href="/de/kalender/">')
            .replace(/<a href="\/bpm\/">/g, '<a href="/de/bpm/">');
        } else if (resolvedFile === kalenderIndex) {
          next = next
            .replace(/für Hannover (?:&|&amp;) Region:/g, 'für Europa &amp; weltweit:')
            .replace(
              /Terminplanung Hannover &amp; Region/g,
              'Terminplanung in Europa &amp; weltweit',
            );
        } else if (resolvedFile === planerIndex) {
          next = next
            .replace(/für Hannover, Deutschland &amp; Europa:/g, 'für Europa &amp; weltweit:')
            .replace(/für Hannover, Deutschland & Europa:/g, 'für Europa & weltweit:')
            .replace(/Hannover, Deutschland &amp; Europa/g, 'Europa &amp; weltweit');
        } else if (
          resolvedFile === enMapIndex ||
          resolvedFile === enCalendarIndex ||
          resolvedFile === enPlannerIndex
        ) {
          next = next.replace(
            /for Hannover, Germany &amp; Europe:/g,
            'for Europe &amp; beyond:',
          );
        } else if (resolvedFile === netzwerkIndex) {
          next = next
            .replace(
              /West Coast Swing, die Swing-Tanzszene in Hannover und deutschsprachige Wissens- und Community-Portale\./g,
              'West Coast Swing, internationale Community-Portale und hilfreiche Ressourcen für Tänzerinnen und Tänzer.',
            )
            .replace(
              /rund um West Coast Swing in Hannover &amp; Region/g,
              'rund um West Coast Swing international',
            );
        } else if (resolvedFile === enNetworkIndex) {
          next = next
            .replace(
              /West Coast Swing, the Hannover swing dance scene, and helpful German-speaking knowledge and community portals\./g,
              'West Coast Swing, international community portals, and helpful resources for dancers.',
            )
            .replace(
              /around West Coast Swing in Hannover &amp; Region/g,
              'around West Coast Swing internationally',
            );
        }
      }

      if (!isEn) {
        next = next
          .replace(/<a href="\/">Zur Startseite<\/a>/g, '<a href="/de/">Zur Startseite</a>')
          .replace(/<a href="\/events\/">/g, '<a href="/de/events/">')
          .replace(/<a href="\/kalender\/">/g, '<a href="/de/kalender/">')
          .replace(/<a href="\/karte\/">/g, '<a href="/de/karte/">')
          .replace(/<a href="\/bpm\/">/g, '<a href="/de/bpm/">')
          .replace(/<a href="\/wsdc\/">/g, '<a href="/de/wsdc/">');
      }

      // Single-Source-of-Truth pre-hydration HTML injection (DE/EN)
      const boardPresetByFile: Array<{ file: string; preset: 'all' | 'tickets' | 'partner'; locale: 'de' | 'en' }> = [
        { file: path.resolve(process.cwd(), 'swap-board/index.html'), preset: 'all', locale: 'de' },
        { file: path.resolve(process.cwd(), 'en/swap-board/index.html'), preset: 'all', locale: 'en' },
        { file: path.resolve(process.cwd(), 'ticket-swap/index.html'), preset: 'tickets', locale: 'de' },
        { file: path.resolve(process.cwd(), 'en/ticket-swap/index.html'), preset: 'tickets', locale: 'en' },
        { file: path.resolve(process.cwd(), 'partner-search/index.html'), preset: 'partner', locale: 'de' },
        { file: path.resolve(process.cwd(), 'en/partner-search/index.html'), preset: 'partner', locale: 'en' },
      ];
      const matchedBoard = boardPresetByFile.find((entry) => entry.file === resolvedFile);
      if (matchedBoard) {
        const boardMain = renderBoardLandingStaticMainHtml(matchedBoard.preset, matchedBoard.locale);
        next = next.replace(/<main\b[^>]*>[\s\S]*?<\/main>/i, boardMain);
        if (!/<script[^>]*type="application\/ld\+json"[^>]*>/i.test(next)) {
          const faqJsonLd = JSON.stringify(
            buildBoardLandingFaqJsonLd(matchedBoard.preset, matchedBoard.locale),
            null,
            2,
          );
          next = next.replace(
            /<\/head>/i,
            `    <script type="application/ld+json">\n${faqJsonLd}\n    </script>\n</head>`,
          );
        }
      } else if (
        resolvedFile === path.resolve(process.cwd(), 'about/index.html') ||
        resolvedFile === path.resolve(process.cwd(), 'en/about/index.html')
      ) {
        next = next.replace(
          /<main\b[^>]*>[\s\S]*?<\/main>/i,
          renderAboutStaticMainHtml(isEn ? 'en' : 'de'),
        );
      } else if (
        resolvedFile === path.resolve(process.cwd(), 'for-organizers/index.html') ||
        resolvedFile === path.resolve(process.cwd(), 'en/for-organizers/index.html')
      ) {
        next = next.replace(
          /<main\b[^>]*>[\s\S]*?<\/main>/i,
          renderForOrganizersStaticMainHtml(isEn ? 'en' : 'de'),
        );
      } else if (
        resolvedFile === path.resolve(process.cwd(), 'netzwerk/index.html') ||
        resolvedFile === path.resolve(process.cwd(), 'en/network/index.html')
      ) {
        const netLocale: Locale = isEn ? 'en' : 'de';
        const groups = groupNetworkLinksBySection(NETWORK_LINKS, netLocale);
        const homeHref = getLocalizedRoute('home', netLocale);
        const netSections = groups
          .map(
            ({ section, items }) =>
              `<section><h2>${escapeHtml(section.title)}</h2><p>${escapeHtml(section.subtitle)}</p><ul>${items
                .map(
                  (item) =>
                    `<li><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.name)}</a> (${escapeHtml(item.scopeLabel)}) – ${escapeHtml(item.description)}</li>`,
                )
                .join('')}</ul></section>`,
          )
          .join('');
        const netMain = `<main><h1>${escapeHtml(t('network.heading', netLocale))}</h1><p>${escapeHtml(t('network.lead', netLocale))}</p>${netSections}<section><h2>${escapeHtml(t('network.ctaHeading', netLocale))}</h2><p>${escapeHtml(t('network.ctaBody', netLocale))}</p></section><p><a href="${escapeHtml(homeHref)}">${escapeHtml(t('common.home', netLocale))}</a>${ACTIVE_BRAND.features.organizersDirectory ? ` · <a href="/veranstalter/">${escapeHtml(t('network.ctaOrganizers', netLocale))}</a>` : ''}</p></main>`;
        next = next.replace(/<main\b[^>]*>[\s\S]*?<\/main>/i, netMain);
      }

      next = next.replace(/learn global\. share local\./g, getLocalizedClaim(isEn ? 'en' : 'de'));
      return next;
    },
  };
}

/**
 * Verschiebt im Sugar-Push-Build die gebauten HTML-Seiten sauber auf
 * EN-Root (`/`, `/planner/`, `/map/`, ...) und DE-Unterordner (`/de/`, `/de/planer/`, ...).
 * Statische Event-Detailseiten unter `events/<slug>/` bleiben unverändert.
 */
function relocateSugarPushLocaleRoutes(outDir: string): void {
  const moves: Array<{ deFrom: string; deTo: string; enFrom: string; enTo: string }> = [
    { deFrom: 'index.html', deTo: 'de/index.html', enFrom: 'en/index.html', enTo: 'index.html' },
    {
      deFrom: 'events/index.html',
      deTo: 'de/events/index.html',
      enFrom: 'en/events/index.html',
      enTo: 'events/index.html',
    },
    {
      deFrom: 'kalender/index.html',
      deTo: 'de/kalender/index.html',
      enFrom: 'en/calendar/index.html',
      enTo: 'calendar/index.html',
    },
    {
      deFrom: 'karte/index.html',
      deTo: 'de/karte/index.html',
      enFrom: 'en/map/index.html',
      enTo: 'map/index.html',
    },
    {
      deFrom: 'wsdc/index.html',
      deTo: 'de/wsdc/index.html',
      enFrom: 'en/wsdc/index.html',
      enTo: 'wsdc/index.html',
    },
    {
      deFrom: 'world-map/index.html',
      deTo: 'de/weltkarte/index.html',
      enFrom: 'en/world-map/index.html',
      enTo: 'world-map/index.html',
    },
    {
      deFrom: 'pros/index.html',
      deTo: 'de/pros/index.html',
      enFrom: 'en/pros/index.html',
      enTo: 'pros/index.html',
    },
    {
      deFrom: 'insights/index.html',
      deTo: 'de/insights/index.html',
      enFrom: 'en/insights/index.html',
      enTo: 'insights/index.html',
    },
    {
      deFrom: 'insights/wsdc-progression/index.html',
      deTo: 'de/insights/wsdc-progression/index.html',
      enFrom: 'en/insights/wsdc-progression/index.html',
      enTo: 'insights/wsdc-progression/index.html',
    },
    {
      deFrom: 'insights/novice-division/index.html',
      deTo: 'de/insights/novice-division/index.html',
      enFrom: 'en/insights/novice-division/index.html',
      enTo: 'insights/novice-division/index.html',
    },
    {
      deFrom: 'insights/wcs-regions/index.html',
      deTo: 'de/insights/wcs-regions/index.html',
      enFrom: 'en/insights/wcs-regions/index.html',
      enTo: 'insights/wcs-regions/index.html',
    },
    {
      deFrom: 'bpm/index.html',
      deTo: 'de/bpm/index.html',
      enFrom: 'en/bpm/index.html',
      enTo: 'bpm/index.html',
    },
    {
      deFrom: 'melden/index.html',
      deTo: 'de/melden/index.html',
      enFrom: 'en/submit/index.html',
      enTo: 'submit/index.html',
    },
    {
      deFrom: 'about/index.html',
      deTo: 'de/ueber-uns/index.html',
      enFrom: 'en/about/index.html',
      enTo: 'about/index.html',
    },
    {
      deFrom: 'for-organizers/index.html',
      deTo: 'de/fuer-veranstalter/index.html',
      enFrom: 'en/for-organizers/index.html',
      enTo: 'for-organizers/index.html',
    },
    {
      deFrom: 'swap-board/index.html',
      deTo: 'de/pinnwand/index.html',
      enFrom: 'en/swap-board/index.html',
      enTo: 'swap-board/index.html',
    },
    {
      deFrom: 'ticket-swap/index.html',
      deTo: 'de/ticket-tausch/index.html',
      enFrom: 'en/ticket-swap/index.html',
      enTo: 'ticket-swap/index.html',
    },
    {
      deFrom: 'partner-search/index.html',
      deTo: 'de/partnersuche/index.html',
      enFrom: 'en/partner-search/index.html',
      enTo: 'partner-search/index.html',
    },
  ];

  // Zuerst alle DE-Dateien nach /de/ kopieren (damit index.html / wsdc/index.html / bpm/index.html / events/index.html nicht überschrieben werden)
  for (const m of moves) {
    const src = path.join(outDir, m.deFrom);
    const dst = path.join(outDir, m.deTo);
    if (fs.existsSync(src)) {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
    }
  }

  // Danach alle EN-Dateien auf den Root verschieben
  for (const m of moves) {
    const src = path.join(outDir, m.enFrom);
    const dst = path.join(outDir, m.enTo);
    if (fs.existsSync(src)) {
      fs.mkdirSync(path.dirname(dst), { recursive: true });
      fs.copyFileSync(src, dst);
    }
  }

  // Alte/doppelte Verzeichnisse aufräumen (events/ bleibt für events/index.html + events/<slug>/)
  for (const obsoleteDir of ['en', 'planer', 'kalender', 'karte', 'melden', 'netzwerk', 'network', path.join('de', 'netzwerk')]) {
    const p = path.join(outDir, obsoleteDir);
    if (fs.existsSync(p)) {
      fs.rmSync(p, { recursive: true, force: true });
    }
  }
}

/**
 * Kopiert beim Production-Build ausschließlich die Root-Assets des aktiven Brands
 * aus public/brands/<brand>/ in dist/ und entfernt Hannover-Altlasten bei Sugar Push.
 */
function copyBrandAssets(): Plugin {
  return {
    name: 'wcs-copy-brand-assets',
    apply: 'build',
    closeBundle() {
      const distBrandsDir = path.join(OUT_DIR, 'brands');
      if (fs.existsSync(distBrandsDir)) {
        fs.rmSync(distBrandsDir, { recursive: true, force: true });
      }

      const brandSrcDir = path.resolve(process.cwd(), 'public', 'brands', ACTIVE_BRAND.id);
      if (fs.existsSync(brandSrcDir)) {
        for (const entry of fs.readdirSync(brandSrcDir)) {
          const srcPath = path.join(brandSrcDir, entry);
          const destPath = path.join(OUT_DIR, entry);
          const stat = fs.statSync(srcPath);
          if (stat.isDirectory()) {
            fs.cpSync(srcPath, destPath, { recursive: true, force: true });
          } else if (stat.isFile()) {
            fs.copyFileSync(srcPath, destPath);
          }
        }
      }

      if (ACTIVE_BRAND.id === 'sugarpush') {
        relocateSugarPushLocaleRoutes(OUT_DIR);
        const hannoverOnlyFiles = [
          'CNAME',
          'google0206b896824065dd.html',
          '5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt',
          'logo-hannover.jpg',
        ];
        for (const f of hannoverOnlyFiles) {
          const p = path.join(OUT_DIR, f);
          if (fs.existsSync(p)) fs.rmSync(p, { force: true });
        }
        const veranstalterDir = path.join(OUT_DIR, 'veranstalter');
        if (fs.existsSync(veranstalterDir)) {
          fs.rmSync(veranstalterDir, { recursive: true, force: true });
        }
      } else {
        for (const spOnlyDir of [
          'for-organizers',
          path.join('en', 'for-organizers'),
          'insights',
          path.join('en', 'insights'),
          ...['swap-board', 'ticket-swap', 'partner-search'].flatMap((d) => [d, path.join('en', d)]),
        ]) {
          const p = path.join(OUT_DIR, spOnlyDir);
          if (fs.existsSync(p)) {
            fs.rmSync(p, { recursive: true, force: true });
          }
        }
      }

      // Automatische 301-Redirects für geänderte Event-Slugs (D1 Migration 036)
      const slugRedirectsPath = path.resolve(process.cwd(), 'public', 'data', 'event-slug-redirects.json');
      const outRedirectsPath = path.join(OUT_DIR, '_redirects');
      if (fs.existsSync(slugRedirectsPath) && fs.existsSync(outRedirectsPath)) {
        try {
          const payload = JSON.parse(fs.readFileSync(slugRedirectsPath, 'utf8')) as EventSlugRedirectsPayload;
          const entries = Array.isArray(payload?.redirects) ? payload.redirects : [];
          if (entries.length > 0) {
            const existingText = fs.readFileSync(outRedirectsPath, 'utf8');
            const existingRedirectSources = new Set<string>();
            for (const rawLine of existingText.split(/\r?\n/)) {
              const line = rawLine.trim();
              if (!line || line.startsWith('#')) continue;
              const src = line.split(/\s+/)[0];
              if (src) existingRedirectSources.add(src);
            }
            const autoLines = buildBrandEventRedirectLines(entries, {
              brandId: ACTIVE_BRAND.id,
              existingFileExists: (relPath) =>
                fs.existsSync(path.join(OUT_DIR, relPath.replace(/^\/+/, ''))),
              existingRedirectSources,
            });
            if (autoLines.length > 0) {
              const sep = existingText.endsWith('\n') ? '\n' : '\n\n';
              fs.writeFileSync(
                outRedirectsPath,
                `${existingText}${sep}# Auto-generated event slug redirects (from D1 event_slug_redirects)\n${autoLines.join('\n')}\n`,
                'utf8',
              );
              console.log(
                `✓ [${ACTIVE_BRAND.id}] ${autoLines.length} automatische Event-Slug-Redirects an _redirects angehängt.`,
              );
            }
          }
        } catch (err) {
          console.warn(
            `⚠ [${ACTIVE_BRAND.id}] event-slug-redirects.json konnte nicht verarbeitet werden:`,
            err instanceof Error ? err.message : err,
          );
        }
      }
    },
  };
}

/**
 * Erzeugt nach dem Production-Build für jedes aktive Angebot (regional sowie alle WSDC-Festivals)
 * eine eigene statische Detailseite dist/events/<slug>/index.html sowie eine aktuelle dist/sitemap.xml.
 */
function generateEventDetailPages(): Plugin {
  return {
    name: 'wcs-generate-event-detail-pages',
    apply: 'build',
    closeBundle() {
      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return;

      try {
        const payload = loadMergedEventsFromDisk(eventsPath);
        if (!Array.isArray(payload.events) || payload.events.length === 0) return;

        const outDir = OUT_DIR;
        const translationsPath = path.resolve(process.cwd(), 'public/data/translations-en.json');
        const enTranslations = loadMergedEnTranslationsFromDisk(translationsPath);

        const enTranslationResults = new Map<
          string,
          { event: WcsEvent; hasTranslatedDescription: boolean }
        >();
        const eventsEn = payload.events.map((ev) => {
          const translated = applyEventTranslation(ev, enTranslations[ev.id]);
          enTranslationResults.set(ev.id, translated);
          return translated.event;
        });
        const deTranslations = loadMergedLangTranslationsFromDisk(
          path.dirname(translationsPath),
          'de',
        );
        const hasDeTranslations = Object.keys(deTranslations).length > 0;
        const eventsDe = hasDeTranslations
          ? payload.events.map((ev) => applyEventTranslation(ev, deTranslations[ev.id]).event)
          : payload.events;
        const eventsDeById = hasDeTranslations ? new Map(eventsDe.map((ev) => [ev.id, ev])) : null;
        const deContext = buildEventDetailRenderContext(eventsDe);
        const enContext = buildEventDetailRenderContext(eventsEn);
        const writeHashedAsset = (baseName: string, ext: string, content: string): string => {
          const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 8);
          const assetsDir = path.join(outDir, 'assets');
          fs.mkdirSync(assetsDir, { recursive: true });
          const fileName = `${baseName}.${hash}.${ext}`;
          fs.writeFileSync(path.join(assetsDir, fileName), content, 'utf8');
          return `/assets/${fileName}`;
        };
        const cssHref = writeHashedAsset('event-detail', 'css', getEventDetailSharedCss());
        const deScriptSrc = writeHashedAsset(
          'event-detail-de',
          'js',
          getEventDetailSharedScript(ACTIVE_BRAND.id, 'de'),
        );
        const enScriptSrc = writeHashedAsset(
          'event-detail-en',
          'js',
          getEventDetailSharedScript(ACTIVE_BRAND.id, 'en'),
        );
        const detailEvents = payload.events.filter((ev) => hasEventDetailPage(ev));
        let regionalCount = 0;
        let wsdcIndexCount = 0;
        let wsdcNoindexCount = 0;
        let enTranslatedCount = 0;
        const missingEnEvents: string[] = [];

        const cityPages = selectCityLandingPages(
          payload.events,
          ACTIVE_BRAND,
          loadPublishedCityLandingSlugs(ACTIVE_BRAND.id),
        );
        const countryPages = selectWsdcCountryLandingPages(payload.events, ACTIVE_BRAND);
        const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
        const baseOrigin = ACTIVE_BRAND.canonicalUrl.replace(/\/$/, '');
        const dataDir = path.dirname(translationsPath);
        const frTranslations = isSugarPush ? loadMergedLangTranslationsFromDisk(dataDir, 'fr') : {};
        const plTranslations = isSugarPush ? loadMergedLangTranslationsFromDisk(dataDir, 'pl') : {};
        const multilangSitemapEntries: SitemapExtraEntry[] = [];
        const extraLocaleEventCounts: Record<ExtraSeoLocale, number> = { fr: 0, pl: 0 };

        for (const ev of detailEvents) {
          const generatedLocales = getEventGeneratedLocales(ev, ACTIVE_BRAND);
          if (generatedLocales.length === 0) continue;

          const slug = buildEventSlug(ev);
          const deTargetDir = isSugarPush
            ? path.join(outDir, 'de', 'events', slug)
            : path.join(outDir, 'events', slug);
          const enTargetDir = isSugarPush
            ? path.join(outDir, 'events', slug)
            : path.join(outDir, 'en', 'events', slug);

          const cityMatch = findCityLandingForEvent(ev, cityPages);
          const countryMatch = findWsdcCountryLandingForEvent(ev, countryPages);
          const landingLinksDe: Array<{ label: string; href: string }> = [];
          const landingLinksEn: Array<{ label: string; href: string }> = [];
          if (cityMatch) {
            landingLinksDe.push({
              label: `Alle Termine in ${cityMatch.cityName}`,
              href: getCityLandingPath(cityMatch.slug, 'de', ACTIVE_BRAND),
            });
            landingLinksEn.push({
              label: `All events in ${cityMatch.cityName}`,
              href: getCityLandingPath(cityMatch.slug, 'en', ACTIVE_BRAND),
            });
          }
          if (countryMatch) {
            landingLinksDe.push({
              label: `Alle WSDC-Events in ${countryMatch.nameDe}`,
              href: getWsdcCountryLandingPath(countryMatch, 'de', ACTIVE_BRAND),
            });
            landingLinksEn.push({
              label: `All WSDC events in ${countryMatch.nameEn}`,
              href: getWsdcCountryLandingPath(countryMatch, 'en', ACTIVE_BRAND),
            });
          }

          const spEventAlternates = isSugarPush
            ? buildSugarPushEventAlternates(ev, ACTIVE_BRAND)
            : undefined;
          const spEventLocales = isSugarPush ? getSugarPushEventLocales(ev, ACTIVE_BRAND) : [];

          if (generatedLocales.includes('de')) {
            fs.mkdirSync(deTargetDir, { recursive: true });
            const evDe = eventsDeById?.get(ev.id) ?? ev;
            const html = renderStaticEventDetailHtml(evDe, eventsDe, {
              locale: 'de',
              landingLinks: landingLinksDe,
              context: deContext,
              externalAssets: { cssHref, scriptSrc: deScriptSrc },
              hreflangAlternates: spEventAlternates,
            });
            fs.writeFileSync(path.join(deTargetDir, 'index.html'), html, 'utf8');
          }

          if (generatedLocales.includes('en')) {
            const enRes =
              enTranslationResults.get(ev.id) ?? applyEventTranslation(ev, enTranslations[ev.id]);
            const { event: evEn, hasTranslatedDescription } = enRes;
            const isNativeEn = String(ev.sourceLang || '').trim().toLowerCase() === 'en';
            const hasEnContent = hasTranslatedDescription || isNativeEn;
            if (hasEnContent) {
              enTranslatedCount += 1;
            } else if ((ev.beschreibung || '').trim()) {
              missingEnEvents.push(`${ev.id} (${ev.titel})`);
            }
            fs.mkdirSync(enTargetDir, { recursive: true });
            const enHtml = renderStaticEventDetailHtml(evEn, eventsEn, {
              locale: 'en',
              hasEnTranslation: hasEnContent,
              landingLinks: landingLinksEn,
              context: enContext,
              externalAssets: { cssHref, scriptSrc: enScriptSrc },
              hreflangAlternates: spEventAlternates,
            });
            fs.writeFileSync(path.join(enTargetDir, 'index.html'), enHtml, 'utf8');
          }

          if (isSugarPush) {
            const enFallback = enTranslations[ev.id];
            for (const extraLoc of ['fr', 'pl'] as const) {
              if (!spEventLocales.includes(extraLoc)) continue;
              const extraDir = path.join(outDir, extraLoc, 'events', slug);
              fs.mkdirSync(extraDir, { recursive: true });
              const extraHtml = renderExtraLocaleEventDetailHtml({
                locale: extraLoc,
                event: ev,
                localizedFields: extraLoc === 'fr' ? frTranslations[ev.id] : plTranslations[ev.id],
                fallbackEnFields: enFallback,
                brand: ACTIVE_BRAND,
                cssHref,
              });
              fs.writeFileSync(path.join(extraDir, 'index.html'), extraHtml, 'utf8');
              extraLocaleEventCounts[extraLoc] += 1;
              if (isIndexableEventPage(ev, ACTIVE_BRAND)) {
                multilangSitemapEntries.push({
                  loc: `${baseOrigin}/${extraLoc}/events/${slug}/`,
                  changefreq: 'weekly',
                  priority: ev.wsdc ? '0.65' : '0.7',
                  alternates: spEventAlternates,
                });
              }
            }
          }

          if (!ev.wsdc) regionalCount += 1;
          else if (isIndexableEventPage(ev)) wsdcIndexCount += 1;
          else wsdcNoindexCount += 1;
        }

        // Statische Stadt- & Länder-Landingpages generieren (docs/seo-landingpages.md)
        const landingSitemapEntries: SitemapExtraEntry[] = [];
        const localizeLandingEvents = (
          list: readonly WcsEvent[],
          loc: PublicLocale,
        ): WcsEvent[] => {
          if (loc === 'de') return [...list];
          const dict =
            loc === 'en' ? enTranslations : loc === 'fr' ? frTranslations : plTranslations;
          return list.map((ev) => applyEventTranslation(ev, dict[ev.id]).event);
        };

        const assetsDir = path.join(outDir, 'assets');
        const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];
        const digestJsFile = assetFiles.find((f) => /^landingDigest-.*\.js$/.test(f));
        const digestCssFile = assetFiles.find((f) => /^theme-.*\.css$/.test(f));
        const landingRenderOpts = {
          digestScriptUrl: digestJsFile ? `/assets/${digestJsFile}` : undefined,
          digestCssUrl: digestCssFile ? `/assets/${digestCssFile}` : undefined,
        };

        for (const page of cityPages) {
          const availableLocales = getCityLandingLocales(page, ACTIVE_BRAND);
          const xDefaultLoc: PublicLocale = isSugarPush ? 'en' : 'de';
          const alternates = [
            ...availableLocales.map((loc) => ({
              hreflang: loc,
              href: `${baseOrigin}${getCityLandingPath(page.slug, loc, ACTIVE_BRAND)}`,
            })),
            {
              hreflang: 'x-default',
              href: `${baseOrigin}${getCityLandingPath(page.slug, xDefaultLoc, ACTIVE_BRAND)}`,
            },
          ];
          for (const loc of availableLocales) {
            const rel = getCityLandingPath(page.slug, loc, ACTIVE_BRAND);
            const targetDir = path.join(outDir, rel.replace(/^\/+/, ''));
            fs.mkdirSync(targetDir, { recursive: true });
            const localizedPage =
              loc === 'de' ? page : { ...page, events: localizeLandingEvents(page.events, loc) };
            fs.writeFileSync(
              path.join(targetDir, 'index.html'),
              renderLandingPageHtml(
                localizedPage,
                loc,
                ACTIVE_BRAND,
                cityPages,
                availableLocales,
                landingRenderOpts,
              ),
              'utf8',
            );
            landingSitemapEntries.push({
              loc: `${baseOrigin}${rel}`,
              changefreq: 'daily',
              priority: '0.85',
              alternates,
            });
          }
        }

        for (const page of countryPages) {
          const availableLocales = getWsdcCountryLandingLocales(ACTIVE_BRAND);
          const alternates = [
            ...availableLocales.map((loc) => ({
              hreflang: loc,
              href: `${baseOrigin}${getWsdcCountryLandingPath(page, loc, ACTIVE_BRAND)}`,
            })),
            {
              hreflang: 'x-default',
              href: `${baseOrigin}${getWsdcCountryLandingPath(page, 'en', ACTIVE_BRAND)}`,
            },
          ];
          for (const loc of availableLocales) {
            const rel = getWsdcCountryLandingPath(page, loc, ACTIVE_BRAND);
            const targetDir = path.join(outDir, rel.replace(/^\/+/, ''));
            fs.mkdirSync(targetDir, { recursive: true });
            const localizedPage =
              loc === 'de' ? page : { ...page, events: localizeLandingEvents(page.events, loc) };
            fs.writeFileSync(
              path.join(targetDir, 'index.html'),
              renderLandingPageHtml(
                localizedPage,
                loc,
                ACTIVE_BRAND,
                countryPages,
                availableLocales,
                landingRenderOpts,
              ),
              'utf8',
            );
            landingSitemapEntries.push({
              loc: `${baseOrigin}${rel}`,
              changefreq: 'weekly',
              priority: '0.85',
              alternates,
            });
          }
        }

        const todayIso = payload.todayIso || new Date().toISOString().slice(0, 10);
        const proSitemapEntries: SitemapExtraEntry[] = [];
        if (ACTIVE_BRAND.id === 'sugarpush') {
          let curatedProfiles: ProProfilesPayload['profiles'] = {};
          const profilesPath = path.resolve(process.cwd(), 'public/data/pro-profiles.json');
          if (fs.existsSync(profilesPath)) {
            try {
              const parsed = JSON.parse(fs.readFileSync(profilesPath, 'utf8')) as ProProfilesPayload;
              if (parsed && typeof parsed.profiles === 'object') {
                curatedProfiles = parsed.profiles;
              }
            } catch {
              // Optional curated profiles JSON
            }
          }
          const readProTr = (lang: 'fr' | 'pl'): Record<string, ProProfileTranslationEntry> => {
            const p = path.resolve(process.cwd(), `public/data/pro-profiles-translations-${lang}.json`);
            if (!fs.existsSync(p)) return {};
            try {
              const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as {
                translations?: Record<string, ProProfileTranslationEntry>;
              };
              return parsed?.translations && typeof parsed.translations === 'object'
                ? parsed.translations
                : {};
            } catch {
              return {};
            }
          };
          const frTrMap = readProTr('fr');
          const plTrMap = readProTr('pl');
          const proBackLinks: Record<ProSsgLocale, { label: string; href: string }> = {
            en: { label: '← Back to all pros', href: '/pros/' },
            de: { label: '← Zurück zu allen Pros', href: '/de/pros/' },
            fr: { label: '← Retour à tous les Pros', href: '/fr/pros/' },
            pl: { label: '← Powrót do wszystkich Pros', href: '/pl/pros/' },
          };
          const pros = mergeCuratedPros(aggregatePros(payload.events, { todayIso }), curatedProfiles);
          for (const pro of pros) {
            const curated = curatedProfiles[pro.slug];
            const indexableLocales: ProSsgLocale[] = [];
            for (const loc of ['en', 'de', 'fr', 'pl'] as const) {
              const tr = loc === 'fr' ? frTrMap[pro.slug] : loc === 'pl' ? plTrMap[pro.slug] : undefined;
              const desc = buildProFallbackDescription(pro, loc, curated, tr);
              const canonicalUrl = `${baseOrigin}${getProRadarLocalPath(pro.slug, loc)}`;
              const staticHtml = buildProProfileStaticHtml({
                pro,
                locale: loc,
                brand: ACTIVE_BRAND,
                canonicalUrl,
                description: desc,
                curated,
                translation: tr,
                backLabel: proBackLinks[loc].label,
                backHref: proBackLinks[loc].href,
              });
              if (
                isProProfileIndexable({
                  pro,
                  locale: loc,
                  curated,
                  translation: tr,
                  staticHtml,
                })
              ) {
                indexableLocales.push(loc);
              }
            }
            if (indexableLocales.length === 0) continue;
            const defaultLoc = indexableLocales.includes('en') ? 'en' : indexableLocales[0];
            const alternates = [
              ...indexableLocales.map((loc) => ({
                hreflang: loc,
                href: `${baseOrigin}${getProRadarLocalPath(pro.slug, loc)}`,
              })),
              {
                hreflang: 'x-default',
                href: `${baseOrigin}${getProRadarLocalPath(pro.slug, defaultLoc)}`,
              },
            ];
            for (const loc of indexableLocales) {
              proSitemapEntries.push({
                loc: `${baseOrigin}${getProRadarLocalPath(pro.slug, loc)}`,
                changefreq: 'weekly',
                priority: '0.7',
                alternates,
              });
            }
          }
        }
        if (isSugarPush) {
          const localizedCoreMeta: Record<
            'fr' | 'pl',
            Record<string, { title: string; description: string; ogLocale: string; ogImage: string }>
          > = {
            fr: {
              home: {
                title: 'Sugar Push – Événements West Coast Swing (WSDC, Pro & Socials)',
                description:
                  'Pensé avec soin pour le West Coast Swing : cours & socials locaux, festivals WSDC, profils Pro, histoires de données et échanges – gratuit.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              planer: {
                title: 'Planificateur West Coast Swing – Sugar Push',
                description:
                  'Frise annuelle et détection de conflits de week-end pour les festivals WSDC, workshops Pro et socials en Europe.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              events: {
                title: 'Tous les événements WCS – Sugar Push',
                description:
                  'Liste filtrable des festivals WSDC, workshops Pro, cours et soirées West Coast Swing.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              kalender: {
                title: 'Calendrier mensuel WCS – Sugar Push',
                description:
                  'Calendrier mensuel West Coast Swing avec export ICS et filtres par ville, rayon et catégorie.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              karte: {
                title: 'Carte des événements WCS – Sugar Push',
                description:
                  'Carte interactive West Coast Swing avec recherche par rayon autour de votre ville.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              wsdc: {
                title: 'Festivals WSDC West Coast Swing – Sugar Push',
                description:
                  'Tous les événements WSDC Registry et Trial dans le monde avec dates, villes et liens officiels.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              worldMap: {
                title: 'Carte mondiale WCS – Sugar Push',
                description:
                  'Carte mondiale interactive des événements West Coast Swing, festivals WSDC et scènes locales.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              pros: {
                title: 'Pros & Professeurs WCS – Sugar Push',
                description:
                  'Stages Pro, intensives et profils des professeurs invités West Coast Swing en Europe.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              insights: {
                title: INSIGHTS_SEO_META.insights.fr.title,
                description: INSIGHTS_SEO_META.insights.fr.description,
                ogLocale: INSIGHTS_SEO_META.insights.fr.ogLocale,
                ogImage: INSIGHTS_SEO_META.insights.fr.ogImage,
              },
              wsdcProgression: {
                title: INSIGHTS_SEO_META.wsdcProgression.fr.title,
                description: INSIGHTS_SEO_META.wsdcProgression.fr.description,
                ogLocale: INSIGHTS_SEO_META.wsdcProgression.fr.ogLocale,
                ogImage: INSIGHTS_SEO_META.wsdcProgression.fr.ogImage,
              },
              noviceDivision: {
                title: INSIGHTS_SEO_META.noviceDivision.fr.title,
                description: INSIGHTS_SEO_META.noviceDivision.fr.description,
                ogLocale: INSIGHTS_SEO_META.noviceDivision.fr.ogLocale,
                ogImage: INSIGHTS_SEO_META.noviceDivision.fr.ogImage,
              },
              bpm: {
                title: 'Compteur BPM WCS – Sugar Push',
                description:
                  'Compteur BPM Tap Tempo et repères musicaux pour le West Coast Swing.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/fr.png`,
              },
              about: {
                title: 'À propos de sugarpush.dance – You are West Coast Swing',
                description:
                  'Projet communautaire West Coast Swing indépendant : sans publicité, sans frais, sans compte. Conçu pour les danseurs et les organisateurs d’événements.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/about.png`,
              },
              forOrganizers: {
                title: 'Pour les organisateurs – Intégrer le tableau | sugarpush.dance',
                description:
                  'Intégrez gratuitement le tableau liste d’attente & billets de sugarpush.dance sur votre site d’événement – par lien direct, Web Component ou DIV + chargeur JS.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/about.png`,
              },
              swapBoard: {
                title: 'Billets, partenaires & rencontres WCS | sugarpush.dance',
                description:
                  'Tableau communautaire West Coast Swing : échangez des billets, trouvez un partenaire pour la liste d’attente ou le Strictly, gratuitement et sans compte.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/swap-board.png`,
              },
              ticketSwap: {
                title: 'Revente de billets West Coast Swing | sugarpush.dance',
                description:
                  'Un pass en trop ou encore à la recherche d’un billet WCS ? Échangez vos billets gratuitement et sans frais entre danseurs – transfert chez l’organisateur.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/ticket-swap.png`,
              },
              partnerSearch: {
                title: 'Trouver un partenaire West Coast Swing | sugarpush.dance',
                description:
                  'Trouvez un partenaire pour l’inscription, le Strictly Swing ou les rencontres sociales WCS grâce au matching automatique Leaders / Followers.',
                ogLocale: 'fr_FR',
                ogImage: `${baseOrigin}/og/partner-search.png`,
              },
            },
            pl: {
              home: {
                title: 'Sugar Push – Wydarzenia West Coast Swing (WSDC, Pro i Socials)',
                description:
                  'Starannie i z sercem dla West Coast Swing: lokalne kursy i sociale, festiwale WSDC, profile Pro, historie z danych i uczciwe wymiany – za darmo.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              planer: {
                title: 'Planer West Coast Swing – Sugar Push',
                description:
                  'Oś czasu i sprawdzanie kolizji weekendów dla festiwali WSDC, warsztatów Pro i sociali w Europie.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              events: {
                title: 'Wszystkie wydarzenia WCS – Sugar Push',
                description:
                  'Filtrowalna lista festiwali WSDC, warsztatów Pro, kursów oraz imprez West Coast Swing.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              kalender: {
                title: 'Kalendarz miesięczny WCS – Sugar Push',
                description:
                  'Kalendarz miesięczny West Coast Swing z eksportem ICS i filtrami według miasta i kategorii.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              karte: {
                title: 'Mapa wydarzeń WCS – Sugar Push',
                description:
                  'Interaktywna mapa West Coast Swing z wyszukiwaniem w promieniu od wybranego miasta.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              wsdc: {
                title: 'Festiwale WSDC West Coast Swing – Sugar Push',
                description:
                  'Wszystkie wydarzenia WSDC Registry i Trial na świecie z datami, miastami i oficjalnymi linkami.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              worldMap: {
                title: 'Mapa świata WCS – Sugar Push',
                description:
                  'Interaktywna mapa świata wydarzeń West Coast Swing, festiwali WSDC i lokalnych scen.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              pros: {
                title: 'Pro i instruktorzy WCS – Sugar Push',
                description:
                  'Warsztaty Pro, intensives oraz profile instruktorów West Coast Swing w Europie.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              insights: {
                title: INSIGHTS_SEO_META.insights.pl.title,
                description: INSIGHTS_SEO_META.insights.pl.description,
                ogLocale: INSIGHTS_SEO_META.insights.pl.ogLocale,
                ogImage: INSIGHTS_SEO_META.insights.pl.ogImage,
              },
              wsdcProgression: {
                title: INSIGHTS_SEO_META.wsdcProgression.pl.title,
                description: INSIGHTS_SEO_META.wsdcProgression.pl.description,
                ogLocale: INSIGHTS_SEO_META.wsdcProgression.pl.ogLocale,
                ogImage: INSIGHTS_SEO_META.wsdcProgression.pl.ogImage,
              },
              noviceDivision: {
                title: INSIGHTS_SEO_META.noviceDivision.pl.title,
                description: INSIGHTS_SEO_META.noviceDivision.pl.description,
                ogLocale: INSIGHTS_SEO_META.noviceDivision.pl.ogLocale,
                ogImage: INSIGHTS_SEO_META.noviceDivision.pl.ogImage,
              },
              bpm: {
                title: 'Licznik BPM WCS – Sugar Push',
                description:
                  'Licznik BPM Tap Tempo i wskazówki muzyczne do West Coast Swing.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/pl.png`,
              },
              about: {
                title: 'O sugarpush.dance – You are West Coast Swing',
                description:
                  'Niezależny projekt społecznościowy West Coast Swing: bez reklam, bez opłat, bez konta. Stworzony dla tancerzy i organizatorów wydarzeń.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/about.png`,
              },
              forOrganizers: {
                title: 'Dla organizatorów – Osadź tablicę | sugarpush.dance',
                description:
                  'Osadź bezpłatną tablicę list oczekujących i biletów sugarpush.dance na stronie swojego wydarzenia – przez link bezpośredni, Web Component lub DIV + loader JS.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/about.png`,
              },
              swapBoard: {
                title: 'Bilety, partnerzy i spotkania WCS | sugarpush.dance',
                description:
                  'Tablica społeczności West Coast Swing: wymieniaj bilety, szukaj partnera na listę rezerwową lub do Strictly – bezpłatnie, bez prowizji i bez konta.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/swap-board.png`,
              },
              ticketSwap: {
                title: 'Wymiana biletów West Coast Swing | sugarpush.dance',
                description:
                  'Masz wolny pass albo szukasz biletu na wydarzenie WCS? Przekaż lub znajdź bilet bezpłatnie i bez prowizji – przepisanie danych obsługuje organizator.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/ticket-swap.png`,
              },
              partnerSearch: {
                title: 'Znajdź partnera West Coast Swing | sugarpush.dance',
                description:
                  'Znajdź partnera do rejestracji, Strictly Swing lub spotkań na wydarzeniach WCS dzięki automatycznemu dopasowaniu ról Leader / Follower.',
                ogLocale: 'pl_PL',
                ogImage: `${baseOrigin}/og/partner-search.png`,
              },
            },
          };

          const escapeAttr = (v: string): string =>
            v
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;');

          for (const routeKey of EXTRA_SEO_CORE_ROUTES) {
            const slugPair = SUGARPUSH_MULTILANG_ROUTE_SLUGS[routeKey];
            if (!slugPair) continue;
            const enPath = getLocalizedRoute(routeKey, 'en', ACTIVE_BRAND.id);
            const dePath = getLocalizedRoute(routeKey, 'de', ACTIVE_BRAND.id);
            const alternates = buildSugarPushCoreRouteAlternates(
              routeKey,
              enPath,
              dePath,
              ACTIVE_BRAND,
            );
            const preRelocateEnFile = path.join(outDir, 'en', enPath.replace(/^\/+/, ''), 'index.html');
            const postRelocateEnFile = path.join(outDir, enPath.replace(/^\/+/, ''), 'index.html');
            const enFile = fs.existsSync(preRelocateEnFile) ? preRelocateEnFile : postRelocateEnFile;
            const enSpaHtml = fs.existsSync(enFile) ? fs.readFileSync(enFile, 'utf8') : null;
            const hreflangBlock = alternates
              .map((a) => `<link rel="alternate" hreflang="${a.hreflang}" href="${escapeAttr(a.href)}" />`)
              .join('\n  ');

            for (const extraLoc of ['fr', 'pl'] as const) {
              const relPath = slugPair[extraLoc];
              const canonicalUrl = `${baseOrigin}${relPath}`;
              const targetDir = path.join(outDir, relPath.replace(/^\/+/, ''));
              fs.mkdirSync(targetDir, { recursive: true });
              const meta = localizedCoreMeta[extraLoc][routeKey];

              let html: string;
              if (enSpaHtml && meta) {
                html = enSpaHtml
                  .replace(/<html lang="[^"]*"/, `<html lang="${extraLoc}"`)
                  .replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeAttr(meta.title)}</title>`)
                  .replace(
                    /<meta name="description" content="[^"]*"\s*\/?>/,
                    `<meta name="description" content="${escapeAttr(meta.description)}" />`,
                  )
                  .replace(
                    /<link rel="canonical" href="[^"]*"\s*\/?>/,
                    `<link rel="canonical" href="${escapeAttr(canonicalUrl)}" />`,
                  )
                  .replace(/(?:[ \t]*<link rel="alternate" hreflang="[^"]*" href="[^"]*"\s*\/?>\r?\n?)+/, `  ${hreflangBlock}\n`)
                  .replace(
                    /<meta property="og:url" content="[^"]*"\s*\/?>/,
                    `<meta property="og:url" content="${escapeAttr(canonicalUrl)}" />`,
                  )
                  .replace(
                    /<meta property="og:title" content="[^"]*"\s*\/?>/,
                    `<meta property="og:title" content="${escapeAttr(meta.title)}" />`,
                  )
                  .replace(
                    /<meta property="og:description" content="[^"]*"\s*\/?>/,
                    `<meta property="og:description" content="${escapeAttr(meta.description)}" />`,
                  )
                  .replace(
                    /<meta property="og:locale" content="[^"]*"\s*\/?>/,
                    `<meta property="og:locale" content="${escapeAttr(meta.ogLocale)}" />`,
                  )
                  .replace(
                    /<meta property="og:image" content="[^"]*"\s*\/?>/,
                    `<meta property="og:image" content="${escapeAttr(meta.ogImage)}" />`,
                  )
                  .replace(
                    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
                    `<meta name="twitter:title" content="${escapeAttr(meta.title)}" />`,
                  )
                  .replace(
                    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
                    `<meta name="twitter:description" content="${escapeAttr(meta.description)}" />`,
                  )
                  .replace(
                    /<meta name="twitter:image" content="[^"]*"\s*\/?>/,
                    `<meta name="twitter:image" content="${escapeAttr(meta.ogImage)}" />`,
                  );
                const missingTwitter: string[] = [];
                if (!/<meta name="twitter:title"/i.test(html)) {
                  missingTwitter.push(`    <meta name="twitter:title" content="${escapeAttr(meta.title)}" />`);
                }
                if (!/<meta name="twitter:description"/i.test(html)) {
                  missingTwitter.push(`    <meta name="twitter:description" content="${escapeAttr(meta.description)}" />`);
                }
                if (!/<meta name="twitter:image"/i.test(html)) {
                  missingTwitter.push(`    <meta name="twitter:image" content="${escapeAttr(meta.ogImage)}" />`);
                }
                if (missingTwitter.length > 0) {
                  html = html.replace(
                    /(<meta name="twitter:card" content="[^"]*"\s*\/?>)/i,
                    `$1\n${missingTwitter.join('\n')}`,
                  );
                }
                if (routeKey === 'noviceDivision') {
                  const community = loadCachedWsdcCommunityInsightsPayload();
                  if (community) {
                    const insJsonLd = buildNoviceDivisionJsonLd(community, extraLoc);
                    const insHtml = buildNoviceDivisionStaticHtml(community, extraLoc);
                    html = html
                      .replace(
                        /<script type="application\/ld\+json" id="dynamic-insights-jsonld">[\s\S]*?<\/script>/,
                        `<script type="application/ld+json" id="dynamic-insights-jsonld">${insJsonLd}</script>`,
                      )
                      .replace(
                        /<meta property="og:image:alt" content="[^"]*"\s*\/?>/,
                        `<meta property="og:image:alt" content="${escapeAttr(INSIGHTS_SEO_META.noviceDivision[extraLoc].imageAlt)}" />`,
                      )
                      .replace(
                        /<div id="app">[\s\S]*?<\/div>/,
                        `<div id="app">\n${insHtml}\n    </div>`,
                      );
                  }
                }
                if (routeKey === 'insights' || routeKey === 'wsdcProgression') {
                  const insights = loadCachedWsdcInsights();
                  if (insights) {
                    const insJsonLd =
                      routeKey === 'insights'
                        ? buildInsightsHubJsonLd(extraLoc, canonicalUrl)
                        : buildWsdcProgressionJsonLd(insights, extraLoc, canonicalUrl);
                    const insHtml =
                      routeKey === 'insights'
                        ? buildInsightsHubStaticHtml(insights, extraLoc)
                        : buildWsdcProgressionStaticHtml(insights, extraLoc);
                    html = html
                      .replace(
                        /<script type="application\/ld\+json" id="dynamic-insights-jsonld">[\s\S]*?<\/script>/,
                        `<script type="application/ld+json" id="dynamic-insights-jsonld">${insJsonLd}</script>`,
                      )
                      .replace(
                        /<meta property="og:image:alt" content="[^"]*"\s*\/?>/,
                        `<meta property="og:image:alt" content="${escapeAttr(INSIGHTS_SEO_META[routeKey][extraLoc].imageAlt)}" />`,
                      )
                      .replace(
                        /<div id="app">[\s\S]*?<\/div>/,
                        `<div id="app">\n${insHtml}\n    </div>`,
                      );
                  }
                } else {
                  // Rewrite static pre-hydration links inside <div id="app"> to localized FR/PL targets
                  const bodyMarker = '<div id="app"';
                  const bodyIdx = html.indexOf(bodyMarker);
                  if (bodyIdx >= 0) {
                    let headPart = html.slice(0, bodyIdx);
                    let bodyPart = html.slice(bodyIdx);
                    // Core routes
                    for (const [k, pair] of Object.entries(SUGARPUSH_MULTILANG_ROUTE_SLUGS)) {
                      if (!pair) continue;
                      const enHref = getLocalizedRoute(k as RouteKey, 'en', ACTIVE_BRAND.id);
                      const targetHref = pair[extraLoc];
                      if (enHref && targetHref && enHref !== targetHref) {
                        bodyPart = bodyPart.replace(
                          new RegExp(`href="${enHref.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`, 'g'),
                          `href="${targetHref}"`,
                        );
                      }
                    }
                    // Event detail links (only rewrite when the localized FR/PL page was generated)
                    bodyPart = bodyPart.replace(/href="\/events\/([^/"#?]+)\/"/g, (full, slug) => {
                      const localFile = path.join(outDir, extraLoc, 'events', slug, 'index.html');
                      return fs.existsSync(localFile) ? `href="/${extraLoc}/events/${slug}/"` : full;
                    });
                    // Localize pre-hydration <h1> & <main> (keep brand tagline "You are West Coast Swing" on about)
                    const localizedH1Map: Record<'fr' | 'pl', Record<string, string>> = {
                      fr: {
                        home: 'Sugar Push – You are West Coast Swing',
                        planer: 'Planificateur West Coast Swing',
                        events: 'Événements et soirées West Coast Swing en Europe & au-delà',
                        kalender: 'Calendrier mensuel West Coast Swing',
                        karte: 'Carte des événements West Coast Swing',
                        wsdc: 'Festivals WSDC West Coast Swing – Europe & monde',
                        worldMap: 'Carte mondiale West Coast Swing',
                        pros: 'Pros & Professeurs West Coast Swing',
                        bpm: 'Compteur BPM West Coast Swing',
                        about: 'You are West Coast Swing',
                        forOrganizers: 'Pour les organisateurs – Intégrer le tableau liste d’attente & billets',
                      },
                      pl: {
                        home: 'Sugar Push – You are West Coast Swing',
                        planer: 'Planer West Coast Swing',
                        events: 'Wydarzenia i sociale West Coast Swing w Europie i na świecie',
                        kalender: 'Kalendarz miesięczny West Coast Swing',
                        karte: 'Mapa wydarzeń West Coast Swing',
                        wsdc: 'Festiwale WSDC West Coast Swing – Europa i świat',
                        worldMap: 'Mapa świata West Coast Swing',
                        pros: 'Pro i instruktorzy West Coast Swing',
                        bpm: 'Licznik BPM West Coast Swing',
                        about: 'You are West Coast Swing',
                        forOrganizers: 'Dla organizatorów – Osadź tablicę list oczekujących i biletów',
                      },
                    };
                    const localizedMainMap: Record<'fr' | 'pl', Record<string, string>> = {
                      fr: {
                        bpm: '<main><h1>Compteur BPM West Coast Swing</h1><p>Mesurez le tempo de n’importe quelle chanson en quelques secondes par toucher, clic ou barre espace – directement dans le navigateur, gratuitement et sans compte. Le compteur calcule votre moyenne glissante et situe chaque morceau dans les zones de tempo typiques du West Coast Swing.</p><section><h2>Zones de tempo typiques en West Coast Swing</h2><ul><li>Lent (moins de 88 BPM) : ballades, R&amp;B et morceaux acoustiques pour une connexion ample.</li><li>Groove WCS classique (88–108 BPM) : la plage idéale pour les soirées, les cours et la plupart des compétitions.</li><li>Up-tempo (109–120 BPM) : titres pop et funk rapides avec des appuis plus compacts.</li><li>Très rapide (plus de 120 BPM) : morceaux énergiques pour une danse précise.</li></ul></section><p><a href="/fr/">Accueil</a> · <a href="/fr/carte/">Carte des événements</a> · <a href="/fr/calendrier/">Calendrier mensuel</a></p></main>',
                        kalender: '<main><h1>Calendrier mensuel West Coast Swing</h1><p>Retrouvez toutes les soirées, cours réguliers, workshops Pro et festivals WSDC West Coast Swing à venir dans une grille mensuelle claire. Filtrez par ville, catégorie ou mois, consultez les détails en un clic et exportez vos dates ou flux calendrier vers Apple, Google ou Outlook.</p><section><h2>Pensé pour planifier vos week-ends rapidement</h2><p>Passez librement du calendrier mensuel à la carte interactive et à la liste complète. Les événements passés sont automatiquement masqués pour repérer en un instant vos prochains week-ends libres.</p></section><p><a href="/fr/">Accueil</a> · <a href="/fr/carte/">Carte des événements</a> · <a href="/fr/bpm/">Compteur BPM</a></p></main>',
                        karte: '<main><h1>Carte des événements West Coast Swing</h1><p>Explorez les soirées, cours réguliers, workshops Pro et festivals WSDC West Coast Swing à venir sur une carte interactive. Choisissez une ville de départ ou votre position, filtrez par rayon, période et catégorie, et préparez votre trajet avec itinéraire et export calendrier.</p><section><h2>Trouvez votre prochaine piste plus vite</h2><p>Chaque repère affiche l’essentiel d’un coup d’œil : date, ville, type d’événement et lien direct vers la fiche détaillée. Basculez à tout moment vers le calendrier mensuel ou la liste.</p></section><p><a href="/fr/">Accueil</a> · <a href="/fr/calendrier/">Calendrier mensuel</a> · <a href="/fr/bpm/">Compteur BPM</a></p></main>',
                        worldMap: '<main><h1>Carte mondiale West Coast Swing</h1><p>Carte mondiale interactive des festivals WSDC Registry, événements Pro, soirées et workshops West Coast Swing. Comparez les régions, découvrez de nouvelles villes et repérez les week-ends à venir partout dans le monde.</p><section><h2>Explorer à l’échelle mondiale, filtrer avec précision</h2><p>Combinez les filtres par continent, pays et période avec les catégories WSDC, Pro et soirées locales. Chaque repère renvoie vers la fiche complète de l’événement – gratuitement et sans compte.</p></section><p><a href="/fr/">Accueil</a> · <a href="/fr/wsdc/">Festivals WSDC</a> · <a href="/fr/evenements/">Tous les événements</a> · <a href="/fr/calendrier/">Calendrier mensuel</a></p></main>',
                        about: renderAboutStaticMainHtml('fr'),
                        forOrganizers: renderForOrganizersStaticMainHtml('fr'),
                        swapBoard: renderBoardLandingStaticMainHtml('all', 'fr'),
                        ticketSwap: renderBoardLandingStaticMainHtml('tickets', 'fr'),
                        partnerSearch: renderBoardLandingStaticMainHtml('partner', 'fr'),
                      },
                      pl: {
                        bpm: '<main><h1>Licznik BPM West Coast Swing</h1><p>Zmierz tempo dowolnego utworu w kilka sekund przez dotyk, kliknięcie lub spację – bezpośrednio w przeglądarce, bezpłatnie i bez konta. Licznik wylicza średnią kroczącą, wygładza nierówne uderzenia i przypisuje piosenkę do typowych stref tempa West Coast Swing.</p><section><h2>Typowe strefy tempa w West Coast Swing</h2><ul><li>Wolne (poniżej 88 BPM): ballady, R&amp;B i utwory akustyczne dające przestrzeń na połączenie.</li><li>Klasyczny groove WCS (88–108 BPM): idealny zakres na sociale, zajęcia i większość rund turniejowych.</li><li>Up-tempo (109–120 BPM): szybsze utwory pop i funk wymagające bardziej zwartej pracy stóp.</li><li>Bardzo szybkie (powyżej 120 BPM): energiczne piosenki do precyzyjnego tańca.</li></ul></section><p><a href="/pl/">Strona główna</a> · <a href="/pl/mapa/">Mapa wydarzeń</a> · <a href="/pl/kalendarz/">Kalendarz miesięczny</a></p></main>',
                        kalender: '<main><h1>Kalendarz miesięczny West Coast Swing</h1><p>Wszystkie nadchodzące sociale, regularne zajęcia, warsztaty Pro i festiwale WSDC West Coast Swing w przejrzystej siatce miesięcznej. Filtruj według miasta, kategorii lub miesiąca, otwieraj szczegóły jednym kliknięciem i eksportuj terminy lub subskrybowane kalendarze do Apple, Google i Outlook.</p><section><h2>Wygodne planowanie weekendów</h2><p>Przełączaj się płynnie między kalendarzem miesięcznym, interaktywną mapą i listą wydarzeń. Minione terminy są automatycznie ukrywane, aby łatwiej znaleźć wolne weekendy i pobliskie imprezy.</p></section><p><a href="/pl/">Strona główna</a> · <a href="/pl/mapa/">Mapa wydarzeń</a> · <a href="/pl/bpm/">Licznik BPM</a></p></main>',
                        karte: '<main><h1>Mapa wydarzeń West Coast Swing</h1><p>Odkrywaj nadchodzące sociale, regularne zajęcia, warsztaty Pro i festiwale WSDC West Coast Swing na interaktywnej mapie. Wybierz miasto startowe lub swoją lokalizację, filtruj według promienia, terminu i kategorii oraz planuj wyjazd z trasą dojazdu i eksportem do kalendarza.</p><section><h2>Szybciej na kolejny parkiet</h2><p>Każdy znacznik na mapie pokazuje najważniejsze dane: datę, miasto, typ wydarzenia oraz bezpośredni link do pełnej strony wydarzenia. W każdej chwili przejdziesz do kalendarza miesięcznego lub listy.</p></section><p><a href="/pl/">Strona główna</a> · <a href="/pl/kalendarz/">Kalendarz miesięczny</a> · <a href="/pl/bpm/">Licznik BPM</a></p></main>',
                        worldMap: '<main><h1>Mapa świata West Coast Swing</h1><p>Interaktywna mapa świata festiwali WSDC Registry, wydarzeń Pro, sociali i warsztatów West Coast Swing. Porównuj regiony, odkrywaj nowe miasta taneczne i sprawdzaj nadchodzące weekendowe wydarzenia na całym świecie.</p><section><h2>Odkrywaj globalnie, filtruj precyzyjnie</h2><p>Łącz filtry kontynentów, krajów i dat z kategoriami WSDC, Pro oraz lokalnymi socialami. Każdy znacznik prowadzi prosto do strony wydarzenia z terminami, miejscem i oficjalnymi linkami – bezpłatnie i bez konta.</p></section><p><a href="/pl/">Strona główna</a> · <a href="/pl/wsdc/">Festiwale WSDC</a> · <a href="/pl/wydarzenia/">Wszystkie wydarzenia</a> · <a href="/pl/kalendarz/">Kalendarz miesięczny</a></p></main>',
                        about: renderAboutStaticMainHtml('pl'),
                        forOrganizers: renderForOrganizersStaticMainHtml('pl'),
                        swapBoard: renderBoardLandingStaticMainHtml('all', 'pl'),
                        ticketSwap: renderBoardLandingStaticMainHtml('tickets', 'pl'),
                        partnerSearch: renderBoardLandingStaticMainHtml('partner', 'pl'),
                      },
                    };
                    if (
                      routeKey === 'swapBoard' ||
                      routeKey === 'ticketSwap' ||
                      routeKey === 'partnerSearch'
                    ) {
                      const preset =
                        routeKey === 'ticketSwap'
                          ? 'tickets'
                          : routeKey === 'partnerSearch'
                            ? 'partner'
                            : 'all';
                      const faqJsonLd = JSON.stringify(
                        buildBoardLandingFaqJsonLd(preset, extraLoc),
                        null,
                        2,
                      );
                      headPart = headPart.replace(
                        /<script type="application\/ld\+json">[\s\S]*?<\/script>/i,
                        `<script type="application/ld+json">\n${faqJsonLd}\n    </script>`,
                      );
                    }
                    const localMain = localizedMainMap[extraLoc][routeKey];
                    if (localMain) {
                      bodyPart = bodyPart.replace(/<main\b[^>]*>[\s\S]*?<\/main>/i, localMain);
                    } else {
                      const localH1 = localizedH1Map[extraLoc][routeKey];
                      if (localH1) {
                        bodyPart = bodyPart.replace(
                          /(<h1\b[^>]*>)([\s\S]*?)(<\/h1>)/i,
                          `$1${escapeAttr(localH1)}$3`,
                        );
                        // Also localize the first plain fallback paragraph immediately following </h1>
                        bodyPart = bodyPart.replace(
                          /(<\/h1>\s*<p\b[^>]*>)([^<]*)(<\/p>)/i,
                          `$1${escapeAttr(meta.description)}$3`,
                        );
                      }
                    }
                    html = headPart + bodyPart;
                  }
                }
              } else {
                html = renderExtraLocaleCorePageHtml({
                  locale: extraLoc,
                  routeKey,
                  events: payload.events,
                  brand: ACTIVE_BRAND,
                  cssHref,
                  enPath,
                  dePath,
                });
              }

              fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
              multilangSitemapEntries.push({
                loc: canonicalUrl,
                changefreq: routeKey === 'home' ? 'daily' : 'weekly',
                priority: routeKey === 'home' ? '0.95' : '0.8',
                alternates,
              });
            }
          }
        }
        const sitemapXml = buildSitemapXml(
          payload.events,
          todayIso,
          ACTIVE_BRAND,
          [...landingSitemapEntries, ...proSitemapEntries, ...multilangSitemapEntries],
        );
        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemapXml, 'utf8');
        const enCoveragePct =
          detailEvents.length > 0
            ? Math.round((enTranslatedCount / detailEvents.length) * 100)
            : 100;
        const extraSummary = isSugarPush
          ? ` + FR (${extraLocaleEventCounts.fr} Events + ${EXTRA_SEO_CORE_ROUTES.length} Kernseiten) & PL (${extraLocaleEventCounts.pl} Events + ${EXTRA_SEO_CORE_ROUTES.length} Kernseiten)`
          : '';
        console.log(
          `✓ [${ACTIVE_BRAND.id}] Statische Event-Detailseiten generiert (DE + EN): ${regionalCount} regional, ${wsdcIndexCount} WSDC/Pro (index), ${wsdcNoindexCount} übrige (${enTranslatedCount}/${detailEvents.length} = ${enCoveragePct}% mit EN-Beschreibung) + ${cityPages.length} Städte- & ${countryPages.length} WSDC-Länder-Landingpages${extraSummary} + sitemap.xml`,
        );
        if (missingEnEvents.length > 0) {
          const sample = missingEnEvents.slice(0, 5).join(', ');
          const extra = missingEnEvents.length > 5 ? ` … (+${missingEnEvents.length - 5} weitere)` : '';
          console.warn(
            `⚠ [${ACTIVE_BRAND.id}] EN-Beschreibung fehlt bei ${missingEnEvents.length} Event(s): ${sample}${extra}`,
          );
        }
      } catch (err) {
        console.error('✗ Fehler beim Generieren der Event-Detailseiten:', err);
      }
    },
  };
}

/**
 * Erzeugt beim Production-Build abonnierbare .ics-Kalender-Feeds unter dist/feeds/*.ics
 * und liefert sie im Dev-Server live unter /feeds/*.ics aus.
 */
function generateCalendarFeeds(): Plugin {
  return {
    name: 'wcs-generate-calendar-feeds',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url || '').split('?')[0];
        if (!pathname.startsWith('/feeds/') || !pathname.endsWith('.ics')) {
          return next();
        }
        const filename = pathname.slice('/feeds/'.length);
        const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
        if (!fs.existsSync(eventsPath)) return next();

        const feed = CALENDAR_FEEDS.find((f) => f.filename === filename);
        const isCityFeed = !feed && filename.startsWith('city-') && filename.endsWith('.ics');
        if (!feed && !isCityFeed) return next();

        try {
          const payload = loadMergedEventsFromDisk(eventsPath);
          const events = Array.isArray(payload.events) ? payload.events : [];
          let ics = '';
          if (feed) {
            ics = buildCalendarFeedIcs(feed, events);
          } else {
            const slug = filename.slice('city-'.length, -'.ics'.length);
            const cityPage = selectCityLandingPages(
              events,
              ACTIVE_BRAND,
              loadPublishedCityLandingSlugs(ACTIVE_BRAND.id),
            ).find((c) => c.slug === slug);
            if (!cityPage) return next();
            const isSp = ACTIVE_BRAND.id === 'sugarpush';
            ics = buildMultiEventIcsContent(cityPage.events, {
              calendarName: `WCS ${cityPage.cityName} (${ACTIVE_BRAND.domain})`,
              description: isSp
                ? `West Coast Swing events in ${cityPage.cityName} from ${ACTIVE_BRAND.domain}.`
                : `West Coast Swing Events in ${cityPage.cityName} von ${ACTIVE_BRAND.domain}.`,
              domain: ACTIVE_BRAND.domain,
              isSugarPush: isSp,
              locale: isSp ? 'en' : 'de',
            }).content;
          }
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
          res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
          res.end(ics);
        } catch (err) {
          console.error('✗ Fehler beim Ausliefern des Kalender-Feeds:', err);
          next();
        }
      });
    },
    closeBundle() {
      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return;

      try {
        const payload = loadMergedEventsFromDisk(eventsPath);
        if (!Array.isArray(payload.events)) return;

        const feedsDir = path.join(OUT_DIR, 'feeds');
        fs.mkdirSync(feedsDir, { recursive: true });
        const generated = buildAllCalendarFeeds(payload.events);
        for (const item of generated) {
          fs.writeFileSync(path.join(feedsDir, item.feed.filename), item.content, 'utf8');
        }
        const cityPages = selectCityLandingPages(
          payload.events,
          ACTIVE_BRAND,
          loadPublishedCityLandingSlugs(ACTIVE_BRAND.id),
        );
        const isSp = ACTIVE_BRAND.id === 'sugarpush';
        for (const cityPage of cityPages) {
          const cityIcs = buildMultiEventIcsContent(cityPage.events, {
            calendarName: `WCS ${cityPage.cityName} (${ACTIVE_BRAND.domain})`,
            description: isSp
              ? `West Coast Swing events in ${cityPage.cityName} from ${ACTIVE_BRAND.domain}.`
              : `West Coast Swing Events in ${cityPage.cityName} von ${ACTIVE_BRAND.domain}.`,
            domain: ACTIVE_BRAND.domain,
            isSugarPush: isSp,
            locale: isSp ? 'en' : 'de',
          }).content;
          fs.writeFileSync(path.join(feedsDir, `city-${cityPage.slug}.ics`), cityIcs, 'utf8');
        }
        const summary = generated.map((g) => `${g.feed.id}=${g.count}`).join(', ');
        console.log(
          `✓ Abonnierbare Kalender-Feeds generiert (${path.basename(OUT_DIR)}/feeds/*.ics): ${summary}, city=${cityPages.length}`,
        );
      } catch (err) {
        console.error('✗ Fehler beim Generieren der Kalender-Feeds:', err);
      }
    },
  };
}

interface SubmitModeMeta {
  deSlug: string;
  enSlug: string;
  de: { title: string; description: string; ogDescription: string; imageAlt: string };
  en: { title: string; description: string; ogDescription: string; imageAlt: string };
}

const SUBMIT_MODE_PAGES: SubmitModeMeta[] = [
  {
    deSlug: 'link',
    enSlug: 'link',
    de: {
      title: 'West Coast Swing Event per Link teilen (10 Sek.)',
      description: 'Teile einfach den Link zu einer West Coast Swing Veranstaltung, Party oder einem Kurs – wir ergänzen die Details automatisch für den Kalender.',
      ogDescription: 'Link einfügen, absenden, fertig: Teile ein WCS-Event in 10 Sekunden für den Kalender.',
      imageAlt: 'West Coast Swing Event per Link teilen',
    },
    en: {
      title: 'Share a West Coast Swing Event Link (10 sec)',
      description: 'Simply share the link to a West Coast Swing event, social, or class – we will enrich the details for the calendar.',
      ogDescription: 'Paste a link, hit send, done: share a WCS event in 10 seconds for the calendar.',
      imageAlt: 'Share a West Coast Swing event link',
    },
  },
  {
    deSlug: 'social',
    enSlug: 'social',
    de: {
      title: 'West Coast Swing Social / Party melden',
      description: 'Melde eine West Coast Swing Social oder Party mit Datum, Uhrzeit, Ort und optionalem Link direkt für den Kalender.',
      ogDescription: 'Trage eine WCS Social oder Tanzparty in wenigen Sekunden in den Kalender ein.',
      imageAlt: 'West Coast Swing Social / Party melden',
    },
    en: {
      title: 'Submit a West Coast Swing Social / Party',
      description: 'Submit a West Coast Swing social or dance party with date, time, venue, and optional link directly to the calendar.',
      ogDescription: 'Add a WCS social or dance party to the calendar in just a few seconds.',
      imageAlt: 'Submit a West Coast Swing social or party',
    },
  },
  {
    deSlug: 'kurs',
    enSlug: 'class',
    de: {
      title: 'West Coast Swing Kurs melden',
      description: 'Melde einen regelmäßigen oder mehrwöchigen West Coast Swing Kurs mit Wochentag, Uhrzeit, Level und Ort für den Kalender.',
      ogDescription: 'Trage einen regelmäßigen WCS-Kurs oder Einsteigerkurs direkt in den Kalender ein.',
      imageAlt: 'West Coast Swing Kurs melden',
    },
    en: {
      title: 'Submit a West Coast Swing Class',
      description: 'Submit a recurring or multi-week West Coast Swing class with weekday, time, level, and location to the calendar.',
      ogDescription: 'Add a recurring WCS class or beginner course directly to the calendar.',
      imageAlt: 'Submit a West Coast Swing class',
    },
  },
  {
    deSlug: 'workshop',
    enSlug: 'workshop',
    de: {
      title: 'West Coast Swing Workshop oder Festival melden',
      description: 'Melde einen West Coast Swing Workshop, Weekender oder ein Festival mit Datum, Trainer:innen, Ort und Ticket-Link.',
      ogDescription: 'Trage einen WCS-Workshop, Weekender oder ein Festival direkt in den Kalender ein.',
      imageAlt: 'West Coast Swing Workshop oder Festival melden',
    },
    en: {
      title: 'Submit a West Coast Swing Workshop or Festival',
      description: 'Submit a West Coast Swing workshop, weekender, or festival with dates, teachers, venue, and ticket link.',
      ogDescription: 'Add a WCS workshop, weekender, or festival directly to the calendar.',
      imageAlt: 'Submit a West Coast Swing workshop or festival',
    },
  },
  {
    deSlug: 'detail',
    enSlug: 'details',
    de: {
      title: 'West Coast Swing Event ausführlich melden',
      description: 'Melde ein West Coast Swing Event mit allen Details wie Beschreibung, Preis, Anmeldung, Trainer:innen und Ort.',
      ogDescription: 'Ausführliches Meldeformular für WCS-Partys, Kurse, Workshops und Festivals.',
      imageAlt: 'West Coast Swing Event ausführlich melden',
    },
    en: {
      title: 'Submit a West Coast Swing Event in Detail',
      description: 'Submit a West Coast Swing event with full details including description, price, registration, teachers, and venue.',
      ogDescription: 'Detailed submission form for WCS socials, classes, workshops, and festivals.',
      imageAlt: 'Submit a West Coast Swing event in detail',
    },
  },
];

function generateSubmitModePages(): Plugin {
  return {
    name: 'wcs-generate-submit-mode-pages',
    apply: 'build',
    closeBundle() {
      const isSugarPush = ACTIVE_BRAND.id === 'sugarpush';
      const baseOrigin = ACTIVE_BRAND.canonicalUrl.replace(/\/+$/, '');
      const deBasePath = isSugarPush ? '/de/melden/' : '/melden/';
      const enBasePath = isSugarPush ? '/submit/' : '/en/submit/';

      const deTemplatePath = path.join(OUT_DIR, deBasePath.replace(/^\/+/, ''), 'index.html');
      const enTemplatePath = path.join(OUT_DIR, enBasePath.replace(/^\/+/, ''), 'index.html');
      if (!fs.existsSync(deTemplatePath) || !fs.existsSync(enTemplatePath)) return;

      const deTemplate = fs.readFileSync(deTemplatePath, 'utf8');
      const enTemplate = fs.readFileSync(enTemplatePath, 'utf8');

      const renderVariant = (
        template: string,
        meta: SubmitModeMeta['de'],
        canonicalUrl: string,
      ) => {
        const titleEsc = escapeHtml(meta.title);
        const brandEsc = escapeHtml(ACTIVE_BRAND.title);
        const descEsc = escapeHtml(meta.description);
        const ogDescEsc = escapeHtml(meta.ogDescription);
        const altEsc = escapeHtml(meta.imageAlt);
        return template
          .replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleEsc} | ${brandEsc}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
            `<meta name="description" content="${descEsc}" />`,
          )
          .replace(
            /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
            '<meta name="robots" content="noindex, follow" />',
          )
          .replace(
            /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
            `<link rel="canonical" href="${canonicalUrl}" />`,
          )
          .replace(/\s*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>/gi, '')
          .replace(
            /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:title" content="${titleEsc}" />`,
          )
          .replace(
            /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:description" content="${ogDescEsc}" />`,
          )
          .replace(
            /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:url" content="${canonicalUrl}" />`,
          )
          .replace(
            /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
            `<meta property="og:image:alt" content="${altEsc}" />`,
          )
          .replace(
            /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
            `<meta name="twitter:title" content="${titleEsc}" />`,
          )
          .replace(
            /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
            `<meta name="twitter:description" content="${ogDescEsc}" />`,
          )
          .replace(/<h1>[\s\S]*?<\/h1>/i, `<h1>${titleEsc}</h1>`)
          .replace(/<p>[\s\S]*?<\/p>/i, `<p>${descEsc}</p>`);
      };

      for (const page of SUBMIT_MODE_PAGES) {
        const dePath = `${deBasePath}${page.deSlug}/`;
        const enPath = `${enBasePath}${page.enSlug}/`;
        const deUrl = `${baseOrigin}${dePath}`;
        const enUrl = `${baseOrigin}${enPath}`;

        const deOutDir = path.join(OUT_DIR, dePath.replace(/^\/+/, ''));
        fs.mkdirSync(deOutDir, { recursive: true });
        fs.writeFileSync(
          path.join(deOutDir, 'index.html'),
          renderVariant(deTemplate, page.de, deUrl),
          'utf8',
        );

        const enOutDir = path.join(OUT_DIR, enPath.replace(/^\/+/, ''));
        fs.mkdirSync(enOutDir, { recursive: true });
        fs.writeFileSync(
          path.join(enOutDir, 'index.html'),
          renderVariant(enTemplate, page.en, enUrl),
          'utf8',
        );
      }
      console.log(`✓ [${ACTIVE_BRAND.id}] Submit-Modus-Unterseiten generiert (${SUBMIT_MODE_PAGES.length * 2} Seiten DE/EN)`);
    },
  };
}

/**
 * Erzeugt ausschließlich für Sugar Push (Split-Indexing) statische, suchmaschinenfreundliche
 * Pro-Profilseiten unter `/pros/<slug>/index.html` (EN) und `/de/pros/<slug>/index.html` (DE).
 */
function generateProProfilePages(): Plugin {
  return {
    name: 'wcs-generate-pro-profile-pages',
    apply: 'build',
    closeBundle() {
      if (ACTIVE_BRAND.id !== 'sugarpush') return;

      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return;

      const deTemplatePath = path.join(OUT_DIR, 'de', 'pros', 'index.html');
      const enTemplatePath = path.join(OUT_DIR, 'pros', 'index.html');
      if (!fs.existsSync(deTemplatePath) || !fs.existsSync(enTemplatePath)) return;

      const payload = JSON.parse(fs.readFileSync(eventsPath, 'utf8')) as EventsPayload;
      if (!Array.isArray(payload.events) || payload.events.length === 0) return;

      let curatedProfiles: ProProfilesPayload['profiles'] = {};
      const profilesPath = path.resolve(process.cwd(), 'public/data/pro-profiles.json');
      if (fs.existsSync(profilesPath)) {
        try {
          const parsed = JSON.parse(fs.readFileSync(profilesPath, 'utf8')) as ProProfilesPayload;
          if (parsed && typeof parsed.profiles === 'object') {
            curatedProfiles = parsed.profiles;
          }
        } catch {
          // Optional curated profiles JSON
        }
      }

      const readOptionalProTranslations = (
        lang: 'fr' | 'pl',
      ): Record<string, ProProfileTranslationEntry> => {
        const p = path.resolve(process.cwd(), `public/data/pro-profiles-translations-${lang}.json`);
        if (!fs.existsSync(p)) return {};
        try {
          const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as {
            translations?: Record<string, ProProfileTranslationEntry>;
          };
          return parsed?.translations && typeof parsed.translations === 'object'
            ? parsed.translations
            : {};
        } catch {
          return {};
        }
      };

      const frTranslations = readOptionalProTranslations('fr');
      const plTranslations = readOptionalProTranslations('pl');

      const eventFileExistsCache = new Map<string, boolean>();
      const hasGeneratedPage = (relPath: string): boolean => {
        const cached = eventFileExistsCache.get(relPath);
        if (cached !== undefined) return cached;
        const exists = fs.existsSync(path.join(OUT_DIR, relPath.replace(/^\/+/, ''), 'index.html'));
        eventFileExistsCache.set(relPath, exists);
        return exists;
      };
      const resolveVerifiedEventPath = (
        ev: ProSummary['upcomingEvents'][number],
        locale: ProSsgLocale,
      ): string | null => {
        const preferred = getEventDetailPath(ev, locale, ACTIVE_BRAND);
        if (preferred && !/^https?:\/\//i.test(preferred) && hasGeneratedPage(preferred)) {
          return preferred;
        }
        const fallbackEn = getEventDetailPath(ev, 'en', ACTIVE_BRAND);
        if (fallbackEn && !/^https?:\/\//i.test(fallbackEn) && hasGeneratedPage(fallbackEn)) {
          return fallbackEn;
        }
        return null;
      };

      const todayIso = payload.todayIso || new Date().toISOString().slice(0, 10);
      const pros = mergeCuratedPros(aggregatePros(payload.events, { todayIso }), curatedProfiles);
      const deTemplate = fs.readFileSync(deTemplatePath, 'utf8');
      const enTemplate = fs.readFileSync(enTemplatePath, 'utf8');
      const baseOrigin = ACTIVE_BRAND.canonicalUrl.replace(/\/+$/, '');

      const proLocaleMeta: Record<
        ProSsgLocale,
        {
          template: string;
          ogLocale: string;
          titleSuffix: string;
          backLabel: string;
          backHref: string;
          hubFile: string;
        }
      > = {
        en: {
          template: enTemplate,
          ogLocale: 'en_US',
          titleSuffix: 'WCS Workshops & Festivals | Sugar Push',
          backLabel: '← Back to all pros',
          backHref: '/pros/',
          hubFile: path.join(OUT_DIR, 'pros', 'index.html'),
        },
        de: {
          template: deTemplate,
          ogLocale: 'de_DE',
          titleSuffix: 'WCS Workshops & Festivals | Sugar Push',
          backLabel: '← Zurück zu allen Pros',
          backHref: '/de/pros/',
          hubFile: path.join(OUT_DIR, 'de', 'pros', 'index.html'),
        },
        fr: {
          template: enTemplate,
          ogLocale: 'fr_FR',
          titleSuffix: 'Workshops & Festivals WCS | Sugar Push',
          backLabel: '← Retour à tous les Pros',
          backHref: '/fr/pros/',
          hubFile: path.join(OUT_DIR, 'fr', 'pros', 'index.html'),
        },
        pl: {
          template: enTemplate,
          ogLocale: 'pl_PL',
          titleSuffix: 'Warsztaty i festiwale WCS | Sugar Push',
          backLabel: '← Powrót do wszystkich Pros',
          backHref: '/pl/pros/',
          hubFile: path.join(OUT_DIR, 'pl', 'pros', 'index.html'),
        },
      };

      const indexableProsByLocale: Record<ProSsgLocale, ProSummary[]> = {
        en: [],
        de: [],
        fr: [],
        pl: [],
      };
      let totalNoindexPages = 0;

      for (const pro of pros) {
        const curated = curatedProfiles[pro.slug];
        const evaluated = (['en', 'de', 'fr', 'pl'] as const).map((loc) => {
          const meta = proLocaleMeta[loc];
          const translation =
            loc === 'fr' ? frTranslations[pro.slug] : loc === 'pl' ? plTranslations[pro.slug] : undefined;
          const rel = getProRadarLocalPath(pro.slug, loc);
          const canonicalUrl = `${baseOrigin}${rel}`;
          const description = buildProFallbackDescription(pro, loc, curated, translation);
          const ssgParams = {
            pro,
            locale: loc,
            brand: ACTIVE_BRAND,
            canonicalUrl,
            description,
            curated,
            translation,
            backLabel: meta.backLabel,
            backHref: meta.backHref,
            resolveEventPath: (ev: ProSummary['upcomingEvents'][number]) =>
              resolveVerifiedEventPath(ev, loc),
          };
          const staticHtml = buildProProfileStaticHtml(ssgParams);
          const jsonLd = buildProProfileJsonLd(ssgParams);
          const indexable = isProProfileIndexable({
            pro,
            locale: loc,
            curated,
            translation,
            staticHtml,
          });
          return {
            loc,
            meta,
            rel,
            canonicalUrl,
            title: fitSeoTitle(
              [`${pro.name} – ${meta.titleSuffix}`, `${pro.name} – WCS Pro | Sugar Push`, `${pro.name} | Sugar Push`],
              pro.name,
              ' | Sugar Push',
            ),
            description,
            staticHtml,
            jsonLd,
            indexable,
          };
        });

        const indexableEntries = evaluated.filter((e) => e.indexable);
        const defaultEntry = indexableEntries.find((e) => e.loc === 'en') ?? indexableEntries[0];
        const hreflangBlock = indexableEntries.length
          ? [
              ...indexableEntries.map(
                (e) => `<link rel="alternate" hreflang="${e.loc}" href="${e.canonicalUrl}" />`,
              ),
              `<link rel="alternate" hreflang="x-default" href="${defaultEntry.canonicalUrl}" />`,
            ].join('\n  ')
          : '';

        for (const entry of evaluated) {
          if (entry.indexable) {
            indexableProsByLocale[entry.loc].push(pro);
          } else {
            totalNoindexPages++;
          }
          const titleEsc = escapeHtml(entry.title);
          const descEsc = escapeHtml(entry.description);
          const nameEsc = escapeHtml(pro.name);
          const robotsContent = entry.indexable ? 'index, follow' : 'noindex, follow';
          const jsonLdTag = `  <script type="application/ld+json">${entry.jsonLd}</script>\n</head>`;
          const html = entry.meta.template
            .replace(/<html\s+lang="[^"]*"/i, `<html lang="${entry.loc}"`)
            .replace(/<title>[\s\S]*?<\/title>/i, `<title>${titleEsc}</title>`)
            .replace(
              /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
              `<meta name="description" content="${descEsc}" />`,
            )
            .replace(
              /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
              `<meta name="robots" content="${robotsContent}" />`,
            )
            .replace(
              /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
              `<link rel="canonical" href="${entry.canonicalUrl}" />`,
            )
            .replace(
              /(?:[ \t]*<link\s+rel="alternate"\s+hreflang="[^"]*"\s+href="[^"]*"\s*\/?>\r?\n?)+/i,
              entry.indexable ? `  ${hreflangBlock}\n` : '',
            )
            .replace(
              /<meta\s+property="og:locale"\s+content="[^"]*"\s*\/?>/i,
              `<meta property="og:locale" content="${entry.meta.ogLocale}" />`,
            )
            .replace(
              /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
              `<meta property="og:title" content="${titleEsc}" />`,
            )
            .replace(
              /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
              `<meta property="og:description" content="${descEsc}" />`,
            )
            .replace(
              /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
              `<meta property="og:url" content="${entry.canonicalUrl}" />`,
            )
            .replace(
              /<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i,
              `<meta property="og:image:alt" content="${nameEsc}" />`,
            )
            .replace(
              /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
              `<meta name="twitter:title" content="${titleEsc}" />`,
            )
            .replace(
              /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
              `<meta name="twitter:description" content="${descEsc}" />`,
            )
            .replace(/<\/head>/i, jsonLdTag)
            .replace(/<div id="app">[\s\S]*?<\/div>/i, `<div id="app">${entry.staticHtml}</div>`);

          const targetDir = path.join(OUT_DIR, entry.rel.replace(/^\/+/, ''));
          fs.mkdirSync(targetDir, { recursive: true });
          fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');
        }
      }

      // Enrich all 4 /pros/ hub pages (EN/DE/FR/PL) with static directory + ItemList JSON-LD
      for (const loc of ['en', 'de', 'fr', 'pl'] as const) {
        const hubFile = proLocaleMeta[loc].hubFile;
        if (!fs.existsSync(hubFile)) continue;
        const hubCanonical = `${baseOrigin}${getProRadarLocalPath(undefined, loc)}`;
        const hubParams = {
          pros: indexableProsByLocale[loc],
          locale: loc,
          brand: ACTIVE_BRAND,
          canonicalUrl: hubCanonical,
          curatedProfiles,
        };
        const hubHtml = buildProIndexStaticHtml(hubParams);
        const hubJsonLd = buildProIndexJsonLd(hubParams);
        const rawHub = fs.readFileSync(hubFile, 'utf8');
        const nextHub = rawHub
          .replace(/<\/head>/i, `  <script type="application/ld+json">${hubJsonLd}</script>\n</head>`)
          .replace(/<div id="app">[\s\S]*?<\/div>/i, `<div id="app">${hubHtml}</div>`);
        fs.writeFileSync(hubFile, nextHub, 'utf8');
      }

      const totalIndexed =
        indexableProsByLocale.en.length +
        indexableProsByLocale.de.length +
        indexableProsByLocale.fr.length +
        indexableProsByLocale.pl.length;
      console.log(
        `✓ [${ACTIVE_BRAND.id}] Statische Pro-Profilseiten generiert (${pros.length} Pros: ${totalIndexed} index [en=${indexableProsByLocale.en.length}, de=${indexableProsByLocale.de.length}, fr=${indexableProsByLocale.fr.length}, pl=${indexableProsByLocale.pl.length}], ${totalNoindexPages} noindex) + 4 /pros/-Hub-Verzeichnisse`,
      );
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [
    preact(),
    tailwindcss(),
    applyBrandHtmlTransform(),
    injectStaticSeoSnapshot(),
    generateEventDetailPages(),
    generateCalendarFeeds(),
    copyBrandAssets(),
    generateProProfilePages(),
    generateSubmitModePages(),
  ],
  build: {
    outDir: OUT_DIR,
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        main: path.resolve(process.cwd(), 'index.html'),
        events: path.resolve(process.cwd(), 'events/index.html'),
        bpm: path.resolve(process.cwd(), 'bpm/index.html'),
        melden: path.resolve(process.cwd(), 'melden/index.html'),
        karte: path.resolve(process.cwd(), 'karte/index.html'),
        kalender: path.resolve(process.cwd(), 'kalender/index.html'),
        wsdc: path.resolve(process.cwd(), 'wsdc/index.html'),
        worldMap: path.resolve(process.cwd(), 'world-map/index.html'),
        pros: path.resolve(process.cwd(), 'pros/index.html'),
        insights: path.resolve(process.cwd(), 'insights/index.html'),
        insightsWsdcProgression: path.resolve(process.cwd(), 'insights/wsdc-progression/index.html'),
        insightsNoviceDivision: path.resolve(process.cwd(), 'insights/novice-division/index.html'),
        insightsWcsRegions: path.resolve(process.cwd(), 'insights/wcs-regions/index.html'),
        veranstalter: path.resolve(process.cwd(), 'veranstalter/index.html'),
        netzwerk: path.resolve(process.cwd(), 'netzwerk/index.html'),
        about: path.resolve(process.cwd(), 'about/index.html'),
        forOrganizers: path.resolve(process.cwd(), 'for-organizers/index.html'),
        swapBoard: path.resolve(process.cwd(), 'swap-board/index.html'),
        ticketSwap: path.resolve(process.cwd(), 'ticket-swap/index.html'),
        partnerSearch: path.resolve(process.cwd(), 'partner-search/index.html'),
        admin: path.resolve(process.cwd(), 'admin/index.html'),
        landingDigest: path.resolve(process.cwd(), 'src/landing-digest-main.tsx'),
        enMain: path.resolve(process.cwd(), 'en/index.html'),
        enEvents: path.resolve(process.cwd(), 'en/events/index.html'),
        enBpm: path.resolve(process.cwd(), 'en/bpm/index.html'),
        enSubmit: path.resolve(process.cwd(), 'en/submit/index.html'),
        enKarte: path.resolve(process.cwd(), 'en/map/index.html'),
        enKalender: path.resolve(process.cwd(), 'en/calendar/index.html'),
        enWsdc: path.resolve(process.cwd(), 'en/wsdc/index.html'),
        enWorldMap: path.resolve(process.cwd(), 'en/world-map/index.html'),
        enPros: path.resolve(process.cwd(), 'en/pros/index.html'),
        enInsights: path.resolve(process.cwd(), 'en/insights/index.html'),
        enInsightsWsdcProgression: path.resolve(process.cwd(), 'en/insights/wsdc-progression/index.html'),
        enInsightsNoviceDivision: path.resolve(process.cwd(), 'en/insights/novice-division/index.html'),
        enInsightsWcsRegions: path.resolve(process.cwd(), 'en/insights/wcs-regions/index.html'),
        enNetzwerk: path.resolve(process.cwd(), 'en/network/index.html'),
        enAbout: path.resolve(process.cwd(), 'en/about/index.html'),
        enForOrganizers: path.resolve(process.cwd(), 'en/for-organizers/index.html'),
        enSwapBoard: path.resolve(process.cwd(), 'en/swap-board/index.html'),
        enTicketSwap: path.resolve(process.cwd(), 'en/ticket-swap/index.html'),
        enPartnerSearch: path.resolve(process.cwd(), 'en/partner-search/index.html'),
      },
    },
  },
});
