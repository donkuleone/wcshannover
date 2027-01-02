# Spezial-Feeds für `prompts/maintain_*.txt` (Sitemaps, `.ics`, `/wp-json/`, RSS)

*Kompakte Nachschlage-Liste für Veranstalter, deren normale Startseite schwer auslesbar ist (extrahiert aus den bisherigen `prompts/update_courses_*.txt` und `prompts/update_socials_*.txt`, Stand 02.01.2027).*

> **Nutzung:** Wenn ein `maintain_*`-Lauf eine der unten genannten Regionen pflegt, diese direkten Feeds vorrangig per `curl -sL` abfragen. **Keine** allgemeinen Websuchen.

---

## `maintain_at_ch_li` & `maintain_de_west` / `maintain_de_sued`
* **fomo.dance iCal (sekundäre Quelle, immer gegen offizielle Veranstalter-URL prüfen):**
  * Tirol (`AT`): `https://fomo.dance/api/ical/community/wcs-tirol?lang=de`
  * Weitere Städte (falls vorhanden): `https://fomo.dance/api/ical/community/<slug>?lang=de`
  * *Regel:* Keine Wochenkurse, *Peer Practices* oder „Registration opens“-Einträge übernehmen.

## `maintain_eu_nord`
* **Dänemark – Kopenhagen (WordPress REST-API):**
  * Human Connection Forening: `https://humanconnection.dk/wp-json/wp/v2/product?per_page=50`
  * Danseparaplyen: `https://danseparaplyen.dk/wp-json/wp/v2/ajde_events?search=west+coast&per_page=100`

## `maintain_eu_ost`
* **Ukraine – Kyiv (Telegram-Vorschau):**
  * Open Airs Kyiv: `https://t.me/s/openairskyiv` *(Achtung: „Bliss Point“ ist Kizomba, kein WCS; `ravadostudio.com.ua` ist Casino-Spam!)*

## `maintain_eu_sued`
* **Bulgarien – Sofia:**
  * WCS Sofia RSS-Feed: `https://wcs-sofia.com/feed/`
  * WCS Sofia Google-Calendar-ICS: `https://calendar.google.com/calendar/ical/a5725baf601101347323b60bf3c49021e3b9f0a59bfb8987cc47509e2a4e3d58%40group.calendar.google.com/public/basic.ics`

## `maintain_asia_east_sea_levant`
* **Japan – Tokio / Osaka:**
  * Hajime Dance School Google-Calendar-ICS: `https://calendar.google.com/calendar/ical/admin%40hajimedancejapan.com/public/basic.ics`
  * Westie Tokyo Sitemaps: `https://www.westcoastswing-tokyo.com/sitemap.xml` & `https://www.westcoastswing-tokyo.com/blog-posts-sitemap.xml`
* **Taiwan:**
  * Social Dance Taiwan (MEC-Sitemaps): `https://www.socialdancetaiwan.com/mec-events-sitemap1.xml` (ggf. bis `mec-events-sitemap4.xml`)

---

*Pflege: Neu entdeckte direkte Feeds, Sitemaps oder ICS-URLs aus `POST /api/admin/feedback` (`source_discovery` / `tool_hint`) hier ergänzen.*
