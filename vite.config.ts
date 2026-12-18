import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import {
  CALENDAR_FEEDS,
  buildAllCalendarFeeds,
  buildCalendarFeedIcs,
} from './src/lib/calendarFeeds.ts';
import { formatEventDateDisplay, getEventLinks } from './src/lib/events.ts';
import { renderStaticEventDetailHtml } from './src/lib/eventPageTemplate.ts';
import { isRegionalEvent } from './src/lib/filter.ts';
import {
  buildEventSlug,
  buildHomepageEventsJsonLd,
  buildSitemapXml,
  buildWsdcTimelineJsonLd,
  getEventDetailPath,
  hasEventDetailPage,
  isIndexableEventPage,
} from './src/lib/seo.ts';
import {
  DEFAULT_TIMELINE_FILTER,
  filterTimelineEvents,
  groupTimelineEventsByMonth,
} from './src/lib/timeline.ts';
import type { EventsPayload, WcsEvent } from './src/lib/types.ts';

function escapeHtml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildStaticRegionalHtmlSnapshot(events: readonly WcsEvent[]): string {
  const regional = events.filter((ev) => isRegionalEvent(ev)).slice(0, 30);
  const itemsHtml = regional
    .map((ev) => {
      const dateText = formatEventDateDisplay(ev);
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

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>West Coast Swing Hannover &amp; Region</h1>
      <p>learn global. share local. Alle West Coast Swing Partys, Kurse, Workshops und Vereine in Hannover, Garbsen, Gehrden, Hildesheim, Braunschweig, Bremen und Umgebung.</p>
    </header>
    <section id="funktionen">
      <h2>Planung &amp; Werkzeuge für West Coast Swing</h2>
      <ul>
        <li><a href="/planer/">West Coast Swing Event-Planer</a> – Jahres-Timeline mit Überschneidungs-Check, Liste, Monatskalender und Event-Karte in einem Werkzeug.</li>
        <li><a href="/events/">Alle West Coast Swing Events &amp; Termine</a> – Filterbare Liste aller Partys, Kurse, Workshops, Pro-Events und WSDC-Festivals.</li>
        <li><a href="/kalender/">Monatskalender &amp; Terminplanung</a> – Alle Termine im Monatsraster mit Tagesdetails und Export für Apple &amp; Google Kalender.</li>
        <li><a href="/karte/">Interaktive Event-Karte &amp; Umkreisplanung</a> – Partys, Kurse, Workshops und WSDC-Festivals nach Entfernung ab Hannover mit Routenplanung.</li>
        <li><a href="/wsdc/">WSDC- &amp; Pro-Event-Jahresübersicht</a> – Alle WSDC-Festivals in Deutschland, DACH &amp; Europa sowie Pro-Workshops kompakt nach Monaten mit Überschneidungs-Check.</li>
        <li><a href="/veranstalter/">Vereine, Tanzschulen &amp; Konditionen im Vergleich</a> – Alle regionalen WCS-Anbieter rund um Hannover inklusive Mitgliedschafts-Konditionen und offiziellen Quellen.</li>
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

function buildStaticWsdcTimelineHtmlSnapshot(events: readonly WcsEvent[]): string {
  const dachEvents = filterTimelineEvents(events, DEFAULT_TIMELINE_FILTER);
  const groups = groupTimelineEventsByMonth(dachEvents);
  const sectionsHtml = groups
    .map((group) => {
      const listHtml = group.items
        .map((item) => {
          const ev = item.event;
          const detailPath = getEventDetailPath(ev);
          const typeLabel = ev.wsdc ? 'WSDC-Festival' : 'Pro-Event';
          const titleHtml = detailPath
            ? `<a href="${escapeHtml(detailPath)}">${escapeHtml(ev.titel)}</a>`
            : escapeHtml(ev.titel);
          return `        <li><strong>${escapeHtml(formatEventDateDisplay(ev))}</strong> · ${escapeHtml(item.countryFlag)} ${escapeHtml(item.city)} · ${titleHtml} (${typeLabel})</li>`;
        })
        .join('\n');
      return `    <section>\n      <h2>${escapeHtml(group.label)}</h2>\n      <ul>\n${listHtml}\n      </ul>\n    </section>`;
    })
    .join('\n');

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>WSDC Events Deutschland 2027 &amp; West Coast Swing Pro-Workshops Jahresübersicht</h1>
      <p>Alle kommenden WSDC-Registry-Events in Deutschland, Österreich und der Schweiz sowie kuratierte West-Coast-Swing-Pro-Workshops kompakt nach Monaten sortiert.</p>
    </header>
${sectionsHtml}
    <footer><p><a href="/">Zur Startseite</a> · <a href="/planer/">Event-Planer</a> · <a href="/events/">Alle Events</a> · <a href="/kalender/">Monatskalender</a> · <a href="/karte/">Event-Karte</a> · <a href="/veranstalter/">Anbieter &amp; Konditionen</a> · <a href="/bpm/">BPM-Zähler</a> · <a href="/netzwerk/">Szene &amp; Netzwerk</a></p></footer>
  </main>`;
}

/**
 * Bettet beim Build für Startseite (index.html) und WSDC-Jahresübersicht (wsdc/index.html):
 * 1) angereichertes Schema.org JSON-LD (ItemList aus DanceEvent-Einträgen) ein
 * 2) einen semantischen HTML-Snapshot in #app ein, der von Preact beim Mount ersetzt wird.
 */
function injectStaticSeoSnapshot(): Plugin {
  return {
    name: 'wcs-inject-static-seo',
    transformIndexHtml(html, ctx) {
      const rootIndex = path.resolve(process.cwd(), 'index.html');
      const wsdcIndex = path.resolve(process.cwd(), 'wsdc/index.html');
      const resolvedFile = ctx.filename ? path.resolve(ctx.filename) : '';
      const isHome = !resolvedFile || resolvedFile === rootIndex;
      const isWsdc = resolvedFile === wsdcIndex;
      if (!isHome && !isWsdc) {
        return html;
      }

      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return html;

      try {
        const raw = fs.readFileSync(eventsPath, 'utf8');
        const payload = JSON.parse(raw) as EventsPayload;
        if (!Array.isArray(payload.events) || payload.events.length === 0) return html;

        if (isWsdc && html.includes('id="dynamic-wsdc-jsonld"')) {
          const jsonLd = JSON.stringify(buildWsdcTimelineJsonLd(payload.events), null, 2);
          let nextHtml = html.replace(
            /<script type="application\/ld\+json" id="dynamic-wsdc-jsonld">[\s\S]*?<\/script>/,
            `<script type="application/ld+json" id="dynamic-wsdc-jsonld">\n    ${jsonLd}\n    </script>`,
          );

          if (ctx.bundle) {
            const snapshot = buildStaticWsdcTimelineHtmlSnapshot(payload.events);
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

        const jsonLd = JSON.stringify(buildHomepageEventsJsonLd(payload.events), null, 2);
        let nextHtml = html.replace(
          /<script type="application\/ld\+json" id="dynamic-events-jsonld">[\s\S]*?<\/script>/,
          `<script type="application/ld+json" id="dynamic-events-jsonld">\n    ${jsonLd}\n    </script>`,
        );

        // Statischen HTML-Snapshot nur im Production-Build in #app injizieren
        if (ctx.bundle) {
          const snapshot = buildStaticRegionalHtmlSnapshot(payload.events);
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
 * Erzeugt nach dem Production-Build für jedes aktive Angebot (regional sowie alle WSDC-Festivals)
 * eine eigene statische Detailseite dist/events/<slug>/index.html (Regional & DACH-WSDC indexiert,
 * EU-WSDC außerhalb DACH mit noindex) sowie eine aktuelle dist/sitemap.xml.
 */
function generateEventDetailPages(): Plugin {
  return {
    name: 'wcs-generate-event-detail-pages',
    apply: 'build',
    closeBundle() {
      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return;

      try {
        const raw = fs.readFileSync(eventsPath, 'utf8');
        const payload = JSON.parse(raw) as EventsPayload;
        if (!Array.isArray(payload.events) || payload.events.length === 0) return;

        const outDir = path.resolve(process.cwd(), 'dist');
        const detailEvents = payload.events.filter((ev) => hasEventDetailPage(ev));
        let regionalCount = 0;
        let wsdcIndexCount = 0;
        let wsdcNoindexCount = 0;

        for (const ev of detailEvents) {
          const slug = buildEventSlug(ev);
          const targetDir = path.join(outDir, 'events', slug);
          fs.mkdirSync(targetDir, { recursive: true });
          const html = renderStaticEventDetailHtml(ev, payload.events);
          fs.writeFileSync(path.join(targetDir, 'index.html'), html, 'utf8');

          if (!ev.wsdc) regionalCount += 1;
          else if (isIndexableEventPage(ev)) wsdcIndexCount += 1;
          else wsdcNoindexCount += 1;
        }

        const todayIso = payload.todayIso || new Date().toISOString().slice(0, 10);
        const sitemapXml = buildSitemapXml(payload.events, todayIso);
        fs.writeFileSync(path.join(outDir, 'sitemap.xml'), sitemapXml, 'utf8');
        console.log(
          `✓ Statische Event-Detailseiten generiert: ${regionalCount} regional, ${wsdcIndexCount} WSDC DACH (index), ${wsdcNoindexCount} WSDC EU (noindex) + dist/sitemap.xml`,
        );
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
        const feed = CALENDAR_FEEDS.find((f) => f.filename === filename);
        if (!feed) return next();

        const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
        if (!fs.existsSync(eventsPath)) return next();

        try {
          const raw = fs.readFileSync(eventsPath, 'utf8');
          const payload = JSON.parse(raw) as EventsPayload;
          const events = Array.isArray(payload.events) ? payload.events : [];
          const ics = buildCalendarFeedIcs(feed, events);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
          res.setHeader('Content-Disposition', `inline; filename="${feed.filename}"`);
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
        const raw = fs.readFileSync(eventsPath, 'utf8');
        const payload = JSON.parse(raw) as EventsPayload;
        if (!Array.isArray(payload.events)) return;

        const feedsDir = path.resolve(process.cwd(), 'dist', 'feeds');
        fs.mkdirSync(feedsDir, { recursive: true });
        const generated = buildAllCalendarFeeds(payload.events);
        for (const item of generated) {
          fs.writeFileSync(path.join(feedsDir, item.feed.filename), item.content, 'utf8');
        }
        const summary = generated.map((g) => `${g.feed.id}=${g.count}`).join(', ');
        console.log(`✓ Abonnierbare Kalender-Feeds generiert (dist/feeds/*.ics): ${summary}`);
      } catch (err) {
        console.error('✗ Fehler beim Generieren der Kalender-Feeds:', err);
      }
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [
    preact(),
    tailwindcss(),
    injectStaticSeoSnapshot(),
    generateEventDetailPages(),
    generateCalendarFeeds(),
  ],
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      input: {
        main: path.resolve(process.cwd(), 'index.html'),
        planer: path.resolve(process.cwd(), 'planer/index.html'),
        events: path.resolve(process.cwd(), 'events/index.html'),
        bpm: path.resolve(process.cwd(), 'bpm/index.html'),
        karte: path.resolve(process.cwd(), 'karte/index.html'),
        kalender: path.resolve(process.cwd(), 'kalender/index.html'),
        wsdc: path.resolve(process.cwd(), 'wsdc/index.html'),
        veranstalter: path.resolve(process.cwd(), 'veranstalter/index.html'),
        netzwerk: path.resolve(process.cwd(), 'netzwerk/index.html'),
        stats: path.resolve(process.cwd(), 'stats/index.html'),
      },
    },
  },
});
