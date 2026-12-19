import { describe, expect, it } from 'vitest';
import {
  checkAdminAccess,
  generateEventSlugId,
  normalizeAdminEventInput,
  parseSubmissionRow,
  resolveApprovedSubmissionStatus,
  validateSubmissionAction,
} from './d1Admin';

describe('Cloudflare D1 admin helpers', () => {
  it('enforces fail-closed auth checks', () => {
    expect(checkAdminAccess(new Headers()).authorized).toBe(false);

    // Partial Access headers must NOT authorize
    const emailOnly = new Headers({ 'Cf-Access-Authenticated-User-Email': 'admin@sugarpush.dance' });
    expect(checkAdminAccess(emailOnly).authorized).toBe(false);

    // Complete Cloudflare Access headers authorize
    const fullAccess = new Headers({
      'Cf-Access-Authenticated-User-Email': 'admin@sugarpush.dance',
      'Cf-Access-Jwt-Assertion': 'header.payload.sig',
    });
    expect(checkAdminAccess(fullAccess)).toEqual({
      authorized: true,
      email: 'admin@sugarpush.dance',
      method: 'cloudflare-access',
    });

    // Valid JWT in CF_Authorization cookie (without email header) authorizes
    const validPayload = btoa(
      JSON.stringify({ email: 'cookie@sugarpush.dance', exp: Math.floor(Date.now() / 1000) + 3600 }),
    )
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const cookieAccess = new Headers({
      Cookie: `other=1; CF_Authorization=hdr.${validPayload}.sig`,
    });
    expect(checkAdminAccess(cookieAccess)).toEqual({
      authorized: true,
      email: 'cookie@sugarpush.dance',
      method: 'cloudflare-access',
    });

    // Expired JWT in cookie must be rejected
    const expiredPayload = btoa(
      JSON.stringify({ email: 'cookie@sugarpush.dance', exp: Math.floor(Date.now() / 1000) - 60 }),
    )
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    const expiredCookie = new Headers({
      Cookie: `CF_Authorization=hdr.${expiredPayload}.sig`,
    });
    expect(checkAdminAccess(expiredCookie).authorized).toBe(false);

    // Optional Bearer token check
    const bearerHeaders = new Headers({ Authorization: 'Bearer secret-123' });
    expect(checkAdminAccess(bearerHeaders, 'wrong-token').authorized).toBe(false);
    expect(checkAdminAccess(bearerHeaders, 'secret-123')).toEqual({
      authorized: true,
      email: 'api-token@automation',
      method: 'bearer-token',
    });
  });

  it('generates clean URL-safe slug IDs', () => {
    expect(generateEventSlugId('Größtes WCS-Social in München!', '2026-12-20')).toBe(
      'adm-groesstes-wcs-social-in-muenchen-2026-12-20',
    );
    expect(generateEventSlugId('Regular Class', '')).toBe('adm-regular-class');
  });

  it('validates and normalizes admin event payloads', () => {
    expect(normalizeAdminEventInput({ titel: '' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '20.12.2026' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', kategorie: 'unbekannt' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', status: 'kaputt' }).ok).toBe(false);
    expect(
      normalizeAdminEventInput({ titel: 'Test' }, { requireExistingId: true }).ok,
    ).toBe(false);

    const valid = normalizeAdminEventInput({
      titel: 'Hannover Social Pilot',
      datum: '2027-01-15',
      kategorie: 'party',
      status: 'aktiv',
      countryCode: 'de',
      wsdc: false,
      pro: true,
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.row.id).toBe('adm-hannover-social-pilot-2027-01-15');
      expect(valid.row.country_code).toBe('DE');
      expect(valid.row.pro).toBe(1);
      expect(valid.row.wsdc).toBe(0);
    }
  });

  it('validates submission actions and parses submission rows safely', () => {
    expect(validateSubmissionAction('approve')).toBe('approve');
    expect(validateSubmissionAction('REJECT')).toBe('reject');
    expect(validateSubmissionAction('delete')).toBeNull();

    const parsed = parseSubmissionRow({
      id: 'sub-1',
      status: 'pending',
      titel: 'Neue Party',
      datum: '2027-02-01',
      end_datum: '',
      ort: 'Hannover',
      veranstalter: 'Club',
      payload_json: JSON.stringify({ titel: 'Neue Party', kategorie: 'party' }),
      submitted_at: '2026-12-18T22:00:00Z',
    });
    expect(parsed.status).toBe('pending');
    expect(parsed.payload.kategorie).toBe('party');

    const badJson = parseSubmissionRow({ id: 'sub-2', status: 'weird', payload_json: '{broken' });
    expect(badJson.status).toBe('pending');
    expect(badJson.payload).toEqual({});
  });

  it('uses status "manuell" when approving submissions without any URL', () => {
    expect(resolveApprovedSubmissionStatus({})).toBe('manuell');
    expect(resolveApprovedSubmissionStatus({ quelle: '  ', website: '', anmeldung: '' })).toBe(
      'manuell',
    );
    expect(resolveApprovedSubmissionStatus({ quelle: 'https://example.com/party' })).toBe('aktiv');
    expect(resolveApprovedSubmissionStatus({ website: 'https://example.com' })).toBe('aktiv');
    expect(resolveApprovedSubmissionStatus({ anmeldung: 'https://tickets.example.com' })).toBe(
      'aktiv',
    );
  });
});
