#!/usr/bin/env node
/**
 * Sync-Skript (v2): Liest die öffentliche Spotify-Community-Playlist API-Key-frei
 * über die Embed-Seite aus und erzeugt public/data/playlist.json.
 *
 * Aufruf: node scripts/sync-playlist.mjs
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_CONFIG } from '../src/lib/config.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_FILE = path.join(ROOT_DIR, 'public', 'data', 'playlist.json');

const PLAYLIST_ID = SITE_CONFIG.spotifyPlaylistId;
const EMBED_URL = `https://open.spotify.com/embed/playlist/${PLAYLIST_ID}`;

async function main() {
  let html;
  try {
    const res = await fetch(EMBED_URL, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; wcs-hannover-sync/2.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    html = await res.text();
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    try {
      await fs.access(OUT_FILE);
      console.warn(`[sync-playlist] Spotify nicht erreichbar (${msg}) – bestehende playlist.json bleibt erhalten.`);
      return;
    } catch {
      throw new Error(`[sync-playlist] Spotify nicht erreichbar (${msg}) und keine bestehende playlist.json vorhanden.`);
    }
  }

  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) {
    throw new Error('[sync-playlist] __NEXT_DATA__ in Spotify-Embed nicht gefunden.');
  }

  const nextData = JSON.parse(match[1]);
  const entity = nextData?.props?.pageProps?.state?.data?.entity;
  const expectedUri = `spotify:playlist:${PLAYLIST_ID}`;
  if (entity?.id !== PLAYLIST_ID || entity?.uri !== expectedUri) {
    throw new Error(
      `[sync-playlist] Unerwartete Spotify-Entity (id=${String(entity?.id)}, uri=${String(entity?.uri)}) – erwartet ${expectedUri}.`,
    );
  }
  const trackList = Array.isArray(entity.trackList) ? entity.trackList : [];

  const tracks = [];
  const seen = new Set();
  for (const item of trackList) {
    if (!item || item.isPlayable === false) continue;
    const uri = String(item.uri || '');
    const idMatch = uri.match(/^spotify:track:([A-Za-z0-9]+)$/);
    if (!idMatch) continue;
    const id = idMatch[1];
    if (seen.has(id)) continue;
    seen.add(id);

    const title = String(item.title || '').trim();
    const artist = String(item.subtitle || '')
      .replace(/\u00a0/g, ' ')
      .trim();
    const previewUrl = String(item.audioPreview?.url || '').trim();
    if (!title || !previewUrl) continue;

    tracks.push({ id, title, artist, previewUrl });
  }

  if (tracks.length === 0) {
    console.warn('[sync-playlist] Keine abspielbaren Tracks gefunden – bestehende playlist.json bleibt erhalten.');
    return;
  }

  let previousTracks = null;
  try {
    const existingRaw = await fs.readFile(OUT_FILE, 'utf8');
    const existing = JSON.parse(existingRaw);
    if (Array.isArray(existing?.tracks)) {
      previousTracks = existing.tracks;
    }
  } catch {
    /* noch keine playlist.json vorhanden */
  }

  if (previousTracks && JSON.stringify(previousTracks) === JSON.stringify(tracks)) {
    console.log(`[sync-playlist] Unverändert (${tracks.length} Tracks) – keine Änderung.`);
    return;
  }

  const payload = {
    schemaVersion: 1,
    playlistId: PLAYLIST_ID,
    generatedAt: new Date().toISOString(),
    count: tracks.length,
    tracks,
  };

  await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
  await fs.writeFile(OUT_FILE, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  console.log(`[sync-playlist] ${tracks.length} Tracks nach ${path.relative(ROOT_DIR, OUT_FILE)} geschrieben.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
