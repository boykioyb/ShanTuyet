// pnpm shots [url] [--art art-stub] [--out shots]
// Captures every chapter hold and the middle of every camera move at desktop and phone size.
import { mkdirSync } from 'node:fs';
import { launch, openPage, SIZES, cli } from './browser.mjs';

const { opt, withParams } = cli();
const out = opt('out', 'shots');
const browser = await launch();
let failed = 0;

for (const size of SIZES) {
  const { page, context, problems } = await openPage(browser, size, withParams(['capture']));
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  const holds = await page.evaluate(() => window.__cine.chapters);
  const list = [['00-intro-t2', 0, 2], ['00-start', 0, 6]];
  holds.forEach((p, i) => {
    list.push([`${i + 1}0-ch${i + 1}-hold`, p, 6]);
    if (i + 1 < holds.length) list.push([`${i + 1}5-move-${i + 1}-${i + 2}`, (p + holds[i + 1]) / 2, 6]);
  });
  list.push(['80-ending', 0.98, 6], ['81-end', 1, 6]);

  const dir = `${out}/${size.name}`;
  mkdirSync(dir, { recursive: true });
  for (const [name, p, t] of list) {
    await page.evaluate(([p, t]) => window.__cine.seek(p, t), [p, t]);
    await page.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
  }
  const layout = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth, width: innerWidth,
  }));
  console.log(`${size.name}: ${list.length} shots in ${dir}; page width ${layout.scrollWidth}/${layout.width}`);
  if (problems.length) {
    failed += problems.length;
    console.log(problems.join('\n'));
  } else console.log('  console clean');
  await context.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
