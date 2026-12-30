# Sugar Push (sugarpush.dance) – Visions- & Architektur-Dokument

**Status:** Phase 3 live (Soft Launch aktiv)   •   **Stand:** 18.12.2026   •   **Bezug:** [wcs-hannover.de](https://www.wcs-hannover.de/) (v2-Codebasis)   •   *Living Document*

## 1\. Vision & Strategische Ausgangslage

Die Plattform wcs-hannover.de wurde ursprünglich mit dem Ziel aufgebaut, der West-Coast-Swing-Community in Hannover und der umliegenden Region (≤ 175 km Luftlinie) eine kuratierte, verlässliche und transparente Übersicht über Partys, Kurse, Workshops, Vereine und Konditionen zu bieten. Durch die konsequente Datenpflege, das automatisierte Monitoring europäischer Social-Cluster sowie die Erfassung von WSDC- und Pro-Events im DACH-Raum, in Europa und weltweit ist jedoch ein Datenbestand entstanden, der weit über die Region Hannover hinaus echten Mehrwert liefert.

Mit dem Arbeitstitel wcs-hub.dance entsteht die Vision einer zweiten, geografisch neutralen Plattform für das internationale Publikum (zunächst DACH & Europa, perspektivisch global). Beide Plattformen teilen sich dieselbe moderne v2-Codebasis (Vite \+ Preact \+ TypeScript) und denselben kuratierten Datenbestand (Google Sheet als Single Source of Truth), sprechen jedoch klar abgegrenzte Zielgruppen an und vermeiden durch eine gezielte Split-Indexing-Strategie jegliche SEO-Kannibalisierung.

**Kernprinzip (TL;DR):** Eine Codebasis, ein Datenbestand, zwei klare Marken-Rollen. wcs-hannover.de bleibt das lokale Zuhause für Hannover & Region; wcs-hub.dance wird das internationale Schaufenster für DACH, Europa und WSDC-Events – überführt durch einen kontrollierten, phasenweisen SEO-Übergang ohne Ranking-Verlust.

## 2\. Strategische Bewertung: Ziele & Nicht-Ziele

Aus Produkt-, Marken- und SEO-Perspektive ist die Idee sehr schlüssig. Eine Domain mit starkem Lokalbezug (wcs-hannover.de) stößt bei überregionalen und internationalen Suchanfragen an eine natürliche Vertrauens- und Klickraten-Grenze: Tänzerinnen und Tänzer aus Wien, Zürich, Paris oder Amsterdam erwarten auf einer Hannover-Domain weder aktuelle EU-Socials noch eine europäische WSDC-Planung. Gleichzeitig besteht bei einem unkoordinierten Parallelbetrieb das Risiko von Duplicate Content und doppeltem Pflegeaufwand. Die folgenden Leitplanken definieren den Rahmen:

**Ziel – Klare Marken-Trennung:** wcs-hub.dance positioniert sich neutral für DACH & Europa; wcs-hannover.de schärft sein Profil als kuratierte lokale Community-Plattform.

**Ziel – Zero-Duplication bei Daten & Code:** Ein Git-Repository (Multi-Brand-Build via VITE\_BRAND) und ein Google Sheet bedienen beide Websites ohne manuellen Mehraufwand.

**Ziel – Saubere SEO-Aufteilung:** Jede Event-URL hat genau eine kanonische Heimat-Domain, sodass sich beide Domains gegenseitig stärken statt zu kannibalisieren.

**Ziel – Top-Performance (insb. Mobil, 26.12.2026):** Schnelle Ladezeiten, flüssige Interaktionen und sofortiges Wiederaufwachen nach App-/Tab-Wechsel auf Mobilgeräten sind ein verbindliches nicht-funktionales Qualitätsziel (pragmatisch ohne Over-Engineering, aber ohne träge DOM-Dumps oder $O(N^2)$-Flaschenhälse).

**Ziel – Flotte Build- & Deploy-Zeiten (26.12.2026):** Build-, Test- und Deploy-Pipelines (Vite/SSG, Playwright, GitHub Actions, Cloudflare Pages) bleiben dauerhaft schlank und schnell; Beschleunigungsoptionen (lineare $O(N)$-Generatoren, Caching, Vermeidung unnötiger Doppelarbeit) werden bei Weiterentwicklungen laufend mitgedacht.

**Ziel – Free-Tier-Boundaries wahren (26.12.2026):** Das gesamte Setup (Cloudflare Pages/Functions/D1/R2, Resend) bleibt dauerhaft innerhalb der kostenlosen Hosting-Grenzen (Dateianzahl, Artefakt-/Einzeldateigröße, D1-Reads/-Writes, Worker-CPU, Mail-Kontingent); neue Features und Datenwachstum werden aktiv dagegen geprüft.

**Nicht-Ziel – Harter Abschalt-Bruch:** Bestehende gute Rankings von wcs-hannover.de werden nicht durch einen vorschnellen Komplett-Umzug riskiert.

**Nicht-Ziel – Funktionsverlust für Hannover-Nutzer:** Nutzer auf wcs-hannover.de behalten weiterhin Zugriff auf WSDC- und überregionale Events in Karte, Planer und Kalender – lediglich die Suchmaschinen-Indizierung wird sauber aufgeteilt.

## 3\. SEO- & Indizierungs-Strategie (Split-Indexing)

Die zentrale Herausforderung beim Parallelbetrieb auf Basis desselben Datenbestands ist Duplicate Content: Würden beide Domains identische Event-Detailseiten (/events/\<slug\>/), WSDC-Übersichten und Planer-Seiten gleichzeitig mit index, follow ausliefern, konkurrierten sie um dieselben Keywords. Die Lösung liegt in der bereits heute deterministischen Slug-Logik (src/lib/seo.ts): Da jedes Event auf beiden Domains exakt denselben Slug erhält, lassen sich Indizierung und Cross-Domain-Canonicals vollautomatisch pro Build-Target steuern.

### 3.1 Empfohlene Domain-Aufteilung (Symmetrischer Split)

Im symmetrischen Split-Indexing übernimmt jede Domain die SEO-Hoheit für ihr Kerngebiet, während der gesamte Datenbestand interaktiv auf beiden Seiten nutzbar bleibt. Die folgende Matrix zeigt die empfohlene Ziel-Konfiguration pro Seitentyp:

| Seitentyp / Scope | wcs-hannover.de (Regional) | sugarpush.dance (Europe & beyond) | SEO-Effekt |
| :---- | :---- | :---- | :---- |
| Startseite & Story | index, follow (Fokus Hannover & Region) | index, follow (Fokus DACH/Europa, standortneutral) | Unterschiedliche Suchintentionen, kein Duplikat |
| Regionale Events (≤ 175 km, Non-WSDC) | index, follow \+ Sitemap (Kanonische Quelle) | Cross-Domain-Canonical → wcs-hannover.de (nicht in Sitemap) | Hannover behält volle lokale Autorität |
| Überregionale Events (\> 175 km, Pro, EU-Socials) | Cross-Domain-Canonical → sugarpush.dance (nicht in Sitemap) | index, follow \+ Sitemap (Kanonische Quelle) | Rankings bündeln sich auf sugarpush.dance |
| WSDC-Festivals (DACH, Europa, Global) | Cross-Domain-Canonical → sugarpush.dance (nicht in Sitemap) | index, follow \+ Sitemap (Kanonische Quelle) | Internationaler Hub dominiert WSDC-Suche |
| /wsdc/ & /planer/ | Cross-Domain-Canonical → sugarpush.dance (oder lokal fokussiert) | index, follow \+ Sitemap (Primär-Tool) | Ein klares Ziel für überregionale Planer-Suche |
| /veranstalter/ & /netzwerk/ | index, follow \+ Sitemap (Hannover-Anbieter & Szene) | Nicht aktiviert (oder später eigener EU-Directory-Scope) | Kein Duplikat, klarer Lokal-Mehrwert |
| /bpm/ (BPM-Zähler) | index, follow (oder Canonical → Hub) | index, follow (mehrsprachig DE/EN) | Langfristig international skalierbar |

*Alternative (Hub-First-Variante): Sollte langfristig gewünscht sein, dass wcs-hub.dance sämtliche Event-Detailseiten (inklusive Hannover) kanonisch abbildet, ließe sich Zeile 2 später problemlos umdrehen. Für den Start ist der symmetrische Split jedoch deutlich risikoärmer, da wcs-hannover.de seine etablierten lokalen Rankings vollständig behält.*

### 3.2 Schrittweiser Übergang ohne Ranking-Einbruch

Da eine neue Domain zunächst ohne eigenes Vertrauen (Domain Authority) startet, sollte die Umstellung nicht als abrupter Schnitt erfolgen, sondern in drei kontrollierten Wellen ablaufen: Zuerst geht wcs-hub.dance mit Inhalten live, die auf wcs-hannover.de heute ohnehin noindex sind (EU-WSDC-Events außerhalb DACH, EU-Socials, englische UI). Erst nachdem Google wcs-hub.dance stabil crawlt und indexiert, werden die überregionalen DACH-/WSDC-Seiten auf wcs-hannover.de per Cross-Domain-Canonical an wcs-hub.dance übergeben. Optional können danach stabile 301-Weiterleitungen über Cloudflare Rules für reine Auslands-URLs ergänzt werden.

**Wichtige SEO-Regel:** Niemals rel="canonical" (Cross-Domain) und meta robots="noindex" gleichzeitig auf derselben URL setzen\! Ein noindex verhindert, dass Google Ranking-Signale entlang des Canonicals überträgt. Korrekt ist: index, follow \+ Cross-Domain-Canonical auf die Ziel-Domain \+ Entfernung aus der eigenen sitemap.xml.

## 4\. Technische Architektur (Single-Repo, Multi-Brand-Build)

Die bestehende v2-Architektur (Vite 6, Preact, TypeScript, Tailwind CSS v4, SSG-Event-Seiten in vite.config.ts) lässt sich mit überschaubarem Refactoring in ein konfigurierbares Multi-Brand-System überführen. Beide Plattformen werden aus demselben Git-Repository gebaut, gesteuert über eine einzige Build-Variable (VITE\_BRAND=hannover bzw. VITE\_BRAND=hub).

* Brand-Profile (src/brands/hannover.ts & src/brands/hub.ts): Kapseln Domain, Markenname, Claim, Logo, Farb-Akzente, Standard-Heimatort (Hannover vs. neutral/Europa), Standard-Filter-Scope, Umami-Website-ID, IndexNow-Key sowie Impressum-/Kontakt-Konfiguration.  
* Feature-Flags pro Brand: Lokale Community-Bausteine (WhatsApp-Beitritt, Facebook-Gruppe, Spreadshop, Spotify-Playlist, Hannover-Geschichte, regionaler Anbieter-Vergleich) bleiben gezielt auf hannover aktiv; internationale Bausteine (DE/EN-Sprachumschaltung, Länder-Filter-Fokus, neutrale Startseite) werden primär für hub aktiviert.  
* Zentrale SEO-Policy (src/lib/seo.ts): Ersetzt die heutige statische isIndexableEventPage()-Regel durch eine brand-abhängige Policy-Funktion, die pro Event-Seite dynamisch entscheidet, ob die URL selbst kanonisch ist (self-canonical \+ in sitemap.xml) oder per Cross-Domain-Canonical auf die Partner-Domain verweist.  
* Gemeinsame Daten-Pipeline: scripts/sync-events.mjs läuft unverändert einmalig gegen das Google Sheet und erzeugt public/data/events.json. Jeder Daten-Sync stößt anschließend beide Deployments an.  
* Getrenntes Hosting ohne Zusatzkosten: wcs-hannover.de bleibt auf GitHub Pages (VITE\_BRAND=hannover); wcs-hub.dance wird über Cloudflare Pages (VITE\_BRAND=hub, Custom Domain, globale CDN-Auslieferung, Cloudflare Redirect Rules) ausgespielt.

### 4.1 Repository-, Branding- & Branching-Struktur (Single-Repo)

Beide Plattformen (wcs-hannover.de und sugarpush.dance) werden dauerhaft aus demselben Git-Repository (donkuleone/wcshannover) und demselben main-Branch betrieben. Es gibt ausdrücklich keinen dauerhaften Parallel-Branch pro Marke – das verhindert Merge-Konflikte und doppelte Wartung. Feature-Branches (feat/...) werden wie bisher per PR auf main integriert; die Unterscheidung erfolgt ausschließlich zur Build-Zeit über VITE\_BRAND=hannover bzw. VITE\_BRAND=sugarpush.

| Bereich im Repo | Pfad / Mechanismus | Verantwortung & Trennung |
| :---- | :---- | :---- |
| Brand-Konfiguration | src/brands/hannover/config.ts & src/brands/sugarpush/config.ts (geladen via src/brands/index.ts) | Domain, Markenname, Tagline, Standard-Heimatort, Feature-Flags, SEO-Policy, Umami-ID, IndexNow-Key, Impressum |
| Design & CSS-Tokens | src/brands/\<brand\>/theme.css (Tailwind v4 @theme / CSS Custom Properties) | Komplett eigenständige Farbpalette (Hintergrund, Flächen, Akzentfarbe), Typografie & Dark-Mode-Tokens – bewusst ohne Ähnlichkeit zu Hannover-Pink |
| Logos & Assets | src/brands/\<brand\>/Logo.tsx \+ public/brands/\<brand\>/ (favicon, og-image, Verifikation, CNAME) | Vite-Build-Plugin kopiert nur die Assets des aktiven Brands ins dist/-Root; keine Asset-Vermischung |
| Gemeinsame Daten | public/data/events.json (aktualisiert durch scripts/sync-events.mjs) | Einmaliger Sync gegen das Google Sheet auf main; beide Builds nutzen denselben Datenbestand |
| CI / Deployment | GitHub Actions (.github/workflows/deploy.yml): Job 1 → GitHub Pages (hannover), Job 2 → Cloudflare Pages via Wrangler (sugarpush) | Beide Sites deployen automatisch bei jedem main-Push/Daten-Sync inkl. eigenem IndexNow-Ping; Cloudflare Staging-Previews bleiben für PRs nutzbar |
| Qualitätssicherung | Vitest (beide Brand-Configs & SEO-Policies) \+ Playwright (Full-Suite hannover \+ Smoke-Test sugarpush) | Verhindert Cross-Brand-Leaks (z. B. falsches Logo, falsches Impressum oder falsche Canonicals) |

*Empfohlene Umsetzungs-Reihenfolge (Verzahnung mit i18n): Zuerst wird die Mehrsprachigkeit (DE/EN) auf Basis des bestehenden i18n-Design-Docs auf main umgesetzt. Sobald UI-Texte, Datums-/Entfernungs-Formate und /en/-Routen sauber abstrahiert sind, folgt das Multi-Brand-Layer (VITE\_BRAND) – damit startet sugarpush.dance von Tag 1 an vollständig zweisprachig (DE/EN) ohne doppelten Umbau.*

## 5\. Schrittweiser Fahrplan (Phasen 0 bis 4\)

Um Risiko und Aufwand gering zu halten, empfiehlt sich ein schrittweises Vorgehen, das sich sauber mit der geplanten Mehrsprachigkeit (DE/EN) verzahnt. Die folgende Roadmap fasst die fünf Phasen zusammen:

| Phase | Schwerpunkt | Wesentliche Arbeitspakete | Status |
| :---- | :---- | :---- | :---- |
| Phase 0 | Fundament & Entscheidungen | Domain sugarpush.dance bei Cloudflare Registrar gesichert (✓); Cloudflare Pages (Direct Upload) \+ HTTPS \+ www→root 301 live (✓); Cloudflare Email Routing contact@sugarpush.dance aktiv (✓); Marken-Design (Nordic Teal & Slate, Logo „sugar push.“ in A-Kompression mit tiefer Handhaltung, Claim DE/EN) festgelegt (✓) | Abgeschlossen ✓ |
| Phase 1 | Mehrsprachigkeit (DE/EN) auf main | Umsetzung i18n-Architektur (TypeScript-Keys, /en/-Routen, hreflang) auf Basis des bestehenden Design Docs als Grundlage für beide Brands | Abgeschlossen ✓ (PR \#5 auf main) |
| Phase 2 | Multi-Brand & Sugar Push Design | SITE\_CONFIG in Brand-Profile auslagern (VITE\_BRAND=hannover\|sugarpush), Sugar-Push-SVG-Logo & Nordic-Teal-Theme, brand-fähige Sitemap/robots/IndexNow, Cloudflare-Pages-Deploy via Wrangler \+ Smoke-Tests | Abgeschlossen ✓ (PR \#6 auf main) |
| Phase 3 | Soft Launch (komplementär) | Livegang sugarpush.dance (DE/EN) mit symmetrischem Split-Indexing, GSC verifiziert & Sitemap (391 URLs) Erfolgreich, Cloudflare Web Analytics aktiv, Footer-Querverlinkung beidseitig („Built in Hannover“) | Abgeschlossen ✓ (PR \#7 auf main) |
| Phase 4 | SEO-Transfer (Canonicals) | Überregionale Events (\> 175 km, WSDC-DACH, /wsdc/) auf wcs-hannover.de auf Cross-Domain-Canonical → sugarpush.dance umstellen (nach ersten indexierten Seiten bzw. 4–8 Wochen); separate EN-Freitext-Übersetzungen via public/data/translations-en.json (keine neuen Sheet-Spalten) | Geplant |

## 6\. Konsequenzen: Chancen & Risiken im Überblick

Der Schritt zu einer parallelen internationalen Marke bringt strategische Vorteile, aber auch konkrete operative und SEO-bezogene Nebeneffekte mit sich. Beide Seiten sollten vor dem Start bewusst abgewogen werden:

| Dimension | Positive Konsequenzen (Chancen) | Negative Konsequenzen / Risiken | Gegenmaßnahme |
| :---- | :---- | :---- | :---- |
| SEO & Reichweite | Hohe Klickrate & Backlink-Bereitschaft im DACH-/EU-Raum; keine lokale Namens-Hürde; klares Fundament für DE/EN-Rankings | Neue Domain startet ohne Domain Authority; möglicher Übergangs-Dip (1–3 Monate) bei überregionalen Rankings | Soft Launch mit EU-Inhalten, starke Querverlinkung, schrittweiser Canonical-Transfer statt hartem Cut |
| Marke & Community | wcs-hannover.de wird wieder persönlicher und lokal fokussierter; wcs-hub.dance wirkt professionell & international | Erklärungsbedarf bei zwei Marken; Risiko der Aufmerksamkeits-Teilung | Klare Rollendefinition; wcs-hannover.de bleibt Community-Heimat, Hub ist das überregionale Werkzeug |
| Technik & Wartung | Single-Repo \+ Single-Sheet verhindert doppelte Datenpflege; White-Label-Fähigkeit macht Architektur sauberer | Zwei Build-Targets, zwei Sitemaps, zwei GSC-/Umami-Properties, leicht höhere Test- & CI-Komplexität | Konsequente Automatisierung in GitHub Actions \+ Playwright-Smoke-Test für beide Brands |
| Sprache & Inhalt | Optimaler Anker für Mehrsprachigkeit (DE/EN) und internationale Veranstalter-Einreichungen | Internationaler Domainname weckt sofort Erwartung nach englischer Oberfläche & Event-Infos | Phase 2/4 eng mit dem Design Doc Mehrsprachigkeit (DE/EN) synchronisieren |
| Kosten & Rechtliches | Hosting bleibt kostenlos (GitHub Pages \+ Cloudflare Pages) | Laufende Domain-Kosten (\~20–35 €/Jahr für .dance); eigenes Impressum/Datenschutz für zweite Domain nötig | Standardisierte Legal-Texte pro Brand-Config; überschaubare Fixkosten |

## 7\. Monetarisierung & Wirtschaftlichkeits-Analyse

Neben dem Community-Mehrwert verfolgt wcs-hub.dance das wirtschaftliche Ziel, ein signifikantes Zusatzeinkommen zu erwirtschaften, das den bürokratischen Aufwand einer Gewerbeanmeldung und laufenden Steuerabwicklung deutlich rechtfertigt. Als konkrete Zielmarken wurden im Austausch definiert: mindestens 2.000 € netto/Monat zusätzlich als lohnende Nebenerwerbs-Schwelle sowie langfristig die Perspektive, das aktuelle Hauptgehalt (\~150.000 € brutto/Jahr) abzulösen.

**Realitäts-Check (Steuern & Marktgröße):** Bei \~150.000 € Hauptgehalt greift in Deutschland der Spitzensteuersatz (\~42 %). Für 2.000 € netto/Monat zusätzlich werden daher rund 3.600–3.800 € Gewinn vor Steuern bzw. 4.000–4.500 € Netto-Umsatz/Monat (\~50.000 €/Jahr) benötigt. Für einen vollen Einkommensersatz inklusive selbstständiger Vorsorge und Rücklagen sind ca. 180.000–220.000 € Jahresgewinn erforderlich. Da West Coast Swing in Europa eine kaufkräftige, aber begrenzte Nische (\~15.000–30.000 aktive Tänzer, \~150–250 relevante Wochenend-Events/Jahr) ist, reichen reine Werbung oder Affiliate-Links dafür nicht aus – es braucht B2B-, Abo- oder Transaktionsmodelle.

### 7.1 Drei-Stufen-Modell der Monetarisierung

Die wirtschaftlich sinnvollsten Ansätze lassen sich in drei aufeinander aufbauende Stufen gliedern – von schnell aktivierbaren Zusatz-Erlösen über den realistischen Sweet Spot für 2.000 € netto/Monat bis hin zu hochskalierbaren Plattform-Hebeln:

| Stufe & Modell | Mechanik | Realistisches Umsatz-Potenzial | Einschätzung & Voraussetzung |
| :---- | :---- | :---- | :---- |
| Stufe 1: Reise- & Hotel-Affiliates | Partner-Links (Booking.com, Expedia, Bahn/Omio) in der bestehenden Anreise- & Hotel-Box | 200–1.000 €/Monat | Guter Grundsockel ohne UX-Verlust; stark traffic-abhängig (ca. 15–30 €/Buchung) |
| Stufe 1: Event-Promotions & Newsletter-Sponsoring | Bezahlte Featured-Slots im Hero/Newsletter für WSDC- & Pro-Events (99–299 €/Kampagne) | 1.000–3.000 €/Monat | Schnell testbar; erfordert Reichweite, Newsletter-Liste & aktive Ansprache von Event-Direktoren |
| Stufe 2: B2B-Veranstalter-Abo (WCS Hub Pro) | Self-Service-Dashboard (19–49 €/Monat): Live-Pflege, Klick-Statistiken, Ticket-Alerts an Follower | 2.000–4.500 €/Monat | Sweet Spot für 2.000 € netto (100–150 zahlende Organisatoren/Schulen in Europa) |
| Stufe 2: Tänzer-Freemium (WCS Hub+) | Jahresabo (\~29–49 €/Jahr): Ticket-/Wartelisten-Alerts, Reise-Budget, Zimmer-/Mitfahr-Matching | 1.500–3.500 €/Monat | Wiederkehrend & skalierbar (ca. 1.000 Abos ≈ 39.000 €/Jahr); braucht echten Pain-Point-Nutzen |
| Stufe 3: WCS-Ticketing & Registration-SaaS | 2–3 % Plattformgebühr auf Ticket-Verkäufe (Lead/Follow-Ratio, WSDC-ID-Check, Warteliste, SEPA) | 5.000–15.000+ €/Monat | Einziger WCS-interner Hebel Richtung 150k+ €/Jahr (50–80 Events/Jahr); hoher Entwicklungs- & Supportaufwand |
| Stufe 3: Multi-Dance-Skalierung | Dieselbe Plattform-Engine für Lindy Hop, Zouk, Bachata, Salsa, Tango (10–20× größerer Markt) | 10.000–25.000+ €/Monat | Stärkster strategischer Hebel für vollen Einkommensersatz ohne Nischen-Deckel |

### 7.2 Empfohlene Sequenz & Gewerbe-Timing

Um unnötigen bürokratischen Aufwand vor nachgewiesener Nachfrage zu vermeiden, gilt das Prinzip „Reichweite & Zahlungsbereitschaft zuerst, Gewerbe danach“: Erst wenn wcs-hub.dance stabilen europäischen Traffic und eine wachsende Newsletter-/Nutzerbasis erreicht hat, sollten gezielt 10–15 europäische Event-Direktoren auf bezahlte Promotions bzw. ein Pro-Profil angesprochen werden. Sobald erste zahlende Kunden oder Affiliate-Verträge absehbar sind, erfolgen die Nebentätigkeitsanzeige beim Arbeitgeber, die Gewerbeanmeldung sowie die Abstimmung mit einem Steuerberater (inkl. Entscheidung über Kleinunternehmerregelung vs. Regelbesteuerung bei EU-B2B-Rechnungen).

## 8\. Markt-, Wettbewerbs- & Multi-Dance-Check

Um zu prüfen, ob sich das Plattform-Konzept wirtschaftlich sinnvoll auf andere Tanzszenen weltweit (z. B. Salsa, Bachata, Lindy Hop, Brazilian Zouk, Tango) kopieren lässt – und wie stark das Wettbewerbsumfeld bei West Coast Swing bereits ist –, wurde ein systematischer Markt-Check durchgeführt. Das wichtigste Ergebnis vorweg: Der Engpass ist nicht die Technik, sondern die kuratierte Datenqualität, die lokale Szenen-Verankerung und etablierte Ticketing-Platzhirsche in den großen Märkten.

**Wichtiger Fund bei WCS (Namens-Risiko):** Unter westiehub.dance existiert bereits eine kostenlose globale WSDC-Plattform (gestartet Ende 2024/2025, 632 WSDC-Events, WSDC-Registry-Lookup, Room-Share & Partner-Suche). Der Arbeitstitel wcs-hub.dance liegt gefährlich nah an westiehub.dance und birgt hohe Verwechslungsgefahr. Zudem ist die iOS-App Swing Jam (inkl. SwingJam Pro Abo & Social-Kalender) aktiv. Die klare Lücke bei beiden bleibt jedoch kuratierte Datenqualität für Europa (lokale Socials, Non-WSDC Pro-Events, duplikatfreie Pflege, ÖPNV-/Hotel-/Mitgliedschafts-Infos).

### 8.1 Wettbewerbs-Matrix nach Tanzstil

Die folgende Übersicht bewertet bestehende Plattformen, ihre Stärken und Schwächen sowie die Erfolgsaussichten einer eigenen Hub-Instanz pro Tanzszene:

| Tanzstil / Markt | Etablierte Wettbewerber | Stärken & Schwächen der Konkurrenz | Attraktivität für eigenen Hub |
| :---- | :---- | :---- | :---- |
| West Coast Swing (WCS) | westiehub.dance, Swing Jam (App), worldsdc.com | WSDC-Listen & Apps vorhanden, aber teils Duplikate, kaum kuratierte EU-Socials, kaum Non-WSDC Pro-Events oder tiefe Reise-/Anbieter-Infos | Mittel–Hoch (Europa-Qualitätsführer, aber eigener Name nötig) |
| Salsa / Bachata / Kizomba (SBK) | goandance.com, danceplace.com, dans.app, socialdancing.events | Sehr stark besetzt\! go\&dance & Danceplace verkaufen direkt Tickets, bieten Promoted-Slots & starke EU/Global-Reichweite | Niedrig (Roter Ozean – Verzeichnis allein chancenlos) |
| Lindy Hop / Balboa / Blues | swingplanit.com, danceus.org | SwingPlanIt ist weltweit extrem vollständig, aber UX-seitig stark veraltet; lokale Socials fehlen. Szene jedoch wenig kommerziell | Niedrig–Mittel (UX-Lücke da, aber geringe Zahlungsbereitschaft) |
| Brazilian Zouk | danceplace.com, brazilianzoukcouncil.com | Stark wachsende, reisebereite Nische; Festival-Ticketing stark bei Danceplace, lokale Socials weltweit fragmentiert (Instagram/WhatsApp) | Mittel (ähnliche Nische wie WCS, aber kleiner als SBK) |
| Tango Argentino | tangocat.net, hoy-milonga.com, tangoinfo.ch | Tangocat deckt Festivals/Marathons stark ab; Hoy Milonga dominiert tägliche Milongas in Metropolen (inkl. Club-Abo) | Niedrig–Mittel (etablierte Spezialisten vorhanden) |
| Standard / Latein / Walzer | Lokale Tanzschulen, DTV / WDSF | Kaum internationale Social-Festival-Reisekultur; stark vereins- und tanzschulzentriert | Sehr niedrig (unpassendes Geschäftsmodell) |

### 8.2 Strategisches Fazit zur Multi-Dance-Idee

Ein einfaches Klonen des Verzeichnisses auf mehrere Tänze (z. B. salsahub.dance, lindyhub.dance) ist wirtschaftlich nicht zu empfehlen. Bestehende Multi-Dance-Aggregatoren (DanceUs, Danceplace, Dans.App, WeNeedDance) zeigen das strukturelle Problem deutlich: Sobald eine Plattform viele Tanzstile weltweit abdeckt, erodiert ohne lokale Kuratoren sofort die Datenqualität – und in den umsatzstärksten Märkten (SBK) dominieren bereits Ticketing-Plattformen mit starkem Lock-in.

Sinnvoll bleibt die Idee in zwei klar fokussierten Ausprägungen: (1) Als qualitativ führendes europäisches WCS-Portal (unter eigenständigem Namen statt wcs-hub.dance) mit Fokus auf DACH/Europa, Socials, Pro-Events und redaktioneller Tiefe – realistisch für ein solides Nebeneinkommen bei überschaubarem Risiko. Oder (2) langfristig als echtes B2B-Software-Produkt (z. B. Lead/Follow-balanced Ticketing- & Wartelisten-SaaS oder White-Label-Kalender für Veranstalter), das quer über Tanzszenen hinweg ein konkretes operatives Problem löst statt nur Termine aufzulisten.

### 8.3 Namens-Shortlist (Abgrenzung zu westiehub.dance)

Da westiehub.dance bereits existiert, sollte für den öffentlichen Markenauftritt ein eigenständiger Name gewählt werden (internes Codewort bleibt „WCS-Hub“). Die folgenden geprüften Vorschläge zeigen keine offensichtlichen Kollisionen mit aktiven WCS-Plattformen (Domain-Verfügbarkeit vor Kauf beim Registrar prüfen):

| Richtung | Namens- & Domain-Ideen | Stärke / Positionierung |
| :---- | :---- | :---- |
| Persönliche Favoriten (mit wcs) | wcsradar.dance (Favorit), wcsmap.dance, wcscompass.dance | Klare WCS-Zuordnung, hohe Klickrate (CTR), sofort verständlich für Einsteiger & Profis |
| Persönliche Favoriten (ohne wcs) | anchorspot.dance (Favorit), westiepulse.dance, westiespot.dance | Starker Insider-/Marken-Charakter; braucht etwas mehr Markenaufbau als wcs-Namen |
| Weitere Ideen mit wcs (.dance / .com) | wcsscout.dance, wcsspot.dance, wcspulse.dance, wcsfind.dance, wcsbeat.dance, wcsflow.dance, wcslive.dance, wcsatlas.dance | Kombiniert die Klarheit von wcs mit kurzen, modernen Entdeckungs-/Szene-Wörtern |
| Weitere Ideen ohne wcs (.dance / .com) | sugarpush.dance, anchorstep.dance, westiescout.dance, westieroute.dance, westiego.dance, nextsocial.dance | Ikonische WCS-Begriffe (Sugar Push, Anchor Step) oder Reise-/Social-Fokus |

**SEO- & Marken-Bewertung („wcs“ im Domainnamen):** Als direkter Google-Ranking-Faktor bringt „wcs“ in der Domain heute kaum noch einen Vorteil (Exact-Match-Domains sind weitgehend neutralisiert). Indirekt wirkt „wcs“ \+ „.dance“ jedoch spürbar positiv: höhere Klickrate (CTR) in Suchergebnissen, sofortige Eindeutigkeit auch für Einsteiger, keyword-starke nackte Backlinks und leichtere Mundpropaganda. Ein Kreativname wie anchorspot.dance hat mehr Marken-Flair, erfordert aber mehr Erklärungsaufwand.

### 8.4 Wettbewerbs-Deep-Dive: FOMO.dance & Frage „Alle Tänze vs. Fokus“

FOMO.dance („Never miss a chance to dance\!“) ist eine deutsche WCS-Community-Plattform (gestartet Ende April 2025 aus der Münchner WCS-Szene, u. a. von WCS Karlsruhe und wcsgermany.com verlinkt). Ihr Schwerpunkt liegt auf lokalen WCS-Socials, Vereins-Events und Workshops in Süddeutschland sowie ausgewählten deutschen Städten. Im Dreieck der WCS-Angebote zeigt sich damit eine klare Lücke: FOMO.dance bedient lokale Community-Termine in Süddeutschland, westiehub.dance listet globale WSDC-Events (ohne lokale Socials/Pro-Events und mit Duplikaten) – die kuratierte Verbindung aus europäischen Socials, Non-WSDC Pro-Events, WSDC-Festivals, Jahresplaner-Timeline, ÖPNV-/Hotel-Tiefe und DE/EN-Zweisprachigkeit ist bislang unbesetzt.

Zur Frage „Wenn Prestigeprojekt – wieso nicht gleich alle Tänze? (Eine Plattform vs. separate Klone)“: Unter der Prestige-Prämisse ist ein Start mit allen Tänzen nicht ratsam. Ein Prestigeprojekt gewinnt seinen Ruf durch kompromisslose Datenqualität und fachliche Tiefe (WSDC-Logik, Pro-Kriterien, WCS-BPM-Zonen, verifizierte ÖPNV-/Mitgliedschafts-Infos). Fremde Tanzszenen (Salsa, Bachata, Lindy Hop, Tango, Zouk) vervielfachen den Kuratierungsaufwand und verwässern die Qualität, wenn vor Ort keine eigenen Szenen-Kuratoren pflegen. Sollte später dennoch eine zweite Tanzszene dazukommen, sind separate Marken-Klone (via VITE\_BRAND, z. B. gemeinsam mit einem Kurator aus der jeweiligen Szene) für WCS deutlich stärker als ein generischer Multi-Dance-Mix, weil WCS nur geringe Publikums-Überschneidungen mit Salsa/Tango hat und eigene Fach-Filter benötigt.

### 8.5 Live-Verfügbarkeits-Check der Domain-Shortlist (RDAP, 18.12.2026)

Alle diskutierten Kandidaten wurden per offiziellem RDAP-Registerabruf (Identity Digital für .dance, Verisign für .com) auf ihre aktuelle Registrierungs-Verfügbarkeit geprüft (Hinweis: Premium-Preise einzelner .dance-Domains vor Kauf beim Registrar prüfen):

| Name / Marke | .dance Status | .com Status | Bewertung / Notiz |
| :---- | :---- | :---- | :---- |
| wcsradar | FREI | FREI | Top-Favorit (mit wcs); beide TLDs frei, ideal für CTR & Radar-Positionierung |
| sugarpush | FREI | Belegt | Top-Favorit (ohne wcs); ikonischer WCS-Grundschritt, .dance frei |
| anchorspot | FREI | Belegt | Favorit (ohne wcs); cleveres Anchor-Wortspiel, .dance frei |
| wcsmap | FREI | Belegt | Favorit (mit wcs); ultrakurz & selbsterklärend, .dance frei |
| wcscompass | FREI | FREI | Favorit (mit wcs); beide TLDs frei, seriös & planungsorientiert |
| westiepulse | FREI | FREI | Favorit (ohne wcs); beide TLDs frei, modern & lebendig |
| westiespot | FREI | FREI | Favorit (ohne wcs); beide TLDs frei, freundlich & klar |
| anchorstep | Belegt | Belegt | Bereits registriert – entfällt (Alternative: anchorspot.dance) |
| wcsatlas | FREI | FREI | Beide TLDs frei; stark für Karte, Kuratierung & Reise-Guide |
| wcsscout | FREI | FREI | Beide TLDs frei; betont kuratiertes Scouting |
| wcsspot / wcspulse / wcsfind / wcsbeat / wcsflow / wcslive | ALLE FREI | nicht geprüft | Weitere starke wcs-Kombinationen auf .dance verfügbar |
| wcsplanner / westietrail / westiecal / slotsync / theslot / westiefloor | ALLE FREI | nicht geprüft | Weitere Planungs- & WCS-Insider-Domains auf .dance verfügbar |
| westiescout / westieroute / westiego / nextsocial / floorplan | ALLE FREI | nicht geprüft | Weitere Reise-/Social-Namen frei (Achtung: socialradar.dance ist belegt) |

### 8.6 Abgrenzung zu Dance App & Explizite Nicht-Ziele (Focus-Leitplanke, 22.12.2026)

Große tanzunabhängige Plattformen (z. B. **Dance App**) bieten einen extrem breiten Funktionsumfang über viele Tanzstile hinweg – inkl. Restaurants, Livestreams, Strictly-Partnervermittlung, Roomies und Privatstunden-Buchung. **Bewusste Entscheidung:** Sugar Push baut **nicht** die nächste All-in-One-Tanz-App nach, sondern besetzt das gegenteilige Extrem – **rasiermesserscharfer Fokus auf West Coast Swing, maximales Tempo, null Ballast, offenes Web.**

| Dimension | Dance App (Multi-Dance Super-App) | Sugar Push (`sugarpush.dance`) |
| :---- | :---- | :---- |
| Fokus | Alle Tanzstile, breites Ökosystem | **100 % West Coast Swing** (Fach-Tiefe statt Breite) |
| Einstieg | App-/Account-logik, viele Bereiche | **Web-first, 0 Account-Zwang, 0 App-Download**, SEO- & Share-fähig |
| Geschäfts-/Haltungsmodell | Breite Plattform-Features & Services | **Werbefrei, gebührenfrei, kein Lock-in**, Community-kuratiert |
| Echte Alleinstellungsmerkmale | Feature-Breite (Gastro, Streams, Buchung) | **Duplikatfreies WCS-Datenmodell** (WSDC + Non-WSDC Pro + EU-Socials), **Pro- & Trainer-Radar (`/pros/`)** mit verifizierten WSDC-Punkten, Turnierhistorie, Co-Teacher-Lineup & direkten Event-Verknüpfungen, **DE/EN/FR/PL**, **Community Heroes & Magic-Edit-Links** |

**Explizite Nicht-Ziele (werden bewusst *nicht* gebaut – egal wie attraktiv sie auf dem Papier wirken):**
* **Restaurants & lokale Gastro-Tipps**
* **Livestreams & Streaming-Integrationen**
* **Privatstunden-Buchungssysteme** (oder Kurs-/Buchungs-Checkout)
* **Room-Sharing / Roomie-Suche & Fahrgemeinschaften** *(auf `sugarpush.dance` bewusst gestrichen; lokal besser in WhatsApp-Gruppen aufgehoben)*
* **Allgemeine Strictly-/Dauer-Tanzpartner-Vermittlung** *(nur enges `pairup` für die gemeinsame Event-Anmeldung gegen die Warteliste bleibt als schlankes Schwarzes Brett erlaubt)*
* **In-App-Chat / Messenger, Benutzerkonten für Tänzer:innen, Zahlungsabwicklung / Ticketing / Treuhand**
* **Multi-Dance-Erweiterung** (wie schon in §8.2 festgehalten)
* **Gamification über das dezente, anonyme Hero-Badge hinaus** (keine Rankings, keine Punkte-Systeme)
* **Veranstalter-Software-Ballast** (RSVP-Systeme mit Teilnehmerlisten in D1, freie Logo-/CSS-Uploads, komplexe Flyer-Design-Suiten)

**Bestands-Audit (Was haben wir schon – und was prüfen/verschlanken wir?):**
* **Sauber abgeschaltet auf `sugarpush.dance` (`src/brands/sugarpush/config.ts`):** `hannoverHistory`, `organizersDirectory`, `whatsappJoin`, `facebookGroup`, `spreadshop`, `spotifyPlaylist` – bleibt so.
* **Bewusst behalten (Kern-USPs):** Event-Radar & Jahresplaner (`/planer/`), Karte, WSDC-Übersicht (`/wsdc/`), **Pro- & Trainer-Radar (`/pros/`)**, Community Heroes / Magic-Edit-Links, `.ics`-Kalender-Feeds, `Report change`.
* **Beobachten / Schlank halten (nicht weiter aufblasen):**
  * **Pinnwand (`board_posts`, aktuell MVP `pairup` + `ticket`):** Strikt als ruhiges Schwarzes Brett ohne Login/Zahlung belassen; **nicht** um `ride`/`roomie` erweitern. Wenn nach Praxistest kaum Nachfrage entsteht, nur kontextuell bei aktiver Warteliste einblenden (oder auf `pairup` reduzieren).
  * **BPM-Counter (`/bpm/`):** Nützliches WCS-Side-Tool, aber kein Differenzierer gegenüber Dance App – wartungsarm belassen, keine neuen Ausbau-Runden.
  * **Merkliste („Mein WCS-Jahr“) & Donnerstags-Ticker:** Auf `wcs-hannover.de` sehr stark; auf `sugarpush.dance` auf visuelles Rauschen achten (z. B. kein unruhig aufploppender Watchlist-Link auf Event-Detailseiten).
  * **Entfernen? (Empfehlung):** Aktuell muss kein großes Live-Feature überstürzt gelöscht werden, da `sugarpush.dance` bereits sehr schlank gebaut ist. Der größte Hebel ist ein **sofortiger Feature-Stopp für Nicht-Ziele** (siehe `docs/sugarpush-roadmap.md`, `docs/ideen-backlog.md`, `docs/backlog.md`).

### 8.7 Wert der Daten: Markt- & Standortanalyse für Tanzschulen & Veranstalter *(Idee vom 26.12.2026)*

* **Ausgangsgedanke / neuer Mehrwert:**
  Über den reinen Event-Kalender für Tänzer:innen hinaus entsteht auf `sugarpush.dance` (und aufgrund derselben Datenbasis theoretisch auch für `wcs-hannover.de`) eine ganz eigene Wertschöpfungsebene: **der Wert der strukturierten, kuratierten Daten selbst**.
  * **Konkretes Beispiel:** Eine Tanzschule überlegt, West Coast Swing ins Programm aufzunehmen, und fragt sich, wie hoch die bestehende Abdeckung (Kurse, Socials, Workshops, Vereine) in ihrem Einzugsgebiet bereits ist. Zwar führen manche Schulen WCS auch zur Angebots-Erweiterung für bestehende Mitglieder ein – **neue Mitglieder** lassen sich aber deutlich leichter in unterversorgten Regionen gewinnen als in bereits gesättigten Hochburgen.
* **Einschätzung & Kommentare (26.12.2026):**
  * **Starker, schwer kopierbarer Moat:** Genau diese strukturierte Abdeckung aus Kursen, Socials, Pro-Events, WSDC-Festivals und Geo-Koordinaten (EU-weit wachsend) ist ein echter Daten-Vorteil – kein klassisches Feature, sondern ein *Data Asset*, das durch kuratierte Pflege und Community-Meldungen täglich wertvoller wird.
  * **Wichtige Einschränkung (Daten-Ehrlichkeit & Coverage):** Eine „weiße Fläche“ auf der Karte bedeutet aktuell noch *nicht* automatisch „hier gibt es kein WCS“, sondern manchmal schlicht „dieses Land/diese Region wurde noch nicht vollständig gecrawlt“ (vgl. `src/lib/coverageScope.ts` im Admin-Monitoring). Jede öffentliche Markt-/Lücken-Aussage müsste zwingend zwischen *„geprüft & 0 Angebote“* und *„noch nicht erhoben“* unterscheiden – sonst entstehen falsche Geschäftsempfehlungen.
  * **Szenen-Dynamik richtig einordnen:** Hohe Kursdichte ≠ automatisch „schlecht“. In Tanzszenen ziehen bestehende Angebote oft erst eine lebendige Community und regelmäßige Socials an (Netzeffekte). Interessant ist daher nicht nur die *Anzahl* der Kurse, sondern z. B. das **Verhältnis aus Einwohnerzahl/Umkreis, Kursen, offenen Socials und Anfängerkurs-Dichte** (z. B. ob Einsteiger überhaupt irgendwo landen können).
  * **Schlanke, risikoarme Umsetzungsideen (ohne B2B-Software-Ballast):**
    1. **Keine eigene B2B-Plattform/Paywall überstürzen** (bleibt konsistent zu den Nicht-Zielen in §8.6).
    2. **Redaktionelle Daten-Reports („State of WCS Europe / DE“):** 1–2× pro Jahr eine kompakte, öffentliche Auswertung mit Karte, Städten/Regionen mit größtem Wachstum, Kurs-vs.-Social-Verhältnis – extrem stark für **PR, Backlinks, SEO und Vertrauen** bei Tanzschulen & Veranstaltern.
    3. **Veranstalter-/Tanzschul-Check (später optional):** Eine simple, kostenlose Check-Ansicht (*„WCS-Angebot in deinem Umkreis (50/100 km)“*) auf Basis der vorhandenen Daten – als Gesprächseinstieg mit neuen Tanzschulen, die anschließend selbst ihre Termine melden oder das kostenlose Embed nutzen.

## 9\. Entscheidungsprotokoll & Offene Fragen

**Living Document:** Alle Ergebnisse, Festlegungen und offenen Fragen aus laufenden Diskussionen zu wcs-hub.dance werden hier fortlaufend und strukturiert mitprotokolliert.

Die folgende Tabelle hält den aktuellen Stand der Grundsatzentscheidungen und noch zu klärenden Punkte fest:

| Datum | Thema | Entscheidung / Offene Frage | Status |
| :---- | :---- | :---- | :---- |
| 18.12.2026 | Projektname & Domain | Festgelegt: Projektname „Sugar Push“, Domain sugarpush.dance bei Cloudflare Registrar gesichert & eingerichtet (1 Jahr \+ Auto-Renew, \$24,20/Jahr). Künftiger fester Referenzname für das Projekt. | Gesichert & Festgelegt |
| 18.12.2026 | Hosting & DNS-Setup | Cloudflare Pages Projekt „sugarpush“ via Direct Upload eingerichtet; kanonische Apex-Domain https\://sugarpush.dance live, www\.sugarpush.dance per 301-Redirect-Rule auf Apex umgeleitet, Always Use HTTPS & SSL Full (strict) aktiv. | Umgesetzt |
| 18.12.2026 | Priorität & Startmodus | Start bewusst als Prestige- & Community-Projekt ohne sofortigen Monetarisierungs- oder Gewerbe-Druck; Fixkosten beschränken sich auf Domain-Registrierung (Hosting kostenlos via Cloudflare Pages). | Festgelegt |
| 18.12.2026 | Codebasis & Branching | Single-Repo auf einem einzigen main-Branch (kein Brand-Branch\!), Multi-Brand-Build via VITE\_BRAND=hannover\|sugarpush, isolierte Brand-Ordner (src/brands/\<brand\>/ & public/brands/\<brand\>/), gemeinsames Google Sheet. | Festgelegt |
| 18.12.2026 | Umsetzungs-Reihenfolge | Schritt 1: Mehrsprachigkeit (DE/EN) auf main fertigstellen → Schritt 2: Multi-Brand-Layer & Branding für Sugar Push → Schritt 3: Soft Launch auf Cloudflare Pages → Schritt 4: Schrittweiser SEO-Canonical-Transfer. | Empfohlen |
| 18.12.2026 | SEO-Aufteilung | Symmetrisches Split-Indexing verbindlich festgelegt: wcs-hannover.de behält Hoheit über Startseite/Geschichte, regionale Events (≤ 175 km, Non-WSDC), /veranstalter/ & /netzwerk/. sugarpush.dance übernimmt Startseite (DE/EN), WSDC-Festivals weltweit, überregionale Events (\> 175 km, Pro & EU-Socials), /wsdc/, /planer/ & /bpm/. Phase 3 abgeschlossen (PR \#7 auf main): Pre-Launch-Sperre aufgehoben, Sitemap (391 URLs) in GSC Erfolgreich, Cloudflare Web Analytics aktiv, beidseitige Footer-Verlinkung („Built in Hannover“). Regionale Pro-Events (≤ 175 km, Non-WSDC) bleiben vorerst kanonisch bei wcs-hannover.de. | Bestätigt |
| 18.12.2026 | Branding, Farbwelt & Logo | Farbwelt „Nordic Teal & Slate“ (Hell: \#EFF4F5 / \#E2ECEE / \#F7FAFA, Akzent \#0F766E / \#0D9488; Dunkel: \#091014 / \#0F1A20 / \#132129, Akzent \#14B8A6; Pro-Event-Badge kontrastierend in Warm-Amber). Logo: Minimales Dark-Slate-Inline-SVG-Logo (Logo.tsx) aktiv; detaillierte weiße Compression-Silhouette als Alternative in LogoSilhouette.tsx gesichert. Header: „Sugar Push“ \+ Claim in gemischter Groß-/Kleinschreibung. History & /veranstalter/ auf sugarpush.dance deaktiviert; BPM-Card heißt „BPM Counter“. | Festgelegt |
| 18.12.2026 | Claim (DE/EN) | DE: „West Coast Swing Events & Socials in Europa & weltweit.“ · EN: „West Coast Swing Events & Socials across Europe & beyond.“ | Festgelegt |
| 18.12.2026 | Sprachstrategie (DE/EN) | Zweisprachigkeit (DE & EN) ist von Anfang an gesetzt – direkte Umsetzung auf Basis des bestehenden Design Docs „Mehrsprachigkeit (DE/EN)“ im gemeinsamen Repo. | Festgelegt |
| 18.12.2026 | Multi-Dance & FOMO.dance | FOMO.dance deckt lokale WCS-Termine in Süddeutschland ab, westiehub.dance globale WSDC-Events. Für Prestige-Fokus klar auf WCS konzentrieren; spätere Erweiterung nur als separate Marken-Klone mit Szenen-Kuratoren empfohlen. | Bewertet |
| 21.12.2026 | Differenzierung & Killer-Feature: Pro- & Trainer-Radar (`/pros/`) | **Grundsatz:** `sugarpush.dance` soll sich bewusst als eigenständiges, internationales Produkt von `wcs-hannover.de` abgrenzen (Hannover = lokale Community & künftig *regionale Heroes* mit Opt-in; Sugar Push = international, WSDC, Pro-Fokus). Das **Pro- & Trainer-Radar** (`https://sugarpush.dance/pros/` & `/de/pros/`) ist das erste starke Killer-Feature genau für diese Differenzierung: kanonisch exklusiv bei Sugar Push (Split-Indexing), 162 Pros × DE/EN (GSC auf ~1.100 erkannte URLs gewachsen), 43 kuratierte Profile (`public/data/pro-profiles.json`), verifizierte `wsdcDivision`, Co-Teacher-Lineup, eigenes OG-Image (`pros.png`) und spam-freies „Korrektur vorschlagen“-Modal (`POST /api/pro-edit-request`). Claim parallel auf „international“ geschärft (`West Coast Swing Events & Socials international.` / `International West Coast Swing Events & Socials.`). | Umgesetzt & Festgelegt |
| 22.12.2026 | Kommunikation, Haltungs-Claim & Textvorlagen | Vollständige Kommunikations- & Textvorlagen (0 € Budget / Freizeit-Setup, Stufen 1–3 inkl. Pre-Flight-Check, Gates & Video-Entwürfen) aus dem Google Doc in [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) eingearbeitet; Video-Skripte in [`docs/video-skripte.md`](./video-skripte.md) übernommen. **Haltungs-Claim** (unter der funktionalen Überschrift, sprachübergreifend unverändert): „You are West Coast Swing.“ + favorisierte Sub-Zeile EN *„Every floor matters – from your hometown to global events.“* / DE *„Jede Tanzfläche zählt – vom Social vor deiner Haustür bis zu weltweiten Events.“*. Leitbild-Kernpfeiler: werbefrei, ohne Lock-in/Account-Zwang, nicht-kommerziell mit transparentem Finanzierungskonzept, inklusiv für die ganze Szene. | Dokumentiert & Übernommen |
| 22.12.2026 | MVP-Roadmap, Detail-Backlog & Konzepte | Vollständige `To-Do-Liste` (Phasen 0–3, Ticketbörse & Smart-Upload, Wartelisten-Pinnwand, Ticket-Alarm/DSGVO, UX-Optionen A/B/C, „Über uns“-Entwürfe, Open-Book-Kostenbarometer, Brand-SEO/Split-Indexing, Go-to-Market-Gates, automatischer Event-Flyer-Generator) aus dem Google Doc in [`docs/sugarpush-roadmap.md`](./sugarpush-roadmap.md) übernommen und mit [`docs/sugarpush-kommunikation.md`](./sugarpush-kommunikation.md) verknüpft. | Dokumentiert & Übernommen |
| 22.12.2026 | Abgrenzung zu Dance App & Explizite Nicht-Ziele | Bewusster Fokus gegen Feature-Bloat (Restaurants, Livestreams, Roomies, Fahrgemeinschaften, Privatstunden-Buchung, Ticketing/Chat, Multi-Dance, Gamification). Analyse & Bestands-Audit in §8.6 festgehalten; betroffene Einträge in `docs/sugarpush-roadmap.md`, `docs/ideen-backlog.md` und `docs/backlog.md` als **Explicit Non-Goal** markiert. | Festgelegt |
| 26.12.2026 | Wert der Daten: Markt- & Standortanalyse (§8.7) | Neue strategische Perspektive auf die kuratierte Datenbasis (`sugarpush.dance` & indirekt `wcs-hannover.de`): Standort-/Abdeckungsanalyse für Tanzschulen & Veranstalter (u. a. Neukundengewinnung in unterversorgten Regionen vs. Bestands-Erweiterung). Kommentare inkl. Coverage-Ehrlichkeit, Netzeffekte (Kurs-/Social-Verhältnis) und schlanken Ideen („State of WCS“-Reports statt B2B-Paywall) in §8.7 festgehalten. | Dokumentiert (Idee) |
| 26.12.2026 | Nicht-funktionale Anforderung: Top-Performance (Mobil-first) | Verbindliches Qualitätsziel für `wcs-hannover.de` und `sugarpush.dance` (§2 & `docs/backlog.md`): schnelles Laden, flüssige Filterwechsel/Scrollen und sofortiges Wiederaufwachen nach App-/Tab-Wechsel auf Mobilgeräten – pragmatisch ohne Over-Engineering, aber konsequent ohne unbegrenzte DOM-Dumps oder $O(N^2)$-Hot-Paths. | Festgelegt |
| 26.12.2026 | Nicht-funktionale Anforderung: Flotte Build- & Deploy-Zeiten | Verbindliche Invariante in `GEMINI.md`, `docs/backlog.md` & §2: Build-, Test- und Deploy-Zeiten dauerhaft flott halten und bei Änderungen an SSG, Daten-Sync und CI aktiv gegen schleichendes Wachstum optimieren (Caching, $O(N)$-Generatoren, kein Over-Engineering). | Festgelegt |
| 26.12.2026 | Nicht-funktionale Anforderung: Free-Tier-Grenzen respektieren | Verbindliche Invariante in `GEMINI.md`, `docs/backlog.md` & §2: Architektur konsequent innerhalb der kostenlosen Hosting-Grenzen halten (Cloudflare Pages 20k Dateien / 25 MiB, D1 Reads/Writes, Worker CPU/Req, R2, Resend) und Dateianzahl/-größe bei Wachstum aktiv im Blick behalten. | Festgelegt |
| 30.12.2026 | Strategische Einordnung: Pro-Radar als Killer-Feature & „Schweizer Taschenmesser“ | **Kommentar (Rolf):** *„Somit wird jetzt das Pro- und Trainerradar zu einem richtig krassen Killer-Feature und der Schweizer Taschenmesser-Gedanke für SugarPush wird noch deutlicher.“* **Einordnung:** (1) **Moat / Verzahnung:** Verbindet erstmals kuratierte Pro-Profile, offizielle WSDC-Punkte/Historien (Leader/Follower, `V2c` + Chart + Turniertabelle) und kommende Workshops/Festivals in 4 Sprachen (DE/EN/FR/PL) ohne Login, schnell & statisch (`Static-First`, 0 Live-D1-Reads). (2) **SEO-Hebel:** Saubere, inhaltsreiche Pro-Detailseiten mit Thin-Content-Schutz (`isProProfileIndexable()` klammert `data-wsdc-summary` aus) erschließen internationale Suchanfragen rund um Pros & WSDC-Punkte. (3) **Leitplanke („Schweizer Taschenmesser“ statt Feature-Bloat):** Klingen bleiben fokussiert, wartungsarm und ineinandergreifend (inkl. geplanter Phase 4: öffentliche WSDC-Suche per Edge-Proxy); klare Abgrenzung zu Multi-Dance-Feature-Bloat (Dance App, §8.6), gegenüber Anchor Step pragmatisch statt dogmatisch (siehe Folge-Eintrag). | Festgelegt |
| 30.12.2026 | Umgang mit Anchor-Step-Funktionen (Pragmatismus statt Dogma) | **Kommentar (Rolf):** Abgrenzung zu Anchor Step ja, aber nicht aus Prinzip – Sugar Push grenzt sich ohnehin schon über Event-/Social-Kalender, Kuratierung, Mehrsprachigkeit und Zero-Login ab. Wenn künftig weitere Funktionen aus der Anchor-Step-Welt dem holistischen Blick auf die West-Coast-Swing-Dimensionen (Events, Pros, Turniere, Community) dienen, schließt Rolf eine gezielte Übernahme ausdrücklich nicht aus. **Einschätzung (KI-Co-Pilot):** Volle Zustimmung – kein starres Tabu; entscheidend für jede künftige Klinge sind drei pragmatische Prüffragen: (1) zahlt es auf den holistischen WCS-Kreislauf ein, (2) trägt die Datenquelle nachhaltig im 0-€-/Freizeit-Betrieb (offene/strukturierte Daten wie WSDC-Registry, eigene DB oder YouTube-Highlights vs. wartungsintensives Scraping proprietärer Scoring-Portale wie EEPro/Scoring.dance oder manuelles Video-Tagging), und (3) bleiben Tempo, Ruhe in der UI und Free-Tier-Grenzen gewahrt. | Festgelegt |
| 30.12.2026 | Abgrenzung zu Event-Aggregatoren (z. B. `wcsfinder.com`) & „We do care“-Identität | **Positionierung (Rolf):** Reine All-Dance-/Event-Aggregatoren wie `wcsfinder.com` listen Termine nützlich auf — Sugar Push ist dagegen bewusst **kein bloßer Kalender**, sondern verbindet kuratierte WCS-Tiefe (Pro-Profile mit WSDC-Akkreditierung & Punktehistorien, eigene Szene-Sprache, tanzindividueller Kontext) mit Geschichten über die Daten (`Data Insights #1` ff., transparente Making-ofs) sowie perspektivischen **Local-Community-Spotlights**, die kleine, unentdeckte lokale Szenen wertschätzend ins Rampenlicht rücken. Kernhaltung: *„We do care — wir zoomen rein, wir schauen, wir wertschätzen; mit mehr Herz und Ruhe.“* **Einschätzung (KI-Co-Pilot):** Genau das ist der **unkopierbare Moat** jenseits von Technik & Scraping und schlägt die direkte Brücke zwischen *Every floor matters*, den Video-Formaten (`docs/youtube-fahrplan.md` § 6) und der geplanten Hero-Neupositionierung weg vom Wort „Kalender“. | Festgelegt |

*Sugar Push (sugarpush.dance) – Visions- & Architektur-Dokument  •  Erstellt im Projekt WCS Hannover*  
