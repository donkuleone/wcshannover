/**
 * Google Apps Script für die West Coast Swing Community Hannover
 * - Liest alle Veranstaltungen (Partys, Kurse, Workshops, Sonstiges) aus dem Blatt "Events" (doGet)
 * - Nimmt neue Vorschläge von der Webseite entgegen (doPost) und speichert sie in "Events"
 * - Speichert WhatsApp-Community-Beitrittsanfragen im Blatt "WhatsApp"
 * - Sendet automatisch eine E-Mail-Benachrichtigung bei neuen Einsendungen
 * - Optional: Sucht per Gemini API + Google-Suche nach neuen WCS-Terminen (Hannover + 100 km)
 */

const SHEET_EVENTS_NAME = 'Events';
const SHEET_ARCHIV_NAME = 'Archiv';
const SHEET_WHATSAPP_NAME = 'WhatsApp';
const SHEET_SYNCLOG_NAME = 'SyncLog';
const SHEET_RUNLOG_NAME = 'RunLog';
const GEMINI_MODEL = 'gemini-2.5-flash';

const EVENT_HEADERS = [
  'status', 'datum', 'enddatum', 'uhrzeit', 'titel', 'kategorie', 'region',
  'regionLabel', 'ort', 'veranstalter', 'preis', 'quelle',
  'beschreibung', 'id', 'hinzugefuegt_am', 'wsdc', 'website', 'anmeldung',
  'land', 'lat', 'lng', 'wiederholung', 'pro', 'inkl_party', 'parent_id',
  'mitgliedschaft', 'mitgliedschaft_quelle', 'hotel_url', 'trainer',
  'ticket_status', 'video_url', 'anmeldung_modus', 'location_details',
  'highlight'
];

const WHATSAPP_HEADERS = [
  'status', 'eingegangen_am', 'name', 'mobilnummer', 'verein_level', 'nachricht'
];

const SYNCLOG_HEADERS = [
  'zeitpunkt', 'quelle', 'status', 'neu', 'geaendert', 'entfernt_archiv',
  'aktiv_gesamt', 'zusammenfassung', 'details_link'
];

// Read-Only-Spiegel der D1-Tabelle sync_runs (Run-Analytics, wird komplett ersetzt)
const RUNLOG_HEADERS = [
  'zeitpunkt', 'quelle', 'status', 'neu', 'geaendert', 'angereichert', 'archiviert',
  'geloescht', 'fehler', 'aktiv_gesamt', 'dauer_s', 'modell', 'tokens_in', 'tokens_out',
  'kosten_usd', 'zusammenfassung', 'details_link', 'run_id'
];

const GITHUB_SYNC_REPO = 'donkuleone/wcshannover';
const GITHUB_SYNC_EVENT_TYPE = 'sync-events';

const MAX_POST_BODY_CHARS = 200000;
const MAX_PUBLIC_POST_CHARS = 16384;

const FORM_LIMITS = {
  eventTitle: 120,
  eventClub: 100,
  eventSchedule: 80,
  eventCity: 60,
  eventLocation: 180,
  eventPrice: 80,
  eventTrainers: 120,
  eventUrl: 500,
  eventDescription: 500,
  eventCountry: 4,
  eventRecurrence: 80,
  waName: 80,
  waPhone: 30,
  waClub: 120,
  waNote: 500,
  contactName: 80,
  contactEmail: 160,
  contactSubject: 120,
  contactMessage: 500
};

/**
 * Erstellt ein eigenes Menü in Google Sheets beim Öffnen der Tabelle.
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('WCS Community')
    .addItem('Website jetzt synchronisieren (GitHub)', 'triggerGitHubEventsSync')
    .addSeparator()
    .addItem('Neue Events mit Gemini suchen', 'updateWcsEventsWithGemini')
    .addItem('Vergangene Events ins Archiv verschieben', 'archivePastEvents')
    .addItem('Test-E-Mail für neuen Vorschlag senden', 'testEventNotificationEmail')
    .addItem('Test-Sync-Protokoll & E-Mail senden', 'testSyncReportEmail')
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
    if (rawBody.length > MAX_POST_BODY_CHARS) {
      return jsonResponse({ ok: false, error: 'Anfrage ist zu groß.' });
    }
    const data = JSON.parse(rawBody);
    if (!data || typeof data !== 'object') {
      return jsonResponse({ ok: false, error: 'Ungültiges Anfrageformat.' });
    }
    if (data.action !== 'sync_report' && data.action !== 'sync_snapshot_from_d1' && rawBody.length > MAX_PUBLIC_POST_CHARS) {
      return jsonResponse({ ok: false, error: 'Die Eingabe ist insgesamt zu lang. Bitte kürze deine Angaben.' });
    }
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const timestamp = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm');

    // Fall A: Beitrittsanfrage für die WhatsApp-Community -> festes Blatt "WhatsApp"
    if (data.action === 'whatsapp_join') {
      const name = cleanSingleLine(data.name, FORM_LIMITS.waName);
      const phone = cleanSingleLine(data.phone, FORM_LIMITS.waPhone);
      const club = cleanSingleLine(data.club, FORM_LIMITS.waClub);
      const note = cleanMultiLine(data.note, FORM_LIMITS.waNote);

      if (!name || !phone) {
        return jsonResponse({ ok: false, error: 'Name und Mobilnummer sind Pflichtfelder.' });
      }

      const waSheet = ensureSheetWithHeaders(ss, SHEET_WHATSAPP_NAME, WHATSAPP_HEADERS);
      waSheet.appendRow([
        'offen',
        timestamp,
        escapeSheetCell(name),
        escapeSheetCell(phone),
        escapeSheetCell(club),
        escapeSheetCell(note)
      ]);

      sendWhatsAppRequestEmail({
        name: name,
        phone: phone,
        club: club,
        note: note,
        timestamp: timestamp,
        sheetName: SHEET_WHATSAPP_NAME
      }, ss.getUrl());

      return jsonResponse({ ok: true, message: 'WhatsApp-Beitrittsanfrage im Blatt ' + SHEET_WHATSAPP_NAME + ' gespeichert' });
    }

    // Fall B: Kontaktformular aus dem Impressum -> E-Mail direkt an Rolf Kulemann senden
    if (data.action === 'contact_message') {
      const senderName = cleanSingleLine(data.name, FORM_LIMITS.contactName);
      const senderEmail = cleanSingleLine(data.email, FORM_LIMITS.contactEmail);
      const subjectLine = cleanSingleLine(data.subject, FORM_LIMITS.contactSubject);
      const messageText = cleanMultiLine(data.message, FORM_LIMITS.contactMessage);

      if (!senderName || !senderEmail || !messageText) {
        return jsonResponse({ ok: false, error: 'Name, E-Mail und Nachricht sind Pflichtfelder.' });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(senderEmail)) {
        return jsonResponse({ ok: false, error: 'Bitte gib eine gültige E-Mail-Adresse an.' });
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

    // Fall C: Sync-Protokoll & E-Mail-Zusammenfassung (von GitHub Actions / Automation, geschützt per SYNC_REPORT_SECRET)
    if (data.action === 'sync_report') {
      const props = PropertiesService.getScriptProperties();
      const expectedSecret = String(props.getProperty('SYNC_REPORT_SECRET') || '').trim();
      const providedSecret = String(data.secret || '').trim();
      if (!expectedSecret || !providedSecret || providedSecret !== expectedSecret) {
        return jsonResponse({ ok: false, error: 'Nicht autorisiert (SYNC_REPORT_SECRET ungültig oder nicht gesetzt).' });
      }

      const rawStatus = String(data.status || 'ok').trim().toLowerCase();
      const status = (rawStatus === 'fehler' || rawStatus === 'keine_aenderungen') ? rawStatus : 'ok';
      const added = Number(data.added || 0) || 0;
      const updated = Number(data.updated || 0) || 0;
      const removed = Number(data.removed || 0) || 0;
      const totalCount = data.totalCount !== undefined && data.totalCount !== '' ? Number(data.totalCount) : '';
      const hasChanges = Boolean(data.hasChanges) || added > 0 || updated > 0 || removed > 0;

      const report = {
        timestamp: timestamp,
        source: String(data.source || 'GitHub-Sync').trim(),
        status: status,
        added: added,
        updated: updated,
        removed: removed,
        removedExpired: Number(data.removedExpired || 0) || 0,
        removedOther: Number(data.removedOther || 0) || 0,
        totalCount: totalCount,
        regionalCount: data.regionalCount !== undefined && data.regionalCount !== '' ? Number(data.regionalCount) : '',
        wsdcCount: data.wsdcCount !== undefined && data.wsdcCount !== '' ? Number(data.wsdcCount) : '',
        nominatimCalls: Number(data.nominatimCalls || 0) || 0,
        summary: String(data.summary || '').trim() || (hasChanges ? 'Änderungen synchronisiert' : 'Keine Änderungen'),
        details: String(data.details || '').trim(),
        runUrl: String(data.runUrl || '').trim(),
        hasChanges: hasChanges
      };

      const shouldWriteLog = data.writeLog !== false;
      const shouldSendEmail = data.sendEmail !== false && (status === 'fehler' || hasChanges || Boolean(data.forceEmail));

      if (shouldWriteLog) {
        appendSyncLogRow(ss, report);
      }
      if (shouldSendEmail) {
        sendSyncReportEmail(report, ss.getUrl());
      }

      return jsonResponse({
        ok: true,
        logged: shouldWriteLog,
        emailed: shouldSendEmail,
        message: 'Sync-Bericht verarbeitet'
      });
    }

    // Fall C2: Read-Only-Spiegel von Cloudflare D1 zurück ins Google Sheet (geschützt per SYNC_REPORT_SECRET)
    if (data.action === 'sync_snapshot_from_d1') {
      const props = PropertiesService.getScriptProperties();
      const expectedSecret = String(props.getProperty('SYNC_REPORT_SECRET') || '').trim();
      const providedSecret = String(data.secret || '').trim();
      if (!expectedSecret || !providedSecret || providedSecret !== expectedSecret) {
        return jsonResponse({ ok: false, error: 'Nicht autorisiert (SYNC_REPORT_SECRET ungültig oder nicht gesetzt).' });
      }

      const targetName = String(data.targetSheet || SHEET_EVENTS_NAME).trim();
      let headers = EVENT_HEADERS;
      let sheetName = SHEET_EVENTS_NAME;
      if (targetName === SHEET_WHATSAPP_NAME) {
        sheetName = SHEET_WHATSAPP_NAME;
        headers = WHATSAPP_HEADERS;
      } else if (targetName === SHEET_RUNLOG_NAME) {
        sheetName = SHEET_RUNLOG_NAME;
        headers = RUNLOG_HEADERS;
      } else if (targetName !== SHEET_EVENTS_NAME) {
        return jsonResponse({ ok: false, error: 'Ungültiges targetSheet: ' + targetName });
      }

      const incomingRows = Array.isArray(data.rows) ? data.rows : [];
      const shouldReplace = Boolean(data.replace);
      const sheet = ensureSheetWithHeaders(ss, sheetName, headers);

      const lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        if (shouldReplace) {
          sheet.clearContents();
          sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
        }

        let written = 0;
        if (incomingRows.length > 0) {
          const normalized = incomingRows.map(function (row) {
            const arr = Array.isArray(row) ? row : [];
            const out = new Array(headers.length);
            for (let c = 0; c < headers.length; c++) {
              out[c] = escapeSheetCell(arr[c] === null || arr[c] === undefined ? '' : arr[c]);
            }
            return out;
          });
          const startRow = Math.max(2, sheet.getLastRow() + 1);
          sheet.getRange(startRow, 1, normalized.length, headers.length).setValues(normalized);
          written = normalized.length;
        }

        if (data.logReport && typeof data.logReport === 'object') {
          appendSyncLogRow(ss, {
            timestamp: timestamp,
            source: String(data.logReport.source || 'D1→Sheet-Mirror').trim(),
            status: String(data.logReport.status || 'ok').trim(),
            added: data.logReport.added,
            updated: data.logReport.updated,
            removed: data.logReport.removed,
            totalCount: data.logReport.totalCount,
            summary: String(data.logReport.summary || '').trim(),
            runUrl: String(data.logReport.runUrl || '').trim()
          });
        }

        return jsonResponse({
          ok: true,
          sheet: sheetName,
          replaced: shouldReplace,
          written: written,
          lastRow: sheet.getLastRow()
        });
      } finally {
        lock.releaseLock();
      }
    }

    // Fall D: Neuer Veranstaltungs- oder Kursvorschlag -> Blatt "Events"
    const title = cleanSingleLine(data.title, FORM_LIMITS.eventTitle);
    const club = cleanSingleLine(data.club, FORM_LIMITS.eventClub);
    if (!title || !club) {
      return jsonResponse({ ok: false, error: 'Titel und Verein sind Pflichtfelder.' });
    }

    const sheet = ensureSheetWithHeaders(ss, SHEET_EVENTS_NAME, EVENT_HEADERS);

    const rawLevel = cleanSingleLine(data.level || 'kurs', 20).toLowerCase();
    let category = 'kurs';
    if (rawLevel === 'party') category = 'party';
    else if (rawLevel === 'workshop') category = 'workshop';
    else if (rawLevel === 'festival') category = 'festival';
    else if (rawLevel === 'sonstiges') category = 'sonstiges';

    const startDate = normalizeIsoDateForArchive(data.date || '');
    const rawEndDate = normalizeIsoDateForArchive(data.endDate || '');
    const endDate = (startDate && rawEndDate && rawEndDate > startDate) ? rawEndDate : '';
    const schedule = cleanSingleLine(data.schedule, FORM_LIMITS.eventSchedule);
    const cityKey = cleanSingleLine(data.city || 'hannover', FORM_LIMITS.eventCity).toLowerCase() || 'hannover';
    const location = cleanSingleLine(data.location, FORM_LIMITS.eventLocation);
    const regionLabel = cleanSingleLine(data.regionLabel || location || 'Hannover', FORM_LIMITS.eventCity) || 'Hannover';
    const price = cleanSingleLine(data.price, FORM_LIMITS.eventPrice);
    const trainers = cleanSingleLine(data.trainers, FORM_LIMITS.eventTrainers);
    const website = cleanHttpUrl(data.website, FORM_LIMITS.eventUrl);
    const registration = cleanHttpUrl(data.registration, FORM_LIMITS.eventUrl);
    const rawUrl = cleanHttpUrl(data.url, FORM_LIMITS.eventUrl);
    const sourceUrl = (rawUrl && rawUrl !== website && rawUrl !== registration) ? rawUrl : '';
    const baseDesc = cleanMultiLine(data.description, FORM_LIMITS.eventDescription);
    const fullDesc = trainers
      ? (baseDesc ? baseDesc + ' (Trainer*innen: ' + trainers + ')' : 'Trainer*innen: ' + trainers)
      : baseDesc;
    const country = cleanSingleLine(data.country || 'DE', FORM_LIMITS.eventCountry).toUpperCase() || 'DE';
    const recurrence = cleanSingleLine(data.recurrence || '', FORM_LIMITS.eventRecurrence);
    const entryId = 'community-' + Date.now();

    sheet.appendRow([
      'prüfen',
      startDate,
      endDate,
      escapeSheetCell(schedule),
      escapeSheetCell(title),
      category,
      escapeSheetCell(cityKey),
      escapeSheetCell(regionLabel),
      escapeSheetCell(location),
      escapeSheetCell(club),
      escapeSheetCell(price),
      escapeSheetCell(sourceUrl),
      escapeSheetCell(fullDesc),
      entryId,
      timestamp,
      '',
      escapeSheetCell(website),
      escapeSheetCell(registration),
      escapeSheetCell(country),
      '',
      '',
      escapeSheetCell(recurrence),
      ''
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
 * Hängt eine Protokollzeile an das Tabellenblatt "SyncLog" an.
 */
function appendSyncLogRow(ss, entry) {
  if (!ss) return;
  const logSheet = ensureSheetWithHeaders(ss, SHEET_SYNCLOG_NAME, SYNCLOG_HEADERS);
  const ts = entry.timestamp || Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm');
  const source = String(entry.source || 'Apps-Script').trim();
  const status = String(entry.status || 'ok').trim();
  const added = entry.added !== undefined && entry.added !== '' ? Number(entry.added) : 0;
  const updated = entry.updated !== undefined && entry.updated !== '' ? Number(entry.updated) : 0;
  const removed = entry.removed !== undefined && entry.removed !== '' ? Number(entry.removed) : 0;
  const totalCount = entry.totalCount !== undefined && entry.totalCount !== '' ? Number(entry.totalCount) : '';
  const summary = String(entry.summary || '').trim();
  const detailsLink = String(entry.runUrl || entry.detailsLink || '').trim();

  logSheet.appendRow([
    ts,
    source,
    status,
    added,
    updated,
    removed,
    totalCount,
    summary,
    detailsLink
  ]);
}

/**
 * Sendet eine übersichtliche Sync-Zusammenfassung (oder Fehlerwarnung) per E-Mail.
 */
function sendSyncReportEmail(report, sheetUrl) {
  const props = PropertiesService.getScriptProperties();
  const recipient = props.getProperty('NOTIFICATION_EMAIL') || Session.getEffectiveUser().getEmail();
  if (!recipient) return;

  const isError = report.status === 'fehler';
  const deltaParts = [];
  if (report.added > 0) deltaParts.push('+' + report.added + ' neu');
  if (report.updated > 0) deltaParts.push('~' + report.updated + ' geändert');
  if (report.removed > 0) deltaParts.push('-' + report.removed + ' entfernt');

  var subject;
  if (isError) {
    subject = '[WCS Hannover Sync FEHLER] ' + (report.source || 'Automatisierung');
  } else if (deltaParts.length > 0) {
    const countSuffix = report.totalCount !== '' && report.totalCount !== undefined
      ? ' (' + report.totalCount + ' aktiv)'
      : '';
    subject = '[WCS Hannover Sync] ' + deltaParts.join(', ') + countSuffix;
  } else {
    subject = '[WCS Hannover Sync] ' + (report.summary || 'Update abgeschlossen');
  }

  const countLine = (report.totalCount !== '' && report.totalCount !== undefined)
    ? (report.totalCount + ' aktiv' + (
        (report.regionalCount !== '' && report.regionalCount !== undefined && report.wsdcCount !== '' && report.wsdcCount !== undefined)
          ? ' (' + report.regionalCount + ' regional, ' + report.wsdcCount + ' WSDC)'
          : ''
      ))
    : '—';

  const bodyLines = [
    'Hallo Rolf,',
    '',
    isError
      ? 'beim automatischen WCS-Hannover-Event-Sync ist ein Fehler aufgetreten:'
      : 'die automatische Aktualisierung für wcs-hannover.de wurde abgeschlossen:',
    '',
    '• Zeitpunkt:      ' + (report.timestamp || Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm')),
    '• Quelle:         ' + (report.source || '—'),
    '• Status:         ' + (isError ? 'FEHLER' : (report.status === 'keine_aenderungen' ? 'Keine Änderungen' : 'OK')),
    '• Aktive Termine: ' + countLine,
    '• Änderungen:     ' + (deltaParts.length > 0 ? deltaParts.join(', ') : (report.summary || 'Keine')),
  ];

  if (report.nominatimCalls > 0) {
    bodyLines.push('• Neue Geocodes:  ' + report.nominatimCalls + ' (Nominatim)');
  }

  if (report.details) {
    bodyLines.push(
      '',
      'Details:',
      '------------------------------------------------------------',
      report.details,
      '------------------------------------------------------------'
    );
  } else if (report.summary) {
    bodyLines.push('', 'Zusammenfassung: ' + report.summary);
  }

  bodyLines.push('', 'Direktlinks:');
  if (sheetUrl) bodyLines.push('• Google Sheet (inkl. SyncLog): ' + sheetUrl);
  if (report.runUrl) bodyLines.push('• GitHub Actions Lauf:          ' + report.runUrl);
  bodyLines.push('• Live-Website:                 https://www.wcs-hannover.de/');

  MailApp.sendEmail(recipient, subject, bodyLines.join('\n'));
}

/**
 * Testfunktion für das Menü: Schreibt einen Testeintrag ins Blatt "SyncLog"
 * und sendet eine Test-Sync-Zusammenfassung per E-Mail.
 */
function testSyncReportEmail() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const timestamp = Utilities.formatDate(new Date(), 'Europe/Berlin', 'yyyy-MM-dd HH:mm');
  const testReport = {
    timestamp: timestamp,
    source: 'Manueller Test im Menü',
    status: 'ok',
    added: 1,
    updated: 1,
    removed: 0,
    totalCount: 165,
    regionalCount: 70,
    wsdcCount: 95,
    nominatimCalls: 0,
    summary: 'Test-Protokoll (+1 neu, ~1 geändert)',
    details: 'NEU (1):\n• Test-Event West Coast Swing (Hannover)\n\nGEÄNDERT (1):\n• Beispiel-Workshop – Preis: "10 €" → "12 €"',
    runUrl: 'https://github.com/' + GITHUB_SYNC_REPO + '/actions',
    hasChanges: true
  };
  appendSyncLogRow(ss, testReport);
  sendSyncReportEmail(testReport, ss.getUrl());
  if (ss) ss.toast('Testzeile in SyncLog geschrieben und Test-E-Mail versendet.', 'SyncLog Test OK', 6);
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
  const colCount = Math.max(sheet.getLastColumn(), EVENT_HEADERS.length);
  const lastRow = sheet.getLastRow();
  const values = sheet.getRange(2, 1, lastRow - 1, colCount).getDisplayValues();
  const rowsToArchive = [];
  const rowIndicesToDelete = [];
  const archivedLabels = [];
  var remainingActive = 0;

  for (var i = 0; i < values.length; i++) {
    const row = values[i].slice(0, EVENT_HEADERS.length);
    while (row.length < EVENT_HEADERS.length) row.push('');

    const status = String(row[0] || '').trim().toLowerCase();
    const datum = normalizeIsoDateForArchive(row[1]);
    const explicitEndDatum = normalizeIsoDateForArchive(row[2]);
    const uhrzeit = String(row[3] || '').trim();
    const titel = String(row[4] || '').trim();
    const wiederholung = String(row[21] || '').trim();

    var shouldArchive = false;
    if (status === 'archiv') {
      shouldArchive = true;
    } else if (status === 'aktiv' || status === 'manuell') {
      if (wiederholung) {
        // Wiederkehrende Angebote nur archivieren, wenn ein explizites Enddatum abgelaufen ist
        if (explicitEndDatum && explicitEndDatum < today) {
          shouldArchive = true;
        }
      } else if (datum) {
        const endDatum = (explicitEndDatum && explicitEndDatum > datum)
          ? explicitEndDatum
          : parseEventEndDateForArchive(datum, uhrzeit);
        const effectiveEndDate = endDatum || datum;
        if (effectiveEndDate < today) {
          shouldArchive = true;
        }
      }
      if (!shouldArchive) {
        remainingActive++;
      }
    }

    if (shouldArchive) {
      row[0] = 'archiv';
      rowsToArchive.push(row);
      rowIndicesToDelete.push(i + 2);
      archivedLabels.push((datum || '') + (titel ? ' – ' + titel : ''));
    }
  }

  if (rowsToArchive.length === 0) return;

  // 1. Vollständige Zeilen (A–AH) zuerst verlustfrei ins Tabellenblatt "Archiv" anhängen
  const archivSheet = ensureSheetWithHeaders(ss, SHEET_ARCHIV_NAME, EVENT_HEADERS);
  const startTargetRow = archivSheet.getLastRow() + 1;
  archivSheet.getRange(startTargetRow, 1, rowsToArchive.length, EVENT_HEADERS.length).setValues(rowsToArchive);

  // 2. Verschobene Zeilen von unten nach oben aus "Events" entfernen
  for (var j = rowIndicesToDelete.length - 1; j >= 0; j--) {
    sheet.deleteRow(rowIndicesToDelete[j]);
  }

  const preview = archivedLabels.slice(0, 5).join(', ');
  const more = archivedLabels.length > 5 ? ', +' + (archivedLabels.length - 5) + ' weitere' : '';
  appendSyncLogRow(ss, {
    source: 'Apps-Script (Archiv)',
    status: 'ok',
    added: 0,
    updated: 0,
    removed: rowsToArchive.length,
    totalCount: remainingActive,
    summary: 'Ins Archiv verschoben: ' + preview + more
  });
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
      String(ev.wiederholung || '').trim(),
      ''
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
  const actionsUrl = 'https://github.com/' + GITHUB_SYNC_REPO + '/actions';

  if (!token) {
    const msg = 'Script-Eigenschaft GITHUB_SYNC_TOKEN ist noch nicht gesetzt (Projekteinstellungen → Script-Eigenschaften).';
    Logger.log(msg);
    if (ss) ss.toast(msg, 'WCS Sync nicht konfiguriert', 8);
    appendSyncLogRow(ss, {
      source: 'Apps-Script (Sync-Trigger)',
      status: 'fehler',
      summary: msg,
      runUrl: actionsUrl
    });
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
    appendSyncLogRow(ss, {
      source: 'Apps-Script (Sync-Trigger)',
      status: 'ok',
      summary: 'GitHub Event-Sync angestoßen (HTTP 204)',
      runUrl: actionsUrl
    });
    return true;
  }

  const errMsg = 'GitHub Sync fehlgeschlagen (HTTP ' + code + '): ' + res.getContentText();
  Logger.log(errMsg);
  if (ss) ss.toast(errMsg, 'WCS Sync Fehler', 10);
  const errorReport = {
    source: 'Apps-Script (Sync-Trigger)',
    status: 'fehler',
    summary: errMsg.slice(0, 250),
    details: errMsg,
    runUrl: actionsUrl
  };
  appendSyncLogRow(ss, errorReport);
  sendSyncReportEmail(errorReport, ss ? ss.getUrl() : '');
  return false;
}

/**
 * Hilfsfunktion: Bereinigt einzeilige Formulareingaben (Zeilenumbrüche/Tabs entfernen)
 * und begrenzt sie auf die zulässige Maximallänge.
 */
function cleanSingleLine(value, maxLen) {
  return String(value || '').replace(/[\r\n\t]+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Hilfsfunktion: Bereinigt mehrzeilige Formulareingaben und begrenzt sie auf maxLen Zeichen.
 */
function cleanMultiLine(value, maxLen) {
  return String(value || '').replace(/\r\n?/g, '\n').trim().slice(0, maxLen);
}

/**
 * Hilfsfunktion: Akzeptiert ausschließlich http(s)-URLs bis maxLen Zeichen.
 */
function cleanHttpUrl(value, maxLen) {
  const url = cleanSingleLine(value, maxLen);
  if (!url) return '';
  return /^https?:\/\//i.test(url) ? url : '';
}

/**
 * Hilfsfunktion: Schützt Google-Sheets-Zellen vor unbeabsichtigter Formel-Ausführung
 * (z. B. bei führendem "=", "+", "-" oder "@", inkl. Mobilnummern wie "+49 ...").
 */
function escapeSheetCell(value) {
  const str = String(value || '');
  if (!str) return '';
  return /^[=+\-@]/.test(str.trim()) ? "'" + str : str;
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