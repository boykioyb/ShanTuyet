// node scripts/pageshots.mjs <url> <outDir> <WxH> [maxScreens]
// Screenshots a normal-flow page one viewport at a time (after its reveal animations settle).
import { mkdirSync } from 'node:fs';
import { launch } from './browser.mjs';

const [url, outDir, size, max = '12'] = process.argv.slice(2);
const [width, height] = size.split('x').map(Number);
mkdirSync(outDir, { recursive: true });

const browser = await launch();
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: width < 500 ? 2 : 1 });
const page = await context.newPage();
const problems = [];
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
await page.goto(url, { waitUntil: 'networkidle' });

const total = await page.evaluate(() => document.documentElement.scrollHeight);
const screens = Math.min(Number(max), Math.ceil(total / height));
for (let i = 0; i < screens; i++) {
  const y = Math.min(i * height, total - height);
  await page.evaluate((top) => window.scrollTo(0, top), y);
  await page.waitForTimeout(1300);
  await page.screenshot({ path: `${outDir}/${size}-${String(i).padStart(2, '0')}.jpg`, quality: 88 });
}
console.log(`${url} ${size}: ${screens} screens of ${Math.ceil(total / height)}, page height ${total}`);
console.log(problems.length ? problems.join('\n') : 'console clean');
await browser.close();
