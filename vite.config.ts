import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { buildEventsJsonLd, formatEventDateDisplay, getEventLinks } from './src/lib/events.ts';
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
  const regional = events.filter((ev) => !ev.wsdc).slice(0, 30);
  const itemsHtml = regional
    .map((ev) => {
      const dateText = formatEventDateDisplay(ev);
      const meta = [dateText, ev.uhrzeit, ev.ort || ev.regionLabel, ev.veranstalter]
        .filter(Boolean)
        .map(escapeHtml)
        .join(' · ');
      const links = getEventLinks(ev);
      const linkHtml = links.infoUrl
        ? ` <a href="${escapeHtml(links.infoUrl)}" rel="noopener noreferrer">Details</a>`
        : '';
      return `      <article><h3>${escapeHtml(ev.titel)}</h3><p>${meta}${linkHtml}</p></article>`;
    })
    .join('\n');

  return `<main class="max-w-5xl mx-auto px-4 py-10 space-y-6">
    <header>
      <h1>West Coast Swing Hannover &amp; Region</h1>
      <p>learn global. share local. Alle West Coast Swing Partys, Kurse, Workshops und Vereine in Hannover, Garbsen, Gehrden, Hildesheim, Braunschweig, Bremen und Umgebung.</p>
    </header>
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

/**
 * Bettet beim Build:
 * 1) bis zu 25 datierte regionale Veranstaltungen (ohne WSDC) als Schema.org JSON-LD ein
 * 2) einen semantischen HTML-Snapshot (nur regionale Termine) in #app ein, der von Preact beim Mount ersetzt wird.
 */
function injectStaticSeoSnapshot(): Plugin {
  return {
    name: 'wcs-inject-static-seo',
    transformIndexHtml(html, ctx) {
      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return html;

      try {
        const raw = fs.readFileSync(eventsPath, 'utf8');
        const payload = JSON.parse(raw) as EventsPayload;
        if (!Array.isArray(payload.events) || payload.events.length === 0) return html;

        const jsonLd = JSON.stringify(buildEventsJsonLd(payload.events), null, 2);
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

export default defineConfig({
  base: '/',
  plugins: [preact(), tailwindcss(), injectStaticSeoSnapshot()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
