# Community Heroes – Wertschätzung für die Menschen hinter der Szene

* **Status:** Vision & Leitplanken festgehalten (20.12.2026) · Umsetzung stufenweise, siehe [Ausbaustufen](#4-ausbaustufen)
* **Geltungsbereich:** `https://www.wcs-hannover.de/` **und** `https://sugarpush.dance/` (beide Brands, DE/EN)
* **Zugehörige Dokumente:** [docs/autoren-admin.md](./autoren-admin.md) (technische Umsetzung der Rolle) · [docs/backlog.md](./backlog.md) · [docs/killer-features.md](./killer-features.md)
* **Hinweis für künftige Arbeit:** Diese Vision ist **Leitgedanke bei allen Features rund um Veranstalter:innen, Freiwillige und Autor:innen** – bei Entscheidungen zu Vertrauen, Admin-Rechten, Badges, Mails oder Statistiken immer mitdenken: *Fühlt sich das für Freiwillige nach Wertschätzung an – oder nach Kontrolle und Mehrarbeit?*

---

## 1. Die Idee (Rolf, 20.12.2026)

> Ohne die vielen Freiwilligen, die unentgeltlich Dinge tun, ist eine Community nichts – gerade in den Anfängen und mit wenig kommerziellen Interessen. Am Ende sind es die einzelnen **Heroes**, die die Community ausmachen.

* **Rollenname: „Community Hero“ / „Community Heroes“, kurz „Hero“** (funktioniert im deutschen und englischen Sprachraum gleichermaßen; Badge-tauglich). Ersetzt den Arbeitstitel „Autoren-Admin“ bzw. die Idee „Event-Admiral“. Intern bleibt der technische Bezeichner `author_admin` (Code, `trusted_senders.level = 'admin'`), die **sichtbare Beschriftung** ist „Community Hero“.
* **Wer ist ein Hero?** Alle, die ihre Freizeit für die Community einsetzen – nicht nur Event-Melder:innen: Community-Events organisieren (jeder Art), **Flyer gestalten**, **mit Veranstalter:innen sprechen/abstimmen**, **Thekendienst/Türdienst**, Auf- und Abbau, DJ-/Musik-Pflege, Neuankömmlinge willkommen heißen.
* **Ziel:** Intrinsische Motivation stärken. Menschen sollen sich **gesehen und wertgeschätzt** fühlen und merken, dass ihr Beitrag Wirkung hat. Die Plattform soll das **auf beiden Brands** sichtbar machen.

## 2. Leitplanken (verbindlich für alle Hero-Features)

1. **Wertschätzung statt Kontrolle:** Hero-Funktionen entlasten Freiwillige (weniger Prüfaufwand, direkt live) und zeigen Dank – sie erzeugen keinen zusätzlichen Pflichtaufwand.
2. **Kein Wettbewerb / kein Zwang:** Keine öffentlichen Ranglisten oder „Punktejagd“, die Druck erzeugen. Stattdessen **Meilensteine, Dankesmomente, Wirkung sichtbar machen**.
3. **Freiwillige Sichtbarkeit (Opt-in):** Öffentlich sichtbar sind Name/Spitzname, Foto o. Ä. **nur mit ausdrücklicher Zustimmung**; Widerruf jederzeit. Datensparsam, kein Tracking-Müll (passt zum Grundprinzip *„100 % kostenlos, werbefrei, datensparsam“*).
4. **Gilt für die ganze Szene, nicht nur Vereine:** Heroes ohne Vereinsmitgliedschaft sind gleichwertig (siehe Geltungsbereich in `docs/autoren-admin.md`).
5. **Echt und persönlich:** Dank in eigenen Worten statt Floskel-Automatismen; wo automatisiert, trotzdem warm und konkret (Zahlen, Namen, Anlässe).
6. **Beide Brands, beide Sprachen:** Texte immer DE **und** EN; Sugar Push nutzt dieselbe Rolle („Community Heroes“ ist international verständlich).

## 3. Ideen für ein wertschätzendes System

| # | Idee | Wirkung / Nutzen | Datenschutz & Aufwand |
| :--- | :--- | :--- | :--- |
| H1 | **Hero-Badge an Events** (`🦸 Von Community Hero gepflegt`, Detailseite + Card hinter „Mehr anzeigen“; Tooltip erklärt: *„Dieses Event wird von einem Community Hero betreut – Änderungen gehen direkt live.“*) | Sichtbarkeit am eigenen Event, Social Proof | Gering; Flag `verified_author`/Badge-Quelle (siehe `autoren-admin.md` Phase 4) |
| H2 | **Heroes-Seite / Wall of Fame** (z. B. Abschnitt in `/netzwerk/` oder `/heroes/`): Name oder Spitzname, Stadt, „Hero seit …“, optional Foto & Zitat, was die Person tut (Events, Flyer, Thekendienst …) | Öffentliche Anerkennung, Stolz, Vorbild | **Opt-in**, Foto in R2, kein Ranking |
| H3 | **„Danke“-Button für Tänzer:innen** auf Events/Heroes-Seite (ohne Login, 1 Klick, Rate-Limit, optional Kurznachricht): Heroes sehen gesammelte Dankesgrüße | Niedrigschwellige Wertschätzung *von* der Community, starke intrinsische Wirkung | Rate-Limit/Missbrauchsschutz; Nachrichten moderiert |
| H4 | **Wirkungs-Feedback** (privat, per Mail/Dashboard): *„Deine 12 Events wurden dieses Jahr x-mal angesehen, y-mal in den Kalender übernommen.“* (Umami-Events, aggregiert, keine Personen) | Zeigt, dass es sich lohnt | Aggregiert & anonym; Umami-Auswertung nötig |
| H5 | **Jahresrückblick „Dein Hero-Jahr“** (Mail/Seite, Spotify-Wrapped-Stil, Dezember): Events, Meilensteine, Dank der Community | Emotionaler Höhepunkt, Anlass zum Teilen | Einmal jährlich, aus vorhandenen Daten |
| H6 | **Meilensteine statt Levels:** erstes Event · 10 Events · 1 Jahr dabei · 1.000 Besucher:innen erreicht – dezente Badges im Profil/Mail | Anerkennung ohne Wettbewerb | Gering |
| H7 | **Hero-Willkommenspaket & Dankesmail** bei Freigabe: persönliche Begrüßung, kurzer Leitfaden, direkter Draht zu Rolf | Gefühl, aufgenommen zu sein | Mail-Vorlage DE/EN |
| H8 | **Hero-Kanal** (z. B. WhatsApp-/Signal-Gruppe): Austausch, Roadmap-Mitsprache, frühe Feature-Previews, gegenseitige Hilfe | Zugehörigkeit, Mitgestaltung | Pflegeaufwand extern |
| H9 | **„Hero vorschlagen“-Formular:** Dancer können Menschen nominieren (auch Flyer-Designer:innen, Thekendienst, DJs …), die keine Events melden | Macht **unsichtbare** Beiträge sichtbar | Opt-in der nominierten Person vor Veröffentlichung |
| H10 | **Hero of the Month/Season** als Social-Post/Newsletter-Highlight (nur mit Zustimmung) | Reichweite, Dank in der Öffentlichkeit | Redaktioneller Aufwand |
| H11 | **Kleine Dankeschöns:** Sticker/Shirt über den bestehenden Spreadshop, Einladung zu Szene-Events, Namensnennung im Teaser-/Jahresvideo | Materielle Geste ohne kommerziellen Druck | Kosten klären |

> **Priorisierung (Vorschlag):** H7 + H1 (günstig, sofort spürbar) → H2 + H6 → H3 + H4 → H5 → H9/H10/H8/H11 nach Bedarf. Heroes-Seite und „Danke“-Button sind der größte Hebel für das Gefühl von Wertschätzung.

## 4. Ausbaustufen

| Stufe | Inhalt | Abhängigkeit | Status |
| :--- | :--- | :--- | :--- |
| **0 – Rolle & Antrag** | Hero-Status beantragen & freigeben (Phase 1 + 2 + 3 aus `docs/autoren-admin.md`: alle Felder live, neue Events per Mail-Bestätigung live), Beschriftung „Community Hero“, Willkommens-/Dankesmail (H7) | Vertrauens-System | **Umgesetzt (20.12.2026)** |
| **1 – Sichtbarkeit am Event** | **Hero-Badge** (H1): schlicht **„🦸 Hero“** (DE/EN) auf Event-Card (hinter „Mehr anzeigen“) und Detailseite, **anonym** (kein Name), **rückwirkend** für alle Events der Person; verschwindet bei Entzug/Sperre (Phase 4 aus `docs/autoren-admin.md`) | Flag `events.hero` | **Umgesetzt (20.12.2026)** |
| **2 – Öffentliche Anerkennung** *(separate Stufe, **zurückgestellt**)* | **Heroes-Seite** mit Opt-in-Profilen (H2) **und „Danke“-Button** (H3) – bewusst gemeinsam geplant, weil beide Profil-Daten, Opt-in-Texte, Moderation und Datenschutzhinweise brauchen | Profil-Daten (D1), Foto-Upload (R2, siehe `docs/cloudflare-r2.md`), Rate-Limit/Missbrauchsschutz, offene Fragen unten | **Zurückgestellt (20.12.2026)** – bei Umsetzung zuerst für **Sugar Push** |
| **3 – Wirkung** | Wirkungs-Feedback (H4), Meilensteine (H6) | Umami-Aggregation | Idee |
| **4 – Rituale** | Jahresrückblick (H5), Hero des Monats (H10), Nominierungen (H9) | Daten aus Stufe 0–3 | Idee |

> **Entscheidung 20.12.2026:** Heroes-Seite und „Danke“-Button werden als **eigene Stufe 2** nachgelagert (eigener Plan, eigene Freigabe); das Badge kommt vorher als Stufe 1.
## 5. Offene Fragen

1. **Wo lebt die Heroes-Seite?** Eigene Route `/heroes/` (DE/EN) oder Abschnitt in `/netzwerk/`? Auf beiden Brands identisch oder je Brand mit lokalen Heroes?
2. **Was gilt als Hero-Beitrag außerhalb von Event-Meldungen?** Reicht Nominierung + Admin-Bestätigung (H9)? Brauchen auch Nicht-Melder:innen Rechte (z. B. Login-lose Profilpflege per Magic-Link)?
3. **Profil-Pflege:** Wie pflegen Heroes ihr Profil ohne Account? (Naheliegend: separater Magic-Link wie beim Event-Edit-Link.)
4. **Danke-Button:** Anonym oder mit Namen? Wie moderieren wir Nachrichten?
5. **Spreadshop-/Sachpreise (H11):** Budget und steuerliche Einordnung (vgl. Finanzierung & Support im Backlog)?
6. **Opt-in-Texte & Datenschutzhinweis** für Heroes-Profile (DSGVO) – Formulierung abstimmen.

## 6. Entscheidungsprotokoll

| Datum | Thema | Ergebnis |
| :--- | :--- | :--- |
| **20.12.2026** | **Rollenname** | **„Community Hero“ / „Community Heroes“ (kurz „Hero“)** ersetzt „Autoren-Admin“/„Event-Admiral“ als sichtbaren Namen; technischer Bezeichner bleibt `author_admin`. |
| **20.12.2026** | **Stufe 2 zurückgestellt** | Heroes-Seite + „Danke“-Button sind Rolf aktuell **zu groß** und werden **zurückgestellt** (nicht verworfen). Falls sie kommen, hat **Sugar Push Priorität** (internationales Publikum, Community-Aufbau), `wcs-hannover.de` erst danach. Möglicher kleinerer Einstieg bei Wiederaufnahme: erst der „Danke“-Button, dann die Heroes-Seite. |
| **20.12.2026** | **Badge-Text & Umfang** | Das Badge heißt schlicht **„Hero“** (🦸 Hero), **anonym** (kein Name am Badge; Namen nur auf der späteren Heroes-Seite per Opt-in) und gilt **rückwirkend** auch für Events, die die Person vor der Freischaltung gemeldet hat. |
| **20.12.2026** | **Stufen-Aufteilung** | Heroes-Seite + „Danke“-Button werden in eine **separate Stufe 2** verlagert; zuerst kommt das Badge (Stufe 1). |
| **20.12.2026** | **Leitidee** | Plattform soll Freiwilligen **Sichtbarkeit und Wertschätzung** geben, damit sie intrinsisch motiviert Community-Events organisieren, Flyer gestalten, mit Veranstalter:innen sprechen, Thekendienst machen usw. – auf **beiden Brands**. Leitplanken siehe Abschnitt 2. |
