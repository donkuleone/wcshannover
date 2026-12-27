import { describe, expect, it, vi } from 'vitest';
import {
  buildEventSubmissionEmail,
  buildSubmissionDecisionEmail,
  buildHeroDecisionEmail,
  buildSubmissionVerifyEmail,
  resolveMailLocale,
  buildWhatsappRequestEmail,
  resolveBrandMailMeta,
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
        sourceBrand: 'hannover',
        submitterEmail: 'melder@example.de',
        kategorie: 'kurs',
        uhrzeit: '19:30 Uhr',
        wiederholung: 'Dienstags',
        website: 'https://example.org',
        anmeldung: 'https://example.org/anmeldung',
        beschreibung: 'Tolle Party.',
      },
    });
    expect(mail.from).toBe('WCS Hannover <noreply@wcs-hannover.de>');
    expect(mail.subject).toBe('Neue WCS-Event-Meldung: Hannover Social (2027-01-15)');
    expect(mail.reviewUrl).toBe('https://www.wcs-hannover.de/admin/?tab=submissions');
    expect(mail.text).toContain('Meldeart: Regelmäßiger Kurs');
    expect(mail.text).toContain('Herkunft: WCS Hannover (wcs-hannover.de)');
    expect(mail.text).toContain('Rückmelde-E-Mail: melder@example.de');
    expect(mail.text).toContain('Wiederholung: Dienstags');
    expect(mail.text).toContain(mail.reviewUrl);
    expect(mail.text).toContain('sub-123');

    const spMail = buildEventSubmissionEmail({
      id: 'sub-124',
      titel: 'Berlin Social',
      datum: '2027-02-01',
      endDatum: '',
      ort: 'Berlin',
      veranstalter: 'WCS Berlin',
      payload: { sourceBrand: 'sugarpush' },
    });
    expect(spMail.from).toBe('Sugar Push <noreply@sugarpush.dance>');
    expect(spMail.reviewUrl).toBe('https://sugarpush.dance/admin/?tab=submissions');
  });

  it('builds brand-aware approved and rejected submitter decision emails', () => {
    expect(resolveBrandMailMeta('hannover').from).toBe('WCS Hannover <noreply@wcs-hannover.de>');
    expect(resolveBrandMailMeta('sugarpush').from).toBe('Sugar Push <noreply@sugarpush.dance>');

    const approved = buildSubmissionDecisionEmail({
      decision: 'approved',
      titel: 'Hannover Friday Social',
      eventUrl: 'https://www.wcs-hannover.de/events/2027-01-15-hannover-friday-social-abc123/',
      sourceBrand: 'hannover',
    });
    expect(approved.from).toBe('WCS Hannover <noreply@wcs-hannover.de>');
    expect(approved.subject).toContain('Freigegeben: Hannover Friday Social (WCS Hannover)');
    expect(approved.text).toContain(
      'https://www.wcs-hannover.de/events/2027-01-15-hannover-friday-social-abc123/',
    );

    const rejected = buildSubmissionDecisionEmail({
      decision: 'rejected',
      titel: 'Unvollständiger Link',
      reviewNote: 'Bitte Datum und Ort ergänzen.',
      sourceBrand: 'sugarpush',
      locale: 'de',
    });
    expect(rejected.from).toBe('Sugar Push <noreply@sugarpush.dance>');
    expect(rejected.subject).toContain('Rückmeldung zu deiner Meldung: Unvollständiger Link (Sugar Push)');
    expect(rejected.text).toContain('Bitte Datum und Ort ergänzen.');
  });

  it('localizes submitter emails: explicit locale wins, otherwise brand default (Sugar Push EN, Hannover DE)', () => {
    expect(resolveMailLocale('en', 'hannover')).toBe('en');
    expect(resolveMailLocale('de', 'sugarpush')).toBe('de');
    expect(resolveMailLocale(undefined, 'sugarpush')).toBe('en');
    expect(resolveMailLocale('xx', 'hannover')).toBe('de');

    const approvedEn = buildSubmissionDecisionEmail({
      decision: 'approved',
      titel: 'Berlin Social',
      eventUrl: 'https://sugarpush.dance/events/berlin-social/',
      editActionLinks: {
        editUrl: 'https://sugarpush.dance/melden/#edit=abc',
        soldOutUrl: 'https://sugarpush.dance/melden/#edit=abc&action=sold_out',
        waitlistUrl: 'https://sugarpush.dance/melden/#edit=abc&action=waitlist',
        cancelledUrl: 'https://sugarpush.dance/melden/#edit=abc&action=cancelled',
      },
      sourceBrand: 'sugarpush',
    });
    expect(approvedEn.subject).toBe('Approved: Berlin Social (Sugar Push)');
    expect(approvedEn.text).toContain('has been reviewed and published on Sugar Push');
    expect(approvedEn.text).toContain('Update your event yourself later (no account needed):');
    expect(approvedEn.text).toContain('https://sugarpush.dance/melden/#edit=abc');
    expect(approvedEn.text).toContain('https://sugarpush.dance/melden/#edit=abc&action=sold_out');
    expect(approvedEn.text).not.toMatch(/Hallo|Freigegeben|Viele Grüße/);

    const rejectedEn = buildSubmissionDecisionEmail({
      decision: 'rejected',
      titel: 'Unclear link',
      reviewNote: 'Please add date and place.',
      sourceBrand: 'sugarpush',
      locale: 'en',
    });
    expect(rejectedEn.subject).toBe('Feedback on your submission: Unclear link (Sugar Push)');
    expect(rejectedEn.text).toContain('Reason / note: Please add date and place.');

    // Englisch auch auf wcs-hannover.de (Seitensprache EN)
    const approvedHannoverEn = buildSubmissionDecisionEmail({
      decision: 'approved',
      titel: 'Friday Social',
      sourceBrand: 'hannover',
      locale: 'en',
    });
    expect(approvedHannoverEn.subject).toBe('Approved: Friday Social (WCS Hannover)');
    expect(approvedHannoverEn.from).toBe('WCS Hannover <noreply@wcs-hannover.de>');
  });

  it('builds Community Hero decision emails (DE/EN, brand + locale aware)', () => {
    const approvedDe = buildHeroDecisionEmail({
      decision: 'approved',
      name: 'Lisa',
      editUrl: 'https://www.wcs-hannover.de/melden/#edit=hero123',
      sourceBrand: 'hannover',
    });
    expect(approvedDe.subject).toBe('🦸 Willkommen, Community Hero! (WCS Hannover)');
    expect(approvedDe.text).toContain('Hallo Lisa,');
    expect(approvedDe.text).toContain('gehen ab sofort direkt live');
    expect(approvedDe.text).toContain('https://www.wcs-hannover.de/melden/#edit=hero123');

    const approvedEn = buildHeroDecisionEmail({ decision: 'approved', name: 'Sam', sourceBrand: 'sugarpush', note: 'Thanks for the flyers!' });
    expect(approvedEn.subject).toBe('🦸 Welcome, Community Hero! (Sugar Push)');
    expect(approvedEn.text).toContain('Hi Sam,');
    expect(approvedEn.text).toContain('A personal note: Thanks for the flyers!');
    expect(approvedEn.text).not.toMatch(/Hallo|Willkommen/);

    const rejectedEn = buildHeroDecisionEmail({ decision: 'rejected', name: '', sourceBrand: 'hannover', locale: 'en' });
    expect(rejectedEn.subject).toBe('About your Community Hero request (WCS Hannover)');
    expect(rejectedEn.text).toContain('apply again');

    const rejectedDe = buildHeroDecisionEmail({ decision: 'rejected', name: 'Lisa', sourceBrand: 'sugarpush', locale: 'de' });
    expect(rejectedDe.subject).toBe('Zu deiner Community-Hero-Anfrage (Sugar Push)');
  });

  it('builds the Community Hero confirmation email (DE/EN/FR/PL) with the verify link', () => {
    const de = buildSubmissionVerifyEmail({ titel: 'Friday Social', verifyUrl: 'https://www.wcs-hannover.de/melden/#verify=abc', sourceBrand: 'hannover' });
    expect(de.subject).toBe('Bitte bestätigen, damit es live geht: Friday Social (WCS Hannover)');
    expect(de.text).toContain('https://www.wcs-hannover.de/melden/#verify=abc');
    expect(de.text).toContain('48 Stunden');
    const en = buildSubmissionVerifyEmail({ titel: 'Friday Social', verifyUrl: 'https://sugarpush.dance/submit/#verify=abc', sourceBrand: 'sugarpush' });
    expect(en.subject).toBe('Please confirm to publish: Friday Social (Sugar Push)');
    expect(en.text).toContain('valid for 48 hours');
    expect(en.text).not.toMatch(/Hallo|Bitte/);
    const fr = buildSubmissionVerifyEmail({ titel: 'Friday Social', verifyUrl: 'https://sugarpush.dance/submit/#verify=abc', sourceBrand: 'sugarpush', locale: 'fr' });
    expect(fr.subject).toBe('Merci de confirmer pour publier : Friday Social (Sugar Push)');
    expect(fr.text).toContain('48 heures');
    expect(fr.html).toContain('Confirmer et publier');
    const pl = buildSubmissionVerifyEmail({ titel: 'Friday Social', verifyUrl: 'https://sugarpush.dance/submit/#verify=abc', sourceBrand: 'sugarpush', locale: 'pl' });
    expect(pl.subject).toBe('Potwierdź publikację: Friday Social (Sugar Push)');
    expect(pl.text).toContain('48 godzin');
    expect(pl.html).toContain('Potwierdź i opublikuj');
    expect(de.html).toContain('href="https://www.wcs-hannover.de/melden/#verify=abc"');
    expect(en.html).toContain('Confirm and publish');
  });

  it('escapes untrusted text in HTML decision emails and keeps action buttons clean', () => {
    const mail = buildSubmissionDecisionEmail({
      decision: 'approved',
      titel: '<script>alert(1)</script> Swing',
      eventUrl: 'https://sugarpush.dance/events/swing/',
      editActionLinks: {
        editUrl: 'https://sugarpush.dance/melden/#edit=tok123',
        soldOutUrl: 'https://sugarpush.dance/melden/#edit=tok123&action=sold_out',
        waitlistUrl: 'https://sugarpush.dance/melden/#edit=tok123&action=waitlist',
        cancelledUrl: 'https://sugarpush.dance/melden/#edit=tok123&action=cancelled',
      },
      sourceBrand: 'sugarpush',
      locale: 'en',
    });
    expect(mail.html).toBeDefined();
    expect(mail.html).not.toContain('<script>');
    expect(mail.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(mail.html).toContain('Sold out');
    expect(mail.html).toContain('Waitlist');
    expect(mail.html).toContain('Cancel event');
    expect(mail.html).toContain('href="https://sugarpush.dance/melden/#edit=tok123&amp;action=sold_out"');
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
    expect(mail.reviewUrl).toBe('https://www.wcs-hannover.de/admin/?tab=whatsapp');
    expect(mail.text).toContain(mail.reviewUrl);
    expect(mail.text).toContain('wa-456');
  });

  it('handles Resend API success, reply_to, and failures gracefully', async () => {
    const okFetch = vi.fn(async () => new Response('{"id":"m1"}', { status: 200 })) as unknown as typeof fetch;
    expect(
      await sendResendEmail(
        {
          apiKey: 're_test',
          from: 'WCS Hannover <noreply@sugarpush.dance>',
          to: 'user@example.com',
          subject: 'Test',
          text: 'Body',
          html: '<p>Body</p>',
          replyTo: 'reply@example.com',
        },
        okFetch,
      ),
    ).toBe(true);
    const callBody = JSON.parse(String((okFetch as unknown as ReturnType<typeof vi.fn>).mock.calls[0][1].body));
    expect(callBody.reply_to).toBe('reply@example.com');
    expect(callBody.html).toBe('<p>Body</p>');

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
