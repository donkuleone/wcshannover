import { describe, expect, it } from 'vitest';
import {
  buildAuthorTrustList,
  countApprovedFirstSubmissions,
  emailDomainMatchesWebsite,
  evaluateTrust,
  hasPendingSuffix,
  introducesNewUrl,
  normalizeEmailForTrust,
  planEditApplication,
  registrableDomain,
  stripPendingSuffix,
  suggestTrustedDomains,
  withPendingSuffix,
} from './editTrust.ts';
import type { EventDiffEntry } from './editTokens.ts';

const d = (field: EventDiffEntry['field'], before: string, after: string): EventDiffEntry => ({
  field,
  label: field,
  before,
  after,
});

describe('editTrust', () => {
  it('normalizes gmail aliases only', () => {
    expect(normalizeEmailForTrust(' Max.Muster+tag@Gmail.com ')).toBe('maxmuster@gmail.com');
    expect(normalizeEmailForTrust('Max.Muster@web.de')).toBe('max.muster@web.de');
  });

  it('matches mail domain to event website but never for freemail/social', () => {
    expect(emailDomainMatchesWebsite('info@kressler.de', 'https://www.kressler.de/events')).toBe(true);
    expect(emailDomainMatchesWebsite('info@mail.kressler.de', 'https://kressler.de')).toBe(true);
    expect(emailDomainMatchesWebsite('max@gmail.com', 'https://gmail.com')).toBe(false);
    expect(emailDomainMatchesWebsite('max@facebook.com', 'https://www.facebook.com/x')).toBe(false);
    expect(emailDomainMatchesWebsite('info@x.de', 'https://kressler.de')).toBe(false);
    expect(registrableDomain('www.foo.co.uk')).toBe('foo.co.uk');
  });

  it('counts distinct approved first submissions per sender, ignoring edits', () => {
    const rows = [
      { payload: { submitterEmail: 'A@x.de' }, publishedEventId: 'e1' },
      { payload: { submitterEmail: 'a@x.de' }, publishedEventId: 'e1' },
      { payload: { submitterEmail: 'a@x.de' }, publishedEventId: 'e2' },
      { payload: { submitterEmail: 'a@x.de', isEdit: true }, publishedEventId: 'e3' },
      { payload: { submitterEmail: 'b@x.de' }, publishedEventId: 'e4' },
      { payload: { submitterEmail: 'a@x.de' }, publishedEventId: '' },
    ];
    expect(countApprovedFirstSubmissions(rows, 'a@x.de')).toBe(2);
  });

  it('evaluates trust: blocklist > whitelist > domain > count', () => {
    const base = { email: 'a@gmail.com', eventWebsite: '', approvedCount: 0 };
    expect(evaluateTrust({ ...base, listed: 'blocked', approvedCount: 99 }).blocked).toBe(true);
    expect(evaluateTrust({ ...base, listed: 'trusted' }).reason).toBe('whitelist');
    expect(evaluateTrust({ ...base, email: 'x@kressler.de', eventWebsite: 'https://kressler.de' }).reason).toBe('domain');
    expect(evaluateTrust({ ...base, approvedCount: 4 }).trusted).toBe(false);
    expect(evaluateTrust({ ...base, approvedCount: 5 })).toMatchObject({ trusted: true, reason: 'approved_count' });
    expect(evaluateTrust({ ...base, email: '' }).trusted).toBe(false);
  });

  it('plans tier A live for everyone (incl. date shifts), tier B only for trusted, tier C always review', () => {
    const diff = [
      d('uhrzeit', '20:00', '21:00'),
      d('ticket_status', '', 'Ausverkauft'),
      d('datum', '2026-12-20', '2026-12-27'),
      d('endDatum', '2026-12-20', '2026-12-27'),
      d('preis', '10 €', '12 €'),
      d('website', 'https://a.de', 'https://b.de'),
    ];
    const untrusted = planEditApplication({ diff, quickAction: 'none', trust: { trusted: false, blocked: false } });
    expect(untrusted.live.map((e) => e.field)).toEqual(['uhrzeit', 'ticket_status', 'datum', 'endDatum']);
    expect(untrusted.review.map((e) => e.field)).toEqual(['preis', 'website']);

    const trusted = planEditApplication({ diff, quickAction: 'none', trust: { trusted: true, blocked: false } });
    expect(trusted.live.map((e) => e.field)).toEqual(['uhrzeit', 'ticket_status', 'datum', 'endDatum', 'preis']);
    expect(trusted.review.map((e) => e.field)).toEqual(['website']);
  });

  it('marks cancellation as pending for untrusted senders only', () => {
    const diff = [d('ticket_status', '', 'Abgesagt')];
    const u = planEditApplication({ diff, quickAction: 'cancelled', trust: { trusted: false, blocked: false } });
    expect(u.cancellationPending).toBe(true);
    expect(u.live[0].after).toBe('Abgesagt (wird geprüft)');
    const t = planEditApplication({ diff, quickAction: 'cancelled', trust: { trusted: true, blocked: false } });
    expect(t.cancellationPending).toBe(false);
    expect(t.live[0].after).toBe('Abgesagt');
  });

  it('archives live only for trusted senders; blocked/rate-limited go to review', () => {
    const diff = [d('uhrzeit', '1', '2')];
    expect(planEditApplication({ diff: [], quickAction: 'delete_request', trust: { trusted: true, blocked: false } }).liveArchive).toBe(true);
    const un = planEditApplication({ diff: [], quickAction: 'delete_request', trust: { trusted: false, blocked: false } });
    expect(un.liveArchive).toBe(false);
    expect(un.reviewArchive).toBe(true);
    const blocked = planEditApplication({ diff, quickAction: 'none', trust: { trusted: true, blocked: true } });
    expect(blocked.live).toHaveLength(0);
    const limited = planEditApplication({ diff, quickAction: 'none', trust: { trusted: true, blocked: false }, rateLimited: true });
    expect(limited.live).toHaveLength(0);
    expect(limited.review).toHaveLength(1);
  });

  it('sends newly introduced URLs in free text to review', () => {
    expect(introducesNewUrl('Tolle Party', 'Tolle Party, mehr auf https://evil.example')).toBe(true);
    expect(introducesNewUrl('siehe www.a.de', 'siehe www.a.de und mehr')).toBe(false);
    const plan = planEditApplication({
      diff: [d('beschreibung', 'Party', 'Party! Tickets: bit.ly/x www.spam.de')],
      quickAction: 'none',
      trust: { trusted: true, blocked: false },
    });
    expect(plan.live).toHaveLength(0);
    expect(plan.review).toHaveLength(1);
  });

  it('builds an author list with effective trust and explicit decisions', () => {
    const submissions = [
      { payload: { submitterEmail: 'Lisa@Gmail.com' }, publishedEventId: 'e1', reviewedAt: '2026-12-02' },
      { payload: { submitterEmail: 'info@kressler.de' }, publishedEventId: 'e2', reviewedAt: '2026-12-01' },
      { payload: { submitterEmail: 'x@web.de', isEdit: true }, publishedEventId: 'e3', reviewedAt: '2026-12-03' },
      { payload: { submitterEmail: 'bob@web.de' }, publishedEventId: 'e4', reviewedAt: '2026-11-01' },
    ];
    const events = [
      { id: 'e1', titel: 'Social', website: '' },
      { id: 'e2', titel: 'Kurs', website: 'https://kressler.de' },
      { id: 'e4', titel: 'Party', website: '' },
    ];
    const list = buildAuthorTrustList({
      submissions,
      events,
      senders: [{ type: 'email', value: 'bob@web.de', level: 'trusted' }],
    });
    expect(list.map((a) => a.email)).toEqual(['lisa@gmail.com', 'info@kressler.de', 'bob@web.de']);
    expect(list[0]).toMatchObject({ trusted: false, explicit: null, reason: 'none', eventCount: 1 });
    expect(list[1]).toMatchObject({ trusted: true, reason: 'domain' });
    expect(list[2]).toMatchObject({ trusted: true, reason: 'whitelist', explicit: 'trusted' });

    const blocked = buildAuthorTrustList({
      submissions,
      events,
      senders: [{ type: 'email', value: 'info@kressler.de', level: 'blocked' }],
    });
    expect(blocked.find((a) => a.email === 'info@kressler.de')).toMatchObject({
      trusted: false,
      blocked: true,
      explicit: 'blocked',
    });
  });

  it('always routes phishing suspicion to review, even for trusted senders, and marks it', () => {
    const diff = [
      d('beschreibung', 'Party', 'Party, Tickets: http://paypal-login.top/pay'),
      d('ticket_status', '', 'Ausverkauft https://bit.ly/x'),
      d('uhrzeit', '20:00', '21:00'),
    ];
    const plan = planEditApplication({ diff, quickAction: 'none', trust: { trusted: true, blocked: false } });
    expect(plan.suspicious).toBe(true);
    expect(plan.live.map((e) => e.field)).toEqual(['uhrzeit']);
    expect(plan.review.map((e) => e.field)).toEqual(['beschreibung', 'ticket_status']);
    expect(plan.review[0].risk?.level).toBe('suspicious');
    expect(plan.review[0].risk?.findings[0].reasons.join(' ')).toContain('Imitiert');

    const clean = planEditApplication({
      diff: [d('website', 'https://a.de', 'https://b.de')],
      quickAction: 'none',
      trust: { trusted: true, blocked: false },
    });
    expect(clean.suspicious).toBe(false);
    expect(clean.review[0].risk).toBeUndefined();
  });

  it('Community Heroes: all tiers go live (incl. URLs/title/removal), except phishing suspicion; blocked beats hero', () => {
    const hero = { trusted: true, blocked: false, hero: true };
    const plan = planEditApplication({
      diff: [
        d('titel', 'Alt', 'Neu'),
        d('website', 'https://a.de', 'https://b.de'),
        d('beschreibung', 'Party', 'Mehr Infos auf www.neue-seite.de'),
        d('preis', '10 €', '12 €'),
        d('anmeldung', 'https://a.de/x', 'https://bit.ly/abc'),
      ],
      quickAction: 'delete_request',
      trust: hero,
    });
    expect(plan.live.map((e) => e.field)).toEqual(['titel', 'website', 'beschreibung', 'preis']);
    expect(plan.review.map((e) => e.field)).toEqual(['anmeldung']);
    expect(plan.suspicious).toBe(true);
    expect(plan.liveArchive).toBe(true);

    const blockedHero = planEditApplication({
      diff: [d('titel', 'A', 'B')],
      quickAction: 'none',
      trust: { trusted: false, blocked: true, hero: false },
    });
    expect(blockedHero.live).toHaveLength(0);

    expect(evaluateTrust({ email: 'a@x.de', eventWebsite: '', approvedCount: 0, listed: 'admin' })).toMatchObject({
      hero: true,
      trusted: true,
      reason: 'hero',
    });
    expect(evaluateTrust({ email: 'a@x.de', eventWebsite: '', approvedCount: 9, listed: 'blocked' })).toMatchObject({
      hero: false,
      blocked: true,
    });

    const list = buildAuthorTrustList({
      submissions: [{ payload: { submitterEmail: 'lisa@x.de' }, publishedEventId: 'e1', reviewedAt: '2026-12-01' }],
      events: [{ id: 'e1', titel: 'Social' }],
      senders: [{ type: 'email', value: 'lisa@x.de', level: 'admin' }],
    });
    expect(list[0]).toMatchObject({ explicit: 'admin', hero: true, trusted: true, reason: 'hero' });
  });

  it('handles pending suffix helpers', () => {
    expect(withPendingSuffix('Abgesagt')).toBe('Abgesagt (wird geprüft)');
    expect(withPendingSuffix('Abgesagt (wird geprüft)')).toBe('Abgesagt (wird geprüft)');
    expect(hasPendingSuffix('Abgesagt (wird geprüft)')).toBe(true);
    expect(stripPendingSuffix('Abgesagt (wird geprüft)')).toBe('Abgesagt');
  });

  it('suggests organizer domains without freemail/social platforms', () => {
    const suggestions = suggestTrustedDomains(
      [
        { veranstalter: 'Kressler', website: 'https://www.kressler.de/a' },
        { veranstalter: 'Kressler', website: 'https://kressler.de/b' },
        { veranstalter: 'FB', website: 'https://facebook.com/x' },
        { veranstalter: 'Dance Dates', website: 'https://dance-dates.de' },
        { veranstalter: 'Known', website: 'https://known.de' },
      ],
      ['known.de'],
    );
    expect(suggestions).toEqual([
      { domain: 'kressler.de', veranstalter: ['Kressler'], eventCount: 2 },
      { domain: 'dance-dates.de', veranstalter: ['Dance Dates'], eventCount: 1 },
    ]);
  });
});
