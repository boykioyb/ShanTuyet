// node scripts/live.mjs <url> <outDir> — real page load (no capture hook): intro frames, then the end of the page
import { mkdirSync } from 'node:fs';
import { launch, openPage, SIZES } from './browser.mjs';
const [url, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await launch();
for (const size of SIZES) {
  const { page, context, problems } = await openPage(browser, size, url);
  await page.waitForSelector('.cine.ready', { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${out}/${size.name}-intro-1.5s.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
  await page.waitForTimeout(5000);
  await page.screenshot({ path: `${out}/${size.name}-intro-done.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${out}/${size.name}-end.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
  console.log(size.name, problems.length ? problems.join(' | ') : 'console clean');
  await context.close();
}
await browser.close();
