import { afterEach, describe, expect, it, vi } from 'vitest';
import { runUrlExtraction } from '../../functions/api/_extractHelpers.ts';
import {
  arrayBufferToBase64,
  buildAntigravityExtractDeepLink,
  buildGeminiFlyerPrompt,
  createEmptyEventDraft,
  extractOgImageUrl,
  extractStructuredFromHtml,
  isSafePublicHttpUrl,
  parseGeminiJsonResponse,
  validateFlyerImageInput,
} from './urlExtract.ts';

describe('urlExtract helpers', () => {
  it('allows only public http/https URLs and blocks private hosts', () => {
    expect(isSafePublicHttpUrl('https://www.example.org/event')).toBe(true);
    expect(isSafePublicHttpUrl('http://dance.de/party')).toBe(true);
    expect(isSafePublicHttpUrl('ftp://example.org/file')).toBe(false);
    expect(isSafePublicHttpUrl('http://localhost:8080/admin')).toBe(false);
    expect(isSafePublicHttpUrl('http://127.0.0.1/secret')).toBe(false);
    expect(isSafePublicHttpUrl('http://192.168.1.5/')).toBe(false);
    expect(isSafePublicHttpUrl('javascript:alert(1)')).toBe(false);
  });

  it('extracts Schema.org Event JSON-LD and falls back to OpenGraph tags', () => {
    const html = `
      <html>
        <head>
          <title>Fallback Title</title>
          <meta property="og:description" content="Fallback description." />
          <script type="application/ld+json">
            {
              "@context": "https://schema.org",
              "@type": "DanceEvent",
              "name": "WCS Friday Social",
              "startDate": "2027-03-12T20:00:00+01:00",
              "endDate": "2027-03-12T23:55:00+01:00",
              "organizer": { "@type": "Organization", "name": "SPOKUSA e.V." },
              "location": {
                "@type": "Place",
                "name": "Tanzsaal Nord",
                "address": {
                  "@type": "PostalAddress",
                  "streetAddress": "Musterstr. 1",
                  "postalCode": "30159",
                  "addressLocality": "Hannover"
                }
              },
              "offers": { "@type": "Offer", "price": "10", "priceCurrency": "EUR" },
              "description": "Offene Social Party für alle Level."
            }
          </script>
        </head>
        <body><p>Mehr Text auf der Seite.</p></body>
      </html>
    `;
    const result = extractStructuredFromHtml(html, 'https://example.org/social');
    expect(result.hasSchemaEvent).toBe(true);
    expect(result.draft.titel).toBe('WCS Friday Social');
    expect(result.draft.datum).toBe('2027-03-12');
    expect(result.draft.uhrzeit).toBe('20:00 – 23:55 Uhr');
    expect(result.draft.veranstalter).toBe('SPOKUSA e.V.');
    expect(result.draft.ort).toBe('Tanzsaal Nord, Musterstr. 1, 30159 Hannover');
    expect(result.draft.regionLabel).toBe('Hannover');
    expect(result.draft.preis).toBe('10 €');
    expect(result.draft.kategorie).toBe('party');
  });

  it('parses fenced Gemini JSON responses and preserves fallback values', () => {
    const fallback = createEmptyEventDraft('https://example.org/ws');
    fallback.ort = 'Studio A';
    const parsed = parseGeminiJsonResponse(
      '```json\n{"titel":"Spring Workshop","datum":"2027-05-01","endDatum":"2027-05-02","kategorie":"workshop","inklParty":"offen","trainer":"Max & Anna"}\n```',
      fallback,
    );
    expect(parsed).not.toBeNull();
    expect(parsed?.titel).toBe('Spring Workshop');
    expect(parsed?.datum).toBe('2027-05-01');
    expect(parsed?.endDatum).toBe('2027-05-02');
    expect(parsed?.kategorie).toBe('workshop');
    expect(parsed?.inklParty).toBe('offen');
    expect(parsed?.ort).toBe('Studio A');
    expect(parsed?.trainer).toBe('Max & Anna');
  });

  it('builds encoded Antigravity deep links for link-only submissions', () => {
    const href = buildAntigravityExtractDeepLink({
      submissionId: 'sub-42',
      url: 'https://example.org/event',
      note: 'Tolle Party',
    });
    expect(href.startsWith('antigravity://open?prompt=')).toBe(true);
    expect(decodeURIComponent(href)).toContain('sub-42');
    expect(decodeURIComponent(href)).toContain('https://example.org/event');
    expect(decodeURIComponent(href)).toContain('Tolle Party');
  });

  it('extracts and resolves safe og:image / twitter:image URLs', () => {
    const html = '<meta property="og:image" content="/assets/flyer-2027.jpg" />';
    expect(extractOgImageUrl(html, 'https://dance.example.org/events/party')).toBe(
      'https://dance.example.org/assets/flyer-2027.jpg',
    );
    const unsafeHtml = '<meta property="og:image" content="http://127.0.0.1/secret.png" />';
    expect(extractOgImageUrl(unsafeHtml, 'https://dance.example.org/')).toBe('');
  });

  it('validates flyer image data URLs and base64 payloads safely', () => {
    const sample = btoa('fake-image-bytes');
    const ok = validateFlyerImageInput({ dataUrl: `data:image/jpg;base64,${sample}` });
    expect(ok).toEqual({ ok: true, mimeType: 'image/jpeg', base64: sample });

    expect(
      validateFlyerImageInput({ mimeType: 'image/svg+xml', imageBase64: sample }).ok,
    ).toBe(false);
    expect(
      validateFlyerImageInput({ mimeType: 'image/png', imageBase64: 'not*base64!' }).ok,
    ).toBe(false);
    expect(validateFlyerImageInput({}).ok).toBe(false);
  });

  it('builds flyer Vision prompts and encodes ArrayBuffers as base64', () => {
    const prompt = buildGeminiFlyerPrompt({
      sourceUrl: 'https://example.org/party',
      note: 'WhatsApp-Flyer',
      pageText: 'Nur wenig Text',
    });
    expect(prompt).toContain('Event-Flyers');
    expect(prompt).toContain('https://example.org/party');
    expect(prompt).toContain('WhatsApp-Flyer');
    expect(prompt).toContain('Nur wenig Text');

    const bytes = new TextEncoder().encode('hello');
    expect(arrayBufferToBase64(bytes.buffer)).toBe(btoa('hello'));
  });
});

describe('runUrlExtraction direct image URLs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes supported image URLs directly to Gemini Vision', async () => {
    const fakeImage = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]).buffer;
    const fetchMock = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(
        new Response(fakeImage, {
          status: 200,
          headers: { 'Content-Type': 'image/jpeg; charset=binary' },
        }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        titel: 'Flyer Party',
                        datum: '2027-06-12',
                        kategorie: 'party',
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
      );

    const res = await runUrlExtraction({
      url: 'https://example.org/flyer.jpg',
      apiKey: 'test-key',
      model: 'gemini-3.8-flash',
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.source).toBe('gemini-vision');
      expect(res.usedGemini).toBe(true);
      expect(res.extracted.titel).toBe('Flyer Party');
      expect(res.extracted.datum).toBe('2027-06-12');
    }
  });

  it('rejects unsupported image formats like SVG', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response('<svg></svg>', {
        status: 200,
        headers: { 'Content-Type': 'image/svg+xml' },
      }),
    );

    const res = await runUrlExtraction({
      url: 'https://example.org/flyer.svg',
      apiKey: 'test-key',
      model: 'gemini-3.8-flash',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(415);
    }
  });

  it('returns 503 for direct image URLs when GEMINI_API_KEY is missing', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]).buffer, {
        status: 200,
        headers: { 'Content-Type': 'image/png' },
      }),
    );

    const res = await runUrlExtraction({
      url: 'https://example.org/flyer.png',
      apiKey: '',
      model: 'gemini-3.8-flash',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.status).toBe(503);
    }
  });

  it('respects rate limit quota for direct image URLs', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(new Uint8Array([1, 2, 3]).buffer, {
        status: 200,
        headers: { 'Content-Type': 'image/webp' },
      }),
    );

    const res = await runUrlExtraction({
      url: 'https://example.org/flyer.webp',
      apiKey: 'test-key',
      model: 'gemini-3.8-flash',
      onBeforeGemini: async () => ({ ok: false, warning: 'Limit erreicht.' }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.rateLimited).toBe(true);
      expect(res.usedGemini).toBe(false);
      expect(res.warnings).toContain('Limit erreicht.');
    }
  });
});
