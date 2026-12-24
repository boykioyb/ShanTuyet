// pnpm verify [url] [--art art-stub]
// Behaviour checks: determinism, monotonic painting, frame time, real scrolling, the end of the page,
// wide-screen framing, reduced motion, restoring the reading position, lost downloads, no-WebGL.
import { createHash } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import sharp from 'sharp';
import { launch, openPage, engine, SIZES, cli } from './browser.mjs';

const { opt, withParams } = cli();
const out = opt('out', 'shots/verify');
mkdirSync(out, { recursive: true });
const browser = await launch();
const results = [];
const check = (name, ok, info = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`);
};
// a check this engine cannot run: named and counted, never a pass
const skipped = [];
const skip = (name, reason) => {
  skipped.push(name);
  console.log(`SKIP  ${name} — ${reason}`);
};
// share of pixels that visibly differ between two screenshots
const differ = async (a, b) => {
  const [x, y] = await Promise.all([a, b].map((s) => sharp(s).greyscale().raw().toBuffer()));
  let n = 0;
  for (let i = 0; i < x.length; i++) if (Math.abs(x[i] - y[i]) > 24) n++;
  return n / x.length;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// the last screen as laid out: document length, lockup, colophon and the chrome around them
const endOfPage = (page) => page.evaluate(() => {
  const el = (s) => document.querySelector(s);
  const box = (s) => el(s).getBoundingClientRect().toJSON();
  const stage = el('.stage'), foot = el('.foot');
  return {
    W: innerWidth, H: innerHeight,
    extra: document.documentElement.scrollHeight - (stage.offsetTop + stage.offsetHeight),
    left: document.documentElement.scrollHeight - innerHeight - scrollY,
    view: box('.view'), ending: box('.ending'), foot: box('.foot'), brand: box('.brand'), rail: box('.rail'),
    footShown: getComputedStyle(foot).visibility === 'visible' && +getComputedStyle(foot).opacity === 1,
    footText: foot.textContent.trim(),
  };
});
const footHidden = (page) => page.evaluate(() => getComputedStyle(document.querySelector('.foot')).visibility === 'hidden');
const toEnd = async (page) => {
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await sleep(2500);
};
const inside = (r, e) => r.left >= 0 && r.top >= 0 && r.right <= e.W && r.bottom <= e.H;
const apart = (a, b) => a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
const hash = (page) => page.evaluate(() => document.querySelector('.paint').toDataURL()).then((s) => createHash('sha1').update(s).digest('hex').slice(0, 12));

let holds = [];
for (const size of SIZES) {
  const { page, context, problems } = await openPage(browser, size, withParams(['capture']));
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  holds = await page.evaluate(() => window.__cine.chapters);
  const seek = (p, t = 6) => page.evaluate(([p, t]) => window.__cine.seek(p, t), [p, t]);

  for (const p of [0, 0.23, 0.36, 0.6, 0.93]) {
    await seek(p);
    const a = await hash(page);
    await seek(p > 0.5 ? 0.2 : 0.8);
    const b = await hash(page);
    await seek(p);
    const c = await hash(page);
    check(`${size.name} same frame after leaving and returning to p=${p}`, a === c && a !== b, `${a} ${c}`);
  }

  const drops = await page.evaluate(() => {
    let prev = null, worst = 0;
    for (let i = 0; i <= 2000; i++) {
      const v = window.__cine.inspect(i / 2000);
      if (prev) v.forEach((x, k) => (worst = Math.max(worst, prev[k] - x)));
      prev = v;
    }
    return worst;
  });
  check(`${size.name} camera-painted strokes never un-paint while scrolling forward`, drops < 0.002, `largest drop ${drops.toFixed(5)}`);

  for (const p of [0.05, 0.245, 0.36, 0.615, 0.845, 0.97]) {
    await seek(p);
    const b = await page.evaluate(() => window.__cine.bench(90));
    console.log(`      ${size.name} p=${p}: ${b.ms.toFixed(2)} ms/frame, ${b.draws} draws, ${(b.pixels / 1e6).toFixed(2)} MP, ${b.gpu}`);
  }
  check(`${size.name} console clean`, !problems.length, problems.join(' | '));
  await context.close();
}

// ---- frame time at the full pixel budget (retina desktop)
{
  const retina = { ...SIZES[0], name: '1440x900@2x', deviceScaleFactor: 2 };
  const { page, context, problems } = await openPage(browser, retina, withParams(['capture']));
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  let worst = 0;
  for (const p of [0.05, 0.245, 0.36, 0.615, 0.845, 0.93, 0.97]) {
    await page.evaluate((p) => window.__cine.seek(p, 6), p);
    const b = await page.evaluate(() => window.__cine.bench(120));
    worst = Math.max(worst, b.ms);
    console.log(`      ${retina.name} p=${p}: ${b.ms.toFixed(2)} ms/frame, ${b.draws} draws, ${(b.pixels / 1e6).toFixed(2)} MP`);
  }
  check('frame time within 16.7 ms at 2.6 MP', worst < 16.7 && !problems.length, `worst ${worst.toFixed(2)} ms`);
  await context.close();
}

// ---- odd shapes: the sun leaves and stays gone, very wide screens see no more than 16:9
for (const [width, height] of [[2560, 1080], [3440, 1440], [1024, 768], [820, 1180], [390, 844]]) {
  const { page, context, problems } = await openPage(browser, { name: 'odd', viewport: { width, height }, deviceScaleFactor: 1 }, withParams(['capture']));
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  const r = await page.evaluate(() => {
    const seen = [];
    let widest = 0, relieved = 0;
    for (let i = 0; i <= 500; i++) {
      const p = i / 500;
      const boxes = window.__cine.boxes(p, 'sky.sun');
      if (p >= 0.2 && boxes.some((b) => b.right > 0 && b.left < b.W && b.bottom > 0 && b.top < b.H)) seen.push(p);
      // world width on screen against what a 16:9 screen shows at the same keyframe
      const c = window.__cine.camera(p);
      // (chapters 3 to 5 give some of the wide-screen magnification back so their trees stay whole)
      if (innerWidth / innerHeight < 0.8) continue;
      const w = innerWidth / innerHeight / c.fit / (16 / 9);
      if (p <= 0.225 || p >= 0.81) widest = Math.max(widest, w);
      else relieved = Math.max(relieved, w);
    }
    return { seen: seen.length, first: seen[0], widest, relieved, scroll: document.documentElement.scrollWidth - innerWidth };
  });
  check(`${width}x${height} the sun has left the frame for good by p=0.2`, !r.seen, r.seen ? `seen from p ${r.first}` : '');
  check(`${width}x${height} no wider view than 16:9 (1.25 of it around the trees), no horizontal scroll, console clean`, r.widest <= 1.001 && r.relieved <= 1.25 && r.scroll <= 0 && !problems.length, `${r.widest.toFixed(3)} ${r.relieved.toFixed(3)} ${problems.join(' | ')}`);
  if (width / height > 2) {
    const m = await page.evaluate(() => [0.52, 0.58, 0.62, 0.66].map((p) => {
      const b = window.__cine.boxes(p, 'ancient.');
      return [Math.min(...b.map((x) => x.top)) / b[0].H, 1 - Math.max(...b.map((x) => x.bottom)) / b[0].H];
    }));
    check(`${width}x${height} the ancient tree and its ground keep a 3% margin`, m.flat().every((v) => v >= 0.03), m.map((x) => x.map((v) => (v * 100).toFixed(1)).join('/')).join(' '));
    const drop = await page.evaluate(() => {
      let prev = null, worst = 0;
      for (let i = 0; i <= 2000; i++) {
        const v = window.__cine.inspect(i / 2000);
        if (prev) v.forEach((x, k) => (worst = Math.max(worst, prev[k] - x)));
        prev = v;
      }
      return worst;
    });
    check(`${width}x${height} camera-painted strokes never un-paint`, drop < 0.002, `largest drop ${drop.toFixed(5)}`);
  }
  await context.close();
}

// ---- the live page: wheel, reload, resize, rail
{
  const { page, context, problems } = await openPage(browser, SIZES[0], withParams(['debug']));
  await page.waitForSelector('html.ready');
  await sleep(5200);
  await page.screenshot({ path: `${out}/live-intro-done.jpg`, type: 'jpeg' });
  const p = () => page.evaluate(() => scrollY / (document.querySelector('.stage').offsetHeight - innerHeight));
  await page.mouse.move(700, 450);
  for (let i = 0; i < 40; i++) { await page.mouse.wheel(0, 180); await sleep(30); }
  await sleep(2500);
  const down = await p();
  await page.screenshot({ path: `${out}/live-wheel-down.jpg`, type: 'jpeg' });
  for (let i = 0; i < 20; i++) { await page.mouse.wheel(0, -180); await sleep(30); }
  await sleep(2500);
  const up = await p();
  await page.screenshot({ path: `${out}/live-wheel-up.jpg`, type: 'jpeg' });
  check('wheel scrolls down and back up', down > 0.4 && up < down - 0.15, `p ${down.toFixed(3)} then ${up.toFixed(3)}`);

  await page.locator('.rail button').nth(5).click();
  await sleep(4200);
  const rail = await p();
  const current = await page.evaluate(() => [...document.querySelectorAll('.rail button')].findIndex((b) => b.hasAttribute('aria-current')));
  check('rail button travels to chapter 6', Math.abs(rail - holds[5]) < 0.01 && current === 5, `p ${rail.toFixed(3)}, current ${current + 1}`);
  await page.screenshot({ path: `${out}/live-rail-ch6.jpg`, type: 'jpeg' });

  await page.reload();
  await page.waitForSelector('html.ready');
  await sleep(1500);
  await page.screenshot({ path: `${out}/live-reload-mid.jpg`, type: 'jpeg' });
  check('reload mid-page stays in place', Math.abs((await p()) - holds[5]) < 0.02, `p ${(await p()).toFixed(3)}`);

  const before = await p();
  await page.setViewportSize({ width: 700, height: 1000 });
  await sleep(1800);
  check('resize keeps the reading position', Math.abs((await p()) - before) < 0.01, `p ${before.toFixed(3)} then ${(await p()).toFixed(3)}`);
  await page.screenshot({ path: `${out}/live-resized-portrait.jpg`, type: 'jpeg' });
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.classList.contains('portrait')]);
  check('resize to portrait, no horizontal scroll', w[0] <= w[1] && w[2], w.join(' '));

  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.evaluate(() => scrollTo(0, document.querySelector('.stage').offsetHeight - innerHeight));
  await sleep(2500);
  await page.screenshot({ path: `${out}/live-ending-1920.jpg`, type: 'jpeg' });

  const focus = [];
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.rail button').first().focus();
  // WebKit keeps Safari's default: Tab skips buttons, Alt+Tab visits every control
  await page.keyboard.press(engine === 'webkit' ? 'Alt+Tab' : 'Tab');
  await page.keyboard.press('Enter');
  await sleep(4000);
  focus.push(await p());
  check('rail works from the keyboard', Math.abs(focus[0] - holds[1]) < 0.01, `p ${focus[0].toFixed(3)}`);

  // context loss and recovery
  await page.evaluate(async () => {
    const gl = document.querySelector('.paint').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_lose_context');
    ext.loseContext();
    await new Promise((r) => setTimeout(r, 300));
    ext.restoreContext();
  });
  await sleep(2000);
  await page.screenshot({ path: `${out}/live-context-restored.jpg`, type: 'jpeg' });
  check('live page console clean', !problems.filter((x) => !/context/i.test(x)).length, problems.join(' | '));
  await context.close();
}

// ---- the end of the page: the document stops with the stage, the lockup is whole, one colophon line
for (const size of SIZES) {
  const { page, context, problems } = await openPage(browser, size, withParams([]));
  await page.waitForSelector('html.ready');
  await sleep(5200);
  const atStart = await footHidden(page);
  await page.evaluate(() => scrollTo(0, 0.9 * (document.querySelector('.stage').offsetHeight - innerHeight)));
  await sleep(2500);
  check(`${size.name} colophon hidden before the ending`, atStart && (await footHidden(page)));
  await toEnd(page);
  const e = await endOfPage(page);
  await page.screenshot({ path: `${out}/end-${size.name}.jpg`, type: 'jpeg', scale: 'css' });
  check(`${size.name} the document ends with the stage, last frame not shifted`, e.extra === 0 && Math.abs(e.left) < 1 && Math.abs(e.view.top) < 0.5, `extra ${e.extra}px, view top ${e.view.top}`);
  check(`${size.name} the whole lockup is on screen at maximum scroll`, inside(e.ending, e), `top ${e.ending.top.toFixed(1)}, bottom ${e.ending.bottom.toFixed(1)} of ${e.H}`);
  check(`${size.name} colophon visible at the end, clear of lockup and rail`, e.footShown && e.footText === '© 2026 Shanvi' && inside(e.foot, e) && apart(e.foot, e.ending) && apart(e.foot, e.rail));
  if (size.viewport.width > size.viewport.height) {
    const dx = e.foot.left - e.brand.left, dy = e.H - e.foot.bottom - e.brand.top;
    check(`${size.name} colophon aligned with the logo`, Math.abs(dx) <= 0.5 && Math.abs(dy) <= 0.5, `left off by ${dx.toFixed(2)}px, margin off by ${dy.toFixed(2)}px`);
  } else {
    const above = e.foot.top - e.ending.bottom, below = e.rail.top - e.foot.bottom;
    check(`${size.name} colophon evenly spaced between lockup and rail`, Math.abs(above - below) <= 1, `above ${above.toFixed(1)}px, below ${below.toFixed(1)}px`);
  }
  const links = await page.evaluate(() => [...document.querySelectorAll('.ending-links a')].map((a) => [a.textContent, a.getAttribute('href')]));
  check(`${size.name} the ending offers the shop and the craft`, JSON.stringify(links) === JSON.stringify([['Ghé cửa hàng', '/cua-hang/'], ['Nghề trà', '/nghe-tra/']]), links.join(' '));
  for (const [i, [label, href]] of links.entries()) {
    const link = page.locator('.ending-links a').nth(i);
    if (i) await link.focus();
    await Promise.all([page.waitForURL((u) => u.pathname === href), i ? page.keyboard.press('Enter') : link.click()]);
    check(`${size.name} "${label}" opens ${href} (${i ? 'keyboard' : 'click'})`, (await page.locator('h1').count()) === 1);
    await page.goBack();
    await page.waitForSelector('html.ready');
    await toEnd(page);
  }
  check(`${size.name} end of page console clean`, !problems.length, problems.join(' | '));
  await context.close();
}

// ---- reduced motion
{
  const { page, context, problems } = await openPage(browser, SIZES[0], withParams([]), { reducedMotion: 'reduce' });
  await page.waitForSelector('html.ready');
  await sleep(1500);
  const at = async (p) => {
    await page.evaluate((p) => scrollTo(0, Math.round(p * (document.querySelector('.stage').offsetHeight - innerHeight))), p);
    await sleep(1200);
    return page.screenshot();
  };
  const a = await at(0.55);
  const b = await at(0.64);
  const c = await at(0.72);
  check('reduced motion: one still frame per chapter', a.equals(b), 'p 0.55 = p 0.64');
  check('reduced motion: next chapter differs', !b.equals(c));
  await at(0.64);
  await page.screenshot({ path: `${out}/reduced-ch4.jpg`, type: 'jpeg' });
  await sleep(1500);
  check('reduced motion: nothing drifts', (await page.screenshot()).equals(await (async () => { await sleep(1500); return page.screenshot(); })()));
  await at(1);
  await page.screenshot({ path: `${out}/reduced-ending.jpg`, type: 'jpeg' });
  const e = await endOfPage(page);
  check('reduced motion: colophon at the end of the page', e.footShown && e.extra === 0 && inside(e.foot, e) && inside(e.ending, e));
  check('reduced motion console clean', !problems.length, problems.join(' | '));
  await context.close();
}

// ---- late textures: a slow network, reduced motion (no ticker) and a reload mid-page
for (const reducedMotion of ['reduce', 'no-preference']) {
  const context = await browser.newContext({ viewport: SIZES[0].viewport, reducedMotion });
  // delay every sprite that is not part of the first frame long enough to matter
  await context.route('**/*.webp', async (route) => { await sleep(40); await route.continue(); });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => (m.type() === 'error' || m.text().startsWith('[art]')) && errors.push(m.text()));
  await page.goto(withParams(['debug']));
  await page.waitForSelector('html.ready', { timeout: 60000 });
  await page.evaluate(() => scrollTo(0, 0.861 * (document.querySelector('.stage').offsetHeight - innerHeight)));
  await sleep(1500);
  await page.reload();
  await page.waitForSelector('html.ready', { timeout: 60000 });
  await sleep(2500);
  const startP = await page.evaluate(() => +document.documentElement.dataset.startP);
  check(`reload at chapter 6, ${reducedMotion}: the first frame loaded is the one the reader sees`, Math.abs(startP - 0.861) < 0.02, `startP ${startP}`);
  const early = await page.screenshot({ path: `${out}/reload-ch6-${reducedMotion}.jpg`, type: 'jpeg' });
  await page.waitForLoadState('networkidle', { timeout: 120000 });
  await sleep(2500);
  const p = await page.evaluate(() => scrollY / (document.querySelector('.stage').offsetHeight - innerHeight));
  const late = await page.screenshot({ path: `${out}/reload-ch6-${reducedMotion}-loaded.jpg`, type: 'jpeg' });
  // the still frame must be complete at ready (the live one keeps swaying and steaming)
  if (reducedMotion === 'reduce') check('reload, reduced motion: nothing pops in after ready', early.equals(late) || (await differ(early, late)) < 0.001);
  check(`reload at chapter 6, ${reducedMotion}: stays put, no errors`, Math.abs(p - 0.861) < 0.02 && !errors.length, `p ${p.toFixed(3)} ${errors.join(' | ')}`);
  await context.close();
}

// ---- the reading position: the page restores it itself, the same way in every engine
for (const reducedMotion of ['reduce', 'no-preference']) {
  const context = await browser.newContext({ viewport: SIZES[0].viewport, reducedMotion });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const home = withParams([]);
  const elsewhere = new URL('/cua-hang/', home).href;
  const settled = async () => {
    await page.waitForSelector('html.ready', { timeout: 60000 });
    await sleep(1200);
  };
  const state = () => page.evaluate(() => ({
    p: scrollY / (document.querySelector('.stage').offsetHeight - innerHeight),
    startP: +document.documentElement.dataset.startP,
    firstP: +document.documentElement.dataset.firstP,
    clipped: document.querySelector('.view').scrollTop,
  }));
  // the loader, the first frame drawn and the scroll position all agree on `want`
  const arrives = async (name, want) => {
    await settled();
    const s = await state();
    check(`${name}, ${reducedMotion}`, ['p', 'startP', 'firstP'].every((k) => Math.abs(s[k] - want) < 0.01) && !s.clipped,
      `want ${want.toFixed(3)}; p ${s.p.toFixed(3)}, startP ${s.startP}, first frame ${s.firstP}, view scrolled ${s.clipped}px`);
  };
  const scroll = (p) => page.evaluate((p) => scrollTo(0, p * (document.querySelector('.stage').offsetHeight - innerHeight)), p);

  await page.goto(home);
  await arrives('a first visit starts at the top', 0);
  for (const i of [2, 3, 5]) {
    await scroll(holds[i]);
    await sleep(600);
    await page.reload();
    await arrives(`reload restores chapter ${i + 1}`, holds[i]);
  }
  await scroll(holds[2]);
  await page.reload();
  await arrives('reload right after scrolling restores the position', holds[2]);

  // WebKit can run the script of a reloaded page before a slow stylesheet is applied
  await context.route('**/*.css', async (route) => { await sleep(700); await route.continue(); });
  await scroll(holds[3]);
  await sleep(600);
  await page.reload();
  await arrives('reload with a slow stylesheet restores the position', holds[3]);
  await context.unroute('**/*.css');
  await scroll(holds[2]);
  await sleep(600);

  await page.goto(elsewhere);
  await page.setViewportSize({ width: 820, height: 1180 });
  await page.goBack();
  await arrives('back after a change of viewport restores the same p', holds[2]);
  await page.reload();
  await arrives('reload at the new size restores the same p', holds[2]);
  await page.setViewportSize(SIZES[0].viewport);

  await page.goto(elsewhere);
  await page.goto(home);
  await arrives('a new navigation starts at the top', 0);

  await page.goto(elsewhere);
  await page.goto(`${home}#chuong-4`);
  await arrives('a #chuong-4 link lands on chapter 4', holds[3]);
  await scroll(holds[5]);
  await sleep(600);
  await page.reload();
  await arrives('reload after reading on from a chapter link keeps the reader there', holds[5]);

  const travel = async (name, want, act) => {
    await act();
    await sleep(2500);
    const s = await state();
    check(`${name}, ${reducedMotion}`, Math.abs(s.p - want) < 0.01 && !s.clipped, `want ${want.toFixed(3)}, p ${s.p.toFixed(3)}, view scrolled ${s.clipped}px`);
  };
  await travel('a chapter address typed on the page goes there', holds[1], () => page.evaluate(() => (location.hash = 'chuong-2')));
  await travel('back from it returns to where the reader was', holds[5], () => page.goBack());
  check(`restoring the position: console clean, ${reducedMotion}`, !errors.length, errors.join(' | '));
  await context.close();
}

// ---- lost downloads: sprite map requests are aborted on the way
// `blocked(file, attempt)` decides which requests die; `logged` leaves out what the browser itself
// reports about those very requests, so everything the page logs still counts
async function openLossy(files, blocked, params, pattern = '**/*.webp') {
  const context = await browser.newContext({ viewport: SIZES[0].viewport });
  const attempts = Object.fromEntries(files.map((f) => [f, 0]));
  const fileOf = (url) => files.find((f) => decodeURIComponent(url).split('?')[0].endsWith(`/${f}`));
  await context.route(pattern, (route) => {
    const file = fileOf(route.request().url());
    return file && blocked(file, ++attempts[file]) ? route.abort() : route.continue();
  });
  const page = await context.newPage();
  const logged = [], crashes = [];
  page.on('pageerror', (e) => crashes.push(e.message));
  page.on('console', (m) => {
    if (!['error', 'warning'].includes(m.type())) return;
    const own = /^\[[a-z]+\]/.test(m.text());
    if (!own && fileOf(m.location().url || '')) return;
    logged.push({ type: m.type(), text: m.text() });
  });
  await page.goto(withParams(params));
  return { context, page, attempts, logged, crashes };
}
const lines = (logged) => logged.map((m) => `${m.type}: ${m.text}`).join(' | ');

{
  // two density maps and one time map of large first-frame strokes
  const files = ['mid.m1.wash.d.webp', 'ground.g2.wash.d.webp', 'ground.g2.line~0.t.webp'];
  const frame = async (blocked) => {
    const run = await openLossy(files, blocked, ['capture']);
    await run.page.waitForFunction(() => window.__cine);
    await run.page.evaluate(() => window.__cine.ready);
    await run.page.evaluate(() => window.__cine.seek(0.36, 6));
    run.shot = await run.page.screenshot();
    await run.context.close();
    return run;
  };
  const reference = await frame(() => false);
  const retried = await frame((_, attempt) => attempt === 1);
  const lost = await frame(() => true);
  const d = await differ(reference.shot, retried.shot), control = await differ(reference.shot, lost.shot);
  const count = Object.values(retried.attempts);
  check('retry: the blocked maps are visible in the compared frame', control > 0.001, `without them ${(control * 100).toFixed(2)}% of pixels differ`);
  check('retry: one aborted request per map, the frame is complete, nothing logged', count.every((n) => n === 2) && d < 0.001 && !retried.logged.length && !retried.crashes.length,
    `requests ${count.join('/')}, ${(d * 100).toFixed(3)}% differ ${lines(retried.logged)} ${retried.crashes.join(' | ')}`);
}

{
  const file = 'mid.m1.wash.d.webp';
  let block = true;
  const run = await openLossy([file], () => block, ['debug']);
  const { page, attempts, logged, crashes } = run;
  const named = () => logged.filter((m) => m.type === 'warning' && m.text.includes(file));
  const until = async (done) => {
    for (let i = 0; i < 100 && !done(); i++) await sleep(200);
    await sleep(1000);
  };
  await page.waitForSelector('html.ready', { timeout: 60000 });
  await until(() => named().length);
  check('permanent failure: ready, four requests, exactly one warning naming the file', attempts[file] === 4 && named().length === 1 && logged.length === 1 && !crashes.length,
    `requests ${attempts[file]}; ${lines(logged)} ${crashes.join(' | ')}`);
  await sleep(4000); // the opening animation
  const before = await page.screenshot();
  await page.evaluate(() => scrollTo(0, 0.5 * (document.querySelector('.stage').offsetHeight - innerHeight)));
  await sleep(2500);
  check('permanent failure: the page still scrolls and paints', (await differ(before, await page.screenshot())) > 0.01 && !crashes.length);

  await page.evaluate(() => dispatchEvent(new Event('online')));
  await until(() => attempts[file] >= 8);
  check('back online while still failing: a second round of requests, no second warning', attempts[file] === 8 && logged.length === 1 && !crashes.length, `requests ${attempts[file]}; ${lines(logged)}`);
  block = false;
  // synthetic event: automation cannot force a real back/forward cache restore
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await until(() => attempts[file] >= 9);
  check('restored page requests the missing map again', attempts[file] === 9 && logged.length === 1 && !crashes.length, `requests ${attempts[file]}`);
  await run.context.close();
}

// ---- the art manifest is lost on the way
{
  const file = `${opt('art', 'art')}/manifest.json`;
  const lossy = (blocked) => openLossy([file], blocked, ['debug'], '**/manifest.json');
  const stateOf = (page) => page.evaluate(() => ({
    gl: !document.documentElement.classList.contains('no-gl'),
    started: document.documentElement.dataset.startP !== undefined,
  }));

  const once = await lossy((_, attempt) => attempt === 1);
  await once.page.waitForSelector('html.ready', { timeout: 60000 });
  await sleep(1000);
  const s = await stateOf(once.page);
  check('manifest aborted once: the painting loads, nothing logged', s.gl && s.started && once.attempts[file] === 2 && !once.logged.length && !once.crashes.length,
    `requests ${once.attempts[file]}; ${lines(once.logged)} ${once.crashes.join(' | ')}`);
  await once.context.close();

  let block = true;
  const run = await lossy(() => block);
  const { page, attempts, logged, crashes } = run;
  await page.waitForSelector('html.ready.no-gl', { timeout: 60000 });
  await sleep(2000);
  await page.screenshot({ path: `${out}/no-manifest.jpg`, type: 'jpeg' });
  check('manifest lost for good: still posters, four requests, exactly one warning',
    attempts[file] === 4 && logged.length === 1 && logged[0].type === 'warning' && !crashes.length && (await page.locator('#chuong-1').isVisible()),
    `requests ${attempts[file]}; ${lines(logged)} ${crashes.join(' | ')}`);
  block = false;
  // synthetic event: automation cannot drop and restore the network for the page alone
  await page.evaluate(() => dispatchEvent(new Event('online')));
  const back = await page.waitForSelector('html:not(.no-gl)', { timeout: 30000 }).then(() => true, () => false);
  check('manifest back online: the painting replaces the posters, no new warning', back && attempts[file] === 5 && logged.length === 1 && !crashes.length,
    `requests ${attempts[file]}; ${lines(logged)} ${crashes.join(' | ')}`);
  await run.context.close();
}

// ---- the GPU context dies while the first sprites are still downloading
{
  const context = await browser.newContext({ viewport: SIZES[0].viewport });
  await context.route('**/*.webp', async (route) => { await sleep(40); await route.continue(); });
  const page = await context.newPage();
  const crashes = [];
  page.on('pageerror', (e) => crashes.push(e.message));
  await page.goto(withParams(['debug']));
  // some first-frame sprites are in, the loader is still up
  await page.waitForFunction(() => parseInt(document.querySelector('.loader-pct')?.textContent) > 0, null, { polling: 20 });
  const during = await page.evaluate(async () => {
    const loading = !document.documentElement.classList.contains('ready');
    const ext = document.querySelector('.paint').getContext('webgl2').getExtension('WEBGL_lose_context');
    ext.loseContext();
    await new Promise((r) => setTimeout(r, 300));
    ext.restoreContext();
    return loading;
  });
  const ready = await page.waitForSelector('html.ready', { timeout: 30000 }).then(() => true, () => false);
  check('context lost while loading: the page still becomes ready', during && ready && !crashes.length, `lost during loading ${during}, ready ${ready} ${crashes.join(' | ')}`);
  await context.close();
}

// ---- no CJK ideograph anywhere on the page
{
  const { page, context } = await openPage(browser, SIZES[0], withParams([]));
  await page.waitForSelector('html.ready');
  const glyphs = await page.evaluate(() => {
    const found = [];
    const add = (text) => found.push(...(text.match(/\p{Script=Han}/gu) || []));
    add(document.title + document.documentElement.innerHTML.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''));
    for (const el of document.body.querySelectorAll('*')) for (const pseudo of ['::before', '::after']) add(getComputedStyle(el, pseudo).content);
    return found;
  });
  check('no CJK ideograph anywhere on the page', !glyphs.length, glyphs.join(' '));
  await context.close();
}

// ---- no WebGL2
{
  const context = await browser.newContext({ viewport: SIZES[0].viewport });
  await context.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest); };
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(withParams([]));
  await page.waitForSelector('html.ready.no-gl');
  await sleep(4500);
  await page.screenshot({ path: `${out}/no-gl.jpg`, type: 'jpeg' });
  const posters = await page.evaluate(() => [...document.querySelectorAll('.fallback img')].map((i) => i.naturalWidth));
  check('without WebGL2 all seven posters load', posters.length === 7 && posters.every((w) => w === 1600), posters.join(' '));
  check('without WebGL2 the text still tells the story', (await page.locator('#chuong-1').isVisible()) && !errors.length, errors.join(' | '));
  await toEnd(page);
  const e = await endOfPage(page);
  await page.screenshot({ path: `${out}/no-gl-end.jpg`, type: 'jpeg' });
  check('without WebGL2: colophon at the end of the page', e.footShown && e.extra === 0 && inside(e.foot, e) && inside(e.ending, e));
  await page.evaluate((p) => scrollTo(0, p * (document.querySelector('.stage').offsetHeight - innerHeight)), holds[3]);
  await sleep(600);
  await page.reload();
  await page.waitForSelector('html.ready.no-gl');
  await sleep(1500);
  const at = await page.evaluate(() => [scrollY / (document.querySelector('.stage').offsetHeight - innerHeight), [...document.querySelectorAll('.fallback img')].findIndex((i) => i.classList.contains('on'))]);
  check('without WebGL2: reload restores the chapter and its poster', Math.abs(at[0] - holds[3]) < 0.01 && at[1] === 3, `p ${at[0].toFixed(3)}, poster ${at[1] + 1}`);
  await context.close();
}

await browser.close();
const failed = results.filter((ok) => !ok).length;
console.log(`${engine}: ${results.length - failed} passed, ${skipped.length} skipped, ${failed} failed`);
process.exit(failed ? 1 : 0);
