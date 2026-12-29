# Actionable Seeding-Maßnahmen (/stats/ → Antigravity)

**Projekt:** WCS Hannover & Region   •   **Status: Umgesetzt (main – Stufe 1 \+ Weekly Top-1 Seeding-Worker aktiv)**   •   **Stand:** 18.12.2026

**Referenzen:** [Live-Dashboard (/stats/)](https://www.wcs-hannover.de/stats/)   •   [GitHub-Repository](https://github.com/donkuleone/wcshannover)   •   [Übersicht aller Automations](https://docs.google.com/document/d/1FjN_uroOomHGrVJso07dJKplogWL6JCSzi2QQPiesWY/edit)

## 1\. Ausgangslage & Zielsetzung

Mit dem internen Datenstatistik-Dashboard (/stats/) und dem wöchentlichen E-Mail-Digest ermittelt die Website aus events.json automatisch europäische Seeding-Kandidaten (Länder mit WSDC-/Pro-Events aber 0 Socials, Länder mit 1–2 Socials sowie europäische Länder mit 0 Events) und liefert zu jedem Land eine datenbasierte Begründung sowie bis zu drei konkrete Maßnahmenoptionen. Die Analyse steht damit jederzeit aktuell bereit — die eigentliche Umsetzung der Maßnahmen erfordert bislang jedoch noch manuelles Abtippen oder Zusammenkopieren von Prompts im Chat.

Dieses Design Doc beschreibt, wie wir die Lücke zwischen Diagnose (/stats/ bzw. Wochen-E-Mail) und Ausführung (Antigravity-Agent, Google Sheet, Cluster-Prompts und Automations) schließen. Ziel ist ein reibungsarmer Workflow, bei dem empfohlene Maßnahmen entweder per 1-Klick-Übergabe, über ultrakurze Maßnahmen-IDs im Projekt-Chat oder optional über einen kontrollierten, wöchentlichen Auto-Seeding-Worker ausgeführt werden können.

## 2\. Ziele & Nicht-Ziele

**Ziel:** Jede vorgeschlagene Maßnahme auf /stats/ und im Klartext-/E-Mail-Report erhält eine stabile, sprechende ID sowie einen fix-und-fertigen Ausführungs-Prompt.

**Ziel:** Reibungsarme Übergabe an Antigravity auf allen Geräten — direkt per Deep-Link (Desktop-App), per 1-Klick-Kopieren (Web/Mobile) oder per kurzer ID-Nennung im bestehenden Projekt-Chat.

**Ziel:** Optionaler, streng begrenzter Auto-Seeding-Modus als geplante Antigravity-Automation mit Cooldown-Schutz (kein Blind-Spamming aller Länder auf einmal).

**Nicht-Ziel:** Unkontrolliertes, vollautomatisches Anlegen neuer wiederkehrender Automations ohne menschliche Freigabe oder KI-Ausführung direkt im statischen Website-Build (GitHub Actions / Cloudflare Pages).

## 3\. Technische Realität: Was geht automatisch – und wo liegen Grenzen?

Die Seite /stats/ und das wöchentliche E-Mail-Skript (scripts/send-weekly-stats-report.mjs) laufen rein deterministisch ohne KI-Agent: Im Browser bzw. in GitHub Actions wird ausschließlich events.json ausgewertet. Dort existiert weder ein Web-Recherche-Agent noch Zugriff auf Antigravity-Automations. Die Ausführung von Seeding-Maßnahmen muss daher immer über einen Antigravity-Agenten (im Chat oder in einer geplanten Cloud-Automation) erfolgen.

**Wichtiger Architektur-Vorteil:** Alle 14 laufenden Antigravity-Automations führen vor jedem Lauf automatisch git pull im Repository aus und lesen anschließend ihre jeweilige Datei unter prompts/update\_\*.txt. Wenn der Agent einen bestehenden Cluster-Prompt schärft und nach main pusht, übernimmt die bestehende Wochen-Automation die Verbesserung ab dem nächsten Lauf automatisch – ohne dass eine neue Automation angelegt werden muss.

Darüber hinaus verfügt der Antigravity-Agent über das Tool create\_trigger / update\_trigger und könnte technisch sogar neue Automations anlegen oder bestehende anpassen. Aus Sicherheits- und Quotengründen sollte das Anlegen neuer Dauer-Automations jedoch grundsätzlich im Dialog mit Freigabe erfolgen, während On-Demand-Seeding und Prompt-Schärfungen problemlos weitgehend automatisiert laufen können.

## 4\. Vergleich der vier Übergabe- & Automatisierungs-Optionen

Die folgende Matrix vergleicht die vier praktischen Wege von der Empfehlung auf /stats/ (oder in der Wochen-Mail) bis zur Ausführung durch Antigravity anhand von Geschwindigkeit, Geräte-Kompatibilität, Projekt-Kontext und Risiko.

| Option | Mechanismus | Kompatibilität | Projekt-Kontext | Bewertung |
| :---- | :---- | :---- | :---- | :---- |
| A. Stabile Maßnahmen-IDs | Kompakte IDs wie AT-SEED, AT-CLUSTER, AT-ORGS. Im Projekt-Chat genügt: „Führe AT-SEED und BE-ORGS aus“. | Web, Mobile, Desktop, E-Mail | Optimal (läuft direkt im WCS-Projekt) | Pflicht-Basis |
| B. 1-Klick „Prompt kopieren“ | Button pro Maßnahme (+ Checkbox-Sammel-Prompt) kopiert fertigen, selbsttragenden Prompt in die Zwischenablage. | Alle Browser (Web & Mobile) | Sehr gut (einfügen im Projekt-Chat) | Sehr sinnvoll |
| C. Antigravity Deep-Link | Offizielles Schema antigravity://open?prompt=\<encoded\> öffnet Desktop-App mit vorausgefülltem Prompt (kein Auto-Send). | Nur Desktop-App (E-Mail-Clients blocken oft) | Eingeschränkt (neuer Chat, Projekt ggf. wählen) | Guter Desktop-Komfort |
| D. Weekly Seeding Worker | Zusätzliche Antigravity-Automation (1×/Woche) wählt automatisch Top-1-Kandidaten aus events.json \+ Cooldown-Log. | Vollautomatisch (Cloud Remote Agent) | Optimal (Repo \+ gsheets \+ Web-Suche) | Stufe 2 (optional) |

Fazit aus dem Vergleich: Kein einzelner Kanal deckt alle Nutzungssituationen allein ab. Der Antigravity Deep-Link (antigravity://open?prompt=...) ist am Desktop extrem bequem, greift aber nicht auf dem Smartphone, nicht in reinen Web-Sessions (antigravity.google.com/remote kennt derzeit keinen dokumentierten ?prompt=-Parameter) und wird in vielen E-Mail-Clients herausgefiltert. Die Kombination aus deterministischen Maßnahmen-IDs (Option A), 1-Klick-Prompt-Kopieren (Option B) und optionalem Desktop-Deep-Link (Option C) liefert sofort 100 % Abdeckung auf jedem Gerät — und legt zugleich das exakte Datenmodell für Option D.

## 5\. Ziel-Architektur: Hybrid-Konzept in zwei Ausbaustufen

### 5.1 Stufe 1 (Sofort umsetzbar): Strukturierte Maßnahmen-Objekte, IDs, Copy & Deep-Link

In src/lib/stats.ts wird SeedingRecommendation.actions von einem reinen string\[\] auf strukturierte SeedingAction-Objekte erweitert. Jede Maßnahme erhält eine deterministische, leicht merk- und tippbare ID nach dem Schema \<LAND\>-\<TYP\>:

* \<CC\>-SEED (z. B. AT-SEED): Einmaliges On-Demand-Seeding für das Land und dessen Städte ohne Socials anhand von prompts/update\_socials\_bundesland.txt und prompts/sheet\_rules.md.  
* \<CC\>-CLUSTER (z. B. AT-CLUSTER): Schärfung des zugehörigen wöchentlichen Cluster-Prompts (z. B. prompts/update\_socials\_at\_ch.txt) um konkrete lokale Communities, Tanzschulen und Gruppen.  
* \<CC\>-ORGS (z. B. AT-ORGS): Systematisches Abklopfen der Veranstalter bereits erfasster WSDC-/Pro-Events im Land auf regelmäßige lokale Socials.  
* \<CC\>-CHECK (z. B. DK-CHECK): Kurz-Check bei Ländern mit 0 Events, ob überhaupt eine aktive WCS-Szene in den Hauptstädten/Hubs existiert (inkl. Erstbefüllung bei Treffern).

Jedes SeedingAction-Objekt trägt vier Felder: id (z. B. AT-SEED), kind ('seed' \| 'cluster' \| 'orgs' \| 'check'), label (der bisherige Klartext für Menschen) und prompt (ein kompakter, selbsttragender Ausführungs-Prompt von ca. 250–450 Zeichen). Da die IDs und Prompts deterministisch aus stats.ts und events.json erzeugt werden, kann der Antigravity-Agent im Projekt-Chat jede genannte ID selbständig auflösen — selbst wenn der Nutzer nur „Setze AT-SEED und BE-ORGS um“ schreibt.

`Beispiel-Prompt für AT-SEED (wird kopiert bzw. per antigravity://open?prompt=... übergeben):`

`[AT-SEED] Führe im Repo donkuleone/wcshannover ein einmaliges On-Demand-Seeding für Österreich (Fokus-Städte: Wien, Graz) durch. Lies prompts/sheet_rules.md und prompts/update_socials_bundesland.txt, recherchiere offene WCS-Socials, trage verifizierte Treffer direkt ins Google Sheet „WCS Region Hannover Events“ (Tab Events) ein und protokolliere den Lauf im SyncLog.`

In der UI auf /stats/ (src/pages/StatsPage.tsx) bleibt das Design bewusst ruhig und der Design-Leitlinie treu (keine verspielten Icons): Neben jeder Maßnahme stehen ein kompaktes Monospace-ID-Badge (z. B. AT-SEED), ein dezenter Button „Prompt kopieren“ und ein optionaler Link „In Antigravity öffnen ↗“ (href="antigravity://open?prompt=..."). Zusätzlich erlaubt eine optionale Mehrfachauswahl (Checkbox pro Maßnahme), mehrere gewählte Maßnahmen als gebündelten Sammel-Prompt oder als reine ID-Liste („AT-SEED, BE-ORGS, DK-CHECK“) mit einem Klick zu kopieren. Im wöchentlichen E-Mail-Report (formatStatsPlainTextReport) erscheinen die IDs direkt vor jeder Empfehlung (z. B. \[AT-SEED\]), sodass man direkt vom Handy aus per Antwort im Chat starten kann.

### 5.2 Stufe 2 (Optional): Kontrollierter „Weekly Seeding Worker“ als Antigravity-Automation

Falls ein Teil der Maßnahmen vollständig ohne manuellen Anstoß abgearbeitet werden soll, lässt sich ergänzend eine dedizierte, streng begrenzte Antigravity-Automation (z. B. jeden Montag um 09:00 Uhr, direkt nach dem 07:00-Uhr-Statistik-Report) einrichten. Um Quotenverbrauch und Endlosschleifen bei Ländern ohne aktive Szene zu verhindern, gelten drei harte Leitplanken:

* Paket-Logik & Budget-Cap: Maximal 1 priorisiertes Land pro Wochenlauf – priorisiert nach (1) WSDC/Pro vorhanden aber 0 Socials, (2) 1–2 Socials, (3) 0 Events. Das gewählte Land wird als Paket abgearbeitet: Bei Prio 1/2 führt der Worker \<CC\>-SEED \+ \<CC\>-ORGS direkt ins Google Sheet aus; bei Prio 3 macht er \<CC\>-CHECK und bei Treffern direkt \<CC\>-SEED. Neue Suchziele für \<CC\>-CLUSTER werden optional als Pull Request vorgeschlagen.  
* Cooldown-Gedächtnis: Eine kleine JSON- oder Markdown-Datei im Repo (z. B. prompts/seeding\_cooldown.json) oder Einträge im SyncLog dokumentieren Datum und Ergebnis pro Maßnahmen-ID (z. B. AT-SEED: 2026-12-21, \+3 Socials oder DK-CHECK: 2026-12-21, keine aktive Szene → 90 Tage Cooldown).  
* Änderungs-Grenze: Neue Events dürfen direkt ins Google Sheet eingetragen werden (analog zu den bestehenden 14 Automations). Änderungen an prompts/update\_socials\_\*.txt landen auf einem Pull Request zur kurzen Sichtung; neue wiederkehrende Automations werden niemals ohne explizite Freigabe angelegt.

## 6\. Konkreter Umsetzungsplan (Stufe 1\)

Stufe 1 ist vollständig abwärtskompatibel, erfordert keine Änderungen am Google-Sheet-Schema und lässt sich in einem einzelnen, fokussierten Feature-Branch umsetzen:

| Arbeitspaket | Betroffene Dateien | Umfang & Abnahme |
| :---- | :---- | :---- |
| 1\. Datenmodell & ID-Generator | src/lib/stats.ts, src/lib/stats.test.ts | SeedingAction-Typ (id, kind, label, prompt), deterministische IDs (\<CC\>-SEED/CLUSTER/ORGS/CHECK), URL-Helper buildAntigravityDeepLink(prompt), Unit-Tests. |
| 2\. Dashboard-UI auf /stats/ | src/pages/StatsPage.tsx | ID-Badges, „Prompt kopieren“-Button, „In Antigravity öffnen ↗“-Link sowie optionale Mehrfachauswahl (Sammel-Prompt / ID-Liste kopieren). |
| 3\. Wochen-E-Mail & Klartext-Report | src/lib/stats.ts, scripts/send-weekly-stats-report.mjs | Maßnahmen-IDs im Klartext-Report (z. B. \[AT-SEED\] …) plus kurzer Kopier-Hinweis für den Projekt-Chat. |
| 4\. Agent-Auflösung & Tests | GEMINI.md, tests/regression.spec.ts | Kurze Konvention in GEMINI.md („Bei Nennung von Seeding-IDs wie AT-SEED direkt via stats.ts auflösen“) \+ Playwright-Regressionstest. |

## 7\. Offene Entscheidungen vor Umsetzung

**Kurze Rücksprache vor Start:** Welche der folgenden Optionen sollen direkt in den ersten Umsetzungsschritt aufgenommen werden?

1. Desktop-Deep-Link: Nutzt du primär die Antigravity Web-App (Browser/Mobile) oder auch die installierte Desktop-App? (Falls Web-first, bleibt „Prompt kopieren“ der Primär-Button und „In Antigravity öffnen ↗“ ein dezenter Sekundär-Link.)  
2. Sammel-Auswahl: Sollen Checkboxen auf /stats/ eingebaut werden, um mehrere Maßnahmen-IDs gleichzeitig anzuhaken und als einen Sammel-Auftrag zu kopieren?  
3. Stufe 2 (Weekly Seeding Worker): Soll nach erfolgreicher Einführung von Stufe 1 auch eine wöchentliche Auto-Seeding-Automation (Top-1-Land/Woche mit Cooldown) eingerichtet werden, oder bevorzugst du die bewusste Steuerung über die IDs?

## 8\. Zweites Sicherungsnetz: Aktualität & Schedule-Check (umgesetzt 29.12.2026)

Im Admin-Tab `/admin/?tab=seeding` ergänzt das Modul `src/lib/countryFreshness.ts` (gespeist aus `CRAWLER_SOURCES` in `src/lib/coverageScope.ts` sowie `lastRunBySource` & `countryActivity` aus `GET /api/admin/analytics`, Migration `032_event_changes_country_index.sql`) die reine Bestands-Sicht um zwei getrennte Signale:

* **Zuletzt geprüft (Crawl-Frische, harte Ampel):** Rot (`overdue`), wenn ein aktiver Job über seinem Soll-Intervall liegt; Bernstein (`seed-only`), wenn das Land bereits auf dem Radar steht, aber noch ohne wiederkehrenden Cron läuft.
* **Letztes Daten-Update (Bewegung im Bestand, weicher Hinweis):** Orange (`stale`), wenn der Job zwar im Takt läuft, aber bei ≥ 3 Events länger als `max(30 T, 2 × effektives Rotations-Intervall)` keine Änderung bzw. Verifizierung stattfand.
* **Schedule-Check & UI:** Das Banner `#stats-freshness-radar` bündelt überfällige/veraltete Länder, einklappbare *Nur Seed*-Länder sowie aktive Quellen mit `≥ 3` Läufen und `≥ 80 %` Leerlauf-Quote (`emptyRate`). Die `AdminCoverageMap` ergänzt die Filter `Kurse`, `Workshops` und `Sonstiges` sowie einen Modus-Toggle `Abdeckung` | `Aktualität` inkl. Tooltip-Zeilen; die Ländertabelle ergänzt Filter *Überfällig / Alt*, die sortierbare Spalte *Aktualität* und die Drilldown-Box *Crawler & Aktualität*.

*WCS Hannover & Region • Internes Design Doc (Actionable Seeding-Workflow)*  
