import { beforeEach, describe, expect, it } from 'vitest';
import {
  applyAutoVerification,
  checkAdminAccess,
  clearAccessJwksCache,
  parseAccessConfig,
  generateEventSlugId,
  normalizeAdminEventInput,
  parseSubmissionRow,
  resolveApprovedSubmissionStatus,
  resolveStableEventSlugForUpsert,
  validateSubmissionAction,
} from './d1Admin';

describe('Cloudflare D1 admin helpers', () => {
  describe('Cloudflare Access JWT-Prüfung', () => {
    const TEAM = 'test-team.cloudflareaccess.com';
    const AUD = 'aud-tag-123';
    const config = { teamDomain: TEAM, audiences: [AUD] };
    const nowSec = Math.floor(Date.now() / 1000);

    function b64url(input: string | Uint8Array): string {
      const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
      let binary = '';
      for (const b of bytes) binary += String.fromCharCode(b);
      return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }

    async function makeKeys(kid: string) {
      const pair = (await crypto.subtle.generateKey(
        {
          name: 'RSASSA-PKCS1-v1_5',
          modulusLength: 2048,
          publicExponent: new Uint8Array([1, 0, 1]),
          hash: 'SHA-256',
        },
        true,
        ['sign', 'verify'],
      )) as CryptoKeyPair;
      const jwk = (await crypto.subtle.exportKey('jwk', pair.publicKey)) as JsonWebKey;
      return { privateKey: pair.privateKey, jwks: { keys: [{ ...jwk, kid, alg: 'RS256', use: 'sig' }] } };
    }

    async function sign(
      privateKey: CryptoKey,
      kid: string,
      claims: Record<string, unknown>,
    ): Promise<string> {
      const head = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
      const body = b64url(JSON.stringify(claims));
      const sig = await crypto.subtle.sign(
        'RSASSA-PKCS1-v1_5',
        privateKey,
        new TextEncoder().encode(`${head}.${body}`),
      );
      return `${head}.${body}.${b64url(new Uint8Array(sig))}`;
    }

    const goodClaims = {
      email: 'admin@example.org',
      iss: `https://${TEAM}`,
      aud: [AUD],
      exp: nowSec + 3600,
    };

    function fetchWith(jwks: unknown): typeof fetch {
      return (async () => new Response(JSON.stringify(jwks), { status: 200 })) as typeof fetch;
    }

    beforeEach(() => clearAccessJwksCache());

    it('akzeptiert ein korrekt signiertes Token (Header und Cookie) und liest die E-Mail aus dem Token', async () => {
      const { privateKey, jwks } = await makeKeys('kid-1');
      const jwt = await sign(privateKey, 'kid-1', goodClaims);
      const deps = { fetchImpl: fetchWith(jwks) };

      const viaHeader = new Headers({
        'Cf-Access-Jwt-Assertion': jwt,
        'Cf-Access-Authenticated-User-Email': 'fake@evil.example',
      });
      expect(await checkAdminAccess(viaHeader, undefined, config, deps)).toEqual({
        authorized: true,
        email: 'admin@example.org',
        method: 'cloudflare-access',
      });

      const viaCookie = new Headers({ Cookie: `x=1; CF_Authorization=${jwt}` });
      expect((await checkAdminAccess(viaCookie, undefined, config, deps)).authorized).toBe(true);
    });

    it('lehnt gefälschte Header, unsignierte und manipulierte Tokens ab', async () => {
      const { privateKey, jwks } = await makeKeys('kid-1');
      const jwt = await sign(privateKey, 'kid-1', goodClaims);
      const deps = { fetchImpl: fetchWith(jwks) };

      // Die frühere Lücke: beliebiger Text im JWT-Header + E-Mail-Header
      const forged = new Headers({
        'Cf-Access-Authenticated-User-Email': 'admin@example.org',
        'Cf-Access-Jwt-Assertion': 'header.payload.sig',
      });
      expect((await checkAdminAccess(forged, undefined, config, deps)).authorized).toBe(false);

      // Unsigniert mit plausiblem Payload
      const unsigned = `${b64url('{"alg":"RS256","kid":"kid-1"}')}.${b64url(JSON.stringify(goodClaims))}.AAAA`;
      expect(
        (await checkAdminAccess(new Headers({ 'Cf-Access-Jwt-Assertion': unsigned }), undefined, config, deps))
          .authorized,
      ).toBe(false);

      // Payload nachträglich ausgetauscht (Signatur passt nicht mehr)
      const [h, , s] = jwt.split('.');
      const tampered = `${h}.${b64url(JSON.stringify({ ...goodClaims, email: 'other@example.org' }))}.${s}`;
      expect(
        (await checkAdminAccess(new Headers({ 'Cf-Access-Jwt-Assertion': tampered }), undefined, config, deps))
          .authorized,
      ).toBe(false);
    });

    it('prüft Audience, Aussteller, Ablauf, Schlüssel und Konfiguration', async () => {
      const { privateKey, jwks } = await makeKeys('kid-1');
      const other = await makeKeys('kid-1');
      const deps = { fetchImpl: fetchWith(jwks) };
      const check = async (claims: Record<string, unknown>, key = privateKey, cfg: typeof config | null = config) =>
        (
          await checkAdminAccess(
            new Headers({ 'Cf-Access-Jwt-Assertion': await sign(key, 'kid-1', claims) }),
            undefined,
            cfg,
            deps,
          )
        ).authorized;

      expect(await check(goodClaims)).toBe(true);
      expect(await check({ ...goodClaims, aud: ['anderer-tag'] })).toBe(false);
      expect(await check({ ...goodClaims, iss: 'https://evil.cloudflareaccess.com' })).toBe(false);
      expect(await check({ ...goodClaims, exp: nowSec - 60 })).toBe(false);
      expect(await check({ ...goodClaims, email: '' })).toBe(false);
      expect(await check(goodClaims, other.privateKey)).toBe(false); // falscher Schlüssel
      expect(await check(goodClaims, privateKey, null)).toBe(false); // keine Konfiguration → fail-closed
    });

    it('parseAccessConfig akzeptiert nur gültige Team-Domains mit AUD', () => {
      expect(parseAccessConfig('https://Team-X.cloudflareaccess.com/', ' a , b ')).toEqual({
        teamDomain: 'team-x.cloudflareaccess.com',
        audiences: ['a', 'b'],
      });
      expect(parseAccessConfig('evil.example.com', 'a')).toBeNull();
      expect(parseAccessConfig('team.cloudflareaccess.com', '')).toBeNull();
      expect(parseAccessConfig(undefined, undefined)).toBeNull();
    });
  });

  it('prüft den Bearer-Token fail-closed', async () => {
    expect((await checkAdminAccess(new Headers())).authorized).toBe(false);
    const bearerHeaders = new Headers({ Authorization: 'Bearer secret-123' });
    expect((await checkAdminAccess(bearerHeaders, 'wrong-token')).authorized).toBe(false);
    expect((await checkAdminAccess(bearerHeaders)).authorized).toBe(false);
    expect(await checkAdminAccess(bearerHeaders, 'secret-123')).toEqual({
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
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '20.12.2026', kategorie: 'party', ort: 'Hannover' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '2027-01-15', kategorie: 'unbekannt', ort: 'Hannover' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '2027-01-15', kategorie: '', ort: 'Hannover' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '2027-01-15', kategorie: 'party', ort: '' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '', kategorie: 'party', ort: 'Hannover' }).ok).toBe(false);
    expect(normalizeAdminEventInput({ titel: 'Test', datum: '2027-01-15', kategorie: 'party', ort: 'Hannover', status: 'kaputt' }).ok).toBe(false);
    expect(
      normalizeAdminEventInput({ titel: 'Test', datum: '2027-01-15', kategorie: 'party', ort: 'Hannover' }, { requireExistingId: true }).ok,
    ).toBe(false);

    // Wiederkehrendes Event ohne festes Datum bleibt gültig
    expect(
      normalizeAdminEventInput({
        titel: 'Weekly Social',
        kategorie: 'party',
        ort: 'Hannover',
        wiederholung: 'Dienstags',
        status: 'aktiv',
      }).ok,
    ).toBe(true);

    // Archiv-Datensatz ohne Ort/Datum bleibt gültig
    expect(
      normalizeAdminEventInput({
        titel: 'Alt-Event',
        kategorie: 'party',
        status: 'archiv',
      }).ok,
    ).toBe(true);

    const valid = normalizeAdminEventInput({
      titel: 'Hannover Social Pilot',
      datum: '2027-01-15',
      kategorie: 'party',
      ort: 'Hannover',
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

  it('normalizes inklParty and strips generic ticketStatus placeholders (#3)', () => {
    const base = {
      titel: 'Test Weekender',
      kategorie: 'workshop',
      datum: '2027-02-12',
      ort: 'Ljubljana',
    };

    const resInvalid = normalizeAdminEventInput({
      ...base,
      inklParty: 'true',
      ticketStatus: 'verfuegbar',
    });
    expect(resInvalid.ok).toBe(true);
    if (resInvalid.ok) {
      expect(resInvalid.row.inkl_party).toBe('');
      expect(resInvalid.row.ticket_status).toBe('');
    }

    const resValid = normalizeAdminEventInput({
      ...base,
      inklParty: ' Offen ',
      ticketStatus: 'Early Bird bis 31.12.2026',
    });
    expect(resValid.ok).toBe(true);
    if (resValid.ok) {
      expect(resValid.row.inkl_party).toBe('offen');
      expect(resValid.row.ticket_status).toBe('Early Bird bis 31.12.2026');
    }

    const resOpenPlaceholder = normalizeAdminEventInput({
      ...base,
      inklParty: 'teilnehmer',
      ticketStatus: 'offen',
    });
    expect(resOpenPlaceholder.ok).toBe(true);
    if (resOpenPlaceholder.ok) {
      expect(resOpenPlaceholder.row.inkl_party).toBe('teilnehmer');
      expect(resOpenPlaceholder.row.ticket_status).toBe('');
    }
  });

  it('validates explicit slug and resolves stable slugs across create, edit, and rename', () => {
    const bad = normalizeAdminEventInput({
      titel: 'Test Event',
      kategorie: 'party',
      datum: '2027-05-01',
      ort: 'Hannover',
      slug: 'invalid slug!!',
    });
    expect(bad.ok).toBe(false);

    const created = normalizeAdminEventInput({
      id: 'ev-new-1',
      titel: 'Spring Swing',
      kategorie: 'party',
      datum: '2027-05-01',
      ort: 'Hannover',
      region: 'hannover',
      regionLabel: 'Hannover',
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Create freezes computed slug
    const onCreate = resolveStableEventSlugForUpsert(null, created.row, '');
    expect(onCreate.slug).toMatch(/^2027-05-01-spring-swing-hannover-[a-z0-9]+$/);
    expect(onCreate.forceSlugUpdate).toBe(false);
    expect(onCreate.redirect).toBeNull();

    // Edit on legacy pre-backfill row (existing.slug === '') freezes OLD computed URL
    const legacyExisting = {
      id: 'ev-new-1',
      titel: 'Old Spring Swing',
      kategorie: 'party',
      datum: '2027-05-02',
      region: 'hannover',
      region_label: 'Hannover',
      slug: '',
    };
    const onEditLegacy = resolveStableEventSlugForUpsert(legacyExisting, created.row, '');
    expect(onEditLegacy.slug).toMatch(/^2027-05-02-old-spring-swing-hannover-[a-z0-9]+$/);
    expect(onEditLegacy.forceSlugUpdate).toBe(false);
    expect(onEditLegacy.redirect).toBeNull();

    // Explicit rename overrides slug and returns redirect record
    const existingWithSlug = { ...legacyExisting, slug: onEditLegacy.slug };
    const onRename = resolveStableEventSlugForUpsert(
      existingWithSlug,
      created.row,
      '2027-05-01-spring-swing-hannover-custom1',
    );
    expect(onRename.slug).toBe('2027-05-01-spring-swing-hannover-custom1');
    expect(onRename.forceSlugUpdate).toBe(true);
    expect(onRename.redirect).toEqual({
      oldSlug: onEditLegacy.slug,
      newSlug: '2027-05-01-spring-swing-hannover-custom1',
      eventId: 'ev-new-1',
    });
  });
  describe('applyAutoVerification (Automations-Neuanlagen)', () => {
    const base = (extra: Record<string, unknown> = {}) => {
      const res = normalizeAdminEventInput({ titel: 'Test Social', datum: '2027-02-01', kategorie: 'party', ort: 'Hannover', ...extra });
      if (!res.ok) throw new Error(res.error);
      return res.row;
    };

    it('setzt Prüfdatum + ok bei Neuanlage mit Lauf-ID', () => {
      const row = applyAutoVerification(base(), { isCreate: true, runId: 'run-1', today: '2027-01-01' });
      expect(row.last_verified_at).toBe('2027-01-01');
      expect(row.verify_status).toBe('ok');
    });

    it('lässt manuelle Einträge (ohne Lauf-ID) und Updates unberührt', () => {
      expect(applyAutoVerification(base(), { isCreate: true, runId: null, today: '2027-01-01' }).last_verified_at).toBeFalsy();
      expect(applyAutoVerification(base(), { isCreate: false, runId: 'run-1', today: '2027-01-01' }).last_verified_at).toBeFalsy();
    });

    it('überschreibt keine gesetzten Werte', () => {
      const row = applyAutoVerification(
        base({ lastVerifiedAt: '2026-12-20', verifyStatus: 'ok' }),
        { isCreate: true, runId: 'run-1', today: '2027-01-01' },
      );
      expect(row.last_verified_at).toBe('2026-12-20');
    });
  });
});
