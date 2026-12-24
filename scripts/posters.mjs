// pnpm posters [url] [--art art-r1]
// Renders public/fallback/ch1…ch7.webp (no-WebGL stills) and public/og.jpg from the live painting.
import { mkdirSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { launch, openPage, cli } from './browser.mjs';

const { withParams } = cli();
const browser = await launch();
let failed = 0;
// written after the browser is done: a dev server reloads pages when public/ changes
const files = [];

async function shoot(viewport, params, run) {
  const url = new URL(withParams(params));
  url.searchParams.set('scale', '2x');
  const { page, context, problems } = await openPage(browser, { name: 'poster', viewport, deviceScaleFactor: 1 }, url.href);
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  await run(page);
  if (problems.length) {
    failed += problems.length;
    console.log(problems.join('\n'));
  }
  await context.close();
}

const rest = (page, i) => page.evaluate((i) => window.__cine.rest(i), i);

await shoot({ width: 1600, height: 1000 }, ['capture', 'clean'], async (page) => {
  const count = await page.evaluate(() => window.__cine.count);
  for (let i = 0; i < count; i++) {
    await rest(page, i);
    files.push([`public/fallback/ch${i + 1}.webp`, await sharp(await page.screenshot()).webp({ quality: 82 }).toBuffer()]);
  }
});

// social image: the finale with the brand lockup, without page chrome
await shoot({ width: 1200, height: 630 }, ['capture'], async (page) => {
  await page.addStyleTag({ content: `
    .masthead, .rail, .cue, .ending-links { display: none !important; }
    /* centred: social cards are often cropped to a square */
    .ending { left: 50% !important; translate: -50% 0 !important; top: 4svh !important; }
    .ending-logo { width: 170px !important; margin-bottom: .25rem !important; }
    .ending-vi { margin-top: .1rem !important; }
  ` });
  // a wider frame than the site's finale: tighter, so neither the workshop nor the world's edge shows
  await page.evaluate(() => window.__cine.rest(window.__cine.count, { x: 7100, y: 385, zoom: 1.2, fit: 1 }));
  files.push(['public/og.jpg', await page.screenshot({ type: 'jpeg', quality: 88 })]);
});

await browser.close();
if (!failed) {
  mkdirSync('public/fallback', { recursive: true });
  for (const [path, data] of files) {
    writeFileSync(path, data);
    console.log(path);
  }
}
process.exit(failed ? 1 : 0);
