# WCS Hannover – Design Doc: Mehrsprachigkeit (DE/EN)

**Status: Phase 1 & Phase 2-Pipeline umgesetzt (D1 Option A \+ Admin-UI)  •  Stand:** 19.12.2026  •  **Plattform:** [wcs-hannover.de](https://www.wcs-hannover.de/)  •  **Sprachen:** Deutsch (Primär) \+ Englisch

**TL;DR – Aktueller Stand der Bewertung:** Unsere statische Vite/Preact-Architektur trägt eine zweisprachige Version (DE \+ EN) ohne grundlegenden Umbau. Mit 531 aktiven Events aus 31 Ländern (davon 54 % außerhalb Deutschlands) ist der Nutzen für die europäische WCS-Szene bereits heute real. Empfohlen wird ein pragmatischer 2-Phasen-Ansatz: zuerst UI-Mehrsprachigkeit inkl. Mapping strukturierter Event-Felder und /en/-Kernrouten (ohne Änderungen am Google Sheet), danach optional hash-gecachte Übersetzungen der Event-Beschreibungen auf Basis realer Nutzungsdaten.

## 1\. Ausgangslage & Motivation

West Coast Swing Hannover & Region ist als regionales Community-Portal gestartet, hat sich durch den Ausbau des WSDC-Radars, der deutschlandweiten Pro-Events sowie der zehn europäischen Social-Cluster jedoch zu einem überregionalen Planungswerkzeug entwickelt. Ein Blick in den aktuellen Datenbestand (public/data/events.json) zeigt diese Verschiebung deutlich: Von insgesamt 531 aktiven Angeboten liegen bereits 286 Events (54 %) außerhalb Deutschlands – verteilt auf 31 Länder, darunter starke europäische Cluster in der Schweiz (36), den Niederlanden (23), Frankreich (19), Großbritannien (12), Polen (11), Schweden (11), Ungarn (10), Österreich (10), Spanien (10) und Belgien (9) sowie 161 WSDC-Festivals weltweit.

Insbesondere der Event-Planer (/planer/), die WSDC-Jahresübersicht (/wsdc/), die interaktive Karte (/karte/) und der BPM-Zähler (/bpm/) bieten Tänzerinnen und Tänzern in ganz Europa einen direkten Mehrwert ohne Hannover-Bezug. Da die internationale West-Coast-Swing-Szene nahezu vollständig auf Englisch kommuniziert, senkt eine englische Oberfläche die Einstiegshürde beim Teilen von Links drastisch und erschließt zusätzlich englischsprachige Suchanfragen. Weitere Sprachen neben Deutsch und Englisch stehen derzeit in keinem sinnvollen Verhältnis zum Pflegeaufwand.

## 2\. Ziele & Nicht-Ziele

Um den Umfang kontrollierbar zu halten und die Wartbarkeit des Projekts nicht zu gefährden, gelten für die Konzeption klare Abgrenzungen:

* **Ziel:** Vollständig nutzbare englische Oberfläche (DE \+ EN) für die international relevanten Werkzeuge (Planer, WSDC-Übersicht, Event-Liste, Karte, Kalender, BPM-Zähler) inklusive sauberer Lokalisierung von Datumsformaten, Kategorien, Badges, Wochentagen und Reise-Deep-Links.  
* **Ziel:** Null Mehraufwand für das Google Sheet und die bestehenden 15+ Recherche-/Seeding-Automations – das Sheet bleibt die alleinige, schlanke Datenquelle.  
* **Ziel:** TypeScript-abgesicherte Sprachschlüssel (t('key')), sodass fehlende Übersetzungen bereits beim Build (tsc \--noEmit) auffallen.  
* **Nicht-Ziel:** Unterstützung weiterer Sprachen über Deutsch und Englisch hinaus (z. B. Französisch, Spanisch, Polnisch).  
* **Nicht-Ziel:** Aufblähen des Google Sheets um parallele englische Freitextspalten (beschreibung\_en, highlight\_en) oder Umbau der Recherche-Prompts auf zweisprachigen Output.  
* **Nicht-Ziel:** Tiefgreifende Übersetzung rein regionaler Hannover-Seiten mit deutschem Rechts-/Vereinsbezug (z. B. Impressum, regionale Vereins-Konditionen auf /veranstalter/).

## 3\. Architektur-Bewertung & System-Impact

Die v2-Architektur (Vite 6 \+ Preact \+ TypeScript \+ statisches Hosting auf GitHub Pages ohne Backend) eignet sich sehr gut für Mehrsprachigkeit. Da kein schweres i18n-Framework benötigt wird, reicht ein leichtgewichtiges, typisiertes Dictionary-Modul (src/lib/i18n.ts). Die folgende Übersicht bewertet den konkreten Impact auf alle Systembereiche:

| Systembereich | Konkrete Auswirkungen | Aufwand | Risiko |
| :---- | :---- | :---- | :---- |
| UI & Komponenten (src/) | Umstellung von \~20 Komponenten und 5 Seiten auf t('key'); dezenter DE/EN-Umschalter im Header. | Mittel | Niedrig |
| Locale-Logik & Mapping | Datumsformate (de-DE / en-GB), Wochentage, Wiederholungen, Länderlabels, Reise-Links (hl=en, bahn.de/en) und feste Sheet-Werte (ticket\_status, anmeldung\_modus). | Klein–Mittel | Niedrig |
| Vite Build, SSG & SEO | Bei /en/-Pfaden: zusätzliche Entry-HTMLs bzw. Build-Ausgaben, hreflang-Tags, erweiterte sitemap.xml und ggf. englische OG-Images. Build-Zeit bleibt im Sekundenbereich. | Mittel | Niedrig |
| Google Sheet & Automations | Unverändert, solange keine \_en-Spalten eingeführt werden. Alle 15+ Prompts und SyncLog bleiben unberührt. | Keiner (Phase 1\) | Sehr niedrig |
| Event-Freitexte (Daten) | 531 Events enthalten aktuell nur deutsche beschreibung/highlight-Texte. Ohne Phase 2 bleiben Beschreibungen in EN-Ansicht deutsch. | Hoch (nur Phase 2\) | Mittel |
| Tests & laufende Wartung | Vitest-/Playwright-Erweiterung um Sprachwechsel und /en/-Smoke-Checks; künftig neue UI-Texte in 2 Dictionaries pflegen (per TypeScript abgesichert). | Klein | Niedrig |

Fazit zum System-Impact: Technisch existiert kein Architektur-Blocker. Der einzige echte Kostentreiber ist die Frage, ob und wie redaktionelle Event-Freitexte (beschreibung, highlight) ebenfalls übersetzt werden – nicht die Anwendung selbst.

## 4\. Zentrale Architektur-Entscheidungen

### 4.1 URL-Struktur & SEO: Client-Schalter vs. /en/-Subpfade

Die wichtigste Weichenstellung betrifft das Routing. Beide Optionen sind technisch sauber umsetzbar, unterscheiden sich jedoch deutlich bei Sichtbarkeit und Teilbarkeit:

| Kriterium | Option A: Nur Client-Schalter (localStorage) | Option B: Echte /en/-Pfade (Empfehlung) |
| :---- | :---- | :---- |
| URL-Beispiel | wcs-hannover.de/planer/ (Sprache per State) | wcs-hannover.de/en/planer/ |
| Google-SEO (EN) | Kein englisches Ranking (Crawler sieht DE) | Volles EN-SEO via hreflang \+ sitemap.xml |
| Geteilte Links | Empfänger landen ggf. zunächst auf Deutsch | Link öffnet garantiert auf Englisch |
| Build-Komplexität | Minimal (keine neuen HTML-Entrypoints) | Moderat (zweiter HTML-Satz \+ hreflang) |

Empfehlung: Option B (/en/-Pfade) für alle international relevanten Seiten. Da die Domain wcs-hannover.de selbst lokal klingt, sind saubere englische Ziel-URLs (/en/planer/, /en/wsdc/, /en/karte/) sowohl für das Teilen in europäischen Communitys als auch für englische Suchanfragen („WSDC events Europe 2027“, „West Coast Swing socials Europe“) entscheidend.

### 4.2 Event-Daten: Warum das Google Sheet einsprachig bleiben sollte

Strukturierte Event-Daten (Datum, Ort, Land, Entfernung, Kategorie, WSDC/Pro-Status, ticket\_status, anmeldung\_modus, location\_details, Links) lassen sich vollständig deterministisch im Code auf Englisch abbilden – ohne eine einzige Spalte im Sheet zu ändern. Nur redaktionelle Freitexte (beschreibung, highlight) sind sprachgebunden.

**Architektur-Prinzip für Phase 2:** Falls englische Event-Beschreibungen später gewünscht sind, sollten sie nicht im Google Sheet gepflegt werden, sondern automatisiert über einen hash-gecachten Übersetzungsschritt in scripts/sync-events.mjs (z. B. Ausgabe nach public/data/translations-en.json) entstehen. So werden nur neue oder geänderte Texte übersetzt, das Sheet bleibt bei 34 Spalten und alle bestehenden Automations bleiben unverändert.

### 4.3 Seitenabdeckung: Kern-Tools vs. lokale Hannover-Seiten

Nicht jede Seite hat denselben internationalen Nutzen. Eine klare Priorisierung spart Aufwand ohne Qualitätsverlust:

* Priorität 1 – Internationale Kern-Tools (/en/planer/, /en/wsdc/, /en/karte/, /en/events/, /en/kalender/, /en/bpm/): Vollständige englische UI, Metadaten, hreflang und Sitemap-Einträge.  
* Priorität 2 – Einstieg (/en/): Kompakte englische Startseite mit Fokus auf EU-Planer, WSDC-Übersicht und Hannover-Community.  
* Bewusst deutsch / minimal (kein voller EN-Spiegel nötig): /veranstalter/ (regionale Vereins-Konditionen & Satzungen), /stats/ (internes Daten-Dashboard) sowie Impressum/Datenschutz.

### 4.4 Domain-Strategie: wcs-hannover.de vs. .dance-Domain

Im Zusammenhang mit der internationalen Öffnung steht zur Diskussion, ob eine vorhandene .dance-Domain als neue Hauptdomain genutzt werden sollte, um die regionale Assoziation von wcs-hannover.de zu lösen. Da bereits Google-Indexierung, Backlinks, drei Cloudflare-Alias-Domains und abonnierte .ics-Kalender-Feeds auf wcs-hannover.de zeigen, ergeben sich drei strategische Optionen:

| Option | Konzept | Bewertung / Risiko |
| :---- | :---- | :---- |
| 1\. Alias / EN-Einstieg (kurzfristig empfohlen) | www\.wcs-hannover.de bleibt Hauptdomain; .dance-Domain leitet per Cloudflare 301 auf /en/ oder /en/planer/ weiter. | Kein SEO-Verlust, keine Migrationskosten, bestehende .ics-Feeds & lokale Hannover-Relevanz bleiben 100 % stabil. |
| 2\. Hauptdomain-Wechsel auf .dance | Umzug der Canonical-Domain auf .dance; wcs-hannover.de \+ 3 Aliase leiten per 301 inkl. Pfadübernahme weiter. | Starkes internationales Branding, aber 4–12 Wochen SEO-Übergangsphase sowie Umstellung von CNAME, GSC, IndexNow, Canonicals, Umami & .ics-Redirects. Nur sinnvoll vor einem großen EN-Rollout und bei langfristiger EU-Positionierung. |
| 3\. Zwei getrennte Domains (DE vs. EN) | wcs-hannover.de für DE, .dance für EN. | Nicht empfohlen: GitHub Pages erlaubt nur 1 Custom Domain pro Site und die Domain-Autorität wird zersplittert. |

Klärung (18.12.2026): Die vorhandenen .dance-Domains (wcs-hannover.dance, wcshannover.dance, ggf. westcoastswing-hannover.dance) tragen ebenfalls „hannover“ im Namen. Ein Hauptdomain-Wechsel löst die regionale Bindung daher nicht auf, würde aber SEO- und Migrationsaufwand verursachen. Empfohlener Kurs: www\.wcs-hannover.de bleibt Hauptdomain; die .dance-Domains werden bei Bedarf über Cloudflare als 301-Aliase (analog zu den bestehenden .de-Aliasen) weitergeleitet.

Update 18.12.2026 – Sugar Push (sugarpush.dance) live (Phase 3): Die geo-unabhängige Schwesterplattform läuft als Multi-Brand-Build (VITE\_BRAND=sugarpush, PR #6 & PR #7 auf main) mit symmetrischem Split-Indexing, DE/EN-UI, Cloudflare Web Analytics und verifizierter GSC-Sitemap (391 URLs). Zweisprachigkeit (DE & EN) ist dort von Beginn an gesetzt und baut direkt auf der hier beschriebenen i18n-Architektur auf. Details siehe [**Sugar Push (sugarpush.dance) – Visions- & Architektur-Dokument**](https://docs.google.com/document/d/1bshoTcyCncXypU5sSTZUtwZq523DIE-VQpGW6hUzKWQ/edit).

## 5\. Empfohlener 2-Phasen-Fahrplan

Statt eines großen Komplettumbaus empfiehlt sich eine schrittweise Umsetzung, bei der Phase 1 bereits rund 90 % des Nutzens für internationale Tänzerinnen und Tänzer liefert und datenbasiert (über Umami Analytics) zeigt, ob sich Phase 2 lohnt:

| Phase | Umfang & Liefergegenstände | Abhängigkeiten | Status |
| :---- | :---- | :---- | :---- |
| Phase 1: UI \+ /en/-Kernrouten | Typisiertes src/lib/i18n.ts (DE/EN), DE/EN-Schalter im Header & Mobil-Menü (#lang-switcher), Locale-Formatierung & Mapping strukturierter Felder, 8 /en/-Routen (/en/, /en/planner/, /en/events/, /en/calendar/, /en/map/, /en/wsdc/, /en/bpm/, /en/network/) mit reziprokem hreflang & mehrsprachiger sitemap.xml, Vitest- & Playwright-Checks. | Entscheidung zu /en/-Routing & Seitenumfang (geklärt) | Umgesetzt ✓ (PR #5 auf main) |
| Phase 2: Daten-Übersetzung (optional) | Hash-gecachte EN-Übersetzung von beschreibung & highlight für WSDC-, Pro- und EU-Events im Sync-Pipeline-Schritt \+ englische Event-Detailseiten (/en/events/\<slug\>/). | Umami-Auswertung nach Phase 1 \+ Übersetzungs-Provider | Umgesetzt ✓ (D1 event\_translations, Backfill offen) |

Durch diese Aufteilung bleibt das Risiko minimal: Phase 1 greift weder in das Google Sheet noch in die laufenden Automations ein und lässt sich in einem klar abgegrenzten Feature-Branch sauber testen.

## 6\. Offene Fragen für die nächste Entscheidung

**Hinweis:** Die folgenden Punkte sollten vor dem Start der Implementierung kurz geklärt werden, damit URL-Struktur und Umfang von Beginn an stabil bleiben.

1. Routing-Entscheidung (geklärt & umgesetzt): Direkt mit echten /en/-Pfaden (inkl. reziprokem hreflang, EN-SEO-Snapshots & mehrsprachiger sitemap.xml) gestartet.  
2. URL-Slugs unter /en/ (geklärt & umgesetzt): Lokalisierte englische Slugs verwenden (/en/planner/, /en/map/, /en/calendar/, /en/network/; neutral bleiben /en/, /en/events/, /en/wsdc/, /en/bpm/). Deutsche Pfade bleiben 100 % unverändert. Begründung (SEO): Direkter Ranking-Effekt gering, aber spürbar bessere SERP-CTR & Vertrauen beim Teilen; technisch nur eine kleine Route-Mapping-Tabelle in src/lib/i18n.ts nötig, da hreflang bidirektional unabhängig von identischen Slugs funktioniert.  
3. Umgang mit deutschen Event-Beschreibungen in Phase 1 (geklärt & umgesetzt): In der EN-Ansicht wird die deutsche Beschreibung mit dezentem Hinweis („Description currently in German“, data-german-desc-hint="true") angezeigt.  
4. Spracherkennung beim Erstbesuch (geklärt & umgesetzt): Strikt neutral über die aufgerufene URL (/en/ \-\> EN, sonst DE; kein automatischer Browser-Redirect, manueller Wechsel jederzeit über #lang-switcher mit Query-/Hash-Erhalt).\\nDomain-Strategie (geklärt): www\.wcs-hannover.de bleibt Hauptdomain; wcs-hannover.dance / wcshannover.dance bleiben optional als Cloudflare-301-Aliase (kein Hauptdomain-Wechsel, solange keine neutrale EU-Domain gewünscht ist).

*WCS Hannover & Region · wcs-hannover.de · Design Doc Mehrsprachigkeit (DE/EN) · Stand: 19.12.2026*

7\. Entscheidung 19.12.2026: Phase 2 nach Cloudflare-D1-Umstellung (Option A)

Mit der vollständigen Umstellung auf Cloudflare D1 als Single Source of Truth (Google Sheet nur noch Read-Only-Spiegel) wurde Option A verbindlich umgesetzt:  
• D1-Schema: Neue Tabelle event\_translations (db/migrations/001\_event\_translations.sql) mit den Feldern beschreibung, highlight, mitgliedschaft, preis, source\_hash (SHA-256), is\_manual (schützt manuelle Admin-Edits vor Batch-Überschreibungen), provider und updated\_at. Die events-Tabelle und der Google-Sheet-Spiegel (A–AH) bleiben unverändert.  
• Batch-Pipeline: scripts/translate-d1.mjs (Gemini Flash, Batch-Modus, SHA-256-Delta-Check, \--dry-run / \--only-priority / \--limit) läuft im 4h-Sync (.github/workflows/sync-events.yml) direkt vor scripts/export-d1.mjs (nur aktiv, wenn GEMINI\_API\_KEY als Secret gesetzt ist).  
• Frontend-Auslieferung: scripts/export-d1.mjs exportiert EN-Übersetzungen nach public/data/translations-en.json. Deutsche Seiten laden die Datei nicht; EN-Seiten (sugarpush.dance & wcs-hannover.de/en/) wenden die Übersetzungen automatisch an und blenden den Hinweis "Description currently in German" aus, sobald eine EN-Beschreibung vorliegt.  
• Admin-UI (/admin/): DE/EN-Tabs im Event-Editor für Preis, Beschreibung, Highlight und Mitgliedschaft inkl. "Automatisch übersetzen"-Knopf (POST /api/admin/translate erkennt automatisch, welche Sprache/Felder fehlen: DE→EN oder EN→DE) und direktem Speichern nach D1 (GET/PUT/DELETE /api/admin/translations).  
• Offener nächster Schritt (Backfill): Einmalig db/migrations/001\_event\_translations.sql gegen die Live-D1-Datenbank ausführen und anschließend node scripts/translate-d1.mjs \--batch-size 10 für alle aktiven Events starten.  

## 8\. Offene Überlegung 26.12.2026: Event-Titel in der EN-Version

**Frage:** In der englischen Ansicht bleiben Event-Titel (`titel`) aktuell in der Originalsprache, weil `event_translations` (`db/migrations/001_event_translations.sql`, `scripts/translate-d1.mjs`) bewusst nur `beschreibung`, `highlight`, `mitgliedschaft` und `preis` übersetzt. Sollten Event-Titel künftig ebenfalls übersetzt werden?

**Einschätzung / Tendenz: Originaltitel beibehalten.**
* Event-Titel sind in aller Regel **Eigennamen bzw. Marken** — eine Übersetzung würde die Events verfremden und den Wiedererkennungswert für Veranstalter:innen und Tänzer:innen (Flyer, Social Media, Ticket-Shops, Kalender-Abos, Suche) senken.
* Für die Orientierung auf Englisch reichen im Normalfall die bereits übersetzten Felder (`beschreibung`, `highlight`) sowie lokalisierte Kategorien/Badges.
* **Eventuelle spätere Option (nur bei echtem Bedarf):** Statt `titel` zu übersetzen, könnte ausschließlich bei rein beschreibenden Titeln ohne Markencharakter (z. B. generische Übungsabende/Kurse) ein optionaler, dezenter EN-Untertitel ergänzt werden.

Vermerkt auch im Backlog (`docs/backlog.md` → *Content & Datenqualität*).

---

## 9\. Diskussion 26.12.2026: Lokale Zielsprachen in Europa (z. B. Polen) – UI vs. Event-Inhalte

**Ausgangsfrage (Rolf):** Wenn `sugarpush.dance` in Ländern wie Polen als lokaler Radar (Kurse & lokale Socials) genutzt werden soll, sollten Nutzer:innen vor Ort sich möglichst zu Hause fühlen – also die Oberfläche und vor allem die lokalen Kurs-/Event-Beschreibungen idealerweise in der Landessprache sehen, ohne dass wir **global alles in alle EU-Sprachen** übersetzen (und insbesondere ohne Deutsch für polnische Kurse pflegen zu müssen).

### Einordnung: Orthogonales Thema
Diese Fragestellung betrifft nicht nur die EU-Kursausweitung ([`docs/kurs-ausweitung-eu.md`](./kurs-ausweitung-eu.md)), sondern ebenso lokale europäische Socials. Sie wird deshalb **primär hier in `docs/mehrsprachigkeit.md`** geführt (mit Querverweis).

### Empfohlenes Architektur-Prinzip: „Hub-and-Spoke“ (Native-First + EN als Brückensprache)

Statt einer teuren $N \times N$-Übersetzungsmatrix trennen wir **drei Schichten**:

1. **Schicht 1 – Strukturdaten & UI-Chrome (einmalig, sehr günstig):**
   * Dank der strukturierten Kursfelder (`db/migrations/027_course_fields.sql`: `course_weekday`, `course_level`, `course_format`, `course_entry`, `course_partner`) werden Kerninfos **nicht** als Freitext, sondern als einmalig übersetzte Enum-Labels gerendert.
   * Ein neues UI-Sprachpaket (`pl`, `fr`, `sv`, …) umfasst nur ca. **300–500 statische UI-Keys** – einmal pflegen, kaum laufende Kosten.
2. **Schicht 2 – Quellsprache pro lokalem Event (`source_lang`) statt „alles auf Deutsch“:**
   * Heute schreiben unsere Prompts auch polnische/französische Events zuerst auf **Deutsch** in `events.beschreibung` und übersetzen sie danach auf Englisch.
   * **Besserer Zielzustand für lokale Kurse & lokale Socials:**
     * `events.beschreibung` liegt künftig in der **Originalsprache** (markiert über eine optionale Spalte **`source_lang`**, z. B. `de`, `pl`, `fr`, `sv`, `nl`, `en`).
     * **Keine** Pflicht-Übersetzung ins Deutsche für ausländische Lokalevents (DE bleibt für DACH-Angebote sowie weiterhin auf Wunsch für WSDC/Pro).
     * **Englisch (`en`) ist die einzige globale Brückensprache** in `event_translations` (`pl → en`, `fr → en`, `de → en`, …).
   * **Einfache, ehrliche Anzeige-Kaskade im Client:**
     1. Vorhandene Übersetzung in der gewählten UI-Sprache (`translations[uiLang]`)
     2. Sonst, falls `uiLang === source_lang`: Originaltext (`events.beschreibung`)
     3. Sonst Brückensprache **EN** (`translations['en']`) mit dezentem Sprach-Badge (`EN`)
     4. Sonst Originaltext mit dezentem Sprach-Badge (z. B. `PL`).
   * *Ergebnis am Beispiel Polen:* Ein:e polnische:r Tänzer:in sieht **polnisches UI + polnische Kursbeschreibungen (authentisch im Original)** sowie englische Texte für internationale WSDC-Festivals – **mit nur 1 Übersetzungsschritt (`→ en`) pro Kurs!**
3. **Schicht 3 – UI-Umschalter & Routing (Cloudflare-Pages-Limit schonen):**
   * Ab 3+ Sprachen ersetzt ein kompaktes **Globe-Dropdown** (`🌐 EN ▾`) den binären DE/EN-Schalter.
   * **Stufe A (leichtgewichtig, 0 extra HTML-Dateien):** Weitere UI-Sprachen zunächst **rein clientseitig** (`?lang=pl` / `localStorage`) auf `sugarpush.dance` schalten – belastet das 20.000-Dateien-Limit auf Cloudflare Pages **gar nicht**.
   * **Stufe B (später, datenbasiert):** Echte SEO-Subpfade (z. B. `/pl/`) erst für Länder einführen, die nachweislich relevanten Traffic haben.

### Konkretisierung `source_lang` vs. Pilot-Sprache (26.12.2026)
* **`source_lang` vorbereiten (eigenständiger, kleiner Schritt):**
  * Optionale Spalte `events.source_lang` (`TEXT NOT NULL DEFAULT ''`, ISO-Code wie `de`, `en`, `pl`, `fr`, `sv`, …).
  * **Bestand:** Bestehende Beschreibungen sind heute praktisch vollständig auf Deutsch verfasst → beim Backfill ehrlich mit `source_lang = 'de'` belegen (**kein** Umschreiben bestehender Texte).
  * **Nutzen sofort:** `scripts/translate-d1.mjs` und die künftige Anzeige-Kaskade kennen die echte Originalsprache jedes Eintrags; neue Kurse/Socials können bei Bedarf jederzeit in der Landessprache (`pl`, `fr`, …) eingetragen werden.
* **Was „Pilot-Sprache“ bedeutet (erst beim echten Ausbau eines Landes):**
  * *Nicht* den Bestand rückwirkend umschreiben, sondern für **ein konkretes Testland** (z. B. Polen `pl` oder Frankreich `fr`): (1) clientseitiges UI-Sprachpaket (~300–500 Strings + Enum-Labels, 0 neue HTML-Dateien) ergänzen, (2) **neue** lokale Kurse/Socials dort direkt mit `source_lang = 'pl'` anlegen + `→ en` übersetzen lassen und (3) Nutzung/Feedback abwarten, bevor weitere Sprachen folgen.

### Offene Punkte
* [x] `events.source_lang` umgesetzt (`db/migrations/029_event_source_lang.sql`, Backfill `'de'` für Bestand, Export/Typen/`d1Mirror.ts`/`d1Admin.ts`, 26.12.2026).
* [ ] `scripts/translate-d1.mjs` & Client-Anzeige-Kaskade auf `source_lang` umstellen, sobald die erste nicht-deutsche Quellsprache produktiv befüllt wird.
* [ ] Pilot-Sprache nach DE/EN auswählen, sobald der erste nicht-deutschsprachige Kurs-/Social-Cluster nativ gestartet wird (z. B. `pl` oder `fr`).

### Pragmatische Vereinfachung (26.12.2026)
* **Kein rückwirkendes Umschreiben des Bestands:** Bestehende EU-Events (z. B. Frankreich, Polen) bleiben bewusst auf **DE + EN** (`source_lang = 'de'`). Originalseiten sind weiterhin direkt verlinkt.
* **Thema vorerst geparkt (komplexitätsarm):** Alle Grundlagen (`027_course_fields.sql`, `courses.json`, `029_event_source_lang.sql`) sind angelegt und verursachen im Alltag keinen Mehraufwand. Eine weitere Sprache (`pl`, `fr`, …) wird erst konkret umgesetzt, sobald gezielt lokale Kurse/Socials in diesem Land gestartet werden oder echte Nachfrage aus der Community kommt.

---

## 10. Diskussion 27.12.2026: Sprachpersistenz, Detailseiten-Umfang & UI-Sprachauswahl

### 10.1 Ist-Stand Sprachpersistenz (`localStorage` vs. URL)
* **Öffentliche Seiten (`sugarpush.dance` & `wcs-hannover.de`):** Die Sprache hängt strikt deterministisch an der URL (`getLocaleFromPath` in `src/lib/i18n.ts`). Es gibt **keinen** `localStorage`-Key für die gewählte Seitensprache und keinen automatischen Browser-Redirect.
  * Gespeichert wird lediglich `wcs-lang-banner-dismissed` (`src/components/LanguageBanner.tsx`), um das einmalige Hinweis-Banner nach Klick/Schließen dauerhaft auszublenden.
  * Grund: **SEO** (Google crawlt echte Sprach-URLs inkl. `hreflang` und `sitemap.xml`), eindeutige **OG-Vorschaubilder** beim Teilen, sauberes **Split-Indexing** und statisches Caching.
* **Admin-UI (`/admin/`):** Nutzt `localStorage` unter `wcs-admin-locale` (`?lang=de|en` → `localStorage` → Browser-Sprache → Brand-Standard), da `/admin/` keine eigenen Sprach-URLs besitzt.

### 10.2 Ist-Stand statische Detailseiten (Richtigstellung)
* Aktuell wird für **jedes** aktive Angebot eine eigene statische Detailseite in **DE und EN** erzeugt (`hasEventDetailPage` in `src/lib/seo.ts` prüft nur auf nicht-leeren `titel`; `vite.config.ts` mischt `events.json` und `courses.json` über `loadMergedEventsFromDisk`).
* Stand `public/data/` am 27.12.2026: **952 aktive Einträge** (→ ca. **1.904 statische HTML-Seiten** für DE + EN):
  * 491 Socials/Partys (ohne WSDC/Pro)
  * 216 Kurse (`courses.json`)
  * 169 WSDC-Festivals
  * 62 Pro-Events (ohne WSDC)
  * 14 Sonstige

### 10.3 Beschränkung künftiger SEO-Detailseiten (Stufe B)
Falls weitere Sprachen nach DE/EN (Stufe A: clientseitige UI-Sprachen, 0 extra HTML-Dateien) irgendwann **echte statische SEO-Detailseiten** erhalten sollen, wird der Bauumfang gezielt begrenzt, um das Cloudflare-Pages-Limit (20.000 Dateien/Deploy) und Build-Zeiten zu schonen:
* **Option „Nur WSDC + Pro“:** ~231 Detailseiten pro zusätzlicher Sprache statt ~952.
* **Option „Lokal-Zuordnung (Land → Sprache)“:** z. B. französische Socials/Kurse zusätzlich unter `/fr/`, polnische unter `/pl/` – nicht jedes lokale Event in alle Sprachen multiplizieren.

### 10.4 Priorisierte nächste UI-Sprachen (`sugarpush.dance`)
* **Französisch (`fr`)** – große WCS-Szene (FR/BE/CH), höhere Nachfrage nach lokalisiertem UI.
* **Spanisch (`es`)** – starke Community in Spanien sowie international (u. a. WSDC-Festivals).
* **Polnisch (`pl`)** – sehr aktive, stark wachsende europäische WCS-Community.
* Nachgelagert optional: Italienisch (`it`), Portugiesisch (`pt`); NL/SV wegen sehr hoher Englisch-Akzeptanz niedrigere Priorität.

### 10.5 Sprachumschalter: Brand-Trennung
* **`wcs-hannover.de`:** Behält dauerhaft den kompakten binären **DE | EN**-Umschalter (lokaler Fokus, nur 2 Sprachen nötig).
* **`sugarpush.dance`:** Bei Erweiterung um FR/ES/PL (3+ Sprachen) Wechsel auf ein kompaktes **Globe-Dropdown** (`🌐 EN ▾` bzw. aktuelle Sprache als Kürzel) im Header; mobil eine ausklappbare Liste/Chip-Reihe.
  * **DE & EN** bleiben echte `<a href="..." hreflang="de|en">`-Links (volle Crawlability & SEO).
  * **Weitere UI-Sprachen (Stufe A)** schalten zunächst clientseitig um (z. B. `?lang=fr|es|pl` + `localStorage`-Persistenz für `sugarpush.dance`, inkl. Lazy-Loading des jeweiligen UI-Wörterbuchs per dynamic `import()`, damit das Hauptbundle schlank bleibt).

### 10.6 Entscheidung / Timing
* **Empfehlung (27.12.2026):** Weitere UI-Sprachen (`fr`, `es`, `pl`) noch **nicht** auf Vorrat live schalten, sondern erst bei konkretem Bedarf (z. B. gezielter Kurs-/Community-Rollout oder sichtbarer Traffic in den Stats), da jedes neue UI-Sprachpaket ab sofort bei allen neuen UI-Strings mitgepflegt werden muss (Wartungslast / I18n-Testabdeckung) und der Bestand an Event-Texten ohnehin noch auf DE/EN liegt.

---

## 11. Länder-Rollout-Plan (`sugarpush.dance`): FR → PL → ES (27.12.2026)

**Ziel:** Gezieltes Wachstum über große europäische WCS-Hotspots mit starker Reisebewegung & Mundpropaganda – **außerhalb** von DACH, Benelux und englischsprachigen Ländern.

### 11.1 Datenbasis (`public/data/events.json`, Stand 27.12.2026)
* **#1 Frankreich (`FR`):** **75 aktive Einträge** (12 WSDC, 6 Pro, 57 Socials) – größter WCS-Hotspot Kontinentaleuropas außerhalb DACH/Benelux; hoher Sprach-Hebel (inkl. BE-Wallonie & Romandie).
* **#2 Polen (`PL`):** **22 aktive Einträge** (4 WSDC, 1 Pro, 17 Socials) – extrem aktive, stark wachsende und reisefreudige Community (direkte Nachbarschaft zu DE/CZ/AT/HU); stärkerer Sprach-Effekt als Skandinavien (`SE`: 40, `NO`: 22, dort hohe Englisch-Akzeptanz).
* **#3 Spanien (`ES`):** **16 aktive Einträge** (2 WSDC, 1 Pro, 13 Socials) – als späterer dritter Schritt interessant, insbesondere bei globalerer WSDC-Ausrichtung (inkl. Lateinamerika).

### 11.2 Gezielte SEO-Seiten unter `/fr/` und `/pl/` (statt Vollmultiplikation)
Wenn `sugarpush.dance/fr/` (bzw. später `/pl/`) als echte SEO-Präsenz live geht, **muss nicht jedes der ~952 Events in jede Sprache generiert werden**. Durch eine selektive Generierung bleibt das Build-/Cloudflare-Pages-Limit (20.000 Dateien) extrem entspannt:

| Seitentyp unter `/fr/` (Beispiel Frankreich) | Anzahl ca. | Begründung |
| :--- | ---: | :--- |
| **Kern-Seiten** (`/fr/`, `/fr/planner/`, `/fr/events/`, `/fr/calendar/`, `/fr/map/`, `/fr/wsdc/`, `/fr/pros/`, `/fr/bpm/`, `/fr/world-map/`) | ~10–15 | Vollständige französische Einstiegs- & Tool-Seiten für Suche und Teilen |
| **WSDC + Pro (Europa/Global)** | ~231 | Interessant für reisende französische Tänzer:innen |
| **Lokale FR-Socials & FR-Kurse** (`source_lang = 'fr'`) | ~60–100+ | Echtes lokales Ranking & authentische Originaltexte |
| **Gesamt pro Rollout-Sprache** | **~300–350 HTML-Dateien** | Statt ~952+ bei Vollmultiplikation; bleibt inkl. OG-Images locker im Free Tier |

### 11.3 `hreflang`-Regeln (strikt pro Event)
* `hreflang` muss **reziprok** (gegenseitig) sein: Jede `/fr/...`-Seite verweist auf die exakt gleichen tatsächlich existierenden Sprachversionen (`en`, `de`, `fr`, `x-default` → `en`).
* **Nicht existierende Sprachversionen dürfen nie im `hreflang` stehen** (z. B. ein Hannover-Social hat nur `de` & `en`, aber **kein** `fr` – also steht `fr` dort nicht im `<head>`).
* Die bestehende Split-Indexing-Grenze bleibt unverändert: `wcs-hannover.de` hält die kanonische Hoheit für regionale Events ≤ 175 km; `sugarpush.dance` verantwortet `/fr/` & `/pl/` inklusive Sitemap.
* **OG-Images:** Neue teilbare Seiten (z. B. `/fr/`-Kernseiten) erhalten beim Rollout eigene `1200×630`-OG-Bilder (`npm run og:all`).

### 11.4 Phasenplan & Release-Ziel **`v5.0.0`** (vor SEO-Wiedervorlage 15.01.2027)
> **Release-Meilenstein (`v5.0.0`):** Die gesamte Initiative – beginnend mit dem Aufräumen des Split-Indexing (**Stufe 0**) bis zum Live-Rollout in weitere Länder mit hoher Hebelwirkung (**Frankreich `fr`** inkl. Romandie/Wallonie und **Polen `pl`**) – wird als **Version 5 (`v5.0.0`)** gebündelt (Ausgangsbasis: `v4.2.0`).

0. **Stufe 0 – Split-Indexing-Cleanup & DE-Altlasten entfernen** (PR #19, siehe 11.6)
1. **Phase A – Frankreich (`fr`) & Architektur-Grundlagen**
   * Globales Sprach-Dropdown (`🌐 EN ▾`) auf `sugarpush.dance` einführen (`wcs-hannover.de` bleibt beim binären DE/EN-Schalter).
   * UI-Sprachpaket `fr` + Enum-Labels (Lazy-Load) sowie verallgemeinerte Übersetzungs-Exports (`translations-<lang>.json`) aufbauen.
   * Echte SEO-Kernseiten unter `/fr/` + Detailseiten für **WSDC/Pro weltweit + FR-Socials/-Kurse** (`source_lang = 'fr'`, inkl. BE-Wallonie & Romandie) + reziprokes `hreflang` & `sitemap.xml`.
2. **Phase B – Polen (`pl`) nach demselben Muster**
   * UI-Sprachpaket `pl` + Enum-Labels ergänzen.
   * SEO-Kernseiten unter `/pl/` + Detailseiten für **WSDC/Pro weltweit + PL-Socials/-Kurse** (`source_lang = 'pl'`) + reziprokes `hreflang` & `sitemap.xml`.
3. **Phase C – Roadmap `v5.1.0`: Spanisch (`es`)**
   * Vorgemerkt als **Version 5.1 (`v5.1.0`)**: nach der SEO-Wiedervorlage am **15.01.2027** und Live-Erfahrungen aus `fr` & `pl` umsetzen (WSDC/Pro weltweit + spanischsprachige Events mit `source_lang = 'es'`, ggf. inkl. Lateinamerika).

### 11.5 Verbindliche Leitlinie „Global × Alle Sprachen, Lokal × 2“ (27.12.2026)
* **Globale Events (`WSDC` + `Pro`):** Werden perspektivisch in **allen** aktiven `sugarpush.dance`-Sprachen (`EN`, `DE`, `FR`, `PL`, …) übersetzt und statisch erzeugt.
* **Lokale Events (`Socials` & `Kurse`):** Werden für **neue** Einträge nur noch in **Englisch (`EN`, Brückensprache) + ihrer eigenen Landessprache (`source_lang`)** angelegt – **keine** Pflicht-Übersetzung ausländischer Socials/Kurse ins Deutsche oder andere Drittsprachen (z. B. FR-Social → `FR + EN`, PL-Social → `PL + EN`, DACH-Social → `DE + EN`).
  * *Effekt:* Lineares statt quadratisches Wachstum (immer nur 2 Detailseiten pro lokalem Event), dauerhaft sicher im Cloudflare-Pages-Free-Tier (20.000 Dateien).
  * *Kein Konflikt mit `wcs-hannover.de`:* Dort stehen ohnehin nur regionale Events (≤ 175 km, DE/EN) sowie DACH-WSDC-Festivals (globale Schicht, DE/EN).
* **Altbestand bleibt unangetastet:** Bereits existierende, ggf. indexierte `/de/events/...`-Seiten ausländischer Socials werden nur nach GSC-Abgleich sauber bereinigt (siehe 11.6). Die neue Regel greift sauber für künftige Einträge.
* **Ehrliche Anzeige auf `/de/`, `/fr/`, `/pl/`:** Verlinkungen auf Events ohne eigene Zielsprachseite führen direkt auf die vorhandene Sprachversion (i. d. R. `EN`) mit dezentem Sprach-Badge.

### 11.6 Stufe 0 umgesetzt (Branch `fix/split-indexing-non-dach-cleanup`, 27.12.2026)
* **GSC-Abgleich gegen 269 ausländische Non-WSDC/Non-Pro-Socials:**
  * `sugarpush.dance` (`/de/events/...`): **2 URLs** mit je 1 Imp., **0 Klicks** (`HU`, `GB`).
  * `wcs-hannover.de` (`/events/...` & `/en/events/...`): **12 URLs** (7 DE, 5 EN) mit insg. 15 Imp., **0 Klicks**.
* **Code-Fix (`src/lib/seo.ts`, `vite.config.ts`, `src/lib/eventPageTemplate.ts`):**
  * Neue Helfer `isNonDachLocalSocial()` und `getEventGeneratedLocales()`.
  * `wcs-hannover.de`: Ausländische Non-WSDC/Non-Pro-Socials werden weder statisch gebaut noch in der Sitemap indexiert (Split-Indexing-Bug in `isIndexableEventPage` behoben).
  * `sugarpush.dance`: Ausländische Non-WSDC/Non-Pro-Socials werden vorerst nur noch in `EN` gebaut (ohne `/de/events/<slug>/` und ohne totes `hreflang="de"`).
* **301-Redirects für die 14 GSC-URLs mit ≥ 1 Impression:**
  * `public/brands/sugarpush/_redirects` (2 Regeln → `/events/<slug>/`).
  * `public/brands/hannover/_redirects` (12 Regeln → `https://sugarpush.dance/events/<slug>/`).
* **Gemergt auf `main`:** PR #19 (`ed7721e`) + Fallback-Fix PR #20 (`822ba94`) + Landingpage-JSON-LD (`fc06a54`).

### 11.7 PR 1 umgesetzt: FR/PL-Übersetzungs-Pipeline & D1-Migration 030 (27.12.2026)
* **D1-Migration `db/migrations/030_event_translations_multilang.sql` (+ `db/schema.sql`):** Erweitert `event_translations.lang` von `CHECK (lang IN ('en'))` auf `CHECK (lang IN ('en', 'de', 'fr', 'pl'))` ohne Datenverlust.
* **Neues Modul `src/lib/localeScope.ts` (+ Unit-Tests):** Deterministische Städtelisten für Romandie (`CH`) und Wallonie/Brüssel (`BE`) sowie `shouldTranslateEventToTargetLang()` nach der Leitlinie *„Global × Alle Sprachen, Lokal × 2“*.
* **`src/lib/translations.ts`:** Erweitert Typen (`TranslationLang`), Prompt-Builder (`TRANSLATION_LANG_LABELS`) und Map-basierte Lazy-Loader für `en`, `fr` und `pl` (0 Requests auf DE-Seiten).
* **`scripts/translate-d1.mjs`:** Neues `--lang=en|fr|pl`-Flag, nutzt `shouldTranslateEventToTargetLang()`, respektiert `source_lang` und gruppiert Gemini-Batches nach Quellsprache.
* **`scripts/export-d1.mjs`:** Exportiert `translations-<lang>.json` und `courses-translations-<lang>.json` für `en`, `fr` und `pl` (legt `fr`/`pl` erst bei vorhandenen Einträgen an).
* **Dry-Run-Ergebnisse (`public/data/events.json`, 737 Events):**
  * **`FR`:** **304** Events im Scope (169 WSDC + 63 Pro + 57 FR-Socials + 15 Romandie/Wallonie/Brüssel-Socials; 433 übersprungen).
  * **`PL`:** **249** Events im Scope (169 WSDC + 63 Pro + 17 PL-Socials; 488 übersprungen).

### 11.8 PR 2a umgesetzt: FR/PL-UI-Grundgerüst, Globe-Dropdown & Prompt-Anpassungen (27.12.2026)
* **UI-Wörterbücher & Typen (`src/lib/i18n.fr.ts`, `src/lib/i18n.pl.ts`, `src/lib/i18n.ts`):**
  * `PublicLocale = 'de' | 'en' | 'fr' | 'pl'` (bestehendes `Locale = 'de' | 'en'` bleibt für Hannover/Admin/Mails 100 % stabil).
  * `PUBLIC_LOCALE_META`, `getAvailablePublicLocales()`, `SUGARPUSH_MULTILANG_ROUTE_SLUGS` (lokalisierte FR/PL-Slugs) und `tPublic()` (Fallback auf `EN_DICT`).
* **Sprachumschalter (`src/components/Header.tsx`):**
  * `wcs-hannover.de` & Admin-UI: unveränderter binärer **`DE | EN`**-Schalter.
  * `sugarpush.dance`: neues **Globe-Dropdown** (`🌐 EN ▾` mit Inline-SVG, Escape/Outside-Click) für `EN`, `DE`, `FR (Bientôt)` und `PL (Wkrótce)` sowie kompakte Vorschau-Chips im Mobil-Menü (keine 404-Links vor dem SSG-Rollout).
* **Automations-Prompts aktualisiert (`prompts/`):**
  * `sheet_rules.md`: Leitlinie *„Global × Alle Sprachen, Lokal × 2“* + `source_lang`-Zuordnung ergänzt.
  * `update_socials_eu_west_fr_be.txt`, `update_socials_at_ch.txt`, `update_socials_eu_ost.txt`: neue FR-/Romandie-/Wallonie-Socials nativ mit `source_lang = 'fr'`, neue PL-Socials nativ mit `source_lang = 'pl'` (ohne DE-Übersetzungspflicht).

### 11.9 PR 2b umgesetzt: Statische `/fr/`- & `/pl/`-Seiten, OG-Images & reziprokes `hreflang` (27.12.2026)
* **`src/lib/multilangPages.ts`** (+ Unit-Tests `multilangPages.test.ts`): Erzeugt je 9 lokalisierte Kernseiten (`/fr/`, `/fr/planificateur/`, `/fr/evenements/`, `/fr/calendrier/`, `/fr/carte/`, `/fr/wsdc/`, `/fr/carte-du-monde/`, `/fr/pros/`, `/fr/bpm/` sowie `/pl/`, `/pl/planer/`, `/pl/wydarzenia/`, `/pl/kalendarz/`, `/pl/mapa/`, `/pl/wsdc/`, `/pl/mapa-swiata/`, `/pl/pros/`, `/pl/bpm/`) und gescopte Event-Detailseiten (**FR: 304**, **PL: 249**) mit `DanceEvent` / `CollectionPage` JSON-LD und strikt reziprokem `hreflang` (gemeinsames CSS `event-detail.<hash>.css`, 0 extra JS-Bloat).
* **`src/lib/eventPageTemplate.ts` & `vite.config.ts`:** Reziproke `hreflangAlternates` auch auf EN/DE-Seiten auf `sugarpush.dance`; vollständige Aufnahme in `dist-sugarpush/sitemap.xml` (Gesamt-Deploy: **2.983 Dateien**, < 15 % vom 20.000-Limit).
* **`src/lib/i18n.ts` & `src/components/Header.tsx`:** `comingSoon` entfernt → echte `<a href="/fr/" hreflang="fr">` & `<a href="/pl/" hreflang="pl">` Links im Globe-Dropdown und Mobil-Menü.
* **OG-Images (`scripts/generate-sugarpush-og-images.mjs`):** Neue `1200×630`-Vorschaubilder `public/brands/sugarpush/og/fr.png` & `pl.png` generiert.
* **`wcs-hannover.de`:** vollständig unverändert (`DE | EN`).

### 11.10 Nächster Schritt: Kurs-Rollout Polen (`pl`) → Frankreich (`fr`) (festgehalten am 27.12.2026)
* **Reihenfolge:**
  1. **Polen (`PL`):** Alle auffindbaren regulären WCS-Kurse Schritt für Schritt erfassen (`prompts/update_courses_pl.txt`, `source = courses_pl`, Rotation `PL-Mitte-Nord` / `PL-Süd`).
  2. **Frankreich (`FR`, inkl. Romandie & Wallonie/Brüssel):** Danach denselben Kurs-Ausbau analog durchführen (`prompts/update_courses_fr.txt`, `source = courses_fr`, Rotation `FR-Nord-Paris-BE` / `FR-Südost-CH` / `FR-Südwest-Mitte`).
* **Sprachregel (verbindlich):** Neue Kurse in Polen und Frankreich werden **ausschließlich** in **Englisch (`en`) + ihrer Landessprache (`source_lang = 'pl'` bzw. `'fr'`)** gepflegt – **keine** Übersetzung ins Deutsche (`de`).
* **Ergebnis:** Polen und Frankreich sind danach jeweils vollständig mit WSDC, Pro, Socials **und** Kursen auf `sugarpush.dance/pl/` bzw. `/fr/` abgebildet.

### 11.11 Folge-Konzept: Sugar-Push-Hero & sprachabhängiger Startfilter (27.12.2026)
* Da das geerbte Hannover-Highlights-Karussell auf `sugarpush.dance` (`/`, `/fr/`, `/pl/`) vier Brüche erzeugt (u. a. pauschales `WSDC Europe`, `berlin`-Default-Filter in `src/lib/plannerFilter.ts`, versteckte Kurse), liegt ein eigenes Living Design Document mit vier Alternativkonzepten (`A`–`D`), EN/FR/PL-Differenzierung, Vergleichsmatrix und offenen Entscheidungen (`HERO-E1`–`HERO-E6`) unter [`docs/sugarpush-hero-redesign.md`](./sugarpush-hero-redesign.md).
* Interaktive HTML-Mockups zum direkten Vergleichen (EN / FR / PL, Desktop / Mobil 390px, Hell / Dunkel): [`docs/assets/hero-mockups/sugarpush-hero-mockups.html`](./assets/hero-mockups/sugarpush-hero-mockups.html).

### 11.11b Datenbereinigung `source_lang` & DE-EN-Fallback für Non-DACH-Socials (27.12.2026)
* **Live-D1-Bereinigung (`sync_run` `ef4c02a3-aece-42c4-832b-f360419f0dac`):** Alle **269** verbliebenen Non-DACH Non-WSDC/Non-Pro-Events mit `source_lang = 'de'` wurden ohne LLM-Kosten aus den bereits vorhandenen Übersetzungs-JSONs auf ihre Zielsprache umgestellt:
  * **`fr`:** **66** Events (57 `FR` + 9 `BE` Wallonie/Brüssel)
  * **`pl`:** **17** Events (`PL`)
  * **`en`:** **186** Events (übriges Non-DACH: `NL`, `GB`, `SE`, `ES`, `NO`, `FI`, `IT`, `HU`, `LU`, `CZ`, `PT`, `DK`, `SI`, `RO`, `BG`, `EE`, `IS` sowie Flandern)
  * **Ausgenommen:** 22 bereits archivierte Events ohne Eintrag in den öffentlichen Übersetzungs-JSONs.
* **Nachtrag CH Romandie (`sync_run` `f0c263e5-933e-4088-9282-04f62d62fae7`):** Die letzten **6** lokalen Romandie-Socials mit `source_lang = 'de'` wurden ebenfalls auf `fr` umgestellt (aus `translations-fr.json`), damit die gesamte Romandie einheitlich **24/24 `fr`** ist. `CH` behält dabei weiterhin seine `/de/events/<slug>/`-Detailseiten.
* **Symmetrische `translations-de.json`-Pipeline (`de` neben `en`/`fr`/`pl`):**
  * `TRANSLATION_TARGET_LANGS` (`src/lib/translations.ts`), `scripts/export-d1.mjs` (exportiert `translations-de.json` erst bei vorhandenen Einträgen) und `.github/workflows/sync-events.yml` (`translate-d1.mjs --lang de`) unterstützen jetzt auch **`de`** als Zielsprache (aktuell greift `shouldTranslateEventToTargetLang(ev, 'de')` genau für die **24 Romandie-Events** `fr → de`, sowie künftig für englisch-/französischsprachige DACH-/WSDC-/Pro-Einreichungen).
  * `src/lib/d1Client.ts` lädt `translations-de.json` auf DE-Seiten lazy nur dann, wenn mindestens ein DACH-/WSDC-/Pro-Event mit `sourceLang !== 'de'` vorliegt; `vite.config.ts` wendet sie bei Vorhandensein auch im SSG auf DE-Übersichts- und Detailseiten an.
* **Client-Konsistenz (`src/lib/d1Client.ts`):** Sowohl für Events (`applyLocaleTranslations`) als auch für Kurse (`applyCourseLocaleTranslations`) lädt die `de`-Ansicht lazy `translations-de.json` / `courses-translations-de.json` (für non-`de` DACH/WSDC/Pro, aktuell 24 Romandie-Einträge) sowie `translations-en.json` / `courses-translations-en.json` als EN-Fallback für Non-DACH-Socials/-Kurse – konsistent zur englischen Detailseite `/events/<slug>/`. Unit-Tests in `src/lib/d1Client.test.ts`.

### 11.12 FR/PL-Rollout für `About` & `For Organizers` + Audit übriger Seiten (27.12.2026)
* **Neu in FR & PL (11 statt 9 Kernseiten):**
  * `about`: `/fr/a-propos/` & `/pl/o-projekcie/` (`src/pages/AboutPage.tsx`, vollständig lokalisiert über `getCurrentPublicLocale()` / `pickPublic()`).
  * `forOrganizers`: `/fr/pour-les-organisateurs/` & `/pl/dla-organizatorow/` (`src/pages/ForOrganizersPage.tsx` + `src/components/Footer.tsx`; `EmbedBuilder`, `BoardEventCombobox` und `OrganizerSiteMockups` sind seit `8346566` ebenfalls vollständig DE/EN/FR/PL lokalisiert).
* **SEO & Routing:** Slugs in `SUGARPUSH_MULTILANG_ROUTE_SLUGS` (`src/lib/i18n.ts`), Routen in `EXTRA_SEO_CORE_ROUTES` (`src/lib/multilangPages.ts`), reziproke 4-Sprachen-`hreflang`-Tags (`en|de|fr|pl|x-default`) auf allen 8 Dateien via `coreRouteByFile` & `localizedCoreMeta` (`vite.config.ts`), Aufnahme in `dist-sugarpush/sitemap.xml` (Gesamt-Deploy: **3.911 Dateien**).
* **Noch ohne FR/PL-Pendant auf `sugarpush.dance` (Stand 27.12.2026, außerhalb Events & Pros):**
  * `swap-board/` (`/de/swap-board/`)
  * `ticket-swap/` (`/de/ticket-swap/`)
  * `partner-search/` (`/de/partner-search/`)
  * `submit/` (`/de/melden/` + 10 Submit-Modus-Unterseiten DE/EN)
  * *Seit 27.12.2026 umgesetzt (`Global × Alle Sprachen, Lokal × 2`):* Alle **10 WSDC-Länder-Landingpages** in DE/EN/FR/PL (`/fr/wsdc/*`, `/pl/wsdc/*`, `+20` Seiten) sowie die nativen **Stadt-Landingpages** `/pl/events/krakow/`, `/pl/events/gdynia/` & `/fr/events/nantes/` (`+3` Seiten; übrige Städte bleiben DE/EN).
  * Bewusst **nicht** FR/PL: `admin/` (DE/EN, Cloudflare Access), `embed/`, `feeds/` (`.ics`). (`network/` / `veranstalter/` existieren im fertigen `dist-sugarpush/` nicht.)

## 12. Checkliste für weitere Sprachen (z. B. Spanisch `es`) & Framework-Bewertung (27.12.2026)

### 12.1 Einschätzung: Brauchen wir ein neues i18n-Framework?
**Nein** — eine Migration auf `i18next` / `react-i18next` o. Ä. wäre für 1–2 weitere Sprachen (z. B. Spanisch `es`) überdimensioniert. Das eigentliche Gerüst existiert bereits:
1. **`PublicLocale`** (`src/lib/i18n.ts`) + **`pickPublic({ de, en, fr, pl }, publicLocale)`** erzwingen über **TypeScript (`tsc --noEmit`)** automatisch, dass jede neue Sprache überall nachgezogen wird, sobald sie in den Union-Type aufgenommen wird.
2. **Wörterbücher** `src/lib/i18n.<lang>.ts` (`t()` löst im Browser auf `sugarpush.dance` automatisch FR/PL/… auf).
3. **Datums-/Format-Helfer** (`getBcp47Locale`, `getMonthNames`, `getMonthShortNames`, `getWeekdayShortNames`) in `src/lib/i18n.ts`.

**Warum uns bei FR/PL trotzdem so viel durchgerutscht ist:** Nicht wegen eines fehlenden Frameworks, sondern weil ältere Komponenten und Helfer `t()`/`pickPublic()` mit binären **`isDe`- / `isEn`-Checks** und `'de' | 'en'`-Signaturen umgangen haben (`App.tsx`, `filter.ts`, `EmbedBuilder.tsx`, `Board*.tsx`, `WorldMapPage.tsx`, `timeline.ts`, `weekendDigest.ts`). Da diese Hotspots jetzt konvertiert sind, ist **Spanisch (`es`) ein Bruchteil des Aufwands** — die meiste Arbeit übernimmt `tsc --noEmit` automatisch.

### 12.2 Kompakte Checkliste für jede neue Sprache (`<lang>`, z. B. `es`)

1. **TypeScript-Kern & Wörterbuch (triggert den Compiler-Check):**
   * `'<lang>'` in `PublicLocale` (`src/lib/i18n.ts`) ergänzen.
   * `src/lib/i18n.<lang>.ts` anlegen und in `t()`, `getBcp47Locale()`, `getMonthNames()`, `getMonthShortNames()`, `getWeekdayShortNames()` sowie `SUGARPUSH_MULTILANG_ROUTE_SLUGS` einhängen.
   * `tsc --noEmit` ausführen — der Compiler listet danach **sofort alle** `pickPublic(...)`- und `Record<PublicLocale, ...>`-Stellen auf.

2. **Binäre Rest-Fallen per `rg` ausschließen (alles in `src/`, inkl. `App.tsx`!):**
   * `rg -n "\bisDe\b|\bisEn\b|locale === 'de'|locale === 'en'" src/App.tsx src/components/ src/pages/ src/lib/ --glob '!Admin*' --glob '!*.test.*'`
   * Besonders prüfen: `src/lib/filter.ts` (`getCategoryLabel`, `getInklPartyLabel`, `getInklPartyTooltip`), `src/lib/events.ts`, `src/lib/timeline.ts`, `src/lib/weekendDigest.ts`, `src/lib/travel.ts`, `src/lib/publicErrors.ts`.

3. **Wichtigste UI-Bereiche gezielt gegenprüfen (typische Durchrutsch-Stellen):**
   * Startseite (`App.tsx`): Trefferzähler (*`N events found`*), *`Updated:`* + Datums-/Zeitformat, Empty State, Feature-Cards.
   * Karten & Badges: `EventCard.tsx`, `HeroHighlights.tsx`, `YearTimeline.tsx` (Monate & Wochentage), `MonthCalendar.tsx` (Monate, *Fullscreen*, Footer), `EventMap.tsx` (Header/Footer), `WorldMapPage.tsx`.
   * Modale & Dialoge: `SubmitEventModal`, `EditEventPanel`, `ChangeReportPanel`, `FlyerDropzone`, `VerifySubmissionPanel`, `HeroRequestCard`, `WeekendDigestModal`, `CalendarSubscribeModal`, `BoardPostModal`.
   * Sonderseiten: `ForOrganizersPage` (`EmbedBuilder`, `BoardEventCombobox`, `OrganizerSiteMockups`), `AboutPage`, `PlannerPage`, `BoardLandingPage`, `BpmCounter`.

4. **Daten, Übersetzungs-Pipeline & SSG / SEO:**
   * Event- & Pro-Übersetzungen: `db/migrations/`, `scripts/translate-d1.mjs` (Export `translations-<lang>.json`), Pro-Profilseiten-Build.
   * Routing & SSG: `src/lib/multilangPages.ts` (`EXTRA_SEO_CORE_ROUTES`, `formatEventDateDisplay(event, locale)`), `vite.config.ts` (`coreRouteByFile`, `localizedCoreMeta`), `hreflang` (inkl. `x-default`), `sitemap.xml`.
   * Stadt- & WSDC-Länder-Landingpages (`src/lib/landingPages.ts`): `COUNTRY_SLUGS`, `COUNTRY_NAMES_<LANG>`, `getCityLandingLocales()` (native Landessprache) & `getWsdcCountryLandingLocales()` (alle Sprachen auf `sugarpush.dance`).
   * **Brückensprachen-Fallback (keine 404s auf lokalen Events):** Statische Event-Detailseiten (`eventPageTemplate.ts`, `multilangPages.ts`) zeigen im `#lang-switcher` nur tatsächlich erzeugte Sprachvarianten (`onlyAvailableLangs: true`) plus `data-event-langs-note`; `Header.tsx` (`resolvePublicLocaleHref()`) fällt bei fehlender Zielsprache auf `EN` (`/events/<slug>/`) zurück.
   * OG-Images (`npm run og:all`) & Favicon prüfen.
   * Free-Tier-Check: Gesamtdateizahl in `dist-sugarpush/` deutlich unter Cloudflare Pages Limit (20.000 Dateien).

5. **Absicherung (Tests):**
   * `npm test && npm run build && npm run build:sugarpush` (inkl. `isDe?`/`isEn?`-Guardrail in `src/lib/i18n.test.ts` und Fallback-/Notiz-Tests in `src/lib/multilangPages.test.ts`).
   * `npm run check:seo && npm run check:seo:sugarpush`
   * **Playwright-Zero-English-Smoke-Test** (`tests/sugarpush-smoke.spec.ts`: prüft gerenderte `/<lang>/`-Seiten nach Preact-Hydration auf durchgerutschte EN-/DE-Strings, Timeline-Monate, Fullscreen-Stacking, `EmbedBuilder` und verifiziert, dass `#lang-switcher`-Links auf Event-Detailseiten keine 404s liefern).
   * **Sprach-Link-Stabilität:** Aus `/<lang>/` heraus führen Event-, Pro-, Pro-Radar- und BPM-Links stabil wieder in `/<lang>/` (sofern dort vorhanden).
   * Bewusst **nicht** übersetzen: `Built in Hannover` im Footer (Markensignatur), Admin-UI (`DE`/`EN` only).

## 13. Einheitlicher Split-Pill Mittel-Picker & FR/PL-Geolabels (29.12.2026)

* **Problem:** Auf `sugarpush.dance` zeigten `Pro-Events` und `WSDC` zwischen `Region` und `Welt` weiterhin oft `DE` oder `GB` (durch fehlende `defaultFilter`-Weitergabe in `App.tsx`, Berlin-Fallback in `PlannerPage.tsx`, `wsdcScope: 'dach'` in `wsdc-main.tsx` sowie verstecktes `homeCity: 'london'` auf EN Global).
* **Umsetzung (Vorschlag 2, einheitlich für beide Brands):**
  * Neue gemeinsame Komponente [`src/components/AreaScopeSplitPill.tsx`](../src/components/AreaScopeSplitPill.tsx) in `PlannerFilterBar.tsx` mit kanonischen `AreaScopeKey`-Werten (`de`, `dach`, `fr-zone`, `pl-neighbors`, `eu`, `country:<ISO2>`, `continent:<code>`).
  * **DE (`/de/` & `wcs-hannover.de`):** `Aus | (Region) | [DE ▾] | Europa | Welt` (`DACH`, `AT`, `CH` direkt oben im Popover).
  * **FR (`/fr/`):** `Off | (Région) | [FR ▾] | Europe | Monde` (`Zone FR`, `CH`, `BE` direkt oben im Popover).
  * **PL (`/pl/`):** `Wył. | (Region) | [PL ▾] | Europa | Świat` (`PL+`, `DE` direkt oben im Popover).
  * **EN Global (`/`):** `Off | [Area ▾] | World` ohne vorab geratene Stadt; nach Stadtwahl schalten `Region`, Land & Kontinent automatisch frei.
* **i18n & Isolation:** `getContinentLabel()` / `getContinentShortLabel()` (`src/lib/geo.ts`) sowie `getCountryName()` (`src/lib/i18n.ts`) decken jetzt alle vier Sprachen (`de`, `en`, `fr`, `pl`) ab; auf `sugarpush.dance` ist `localStorage` pro Sprache isoliert (`wcs-home-city-v1:<locale>`). `filter.pro.all` / `filter.wsdc.all` lauten jetzt `Welt` / `World` / `Monde` / `Świat`.

## 14. Offener UX-Punkt: Länderkennung bei sprachübergreifenden Events (29.12.2026)

* **Beobachtung:** Wer z. B. auf **Französisch (`/fr/`)** arbeitet und deutsche (oder andere ausländische) Events in der Ansicht hat, sieht aktuell nicht auf den ersten Blick, aus welchem Land das Event stammt.
* **Ursachen im Bestand:** [`src/components/EventCard.tsx`](../src/components/EventCard.tsx) zeigt nur den bereinigten Stadtnamen (`cleanRegionLabel`) ohne Länderkennung; [`src/components/YearTimeline.tsx`](../src/components/YearTimeline.tsx) schaltet `showCountryFlags` derzeit hart über `countryCode !== 'DE'` ein.
* **Weiteres Vorgehen:** Als offenes Item in [`docs/backlog.md`](./backlog.md) aufgenommen; einheitliche Darstellung (`countryCode` / lokalisierter Landesname) über Liste, Timeline, Kalender und Karte für alle 4 Sprachen (`DE / EN / FR / PL`) gemeinsam festlegen.

## 15. Mobiler Sprachumschalter (Globe) im Header auf `sugarpush.dance` (30.12.2026)

* **Umsetzung ([`src/components/Header.tsx`](../src/components/Header.tsx)):** Auf öffentlichen `sugarpush.dance`-Seiten (`useMultilangDropdown`) ist das Globe-Dropdown (`#lang-switcher-trigger`) jetzt auf **allen** Viewports dauerhaft im Header sichtbar (vorher `hidden sm:block`), während der Header-BPM-Button (`#open-bpm-modal-nav`) mobil ausgeblendet wird (`hidden sm:inline-flex`).
* **Erreichbarkeit & Desktop:** Der BPM-Zähler bleibt mobil über das Hamburger-Menü (`#open-bpm-modal-mobile`), die Hero-Utility-Leiste (`#open-bpm-modal-hero`) und den Footer erreichbar. Der doppelte Sprachblock im mobilen Drawer entfällt auf Sugar Push. Auf Desktop (`>= sm`) bleibt die Reihenfolge `[+ Submit event] [BPM] [🌐 EN ▾] [🌙] [☰]` unverändert.
* **Isolation:** `wcs-hannover.de` und das Admin-UI bleiben unverändert.
* **Absicherung:** Neuer Playwright-Test in [`tests/sugarpush-smoke.spec.ts`](../tests/sugarpush-smoke.spec.ts) (`Mobile header shows Globe language switcher instead of BPM counter`).
