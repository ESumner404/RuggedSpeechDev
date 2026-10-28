// Renders the advert one frame at a time, from the page's own timeline, so every frame is exact.
//   node marketing/advert/render.mjs preview 3 9 15 ...   (a few pictures to look at)
//   node marketing/advert/render.mjs                      (all 1800 frames, 30 a second)
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';

const here = dirname(fileURLToPath(import.meta.url));
const FPS = 30;
const SECONDS = 60;
const mode = process.argv[2] === 'preview' ? 'preview' : 'all';
const frames = join(here, 'frames');
const previews = join(here, 'preview');
mkdirSync(frames, { recursive: true });
mkdirSync(previews, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('page error:', e.message));
await page.goto(pathToFileURL(join(here, 'advert.html')).href);
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => [...document.images].every((i) => i.complete));

if (mode === 'preview') {
  for (const t of process.argv.slice(3).map(Number)) {
    await page.evaluate((x) => window.seek(x), t);
    await page.screenshot({ path: join(previews, `t${String(t).replace('.', '_')}.png`) });
  }
} else {
  const total = FPS * SECONDS;
  for (let i = 0; i < total; i += 1) {
    await page.evaluate((x) => window.seek(x), i / FPS);
    await page.screenshot({ path: join(frames, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 94 });
    if (i % 150 === 0) console.log(`frame ${i} of ${total}`);
  }
}
const sfx = await page.evaluate(() => window.SFX);
writeFileSync(join(here, 'audio', 'sfx.json'), JSON.stringify(sfx));
writeFileSync(join(here, 'audio', 'cues.json'), JSON.stringify(await page.evaluate(() => window.CUES)));
await browser.close();
