#!/usr/bin/env node
/**
 * WCS Hannover & Sugar Push – Batch-Übersetzung von Cloudflare D1 Events (DE -> EN)
 *
 * Liest aktive/manuelle Events aus Cloudflare D1, prüft per SHA-256 `source_hash`
 * gegen `event_translations` (lang='en'), übersetzt ausschließlich fehlende oder
 * geänderte Texte per Gemini Flash API (Batches) und schreibt sie zurück nach D1.
 * Manuelle Admin-Korrekturen (`is_manual = 1`) werden standardmäßig nicht überschrieben.
 *
 * Aufruf:
 *   node scripts/translate-d1.mjs --dry-run
 *   node scripts/translate-d1.mjs --lang fr --input public/data/events.json --dry-run
 *   node scripts/translate-d1.mjs --lang pl --batch-size 10
 *   node scripts/translate-d1.mjs --batch-size 10
 *   node scripts/translate-d1.mjs --limit 20 --only-priority
 *
 * Benötigte Env-Vars (Live-Betrieb):
 *   CLOUDFLARE_ACCOUNT_ID
 *   CLOUDFLARE_API_TOKEN (D1 Edit)
 *   CLOUDFLARE_D1_DATABASE_ID
 *   GEMINI_API_KEY
 * Optional:
 *   GEMINI_MODEL (Default: gemini-2.5-flash)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { shouldTranslateEventToTargetLang } from '../src/lib/localeScope.ts';
import {
  DEFAULT_GEMINI_MODEL,
  TRANSLATION_TARGET_LANGS,
  buildTranslationBatchPrompt,
  cleanTranslationFields,
  computeTranslationSourceHash,
  hasAnyTranslationText,
  parseTranslationBatchResponse,
} from '../src/lib/translations.ts';

function normalizeTargetLang(raw) {
  const code = String(raw || 'en').trim().toLowerCase();
  if (TRANSLATION_TARGET_LANGS.includes(code)) return code;
  throw new Error(
    `Ungültiges --lang "${raw}". Erlaubt: ${TRANSLATION_TARGET_LANGS.join(', ')}`,
  );
}

function parseArgs(argv) {
  const args = {
    input: null,
    lang: 'en',
    langs: null,
    batchSize: 10,
    limit: null,
    onlyPriority: false,
    force: false,
    forceManual: false,
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--input' && argv[i + 1]) {
      args.input = path.resolve(argv[++i]);
    } else if (token === '--langs' && argv[i + 1]) {
      const list = argv[++i].split(',').map((s) => s.trim()).filter(Boolean).map(normalizeTargetLang);
      args.langs = Array.from(new Set(list));
    } else if (token.startsWith('--langs=')) {
      const list = token.slice('--langs='.length).split(',').map((s) => s.trim()).filter(Boolean).map(normalizeTargetLang);
      args.langs = Array.from(new Set(list));
    } else if (token === '--lang' && argv[i + 1]) {
      args.lang = normalizeTargetLang(argv[++i]);
    } else if (token.startsWith('--lang=')) {
      args.lang = normalizeTargetLang(token.slice('--lang='.length));
    } else if (token === '--batch-size' && argv[i + 1]) {
      args.batchSize = Math.max(1, Math.min(25, Number(argv[++i]) || 10));
    } else if (token === '--limit' && argv[i + 1]) {
      const n = Number(argv[++i]);
      args.limit = Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
    } else if (token === '--only-priority') {
      args.onlyPriority = true;
    } else if (token === '--force') {
      args.force = true;
    } else if (token === '--force-manual') {
      args.forceManual = true;
    } else if (token === '--dry-run') {
      args.dryRun = true;
    }
  }
  args.langs = args.langs && args.langs.length > 0 ? args.langs : [args.lang];
  return args;
}

async function executeD1Query({ accountId, databaseId, apiToken, sql, params = [] }) {
  const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/d1/database/${databaseId}/query`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ sql, params }),
  });

  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload?.success) {
    const msg =
      payload?.errors?.map((e) => e.message).join('; ') || `Cloudflare D1 API HTTP ${response.status}`;
    throw new Error(msg);
  }
  return payload.result?.[0]?.results || [];
}

async function callGeminiTranslate({ apiKey, model, sourceLang = 'de', targetLang = 'en', items }) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const prompt = buildTranslationBatchPrompt({
    sourceLang,
    targetLang,
    items,
  });

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Gemini API HTTP ${res.status}: ${text.slice(0, 200)}`);
  }

  const json = await res.json();
  const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const expectedIds = items.map((it) => it.id);
  const parsed = parseTranslationBatchResponse(rawText, expectedIds);
  if (!parsed) {
    throw new Error('Gemini-Antwort enthielt kein gültiges Übersetzungs-JSON.');
  }
  return parsed;
}

function isPriorityEvent(ev) {
  const cc = String(ev.country_code ?? ev.countryCode ?? '').trim().toUpperCase();
  const isWsdc = Number(ev.wsdc || 0) === 1 || ev.wsdc === true;
  const isPro = Number(ev.pro || 0) === 1 || ev.pro === true;
  return isWsdc || isPro || (cc && cc !== 'DE');
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const accountId = String(process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = String(process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const databaseId = String(process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();
  const geminiApiKey = String(process.env.GEMINI_API_KEY || '').trim();
  const geminiModel =
    String(process.env.GEMINI_MODEL_TRANSLATE || '').trim() ||
    String(process.env.GEMINI_MODEL || '').trim() ||
    DEFAULT_GEMINI_MODEL;

  let events = [];
  const existingByLang = new Map();
  for (const lang of args.langs) {
    existingByLang.set(lang, new Map());
  }

  if (args.input) {
    const raw = JSON.parse(await fs.readFile(args.input, 'utf8'));
    events = Array.isArray(raw) ? raw : Array.isArray(raw.events) ? raw.events : [];
    console.log(`ℹ Lade ${events.length} Events aus lokaler Datei: ${args.input}`);
  } else {
    if (!accountId || !apiToken || !databaseId) {
      throw new Error(
        'Cloudflare D1 Credentials fehlen (CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN / CLOUDFLARE_D1_DATABASE_ID).',
      );
    }

    events = await executeD1Query({
      accountId,
      databaseId,
      apiToken,
      sql: `SELECT id, titel, status, country_code, region, region_label, ort, source_lang, wsdc, pro, beschreibung, highlight, mitgliedschaft, preis
            FROM events
            WHERE lower(status) IN ('aktiv', 'manuell')
            ORDER BY datum ASC, titel ASC;`,
    });

    const placeholders = args.langs.map(() => '?').join(', ');
    let existingRows = [];
    try {
      existingRows = await executeD1Query({
        accountId,
        databaseId,
        apiToken,
        sql: `SELECT event_id, lang, source_hash, is_manual FROM event_translations WHERE lang IN (${placeholders});`,
        params: args.langs,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/no such table/i.test(msg)) throw err;
      // Tabelle & Index nur einmalig anlegen, falls sie noch fehlen (spart DDL-Calls bei jedem Sync)
      await executeD1Query({
        accountId,
        databaseId,
        apiToken,
        sql: `CREATE TABLE IF NOT EXISTS event_translations (
                event_id TEXT NOT NULL,
                lang TEXT NOT NULL CHECK (lang IN ('en', 'de', 'fr', 'pl')),
                beschreibung TEXT NOT NULL DEFAULT '',
                highlight TEXT NOT NULL DEFAULT '',
                mitgliedschaft TEXT NOT NULL DEFAULT '',
                preis TEXT NOT NULL DEFAULT '',
                source_hash TEXT NOT NULL DEFAULT '',
                is_manual INTEGER NOT NULL DEFAULT 0 CHECK (is_manual IN (0, 1)),
                provider TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
                PRIMARY KEY (event_id, lang)
              );`,
      });
      await executeD1Query({
        accountId,
        databaseId,
        apiToken,
        sql: `CREATE INDEX IF NOT EXISTS idx_event_translations_lang ON event_translations (lang);`,
      });
      existingRows = [];
    }

    for (const row of existingRows) {
      const rowLang = String(row.lang || '').trim().toLowerCase();
      const map = existingByLang.get(rowLang);
      if (!map) continue;
      map.set(String(row.event_id), {
        sourceHash: String(row.source_hash || ''),
        isManual: Number(row.is_manual || 0) === 1,
      });
    }
    const countsLabel = args.langs
      .map((l) => `${l.toUpperCase()}=${existingByLang.get(l)?.size ?? 0}`)
      .join(', ');
    console.log(
      `✓ ${events.length} aktive Events & vorhandene Übersetzungen (${countsLabel}) in einem Durchlauf aus D1 geladen.`,
    );
  }

  let totalSaved = 0;
  let totalFailedBatches = 0;

  for (const targetLang of args.langs) {
    const existingMap = existingByLang.get(targetLang) || new Map();
    const queue = [];
    let eligibleTotal = 0;
    let skippedScope = 0;
    let skippedManual = 0;
    let skippedUpToDate = 0;
    let skippedEmpty = 0;

    for (const ev of events) {
      const id = String(ev.id || '').trim();
      if (!id) continue;
      if (args.onlyPriority && !isPriorityEvent(ev)) continue;
      if (!shouldTranslateEventToTargetLang(ev, targetLang)) {
        skippedScope += 1;
        continue;
      }

      const fields = cleanTranslationFields({
        beschreibung: ev.beschreibung,
        highlight: ev.highlight,
        mitgliedschaft: ev.mitgliedschaft,
        preis: ev.preis,
      });
      if (!hasAnyTranslationText(fields)) {
        skippedEmpty += 1;
        continue;
      }

      eligibleTotal += 1;
      const sourceHash = await computeTranslationSourceHash(fields);
      const existing = existingMap.get(id);
      if (existing?.isManual && !args.forceManual) {
        skippedManual += 1;
        continue;
      }
      if (!args.force && existing && existing.sourceHash === sourceHash) {
        skippedUpToDate += 1;
        continue;
      }

      const rawSrc = String(ev.source_lang ?? ev.sourceLang ?? 'de').trim().toLowerCase();
      const sourceLang = ['de', 'en', 'fr', 'pl'].includes(rawSrc) ? rawSrc : 'de';
      queue.push({ id, titel: String(ev.titel || ''), sourceLang, fields, sourceHash });
    }

    const selected = args.limit ? queue.slice(0, args.limit) : queue;
    console.log(
      `ℹ [${targetLang.toUpperCase()}] Übersetzungs-Queue: ${selected.length} Events zu übersetzen (gesamt fällig: ${queue.length}, Scope: ${eligibleTotal}, übersprungen Scope: ${skippedScope}, aktuell: ${skippedUpToDate}, manuell geschützt: ${skippedManual}, ohne Text: ${skippedEmpty}).`,
    );

    if (args.dryRun || selected.length === 0) {
      if (args.dryRun) {
        console.log(`ℹ [${targetLang.toUpperCase()}] Dry-Run aktiv – keine Gemini-Aufrufe und keine D1-Schreibvorgänge.`);
      }
      continue;
    }

    if (!geminiApiKey) {
      throw new Error('GEMINI_API_KEY fehlt für die Übersetzung.');
    }

    let savedCount = 0;
    let failedBatches = 0;

    // Batches nach Quellsprache gruppieren (aktuell i. d. R. 'de', künftig auch 'fr'/'pl')
    const bySourceLang = new Map();
    for (const item of selected) {
      if (!bySourceLang.has(item.sourceLang)) bySourceLang.set(item.sourceLang, []);
      bySourceLang.get(item.sourceLang).push(item);
    }

    let totalBatches = 0;
    for (const list of bySourceLang.values()) {
      totalBatches += Math.ceil(list.length / args.batchSize);
    }
    let batchIdx = 0;

    for (const [sourceLang, list] of bySourceLang.entries()) {
      for (let i = 0; i < list.length; i += args.batchSize) {
        const batch = list.slice(i, i + args.batchSize);
        batchIdx += 1;
        console.log(
          `→ [${targetLang.toUpperCase()}] Batch ${batchIdx}/${totalBatches} (${batch.length} Events, ${sourceLang.toUpperCase()}→${targetLang.toUpperCase()}) via ${geminiModel}…`,
        );

        try {
          const translatedMap = await callGeminiTranslate({
            apiKey: geminiApiKey,
            model: geminiModel,
            sourceLang,
            targetLang,
            items: batch.map((it) => ({ id: it.id, titel: it.titel, fields: it.fields })),
          });

          for (const item of batch) {
            const tr = translatedMap[item.id];
            if (!tr) {
              console.warn(`  ⚠ Keine Übersetzung für ${item.id} in Gemini-Antwort.`);
              continue;
            }
            await executeD1Query({
              accountId,
              databaseId,
              apiToken,
              sql: `INSERT INTO event_translations (
                      event_id, lang, beschreibung, highlight, mitgliedschaft, preis,
                      source_hash, is_manual, provider, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
                    ON CONFLICT(event_id, lang) DO UPDATE SET
                      beschreibung = excluded.beschreibung,
                      highlight = excluded.highlight,
                      mitgliedschaft = excluded.mitgliedschaft,
                      preis = excluded.preis,
                      source_hash = excluded.source_hash,
                      is_manual = excluded.is_manual,
                      provider = excluded.provider,
                      updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');`,
              params: [
                item.id,
                targetLang,
                tr.beschreibung || '',
                tr.highlight || '',
                tr.mitgliedschaft || '',
                tr.preis || '',
                item.sourceHash,
                `gemini:${geminiModel}`,
              ],
            });
            savedCount += 1;
          }
          console.log(
            `  ✓ [${targetLang.toUpperCase()}] Batch ${batchIdx}/${totalBatches} gespeichert (${savedCount}/${selected.length}).`,
          );
        } catch (err) {
          failedBatches += 1;
          console.error(
            `  ✗ [${targetLang.toUpperCase()}] Batch ${batchIdx}/${totalBatches} fehlgeschlagen:`,
            err instanceof Error ? err.message : err,
          );
        }

        // Kurze Pause zwischen Batches gegen Rate-Limits
        if (batchIdx < totalBatches) {
          await new Promise((r) => setTimeout(r, 800));
        }
      }
    }

    totalSaved += savedCount;
    totalFailedBatches += failedBatches;
    const remainingMissing = Math.max(0, queue.length - savedCount);
    const coveredAfter = Math.max(0, eligibleTotal - remainingMissing);
    const coveragePct = eligibleTotal > 0 ? Math.round((coveredAfter / eligibleTotal) * 100) : 100;
    console.log(
      `✓ Fertig [${targetLang.toUpperCase()}]: ${savedCount} Übersetzungen in D1 gespeichert, ${failedBatches} fehlgeschlagene Batches · ${targetLang.toUpperCase()}-Abdeckung: ${coveredAfter}/${eligibleTotal} (${coveragePct}%).`,
    );
  }

  if (totalFailedBatches > 0 && totalSaved === 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('✗ D1-Übersetzung fehlgeschlagen:', err instanceof Error ? err.message : err);
  process.exit(1);
});
