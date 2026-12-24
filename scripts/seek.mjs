// node scripts/seek.mjs <url> <outDir> <size: desktop|phone|WxH> p1[@t] p2 ...   — capture arbitrary scroll positions via the ?capture hook
import { mkdirSync } from 'node:fs';
import { launch, openPage, SIZES } from './browser.mjs';
const [url, out, sizeArg, ...ps] = process.argv.slice(2);
let size = SIZES.find((s) => s.name === sizeArg) || (sizeArg === 'phone' ? SIZES[1] : SIZES[0]);
if (/^\d+x\d+$/.test(sizeArg)) { const [w, h] = sizeArg.split('x').map(Number); size = { ...SIZES[0], name: sizeArg, width: w, height: h, viewport: { width: w, height: h } }; }
const browser = await launch();
const u = new URL(url); u.searchParams.set('capture', '');
const { page, context, problems } = await openPage(browser, size, u.toString());
await page.waitForFunction(() => window.__cine);
await page.evaluate(() => window.__cine.ready);
mkdirSync(out, { recursive: true });
for (const a of ps) {
  const [p, t = 6] = a.split('@').map(Number);
  await page.evaluate(([p, t]) => window.__cine.seek(p, t), [p, t]);
  await page.screenshot({ path: `${out}/p${p.toFixed(3)}${a.includes('@') ? `-t${t}` : ''}.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
}
if (problems.length) console.log(problems.join('\n'));
await context.close(); await browser.close();
