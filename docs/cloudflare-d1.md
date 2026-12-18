# Cloudflare D1 Hybrid-Setup (Google Sheet → D1 → Read-API)

Dieser Branch (`feat/cloudflare-d1-hybrid`) bereitet die **Cloudflare-D1-Integration** im **Google-Sheet-Hybrid-Modell** vor:

* Das **Google Sheet** bleibt weiterhin eure gewohnte Oberfläche zur händischen Prüfung und Freigabe (`status = prüfen → aktiv`).
* `scripts/sync-d1.mjs` spiegelt die fertig normalisierte `public/data/events.json` idempotent nach Cloudflare D1.
* `functions/api/` stellt eine schlanke, lesende REST-API mit CORS für `https://www.wcs-hannover.de` und `https://sugarpush.dance` bereit – **ohne** API-Token im Browser.
* Kosten: **0 €** im Cloudflare Workers Free Tier (5 GB Speicher, 5 Mio. Reads/Tag, 100k Writes/Tag, 100k Worker-Requests/Tag; hartes Limit statt Rechnung).

## Enthalten in diesem Branch

| Datei | Zweck |
| :--- | :--- |
| `db/schema.sql` | SQLite/D1-Schema (`events` + Indizes + `sync_meta`) |
| `src/lib/d1.ts` | Mapping, SQL-Builder, Filter-Parser & CORS-Helper |
| `src/lib/d1.test.ts` | Vitest-Unit-Tests für alle D1-Helper |
| `scripts/sync-d1.mjs` | Idempotenter Sync aus `public/data/events.json` (`--dry-run`, `--sql-out`, HTTP-API) |
| `functions/api/events.ts` | `GET /api/events` (Filter: `region`, `kategorie`, `country`/`land`, `wsdc`, `pro`, `q`, `limit`, `offset`) |
| `functions/api/events/[id].ts` | `GET /api/events/:id` |
| `functions/api/health.ts` | `GET /api/health` (`eventCount` + `sync_meta`) |
| `wrangler.toml.example` | Vorlage für das Cloudflare-Pages-D1-Binding `DB` (bei Bedarf als `wrangler.toml` mit echter UUID nutzen) |
| `.github/workflows/sync-events.yml` | Optionaler Sync-Step (überspringt sauber, solange `CLOUDFLARE_D1_DATABASE_ID` nicht gesetzt ist) |

## Einmalige Einrichtung bei Cloudflare (0 €)

1. Im Cloudflare-Dashboard unter **Storage & Databases → D1** eine neue Datenbank anlegen (z. B. `sugarpush-events`).
2. Sicherstellen, dass dein bestehendes `CLOUDFLARE_API_TOKEN` die Berechtigung **D1 → Edit** besitzt.
3. Die neue `database_id` als GitHub Repository Secret **`CLOUDFLARE_D1_DATABASE_ID`** hinterlegen (und optional in einer lokalen `wrangler.toml` statt `wrangler.toml.example`).
4. Im Cloudflare-Pages-Projekt von `sugarpush.dance` unter **Settings → Functions → D1 database bindings** das Binding **`DB`** auf `sugarpush-events` setzen.
5. Schema einmalig anwenden:
   ```bash
   npx wrangler d1 execute sugarpush-events --remote --file=db/schema.sql
   ```

## Lokal testen (ohne Cloudflare-Zugang)

```bash
npm run sync:d1:dry
node scripts/sync-d1.mjs --dry-run --sql-out /tmp/d1-sync.sql
npm test
```
