# Design Doc: Zusätzliche Datenhaltung in Cloudflare R2 (Medien & Assets)

* **Status:** Phase 0, 1 & 2 umgesetzt (`wcs-media` live über `https://media.sugarpush.dance`, HTML5-Integration auf `https://www.wcs-hannover.de/`)
* **Erstellt:** 19.12.2026
* **Geltungsbereich:** `https://www.wcs-hannover.de/` & `https://sugarpush.dance/`
* **Zugehörige Dokumente:** [docs/cloudflare-d1.md](./cloudflare-d1.md) · [docs/backlog.md](./backlog.md) · [docs/killer-features.md](./killer-features.md)
* **Lebendes Dokument:** Alle Diskussionen, Festlegungen und offenen Fragen rund um Cloudflare R2 werden laufend im Abschnitt [Entscheidungs- & Diskussionsprotokoll](#7-entscheidungs--diskussionsprotokoll) mitgeführt.

---

## 1. Motivation & Zielbild

Bisherige Datenhaltung im Projekt:
* **Cloudflare D1 (`sugarpush-events`)** – strukturierte Event-, Übersetzungs-, Einreichungs- und WhatsApp-Daten (*Single Source of Truth*, siehe [docs/cloudflare-d1.md](./cloudflare-d1.md)).
* **Git-Repo + GitHub Pages / Cloudflare Pages** – Quellcode, statische HTML/CSS/JS-Bundles, kleine Assets (OG-Images, Icons).

Mit dem neuen Teaser-Video (`videos/wcs-hannover-teaser.mp4`, ~30 MB Master) und künftigen Medien (z. B. Veranstalter-Kurzclip, Feature-Tutorials, optionale Flyer-Anhänge) stößt die reine Git-/Pages-Ablage an klare Grenzen:
* **Cloudflare-Pages-Limit:** max. **25 MiB** pro einzelner statischer Datei.
* **Git-Repo-Größe:** Binärdateien (Videos) blähen das Repository dauerhaft auf und verlangsamen Clones/Builds.
* **Google Fotos / Google Drive sind ungeeignet:** Temporär signierte URLs laufen ab (`403`), fehlendes zuverlässiges HTTP-Byte-Range-Streaming für HTML5-`<video>`, Virenscan-Zwischenseiten bei Drive (> 25 MB) sowie Drittanbieter-Abhängigkeit.

**Ziel:** Einführung von **Cloudflare R2** als zusätzliche, S3-kompatible Objekt-Datenhaltung für binäre Medien – **100 % cookie-frei** unter eigener Subdomain, mit weltweitem CDN, schnellem Video-Streaming (HTTP Range Requests) und **0 € Traffic-Kosten (Egress)**.

```text
Redaktion / Rolf (Dashboard Drag & Drop oder Wrangler CLI)
        │
        ▼
  Cloudflare R2 Bucket "wcs-media" (Region: WEUR, 0 € Egress)
        │
        ├──▶ Custom Domain: https://media.sugarpush.dance/  (Minimum TLS 1.2, aktiv seit 19.12.2026)
        │       ├── hannover/videos/wcs-hannover-teaser-v1.mp4       (HTML5 <video preload="none">)
        │       ├── hannover/videos/wcs-hannover-teaser-v1.webp      (Poster-Thumbnail)
        │       └── hannover/videos/wcs-hannover-teaser-v1.en.vtt    (EN-Untertitel für /en/)
        │
        └──▶ (Phase 3 optional) Privater Bucket "wcs-private" (ohne Public Domain, nur via Pages Functions)
                ├── flyers/<submission-id>.webp                      (30-Tage Auto-Delete statt Base64 in D1)
                └── backups/d1-YYYY-MM-DD.json.gz                    (optionale D1-Snapshots)
```

---

## 2. Kosten, Free Tier & Rahmenbedingungen

| Posten | Cloudflare R2 Free Tier (Stand 2026) | Unser erwarteter Verbrauch (Start) |
| :--- | :--- | :--- |
| **Speicher** | **10 GB / Monat kostenlos** | ~0,02–0,2 GB (einige Web-Videos + Poster) |
| **Class-A-Operationen** (Uploads, List) | **1 Mio. / Monat kostenlos** | < 100 / Monat |
| **Class-B-Operationen** (Abrufe / Reads) | **10 Mio. / Monat kostenlos** | wenige Tausend / Monat |
| **Egress (Download-Traffic)** | **Unbegrenzt kostenlos (0 €)** | 0 € (auch bei hoher Video-Nutzung!) |

> **Wichtiger Hinweis zur Aktivierung:** Cloudflare verlangt bei der erstmaligen Aktivierung von R2 im Dashboard in der Regel das Hinterlegen einer Zahlungsmethode (Kreditkarte/PayPal) als Missbrauchsschutz, **auch wenn der Betrieb vollständig im 0-€-Free-Tier bleibt**. Solange unter 10 GB Speicher und unter 10 Mio. Abrufen/Monat geblieben wird, fallen **0 €** an.

---

## 3. Bucket-, Domain-, Pfad- & Sicherheitskonzept

### 3.1 Strikte Trennung: Öffentliche Medien vs. Private Dateien & Multi-Brand (`sugarpush.dance`)
* **Bucket 1 (öffentlich via Custom Domain): `wcs-media`** *(bestätigt 19.12.2026)*
  * Region: **`WEUR` (Western Europe)** – niedrige Latenz für Hannover & Europa, EU-Speicherort.
  * Öffentliche Auslieferung über **Custom Domain** `https://media.sugarpush.dance` mit **Minimum TLS Version `1.2`** (aktiv seit 19.12.2026; `wcs-hannover.de` liegt im IONOS-DNS, `sugarpush.dance` im Cloudflare-DNS; die `.r2.dev`-Entwicklungs-URL bleibt bewusst deaktiviert).
  * **Multi-Brand & Sichtbarkeit:** Im HTML5-`<video>`-Player auf `https://www.wcs-hannover.de/` ist die Medien-URL für normale Besucher **nicht sichtbar** (kein fremdes Branding/Logo im Player; technisch konsistent zu den API-Endpunkten auf `sugarpush.dance/api/*`). Sollte `wcs-hannover.de` später ins Cloudflare-DNS umziehen, kann `https://media.wcs-hannover.de` jederzeit kostenlos als zweite Custom Domain parallel auf denselben Bucket `wcs-media` geschaltet werden.
  * Enthält ausschließlich bewusst öffentliche Medien (Videos, Poster, Untertitel).
* **Bucket 2 (erst in Phase 3 bei Bedarf, strikt privat): `wcs-private`**
  * **Keine** Public URL / Custom Domain.
  * Zugriff ausschließlich serverseitig über Cloudflare Pages Functions (`env.PRIVATE_BUCKET`) hinter `requireAdmin()` / Cloudflare Access (z. B. für temporäre Flyer-Uploads oder D1-Backups).

### 3.2 Ordner- & Namenskonvention im Bucket `wcs-media`
Versionierte Dateinamen (`-v1`, `-v2`) erlauben aggressives CDN-Caching (`max-age=31536000, immutable`) ohne veraltete Dateien im Browser-Cache nach einem Video-Update:

```text
wcs-media/
├── hannover/
│   └── videos/
│       ├── wcs-hannover-teaser-v1.mp4       # Web-optimiertes H.264/AAC MP4 (~8–12 MB)
│       ├── wcs-hannover-teaser-v1.webp      # 1280×720 Poster-Bild (~40 KB)
│       └── wcs-hannover-teaser-v1.en.vtt    # Englische Untertitel für /en/
├── sugarpush/
│   └── videos/                              # Reserviert für künftige Sugar-Push-Medien
└── shared/                                  # Reserviert für markenübergreifende Medien
```

### 3.3 CORS-Konfiguration auf Bucket `wcs-media`
Notwendig, damit `<video crossorigin="anonymous">` die `.vtt`-Untertitel-Dateien von `media.sugarpush.dance` sauber auf `www.wcs-hannover.de` (und lokal auf `localhost`) laden darf:

```json
[
  {
    "AllowedOrigins": [
      "https://www.wcs-hannover.de",
      "https://sugarpush.dance",
      "https://www.sugarpush.dance",
      "http://localhost:5173",
      "http://127.0.0.1:4173"
    ],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range", "If-None-Match", "If-Modified-Since"],
    "ExposeHeaders": ["Content-Length", "Content-Range", "Accept-Ranges", "ETag"],
    "MaxAgeSeconds": 86400
  }
]
```

### 3.4 Datenschutz, SEO & Split-Indexing
* **100 % cookie-frei:** `media.sugarpush.dance` ist eure eigene Cloudflare-Medien-Subdomain – keine Drittanbieter-Cookies, kein YouTube-/Google-Tracker, kein Cookie-Banner erforderlich.
* **Split-Indexing unberührt:** `media.sugarpush.dance` liefert nur binäre Medien (keine HTML-Seiten, keine Konkurrenz in Google-Index/Sitemaps); optional `X-Robots-Tag: noindex` auf Bucket-Ebene oder schlicht nicht verlinkt außer in `<video>`.
* **Multi-Brand-Schutz:** Das Teaser-Video wird über Brand-Konfiguration (`ACTIVE_BRAND.id === 'hannover'`) ausschließlich auf `wcs-hannover.de` eingebunden; `sugarpush.dance` bleibt unberührt.

---

## 4. Praxis-Anleitung: Wie du dein Video in Cloudflare R2 hochbekommst

### Schritt 0: Web-Version des Videos erzeugen (einmalig lokal, ~10 s)
Unser Master-Video (`videos/wcs-hannover-teaser.mp4`, 30,2 MB) wird für blitzschnellen Web-Start auf ca. **8–12 MB** optimiert – mit `-movflags +faststart` (Metadaten am Dateianfang, damit der Browser sofort losspielt) und passendem WebP-Poster:

```powershell
# 1) Web-optimiertes MP4 (1080p, H.264, faststart, ~9–12 MB statt 30 MB)
& "C:/Program Files/Virtual Desktop Streamer/ffmpeg.exe" -y `
  -i "c:\Users\rolfk\dev\wcshannover\videos\wcs-hannover-teaser.mp4" `
  -c:v libopenh264 -b:v 1100k -maxrate 1500k -bufsize 3000k `
  -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart `
  "c:\Users\rolfk\dev\wcshannover\videos\wcs-hannover-teaser-v1-web.mp4"

# 2) Leichtes WebP-Poster (~40 KB statt 620 KB PNG)
& "C:/Program Files/Virtual Desktop Streamer/ffmpeg.exe" -y `
  -i "c:\Users\rolfk\dev\wcshannover\videos\wcs-hannover-teaser-thumbnail.png" `
  -vf "scale=1280:720" -c:v libwebp -quality 82 `
  "c:\Users\rolfk\dev\wcshannover\videos\wcs-hannover-teaser-v1.webp"
```

### Weg A (Empfohlen für den Start): Drag & Drop im Cloudflare-Dashboard (~3 Minuten)
Du brauchst dafür **keine** Kommandozeile und keine API-Tokens:
1. Im **Cloudflare Dashboard** anmelden (`https://dash.cloudflare.com/`) → links im Menü **R2 Object Storage** öffnen (ggf. einmalig aktivieren).
2. **Create bucket** klicken:
   * Bucket name: `wcs-media`
   * Location: **Western Europe (WEUR)** (Automatic oder gezielt WEUR)
   * Storage Class: **Standard** → **Create bucket**.
3. Im Bucket `wcs-media` auf den Tab **Settings** wechseln:
   * Unter **Public Access → Custom Domains** → **Connect Domain** → `media.wcs-hannover.de` eingeben → **Continue / Connect Domain** (Cloudflare legt den DNS-Eintrag in deiner Zone `wcs-hannover.de` inkl. SSL-Zertifikat automatisch an!).
   * Unter **CORS Policy** die JSON-Regel aus Abschnitt 3.3 einfügen und speichern.
4. Zurück in den Tab **Objects**:
   * Oben **Create folder** → `hannover` → darin `videos` anlegen (oder direkt Pfade beim Upload wählen).
   * Auf **Upload** klicken und `wcs-hannover-teaser-v1.mp4`, `wcs-hannover-teaser-v1.webp` (und optional `wcs-hannover-teaser-v1.en.vtt`) per **Drag & Drop** hineinziehen.
5. **Sofort-Test im Browser:**
   * `https://media.sugarpush.dance/hannover/videos/wcs-hannover-teaser-v1.mp4` öffnen → Video startet sofort im Browser und lässt sich flüssig vor- und zurückspulen!

### Weg B (Für wiederholte Uploads & automatische Cache-Header): Wrangler CLI
Sobald du öfter Videos hochlädst oder exakte `Cache-Control`-Header setzen möchtest, klappt der Upload in einer Zeile über Wrangler (einmalig `npx wrangler login`):

```powershell
npx wrangler r2 object put wcs-media/hannover/videos/wcs-hannover-teaser-v1.mp4 `
  --file "c:\Users\rolfk\dev\wcshannover\videos\wcs-hannover-teaser-v1-web.mp4" `
  --content-type "video/mp4" `
  --cache-control "public, max-age=31536000, immutable" `
  --remote

npx wrangler r2 object put wcs-media/hannover/videos/wcs-hannover-teaser-v1.webp `
  --file "c:\Users\rolfk\dev\wcshannover\videos\wcs-hannover-teaser-v1.webp" `
  --content-type "image/webp" `
  --cache-control "public, max-age=31536000, immutable" `
  --remote
```

*(Optional kann später ein kleines Hilfsskript `scripts/upload-r2.mjs` mit `npm run media:upload` angelegt werden.)*

### Weg C (Später optional): Upload direkt über `/admin/`
Falls künftig auch ohne Cloudflare-Dashboard Medien verwaltet werden sollen, lässt sich der Bucket über ein R2-Binding (`[[r2_buckets]]` → `binding = "MEDIA_BUCKET"`) an die Cloudflare Pages Functions anbinden und hinter Cloudflare Access (`/api/admin/media`) bedienen. Für die ersten 1–5 Videos ist das bewusst **nicht nötig** (YAGNI – Weg A/B reicht vollkommen).

---

## 5. Technische Integration in `wcs-hannover.de`

### 5.1 Konfiguration (Multi-Brand-sauber)
In `src/brands/types.ts` und `src/brands/hannover/config.ts` (nur für Hannover definiert, bei Sugar Push `undefined`):

```ts
export interface TeaserVideoConfig {
  src: string;
  poster: string;
  subtitlesEn?: string;
  durationLabel: string;
}
```

Beispiel-Konfiguration für `hannover`:
* `src`: `${MEDIA_BASE_URL}/hannover/videos/wcs-hannover-teaser-v1.mp4` (Default `MEDIA_BASE_URL = 'https://media.sugarpush.dance'`, überschreibbar per `VITE_MEDIA_BASE_URL`)
* `poster`: `${MEDIA_BASE_URL}/hannover/videos/wcs-hannover-teaser-v1.webp`
* `subtitlesEn`: `${MEDIA_BASE_URL}/hannover/videos/wcs-hannover-teaser-v1.en.vtt`
* `durationLabel`: `'2 Min'`

### 5.2 UI-Komponente (`TeaserVideoModal.tsx`) & Hero-Integration
* **Hero-Einstieg:** Kompakter Pill-Button `▶ Kurz-Tour (2 Min)` direkt neben dem Claim `learn global. share local.` (hält die Button-Leiste darunter einzeilig; siehe Mockups).
* **Optionaler Zweit-Anker:** 16:9-Vorschaukarte mit Poster & Play-Overlay direkt über `#geschichte`.
* **HTML5-Video-Tag im Modal:**
  ```tsx
  <video
    controls
    preload="none"
    playsInline
    crossOrigin="anonymous"
    poster={video.poster}
    class="w-full aspect-video rounded-2xl bg-slate-950"
  >
    <source src={video.src} type="video/mp4" />
    {video.subtitlesEn && (
      <track
        kind="subtitles"
        src={video.subtitlesEn}
        srcLang="en"
        label="English"
        default={locale === 'en'}
      />
    )}
  </video>
  ```
* **UX-Details:**
  * Schließen per `✕`, Außenklick & `Escape` – beim Schließen wird das Video automatisch pausiert (`videoRef.current?.pause()`).
  * Zwei kurze Aktions-Buttons unter dem Video: `Zu den Terminen ↓` & `+ Veranstaltung melden`.
  * **Zero-Cost bei Seitenaufruf:** Das `<video>`-Element wird überhaupt erst gemountet, wenn das Modal geöffnet wird → **0 KB Traffic beim normalen Seitenbesuch**, null Einfluss auf Core Web Vitals (LCP/CLS).
  * **Umami-Tracking:** `Teaser-Video öffnen` (`{ position: 'Hero' | 'Geschichte' }`), optional `Teaser-Video abgespielt`.

### 5.3 Visuelle Platzierungs-Mockups (Stand 19.12.2026)

#### 1. Hauptplatz im Hero (`▶ Kurz-Tour (2 Min)` direkt neben `learn global. share local.`)
Hält die darunterliegende Button-Leiste inkl. `Zufallssong` einzeilig und verschiebt die *Regionalen Highlights* keinen Pixel nach unten:

![Mockup 1: Hero-Button Kurz-Tour (2 Min) neben dem Claim](./assets/r2-mockups/mockup-1-hero-button.webp)

#### 2. Geöffnetes HTML5-Video-Modal (`<video controls preload="none">`)
100 % cookie-frei über `https://media.wcs-hannover.de`, mit Poster-Thumbnail, optionalen DE/EN-Untertiteln (`CC`) und Direkt-CTAs (*„Zu den Terminen“* & *„+ Veranstaltung melden“*):

![Mockup 2: Geöffnetes HTML5-Video-Modal](./assets/r2-mockups/mockup-2-video-modal.webp)

#### 3. Optionaler Zweit-Anker über `#geschichte` („Was ist West Coast Swing?“)
16:9-Vorschaukarte mit Thumbnail & Play-Overlay für Besucher, die nach unten scrollen (öffnet dasselbe HTML5-Modal):

![Mockup 3: Optionaler Zweit-Anker über Geschichte](./assets/r2-mockups/mockup-3-secondary-card.webp)

### 5.4 Wrangler-Vorlage (erst ab Phase 3 bei Workers-Zugriff nötig)
Für Phase 1 & 2 (reine öffentliche Auslieferung über `https://media.wcs-hannover.de`) ist **kein** `[[r2_buckets]]`-Binding im Pages-Projekt erforderlich! Erst für Phase 3 (private Flyer-Anhänge / Backups über Pages Functions) wird `wrangler.toml.example` + `functions/api/_types.ts` ergänzt:

```toml
[[r2_buckets]]
binding = "PRIVATE_BUCKET"
bucket_name = "wcs-private"
```

---

## 6. Migrations- & Ausbauplan

| Phase | Umfang | Aufwand | Voraussetzungen | Status |
| :--- | :--- | :--- | :--- | :--- |
| **Phase 0 – Setup** | R2 aktivieren, Bucket `wcs-media` (`WEUR`), Custom Domain `media.sugarpush.dance` (TLS 1.2) + CORS einrichten | ~5 Min (Dashboard) | Cloudflare-Zugang (Zone `sugarpush.dance`) | **Abgeschlossen (19.12.2026)** |
| **Phase 1 – Video-Upload (MVP)** | Web-MP4 (`11,64 MB`), WebP-Poster (`24 KB`) & EN-Untertitel (`.vtt`) nach `wcs-media/hannover/videos/` hochgeladen; HTTP 200, MIME-Types, `Accept-Ranges: bytes` & CORS live verifiziert | ~5 Min | Phase 0 | **Abgeschlossen (19.12.2026)** |
| **Phase 2 – Website-Integration** | Hero-Pill neben Claim (`#open-teaser-video-hero`) + `TeaserVideoModal.tsx` (HTML5 `<video>`) + Zweit-Anker über `#geschichte` (`#kurz-tour`) + Umami-Events + Tests + `GEMINI.md`-Sync | ~1 Std | Phase 1 + Go von Rolf | **Abgeschlossen (19.12.2026)** |
| **Phase 3a – Weitere Videos** | Veranstalter-Kurzclip (~45–60 s, Fokus Killer-Feature #1 aus `docs/killer-features.md`) für `/melden/` & Social Media auf demselben R2-Bucket ablegen | Nach Bedarf | Phase 1 | Idee |
| **Phase 3b – Flyer-Migration (optional)** | Temporäre Event-Flyer aus D1 (`submission_flyers`, Base64) in privaten Bucket `wcs-private` mit R2-Lifecycle-Rule (**Auto-Delete nach 30 Tagen**) auslagern; D1 speichert nur noch `r2_key` | ~2–3 Std | Separater privater Bucket + R2-Binding | Option (niedrige Prio, solange D1-Limit weit entfernt ist) |
| **Phase 3c – D1-Backups (optional)** | Nächtlicher/wöchentlicher D1-Snapshot im privaten Bucket `wcs-private/backups/` via `sync-events.yml` | ~1 Std | Privater Bucket | Option |

---

## 7. Entscheidungs- & Diskussionsprotokoll

### Offene Entscheidungen (bitte bei Gelegenheit klären)

| ID | Frage | Empfehlung | Status |
| :--- | :--- | :--- | :--- |
| **R2-E1** | **Bucket-Name & Region:** `wcs-media` in `WEUR` (Western Europe)? | `wcs-media` (`WEUR`) | **Entschieden (19.12.2026): `wcs-media` in `WEUR`** |
| **R2-E2** | **Custom Domain:** `https://media.sugarpush.dance` (Minimum TLS 1.2; später bei DNS-Umzug optional zusätzlich `media.wcs-hannover.de`) | `https://media.sugarpush.dance` | **Entschieden & live verbunden (19.12.2026)** |
| **R2-E3** | **Upload-Workflow für den Start:** **Weg A** = Cloudflare-Dashboard (`dash.cloudflare.com`, Drag & Drop, 0 Code), **Weg B** = Wrangler CLI (Terminal, inkl. Cache-Header) oder **Weg C** = eigener Upload in unserer Admin-Konsole (`https://sugarpush.dance/admin/`)? | Start mit **Weg A** (Cloudflare-Dashboard) | **Entschieden (19.12.2026): Weg A (Cloudflare-Dashboard Drag & Drop)** |
| **R2-E4** | **Web-Komprimierung:** Sollen wir vor deinem ersten Upload direkt lokal die schlanke ~10-MB-Web-MP4 + `.webp`-Poster + `.en.vtt`-Untertitel aus unserem bestehenden Video erzeugen? | Ja (spart ~62 % Ladezeit bei voller 1080p-Schärfe) | **Entschieden & erledigt (19.12.2026): `videos/r2-upload/` (`11,64 MB` MP4, `24 KB` WebP, `2 KB` EN-VTT)** |
| **R2-E5** | **Zweit-Anker über `#geschichte`:** Zusätzlich zum Hero-Button neben dem Claim anzeigen oder erst einmal nur den Hero-Button? | Hero-Button Pflicht, Zweit-Anker optional nach Geschmack | **Entschieden & umgesetzt (19.12.2026): Alle 3 Mockups (Hero-Pill + HTML5-Modal + Zweit-Anker `#kurz-tour` über `#geschichte`)** |

### Protokoll getroffener Festlegungen

| Datum | Thema | Festlegung / Ergebnis |
| :--- | :--- | :--- |
| **19.12.2026** | Einbindungs-Methode Video | **HTML5-Methode** (`<video controls preload="none">`) statt YouTube-Embed bevorzugt (100 % cookie-frei, keine Drittanbieter-Tracker, schneller Start). |
| **19.12.2026** | Google Fotos als Video-Host | **Verworfen**, da Google-Fotos-Links ablaufen, kein zuverlässiges Range-Streaming bieten und Drittanbieter-Abhängigkeit erzeugen. |
| **19.12.2026** | Zusätzliche Datenhaltung | **Cloudflare R2** als Ziel-Architektur für Videos & größere Medien festgelegt; eigenes lebendes Design Doc (`docs/cloudflare-r2.md`) mit Migrationsplan angelegt. Umsetzung bleibt zunächst im Backlog (`docs/backlog.md`). |
| **19.12.2026** | Platzierung auf `wcs-hannover.de` | Visuelle Mockups erstellt & direkt ins Design Doc (`docs/assets/r2-mockups/`) eingebettet: Favorit ist kompakter Pill-Button `▶ Kurz-Tour (2 Min)` direkt neben `learn global. share local.` (hält Hero-Button-Leiste einzeilig) + HTML5-Modal + optionaler Zweit-Anker über `#geschichte`. |
| **19.12.2026** | `R2-E1` & `R2-E2` entschieden + Multi-Brand-Wirkung | Bucket **`wcs-media`** (Region **`WEUR`**) und Custom Domain **`https://media.wcs-hannover.de`** freigegeben. Wirkung auf `sugarpush.dance`: Keine Einschränkung – Cloudflare R2 erlaubt kostenlos eine zweite Custom Domain (`https://media.sugarpush.dance`) auf demselben Bucket (Prefix `sugarpush/...`), sodass beide Marken 100 % First-Party und markenrein bleiben (alternativ bliebe später auch ein separater Bucket `sugarpush-media` im selben 10-GB-Free-Tier möglich). |
| **19.12.2026** | `R2-E3` Präzisierung Upload-Wege | Klargestellt: **Weg A** meint das **Cloudflare-Web-Dashboard** (`https://dash.cloudflare.com/`, sofort ohne eigenen Code nutzbar), **Weg B** die **Wrangler CLI** (lokal mit exakten `Cache-Control`-Headern) und **Weg C** einen künftigen eigenen Upload-Bereich in unserer Admin-Konsole (`https://sugarpush.dance/admin/`). |
| **19.12.2026** | `R2-E3` entschieden | Start mit **Weg A (Cloudflare-Dashboard Drag & Drop)** festgelegt. Weg B (Wrangler CLI) und Weg C (`/admin/`-Upload) bleiben als spätere Ausbaustufen offen. |
| **19.12.2026** | Phase 0 gestartet | Cloudflare R2 Object Storage im Account aktiviert (10 GB / 1 Mio. Class A / 10 Mio. Class B Free Tier aktiv). Nächster Schritt: Bucket `wcs-media` (`WEUR`), Custom Domain `media.wcs-hannover.de` & CORS anlegen. |
| **19.12.2026** | `R2-E4` entschieden & Web-Assets erzeugt | Aus der neuesten Master-Version (`19.12.2026, 18:57 Uhr`, 30,37 MB) das komplette Web-Upload-Paket unter `videos/r2-upload/` erstellt: `wcs-hannover-teaser-v1.mp4` (`11,64 MB`, 1080p, `+faststart`), `wcs-hannover-teaser-v1.webp` (`24,0 KB`), `wcs-hannover-teaser-v1.en.vtt` (`2,0 KB`). |
| **19.12.2026** | `R2-E2` Blocker entdeckt (`wcs-hannover.de` DNS bei IONOS) | Cloudflare lehnt `media.wcs-hannover.de` ab, weil die Zone `wcs-hannover.de` noch im IONOS-DNS (GitHub Pages) liegt und nicht im Cloudflare-DNS. Empfohlene Lösung: **`media.sugarpush.dance`** (Zone bereits aktiv in Cloudflare DNS, keine Redirect-Kollision, 100 % konsistent zum Cloudflare-Backend auf `sugarpush.dance` & Multi-Brand-sauber). Alternative wäre `media.wcshannover.de` (Alias-Zone in Cloudflare, ggf. Redirect-Rule prüfen) oder späterer DNS-Umzug von `wcs-hannover.de`. |
| **19.12.2026** | `R2-E2` live umgesetzt (`media.sugarpush.dance`) | Custom Domain **`https://media.sugarpush.dance`** (Minimum TLS 1.2) erfolgreich mit Bucket `wcs-media` verbunden. Klargestellt: Für normale Besucher im HTML5-Player auf `wcs-hannover.de` ist die Medien-Domain nicht sichtbar (nur in DevTools/Quelltext, analog zu `sugarpush.dance/api/*`). Nächster Schritt: CORS speichern & Ordner `hannover/videos/` mit den 3 Dateien aus `videos/r2-upload/` befüllen. |
| **19.12.2026** | Phase 0 & Phase 1 live verifiziert | Alle 3 Assets unter `https://media.sugarpush.dance/hannover/videos/` per `HEAD`-Request geprüft: `HTTP 200`, korrekte MIME-Types (`video/mp4`, `image/webp`, `text/vtt`), `Accept-Ranges: bytes` aktiv und `Access-Control-Allow-Origin: https://www.wcs-hannover.de` bestätigt. Phase 0 & 1 abgeschlossen; Phase 2 (Frontend-Einbindung auf `wcs-hannover.de`) wartet im Backlog auf Freigabe (offen: `R2-E5`). |
| **19.12.2026** | `R2-E5` entschieden & Phase 2 umgesetzt | Freigabe für alle 3 Mockups (`Hero-Pill` neben Claim, `TeaserVideoModal` mit HTML5-`<video>` + EN-Untertiteln, `TeaserVideoBanner` `#kurz-tour` über `#geschichte`). Exklusiv für `ACTIVE_BRAND.id === 'hannover'` (`src/brands/hannover/config.ts`, `src/components/TeaserVideoModal.tsx`, `HeroSection.tsx`, `App.tsx`) umgesetzt; `sugarpush.dance` bleibt vollständig unberührt. |
| **21.12.2026** | Verbindlicher Thumbnail-/Vorschaubild-Check bei Videogenerierung | Bei **jeder künftigen Videogenerierung** (z. B. Killer-Feature-Videos, Teaser, Social-Media-Clips) vor Abschluss immer explizit prüfen, dass ein gutes, aussagekräftiges Vorschaubild/Poster (`1280×720` WebP für R2-`<video poster=...>` bzw. passendes Cover) vorhanden und visuell sauber ist (kein schwarzer, leerer oder zufälliger Frame). |
| **21.12.2026** | Video #3 (`WhatsApp-Text & Favoriten`) live auf R2 & in `wcs-hannover.de` integriert | Alle 3 Assets unter `https://media.sugarpush.dance/hannover/videos/wcs-hannover-whatsapp-und-favoriten.{mp4,webp,en.vtt}` (ohne `-v1`-Suffix, HTTP 200 verifiziert: `4,50 MB` MP4, `26,4 KB` WebP, `1,3 KB` EN-VTT) exklusiv für **`ACTIVE_BRAND.id === 'hannover'`** (`src/brands/hannover/config.ts`, `TeaserVideoModal.tsx`, `WeekendDigestModal.tsx`, `App.tsx`) an 2 Stellen eingebaut: (1) dezenter Pill-Link **`▶ Kurz-Erklärung (1:26)`** im `Nachricht für WhatsApp`-Modal, (2) ausgewogenes **2er-Grid** in `#kurz-tour` über `#geschichte` (Play-Button unten links). `sugarpush.dance` bleibt unberührt. |
| **21.12.2026** | Plattform-Teaser auf **`v2`** umgestellt (`-56 %` Größe + Gemini TTS) | `wcs-hannover-teaser-v2.{mp4,webp,en.vtt}` (HTTP 200 verifiziert: `5,11 MB` statt `11,64 MB` in `v1`, `1280×720` `libx264 High/slow`, Gemini TTS `Charon` + sanftes Musikbett) in `src/brands/hannover/config.ts` live geschaltet. `v1` bleibt als Backup erhalten. |
| **29.12.2026** | Sugar-Push-Teaser (`v8`, **Option B**, fertig im Drive) | EN- (`1AdXi0uTUMABqrWZWTD7aPR2xo4Rz7x8Y`, `1:37 / 8,79 MB / -16,2 LUFS`) & DE-Web-MP4 (`1I6pAcfjn04ctHCz5N9fFNAU4GkPfcFks`, `1:41 / 9,12 MB / -16,3 LUFS`) **ohne `08_community_endscreen`** (endet auf `07_outro` inkl. `No cookies`/`Ohne Cookies`-Fußzeile), `.webp`-Poster & alle 4 `.vtt`-Spuren liegen bereit im Drive-Ordner `videos` (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`); Upload nach `wcs-media/sugarpush/videos/` (`https://media.sugarpush.dance/sugarpush/videos/`, 100 % cookie-frei) & Hero-Einbindung folgen nach Abnahme. |
| **30.12.2026** | Beide Sugar-Push-Videos live auf R2 & auf `sugarpush.dance` eingebunden | Alle 24 Dateien (`sugarpush-youtube-trailer-v10-{en,de}.{mp4,poster.webp,*.vtt}` & `sugarpush-wsdc-progression-v1-{en,de}.{mp4,poster.webp,*.vtt}`) per `HEAD`-Request auf `https://media.sugarpush.dance/sugarpush/videos/` mit `HTTP 200` verifiziert. **`v10`** in `src/brands/sugarpush/config.ts` (Hero-Pill `#open-teaser-video-hero`, `#kurz-tour`-Banner & `TeaserVideoModal` mit EN/DE-Tonspur-Umschalter + 4 `.vtt`-Spuren); **`Data Story #1`** in `src/pages/WsdcProgressionPage.tsx` (Hero-Pill `#open-data-story-video` + lazy `TeaserVideoModal`, EN/DE-Tonspur + 4 `.vtt`-Spuren). `wcs-hannover.de` unverändert. |
| **30.12.2026** | Geplanter R2-Anwendungsfall: **`wsdc-analytics/snapshot.json.gz`** (0 neue GitHub Secrets) | Für die anonymisierte WSDC-Zeitreihen-Datenbasis (Konzept & Entscheidungen `WCA-E1`–`WCA-E7` in [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md)) ist ein **R2-Snapshot (~3–5 MB, ohne Namen)** statt D1 geplant (`0` D1-Reads/Writes, `~30` Class-A/B-Ops/Monat). **Zero-New-Secrets-Setup** via Cloudflare REST API (`CLOUDFLARE_API_TOKEN` + `Workers R2 Storage: Edit`, keine S3-Keys nötig). Klartext in `wcs-media` ist ausgeschlossen (öffentliches Git-Repo + pseudonymisierte `wsdc_id`). Dokumentierte Optionen (finaler Check morgen): **Option A (Favorit):** privater Bucket **`wcs-private`** per Auto-Create (0 manuelle Bucket-Klicks, ohne Public URL) · **Option B (Alternative):** bestehender Bucket **`wcs-media`** mit **AES-256-GCM**-Verschlüsselung (Key per HKDF aus bestehendem Secret). |
| **31.12.2026** | **Phase 0 & Phase 1 live: Option A (`wcs-private` Auto-Create, 0 neue Secrets)** | `Account → Workers R2 Storage: Edit` auf bestehendem `CLOUDFLARE_API_TOKEN` aktiviert; `src/lib/wsdcAnalytics.ts`, `scripts/sync-wsdc-analytics.mjs` & `.github/workflows/sync-wsdc-analytics.yml` umgesetzt. Bucket **`wcs-private`** (`WEUR`, ohne Public URL) wird per Cloudflare REST API automatisch angelegt (`0` neue GitHub Secrets, `0` extra npm-Pakete, `0` D1-Reads/Writes). |

---

## Flyer-Anzeige: Implementierungsideen (Entwurf, 19.12.2026)

**Ziel:** Melder:innen entscheiden per Haken, ob ihr Flyer nur zum Auslesen der Daten dient (wird danach verworfen) oder dauerhaft in der Event-Darstellung erscheint.

### 1. Meldeformular & Einwilligung
* Checkbox `Flyer auch auf der Event-Seite anzeigen` (Default aus) + Pflicht-Hinweis zu Urheber-/Nutzungsrecht; optional Alt-Text-Feld (Barrierefreiheit, Fallback = Titel + Datum).
* Zustand wird mit der Submission gespeichert (`flyer_public = 1`). Der Magic-Edit-Link (`/melden/#edit=<token>`) darf Flyer später ersetzen/entfernen (Stufe **C**, Admin-Prüfung) bzw. `flyer_public` zurücknehmen (Stufe B).

### 2. Speicherung
* Bestehend: temporärer Flyer (`submission_flyers`, Base64 in D1 bzw. Ziel Phase 3b `wcs-private/flyers/<submission-id>.webp`, 30-Tage-Auto-Delete).
* Neu bei Haken: Client skaliert vor Upload (Canvas → WebP, max. 1600 px lange Kante, ~80 % Qualität, Ziel ≤ 300 KB) + Thumb 400 px. Ablage in `wcs-media` unter `hannover/events/<event-id>/flyer-v1.webp` und `flyer-v1-thumb.webp` (Versionssuffix, damit Cache-Busting bei Ersatz; `Cache-Control: public, max-age=31536000, immutable`).
* Freigabe im Admin: erst jetzt Kopie von `private` → `public` (kein öffentlicher Zugriff vor Moderation). Bei Ablehnung/Löschen des Events oder Absage der Veröffentlichung: R2-Objekte mitlöschen (Cleanup-Job).
* D1 (Migration `006_event_flyers.sql`): `events.flyer_url`, `events.flyer_thumb_url`, `events.flyer_alt`, `events.flyer_w/h` (vermeidet Layout-Sprung). Nicht in `events.json` ablegen, außer der öffentlichen URL.
* Upload-Weg: Variante **A** über Pages Function (`env.MEDIA_BUCKET.put`, Binding nötig, Größenlimit ~5 MB, MIME-Sniffing JPEG/PNG/WebP/PDF-Seite1 abgelehnt) – empfohlen; Variante **B** Presigned-URL direkt zu R2 (weniger Last, mehr Komplexität). PDFs bewusst nicht öffentlich ausspielen.

### 3. Anzeige (Varianten)
| Variante | Beschreibung | Bewertung |
| :--- | :--- | :--- |
| **A – Thumbnail + Lightbox (Empfehlung)** | Card: kleines Thumb (~64–80 px, `loading="lazy"`) hinter `Mehr anzeigen`; Detailseite: Thumb ~240 px neben „Auf einen Blick“, Klick öffnet Lightbox (natives `<dialog>`, `Esc`, Fokus-Falle, Pinch-Zoom, Download-Link). | Ruhiges Layout, kaum Zusatzlast, Barrierefrei machbar |
| B – Hero-Banner auf Detailseite | Flyer groß oben, Daten darunter. | Schön bei Hochformat-Flyern, aber verdrängt Fakten |
| C – Nur Detailseite | Card bleibt unverändert. | Minimalster Eingriff, weniger Entdeckbarkeit |
| D – Galerie-Modus | Mehrere Bilder (Flyer + Line-up). | Später, falls Bedarf |

### 4. Performance, SEO & Datenschutz
* Thumbs mit festen `width/height`, Lazy-Loading, `srcset` (400/800/1600); kein Laden auf Cards ohne geöffnetes `Mehr anzeigen`.
* SEO: `og:image`/JSON-LD `image` = Flyer, sonst Brand-OG-Fallback; Split-Indexing und Brand-Reinheit prüfen (Hannover-Flyer nicht in `sugarpush`-Smoke-Leaks; Medien-Domain `media.sugarpush.dance` ist für beide Brands erreichbar, Prefix je Brand).
* Datenschutz: Flyer können Personenfotos enthalten → Hinweis im Formular, Takedown-Weg (`Flyer entfernen`-Link/Admin), keine EXIF-Daten (Canvas-Re-Encode entfernt sie).
* Moderation: Admin-Tab zeigt Flyer-Vorschau neben Diff; optional Gemini-Check auf unpassende Inhalte.

### 5. Umsetzungsschritte (Vorschlag)
1. R2-Binding `MEDIA_BUCKET` + Migration `006`.
2. Client-Resize + Checkbox in `/melden/`, `submissions.ts` speichert Flag.
3. Freigabe-Pfad `private → public` + Cleanup.
4. `EventCard`/Detailseite: Thumb + Lightbox, OG-Image.
5. Edit-Link-Stufen, Admin-Vorschau, Tests (Vitest Resize/Flag, Playwright Lightbox), Doku-Sync (`GEMINI.md`, `sheet_rules.md`).

### Offene Entscheidungen
| ID | Frage | Empfehlung |
| :--- | :--- | :--- |
| **R2-E6** | Anzeige-Variante A/B/C? | A |
| **R2-E7** | Upload via Pages Function oder Presigned-URL? | Pages Function |
| **R2-E8** | Flyer-Änderung per Edit-Link live (B) oder Admin-Prüfung (C)? | C |
| **R2-E9** | Dürfen Flyer auch auf `sugarpush.dance` erscheinen? | Ja, gleiche Datenquelle |
