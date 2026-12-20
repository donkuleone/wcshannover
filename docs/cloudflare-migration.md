# Migrationsleitfaden: Umzug von `wcs-hannover.de` von GitHub Pages zu Cloudflare

* **Status:** Planungs- & Migrationsleitfaden (noch nicht umgesetzt)
* **Erstellt:** 19.12.2026
* **Geltungsbereich:** `https://www.wcs-hannover.de/` (inkl. Apex `wcs-hannover.de`, DNS, Hosting & CI/CD)
* **Zugehörige Dokumente:** [docs/cloudflare-d1.md](./cloudflare-d1.md) · [docs/cloudflare-r2.md](./cloudflare-r2.md) · [docs/seo-landingpages.md](./seo-landingpages.md) · [GEMINI.md](../GEMINI.md)

---

## 1. Zielbild & Abgrenzung

### Was zieht um – und was bleibt bei GitHub?

| Bereich | Heute (Ist) | Ziel (Soll) |
| :--- | :--- | :--- |
| **Quellcode, PRs & CI/CD** | GitHub (`donkuleone/wcshannover`, GitHub Actions) | **Bleibt unverändert auf GitHub** (Tests, Builds, 4h-D1-Sync, Weekly-Report) |
| **Domain-Registrar** | IONOS (`wcs-hannover.de`) | **Bleibt unverändert bei IONOS** (kein Domain-Transfer/AuthCode nötig!). E-Mail wird nicht genutzt (siehe Abschnitt 2.1). |
| **DNS & SSL/TLS** | IONOS-Nameserver (`ui-dns.*`) + GitHub-Pages-SSL | **Cloudflare DNS & Edge-SSL** (analog `sugarpush.dance` & den 3 Alias-Domains) |
| **Web-Hosting (Static Site)** | **GitHub Pages** (`donkuleone.github.io`, `public/CNAME`) | **Cloudflare Pages** (eigenes Direct-Upload-Projekt `wcs-hannover`) |
| **Backend-API, D1, R2 & Admin** | Cloudflare (`sugarpush.dance/api/*`, `/admin/`, `media.sugarpush.dance`) | **Bleibt zentral auf `sugarpush.dance`** (optional `media.wcs-hannover.de` als zusätzliche R2-Domain) |

```text
GitHub (Repo + Actions: Vitest, Build, Playwright, 4h D1-Export)
        │
        ├──▶ Cloudflare Pages: Projekt "wcs-hannover" (Static Only, dist/)
        │       └── Custom Domain: https://www.wcs-hannover.de/
        │       └── Cloudflare Redirect Rule (301): https://wcs-hannover.de/* ──▶ https://www.wcs-hannover.de/*
        │       └── Alias-Domains (bereits auf Cloudflare, 301): wcshannover.de, westcoastswing-hannover.de, ...
        │
        └──▶ Cloudflare Pages: Projekt "sugarpush" (Static + Functions, dist-sugarpush/)
                └── Custom Domain: https://sugarpush.dance/
                └── Pages Functions (/api/*, /admin/ hinter Cloudflare Access) ──▶ D1 ("sugarpush-events")
                └── R2 Bucket ("wcs-media") ──▶ https://media.sugarpush.dance/ (+ optional https://media.wcs-hannover.de/)
```

### Konkrete Vorteile des Umzugs
1. **Einheitliche Plattform:** Beide Marken (`wcs-hannover.de` und `sugarpush.dance`) sowie alle drei Alias-Domains laufen über denselben Cloudflare-Account, dieselben Nameserver und denselben Deploy-Mechanismus (`cloudflare/wrangler-action@v3`).
2. **First-Party-Medien-Domain für R2 freigeschaltet:** Sobald die Zone `wcs-hannover.de` im Cloudflare-DNS liegt, lässt sich `https://media.wcs-hannover.de` kostenlos als zusätzliche Custom Domain auf den bestehenden R2-Bucket `wcs-media` schalten (aktuell wegen IONOS-DNS blockiert, siehe [docs/cloudflare-r2.md](./cloudflare-r2.md)).
3. **Schnelleres Edge-CDN & moderne Header:** Weltweites Cloudflare-Edge-Netz (HTTP/3, Brotli, DDoS-Schutz) sowie erstmals eigene Cache- und Security-Header via `_headers` (auf GitHub Pages nicht konfigurierbar).
4. **PR-Preview-Deployments:** Jeder Pull Request kann automatisch eine Vorschau-URL für `wcs-hannover.de` erhalten (analog zu `deploy-sugarpush`).
5. **Keine GitHub-Pages-Grenzen:** Wegfall von GitHub-Pages-Soft-Limits (100 GB/Monat Bandbreite, 10 Builds/h) und trägem Let's-Encrypt-Renewal.
6. **Kosten:** **0 € / Monat** (Cloudflare Free Plan + Cloudflare Pages Free Tier: unbegrenzte Bandbreite & Requests, 500 Builds/Monat – bei Direct Upload über GitHub Actions werden die 500 Cloudflare-Build-Limits nicht einmal verbraucht!).

---

## 2. Ist-Zustand (verifiziert am 19.12.2026)

> **Hinweis (20.12.2026):** Die IONOS-Mailpostfächer werden nicht genutzt. E-Mail-Kontinuität ist daher **kein Blocker**; der Mail-Umzug ist ausdrücklich zurückgestellt. Die MX-/SPF-Einträge werden beim Zonen-Import lediglich unverändert mitübernommen.

### 2.1 Aktuelle Live-DNS-Einträge von `wcs-hannover.de` (bei IONOS)

| Host | Typ | Aktueller Wert | Funktion / Hinweis |
| :--- | :--- | :--- | :--- |
| `@` (`wcs-hannover.de`) | `NS` | `ns1066.ui-dns.com`, `ns1017.ui-dns.biz`, `ns1097.ui-dns.de`, `ns1124.ui-dns.org` | Aktuelle IONOS-Nameserver |
| `@` (`wcs-hannover.de`) | `A` | `185.199.108.153`, `.109.153`, `.110.153`, `.111.153` | GitHub Pages IPv4 (Apex → Redirect auf `www`) |
| `@` (`wcs-hannover.de`) | `AAAA` | `2606:50c0:8000::153` bis `8003::153` | GitHub Pages IPv6 (Apex → Redirect auf `www`) |
| `www` (`www.wcs-hannover.de`) | `CNAME` | `donkuleone.github.io` | GitHub Pages Live-Ziel |
| `@` (`wcs-hannover.de`) | `MX` | `mx00.ionos.de` (Prio `10`), `mx01.ionos.de` (Prio `10`) | Ungenutzt (Stand 20.12.2026: IONOS-Mail wird nicht verwendet). Wird nur der Vollständigkeit halber nach Cloudflare mitkopiert (*DNS only*); Umzug/Neuaufbau einer Mail-Lösung ist **nicht** Teil dieser Migration. |
| `@` (`wcs-hannover.de`) | `TXT` | `v=spf1 include:_spf-eu.ionos.com ~all` | Ungenutzt (gehört zur nicht genutzten IONOS-Mail); unkritisch, kann mitkopiert werden. |

> **Wichtig vor dem Umzug:** Im IONOS-DNS-Panel zusätzlich prüfen, ob weitere nicht-standardmäßige Subdomains oder Einträge existieren (z. B. DKIM-CNAMEs/TXTs, `_dmarc`, `autodiscover`, Google-Search-Console-TXT-Verifizierungen oder andere Subdomains), die ein einfacher DNS-Scan nicht automatisch erkennt.

### 2.2 Aktuelles Build-, Deploy- & Staging-Setup
* **Workflow `.github/workflows/deploy.yml`:**
  * `build-and-test`: Vitest → `npm run build` (`dist/`) → Playwright (Hannover) → `npm run build:sugarpush` (`dist-sugarpush/`) → Playwright (Sugar Push).
  * `deploy`: lädt `dist/` per `actions/upload-pages-artifact@v3` + `actions/deploy-pages@v4` auf GitHub Pages hoch und stößt anschließend `scripts/submit-indexnow.mjs` an.
  * `deploy-sugarpush`: lädt `dist-sugarpush/` per `cloudflare/wrangler-action@v3` (`pages deploy dist-sugarpush --project-name=sugarpush`) auf Cloudflare Pages hoch (Production auf `main`, Preview bei PRs).
* **Workflow `.github/workflows/sync-events.yml`:** exportiert alle 4 Stunden aus Cloudflare D1 → committet geänderte Daten → stößt `gh workflow run deploy.yml --ref main` an.
* **Bestehendes Staging-Projekt prüfen:** Laut [GEMINI.md](../GEMINI.md) existierte früher eine Cloudflare-Pages-Staging-Anbindung per Git-Integration. Vor dem Start im Cloudflare-Dashboard unter **Workers & Pages** prüfen, ob dieses alte Projekt noch existiert (und es nach dem Umzug bereinigen, damit keine doppelten Builds oder indexierbaren `*.pages.dev`-Spiegel laufen).

---

## 3. Zentrale Architektur-Entscheidungen (vorab klären)

| ID | Entscheidung | Optionen | Empfehlung |
| :--- | :--- | :--- | :--- |
| **CF-E1** | **Deploy-Modus in Cloudflare Pages** | **Direct Upload** via `deploy.yml` (`wrangler-action`) vs. Cloudflare-Git-Integration | **Direct Upload** (wie `sugarpush`): Deploy erfolgt erst, nachdem Vitest + Build + Playwright grün sind; keine doppelten Builds; volle Kontrolle über `functions/`. |
| **CF-E2** | **Umgang mit `functions/` & `/admin/` auf `wcs-hannover.de`** *(Entscheidung 20.12.2026: zuerst Option A, danach separat Option B – siehe Phase 6)* | **Option A (Single-API):** API & Admin bleiben exklusiv auf `sugarpush.dance`; `wcs-hannover` deployt rein statisch ohne `functions/` und ohne `/admin/`.<br>**Option B (Dual-API):** Beide Pages-Projekte bekommen D1/Secrets/Access. | **Option A (dringend empfohlen):** Verhindert ungeschützte `/api/admin/*`-Routen oder HTTP-500-Fehler auf `wcs-hannover.de` und vermeidet doppelte Secret-/Zero-Trust-Pflege. |
| **CF-E3** | **PR-Previews für `wcs-hannover`** | Bei Pull Requests Vorschau auf `*.wcs-hannover.pages.dev` deployen (wie `sugarpush`)? | **Ja**, kombiniert mit `X-Robots-Tag: noindex, nofollow` auf `*.pages.dev`, damit Suchmaschinen keine Preview-URLs indexieren. |
| **CF-E4** | **R2 Custom Domain `media.wcs-hannover.de`** | Nach dem DNS-Umzug zusätzlich `https://media.wcs-hannover.de` auf den bestehenden Bucket `wcs-media` schalten? | **Optional (einfacher Bonus):** 2 Minuten im Dashboard, 100 % First-Party für `wcs-hannover.de`, `media.sugarpush.dance` bleibt parallel aktiv. |
| **CF-E5** | **Custom HTTP-Header (`_headers`)** | Eigene Cache- & Security-Header (`immutable` für `/assets/*`, `max-age=300` für `/data/*.json`, Security-Header) ergänzen? | **Ja**, sauber in `public/brands/hannover/_headers` ablegen. |

### Warum `CF-E2` (Ausschluss von `functions/`) besonders wichtig ist
`wrangler pages deploy dist` sucht automatisch im **aktuellen Arbeitsverzeichnis** nach einem Ordner `./functions/`. Da `functions/api/*` im selben Repository liegt (für `sugarpush.dance`), würde ein naiver Deploy im Repo-Checkout alle API-Endpunkte **auch** auf `www.wcs-hannover.de` ausrollen:
* Ohne D1-/Secret-Bindings → `https://www.wcs-hannover.de/api/*` liefert HTTP `500`.
* Mit D1-Binding, aber ohne zweite Cloudflare-Access-App → `https://www.wcs-hannover.de/admin/` und `/api/admin/*` wären ohne Zero-Trust-Login erreichbar!

**Saubere technische Lösung in `deploy.yml` (0 Hacks):**
Im Job `deploy-hannover` wird `actions/download-artifact@v4` (`hannover-dist` → `dist/`) **vor** einem `actions/checkout@v4` ausgeführt. Dadurch existiert zum Zeitpunkt von `cloudflare/wrangler-action@v3` im Runner-Verzeichnis **kein `functions/`-Ordner** – Wrangler deployt garantiert ausschließlich statische Dateien! Erst *nach* dem erfolgreichen Cloudflare-Deploy erfolgt `actions/checkout@v4` für den `scripts/submit-indexnow.mjs`-Schritt. Zusätzlich kann `vite.config.ts` beim `hannover`-Build `dist/admin/` entfernen (analog zu `dist-sugarpush/veranstalter/`).

---

## 4. Schritt-für-Schritt-Migrationsplan (Zero-Downtime Cutover)

Die Reihenfolge ist bewusst so gewählt, dass `https://www.wcs-hannover.de/` zu **keinem Zeitpunkt ausfällt** und jederzeit innerhalb von Minuten zurückgerollt werden kann.

### Phase 1 – Vorbereitung in Cloudflare (0 Risiko für Live-Betrieb)

1. **Cloudflare-Pages-Projekt `wcs-hannover` anlegen:**
   * Im Cloudflare Dashboard (`https://dash.cloudflare.com/`) → **Workers & Pages** → **Create** → Tab **Pages** → **Use direct upload**.
   * Projektname: **`wcs-hannover`** (ergibt `https://wcs-hannover.pages.dev`).
   * Production Branch: `main`.
   * Einmalig eine beliebige Dummy-Datei oder den lokalen `dist/`-Ordner hochladen (oder das Projekt direkt per Wrangler-CLI anlegen: `npx wrangler pages project create wcs-hannover --production-branch=main`).
   * **Altes Staging-Projekt prüfen:** Falls ein altes Git-verbundenes Projekt (z. B. `wcshannover`) existiert, dort unter *Settings → Builds & deployments* die automatischen Builds pausieren bzw. das alte Projekt nach Abschluss der Migration löschen.
2. **API-Token-Berechtigungen prüfen (`CLOUDFLARE_API_TOKEN`):**
   * Im Cloudflare Dashboard → *My Profile → API Tokens* prüfen, ob der in GitHub hinterlegte `CLOUDFLARE_API_TOKEN` die Berechtigung **Account → Cloudflare Pages → Edit** für den gesamten Account (alle Pages-Projekte) besitzt.
   * Falls der Token auf einzelne Projekte eingeschränkt ist, um `wcs-hannover` erweitern (sonst schlägt `deploy-hannover` mit `403` fehl).
3. **`*.pages.dev` gegen Suchmaschinen-Indexierung absichern (empfohlen):**
   * Entweder in der `wcs-hannover`-Zone/Pages-Konfiguration oder per `public/brands/hannover/_headers` bzw. beim Testlauf darauf achten, dass `wcs-hannover.pages.dev` nicht öffentlich verlinkt wird.
   * Noch besser: In Cloudflare unter **Zero Trust → Access** (optional) oder über den `robots`-Header für Preview-Deployments (Cloudflare setzt für Preview-Deployments `*.wcs-hannover.pages.dev` automatisch `X-Robots-Tag: noindex`, für das Production-Subdomain-Alias `wcs-hannover.pages.dev` jedoch nicht zwingend – daher ggf. Redirect-Rule oder Transform-Rule prüfen).

---

### Phase 2 – DNS-Umzug von IONOS zu Cloudflare (Zero-Downtime)

> **Kernprinzip:** Zuerst zieht nur der **DNS-Dienst** zu Cloudflare um, während die Einträge noch unverändert auf GitHub Pages zeigen. Erst wenn die Zone aktiv ist und E-Mail + Website sauber laufen, wird in Phase 4 das Web-Ziel auf Cloudflare Pages umgeschaltet.

1. **Vollständigen DNS-Bestand bei IONOS dokumentieren (Screenshot / Export):**
   * Im IONOS-Kundencenter → *Domains & SSL → `wcs-hannover.de` → DNS* **alle** Einträge vollständig prüfen und notieren:
     * `MX`: `mx00.ionos.de` (`10`), `mx01.ionos.de` (`10`)
     * `TXT`: `v=spf1 include:_spf-eu.ionos.com ~all`
     * Eventuelle weitere Einträge: DKIM (`*._domainkey`), `_dmarc`, `autodiscover`, sonstige `TXT`-Verifizierungen (z. B. Google Search Console, Microsoft, etc.) oder weitere Subdomains.
   * **DNSSEC prüfen:** Falls bei IONOS DNSSEC für `wcs-hannover.de` aktiv ist, **vor** dem Nameserver-Wechsel deaktivieren (und warten, bis DS-Records verschwunden sind), sonst schlägt die Auflösung nach dem NS-Wechsel fehl!
   * Optional 24 h vorher: TTL der `www`- und `@`-Einträge bei IONOS auf `300` s senken (beschleunigt die Umschaltung).
2. **Zone `wcs-hannover.de` in Cloudflare anlegen:**
   * Cloudflare Dashboard → **Add a domain** → `wcs-hannover.de` → **Free Plan (0 €)** wählen.
   * Cloudflare scannt bestehende DNS-Records automatisch vor.
   * **Jeden einzelnen Record gegen den IONOS-Export abgleichen:**
     * `MX` (`mx00.ionos.de`, `mx01.ionos.de`, Prio `10`) → **zwingend DNS only (graue Wolke)**!
     * `TXT` (`v=spf1 include:_spf-eu.ionos.com ~all`) sowie ggf. DKIM/DMARC/GSC-TXT → übernehmen.
     * `www` (`CNAME` → `donkuleone.github.io`) → **zunächst DNS only (graue Wolke)** lassen!
     * `@` (`A` `185.199.108-111.153` & `AAAA` `2606:50c0:8000-8003::153`) → **zunächst DNS only (graue Wolke)** lassen!
3. **SSL/TLS-Modus in der neuen Zone sofort korrekt einstellen:**
   * In der Zone `wcs-hannover.de` → **SSL/TLS → Overview** → Modus auf **`Full (strict)`** stellen (niemals *Flexible*!).
   * Unter **SSL/TLS → Edge Certificates**: *Always Use HTTPS* = **On**, *Automatic HTTPS Rewrites* = **On**, *Minimum TLS Version* = **TLS 1.2**.
4. **Nameserver bei IONOS umstellen:**
   * Cloudflare nennt zwei Nameserver (im selben Account in der Regel identisch zu `sugarpush.dance` / `wcshannover.de`, z. B. `hans.ns.cloudflare.com` und `teagan.ns.cloudflare.com` – exakt die im Dashboard angezeigten Werte übernehmen!).
   * Im IONOS-Kundencenter → *Domains & SSL → `wcs-hannover.de` → Nameserver → Eigene Nameserver verwenden* → die beiden Cloudflare-Nameserver eintragen und speichern.
5. **Aktivierung verifizieren:**
   * Warten (typischerweise 15 Minuten bis wenige Stunden), bis die Zone `wcs-hannover.de` in Cloudflare den Status **Active** zeigt.
   * Prüfen per PowerShell:
     ```powershell
     Resolve-DnsName wcs-hannover.de -Type NS
     Resolve-DnsName wcs-hannover.de -Type MX
     Resolve-DnsName wcs-hannover.de -Type TXT
     ```
   * **E-Mail:** nicht nötig (IONOS-Mail ungenutzt, Umzug zurückgestellt).
   * **Website-Check:** `https://www.wcs-hannover.de/` lädt unterbrechungsfrei weiter von GitHub Pages.

---

### Phase 3 – Code- & Workflow-Anpassungen (Pull Request auf GitHub)

Diese Änderungen können vorbereitet und gemergt werden, **bevor** die Live-Domain umgeschaltet wird – in der Übergangszeit können GitHub Pages und Cloudflare Pages (`wcs-hannover.pages.dev`) sogar parallel bespielt werden!

#### 3.1 `.github/workflows/deploy.yml` anpassen
* Im Job `build-and-test`:
  * Zusätzlich (oder nach Cutover statt `upload-pages-artifact`) das Hannover-Build-Artefakt hochladen:
    ```yaml
    - name: Upload Hannover artifact for Cloudflare Pages
      if: github.event_name == 'pull_request' || github.ref == 'refs/heads/main'
      uses: actions/upload-artifact@v4
      with:
        name: hannover-dist
        path: dist
        retention-days: 1
    ```
* Neuer Job `deploy-hannover` (ersetzt nach Cutover den GitHub-Pages-Job `deploy`; Reihenfolge beachten: **kein** `actions/checkout@v4` vor dem Wrangler-Upload, damit `./functions/` garantiert nicht mitdeployed wird!):
  ```yaml
  deploy-hannover:
    if: github.event_name == 'pull_request' || github.ref == 'refs/heads/main'
    needs: build-and-test
    runs-on: ubuntu-latest
    steps:
      - name: Check Cloudflare credentials
        id: cf-check
        env:
          CF_TOKEN: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          CF_ACCOUNT: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        run: |
          if [ -n "$CF_TOKEN" ] && [ -n "$CF_ACCOUNT" ]; then
            echo "enabled=true" >> "$GITHUB_OUTPUT"
          else
            echo "enabled=false" >> "$GITHUB_OUTPUT"
            echo "ℹ Cloudflare Secrets nicht gesetzt – Deploy übersprungen."
          fi

      - name: Download Hannover build artifact
        if: steps.cf-check.outputs.enabled == 'true'
        uses: actions/download-artifact@v4
        with:
          name: hannover-dist
          path: dist

      - name: Deploy WCS Hannover Production to Cloudflare Pages (main)
        id: cf-prod
        if: steps.cf-check.outputs.enabled == 'true' && github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=wcs-hannover --branch=main

      - name: Deploy WCS Hannover PR Preview to Cloudflare Pages
        id: cf-preview
        if: steps.cf-check.outputs.enabled == 'true' && github.event_name == 'pull_request'
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
          command: pages deploy dist --project-name=wcs-hannover --branch=${{ github.head_ref }}

      # Erst NACH dem Wrangler-Deploy auschecken, damit ./functions/ NICHT mitdeployed wird!
      - name: Checkout repository (for IndexNow script)
        if: steps.cf-check.outputs.enabled == 'true' && github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
        uses: actions/checkout@v4

      - name: Setup Node.js 22 (for IndexNow)
        if: steps.cf-check.outputs.enabled == 'true' && github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
        uses: actions/setup-node@v4
        with:
          node-version: 22

      - name: Notify search engines via IndexNow (WCS Hannover)
        if: steps.cf-check.outputs.enabled == 'true' && github.event_name != 'pull_request' && github.ref == 'refs/heads/main'
        continue-on-error: true
        run: node scripts/submit-indexnow.mjs --brand hannover --sitemap dist/sitemap.xml
  ```
* Workflow-Name in `deploy.yml` nach Cutover aktualisieren (`Build, Test & Deploy to Cloudflare Pages`) und nicht mehr benötigte Permissions (`pages: write`, `id-token: write`) entfernen.

#### 3.2 `.github/workflows/sync-events.yml` anpassen
* Nur kosmetische Umbenennung des Step-Titels in Zeile 97:
  * `Trigger GitHub Pages deploy on data changes` → `Trigger Cloudflare Pages deploy on data changes`
  * Der eigentliche Befehl `gh workflow run deploy.yml --ref main` bleibt unverändert.

#### 3.3 `vite.config.ts` prüfen (optional für Option A)
* Falls `admin/` exklusiv auf `https://sugarpush.dance/admin/` bleiben soll (`CF-E2` Option A), kann in `copyBrandAssets()` für `ACTIVE_BRAND.id === 'hannover'` der Ordner `dist/admin/` entfernt werden (analog zu `veranstalter/` bei `sugarpush`).

#### 3.4 `public/brands/hannover/_headers` (optional, empfohlen für `CF-E5`)
Cloudflare Pages wertet eine `_headers`-Datei im Root von `dist/` automatisch aus:

```text
/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  X-Frame-Options: SAMEORIGIN

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/og/*
  Cache-Control: public, max-age=86400

/data/*
  Cache-Control: public, max-age=300

/feeds/*
  Content-Type: text/calendar; charset=utf-8
  Cache-Control: public, max-age=1800
```

#### 3.5 Unveränderliche Root-Dateien (müssen zwingend in `dist/` bleiben!)
* `google0206b896824065dd.html` (Google Search Console Verifizierung)
* `5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt` (IndexNow Verifizierungsdatei)
* `robots.txt` (`Sitemap: https://www.wcs-hannover.de/sitemap.xml`)
* `404.html` (Custom-404 mit echtem HTTP `404` – verhindert Cloudflare-SPA-Fallback und GSC-Soft-404s!)
* `sitemap.xml` & `feeds/*.ics` (6 abonnierbare Kalender-Feeds)

#### 3.6 Vorab-Test auf `https://wcs-hannover.pages.dev`
Nach Merge (oder testweise auf einem Branch) `https://wcs-hannover.pages.dev/` im Browser öffnen und prüfen:
* Startseite, `/planer/`, `/events/`, `/kalender/`, `/karte/`, `/wsdc/`, `/veranstalter/`, `/bpm/`, `/netzwerk/`, `/en/`
* Statische Event-Detailseite `/events/<slug>/` & Stadt-Landingpage `/events/hannover/`
* Custom 404 unter `/events/dieser-termin-existiert-nicht/` liefert HTTP `404` (nicht `200`!)
* `/api/health` und `/api/admin/events` liefern HTTP `404` (Beweis, dass keine Functions mitdeployed wurden!)

---

### Phase 4 – Live-Umschaltung (Cutover auf Cloudflare Pages)

Voraussetzung: Zone `wcs-hannover.de` ist in Cloudflare **Active** (Phase 2) und `https://wcs-hannover.pages.dev` ist erfolgreich geprüft (Phase 3).

1. **Custom Domain `www.wcs-hannover.de` im Pages-Projekt verbinden:**
   * Cloudflare Dashboard → **Workers & Pages → `wcs-hannover` → Custom domains → Set up a custom domain**.
   * **`www.wcs-hannover.de`** eingeben (bewusst **nicht** den Apex `wcs-hannover.de` ohne Redirect hinzufügen!).
   * Hinweis: Da `www` im Cloudflare-DNS aktuell noch als `CNAME → donkuleone.github.io` existiert, diesen bestehenden `www`-CNAME im DNS-Tab entweder direkt auf `wcs-hannover.pages.dev` (Proxied / orange Wolke) ändern oder vorher löschen, damit Pages ihn sauber anlegen kann.
   * Warten (meist 30–120 Sekunden), bis der Status im Pages-Tab auf **Active** (SSL-Zertifikat ausgestellt) springt.
2. **Apex-Weiterleitung `wcs-hannover.de` → `www.wcs-hannover.de` (301) einrichten:**
   * **Schritt 2a (DNS):** In der Zone `wcs-hannover.de` → **DNS → Records** die 4 alten GitHub-`A`-Records (`185.199.108-111.153`) und 4 alten `AAAA`-Records (`2606:50c0:8000-8003::153`) löschen und durch einen einzelnen proxied Dummy-Record ersetzen (exakt wie bei den 3 Alias-Domains):
     * Typ: `AAAA` · Name: `@` · Content: `100::` · Proxy status: **Proxied (orange Wolke)**
   * **Schritt 2b (Redirect Rule):** In der Zone `wcs-hannover.de` → **Rules → Redirect Rules → Create rule**:
     * Rule name: `Apex to www (301)`
     * When incoming requests match: **Custom filter expression**
       * Field: `Hostname` · Operator: `equals` · Value: `wcs-hannover.de`
     * Then:
       * Type: **Dynamic**
       * Expression: `concat("https://www.wcs-hannover.de", http.request.uri.path)`
       * Status code: **`301`**
       * **Preserve query string:** **Aktiviert** (Häkchen setzen!)
     * **Deploy** klicken.
3. **Sofortige Verifikation durchführen** (siehe Checkliste in Abschnitt 5).

---

### Phase 5 – Nacharbeiten & Abbau von GitHub Pages (nach 24–48 h stabilem Betrieb)

Erst wenn `https://www.wcs-hannover.de/` mindestens 1–2 Tage fehlerfrei über Cloudflare Pages lief (inkl. mindestens eines automatischen 4h-Sync-Laufs aus `sync-events.yml`):

1. **GitHub Pages deaktivieren:**
   * GitHub Repo → **Settings → Pages**:
     * Custom Domain `www.wcs-hannover.de` entfernen (verhindert auch potenzielle Dangling-Domain-Risiken).
     * Build and deployment → Source auf **None** / Deaktivieren (oder GitHub-Pages-Deploy-Job aus `.github/workflows/deploy.yml` vollständig entfernen).
2. **Altlasten im Repository bereinigen:**
   * `public/CNAME` und `public/brands/hannover/CNAME` entfernen (nur GitHub-Pages-spezifisch).
   * In `.github/workflows/deploy.yml` die alten GitHub-Pages-Steps (`upload-pages-artifact`, Job `deploy`) sowie `pages: write` / `id-token: write` entfernen.
3. **Optionale Cloudflare-Bonuses aktivieren:**
   * **DNSSEC** in der Zone `wcs-hannover.de` aktivieren und den DS-Record bei IONOS eintragen.
   * **Cloudflare R2 First-Party-Domain (`CF-E4`):** Im Bucket `wcs-media` → *Settings → Custom Domains* zusätzlich `media.wcs-hannover.de` verbinden und `src/brands/hannover/config.ts` (`teaserVideo`) sowie `docs/cloudflare-r2.md` entsprechend aktualisieren.
   * **Google Search Console:** Optional ergänzend zur URL-Präfix-Property `https://www.wcs-hannover.de/` eine Domain-Property `wcs-hannover.de` per automatischem Cloudflare-DNS-TXT verifizieren.
4. **Verbindlicher Doku-Sync (im selben Commit):**
   * [GEMINI.md](../GEMINI.md) (Abschnitt 2 Domain-Setup & Abschnitt 7 `CI/Deploy & Staging`)
   * [.agents/skills/regression-check/SKILL.md](../.agents/skills/regression-check/SKILL.md) (falls Deploy-/Staging-Hinweise betroffen)
   * [docs/cloudflare-d1.md](./cloudflare-d1.md) (Architekturdiagramm: beide Brands auf Cloudflare Pages)
   * [docs/cloudflare-r2.md](./cloudflare-r2.md) (falls `media.wcs-hannover.de` aktiviert wird)

---

## 5. Verifikations-Checkliste direkt nach dem Cutover

### 5.1 HTTP-, Redirect- & Header-Prüfung (PowerShell / `curl.exe`)

```powershell
# 1. Kanonische Startseite -> HTTP 200, Server: cloudflare
curl.exe -sI https://www.wcs-hannover.de/ | Select-String "HTTP/|server:|cf-ray:|cache-control:"

# 2. Apex -> 301 auf https://www.wcs-hannover.de/ (inkl. Pfad & Query!)
curl.exe -sI "https://wcs-hannover.de/planer/?city=hannover" | Select-String "HTTP/|location:"
# Erwartet: HTTP/2 301 + location: https://www.wcs-hannover.de/planer/?city=hannover

# 3. HTTP -> 301 auf HTTPS
curl.exe -sI "http://www.wcs-hannover.de/" | Select-String "HTTP/|location:"

# 4. Alias-Domain weiter funktionsfähig (301 -> www.wcs-hannover.de)
curl.exe -sI "https://wcshannover.de/karte/" | Select-String "HTTP/|location:"

# 5. Echter HTTP 404 (kein Soft-404 / kein SPA-200!)
curl.exe -sI "https://www.wcs-hannover.de/events/nicht-existent-test-404/" | Select-String "HTTP/"
# Erwartet: HTTP/2 404

# 6. Keine ungewollten Pages Functions aktiv (bei Option A)
curl.exe -sI "https://www.wcs-hannover.de/api/health" | Select-String "HTTP/"
# Erwartet: HTTP/2 404

# 7. Verifizierungsdateien, Sitemap & iCal-Feeds
curl.exe -sI "https://www.wcs-hannover.de/google0206b896824065dd.html" | Select-String "HTTP/"
curl.exe -sI "https://www.wcs-hannover.de/5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt" | Select-String "HTTP/"
curl.exe -sI "https://www.wcs-hannover.de/sitemap.xml" | Select-String "HTTP/|content-type:"
curl.exe -sI "https://www.wcs-hannover.de/feeds/region-termine.ics" | Select-String "HTTP/|content-type:"
```

### 5.2 Funktions- & Browser-Checks
* [ ] Startseite (`https://www.wcs-hannover.de/`) lädt Events, Karte (OSM-Kacheln), Monatskalender und Dark Mode fehlerfrei.
* [ ] Formulare testen (CORS gegen `https://sugarpush.dance/api/submit` – `https://www.wcs-hannover.de` ist bereits in `ALLOWED_CORS_ORIGINS` in `src/lib/d1.ts` freigegeben!).
* [ ] Umami-Dashboard prüfen: Seitenaufrufe auf `www.wcs-hannover.de` laufen weiter ein (`data-domains="www.wcs-hannover.de,wcs-hannover.de"`).
* [ ] (Entfällt: E-Mail wird nicht genutzt.)
* [ ] Einen manuellen `workflow_dispatch` von `deploy.yml` auslösen und prüfen, dass sowohl `deploy-hannover`, `deploy-sugarpush` als auch IndexNow grün durchlaufen.
* [ ] Google Search Console nach 2–3 Tagen prüfen: keine neuen 404s, Redirect-Fehler oder Canonical-Hinweise.

---

## 6. Auswirkungen auf SEO, Split-Indexing & bestehende Integrationen

| Bereich | Auswirkung | Maßnahmen nötig? |
| :--- | :--- | :--- |
| **Split-Indexing (`wcs-hannover.de` ↔ `sugarpush.dance`)** | **Keine Änderung** – URLs, Canonicals (`https://www.wcs-hannover.de/...`), `hreflang`, Sitemaps und Zuständigkeiten bleiben 100 % identisch. | Nein (Split-Indexing-Schutzregel vollständig gewahrt) |
| **Trailing Slashes** | Cloudflare Pages liefert für `/planer` standardmäßig einen Redirect auf `/planer/` (passend zu unseren kanonischen Slash-URLs). | Nach Cutover kurz stichprobenartig prüfen |
| **Google Search Console** | Domain, HTTPS und `google0206b896824065dd.html` bleiben unverändert. | Nein (DNS-Domain-Property optional) |
| **IndexNow** | Key-Datei `5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt` bleibt identisch. | Nur `--brand hannover` im neuen Deploy-Job belassen |
| **Umami Analytics** | Website-ID `966cde02-2075-4589-9dbb-56fde42b4f52` & `data-domains` unverändert. | Nein |
| **Cloudflare D1 & 15 Automations** | Schreiben weiterhin an `https://sugarpush.dance/api/admin/events`; `sync-events.yml` unverändert. | Nein |
| **Cloudflare R2 (`wcs-media`)** | CORS erlaubt `https://www.wcs-hannover.de` bereits. | Nein (optional `media.wcs-hannover.de` ergänzen) |
| **Alias-Domains (3×)** | Zeigen bereits per Cloudflare-301-Rule auf `https://www.wcs-hannover.de`. | Nein |
| **iCal-Abo-Feeds (`/feeds/*.ics`)** | URLs bleiben exakt identisch. | Nein |

---

## 7. Rollback-Plan (< 5 Minuten)

Solange Phase 5 (Abschaltung von GitHub Pages) noch nicht durchgeführt wurde, ist jederzeit ein sofortiges Zurückrollen möglich:

* **Problem nach Phase 4 (Cloudflare-Pages-Cutover), aber DNS/Mail laufen sauber:**
  1. In Cloudflare Pages (`wcs-hannover`) → Custom Domain `www.wcs-hannover.de` entfernen.
  2. Im Cloudflare-DNS:
     * `www` → `CNAME` `donkuleone.github.io` (**DNS only / graue Wolke**).
     * `@` → die 4 GitHub-Pages-`A`-Records (`185.199.108-111.153`) & `AAAA`-Records (`2606:50c0:8000-8003::153`) (**DNS only**).
     * Redirect-Rule `Apex to www (301)` deaktivieren.
  3. Nach 1–5 Minuten liefert GitHub Pages wieder live aus.
* **Problem schon in Phase 2 (DNS-Probleme nach NS-Wechsel):**
  * Im IONOS-Kundencenter die Nameserver wieder auf **IONOS-Standard-Nameserver** zurücksetzen (die alten IONOS-DNS-Records bleiben dort in der Regel erhalten bzw. lassen sich aus dem Export aus Phase 2.1 sofort wiederherstellen).

---

## 8. Offene Entscheidungen & Diskussionsprotokoll

| ID | Thema | Empfehlung | Status |
| :--- | :--- | :--- | :--- |
| **CF-E1** | Direct Upload (`deploy.yml`) statt Git-Integration für Projekt `wcs-hannover` | Direct Upload | Offen |
| **CF-E2** | Zuerst Option A (rein statisch), danach als eigener Schritt Option B (Functions + Admin auf Hannover, Phase 6) | A dann B | **Entschieden (20.12.2026)** |
| **CF-E3** | PR-Previews für `wcs-hannover` aktivieren (inkl. `noindex`-Schutz für `*.pages.dev`) | Ja | **Entschieden (20.12.2026): Ja** |
| **CF-E4** | Nach DNS-Umzug zusätzlich `https://media.wcs-hannover.de` auf R2 `wcs-media` schalten | Optional | Offen |
| **CF-E5** | Eigene Cache- & Security-Header via `public/brands/hannover/_headers` | Ja | Offen |

### Protokoll

| Datum | Thema | Ergebnis |
| :--- | :--- | :--- |
| **19.12.2026** | Migrationsleitfaden erstellt | Erstfassung von `docs/cloudflare-migration.md` auf Basis des verifizierten Live-DNS (`ui-dns.*`, IONOS MX/SPF, GitHub Pages A/AAAA/CNAME) sowie der bestehenden `sugarpush.dance`-Cloudflare-Architektur angelegt. |

| **20.12.2026** | E-Mail-Umfang geklärt | IONOS-Mail wird nicht genutzt; MX/SPF werden nur mitkopiert (DNS only), E-Mail-Umzug ist zurückgestellt und nicht Teil der Website-Migration. Mail-Tests in Phase 2/5.2 entfallen. |
| **20.12.2026** | Staffelung entschieden | Umzug zuerst rein statisch (Option A), Functions/Admin auf Hannover als eigener Folgeschritt (Phase 6). PR-Previews: Ja. |
| **20.12.2026** | GitHub-Repo auf `private` vorgemerkt | Nach Abschaltung von GitHub Pages im Rahmen der Migration prüfen, ob `donkuleone/wcshannover` auf **privat** gestellt werden soll (Voraussetzung: ausreichend Luft im GitHub-Free-Limit von 2.000 Actions-Minuten/Monat; `GITHUB_TOKEN`/PAT-Zugriff für `SYNC_DISPATCH_URL` prüfen). |



---

## 9. Phase 6 – Functions & Admin-UI auf `www.wcs-hannover.de` (eigener Folgeschritt, nach stabilem Umzug)

**Ziel:** `https://www.wcs-hannover.de/admin/` im Hannover-Look statt Absprung auf `sugarpush.dance`. Beide Pages-Projekte nutzen dieselbe D1 (`sugarpush-events`). Motivation: alles zentral bei Cloudflare statt verteilt auf GitHub und Cloudflare.

Voraussetzung: Phasen 1–5 abgeschlossen und stabil.

1. **Code prüfen/anpassen (ich):**
   * `requireAdmin()` in `src/lib/d1Admin.ts`: Access-Audience (AUD) darf nicht auf die Sugar-Push-App festgelegt sein, sondern muss pro Domain konfigurierbar sein.
   * Admin-UI im Hannover-Build: Branding und Sprache prüfen.
   * Links in Mails (Freigabe, Edit-Link, Hero-Verifizierung) je Marke auf die richtige Domain setzen.
   * Endpunkte `D1_SUBMIT_ENDPOINT` usw. in `src/lib/forms.ts`/`d1Client.ts` auf Same-Origin umstellen oder bewusst bei `sugarpush.dance` belassen.
2. **Deploy anpassen (ich):** Job `deploy-hannover` mit `actions/checkout@v4` vor dem Wrangler-Upload, damit `functions/` mitdeployed wird (der Trick aus Abschnitt 3 entfällt).
3. **Cloudflare-Pages-Projekt `wcs-hannover` konfigurieren (du):**
   * D1-Binding `DB` → `sugarpush-events`.
   * Alle Secrets/Variablen wie im Projekt `sugarpush` hinterlegen (`ADMIN_API_TOKEN`, `RESEND_API_KEY`, `NOTIFY_EMAIL_*`, `GEMINI_API_KEY` usw.), jeweils für Production und Preview.
4. **Cloudflare Access (du):** Zweite Access-App für `www.wcs-hannover.de/admin/*` und `/api/admin/*` mit derselben Policy `Admin Allow`; AUD-Wert an mich geben. Public-Path-Override für `/api/admin/events` nur anlegen, wenn Automations dort schreiben sollen (Standard: bleiben bei `sugarpush.dance`).
5. **Verifikation:** `/admin/` ohne Login → Redirect zum Access-Login; `/api/admin/events` ohne Token → 401/302; mit Login Admin-UI im Hannover-Look; Formular-Test; Preview-Deploys dürfen keine ungeschützten Admin-Routen liefern (Preview-URLs in Access einbeziehen oder Functions dort sperren).
6. **Doku-Sync:** `GEMINI.md` (Admin-UI-URL, Access-Beschreibung), `docs/cloudflare-d1.md`.

> **Offener Punkt:** Secrets sind dann in zwei Pages-Projekten (und teils in GitHub) zu pflegen. Pro Secret bei Änderung beide Projekte anfassen.



---

## 10. Etappenplan (Stand 20.12.2026)

| Etappe | Ziel | Inhalt | Status |
| :--- | :--- | :--- | :--- |
| **1 – Umzug & DNS** | `www.wcs-hannover.de` läuft über Cloudflare, DNS komplett bei Cloudflare | Phasen 1–5 dieses Dokuments inkl. PR-Previews; nach 24–48 h GitHub Pages abschalten, `CNAME` & alten Deploy-Job entfernen | **Umgesetzt am 20.12.2026** (Zone aktiv, `www` auf Pages, Apex-301, GSC-Domain-Property per TXT, IndexNow in `deploy-hannover`); offen: GitHub Pages nach 24–48 h abschalten & aufräumen |
| **2 – Kontakt-E-Mail** | `kontakt@wcs-hannover.de` kommt im bestehenden Postfach an | Cloudflare **Email Routing** (kostenlos, nur Weiterleitung) statt IONOS-Postfach; alte IONOS-MX/SPF-Einträge löschen; DMARC-TXT (`_dmarc`) setzen; Testmail. Optional Antworten als `kontakt@…` via Gmail „Senden als“ oder Resend | **Umgesetzt am 20.12.2026** (`kontakt@wcs-hannover.de` → Gmail, Catch-all aus, Testmail angekommen, DMARC `_dmarc` `v=DMARC1; p=none` aktiv); offen: optional Antworten als `kontakt@…` |
| **3 – Functions & Admin auf Hannover** | `www.wcs-hannover.de/admin/` im Hannover-Look | Phase 6 (Abschnitt 9); zusätzlich Resend-Domain `wcs-hannover.de` verifizieren (SPF/DKIM) und Domain in Mail-Links pro Marke prüfen | **Umgesetzt am 20.12.2026:** `deploy-hannover` deployt `./functions/`, D1-Binding `DB` aktiv (`/api/health` 200, `eventCount: 541`), eigene Access-App + `CF_ACCESS_TEAM_DOMAIN`/`CF_ACCESS_AUD` gesetzt (`/admin/` & `/api/admin/*` → 302, Login & Datenanzeige verifiziert), Resend-Domain `wcs-hannover.de` **Verified** (`eu-west-1`), Hannover-Absender auf `WCS Hannover <noreply@wcs-hannover.de>` umgestellt & 401-Hinweistext in `AdminPage.tsx` dynamisiert |
| **4 – Extras** | Feinschliff | DNSSEC aktivieren (DS-Eintrag bei IONOS); optional `media.wcs-hannover.de` auf R2-Bucket `wcs-media` (First-Party-Video); optional GSC-Domain-Property; kosmetisch: D1-Datenbank `sugarpush-events` → `wcs-db` umbenennen (siehe Hinweis unten); optional GitHub-Repo auf **privat** setzen (siehe Hinweis unten); Doku-Sync (`GEMINI.md`, `docs/cloudflare-d1.md`, `docs/cloudflare-r2.md`, regression-check-Skill) | Optional |

**Entscheidung E-Mail:** Keine kostenpflichtige Lösung. Weiterleitung über Cloudflare Email Routing; IONOS-Mail bleibt ungenutzt. Voraussetzung ist die aktive Zone aus Etappe 1.

**Kosmetisch (Etappe 4, niedrige Priorität): D1-Umbenennung `sugarpush-events` → `wcs-db`**
* Entscheidung 20.12.2026: markenneutraler Name **`wcs-db`**, weil beide Marken dieselbe Datenbank nutzen (keine zweite Datenbank für Hannover).
* D1 kennt meines Wissens keine Umbenennung (im Dashboard gegenprüfen). Vorgehen: neue Datenbank `wcs-db` anlegen → Schema/Daten per `wrangler d1 export` importieren → Bindings (`DB`) in beiden Pages-Projekten, `CLOUDFLARE_D1_DATABASE_ID` in GitHub sowie `wrangler.toml.example`, `db/`-Kommentare, `docs/cloudflare-d1.md` und `GEMINI.md` anpassen.
* Während des Wechsels keine Schreibzugriffe (Automations, Meldungen, Admin pausieren); alte Datenbank noch eine Weile als Backup behalten.
* Erst **nach** Etappe 1–3 durchführen, nicht mitten im Domain-Umzug.

**Ergänzung 20.12.2026 – Google Search Console per DNS-TXT verifizieren (vor dem Cutover):** Cloudflare Pages leitet /google0206b896824065dd.html per 308 auf /google0206b896824065dd um (200 mit korrektem Inhalt). Ob Googles Datei-Prüfung dem Redirect folgt, ist unklar. Daher in der Search Console eine Domain-Property für wcs-hannover.de anlegen und den TXT-Eintrag in der Cloudflare-Zone setzen (nach Phase 2, vor Phase 4). Die URL-Präfix-Property bleibt daneben bestehen.

**Reihenfolge der Restarbeiten (Stand 20.12.2026):** (1) 1–2 Tage beobachten, (2) GitHub Pages abschalten und aufräumen (`CNAME`, Pages-Job, `pages:`/`id-token:`-Rechte), (3) optional `NOTIFY_EMAIL_FROM`/`NOTIFY_EMAIL_REPLY_TO` im `wcs-hannover`-Projekt prüfen (`WCS Hannover <noreply@wcs-hannover.de>` / `kontakt@wcs-hannover.de`), (4) zuletzt optional D1-Umbenennung nach `wcs-db`, `media.wcs-hannover.de` auf R2 & Repo auf `private` prüfen.

**Vorgemerkt (20.12.2026): GitHub-Repository `donkuleone/wcshannover` auf `private` setzen?**
* **Frühestens sinnvoll:** sobald GitHub Pages abgeschaltet und aus `.github/workflows/deploy.yml` entfernt ist (im GitHub-Free-Plan erfordert GitHub Pages ein öffentliches Repo).
* **Vorab prüfen:**
  * **GitHub-Actions-Minuten:** Öffentliche Repos sind kostenlos/unbegrenzt; im Free-Plan haben private Repos **2.000 Minuten/Monat** (Abrechnung pro Job auf volle Minute aufgerundet – `sync-events.yml` alle 4 h + `deploy.yml` mit Playwright-Builds).
  * **PAT-/Token-Zugriff:** Token für `SYNC_DISPATCH_URL` (`src/lib/syncTrigger.ts`) muss Zugriff auf das private Repo haben (`repo`-Scope bzw. passendes Fine-grained PAT).
* **Status:** Wird vom Nutzer noch gegen den aktuellen Actions-Verbrauch geprüft.

**To-do: Resend für WCS Hannover einrichten (analog Sugar Push, Etappe 3)**
* In Resend die Domain `wcs-hannover.de` hinzufügen und verifizieren; die von Resend genannten DNS-Einträge (SPF/DKIM, meist auf einer Subdomain wie `send.`) in der Cloudflare-Zone anlegen. Prüfen, dass sie nicht mit dem bestehenden Root-SPF von Email Routing (`include:_spf.mx.cloudflare.net`) kollidieren.
* Absender für die Hannover-Marke festlegen (z. B. `WCS Hannover <noreply@wcs-hannover.de>`), `reply_to` auf `kontakt@wcs-hannover.de`; im Code prüfen, wie der Absender pro Marke gewählt wird (`NOTIFY_EMAIL_FROM`, dynamischer Absendername in `src/lib/d1Notify.ts`, `functions/api/submit.ts`).
* Mailtexte bleiben DE/EN (siehe `GEMINI.md`), Links in Freigabe-/Edit-Link-/Hero-Mails pro Marke auf die richtige Domain prüfen.
* DMARC-TXT (`_dmarc`, zunächst `v=DMARC1; p=none`) setzen, wenn Resend und Email Routing laufen, damit weitergeleitete und versendete Mails sauber zugestellt werden.
* Optional: Antworten als `kontakt@wcs-hannover.de` (Gmail „Senden als“ über Resend-SMTP).

**Sicherheits-Fix vor Etappe 3 (20.12.2026, umgesetzt):** `checkAdminAccess()` hat das Access-JWT zuvor nicht kryptografisch geprüft (zwei beliebige `Cf-Access-*`-Header genügten; riskant v. a. auf dem Public-Path-Override `/api/admin/events`). Jetzt werden Signatur (JWKS der Team-Domain), Aussteller, Audience und Ablauf geprüft. Pro Pages-Projekt sind `CF_ACCESS_TEAM_DOMAIN` und `CF_ACCESS_AUD` nötig (siehe `docs/cloudflare-d1.md`); für `sugarpush` gesetzt und mit Login verifiziert, unautorisierte Aufrufe liefern 302/401. **Für Etappe 3** braucht das Projekt `wcs-hannover` eine eigene Access-App mit eigenem AUD-Tag und beide Variablen; die Preview-Umgebungen (`*.pages.dev`) dürfen keine ungeschützten Admin-Routen ausliefern (Access-App auch für Preview-Hosts oder Functions dort sperren).