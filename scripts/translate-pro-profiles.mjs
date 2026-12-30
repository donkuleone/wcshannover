#!/usr/bin/env node
/**
 * Sugar Push – Batch-Übersetzung der kuratierten Pro-Profile (`pro-profiles.json`)
 * nach Französisch (`fr`) und Polnisch (`pl`) über die Gemini Flash API.
 *
 * Erzeugt separate, hash-gecachte Sprachdateien:
 *   public/data/pro-profiles-translations-fr.json
 *   public/data/pro-profiles-translations-pl.json
 *
 * Aufruf:
 *   node scripts/translate-pro-profiles.mjs --lang fr
 *   node scripts/translate-pro-profiles.mjs --lang pl
 *   node scripts/translate-pro-profiles.mjs --lang fr,pl --batch-size 12
 *   node scripts/translate-pro-profiles.mjs --lang fr,pl --slugs slug-a,slug-b
 *   node scripts/translate-pro-profiles.mjs --lang fr --dry-run
 *
 * Benötigte Env-Var:
 *   GEMINI_API_KEY
 * Optional:
 *   GEMINI_MODEL (Default: gemini-2.5-flash)
 */
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const SUPPORTED_LANGS = ['fr', 'pl'];
const LANG_NAMES = {
  fr: 'French',
  pl: 'Polish',
};

function parseArgs(argv) {
  const args = {
    langs: ['fr', 'pl'],
    slugs: new Set(),
    batchSize: 12,
    force: false,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--lang' && argv[i + 1]) {
      args.langs = argv[++i]
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => SUPPORTED_LANGS.includes(s));
    } else if (token.startsWith('--lang=')) {
      args.langs = token
        .slice('--lang='.length)
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter((s) => SUPPORTED_LANGS.includes(s));
    } else if (token === '--slugs' && argv[i + 1]) {
      for (const s of argv[++i].split(',')) {
        const clean = s.trim().toLowerCase();
        if (clean) args.slugs.add(clean);
      }
    } else if (token.startsWith('--slugs=')) {
      for (const s of token.slice('--slugs='.length).split(',')) {
        const clean = s.trim().toLowerCase();
        if (clean) args.slugs.add(clean);
      }
    } else if (token === '--batch-size' && argv[i + 1]) {
      args.batchSize = Math.max(1, Math.min(20, Number(argv[++i]) || 12));
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    }
  }
  if (args.langs.length === 0) {
    throw new Error(`Keine gültige Sprache angegeben. Erlaubt: ${SUPPORTED_LANGS.join(', ')}`);
  }
  return args;
}

function computeSourceHash(profile) {
  const payload = JSON.stringify({
    taglineEn: String(profile.taglineEn || '').trim(),
    bioEn: String(profile.bioEn || '').trim(),
    teachingFocus: Array.isArray(profile.teachingFocus) ? profile.teachingFocus.map((s) => String(s || '').trim()) : [],
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

function buildPrompt(targetLang, items) {
  const langName = LANG_NAMES[targetLang];
  return [
    `You are an expert translator for an international West Coast Swing dance community platform (sugarpush.dance).`,
    `Translate the following curated Pro / Teacher profile fields from English into natural, idiomatic ${langName}.`,
    ``,
    `Rules:`,
    `- Keep established West Coast Swing terminology in English where local dancers naturally use it: West Coast Swing, WCS, WSDC, Champion, All-Star, Advanced, Jack & Jill, Strictly, Routine, Classic, Showcase, Pro, Social, Intensive, Leader, Follower, Switch.`,
    `- Preserve proper names (people, cities, festivals, studios, events) accurately.`,
    `- Keep tone warm, respectful, factual, and concise.`,
    `- Do NOT invent facts or add extra commentary.`,
    `- Return ONLY a valid JSON array with the exact same "slug" values and keys: slug, tagline, bio, teachingFocus (array of short strings matching input length).`,
    ``,
    `Input JSON:`,
    JSON.stringify(items),
  ].join('\n');
}

function stripJsonFences(text) {
  return String(text || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

async function callGemini({ apiKey, model, targetLang, items }) {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions';
  const prompt = buildPrompt(targetLang, items);

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return ONLY valid JSON: { "items": [ { "slug": "...", "tagline": "...", "bio": "...", "teachingFocus": ["..."] } ] }.' },
        { role: 'user', content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const data = await res.json();
  const rawText = data?.choices?.[0]?.message?.content ?? '';
  const cleaned = stripJsonFences(rawText);
  const parsed = JSON.parse(cleaned);
  const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed?.items) ? parsed.items : null;
  if (!list) {
    throw new Error('Gemini lieferte kein JSON-Array / { items: [] } zurück.');
  }
  return list;
}

async function translateLanguage({ lang, profiles, slugs, apiKey, model, batchSize, force, dryRun }) {
  const outPath = path.resolve(process.cwd(), `public/data/pro-profiles-translations-${lang}.json`);
  let existing = {};
  try {
    const raw = JSON.parse(await fs.readFile(outPath, 'utf8'));
    if (raw && typeof raw.translations === 'object' && raw.translations) {
      existing = raw.translations;
    }
  } catch {
    // Datei existiert noch nicht
  }

  const todo = [];
  const nextTranslations = { ...existing };

  for (const [slug, profile] of Object.entries(profiles)) {
    if (slugs && slugs.size > 0 && !slugs.has(slug.toLowerCase())) continue;
    const taglineEn = String(profile?.taglineEn || '').trim();
    const bioEn = String(profile?.bioEn || '').trim();
    const teachingFocus = Array.isArray(profile?.teachingFocus)
      ? profile.teachingFocus.map((s) => String(s || '').trim()).filter(Boolean)
      : [];

    if (!taglineEn && !bioEn && teachingFocus.length === 0) continue;

    const sourceHash = computeSourceHash(profile);
    const prev = existing[slug];
    if (!force && prev && prev.sourceHash === sourceHash && (prev.tagline || prev.bio)) {
      continue;
    }
    todo.push({ slug, taglineEn, bioEn, teachingFocus, sourceHash });
  }

  console.log(`[pro-translate:${lang}] ${todo.length} zu übersetzen (${Object.keys(existing).length} bereits vorhanden).`);
  if (dryRun || todo.length === 0) {
    return;
  }

  let translatedCount = 0;
  for (let i = 0; i < todo.length; i += batchSize) {
    const batch = todo.slice(i, i + batchSize);
    const batchInput = batch.map((item) => ({
      slug: item.slug,
      tagline: item.taglineEn,
      bio: item.bioEn,
      teachingFocus: item.teachingFocus,
    }));

    const batchNum = Math.floor(i / batchSize) + 1;
    const totalBatches = Math.ceil(todo.length / batchSize);
    console.log(`[pro-translate:${lang}] Batch ${batchNum}/${totalBatches} (${batch.length} Profile)…`);

    const responseItems = await callGemini({ apiKey, model, targetLang: lang, items: batchInput });
    const bySlug = new Map(responseItems.map((it) => [String(it?.slug || '').trim(), it]));

    for (const orig of batch) {
      const tr = bySlug.get(orig.slug);
      if (!tr) {
        console.warn(`[pro-translate:${lang}] Übersprungener Slug in Antwort: ${orig.slug}`);
        continue;
      }
      nextTranslations[orig.slug] = {
        tagline: typeof tr.tagline === 'string' ? tr.tagline.trim() : '',
        bio: typeof tr.bio === 'string' ? tr.bio.trim() : '',
        teachingFocus: Array.isArray(tr.teachingFocus)
          ? tr.teachingFocus.map((s) => String(s || '').trim()).filter(Boolean)
          : [],
        sourceHash: orig.sourceHash,
      };
      translatedCount += 1;
    }
  }

  const ordered = {};
  for (const key of Object.keys(nextTranslations).sort()) {
    ordered[key] = nextTranslations[key];
  }

  const output = {
    schemaVersion: 1,
    lang,
    generatedAt: new Date().toISOString(),
    model,
    count: Object.keys(ordered).length,
    translations: ordered,
  };

  await fs.writeFile(outPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`[pro-translate:${lang}] ✓ ${translatedCount} neu übersetzt, ${Object.keys(ordered).length} gesamt -> ${outPath}`);
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const apiKey = process.env.GEMINI_API_KEY || '';
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;

  if (!args.dryRun && !apiKey) {
    throw new Error('GEMINI_API_KEY ist nicht gesetzt.');
  }

  const profilesPath = path.resolve(process.cwd(), 'public/data/pro-profiles.json');
  const rawProfiles = JSON.parse(await fs.readFile(profilesPath, 'utf8'));
  const profiles = rawProfiles?.profiles || {};

  for (const lang of args.langs) {
    await translateLanguage({
      lang,
      profiles,
      slugs: args.slugs,
      apiKey,
      model,
      batchSize: args.batchSize,
      force: args.force,
      dryRun: args.dryRun,
    });
  }
}

main().catch((err) => {
  console.error('✗ Fehler:', err.message || err);
  process.exit(1);
});
