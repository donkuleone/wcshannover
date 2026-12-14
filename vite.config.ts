import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import tailwindcss from '@tailwindcss/vite';
import { buildEventsJsonLd } from './src/lib/events.ts';
import type { EventsPayload } from './src/lib/types.ts';

/**
 * Bettet beim Build bis zu 25 datierte Veranstaltungen aus public/data/events.json
 * als statisches Schema.org JSON-LD direkt ins gebaute HTML ein (besseres SEO).
 */
function injectStaticEventsJsonLd(): Plugin {
  return {
    name: 'wcs-inject-events-jsonld',
    transformIndexHtml(html) {
      const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
      if (!fs.existsSync(eventsPath)) return html;

      try {
        const raw = fs.readFileSync(eventsPath, 'utf8');
        const payload = JSON.parse(raw) as EventsPayload;
        if (!Array.isArray(payload.events) || payload.events.length === 0) return html;

        const jsonLd = JSON.stringify(buildEventsJsonLd(payload.events), null, 2);
        return html.replace(
          /<script type="application\/ld\+json" id="dynamic-events-jsonld">[\s\S]*?<\/script>/,
          `<script type="application/ld+json" id="dynamic-events-jsonld">\n    ${jsonLd}\n    </script>`,
        );
      } catch {
        return html;
      }
    },
  };
}

export default defineConfig({
  base: '/',
  plugins: [preact(), tailwindcss(), injectStaticEventsJsonLd()],
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
