# Video-Skripte & Konzept-Besprechungen – WCS Hannover & Sugar Push

Lebendes Dokument für **alle Video-Skripte, Besprechungen, Motivationen, Sprechertexte, Untertitel und Vorschaubild-Konzepte** der beiden Brands (`https://www.wcs-hannover.de/` und künftig `https://sugarpush.dance/`).

> **Zweck:** Alles im Kontext behalten, damit bestehende Features später ohne Aufwand erneut verfilmt oder auf `sugarpush.dance` (EN/DE) adaptiert werden können.

---

## Verbindliche Produktionsregeln

* **Erst Skript abstimmen, dann generieren:** Videos werden erst erzeugt, wenn das Skript explizit freigegeben wurde.
* **Vorschaubild- & Intro-Standard mit Wiedererkennungswert (verbindlich, 22.12.2026):** Jedes Brand-Video besitzt ein hochwertiges **Preview-Bild / Thumbnail** (`1280×720` WebP/PNG) in einem **wiedererkennbaren, festen Marken-Layout** (Logo quadratisch mit runden Ecken, feste Markenfarben & Typografie, optional dezentes thematisches Element). **Dieses feststehende Preview-Bild dient immer zugleich als kurzes Intro (Frame 0, ca. 3–4 s)** — mit kurzer Begrüßung und Einordnung, worum es geht — bevor der eigentliche Hauptteil startet. Kein schwarzer, unscharfer oder zufälliger erster Frame (siehe auch [docs/cloudflare-r2.md](./cloudflare-r2.md)).
* **Zweisprachige Tonspur & Untertitel (Standard, 22.12.2026):** Grundsätzlich **deutsche und englische Tonspur** (jeweils eigene Version bzw. Audio-Track) **sowie deutsche und englische Untertitel** (`.de.vtt` + `.en.vtt`) für alle neu produzierten Videos beider Brands planen.
* **Einheitliche Musik-Untermalung / Sound-Signatur (verbindlich, 22.12.2026):** Nach Möglichkeit **ein festes, lizenzfreies Musikbett** über alle Videos hinweg wiederverwenden (hoher Wiedererkennungswert, kein jedes Mal neues Komponieren; z. B. das warme Ambient-Piano/Pad-Bett aus Video #3 – im Intro & Outro präsenter, unter der Stimme dezent abgesenkt).
* **Sprecherstimme (TTS-Invariant, 21.12. / 22.12.2026):** Immer das **beste/natürlichste verfügbare Gemini-TTS-Modell** nutzen (wie in Video #3 *WhatsApp-Text teilen*: `gemini-2.5-pro-preview-tts` bzw. `gemini-2.5-flash-preview-tts`, Stimme `Charon`) über den vorhandenen `GEMINI_API_KEY` (Stil-Prompt z. B. *„locker, freundlich, natürliches Tempo, leichtes Schmunzeln bei pointierten Stellen“*). Kurze Sätze, ausgeschriebene Zahlen und bewusste Sprechpausen (`–`) verwenden. Fallback ohne API-Key: `edge-tts` (nur für schnelle Tests).
* **Brand-Trennung (Stand 21.12.2026):** Aktuelle Feature-Videos laufen **rein für `wcs-hannover.de`** (DE gesprochen + englische Untertitel `.en.vtt`). **`sugarpush.dance` bleibt vorerst komplett draußen** (kein Ton, kein Logo, keine URL, keine Untertitel-Erwähnung), bis `sugarpush.dance` SEO-/indexmäßig weit genug für aktive Bewerbung ist.
* **Web-/iOS-Encoding-Standard (verbindlich, 23.12.2026):** Alle künftigen Teaser-Videos immer kompatibel für Web & Apple/iOS kodieren: **H.264 (`avc1`)**, Profil **High/Main @ Level 3.1** (für 720p), **`yuv420p` (8-Bit)**, **Keyframes alle 2 Sekunden** (bei 30 fps: `-g 60 -keyint_min 60 -sc_threshold 0`), **`-movflags +faststart`** sowie **AAC Stereo 48 kHz (128 kbit/s)**. Beispiel: `-c:v libx264 -profile:v high -level 3.1 -pix_fmt yuv420p -g 60 -keyint_min 60 -sc_threshold 0 -movflags +faststart -c:a aac -b:a 128k -ar 48000`.
* **Doku-Sync:** Jede Skript-Überarbeitung, neue Idee oder Wiederverfilmung direkt in dieser Datei fortschreiben.

---

## YouTube-Kanal-Strategie (`sugarpush.dance`, 21.12.2026)

* **Entscheidung:** Ja, ein schlanker **Teaser- & Erklär-Kanal auf YouTube** lohnt sich insbesondere für `sugarpush.dance` (internationale Zielgruppe, zusätzliche Entdeckbarkeit über YouTube-Suche, Marken-Vertrauen & spätere `sameAs`-Verknüpfung im `JSON-LD`). Kein großer Redaktionsdruck — Ziel sind langfristig **3–5 saubere, kurze EN-Videos** (Plattform-Teaser, Karte/Planer, WSDC/Pro-Übersicht, BPM-Counter, ggf. Community Heroes).
* **SEO-Einordnung:** Kanal-/Beschreibungslinks sind `nofollow`, wirken also v. a. über Referral-Traffic, Marken-Signale und YouTube-Sichtbarkeit (nicht als klassischer Backlink-Juice).
* **Hosting-Rolle:** Videos auf der Website bleiben primär auf Cloudflare R2 (schnell, werbefrei, datenschutzfreundlich); YouTube dient als zusätzlicher Kanal/Handle für Teaser & Shorts.
* **Timing & Status:** Kanal angelegt unter **`https://www.youtube.com/@sugarpushdance`** (Name: **`Sugar Push – West Coast Swing`**, Branding/Texte/Keywords/Upload-Vorlage eingerichtet, 21.12.2026). Aktive Befüllung erst, sobald `sugarpush.dance` EN-Videos produziert werden (Brand-Trennung bleibt gewahrt).
* **Fertige Assets & Texte (im Repo unter [`docs/assets/youtube-sugarpush/`](./assets/youtube-sugarpush/)):**
  * Logo (`800×800` PNG, rund-crop-sicher): [`sugarpush-youtube-logo-800x800.png`](./assets/youtube-sugarpush/sugarpush-youtube-logo-800x800.png)
  * Banner (`2560×1440` PNG, Safe Area `1546×423`): [`sugarpush-youtube-banner-2560x1440.png`](./assets/youtube-sugarpush/sugarpush-youtube-banner-2560x1440.png)
  * Video-Wasserzeichen (`150×150` PNG, transparent): [`sugarpush-youtube-watermark-150x150.png`](./assets/youtube-sugarpush/sugarpush-youtube-watermark-150x150.png)
  * EN-Kanaltexte, Handle-Vorschläge, Keywords & Upload-Template: [`docs/assets/youtube-sugarpush/README.md`](./assets/youtube-sugarpush/README.md)
  * Reproduzierbares Generator-Skript: [`scripts/generate-sugarpush-youtube-assets.mjs`](../scripts/generate-sugarpush-youtube-assets.mjs)
* **Wichtig:** Videos selbst werden **nicht** ins Git-Repository eingecheckt (`videos/` ist in `.gitignore`).

---

## Übersicht aller Videos

| # | Thema / Feature | Brand | Sprache / UT | Status | Assets |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | Plattform-Teaser („Kurz-Tour“) | `wcs-hannover.de` | DE (Gemini TTS + Musik) + EN-UT | **v2 live (R2, `-56 %` Größe, 21.12.2026)** | `videos/r2-upload/wcs-hannover-teaser-v2.{mp4,webp,en.vtt}` (`5,11 MB` statt `11,64 MB`) |
| 2 | Flyer-Upload & Mehrsprachigkeit | `wcs-hannover.de` | DE | Erstellt | `videos/wcs-hannover-flyer-und-mehrsprachigkeit.mp4` |
| 3 | **WhatsApp-Text teilen & Favoriten-Bonus** | `wcs-hannover.de` | DE (Gemini TTS + Musik) + EN-UT | **Final v4 erstellt & visuell geprüft (21.12.2026)** | `videos/wcs-hannover-whatsapp-und-favoriten.{mp4,webp,en.vtt}` + `-thumbnail.png` |
| 4 | **Smart-Upload Reel / Short (30–45 s)** | `sugarpush.dance` | DE (später EN) | **Skript-Entwurf (22.12.2026, Gate: Phase 1)** | Siehe [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §3b |
| 5 | **Haltungs-Teaser „Learn global, Share local“ (45–50 s)** | `wcs-hannover.de` | DE | **Skript-Entwurf (22.12.2026)** | Siehe unten & [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §3c |
| 6 | **Haltungs-Teaser „You are West Coast Swing.“ (45–55 s)** | `sugarpush.dance` | EN (primär) + DE | **Skript-Entwurf (22.12.2026)** | Siehe unten & [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §3c |
| 7 | **Veranstalter-Teaser: Pinnwand, Embed & Mini-Event-Seite (85/90 s)** | `sugarpush.dance` | DE + EN (`gemini-2.5-pro-preview-tts`, `Charon`) + `.de.vtt`/`.en.vtt` | **Final v1 erstellt & visuell geprüft (22.12.2026)** | `videos/sugarpush-for-organizers-{de,en}.mp4` (`2,66` / `2,77 MB`), `-poster-{de,en}.webp`, `-thumbnail-{de,en}.png`, `.{de,en}.vtt` |

---

## Skript #3: WhatsApp-Text teilen (Hand in Hand mit Favoriten)

* **Status:** **Final v4 erstellt & visuell geprüft *(21.12.2026)*** — Frame-0 Intro-Screen + passendes Outro (Logo jeweils **quadratisch mit runden Ecken**), Gemini TTS (`gemini-2.5-flash-preview-tts`, Stimme `Charon`) + warmes Ambient-Piano/Pad-Musikbett (präsenter im Intro & Outro, sanft abgesenkt unter Sprache), `1280×720`, 30 fps, `H.264/AAC`, `+faststart`, **86,31 s**, **4,29 MB**
* **Dateien:**
  * Video: `videos/wcs-hannover-whatsapp-und-favoriten.mp4` (`4,29 MB`)
  * Vorschaubild (WebP-Poster): `videos/wcs-hannover-whatsapp-und-favoriten.webp` (`33,3 KB`, `1280×720`)
  * Vorschaubild (PNG): `videos/wcs-hannover-whatsapp-und-favoriten-thumbnail.png` (`174,2 KB`, `1280×720`)
  * Englische Untertitel: `videos/wcs-hannover-whatsapp-und-favoriten.en.vtt` (`1,3 KB`)
* **Brand:** Rein `wcs-hannover.de` (**ohne** `sugarpush.dance`)
* **Vorschaubild-Pflichtcheck:** **Bestanden (v4, 21.12.2026)** — entspricht dem **Intro-Screen (Sekunde 0)** (*„Neu auf wcs-hannover.de · WhatsApp-Text in 10 Sekunden teilen“* mit **quadratischem Logo mit runden Ecken**), ruhig, kontraststark und sofort verständlich.
* **Live-Einbindung (21.12.2026, rein `wcs-hannover.de`):** R2-Assets unter `https://media.sugarpush.dance/hannover/videos/wcs-hannover-whatsapp-und-favoriten.{mp4,webp,en.vtt}` (HTTP 200 verifiziert) — eingebaut im **`Nachricht für WhatsApp`**-Modal (`▶ Kurz-Erklärung (1:26)`) und als zweite Karte im **2er-Grid `#kurz-tour`** über `#geschichte`. `sugarpush.dance` bleibt unberührt.
* **Feedback-Runden (21.12.2026) — umgesetzt in v4:**
  * **Stimme:** **Gemini TTS (`Charon`)** gefällt sehr gut (*„riesen Unterschied“*) — bleibt der Standard. Optionale Idee für später: Testversion mit eigener eingesprochener Stimme.
  * **Filter-Setup (`#veranstaltungen`):** **`Keine Kurse`** + **`Bielefeld`** + **`50 km`** + **`Pro-Events: Region`** + **`WSDC: Region`** → exakt **`21 Termine gefunden`** live im Bild & synchronisiert im Sprechertext (`02_bielefeld`).
  * **Musik-Untermalung:** Eigenes, lizenzfreies Stereo-Ambient-Stück (sanftes Felt-Piano + warme `Fmaj9 → Cmaj9 → Am9 → G6sus4`-Pads) – emotional/warm, im Intro & Outro präsenter, unter der Stimme dezent abgesenkt (`0.075`).
  * **Intro & Logo-Form:** **Frame-0 Intro-Screen** (*„Neu auf wcs-hannover.de · WhatsApp-Text in 10 Sekunden teilen“*, sanfter Fade-out bei `2,65–3,2 s`); Logo überall (Intro, Outro, Thumbnail) **quadratisch mit runden Ecken** statt rund.
* **Mini-Produkt-Idee (aufgefallen beim Dreh):** Im `Nachricht für WhatsApp`-Textkopf steht beim Standortwechsel auf `Bielefeld` aktuell noch `Hannover & Region` — könnte man künftig dynamisch auf die gewählte Home-City (`Bielefeld & Region`) ziehen.
* **Sprache:** Deutsch gesprochen (**Gemini TTS**) + englische Untertitel (`.en.vtt`)
* **Schwerpunkt:** Hauptfokus auf **`WhatsApp-Text` teilen** (Donnerstags-Ticker, siehe [docs/donnerstags-ticker.md](./donnerstags-ticker.md)); **Favoritenliste** bewusst mit geringerer Priorität als kurzer Bonus am Ende.
* **Wiederverwendung / Sugar Push (später):** Aufbau & Motivationen lassen sich 1:1 auf `sugarpush.dance` (EN) übertragen, sobald dort beworben wird.

### Besprochene Motivationen & Anwendungsfälle
1. **Community-Gruppen informieren:** Aktiv eine lokale WhatsApp-Gruppe über die nächstanstehenden Termine auf dem Laufenden halten.
2. **Standort- & Umkreis-Filter als Basis („nicht nur für Hannover!“):** Auch wenn die Seite `wcs-hannover.de` heißt, funktioniert sie genauso für umliegende Communities – je nach Datenbestand z. B. **Bielefeld** (18 Events), **Bremen** (16), **Münster** (15) oder **Braunschweig** (14). Einfach eigenen Standort oder Stadt wählen, Umkreis setzen (z. B. 100 km) und passende Kategorien kombinieren (Regional, **`Pro`-Events**, **`WSDC`-Events**, `Ohne Kurse`).
3. **Trainer:innen & Kurse:** Kursteilnehmende (und besonders Einsteiger:innen nach dem Kurs) gezielt über kommende Socials, Partys und Workshops informieren.
4. **Freundeskreis & Auswärts-Trips:** Freunden in der eigenen Stadt/Region oder für ein Auswärts-Wochenende schnell eine Auswahl schicken (z. B. auch nur `Pro`-Events).
5. **Zeit sparen fürs Ehrenamt (Community Heroes):** Jede Woche in ~10 Sekunden ein sauberes Update statt mühsamem Zusammensuchen aus WhatsApp, Facebook und Websites.
6. **Über WhatsApp hinaus (E-Mail, Newsletter, Signal, Telegram):**
   * **WhatsApp:** Option *„Einzel-Links je Event“* standardmäßig **aus** → nur **1 Übersichts-Link am Ende**, damit WhatsApp eine saubere Vorschau-Karte erzeugt (da WhatsApp immer den ersten Link als Vorschau zieht).
   * **E-Mail / Kurs-Info / andere Medien:** Option *„Einzel-Links je Event“* einfach **einschalten** → jedes Event ist direkt anklickbar und führt ohne Umweg auf die einzelne Veranstaltungsseite.
7. **Favoritenliste (niedrigere Priorität / Bonus):** Einem Freund die persönliche Auswahl schicken oder in einer WhatsApp-Nachricht teilen (inkl. `?saved=...`-Share-Link).

### Szenen- & Sprechertext-Entwurf (ca. 76–82 Sek.)

| Zeit | Szene / Bildschirm (`wcs-hannover.de`) | Sprechertext (DE) | Untertitel (EN) |
| :--- | :--- | :--- | :--- |
| **0–8 s** | Schneller Einstieg auf `wcs-hannover.de` (Event-Liste) | „Jede Woche Termine für deine WhatsApp-Gruppe, deinen Kurs oder deine Freunde zusammensuchen? Das geht jetzt in zehn Sekunden.“ | „Gathering events for your WhatsApp group, class, or friends every week? Now it takes ten seconds.“ |
| **8–28 s** | Filter-Leiste: **Standort/Stadt** wählen (**Bielefeld**, Umkreis **100 km**) + Regional, `Pro` & `WSDC` (oder `Ohne Kurse`); kurzes Schmunzeln auf die 18 Bielefeld-Events | „Die Seite heißt zwar *WCS Hannover* – aber du musst nicht in Hannover sitzen. Wähl einfach deinen eigenen Standort: zum Beispiel Bielefeld. Und wer sagt, Bielefeld gibt’s gar nicht? Schau her – achtzehn Events plus 100 Kilometer Umkreis! Einfach regionale Termine, Pro-Events und WSDC-Festivals kombinieren.“ | „The site may be called *WCS Hannover*—but you don’t have to be in Hannover. Just pick your own hub—like Bielefeld. And who says Bielefeld doesn’t exist? Look—18 events plus a 100 km radius! Just combine regional events, Pro events, and WSDC festivals.“ |
| **24–40 s** | Klick auf **`WhatsApp-Text`** → Modal öffnet sich → Zeitraum-Pills **`WE \| 7 T. \| 14 T. \| 30 T.`** anklicken | „Ein Klick auf *WhatsApp-Text* – und dein kompletter Termin-Überblick ist fertig formatiert. Mit einem Tap wechselst du zwischen Wochenende, sieben, vierzehn oder dreißig Tagen.“ | „One click on *WhatsApp text*—and your complete event overview is ready to go. Switch between weekend, 7, 14, or 30 days in a single tap.“ |
| **40–55 s** | Schalter **`Einzel-Links je Event`** erst **aus** (1 Link unten), dann kurz **ein** (Links an jedem Termin); danach kurzen Satz in die Vorschau tippen | „Für WhatsApp bleibt die Vorschau sauber, weil standardmäßig nur ein Übersichts-Link am Ende steht. Du verschickst das Ganze per E-Mail oder an deinen Kurs? Einfach *Einzel-Links je Event* einschalten – dann springt man direkt zur Veranstaltung. Und vorher kannst du noch deinen eigenen Satz dazuschreiben.“ | „For WhatsApp, the link preview stays clean with just one overview link at the end. Sending it by email or to your class? Just toggle *Individual links* so everyone can jump straight to each event. And you can add your own personal note before sending.“ |
| **55–66 s** | Ruhige Text-Einblendungen / Szenen: *Community-Gruppen · Trainer:innen & Kurse · Auswärts-Trips & Freunde* | „Ideal für Community-Gruppen, Trainerinnen und Trainer, Einsteiger nach dem Kurs – oder wenn du einfach Freunden ein gemeinsames Tanz-Wochenende schicken willst.“ | „Ideal for community groups, teachers, newcomers after class—or simply sending friends a dance weekend plan.“ |
| **66–76 s** | Kurzer Bonus-Clip: 2–3 Sterne an Events setzen → im Modal **`★ Favoriten`** wählen → Teilen | „Und kleiner Bonus: Mit den Favoriten markierst du deine persönlichen Highlights – und schickst sie genauso bequem per WhatsApp inklusive eigenem Share-Link.“ | „And a quick bonus: star your personal favorites and share them just as easily via WhatsApp with your own share link.“ |
| **76–82 s** | Outro mit `wcs-hannover.de`-Logo & URL | „Kostenlos, ohne Login, von der Community für die Community. Jetzt ausprobieren auf wcs-hannover.de.“ | „Free, no login, by the community for the community. Try it now at wcs-hannover.de.“ |

### Geplantes Vorschaubild / Thumbnail
* `1280×720` WebP-Poster (rein `wcs-hannover.de`, ohne `sugarpush.dance`): geöffnetes **WhatsApp-Text-Modal** mit klar lesbarer Terminliste, kompaktem Akzent *„In 10 Sek. teilen“* und `wcs-hannover.de`-Logo.

### Offene Fragen vor Produktionsstart
* [x] Filterbeispiel geklärt: bewusst **nicht** auf Hannover verengen – sondern z. B. **Bielefeld, Bremen oder Braunschweig (+ 100 km)** zeigen (*„heißt zwar WCS Hannover, funktioniert aber für deine eigene Region“*).
* [x] Finales Wunschbeispiel für den Screencast: **Bielefeld + 100 km** (mit kurzem, sympathischem „Bielefeld gibt’s gar nicht?“-Gag – die Verschwörung selbst stammt übrigens aus dem Usenet von 1994, muss im Video aber gar nicht erklärt werden).
* [ ] Hinweis beim Dreh: Die **tatsächliche** angezeigte Trefferzahl für Bielefeld live ablesen und ggf. exakt im Sprechertext übernehmen.
* [ ] Länge (ca. 78–86 Sek.) und Tonfall final abnicken.
* [ ] Explizites Go zur Video-, Untertitel- und Vorschaubild-Erstellung.

---

## Skript-Entwürfe #4–#6 (eingearbeitet am 22.12.2026)

Übernommen aus dem Google Doc [`sugarpush.dance – Kommunikations- & Textvorlagen`](https://docs.google.com/document/d/1gAMAIv1Lxg3xja92y1N9CkfeZBiivtobCRqqKYGW32c/edit?usp=drivesdk); vollständiger Kontext (Claim, Gates, Tonalität, Textvorlagen) in [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md).

### Skript #4: Screenrecording-Reel / YouTube-Short („Smart-Upload“, 30–45 s)

* **Brand:** `sugarpush.dance` · **Gate:** Ticketbörse + Smart-Upload live (Stufe 2/3)
* **Einsatz:** Einmaliges Demo-Video (Handy-Screenrecording + ruhiges Voiceover oder Text-Overlays).
* **0–5 Sek. (Hook):** „Du kannst kurzfristig nicht zum WCS-Event und willst dein Ticket weitergeben – hast aber keine Lust, alles in fünf Gruppen abzutippen?“
* **5–20 Sek. (Screenrecording):** Auf `sugarpush.dance` „Ticket abgeben“ tippen → Demo-Screenshot einer Bestätigungs-Mail wählen → automatisches Vorbefüllen zeigen (Event, Pass-Typ, Rolle, Originalpreis).
* **20–30 Sek. (Vertrauen & Datenschutz):** „Wichtig: Der Screenshot wird nur kurz ausgelesen und sofort wieder gelöscht – dein QR-Code und deine Daten werden nie gespeichert. Und weitergegeben wird maximal zum Originalpreis.“
* **30–40 Sek. (CTA):** „Sobald jemand den Ticket-Alarm für genau das Event anhat, bekommt die Person direkt Bescheid. Kostenlos, von Tänzern für Tänzer – Link in der Bio / Beschreibung: sugarpush.dance.“

### Skript #5: Haltungs- & Leitbild-Teaser `wcs-hannover.de` (DE, 42–50 s)

* **Brand:** Rein `wcs-hannover.de` · **Kernbotschaft:** „Learn global, Share local“
* **Einsatz:** Start-/Info-Bereich auf `wcs-hannover.de`, lokale Hannover-WhatsApp-Gruppen, Kurse/Socials.
* **Produktionshinweis:** Authentische Social-Dance-Kurzclips (Einverständnis bzw. neutrale Ausschnitte beachten), entspannter WCS-Track (< 100 BPM), ruhiges Voiceover/Text-Overlays, ca. 5 Sek. ruhige Website-Einblendung am Ende.
* **0–10 Sek.:** *Bild:* Workshop-/Event-Atmosphäre oder lebendiger Social Dance. *Text:* „Große Events, internationale Workshops, neue Impulse von Pros aus der ganzen Welt – genau diese Vielfalt macht West Coast Swing so faszinierend.“
* **10–25 Sek.:** *Bild:* Echter, warmer lokaler Social-Dance-Moment (unterschiedliche Level, entspanntes Miteinander). *Text:* „Aber am Ende ist West Coast Swing vor allem eins: ein Social Dance. Und die schönsten Abende passieren nicht nur auf großen Bühnen – sondern direkt vor unserer eigenen Haustür.“
* **25–42 Sek.:** *Bild:* Kurse, gemeinsames Üben, Gespräche am Rand der Tanzfläche. *Text:* „Deshalb leben wir in Hannover nach einem einfachen Prinzip: Learn global, Share local. Fahr raus, lass dich weltweit inspirieren – und bring die Energie, die Musik und das Wissen wieder mit nach Hause, damit unsere Tanzfläche hier gemeinsam wächst.“
* **42–50 Sek.:** *Bild:* `wcs-hannover.de` + Motto „Learn global, Share local“. *Text:* „Kurse, Partys und alles rund um unsere Szene findest du auf wcs-hannover.de. Learn global, Share local – wir sehen uns auf der Tanzfläche.“

### Skript #6: Haltungs- & Leitbild-Teaser `sugarpush.dance` (EN & DE, 42–52 s)

* **Brand:** Rein `sugarpush.dance` · **Kernbotschaft:** „You are West Coast Swing. Every floor matters – from your hometown to global events.“
* **Einsatz:** „Über uns“-Seite auf `sugarpush.dance`, YouTube (`@sugarpushdance`), Begleitung bei Veranstalter-/Multiplikatoren-Ansprachen (Stufe 2).
* **EN (primär international):**
  * **0–10 Sek.:** „When people look at West Coast Swing online, they mostly see finals, rankings, and big stages. They’re amazing – and they inspire all of us.“
  * **10–25 Sek.:** „Yet the heartbeat of this dance is everyone else: the social dancers, local organizers, and people who keep their hometown floor alive week after week.“
  * **25–42 Sek.:** „That’s why we built sugarpush.dance – an independent, ad-free, non-commercial hub by dancers, for dancers. Discover events worldwide, keep info up to date together, pass on tickets fairly, or help someone off a waitlist.“
  * **42–52 Sek.:** „You are West Coast Swing. Every floor matters – from your hometown to global events. sugarpush.dance.“
* **DE (DACH-Variante):**
  * **0–10 Sek.:** „Wenn man online nach West Coast Swing sucht, sieht man vor allem Finals, Rankings und große Bühnen. Die gehören dazu und inspirieren uns alle.“
  * **10–25 Sek.:** „Getragen wird dieser Tanz aber von allen anderen: von Social Dancern, lokalen Organisatoren und allen, die Woche für Woche die Tanzfläche vor ihrer eigenen Haustür lebendig halten.“
  * **25–42 Sek.:** „Genau dafür gibt es sugarpush.dance – unabhängig, werbefrei, ohne Account-Zwang und nicht kommerziell. Entdecke Events weltweit, halte Infos gemeinsam aktuell, gib Tickets fair weiter oder nimm bei einer Warteliste einfach jemanden mit.“
  * **42–52 Sek.:** „You are West Coast Swing. Jede Tanzfläche zählt – vom Social vor deiner Haustür bis zu weltweiten Events. sugarpush.dance.“

---

## Skript #7: Veranstalter-Teaser – Pinnwand, Embed & Mini-Event-Seite (ca. 60–70 s)

* **Status:** **Final v1 erstellt & visuell geprüft (22.12.2026)** — Frame-0 Intro = festes Preview-Bild (DE & EN), **`gemini-2.5-pro-preview-tts`** (Stimme `Charon`) + wiederverwendbares Ambient-Musikbett (`videos/shared/sugarpush-ambient-bed.wav`, im Intro & Outro präsenter, unter Sprache sanft abgesenkt), `1280×720`, 30 fps, `H.264/AAC`, `+faststart`, **DE: 85,46 s / 2,66 MB**, **EN: 90,26 s / 2,77 MB**
* **Vorschaubild-Pflichtcheck:** **Bestanden (22.12.2026)** — `sugarpush-for-organizers-thumbnail-{de,en}.png`, `02_events.png` (D-TOWNSWING 2027 + Dutch Open WCS) und `03_mockups.png` (neutrale Mockups, Sprachwechsel-Banner vor Aufnahme entfernt) visuell geprüft.
* **Brand:** `sugarpush.dance` · **Zielgruppe:** Event-Veranstalter:innen (von großen WSDC-Festivals bis zu kleinen lokalen Socials ohne eigene Website)
* **Ton & Untertitel:** Deutsche **und** englische Tonspur + `.de.vtt` und `.en.vtt`
* **Einsatz:** Direkte Veranstalter-Ansprache (WhatsApp/E-Mail/DM), Einbettung auf `https://sugarpush.dance/for-organizers/` (bzw. `/de/for-organizers/`) & YouTube (`@sugarpushdance`)

### Preview-Bild & festes Intro (ca. 0–4 s)
* **Layout (festes Sugar-Push-Raster mit Wiedererkennungswert):** Dunkler Nordic-Slate-Hintergrund (`#0F1A20`), quadratisches `sugarpush.dance`-Logo mit runden Ecken links oben, klarer Teal-Akzentbalken (`#14B8A6`).
* **Themen-Element (rechts):** Dezente Mini-Vorschau der `#board`-Pinnwand (*1 Ticket · 1 Pair Up*).
* **Titel:** `For Organizers` / `Für Veranstalter:innen`
* **Untertitel:** `Waitlist & Tickets Board – free & zero lock-in` / `Warteliste & Tickets – kostenlos, ohne Lock-in`

### Szenen-, Sprechertext- & Untertitel-Entwurf

| Zeit | Bild / Szene | Ton & Untertitel (DE) | Ton & Untertitel (EN) |
| :--- | :--- | :--- | :--- |
| **0–4 s** | **Festes Preview-Bild als Intro** (Logo, Titel, dezentes Board-Icon, ruhiges Musik-Intro) | „Hallo und willkommen bei Sugar Push – in einer Minute zeige ich dir, wie unser Wartelisten- und Ticket-Board dein Event entlastet.“ | „Welcome to Sugar Push – in one minute, here is how our Waitlist & Tickets Board takes pressure off your event.“ |
| **4–14 s** | Kurze, ruhige Text-Karten: *Follower-Warteliste · Facebook-Kommentare · WhatsApp-Gruppen · Ticket-DMs* | „Sobald dein Event voll ist oder Follower auf der Warteliste stehen, geht der Stress los: Tickets und Partner-Suchen wandern durch Facebook-Kommentare, fünf WhatsApp-Gruppen und unzählige DMs – und dein Team beantwortet alles doppelt.“ | „The moment your event sells out or a follower waitlist builds up, chaos starts: tickets and pair-up requests scatter across Facebook comment threads, five WhatsApp groups, and endless DMs – and your team answers the same questions twice.“ |
| **14–28 s** | Zwei scharfe, native Event-Seiten-Mockups auf `sugarpush.dance` (**Midnight Swing** und **River City WCS**) inkl. befüllter **`#board`-Pinnwand** mit Kurzbeschreibungen & `Nachricht`-Button | „Auf sugarpush.dance gibt es für dein Event eine sachliche Pinnwand – ohne Login und ohne Gebühren. Teilnehmende geben Tickets fair zum Originalpreis weiter oder finden direkt jemanden für die gemeinsame Paar-Anmeldung.“ | „On sugarpush.dance, your event gets a calm community board – no login, no fees. Attendees pass on tickets at face value max or find a partner to register together.“ |
| **28–42 s** | Split-Screen der **beiden neutralen Website-Mockups** von `/for-organizers/`: links *Midnight Swing* (`midnightswing.example`, dunkles Inline-Embed, `theme="dark"`), rechts *River City WCS* (`rivercitywcs.example`, heller Deep-Link `#board`) | „Das Beste: Du hast die Wahl. Verlinke einfach per Deep-Link in deiner Wartelisten-Mail oder FAQ – wie rechts als Beispiel. Oder bette das Live-Board per Web Component direkt im Design deiner Website ein – wie links im Dark Mode.“ | „Best part: you choose. Just drop a deep link in your waitlist email or FAQ – like the example on the right. Or embed the live board inline with our Web Component to match your site – like the dark example on the left.“ |
| **42–53 s** | Event-Detailseite + Magic-Edit-Link / `submit`-Hinweis (*„Ohne eigene Website?“*) | „Und wenn du ein kleines Social oder Workshop ohne eigene Website machst: Nutze die Event-Seite einfach direkt als deine fertige Mini-Landingpage – mit Karte, Zeiten, Kalender-Export und Pinnwand, pflegbar über deinen persönlichen Edit-Link.“ | „And if you run a small social or workshop without a website: just use your event page as a ready-made mini landing page – with map, schedule, calendar export, and board, updated anytime via your personal edit link.“ |
| **53–62 s** | Ruhige Vertrauens-Kachel: *100 % Kontrolle · Keine Gebühren · Keine Werbung · Kein Konto* | „Bezahlung, Role-Balance und Umschreibung bleiben zu hundert Prozent bei dir. Keine Provisionen, keine Werbung, keine öffentlichen E-Mail-Adressen.“ | „Payment, role balance, and name transfers stay one hundred percent with you. No commissions, no ads, and no public email addresses.“ |
| **62–68 s** | **Festes Outro** (quadratisches `sugarpush.dance`-Logo, URL `sugarpush.dance/for-organizers/`) | „Alle Optionen und fertigen Code zum Kopieren findest du auf sugarpush.dance/for-organizers – wir sehen uns auf der Tanzfläche!“ | „Find all options and copy-paste snippets at sugarpush.dance/for-organizers – see you on the dance floor!“ |

### Offene Punkte vor Produktionsstart
* [x] Neutrale, fiktive Organizer-Website-Mockups (`midnightswing.example` / `rivercitywcs.example`) statt fremder Event-Marken im Split-Screen (22.12.2026).
* [ ] Länge (~65–68 s) und Tonfall freigeben.
* [ ] Explizites Go für Produktion (Gemini TTS DE + EN, `.de.vtt` + `.en.vtt`, `1280×720` Preview-Poster/Intro).
