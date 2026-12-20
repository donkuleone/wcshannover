import { describe, expect, it } from 'vitest';
import {
  parseWhatsappRequestRow,
  validateEventDateRange,
  validateEventSubmissionPayload,
  validateWhatsappRequestPayload,
  validateWhatsappStatus,
} from './d1Submit';

describe('Cloudflare D1 public submission helpers', () => {
  it('validates event submission payloads and deduplicates fallback url', () => {
    expect(validateEventSubmissionPayload({ title: '' }).ok).toBe(false);
    expect(validateEventSubmissionPayload({ title: 'Test', date: '18.12.2026' }).ok).toBe(false);

    expect(validateEventSubmissionPayload({ title: 'Past', date: '2026-12-19' }, { today: '2026-12-20' })).toMatchObject({
      ok: false,
      error: 'Termine in der Vergangenheit können nicht angelegt werden.',
    });
    expect(
      validateEventSubmissionPayload({ title: 'Bad Range', date: '2027-01-12', endDate: '2027-01-10' }, { today: '2026-12-20' }),
    ).toMatchObject({
      ok: false,
      error: 'Das Enddatum darf nicht vor dem Startdatum liegen.',
    });
    // Laufendes Mehrtages-Event (Start gestern, Ende morgen) bleibt gültig
    expect(
      validateEventSubmissionPayload(
        { title: 'Ongoing', date: '2026-12-19', endDate: '2026-12-21', location: 'Hannover' },
        { today: '2026-12-20' },
      ).ok,
    ).toBe(true);
    // Wiederkehrendes Angebot darf ein früheres Startdatum haben, solange kein vergangenes Enddatum gesetzt ist
    expect(
      validateEventSubmissionPayload(
        { title: 'Weekly', date: '2026-09-01', recurrence: 'Dienstags', location: 'Hannover' },
        { today: '2026-12-20' },
      ).ok,
    ).toBe(true);
    // Fehlender Ort oder fehlendes Datum (ohne Wiederholung) wird abgelehnt
    expect(
      validateEventSubmissionPayload({ title: 'No Location', date: '2027-01-15' }),
    ).toMatchObject({ ok: false, error: 'Bitte gib einen Ort (mindestens die Stadt) an.' });
    expect(
      validateEventSubmissionPayload({ title: 'No Date', location: 'Hannover' }),
    ).toMatchObject({ ok: false, error: 'Bitte gib ein Datum oder eine Wiederholung an.' });
    // Bearbeiten: Verschieben in die Vergangenheit wird blockiert, unverändertes Datum erlaubt
    expect(
      validateEventDateRange({
        datum: '2026-12-19',
        endDatum: '',
        today: '2026-12-20',
        isEdit: true,
        beforeDatum: '2026-12-25',
        beforeEndDatum: '',
      }),
    ).toBe('Termine können nicht in die Vergangenheit verschoben werden.');
    expect(
      validateEventDateRange({
        datum: '2026-12-19',
        endDatum: '2026-12-21',
        today: '2026-12-20',
        isEdit: true,
        beforeDatum: '2026-12-19',
        beforeEndDatum: '2026-12-21',
      }),
    ).toBeNull();

    const ok = validateEventSubmissionPayload({
      title: 'Hannover Social\nExtra',
      club: 'WCS Hannover',
      date: '2027-01-10',
      endDate: '2027-01-11',
      city: 'hannover',
      location: 'Tanzschule',
      website: 'https://example.org',
      url: 'https://example.org',
      description: 'Schöner Abend.',
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.id.startsWith('sub-')).toBe(true);
      expect(ok.data.titel).toBe('Hannover Social Extra');
      expect(ok.data.payload.quelle).toBe('');
    }
  });

  it('supports social quick submit, kurs recurrence, workshop flags, and link-only fallback title', () => {
    const social = validateEventSubmissionPayload({
      mode: 'social',
      date: '2027-02-14',
      schedule: '20:00 Uhr',
      city: 'hannover',
      regionLabel: 'Hannover',
      location: 'Tanzschule X',
      description: 'Save the Date',
    });
    expect(social.ok).toBe(true);
    if (social.ok) {
      expect(social.data.titel).toBe('WCS Social (Tanzschule X)');
      expect(social.data.payload.mode).toBe('social');
      expect(social.data.payload.kategorie).toBe('party');
    }

    const kurs = validateEventSubmissionPayload({
      mode: 'kurs',
      title: 'WCS Basics',
      club: 'SPOKUSA',
      level: 'kurs',
      schedule: '19:30 – 21:00 Uhr',
      recurrence: 'Dienstags',
      location: 'Sporthalle',
    });
    expect(kurs.ok).toBe(true);
    if (kurs.ok) {
      expect(kurs.data.payload.kategorie).toBe('kurs');
      expect(kurs.data.payload.wiederholung).toBe('Dienstags');
    }

    const workshop = validateEventSubmissionPayload({
      mode: 'workshop',
      title: 'Spring Workshop',
      club: 'WCS Club',
      level: 'workshop',
      date: '2027-04-10',
      endDate: '2027-04-11',
      location: 'Hannover',
      inklParty: 'offen',
      anmeldungModus: 'Ohne Partner möglich',
    });
    expect(workshop.ok).toBe(true);
    if (workshop.ok) {
      expect(workshop.data.payload.kategorie).toBe('workshop');
      expect(workshop.data.payload.inkl_party).toBe('offen');
      expect(workshop.data.payload.anmeldung_modus).toBe('Ohne Partner möglich');
    }

    const link = validateEventSubmissionPayload({
      mode: 'link',
      url: 'https://www.example-dance.de/party',
    });
    expect(link.ok).toBe(true);
    if (link.ok) {
      expect(link.data.titel).toBe('Link-Tipp (example-dance.de)');
      expect(link.data.payload.quelle).toBe('https://www.example-dance.de/party');
    }
  });

  it('validates optional submitterEmail and resolves sourceBrand from payload or origin', () => {
    expect(
      validateEventSubmissionPayload({ title: 'Test', submitterEmail: 'nicht-gueltig' }).ok,
    ).toBe(false);

    const withEmail = validateEventSubmissionPayload(
      {
        title: 'Test Event',
        date: '2027-02-01',
        location: 'Hannover',
        submitterEmail: '  Max.Muster@Example.DE ',
      },
      { origin: 'https://sugarpush.dance' },
    );
    expect(withEmail.ok).toBe(true);
    if (withEmail.ok) {
      expect(withEmail.data.payload.submitterEmail).toBe('max.muster@example.de');
      expect(withEmail.data.payload.sourceBrand).toBe('sugarpush');
    }

    const withoutEmail = validateEventSubmissionPayload({
      title: 'Test Event 2',
      date: '2027-02-01',
      location: 'Hannover',
      sourceBrand: 'hannover',
    });
    expect(withoutEmail.ok).toBe(true);
    if (withoutEmail.ok) {
      expect(withoutEmail.data.payload.submitterEmail).toBeUndefined();
      expect(withoutEmail.data.payload.sourceBrand).toBe('hannover');
    }
  });

  it('stores the submitter language (explicit locale, else brand default) for localized emails', () => {
    const sp = validateEventSubmissionPayload({ title: 'A', date: '2027-02-01', location: 'Hannover', sourceBrand: 'sugarpush' });
    const spDe = validateEventSubmissionPayload({ title: 'A', date: '2027-02-01', location: 'Hannover', sourceBrand: 'sugarpush', locale: 'de' });
    const hn = validateEventSubmissionPayload({ title: 'A', date: '2027-02-01', location: 'Hannover', sourceBrand: 'hannover' });
    const hnEn = validateEventSubmissionPayload({ title: 'A', date: '2027-02-01', location: 'Hannover', sourceBrand: 'hannover', locale: ' EN ' });
    const bad = validateEventSubmissionPayload({ title: 'A', date: '2027-02-01', location: 'Hannover', sourceBrand: 'hannover', locale: 'fr' });
    expect(sp.ok && sp.data.payload.locale).toBe('en');
    expect(spDe.ok && spDe.data.payload.locale).toBe('de');
    expect(hn.ok && hn.data.payload.locale).toBe('de');
    expect(hnEn.ok && hnEn.data.payload.locale).toBe('en');
    expect(bad.ok && bad.data.payload.locale).toBe('de');
  });

  it('validates WhatsApp join requests and statuses', () => {
    expect(validateWhatsappRequestPayload({ name: '', phone: '+49170123456' }).ok).toBe(false);
    expect(validateWhatsappRequestPayload({ name: 'Max', phone: '123' }).ok).toBe(false);

    const ok = validateWhatsappRequestPayload({
      name: 'Max Mustermann',
      phone: '+49 170 1234567',
      club: 'WCS Hannover / Novice',
      note: 'Freue mich!',
    });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.data.id.startsWith('wa-')).toBe(true);
      expect(ok.data.clubLevel).toBe('WCS Hannover / Novice');
    }

    expect(validateWhatsappStatus('eingeladen')).toBe('eingeladen');
    expect(validateWhatsappStatus('unknown')).toBeNull();
    expect(parseWhatsappRequestRow({ id: 'wa-1', status: 'bad', name: 'A', phone: '123456' }).status).toBe(
      'offen',
    );
  });

  it('preserves valid Google Maps metadata and drops invalid mapsUrl or coordinates', () => {
    const valid = validateEventSubmissionPayload({
      title: 'Social Night',
      date: '2027-02-01',
      location: 'Tanzhaus, Lister Meile 12, 30161 Hannover',
      mapsUrl: 'https://maps.app.goo.gl/AbCdEf123',
      lat: 52.3712345,
      lng: 9.7381234,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.payload.mapsUrl).toBe('https://maps.app.goo.gl/AbCdEf123');
      expect(valid.data.payload.lat).toBe(52.371235);
      expect(valid.data.payload.lng).toBe(9.738123);
    }

    const invalid = validateEventSubmissionPayload({
      title: 'Social Night 2',
      date: '2027-02-01',
      location: 'Hannover',
      mapsUrl: 'https://evil.example.com/maps/place/Test',
      lat: 999,
      lng: 9.73,
    });
    expect(invalid.ok).toBe(true);
    if (invalid.ok) {
      expect(invalid.data.payload.mapsUrl).toBeUndefined();
      expect(invalid.data.payload.lat).toBeUndefined();
      expect(invalid.data.payload.lng).toBeUndefined();
    }
  });
});
