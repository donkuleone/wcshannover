#!/usr/bin/env node
/**
 * Post-build SEO integrity gate for both brands:
 *   node scripts/check-seo-integrity.mjs --brand=hannover --dir=dist
 *   node scripts/check-seo-integrity.mjs --brand=sugarpush --dir=dist-sugarpush
 *
 * Zero external dependencies. Exits with code 1 if any invariant fails.
 */
import fs from 'node:fs';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);

const brand = args.brand === 'sugarpush' ? 'sugarpush' : 'hannover';
const distDir = path.resolve(process.cwd(), args.dir || (brand === 'sugarpush' ? 'dist-sugarpush' : 'dist'));
const isSugarPush = brand === 'sugarpush';
const origin = isSugarPush ? 'https://sugarpush.dance' : 'https://www.wcs-hannover.de';

const CORE_ROUTES_EN_TO_LOCAL = {
  '/': { fr: '/fr/', pl: '/pl/' },
  '/events/': { fr: '/fr/evenements/', pl: '/pl/wydarzenia/' },
  '/calendar/': { fr: '/fr/calendrier/', pl: '/pl/kalendarz/' },
  '/map/': { fr: '/fr/carte/', pl: '/pl/mapa/' },
  '/wsdc/': { fr: '/fr/wsdc/', pl: '/pl/wsdc/' },
  '/world-map/': { fr: '/fr/carte-du-monde/', pl: '/pl/mapa-swiata/' },
  '/pros/': { fr: '/fr/pros/', pl: '/pl/pros/' },
  '/insights/': { fr: '/fr/insights/', pl: '/pl/insights/' },
  '/insights/wsdc-progression/': { fr: '/fr/insights/wsdc-progression/', pl: '/pl/insights/wsdc-progression/' },
  '/insights/novice-division/': { fr: '/fr/insights/novice-division/', pl: '/pl/insights/novice-division/' },
  '/bpm/': { fr: '/fr/bpm/', pl: '/pl/bpm/' },
  '/about/': { fr: '/fr/a-propos/', pl: '/pl/o-projekcie/' },
  '/for-organizers/': { fr: '/fr/pour-les-organisateurs/', pl: '/pl/dla-organizatorow/' },
  '/swap-board/': { fr: '/fr/tableau/', pl: '/pl/tablica/' },
  '/ticket-swap/': { fr: '/fr/revente-billets/', pl: '/pl/wymiana-biletow/' },
  '/partner-search/': { fr: '/fr/recherche-partenaire/', pl: '/pl/szukaj-partnera/' },
};

// Explicit 4-locale parity specs for all Sugar Push platform/tool/info core routes
const SUGARPUSH_CORE_PARITY_ROUTES = [
  { en: '/', de: '/de/', fr: '/fr/', pl: '/pl/' },
  { en: '/events/', de: '/de/events/', fr: '/fr/evenements/', pl: '/pl/wydarzenia/' },
  { en: '/calendar/', de: '/de/kalender/', fr: '/fr/calendrier/', pl: '/pl/kalendarz/' },
  { en: '/map/', de: '/de/karte/', fr: '/fr/carte/', pl: '/pl/mapa/' },
  { en: '/wsdc/', de: '/de/wsdc/', fr: '/fr/wsdc/', pl: '/pl/wsdc/' },
  { en: '/world-map/', de: '/de/weltkarte/', fr: '/fr/carte-du-monde/', pl: '/pl/mapa-swiata/' },
  { en: '/pros/', de: '/de/pros/', fr: '/fr/pros/', pl: '/pl/pros/' },
  { en: '/insights/', de: '/de/insights/', fr: '/fr/insights/', pl: '/pl/insights/' },
  { en: '/insights/wsdc-progression/', de: '/de/insights/wsdc-progression/', fr: '/fr/insights/wsdc-progression/', pl: '/pl/insights/wsdc-progression/' },
  { en: '/insights/novice-division/', de: '/de/insights/novice-division/', fr: '/fr/insights/novice-division/', pl: '/pl/insights/novice-division/' },
  { en: '/bpm/', de: '/de/bpm/', fr: '/fr/bpm/', pl: '/pl/bpm/' },
  { en: '/about/', de: '/de/ueber-uns/', fr: '/fr/a-propos/', pl: '/pl/o-projekcie/' },
  { en: '/for-organizers/', de: '/de/fuer-veranstalter/', fr: '/fr/pour-les-organisateurs/', pl: '/pl/dla-organizatorow/' },
  { en: '/swap-board/', de: '/de/pinnwand/', fr: '/fr/tableau/', pl: '/pl/tablica/' },
  { en: '/ticket-swap/', de: '/de/ticket-tausch/', fr: '/fr/revente-billets/', pl: '/pl/wymiana-biletow/' },
  { en: '/partner-search/', de: '/de/partnersuche/', fr: '/fr/recherche-partenaire/', pl: '/pl/szukaj-partnera/' },
];

// Temporarily exempt from FR/PL parity until the submit flow itself is localized
const SUGARPUSH_CORE_PARITY_ALLOWLIST = new Set(['/submit/', '/de/melden/']);

const FILE_WARN_LIMIT = 16000;
const FILE_HARD_LIMIT = 19500;
const SEO_TITLE_MIN_LEN = 15;
const SEO_TITLE_MAX_LEN = 70;
const SEO_DESC_MIN_LEN = 45;
const SEO_DESC_MAX_LEN = 160;

const errors = [];
const warnings = [];
const addError = (category, msg) => errors.push(`[${category}] ${msg}`);
const addWarning = (category, msg) => warnings.push(`[${category}] ${msg}`);

function getAttr(html, re) {
  const m = html.match(re);
  return m ? m[1] : '';
}

function decodeHtmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;|&#x27;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/\s+/g, ' ')
    .trim();
}

function countVisibleWords(html) {
  const bodyMatch = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
  const body = bodyMatch ? bodyMatch[1] : html;
  const cleaned = body
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.split(' ').length : 0;
}

function getThinContentRule(rel) {
  const p = rel.replace(/index\.html$/, '');
  if (p === '' || p === 'de/' || p === 'en/' || p === 'fr/' || p === 'pl/') {
    return { type: 'home', minWords: 250, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?(?:wsdc|events|evenements|wydarzenia)\/$/.test(p)) {
    return { type: 'hub-events', minWords: 250, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?pros\/$/.test(p)) {
    return { type: 'pros-index', minWords: 120, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?pros\/[^/]+\/$/.test(p)) {
    return { type: 'pro-detail', minWords: 60, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?insights\/$/.test(p)) {
    return { type: 'insights-hub', minWords: 120, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?insights\/[^/]+\/$/.test(p)) {
    return { type: 'insights-story', minWords: 250, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?events\/\d{4}-/.test(p)) {
    return { type: 'event-dated', minWords: 80, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?events\/(?:kurs|laufend)-/.test(p)) {
    return { type: 'event-recurring', minWords: 80, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?events\/[^/]+\/$/.test(p)) {
    return { type: 'city-landing', minWords: 120, hard: true };
  }
  if (/^(?:de\/|en\/|fr\/|pl\/)?wsdc\/[^/]+\/$/.test(p)) {
    return { type: 'wsdc-country-landing', minWords: 120, hard: true };
  }
  // Single interactive tool/info pages must also ship meaningful static HTML intros
  return { type: 'tool-or-info', minWords: 60, hard: true };
}

function walkFiles(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

if (!fs.existsSync(distDir)) {
  console.error(`❌ Dist directory not found: ${distDir}`);
  process.exit(1);
}

const allFiles = walkFiles(distDir);
if (allFiles.length > FILE_HARD_LIMIT) {
  addError('budget', `File count ${allFiles.length} exceeds hard limit ${FILE_HARD_LIMIT} (Cloudflare Pages max 20,000)`);
} else if (allFiles.length > FILE_WARN_LIMIT) {
  addWarning('budget', `File count ${allFiles.length} exceeds warning threshold ${FILE_WARN_LIMIT}`);
}

// 1. Validate sitemap.xml
const sitemapPath = path.join(distDir, 'sitemap.xml');
const sitemapEntries = new Map();
const sitemapCounts = { total: 0, de: 0, en: 0, fr: 0, pl: 0 };

if (!fs.existsSync(sitemapPath)) {
  addError('sitemap', 'Missing sitemap.xml');
} else {
  const xml = fs.readFileSync(sitemapPath, 'utf8');
  const blocks = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
  sitemapCounts.total = blocks.length;
  if (blocks.length === 0) addError('sitemap', 'sitemap.xml contains 0 <url> entries');

  for (const block of blocks) {
    const loc = getAttr(block, /<loc>([^<]+)<\/loc>/);
    if (!loc) continue;
    let pathname;
    try {
      pathname = new URL(loc).pathname;
    } catch {
      addError('sitemap', `Invalid <loc> URL: ${loc}`);
      continue;
    }

    if (isSugarPush && pathname.startsWith('/en/')) {
      addError('split-index', `Forbidden /en/ URL in sugarpush sitemap: ${loc}`);
    }

    if (pathname.startsWith('/de/')) sitemapCounts.de++;
    else if (pathname.startsWith('/fr/')) sitemapCounts.fr++;
    else if (pathname.startsWith('/pl/')) sitemapCounts.pl++;
    else if (pathname.startsWith('/en/')) sitemapCounts.en++;
    else if (isSugarPush) sitemapCounts.en++;
    else sitemapCounts.de++;

    const alts = [...block.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)].map(
      (m) => ({ lang: m[1], href: m[2] }),
    );
    sitemapEntries.set(loc, { loc, alts });

    const htmlFile = path.join(distDir, pathname.replace(/^\/+/, ''), 'index.html');
    if (!fs.existsSync(htmlFile)) {
      addError('sitemap', `Sitemap URL missing built HTML file: ${loc} -> ${path.relative(distDir, htmlFile)}`);
      continue;
    }
    const html = fs.readFileSync(htmlFile, 'utf8');
    if (/<meta[^>]*name="robots"[^>]*content="[^"]*noindex/i.test(html)) {
      addError('sitemap', `noindex page present in sitemap: ${loc}`);
    }
  }

  // Strict hreflang reciprocity inside sitemap
  for (const [loc, entry] of sitemapEntries) {
    for (const a of entry.alts) {
      if (a.lang === 'x-default') continue;
      const target = sitemapEntries.get(a.href);
      if (!target) {
        addError('hreflang', `Alternate target missing from sitemap: ${loc} -> ${a.lang} (${a.href})`);
        continue;
      }
      if (!target.alts.some((b) => b.href === loc)) {
        addError('hreflang', `Non-reciprocal hreflang: ${loc} -> ${a.href} (${a.lang})`);
      }
    }
  }
}

// 2. Scan all public HTML files
const htmlFiles = allFiles.filter((f) => {
  if (!f.endsWith(`${path.sep}index.html`)) return false;
  const rel = path.relative(distDir, f).replace(/\\/g, '/');
  if (rel.startsWith('admin/') || rel.startsWith('embed/')) return false;
  return true;
});

let checkedPages = 0;
for (const file of htmlFiles) {
  checkedPages++;
  const rel = path.relative(distDir, file).replace(/\\/g, '/');
  const html = fs.readFileSync(file, 'utf8');

  const lang = getAttr(html, /<html[^>]*\blang="([^"]+)"/i);
  const title = getAttr(html, /<title>([^<]*)<\/title>/i).trim();
  const desc = getAttr(html, /<meta[^>]*name="description"[^>]*content="([^"]*)"/i).trim();
  const robots = getAttr(html, /<meta[^>]*name="robots"[^>]*content="([^"]*)"/i).toLowerCase();
  const canonical = getAttr(html, /<link[^>]*rel="canonical"[^>]*href="([^"]*)"/i);
  const h1Count = (html.match(/<h1\b/gi) || []).length;

  const isNoindex = robots.includes('noindex');
  const isCrossDomainCanonical = canonical && !canonical.startsWith(origin);

  if (!lang) addError('html', `Missing <html lang>: ${rel}`);
  if (!title) addError('meta', `Missing <title>: ${rel}`);
  if (!desc) addError('meta', `Missing <meta name="description">: ${rel}`);
  if (h1Count !== 1) addError('h1', `Expected 1 <h1>, found ${h1Count}: ${rel}`);
  if (isNoindex && isCrossDomainCanonical) {
    addError('split-index', `noindex combined with cross-domain canonical (${canonical}): ${rel}`);
  }
  if (isNoindex && /<link[^>]*rel="alternate"[^>]*hreflang="/i.test(html)) {
    addError('hreflang', `hreflang tags present on noindex page: ${rel}`);
  } else if (!isNoindex) {
    for (const m of html.matchAll(/<link[^>]*rel="alternate"[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/gi)) {
      const [, altLang, altHref] = m;
      if (!altHref.startsWith(origin)) continue;
      let targetPath;
      try {
        targetPath = new URL(altHref).pathname;
      } catch {
        addError('hreflang', `Invalid HTML hreflang URL on ${rel} (${altLang}): ${altHref}`);
        continue;
      }
      const targetFile = path.join(distDir, targetPath.replace(/^\/+/, ''), 'index.html');
      if (!fs.existsSync(targetFile)) {
        addError('hreflang', `Broken HTML hreflang target on ${rel} -> ${altLang} (${altHref})`);
      }
    }
  }

  // SEO Metadata Quality Invariant for all indexable self-canonical pages
  if (!isNoindex && !isCrossDomainCanonical) {
    if (!canonical || !/^https:\/\//i.test(canonical)) {
      addError('canonical', `Missing or non-HTTPS canonical (${canonical || 'empty'}): ${rel}`);
    }
    const titleText = decodeHtmlEntities(title);
    const descText = decodeHtmlEntities(desc);
    if (titleText.length < SEO_TITLE_MIN_LEN) {
      addError('meta-title', `Title too short (${titleText.length} < ${SEO_TITLE_MIN_LEN}): ${rel} (${titleText})`);
    } else if (titleText.length > SEO_TITLE_MAX_LEN) {
      addError('meta-title', `Title too long (${titleText.length} > ${SEO_TITLE_MAX_LEN}): ${rel} (${titleText})`);
    }
    if (descText.length < SEO_DESC_MIN_LEN) {
      addError('meta-desc', `Meta description too short (${descText.length} < ${SEO_DESC_MIN_LEN}): ${rel}`);
    } else if (descText.length > SEO_DESC_MAX_LEN) {
      addError('meta-desc', `Meta description too long (${descText.length} > ${SEO_DESC_MAX_LEN}): ${rel}`);
    }
  }

  // Favicons & Apple Touch Icon (skip cross-domain canonical shells that belong to the other brand)
  if (!isCrossDomainCanonical) {
    if (!/<link[^>]*rel="icon"/i.test(html)) addError('favicon', `Missing <link rel="icon">: ${rel}`);
    if (!/<link[^>]*rel="apple-touch-icon"/i.test(html)) {
      addError('favicon', `Missing <link rel="apple-touch-icon">: ${rel}`);
    }
  }

  // OG & Twitter Cards
  const ogTitle = getAttr(html, /<meta[^>]*property="og:title"[^>]*content="([^"]*)"/i).trim();
  const ogDesc = getAttr(html, /<meta[^>]*property="og:description"[^>]*content="([^"]*)"/i).trim();
  const ogImg = getAttr(html, /<meta[^>]*property="og:image"[^>]*content="([^"]*)"/i);
  const twImg = getAttr(html, /<meta[^>]*name="twitter:image"[^>]*content="([^"]*)"/i);
  const twCard = getAttr(html, /<meta[^>]*name="twitter:card"[^>]*content="([^"]*)"/i);
  if (!isNoindex && !isCrossDomainCanonical) {
    if (!ogTitle) addError('og', `Missing og:title: ${rel}`);
    if (!ogDesc) addError('og', `Missing og:description: ${rel}`);
  }
  if (!ogImg) {
    addError('og', `Missing og:image: ${rel}`);
  } else {
    if (isSugarPush && /wcs-hannover/i.test(ogImg)) {
      addError('brand-leak', `Hannover og:image leak on sugarpush: ${rel} (${ogImg})`);
    }
    try {
      const parsedImg = new URL(ogImg);
      if (parsedImg.origin === origin) {
        const imgPath = path.join(distDir, parsedImg.pathname.replace(/^\/+/, ''));
        if (!fs.existsSync(imgPath)) {
          addError('og', `og:image file does not exist in dist: ${rel} -> ${ogImg}`);
        }
      }
    } catch {
      addError('og', `Invalid og:image URL: ${rel} -> ${ogImg}`);
    }
  }
  if (!twCard) addError('twitter', `Missing twitter:card: ${rel}`);
  if (!twImg) addError('twitter', `Missing twitter:image: ${rel}`);
  if (ogImg && twImg && ogImg !== twImg) {
    addError('twitter', `og:image !== twitter:image on ${rel} (${ogImg} vs ${twImg})`);
  }

  // Thin-content gate for every page present in sitemap.xml (indexable & not cross-domain canonical)
  const pageUrl = `${origin}/${rel.replace(/index\.html$/, '')}`.replace(/\/+$/, '/');
  if (sitemapEntries.has(pageUrl) && !isNoindex && !isCrossDomainCanonical) {
    const rule = getThinContentRule(rel);
    const words = countVisibleWords(html);
    if (words < rule.minWords) {
      const msg = `${rule.type} has ${words} visible words (min ${rule.minWords}): ${rel}`;
      if (rule.hard) addError('thin-content', msg);
      else addWarning('thin-content', msg);
    }
    if (isSugarPush && rule.type === 'pros-index') {
      const proLinkCount = (html.match(/<a\b[^>]*href="(?:\/(?:de|fr|pl))?\/pros\/[^"/]+\/"/gi) || []).length;
      if (proLinkCount < 10) {
        addError('pro-ssg', `/pros/ hub has only ${proLinkCount} static Pro profile links (min 10): ${rel}`);
      }
      if (!/"@type"\s*:\s*"CollectionPage"/.test(html) || !/"@type"\s*:\s*"ItemList"/.test(html)) {
        addError('jsonld', `/pros/ hub missing CollectionPage/ItemList JSON-LD: ${rel}`);
      }
    }
  }

  // Sugar Push Pro profile pages: ensure rich static HTML snapshot + valid Person/BreadcrumbList JSON-LD
  if (isSugarPush && /^(?:de\/|fr\/|pl\/)?pros\/[^/]+\/index\.html$/.test(rel)) {
    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (!mainMatch || !/<section\b/i.test(mainMatch[1])) {
      addError('pro-ssg', `Pro profile missing static <section> content inside <main>: ${rel}`);
    }
    const jsonLdBlocks = [
      ...html.matchAll(/<script\s+type="application\/ld\+json">([\s\S]*?)<\/script>/gi),
    ].map((m) => m[1]);
    if (jsonLdBlocks.length !== 1) {
      addError('jsonld', `Expected 1 JSON-LD block on Pro profile, found ${jsonLdBlocks.length}: ${rel}`);
    } else {
      const rawJsonLd = jsonLdBlocks[0];
      if (/sameAs/i.test(rawJsonLd)) {
        addError('brand-leak', `Unexpected sameAs inside Pro profile JSON-LD: ${rel}`);
      }
      if (/wcs-hannover\.de/i.test(rawJsonLd)) {
        addError('brand-leak', `Cross-brand wcs-hannover.de leak in Pro profile JSON-LD: ${rel}`);
      }
      try {
        const parsed = JSON.parse(rawJsonLd);
        const graph = Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [];
        const person = graph.find((n) => n?.['@type'] === 'Person');
        const breadcrumb = graph.find((n) => n?.['@type'] === 'BreadcrumbList');
        if (!person) addError('jsonld', `Pro profile JSON-LD missing Person node: ${rel}`);
        else if (canonical && person.url !== canonical) {
          addError('jsonld', `Pro profile Person.url !== canonical (${person.url} vs ${canonical}): ${rel}`);
        }
        if (!breadcrumb) {
          addError('jsonld', `Pro profile JSON-LD missing BreadcrumbList node: ${rel}`);
        }
      } catch (err) {
        addError('jsonld', `Invalid JSON-LD on Pro profile (${err.message}): ${rel}`);
      }
    }
  }

  // Sugar Push Insights hub & Data Story pages: ensure static <section> + valid CollectionPage/Article + BreadcrumbList JSON-LD
  if (isSugarPush && /^(?:de\/|fr\/|pl\/)?insights\/(?:[^/]+\/)?index\.html$/.test(rel)) {
    const isHub = /^(?:de\/|fr\/|pl\/)?insights\/index\.html$/.test(rel);
    const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
    if (!mainMatch || !/<section\b/i.test(mainMatch[1])) {
      addError('insights-ssg', `Insights page missing static <section> content inside <main>: ${rel}`);
    }
    const jsonLdBlocks = [
      ...html.matchAll(/<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi),
    ].map((m) => m[1]);
    if (jsonLdBlocks.length !== 1) {
      addError('jsonld', `Expected 1 JSON-LD block on Insights page, found ${jsonLdBlocks.length}: ${rel}`);
    } else {
      const rawJsonLd = jsonLdBlocks[0];
      if (/wcs-hannover\.de/i.test(rawJsonLd)) {
        addError('brand-leak', `Cross-brand wcs-hannover.de leak in Insights JSON-LD: ${rel}`);
      }
      try {
        const parsed = JSON.parse(rawJsonLd);
        const graph = Array.isArray(parsed?.['@graph']) ? parsed['@graph'] : [];
        const expectedType = isHub ? 'CollectionPage' : 'Article';
        if (!graph.some((n) => n?.['@type'] === expectedType)) {
          addError('jsonld', `Insights JSON-LD missing ${expectedType} node: ${rel}`);
        }
        if (!graph.some((n) => n?.['@type'] === 'BreadcrumbList')) {
          addError('jsonld', `Insights JSON-LD missing BreadcrumbList node: ${rel}`);
        }
      } catch (err) {
        addError('jsonld', `Invalid JSON-LD on Insights page (${err.message}): ${rel}`);
      }
    }
  }

  // Static wrong-language internal link check on FR/PL pages (sugarpush)
  if (isSugarPush && (rel.startsWith('fr/') || rel.startsWith('pl/'))) {
    const loc = rel.startsWith('fr/') ? 'fr' : 'pl';
    const hrefs = [...html.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)"/g)].map((m) => m[1]);
    for (const h of hrefs) {
      const idx = html.indexOf(`href="${h}"`);
      const snippet = html.slice(Math.max(0, idx - 80), idx + 120);
      if (
        /hreflang="/i.test(snippet) ||
        /class="ml-lang/i.test(snippet) ||
        />EN</i.test(snippet) ||
        />Deutsch</i.test(snippet) ||
        />English</i.test(snippet)
      ) {
        continue;
      }
      if (CORE_ROUTES_EN_TO_LOCAL[h] && !h.startsWith(`/${loc}/`)) {
        addError('links', `Wrong EN core link in ${rel}: ${h} (expected ${CORE_ROUTES_EN_TO_LOCAL[h][loc]})`);
      } else if (
        h.startsWith('/events/') &&
        fs.existsSync(path.join(distDir, loc, h.replace(/^\/+/, ''), 'index.html'))
      ) {
        addError('links', `Wrong EN event link in ${rel}: ${h} (localized /${loc}${h} exists)`);
      } else if (
        h.startsWith('/pros/') &&
        fs.existsSync(path.join(distDir, loc, h.replace(/^\/+/, ''), 'index.html'))
      ) {
        addError('links', `Wrong EN pro link in ${rel}: ${h} (localized /${loc}${h} exists)`);
      }
    }
  }
}

// 3. Enforce 4-locale parity for all Sugar Push platform/tool/info core routes
if (isSugarPush) {
  const knownCorePaths = new Set();
  for (const spec of SUGARPUSH_CORE_PARITY_ROUTES) {
    for (const loc of ['en', 'de', 'fr', 'pl']) {
      const p = spec[loc];
      knownCorePaths.add(p);
      const htmlFile = path.join(distDir, p.replace(/^\/+/, ''), 'index.html');
      const fullUrl = `${origin}${p}`;
      if (!fs.existsSync(htmlFile)) {
        addError('locale-parity', `Missing core route HTML for ${loc} (${p}) [en=${spec.en}]`);
      } else if (!sitemapEntries.has(fullUrl)) {
        addError('locale-parity', `Core route missing from sitemap.xml for ${loc} (${fullUrl})`);
      }
    }
  }
  for (const fullUrl of sitemapEntries.keys()) {
    const p = new URL(fullUrl).pathname;
    if (/^\/(?:de\/|fr\/|pl\/)?(?:events|evenements|wydarzenia)\/[^/]+\/$/.test(p)) continue;
    if (/^\/(?:de\/|fr\/|pl\/)?pros\/[^/]+\/$/.test(p)) continue;
    if (/^\/(?:de\/|fr\/|pl\/)?wsdc\/[^/]+\/$/.test(p)) continue;
    if (knownCorePaths.has(p) || SUGARPUSH_CORE_PARITY_ALLOWLIST.has(p)) continue;
    addError(
      'locale-parity',
      `Indexable core route not registered in 4-locale parity specs or allowlist: ${p}`,
    );
  }
}

console.log(
  `SEO Integrity [${brand}] — ${checkedPages} HTML pages, ${allFiles.length} total files, sitemap: ${sitemapCounts.total} URLs (de=${sitemapCounts.de}, en=${sitemapCounts.en}, fr=${sitemapCounts.fr}, pl=${sitemapCounts.pl})`,
);

if (warnings.length > 0) {
  console.warn(`⚠️  ${warnings.length} warning(s):`);
  for (const w of warnings.slice(0, 20)) console.warn(`  - ${w}`);
  if (warnings.length > 20) console.warn(`  ... (+${warnings.length - 20} more)`);
}

if (errors.length > 0) {
  console.error(`❌ ${errors.length} SEO error(s):`);
  for (const e of errors.slice(0, 30)) console.error(`  - ${e}`);
  if (errors.length > 30) console.error(`  ... (+${errors.length - 30} more)`);
  process.exit(1);
}

console.log(`✅ SEO Integrity [${brand}] passed with 0 errors.`);
