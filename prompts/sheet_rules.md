# Gemeinsame Sheet- & Qualitätsregeln (WCS Region Hannover Events)

Diese Datei ist die verbindliche **Single Source of Truth** für alle automatisierten Update-Prompts unter `prompts/`. Jeder Lauf liest zuerst diese Regeln und befolgt sie strikt.

## 1. Ziel-Sheet & Schreibregeln (`gsheets`-CLI)
* **Google Sheet:** „WCS Region Hannover Events“ · Spreadsheet-ID: `1o-Ch6CUqoTkhTzzBKp9yQPDUae_hh8_sQsfkmf4Atv0`
* **Tabellenblatt:** `Events`
* **Spaltenumfang:** 18 Basisspalten `A–R` plus `V` (`wiederholung`), `W` (`pro`), `X` (`inkl_party`), `Y` (`parent_id`), `Z` (`mitgliedschaft`) und `AA` (`mitgliedschaft_quelle`).
* **Technische Spalten:** `T`/`U` (`lat`/`lng`) **immer leer lassen** (werden vom Sync-Skript gepflegt). `S` (`land`) optional ISO-2-Code (`DE`, `AT`, `CH`, …) oder leer lassen.
* **Direkt schreiben & Sortier-Schutz:** Alle Änderungen direkt und ohne Rückfrage im Tabellenblatt `Events` durchführen (neue Zeilen in `A–R` sowie ggf. `V–AA` anhängen, bestehende gezielt in `A–R` und `V–AA` aktualisieren). **Niemals** Teilbereiche (z. B. nur `A–R`) umsortieren, da sonst `S–AA` zeilenweise versetzt werden – falls überhaupt sortiert wird, immer alle Spalten `A–AA` gemeinsam bewegen.
* **Ausschlüsse (strikt):** `bailaspot.com` sowie offensichtliche Test-, Entwurfs- oder Staging-URLs (z. B. `/test-`, `/staging`, `/draft`, `/demo`) und rohe PDF-Exporte (`format=pdf`) **vollständig exkludieren** (niemals in `quelle`, `website` oder `anmeldung` verwenden).

## 2. Spaltendefinitionen (`Events`, Spalten A–AA)
* **A (`status`):**
  * `aktiv` für alle online gefundenen und verifizierten Einträge (auch neu verifizierte Einträge aus `prüfen` oder `noinfo`).
  * `noinfo` für bestehende `aktiv`-Einträge ohne auffindbare aktuelle Informationen.
  * **`manuell`-Schutz (KRITISCH):** Bestehende Zeilen mit `status = manuell` sind bewusst händisch gepflegte, auf der Website sichtbare Angebote ohne (bisherige) Online-Quelle – **niemals** auf `noinfo` zurücksetzen, nur weil sie im Web noch nicht beworben werden! Findest du später eine offizielle Online-Quelle für ein `manuell`-Event, ergänze `quelle`/`website` (und stelle es optional auf `aktiv` um).
* **B (`datum`):** `YYYY-MM-DD` (bei wiederkehrenden Kursen mit `wiederholung` in Spalte V als Startdatum nutzbar, sonst bei bereits laufenden Wochenkursen leer lassen).
* **C (`enddatum`):** `YYYY-MM-DD` nur bei mehrtägigen Events (z. B. `2026-06-14`); bei eintägigen Events/Kursen leer lassen. Neue mehrtägige Workshop-Weekends als **einen gemeinsamen Eintrag** mit `datum` + `enddatum` anlegen statt getrennte „Tag 1“/„Tag 2“-Zeilen.
* **D (`uhrzeit`):** Nur Uhrzeit/Rhythmus (z. B. `20:00 – 00:00 Uhr` oder `Dienstags, 19:30 – 21:00 Uhr`); keine doppelten Datumsspannen eintragen.
* **E (`titel`):** Prägnanter, offizieller Veranstaltungs- oder Kursname — **keinen** redundanten Ortszusatz in Klammern anhängen wie `(Hannover)`, `(Garbsen)`, `(Münster)` oder `(Hameln)`, da Stadt/Ort bereits in `G/H/I` stehen; Ortsnamen im Titel nur belassen, wenn sie offizieller Bestandteil des Event-Namens sind (z. B. `Hamburg Christmas Swing`, `Drunken Sailor Hamburg`).
* **F (`kategorie`):** `party`, `kurs`, `workshop`, `festival`, `sonstiges`.
  * `festival` für alle WSDC-Events sowie große mehrtägige regionale/überregionale WCS-Festivals/Weekender.
  * `workshop` u. a. für regionale Workshops und Pro-Events/Intensives mit WSDC-Advanced/All-Star/Champion-Trainer:innen.
* **G (`region`):** Kleinbuchstaben-Slug der Stadt/Region (z. B. `hannover`, `hamburg`, `dresden`).
* **H (`regionLabel`):** Stadt · Entfernung ab Hannover; bei allen Orten außerhalb Hannovers immer mit km-Angabe im Format `Stadt · ~XXX km` (z. B. `Dresden · ~370 km`), da die Website regionale Events (`≤ 175 km`) von überregionalen Pro-Events (`> 175 km`) abgrenzt; außerhalb Deutschlands zusätzlich mit 2-stelligem ISO-Länderkürzel in Klammern (z. B. `Wels (AT) · ~675 km`, `Genf (CH) · ~835 km`, `Paris (FR) · ~775 km`).
* **I (`ort`):** Konkrete Location / Adresse.
* **J (`veranstalter`):** Offizieller Name des Vereins, der Tanzschule oder der Veranstalter:innen.
* **K (`preis`):** Kompakte Preisangabe (sofern belegt).
* **L (`quelle`):** Priorität hat immer die direkte offizielle Event-, Vereins- oder Tanzschul-Webseite des jeweiligen Veranstalters, sofern das Event dort auffindbar ist; bei WSDC-Events bleibt `https://www.worldsdc.com/events/` als Registry-Nachweis. Wird ein regionales Event über einen Dritt-Kalender oder eine fremde Vereinsseite entdeckt, immer zuerst die direkte Veranstalter-/Event-Seite ermitteln und in Spalte L eintragen. Nur falls der Veranstalter keine eigene öffentliche Event-Seite führt, eine seriöse, direkt nachvollziehbare Sekundärquelle (z. B. Eventfrog, Eventbrite, Swing-Kalender, Facebook-Ankündigung) angeben — niemals Test-/Staging-URLs, rohe PDF-Exporte (`format=pdf`) oder fremde Vereinsseiten ohne direkte Sichtbarkeit des Events.
* **M (`beschreibung`):** Siehe Abschnitt 3 (Redaktioneller Mikro-Content).
* **N (`id`):** Eindeutige, stabile Event-ID (bestehende IDs niemals ändern).
* **O (`hinzugefuegt_am`):** `YYYY-MM-DD` (bei neuen Zeilen heutiges Datum).
* **P (`wsdc`):** `ja` ausschließlich für offizielle WSDC-Events aus `https://www.worldsdc.com/events/`, sonst leer.
* **Q (`website`):** Offizielle Event-, Vereins- oder Tanzschul-Webseite des tatsächlichen Veranstalters als `https://`-URL — möglichst für ALLE Events ausfüllen! Ist Spalte L bereits die direkte Veranstalter-/Event-Webseite, übernimm diese auch in Q. Ist L nur ein Portal/Kalender, recherchiere die eigentliche Veranstalter-/Event-Webseite für Q — kopiere aber niemals fremde Vereinsseiten, Test-URLs oder Dritt-Kalender in Q, sondern lass Q im Zweifel leer.
* **R (`anmeldung`):** Direkte, aktuelle Anmelde-/Ticketseite als `https://`-URL (z. B. `danceconvention.net`, `weezevent`, `pretix`, `eventbrite`, Vereins-Kursbuchung) — strikt optional, nur wenn eindeutig aktuell und abweichend von Q; niemals raten, im Zweifel leer lassen. **Fallback für reine Mitglieder-Angebote** (z. B. wöchentliche Vereinskurse oder Practice-Abende ohne eigene Kurs-Anmeldeseite): Setzt die Teilnahme eine Mitgliedschaft voraus und existiert keine separate Kursanmeldung, darf hier die offizielle Mitgliedschafts-, Beitritts-, Aufnahmeantrags- oder Probetrainings-Seite eingetragen werden (z. B. `.../unser-aufnahmeantrag`, `.../mitglied-werden`), sofern eindeutig aktuell und abweichend von Q (Frontend beschriftet den Button automatisch als `Mitgliedschaft ↗` bzw. `Probetraining ↗`).
* **V (`wiederholung`):** Nur bei wiederkehrenden Kursen/Socials (z. B. `Dienstags`, `Montags & Mittwochs`, `Jeden 1. Mittwoch im Monat`), damit der Monatskalender sie ab `datum` bzw. laufend anzeigt; bei einmaligen Events/Festivals immer leer lassen!
* **W (`pro`):** `ja` für alle redaktionell verifizierten Non-WSDC Pro-Events mit Gast-Trainer:innen mindestens in WSDC `Advanced`, `All-Star` oder `Champion` (verifiziert via `https://points.worldsdc.com/` „Find Dancer“ oder eindeutig belegte offizielle Event-/Trainer-Biografien) — sowohl regional (`≤ 175 km`) als auch deutschlandweit (`> 175 km`). **Bei offiziellen WSDC-Events (`wsdc = ja`) Spalte W immer leer lassen!**
* **X (`inkl_party`):** Hybrid-Ansatz für Partys/Socials im Rahmen von Workshops, Pro-Events oder Festivals — bei reinen `party`-Events immer leer lassen!
  * `offen` = nachweislich auch ohne Workshop-Ticket / an der Abendkasse besuchbar → erscheint zusätzlich im Kategorie-Tab `Partys`.
  * `teilnehmer` = Party/Social findet statt, aber nur für Teilnehmende oder Zugang unklar.
  * leer = keine Party belegt.
  * **Strikte Belegpflicht:** Niemals implizite Partys auf Verdacht als `offen` setzen!
* **Y (`parent_id`):** Optionale Verknüpfung einer separaten `party`-Kindzeile auf die `id` (Spalte N) des übergeordneten Workshops/Festivals.
  * **Minimalprinzip & 4 Kriterien für Kindzeilen:** Im Regelfall reicht eine Zeile mit `inkl_party`. Eine separate Kindzeile (`kategorie = party` + `parent_id`) nur anlegen, wenn mindestens eines zutrifft: (1) eigener Termin / eigener Preis / eigener Anmeldelink beim Veranstalter (z. B. Dance Dates Party-Event), (2) einzelner Party-Abend innerhalb eines Mehrtages-Events, (3) abweichende Location, oder (4) eigenständiger Party-Name / bekannte Party-Reihe.
  * **Entweder-Oder-Duplikatregel:** Existiert bereits eine offene Party-Kindzeile mit `parent_id`, das Eltern-Event nicht zusätzlich auf `inkl_party = offen` setzen (leer lassen oder `teilnehmer`), damit im Tab `Partys` keine Doppelanzeige entsteht.
* **Z (`mitgliedschaft`):** Kompakte, verifizierte Rahmenbedingungen für Angebote, die eine Vereins- oder Tanzschul-Mitgliedschaft voraussetzen — z. B. Monatsbeitrag/Abostufen, **Ermäßigungen für Schüler:innen, Studierende & Auszubildende** (sofern in Beitragsordnung/AGB/Website belegt), ggf. Gäste-Einzelpreis/Aufnahmegebühr, Mindestlaufzeit und Kündigungsfrist laut offizieller Website, AGB, Beitragsordnung oder Vereinssatzung. Nur belegbare Fakten eintragen, niemals raten; bei offenen Einmal-Events ohne Mitgliedschaftspflicht immer leer lassen! **Effizienzregel:** Pro Veranstalter nur einmal recherchieren; existiert für denselben Veranstalter bereits ein ausgefüllter Wert in Spalte Z/AA, diesen direkt für weitere Kurse/Termine desselben Veranstalters übernehmen und bestehende Einträge nur bei konkretem Anlass (z. B. neuer Beitragsordnung) erneut prüfen.
* **AA (`mitgliedschaft_quelle`):** Eine oder mehrere per ` | ` getrennte offizielle `https://`-Quellen-URLs für die Angaben in Spalte Z (z. B. Beitragsordnung, Satzung, AGB). Nur eintragen, wenn Spalte Z gefüllt ist!

## 3. Redaktioneller Mikro-Content (`beschreibung`, Spalte M)
Informativer, gut lesbarer Text auf Deutsch **ohne Markdown und ohne Aufzählungszeichen** — echter Mehrwert gegenüber knappen Veranstalter- oder WSDC-Listen, ohne Datum/Uhrzeit/Adresse/Preis aus `B/C/D/I/K` stumpf zu wiederholen.

* **Lead-First-Aufbau:** Satz 1 (ca. 90–140 Zeichen) fasst Format, Profil und Kern-Info prägnant zusammen (zuerst sichtbar auf Startseite via `line-clamp-2`, in Highlights und SEO-Meta-Description).
* **WSDC-Festivals & große Mehrtages-Festivals/Weekender** *(Richtwert ca. 550–900 Zeichen, bei Bedarf bis ~1.000 Zeichen, 2 kurze Absätze mit einer Leerzeile dazwischen — niemals künstlich strecken!)*:
  * **Absatz 1 – Event-Profil & Highlights (~250–450 Zeichen):** Knackiger Lead-Satz + Historie/Traditionsstatus, Charakter & grobe Größenordnung (familiär-kompakt vs. großes internationales Festival) sowie Szene-Besonderheiten (z. B. langes Social Dancing, starkes internationales Pro-Lineup, besondere Divisions/Themes, guter Tanzboden, entspannter Vibe).
  * **Absatz 2 – Praxis, Venue, Hotels & Reise-Tipps (~250–500 Zeichen):** Bei Event-Hotel („All-in-One-Hotel“) Event-Hotel + ggf. gut gelegene Alternativen nennen. Bei Tanzschule/Venue **keine** Negativ-Floskeln wie „ohne eigenes Eventhotel“, sondern direkt **konkrete, verifizierte Partnerhotels (inkl. Stichwort/Shuttle) oder gut gelegene Hotels in der Nähe** (mit Gehweg/ÖPNV); ergänze Anreise-/Praxisinfos (Flughafen/Bahn/ÖPNV, frühe Buchung bei Warteliste/Hochsaison) sowie ggf. Stadt-/Umgebungs-Flair.
* **Pro-Events & Intensives (`pro = ja`, WSDC Advanced/All-Star/Champion — regional & deutschlandweit)** *(Richtwert ca. 550–900 Zeichen, bei Bedarf bis ~1.000 Zeichen, 2 kurze Absätze mit einer Leerzeile dazwischen — gleiche Datentiefe wie bei WSDC-Events!)*:
  * **Absatz 1 – Workshop-Profil & Trainer-Porträt (~250–450 Zeichen):** Knackiger Lead-Satz + Format & inhaltlicher Fokus (z. B. Themen-Tracks, Level-Ausrichtung, begleitende Social-Partys) sowie **Hintergrundinfos zu den Gast-Trainer:innen** (verifizierte WSDC-Division Advanced, All-Star oder Champion über `https://points.worldsdc.com/`, Herkunft/Rolle in der Szene, Stil/Didaktik, warum sich Teilnahme/Anreise lohnt).
  * **Absatz 2 – Praxis, Venue, Hotels & Anreise-Tipps (~250–500 Zeichen):** Bei Hotel-Venue Event-Hotel + Alternativen; bei Tanzschule/Verein direkt **konkrete, verifizierte Partnerhotels (inkl. Stichwort/Shuttle) oder beliebte, gut gelegene Hotels in der Nähe** (mit Gehweg/ÖPNV — auch bei regionalen Pro-Events für auswärtige Gäste) ohne Negativ-Floskel „ohne eigenes Eventhotel“. Ergänze Anreise-/Praxisinfos (ICE/Bahn, S-/U-Bahn, Parken, ggf. separate Party-Location, Leader/Follower-Balance, Warteliste/Hochsaison) und Stadt-Flair.
* **Regionale Partys, Workshops & laufende Kurse** *(Richtwert ca. 180–350 Zeichen, 1 kompakter Absatz ohne Leerzeilen)*:
  * Format & typischer Ablauf (z. B. Vor-Party-Taster, Musik-/Party-Stil, Einsteigerfreundlichkeit) plus konkrete Besonderheiten vor Ort (Parkettboden, Bar/Atmosphäre, Rolle in der regionalen Szene, Erreichbarkeit/Parken).
* **Stil & strikte Faktentreue:** Sachlich-einladender Community-Ton ohne leere Werbefloskeln („unvergesslich“, „bestes Event Europas“). Ausschließlich verifizierbare Fakten verwenden — **niemals** Teilnehmerzahlen, Gründungsjahre, Hotelnamen, WSDC-Divisionen, Wettbewerbserfolge oder Pro-Namen raten oder erfinden.
* **Bestandsschutz & gezieltes Ergänzen (gegen Text-Drift):** Bereits vollständige, individuelle Beschreibungen (regional `≥ ~140 Zeichen`, WSDC-/Pro-Events bereits in 2-Absatz-Struktur) **niemals** rein stilistisch umformulieren. Änderungen an bestehenden guten Texten sind nur erlaubt, wenn **konkrete neue, belegbare Fakten** hinzukommen (z. B. neu veröffentlichtes Pro-Lineup, bestätigtes Partnerhotel/Venue, geändertes Format oder Party-Zugang) oder ein sachlicher Fehler korrigiert wird — in diesem Fall den bestehenden Text gezielt **ergänzen bzw. aktualisieren**, statt ihn komplett neu zu schreiben, damit bewährte Details und Tonfall stabil bleiben.

## 4. Abschluss jedes Laufs (Sync, SyncLog & Zusammenfassung)
1. **GitHub-Sync:** Bei mindestens einer Änderung im Sheet direkt den Workflow anstoßen:
   `gh workflow run sync-events.yml --repo donkuleone/wcshannover`
2. **SyncLog-Eintrag (Pflicht bei JEDEM Lauf, auch bei 0 Änderungen):** Genau eine Zeile im Tabellenblatt `SyncLog` desselben Sheets über `gsheets mutate batch` (`op: "append"`, `range: "SyncLog!A1"`) in `A–I`:
   * `A` (`zeitpunkt`): Europe/Berlin `YYYY-MM-DD HH:MM`
   * `B` (`quelle`): Kennung des jeweiligen Prompts (siehe Einzel-Prompt)
   * `C` (`status`): `ok` / `keine_aenderungen` / `fehler`
   * `D` (`neu`), `E` (`geaendert`), `F` (`entfernt_archiv`), `G` (`aktiv_gesamt`)
   * `H` (`zusammenfassung`): kompakt inkl. wichtigster Event-Titel
   * `I` (`details_link`): Workflow-Run-URL bzw. `https://github.com/donkuleone/wcshannover/actions`
3. **Ausgabe:** Kompakte Zusammenfassung aller Änderungen am Ende des Laufs (neu, aktualisiert/reaktiviert, bereinigt/angereichert, auf `noinfo` gesetzt, GitHub-Sync & SyncLog-Eintrag).
