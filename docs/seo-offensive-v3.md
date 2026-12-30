# WCS Hannover – v3 SEO-Offensive: Ideen & Umsetzungsplan

**Projekt:** [West Coast Swing Hannover & Region](https://www.wcs-hannover.de/)  •  **Repository:** [donkuleone/wcshannover](https://github.com/donkuleone/wcshannover)  •  **Branch:** `v3`  •  **Stand:** 15.12.2026  •  **Status: Planung**

## 1\. Ausgangslage & Zielsetzung

Mit dem erfolgreichen Umbau auf v2 (Vite \+ Preact \+ TypeScript, statischer 4-Stunden-Sync aus dem Google Sheet nach public/data/events.json und Hosting auf GitHub Pages) steht eine schnelle, wartungsarme technische Basis. Aus SEO-Sicht schöpft die Website ihr Potenzial jedoch erst teilweise aus: Die Sitemap enthält aktuell nur eine einzige URL (/), das eingebettete JSON-LD (buildEventsJsonLd) deckt maximal 25 von derzeit 112 datierten regionalen und 73 WSDC-Veranstaltungen ab und verweist im Feld url auf externe Seiten statt auf eigene Detailseiten. Zudem sind zentrale Alleinstellungsmerkmale wie die interaktive Event-Karte, der Vollbild-Monatskalender und der WCS BPM-Zähler für Suchmaschinen kaum als eigenständige Suchintentionen greifbar.

**Leitidee der v3 SEO-Offensive:** Die bestehenden Daten (events.json) und interaktiven Komponenten (Karte, Kalender, BPM-Zähler) werden ohne Framework-Wechsel über Vite Multi-Page-Builds und statische Vor-Generierung in eigene, suchmaschinenfreundliche Landingpages und Event-Detailseiten übersetzt – vollautomatisch aktualisiert bei jedem 4-Stunden-Sync.

**Ziel**: Alle aktiven Veranstaltungen (regional & optional WSDC) sauber in Google indizierbar machen und für Google Event Rich Results (DanceEvent) qualifizieren.

**Ziel**: Kartenplanung (/karte/), Kalenderplanung (/kalender/) und den BPM-Zähler (/bpm/) als eigenständige, direkt verlinkbare und rankende Major Features positionieren.

**Ziel**: Alle Design-, Marken- und Inhalts-Invarianten aus GEMINI.md (Soft-Navy-Design, feste Hauptnavigation, API-Key-freie Dienste, Tabu-Liste) vollständig bewahren.

**Nicht-Ziel**: Kein Server-Side-Rendering-Backend, keine neuen kostenpflichtigen Dienste, kein Wiedereinbau von Tabu-Bereichen (wie Einsteiger-FAQ oder FAQPage-JSON-LD).

## 2\. Kernideen & Strategische Säulen

### 2.1 Statische Event-Detailseiten & vollständiges DanceEvent-Schema (/events/\<slug\>/)

Google zeigt hervorgehobene Event Rich Results in den Suchergebnissen fast ausschließlich für einzelne Event-Detailseiten mit genau einem strukturierten DanceEvent-Objekt – nicht für aggregierte ItemList-Einträge auf einer Startseite. Da der GitHub-Workflow sync-events.yml ohnehin bei jeder Datenänderung neu baut, kann ein Build-Schritt aus public/data/events.json automatisch für jede aktive datierte Veranstaltung eine schlanke statische HTML-Seite unter /events/\<slug\>/index.html erzeugen.

* Individuelle SEO-Metadaten pro Termin: eigenes \<title\> (z. B. „WCS Party Hannover – Sa 16.01.2027 \| WCS Hannover“), sprechende meta description, eindeutiger canonical-Link und passende Open-Graph-Tags.  
* Vollständiges DanceEvent-JSON-LD: startDate inkl. Uhrzeit und ISO-8601-Zeitzone (+01:00 / \+02:00 aus uhrzeit), endDate, location mit PostalAddress und GeoCoordinates (aus lat/lng), organizer, offers (aus preis, inkl. 0 EUR bei kostenlosen Events), image (Fallback auf Community-Logo) sowie url auf die eigene Detailseite.  
* Nutzbarer Mehrwert für Besucher: Termin, Ort, Beschreibung, direkte Aktions-Buttons (Anmeldung, Website, Quelle), Kalender-Export (.ics & Google Kalender), Google-Maps-/Routen-Link sowie Rücksprung „Im Kalender & auf der Karte ansehen“ (Deep-Link #event-\<id\>).  
* Saubere Lebenszyklus-Automatisierung: Die Sitemap (public/sitemap.xml) wird bei jedem Sync automatisch mit allen aktiven Event-URLs aktualisiert. Abgelaufene Termine entfallen automatisch; eine eigene 404.html fängt alte Links freundlich ab und leitet zum aktuellen Live-Kalender.

### 2.2 Standalone BPM-Zähler (/bpm/)

Der bestehende BPM-Zähler (src/components/BpmModal.tsx) lässt sich über einen Vite Multi-Page-Entry als eigenständige, sofort ladende Tool-Seite unter https\://www\.wcs-[hannover.de](https://www.hannover.de/)/bpm/ bereitstellen. Die Logik (pointerdown \+ Leertaste, gleitender Mittelwert über 8 Intervalle, 180 ms Entprellung, 2,5 s Auto-Reset) und das Design (Soft-Navy \+ pinke EKG-Linie) bleiben zu 100 % geteilt, sodass keinerlei Code-Duplikation entsteht.

**SEO-Chance für /bpm/:** Suchanfragen wie „West Coast Swing BPM Zähler“, „WCS BPM Counter“, „BPM Tap Tempo Tanz“ oder „West Coast Swing Tempo Übersicht“ bringen überregionale Tänzerinnen und Tänzer direkt auf die Seite. Ergänzt um eine kompakte WCS-Tempo-Referenz (Slow / Mid / Fast), WebApplication-JSON-LD und Links zur Spotify-Playlist sowie zum Event-Kalender entsteht eine nachhaltige Evergreen-Landingpage.

### 2.3 Kartenplanung (/karte/) & Kalenderplanung (/kalender/) als Major Features

Die interaktive Event-Karte (Umkreissuche, Distanzberechnung ab Hannover, Routenplanung, DE/DACH/Europa-WSDC-Overlay) und der Vollbild-Monatskalender (Event-Chips, Mehrtages-Balken, 1-Klick-Export für Apple & Google Kalender) sind echte Alleinstellungsmerkmale. Um sie sowohl für Nutzer als auch für Google klar herauszustellen, erhalten beide Features eigene Einstiegsseiten sowie prominente Schnell-Einstiege auf der Startseite. Die folgende Übersicht zeigt Zielsetzung und Suchintention je Einstiegspunkt:

| Einstieg / URL | Suchintention & Ziel-Keywords | Direkte Funktion beim Öffnen | Schema.org-Typ |
| :---- | :---- | :---- | :---- |
| /karte/ | WCS Karte, West Coast Swing in meiner Nähe, Umkreissuche Niedersachsen/DE | Startet direkt in die große interaktive Event-Karte inkl. Filter, Umkreis-Kreis, WSDC-Overlay & Routen-Links | WebApplication \+ Place/Map-Kontext |
| /kalender/ | West Coast Swing Kalender 2026/2027, WCS Partys & Workshops Kalender | Startet direkt in die große Monatskalender-Planung inkl. Tagesdetails, WSDC-Overlay & .ics/Google-Export | WebApplication \+ Event-Übersicht |
| /bpm/ | WCS BPM Zähler, West Coast Swing BPM Counter, Tap Tempo Tanz | Vollbild-BPM-Zähler (Touch & Leertaste) \+ WCS Tempo-Zonen (Slow/Mid/Fast) \+ Spotify-Link | WebApplication (MusicApplication) |
| /events/\<slug\>/ | Konkreter Event-Name \+ Stadt \+ Datum/Jahr | Statische Event-Detailseite mit Termin, Ort, Beschreibung, Kalender-Export, Karte & Anmeldung | DanceEvent (Rich Result fähig) |

Auf der Startseite (/) werden diese drei Kern-Werkzeuge zusätzlich über kompakte, visuell klare Feature-Schnellzugriffe (z. B. im Übergang zwischen Hero und Veranstaltungsbereich) hervorgehoben, sodass neue Besucher sofort erkennen, dass sie hier nicht nur eine starre Liste, sondern eine interaktive Karten- und Kalenderplanung sowie einen BPM-Zähler erhalten. Im statischen HTML-Snapshot (vite.config.ts) werden diese Abschnitte semantisch mit Überschriften und internen Links verankert.

### 2.4 Flankierende SEO-, Social- & Strukturdaten-Maßnahmen

* Dedizierte 1200×630 Social-Preview-Bilder (Open Graph / Twitter): Eigene, lokal im Repo gehostete Vorschaubilder statt des quadratischen Google-Drive-Logos steigern die Klickrate beim Teilen in WhatsApp, Facebook und Google Discover (je ein Motiv für Startseite, Karte, Kalender und BPM-Zähler).  
* WebSite SearchAction im JSON-LD: Einbindung der bestehenden URL-Suche (https\://www\.wcs-[hannover.de](https://www.hannover.de/)/?q={search\_term\_string}), da urlState.ts den Parameter ?q= bereits nativ unterstützt.  
* Optionale Stadt-Landingpages (Ausbaustufe): Bei Bedarf lassen sich aus den über 20 gepflegten Städten im Sheet (z. B. /stadt/hannover/, /stadt/braunschweig/, /stadt/hildesheim/, /stadt/hameln/) statische Stadtseiten mit vorgefilterter Event-Liste und lokaler Karte generieren.

## 3\. Umsetzungsplan & Arbeitspakete (Branch v3)

Die Umsetzung auf dem Branch v3 erfolgt in drei klar abgegrenzten, einzeln test- und deploybaren Paketen. Jedes Paket kann über die bestehende Cloudflare-Pages-Vorschau auf Branch v3 live geprüft werden, bevor ein Merge nach main erfolgt.

| Paket | Fokus | Konkrete Arbeitsschritte | Betroffene Dateien / Module | Priorität |
| :---- | :---- | :---- | :---- | :---- |
| Paket 1 | Standalone-Tools & Major-Feature-Einstiege | Vite Multi-Page-Config für /bpm/, /karte/, /kalender/; gemeinsame BPM-Logik extrahieren; Vollbild-/Fokus-Start für Karte & Kalender; kompakte Feature-Highlights auf /; statischen HTML-Snapshot & sitemap.xml erweitern; Umami-Events ergänzen. | vite.config.ts, bpm/index.html, karte/index.html, kalender/index.html, src/components/BpmModal.tsx, HeroSection.tsx, EventMap.tsx, MonthCalendar.tsx, public/sitemap.xml | Hoch |
| Paket 2 | Event-Detailseiten & DanceEvent Rich Results | Build-Generator für statische Seiten dist/events/\<slug\>/index.html aus public/data/events.json; vollständiges DanceEvent-JSON-LD (Uhrzeit/TZ, GeoCoordinates, offers, image); Verlinkung aus EventCard/Snapshot; automatische Sitemap-Generierung im Sync; freundliche 404.html. | scripts/generate-event-pages.mjs (oder Vite-Plugin), src/lib/events.ts, scripts/sync-events.mjs, src/components/EventCard.tsx, public/404.html | Hoch |
| Paket 3 | Social-OG-Bilder, SearchAction & Feinschliff | Erstellung und Einbindung eigener 1200×630 OG-Bilder im Repo; WebSite SearchAction in index.html; optional statische Stadt-Landingpages (/stadt/\<city\>/); Google Search Console Prüfung (Rich Results Test & Sitemap-Einreichung). | public/og/\*.png, index.html, Unterseiten-Templates, optional scripts/generate-city-pages.mjs | Mittel |

**Prioritäts-Legende:  Grün (Hoch)** \= Direkter SEO- & UX-Hebel für v3-Launch   \|   **Gelb (Mittel)** \= Optimierung & Ausbau nach Kern-Launch

## 4\. Technische Leitplanken, Tracking & Qualitätssicherung

Alle Änderungen auf Branch v3 folgen strikt den Architektur- und Design-Invarianten aus GEMINI.md. Insbesondere bleiben die Hauptnavigation (Veranstaltungen, Geschichte, Impressum & Kontakt, Shop), der Soft-Navy-Hell-/Dunkelmodus, das Impressum sowie die bestehenden URL-Parameter vollständig erhalten. Neue Standalone-Seiten werden gezielt über die Feature-CTAs, das BPM-Modal und den Footer verlinkt.

* Umami Analytics: Jede neue Unterseite (/bpm/, /karte/, /kalender/, /events/\<slug\>/) bindet das cookie-freie Umami-Skript (data-domains auf Live-Domain) ein; neue Feature-CTAs erhalten sprechende Events und werden in GEMINI.md Abschnitt 5 dokumentiert.  
* Automatisierte Tests: Erweiterung der Vitest-Unit-Tests (Slug-Generierung, ISO-Startzeit-Parser, vollständiges DanceEvent-JSON-LD) sowie Playwright-E2E-Tests in tests/regression.spec.ts für /bpm/, /karte/, /kalender/ und Beispiel-Event-Detailseiten (Desktop & Mobile).  
* Staging & Rollout: Automatische Vorschau-Builds für Branch v3 auf Cloudflare Pages; Vorab-Prüfung mit dem Google Rich Results Test; nach erfolgreichem npm run test:all Merge nach main und Einreichung der erweiterten Sitemap in der Google Search Console.  
* Doku-Sync: Aktualisierung von GEMINI.md und .agents/skills/regression-check/SKILL.md jeweils im selben Commit mit den Code-Änderungen.

## 5\. Offene Entscheidungen vor Start der Umsetzung

Vor dem Start der ersten Implementierungs-Commits auf Branch v3 sollten drei kurze Design-Entscheidungen bestätigt werden:

1. Umfang der Event-Detailseiten in Paket 2: Sollen zunächst nur regionale Veranstaltungen (\~112 Termine) oder auch WSDC-Festivals (+73 Termine) eigene /events/\<slug\>/-Seiten erhalten?  
2. Reihenfolge der Pakete: Direkt mit Paket 1 (Standalone /bpm/, /karte/, /kalender/ \+ Feature-Showcase auf /) starten oder zuerst Paket 2 (Event-Detailseiten für maximale Google-Indizierung) vorziehen?  
3. Stadt-Landingpages (/stadt/\<ort\>/): Bereits im Rahmen von Paket 3 einplanen oder erst nach Auswertung der ersten Search-Console-Daten aus Paket 1 und 2 entscheiden?

## 6\. Backlinks & Externe Verlinkungen (Off-Page-SEO)

Übersicht über externe Websites und Portale, die auf wcs-[hannover.de](https://www.hannover.de/) verlinken, sowie notierte Kandidaten für weitere Backlinks und Kooperationen.

| Website / Portal | Status | Kontext / Relevanz | Notizen |
| :---- | :---- | :---- | :---- |
| [west-coast-swing.net](https://www.west-coast-swing.net/links/) | Aktiv (verlinkt) | Überregional · Szene-Portal | Verlinkung laut Betreiber umgesetzt (Rubrik „Links“ / Europäische Webseiten; Recrawl im Google-Index noch ausstehend). Rückverlinkung auf [wcs-hannover.de/netzwerk/](https://www.wcs-hannover.de/netzwerk/) aktiv. |
| [westcoastswing-hamburg.net](https://westcoastswing-hamburg.net/) | Angefragt (18.12.2026) | Norddeutschland · WCS-Community | Unabhängige WCS-Community für Hamburg & Norddeutschland. Auf [wcs-hannover.de/netzwerk/](https://www.wcs-hannover.de/netzwerk/) verlinkt; Anfrage für Rückverlinkung an Torsten Hauschildt am 18.12.2026 versendet. |
| [swing-hannover.de](https://www.swing-hannover.de/) | Angefragt (18.12.2026) | Regional · Swing-Szene | Lokale Swing-Community in Hannover (Lindy Hop, Charleston, Balboa, Blues, Shag, Boogie). Auf [wcs-hannover.de/netzwerk/](https://www.wcs-hannover.de/netzwerk/) verlinkt; Anfrage für Rückverlinkung am 18.12.2026 per E-Mail versendet. |
| [spokusa.de (SPOKUSA e.V.)](https://spokusa.de/kurse/tanzen/swing.html) | Angefragt (18.12.2026) | Regional · Verein (Hannover) | SPOKUSA e.V. Hannover – bereits prominent über Termine und [wcs-hannover.de/veranstalter/](https://www.wcs-hannover.de/veranstalter/) verlinkt; Anfrage für Rückverlinkung im Swing-/Tanzbereich (spokusa.de/kurse/tanzen/swing.html) am 18.12.2026 per E-Mail versendet. |
| [hannover.de](https://www.hannover.de/) | Notiert / Idee | Regional · Stadtportal | Offizielles Portal für Hannover (hohe lokale Autorität, z. B. Freizeit-/Veranstaltungs- oder Community-Eintrag). |

### **6.1 Eigene Rückverlinkung: Kuratierte Seite /netzwerk/ (Baustein 1 – Umgesetzt)**

Statt einer sitewide Footer-Linkliste erhalten befreundete Portale und Szene-Seiten ein eigenes, redaktionell kuratiertes Zuhause unter [https\://www\.wcs-hannover.de/netzwerk/](https://www.wcs-hannover.de/netzwerk/) (verlinkt im Footer unter „Planung & Werkzeuge“ als „Szene & Netzwerk“, aufgenommen in sitemap.xml, gepflegt in src/lib/network.ts).

* Aufbau in 3 Rubriken: Überregionale WCS- & Swing-Portale, Swing & Tanzszene in Hannover & Region sowie Hannover & Region (leere Rubriken bleiben automatisch ausgeblendet).  
* SEO- & Design-Standard: Vollwertige Links (rel="noopener noreferrer", bewusst ohne nofollow), 1–2 sachliche Sätze Mehrwert pro Seite im Soft-Navy-Stil ohne Banner/Emojis sowie Umami-Tracking (Netzwerk-Link).  
* Bereits eingetragen: West-Coast-Swing.Net (https\://www\.[west-coast-swing.net](https://www.west-coast-swing.net/links/)/), West Coast Swing Hamburg (https\://westcoastswing-hamburg.net/), West Coast Swing Stuttgart (https\://wcsstuttgart.dance/) und Swing Hannover (https\://www\.[swing-hannover.de](https://www.swing-hannover.de/)/).

### **6.2 Outreach-Liste: Weitere Communities & Portale (mit Kontakten)**

Recherchierte, aktive WCS- und Swing-Communities sowie überregionale Portale im DACH-Raum für gegenseitige Verlinkungen (priorisiert nach Themennähe, Reichweite und regionaler Nachbarschaft; Stand: 18.12.2026).

| Community / Portal | Region / Typ | Ansprechpartner | E-Mail / Kontaktweg | Ansatz & Priorität |
| :---- | :---- | :---- | :---- | :---- |
| [WCS Germany (wcsgermany.com)](https://www.wcsgermany.com/) | Deutschland · Portal | WCS Germany Team | [Formular: wcsgermany.com/wcs-map & /kalender](https://www.wcsgermany.com/wcs-map) | Sehr hoch: Direkte Eintragung auf der deutschen WCS-Karte & in der Community-Kalender-Übersicht. |
| [Westie Community (westiecommunity.de)](https://westiecommunity.de/) | Deutschland · Kalender | Fabio Vogt | hallo@westiecommunity.de | Zurückgestellt (18.12.2026) · Eher Wettbewerber (überregionaler WCS-Kalender) und derzeit keine Partnerlinks auf der Seite; vorerst kein Outreach. |
| [West Coast Swing Hamburg (westcoastswing-hamburg.net)](https://westcoastswing-hamburg.net/) | Hamburg & Norden | Torsten Hauschildt | WCS.Hamburg@gmail.com | Angefragt (18.12.2026) · Sehr hoch: Bereits auf /netzwerk/ verlinkt; Anfrage an Torsten Hauschildt versendet. |
| [West Coast Swing Stuttgart (wcsstuttgart.dance)](https://wcsstuttgart.dance/) | Stuttgart · Community | Phillip Stockmann | phillip@wcsstuttgart.dance | Angefragt (18.12.2026) · Auf /netzwerk/ verlinkt; E-Mail-Anfrage an Phillip Stockmann versendet (Seite hat derzeit noch keine Partnerlinks). |
| [Westiefeld (westiefeld.de)](https://westiefeld.de/) | Bielefeld / OWL · Nachbarregion | Franzi & Marvin | Kontaktformular / E-Mail im Impressum auf westiefeld.de | Hoch: Aktive Nachbar-Community (OWL) im Einzugsgebiet; regionale Vernetzung & Gegentausch. |
| [Swing Hannover (swing-hannover.de)](https://www.swing-hannover.de/) | Hannover · Swing-Szene | Swing Tanz Kultur Hannover e. V. (u. a. Alexandra Kreiser) | swingtanzkulturhannover@gmail.com | Angefragt (18.12.2026) · Hoch: Bereits auf /netzwerk/ verlinkt; E-Mail-Anfrage versendet. |
| [SPOKUSA e.V. (spokusa.de)](https://spokusa.de/kurse/tanzen/swing.html) | Hannover · Verein | Jens Kunze (Kursbereich) / Bettina Harborth (GF) | info@spokusa.de · Tel. 0511 70 23 60 | Angefragt (18.12.2026) · Hoch: Bereits über Termine & /veranstalter/ verlinkt; E-Mail-Anfrage versendet. |
| [WCS Connection e.V. (wcs-connection.de)](https://wcs-connection.de/de) | Berlin · Verein | Vereinsvorstand WCS Connection e.V. | info@wcs-connection.de | Mittel: Gemeinnütziger Berliner WCS-Verein (gegr. 2024); Community-Vernetzung. |
| [Berlin loves WCS (berlin-loves-wcs.de)](https://berlin-loves-wcs.de/) | Berlin · Community | Clevi Dance GmbH | hello@berlin-loves-wcs.de | Mittel: Große Berliner WCS-Plattform; überregionale Vernetzung. |
| [Cologne Swing Connection (cologneswingconnection.de)](https://cologneswingconnection.de/) | Köln / NRW · Community | Team (Kadidja, Fabian, Tim) | Kontakt über cologneswingconnection.de | Mittel: Aktive Kölner WCS-Community; überregionale Vernetzung. |
| [West Coast Swing Freiburg (westcoastswing-freiburg.de)](http://www.westcoastswing-freiburg.de/) | Freiburg · Community | Betreiber WCS Freiburg | happyjonas@yahoo.com | Mittel: Regionale WCS-Übersichtsseite in Süddeutschland. |
| [westcoastswing.at (Traun / AT)](https://www.westcoastswing.at/wordpress/) | Österreich · Verein | Gerald Reschner (Obmann) | info@westcoastswing.at | Optional (DACH): Österreichischer WCS-Verein; passend zu unserem DACH-WSDC-Planer. |

### **6.3 Vorgenerierte Anschreiben (E-Mail-Vorlagen für Outreach)**

*Hinweis zur Strategie: Keine Vorab-Zusage für Startseiten-Links (gemäß Baustein 1 bleibt die Startseite ruhig und alle Szene-Partner erhalten ein gleichwertiges, redaktionelles Zuhause auf https\://www\.wcs-hannover.de/netzwerk/ – Vereins-/Anbieter-Partner sind ohnehin über Termine und /veranstalter/ verlinkt).*

**1\) SPOKUSA e.V. Hannover (info@spokusa.de · Ansprechpartner: Jens Kunze / Team)**

Betreff: West Coast Swing Hannover – Verlinkung auf eurer Swing-Seite?

Hallo Jens, hallo liebes SPOKUSA-Team,

wir betreiben mit https\://www\.wcs-hannover.de/ eine unabhängige, nicht-kommerzielle Community-Übersicht für alle West-Coast-Swing-Kurse, Partys und Workshops in Hannover und der Region.

Eure West-Coast-Swing-Kurse, Partys und Vereinsinfos bei SPOKUSA haben wir bereits fest bei uns eingebunden – sowohl direkt bei den einzelnen Terminen als auch in unserer regionalen Anbieter-Übersicht (https\://www\.wcs-hannover.de/veranstalter/) mit Direktlinks zu eurer Kursseite und Mitgliedschaftsinfo.

Hättet ihr Lust, im Gegenzug auf eurer Swing-Seite (spokusa.de/kurse/tanzen/swing.html) einen kurzen Hinweis bzw. Link auf https\://www\.wcs-hannover.de/ zu setzen? Das hilft Einsteiger:innen und Tänzer:innen aus Hannover, alle regionalen Partys und Übungsmöglichkeiten auf einen Blick zu finden.

Viele Grüße

Rolf

West Coast Swing Hannover & Region (www\.wcs-hannover.de)

**2\) Swing Hannover / Swing Tanz Kultur Hannover e. V. (swingtanzkulturhannover@gmail.com)**

Betreff: Gruß aus der Hannoverschen WCS-Szene – Verlinkung auf wcs-hannover.de

Hallo liebes Swing-Hannover-Team,

viele Grüße aus der West-Coast-Swing-Community in Hannover! Mit https\://www\.wcs-hannover.de/ pflegen wir eine unabhängige Übersicht aller WCS-Partys, Kurse und Workshops in Hannover und Umgebung.

Da sich die klassische Swing-Szene und West Coast Swing in Hannover super ergänzen, haben wir swing-hannover.de bereits auf unserer kuratierten Netzwerk-Seite (https\://www\.wcs-hannover.de/netzwerk/) mit einer kurzen Vorstellung verlinkt.

Falls ihr auf swing-hannover.de eine passende Stelle (z. B. bei Links, Community oder Partnern) habt, würden wir uns riesig über einen gegenseitigen Link auf https\://www\.wcs-hannover.de/ freuen.

Herzliche Grüße und bis bald mal auf der Tanzfläche

Rolf

West Coast Swing Hannover & Region (www\.wcs-hannover.de)

**3\) West Coast Swing Hamburg (WCS.Hamburg@gmail.com · Ansprechpartner: Torsten Hauschildt)**

Betreff: Gruß aus Hannover – gegenseitige Verlinkung für die WCS-Szene im Norden?

Hallo Torsten,

vielen Dank erst mal für deine tolle Arbeit mit westcoastswing-hamburg.net – die Seite ist für die norddeutsche WCS-Szene eine echte Institution!

Für Hannover und das Umland haben wir mit https\://www\.wcs-hannover.de/ ebenfalls eine unabhängige Community-Plattform mit Event-Kalender, Karte, Jahres-Planer und BPM-Zähler aufgebaut. Deine Seite haben wir bei uns bereits auf unserer Netzwerk-Seite (https\://www\.wcs-hannover.de/netzwerk/) verlinkt und vorgestellt.

Hättest du Lust, https\://www\.wcs-hannover.de/ im Gegenzug bei dir unter den Link-Tipps für Hannover & Region aufzunehmen?

Viele Grüße aus Hannover

Rolf

West Coast Swing Hannover & Region (www\.wcs-hannover.de)

**4\) Weitere WCS-Communities & Portale (z. B. Westie Community, WCS Stuttgart, Westiefeld, Berlin, Köln, Freiburg, AT)**

Betreff: Vernetzung in der deutschen WCS-Szene – wcs-hannover.de & \[Name der Seite\]

Hallo \[Name / Team\],

viele Grüße aus Hannover! Mit https\://www\.wcs-hannover.de/ betreiben wir eine unabhängige, nicht-kommerzielle Community-Website für West Coast Swing in Hannover und der Region (mit Event-Kalender, interaktiver Karte, WSDC-/Pro-Event-Planer und BPM-Zähler).

Wir bauen gerade unsere kuratierte Netzwerk-Seite für die deutschsprachige WCS-Szene auf (https\://www\.wcs-hannover.de/netzwerk/) und nehmen \[Name der Seite\] dort sehr gerne mit einem kurzen Vorstellungstext auf.

Habt ihr Lust auf eine gegenseitige Verlinkung – z. B. in eurer Link-Rubrik, eurer Community-Übersicht oder eurem Kalender? Wir freuen uns über eine kurze Rückmeldung!

Viele Grüße

Rolf

West Coast Swing Hannover & Region (www\.wcs-hannover.de)

**5\) Kurztext für Einreichungsformular bei WCS Germany (wcsgermany.com/wcs-map & /kalender)**

Name/Titel: West Coast Swing Hannover & Region (Community-Kalender & Event-Planer)

Website: https\://www\.wcs-hannover.de/

Kurzbeschreibung: Unabhängige, nicht-kommerzielle Community-Plattform für West Coast Swing in Hannover & Region mit aktuellem Event-Kalender, interaktiver Karte, Anbieter-Vergleich, WSDC-/Pro-Jahresplaner und BPM-Zähler. (Wir verlinken wcsgermany.com im Gegenzug sehr gerne auf https\://www\.wcs-hannover.de/netzwerk/.)

### 6.4 Wiederverwendbare Beschreibungstexte für Rückverlinkungen (Partnerseiten)

Vorlagen für befreundete WCS-Communities, Vereine und Portale, die auf [www\.wcs-hannover.de](https://www.wcs-hannover.de/) verlinken möchten (z. B. zuerst versendet an Phillip Stockmann / wcsstuttgart.dance am 18./19.12.2026).

**Name / Ankertext:** West Coast Swing Hannover & Region (alternativ kurz: WCS Hannover)

**URL:** [https\://www\.wcs-hannover.de/](https://www.wcs-hannover.de/)

**Standard-Beschreibung (2 Sätze, empfohlen für Community- und Netzwerk-Seiten):**

Unabhängige, nicht-kommerzielle Community-Plattform für West Coast Swing in Hannover und Umgebung mit aktuellem Party-, Kurs- und Workshop-Kalender sowie einer interaktiven Übersichtskarte aller regionalen Angebote. Dazu gibt es nützliche Tools wie einen Anbieter-Vergleich, einen WSDC- und Pro-Event-Jahresplaner (Deutschland & Europa) sowie einen BPM-Zähler.

**Kurzfassung (1 Satz, für kompakte Linklisten / Formulare):**

Unabhängige, nicht-kommerzielle Community-Plattform für West Coast Swing in Hannover & Region mit Event-Kalender, interaktiver Karte, Anbieter-Vergleich, WSDC-/Pro-Jahresplaner und BPM-Zähler.

**Englische Kurzfassung (optional, z. B. für internationale Partnerseiten):**

Independent, non-commercial community platform for West Coast Swing in Hannover and the surrounding region – featuring an up-to-date social, class and workshop calendar, interactive map, local provider overview, WSDC/Pro event planner, and BPM counter.

## 7\. Automatische Suchmaschinen-Benachrichtigung beim Deploy (IndexNow)

**Status:** Umgesetzt (aktiv in .github/workflows/deploy.yml auf main). Nach jedem erfolgreichen GitHub-Pages-Deploy meldet scripts/submit-indexnow.mjs automatisch alle kanonischen, indexierbaren URLs aus der frisch gebauten dist/sitemap.xml über den offiziellen Multi-Engine-Hub [IndexNow (api.indexnow.org)](https://www.indexnow.org/) an alle teilnehmenden Suchmaschinen.

| Suchmaschine / Dienst | Anbindung | Abdeckung & Hinweis |
| :---- | :---- | :---- |
| Microsoft Bing | Direkt via IndexNow | Sofortige Benachrichtigung bei jedem Code- oder Event-Deploy auf main. |
| DuckDuckGo, Ecosia, Yahoo | Indirekt über Bing-Index | Profitieren automatisch von der Bing-IndexNow-Einreichung. |
| ChatGPT Search & Microsoft Copilot | Indirekt über Bing-Index | KI-Suchen auf Bing-Basis erhalten aktualisierte Event- & Planerseiten schneller. |
| Yandex, Naver, Seznam.cz, Yep | Direkt via IndexNow-Hub | Werden über denselben zentralen POST an api.indexnow.org automatisch mitversorgt. |
| Google | Nicht über IndexNow | Google unterstützt IndexNow derzeit nicht; weiterhin über robots.txt \+ sitemap.xml sowie gezielte URL-Prüfung in der Google Search Console abgedeckt (Google Indexing API ist offiziell auf JobPosting & BroadcastEvent beschränkt). |

* **Öffentliche Domain-Verifizierung (API-Key-frei):** Die statische Key-Datei liegt unter public/5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt und wird beim Deploy live unter [https\://www\.wcs-hannover.de/5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt](https://www.wcs-hannover.de/5b2b3a9b0ef1213d5ae195af2c9dbd3d.txt) ausgeliefert (kein Secret erforderlich).  
* **Deploy-Integration (.github/workflows/deploy.yml, Stand 30.12.2026):** Beide Brands (`www.wcs-hannover.de` und `sugarpush.dance`) reichen nach dem Cloudflare-Pages-Deploy **diff-basiert mit Safety-Cap** über `scripts/submit-indexnow.mjs --state-file .indexnow-cache/<brand>/urls.json --max-urls 250` ein (State liegt im GitHub-Actions-Cache `actions/cache/restore@v4` + `save@v4`). Es werden nur noch **neue und entfernte URLs** seit dem letzten erfolgreichen Deploy gemeldet; bei unveränderter Sitemap entfällt der API-Aufruf komplett (vermeidet Rauschen/Throttling bei Bing). Der Default-Safety-Cap (`250 URLs/Deploy`, über `--max-urls` / `INDEXNOW_MAX_URLS` konfigurierbar) schützt zusätzlich vor Bursts: Bei Cache-Miss (`previousUrls === null`) und `> 250` Sitemap-URLs wird der State **ohne API-Massenversand** neu initialisiert (`init-seed-only`). Bei sehr großen Diffs (`> 250` geänderte URLs) werden pro Deploy maximal 250 URLs gemeldet (neue URLs vor Entfernungen) und nur der tatsächlich gemeldete Teil im State fortgeschrieben, sodass verbleibende URLs bei Folgedeploys ohne Verlust nachgezogen werden. Der State wird erst nach HTTP 200/202 aller Batches aktualisiert; optional übersteuert `--force-full` sowohl Diff-Modus als auch Safety-Cap bewusst.
* **Qualitätssicherung & lokale Prüfung:** Die URL-Extraktion, Diff-Berechnung (`computeSitemapUrlDiff`), Einreichungsplanung inkl. Safety-Cap (`planIndexNowSubmission`), Batch-Aufteilung und Payload-Erzeugung sind in `src/lib/indexnow.ts` gekapselt und per Vitest (`src/lib/indexnow.test.ts`, inkl. Paritätsprüfung gegen `scripts/submit-indexnow.mjs`) getestet; lokal lässt sich der Versand jederzeit gefahrlos mit `npm run indexnow:dry` testen.
* **SEO-Metadaten-Qualitätsinvariante (Stand 30.12.2026):** Alle indexierbaren Seiten beider Brands (`!noindex`, self-canonical) halten verbindliche Google-/Bing-Budgets ein: `<title>` **15–70 Zeichen** (dekodiert; verhindert Bings `Title too long`), `<meta name="description">` **45–160 Zeichen** (dekodiert), gültiges HTTPS-`canonical`, `og:title` und `og:description`. Dynamische SSG-Titel nutzen `fitSeoTitle()` / `buildEventSeoTitle()` / `getShortBrandTitle()` aus `src/lib/seo.ts`; harte Prüfung in `scripts/check-seo-integrity.mjs` (jeder Build) und `scripts/check-seo-live.mjs` (wöchentlich live).

## 8\. PageRank, Domain-Autorität & SEO-Baseline (Stand 18.12.2026)

### 8.1 Einordnung: Gibt es den Google PageRank noch?

* **Intern bei Google: Ja.** Laut Googles offizieller Dokumentation zu den Ranking-Systemen bleibt PageRank (weiterentwickelt als Link-Analyse-System) ein Kernbestandteil der Google-Suche – heute jedoch nur noch als ein Signal unter vielen neben Inhaltsqualität, Relevanz und Nutzererlebnis.  
* **Öffentlich abrufbar: Nein.** Der bekannte öffentliche Toolbar PageRank (Skala 0–10) wurde von Google bereits im Dezember 2013 letztmals aktualisiert und im April 2016 vollständig abgeschaltet. Einen offiziellen, extern ablesbaren PageRank-Wert gibt es seitdem für keine Website mehr.  
* **Aussagekräftige Ersatz- & Vergleichsmetriken:** Für Vorher-Nachher-Vergleiche dienen heute Drittanbieter-Schätzwerte wie [Ahrefs Domain Rating (DR)](https://ahrefs.com/website-authority-checker), Moz Domain Authority (DA), Semrush Authority Score (AS) oder Open PageRank (auf Common-Crawl-Basis) sowie – am verlässlichsten – reale Google-Rankings und Klick-/Impressionsdaten aus der [Google Search Console](https://search.google.com/search-console).

### 8.2 Baseline-Snapshot vom 18.12.2026 (Vergleichswerte)

Die folgenden Messwerte dokumentieren den Ausgangsstand kurz nach dem Livegang von v3 (inkl. Event-Detailseiten, /netzwerk/ und IndexNow) als Referenz für spätere SEO-Vergleiche.

| Kennzahl / Quelle | Stand 18.12.2026 | Einordnung & Vergleichszweck |
| :---- | :---- | :---- |
| Google PageRank (öffentlich) | Nicht verfügbar (eingestellt 04/2016) | Intern bei Google weiter aktiv, aber extern nicht messbar. |
| Live-Sitemap (sitemap.xml) | 236 kanonische URLs | Startseite, Tool-Seiten (/planer/, /karte/, /kalender/, /bpm/, /veranstalter/, /netzwerk/, /wsdc/) \+ statische Event-Detailseiten. |
| Tranco Top-1M-Ranking | Nicht gelistet (ranks: \[\]) | Normal für junge regionale Nischen-Domain; langfristige Benchmark. |
| Öffentliche Authority-Indexes (Open PageRank / DR / DA) | Noch kein öffentlicher Eintrag | Frische Domain; erste messbare Werte nach Backlink-Aufbau (Abschnitt 6\) und Crawling-Zyklen erwartet. |
| Sichtbare externe Erwähnungen im Google-Index | 2 Reddit-Launch-Posts (17.12.2026: r/WestCoastSwing, r/Hannover); west-coast-swing.net laut Betreiber aktiv (Recrawl ausstehend) | Ausgangsbasis vor dem aktiven Vereins- und Community-Outreach (Abschnitt 6.2). |
| Google Search Console (Klicks / Impressionen / Ø-Position) | Erste 7 Tage (13.–19.12.2026): 23 Klicks · 272 Imp · Ø CTR 8,46 % (Details siehe 8.5 & 8.6) | Einzige offizielle Google-Datenquelle für reale Sichtbarkeit (monatlicher Vergleich empfohlen). |

### 8.3 Google-Ranking-Stichprobe zentraler Suchbegriffe (18.12.2026)

| Suchanfrage (Google-Stichprobe) | Ranking www\.wcs-hannover.de (Top 10\) | Rankende URL(s) & Beobachtung |
| :---- | :---- | :---- |
| west coast swing hannover karte / planer | Platz 1, 2, 7, 9, 10 | Startseite (#1), /karte/ (#2), /kalender/ (#7), /bpm/ (#9), Event-Seite (#10) – sehr starke Tool-Sichtbarkeit. |
| west coast swing kalender hannover | Platz 3 & 4 | Startseite (#3) & SPOKUSA-Event-Detailseite (#4) direkt hinter WCS Hamburg & Stadtkind. |
| wcs hannover | Platz 4 & 8 | Event-Detailseite (#4) & /kalender/ (#8); Startseite noch nicht vor den Unterseiten. |
| west coast swing hannover party | Platz 5 | SPOKUSA-Event-Detailseite bereits in den Top 5; Reddit-Post auf #3. |
| west coast swing hannover | Nicht in Top 10 | Dominiert von etablierten Vereinen/Tanzschulen (SPOKUSA, TTC Gelb-Weiß, Hannover 96, Kressler, Bodscheller); Reddit-Post auf #7. |
| west coast swing veranstaltungen hannover | Nicht in Top 10 | Dominiert von Let's Dance e.V., SPOKUSA, TTC Gelb-Weiß und udansa. |
| west coast swing hannover kurse | Nicht in Top 10 | Dominiert von Hannover 96, TTC Gelb-Weiß, SPOKUSA, Kressler und Wiesrecker. |
| west coast swing bpm zähler | Nicht in Top 10 | Überregional stark umkämpft (Reddit, YouTube, Music4Dance). |
| west coast swing events deutschland / wsdc events europa | Nicht in Top 10 | Dominiert von worldsdc.com, wcsgermany.com, thedanceatlas.com und yourdancebuddy.com. |

**Fazit & Vergleichsrhythmus:** Für spezifische Tool- und Termin-Suchanfragen (Kalender, Karte, Party, WCS Hannover) rankt wcs-hannover.de bereits kurz nach dem Launch in den Top 5–10. Für die stark umkämpften Haupt-Keywords („west coast swing hannover“, „veranstaltungen“, „kurse“) sind nun vor allem thematisch starke Backlinks (Abschnitt 6\) und wachsendes Domain-Alter der größte Hebel. Empfohlen wird ein erneuter Abgleich dieser 9 Stichproben plus Google Search Console alle 4–8 Wochen.

### 8.4 Ziel-PageRank & Autoritäts-Zielkorridor (Nische West Coast Swing)

Da der öffentliche Google PageRank (0–10) nicht mehr existiert, definiert die folgende Übersicht realistische Zielwerte für unsere Nische – sowohl als historisches PageRank-Äquivalent (zur Einordnung) als auch in modernen Ersatzmetriken (Ahrefs DR, Moz DA, Open PageRank) und konkreter Backlink-Menge.

| Ziel-Stufe / Suchanfragen | Hist. PageRank-Äquivalent (0–10) | Ahrefs DR / Moz DA / Open PR | Benötigte Referring Domains (Qualität) | Realistischer Zeithorizont |
| :---- | :---- | :---- | :---- | :---- |
| Top 3 lokal („West Coast Swing Hannover“, „WCS Party/Kurse Hannover“) | PR 2–3 | DR 10–15 · DA 15–20 · OPR 2,5–3,0 | 8–12 saubere Backlinks aus Vereinen, Tanzschulen & WCS-Szene | 3–6 Monate |
| Platz 1 lokal („West Coast Swing Hannover“ – Hauptziel) | PR 3–4 | DR 15–25 · DA 20–30 · OPR 3,0–4,0 | 15–25 thematisch starke Backlinks (Hannover-Vereine, norddeutsche/DE WCS-Communities, lokale Stadt-/Eventportale) | 6–12 Monate |
| Top 3–5 überregional / DACH („WCS Events Deutschland“, „WSDC Europa“, „WCS BPM Zähler“) | PR 4–5 | DR 30–40 · DA 35–45 · OPR 4,0–5,0 | 40+ Backlinks inkl. überregionaler WCS-Portale, europäischer Event-Organisatoren & Tanz-Communities | 12–24+ Monate |

* **Warum PR 3–4 (bzw. DR 15–25) für Platz 1 in Hannover ausreicht:** Die direkten Wettbewerber auf Seite 1 (spokusa.de, ttc-gelb-weiss.de, kressler.de, bodscheller.de, psh-bult.de) sind regionale Vereine und Tanzschulen mit niedriger bis mittlerer Domain-Autorität. Einzige Ausnahme mit sehr hoher Domain-Autorität ist hannover96.de – dort rankt jedoch nur eine einzelne, statische Kurs-News. Gegen solche Einzelseiten setzt sich eine spezialisierte, ständig aktualisierte Community-Plattform mit hoher thematischer Tiefe (Topical Authority) bereits mit solidem regionalem Linkprofil durch.  
* **Wichtigster Hebel neben der reinen Kennzahl:** Qualität schlägt Masse. Schon 10–15 echte, thematisch passende Links aus Hannover (z. B. SPOKUSA, TTC Gelb-Weiß, Let's Dance e.V., swing-hannover.de, hannover.de) und der deutschen WCS-Szene (west-coast-swing.net, westcoastswing-hamburg.net, wcsgermany.com) mit natürlichen Ankertexten („West Coast Swing Hannover“, „WCS Hannover“) wirken deutlich stärker als Dutzende generische Verzeichnis-Links.

### 8.5 Google Search Console – Indexierungs-Baseline (Stand 21.12.2026)

Erster vollständiger Abgleich der Google Search Console (Seiten-Indexierung) für beide Brands nach dem Multi-Page-/Event-Detailseiten-Rollout und dem Soft Launch von `sugarpush.dance`.

| Kennzahl | `www.wcs-hannover.de` | `sugarpush.dance` |
| :---- | ---: | ---: |
| URLs in aktueller Sitemap (Build) | **813** (397 DE + 397 EN + 19 andere) | **802** (383 EN + 383 DE + 36 andere) |
| GSC **Indexiert** | **402** | **3** |
| GSC **Nicht indexiert** | **314** | **22** |
| – *Gecrawlt – zurzeit nicht indexiert* | **288** *(Validierung: fehlgeschlagen)* | **17** *(Validierung: nicht gestartet)* |
| – *Alternative Seite mit richtigem kanonischen Tag* | **15** | **3** |
| – *Seite mit Weiterleitung* | **11** | **2** |

#### Detailauswertung der 288 „Gecrawlt – zurzeit nicht indexiert“-URLs (`www.wcs-hannover.de`)

* **Crawl-Zeitpunkt:** 283 URLs am 19.12.2026, 5 URLs am 20.12.2026 (ein einzelner initialer Crawl-Schub). 284 URLs sind noch in der aktuellen Sitemap, 4 bereits abgelaufen (19.12.2026).
* **Sprachverteilung:** **247 URLs (85,8 %) sind `/en/events/…`**, nur **39 URLs (13,5 %) sind DE `/events/…`**, plus 2 sonstige (`/melden/`, `/en/planner/`).
* **Regionale Aufteilung (Luftlinie ab Hannover):**
  * **DE (`/events/…`, 39):** 11 regional (`≤ 175 km`, meist Randregionen/Kurse; unter 50 km nur Hameln), **22 überregional (`> 175 km` / Ausland**, z. B. Oslo, Lissabon, Budapest, Tromsø, Krakau, Brüssel, Zürich, Berlin, Köln), 0 WSDC, 6 nicht zugeordnet/abgelaufen.
  * **EN (`/en/events/…`, 247):** 96 regional (`≤ 175 km`), **124 überregional (`> 175 km` / Ausland)**, 13 WSDC, 14 nicht zugeordnet/abgelaufen.

#### Diagnose & Konsequenz für Phase 4 (Split-Indexing)

1. **Deutsche Hannover-Kernseiten sind gesund:** Fast alle regionalen deutschen Event-Detailseiten von `wcs-hannover.de` wurden bereits indexiert.
2. **Aktuelle Überlappung im Code:** In `src/lib/seo.ts` (`isIndexableEventPage`) gilt für `wcs-hannover.de` derzeit `if (!ev.wsdc) return true;`, wodurch auch überregionale EU-Socials (`> 175 km`) auf `wcs-hannover.de` als `index, follow` + `self-canonical` in der Sitemap stehen – parallel zu `sugarpush.dance`.
3. **Bewusstes Vorgehen (keine Sofort-Änderung in Phase 3):** `wcs-hannover.de` bleibt wie vereinbart unverändert, solange `sugarpush.dance` erst bei 3 indexierten Seiten steht.
4. **Check in 2–4 Wochen & Vorbereitung Phase 4:**
   * Wachstum von `sugarpush.dance` (Indexiert-Anzahl, entdeckte Sitemap-URLs) beobachten; optional für `/`, `/wsdc/`, `/planer/`, `/bpm/` manuell *Indexierung beantragen*.
   * Sobald `sugarpush.dance` Traktion hat: `isIndexableEventPage` in `src/lib/seo.ts` für `wcs-hannover.de` auf regional (`≤ 175 km`) schärfen (`> 175 km` per Cross-Domain-Canonical → `sugarpush.dance`, ohne `noindex`) und den Umgang mit `/en/events/` auf `wcs-hannover.de` entscheiden.

### 8.6 Google Search Console – Performance-Baseline `www.wcs-hannover.de` (13.–19.12.2026)

Auswertung der ersten 7 aktiven Tage in der Google Search Console (Suchtyp: Web, Export vom 21.12.2026).

| Kennzahl | Wert (13.–19.12.2026) | Einordnung |
| :---- | ---: | :---- |
| **Klicks gesamt** | **23** | Startseite `/` liefert 19 von 23 Klicks (`24,7 %` CTR) |
| **Impressionen gesamt** | **272** | Anstieg von `3`/Tag (13.12.) auf `96`/Tag (19.12.) – Faktor **32×** |
| **Ø CTR** | **8,46 %** | Für eine junge Launch-Domain sehr stark |
| **Ø Position** | **21,3 → 9,3** | Deutlicher Sprung Richtung Seite 1 innerhalb einer Woche |
| **Geräte** | Mobil: `16 Klicks / 182 Imp` (`Ø Pos. 7,05`) | Computer: `4 / 78` (`Pos. 19,15`) · Tablet: `3 / 12` (`Pos. 4,25`) |
| **Länder** | Deutschland: `21 Klicks / 244 Imp` (~90 %) | Erste Impressionen aus CH, AT, FI, US, NL, RO, FR, SE, UA, VN |

#### Wichtigste Beobachtungen (Suchanfragen & Seiten)

* **Hauptkeyword auf Seite 1:** `west coast swing hannover` erreicht bereits **3 Klicks · 11 Imp · 27,3 % CTR · Position 8,55** (am 18.12. in der Stichprobe noch außerhalb der Top 10).
* **Tool-Seiten ziehen an:** `/kalender/` (`1 Klick · 14 Imp`), `/bpm/` (`1 Klick · 4 Imp · Pos. 5,25`).
* **Überregionale Events ranken schnell, aber noch 0 Klicks:** z. B. *Hamburg Christmas Swing* (`45 Imp · Pos. 7,1`), *German Open 2027* (`15 Imp · Pos. 5,4`), *Carnival Swing Köln*, *D-Town Swing Düsseldorf*, *Friendship Swing* (alle Pos. 4–10). Potenzieller Quick Win später: nutzwertigere Snippets/Titles (Termin, Ort, Preis & Kalender-Export).
* **Bestätigung der Indexierungs-Diagnose:** Unter den Top-35 Seiten taucht nur `/en/` mit `2 Imp` (`0 Klicks`) auf – keine einzige `/en/events/…`-Seite erzeugt bisher nennenswerte Sichtbarkeit auf `wcs-hannover.de`.
* **Schlussfolgerung:** Solange `sugarpush.dance` erst bei 3 indexierten Seiten steht, bleibt `wcs-hannover.de` SEO-seitig unverändert (Phase 3), um die bereits gewonnenen Festival- und Event-Rankings (Pos. 4–8) nicht zu verlieren.

*West Coast Swing Hannover & Region  •  v3 SEO-Offensive  •  Aktualisiert am 21.12.2026*  
