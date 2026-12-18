import { describe, expect, it } from 'vitest';
import {
  parseWhatsappRequestRow,
  validateEventSubmissionPayload,
  validateWhatsappRequestPayload,
  validateWhatsappStatus,
} from './d1Submit';

describe('Cloudflare D1 public submission helpers', () => {
  it('validates event submission payloads and deduplicates fallback url', () => {
    expect(validateEventSubmissionPayload({ title: '' }).ok).toBe(false);
    expect(validateEventSubmissionPayload({ title: 'Test', date: '18.12.2026' }).ok).toBe(false);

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
});
