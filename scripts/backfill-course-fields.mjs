#!/usr/bin/env node
/**
 * Idempotentes Backfill-Skript für strukturierte Kursfelder (Migration 027).
 *
 * Liest `public/data/events.json`, extrahiert für alle `kategorie === 'kurs'`-Einträge
 * fehlende strukturierte Felder (`courseWeekday`, `courseStartTime`, `courseEndTime`,
 * `courseLevel`, `courseFormat`, `courseEntry`, `coursePartner`, `courseLanguage`,
 * `lastVerifiedAt`, `verifyStatus`) ohne bereits gesetzte Werte zu überschreiben.
 *
 * Nutzung:
 *   node scripts/backfill-course-fields.mjs              # Dry-Run mit Statistik
 *   node scripts/backfill-course-fields.mjs --apply      # Schreibt public/data/events.json
 *   node scripts/backfill-course-fields.mjs --sql-out /tmp/backfill-courses.sql
 */

import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const sqlOutIdx = args.indexOf('--sql-out');
const sqlOutPath = sqlOutIdx >= 0 ? args[sqlOutIdx + 1] : '';

const eventsPath = path.resolve(process.cwd(), 'public/data/events.json');
const rawJson = fs.readFileSync(eventsPath, 'utf8');
const data = JSON.parse(rawJson);
const events = Array.isArray(data) ? data : data.events;
if (!Array.isArray(events)) {
  throw new Error('events.json enthält kein Array.');
}

function sqlLiteral(value) {
  return `'${String(value ?? '').replace(/'/g, "''")}'`;
}

function detectWeekdays(text) {
  const s = text.toLowerCase();
  const map = [
    ['mon', /\b(montags?|mo\.)\b/i],
    ['tue', /\b(dienstags?|di\.)\b/i],
    ['wed', /\b(mittwochs?|mi\.)\b/i],
    ['thu', /\b(donnerstags?|do\.)\b/i],
    ['fri', /\b(freitags?|fr\.)\b/i],
    ['sat', /\b(samstags?|sa\.)\b/i],
    ['sun', /\b(sonntags?|so\.)\b/i],
  ];
  const found = [];
  for (const [code, re] of map) {
    if (re.test(s) && !found.includes(code)) found.push(code);
  }
  return found.join(',');
}

function detectTimes(uhrzeit, beschreibung) {
  const src = `${uhrzeit || ''}`;
  // First try range like "19:10–20:10" or "19:10 - 20:10"
  const range = src.match(/\b(\d{1,2}):(\d{2})\s*[–—-]\s*(\d{1,2}):(\d{2})\b/);
  if (range) {
    return {
      start: `${range[1].padStart(2, '0')}:${range[2]}`,
      end: `${range[3].padStart(2, '0')}:${range[4]}`,
    };
  }
  // Single start time in uhrzeit
  const single = src.match(/\b(\d{1,2}):(\d{2})\b/);
  const start = single ? `${single[1].padStart(2, '0')}:${single[2]}` : '';
  // Try finding range in description if end time missing
  if (start && beschreibung) {
    const descRange = String(beschreibung).match(
      new RegExp(`${single[1]}:${single[2]}\\s*[–—-]\\s*(\\d{1,2}):(\\d{2})`),
    );
    if (descRange) {
      return {
        start,
        end: `${descRange[1].padStart(2, '0')}:${descRange[2]}`,
      };
    }
  }
  return { start, end: '' };
}

function detectLevels(text) {
  const s = text.toLowerCase();
  const out = [];
  const add = (lvl) => {
    if (!out.includes(lvl)) out.push(lvl);
  };
  if (/anfänger|anfaenger|einsteiger|beginner|basis|basic|stufe\s*1|level\s*1|\bl1\b/.test(s)) {
    add('beginner');
  }
  if (/aufbau|improver|stufe\s*2|level\s*2|\bl2\b/.test(s)) {
    add('improver');
  }
  if (/mittelstufe|intermediate|stufe\s*3|level\s*3|\bl3\b/.test(s)) {
    add('intermediate');
  }
  if (/fortgeschritten|advanced|stufe\s*4|level\s*4|\bl4\b/.test(s)) {
    add('advanced');
  }
  if (/practice|übung|uebung|technik|technique|guided practice/.test(s)) {
    add('practice');
  }
  if (/alle\s+level|all\s+levels?|open\s+level|offenes\s+level/.test(s)) {
    add('all_levels');
  }
  return out.join(',');
}

function detectFormat(ev, text) {
  const s = text.toLowerCase();
  if (/schnupper/.test(s)) return 'schnupperkurs';
  if (/probestunde\s+wcs|trial\s+class/.test(s) && !ev.wiederholung) return 'probestunde';
  if (ev.wiederholung || /laufend|wöchentlich|woechentlich|fortlaufend/.test(s)) return 'laufend';
  if (/kursstart|kursreihe|kurseinheit|staffel|\d+\s*(wochen|termine|abende)/.test(s)) return 'kursreihe';
  return ev.datum ? 'kursreihe' : 'laufend';
}

function detectEntry(text) {
  const s = text.toLowerCase();
  if (/einstieg\s+jederzeit|jederzeit\s+(möglich|moeglich|einsteigen)|drop-?in/.test(s)) {
    return 'jederzeit';
  }
  if (/probestunde/.test(s)) return 'probestunde';
  if (/kursstart|starttermin|fester\s+start|anmeldung\s+erforderlich/.test(s)) return 'fester_start';
  if (/auf\s+anfrage/.test(s)) return 'auf_anfrage';
  return '';
}

function detectPartner(text) {
  const s = text.toLowerCase();
  if (/partnerwechsel|rotat/.test(s)) return 'rotation';
  if (/ohne\s+(tanz)?partner|einzelanmeldung|allein(e)?\s+möglich|egal|solo\s+oder\s+paar/.test(s)) {
    return 'egal';
  }
  if (/nur\s+paarweise|fester\s+(tanz)?partner|mit\s+partner\s+nötig/.test(s)) {
    return 'fester_partner';
  }
  return 'unbekannt';
}

const todayIso = new Date().toISOString().slice(0, 10);
const stats = {
  total: 0,
  updated: 0,
  courseWeekday: 0,
  courseStartTime: 0,
  courseEndTime: 0,
  courseLevel: 0,
  courseFormat: 0,
  courseEntry: 0,
  coursePartner: 0,
  courseLanguage: 0,
  lastVerifiedAt: 0,
  verifyStatus: 0,
};
const sqlLines = [
  '-- Automatisch erzeugt durch scripts/backfill-course-fields.mjs',
  '-- Idempotentes Update nur für bestehende Kurse (kategorie = \'kurs\').',
  '',
];

for (const ev of events) {
  if (ev.kategorie !== 'kurs') continue;
  stats.total += 1;

  const combinedText = `${ev.titel || ''} ${ev.uhrzeit || ''} ${ev.wiederholung || ''} ${ev.beschreibung || ''} ${ev.preis || ''} ${ev.anmeldungModus || ''}`;
  const weekday = detectWeekdays(`${ev.uhrzeit || ''} ${ev.wiederholung || ''} ${ev.titel || ''}`);
  const times = detectTimes(ev.uhrzeit, ev.beschreibung);
  const level = detectLevels(`${ev.titel || ''} ${ev.beschreibung || ''}`);
  const format = detectFormat(ev, combinedText);
  const entry = detectEntry(combinedText);
  const partner = detectPartner(combinedText);
  const language = (ev.countryCode || '').toUpperCase() === 'DE' ? 'de' : '';
  const addedDate = /^\d{4}-\d{2}-\d{2}/.test(String(ev.hinzugefuegt_am || ''))
    ? String(ev.hinzugefuegt_am).slice(0, 10)
    : todayIso;

  const next = {
    courseWeekday: ev.courseWeekday || weekday,
    courseStartTime: ev.courseStartTime || times.start,
    courseEndTime: ev.courseEndTime || times.end,
    courseLevel: ev.courseLevel || level,
    courseFormat: ev.courseFormat || format,
    courseEntry: ev.courseEntry || entry,
    coursePartner: ev.coursePartner || partner,
    courseLanguage: ev.courseLanguage || language,
    lastVerifiedAt: ev.lastVerifiedAt || addedDate,
    verifyStatus: ev.verifyStatus || 'ok',
  };

  let changed = false;
  for (const [k, v] of Object.entries(next)) {
    if (v) stats[k] += 1;
    if (v && !ev[k]) {
      ev[k] = v;
      changed = true;
    }
  }
  if (changed) stats.updated += 1;

  sqlLines.push(
    `UPDATE events SET ` +
      `course_weekday = CASE WHEN course_weekday = '' THEN ${sqlLiteral(ev.courseWeekday || '')} ELSE course_weekday END, ` +
      `course_start_time = CASE WHEN course_start_time = '' THEN ${sqlLiteral(ev.courseStartTime || '')} ELSE course_start_time END, ` +
      `course_end_time = CASE WHEN course_end_time = '' THEN ${sqlLiteral(ev.courseEndTime || '')} ELSE course_end_time END, ` +
      `course_level = CASE WHEN course_level = '' THEN ${sqlLiteral(ev.courseLevel || '')} ELSE course_level END, ` +
      `course_format = CASE WHEN course_format = '' THEN ${sqlLiteral(ev.courseFormat || '')} ELSE course_format END, ` +
      `course_entry = CASE WHEN course_entry = '' THEN ${sqlLiteral(ev.courseEntry || '')} ELSE course_entry END, ` +
      `course_partner = CASE WHEN course_partner = '' THEN ${sqlLiteral(ev.coursePartner || '')} ELSE course_partner END, ` +
      `course_language = CASE WHEN course_language = '' THEN ${sqlLiteral(ev.courseLanguage || '')} ELSE course_language END, ` +
      `last_verified_at = CASE WHEN last_verified_at = '' THEN ${sqlLiteral(ev.lastVerifiedAt || '')} ELSE last_verified_at END, ` +
      `verify_status = CASE WHEN verify_status = '' THEN ${sqlLiteral(ev.verifyStatus || '')} ELSE verify_status END ` +
      `WHERE id = ${sqlLiteral(ev.id)} AND kategorie = 'kurs';`,
  );
}

console.log('Backfill-Statistik (Kurse):', JSON.stringify(stats, null, 2));

if (sqlOutPath) {
  fs.writeFileSync(sqlOutPath, `${sqlLines.join('\n')}\n`, 'utf8');
  console.log(`SQL geschrieben nach: ${sqlOutPath}`);
}

if (apply) {
  const out = Array.isArray(data) ? events : { ...data, events };
  fs.writeFileSync(eventsPath, `${JSON.stringify(out, null, 2)}\n`, 'utf8');
  console.log(`events.json aktualisiert (${stats.updated} Kurse angereichert).`);
} else {
  console.log('Dry-Run (keine Änderungen geschrieben). Mit --apply anwenden.');
}
