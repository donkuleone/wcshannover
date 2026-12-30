# WCS Hannover & Sugar Push – Betriebskonzept: Variablen, Secrets & Dienste

Stand: 19\. Dezember 2026 *(zuletzt ergänzt: 30.12.2026)* · Gilt für **wcs-hannover.de** (`VITE_BRAND=hannover`) und **sugarpush.dance** (`VITE_BRAND=sugarpush`).

Dieses Dokument ist die zentrale Betriebs-Referenz für alle benötigten Umgebungsvariablen, Secrets, API-Keys, Bindings und externen Dienste.

**Wichtige Sicherheitsregel:** In diesem Dokument, im Git-Repository und im Chat dürfen **niemals echte Secret- oder API-Key-Werte** stehen. Hier werden ausschließlich Variablennamen, Speicherorte, Zweck und Einrichtungs-Pfade gepflegt.

---

## 1\. System-Überblick

- **Hosting & Edge-API:** Cloudflare Pages (`dist/` für Hannover, `dist-sugarpush/` für Sugar Push) \+ Cloudflare Pages Functions (`functions/api/*`)  
- **Datenbank:** Cloudflare D1 (`DB`\-Binding) für Events, Einreichungen (`submissions`) und WhatsApp-Anfragen (`whatsapp_requests`)  
- **Automatisierung & CI/CD:** GitHub Actions (`deploy.yml`, `sync-events.yml`, `weekly-stats-report.yml`)  
- **Legacy-/Redaktions-Backend:** Google Sheet `WCS Region Hannover Events` \+ Google Apps Script (`Code.gs`) für Kontaktformular, Sync-Logging und Archivierung  
- **E-Mail-Benachrichtigungen:** Resend (api.resend.com, Free Tier) – Versand-Domain sugarpush.dance verifiziert (Verified, End-to-End-Test erfolgreich am 19.12.2026; DNS-Records in Cloudflare auf DNS only)  
- **KI-URL-Extraktion im Admin:** Google AI Studio / Gemini Flash REST API  
- **Analytics (cookie-frei):** Umami Cloud (eigene Website-ID pro Brand)  
- **Admin-Schutz:** Cloudflare Access auf `/admin/` und `/api/admin/*` (optional ergänzbar durch `ADMIN_API_TOKEN`)

---

## 2\. Cloudflare Pages – Variables and Secrets & Bindings

**Pfad im Cloudflare Dashboard:** `Compute (Workers)` → `Workers & Pages` → Pages-Projekt sugarpush auswählen (nur dort erforderlich – beide Brands melden an https\://sugarpush.dance/api/submit) → Tab `Settings` → `Variables and Secrets`.

**Hinweis:** Änderungen an Variablen und Secrets greifen in Cloudflare Pages erst mit dem **nächsten Deployment** (z. B. nach einem Push auf `main` oder über `Deployments → Retry deployment`).

| Name | Typ | Pflicht? | Zweck / Code-Stelle | Status |
| :---- | :---- | :---- | :---- | :---- |
| `DB` | D1 Binding | Ja | Cloudflare-D1-Datenbank (sugarpush-events) für /api/events, /api/submit und /api/admin/\* | Aktiv |
| `RESEND_API_KEY` | Secret | Ja (für E-Mail) | API-Key von Resend für Admin-Benachrichtigungen (functions/api/submit.ts) und Freigabe-/Ablehnungsmails an Melder (functions/api/admin/submissions.ts) | Konfiguriert |
| `NOTIFY_EMAIL_TO` | Text / Secret | Ja (für E-Mail) | Empfänger-E-Mail-Adresse für neue D1-Eingänge (`functions/api/submit.ts`) | Konfiguriert |
| `NOTIFY_EMAIL_REPLY_TO` | Text / Secret | Empfohlen | Antwortadresse (Reply-To) für Freigabe-/Ablehnungsmails an Melder (functions/api/admin/submissions.ts); kein hartcodierter Default im Code | Konfiguriert |
| `NOTIFY_EMAIL_FROM` | Text | Optional | Absenderadresse-Fallback für Resend (src/lib/d1Notify.ts). Sowohl interne Admin-Eingangsmails als auch Rückmeldungen an Melder nutzen dynamisch WCS Hannover bzw. Sugar Push \<noreply@sugarpush.dance\> je nach sourceBrand. | Konfiguriert (Default) |
| `GEMINI_API_KEY` | Secret | Ja (für KI-Extraktion) | Google-AI-Studio-Key für POST /api/admin/extract-url (functions/api/admin/extract-url.ts, inkl. og:image-Vision-Fallback) und POST /api/admin/extract-flyer (functions/api/admin/extract-flyer.ts) | Konfiguriert |
| `GEMINI_MODEL` | Text | Optional | Modell-ID für Gemini REST API; Default: `gemini-3.8-flash` (Alternativen: `gemini-3.5-flash-lite`, `gemini-2.5-flash`) | Konfiguriert (Default) |
| `ADMIN_API_TOKEN` | Secret | Optional | Bearer-Token für programmatischen Zugriff auf `/api/admin/*` außerhalb von Cloudflare Access (`functions/api/_types.ts`) | Nicht angelegt (optional) |

---

## 3\. GitHub Repository – Actions Secrets & Variables

**Pfad auf GitHub:** Repository `donkuleone/wcshannover` → `Settings` → `Secrets and variables` → `Actions`.

### 3.1 Secrets

| Name | Pflicht? | Zweck / Workflow |
| :---- | :---- | :---- |
| `CLOUDFLARE_API_TOKEN` | Ja | Deployment der Pages-Projekte & D1-Sync (`deploy.yml`, `sync-events.yml`) |
| `CLOUDFLARE_ACCOUNT_ID` | Ja | Cloudflare-Account-ID (`deploy.yml`, `sync-events.yml`) |
| `CLOUDFLARE_D1_DATABASE_ID` | Ja | Ziel-Datenbank-ID für D1-Synchronisation (`sync-events.yml`) |
| `SYNC_REPORT_SECRET` | Ja | Shared Secret für `sync_report` an Google Apps Script; **muss identisch** zur Script Property in `Code.gs` sein (`sync-events.yml`, `weekly-stats-report.yml`) |
| `YOUTUBE_API_KEY` | Aktiv (optional) | YouTube Data API v3 (`X-Goog-Api-Key`-Header) für serverseitige Anreicherung & Qualitäts-Audit der Pro-Video-Highlights (`scripts/fetch-pro-youtube-highlights.mjs`, `sync-pro-videos.yml`; Design Doc: [`docs/pro-youtube-highlights-konzept.md`](./pro-youtube-highlights-konzept.md)). **Nicht** in Cloudflare Pages eintragen — Frontend bleibt API-Key-frei. |
| `CLOUDFLARE_R2_ANALYTICS_ACCESS_KEY_ID` | Geplant (WSDC Analytics) | Bucket-scoped R2 API Token (`Object Read & Write`, **nur** Bucket `wcs-private`, `WEUR`, ohne Public URL) für den anonymisierten WSDC-Zeitreihen-Snapshot (`sync-wsdc-analytics.yml`; Konzept: [`docs/wsdc-community-analytics-konzept.md`](./wsdc-community-analytics-konzept.md)). **Nicht** in Cloudflare Pages eintragen. |
| `CLOUDFLARE_R2_ANALYTICS_SECRET_ACCESS_KEY` | Geplant (WSDC Analytics) | Zugehöriger Secret Key für `wcs-private` (`sync-wsdc-analytics.yml`, zusammen mit vorhandenem `CLOUDFLARE_ACCOUNT_ID`). **Nicht** in Cloudflare Pages eintragen. |
| `GITHUB_TOKEN` | Automatisch | Von GitHub Actions automatisch bereitgestellt (`sync-events.yml`) |

### 3.2 Variables (nicht geheim)

| Name | Zweck / Workflow |
| :---- | :---- |
| `EVENTS_SOURCE_URL` | Web-App-/Feed-URL der Event-Quelle (`sync-events.yml`, `weekly-stats-report.yml`) |
| `ENABLE_SUGARPUSH_INDEXNOW` | Steuert auf `main`, ob IndexNow-Pings für `sugarpush.dance` ausgelöst werden (`true` / `false`, `deploy.yml`) |

---

## 4\. Google Apps Script (`Code.gs`) – Script Properties

**Pfad in Apps Script:** Google Sheet öffnen → `Erweiterungen` → `Apps Script` → `Projekteinstellungen` (Zahnrad) → `Skripteigenschaften`.

**Deployment-Regel:** Code-Änderungen an `Code.gs` immer über `Bereitstellen → Bereitstellungen verwalten → Bearbeiten → Neue Version` ausrollen, damit die feste Web-App-URL unverändert bleibt.

| Property-Name | Pflicht? | Zweck |
| :---- | :---- | :---- |
| `SYNC_REPORT_SECRET` | Ja | Shared Secret zur Absicherung von `sync_report`\-POSTs (identisch zu GitHub Secret) |
| `NOTIFICATION_EMAIL` | Optional | Empfängeradresse für Sheet-seitige MailApp-Hinweise (Fallback: Effective User des Skripts) |
| `GEMINI_API_KEY` | Optional | Nur falls KI-Hilfsfunktionen direkt in `Code.gs` ausgeführt werden |
| `GITHUB_SYNC_TOKEN` | Optional | GitHub-Token, falls das Sheet direkt einen Sync-Workflow anstoßen soll |

---

## 5\. Externe Dienste & Key-Verwaltung

| Dienst | Zweck | Verwaltung / Link |
| :---- | :---- | :---- |
| **Google AI Studio** | Erstellen & Verwalten von `GEMINI_API_KEY` | [API-Keys in Google AI Studio](https://aistudio.google.com/apikey) |
| **Google Cloud Console (YouTube Data API v3)** | Optionales `YOUTUBE_API_KEY` für Pro-Video-Highlights (Free Tier: 10.000 Quota-Units/Tag, 0 €). **Zwingend** unter *API restrictions* ausschließlich auf *YouTube Data API v3* beschränken (*Application restrictions*: `None`); in Antigravity als `raw_secret` (Header `X-Goog-Api-Key`, analog `GEMINI_TTS_RAW_KEY`). | [Credentials in Google Cloud Console](https://console.cloud.google.com/apis/credentials) |
| **Resend** | Transaktionaler E-Mail-Versand (Free Tier: 3.000/Mo) · Domain sugarpush.dance aktiv & Verified (Absender: Sugar Push \<noreply@sugarpush.dance\>, DNS via Cloudflare) | [Resend Dashboard](https://resend.com/api-keys) |
| **Cloudflare Dashboard** | Pages, D1, Access, DNS, Redirect-Rules | [Cloudflare Dashboard](https://dash.cloudflare.com/) |
| **Umami Cloud** | Cookie-freies Analytics (öffentliche Website-IDs pro Brand) | [Umami Cloud](https://cloud.umami.is/) |

Hinweis zu Umami: Die Website-IDs sind bewusst öffentlich (Client-Side-Tracking) und direkt im Code bzw. in der Projektdokumentation hinterlegt (`wcs-hannover.de` und `sugarpush.dance` nutzen getrennte Website-IDs).

---

## 6\. Standard-Betriebsablauf: Event-Meldungen & Link-Tipps

1. **Einreichung durch Nutzer:in:** Über den zentralen Button `Veranstaltung melden` öffnet sich eine 2×2-Weiche (`Social / Party` Schnellmeldung, `Regelmäßiger Kurs`, `Workshop / Festival`, `Ausführlich / Sonstiges`) plus Einzeiler `Nur einen Link teilen` (`mode = link`). Beide Brands sind vollständig zweisprachig (DE/EN).  
2. **Speicherung & Benachrichtigung:** `POST /api/submit` speichert die Meldung mit `status = 'pending'` in Cloudflare D1 (`submissions`) und sendet bei gesetzten `RESEND_API_KEY` \+ `NOTIFY_EMAIL_TO` eine E-Mail mit direktem Link ins Admin (`?tab=submissions`).  
3. **Prüfung im Admin (`/admin/`):**  
   - Meldungen zeigen ein Meldeart-Badge (`Link-Tipp`, `Schnellmeldung`, `Kurs`, `Workshop / Festival`).  
   - Bei `Link-Tipp` verhindert ein Schutz das versehentliche Freigeben eines leeren Events.  
   - Klick auf **`Daten aus URL auslesen`** ruft POST /api/admin/extract-url auf (Schema.org/OpenGraph \+ optional Gemini Flash inkl. og:image-Vision-Fallback) und befüllt das Prüf-Formular vor. Über Flyer auslesen (POST /api/admin/extract-flyer) lassen sich zusätzlich Flyer/Screenshots direkt per Gemini Flash Vision auslesen.  
   - Alternativ (z. B. bei Facebook-/Instagram-Login-Walls) öffnet **`In Antigravity extrahieren ↗`** einen vorausgefüllten Prompt.  
4. **Freigabe:** Nach kurzer Kontrolle schreibt `Freigeben & veröffentlichen` das Event mit status \= 'aktiv' (mit URL in quelle/website/anmeldung) bzw. status \= 'manuell' (ohne URL, z. B. Save-the-Date, als Schutz vor noinfo) in die D1-Tabelle events. Falls eine optionale Rückmelde-E-Mail angegeben wurde, sendet Resend bei Freigabe automatisch den Event-Link bzw. bei Ablehnung eine Rückmeldung inkl. optionaler Prüfnotiz (dynamischer Absendername je sourceBrand, Reply-To via NOTIFY\_EMAIL\_REPLY\_TO).

---

## 7\. Wartung, Rotation & Fehler-Checkliste

- **Keine E-Mails bei neuen Meldungen:** Prüfen, ob `RESEND_API_KEY` und `NOTIFY_EMAIL_TO` im richtigen Pages-Projekt (Production) gesetzt sind und danach ein neues Deployment gelaufen ist.  
- **URL-Extraktion liefert nur Schema/Meta:** Prüfen, ob `GEMINI_API_KEY` gesetzt ist, ein gültiges Modell aktiv ist (`GEMINI_MODEL`, Default `gemini-3.8-flash`) und das Kontingent in Google AI Studio verfügbar ist. Bei HTTP 403/Login-Wall auf den Antigravity-Button ausweichen.  
- **Key-Rotation:** Neuen Key beim Anbieter erzeugen → im jeweiligen Secret-Store ersetzen → bei Cloudflare Pages ein neues Deployment auslösen → kurz testen → alten Key beim Anbieter widerrufen.  
- **Sync-Fehler zwischen GitHub und Apps Script:** Prüfen, ob `SYNC_REPORT_SECRET` in GitHub Actions und in den Apps-Script-Eigenschaften exakt übereinstimmt.