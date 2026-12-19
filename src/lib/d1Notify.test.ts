import { describe, expect, it, vi } from 'vitest';
import {
  buildEventSubmissionEmail,
  buildWhatsappRequestEmail,
  sendResendEmail,
} from './d1Notify';

describe('Cloudflare D1 email notifications', () => {
  it('builds event submission email with direct review link', () => {
    const mail = buildEventSubmissionEmail({
      id: 'sub-123',
      titel: 'Hannover Social',
      datum: '2027-01-15',
      endDatum: '2027-01-16',
      ort: 'Tanzschule Hannover',
      veranstalter: 'WCS Hannover',
      payload: {
        mode: 'kurs',
        kategorie: 'kurs',
        uhrzeit: '19:30 Uhr',
        wiederholung: 'Dienstags',
        website: 'https://example.org',
        anmeldung: 'https://example.org/anmeldung',
        beschreibung: 'Tolle Party.',
      },
    });
    expect(mail.subject).toBe('Neue WCS-Event-Meldung: Hannover Social (2027-01-15)');
    expect(mail.reviewUrl).toBe('https://sugarpush.dance/admin/?tab=submissions');
    expect(mail.text).toContain('Meldeart: Regelmäßiger Kurs');
    expect(mail.text).toContain('Wiederholung: Dienstags');
    expect(mail.text).toContain(mail.reviewUrl);
    expect(mail.text).toContain('sub-123');
  });

  it('builds WhatsApp request email with direct review link', () => {
    const mail = buildWhatsappRequestEmail({
      id: 'wa-456',
      name: 'Alex',
      phone: '+49 170 1234567',
      clubLevel: 'Novice',
      note: 'Hallo!',
    });
    expect(mail.subject).toBe('Neue WhatsApp-Anfrage: Alex');
    expect(mail.reviewUrl).toBe('https://sugarpush.dance/admin/?tab=whatsapp');
    expect(mail.text).toContain(mail.reviewUrl);
    expect(mail.text).toContain('wa-456');
  });

  it('handles Resend API success and failures gracefully', async () => {
    const okFetch = vi.fn(async () => new Response('{"id":"m1"}', { status: 200 })) as unknown as typeof fetch;
    expect(
      await sendResendEmail(
        {
          apiKey: 're_test',
          from: 'Sugar Push <noreply@sugarpush.dance>',
          to: 'admin@example.com',
          subject: 'Test',
          text: 'Body',
        },
        okFetch,
      ),
    ).toBe(true);

    const failFetch = vi.fn(async () => new Response('error', { status: 500 })) as unknown as typeof fetch;
    expect(
      await sendResendEmail(
        {
          apiKey: 're_test',
          from: 'Sugar Push <noreply@sugarpush.dance>',
          to: 'admin@example.com',
          subject: 'Test',
          text: 'Body',
        },
        failFetch,
      ),
    ).toBe(false);
  });
});
