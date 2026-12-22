#!/usr/bin/env node
/**
 * Erzeugt die Hannover-Favicons (Vorschlag A: echtes Tanzpaar-Logo auf Weiß,
 * ohne Bogentext) direkt aus public/logo-hannover.jpg via Playwright/Chromium.
 */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const LOCAL_LOGO_PATH = path.resolve(process.cwd(), 'public/logo-hannover.jpg');
const PUBLIC_DIR = path.resolve(process.cwd(), 'public');

const logoB64 = fs.readFileSync(LOCAL_LOGO_PATH).toString('base64');

const OUTPUTS = [
  { file: 'favicon-32x32.png', size: 32, rounded: true },
  { file: 'favicon-64x64.png', size: 64, rounded: true },
  { file: 'apple-touch-icon.png', size: 180, rounded: false },
];

const browser = await chromium.launch({ headless: true });

for (const { file, size, rounded } of OUTPUTS) {
  const page = await browser.newPage();
  const html = `<!DOCTYPE html>
  <html><body style="margin:0;background:transparent;">
  <canvas id="c" width="${size}" height="${size}"></canvas>
  <script>
    const img = new Image();
    img.onload = () => {
      const w = ${size};
      const canvas = document.getElementById('c');
      const ctx = canvas.getContext('2d');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      if (${rounded}) {
        const r = Math.round(w * 0.22);
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.arcTo(w, 0, w, w, r);
        ctx.arcTo(w, w, 0, w, r);
        ctx.arcTo(0, w, 0, 0, r);
        ctx.arcTo(0, 0, w, 0, r);
        ctx.closePath();
        ctx.clip();
      }

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, w);

      const cx = img.width * 0.50;
      const cy = img.height * 0.535;
      const crop = img.height * 0.54;
      const pad = ${rounded} ? 0.03 : 0.08;
      ctx.drawImage(img, cx - crop / 2, cy - crop / 2, crop, crop, w * pad, w * pad, w * (1 - pad * 2), w * (1 - pad * 2));

      // Mask arched text around the couple so only the dancers remain
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, w * 0.14);
      ctx.quadraticCurveTo(w * 0.5, w * 0.04, 0, w * 0.14);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(w * 0.02, w * 0.10, w * 0.22, 0, Math.PI * 2);
      ctx.arc(w * 0.98, w * 0.10, w * 0.22, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(0, w * 0.87);
      ctx.quadraticCurveTo(w * 0.5, w * 0.94, w, w * 0.87);
      ctx.lineTo(w, w);
      ctx.lineTo(0, w);
      ctx.closePath();
      ctx.fill();

      ctx.fillRect(w * 0.16, 0, w * 0.68, w * 0.155);

      window.__dataUrl = canvas.toDataURL('image/png');
    };
    img.src = 'data:image/jpeg;base64,${logoB64}';
  </script>
  </body></html>`;

  await page.setContent(html, { waitUntil: 'load' });
  await page.waitForFunction(() => Boolean(window.__dataUrl));
  const dataUrl = await page.evaluate(() => window.__dataUrl);
  await page.close();
  const buf = Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ''), 'base64');
  const outPath = path.join(PUBLIC_DIR, file);
  fs.writeFileSync(outPath, buf);
  console.log(`✓ ${file} (${size}×${size}, ${(buf.length / 1024).toFixed(1)} KB)`);
}

await browser.close();
