#!/usr/bin/env node
/**
 * Weekly live Googlebot SEO sanity check for BOTH brands:
 *   - https://www.wcs-hannover.de (DE & EN)
 *   - https://sugarpush.dance (EN, DE, FR & PL)
 *
 * Checks robots.txt, sitemap.xml, canonical/HTTPS/www/trailing-slash redirects,
 * HTTP 200 on core + sampled deep pages, real 404 handling, self-canonical,
 * meta robots, OG/Twitter images, and single <h1>.
 */
const GOOGLEBOT_UA = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

const errors = [];
const fail = (brand, msg) => errors.push(`[${brand}] ${msg}`);

async function fetchManual(url) {
  return fetch(url, {
    redirect: 'manual',
    headers: { 'User-Agent': GOOGLEBOT_UA },
  });
}

async function checkRedirect(brand, url, expectedStatuses, expectedPrefix) {
  const res = await fetchManual(url);
  const loc = res.headers.get('location') || '';
  if (!expectedStatuses.includes(res.status)) {
    fail(brand, `Redirect check ${url}: expected HTTP ${expectedStatuses.join('/')}, got ${res.status} (Location: ${loc})`);
    return;
  }
  const resolvedLoc = loc ? new URL(loc, url).toString() : '';
  if (expectedPrefix && !resolvedLoc.startsWith(expectedPrefix)) {
    fail(brand, `Redirect check ${url}: expected Location starting with ${expectedPrefix}, got ${loc}`);
  }
}

async function checkHtmlPage(brand, url, expectedLang, options = {}) {
  const res = await fetchManual(url);
  if (res.status !== 200) {
    fail(brand, `Expected 200 on ${url}, got ${res.status}`);
    return;
  }
  const html = await res.text();
  const get = (re) => (html.match(re) || [])[1] || '';
  const lang = get(/<html[^>]*\blang="([^"]+)"/i);
  const canonical = get(/<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i);
  const robots = get(/<meta[^>]*name="robots"[^>]*content="([^"]*)"/i).toLowerCase();
  const ogImg = get(/<meta[^>]*property="og:image"[^>]*content="([^"]*)"/i);
  const twImg = get(/<meta[^>]*name="twitter:image"[^>]*content="([^"]*)"/i);
  const h1Count = (html.match(/<h1\b/gi) || []).length;

  if (expectedLang && lang !== expectedLang) {
    fail(brand, `Language mismatch on ${url}: expected lang="${expectedLang}", got "${lang}"`);
  }
  if (robots.includes('noindex')) {
    fail(brand, `Unexpected noindex on indexable page: ${url}`);
  }
  if (canonical !== url) {
    fail(brand, `Canonical mismatch on ${url}: got "${canonical}"`);
  }
  if (h1Count !== 1) {
    fail(brand, `Expected 1 <h1> on ${url}, got ${h1Count}`);
  }
  if (!ogImg) fail(brand, `Missing og:image on ${url}`);
  if (!twImg) fail(brand, `Missing twitter:image on ${url}`);
  if (ogImg && twImg && ogImg !== twImg) {
    fail(brand, `og:image !== twitter:image on ${url}`);
  }
  if (brand === 'sugarpush' && /wcs-hannover/i.test(ogImg)) {
    fail(brand, `Hannover og:image leak on ${url}: ${ogImg}`);
  }
  if (options.expectProSsg) {
    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (!mainMatch || !/<section\b/i.test(mainMatch[1])) {
      fail(brand, `Pro profile missing static <section> content inside <main>: ${url}`);
    }
    const jsonLdBlocks = [
      ...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
    ].map((m) => m[1]);
    if (jsonLdBlocks.length !== 1) {
      fail(brand, `Expected 1 JSON-LD block on Pro profile ${url}, got ${jsonLdBlocks.length}`);
    } else {
      const rawJsonLd = jsonLdBlocks[0];
      if (/sameAs/i.test(rawJsonLd)) {
        fail(brand, `Unexpected sameAs inside Pro profile JSON-LD: ${url}`);
      }
      if (/wcs-hannover\.de/i.test(rawJsonLd)) {
        fail(brand, `Cross-brand wcs-hannover.de leak in Pro profile JSON-LD: ${url}`);
      }
      try {
        const parsed = JSON.parse(rawJsonLd);
        const graph = Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [];
        const person = graph.find((n) => n?.['@type'] === 'Person');
        const breadcrumb = graph.find((n) => n?.['@type'] === 'BreadcrumbList');
        if (!person) fail(brand, `Pro profile JSON-LD missing Person node: ${url}`);
        else if (canonical && person.url !== canonical) {
          fail(brand, `Pro profile Person.url !== canonical on ${url}`);
        }
        if (!breadcrumb) fail(brand, `Pro profile JSON-LD missing BreadcrumbList node: ${url}`);
      } catch (err) {
        fail(brand, `Invalid JSON-LD on Pro profile ${url}: ${err.message}`);
      }
    }
  }
  if (options.forbidHomeSameAs) {
    const orgBlocks = [
      ...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
    ].map((m) => m[1]);
    for (const raw of orgBlocks) {
      if (/sameAs/i.test(raw)) fail(brand, `Unexpected sameAs in homepage JSON-LD: ${url}`);
      if (/wcs-hannover\.de/i.test(raw)) {
        fail(brand, `Cross-brand wcs-hannover.de leak in homepage JSON-LD: ${url}`);
      }
    }
  }
}

async function checkSite({ brand, base, altHost, redirectChecks, corePages, samplePatterns }) {
  console.log(`\nChecking live site: ${brand} (${base}) ...`);

  // robots.txt
  const robotsRes = await fetchManual(`${base}/robots.txt`);
  if (robotsRes.status !== 200) {
    fail(brand, `robots.txt returned ${robotsRes.status}`);
  } else {
    const robotsTxt = await robotsRes.text();
    if (!robotsTxt.includes(`${base}/sitemap.xml`)) {
      fail(brand, `robots.txt missing Sitemap: ${base}/sitemap.xml`);
    }
  }

  // sitemap.xml
  const smRes = await fetchManual(`${base}/sitemap.xml`);
  let smText = '';
  if (smRes.status !== 200) {
    fail(brand, `sitemap.xml returned ${smRes.status}`);
  } else {
    const ct = (smRes.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('xml')) fail(brand, `sitemap.xml unexpected content-type: ${ct}`);
    smText = await smRes.text();
    const urlCount = (smText.match(/<loc>/g) || []).length;
    console.log(`  sitemap.xml: HTTP 200, ${urlCount} URLs`);
    if (urlCount < 100) fail(brand, `sitemap.xml suspiciously small: ${urlCount} URLs`);
    if (brand === 'sugarpush' && smText.includes('<loc>https://sugarpush.dance/en/')) {
      fail(brand, 'Forbidden /en/ URL detected in live sugarpush sitemap.xml');
    }
  }

  // Redirects
  for (const r of redirectChecks) {
    await checkRedirect(brand, r.url, r.statuses, r.target);
  }
  if (altHost) {
    await checkRedirect(brand, altHost, [301, 308], base);
  }

  // Real 404 check
  const res404 = await fetchManual(`${base}/nonexistent-seo-check-404/`);
  if (res404.status !== 404) {
    fail(brand, `Expected 404 for nonexistent URL, got ${res404.status}`);
  }

  // Core pages across all languages
  for (const p of corePages) {
    await checkHtmlPage(brand, `${base}${p.path}`, p.lang, p.options);
  }

  // Deep URL samples from live sitemap.xml
  if (smText) {
    for (const s of samplePatterns) {
      const m = smText.match(s.regex);
      if (!m || !m[1]) {
        fail(brand, `No matching sitemap URL found for sample pattern: ${s.label}`);
        continue;
      }
      await checkHtmlPage(brand, m[1], s.lang, s.options);
      console.log(`  sampled ${s.label}: ${m[1].replace(base, '')}`);
    }
  }
}

await checkSite({
  brand: 'hannover',
  base: 'https://www.wcs-hannover.de',
  altHost: 'https://wcs-hannover.de/',
  redirectChecks: [
    { url: 'http://www.wcs-hannover.de/', statuses: [301, 308], target: 'https://www.wcs-hannover.de/' },
    { url: 'https://www.wcs-hannover.de/en', statuses: [301, 308], target: 'https://www.wcs-hannover.de/en/' },
  ],
  corePages: [
    { path: '/', lang: 'de' },
    { path: '/en/', lang: 'en' },
    { path: '/kalender/', lang: 'de' },
    { path: '/en/calendar/', lang: 'en' },
    { path: '/karte/', lang: 'de' },
    { path: '/en/map/', lang: 'en' },
    { path: '/wsdc/', lang: 'de' },
    { path: '/en/wsdc/', lang: 'en' },
    { path: '/bpm/', lang: 'de' },
    { path: '/en/bpm/', lang: 'en' },
  ],
  samplePatterns: [
    { label: 'DE event', lang: 'de', regex: /<loc>(https:\/\/www\.wcs-hannover\.de\/events\/[^<]+)<\/loc>/ },
    { label: 'EN event', lang: 'en', regex: /<loc>(https:\/\/www\.wcs-hannover\.de\/en\/events\/[^<]+)<\/loc>/ },
  ],
});

await checkSite({
  brand: 'sugarpush',
  base: 'https://sugarpush.dance',
  altHost: 'https://www.sugarpush.dance/',
  redirectChecks: [
    { url: 'http://sugarpush.dance/', statuses: [301, 308], target: 'https://sugarpush.dance/' },
    { url: 'https://sugarpush.dance/fr', statuses: [301, 308], target: 'https://sugarpush.dance/fr/' },
    { url: 'https://sugarpush.dance/pl/o-projekcie', statuses: [301, 308], target: 'https://sugarpush.dance/pl/o-projekcie/' },
  ],
  corePages: [
    { path: '/', lang: 'en', options: { forbidHomeSameAs: true } },
    { path: '/de/', lang: 'de', options: { forbidHomeSameAs: true } },
    { path: '/fr/', lang: 'fr' },
    { path: '/pl/', lang: 'pl' },
    { path: '/fr/a-propos/', lang: 'fr' },
    { path: '/pl/o-projekcie/', lang: 'pl' },
    { path: '/fr/pour-les-organisateurs/', lang: 'fr' },
    { path: '/pl/dla-organizatorow/', lang: 'pl' },
    { path: '/fr/pros/', lang: 'fr' },
    { path: '/pl/pros/', lang: 'pl' },
    { path: '/fr/evenements/', lang: 'fr' },
    { path: '/pl/wydarzenia/', lang: 'pl' },
  ],
  samplePatterns: [
    { label: 'EN event', lang: 'en', regex: /<loc>(https:\/\/sugarpush\.dance\/events\/[^<]+)<\/loc>/ },
    { label: 'DE event', lang: 'de', regex: /<loc>(https:\/\/sugarpush\.dance\/de\/events\/[^<]+)<\/loc>/ },
    { label: 'FR event', lang: 'fr', regex: /<loc>(https:\/\/sugarpush\.dance\/fr\/events\/[^<]+)<\/loc>/ },
    { label: 'PL event', lang: 'pl', regex: /<loc>(https:\/\/sugarpush\.dance\/pl\/events\/[^<]+)<\/loc>/ },
    {
      label: 'EN pro',
      lang: 'en',
      regex: /<loc>(https:\/\/sugarpush\.dance\/pros\/[^/<]+\/)<\/loc>/,
      options: { expectProSsg: true },
    },
    {
      label: 'DE pro',
      lang: 'de',
      regex: /<loc>(https:\/\/sugarpush\.dance\/de\/pros\/[^/<]+\/)<\/loc>/,
      options: { expectProSsg: true },
    },
    {
      label: 'FR pro',
      lang: 'fr',
      regex: /<loc>(https:\/\/sugarpush\.dance\/fr\/pros\/[^/<]+\/)<\/loc>/,
      options: { expectProSsg: true },
    },
    {
      label: 'PL pro',
      lang: 'pl',
      regex: /<loc>(https:\/\/sugarpush\.dance\/pl\/pros\/[^/<]+\/)<\/loc>/,
      options: { expectProSsg: true },
    },
  ],
});

if (errors.length > 0) {
  console.error(`\n❌ Live SEO check failed with ${errors.length} error(s):`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log('\n✅ Live SEO check passed for both WCS Hannover and Sugar Push (all languages).');
