/**
 * Google Apps Script für die West Coast Swing Community Hannover
 * - Liest alle Veranstaltungen (Partys, Kurse, Workshops, Sonstiges) aus dem Blatt "Events" (doGet)
 * - Nimmt neue Vorschläge von der Webseite entgegen (doPost) und speichert sie in "Events"
 * - Speichert WhatsApp-Community-Beitrittsanfragen im Blatt "WhatsApp"
 * - Sendet automatisch eine E-Mail-Benachrichtigung bei neuen Einsendungen
 * - Optional: Sucht per Gemini API + Google-Suche nach neuen WCS-Terminen (Hannover + 100 km)
 */

const SHEET_EVENTS_NAME = 'Events';
const SHEET_WHATSAPP_NAME = 'WhatsApp';
const GEMINI_MODEL = 'gemini-2.5-flash';

const EVENT_HEADERS = [
  'status', 'datum', 'enddatum', 'uhrzeit', 'titel', 'kategorie', 'region',
  'regionLabel', 'ort', 'veranstalter', 'preis', 'quelle',
  'beschreibung', 'id', 'hinzugefuegt_am', 'wsdc', 'website', 'anmeldung',
  'land', 'lat', 'lng', 'wiederholung'
];

const WHATSAPP_HEADERS = [
  'status', 'eingegangen_am', 'name', 'mobilnummer', 'verein_level', 'nachricht'
];

const GITHUB_SYNC_REPO = 'donkuleone/wcshannover';
const GITHUB_SYNC_EVENT_TYPE = 'sync-events';

/**
 * Erstellt ein eigenes Menü in Google Sheets beim Öffnen der Tabelle.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('WCS Community')
    .addItem('Website jetzt synchronisieren (GitHub)', 'triggerGitHubEventsSync')
    .addSeparator()
    .addItem('Neue Events mit Gemini suchen', 'updateWcsEventsWithGemini')
    .addItem('Vergangene Events archivieren', 'archivePastEvents')
    .addItem('Test-E-Mail für neuen Vorschlag senden', 'testEventNotificationEmail')
    .addToUi();
}

/**
 * Web-App Endpunkt (doGet): Liefert alle Zeilen aus dem Blatt "Events" als JSON
 * für die Webseite (inkl. Google Sites Einbettung).
 */
function doGet(e) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_EVENTS_NAME) || ss.getSheets()[0];
  if (!sheet || sheet.getLastRow() < 1) {
    return jsonResponse({ ok: true, service: 'WCS Hannover Events API aktiv', rows: [] });
  }
  const lastCol = Math.max(sheet.getLastColumn(), EVENT_HEADERS.length);
  const rows = sheet.getRange(1, 1, sheet.getLastRow(), lastCol).getDisplayValues();
  return jsonResponse({ ok: true, service: 'WCS Hannover Events API aktiv', rows: rows });
}

/**
 * Web-App Endpunkt (doPost): Empfängt neue Vorschläge sowie WhatsApp-Beitrittsanfragen
 * von der Webseite, speichert sie im Google Sheet und sendet eine E-Mail.
 */
function doPost(e) {
  try {
    const rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(rawBody);
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const timestamp = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm');

    // Fall A: Beitrittsanfrage für die WhatsApp-Community -> Blatt "WhatsApp"
    if (data.action === 'whatsapp_join') {
      const name = String(data.name || '').trim();
      const phone = String(data.phone || '').trim();
      const club = String(data.club || '').trim();
      const note = String(data.note || '').trim();

      if (!name || !phone) {
        return jsonResponse({ ok: false, error: 'Name und Mobilnummer sind Pflichtfelder.' });
      }

      const targetWaSheetName = String(data.sheet || SHEET_WHATSAPP_NAME).trim() || SHEET_WHATSAPP_NAME;
      const waSheet = ensureSheetWithHeaders(ss, targetWaSheetName, WHATSAPP_HEADERS);
      waSheet.appendRow(['offen', timestamp, name, phone, club, note]);

      sendWhatsAppRequestEmail({
        name: name,
        phone: phone,
        club: club,
        note: note,
        timestamp: timestamp,
        sheetName: targetWaSheetName
      }, ss.getUrl());

      return jsonResponse({ ok: true, message: 'WhatsApp-Beitrittsanfrage im Blatt ' + targetWaSheetName + ' gespeichert' });
    }

    // Fall B: Kontaktformular aus dem Impressum -> E-Mail direkt an Rolf Kulemann senden
    if (data.action === 'contact_message') {
      const senderName = String(data.name || '').trim();
      const senderEmail = String(data.email || '').trim();
      const subjectLine = String(data.subject || '').trim();
      const messageText = String(data.message || '').trim();

      if (!senderName || !senderEmail || !messageText) {
        return jsonResponse({ ok: false, error: 'Name, E-Mail und Nachricht sind Pflichtfelder.' });
      }

      sendContactFormEmail({
        name: senderName,
        email: senderEmail,
        subject: subjectLine || 'Kontaktanfrage über die Webseite',
        message: messageText,
        timestamp: timestamp
      });

      return jsonResponse({ ok: true, message: 'Kontaktanfrage per E-Mail versendet' });
    }

    // Fall C: Neuer Veranstaltungs- oder Kursvorschlag -> Blatt "Events"
    if (!data.title || !data.club) {
      return jsonResponse({ ok: false, error: 'Titel und Verein sind Pflichtfelder.' });
    }

    const sheet = ensureSheetWithHeaders(ss, SHEET_EVENTS_NAME, EVENT_HEADERS);

    const rawLevel = String(data.level || 'kurs').toLowerCase();
    let category = 'kurs';
    if (rawLevel === 'party') category = 'party';
    else if (rawLevel === 'workshop') category = 'workshop';
    else if (rawLevel === 'festival') category = 'festival';
    else if (rawLevel === 'sonstiges') category = 'sonstiges';

    const title = String(data.title || '').trim();
    const club = String(data.club || '').trim();
    const startDate = normalizeIsoDateForArchive(data.date || '') || String(data.date || '').trim();
    const rawEndDate = normalizeIsoDateForArchive(data.endDate || '') || String(data.endDate || '').trim();
    const endDate = (startDate && rawEndDate && rawEndDate > startDate) ? rawEndDate : '';
    const schedule = String(data.schedule || '').trim();
    const location = String(data.location || '').trim();
    const price = String(data.price || '').trim();
    const trainers = String(data.trainers || '').trim();
    const website = String(data.website || '').trim();
    const registration = String(data.registration || '').trim();
    const rawUrl = String(data.url || '').trim();
    const sourceUrl = (rawUrl && rawUrl !== website && rawUrl !== registration) ? rawUrl : '';
    const baseDesc = String(data.description || '').trim();
    const fullDesc = trainers
      ? (baseDesc ? baseDesc + ' (Trainer*innen: ' + trainers + ')' : 'Trainer*innen: ' + trainers)
      : baseDesc;
    const entryId = 'community-' + Date.now();

    sheet.appendRow([
      'prüfen',
      startDate,
      endDate,
      schedule,
      title,
      category,
      String(data.city || 'hannover').toLowerCase(),
      String(data.regionLabel || location || 'Hannover').trim(),
      location,
      club,
      price,
      sourceUrl,
      fullDesc,
      entryId,
      timestamp,
      '',
      website,
      registration,
      String(data.country || 'DE').trim().toUpperCase(),
      '',
      '',
      String(data.recurrence || '').trim()
    ]);

    sendEventNotificationEmail({
      title: title,
      club: club,
      category: category,
      date: startDate,
      endDate: endDate,
      schedule: schedule,
      location: location,
      price: price,
      trainers: trainers,
      description: baseDesc,
      website: website,
      registration: registration,
      url: sourceUrl,
      timestamp: timestamp,
      source: 'Webseite („Veranstaltung oder Kurs melden“)'
    }, ss.getUrl());

    return jsonResponse({ ok: true, message: 'Vorschlag im Blatt Events gespeichert' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Sendet eine Benachrichtigungs-E-Mail bei neuen WhatsApp-Beitrittsanfragen.
 */
function sendWhatsAppRequestEmail(req, sheetUrl) {
  const props = PropertiesService.getScriptProperties();
  const recipient = props.getProperty('NOTIFICATION_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!recipient) return;

  const subject = '[WCS Hannover] WhatsApp-Community Beitrittsanfrage: ' + req.name;
  const body = [
    'Hallo,',
    '',
    'es gibt eine neue Beitrittsanfrage für die WhatsApp-Community über die Webseite:',
    '',
    '• Name:          ' + req.name,
    '• Mobilnummer:   ' + req.phone,
    '• Verein/Level:  ' + (req.club || '—'),
    '• Nachricht:     ' + (req.note || '—'),
    '• Eingegangen:   ' + req.timestamp,
    '',
    'Alle Anfragen findest du im Tabellenblatt "' + (req.sheetName || SHEET_WHATSAPP_NAME) + '":',
    sheetUrl
  ].join('\n');

  MailApp.sendEmail(recipient, subject, body);
}

/**
 * Sendet eine Nachricht aus dem Kontaktformular im Impressum direkt per E-Mail
 * (inkl. Reply-To auf die E-Mail-Adresse des Absenders, damit du direkt antworten kannst).
 */
function sendContactFormEmail(contact) {
  const props = PropertiesService.getScriptProperties();
  const recipient = props.getProperty('NOTIFICATION_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!recipient) return;

  const subject = '[WCS Hannover Kontakt] ' + contact.subject + ' (' + contact.name + ')';
  const body = [
    'Hallo Rolf,',
    '',
    'du hast eine neue Nachricht über das Kontaktformular im Impressum erhalten:',
    '',
    '• Name:        ' + contact.name,
    '• E-Mail:      ' + contact.email,
    '• Betreff:     ' + contact.subject,
    '• Eingegangen: ' + contact.timestamp,
    '',
    'Nachricht:',
    '------------------------------------------------------------',
    contact.message,
    '------------------------------------------------------------',
    '',
    'Hinweis: Klicke in deinem E-Mail-Programm einfach auf „Antworten“, um direkt an ' + contact.email + ' zu schreiben.'
  ].join('\n');

  MailApp.sendEmail({
    to: recipient,
    replyTo: contact.email,
    subject: subject,
    body: body
  });
}

/**
 * Sendet eine übersichtliche Benachrichtigungs-E-Mail bei neuen Einträgen im Blatt "Events".
 */
function sendEventNotificationEmail(entry, sheetUrl) {
  const props = PropertiesService.getScriptProperties();
  const recipient = props.getProperty('NOTIFICATION_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!recipient) return;

  const dateText = entry.date
    ? (entry.endDate ? entry.date + ' bis ' + entry.endDate : entry.date)
    : '— (laufend / ohne Datum)';

  const subject = '[WCS Hannover] Neuer Eintrag in Events: ' + entry.title + ' (' + entry.club + ')';
  const body = [
    'Hallo,',
    '',
    'es gibt einen neuen Eintrag im Tabellenblatt "Events" (Quelle: ' + entry.source + '):',
    '',
    '• Titel:         ' + entry.title,
    '• Verein/Schule: ' + entry.club,
    '• Art/Kategorie: ' + entry.category,
    '• Datum:         ' + dateText,
    '• Zeit/Rhythmus: ' + (entry.schedule || '—'),
    '• Ort:           ' + (entry.location || '—'),
    '• Eintritt/Preis:' + (entry.price ? ' ' + entry.price : ' —'),
    '• Trainer*innen: ' + (entry.trainers || '—'),
    '• Website:       ' + (entry.website || '—'),
    '• Anmeldung:     ' + (entry.registration || '—'),
    '• Quelle/Link:   ' + (entry.url || '—'),
    '• Beschreibung:  ' + (entry.description || '—'),
    '• Eingegangen:   ' + entry.timestamp,
    '',
    'Zum Prüfen und Freischalten (Status in Spalte A von "prüfen" auf "aktiv" ändern):',
    sheetUrl
  ].join('\n');

  MailApp.sendEmail(recipient, subject, body);
}

/**
 * Testfunktion für das Menü: Prüft die E-Mail-Berechtigung sofort.
 */
function testEventNotificationEmail() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  sendEventNotificationEmail({
    title: 'Test-Veranstaltung West Coast Swing',
    club: 'WCS Hannover Test',
    category: 'party',
    date: Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd'),
    endDate: '',
    schedule: 'Samstags, 20:00 Uhr',
    location: 'Hannover',
    price: '10 €',
    trainers: 'Test-Team',
    description: 'Dies ist eine Test-Benachrichtigung aus Google Apps Script (Blatt Events).',
    website: 'https://www.wcs-hannover.de/',
    registration: '',
    url: '',
    timestamp: Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm'),
    source: 'Manueller Test im Menü'
  }, ss.getUrl());
}

/**
 * Hilfsfunktion: Normalisiert ein Datum (YYYY-MM-DD oder DD.MM.YYYY) auf YYYY-MM-DD.
 */
function normalizeIsoDateForArchive(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  const isoMatch = val.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (isoMatch) {
    return isoMatch[1] + '-' + ('0' + isoMatch[2]).slice(-2) + '-' + ('0' + isoMatch[3]).slice(-2);
  }
  const deMatch = val.match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (deMatch) {
    return deMatch[3] + '-' + ('0' + deMatch[2]).slice(-2) + '-' + ('0' + deMatch[1]).slice(-2);
  }
  return '';
}

/**
 * Hilfsfunktion: Extrahiert ein Enddatum aus mehrtägigen Uhrzeit-/Zeitraum-Angaben
 * (z. B. "Do 14.01. – So 17.01.2027" -> "2027-01-17"), damit laufende Wochenend-Events
 * erst nach dem letzten Veranstaltungstag archiviert werden.
 */
function parseEventEndDateForArchive(startIso, uhrzeitStr) {
  if (!startIso || !uhrzeitStr) return '';
  const rangeMatch = String(uhrzeitStr).match(/(?:–|—|-|\bbis\b)\s*(?:[A-Za-zÄÖÜäöüß]{2,3}\.?\s*)?(\d{1,2})\.(\d{1,2})\.(?:(\d{4}))?/i);
  if (!rangeMatch) return '';

  const startParts = startIso.split('-').map(Number);
  if (startParts.length !== 3) return '';
  const startDate = new Date(startParts[0], startParts[1] - 1, startParts[2]);

  const endDay = Number(rangeMatch[1]);
  const endMonth = Number(rangeMatch[2]);
  let endYear = rangeMatch[3] ? Number(rangeMatch[3]) : startParts[0];
  if (!rangeMatch[3] && endMonth < startParts[1]) {
    endYear += 1;
  }
  if (endMonth < 1 || endMonth > 12 || endDay < 1 || endDay > 31) return '';

  const endDate = new Date(endYear, endMonth - 1, endDay);
  const diffDays = Math.round((endDate.getTime() - startDate.getTime()) / 86400000);
  if (diffDays <= 0 || diffDays > 14) return '';

  return (
    endDate.getFullYear() + '-' +
    ('0' + (endDate.getMonth() + 1)).slice(-2) + '-' +
    ('0' + endDate.getDate()).slice(-2)
  );
}

/**
 * Setzt abgelaufene Termine automatisch auf den Status "archiv".
 * Mehrtägige Events (Spalte C "enddatum", mit Fallback auf Datumsangaben in Spalte D "uhrzeit")
 * bleiben bis einschließlich des Enddatums aktiv; Zeilen ohne Datum (laufende Kurse) bleiben unberührt.
 */
function archivePastEvents() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SHEET_EVENTS_NAME);
  if (!sheet || sheet.getLastRow() < 2) return;

  const today = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  const range = sheet.getRange(2, 1, sheet.getLastRow() - 1, 4);
  const values = range.getDisplayValues();

  for (var i = 0; i < values.length; i++) {
    const status = String(values[i][0] || '').trim().toLowerCase();
    const datum = normalizeIsoDateForArchive(values[i][1]);
    const explicitEndDatum = normalizeIsoDateForArchive(values[i][2]);
    const uhrzeit = String(values[i][3] || '').trim();
    if (status !== 'aktiv' || !datum) continue;

    const endDatum = (explicitEndDatum && explicitEndDatum > datum)
      ? explicitEndDatum
      : parseEventEndDateForArchive(datum, uhrzeit);
    const effectiveEndDate = endDatum || datum;
    if (effectiveEndDate < today) {
      sheet.getRange(i + 2, 1).setValue('archiv');
    }
  }
}

/**
 * Optional: Fragt Gemini mit aktiver Google-Suche ab und trägt neue Events ein.
 */
function updateWcsEventsWithGemini() {
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) {
    throw new Error('Bitte hinterlege zuerst GEMINI_API_KEY in den Projekteinstellungen -> Skripteigenschaften.');
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ensureSheetWithHeaders(ss, SHEET_EVENTS_NAME, EVENT_HEADERS);

  const existingIds = new Set();
  const existingKeys = new Set();
  const lastRow = sheet.getLastRow();

  if (lastRow > 1) {
    const existingRows = sheet.getRange(2, 1, lastRow - 1, EVENT_HEADERS.length).getValues();
    existingRows.forEach(function (r) {
      const datum = String(r[1] || '').trim();
      const titel = String(r[4] || '').trim().toLowerCase();
      const id = String(r[13] || '').trim();
      if (id) existingIds.add(id);
      if (datum && titel) existingKeys.add(datum + '|' + titel);
    });
  }

  const today = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd');
  const prompt = [
    'Recherchiere im Internet alle anstehenden West Coast Swing (WCS) Veranstaltungen',
    '(Partys, Social Dances, Workshops, Workshop-Weekends und neue Anfängerkurs-Starts)',
    'ab heute (' + today + ') für die nächsten 4 Monate in Hannover sowie im Umkreis von 100 km',
    '(u. a. Garbsen, Gehrden, Burgdorf, Neustadt a. Rbge., Hildesheim, Hameln, Braunschweig, Bielefeld).',
    '',
    'Gib ausschließlich ein gültiges JSON-Array zurück (ohne Markdown-Codeblock, ohne Einleitungstext).',
    'Jedes Objekt im Array muss exakt diese Felder besitzen:',
    '- "id": eindeutige Kurz-ID (z.B. "ev-hannover-spokusa-2027-02-13")',
    '- "datum": Startdatum im ISO-Format "YYYY-MM-DD"',
    '- "enddatum": Enddatum im ISO-Format "YYYY-MM-DD" nur bei mehrtägigen Events (sonst leerer String "")',
    '- "uhrzeit": Uhrzeit als Text (z.B. "20:00 – 00:00 Uhr" oder leerer String "")',
    '- "titel": Name der Veranstaltung',
    '- "kategorie": exakt einer der Werte "party", "kurs", "workshop", "festival" oder "sonstiges"',
    '- "region": exakt einer der Werte "hannover", "garbsen", "gehrden", "burgdorf", "neustadt", "hildesheim", "hameln", "braunschweig" oder "bielefeld"',
    '- "regionLabel": z.B. "Hannover · 0 km" oder "Braunschweig · ~65 km"',
    '- "ort": Name und Adresse der Location',
    '- "veranstalter": Verein, Tanzschule oder Organisator',
    '- "preis": Eintrittspreis oder "Siehe Veranstalterseite"',
    '- "quelle": direkte URL zur Ankündigung / Datenquelle (oder leerer String "")',
    '- "website": offizielle Event- oder Veranstalter-Website, falls vorhanden (oder leerer String "")',
    '- "anmeldung": direkte Anmelde- oder Ticketseite, falls separat vorhanden (oder leerer String "")',
    '- "beschreibung": kurze Zusammenfassung auf Deutsch (1-2 Sätze)'
  ].join('\n');

  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(GEMINI_MODEL) + ':generateContent?key=' + encodeURIComponent(apiKey);

  const payload = {
    contents: [{ parts: [{ text: prompt }] }],
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.2
    }
  };

  const response = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });

  if (response.getResponseCode() !== 200) {
    throw new Error('Gemini API Fehler (' + response.getResponseCode() + '): ' + response.getContentText());
  }

  const data = JSON.parse(response.getContentText());
  const candidate = data.candidates && data.candidates[0];
  const parts = candidate && candidate.content && candidate.content.parts ? candidate.content.parts : [];
  const rawText = parts.map(function (p) { return p.text || ''; }).join('\n').trim();

  const jsonMatch = rawText.match(/\[[\s\S]*\]/);
  if (!jsonMatch) {
    Logger.log('Unerwartete Gemini-Antwort: ' + rawText);
    return;
  }

  const foundEvents = JSON.parse(jsonMatch[0]);
  const timestamp = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm');
  const newRows = [];

  foundEvents.forEach(function (ev) {
    const datum = String(ev.datum || '').trim();
    const titel = String(ev.titel || '').trim();
    if (!datum || !titel) return;

    const id = String(ev.id || ('gemini-' + datum + '-' + titel.slice(0, 20).replace(/\s+/g, '-').toLowerCase()));
    const key = datum + '|' + titel.toLowerCase();

    if (existingIds.has(id) || existingKeys.has(key)) {
      return;
    }

    existingIds.add(id);
    existingKeys.add(key);

    newRows.push([
      'prüfen',
      datum,
      String(ev.enddatum || '').trim(),
      ev.uhrzeit || '',
      titel,
      ev.kategorie || 'party',
      ev.region || 'hannover',
      ev.regionLabel || 'Hannover · 0 km',
      ev.ort || '',
      ev.veranstalter || '',
      ev.preis || '',
      ev.quelle || '',
      ev.beschreibung || '',
      id,
      timestamp,
      '',
      ev.website || '',
      ev.anmeldung || '',
      String(ev.land || 'DE').trim().toUpperCase(),
      '',
      '',
      String(ev.wiederholung || '').trim()
    ]);
  });

  if (newRows.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, newRows.length, EVENT_HEADERS.length).setValues(newRows);
  }

  Logger.log('Fertig: ' + newRows.length + ' neue Events hinzugefügt.');
}

/**
 * Löst über die GitHub repository_dispatch API einen sofortigen Lauf der
 * GitHub Action (.github/workflows/sync-events.yml) aus, um events.json zu aktualisieren.
 * Benötigt in den Apps-Script-Projekteigenschaften den Schlüssel:
 *   GITHUB_SYNC_TOKEN = <GitHub Fine-Grained PAT mit Contents: Read & Write>
 */
function triggerGitHubEventsSync() {
  const props = PropertiesService.getScriptProperties();
  const token = String(props.getProperty('GITHUB_SYNC_TOKEN') || '').trim();
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  if (!token) {
    const msg = 'Script-Eigenschaft GITHUB_SYNC_TOKEN ist noch nicht gesetzt (Projekteinstellungen → Script-Eigenschaften).';
    Logger.log(msg);
    if (ss) ss.toast(msg, 'WCS Sync nicht konfiguriert', 8);
    return false;
  }

  const url = 'https://api.github.com/repos/' + GITHUB_SYNC_REPO + '/dispatches';
  const res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: 'Bearer ' + token,
      'X-GitHub-Api-Version': '2022-11-28'
    },
    payload: JSON.stringify({ event_type: GITHUB_SYNC_EVENT_TYPE }),
    muteHttpExceptions: true
  });

  const code = res.getResponseCode();
  if (code === 204) {
    Logger.log('GitHub Event-Sync erfolgreich angestoßen (HTTP 204).');
    if (ss) ss.toast('Website-Sync auf GitHub gestartet – Änderungen sind in ca. 1–2 Minuten online.', 'WCS Sync gestartet', 6);
    return true;
  }

  const errMsg = 'GitHub Sync fehlgeschlagen (HTTP ' + code + '): ' + res.getContentText();
  Logger.log(errMsg);
  if (ss) ss.toast(errMsg, 'WCS Sync Fehler', 10);
  return false;
}

/**
 * Hilfsfunktion: Stellt sicher, dass das angegebene Tabellenblatt mit Kopfzeile existiert.
 */
function ensureSheetWithHeaders(ss, sheetName, headers) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    sheet.appendRow(headers);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

/**
 * Hilfsfunktion: Erzeugt eine saubere JSON-Antwort für Web-App-Aufrufe.
 */
function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}