# wcshannover
West Coast Swing Hannover & Region – https://www.wcs-hannover.de/

**v2** (Branch `main`): Vite + Preact + TypeScript + Tailwind CSS v4, Events aus Google Sheet via `scripts/sync-events.mjs` → `public/data/events.json`.

```bash
npm ci
npm run dev              # lokale Entwicklung
npm run sync             # Events aus dem Sheet laden (inkl. Geocoding)
npm run report:stats:dry # Datenstatistik- & Seeding-Report lokal ausgeben
npm run test:all         # Vitest + Build + Playwright
```

* **Interner Datenstatistik- & Seeding-Report (unverlinkt, `noindex`):** https://www.wcs-hannover.de/stats/ *(wird bei jedem Deploy automatisch aktualisiert; zusätzlich wöchentlicher E-Mail-Digest montags 07:00 UTC über `.github/workflows/weekly-stats-report.yml`, jederzeit manuell per `workflow_dispatch` auslösbar)*
* **Architektur, Invarianten und Betrieb:** siehe [GEMINI.md](GEMINI.md).
