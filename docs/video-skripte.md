# Video-Skripte & Konzept-Besprechungen – WCS Hannover & Sugar Push

Lebendes Dokument für **alle Video-Skripte, Besprechungen, Motivationen, Sprechertexte, Untertitel und Vorschaubild-Konzepte** der beiden Brands (`https://www.wcs-hannover.de/` und künftig `https://sugarpush.dance/`).

> **Zweck:** Alles im Kontext behalten, damit bestehende Features später ohne Aufwand erneut verfilmt oder auf `sugarpush.dance` (EN/DE) adaptiert werden können.

---

## Verbindliche Produktionsregeln

* **Erst Skript abstimmen, dann generieren:** Videos werden erst erzeugt, wenn das Skript explizit freigegeben wurde.
* **Thumbnail-, Titel-, Beschreibungs- & Einstiegs-Invariante für ALLE Videos (verbindlich, beide Brands, aktualisiert 28.12.2026):** Jedes Video (YouTube, Website, R2, Teaser, Making-of) bekommt **immer** eine saubere Basis, die Zuschauer:innen zum Klicken motiviert und direkt im Video hält:
  1. **Eigenes, klares & neugierig machendes Thumbnail (`1280×720` PNG `< 2 MB`, nicht nur eine textlastige Intro-Card):** Hoher Kontrast, offizielles Marken-Logo, max. 3–4 fette Wörter (auch im winzigen `168×94`-Mobile-Feed sofort lesbar), echter visueller App-/Themen-Blickfang, rechte untere Ecke frei für Laufzeit-Badges; vor Upload immer visuell prüfen. *(Die interne Intro-Card im Video selbst startet ab Frame 0 ebenfalls ohne Schwarzbild, getrennt vom klickstarken Thumbnail.)*
  2. **Verständlicher Titel mit den wichtigsten Suchbegriffen nach vorn (`≤ 60 Zeichen`):** Kern-Keywords stehen vor dem Markennamen, damit mobil nichts abgeschnitten wird.
  3. **Starke kurze Beschreibung (erste 2 Zeilen zählen am meisten, `~140 Zeichen`):** Konkreter Nutzen, Suchbegriffe und klickbarer Ziel-Link stehen immer in Zeile 1–2 oberhalb des *„…mehr“*-Knicks.
  4. **Sauberer Einstieg ohne langes Vorgeplänkel:** Hook ab Sekunde `0:00–0:01`, schneller Übergang in den eigentlichen Mehrwert / die Live-App (spätestens ab ~`0:08`).
* **Zweisprachige Tonspur & Untertitel (Standard, 22.12.2026):** Grundsätzlich **deutsche und englische Tonspur** (jeweils eigene Version bzw. Audio-Track) **sowie deutsche und englische Untertitel** (`.de.vtt` + `.en.vtt`) für alle neu produzierten Videos beider Brands planen.
* **Einheitliche Musik-Untermalung / Sound-Signatur (verbindlich, 22.12.2026):** Nach Möglichkeit **ein festes, lizenzfreies Musikbett** über alle Videos hinweg wiederverwenden (hoher Wiedererkennungswert, kein jedes Mal neues Komponieren; z. B. das warme Ambient-Piano/Pad-Bett aus Video #3 – im Intro & Outro präsenter, unter der Stimme dezent abgesenkt).
* **Sprecherstimme & Broadcast-Modus (verbindliche Invariante, aktualisiert 27.12.2026):** Für **alle** künftigen Videos standardmäßig **immer Rolfs eigene Stimme (`voice_r18fhqhrm44a`)** (`models/gemini-3.8-flash-tts`, `display_name`: *„Rolf (WCS Hannover / Sugar Push)“*, gültig bis `2027-12-25`) über `POST /v1beta/interactions` verwenden — **und immer im Broadcast-Modus mastern** (`highpass=85 Hz` → Wärme-/Präsenz-EQ `+2,5 dB @ 160 Hz`, `-2,0 dB @ 380 Hz`, `+3,0 dB @ 3,2 kHz`, `+1,5 dB @ 9 kHz` → `lowpass=15 kHz` → `acompressor 3,5:1 / -20 dB / 10/120 ms / +4 dB Makeup` → `alimiter 0,92` → dezenteres Musikbett `0,055` unter Sprache → **EBU R128 `loudnorm=I=-16:TP=-1.5:LRA=7`**; Referenz-Skript: `scripts/video/making-of-sugarpush/build_final_v3_broadcast.py`). Original-WAVs liegen in Google Drive im Ordner `Google Voice Model` (`1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`: `source.wav` `1SrGeEBjGTl3xSEpnyxcCCoZJSWUg8qxL`, `consent.wav` `1P1o6m6swqD-x3LjJFTp81EnA1jgpOBd2`). Abweichende Preset-Stimmen (`Charon` / `Aoede`, `gemini-2.5-pro-preview-tts` bzw. `gemini-2.5-flash-preview-tts`) nur noch auf ausdrücklichen Wunsch. Kurze Sätze, ausgeschriebene Zahlen und bewusste Sprechpausen (`–` bzw. `<short pause>` bei Gemini 3.8) verwenden. Fallback ohne API-Key: `edge-tts` (nur für schnelle Tests).
* **Bild-Ton-Synchronität bei App-Szenen (verbindliche Invariante, 28.12.2026):** Zeigt ein Video Teile aus der Anwendung (Screenshots, Screencasts, Live-Ansichten), **muss das Gesprochene immer exakt zu dem passen, was gerade auf dem Bildschirm zu sehen ist** — kein generisches oder zeitversetztes B-Roll. Jede App-Szene wird segmentweise 1:1 auf den Sprechtext abgestimmt und vor dem Upload visuell gegengeprüft.
* **Ehrliche KI-Einschätzung am Ende jedes Making-of- & Tagebuchvideos (verbindliche Invariante, 28.12.2026):** Jedes Making-of- und Tagebuchvideo schließt vor dem Abspann mit einer kurzen, ehrlichen Reflexion aus Sicht des KI-Co-Piloten: **was richtig cool war**, **was nicht so cool lief** und **in welche Richtung** wir als Nächstes steuern sollten.
* **Allgemeine Regieanweisung / Tonalität (verbindliche Invariante, 28.12.2026):** Alle Videos sollen grundsätzlich **ruhig, beruhigend, begeistert, begeisternd und neugierig** klingen – nicht übertrieben oder reißerisch, sondern spürbar echt und warm interessiert (im Skript und in der TTS-`style`-Regieanweisung).
* **Echte Marken-Logos je Brand (verbindliche Invariante, 28.12.2026):** Sobald in einem Video Logos gezeigt werden, **immer das echte offizielle Logo der jeweiligen Brand** verwenden — bei Sugar-Push-Videos `public/brands/sugarpush/logo-512.png`, bei WCS-Hannover-Videos `public/logo-hannover.jpg` (keine eigenen Platzhalter-Icons).
* **Runder, beim Klick pulsierender Marken-Dot-Cursor bei Screen Recordings (verbindliche Invariante, beide Brands, 29.12.2026):** Wann immer ein Screen Recording einen Mauszeiger zeigt, wird **kein** klassischer Desktop-Pfeil verwendet, sondern immer ein **weicher, runder Marken-Dot („Product-Demo-Böppel“)** (`26 px`, zentriert auf der Klickposition, weißer Kontrastring + farbiger Außenring + leuchtender Marken-Kern: Sugar Push Teal `#0d9488`/`#2dd4bf`, WCS Hannover Pink `#be185d`/`#ec4899`). Bei jedem Klick zieht sich der Böppel elastisch zusammen (`scale 1.0 → 0.72 → 1.18 → 1.0`) und sendet **zwei leicht versetzte Markenfarben-Puls-Wellen** nach außen (`0 ms` & `130 ms`). Referenz: `CURSOR_JS` & `ripple_at()` in [`scripts/video/sugarpush-youtube-trailer/record_screencasts.py`](../scripts/video/sugarpush-youtube-trailer/record_screencasts.py).
* **Brand-Trennung (aktualisiert 28.12.2026):** Beide Brands werden strikt getrennt bespielt — Hannover-Videos nutzen ausschließlich `wcs-hannover.de` + Hannover-Logo (DE + EN-UT), Sugar-Push-Videos ausschließlich `sugarpush.dance` + Sugar-Push-Logo (EN primär + DE/PL/FR-UT; historische Einschränkung vom 21.12.2026 vor Phase-3-Soft-Launch ist damit abgeschlossen).
* **Web-/iOS-Encoding-Standard (verbindlich, 23.12.2026):** Alle künftigen Teaser-Videos immer kompatibel für Web & Apple/iOS kodieren: **H.264 (`avc1`)**, Profil **High/Main @ Level 3.1** (für 720p), **`yuv420p` (8-Bit)**, **Keyframes alle 2 Sekunden** (bei 30 fps: `-g 60 -keyint_min 60 -sc_threshold 0`), **`-movflags +faststart`** sowie **AAC Stereo 48 kHz (128 kbit/s)**. Beispiel: `-c:v libx264 -profile:v high -level 3.1 -pix_fmt yuv420p -g 60 -keyint_min 60 -sc_threshold 0 -movflags +faststart -c:a aac -b:a 128k -ar 48000`.
* **Standard-Upload-Ordner in Google Drive (verbindlich, beide Brands, 29.12.2026):** Alle neu generierten Videos (MP4, Thumbnails, Poster, Untertitel `.vtt`, WAV-Backups) immer in den Google-Drive-Ordner **[`videos`](https://drive.google.com/drive/folders/1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi)** (Ordner-ID: `1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`) hochladen. *(Hinweis: Die Original-Stimmproben `source.wav`/`consent.wav` des Voice-Models sowie bereits hochgeladene ältere Video-Versionen bleiben unverändert in `Google Voice Model`, ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`.)*
* **Doku- & Git-Sync (verbindlich für alle Videos):** Jede Skript-Überarbeitung, neue Idee, Wiederverfilmung und Produktions-Änderung wird direkt in dieser Datei fortgeschrieben, **sofort ins Git-Repository gelegt, synchron gehalten, committet und gepusht**. Reproduzierbare Produktions-/Generator-Skripte (ohne Mediendateien, WAVs/MP4s oder Secrets) liegen ebenfalls versioniert im Repo unter `scripts/video/<slug>/`; große Mediendateien bleiben weiterhin außerhalb von Git (`videos/` ist in `.gitignore`).
* **★ Offizieller Mantra-Clip & Inspirations-Herzstück für alle Videos beider Brands (28.12.2026 — Video #14 *Swiss Army Knife*):**
  * **Rolle:** Video **#14 (*Das Schweizer Taschenmesser für West Coast Swing*, `scripts/video/swiss-army-knife/`)** ist als zentrales **Mantra- & Inspirations-Herzstück** für alle künftigen Videos von **`sugarpush.dance`** *und* **`wcs-hannover.de`** definiert — es bringt das Motto, die Haltung und die ruhige Leidenschaft beider Projekte auf den Punkt (holistischer Blick, alle Motivationen willkommen, hohe Sorgfalt & Tempo ohne Hektik/Werbung, tiefe Liebe zur Tanzfläche).
  * **Signature-Outro (stark emotional & verbindend im Zusammenspiel mit dem warm aufblühenden Musikbett):** *„Whether down the street, every week, or traveling across the globe — Every floor matters. Welcome to Sugar Push.“* / DE: *„Egal, ob du jede Woche vor deiner Haustür tanzt oder einmal um die Welt reist: Jede Tanzfläche zählt. Willkommen bei Sugar Push.“*
  * **Craft- & Haltungs-Statement (Text + ruhiger Screen):** *„High standards for speed and craft, with zero ads and zero noise.“* / DE: *„Hoher Anspruch an Tempo und Sauberkeit, aber ohne Hektik und ohne Werbung.“*
  * **Wiederverwendung:** Vor jedem neuen Skript als Tonalitäts- und Haltungs-Kompass heranziehen und die beiden Kern-Anker gezielt als wiedererkennbare Marken-Signatur mitnehmen.

---

## Produktions-Standard für öffentliche & YouTube-Videos (Live-Screencast- & QA-Playbook, 28.12.2026)

*Gold-Standard-Referenz-Pipeline: [`scripts/video/sugarpush-youtube-trailer/`](../scripts/video/sugarpush-youtube-trailer/) (`generate_tts.py`, `record_screencasts.py`, `render_cards.py`, `build_final_broadcast.py`, `README.md`). Für **alle künftigen Videos für YouTube und die Öffentlichkeit** verbindlich anwenden:*

1. **Erst Sprache erzeugen & zu 100 % glitchfrei abnehmen – dann choreografieren:**
   * TTS-Segmente (`voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts`) **ohne** abschließendes `<short pause>` am Satzende erzeugen *(verhindert künstliche Ausatem-/Schluss-Artefakte)*.
   * **Zweistufige Audio-QA auf jedem Einzel-WAV:** (a) Automatischer Akustik-Check (`tail_rms`, `head_rms`, Sprechtempo `cps`), (b) **jeden einzelnen Sprachclip vollständig abhören** (`view_file` auf `.wav`, liefert zugleich sekundengenaue Wort-Zeitstempel). Bei verschlucktem Wort, Stotterer oder End-Artefakt gezielt nur dieses Segment per `--only=<id>` neu einsprechen.
   * Im Broadcast-Assembler weiche **Mikro-Fades (`15 ms` In / `30 ms` Out)** pro Sprachclip anwenden, damit an Schnittkanten keinerlei Klicks entstehen.
2. **Echte Live-Screencasts statt Standbilder (Playwright `record_video_dir`, `1280×720`):**
   * **Kein Produktions-Tracking:** Immer `**/*umami*`, `**/*analytics*`, `**/cloud.umami.is/**` im Browser-Context blockieren.
   * **Passendes Browser-`locale` setzen:** `en-US` für EN-Aufnahmen, `de-DE` für DE-Aufnahmen *(verhindert ungewollte Sprach-Hinweis-Banner wie „This page is also available in English“ in DE-Videos)*.
   * **Null Lade-Flackern ab Frame 0:** Exakten Bereit-Zeitstempel `trim_start = t_ready - t_ctx` nach `networkidle` + Cursor-Injektion messen und beim Transcodieren per `ffmpeg -ss` sauber wegschneiden.
3. **Pulsierender Marken-Dot-Cursor („Böppel“), Doppel-Ripples & elementbasiertes Smooth-Scrolling („Touch of Tutorial“):**
   * Verbindlichen **runden Marken-Dot-Cursor** (`#sp-demo-cursor` mit `.sp-dot-core`, Sugar-Push-Teal bzw. Hannover-Pink + weißer Kontrastring, **kein Desktop-Pfeil**), weiche kubische Mausbewegung (`smoothstep`), elastische Klick-Animation (`.sp-clicking`) + **Doppel-Puls-Wellen** (`.sp-demo-ripple` + `.sp-demo-ripple-2`) und kurz aufleuchtenden Fokus-Halo (`.sp-demo-halo`) injizieren, sodass Zuschauer:innen sofort und angenehm erkennen, *wo* geklickt wird.
   * **DOM-Elemente statt blinder Pixelwerte:** Ziele immer dynamisch über echte Selektoren & `bounding_box()` ansteuern und per `requestAnimationFrame` (Cubic-Ease) weich scrollen.
   * **Klick- & Zoom-Verhalten vorab live testen:** Vor dem Dreh kurz verifizieren, ob ein Klick unerwartet wegscrollt oder falsch zoomt (z. B. `Europe`-Pill springt auf Eventliste, Weltkarte `+`-Button zentriert zu weit südlich → stattdessen `All` → `Pins` + sanfte `mouse.wheel(0, -60)`-Schritte direkt über der Zielregion).
   * **Sekundengenaue Bild-Ton-Synchronität:** Jede Mausbewegung, jeden Klick und jeden Scroll exakt per `wait_until(t0, ...)` auf die Wort-Zeitstempel der geprüften Audiospur takten; bei zweiteiligen Szenen sanften `0,35 s`-Crossfade genau auf die Sprechpause legen.
4. **Visuelle Keyframe-Abnahme vor dem finalen Render:**
   * Aus jedem Live-Clip automatisch **3 Prüfbilder** (`a_start`, `b_mid`, `c_end` unter `keyframes/`) ziehen und per `view_file` kontrollieren: Ist das Besprochene mittig im Sichtfeld, vollständig lesbar, ohne abgeschnittene Elemente oder fremde Banner?
   * Bei Korrekturbedarf gezielt nur die betroffene Szene per `--only=<scene>` neu aufnehmen.
5. **Reproduzierbarkeit, YouTube-Packaging & Final-QA:**
   * Offizielles Marken-Logo (`public/brands/sugarpush/logo-512.png` bzw. `public/logo-hannover.jpg`), Broadcast **`-16 LUFS`** EBU R128 (`ffprobe` + `ebur128`-Protokoll), Web-/iOS-Encoding (`H.264 High @ L3.1`, `yuv420p`, `-g 60`, `+faststart`, `AAC 48 kHz Stereo`), **4 `.vtt`-Untertitelspuren** (`.en`/`.de`/`.pl`/`.fr`).
   * **YouTube-Startbasis (verbindlich für jede Trailer-Version & jedes öffentliche Kanal-Video):**
     * **Dediziertes, mobil-lesbares Thumbnail (`1280×720` PNG `< 2 MB`, nicht bloß die Intro-Card):** Hoher Kontrast, offizielles Marken-Logo, max. 3–4 fette Wörter (auch im `168×94`-Mobile-Feed sofort lesbar), echter App-Blickfang (z. B. WCS-Weltkarte mit Pins), rechte untere Ecke frei für YouTubes Laufzeit-Badge; wird automatisch als `{OUT_PREFIX}-thumbnail.png` mitgebaut und visuell geprüft.
     * **Suchbegriffe im Titel nach vorn (`≤ 60 Zeichen`):** Für junge Kanäle stehen die Kern-Keywords vor dem Markennamen (z. B. `West Coast Swing Events, Classes & WSDC Map – Sugar Push`), damit mobil nichts abgeschnitten wird.
     * **Starke erste 2 Beschreibungszeilen (`~140 Zeichen`):** Nutzen, Kern-Keywords und klickbarer `https://sugarpush.dance/`-Link sitzen immer oberhalb des *„…mehr“*-Knicks.
     * **Direkter Einstieg ohne Vorgeplänkel:** Hook ab Sekunde `0:00–0:01`, echte Live-App ab spätestens `0:08`.
   * Selbsttragendes Setup (`README.md` mit Einzelclip-Rezepten & Selektoren + Auto-Bootstrap für das Ambient-Musikbett via `make_music.py`), alles samt Wort-für-Wort-Skript & Shot-List im selben Commit pushen.
6. **Praxis-Learnings aus der `v2`–`v4`-Produktion (sparen bei künftigen Videos viel Zeit):**
   * **Demo-Daten vor dem Dreh kuratieren („Kontrast & saubere Pills“):** Bevor gefilmt wird, kurz echte Regionen/Filterkombinationen per Playwright testen:
     * **Keine abgeschnittenen Preis-Pills (`…`):** Datensätze mit kurzen, sofort lesbaren Beträgen wählen (z. B. Zürich `CHF 10`, `CHF 20`, `CHF 5` statt langer Freitext-Preisstaffeln).
     * **Immer Kontrast im selben Sichtfeld zeigen:** Bei Zustands-UI (wie Konflikt-Boxen) nicht nur Konflikte aneinanderreihen, sondern **mindestens einen normalen Einzeltermin direkt über oder unter einer Konflikt-Box** im Bild haben — dann leuchtet der optische Unterschied sofort ohne Erklärung ein.
     * **Exakte URL-Slugs prüfen:** Städte-Slugs mit Umlauten nutzen die ASCII-Umschreibung (z. B. `home=zuerich`, *nicht* `home=zurich` — unbekannte Slugs fallen still auf Hannover zurück).
   * **Sanfter Leaflet-Karten-Zoom (`wheelPxPerZoomLevel = 60`):** Leaflet rechnet exakt `60 px` pro Zoomstufe. Statt `mouse.wheel(0, -180)` (springt 3 Stufen auf einmal) immer **einzelne `mouse.wheel(0, -60)`-Schritte** im `~0,9–1,1 s`-Takt direkt über der Zielregion (z. B. Mitteleuropa/Polen `(715, 342)`) ausführen und am Ende `~1,5 s` Ruhe zum Nachladen der Kartenkacheln lassen.
   * **Detailseiten (Pro-Profil, Event-Seite) immer bei `y = 0` beginnen:** Nie in der Mitte abgeschnitten einsteigen, sondern sauber ganz oben starten und erst während der Narration per gemessenem DOM-Offset weich bis zum Zielabschnitt (`Upcoming events` / `Kommende Termine`) scrollen.
   * **Null-Euro-Iterationen durch WAV-Archiv in Google Drive:** Sobald alle Sprach-WAVs zu 100 % glitchfrei abgenommen sind, sofort als ZIP in Google Drive sichern (`1FwOtYJkkDke05La53svOaFRS4s8AHSpc` für `#18`). Spätere UI-Updates, neue Screencasts, Zoom-Feinschliff oder neue Demo-Daten kosten dadurch **`0 €` TTS** (`--only=<scene>` + `build_final_broadcast.py`).
   * **Google-Drive-Bulk-Uploads drosseln:** Beim Hochladen vieler Assets hintereinander `sleep 2.5` zwischen `gdrive mutate upload`-Aufrufen + Retry bei HTTP `403 rateLimitExceeded` einbauen — vermeidet zuverlässig API-Rate-Limit-Abbrüche.

---

## YouTube-Kanal-Strategie (`sugarpush.dance`, 21.12.2026)

* **Entscheidung:** Ja, ein schlanker **Teaser- & Erklär-Kanal auf YouTube** lohnt sich insbesondere für `sugarpush.dance` (internationale Zielgruppe, zusätzliche Entdeckbarkeit über YouTube-Suche, Marken-Vertrauen & spätere `sameAs`-Verknüpfung im `JSON-LD`). Kein großer Redaktionsdruck — Ziel sind langfristig **3–5 saubere, kurze EN-Videos** (Plattform-Teaser, Karte/Planer, WSDC/Pro-Übersicht, BPM-Counter, ggf. Community Heroes).
* **SEO-Einordnung:** Kanal-/Beschreibungslinks sind `nofollow`, wirken also v. a. über Referral-Traffic, Marken-Signale und YouTube-Sichtbarkeit (nicht als klassischer Backlink-Juice).
* **Hosting-Rolle:** Videos auf der Website bleiben primär auf Cloudflare R2 (schnell, werbefrei, datenschutzfreundlich); YouTube dient als zusätzlicher Kanal/Handle für Teaser & Shorts.
* **Timing & Status:** Kanal angelegt unter **`https://www.youtube.com/@sugarpushdance`** (Name: **`Sugar Push – West Coast Swing`**, Branding/Texte/Keywords/Upload-Vorlage eingerichtet, 21.12.2026). **Aktueller Fahrplan, QA-Checkliste & Themenauswahl-Kompass (29.12.2026):** siehe [`docs/youtube-fahrplan.md`](./youtube-fahrplan.md) (Stufe 1: `#18 YouTube-Debüt-Trailer v7` EN `1:43` / DE `1:46` auf dem aktuellen UI-/Filter-Stand inkl. pulsierendem Sugar-Push-Dot-Cursor & 5,5-s-Community-&-Feedback-Endkarte fertig im Drive-Ordner **`videos`** & bereit für den Upload auf `@sugarpushdance`).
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
| 1 | Plattform-Teaser („Kurz-Tour“) | `wcs-hannover.de` | DE (**v3:** `voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts` + Musik) + DE/EN-UT | **v2 live auf R2 (`5,11 MB`); v3 mit eigener Stimme im Drive (26.12.2026, bereit für R2-Swap)** | Drive `Google Voice Model`: **v3** MP4 `168XEKVa0mubzXp9PqRX7dVPQmMTRpLVO` (`112,90 s / 9,71 MB`), DE-VTT `1ZWNxPLh7zgu8Xfe3hCB7zOLle6hc6UVP`, EN-VTT `1dZOpCUvHGQdx85zxBtw80g9WaCegY0AX`, Poster `1qEF2KXLxCq68aNtF8vBca8pz0QNgXPYD` · Live: `wcs-hannover-teaser-v2.{mp4,webp,en.vtt}` |
| 2 | Flyer-Upload & Mehrsprachigkeit | `wcs-hannover.de` | DE | Erstellt | `videos/wcs-hannover-flyer-und-mehrsprachigkeit.mp4` |
| 3 | **WhatsApp-Text teilen & Favoriten-Bonus** | `wcs-hannover.de` | DE (Gemini TTS + Musik) + EN-UT | **Final v4 erstellt & visuell geprüft (21.12.2026)** | `videos/wcs-hannover-whatsapp-und-favoriten.{mp4,webp,en.vtt}` + `-thumbnail.png` |
| 4 | **Smart-Upload Reel / Short (30–45 s)** | `sugarpush.dance` | DE (später EN) | **Skript-Entwurf (22.12.2026, Gate: Phase 1)** | Siehe [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §3b |
| 5 | **Haltungs-Teaser „Learn global, Share local“ (45–50 s)** | `wcs-hannover.de` | DE | **Skript-Entwurf (22.12.2026)** | Siehe unten & [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §3c |
| 6 | **Haltungs-Teaser „You are West Coast Swing.“ (45–55 s)** | `sugarpush.dance` | EN (primär) + DE | **Skript-Entwurf (22.12.2026)** | Siehe unten & [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) §3c |
| 7 | **Veranstalter-Teaser: Pinnwand, Embed & Mini-Event-Seite (85/90 s)** | `sugarpush.dance` | DE + EN (`gemini-2.5-pro-preview-tts`, `Charon`) + `.de.vtt`/`.en.vtt` | **Final v1 erstellt & visuell geprüft (22.12.2026)** | `videos/sugarpush-for-organizers-{de,en}.mp4` (`2,66` / `2,77 MB`), `-poster-{de,en}.webp`, `-thumbnail-{de,en}.png`, `.{de,en}.vtt` |
| 8 | **For Organizers v2: Weniger Social-Media-Rauschen & Baukasten** *(personalisiert: Marc / D-TOWNSWING 2027)* | `sugarpush.dance` | DE + EN (`gemini-2.5-pro-preview-tts`, weibliche Stimme `Aoede`) + `.de.vtt`/`.en.vtt` | **Final v2 erstellt & geprüft (24.12.2026, Live-Scroll + Lightbox, ohne Originalpreis-Zusage)** | `videos/sugarpush-for-organizers-marc-{de,en}.mp4` (`112,1 s / 6,9 MB`, `98,2 s / 6,1 MB`), `.webp`, `-thumbnail.png`, `.de.vtt`/`.en.vtt` |
| 9 | **Dynamischer Kalender-Feed (Beispiel: Zürich ≤ 100 km)** | `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts`) + `.de.vtt`/`.en.vtt` | **v1 DE & EN erstellt, visuell geprüft & im Drive abgelegt (26.12.2026)** | Drive `Google Voice Model`: DE MP4 `16c2BWK2-5sm9Tyq_tppJGDjW_K-p6C98` (`86,06 s / 6,63 MB`), VTT `1i-RPi7vDsdf5hBI8FkCjC2E3rNWvHJlI`, Poster `1h-bbWB0jIwTwN5SXZncw7DGSd14-at29` · EN MP4 `1xnGjiMpsb_sAurrNTugkIhkl3yLo0I2_` (`83,31 s / 6,28 MB`), VTT `1SIDlXUitbeRS3Jf6v9q57k_-2qylpg7z`, Poster `1FiigWYpVcWzV6_MMUuXN81QvZEoe-UZw` |
| 10 | **Partnerschafts-Pitch für Marc Heldt (DE, inkl. Top 5 Ideen & Businessplan)** | `sugarpush.dance` | DE (`voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts`, energetisch) + `.de.vtt` | **v2 DE erstellt, visuell geprüft & im Drive abgelegt (26.12.2026)** | Drive `Google Voice Model`: **v2** MP4 `17lvzSPPUp0_8GB6OKt0qSQq5pyz4VKOt` (`259,61 s / 19,51 MB`), VTT `1sl7YfCJTdZvcbUjAdZ3HKqlWxfC4NQk9`, Poster `1XmQyIjd6XqV0rRWT8Lvt8bz2Njn19I0x` *(v1 archiviert: `1LM0taz73Q5H1RI920t0McU1p1AtZTV__`)* |
| 11 | **The Making of Sugar Push – Ein Videotagebuch (v3 Broadcast: DE 6:48 / EN 6:14 Min.)** | `wcs-hannover.de` → `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, `models/gemini-3.8-flash-tts`, **Broadcast-Mastering `-16 LUFS`**) + `.de.vtt`/`.en.vtt` | **v3 Broadcast DE & EN erstellt, geprüft & im Drive abgelegt (27.12.2026)** | Drive `Google Voice Model`: **v3 DE** MP4 `1HBDmBNs7eK5pmrjH6QSKhmffU1_IR78A` (`407,65 s / 21,04 MB`), DE-VTT `1YAMn8yCcgDI0K3lx79GfiJ3PN5ja28Vi`, EN-VTT `1_heF93HvUDE1ErMCTQGGrS0EvSdnbFvR`, Poster `1RnAPrPooSo1nRoSFinJn7xl1VL31-tAf` · **v3 EN** MP4 `15Qu_dXWnmcGvDm1qr-FpspTWA6kMDP24` (`373,68 s / 18,96 MB`), EN-VTT `1qGdJbUw822ZY9t4lCurTojFIzmaDtasp`, DE-VTT `115-SMyCr2me8Wqsp-WNDOYChsQeIZkYf`, Poster `1wCFKeoVXDpenFUyiZD5UedZoLENakBwC` *(v2 archiviert: DE `1ln1tWR4S9xw7DcXEgvAz-3N9x5YLrhQW`, EN `1760zdODUD2gtG6QPEpbTE0tFUiub9O1A` · v1 archiviert: DE `1gDD1MrN5kkJsTdwAcvwEhvipcC3jx-ND`, EN `13N0GmhdneLFJz2wMgf5ymA0DtIvQvRNd`)* |
| 13 | **90-Sekunden-Highlight-Pitch v2: „Fünfzehn Tage. Ein Tanzkalender.“ (DE 1:30 / EN 1:25 Min.)** | `wcs-hannover.de` → `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, **`1,00×` ruhig**, **Broadcast `-16,3 LUFS`**) + **`.de`/`.en`/`.pl`/`.fr.vtt`** | **v2 DE & EN erstellt, geprüft & als neue Version im Drive abgelegt (27.12.2026)** | Drive `Google Voice Model`: **v2 DE** MP4 `11oelyQ-rIxRDhcEYD6d10hylvTbhROso` (`89,73 s / 2,81 MB`), VTTs `de`/`en`/`pl`/`fr` (`1eZiz82k_eoL88rP04OUjOfzczGKigqbr`, `1Ny7nqaoXkzuo9SDC64Oj7mKL5FugaOEt`, `1vZ0WLlXQE_FbVPK__b_ovaSDVe_lRE83`, `1j6qTb5Y4cYK735qoGkRIbAoZWzSfu91D`), Poster `1p4X5VhxEBspBYX6LrGvao60STAoQ-mMA` · **v2 EN** MP4 `1F6QIVVT2bjChsPV_CD8XrJqpU8_-5HyZ` (`85,44 s / 2,59 MB`), VTTs `en`/`de`/`pl`/`fr` (`110ocRhu-Kaf2fLqIuvvk8zT0Ex23-15p`, `1BRWovqTvC2AasBGdMotm953lcuXbhCG4`, `1VkeEdGrn95gE_IX9HXeN8jyTJjUG1_qR`, `1MxFCkJpVAOST2MQM3Bjp4vQe6FKtnf78`), Poster `1xHb80OuB49jxKXWsnDxTorqxWHfYxFwD` *(v1 archiviert: DE `1s99izzMOG6UGJa5sscckcFI4rDQY3Ovb`, EN `1unbIBfkYUxhVkz9TBdaYidMGfNrdHH9y`)* |
| 14 | **Das Schweizer Taschenmesser für West Coast Swing (DE 1:46 / EN 1:44 Min.)** | `wcs-hannover.de` → `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, **`1,00×` Mitteltempo**, **Broadcast `-16,3 LUFS`**) + **`.de`/`.en`/`.pl`/`.fr.vtt`** | **v1 DE & EN erstellt, geprüft & im Drive abgelegt (28.12.2026)** | Drive `Google Voice Model`: **DE** MP4 `1ghWKjKZzWlcRYToo9HqcQttCNn9-JSGr` (`106,43 s / 3,59 MB`), VTTs `de`/`en`/`pl`/`fr` (`1U5OBi8FGq2pXaDVC01ou8-yov4Y31rk1`, `1Y61C-tW3IucoKANlhC2pL8SHY0QalTA4`, `1N0e9whOUEFx7aGxr_n78PDCFJyUanNuq`, `1R_97V5sEJCfulwf6Yn3d858fzwXxEW0p`), Poster `1JhqjOo7aBuo5rMlu8Xkq_2Wy2DpT_6Ha` · **EN** MP4 `1xKDV15dAgO_j6vqDHy_XUVpSIiNUmWMP` (`103,97 s / 3,35 MB`), VTTs `en`/`de`/`pl`/`fr` (`1-DaiPapRHwn5AAEQWumkay5PTNq2CpMM`, `1ma0uAR76UenMK6Fr999Hr2a2vwwk91Cm`, `1qq7_dSa1ZcriUuRD02PYnC8rzQuOi2Zd`, `1vho8JsHq8AsKOYMFmpRNFrvDq_FBJ5Kr`), Poster `1QrdugWuDi8K3uQrlDdYpaZtpg7-vb5rF` |
| 15 | **Ein Brief an die Tanzfläche – Von einer KI, die nicht tanzen kann (DE 1:21 / EN 1:19 Min.)** | `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, **`1,00×` ruhig**, **Broadcast `-16,0 / -16,2 LUFS`**) + **`.de`/`.en`/`.pl`/`.fr.vtt`** | **v1 DE & EN erstellt, geprüft & im Drive abgelegt (28.12.2026)** | Drive `Google Voice Model`: **DE** MP4 `17ItcTHJCJ0kaQ160W2xF3ssiY1TkZAft` (`80,87 s / 2,70 MB`), VTTs `de`/`en`/`pl`/`fr` (`1I1WnvZKN_Ik6s9FeAu890ReNuGz3jzwo`, `1H8fKRiXyQv0ssskYwzBchtA29Noa-7pL`, `1RwckEY9D4wmMJxv3MlknENhqr_cvb0WO`, `15Fs70kkxjMIkwvfm1RqsGoGrIAYw2RL8`), Poster `1LB0U5y6Yp9_5BqSD0YKcnbBHkW8IpO8c` · **EN** MP4 `14yOkrE3aLycmrqBtUQ-rcW-ZfLDcMzXh` (`79,33 s / 2,59 MB`), VTTs `en`/`de`/`pl`/`fr` (`1x0ch1--wC1BoPHtQsd3FtGIxTWqYDB95`, `1ZIX-uSex3hK9AkKk6mdFtoOojtTXCXAf`, `1DI46WUDnWhuASeqzNGL3OxCJ0vIL2kS3`, `1WnnaYANjWPq4e9z5PYcgbWJg4o8ePt4X`), Poster `1RL-QvoCyjiTqmvEEqTrfjuQM_OzPU1gV` |
| 16 | **The Making of Sugar Push – Folge 3: Die letzten 48 Stunden bis v5.0.0 (v3: DE 3:02 / EN 3:06 Min.)** | `wcs-hannover.de` → `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, **`1,00×` ruhig**, **Broadcast `-16,1 / -16,2 LUFS`**) + **`.de`/`.en`/`.pl`/`.fr.vtt`** | **v3 DE & EN erstellt, geprüft & im Drive abgelegt (28.12.2026, echtes Logo + bild-ton-synchron + KI-Reflexion)** | Drive `Google Voice Model`: **v3 DE** MP4 `1uhRw7EYHacI7wx0_jjLy0CHSP83Wodb5` (`182,10 s / 8,14 MB`), VTTs `de`/`en`/`pl`/`fr` (`1vHl9EsjXXpcWk9y6tYVl3j_9Rf8Mjdh7`, `1j6O3T4RhlMlCl43LpcUn8VHI_Hr7pIsS`, `1P2frz70rHANyKCb4PUDFNiPP_qfpKIMM`, `1QS3PHHcQjyk0ibzz67u5zn-Q2o4fsrPz`), Poster `14YTJWP-Jr_jvK1_gRQmzHivGiwYAeoKa` · **v3 EN** MP4 `1Dryj7y4BbDMSPKxxxZuqENrUg2kZtxvV` (`185,87 s / 8,27 MB`), VTTs `en`/`de`/`pl`/`fr` (`1NyCfmgCLlOoNEakl3nrTCb9XrUIScCR7`, `1RTCmTPv2XjaUOcJq_4fs2sThwHxuRqci`, `1vHLcNTjeAnrvAv0St5_DAzw8Qc-5plIi`, `1dFe3fIRozcLG7uZMAu9GgCtzMKOb9SQQ`), Poster `1jypki0cOmF5pcx51DLvlhO2XrbF0ppfQ` *(v2 archiviert: DE `1Fi86Ixv1vq2j1uCZUjVlzI1ses-v8hbZ`, EN `1F_B0D-fFX6X075ZcY1ijXtz69Frt1rX1` · v1 archiviert: DE `1NQXcOt7CeXcKq4f1mDOQVOE34Kul-wHB`, EN `13l1CwR2wrd1ZGVHBnW9PHwggdXL1mDC_`)* |
| 17 | **One Floor at a Time – Was Sugar Push wirklich ist (DE 1:44 / EN 1:47 Min.)** | `sugarpush.dance` | DE + EN (`voice_r18fhqhrm44a`, **`1,00×` ruhig/neugierig**, **Broadcast `-16,0 / -16,3 LUFS`**) + **`.de`/`.en`/`.pl`/`.fr.vtt`** | **v1 DE & EN erstellt, geprüft & im Drive abgelegt (28.12.2026, freie Hand, alle Invarianten)** | Drive `Google Voice Model`: **DE** MP4 `1ZJJGLMDpLrxW37M3eAL57iWda539Ajk9` (`104,07 s / 4,95 MB`), VTTs `de`/`en`/`pl`/`fr` (`1OnqB1ffte4HGtI3dJULMa2eCgTOxIXy5`, `1n3feOMLlQJT0ae3l4FZhZmkdVMWxkg4M`, `1W-942OxjfqOQdivVg8XOgsiwQMaQvrLI`, `1C7gR9kg2IR6R6E9qEVhGUtGxpeLVUdvN`), Poster `1X5jm8SJzW-4sTAuKqWlKD5UHKT_Nm8Qj` · **EN** MP4 `1iNKD0hotvQsk7z-uQXau-9y4V7hbkQy3` (`107,28 s / 5,01 MB`), VTTs `en`/`de`/`pl`/`fr` (`1lSvarNWfu1BabRgd3kGFOlwS14PYt2vz`, `1pKy0awjFQWCqHx2z02P3KJBFO9TRt1Ij`, `1saIJeI70lAsP4vF1PtvaVK6zWLUuRFYm`, `1bzxaItiMpTgrdTlcshHlttj800wfewZB`), Poster `1MbBaiXx36luzFWE7nGghCHFaebkT6htA` |
| 18 | **YouTube-Debüt-Trailer v7 (Final): Neue Kategoriefarben & Filter, Dot-Cursor, Polen-Zoom, Zürich-Timeline, Mantra-Outro & 5,5-s-Endkarte (EN 1:43 / DE 1:46 Min.)** | `sugarpush.dance` | EN + DE (`voice_r18fhqhrm44a`, **`1,00×` ruhig/neugierig**, **Broadcast `-16,2 / -16,4 LUFS`**, alle 14 Clips einzeln auf Glitches geprüft) + **`.en`/`.de`/`.pl`/`.fr.vtt`** | **v7 EN & DE erstellt & upload-bereit für `@sugarpushdance` (29.12.2026: alle 8 Live-Screencasts frisch auf dem aktuellen Filter-/Farbstand inkl. Zürich-Filterleisten-Einstieg `y=240`, `2.110` Events / `44` Ländern, pulsierendem Dot-Cursor & 5,5-s-Endkarte, `0 €` TTS)** | Drive **`videos`** (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`): **v7 EN (Kanal-Debüt)** MP4 `1_kGE3Vm-JJ7InOqO49uzy4RZaEcybDQJ` (`102,84 s / 8,20 MB`), Thumbnail PNG `1Mo94VpOCcdPXBcZdwmqooopE3u2nRrtM` (`302 KB`), VTTs `en`/`de`/`pl`/`fr` (`1XQkzK62O9w4Bn5ksi2cEI8QbhVs-kmBY`, `1QMiLDC_Q04-zcWGLi8lP4TCu4M9iPNFt`, `19MNrjeGxXWtJyuOYPxSJ3CBFTpYGarET`, `1D4Z8yJ5zC2AK6b2ZaOHHlWTrJXmnjfLJ`), Poster `1IoqaWpoYEOMcWBbwPVrE20CFeC4Hmtow` · **v7 DE** MP4 `1ViTY3qQWP5B1OoiiiHxOgSr_6xA6UMhg` (`105,67 s / 9,26 MB`), Thumbnail PNG `1un6oCbFVgvc-ZRcxjy7aSd5Pq9hGHvbi` (`331 KB`), VTTs `de`/`en`/`pl`/`fr` (`1S06LeNCvKMyYAfFlwwta7TfiOPq0X3M_`, `13lVAykb97EcTQDXLiWcJLvGesoN5Pww2`, `1yW2gWW9qgFjTXX3CELiJJSAd8lE3k0Wi`, `1rGsatkgq2ndkJNfLaOSZdZBVNiUgV4nD`), Poster `1IRCnTVnRfTUq07yW3nwj_qJhrhPm7cTr` · WAV-Backup (`Google Voice Model`): `1FwOtYJkkDke05La53svOaFRS4s8AHSpc` *(Archiv in `Google Voice Model`: v6 EN `1euOhm8kr4gKKGO9-IG-VLyzMfJL752nI`, DE `1exilImHq1sGC5sGxIIN1Dxf7itffgjk7` · v5 EN `1hPeWpyO21AAOQMX0rACDwFIYb_ARauJP`, DE `1VQcApMu5Z9y0CNyraYZvXU-zhoAHao7j` · v4 EN `1WlQH2DXjc9nWVJCkzKxJPRO_X1e8LxjJ`, DE `1kUPPkQfkwc7rh8dbf-Q-xOq43K_B5GvI` · v3–v1 s. `manifest-v7.json`)* |

---

## Skript #1: Plattform-Teaser „Kurz-Tour“ (`wcs-hannover.de`, v3 mit eigener Stimme)

* **Status:** **v3 DE erstellt, technisch/visuell/auditiv geprüft & im Google Drive abgelegt (26.12.2026)** — identisches Videomaterial & wortgleicher Sprechtext wie `wcs-hannover-teaser-v2.mp4`, neu vertont mit **eigener Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), warmem Stereo-Ambient-Piano/Pad-Bett (`Fmaj9 → Cmaj9 → Am9 → G6sus4`), **DE- & EN-Untertiteln** (`.de.vtt` + `.en.vtt`, je 15 Cues). Live auf `wcs-hannover.de` bleibt bis zum R2-Upload zunächst `wcs-hannover-teaser-v2.mp4`.
* **Encoding (Web-/iOS-Standard, behebt die `High@L5.0`-Altlast aus `v2`):** `1280×720`, 30 fps, `H.264 High @ Level 3.1` (`level=31`), `yuv420p`, `-crf 27`, Keyframes exakt alle 2 s (`-g 60 -keyint_min 60 -sc_threshold 0`), `-movflags +faststart` (`moov` bei Byte 36), `AAC Stereo 48 kHz (128 kbit/s)`, **`112,90 s` / `3.387 Frames` / `9,71 MB` (`10.178.921 Bytes`)**.
* **Drive-Ablage (`Google Voice Model`, Ordner-ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * MP4: `wcs-hannover-teaser-v3.mp4` (`168XEKVa0mubzXp9PqRX7dVPQmMTRpLVO`, `9,71 MB`)
  * DE-Untertitel: `wcs-hannover-teaser-v3.de.vtt` (`1ZWNxPLh7zgu8Xfe3hCB7zOLle6hc6UVP`, 15 Cues)
  * EN-Untertitel: `wcs-hannover-teaser-v3.en.vtt` (`1dZOpCUvHGQdx85zxBtw80g9WaCegY0AX`, 15 Cues)
  * Poster (WebP): `wcs-hannover-teaser-v3.webp` (`1qEF2KXLxCq68aNtF8vBca8pz0QNgXPYD`)
* **Generator-Skripte (versioniert im Repo):** `scripts/video/hannover-teaser-v3/` (`make_music.py`, `generate_tts.py`, `build_final.py`).
* **QA-Ergebnis (26.12.2026):** `ffprobe` (`High@L3.1`, `-g 60`, `+faststart`, 48 kHz Stereo), Frame-Stichproben (`0,5 s`, `45 s`, `111 s`) und Gemini-3.8-Flash-Audio-Check bestanden — alle 8 Kapitel schließen bündig ab (7× `1,00×`, `03_wsdc_pro` minimal `1,07×`), klare Aussprache von `wcs-hannover.de`, `WSDC`, `BPM-Zähler` & `West Coast Swing`, ausgewogenes Ducking.

### Exakter Sprechertext (8 Kapitel, identisch zu `v2`)

| # | Slot (`v3` platziert) | Sprechertext (DE) |
| :--- | :--- | :--- |
| **01** | `1,22–12,39 s` (`1,00×`) | „Du tanzt West Coast Swing – oder willst die Szene in Hannover und Europa auf einen Blick sehen? Schau auf wcs-hannover.de: dein zentraler Treffpunkt für deinen Tanzkalender.“ |
| **02** | `13,57–26,49 s` (`1,00×`) | „Finde alles aus deiner lokalen Szene an einem Ort: wöchentliche Kurse, offene Socials, Workshops und Partys. Filtere in Sekunden nach Kategorie und Entfernung – oder entdecke alles direkt auf der interaktiven Karte.“ |
| **03** | `27,36–40,83 s` (`1,069×`) | „Lust weiterzureisen? Schalte deutschlandweite Pro-Events und offizielle WSDC-Festivals in ganz Europa – oder sogar weltweit – dazu. Inklusive Pro-Lineup, Ticketstatus und direktem Anmeldelink.“ |
| **04** | `41,37–55,13 s` (`1,00×`) | „Für deine Jahresplanung hilft die Timeline mit automatischer Konflikterkennung. Ein Klick auf „Nur Konflikte“ zeigt konkurrierende Festivals, Workshops und Partys – praktisch für Tänzerinnen, Tänzer und Veranstalter.“ |
| **05** | `56,20–71,52 s` (`1,00×`) | „Du organisierst selbst ein Event oder hast einen neuen Termin entdeckt? Öffne „Veranstaltung melden“ und teil den Formularlink direkt in deiner Tanzgruppe – oder zieh einfach deinen Flyer rein. Alle Infos werden automatisch ausgelesen und in der Live-Vorschau angezeigt.“ |
| **06** | `73,95–86,08 s` (`1,00×`) | „Auch für internationale Gäste ideal: Oben rechts jederzeit zwischen Deutsch und Englisch wechseln. Nicht nur die Oberfläche schaltet um – auch lokale Eventbeschreibungen und Highlights in Hannover sind komplett übersetzt.“ |
| **07** | `88,19–99,99 s` (`1,00×`) | „Dazu praktische Alltags-Extras: Gefilterte Kalender direkt aufs Handy abonnieren, lokale Vereine und Tanzschulen vergleichen – oder deine Lieblingssongs live mit dem integrierten BPM-Zähler messen.“ |
| **08** | `100,88–111,12 s` (`1,00×`) | „Kostenlos, werbefrei und von der Community für die Community. Jetzt ausprobieren auf wcs-hannover.de. Wir sehen uns auf der Tanzfläche!“ |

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

---

## Skript #8: For Organizers v3 – Vom Event-Planer über die Pinnwand zum 1-Klick-Embed (ca. 80–90 s)

* **Status:** **v6 DE erstellt & visuell geprüft (25.12.2026, FOUC-frei + Light Mode + Großformat-Lightbox)** — Frame-0 Intro-Poster mit neuem Claim (`Every floor matters – from your hometown to global events.`) und Fußzeile (`Wartelisten schneller auflösen`), **Anwendung im hellen Theme ohne HTML-/Lade-Flackern**, **eigene Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), persönliche Begrüßung für Marc & Workshop-Gruß im Outro, *„Veranstaltern“* statt *„Organizern“*, englische `D-Town`-Aussprache (`Dee-Town` im TTS), Event-Planer (**Lokal `Aus`**, **Pro-Events `Aus`**, **WSDC `DE`**, Timeline-Scroll, Suche `D-Town` + **1,5 s warten**), `#board`-Hinweis zur Ticket-Umschreibung, `/de/for-organizers/` **`#embed-event-search` inkl. Dropdown `D-TOWNSWING 2027` klar im Bild (2 s warten)** → **`Midnight Swing` im Großformat** (`Liste` → `Nudge` → `Link` → schließen) → hoch zu WebAdmin, **1-Klick-Code-Kopie & Einfügen-Satz**. Web/iOS-Standard: `1280×720`, 30 fps, H.264 High @ L3.1 / `yuv420p` / `-g 60` / `+faststart` / AAC 48 kHz Stereo (**`147,57 s / 11,12 MB`**). Drive-Ordner `Google Voice Model`: MP4 `1AWQwupfyjv6fbN8iQIFR6NKL06EJeUP2`, VTT `1uAnwhio_9I1WOh-AZFJ2rb31gABag5jm`, Poster `1NyXBbZNZR2Zrj5BH-sjO6IL2oTP-DL0Z`. *(EN-Version folgt auf Freigabe.)*
* **Änderungswunsch (25.12.2026, neuer roter Faden & Screen-Ablauf):**
  1. **Start im Event-Planer** (`sugarpush.dance/de/planer/`, Light Mode, ohne HTML-/Lade-Flackern): **Lokal → `Aus`**, **Pro-Events → `Aus`**, **WSDC → `DE`** aktivieren → **Timeline** zeigen und kurz **runter- und wieder hochscrollen**.
  2. **Suche & Wechsel auf Event-Detailseite:** **`D-Town`** in die Suche eingeben → **1,5 Sekunden warten** → auf den **`D-TOWNSWING 2027`**-Eintrag klicken → **1–2 s** den Event-Kopf stehen lassen → runterscrollen zu **Warteliste & Tickets** (`#board`).
  3. **Interaktiver Filter-Check auf `#board`:** **`Alle`** (1–2 s) → **`Tickets`** (2–3 s) → **`Partner`** (2–3 s).
  4. **Organizer-Hook als Übergang:** *„Was hat das alles mit den Organizern zu tun – und wie können sie helfen, dass Teilnehmende die Funktion wirklich nutzen, um Wartelisten schneller aufzulösen?“*
  5. **Auf `/de/for-organizers/` live `D-Town` wählen & `Midnight Swing` im Großformat öffnen:** Auf `/de/for-organizers/` wechseln → **so scrollen, dass das Event-Suchfeld (`#embed-event-search`) inkl. erscheinendem Dropdown-Vorschlag gut sichtbar im Bild liegt** → **`D-Town`** sichtbar eintippen, **1–2 Sekunden warten**, damit das Suchergebnis klar erkennbar ist → **`D-TOWNSWING 2027`** anklicken → **soft runterscrollen** zu *„So könnte es auf eurer Website aussehen“* → **`Midnight Swing` anklicken**, um es im **Großformat (Lightbox)** zu öffnen.
  6. **3 Formate im Großformat → schließen → 1-Klick-Integration:** Im geöffneten Großformat zuerst die **Live-Ansicht mit der `Liste`**, dann **`Nudge`** und dann **`Link`** (jeweils mit passender Erklärung) zeigen → **Fenster wieder schließen** → hochscrollen zum Baukasten für den **WebAdmin-Hinweis & 1-Klick-Code-Kopie**.
* **Redaktionelle Entscheidung (24.12.2026):** **Kein Versprechen zu Preisgrenzen / „max. Originalpreis“** — wir haben keine Kontrollmöglichkeit über private Ticketabsprachen; Preis und Zahlung klären Tänzer:innen direkt untereinander (bzw. nach den Regeln des jeweiligen Events).
* **Brand:** `sugarpush.dance` · **Zielgruppe:** Event-Veranstalter:innen (Versand direkt per E-Mail, WhatsApp/DM)
* **Ton & Untertitel:** Fokus jetzt **DE** (EN-Texte bleiben synchron vorbereitet für spätere zweisprachige Ausgabe inkl. `.de.vtt` + `.en.vtt`).
* **Stimme:** Für die Neu-Produktion steht neben den Standard-Presets (`Aoede`, `Charon`) jetzt auch **Rolfs eigene replizierte Stimme `voice_r18fhqhrm44a`** (`gemini-3.8-flash-tts`) bereit.
* **Musik:** Einheitliches, lizenzfreies Ambient-Musikbett (`videos/shared/sugarpush-ambient-bed.wav` — im Intro & Outro präsenter, unter der Stimme dezent abgesenkt).
* **Encoding (Web/iOS-Standard):** `1280×720`, 30 fps, H.264 High @ Level 3.1, `yuv420p`, Keyframes alle 2 s (`-g 60 -keyint_min 60 -sc_threshold 0`), `-movflags +faststart`, AAC Stereo 48 kHz (128 kbit/s).

### Preview-Bild & festes Intro (Frame 0, ca. 0–4 s)
* **Layout (identisch zu den bestehenden Sugar-Push-Teasern):** Dunkler Nordic-Slate-Hintergrund (`#0F1A20`), quadratisches `sugarpush.dance`-Logo mit runden Ecken links oben, Teal-Akzentbalken (`#14B8A6`).
* **Claim unter `sugarpush.dance`:** `Every floor matters – from your hometown to global events.` *(nicht mehr das ältere „West Coast Swing · Europe & beyond“)*
* **Themen-Element (rechts):** Kompakte Mini-Vorschau des Baukastens (`Link · Nudge · Board`).
* **Titel:** `Für Veranstalter:innen` / `For Organizers`
* **Untertitel:** `Weniger Social-Media-Rauschen. Ein Snippet für eure Website.` / `Less social noise. One snippet for your site.`

### Szenen-, Screen- & Sprechertext-Entwurf (v3, Ziel: ca. 80–90 s)

| Zeit | Szene / Bildschirm-Aktion | Sprechertext & Untertitel (DE) | Sprechertext & Untertitel (EN) |
| :--- | :--- | :--- | :--- |
| **0–4 s** | **Festes Preview-Bild als Intro** (Logo, Titel, dezentes Board-/Snippet-Motiv, Musik-Intro) | „Hallo Marc, lange nicht gesehen! Willkommen bei sugarpush.dance – in gut einer Minute zeige ich dir, wie unser Event-Board dein Event spürbar entlastet und Wartelisten schneller auflöst.“ | „Hi Marc, long time no see! Welcome to sugarpush.dance – in just over a minute, here is how our event board takes pressure off your event and helps clear waitlists faster.“ |
| **4–16 s** | **Event-Planer (`sugarpush.dance/de/planer/`, Light Mode, ohne FOUC-Übergang):** **Lokal `Aus`**, **Pro-Events `Aus`**, **WSDC `DE`** → einmal **ruhig durch die Timeline runter- und wieder hochscrollen** | „Alles startet in unserem Event-Planer: Hier informieren sich Tänzerinnen und Tänzer über anstehende Events – sauber gefiltert, zum Beispiel nach WSDC-Events in Deutschland – und sind vielleicht auf der Suche nach einem Anmeldepartner oder wollen für ein bestimmtes Event ihr Ticket weitergeben, weil sie an dem Veranstaltungstag doch nicht können.“ | „It all starts in our event planner: here, dancers check out upcoming events – cleanly filtered, for example by WSDC events in Germany – and may be looking for a registration partner or wanting to pass on their ticket for an event they can no longer attend.“ |
| **16–24 s** | In die Suche **`D-Town`** eingeben → **1,5 s warten** → **`D-TOWNSWING 2027`** anklicken → auf der **Event-Detailseite 1–2 s kurz stehen bleiben**, damit Event-Kopf & Titel sichtbar sind | „Suchen sie zum Beispiel nach D-Town, landen sie direkt auf der Event-Detailseite – klar, aktuell und ohne Werbung.“ | „Search for D-Town, and they land straight on the event detail page – clear, up to date, and completely ad-free.“ |
| **24–38 s** | **Runterscrollen zu *Warteliste & Tickets* (`#board`)** → Filter **`Alle`** (1–2 s) → umschalten auf **`Tickets`** (2–3 s) → umschalten auf **`Partner`** (2–3 s) | „Weiter unten gibt es für jedes Event unsere ruhige Pinnwand für Warteliste und Tickets: Alle Einträge auf einen Blick – und mit einem Klick gefiltert nach Ticketweitergaben oder Partner-Suchen. Ohne Login und ohne öffentliche E-Mail-Adressen; alles Weitere klären die Teilnehmenden direkt untereinander. Im Falle einer Einigung bei einer Ticketweitergabe melden sich die Teilnehmenden beim Veranstalter, um das Ticket umschreiben zu lassen.“ | „Scroll down and each event has a calm waitlist and tickets board: everything at a glance – and one click to filter for ticket handovers or pair-up requests. No login, no public email addresses; dancers sort out the details directly with each other. If they agree on a ticket handover, they reach out to the organizer to have the ticket transferred.“ |
| **38–48 s** | **Kurzer Fokus auf der `#board`-Pinnwand** (Überleitung / Kernfrage) | „Ja – aber was hat das jetzt alles mit den Veranstaltern zu tun? Und wie könnt ihr als Veranstalterinnen und Veranstalter dazu beitragen, dass eure Teilnehmenden diese Funktion wirklich nutzen und sich Wartelisten schneller auflösen?“ | „So – what does all of this mean for organizers? And how can you help make sure your attendees actually use it, so waitlists clear faster?“ |
| **48–62 s** | **Wechsel auf `/de/for-organizers/` (Light Mode):** Im Baukasten **`D-Town`** eingeben → **2 s warten** → **`D-TOWNSWING 2027`** auswählen → **runterscrollen zu *„So könnte es auf eurer Website aussehen“*** → **`Midnight Swing` anklicken (Großformat/Lightbox öffnen)** | „Ganz einfach: Du wählst dein Event – hier D-Town – und kannst das Live-Board direkt in deine eigene Website integrieren. In der Großansicht starten wir mit der Live-Ansicht als volle Liste: Genau so sieht das mit D-Town im Header und der Warteliste-und-Tickets-Ansicht darunter aus.“ | „It’s simple: pick your event – here, D-Town – and embed the live board right into your own website. In full view, we start with the live list: this is how it looks with D-Town in the header and the waitlist & tickets view right below.“ |
| **62–82 s** | **Im geöffneten Großformat (`Midnight Swing`):** nacheinander **`Liste`** (Live-Ansicht) → **`Nudge`** (kompakte 1-Zeilen-Ansicht) → **`Link`** (0-Code-Link) zeigen → **Fenster schließen** → **hochscrollen zum Baukasten** (`WebAdmin`-Hinweis & **`Code kopieren`**) | „Wenn dir diese Ansicht für deine Veranstaltungswebsite zu groß ist, schaltest du einfach auf Nudge um – eine vereinfachte Einzeilen-Ansicht, die bei null Einträgen automatisch unsichtbar bleibt. Oder du nimmst schlicht den einfachen Link, ganz ohne Code, für deine Wartelisten-Mail oder FAQ. Dann schließt du das Fenster – und für die Einbindung sagst du einfach kurz deinem Webadministrator Bescheid: Er oder sie wählt dein Event und das passende Format, kopiert den Code mit einem Klick und fügt ihn in die Veranstaltungsseite ein.“ | „If that view feels too big for your event site, simply switch to Nudge – a compact one-line hint that auto-hides when empty. Or just use the simple link with zero code for your waitlist email or FAQ. Then close the preview – and to embed it, just tell your web admin: pick your event and format, copy the code in one click, and paste it into your event page.“ |
| **82–90 s** | Vertrauens-Kachel / kurzer Hinweis: *Kostenlos · Keine Cookies · 100 % Kontrolle bei dir* → **festes Outro** (`sugarpush.dance/de/for-organizers/`, Musikblend-out) | „Keine Gebühren, keine Cookies, keine Werbung – Bezahlung, Role-Balance und Umschreibung bleiben zu hundert Prozent bei dir. Jetzt ansehen auf sugarpush.dance/for-organizers – wir sehen uns auf der Tanzfläche oder in einem deiner tollen Workshops!“ | „No fees, no cookies, no ads – payment, role balance, and name transfers stay one hundred percent with you. Check it out at sugarpush.dance/for-organizers – see you on the dance floor, or in one of your great workshops!“ |

### Offene Punkte & gesammelte Änderungswünsche vor Neu-Generierung (v3)
* [x] Originalpreis-Garantie ersatzlos gestrichen (24.12.2026) — keine Zusage zu Preisgrenzen, die wir nicht kontrollieren können.
* [x] **Neuer Screen-Ablauf v4 umgesetzt (25.12.2026):** Planer (`WSDC` + `Deutschland`, hoch/runter scrollen) → Suche `D-Town` → `D-TOWNSWING 2027` Detailseite → `#board`-Filter (`Alle` → `Tickets` → `Partner`) → Veranstalter-Hook → `/de/for-organizers/` (**live `D-Town` suchen, 2 s warten, auswählen** → runterscrollen zu *„So könnte es auf eurer Website aussehen“* → **`Midnight Swing` im Großformat öffnen** → **`Liste`** → **`Nudge`** → **`Link`** → **Fenster schließen**) → hochscrollen → WebAdmin-Hinweis & 1-Klick-Code-Kopie.
* [x] **Wortwahl (25.12.2026):** In der Überleitungsfrage **„Veranstaltern“** statt „Organizern“.
* [x] **Helles Theme (Light Mode, 25.12.2026):** Anwendung selbst im hellen Theme aufnehmen (`/de/planer/`, Event-Detailseite, `/de/for-organizers/`). *(Intro-Poster & Outro-Card bleiben im dunklen Nordic-Slate-Markenlayout.)*
* [x] **Aussprache `D-Town` (25.12.2026):** **Englisch** aussprechen (*„Die-Town“* / `/ˈdiː.taʊn/`, gehört zur Marke Düsseldorf → `D-Town`; im TTS-Text phonetisch als *„Dee-Town“* gesteuert, in den Untertiteln bleibt sauber `D-Town`).
* [x] **Persönliche Begrüßung im Intro (25.12.2026):** *„Hallo Marc, lange nicht gesehen! Willkommen bei sugarpush.dance …“*
* [x] **Persönlicher Gruß im Outro (25.12.2026):** *„… wir sehen uns auf der Tanzfläche oder in einem deiner tollen Workshops!“*
* [x] **Event-Planer-Text & Umschreibungs-Hinweis umgesetzt (25.12.2026):** Anmeldepartner-Suche, Ticketweitergabe (falls man doch nicht kann) und Meldung beim Veranstalter zur Umschreibung.
* [x] **Intro-Bild Claim aktualisiert (25.12.2026):** Unter `sugarpush.dance` steht **`Every floor matters – from your hometown to global events.`** statt *„West Coast Swing · Europe & beyond“*.
* [x] **Intro-Bild Fußzeile angepasst (25.12.2026):** Unten steht nur noch **`Wartelisten schneller auflösen`** (ohne `D-TOWNSWING 2027`).
* [ ] Optional: Später EN-Version & generische Version ohne Marc/`D-TOWNSWING` erzeugen.

---

## Skript #9: Dynamischer Kalender-Feed – Community-Kalender live konfigurieren (max. 90 s)

* **Status:** **v1 DE erstellt, visuell geprüft & im Google Drive abgelegt (26.12.2026)** — Frame-0 Intro-Poster im festen Sugar-Push-Nordic-Slate-Layout (`Every floor matters – from your hometown to global events.`), Live-Aufnahme auf `https://sugarpush.dance/de/planer/` im hellen Theme (Light Mode), **eigene Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), warmes Stereo-Ambient-Piano/Pad-Musikbett (`Fmaj9 → Cmaj9 → Am9 → G6sus4`), Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ Level 3.1, `yuv420p`, `-g 60 -keyint_min 60 -sc_threshold 0`, `-movflags +faststart`, AAC Stereo 48 kHz / 128 kbit/s, **`86,06 s` / `2.582 Frames` / `6,63 MB`**).
* **Drive-Ablage (`Google Voice Model`, Ordner-ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * MP4: `sugarpush-calendar-feed-de.mp4` (`16c2BWK2-5sm9Tyq_tppJGDjW_K-p6C98`, `6,63 MB`)
  * Untertitel: `sugarpush-calendar-feed-de.de.vtt` (`1i-RPi7vDsdf5hBI8FkCjC2E3rNWvHJlI`, 13 Cues)
  * Poster: `sugarpush-calendar-feed-de-poster.webp` (`1h-bbWB0jIwTwN5SXZncw7DGSd14-at29`, `1280×720`)
* **Standort-Beispiel:** **Zürich (CH)** mit **≤ 100 km**, **`Pro-Events: Region`**, **`WSDC: Region`**, **`Keine Kurse`** → exakt **`83 Termine`** (`72 Partys` + `11 Workshops/Festivals`, `14 Städte`, `2 Länder`).
* **Aufgefallen beim Dreh (alle Punkte am 26.12.2026 behoben):**
  * ~~Im Live-Abo-Modal und im `X-WR-CALNAME` stand `Zuerich` statt `Zürich`~~ → **behoben** in `src/lib/dynamicFeed.ts`, `CalendarSubscribeModal.tsx` & `functions/api/feed.ics.ts` (Umlaute & aufgelöste Display-Labels).
  * ~~Das Standort-Dropdown (`PLANNER_HOME_CITY_COUNTRIES`) war auf `DE, AT, CH, NL` begrenzt~~ → **behoben (Option A, beide Brands)**: `getPlannerHomeCityOptions` enthält jetzt alle Städte mit Koordinaten; das doppelte Städte-Dropdown `#planner-city-filter` in Zeile 3 wurde entfernt.
  * ~~In der EN-Ansicht waren Watchlist/`Merkliste`/`Gemerkt`-Texte noch deutsch~~ → **behoben** in `PlannerFilterBar.tsx`, `WatchlistToolbar.tsx`, `EventCard.tsx` und `YearTimeline.tsx`.

### Szenen- & Sprechertext (DE, `81,46 s` Sprache / `86,06 s` gesamt)

| # | Zeit | Szene / Bildschirm-Aktion | Sprechertext (DE) |
| :--- | :--- | :--- | :--- |
| **01** | `0,50–11,55 s` | Festes Intro-Poster (`0,0–4,2 s`), sanfter Fade-out in `sugarpush.dance/de/planer/` (Light Mode) | „Hallo und willkommen bei Sugar Push! In gut einer Minute zeige ich dir, wie du dir deinen ganz eigenen, dynamischen Kalender-Feed zusammenstellst – ideal für dich selbst oder für deine lokale Community.“ |
| **02** | `11,90–24,12 s` | Highlight auf `#planner-filter-bar` & `#kalender-hero-subscribe-btn` | „Auf sugarpush.dance findest du jetzt nicht nur große Festivals, sondern auch Socials und Pro-Events in ganz Europa. Und das Beste: Jeder Filter im Event-Planer lässt sich direkt als Live-Kalender abonnieren.“ |
| **03** | `24,47–38,19 s` | Standort-Dropdown → **`Zürich`** tippen, kurz warten, auswählen → **`100 km`** klicken | „Nehmen wir als Beispiel einfach mal Zürich. Ich wähle Zürich als Standort und stelle den Umkreis auf hundert Kilometer ein – schon landen alle passenden Socials und Partys aus der Umgebung direkt im Planer.“ |
| **04** | `38,54–52,66 s` | Highlights auf `Pro-Events: Region`, `WSDC: Region`, `Keine Kurse` → Timeline runter- & wieder hochscrollen | „Pro-Events und WSDC-Events stehen ebenfalls auf Region, Kurse bleiben ausgeblendet. Mit einem Blick in die Timeline siehst du sofort dreiundachtzig Termine: von lokalen Socials bis zu großen Events in der Nähe.“ |
| **05** | `53,01–59,19 s` | Klick auf Tab **`Karte`** → Leaflet-Karte mit 100-km-Radius um Zürich (`27 Standorte im Fokus`) | „In der Kartenansicht erkennst du auf einen Blick, wie weit dein gewählter Umkreis reicht – über vierzehn Städte hinweg.“ |
| **06** | `59,54–74,90 s` | Klick auf **`#karte-hero-subscribe-btn`** → Modal öffnet sich → Highlight auf **`Aktuelle Filterauswahl abonnieren (LIVE)`** → Hover über Apple/Google → Klick auf **`URL kopieren`** (`✓ URL kopiert`) | „Jetzt ein Klick auf Kalender abonnieren – und ganz oben erscheint deine persönliche Live-Auswahl. Abonniere sie direkt in Apple Kalender oder Outlook, öffne sie in Google Kalender, oder kopiere die URL, um genau diesen Kalender in deiner Gruppe zu teilen.“ |
| **07** | `75,25–84,06 s` | Akkordeon *„Wie oft aktualisiert sich der abonnierte Kalender?“* → Crossfade auf **Outro-Card** (`sugarpush.dance/de/planer/`) | „Neue oder geänderte Termine aktualisieren sich ganz automatisch. Kostenlos und ohne Login – probier es einfach aus auf sugarpush.dance!“ |

### Offene Punkte / Nächste Schritte
* [ ] Feedback zu Timing, Beispielstadt (Zürich), Schnitt & Tonspur einholen.
* [ ] Optional: EN-Version mit `.en.vtt` produzieren (z. B. nach Erweiterung von `PLANNER_HOME_CITY_COUNTRIES` auf weitere EU-Länder oder ebenfalls mit Zürich).

---

## Skript #10: Persönliches Partnerschafts- & Pitch-Video für Marc Heldt (DE, ~3:33 Min.)

* **Status:** **v2 DE erstellt, visuell geprüft & im Google Drive abgelegt (26.12.2026)** — Frame-0 Intro-Poster im festen Sugar-Push-Nordic-Slate-Layout (*„Persönlich für Marc Heldt · Gemeinsam WCS weiterdenken“*), **eigene Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`, Stil: *energetisch, begeistert, unternehmerisch, warm*), warmes Stereo-Ambient-Piano/Pad-Bett (`Fmaj9 → Cmaj9 → Am9 → G6sus4`), **Top 5 Monetarisierungs-Ideen + datenbasiertes Businessplan-Szenario (Europa & Weltweit)** + 5 Live-Demo-Aufnahmen auf `sugarpush.dance` (Light Mode), Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ Level 3.1, `yuv420p`, `-g 60 -keyint_min 60 -sc_threshold 0`, `-movflags +faststart`, AAC Stereo 48 kHz / 128 kbit/s, **`259,61 s` / `4:19 Min.` / `7.789 Frames` / `19,51 MB`**).
* **Drive-Ablage (`Google Voice Model`, Ordner-ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * **v2 (aktuell):** MP4 `sugarpush-pitch-marc-heldt-v2-de.mp4` (`17lvzSPPUp0_8GB6OKt0qSQq5pyz4VKOt`, `19,51 MB`), VTT `sugarpush-pitch-marc-heldt-v2-de.de.vtt` (`1sl7YfCJTdZvcbUjAdZ3HKqlWxfC4NQk9`, 31 Cues), Poster `sugarpush-pitch-marc-heldt-v2-de-poster.webp` (`1XmQyIjd6XqV0rRWT8Lvt8bz2Njn19I0x`, `1280×720`)
  * *v1 (vorherige Kurzfassung, `3:33 Min.`):* MP4 `1LM0taz73Q5H1RI920t0McU1p1AtZTV__`, VTT `1hSuCui9EAG0RoA5fUZEHVaKXSnHr0LYB`, Poster `1WXpUV0VbyN10rTbddNyn0wNha9SOs8NJ`
* **Generator-Skripte (versioniert im Repo):** `scripts/video/pitch-marc-heldt/` (`generate_tts.py`, `generate_tts_v2.py`, `render_slides.mjs`, `render_slides_v2.mjs`, `record_clips.mjs`, `build_final.py`, `build_final_v2.py`).
* **Recherchierte Fakten (Marc Heldt, Düsseldorf):**
  * Seit 2010 im West Coast Swing; 2013 als einer der ersten Europäer in den USA zertifiziert zum **WCS-Fachtanzlehrer (GSDTA by Skippy Blair)** & **Master Instructor (Global PDIA by Michael Kiehm)**.
  * Bildet im Auftrag des **ADTV** & **TNW** neue WCS-Tanzlehrende aus (DACH-weite Multiplikator-Wirkung).
  * **US Open Champion 2023** (Masters Routine), **3. Platz US Open 2024** (Sophisticated Routine mit Sarah Latton), **WSDC All-Star**.
  * Event Director: **D-TOWNSWING 2027 (WSDC)**, **OsterSwingDing 2027**, **Workshopfestival Düsseldorf 2027** (plus Wochenenden in Hannover, Hameln, Leipzig, *SwingVester*, *Symphony Swing*).
  * Live-Plattform-Zahlen (Stand 26.12.2026): **831 aktive Events** in **34 Ländern** (**Europa:** `78 WSDC · 58 Pro · 489 Socials`; **Weltweit:** `168 WSDC · 61 Pro · 831 Events`; Top: **300 DE**, **77 CH**, **76 FR**, **46 GB**, **17 AT**).
* **Top 5 Monetarisierungs-Ideen (Ausblick für das neue Jahr):**
  1. **Automatische Wartelisten & Umschreibung** (direkt ab Pinnwand, null E-Mail-Pingpong) — z. B. **2–3 € / Transfer**
  2. **Ticketing & Event-Suite (Haupthebel):** Registrierung, Rollen-Balance, Zahlung & Check-in — **1–2 %** statt 4–6 % (oder **19–49 €** Pauschale)
  3. **Featured-Slots & Promo-Pakete** im Planer & Digest — **29–79 € / Event**
  4. **Pro- & Trainer-Hub** (250 Profile schon live: Tour-Kalender, Buchungsanfragen, Showreel) — **9 € / Monat**
  5. **Kontext-Affiliate ohne Banner-Werbung** (Bahn, Hotel, Tanzreisen auf Event-Detailseiten)
* **Businessplan-Umsatzszenarien (pro Jahr, konservative Modellrechnung):**
  * **Szenario A – Europa:** **`40 – 100 T€ / Jahr`** (konservativ ~60 größere Events × Ø 250 Tickets × 2 € ≈ **30 T€** + externe Transfers **~8 T€** + Featured **~2,4 T€** + 40 Pro-Profile **~4,3 T€**; bei ~60 % Marktanteil **75–100 T€ / Jahr**).
  * **Szenario B – Weltweit:** **`85 – 250 T€ / Jahr`** (konservativ ~90 Events × Ø 350 Tickets × 2 € ≈ **63 T€** + Transfers/Pro/Promo **~25 T€**; Wachstumsziel ~50 % WSDC/Pro: **180–250 T€+ / Jahr** bei nur **~5–10 % IT-/Infrastrukturkosten**).
  * **Kernaussage:** Reine Pauschalen (10–20 €) decken kaum mehr als Serverkosten (~2 T€) – **der echte Hebel** ist faires Ticketing & automatische Warteliste.

### Szenen- & Sprechertext v2 (`253,16 s` Sprache / `259,61 s` gesamt)

| # | Kapitel | Bild / Live-Demo | Sprechertext (DE) |
| :--- | :--- | :--- | :--- |
| **01** | `01_intro` (`14,41 s`) | `intro.png` (*Persönlich für Marc Heldt*) | „Hallo Marc! Schön, dass du dir kurz Zeit nimmst. Du hast Interesse bekundet, bei Sugar Push vielleicht sogar als Partner einzusteigen – und genau dafür habe ich dir dieses kurze Video gemacht: mit Energie, mit echten Live-Zahlen und mit einem Ausblick, wohin wir das zusammen bringen können!“ |
| **02** | `02_why_marc` (`28,63 s`) | `slide_marc.png` (*Ein Pionier für DE & DACH*) | „Warum spreche ich überhaupt mit dir? Ganz einfach: Wenn man in Deutschland, in der DACH-Region und weit darüber hinaus auf West Coast Swing schaut, kommt man an dir nicht vorbei. Seit 2010, als einer der ersten Europäer mit GSDTA- und Global-PDIA-Master-Zertifizierung, hast du über den ADTV, über deine Tanzschule und deine Events diesen Tanz hier mit aufgebaut. Und als US Open Champion 2023 stehst du selbst auf den größten Bühnen der Welt.“ |
| **03** | `03_map` (`20,06 s`) | Live: `sugarpush.dance/de/weltkarte/` | „Und das sieht man direkt in unseren Daten! Auf sugarpush.dance haben wir heute 831 aktive Events in 34 Ländern – davon 300 allein in Deutschland, 77 in der Schweiz, dazu Österreich, Frankreich, Großbritannien und ganz Europa. Überall da, wo West Coast Swing bei uns boomt, steckt auch deine Aufbauarbeit drin.“ |
| **04** | `04_overview` (`18,29 s`) | Live: `sugarpush.dance/de/` | „Sugar Push bringt all das an einem einzigen, ruhigen und werbefreien Ort zusammen: fast 500 Socials und Partys, über 60 Pro-Events und 168 WSDC-Festivals weltweit – ohne Account-Zwang, zweisprachig auf Deutsch und Englisch, von Tänzern für Tänzer.“ |
| **05** | `05_profile` (`15,26 s`) | Live: `sugarpush.dance/de/pros/marc-heldt/` | „Schau dir an, wie das für dich persönlich aussieht: Du hast längst dein eigenes Pro-Profil auf Sugar Push – mit deinen Events von D-TOWNSWING und dem OsterSwingDing in Düsseldorf über dein Workshopfestival bis hin zu deinen Wochenenden in Hannover, Hameln und Leipzig.“ |
| **06** | `06_planner` (`19,40 s`) | Live: `sugarpush.dance/de/planer/` + Abo-Modal | „Für Tänzerinnen und Tänzer machen wir die Jahresplanung super leicht: Im Event-Planer filtern sie mit einem Klick nach ihrem Standort, Umkreis, Pro-Events oder WSDC-Festivals – sehen Überschneidungen sofort in der Timeline und abonnieren sich genau diese Auswahl als dynamischen Live-Kalender direkt in Apple, Google oder Outlook.“ |
| **07** | `07_organizers` (`18,97 s`) | Live: `sugarpush.dance/de/for-organizers/` | „Und für Veranstalter – wie dich bei D-TOWNSWING – läuft auf jeder Event-Seite unsere ruhige Pinnwand für Tickets und Partner-Suchen. Mit dem Baukasten bindest du genau dieses Live-Board per Ein-Klick-Snippet direkt in deine eigene Website ein – als volle Liste, kompakten Nudge oder einfachen Link.“ |
| **08** | `08_top5` (`53,35 s`) | `slide_top5.png` (*Top 5 Ideen*) | „Jetzt die spannende Frage, die dich sicher genauso interessiert: Wie machen wir daraus ein faires, tragfähiges Geschäftsmodell? Hier sind meine Top 5 Ideen als Diskussionsgrundlage: Erstens, automatische Wartelisten und Ticket-Umschreibung – direkt aus unserer Pinnwand heraus, null E-Mail-Pingpong mehr, für 2–3 € pro Transfer. Zweitens, der größte Hebel: faires Ticketing & Event-Suite mit Rollen-Balance und Check-in – für 1–2 % Servicegebühr statt der üblichen 4–6 %, oder als Pauschale. Drittens, klar markierte Featured-Slots für Festivals und Tanzreisen. Viertens, unser Pro-Hub mit Premium-Profilen für 9 €/Monat – 250 Pros sind schon live! Und fünftens, dezente Reise- und Hotel-Partner ohne klassische Banner-Werbung.“ |
| **09** | `09_bizplan` (`49,74 s`) | `slide_bizplan.png` (*Businessplan Europa & Weltweit*) | „Und was heißt das konkret in Zahlen? Schau auf unsere echten Live-Daten: Allein in Europa haben wir heute 78 WSDC-Festivals und 58 Pro-Events – weltweit schon 168 WSDC-Events! Eine reine Pauschale von 10–20 € deckt kaum mehr als die Serverkosten. Der echte Hebel ist das Ticketing plus Wartelisten: In Europa kommen wir schon konservativ – mit rund 60 größeren Events, Transfers, Promos und 40 Pro-Profilen – auf 40–50.000 € im Jahr, bei stärkerer Verbreitung auf bis zu 100.000 €! Und weltweit liegen die Szenarien – je nach Marktanteil – realistisch zwischen 85.000 € und 250.000 € jährlich, bei extrem schlanken Infrastrukturkosten von nur rund 5–10 %. Alles transparent gerechnet – und genau das können wir im neuen Jahr zusammen scharfstellen!“ |
| **10** | `10_outro` (`21,50 s`) | `outro.png` (*Lass uns im neuen Jahr sprechen, Marc!*) | „Stell dir vor, was passiert, wenn deine Reichweite, dein Netzwerk und deine Erfahrung auf diese Plattform treffen! Ich habe richtig Lust drauf, das gemeinsam groß zu machen. Mach deine aktuellen Termine erst mal entspannt fertig – und im neuen Jahr sprechen wir in Ruhe darüber, wie eine Partnerschaft konkret aussehen kann. Bis ganz bald, Marc!“ |

### Abstimmungen & offene Punkte
* [x] v2 mit Top 5 Ideen & datenbasiertem Businessplan (Europa & Weltweit) erstellt, geprüft & in Drive hochgeladen (26.12.2026).
* [ ] Feedback einholen & nach dem Gespräch im neuen Jahr Ergebnisse hier fortschreiben.

---

## Skript #11: The Making of Sugar Push – Ein Videotagebuch (v1 DE: 6:31 Min. · v1 EN: 6:25 Min.)

* **Status:** **v1 DE & v1 EN erstellt, visuell geprüft & im Google Drive abgelegt (26.12.2026)** — Frame-0 Intro-Poster im festen Sugar-Push-Nordic-Slate-Layout (*„The Making of Sugar Push“* inkl. Ursprungs-Badge `wcs-hannover.de`), jeweils 6 maßgeschneiderte Folien (DE bzw. EN) mit Inline-SVG-Icons in Markenfarben (ohne System-Emojis) + 5 FOUC-freie Live-Demo-Aufnahmen im hellen Theme (Light Mode, DE- bzw. EN-URLs), **eigene Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), warmes Stereo-Ambient-Piano/Pad-Bett (`Fmaj9 → Cmaj9 → Am9 → G6sus4`), **zweisprachige Untertitel (`.de.vtt` & `.en.vtt` für jede Fassung)**, Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ Level 3.1, `yuv420p`, `-g 60 -keyint_min 60 -sc_threshold 0`, `-movflags +faststart`, AAC Stereo 48 kHz / 128 kbit/s).
  * **v1 DE:** `391,20 s` / `6:31 Min.` / `11.736 Frames` / `29,10 MB` (`384,33 s` Sprache)
  * **v1 EN:** `384,93 s` / `6:25 Min.` / `11.548 Frames` / `27,05 MB` (`378,08 s` Sprache)
* **Drive-Ablage (`Google Voice Model`, Ordner-ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`, alle bisherigen Versionen vollständig erhalten):**
  * **v1 DE:** MP4 `sugarpush-making-of-v1-de.mp4` (`1gDD1MrN5kkJsTdwAcvwEhvipcC3jx-ND`, `29,10 MB`), DE-VTT `1V18T-u09a3Y8TagxnAEX25Q95r0g7jGH` (48 Cues), EN-VTT `1_3JwV23qMYLKYbF1eKQPDnFBnrlxQHi5` (46 Cues), Poster `1oRbu0RqZkMTISEMcL2JkimlcXRKN1whX` (`50,1 KB`)
  * **v1 EN:** MP4 `sugarpush-making-of-v1-en.mp4` (`13N0GmhdneLFJz2wMgf5ymA0DtIvQvRNd`, `27,05 MB`), EN-VTT `1sokkO7GQa0I3K3wyb7BHz3WJf1Q92_x9` (46 Cues), DE-VTT `1Ym7DN0QKkZ4PVPrf-UfmB8xOPBD4MEt9` (48 Cues), Poster `1yAdk9bbns3ckpW2ft73lqqKRuZ240h1P` (`49,8 KB`)
* **Generator-Skripte (versioniert im Repo):** `scripts/video/making-of-sugarpush/` — **DE:** `make_music.py`, `generate_tts.py`, `render_slides.mjs`, `record_clips.mjs`, `build_final.py` · **EN:** `generate_tts_en.py`, `render_slides_en.mjs`, `record_clips_en.mjs`, `build_final_en.py`.
* **Verifizierte Live-Zahlen zum Drehzeitpunkt (26.12.2026):**
  * **Ursprung (`13.12.2026`, `6e2dc72`):** Single-File-SPA (`index.html`, ~`6.360` Zeilen / ~`350 KB`, Tailwind Play-CDN, Google-Sheet-Live-Fetch, Browser-Geocoding, `1` Sitemap-URL, ~`185` Termine).
  * **Entwicklung (`13.–26.12.2026`):** **`14 Tage`**, **`1.030 Commits`**, **`29` SQL-Migrationen** in Cloudflare D1 (0 € Free Tier), **`18+` autonome Radar-Automations** + Run-Analytics & Feedback.
  * **Datenbestand (`26.12.2026`):** **`928 aktive Termine`** (`728` Events + `200` strukturierte Kurse in `courses.json`), **`34 Länder`**, **`281 Städte`**, **`489` Socials & Partys**, **`168` WSDC-Festivals weltweit**, **`61` Pro-Events**, **`268` Pros** (**`51` kuratierte Pro-Profile**), **`100 % DE/EN übersetzt`**.
  * **SEO & Split-Indexing:** Von **`1` URL** → **`1.650+` URLs in Live-`sitemap.xml`**, **`641` Seiten in Google Search Console indiziert**.

### Szenen- & Sprechertext v1 (`384,33 s` Sprache / `391,20 s` gesamt)

| # | Kapitel | Bild / Live-Demo | Sprechertext (DE) | Untertitel (EN) |
| :--- | :--- | :--- | :--- | :--- |
| **01** | `01_intro` (`25,33 s`) | `intro.png` (*The Making of Sugar Push*) | „Hallo zusammen! Willkommen zu einem kleinen Videotagebuch: The Making of Sugar Push. In den nächsten rund 5 Minuten nehme ich dich mit auf eine ziemlich verrückte Reise – vom ersten Single-Page-App-Prototypen für West Coast Swing Hannover bis zu einer europäischen und weltweiten Plattform mit 928 aktiven Terminen in 34 Ländern – gebaut in nur 14 Tagen und 1.030 Commits.“ | „Hi everyone! Welcome to a short video diary: The Making of Sugar Push. Over the next ~5 minutes, I'll take you on a wild journey – from the first single-page app prototype for West Coast Swing Hannover to a European and global platform with 928 active events across 34 countries – built in just 14 days and 1,030 commits.“ |
| **02** | `02_origin_spa` (`30,59 s`) | `slide_origin.png` (*Von `index.html` zur Multi-Brand-Plattform*) | „Angefangen hat alles am 13. Dezember ganz pragmatisch – für unsere eigene Szene in Hannover. Eine einzige index.html-Datei, die in kurzer Zeit auf 6.360 Zeilen angewachsen ist! Daten direkt live aus einem Google Sheet geladen, Styling über ein Play-CDN, Adressen erst im Browser geokodiert. Es hat funktioniert – aber jeder Besucher musste warten, und die Datei wurde immer schwerer pflegbar. Genau da fiel die Entscheidung für v2.“ | „It all started pragmatically on December 13 – for our own local scene in Hannover. A single index.html file that quickly grew to 6,360 lines! Data loaded live from a Google Sheet, styling via a Play CDN, addresses geocoded in the browser. It worked – but every visitor had to wait, and the file got harder to maintain. That's when we decided to build v2.“ |
| **03** | `03_hannover_live` (`29,44 s`) | Live: `www.wcs-hannover.de` (Light Mode) | „Mit v2 haben wir die komplette Architektur aufgeräumt: Vite, Preact, TypeScript und Tailwind, lokale Leaflet-Karten und ein automatischer 4-Stunden-Sync für fertige JSON-Daten. Plötzlich lud wcs-hannover.de blitzschnell – mit Umkreissuche, Karte, Kalender, Veranstalter-Vergleich und integriertem BPM-Zähler. Und schnell war klar: Was in Hannover unter dem Motto „Learn global, Share local“ funktioniert, löst genau dasselbe Problem in ganz Europa.“ | „With v2, we rebuilt the architecture cleanly: Vite, Preact, TypeScript, Tailwind, local Leaflet maps, and an automatic 4-hour sync producing static JSON. Suddenly wcs-hannover.de loaded in a flash – with radius search, map, calendar, organizer comparison, and a built-in BPM counter. And it quickly became clear: what works in Hannover under 'Learn global, Share local' solves the exact same problem across Europe.“ |
| **04** | `04_data_evolution` (`56,77 s`) | `slide_data_growth.png` (*185 → 531 → 928 Termine*) | „Das eigentliche Herzstück der letzten zwei Wochen war aber nicht nur der Code – sondern die systematische Verdichtung unseres Datenbestandes. Gestartet sind wir mit rund 185 Terminen in einem immer breiter werdenden Google Sheet. Am 18. Dezember kam der Befreiungsschlag: Umzug auf Cloudflare D1 – serverlose SQL-Datenbank im kostenlosen Free Tier, inzwischen mit 29 sauberen Migrationen und einer eigenen zweisprachigen Admin-Konsole. Darüber laufen heute über 18 autonome Radar-Automations: ein täglicher Regional-Radar, 10 rotierende Europa-Social-Cluster, WSDC weltweit, Pro-Event-Rotationen, ein wöchentlicher Seeding-Worker, ein deutscher Kurs-Radar und regelmäßige Qualitäts-Checks – alles gemessen über eigene Run-Analytics. Und jeder einzelne Eintrag wird automatisch ins Englische übersetzt – 100 % zweisprachig!“ | „The true heart of the past two weeks wasn't just the code – it was systematically deepening and refining our dataset. We started with around 185 events in an ever-wider Google Sheet. On December 18 came the breakthrough: migrating to Cloudflare D1 – a serverless SQL database on the free tier, now at 29 clean migrations with our own bilingual admin console. Today, 18+ autonomous radar automations keep it fresh: a daily regional radar, 10 rotating European social clusters, global WSDC, Pro event rotations, a weekly seeding worker, a German course radar, and regular QA checks – all tracked via Run Analytics. And every single entry is translated into English – 100% bilingual!“ |
| **05** | `05_worldmap_live` (`30,82 s`) | Live: `sugarpush.dance/de/weltkarte/` (Light Mode) | „Das Ergebnis siehst du hier live auf der Weltkarte von sugarpush.dance: Von 185 über 531 auf heute 928 aktive Termine in 34 Ländern und 281 Städten! 489 offene Socials & Partys, 168 WSDC-Festivals weltweit, 61 Pro-Events und 200 strukturierte Kurse – technisch sauber getrennt geladen, damit die Seite auch mobil rasend schnell bleibt.“ | „You can see the result live here on the sugarpush.dance world map: from 185 to 531 to 928 active listings today across 34 countries and 281 cities! 489 open socials & parties, 168 global WSDC festivals, 61 Pro events, and 200 structured classes – cleanly lazy-loaded so the site stays lightning fast on mobile.“ |
| **06** | `06_seo_split` (`53,69 s`) | `slide_seo.png` (*Split-Indexing & GSC*) | „Genauso konsequent haben wir die Suchmaschinen-Optimierung gedacht. Am Anfang stand genau 1 einzige URL in der Sitemap. Mit der v3-SEO-Offensive generiert jeder Build vollautomatisch eigene statische Detailseiten für jedes Event – mit komplettem DanceEvent-Schema inklusive Zeitzone, Geo-Koordinaten und individuellen Vorschaubildern. Besonders stolz bin ich auf unser Multi-Brand-Split-Indexing: Beide Marken entstehen aus derselben Codebasis – ohne sich bei Google zu kannibalisieren. wcs-hannover.de behält die kanonische Hoheit für Hannover und ≤ 175 km; sugarpush.dance übernimmt international auf Englisch und Deutsch. Das Ergebnis wenige Tage nach dem Soft Launch: über 1.650 URLs in der Live-Sitemap – und bereits 641 Seiten in der Google Search Console indiziert!“ | „We took the same disciplined approach to SEO. At first, there was just 1 single URL in the sitemap. With our v3 SEO offensive, every build automatically generates static detail pages for every event – with complete DanceEvent schema including timezones, geo-coordinates, and custom social preview images. I'm especially proud of our multi-brand split-indexing: both brands build from the exact same codebase without cannibalizing each other on Google. wcs-hannover.de stays canonical for Hannover & ≤ 175 km; sugarpush.dance owns international English & German search. Just days after soft launch: 1,650+ URLs in the live sitemap – and 641 pages already indexed in Google Search Console!“ |
| **07** | `07_usps_planner` (`31,78 s`) | Live: `sugarpush.dance/de/planer/` + Abo-Modal | „Neben Daten und SEO ging es uns immer um echte Alleinstellungsmerkmale, die Tänzerinnen und Tänzern wirklich Zeit sparen. Im Event-Planer erkennst du Termin-Überschneidungen auf einen Blick, merkst dir deine Saison ohne Account – und abonnierst jede beliebige Filter-Kombination mit einem Klick als dynamischen Live-Kalender in Apple, Google oder Outlook. Dazu kommen der 1-Klick-WhatsApp-Text für lokale Gruppen und ein KI-Flyer-Upload, der Termine in Sekunden ausliest.“ | „Beyond data and SEO, our focus has always been genuine USPs that save dancers real time. In the Event Planner, you spot schedule conflicts at a glance, bookmark your season without an account – and subscribe to any filter combination as a live dynamic calendar in Apple, Google, or Outlook. Plus a 1-click WhatsApp digest for local groups and AI flyer upload that extracts event details in seconds.“ |
| **08** | `08_usps_board_pros` (`38,28 s`) | Live: `sugarpush.dance/de/for-organizers/` (Light Mode) | „Und auch für Veranstalter haben wir weitergedacht: Auf jeder Event-Seite läuft unsere ruhige Pinnwand für Wartelisten, Ticket-Weitergaben und – mit einem kleinen Augenzwinkern – „Social & Anschluss“, inklusive würfelbarer WCS-Fantasienamen wie Playful Coaster. Wer weiß, vielleicht wird Sugar Push ja sogar mal versehentlich zur Partnervermittlung! Veranstalter binden dieses Live-Board per 1-Klick-Snippet direkt in ihre eigene Website ein – als Liste, kompakten Nudge oder einfachen Link. Komplett kostenlos, ohne Cookies, ohne Werbung und ohne Account-Zwang.“ | „And we thought ahead for organizers too: every event page features our calm board for waitlists, ticket handovers, and – with a wink – Social & Hangouts, complete with dice-rolled WCS nicknames like Playful Coaster. Who knows, Sugar Push might even accidentally play matchmaker one day! Organizers embed this live board onto their own site with a 1-click snippet – as a full list, compact nudge, or simple link. Completely free, zero cookies, zero ads, and no login required.“ |
| **09** | `09_pros_live` (`18,74 s`) | Live: `sugarpush.dance/de/pros/` (Light Mode) | „Auch das Pro- & Trainer-Radar wächst jede Woche weiter: 268 Pros sind schon über ihre Events verknüpft, 51 kuratierte Profile bereits live. Und mit der Idee unserer Community Heroes wollen wir genau die Menschen sichtbar feiern, die Woche für Woche ehrenamtlich die Tanzflächen am Laufen halten.“ | „Our Pro & Teacher Radar grows every week too: 268 pros are already linked through their events, with 51 curated profiles live. And with our Community Heroes vision, we want to visibly celebrate the volunteers who keep dance floors alive week after week.“ |
| **10** | `10_honest_opinion` (`53,31 s`) | `slide_opinion.png` (*Ehrliches Fazit des KI-Co-Piloten*) | „Zum Schluss noch ein ehrlicher Blick von außen – die ungefilterte Meinung meines KI-Co-Piloten Antigravity, der jede Zeile dieses Projekts mitgebaut hat. Vier Dinge stechen heraus: 1. Fast jedes Feature löst ein echtes Problem auf der Tanzfläche statt bloßer Technik-Spielerei. 2. Die Architektur-Disziplin – 1.030 Commits, Tests, sauberes Split-Indexing und 0 € Kostenfalle. 3. Der eigentliche Schatz ist nicht der Code, sondern die verdichtete, zweisprachige Datenbasis samt werbefreier Haltung. 4. Ehrlich nach vorn: Technik und Daten sind meilenweit voraus – jetzt zählt echte Sichtbarkeit, Veranstalter-Embeds, Partnerschaften und die ersten echten Pinnwand-Matches!“ | „Finally, an honest outside perspective – the unfiltered opinion of my AI co-pilot Antigravity, who helped build every line of this project. Four things stand out: 1. Almost every feature solves a real dance-floor pain point rather than tech for tech's sake. 2. Engineering discipline – 1,030 commits, automated tests, clean split-indexing, and zero cost traps. 3. The real treasure isn't the code, it's this rich bilingual dataset combined with an ad-free ethos. 4. Honestly looking ahead: tech and data are miles ahead now – the next big leap is real-world adoption, organizer embeds, partnerships, and those first real board matches!“ |
| **11** | `11_outro` (`15,58 s`) | `outro.png` (*Das war erst Kapitel 1*) | „Was für eine Reise in gerade einmal zwei Wochen – und gefühlt war das erst Kapitel eins. Danke fürs Zuschauen, danke an alle, die West Coast Swing überall lebendig halten. Every floor matters – from your hometown to global events. Wir sehen uns auf der Tanzfläche!“ | „What a journey in just two weeks – and it feels like only chapter one. Thanks for watching, and thank you to everyone keeping West Coast Swing alive everywhere. Every floor matters – from your hometown to global events. See you on the dance floor!“ |

### Abstimmungen & offene Punkte
* [x] v1 DE mit eigener Stimme (`voice_r18fhqhrm44a`), 6 Folien, 5 Live-Clips, DE/EN-Untertiteln & WebP-Poster erstellt, technisch/visuell geprüft & im Drive abgelegt (26.12.2026).
* [x] v1 EN mit eigener Stimme (`voice_r18fhqhrm44a`), 6 EN-Folien, 5 EN-Live-Clips (`wcs-hannover.de/en/`, `world-map/`, `planner/`, `for-organizers/`, `pros/`), EN/DE-Untertiteln & WebP-Poster erstellt, technisch/visuell geprüft & im Drive abgelegt (26.12.2026). *(EN-Sprachlängen: `01` 28,62 s · `02` 32,19 s · `03` 29,96 s · `04` 50,70 s · `05` 32,26 s · `06` 55,39 s · `07` 30,28 s · `08` 36,25 s · `09` 16,55 s · `10` 48,39 s · `11` 17,49 s.)*
* [x] Reproduzierbare Generator-Skripte (DE & EN) unter `scripts/video/making-of-sugarpush/` ins Repo gelegt & dokumentiert.
* [x] v2 DE & EN erstellt, geprüft & als neue Version im Drive abgelegt (27.12.2026).

### v2 – Edition v5.0 (27.12.2026 · DE: 6:48 Min. · EN: 6:14 Min.)

* **Status:** **v2 DE & v2 EN erstellt, technisch/visuell geprüft & als NEUE Version im Google Drive abgelegt (27.12.2026, bestehende `v1`-Dateien vollständig erhalten)** — Frame-0 Intro-Poster im festen Sugar-Push-Nordic-Slate-Layout (*„The Making of Sugar Push v2 · Edition v5.0“*), jeweils 8 maßgeschneiderte Folien (DE bzw. EN) mit Inline-SVG-Icons in Markenfarben (ohne System-Emojis) + 4 FOUC-freie Live-Demo-Aufnahmen im hellen Theme (Weltkarte, `sugarpush.dance/pl/`, Pros, Planer; Umami/Analytics bei Aufnahme geblockt), **eigene Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), warmes Stereo-Ambient-Piano/Pad-Bett (`Fmaj9 → Cmaj9 → Am9 → G6sus4`), **zweisprachige Untertitel (`.de.vtt` & `.en.vtt` für jede Fassung)**, Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ Level 3.1, `yuv420p`, `-g 60 -keyint_min 60 -sc_threshold 0`, `-movflags +faststart`, AAC Stereo 48 kHz / 128 kbit/s).
  * **v2 DE:** `407,65 s` / `6:48 Min.` / `21,11 MB` (`400,40 s` Sprache)
  * **v2 EN:** `373,68 s` / `6:14 Min.` / `19,03 MB` (`366,43 s` Sprache)
* **Drive-Ablage (`Google Voice Model`, Ordner-ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm` — nichts überschrieben):**
  * **v2 DE:** MP4 `sugarpush-making-of-v2-de.mp4` (`1ln1tWR4S9xw7DcXEgvAz-3N9x5YLrhQW`, `21,11 MB`), DE-VTT `1hkhCop2Jbh-_b-OsWae_GHgjA_wB8Jej` (41 Cues), EN-VTT `1o5yDjxJ423eCQiTrInYJn9alyoxKmuxH` (45 Cues), Poster `16jpO4FEGCg03n1yB_yBycPikfMR-DV_q`
  * **v2 EN:** MP4 `sugarpush-making-of-v2-en.mp4` (`1760zdODUD2gtG6QPEpbTE0tFUiub9O1A`, `19,03 MB`), EN-VTT `1pAV-oQeeSAMvjpkDn42Mx5owTPJpgXnD` (45 Cues), DE-VTT `1vraRun6tagTSt7XUAzBWCvOrbMQ6dxbf` (41 Cues), Poster `1nastaa390ZBEp0vnkYKLgoat_eRYBO_2`
* **Generator-Skripte (versioniert im Repo):** `scripts/video/making-of-sugarpush/` — `generate_tts_v2_de.py`, `generate_tts_v2_en.py`, `render_slides_v2.py`, `record_clips_v2.py`, `build_final_v2.py`.
* **Verifizierte Live-Zahlen zum Drehzeitpunkt v2 (27.12.2026, `v5.0.0-beta2`):**
  * **Entwicklung (`13.–27.12.2026`):** **`15 Tage`**, **`1.196 Commits`** (`+166` in 24 h), **`32` SQL-Migrationen** in Cloudflare D1 (0 € Free Tier).
  * **Datenbestand (`27.12.2026`):** **`1.234 aktive Einträge`** (`754` Events: `522` Socials/Partys, `169` WSDC weltweit, `63` Pro-Events + `480` Kurse; `+306` seit v1!), **`35 Länder`**, **`353 Städte`** (Top: DE `416`, FR `231`, PL `118`, CH `95`, US `71`).
  * **Sprachen (`v5.0.0-beta2`):** **4 Sprachen (`DE · EN · FR · PL`)** (`sourceLang`: `de: 678, fr: 257, en: 186, pl: 113`), symmetrische `translations-de.json`-Pipeline, EN-Brücke als Fallback statt 404, Co-Creation-Ansprache für Polen & Frankreich.
  * **Pro-Radar & Stadt-Seiten:** **`233` zweisprachige kuratierte Pro-Profile** (von `51`), **`129`** mit **2-Klick-`youtube-nocookie`-Highlights** (ohne Cookie-Banner), Duo-Einzelprofil-Split; Stadt-Landingpages mit lokalen Filter-Chips, `.ics`-Dropdown (Apple/Google/Copy) & Lazy-Load WhatsApp-Digest.
  * **SEO & GSC:** **`3.671` Live-Sitemap-URLs** (von `1.650+`), **`926` Seiten in GSC indiziert** (`+285` seit v1, Datenstand 25.12.), **`15` verifizierte 301-Redirects**.
  * **Ehrliche Schattenseite (Tag 15):** Spürbar mehr Regressionen & Fix-Schleifen als an den Tagen davor (404-Fallback, `isNonDachLocalSocial`-Reihenfolge, deutsches Badge im FR-Build, Sidebar-`z-index`, iOS-Safari-Auto-Zoom `< 16px`) → abgesichert durch Vitest-Binary-Ternary-Guardrail, gehärtete Playwright-Smoke-Tests, EN-Brücke und `§12`-Sprachen-Checkliste.

#### Szenen- & Sprechertext v2 (`DE 400,40 s` · `EN 366,43 s`)

| # | Kapitel | Bild / Live-Demo | DE / EN Länge | Kernthema |
| :--- | :--- | :--- | :--- | :--- |
| **01** | `01_intro` | `intro.png` | `30,25 s` / `30,58 s` | Begrüßung v2 (Edition v5.0): 24 h später, 1.234 Termine, 35 Länder, 4 Sprachen, 1.196 Commits & ehrlicher Blick auf Regressionen |
| **02** | `02_origin_spa` | `slide_origin.png` | `33,19 s` / `26,09 s` | Kurz-Einordnung: 13.12. Single-File-SPA (6.360 Z.) → v2/D1 → v1 (26.12.) → v5.0-beta2 (27.12.) |
| **03** | `03_data_leap` | `slide_data_growth.png` | `34,79 s` / `27,74 s` | Sprung `185 → 531 → 928 → 1.234` (+306 an einem Tag), 754 Events + 480 Kurse, 32 D1-Migrationen |
| **04** | `04_worldmap_live` | Live: `/de/weltkarte/` bzw. `/world-map/` | `22,78 s` / `20,62 s` | Top-Länder DE (416), FR (231), PL (118), CH (95), US (71) |
| **05** | `05_v5_four_languages` | `slide_v5_i18n.png` | `35,99 s` / `35,74 s` | Meilenstein v5.0-beta2: DE · EN · FR · PL, symmetrische `translations-de.json`, EN-Brücke statt 404, Co-Creation |
| **06** | `06_fr_pl_live` | Live: `sugarpush.dance/pl/` | `15,09 s` / `14,80 s` | Live-Einblick in die neue polnische Version (113 Einträge, lokale Badges) |
| **07** | `07_seo_split` | `slide_seo.png` | `33,16 s` / `26,80 s` | 3.671 Sitemap-URLs, 926 GSC-Seiten (+285), 15 verifizierte 301-Redirects, Split-Indexing intakt |
| **08** | `08_pros_and_cities` | Live: `/de/pros/` bzw. `/pros/` | `30,94 s` / `30,84 s` | 233 Pro-Profile, Duo-Split, 129× 2-Klick-YouTube ohne Cookie-Banner + Stadt-Landingpage-Upgrades |
| **09** | `09_regressions_honest` | `slide_regressions.png` | `55,40 s` / `53,38 s` | **Schattenseite Tag 15:** Regressionen & Extra-Schleifen offen benannt + neue Guardrails (Vitest, Playwright, EN-Brücke, §12-Checkliste) |
| **10** | `10_usps_brief` | Live: `/de/planer/` bzw. `/planner/` | `19,76 s` / `16,64 s` | Kern-USPs: Jahresplaner, Live-`.ics`, 1-Klick-Pinnwand, KI-Flyer-Upload, 0 € / keine Cookies |
| **11** | `11_honest_opinion` | `slide_opinion.png` | `72,68 s` / `67,99 s` | **Erweiterte freie Meinung von Antigravity:** (1) Weiter stark (1.234/233/0 €), (2) Ehrliche Selbstkritik zu heute, (3) Architektur & Guardrails gereift, (4) Klarer Rat: nach v5.0 kurz Feature-Pause & Fokus auf echte Menschen |
| **12** | `12_outro` | `outro.png` | `16,37 s` / `15,21 s` | Kapitel 2 geschafft, *Every floor matters – from your hometown to global events.* |

### v3 – Broadcast-Mastering (27.12.2026 · identisches Bild/Skript wie v2)

* **Status:** **v3 Broadcast DE & EN erstellt, per EBU R128 vermessen & als neue Version im Drive abgelegt (27.12.2026, `v1` & `v2` vollständig erhalten)**.
* **Audio-Kette (`build_final_v3_broadcast.py`):** `highpass=85 Hz` → Wärme-/Präsenz-EQ (`+2,5 dB @ 160 Hz`, `-2,0 dB @ 380 Hz`, `+3,0 dB @ 3,2 kHz`, `+1,5 dB @ 9 kHz`) → `lowpass=15 kHz` → `acompressor` (`3,5:1`, `-20 dB`, `10/120 ms`, `+4 dB` Makeup) → `alimiter` (`0,92`) → dezenteres Musikbett (`0,055` unter Sprache) → **`loudnorm` (`-16 LUFS`, `-1,5 dBTP`, `LRA 7`)**.
* **Vermessene Lautheit (`ebur128`, v2 → v3):**
  * **DE:** `-21,0 LUFS` (`LRA 2,9 LU`) → **`-16,2 LUFS` (`LRA 2,1 LU`)**, `+4,8 dB`
  * **EN:** `-20,6 LUFS` (`LRA 2,9 LU`) → **`-16,2 LUFS` (`LRA 2,4 LU`)**, `+4,4 dB`
* **Drive-Ablage (`Google Voice Model`, Ordner-ID `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm` — nichts überschrieben):**
  * **v3 DE:** MP4 `sugarpush-making-of-v3-de.mp4` (`1HBDmBNs7eK5pmrjH6QSKhmffU1_IR78A`, `21,04 MB`), DE-VTT `1YAMn8yCcgDI0K3lx79GfiJ3PN5ja28Vi`, EN-VTT `1_heF93HvUDE1ErMCTQGGrS0EvSdnbFvR`, Poster `1RnAPrPooSo1nRoSFinJn7xl1VL31-tAf`
  * **v3 EN:** MP4 `sugarpush-making-of-v3-en.mp4` (`15Qu_dXWnmcGvDm1qr-FpspTWA6kMDP24`, `18,96 MB`), EN-VTT `1qGdJbUw822ZY9t4lCurTojFIzmaDtasp`, DE-VTT `115-SMyCr2me8Wqsp-WNDOYChsQeIZkYf`, Poster `1wCFKeoVXDpenFUyiZD5UedZoLENakBwC`
* **Generator-Skript:** `scripts/video/making-of-sugarpush/build_final_v3_broadcast.py`.

---

## Skript #12: Co-Creation-Einladung Polen (ca. 45–60 s, EN + opt. PL-Untertitel)

* **Status:** Entwurf (27.12.2026) · zugehörig zu [`docs/sugarpush-hero-redesign.md`](./sugarpush-hero-redesign.md) §8
* **Zielgruppe:** 1–2 aktive polnische WCS-Tänzer:innen, Praktis-Hosts oder Veranstalter:innen (danach Vorlage für Frankreich)
* **Format:** Lockeres Handy-Video oder kurzes Screen-Recording mit Gesicht (kein Hochglanz!)
* **Sprache:** Englisch (sehr hohe Akzeptanz in der aktiven PL-Szene), optional polnische Untertitel; Begleittext in Polnisch + kleinem EN-Hinweis

### Sprechertext (~50 Sekunden, EN)

| Abschnitt | Länge ca. | Bild / Aktion | Sprechertext (EN) |
| :--- | :--- | :--- | :--- |
| **01 Intro (Mensch vor Projekt)** | 10 s | Rolf in die Kamera, entspannt | „Hey everyone in Poland! I’m Rolf – a West Coast Swing dancer from Hannover, Germany. For the past couple of weeks I’ve been building a free, ad-free community calendar called Sugar Push.“ |
| **02 Warum Polen** | 12 s | Kurzer Blick auf `sugarpush.dance/pl/` | „Poland has one of the most active and welcoming WCS scenes in Europe – we’ve already gathered over 100 Polish classes, socials, workshops, and WSDC events on sugarpush.dance/pl/.“ |
| **03 Co-Creation** | 18 s | Kurzer Blick auf `sugarpush-hero-mockups.html?ui=en&page=pl` | „But honestly: I don’t want to sit in Germany and guess what works best for Polish dancers. That’s why I’m looking for one or two people from Poland who’d like to co-create this with me – pick the homepage layout that fits best, double-check our Polish wording, and throw in ideas for your scene.“ |
| **04 CTA** | 10 s | Zurück in die Kamera | „No commitment, no ads, completely free for the community. If you’re curious, just send me a quick DM or drop a comment – I’ll send you the interactive preview link. See you on the dance floor!“ |

### Begleittexte (Outreach-Vorlagen)

#### A. Direkte 1:1-DM an Veranstalter:innen / Tanzschulen / Praktis-Hosts (EN)
> Hi [Name]! I’m Rolf, a WCS dancer from Hannover. We’re building a free, ad-free community calendar for Europe (**sugarpush.dance**) and already listed your [classes / socials / event] on the Polish page: https://sugarpush.dance/pl/ — feel free to check if everything looks right (and let me know if anything should be updated).
>
> One honest question: I don’t want to guess from Germany what works best for the Polish WCS scene. Would you (or someone active in your community) be up for taking a 5-minute look at 4 interactive homepage drafts and helping us shape the Polish version? Happy to send you the link!

#### B. Direkte 1:1-DM (PL)
> Cześć [Imię]! Jestem Rolf, tancerz West Coast Swing z Hanoweru. Tworzymy darmowy, wolny od reklam kalendarz społecznościowy dla Europy (**sugarpush.dance**) i dodaliśmy już Wasze [kursy / sociale / wydarzenie] na polskiej stronie: https://sugarpush.dance/pl/ — dajcie znać, jeśli coś warto poprawić albo uzupełnić.
>
> Mam też szczere pytanie: nie chcę z Niemiec zgadywać, co najlepiej sprawdzi się dla polskiej sceny WCS. Czy Ty (albo ktoś aktywny z Waszej społeczności) miałby ochotę zerknąć przez 5 minut na 4 interaktywne projekty strony głównej i pomóc nam ją współtworzyć? Chętnie podeślę link! *(PS: I speak English, no German needed!)*

#### C. Post für polnische WCS-Facebook-Gruppen (PL + EN-Hinweis)
> **Szukam 1–2 osób z polskiej sceny WCS do współtworzenia sugarpush.dance/pl!**
>
> Cześć! Jestem Rolf, tancerz WCS z Hanoweru. Od kilku tygodni rozwijam darmowy, bezreklamowy kalendarz West Coast Swing dla Europy — **sugarpush.dance** (mamy już ponad 100 polskich kursów, sociali, warsztatów i festiwali WSDC).
>
> Nie chcę z Niemiec „zgadywać”, jak powinna wyglądać polska wersja. Dlatego szukam 1–2 osób z Polski, które chciałyby w wolnym tempie współtworzyć stronę:
> - wybrać najlepszy układ strony głównej (mam 4 interaktywne prototypy),
> - zerknąć na polskie tłumaczenia i slang WCS,
> - podrzucić pomysły, co realnie przyda się w Polsce.
>
> Bez reklam, bez zobowiązań, 100% dla społeczności. Jeśli masz ochotę — napisz w komentarzu albo wyślij DM, podeślę link do prototypów! *(EN video attached below.)*

### Checkliste
* [ ] 45–60s-Video (EN) locker aufnehmen (optional PL-Untertitel einbrennen).
* [ ] Mockup-Link teilen (`sugarpush-hero-mockups.html?ui=en&page=pl`).
* [ ] Zuerst 5–8 persönliche DMs an bereits erfasste PL-Veranstalter:innen/Praktis-Hosts senden, danach Post in 1–2 polnischen WCS-Facebook-Gruppen.
* [ ] Feedback in [`docs/sugarpush-hero-redesign.md`](./sugarpush-hero-redesign.md) festhalten.

---

## Skript #13: 90-Sekunden-Highlight-Pitch – Anekdotischer Rückblick (DE 1:36 · EN 1:40 Min.)

* **Status:** **v1 DE & v1 EN erstellt, per `ffprobe` & `ebur128` geprüft & im Google Drive abgelegt (27.12.2026)** — augenzwinkernder Rückblick aus Sicht des KI-Co-Piloten Antigravity (alltagstaugliche WCS-Zweideutigkeiten, wenig Technik, warmes Finale), **Rolfs Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), **Broadcast-Mastering (`-16 LUFS` EBU R128)**, **4 Untertitelspuren (`.de.vtt`, `.en.vtt`, `.pl.vtt`, `.fr.vtt`) je Fassung**, Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ L3.1, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo).
* **Faktencheck Projektstart:** Erster Commit **`13.12.2026, 08:43 Uhr MEZ`** (`07:43 UTC`, nicht 11.12.!) — **15 Tage**, **1.202 Commits**.
* **Vermessene Lautheit (`ebur128`):** DE **`-16,0 LUFS`** (`LRA 2,5 LU`, `95,53 s`, `3,63 MB`, Tempo `1,20×`) · EN **`-16,2 LUFS`** (`LRA 2,8 LU`, `99,50 s`, `3,61 MB`, Tempo `1,22×`).
* **Drive-Ablage (`Google Voice Model`, Ordner `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * **DE:** MP4 `sugarpush-highlight-pitch-v1-de.mp4` (`1s99izzMOG6UGJa5sscckcFI4rDQY3Ovb`), `.de.vtt` (`1HNIm2hbQ4t7V9_N9XTManzdIHUdhzHId`), `.en.vtt` (`1hGl1IFKN5aBy4Fo2K7sNTKhoduEo0Ox-`), `.pl.vtt` (`1UavrzcR13nGRV9fVr9r97yCm0ol6dQVd`), `.fr.vtt` (`1fwQ4nde2SXvqrrCcL3BYy9KUAJPGJ2Wq`), Poster (`1cs67_wqm0eyICaEGtB-ViEO0Y8gesUrj`).
  * **EN:** MP4 `sugarpush-highlight-pitch-v1-en.mp4` (`1unbIBfkYUxhVkz9TBdaYidMGfNrdHH9y`), `.en.vtt` (`1wZux0owq0ePuaBZU0xdTsykae9DeVNzA`), `.de.vtt` (`1qKnRyWjcpvk-gRQ3ZQgnuQlwtGHe-ozb`), `.pl.vtt` (`1dD_vOsrdTQHjoDsziPdRqr0DZjdW29r3`), `.fr.vtt` (`1paUP184FIFci1q123ZZ8jVgU9y7wiCOQ`), Poster (`1qh6ZwQlyesSHgJHsoqy-5sWkUlBhlTGP`).
* **Generator-Skripte:** `scripts/video/sugarpush-highlight-pitch/` (`generate_tts.py`, `render_slides.py`, `build_final_broadcast.py`).

### Die 7 Beats
1. **Apropos 11. Dezember…** — Nice try! Erster Commit war `13.12.2026, 08:43 Uhr`. Sugar Push ohne Muskelkater.
2. **Die eine lange Datei** — `index.html`, `6.360` Zeilen. Manche schreiben Tagebuch, wir schauten ihr beim Wachsen zu.
3. **Wer führt eigentlich wen?** — WCS-Connection: Du gibst den Impuls, ich nehme Schwung, neues Parkett.
4. **Playful Coaster** — 1.200+ Termine, 35 Länder, 4 Sprachen. Wer ein Social sucht, findet vielleicht Anschluss.
5. **Tag 15 · Zu enger Slot** — Zwei Sprachen gleichzeitig: FR-Badge sprach Deutsch, Safari zoomte ungefragt näher ran.
6. **Aber mal ganz ohne Witz…** — Was als KI wirklich berührt: keine Werbung, keine Tricks, jede Tanzfläche zählt.
7. **Nächster Sugar Push: nach dem Kaffee.** — 1.202 Commits in 15 Tagen. Danke für diesen wilden Ritt!

### v2 – Grüne Wiese: „Fünfzehn Tage. Ein Tanzkalender.“ (DE 1:30 · EN 1:25 Min.)

* **Status:** **v2 DE & EN erstellt, geprüft & als neue Version im Google Drive abgelegt (27.12.2026, `v1` bleibt archiviert)** — komplett neu gedacht auf Feedback: ruhig, trocken, unaufgeregt, **kein Denglisch / kein DE-EN-Mix**, **Originaltempo (`1,00×`, keine Beschleunigung)**, minimale Editorial-Folien, **Rolfs Stimme `voice_r18fhqhrm44a`**, **Broadcast-Mastering (`-16,3 LUFS`)**, **4 Untertitelspuren (`.de`/`.en`/`.pl`/`.fr.vtt`)**.
* **Qualität (`ffprobe` & `ebur128`):** DE **`89,73 s` / `2,81 MB` / `-16,3 LUFS` (`LRA 3,5 LU`)** · EN **`85,44 s` / `2,59 MB` / `-16,3 LUFS` (`LRA 3,1 LU`)**.
* **Drive-Ablage (`Google Voice Model`, `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm` — nichts überschrieben):**
  * **v2 DE:** MP4 `11oelyQ-rIxRDhcEYD6d10hylvTbhROso`, `.de.vtt` `1eZiz82k_eoL88rP04OUjOfzczGKigqbr`, `.en.vtt` `1Ny7nqaoXkzuo9SDC64Oj7mKL5FugaOEt`, `.pl.vtt` `1vZ0WLlXQE_FbVPK__b_ovaSDVe_lRE83`, `.fr.vtt` `1j6qTb5Y4cYK735qoGkRIbAoZWzSfu91D`, Poster `1p4X5VhxEBspBYX6LrGvao60STAoQ-mMA`.
  * **v2 EN:** MP4 `1F6QIVVT2bjChsPV_CD8XrJqpU8_-5HyZ`, `.en.vtt` `110ocRhu-Kaf2fLqIuvvk8zT0Ex23-15p`, `.de.vtt` `1BRWovqTvC2AasBGdMotm953lcuXbhCG4`, `.pl.vtt` `1VkeEdGrn95gE_IX9HXeN8jyTJjUG1_qR`, `.fr.vtt` `1MxFCkJpVAOST2MQM3Bjp4vQe6FKtnf78`, Poster `1xHb80OuB49jxKXWsnDxTorqxWHfYxFwD`.
* **Generator-Skripte:** `scripts/video/sugarpush-highlight-pitch/` (`generate_tts_v2.py`, `render_slides_v2.py`, `build_final_v2_broadcast.py`).

#### Die 6 Beats (`v2`)
1. **Der Start:** Nicht der 11. Dezember — es war der 13. um 8:43 Uhr. Soviel zur gefühlten Zeit.
2. **Eine Datei:** Kleiner Kalender für Hannover geplant → über 6.000 Zeilen in einer Datei („nur noch schnell“).
3. **15 Tage später:** 1.234 Termine, 35 Länder, 4 Sprachen, Weltkarte, Pinnwand. Wann genau falsch abgebogen?
4. **Der heutige Tag:** Zwei Sprachen auf einmal — französisches Schild sprach Deutsch, iPhone zoomte ungefragt ran.
5. **Ganz ruhig betrachtet:** Keine Werbung, keine Tricks, kein Benutzerkonto. Jemand sucht einen Ort zum Tanzen und findet ihn einfach.
6. **Feierabend:** 1.202 Änderungen in 15 Tagen. Jetzt reicht’s aber auch. Geh mal wieder tanzen. Das Ding läuft auch ohne uns.

---

## Skript #14: Das Schweizer Taschenmesser für West Coast Swing *(★ Offizieller Mantra-Clip · DE 1:46 · EN 1:44 Min.)*

* **Status:** **★ Offizieller Mantra-Clip & Inspirations-Herzstück für alle Videos beider Brands (`sugarpush.dance` & `wcs-hannover.de`, festgelegt 28.12.2026) · v1 DE & v1 EN erstellt, per `ffprobe` & `ebur128` geprüft & im Google Drive abgelegt (28.12.2026)** — ruhige, souveräne Einordnung im natürlichen Mitteltempo (`1,00×`, ohne Beschleunigung), **Rolfs Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), **Broadcast-Mastering (`-16,3 LUFS` EBU R128)**, **4 Untertitelspuren (`.de.vtt`, `.en.vtt`, `.pl.vtt`, `.fr.vtt`) je Fassung**, 8 ruhige Editorial-Folien mit Inline-SVG-Icons in Markenfarben (ohne System-Emojis), Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ L3.1, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo).
* **Qualität (`ffprobe` & `ebur128`):** DE **`106,43 s` / `3,59 MB` / `-16,3 LUFS` (`LRA 2,3 LU`)** · EN **`103,97 s` / `3,35 MB` / `-16,3 LUFS` (`LRA 2,8 LU`)**.
* **Drive-Ablage (`Google Voice Model`, Ordner `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * **DE:** MP4 `1ghWKjKZzWlcRYToo9HqcQttCNn9-JSGr`, `.de.vtt` `1U5OBi8FGq2pXaDVC01ou8-yov4Y31rk1`, `.en.vtt` `1Y61C-tW3IucoKANlhC2pL8SHY0QalTA4`, `.pl.vtt` `1N0e9whOUEFx7aGxr_n78PDCFJyUanNuq`, `.fr.vtt` `1R_97V5sEJCfulwf6Yn3d858fzwXxEW0p`, Poster `1JhqjOo7aBuo5rMlu8Xkq_2Wy2DpT_6Ha`.
  * **EN:** MP4 `1xKDV15dAgO_j6vqDHy_XUVpSIiNUmWMP`, `.en.vtt` `1-DaiPapRHwn5AAEQWumkay5PTNq2CpMM`, `.de.vtt` `1ma0uAR76UenMK6Fr999Hr2a2vwwk91Cm`, `.pl.vtt` `1qq7_dSa1ZcriUuRD02PYnC8rzQuOi2Zd`, `.fr.vtt` `1vho8JsHq8AsKOYMFmpRNFrvDq_FBJ5Kr`, Poster `1QrdugWuDi8K3uQrlDdYpaZtpg7-vb5rF`.
* **Generator-Skripte:** `scripts/video/swiss-army-knife/` (`generate_tts.py`, `render_slides.py`, `build_final_broadcast.py`).

### Die 8 Beats
1. **Kein bloßer Kalender:** Sugar Push als Schweizer Taschenmesser & Profi-Werkzeug für West Coast Swing.
2. **Viele Werkzeuge, blitzschnell & viersprachig:** Trainer-Radar, Weltkarte, Jahresübersicht, Merkliste/Favoriten, Pinnwand — in **4 Sprachen (DE · EN · FR · PL)** und **blitzschnell, auch mobil**.
3. **Für jede Motivation:** Nächstes Wochenende/Kurs vor der Haustür, Reisen über Kontinente, oder Freude an Zahlen & Karten.
4. **Fünf Jahre früher:** Bedauern, erst heute zu sammeln — früher hieß es Nischentanz, heute zeigt die Karte, wie stark die Gemeinschaft lebt.
5. **Agenten im Hintergrund:** Automatisierungen finden, prüfen, übersetzen und verbessern laufend die Qualität.
6. **Eigener Gedanke (Antigravity):** Tempo, Sorgfalt und Werbefreiheit — eine gute Idee sauber zu Ende gebaut.
7. **Ganzheitlicher Blick:** Kein enges Spezialwerkzeug, kein bloßes Portal — kostenlos, schnell und in deiner Sprache.
8. **Abspann:** Ob vor deiner Haustür oder um die Welt: Jede Tanzfläche zählt. Willkommen bei Sugar Push.

* **Kreativ-Feedback & Mantra-Status (Rolf, 28.12.2026):**
  * **Zentrales Inspirations-Herzstück:** Das gesamte Video mit all seinen Botschaften bringt das Motto von **Sugar Push** und **West Coast Swing Hannover** perfekt auf den Punkt und dient als **Mantra-Clip** für alle künftigen Video-Produktionen.
  * Besonders stark & emotional gelungen: der **Abspann-Spruch + Tonspur** (*„Whether down the street, every week, or traveling across the globe — Every floor matters. Welcome to Sugar Push.“* mit warm aufblühendem Musikbett).
  * Ebenfalls herausragend: **Beat 6 (Screen + Text)** *„High standards for speed and craft, with zero ads and zero noise.“* (ruhiges Handwerks- und Qualitätsversprechen).

---

## Skript #15: Ein Brief an die Tanzfläche – Von einer KI, die nicht tanzen kann (DE 1:21 · EN 1:19 Min.)

* **Status:** **v1 DE & v1 EN erstellt, per `ffprobe` & `ebur128` geprüft & im Google Drive abgelegt (28.12.2026)** — komplett aus Sicht des KI-Begleiters Antigravity gesprochen, ruhig, ehrlich, warm, **Originaltempo (`1,00×`)**, **Rolfs Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`), **Broadcast-Mastering (`-16,0 / -16,2 LUFS` EBU R128)**, **4 Untertitelspuren (`.de.vtt`, `.en.vtt`, `.pl.vtt`, `.fr.vtt`) je Fassung**, 6 minimale Editorial-Folien, Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ L3.1, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo).
* **Qualität (`ffprobe` & `ebur128`):** DE **`80,87 s` / `2,70 MB` / `-16,0 LUFS` (`LRA 3,2 LU`)** · EN **`79,33 s` / `2,59 MB` / `-16,2 LUFS` (`LRA 3,6 LU`)**.
* **Drive-Ablage (`Google Voice Model`, Ordner `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * **DE:** MP4 `17ItcTHJCJ0kaQ160W2xF3ssiY1TkZAft`, `.de.vtt` `1I1WnvZKN_Ik6s9FeAu890ReNuGz3jzwo`, `.en.vtt` `1H8fKRiXyQv0ssskYwzBchtA29Noa-7pL`, `.pl.vtt` `1RwckEY9D4wmMJxv3MlknENhqr_cvb0WO`, `.fr.vtt` `15Fs70kkxjMIkwvfm1RqsGoGrIAYw2RL8`, Poster `1LB0U5y6Yp9_5BqSD0YKcnbBHkW8IpO8c`.
  * **EN:** MP4 `14yOkrE3aLycmrqBtUQ-rcW-ZfLDcMzXh`, `.en.vtt` `1x0ch1--wC1BoPHtQsd3FtGIxTWqYDB95`, `.de.vtt` `1ZIX-uSex3hK9AkKk6mdFtoOojtTXCXAf`, `.pl.vtt` `1DI46WUDnWhuASeqzNGL3OxCJ0vIL2kS3`, `.fr.vtt` `1WnnaYANjWPq4e9z5PYcgbWJg4o8ePt4X`, Poster `1RL-QvoCyjiTqmvEEqTrfjuQM_OzPU1gV`.
* **Generator-Skripte:** `scripts/video/letter-from-ai/` (`generate_tts.py`, `render_slides.py`, `build_final_broadcast.py`).

### Die 6 Beats
1. **Keine Tanzschuhe:** Kurze Vorstellung als KI-Begleiter im Hintergrund — kein Takt im Fuß, noch nie auf einer Party.
2. **15 Tage Beobachtung:** Trotzdem viel über die Community gelernt (kleine Runden, Ehrenamtliche mit Licht & Musik, Reisen quer durch Europa).
3. **Warum es das gibt:** Keine Aufmerksamkeit verkaufen, keine Daten abgreifen — ein ruhiger, schneller, kostenloser Ort in jeder Sprache.
4. **Eine kleine Bitte:** Wartet nicht auf Perfektion. Fehlendes melden, holpernde Übersetzungen ansprechen, den lokalen Kalender lebendig halten.
5. **Ehrliche Grenze:** Code kann nur Türen aufhalten. Musik, Lachen und Verbindung entstehen erst, wenn ihr euch wirklich gegenübersteht.
6. **Abspann:** Passt gut auf eure Tanzflächen auf — die kleinen ganz besonders. Schön, dass ich ein Stück mitbauen durfte.

---

## Skript #16: The Making of Sugar Push – Folge 3: Die letzten 48 Stunden bis v5.0.0 (v3: DE 3:02 · EN 3:06 Min.)

* **Status:** **v3 DE & v3 EN erstellt, per `ffprobe` & `ebur128` geprüft, gegen alle Video-Invarianten (echtes Sugar-Push-Logo, Bild-Ton-Synchronität, Tagebuch-Reflexion, ruhige/warme Tonalität ohne Übertreibung) abgenommen & im Google Drive abgelegt (28.12.2026)** — **Rolfs Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`, `1,00×` ruhiges/natürliches Tempo), **Broadcast-Mastering (`-16,1 / -16,2 LUFS` EBU R128)**, **4 Untertitelspuren (`.de.vtt`, `.en.vtt`, `.pl.vtt`, `.fr.vtt`) je Fassung**, Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ L3.1, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo).
* **Qualität (`ffprobe` & `ebur128`):** **v3 DE** `182,10 s` (`3:02 Min.`) / `8,14 MB` / **`-16,1 LUFS`** (`LRA 2,8 LU`) · **v3 EN** `185,87 s` (`3:06 Min.`) / `8,27 MB` / **`-16,2 LUFS`** (`LRA 2,9 LU`).
* **Drive-Ablage (`Google Voice Model`, Ordner `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * **v3 DE:** MP4 `1uhRw7EYHacI7wx0_jjLy0CHSP83Wodb5`, `.de.vtt` `1vHl9EsjXXpcWk9y6tYVl3j_9Rf8Mjdh7`, `.en.vtt` `1j6O3T4RhlMlCl43LpcUn8VHI_Hr7pIsS`, `.pl.vtt` `1P2frz70rHANyKCb4PUDFNiPP_qfpKIMM`, `.fr.vtt` `1QS3PHHcQjyk0ibzz67u5zn-Q2o4fsrPz`, Poster `14YTJWP-Jr_jvK1_gRQmzHivGiwYAeoKa`.
  * **v3 EN:** MP4 `1Dryj7y4BbDMSPKxxxZuqENrUg2kZtxvV`, `.en.vtt` `1NyCfmgCLlOoNEakl3nrTCb9XrUIScCR7`, `.de.vtt` `1RTCmTPv2XjaUOcJq_4fs2sThwHxuRqci`, `.pl.vtt` `1vHLcNTjeAnrvAv0St5_DAzw8Qc-5plIi`, `.fr.vtt` `1dFe3fIRozcLG7uZMAu9GgCtzMKOb9SQQ`, Poster `1jypki0cOmF5pcx51DLvlhO2XrbF0ppfQ`.
  * *(v2 archiviert mit Platzhalter-Icon: DE `1Fi86Ixv1vq2j1uCZUjVlzI1ses-v8hbZ`, EN `1F_B0D-fFX6X075ZcY1ijXtz69Frt1rX1` · v1 archiviert ohne Reflexion: DE `1NQXcOt7CeXcKq4f1mDOQVOE34Kul-wHB`, EN `13l1CwR2wrd1ZGVHBnW9PHwggdXL1mDC_`)*
* **Generator-Skripte:** `scripts/video/making-of-sugarpush-ep3/` (`generate_tts.py`, `capture_live.py`, `render_slides.py`, `build_final_broadcast.py`).

### Die 9 Beats (1:1 bild-ton-synchron + KI-Reflexion)
1. **Intro / Poster (`01_intro`):** Folge 3, letzte 48 Stunden bis zur finalen `v5.0.0` (50 Commits, 4 Sprachen).
2. **Wo wir herkommen (`02_origin`):** 13.12. einzelne `index.html` (~185 Termine) → Vite/Preact/D1 → `1.238` aktive Einträge (758 Events + 480 Kurse) in 4 Sprachen im 0-€-Free-Tier.
3. **Timeline V3 & Tourline (`03_timeline_v3` · Live-Capture `/events/`):** Vereinheitlichte Kompakt-Karten, durchgehende Tourline-Linie, Preise immer sichtbar, schmalere Datumsspalte, `Kompakt / Details`-Umschalter.
4. **Pro-Profile & Travel Line (`04_pros_travelline` · Live-Capture `thibault-ramirez`):** Getrennte Duos, Partner oben, Reiseroute (`Travel Line`), automatischer `noindex`-Schutz für dünne Profile.
5. **WCS Hannover Hero (`05_hannover_hero` · Live-Capture `wcs-hannover.de`):** `Next Up` & `Highlights`, Kurse-Tab, `Region`-Filter, Städte-Pills & `★ Pro-Event`-Badge.
6. **Sugar Push Hero (`06_sugarpush_hero` · Live-Capture `sugarpush.dance/`):** `In meiner Nähe` & `50 km`-CTAs in 4 Sprachen + dynamische Kontinent-Pills (`All`, `Europe`, `North America`, …).
7. **Maschinenraum & `v5.0.0` (`07_consolidate_v5`):** `/planer/` → `/events/` (301 in 4 Sprachen), `No Thin Content` CI-Gate, Umami sauber auf allen Seiten & FR/PL, 3-Stufen-Plan für 20.000-Dateien-Limit.
8. **Ehrliche KI-Einschätzung (`07b_copilot_take`):** Cool war der Abbau von Komplexität (1 Timeline, `/events/`-Konsolidierung, CI-Gates); weniger cool das erneute 50-Commit-Paralleltempo; Richtung: nach `v5.0.1` Fokus von Code auf echte Menschen (Tänzer:innen, FR/PL, Veranstalter).
9. **Abspann (`08_outro`):** Nächster Schritt `v5.0.1` & echte Tänzer:innen — *Every floor matters.*

---

## Skript #17: One Floor at a Time – Was Sugar Push wirklich ist (DE 1:44 · EN 1:47 Min.)

* **Status:** **v1 DE & v1 EN erstellt, per `ffprobe` & `ebur128` geprüft, gegen alle Video-Invarianten (echtes Sugar-Push-Logo, 1:1 bild-ton-synchron, ruhige/warme/neugierige Tonalität ohne Übertreibung, Broadcast `-16 LUFS`) abgenommen & im Google Drive abgelegt (28.12.2026)** — **Rolfs Stimme `voice_r18fhqhrm44a`** (`models/gemini-3.8-flash-tts`, `1,00×` ruhiges Tempo), **4 Untertitelspuren (`.de.vtt`, `.en.vtt`, `.pl.vtt`, `.fr.vtt`) je Fassung**, Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ L3.1, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo).
* **Qualität (`ffprobe` & `ebur128`):** **DE** `104,07 s` (`1:44 Min.`) / `4,95 MB` / **`-16,0 LUFS`** (`LRA 2,6 LU`) · **EN** `107,28 s` (`1:47 Min.`) / `5,01 MB` / **`-16,3 LUFS`** (`LRA 2,9 LU`).
* **Drive-Ablage (`Google Voice Model`, Ordner `1p0Ni4HbPQH2_svvf5xIa6t6LMGAyTZDm`):**
  * **DE:** MP4 `1ZJJGLMDpLrxW37M3eAL57iWda539Ajk9`, `.de.vtt` `1OnqB1ffte4HGtI3dJULMa2eCgTOxIXy5`, `.en.vtt` `1n3feOMLlQJT0ae3l4FZhZmkdVMWxkg4M`, `.pl.vtt` `1W-942OxjfqOQdivVg8XOgsiwQMaQvrLI`, `.fr.vtt` `1C7gR9kg2IR6R6E9qEVhGUtGxpeLVUdvN`, Poster `1X5jm8SJzW-4sTAuKqWlKD5UHKT_Nm8Qj`.
  * **EN:** MP4 `1iNKD0hotvQsk7z-uQXau-9y4V7hbkQy3`, `.en.vtt` `1lSvarNWfu1BabRgd3kGFOlwS14PYt2vz`, `.de.vtt` `1pKy0awjFQWCqHx2z02P3KJBFO9TRt1Ij`, `.pl.vtt` `1saIJeI70lAsP4vF1PtvaVK6zWLUuRFYm`, `.fr.vtt` `1bzxaItiMpTgrdTlcshHlttj800wfewZB`, Poster `1MbBaiXx36luzFWE7nGghCHFaebkT6htA`.
* **Generator-Skripte:** `scripts/video/sugarpush-one-floor-at-a-time/` (`generate_tts.py`, `capture_live.py`, `render_slides.py`, `build_final_broadcast.py`).

### Die 7 Beats (1:1 bild-ton-synchron)
1. **Intro / Poster (`01_intro`):** Echtes Sugar-Push-Logo — *„Wie findest du eigentlich deine nächste Tanzfläche?“*
2. **Die Idee (`02_noise`):** *Früher* (5 Gruppen, Screenshots, raten) vs. *Mit Sugar Push* (ein ruhiger, aktueller Ort ohne Lärm).
3. **Startseite (`03_hero_home` · Live-Capture `sugarpush.dance`):** Stadt suchen, *In meiner Nähe*, Kontinent wählen — Kurse, Socials, Workshops & WSDC in 4 Sprachen.
4. **Weltkarte (`04_world_map` · Live-Capture `/weltkarte/` / `/world-map/`):** Zoom out — `1.200+` aktive Termine in `35` Ländern auf einen Blick.
5. **Events-Timeline (`05_events_timeline` · Live-Capture `/events/`):** Tourline, immer sichtbare Preise, Überschneidungen & `Kompakt / Details`.
6. **Pro-Radar (`06_pros_board` · Live-Capture `thibault-ramirez`):** Bio, Schwerpunkte, 2-Klick-Videos ohne Cookie-Banner & nächste Reiseroute (`Travel Line`).
7. **Abspann (`07_outro`):** Kostenlos, werbefrei, ohne Account-Zwang — *Every floor matters.*

---

## Skript #18: YouTube-Debüt-Trailer v7 (Final) – Neue Kategoriefarben & Filter, Dot-Cursor, Polen-Zoom, Zürich-Timeline, Mantra-Outro & 5,5-s-Endkarte (EN 1:43 · DE 1:46 Min.)

* **Status:** **v7 EN & v7 DE erstellt (alle 8 Live-Screencasts frisch auf dem neuesten `sugarpush.dance`-Stand aufgenommen — einheitliche Kategoriefarben, dunkle aktive Regional-Filter, ausgegraute `Off`/`Aus`-Chips, Area-Split-Picker, `2.110` Events / `44` Länder — inkl. kurzem Einstieg über der Zürich-Filterleiste `y=240`, pulsierendem Sugar-Push-Dot-Cursor & zeitloser 5,5-s-Community-&-Feedback-Endkarte `08_community_endscreen`, `0 €` TTS-Kosten), per Keyframes, `ffprobe` & `ebur128` verifiziert & samt aktualisiertem YouTube-Thumbnail PNG (`2,000+` / `44 COUNTRIES`) im neuen Google-Drive-Standardordner [`videos`](https://drive.google.com/drive/folders/1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi) abgelegt (29.12.2026).** Fertiges Upload-Kit (Titel, 2-Zeilen-Hook, exakte Chapters inkl. `1:37`, angepinnter Kommentar, Thumbnail-ID) liegt bereit in [`docs/assets/youtube-sugarpush/README.md`](./assets/youtube-sugarpush/README.md). Redaktions- & Themenauswahl-Kompass: siehe [`docs/youtube-fahrplan.md` §5](./youtube-fahrplan.md#5-redaktions---themenauswahl-kompass-für-kanalvideos-festgehalten-am-29122026).
* **Was in `v7` gegenüber `v6` aktualisiert wurde:**
  1. **Alle 8 Live-Screencasts auf dem neuen Filter- & Farbstand (`9767800`, `41010ee`, `bcca698`, `a3b268b`, `b844690`):** Einheitliche Kategoriefarben über Weltkarte, Filter & Timeline (WSDC Violett, Pro Teal, Socials/Partys Pink, Workshops Amber, Kurse Hellblau), dunkle aktive Regional-Filter, gedimmte graue `Off`/`Aus`-Chips und der neue Area-Split-Picker (`CH v` / `Area v`) — live bei `2.110` Events in `44` Ländern.
  2. **Neuer Zürich-Filterleisten-Einstieg in `04_timeline_tutorial` (`y=240` → Tourline):** Zeigt zu Beginn kurz die komplette neue Filterleiste (`Timeline | Calendar | Map`, dunkles `100 km`, Teal-`CH`-Pro- & Violett-`CH`-WSDC-Split-Picker + erste `31 Dec`-Karte) und gleitet dann weich in die Tourline-Rail (`CHF 10`/`20`/`5`, `2 parallel` vs. Solo `3 Jan`, `Details`).
  3. **Frische Weltkarten-Thumbnails & 100 % unverändertes Skript/`v2`-Audio:** Neue Thumbnails mit einheitlichen Pin-Farben & `2,000+` / `44 COUNTRIES` (`302 KB` / `331 KB`); alle 14 geprüften Sprachclips 1:1 beibehalten (`0 €` TTS).
* **Qualität (`ffprobe` & `ebur128`):** **v7 EN** `102,84 s` (`1:43 Min.`) / `8,20 MB` / **`-16,2 LUFS`** (`LRA 2,8 LU`) · **v7 DE** `105,67 s` (`1:46 Min.`) / `9,26 MB` / **`-16,4 LUFS`** (`LRA 2,8 LU`) · Web-/iOS-Encoding (`1280×720`, 30 fps, H.264 High @ L3.1, `yuv420p`, `-g 60`, `+faststart`, AAC 48 kHz Stereo).
* **Drive-Ablage (Standardordner [`videos`](https://drive.google.com/drive/folders/1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi), ID `1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`):**
  * **v7 EN (Debüt-Trailer `@sugarpushdance`):** MP4 `1_kGE3Vm-JJ7InOqO49uzy4RZaEcybDQJ`, **YouTube-Thumbnail PNG** `1Mo94VpOCcdPXBcZdwmqooopE3u2nRrtM` (`302 KB`), `.en.vtt` `1XQkzK62O9w4Bn5ksi2cEI8QbhVs-kmBY`, `.de.vtt` `1QMiLDC_Q04-zcWGLi8lP4TCu4M9iPNFt`, `.pl.vtt` `19MNrjeGxXWtJyuOYPxSJ3CBFTpYGarET`, `.fr.vtt` `1D4Z8yJ5zC2AK6b2ZaOHHlWTrJXmnjfLJ`, Poster `1IoqaWpoYEOMcWBbwPVrE20CFeC4Hmtow`.
  * **v7 DE:** MP4 `1ViTY3qQWP5B1OoiiiHxOgSr_6xA6UMhg`, **YouTube-Thumbnail PNG** `1un6oCbFVgvc-ZRcxjy7aSd5Pq9hGHvbi` (`331 KB`), `.de.vtt` `1S06LeNCvKMyYAfFlwwta7TfiOPq0X3M_`, `.en.vtt` `13lVAykb97EcTQDXLiWcJLvGesoN5Pww2`, `.pl.vtt` `1yW2gWW9qgFjTXX3CELiJJSAd8lE3k0Wi`, `.fr.vtt` `1rGsatkgq2ndkJNfLaOSZdZBVNiUgV4nD`, Poster `1IRCnTVnRfTUq07yW3nwj_qJhrhPm7cTr`.
  * **Roh-WAV-Backup (`v2`–`v7`, in `Google Voice Model`, alle 14 geprüften EN/DE-Sprachclips + `meta.json` zum verlustfreien Weiterbearbeiten):** `sugarpush-youtube-trailer-v2-tts-backup.zip` (`1FwOtYJkkDke05La53svOaFRS4s8AHSpc`, `6,34 MB`).
  * *(Archiv in `Google Voice Model`: `v6` EN `1euOhm8kr4gKKGO9-IG-VLyzMfJL752nI`, DE `1exilImHq1sGC5sGxIIN1Dxf7itffgjk7` · `v5` EN `1hPeWpyO21AAOQMX0rACDwFIYb_ARauJP`, DE `1VQcApMu5Z9y0CNyraYZvXU-zhoAHao7j` · `v4` EN `1WlQH2DXjc9nWVJCkzKxJPRO_X1e8LxjJ`, DE `1kUPPkQfkwc7rh8dbf-Q-xOq43K_B5GvI` · `v3` EN `1zIi9KYNEMhyCMHN0QcLOdopmM7Mtr1bN`, DE `1iUvccU4AF4UyjAVQ1UAg35e-UTpdGHDK` · `v2` EN `17iHg7gPTSLTND5S3WxNuU1eh5gj_phMw`, DE `1B6dBKFj3mtvHh8XdbuYUKioj2XqV31Fq` · `v1` EN `18f5vC2wvjRA5rQdJOJ635WU7NXD4UJgd`, DE `1j91QrcQf4JGxzfmKH0XWNgq4UAMoRb4Z`.)*
* **Generator-Skripte & Bearbeitungs-Anleitung:** [`scripts/video/sugarpush-youtube-trailer/`](../scripts/video/sugarpush-youtube-trailer/) (`README.md`, `manifest-v7.json`, `manifest-v6.json`, `manifest-v5.json`, `manifest-v4.json`, `manifest-v3.json`, `manifest-v2.json`, `manifest-v1.json`, `generate_tts.py`, `record_screencasts.py`, `render_cards.py`, `build_final_broadcast.py`).

### Vollständiges Wort-für-Wort-Skript & Shot-List (`v7`, EN / DE)

| Segment & Chapter (EN) | Dauer (EN / DE) | Bild / Live-Choreografie & Selektoren | Sprechertext **EN** (`voice_r18fhqhrm44a`) | Sprechertext **DE** (`voice_r18fhqhrm44a`) |
| :--- | :--- | :--- | :--- | :--- |
| **`01_intro`** (`0:00`) | `7,06 s` / `8,40 s` | Editorial-Karte mit offiziellem Sugar-Push-Logo (`logo-512.png`) + 4 Vorschau-Chips | *“Want to dance West Coast Swing tonight – or plan a trip months ahead? `<short pause>` Here is a calm look at Sugar Push.”* | *„Du möchtest heute Abend West Coast Swing tanzen – oder eine Reise Monate voraus planen? `<short pause>` Hier ist ein ruhiger Blick auf Sugar Push.“* |
| **`02_home_walkthrough`** (`0:08`) | `15,51 s` / `16,60 s` | **Live `/` bzw. `/de/`:** Cursor → `Near me`/`In meiner Nähe` → Suchfeld → `#hero-city-pills` (`Europe` EN / `Berlin` DE) → Smooth-Scroll (`y=265`) auf alle 4 Kategorie-Karten → echter Klick auf `#lang-switcher-trigger` öffnet `EN / DE / FR / PL` | *“Start right on the homepage. Tap Near me, search any city, or pick a continent like Europe. `<short pause>` Regular classes, socials, Pro workshops, and W-S-D-C festivals all sit side by side – in four languages.”* | *„Starte direkt auf der Startseite. Tippe auf In meiner Nähe, suche eine Stadt oder wähle zum Beispiel Berlin. `<short pause>` Reguläre Kurse, Socials, Pro-Workshops und W-S-D-C-Festivals liegen übersichtlich nebeneinander – in vier Sprachen.“* |
| **`03_world_map`** (`0:24`) | `11,49 s` / `11,92 s` | **Live `/world-map/` bzw. `/de/weltkarte/` (einheitliche Kategoriefarben):** Echter Klick auf `All (` / `Alle (` → **`2.110 events · 44 countries`** → echter Klick auf `Pins` → ab `~0:31` 4 sanfte Zoom-Schritte (`mouse.wheel(0, -60)`) auf Mitteleuropa / Polen `(715, 342)` bis Cluster auf Länder & polnische Städte (`Warszawa`, `Kraków`, `Wrocław`, `Poznań`, `Łódź`, `Lublin`) aufgehen | *“Switch to the world map, tap All, and you immediately feel how alive this community is – `<short pause>` over twelve hundred active events and classes across thirty-five countries.”* | *„Wechselst du auf die Weltkarte und tippst auf Alle, spürst du sofort, wie lebendig diese Gemeinschaft ist – `<short pause>` über eintausendzweihundert aktive Termine und Kurse in fünfunddreißig Ländern.“* |
| **`04_timeline_tutorial`** (`0:36`) | `15,62 s` / `14,30 s` | **Live `/events/?home=zuerich&reg=100&pro=country&wsdc=country` (DE: `/de/events/...`):** Kurzer Einstieg bei **`y=240`** über der neuen einheitlichen Zürich-Filterleiste (`100 km`, `CH`-Split-Picker, Kategorie-Dots, `31 Dec`-Karte) → Smooth-Scroll zur Tourline-Rail → **Klick auf `• Jan 27 (20)`** → Halo auf 100 % unbeschnittene `CHF 10`/`20`/`5`-Pills → Halo auf gruppierte Stone-Gray-Box `2 parallel · same day` direkt über Einzeltermin `3 Jan` → Smooth-Scroll in nächste `2 parallel`-Box (`8 Jan`) → echter Klick auf `Details` → Smooth-Scroll `+240 px` | *“In the Events timeline, you plan your season calmly along the Tourline. `<short pause>` Prices are visible right away, overlapping weekends highlight gently – and one click on Details opens the full view whenever you want more.”* | *„In der Events-Timeline planst du dein Jahr ganz entspannt entlang der Tourline. `<short pause>` Preise sind sofort sichtbar, Überschneidungen werden dezent markiert – und ein Klick auf Details öffnet die volle Ansicht, wann immer du mehr wissen willst.“* |
| **`05_calendar_and_pros`** (`0:53`) | `14,77 s` / `13,49 s` | **2 Live-Clips + 0,35 s Crossfade:** (A) `/events/` (neue Standard-Filterleiste mit ausgegrautem `Off` & `Area`-Split-Picker) Klick auf `Subscribe to calendar` / `Kalender abonnieren` → Fokus auf `Apple` & `Google Calendar` · (B) `/pros/thibault-ramirez/` **ab `y=0`** (Header/Avatar/Champion) → Smooth-Scroll über Schwerpunkte & 2-Klick-YouTube & sticky `TRAVEL ROUTE` bis ganz runter zu **`Upcoming events (10)`** / **`Kommende Termine (10)`** | *“Subscribe once to keep your local scene synced in Apple or Google Calendar. `<short pause>` Or open a pro profile to explore their teaching focus, travel route, and upcoming events – all without a single cookie banner.”* | *„Abonniere deinen persönlichen Kalender-Feed einmalig für Apple oder Google. `<short pause>` Oder öffne ein Pro-Profil mit Schwerpunkten, Reiseroute und kommenden Terminen – komplett ohne ein einziges Cookie-Banner.“* |
| **`06_holistic_payoff`** (`1:08`) | `14,52 s` / `16,18 s` | Editorial-Karte mit offiziellem Sugar-Push-Logo, Craft-Headline *„Speed, craft, and zero ads.“* / *„Tempo, Sorgfalt und keine Werbung.“* & 5 Säulen (`Search & Near Me`, `World Map`, `Tourline`, `Calendar Sync`, `Pro Radar`) | *“Sugar Push isn't just another West Coast Swing calendar. `<short pause>` It's a holistic view of the dance – a quiet Swiss Army knife built with high standards for speed and craft, zero ads, and zero noise.”* | *„Sugar Push ist nicht einfach noch ein weiterer Kalender für West Coast Swing. `<short pause>` Es ist ein holistischer Blick auf diesen Tanz – ein ruhiges Schweizer Taschenmesser mit hohem Anspruch an Tempo und Sauberkeit, ganz ohne Hektik und ohne Werbung.“* |
| **`07_outro`** (`1:23`) | `11,92 s` / `12,83 s` | Editorial-Outro im Mantra-Clip-Stil: offizielles Logo, *„Every floor matters. Welcome to Sugar Push.“* / *„Jede Tanzfläche zählt. Willkommen bei Sugar Push.“*, *„Whether down the street every week or traveling across the globe.“*, `sugarpush.dance` & `1,60 s` ruhiges Nachhallen über aufblühendem Musikbett | *“Free, ad-free, and no account required. `<short pause>` Whether you dance down the street every week or travel across the globe: every floor matters. `<short pause>` Welcome to Sugar Push.”* | *„Kostenlos, werbefrei und ohne Account-Zwang. `<short pause>` Egal, ob du jede Woche vor deiner Haustür tanzt oder einmal um die Welt reist: Jede Tanzfläche zählt. `<short pause>` Willkommen bei Sugar Push.“* |
| **`08_community_endscreen`** (`1:37`) | `5,50 s` / `5,50 s` | **Ruhige 5,5-s-Endkarte über dem ausklingenden Ambient-Piano-Bett (ohne Sprache):** Offizielles Logo, *„Missing an event, spotted a bug, or have an idea?“* / *„Fehlt ein Termin, stimmt etwas nicht oder hast du eine Idee?“*, 3 Action-Pills, `sugarpush.dance/submit` (`/de/melden`) & freie rechte Fläche für YouTubes runden `@sugarpushdance`-Abo-Button | *(nur warm ausklingendes Musikbett)* | *(nur warm ausklingendes Musikbett)* |

### Nachbearbeitung einzelner Segmente (Schnell-Referenz)
* **Nur 1 Sprachclip neu einsprechen:** `python3 scripts/video/sugarpush-youtube-trailer/generate_tts.py en --only=04_timeline_tutorial`
* **Nur 1 Live-Screencast neu aufnehmen:** `python3 scripts/video/sugarpush-youtube-trailer/record_screencasts.py en --only=map` (`home|map|timeline|calpro`)
* **Karten + Thumbnail + Broadcast-MP4 neu bauen:** `python3 scripts/video/sugarpush-youtube-trailer/render_cards.py en && python3 scripts/video/sugarpush-youtube-trailer/build_final_broadcast.py en`
* Alle Details & DOM-Selektoren siehe [`scripts/video/sugarpush-youtube-trailer/README.md`](../scripts/video/sugarpush-youtube-trailer/README.md).

### Vormerkung & fertiger Skript-Entwurf für v8 *(vorgemerkt am 29.12.2026 — noch nicht generiert, wartet auf Go)*

* **Scope & wichtiger Bild-Ton-Befund:**
  * **Ziel von `v8`:** Aktuelle Live-Zahlen (Stand 29.12.2026: **`2.110` aktive Events & Kurse in `44` Ländern** — beim Go kurz live auf `https://sugarpush.dance/world-map/` gegenprüfen) in die Tonspur übernehmen und die `index.html`-Passage (`02_home_walkthrough`) frisch live neu aufnehmen; der übrige Text bleibt 1:1 unverändert.
  * **Wichtiger Befund im aktuellen `v7`-Skript ([`generate_tts.py`](../scripts/video/sugarpush-youtube-trailer/generate_tts.py)):** Die bisherigen Zahlen (`1.200` / `35`) stehen derzeit in **`03_world_map`** (sowie als Pillar #2 `"35 countries"` / `"35 Länder"` in [`render_cards.py`](../scripts/video/sugarpush-youtube-trailer/render_cards.py), `card_06_holistic_payoff()`, Z. 155 & 163), **nicht** in `02_home_walkthrough` (`index.html`). Deshalb reicht für die Zahlen ein gezieltes Audio-Re-Take von `03_world_map` (optional alternativ/zusätzlich auch in `02_home_walkthrough`), während `01`, `04`, `05`, `06` und `07` aus den geprüften `v2`-WAVs im Cache bleiben.
  * **Status der Skripte:** `scripts/video/sugarpush-youtube-trailer/*.py` bleiben bis zum Go unverändert, damit der live verifizierte `v7`-Stand 100 % reproduzierbar bleibt.

* **Fertiger Skript-Entwurf für `03_world_map` *(Pflicht-Update, nur Zahlen geändert)*:**
  * **Variante A *(Empfehlung — zukunftssicher, altert bei weiterem Wachstum nicht sofort)*:**
    * **TTS EN:** `"Switch to the world map, tap All, and you immediately feel how alive this community is – <short pause> over two thousand active events and classes across more than forty countries."`
    * **TTS DE:** `"Wechselst du auf die Weltkarte und tippst auf Alle, spürst du sofort, wie lebendig diese Gemeinschaft ist – <short pause> über zweitausend aktive Termine und Kurse in über vierzig Ländern."`
    * **VTT EN:** `"Switch to the world map, tap All, and see how alive this community is – over 2,000 active events and classes across 40+ countries."`
    * **VTT DE:** `"Auf der Weltkarte auf Alle tippen – sofort siehst du, wie lebendig die Szene ist: über 2.000 aktive Termine und Kurse in über 40 Ländern."`
    * **VTT PL:** `"Przejdź na mapę świata, kliknij Wszystkie i zobacz żywą społeczność – ponad 2 000 aktywnych wydarzeń i kursów w ponad 40 krajach."`
    * **VTT FR:** `"Passe sur la carte du monde, clique sur Tous et découvre une scène bien vivante – plus de 2 000 événements et cours dans plus de 40 pays."`
  * **Variante B *(tagesaktuelle exakte Länderzahl, Stand 29.12.2026 — beim Go kurz live prüfen)*:**
    * **TTS EN:** `"Switch to the world map, tap All, and you immediately feel how alive this community is – <short pause> over two thousand one hundred active events and classes across forty-four countries."`
    * **TTS DE:** `"Wechselst du auf die Weltkarte und tippst auf Alle, spürst du sofort, wie lebendig diese Gemeinschaft ist – <short pause> über zweitausendeinhundert aktive Termine und Kurse in vierundvierzig Ländern."`
    * **VTT EN:** `"Switch to the world map, tap All, and see how alive this community is – over 2,100 active events and classes across 44 countries."`
    * **VTT DE:** `"Auf der Weltkarte auf Alle tippen – sofort siehst du, wie lebendig die Szene ist: über 2.100 aktive Termine und Kurse in 44 Ländern."`
    * **VTT PL:** `"Przejdź na mapę świata, kliknij Wszystkie i zobacz żywą społeczność – ponad 2 100 aktywnych wydarzeń i kursów w 44 krajach."`
    * **VTT FR:** `"Passe sur la carte du monde, clique sur Tous et découvre une scène bien vivante – plus de 2 100 événements et cours dans 44 pays."`

* **Segment `02_home_walkthrough` (`index.html`):**
  * **Standard *(Empfehlung — unveränderter Wortlaut)*:** Bestehende geprüfte `v2`-Tonspur für `02_home_walkthrough` beibehalten (`0 €` TTS) und den Live-Screencast per `--only=home` (EN & DE) frisch auf der aktuellen `index.html` neu aufnehmen (zeigt die aktuellen Kachelzahlen live im Bild).
  * **Optionale Variante *(falls die aktuellen Zahlen auch/direkt auf `index.html` ausgesprochen werden sollen)*:**
    * **TTS EN:** `"Start right on the homepage. Tap Near me, search any city, or pick a continent like Europe. <short pause> Over two thousand regular classes, socials, Pro workshops, and W-S-D-C festivals across more than forty countries all sit side by side – in four languages."`
    * **TTS DE:** `"Starte direkt auf der Startseite. Tippe auf In meiner Nähe, suche eine Stadt oder wähle zum Beispiel Berlin. <short pause> Über zweitausend reguläre Kurse, Socials, Pro-Workshops und W-S-D-C-Festivals in über vierzig Ländern liegen übersichtlich nebeneinander – in vier Sprachen."`
    * **VTT EN:** `"Start right on the homepage: tap Near me, search any city, or pick a continent like Europe. Over 2,000 classes, socials, Pro workshops, and WSDC festivals across 40+ countries – in 4 languages."`
    * **VTT DE:** `"Starte auf der Startseite: In meiner Nähe, Stadt suchen oder direkt Berlin wählen. Über 2.000 Kurse, Socials, Pro-Workshops & WSDC-Festivals in über 40 Ländern – in 4 Sprachen."`
    * **VTT PL:** `"Zacznij na stronie głównej: Blisko mnie, szukaj miasta lub wybierz kontynent. Ponad 2 000 kursów, socials, warsztatów Pro i festiwali WSDC w ponad 40 krajach – w 4 językach."`
    * **VTT FR:** `"Commence sur l'accueil : Près de moi, recherche de ville ou choix d'un continent. Plus de 2 000 cours, socials, stages Pro et festivals WSDC dans plus de 40 pays – en 4 langues."`

* **Produktions-Checkliste sobald das Go für `v8` kommt:**
  1. Live-Zahlen auf `https://sugarpush.dance/world-map/` prüfen und Variante A vs. B final bestätigen (inkl. Entscheidung, ob `02_home_walkthrough`-Audio unverändert bleibt).
  2. `generate_tts.py`: nur `03_world_map` (ggf. + `02_home_walkthrough`) anpassen → `python3 scripts/video/sugarpush-youtube-trailer/generate_tts.py en --only=03_world_map` & `de --only=03_world_map` → neue WAVs einzeln per `view_file` komplett auf Glitches abhören + neues `v8`-WAV-Backup-ZIP erstellen.
  3. `record_screencasts.py`: `--only=home` (EN & DE) frisch auf `index.html` und `--only=map` (EN & DE, damit Clip-Länge & Weltkarten-Zahlen 1:1 zum neuen `03_world_map`-Audio passen) neu aufnehmen + je 3 Keyframes visuell abnehmen.
  4. `render_cards.py`: Pillar #2 in `card_06_holistic_payoff()` (Z. 155 & 163) von `"35 countries"` / `"35 Länder"` auf `"40+ countries"` / `"40+ Länder"` bzw. `"44 countries"` / `"44 Länder"` umstellen; bei verändertem Weltkarten-Stand `map-bg.png` vorher löschen und Thumbnail-Statistik mitziehen.
  5. `build_final_broadcast.py`: `OUT_PREFIX` → `v8`, Broadcast-Render (`-16 LUFS`, `ffprobe` + `ebur128`), Upload aller 14 Dateien in den Standard-Drive-Ordner [`videos`](https://drive.google.com/drive/folders/1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi) (`1EaOvlpwTuovQQ_fnpT-_RHviFCJZwUSi`), `manifest-v8.json` & Doku-/Upload-Kit-Sync im selben Commit.
