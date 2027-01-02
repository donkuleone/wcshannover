# Spezial-Feeds für `prompts/maintain_*.txt` (Sitemaps, `.ics`, `/wp-json/`, RSS)

*Kompakte Nachschlage-Liste für Veranstalter, deren normale Startseite schwer auslesbar ist (extrahiert aus den bisherigen `prompts/update_courses_*.txt` und `prompts/update_socials_*.txt`, Stand 02.01.2027).*

> **Nutzung:** Wenn ein `maintain_*`-Lauf eine der unten genannten Regionen pflegt, diese direkten Feeds vorrangig per `curl -sL` abfragen. **Keine** allgemeinen Websuchen.

## Allgemeine `curl`- & API-Hinweise (alle `maintain_*`-Läufe)
* **Admin-API (`sugarpush.dance/api/admin/*`):** Immer `curl` nutzen (bzw. expliziten `User-Agent`), **nicht** den Default-`User-Agent` von Python `urllib` (Cloudflare Error `1010`).
* **UA-Fallback bei `403`/`502`/`503`:** Manche WAFs (z. B. `frankfurt-tanzt.de`, `symphonyswing.de`, `choreocamp.com`, `fairbanksballroom.dance`, `michelledance.com`, `vmacpdx.com`) blockieren gespoofte Chrome-UAs mit `502`/`503`/`403`, liefern aber mit **Standard-`curl`-UA** sofort `HTTP 200 OK`. Bei `403`/`502`/`503` einmal ohne gespooften UA erneut testen; bei unvollständiger SSL-Kette (`manfred-s.de`, `pulse-dance.co.uk`) optional `curl -k`.
* **Stille 302-Fallbacks prüfen:** HTTP `200` allein genügt bei Ticketing-Links nicht (z. B. `passport.dance`: gültige Eventseite ~6 KB mit Datum im `<title>`, fehlende Termine leiten per `302` auf die ~185-KB-Übersichtsseite um).
* **Meta-Refresh & JS-Container:** Auf leere HTML-Stubs mit `<meta http-equiv="refresh">` (z. B. `dancefanatics.com` → `WannaDance/News.html`), Inertia.js `data-page`-JSON, eingebettete JSON-Arrays, JSON-LD oder versteckte Google-Calendar-ICS-IDs achten.
* **Bekannte `JS-only`/Wix-Kalender (Browser-Check / QA-Feed-Suche):** `westcoastswing-tokyo.com`, `dertanzbogen.at`, `tuetanzt.de`, `dfdancestudio.com`, `nextgenswingdance.com`, `hollywoodballroomdc.com` liefern per `curl` nur leere JS-Shells — in `maintain_*` nicht alle 2 Tage nutzlos blind stempeln; einmalige Suche nach versteckten `.ics`-/RSS-/`wp-json`-Feeds über `prompts/update_qa_enrichment.txt`.

---

## `maintain_de_nord_ost`
* **Leipzig:** `https://wcs-leipzig.de/wp-json/wp/v2/product?per_page=10` (aktuelle Termine, teils aktueller als die Startseite).
* **Potsdam:** `https://www.freiland-potsdam.de/` ist eine Inertia.js-App (Event-Daten stehen im HTML-Attribut `data-page` als JSON).
* *Bekannte Störung (02.01.2027):* `wcs-wednesdays.de` lehnt TCP-Verbindungen auf Port 443 ab.

## `maintain_de_west`
* **WAF/TLS-Tipps:** `frankfurt-tanzt.de` & `symphonyswing.de` liefern mit Standard-`curl`-UA `200 OK`; `manfred-s.de` benötigt `curl -k` (unvollständige Zertifikatskette).
* *Bekannte Störung (02.01.2027):* `tanzstudio-goedde.de` (Timeout), `westiecommunity.de` (TLS-Reset).

## `maintain_de_sued`
* **München (`dancewithus.live`):** Direkt-Unterseiten `/events/discover.html` und `/events/expand.html` listen komplette Kursblock-Termine.
* **Tübingen (`tuetanzt.de`):** `/tanzpartys` nennt 14-tägliche Sonntags-WCS „tanzbar“ (Einzeltermine nur im JS-Kalender).

## `maintain_at_ch_li` & `maintain_de_west` / `maintain_de_sued`
* **fomo.dance iCal (sekundäre Quelle, immer gegen offizielle Veranstalter-URL prüfen):**
  * Tirol (`AT`): `https://fomo.dance/api/ical/community/wcs-tirol?lang=de`
  * Weitere Städte (falls vorhanden): `https://fomo.dance/api/ical/community/<slug>?lang=de`
  * *Regel:* Keine Wochenkurse, *Peer Practices* oder „Registration opens“-Einträge übernehmen.
* **Embedded JSON / JSON-LD statt Browser-Fallback (`AT`/`CH`):**
  * `https://wcszh.ch/agenda`: Events liegen als JSON-Array (`category="our_party"`) im Raw-HTML.
  * `https://connydado.at/specials-events/events-festivals/`: `originalDates`-JSON-Array im Raw-HTML.
  * `wcsdance.ch`: Event-Seiten liefern sauberes `Event`-JSON-LD (`startDate`/`endDate`).
* *Bekannte `403`/404/SPA-Seiten (02.01.2027):* `airdancia.com` (`403`), `dancepoint.ch` (`403`), `wcsdance.ch/events/westie-lounge/` (`404`), `dertanzbogen.at` (JS-SPA).

## `maintain_benelux`
* **Niederlande (Sekundärquelle bei 403/SPA):** `https://westiesocials.nl/en/event/<id>` liefert zuverlässig `HTTP 200` per `curl`.
* *Bekannte `403`/SPA-Seiten (02.01.2027):* `wcslux.com` (`403`), `salsatipica.nl` (`403`), `hipsy.nl/event/246237-...` (`403`), `wcs-denhaag.nl/hague-anniversary-weekender` (`403`), `wcs-ania.com` (leere JS-Shell).

## `maintain_fr`
* **Versailles (`Kœur à Kœur`):** `https://www.koeurakoeur.com/agenda` (direktes HTML, ersetzt `airdancia.com`).
* *Bekannte `403`-Hürden (02.01.2027):* `airdancia.com` und `helloasso.com` blockieren `curl` mit `HTTP 403` — stattdessen offizielle Veranstalter-`/agenda`-Seiten oder `agendaswing.fr` / `ouvibrer.fr` / `thedanceatlas.com` nutzen.

## `maintain_gb_ie`
* **`passport.dance` (EastonSwing):** Aktive Termine liefern ~6-KB-Seiten mit Datum im `<title>`; fehlende Termine leiten per `302` auf `/book/passportdancees` (~185 KB) um.
* *Bekannte TLS-/Legacy-Hinweise (02.01.2027):* `pulse-dance.co.uk` (self-signed TLS, `curl -k` ok), `dancetheatreireland.com` (veraltetes Latin-1-HTML).

## `maintain_pl`
* **Warschau (`warsawsalsaclub.pl/grafik/`):** Im Plaintext fehlen Wochentags-Überschriften — im Raw-HTML sind Kurse eindeutig über `data-weekday="1"` (Mo) bis `"7"` (So) gruppiert.
* **Spiegel-/Alternativquellen bei `403`/JS-Bot-Check:**
  * Gliwice (Let's Dance, `lets-dance.pl/grafik` = `403`): `https://gama.gliwice.eu/7425-gliwice-west-coast-swing-w-gliwicach`
  * Katowice (Good Mood, `goodmood.dance` = JS-Check): `https://katosalsahub.pl/grafik.html`
* *Weitere JS-Checks (02.01.2027):* `havanasalsaclub.pl`, `salsafuerte.pl` (`429`).

## `maintain_eu_nord`
* **Dänemark – Kopenhagen (WordPress REST-API):**
  * Human Connection Forening: `https://humanconnection.dk/wp-json/wp/v2/product?per_page=50`
  * Danseparaplyen: `https://danseparaplyen.dk/wp-json/wp/v2/ajde_events?search=west+coast&per_page=100`
* **Schweden – Linköping (Dansarna):** `https://dans.se/dansarna/shop/?layout=dansarna_se&lang=sv` (sauberes HTML mit allen Kursen, Socials & Workshops).
* *Bekannte Sperre (02.01.2027):* `soenderris-sk.dk` (`HTTP 454` WAF Bot-Check).

## `maintain_eu_ost`
* **Slowakei – Bratislava (`wcs.sk`-Fallback bei Timeout):** `https://hapsy.co/de/e/concepts-wcs` spiegelt den kompletten Mon/Wed-Stundenplan (`wcs.sk` hatte `curl` Exit 28).
* **Ukraine – Kyiv (Telegram-Vorschau):**
  * Open Airs Kyiv: `https://t.me/s/openairskyiv` *(Achtung: „Bliss Point“ ist Kizomba, kein WCS; `ravadostudio.com.ua` ist Casino-Spam!)*
* *Bekannte `403`/SPA-Seiten (02.01.2027):* `tantsukeskus.ee` (`403`), `rigaswingsback.com` (`403`), `simplythewest.cz` (SPA).

## `maintain_eu_sued`
* **Slowenien (2 Requests für das ganze Land):** `https://wcs.si/dogodki/` (Events, inkl. SPA-Seiten wie `winterwestieweekend.dance`) & `https://wcs.si/tecaji/` (alle 5 Studios in Ljubljana, inkl. `wcs.kinesisrei.si` & `matjazbrinovec.si`).
* **Bulgarien – Sofia:**
  * WCS Sofia RSS-Feed: `https://wcs-sofia.com/feed/`
  * WCS Sofia Google-Calendar-ICS: `https://calendar.google.com/calendar/ical/a5725baf601101347323b60bf3c49021e3b9f0a59bfb8987cc47509e2a4e3d58%40group.calendar.google.com/public/basic.ics`
* *Bekannte `403`/Ausfälle (02.01.2027):* `swingfever.it` (`403`), `oazis.app` (`403`), `onevent.ro` (202 leer), `matjazbrinovec.si` (Status 0).

## `maintain_au_nz`
* **Kanonische Kurs-/Preis-Unterseiten:**
  * Christchurch (Code 03 Swing): `https://code03swing.com/class`
  * Sydney (WCSA): `https://www.dancewcsa.com.au/classessocials`
  * Wellington (Swing Central): `https://swingcentral.nz/classes`
  * Canberra (Audacity Dance): `https://www.audacitydance.com.au/classes.htm`
* *Bekannte `403`/SPA-Seiten (02.01.2027):* `dancevibe.com.au` (`403`), `latentrhythm.com` (JS-SPA).

## `maintain_ca`
* *Bekannte Störungen (02.01.2027):* `westiebootcamp.weebly.com` (`404`; `evntally.com` live), `westieunderground.ca` (`403`; `rideauswingcollective.ca` als Co-Host-Gegenprüfung).

## `maintain_us_northeast`
* **Jersey Westies (815+ Events, Google-Calendar-ICS):** `https://calendar.google.com/calendar/ical/6409ee181d5f00d781ee2da27eabc8511fbd4ed8e87a266279f950e90641f88d%40group.calendar.google.com/public/basic.ics`
* *Bekannte Störungen (02.01.2027):* `phillywestiedance.com` (eigene Socials eingestellt), `rockinballroom.club` (`403`).

## `maintain_us_midwest`
* **Detroit (`dancefanatics.com`):** Meta-Refresh führt zu `https://www.dancefanatics.com/WannaDance/News.html`.
* *Bekannte Störungen (02.01.2027):* `eventbrite.com/d/...`-Such-URLs liefern `HTTP 405`.

## `maintain_us_south`
* *Bekannte `403`/Ausfälle (02.01.2027):* `fun4tallykids.com` (`403`), `getbailar.com` (`403`), `dancemiddletn.com` (000), `thedancestudiofinder.com` (000).

## `maintain_us_west`
* *Bekannte `403`/`429`-Seiten (02.01.2027):* `downtownbillings.com` (`403`), `spotlightballroom.com` (`403`), `planomato.com` (`403`), `missioncityswing.com` (`429`).

## `maintain_asia_east_sea_levant`
* **Japan – Tokio / Osaka:**
  * Hajime Dance School Google-Calendar-ICS: `https://calendar.google.com/calendar/ical/admin%40hajimedancejapan.com/public/basic.ics`
  * Westie Tokyo Sitemaps: `https://www.westcoastswing-tokyo.com/sitemap.xml` & `https://www.westcoastswing-tokyo.com/blog-posts-sitemap.xml` *(Hinweis: Wix-Kalender rendert clientseitig — für exakte Termine Browser-Check nötig)*
* **Taiwan:**
  * Social Dance Taiwan (MEC-Sitemaps): `https://www.socialdancetaiwan.com/mec-events-sitemap1.xml` (ggf. bis `mec-events-sitemap4.xml`)
* **Südkorea (`weneed.dance`):** URL-Migration von `/en/socials/*` nach `/en/events/*` beachten.

---

*Pflege: Neu entdeckte direkte Feeds, Sitemaps oder ICS-URLs aus `POST /api/admin/feedback` (`source_discovery` / `tool_hint`) hier ergänzen.*
