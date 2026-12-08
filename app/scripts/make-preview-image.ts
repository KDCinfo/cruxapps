// Writes public/og/site.png, the picture a shared link shows (Bluesky, Mastodon, Slack and the like), by photographing
// scripts/preview-image.html in a browser. Run it (`npm run preview-image`) when that card, the palette or a toy's
// picture changes, and raise PREVIEW_IMAGE.path's version in shared/constants/site.ts so link previews fetch it again.

import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

// 1200 by 630, what link previews ask for (PREVIEW_IMAGE in shared/constants/site.ts; a unit test checks the file).
const SIZE = { height: 630, width: 1200 };
const APP_DIR = new URL('../', import.meta.url);
const OUT = fileURLToPath(new URL('public/og/site.png', APP_DIR));

// The card loads the site's tokens, fonts and toy pictures from the app's own folders. A page opened from file://
// can't load fonts (they need CORS), so the files are served from a made-up origin instead, straight from disk.
const ORIGIN = 'http://preview-image.localhost';
const TYPES: Record<string, string> = {
  '.css': 'text/css',
  '.html': 'text/html',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ deviceScaleFactor: 1, viewport: SIZE });
await page.route(`${ORIGIN}/**`, async (route) => {
  const path = new URL(route.request().url()).pathname;
  const file = new URL(`.${path}`, APP_DIR);
  await route.fulfill({ body: await readFile(file), contentType: TYPES[extname(path)] ?? 'application/octet-stream' });
});
await page.goto(`${ORIGIN}/scripts/preview-image.html`);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: OUT });
await browser.close();
console.log(`Wrote ${OUT}`);
