# wcshannover
West Coast Swing Hannover & Region – https://www.wcs-hannover.de/

**v2** (Branch `v2`): Vite + Preact + TypeScript + Tailwind CSS v4, Events aus Google Sheet via `scripts/sync-events.mjs` → `public/data/events.json`.

```bash
npm ci
npm run dev        # lokale Entwicklung
npm run sync       # Events aus dem Sheet laden (inkl. Geocoding)
npm run test:all   # Vitest + Build + Playwright
```

Architektur, Invarianten und Betrieb: siehe [GEMINI.md](GEMINI.md).
