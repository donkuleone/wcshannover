# **WCS Hannover – Ideen-Backlog: Content-Anreicherung & Community-Features**

*Stand: 16.12.2026  •  Projekt: [wcs-hannover.de](https://www.wcs-hannover.de/)  •  Status: Ideen-Backlog zur Priorisierung*

## **1\. Einordnung & strategischer Rahmen**

Durch die Integration von überregionalen Pro-Events und WSDC-Festivals (DE, DACH, Europa) inklusive eigener statischer Detailseiten zieht das Portal zunehmend Besucher:innen von außerhalb der Region Hannover an. Viele Einstiege über Google landen direkt auf einer Event-Detailseite in Berlin, Hamburg, Köln oder München – nicht zwingend auf der Startseite. Das eröffnet die Chance, das Portal schrittweise als deutschlandweit nützlichen West-Coast-Swing-Planer zu etablieren und dabei die starke lokale Verankerung in Hannover & Region zu erhalten.

Alle Vorschläge in diesem Dokument sind bewusst so konzipiert, dass sie sich sauber in die bestehende v2-Architektur einfügen: Google Sheet als Datenquelle, statischer Vite/Preact-Build über GitHub Actions, keine API-Key-pflichtigen Drittanbieter, kein Login- oder Account-Zwang und datensparsames, cookie-freies Tracking über Umami. Die bestehenden Leitplanken und Tabus aus GEMINI.md bleiben vollständig gewahrt.

**Empfehlung für die ersten Quick Wins:** Die automatischen Hotel- & Bahn-Deep-Links auf Event-Detailseiten sowie die abonnierbaren .ics-Kalender-Feeds bieten das beste Verhältnis aus Nutzen und Aufwand, da sie vollständig aus bereits vorhandenen Sheet-Daten generiert werden können.

## **2\. Content-Anreicherung für Veranstaltungen & Events**

Gerade bei Mehrtages-Events, Pro-Workshops und WSDC-Festivals treffen Tänzer:innen eine echte Reise- und Budgetentscheidung. Neben dem bestehenden redaktionellen Beschreibungstext steigern strukturierte Fakten und direkt nutzbare Reise-Links den praktischen Mehrwert einer Detailseite deutlich.

### **2.1 Reise- & Übernachtungs-Box (Zero-Maintenance Deep-Links)**

Weil jedes Event bereits Startdatum, Enddatum, Ort und Koordinaten (lat/lng) mitbringt, lassen sich auf Detailseiten von Mehrtages-, Pro- und WSDC-Events automatisch vorbefüllte Buchungs- und Anreise-Links ohne zusätzlichen Pflegeaufwand erzeugen:

* **Automatische Hotelsuche:** Vorbefüllte Deep-Links zu Google Hotels, Booking.com oder HRS mit Check-in (Startdatum), Check-out (Enddatum) und Zielort/Koordinaten. Besucher sehen mit einem Klick freie Zimmer genau für das Event-Wochenende.  
* **Offizielles Event-Hotel / Kontingent (optionales Feld):** Bei WSDC-Events ist das offizielle Eventhotel mit Sonderkontingent der wichtigste Buchungslink überhaupt. Ein dedizierter Button („Event-Hotel buchen ↗“) ergänzt die allgemeine Hotelsuche für nahe Alternativen.  
* **Bahn-Anreise vorbefüllt:** Ergänzend zur bestehenden Google-Maps-Route ein vorbefüllter bahn.de-Link mit Zielort und Anreisedatum – ideal für überregionale Besucher ohne Auto.  
* **Hinweis zu Affiliate vs. neutral:** Neutrale Deep-Links sind komplett cookie-frei und vertrauenswürdig. Affiliate-Partnerlinks wären grundsätzlich möglich, erfordern aber transparente Kennzeichnung („Partnerlink“) und ggf. eine rechtliche/steuerliche Prüfung.

### **2.2 Strukturierte „Auf einen Blick“-Fakten für Pro- & WSDC-Events**

Eine kompakte Fakten-Leiste direkt unter dem Titel der Detailseite spart Zeit beim Scannen und macht Informationen filter- sowie vergleichbar, die bisher nur im Fließtext stehen:

* **Gast-Pros / Trainer-Lineup:** Eigene strukturierte Liste oder Chips auf der Detailseite, optional mit Direktlink zur WSDC-Points-Registry oder als Filter („Welche anderen Events haben dieses Pro-Paar?“).  
* **Ticket- & Role-Balance-Status:** Optionales Status-Feld (z. B. Early Bird, Warteliste Follower, Warteliste Leader, Ausverkauft, Abendkasse). Role-Balance ist im WCS eines der größten Frustthemen – ein klarer Hinweis spart unnötige Klicks.  
* **WSDC-Registry-Link & „Vibe“-Vorschau:** Bei WSDC-Events ein direkter Link zum offiziellen WSDC-Eintrag sowie optional ein dezenter YouTube-Link zu einem Aftermovie oder einer Pro-Show der Vorjahresausgabe (ohne schweres Embed).  
* **Regionale Kurse & Partys:** Angaben zu Solo- vs. Paar-Anmeldung („Ohne Partner möglich“) sowie praxisrelevante Location-Fakten (Tanzboden/Parkett, Klimaanlage, Parkplätze vor Ort).

## **3\. Neue Portal-Features (Regional & Überregional)**

Die folgenden Features erweitern das Portal über reine Event-Listen hinaus zu einem dauerhaften Planungswerkzeug. Sie stärken sowohl die tägliche Nutzung in der Region Hannover als auch die Bindung von Besucher:innen aus ganz Deutschland und dem DACH-Raum.

### **3.1 Abonnierbare Kalender-Feeds (webcal / .ics-Abo)**

Zusätzlich zum bestehenden Einzel-Event-Export kann der 4-stündliche GitHub-Actions-Build automatisch statische Abo-Feeds unter public/feeds/ erzeugen – etwa für Hannover & Region gesamt, offene Partys in der Region, WSDC-Events im DACH-Raum sowie Pro-Events in Deutschland. Nutzer abonnieren ihren Wunsch-Feed einmalig in Apple Calendar, Google Calendar oder Outlook und erhalten alle neuen Termine und Änderungen vollautomatisch. Das ist ein starker Dauer-Nutzen bei sehr geringem technischem Aufwand.

### **3.2 Eigener Standort für den Umkreisfilter („Ab meinem Ort“)**

Bisher berechnet der Umkreisfilter die Distanz fest ab Hannover. Mit einem dezenten „Standort ändern“-Button neben dem Umkreisfilter (Auswahl aus der vorhandenen Städte-Liste oder eigene PLZ, lokal in localStorage gespeichert) können Besucher aus Hamburg, Berlin, NRW oder Süddeutschland sofort prüfen, welche Pro-Events und WSDC-Festivals in ihrem persönlichen Radius liegen. Standard beim Erstaufruf bleibt unverändert Hannover.

### **3.3 Persönliche Merkliste / „Mein WCS-Jahr“ (lokal & teilbar)**

Tänzer:innen planen Festivals und Pro-Workshops oft 6 bis 12 Monate im Voraus. Ein leichtgewichtiges Stern-/Merken-Icon auf Event-Cards und Detailseiten (gespeichert in localStorage, ohne Account) ermöglicht einen Filter „Nur gemerkte Events“, einen Sammel-Export aller gemerkten Termine als einzelne .ics-Datei sowie eine teilbare Wunschlisten-URL (z. B. ?saved=id1,id2,id3). Dadurch lässt sich die eigene Jahresplanung direkt an Tanzpartner:innen oder Freundeskreise weiterleiten.

### **3.4 WSDC- & Pro-Event-Jahresübersicht (Timeline) \+ SEO-Landingpage**

Während der Monatskalender (/kalender/) ideal für regionale Partys im aktuellen Monat ist, werden Festivals und Pro-Events monatsübergreifend geplant. Eine kompakte Jahres-Timeline (z. B. als zweite Ansicht auf /kalender/ oder als eigene Landingpage /wsdc/ bzw. /pro-events/) zeigt alle Monate untereinander mit Länderflagge, Ort, Distanz und einem dezenten Überschneidungshinweis, falls zwei Events auf dasselbe Wochenende fallen. Zugleich erschließt eine solche Übersicht starken überregionalen Google-Suchtraffic.

### **3.5 Weitere schlanke Community- & Nutzungs-Verbesserungen**

* **Schnellfilter „Heute / Dieses Wochenende / Nächste 7 Tage“:** Perfekt für spontane Party-Entscheidungen am Freitagabend sowie für WCS-Tänzer:innen, die beruflich oder privat zu Besuch in Hannover sind.  
* **Pro-/Trainer-Übersicht:** Analog zu /veranstalter/ eine automatische Übersicht aller Gast-Pros („Welche Pros kommen wann nach Deutschland?“). In der deutschen WCS-Szene bisher ein echtes Alleinstellungsmerkmal.  
* **Veranstaltungen nach Trainer/Pro filtern:** Direktes Filtern der Veranstaltungen (Startseite & Event-Planer) nach einzelnen Trainer:innen bzw. Gast-Pros auf Basis der bereits gepflegten Spalte trainer (Spalte AC) – z. B. über eine durchsuchbare Trainer-/Pro-Auswahl im Filterbereich sowie per Klick auf einen Trainer-Chip auf Event-Cards und Detailseiten („Alle Events mit diesem Pro anzeigen“).  
* **„Änderung melden“-Link auf jeder Event-Detailseite:** Öffnet das bestehende Melde-/Kontaktformular bereits mit Event-Titel und URL vorausgefüllt. Hilft dabei, Ausverkauft-Hinweise, Zeitänderungen oder Absagen schnell aktuell zu halten.  
* **Brücke zur lokalen Community bei überregionalen Events:** Dezenter Hinweis auf WSDC- und Pro-Detailseiten („Aus der Region Hannover dabei? Tausch dich für Fahrgemeinschaften & Zimmer in unserer Community aus“) mit Link auf WhatsApp-Modal und Facebook-Gruppe.  
* **Stabile Serien-Detailseiten für wiederkehrende Kursstarts & Party-Reihen (Modell A, GSC-Check am 14.01.2027):** Im Google Sheet, in der Liste und im Monatskalender bleibt jeder einzelne Starttermin als eigene Zeile erhalten. Im Build werden wiederkehrende Reihen (gleicher Titel \+ Veranstalter \+ Ort \+ Kategorie, ohne WSDC/Pro/parent\_id — aktuell 23 Serien / 61 Zeilen mit 0 False Positives) auf eine dauerhafte Detailseite ohne Datum gebündelt, die oben den nächsten Starttermin und darunter alle kommenden Starttermine jeweils mit eigenem Kalender-Export und Anmeldelink zeigt. Vermeidet 404s nach Kursstart und Near-Duplicates in der Google Search Console.  
* **Schnellmeldung per URL („Nur Link einreichen“) im Meldeformular:** Ergänzend zum vollständigen Formular „Veranstaltung melden“ (z. B. als einfacher Umschalter „Nur URL melden“ / „Alle Details angeben“) reicht es aus, lediglich die direkte URL einer neuen Kurs-, Party- oder Event-Seite (inkl. optionalem Kurzkommentar) zu übermitteln – auch wenn die Seite noch nicht im Google-Suchindex auftaucht. Der Übermittler spart sich das Ausfüllen aller Textfelder; die URL landet mit Status prüfen bzw. per E-Mail in der Redaktions-Queue und kann anschließend automatisiert über die Sheet-Update-Prompts oder redaktionell vollständig eingepflegt werden.  
* ✅ Umgesetzt (main) – Durchsuchbare Standort- & Städte-Combobox (+ lokaler „In meiner Nähe“-Button & Persistenz): Sobald mit deutschlandweiten Socials und Events viele Städte (50–150+) im Standort-Filter (`homeCity`) zusammenkommen, ersetzt eine schlanke, durchsuchbare Preact-Combobox mit Autovervollständigung (z. B. „mün“ → München/Münster) das lange `<select>`-Dropdown – ergänzt um einen rein lokalen Geolocation-Button (`navigator.geolocation`, ohne Tracking/API-Key). **Standort-Persistenz (`wcs-home-city-v1`, 26.12.2026):** Da beide Brands alle Städte konsistent führen und Nutzer:innen i. d. R. eine bestimmte Stadt präferieren, wird die aktiv gewählte `homeCity` dauerhaft in `localStorage` gemerkt (Reihenfolge: expliziter `?home=`-URL-Parameter ohne Überschreiben → `localStorage` → Brand-Default; „Filter zurücksetzen“ löscht den Key). **Schnellauswahl (`HOME_QUICK_PICKS`):** auf `wcs-hannover.de` `Hannover`, `Hildesheim`, `Braunschweig`, `Hamburg`, `Garbsen`, `Hameln`; auf `sugarpush.dance` bewusst ohne Schnellauswahl-Liste (`[]`).

### 3.6 Strategische Reichweiten-Erweiterungen (Ideen)

**Hintergrund & Zielsetzung:** Den Planungs-Mehrwert für die eigene Event- und Reiseplanung (inkl. Jahres-Timeline, Merkliste & .ics-Export) weiter steigern und das Tool so öffnen, dass auch andere WCS-Communities außerhalb der Region Hannover denselben Nutzen daraus ziehen können.

* Idee A – Erweiterung auf alle Kurse & Angebote deutschlandweit: Ausweitung über den bisherigen 175-km-Radius um Hannover hinaus auf alle regelmäßigen WCS-Kurse, Socials, Partys und lokalen Angebote in ganz Deutschland.  
* Idee B – Erweiterung auf alle Events weltweit: Ausweitung der bisherigen Europa-Abdeckung bei WSDC-Events (und ggf. weiteren großen internationalen WCS-Events) auf alle Events weltweit (z. B. USA, Kanada, Asien-Pazifik, Südamerika).

**Architektur- & Datenhaltungs-Einschätzung:**

* WSDC weltweit (\~400–450 Events gesamt, \+130–180 Zeilen): Bestehende Architektur (Google Sheet, Apps Script, Vite/Preact, Leaflet, Cloudflare Pages) reicht problemlos ohne Umbau. Einzige sinnvolle UI-Ergänzung: Kontinent-Filter auf /wsdc/ (Standard bleibt Europa) und schlankere Beschreibungs-Anforderungen für Übersee-Events.  
* Kurse & Angebote deutschlandweit (\~1.000–1.500+ aktive Zeilen, mit Archiv schnell 3.000–5.000+ Zeilen): Google Sheet trägt operativ bis ca. 1.500–2.000 aktive Zeilen, wenn abgelaufene Zeilen regelmäßig in ein separates Archiv-Tab ausgelagert werden und Update-Prompts nur noch gefilterte Regionen statt des gesamten Sheets lesen. Im Frontend wären ab dieser Größe Marker-Clustering auf /karte/ (leaflet.markercluster), Pagination („Mehr laden“) in der Liste sowie vorher zwingend die stabilen Serien-Detailseiten (GSC / Thin-Content-Schutz) nötig. Über \~2.500 aktive Zeilen wäre langfristig eine echte Datenbank (z. B. Supabase / Cloudflare D1 / SQLite-Snapshot) sinnvoller.  
* Größtes Risiko bei DE-weiten Kursen ist nicht die Technik, sondern die Aktualität: Lokale Tanzschulen und Vereine ändern Kurszeiten, Ferienpausen und Preise häufig ohne strukturierte Feeds.

**Crawling, Prompt-Aufteilung & empfohlene Ausführungsfrequenz:**

* Variante 1 – Nur WSDC weltweit ergänzen (4 Prompts): Die 3 bestehenden Prompts bleiben erhalten, ergänzt um 1 schlanken Prompt update\_wsdc\_global.txt (Quelle: worldsdc.com/events/). Frequenzen: Regional ≤ 175 km täglich, WSDC Europa \+ DE Pro 1×/Woche, WSDC weltweit alle 2–4 Wochen, QA 1×/Woche.  
* Variante 2 – Auch Kurse deutschlandweit (6–7 Prompts \+ Quellen-Tab): Ein einzelner Prompt für ganz Deutschland wäre zu ungenau und liefe ins Kontextlimit. Empfohlen: (1) Ein eigenes Sheet-Tab „Quellen“ als feste Anbieter-Registry (Veranstalter, Stadt, Cluster, URL, zuletzt geprüft), (2) geografisches Sharding in regionale Prompts: Hannover ≤ 175 km (täglich), DE Nord/Ost, DE West und DE Süd (je 1×/Woche rotierend, z. B. Mo/Mi/Fr), dazu WSDC Europa \+ DE Pro (1×/Woche), WSDC weltweit (alle 2–4 Wochen) und QA (1×/Woche mit festem Batch-Limit von max. 15–20 Zeilen).

**Strategische Optionen für den Community- & Planungs-Mehrwert:**

* Sinnvoller Zwischenschritt vor allen DE-Kursen (favorisiert): Erst WSDC weltweit (sofort hoher Nutzen für die Jahres-/Urlaubsplanung in Timeline & Merkliste), danach deutschlandweit zunächst nur Partys & offene Socials. Vorteil: Hoher Drop-in-Nutzen für Reisende und deutlich geringeres „Karteileichen“-Risiko als bei fortlaufenden Kursen (vergangene Partys laufen nach ihrem Datum automatisch ab, keine Mitgliedschafts-/Ferienpausen-Pflege). Hinweis zur Kurzlebigkeit: Da Socials oft kurzfristig angekündigt werden und schnell wieder vorbei sind, erfordern sie dennoch kurze Prüfzyklen (z. B. wöchentliches Regional-Radar) oder gezielte Community-Meldungen („Nur Link einreichen“).  
* **Community-Landingpage, Link-Generator & optionaler Embed-Modus (statt offenem Logo-/CSS-Upload):** Teilbare Planer-Links („Link kopieren“) existieren bereits. Eine gezielte Einstiegsseite (z. B. /fuer-communities/) macht das Angebot für andere WCS-Szenen sichtbar: Standort, Umkreis und Bereiche wählen → fertiger, weiter verfeinerbarer Regions-Link \+ direkter Rückkanal zum Melden eigener Events/Socials. Für Communities, die den Planer im eigenen Look nutzen möchten, ist ein rahmenloser Embed-Modus (/planer/?embed=1&... per iframe auf der eigenen Website) oder später eine kuratierte, statische Partner-Config (/c/\<stadt\>/) deutlich sicherer und wartungsärmer als freie Logo-Uploads oder Custom-CSS (keine XSS-/Layout-/Impressumsrisiken).  
* **Erweiterte Integrationspunkte mit Sugar Push (voller Filter & Eventliste):** Über die bestehenden Links/Deep-Links hinaus könnten künftig noch tiefere Integrationspunkte zu `sugarpush.dance` angeboten werden – theoretisch bis hin zum direkten Zugriff auf den kompletten Filter und die gesamte Eventliste (z. B. als Widget, Embed, JSON-/Feed-Schnittstelle oder tiefer Planer-Absprung mit übernommenen Filtern).
* Aktualität durch Community-Patenschaften & Self-Service: Kombiniert mit der geplanten Schnellmeldung („Nur Link einreichen“) und „Änderung melden“ könnten lokale Ansprechpartner:innen bzw. Community-Paten aus anderen Städten ihre Region mitpflegen und das reine KI-Crawling massiv entlasten.

Pragmatischer Stufenplan für Datenhaltung & Skalierung (Google Sheet → Sharding / DB):  
• Stufe 1 – Aktuell (\~360–800 aktive Zeilen): Alles bleibt gesammelt in einem einzigen Tabellenblatt Events (maximale Übersicht, einfache manuelle Filterung). Geografisches Prompt-Sharding für Europa-weite Socials & Traveler/Westie-Nomaden (Regional ≤ 175 km, WSDC Europa & Weltweit, sowie 8 rotierende Europa-Social-Cluster: DE-Nord-Ost, DE-West, DE-Sued, AT-CH, NL, EU-West, EU-Nord, EU-Ost-Sued) hält die einzelnen Läufe schlank; die Standort-Combobox im Event-Planer (inkl. lokalem 📍-Button & Umkreis-Filter) ist bewusst auf DACH & Niederlande (DE, AT, CH, NL) begrenzt und nicht auf ganz Europa ausgeweitet, da die Website aktuell rein auf Deutsch ist.  
• Stufe 2 – Archiv-Tab & optionales Prompt-Filterskript (✅ Archiv-Tab \+ Apps-Script-Verschiebung umgesetzt): Abgelaufene und archivierte Zeilen werden über archivePastEvents() (Code.gs) verlustfrei ins separate Tabellenblatt Archiv (identische 34 Spalten A–AH) verschoben und aus Events entfernt, sodass Events dauerhaft schlank bleibt. Ab \~500–800 Zeilen kann bei Bedarf ein kleines lokales Filterskript den Prompts nur die Spalten/Zeilen ihres Clusters liefern (spart 85–95 % Input-Tokens pro Lauf).  
• Stufe 3 – Erst ab \~1.500–2.000 aktiven Zeilen (z. B. bei deutschlandweiten Wochenkursen): Entweder Multi-Tab-/Multi-Sheet-Sharding pro Cluster (z. B. Events\_Regional, Events\_WSDC\_Pro, Events\_Socials\_NordOst/West/Sued – hält Google Sheets & Apps Script dauerhaft flüssig bei vollem Tabellen-Komfort) oder Wechsel auf eine echte Datenbank (z. B. Supabase/Postgres oder Cloudflare D1) inkl. Pagination, Marker-Clustering und ggf. API-/SSR-Abfrage.  
• Bewertung zum Sharding (Betreiber-Sicht): Dass man bei mehreren Tabs/Sheets nicht mehr alles auf einmal in einer einzigen Tabelle filtern kann, ist in der Praxis kaum ein Nachteil. Im Alltag liegt der persönliche Fokus ohnehin auf der eigenen Region Hannover; für Admin-/Rückmeldungs-Fälle aus anderen Regionen reicht ein klares, eindeutiges Benennungsschema (z. B. nach Bundesland oder PLZ-Leitbereich), um sofort im richtigen Tab/Sheet zu landen.

## 

* Flyer in Event-Anzeige integrieren (Idee, ggf. Cloudflare R2): Flyer-Anzeige direkt auf den Event-Detailseiten (dauerhafte Speicherung z. B. via Cloudflare R2 Free Tier). Bewusste Unterscheidung: Manche Flyer dienen nur zum Auslesen der Event-Infos (temporär in D1 submission\_flyers, nach Prüfung gelöscht), andere sollen ganz bewusst dauerhaft als Event-Flyer hochgeladen und angezeigt werden.  
* Live-Flyer-Erkennung auf /melden/ mit Tageslimit (Idee, Bewertung: sinnvoll als spätere Ausbaustufe): Öffentliche Gemini-Vision-Vorausfüllung direkt beim Flyer-Upload auf /melden/ – geschützt durch ein globales Tageslimit in D1 (z. B. 10–20 Analysen/Tag) plus kurzes IP-Rate-Limit und Honeypot/Turnstile. Vorteil: Meldende können die erkannten Daten sofort prüfen und korrigieren, was deine Freigabe-Arbeit spürbar reduziert. Risiko/Aufwand: gering (Gemini Flash kostet bei 10–20 Scans/Tag praktisch nichts, harter Cap verhindert Missbrauch); erst sinnvoll, wenn der neue /melden/-Flyer-Upload regelmäßig genutzt wird und dir das 1-Klick-Auslesen im /admin/ zu viel wird.

### Staging-Modus für Branch-Tests (Frontend & Datenbank)

**Ziel & Problemstellung (Stand 19.12.2026):** Aktuell landen Eingaben über öffentliche Formulare (Event melden, WhatsApp, Kontakt) auch in lokalen und Branch-Vorschauen direkt in der Produktiv-D1, da D1\_SUBMIT\_ENDPOINT in src/lib/forms.ts fest auf https\://sugarpush.dance/api/submit zeigt (inkl. Resend-E-Mail-Benachrichtigungen). Beim Admin-Bereich (/admin/) mit relativen Pfaden (/api/admin/...) schlagen lokale Calls ohne Functions-Proxy fehl; auf Cloudflare-Pages-Preview-Branches hängt das Ziel vom dort gebundenen D1-Binding ab. Lesezugriffe (/data/events.json bzw. ?source=d1) und reine UI-/Planer-Funktionen (localStorage) sind read-only bzw. lokal und unkritisch.  
**Geplanter Ausbau (2 Stufen):** 

* Stufe 1 – Frontend-Konfiguration: Den Formular-Endpunkt in src/lib/forms.ts über eine Umgebungsvariable (z. B. VITE\_SUBMIT\_ENDPOINT) konfigurierbar machen und optional einen lokalen Mock-/Dry-Run-Modus für Branch-Tests ergänzen (keine Writes, kein E-Mail-Versand).  
* Stufe 2 – Separate Staging-Datenbank: Eine eigene Cloudflare-D1-Staging-Datenbank anlegen und in Cloudflare Pages ausschließlich für Preview-Branches binden (inkl. getrenntem ADMIN\_API\_TOKEN und optional deaktiviertem Resend-Versand), damit sowohl /api/submit als auch /admin/ auf Feature-Branches vollständig isoliert von Produktion laufen.

**Praxis-Tipps für Tests bis zur Umsetzung:** 

* Öffentliche Formulare auf Branches/localhost: Test-Einsendungen immer eindeutig im Titel/Namen mit \[TEST\] markieren und anschließend zeitnah über /admin/ wieder löschen.  
* Reine UI-, Filter-, Karten- und Planer-Tests können jederzeit risikofrei durchgeführt werden (/data/events.json und ?source=d1 sind read-only; Favoriten, Filter und Einstellungen liegen nur im localStorage).  
* Cloudflare-Pages-Previews mit /admin/: Vor Schreibtests kurz prüfen, ob die Preview-Umgebung noch auf die Produktiv-D1 gebunden ist.  
* Lokale Vorschau (npm run dev / vite preview): Fehlende Antworten von /api/admin/\* sind erwartbar und verhindern unbeabsichtigte Schreibzugriffe auf Produktion.

## **4\. Priorisierungs- & Umsetzungsmatrix**

Die folgende Übersicht ordnet alle Ideen nach Zielgruppe, technischem Aufwand, Pflegeaufwand im Google Sheet und geschätztem Mehrwert ein, um die Auswahl für den ersten Feature-Branch zu erleichtern.

> **Focus-Leitplanke & Explizite Nicht-Ziele (22.12.2026):** Abgrenzung zu Multi-Dance-Apps wie *Dance App* siehe [`docs/sugarpush-vision.md` §8.6](./sugarpush-vision.md). Einträge mit `⛔ Explicit Non-Goal` bleiben zur Dokumentation stehen, werden aber **bewusst nicht umgesetzt**.

| Idee | Zielgruppe | Aufwand Code | Pflege Sheet | Mehrwert | Status |
| :---- | :---- | :---- | :---- | :---- | :---- |
| Hotel- & Bahn-Deep-Links (automatisch) | Überregional & Regional | Gering | Keiner | Hoch | ✅ Umgesetzt (main) |
| Abonnierbare .ics-Kalender-Feeds | Alle (Bindung) | Gering | Keiner | Sehr hoch | ✅ Umgesetzt (main · 6 Feeds) |
| Änderung-melden-Link (vorausgefüllt) | Alle \+ Veranstalter | Gering | Keiner | Mittel | ✅ Umgesetzt (main · 22.12.2026) |
| Community-Brücke (Fahrgemeinschaften) | Hannover & Region | Sehr gering | Keiner | Mittel | ✅ Umgesetzt (main · 22.12.2026 · einheitlich auf allen Detailseiten von wcs-hannover.de) |
| Schnellfilter Heute / Wochenende | Regional \+ Gäste | Gering | Keiner | Hoch | Offen |
| Persönliche & teilbare Merkliste | Überregional & Regional | Mittel | Keiner | Sehr hoch | ✅ Umgesetzt (main · inkl. Kurzlink-Sharing via `shared_watchlists`, 21.12.2026) |
| Eigener Standort für Umkreisfilter | Überregional | Mittel | Keiner | Sehr hoch | ✅ Umgesetzt (main · Durchsuchbare Standort-Combobox für DACH & NL \+ lokaler 📍-Button) |
| WSDC- & Pro-Jahres-Timeline / Landingpage | Überregional \+ SEO | Mittel | Keiner | Sehr hoch | ✅ Umgesetzt (main · 4-Tab-Kombi-Planer /kalender/, /wsdc/ & Startseite) |
| Event-Hotel-Link & Ticket-/Role-Status | Überregional | Gering | Gering–Mittel | Hoch | ✅ Umgesetzt (main · Sp. AB/AD) |
| Gast-Pros strukturiert \+ Pro-Übersicht | Überregional \+ SEO | Mittel | Mittel | Sehr hoch | ✅ Umgesetzt (main · live auf `sugarpush.dance/pros/`, 160 DE/EN-Profile & 23 kuratierte Profile, 21.12.2026) |
| Veranstaltungen nach Trainer/Pro filtern | Überregional & Regional | Gering–Mittel | Keiner (nutzt Sp. AC) | Hoch | Offen |
| Aftermovie-/Pro-Show-Link & Location-Fakten | Alle | Gering | Gering | Mittel | ✅ Umgesetzt (main · Sp. AE–AH) |
| Stabile Serien-Detailseiten (Kursstarts / Reihen) | Regional \+ SEO (GSC) | Mittel | Keiner | Hoch | Offen (GSC-Check 14.01.2027) |
| Schnellmeldung per URL („Nur Link einreichen“) | Veranstalter \+ Community | Gering | Gering | Hoch | Offen |
| Alle Kurse & Angebote deutschlandweit (Zwischenschritt: erst DE-Socials) | Deutschlandweit | Mittel–Hoch | Hoch | Hoch | ⛔ Explicit Non-Goal für Dauerkurse (nur Socials/Events weiter pflegen; Europa-Cluster live; Volumen-/Aufwandsanalyse in [`docs/kurs-ausweitung-eu.md`](./kurs-ausweitung-eu.md)) |
| Alle Events weltweit (WSDC / international) | International | Gering–Mittel | Mittel–Hoch | Mittel–Hoch | ✅ Umgesetzt (main · WSDC-Filter „Alle“ + update_wsdc_global.txt + 86 Events weltweit; *lokale Socials weltweit = Non-Goal*) |
| Community-Landingpage, Link-Generator & Embed-Modus | Andere Communities | Gering–Mittel | Keiner | Hoch | 💡 Idee (Embed-Light ok; *freie Logo-/CSS-Uploads = ⛔ Explicit Non-Goal*) |
| Live-Flyer-Erkennung auf `/melden/` (öffentlich mit Tageslimit) | Melder:innen | Gering–Mittel | Keiner | Gering–Mittel | ⛔ Explicit Non-Goal (Admin-Scan reicht; kein öffentliches OCR-System) |
| Datenstatistik- & Seeding-Report (/stats/ \+ Wochen-Mail) | Betreiber / Seeding | Gering | Keiner | Hoch | ✅ Umgesetzt (main · [https\://www\.wcs-hannover.de/stats/](https://www.wcs-hannover.de/stats/) \+ weekly-stats-report.yml) |
| Umzug von wcs-hannover.de auf Cloudflare Pages (einheitliche Deployment-Pipeline & PR-Previews statt GitHub Pages \+ Cloudflare Pages; inkl. Entscheidung zu functions/ & D1-Binding, DNS-Umstellung, Entfernung public/CNAME) | Betreiber / Infrastruktur | Gering | Keiner | Mittel | ✅ Umgesetzt (main · GitHub Pages am 22.12.2026 abgeschaltet, `public/CNAME` entfernt) |
| Staging-Modus für Branch-Tests (VITE\_SUBMIT\_ENDPOINT / Mock-Modus \+ optional separate D1-Staging-Datenbank für Cloudflare-Pages-Previews) | Betreiber / Entwicklung | Gering–Mittel | Keiner | Hoch | ✅ Umgesetzt (main · PR #16, 24.12.2026: gemeinsame D1 `sugarpush-events-preview`, relative `/api/...`-Pfade auf `*.pages.dev`, `Seed Preview D1`-Workflow) |
| Dynamische Filter-.ics-Abos (`webcal://`, `functions/api/feed.ics.ts`) | Alle (Bindung) | Gering | Keiner | Sehr hoch | ✅ Umgesetzt (main · PR #18, 26.12.2026) |
| „WCS-Saisonkarte“ (9:16 Instagram Story, HTML5 Canvas) | Überregional (Sugar Push) | Mittel | Keiner | Sehr hoch (Viralität) | ⛔ Explicit Non-Goal (kein Kernnutzen; Parkplatz, Details: `docs/backlog.md`) |
| „Donnerstags-Ticker“ (1-Klick-WhatsApp-Digest) | Regional + Stadt-Landingpages | Sehr gering | Keiner | Sehr hoch (wöchentlicher Traffic) | ✅ Umgesetzt (main · v2 live auf beiden Brands, 21.12.2026; Konzept: `docs/donnerstags-ticker.md`) |
| Erweiterte Integrationspunkte mit Sugar Push (theoretisch Zugriff auf kompletten Filter & Eventliste, z. B. Widget/Embed/Schnittstelle) | Alle / Partner / Communities | Mittel | Keiner | Mittel–Hoch | 💡 Idee (22.12.2026) |

**Farblegende: Grün** \= geringer Aufwand / hoher Nutzen   •   **Gelb** \= mittlerer Aufwand / mittlerer Nutzen   •   **Grau** \= noch nicht gestartet

## **5\. Vorschlag für konkrete Umsetzungspakete (Branches)**

Für eine schrittweise, risikoarme Umsetzung über Cloudflare-Pages-Vorschau-Branches bieten sich drei thematisch saubere Pakete an, die unabhängig voneinander live gehen können:

- [ ] **Paket A – Reise- & Kalender-Komfort (Quick Wins, ohne Sheet-Änderung):** Automatische Hotel- & Bahn-Deep-Links auf Mehrtages-/Pro-/WSDC-Detailseiten, abonnierbare .ics-Feeds, Änderung-melden-Link und Community-Fahrgemeinschafts-Hinweis.  
- [ ] **Paket B – Persönlicher Reiseplaner (Frontend-Features):** Eigener Standort für den Umkreisfilter („Ab meinem Ort“), persönliche & teilbare Merkliste mit Sammel-.ics-Export sowie Schnellfilter „Heute / Dieses Wochenende“.  
- [ ] **Paket C – Überregionale Übersicht & Daten-Tiefe (inkl. optionaler Sheet-Spalten):** WSDC- & Pro-Jahres-Timeline (/wsdc/ bzw. /kalender/-Ansicht), strukturiertes Pro-Lineup mit eigener Pro-Übersicht sowie optional Event-Hotel-Link und Ticket-/Role-Status.

---

## **6. Pro-Detailseiten: Teaching-Partner & Travel Line (28.12.2026)**

### 6.1 Teaching-Partner:innen (`src/lib/pros.ts`, `src/pages/ProsPage.tsx`, Commit `176bb16`)
* **Umgesetzt (Variante A):** Kombinierte Karte auf den Pro-Detailseiten. Explizite Team-Paare aus `parseProGroups(ev.trainer)` (`group.members.length >= 2`) erscheinen oben hervorgehoben unter **„Unterrichtet zusammen mit“ / „Teaching together with“** (mit Anzahl `{count}×`), allgemeine Lineup-Kolleg:innen darunter unter **„Häufig zusammen auf dem Lineup“**. Partner-Slugs werden aus der Lineup-Liste ausgeblendet, damit nichts doppelt steht.
* **Verworfene Alternative (Variante B):** Zwei getrennte Karten übereinander (braucht bei Pros mit nur 1 explizitem `&`-Partner unverhältnismäßig viel Platz).
* **Bekannter Daten-Hinweis:** Manche Paare (z. B. Fernanda Dubiel & Igor Pitangui) stehen in Quellen oft kommagetrennt statt mit `&`. Langfristige Option: optionales kuratiertes Feld für feste Teaching-Partner:innen im Pro-Profil.

### 6.2 Travel Line (Tour-Route statt bloßer Event-Liste)
Ziel: Bei international reisenden Pros (Beispiel **Daniel Pavlov**: 12 Events in 8 Ländern `SE → DE → FR → BE → HU → SI → AT → ES`) die Reisebewegung sichtbar machen.

**Evaluierte Konzepte:**
| Konzept | Beschreibung | Stärken | Zu beachten / Option |
| --- | --- | --- | --- |
| **Konzept 1 – Transit-Rail** *(umgesetzt in Hauptspalte)* | Durchgehende vertikale Linie links neben den Event-Karten (`Datum + Stadt + ISO-Ländercode`), Knoten (gefüllt + Ring für nächsten Stopp, Marken-Ring für WSDC, neutral sonst), Übergangs-Tag (`10d · SE → DE`) bei Tagen Abstand oder Länderwechsel. Ab `≥ 2` kommenden Events aktiv. | Sofort lesbar, funktioniert auf Desktop & Mobile, kaum zusätzlicher Platzbedarf. | Bei sehr langen Listen (15+) optional später ab dem 8. Stopp einklappen oder Monatsabschnitte ergänzen. |
| **Konzept 2 – Tour-Plakat (Editorial)** *(Option für später)* | Monatstrenner (`DEZ 2026`, `JAN 2027`, …), gestrichelte Route und die Stadt als große Überschrift in jeder Station. | Transportiert das Weltreise-/Tour-Gefühl am stärksten. | Mehr vertikaler Platz pro Station; auf schmalen Displays müsste die Ortszeile in die Karte über den Titel rutschen. |
| **Konzept 3 – Sticky-Route** *(umgesetzt in Desktop-Sidebar)* | Kompakte, klickbare Reiseroute (`Datum · ISO · Stadt`) in der rechten Desktop-Sidebar (`<aside class="lg:col-span-4">`, `lg:sticky lg:top-20`) über *„Missing an event or lineup?“*. Klick scrollt sanft zur Event-Karte (`#pro-event-<id>`) und hebt sie kurz hervor. | Nutzt den bisherigen Weißraum neben *About*, zeigt die ganze Tour sofort auf einen Blick. | Später optional: aktive Station beim Scrollen automatisch per `IntersectionObserver` hervorheben. |

**Mobile-Entscheidung:**
* **Umgesetzt:** Sticky-Route ist auf `< lg` ausgeblendet (`hidden lg:block`), damit auf dem Smartphone nicht zweimal dieselbe Reiseroute untereinander erscheint (die Transit-Rail in *Kommende Termine* bleibt mobil voll sichtbar).
* **Alternative Option (für später):** Zugeklapptes Akkordeon (`Tour-Übersicht (N Stopps · M Länder)`) mobil über den Event-Karten, falls schnelle Sprungnavigation auch auf dem Handy gewünscht wird.

**Weitere Ausbau-Option (für später):**
* Dynamische Distanzangabe zwischen aufeinanderfolgenden Stopps via `calculateHaversineKm` (nur zwischen zwei Event-Koordinaten, **niemals** statisch ab Hannover).

*West Coast Swing Hannover & Region  •  learn global. share local.  •  Ideen-Backlog (erstellt am 16.12.2026)*  
