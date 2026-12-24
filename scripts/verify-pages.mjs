// pnpm verify:pages [url]
// The shop and craft pages, the shared masthead and the home lockup: layout, alignment, content against
// the data, links, motion, contrast over the painting, what each page downloads.
// Full-page shots go to shots/pages/.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import sharp from 'sharp';
import { launch, engine, cli } from './browser.mjs';

const { opt, withParams } = cli();
const base = new URL(withParams([]));
const at = (path) => new URL(path, base).href;
const out = opt('out', 'shots/pages');
mkdirSync(out, { recursive: true });

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const teas = json('shared/teas.json'), catalog = json('shared/catalog.json'), world = json('shared/world.json');
const products = [...catalog.products, ...teas.localProducts];
const { contact } = catalog.brand;

const results = [];
const check = (name, ok, info = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`);
};
let skipped = 0;
const skip = (name, reason) => {
  skipped++;
  console.log(`SKIP  ${name} — ${reason}`);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const close = (a, b, tol = 0.5) => Math.abs(a - b) <= tol;
const same = (list, tol) => list.every((v) => close(v, list[0], tol));
const fmt = (v) => (+v).toFixed(1);
const uniq = (list) => [...new Set(list.map(fmt))].join('/');
const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const flat = (s) => s.replace(/\s+/g, ' ').trim(); // non-breaking spaces count as spaces
const dong = (n) => flat(`${n.toLocaleString('vi-VN')} ₫`);
const CJK = /\p{Script=Han}/u;

const SIZES = [[1440, 900], [1920, 1080], [1024, 768], [768, 1024], [390, 844], [360, 640], [320, 568]];
const SHOTS = ['1440x900', '768x1024', '390x844', '360x640'];
const PAGES = ['cua-hang', 'nghe-tra'];
const browser = await launch();
const layoutShift = await browser.newPage().then(async (p) => {
  const ok = await p.evaluate(() => PerformanceObserver.supportedEntryTypes.includes('layout-shift'));
  await p.close();
  return ok;
});

async function open(path, [width, height], { setup, ...options } = {}) {
  const phone = width < 700 && engine !== 'firefox' ? { isMobile: true, hasTouch: true } : {};
  const context = await browser.newContext({ viewport: { width, height }, screen: { width, height }, deviceScaleFactor: width < 700 ? 2 : 1, ...phone, ...options });
  const page = await context.newPage();
  const problems = [], scripts = [], fonts = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => problems.push(`requestfailed: ${r.url()}`));
  page.on('request', (r) => r.resourceType() === 'font' && fonts.push(new URL(r.url()).pathname));
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()}: ${r.url()}`);
    if (r.request().resourceType() === 'script') scripts.push(r);
  });
  // the dev server reloads pages whenever a file lands (paintings, data): keep this one still
  await page.routeWebSocket(/.*/, () => {});
  await setup?.(page);
  await page.goto(at(path));
  await page.waitForLoadState('networkidle');
  // with JavaScript off Firefox never settles a promise made in the page
  if (options.javaScriptEnabled !== false) await page.evaluate(() => document.fonts.ready);
  return { page, context, problems, scripts, fonts };
}

// every lazy painting in, so measurements and full-page shots see the finished page
const loadImages = (page) => page.evaluate(() => Promise.all([...document.images].filter((i) => i.getAttribute('src')).map((i) => {
  i.loading = 'eager';
  return i.decode().catch(() => {});
})));
const scrollThrough = async (page) => {
  const [total, step] = await page.evaluate(() => [document.documentElement.scrollHeight, innerHeight * 0.6]);
  for (let y = 0; y <= total; y += step) {
    await page.evaluate((y) => scrollTo(0, y), y);
    await sleep(60);
  }
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await sleep(1500);
};

// helpers that live in the page
const tools = (page) => page.evaluate(() => {
  window.__box = (el) => {
    const r = el.getBoundingClientRect();
    return { left: r.left, right: r.right, top: r.top + scrollY, bottom: r.bottom + scrollY, width: r.width, height: r.height };
  };
  window.__baseline = (el) => {
    const mark = document.createElement('span');
    mark.style.cssText = 'display:inline-block;width:0;height:0';
    el.prepend(mark);
    const y = mark.getBoundingClientRect().bottom + scrollY;
    mark.remove();
    return y;
  };
});

// each button's box and where the middle of its capitals lies (needs tools())
const buttons = (page, selector) => page.evaluate((selector) => [...document.querySelectorAll(selector)].map((b) => {
  const style = getComputedStyle(b);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  return { ...window.__box(b), capMiddle: window.__baseline(b) - ctx.measureText('H').actualBoundingBoxAscent / 2, spill: b.scrollWidth - b.clientWidth };
}), selector);
const luminance = (rgb) => rgb.map((c) => c / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
// the pixels of a part of the window, as they are now
const pixels = async (page, clip, scale = 'css') => (await sharp(await page.screenshot({ clip, scale })).removeAlpha().raw().toBuffer({ resolveWithObject: true }));

// a painted button: each letter against the worst pixel behind its own box (the lightest under the paper-coloured
// lettering of the primary, the darkest under the ink of the secondary), and every stroke at its own proportions
async function painted(page, selector, scale) {
  const strokes = await page.evaluate((selector) => Promise.all([...document.querySelectorAll(selector)].flatMap((b) => {
    const span = b.querySelector('span');
    return [[b, '::after'], [span, '::before'], [span, '::after']].map(async ([el, pseudo]) => {
      const s = getComputedStyle(el, pseudo);
      // both densities, so that whichever the browser paints with has arrived before the letters are sampled
      const [image] = await Promise.all([...s.backgroundImage.matchAll(/url\("?([^")]+)/g)].map(async ([, url]) => {
        const loaded = new Image();
        loaded.src = url;
        await loaded.decode().catch(() => {});
        return loaded;
      }));
      return { name: image.src.split('/').pop(), stretch: image.naturalWidth ? parseFloat(s.width) / parseFloat(s.height) / (image.naturalWidth / image.naturalHeight) : 0 };
    });
  })), selector);
  const contrasts = [];
  for (const button of await page.locator(selector).all()) {
    const { glyphs, colour } = await button.evaluate((b) => {
      const span = b.querySelector('span'), style = getComputedStyle(b);
      const ctx = document.createElement('canvas').getContext('2d');
      ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const baseline = window.__baseline(b) - scrollY, range = document.createRange(), text = span.firstChild;
      const glyphs = [...text.data].flatMap((ch, i) => {
        if (ch === ' ') return [];
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const r = range.getBoundingClientRect(), m = ctx.measureText(ch);
        return { x: r.left, y: baseline - m.actualBoundingBoxAscent, width: r.width, height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
      });
      const colour = style.color;
      b.style.transition = 'none';
      b.style.color = 'transparent';
      return { glyphs, colour };
    });
    const text = luminance(colour.match(/[\d.]+/g).slice(0, 3).map(Number));
    let worst = 21;
    for (const clip of glyphs) {
      const { data, info } = await pixels(page, clip, scale);
      for (let k = 0; k < data.length; k += info.channels) {
        const [hi, lo] = [text, luminance([data[k], data[k + 1], data[k + 2]])].sort((x, y) => y - x);
        worst = Math.min(worst, (hi + 0.05) / (lo + 0.05));
      }
    }
    await button.evaluate((b) => Object.assign(b.style, { color: '', transition: '' }));
    contrasts.push(worst);
  }
  return { contrasts, strokes, worstStretch: Math.max(...strokes.map((s) => Math.abs(s.stretch - 1))) };
}

// how much of a clip differs between two shots of it: the share of columns holding a pixel that darkened enough
function darkened(before, after, ratio) {
  const { width, height, channels } = before.info;
  let columns = 0;
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      const k = (y * width + x) * channels;
      const [a, b] = [before, after].map((s) => luminance([s.data[k], s.data[k + 1], s.data[k + 2]]));
      if ((a + 0.05) / (b + 0.05) >= ratio) { columns++; break; }
    }
  }
  return columns / width;
}

const centred = (b) => close(b.capMiddle, b.top + b.height / 2, 0.75);
const capOff = (list) => uniq(list.map((b) => b.capMiddle - b.top - b.height / 2));

const masthead = (page) => page.evaluate(() => {
  const nav = [...document.querySelectorAll('.nav a')];
  const style = getComputedStyle(nav[0]);
  const ctx = document.createElement('canvas').getContext('2d');
  ctx.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const cap = ctx.measureText('H').actualBoundingBoxAscent;
  return {
    logo: window.__box(document.querySelector('.brand-logo')),
    capMiddle: window.__baseline(nav[0]) - cap / 2,
    baselines: nav.map((a) => window.__baseline(a)),
    links: nav.map((a) => {
      const range = document.createRange();
      range.selectNodeContents(a);
      const r = range.getBoundingClientRect();
      return { left: r.left, right: r.right - parseFloat(getComputedStyle(a).letterSpacing), top: r.top };
    }),
    current: nav.filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.getAttribute('href')),
    width: document.documentElement.clientWidth,
  };
});

// text boxes that collide, leave the sheet or are cut by their own box
const textProblems = (page) => page.evaluate(() => {
  const leaves = [...document.body.querySelectorAll('*')].filter((el) =>
    !el.closest('script, style, .sr') && [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) && getComputedStyle(el).visibility === 'visible' && el.getClientRects().length);
  // a wrapped inline element is measured line by line
  const boxes = leaves.map((el) => ({ el, rects: [...el.getClientRects()], name: `${el.tagName.toLowerCase()} "${el.textContent.trim().slice(0, 24)}"` }));
  const bad = [];
  for (const [i, a] of boxes.entries()) {
    const r = a.el.getBoundingClientRect();
    if (r.left < -0.5 || r.right > document.documentElement.clientWidth + 0.5) bad.push(`outside: ${a.name}`);
    const range = document.createRange();
    range.selectNodeContents(a.el);
    const words = range.getBoundingClientRect();
    // letters wider than their own box (the trailing letter-spacing aside)
    if (words.right - (parseFloat(getComputedStyle(a.el).letterSpacing) || 0) > r.right + 1 || words.left < r.left - 1) bad.push(`clipped: ${a.name}`);
    for (const b of boxes.slice(i + 1)) {
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const hit = a.rects.some((p) => b.rects.some((q) => Math.min(p.right, q.right) - Math.max(p.left, q.left) > 0.5 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 0.5));
      if (hit) bad.push(`overlap: ${a.name} × ${b.name}`);
    }
  }
  return { bad, overflow: Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, 0) };
});

// headings and leads whose last line is a single word
const widows = (page) => page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, .lead, .tagline, .way-craft, .closing p')].filter((el) => {
  const tops = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    for (const m of node.data.matchAll(/[^ \n]+/g)) { // a non-breaking space keeps two words apart here
      const parts = [...m[0].matchAll(/[^\u00a0]+/g)];
      for (const part of parts) {
        const range = document.createRange();
        range.setStart(node, m.index + part.index);
        range.setEnd(node, m.index + part.index + part[0].length);
        tops.push(Math.round(range.getBoundingClientRect().top));
      }
    }
  }
  const last = tops.at(-1);
  return new Set(tops).size > 1 && tops.filter((t) => Math.abs(t - last) < 4).length === 1;
}).map((el) => el.textContent.trim().slice(0, 40)));

async function shopLayout(page, label, width) {
  const d = await page.evaluate(() => ({
    rows: [...document.querySelectorAll('.product')].map((row) => {
      const q = (s) => row.querySelector(s);
      const right = (e) => e.getBoundingClientRect().right;
      return {
        row: window.__box(row),
        photo: q('.print') && window.__box(q('.print')),
        ratio: q('.print img') && q('.print img').getBoundingClientRect().width / q('.print img').getBoundingClientRect().height,
        about: window.__box(q('.about')),
        buy: window.__box(q('.buy')),
        prices: [...row.querySelectorAll('.price')].map(right),
        baselines: q('.pack, .price') && [window.__baseline(q('h3')), window.__baseline(q('.pack, .price'))],
      };
    }),
    heads: [...document.querySelectorAll('.tea-head')].map((h) => ({ art: window.__box(h.querySelector('.tea-art')), text: window.__box(h.querySelector('h2')) })),
    flight: [...document.querySelectorAll('.flight li')].map((li) => ({
      li: window.__box(li),
      cup: window.__box(li.querySelector('.flight-cup')),
      name: window.__box(li.querySelector('.flight-name')),
    })),
  }));
  const photos = d.rows.filter((r) => r.photo);
  const A = [...photos.map((r) => r.photo.left), ...d.heads.map((h) => h.art.left)];
  const B = [...d.rows.map((r) => r.about.left), ...(width >= 700 ? d.heads.map((h) => h.text.left) : [])];
  const C = d.rows.map((r) => r.buy.left);
  const edges = d.rows.flatMap((r) => r.prices);
  check(`${label} columns: pictures, words and prices each on one x across all rows`, same(A) && same(B) && same(C), `x ${uniq(A)} | ${uniq(B)} | ${uniq(C)}`);
  check(`${label} price figures share one right edge`, edges.length > 0 && same(edges), `${edges.length} figures at ${uniq(edges)}`);
  check(`${label} photographs are 3:2 mounted prints`, photos.every((r) => close(r.ratio, 1.5, 0.01)), uniq(photos.map((r) => r.ratio)));
  if (width >= 1000) {
    const off = d.rows.filter((r) => r.baselines).map((r) => r.baselines[1] - r.baselines[0]);
    check(`${label} product name and first pack on one baseline`, off.every((v) => close(v, 0, 1)), `offset ${uniq(off)}`);
  }
  if (width >= 700) {
    const bottoms = d.flight.map((f) => f.cup.bottom), widths = d.flight.map((f) => f.li.width);
    const centre = d.flight.map((f) => (f.cup.left + f.cup.right - f.name.left - f.name.right) / 2);
    check(`${label} tea flight: one row, shared cup baseline, equal columns, names centred`,
      same(bottoms) && same(widths) && same(d.flight.map((f) => f.name.top)) && centre.every((v) => close(v, 0)),
      `baseline ${uniq(bottoms)}, column ${uniq(widths)}`);
  } else {
    check(`${label} stacked: photo, words, prices`, d.rows.every((r) => (!r.photo || r.photo.bottom <= r.about.top) && r.about.bottom <= r.buy.top) && same([...d.rows.map((r) => r.about.left), ...C]));
    check(`${label} tea flight: one row per tea, cups and names on one edge each`,
      d.flight.every((f, i) => !i || f.li.top >= d.flight[i - 1].li.bottom) && same(d.flight.map((f) => f.cup.left)) && same(d.flight.map((f) => f.name.left)) && same(d.flight.map((f) => f.cup.width)),
      `cup ${uniq(d.flight.map((f) => f.cup.width))} px, names at ${uniq(d.flight.map((f) => f.name.left))}`);
  }
}

async function craftLayout(page, label, width) {
  const [call] = await buttons(page, '.closing .btn');
  const sheet = await page.evaluate(() => ({ main: window.__box(document.querySelector('main')), href: document.querySelector('.closing .btn').getAttribute('href') }));
  const off = (call.left + call.right - sheet.main.left - sheet.main.right) / 2;
  check(`${label} closing button to the shop: centred, capitals in the middle of it`, sheet.href === '/cua-hang/' && close(off, 0) && centred(call) && call.height >= 48 && call.spill <= 0,
    `${fmt(call.width)}×${fmt(call.height)}, capitals off ${capOff([call])} px`);
  await page.locator('.closing .btn').scrollIntoViewIfNeeded();
  const paint = await painted(page, '.closing .btn');
  check(`${label} closing button: lettering at least 4.5:1 on its stroke, within 8% of its proportions`, paint.contrasts[0] >= 4.5 && paint.worstStretch <= 0.08,
    `${paint.contrasts[0].toFixed(1)}:1, stretch ${(paint.worstStretch * 100).toFixed(1)}%`);
  const d = await page.evaluate(() => [...document.querySelectorAll('.way')].map((w) => {
    const cup = w.querySelector('.way-cup').getBoundingClientRect();
    return {
      edges: [cup.left + (cup.width * 33) / 200, ...['h2', '.way-craft', '.way-path', '.way-more'].map((s) => window.__box(w.querySelector(s)).left)],
      steps: [...w.querySelectorAll('.step')].map((s) => ({
        box: window.__box(s), art: window.__box(s.querySelector('.step-art')), num: window.__box(s.querySelector('.step-num')),
        name: window.__box(s.querySelector('h3')), note: window.__box(s.querySelector('.step-note')),
      })),
    };
  }));
  const cols = width >= 1100 ? 6 : width >= 700 ? 3 : 1;
  if (cols > 1) {
    const fill = d.flatMap((w) => w.steps.map((s) => s.art.width / Math.min(s.box.width, 360)));
    check(`${label} step paintings fill their column`, fill.every((v) => close(v, 1, 0.005)), `painting ${uniq(d.flatMap((w) => w.steps.map((s) => s.art.width)))} × ${uniq(d.flatMap((w) => w.steps.map((s) => s.art.height)))} px`);
  }
  const all = d.flatMap((w) => w.steps.map((s, i) => [s, i % cols]));
  const columns = Array.from({ length: cols }, (_, c) => all.filter(([, i]) => i === c).map(([s]) => s.box));
  check(`${label} step columns identical across the teas (${d.map((w) => w.steps.length).join('/')} steps, ${cols} column${cols > 1 ? 's' : ''})`,
    columns.every((c) => same(c.map((b) => b.left)) && same(c.map((b) => b.width))) && same(all.map(([s]) => s.box.width)),
    `left ${columns.map((c) => uniq(c.map((b) => b.left))).join(' ')}, width ${uniq(all.map(([s]) => s.box.width))}`);
  if (cols > 1) {
    const rows = d.flatMap((w) => Array.from({ length: Math.ceil(w.steps.length / cols) }, (_, r) => w.steps.slice(r * cols, (r + 1) * cols)));
    check(`${label} painting tops, numbers, names and captions aligned in every row`, rows.every((row) => ['art', 'num', 'name', 'note'].every((k) => same(row.map((s) => s[k].top)))));
  } else {
    const off = d.flatMap((w) => w.steps.map((s) => s.num.top - s.art.top));
    check(`${label} step text starts beside the top of its painting`, same(off) && Math.abs(off[0]) <= 4, `offset ${uniq(off)} px`);
  }
  check(`${label} cup ink, name, sentence, path, first step and product line share one left edge`,
    d.every((w) => same([...w.edges, w.steps[0].box.left], 0.6)), `left ${uniq(d.flatMap((w) => w.edges))}`);
}

// ---- layout of both pages at every size (still, so measurements are of the finished page)
const chrome = {};
for (const size of SIZES) {
  const name = size.join('x');
  for (const path of PAGES) {
    const label = `${name} /${path}/`;
    const { page, context, problems, fonts } = await open(`/${path}/`, size, { reducedMotion: 'reduce' });
    await loadImages(page);
    await scrollThrough(page);
    await page.evaluate(() => scrollTo(0, 0));
    await tools(page);
    const broken = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
    const t = await textProblems(page);
    check(`${label} no horizontal overflow`, !t.overflow, `${t.overflow}px`);
    check(`${label} no text clipped or overlapping`, !t.bad.length, t.bad.slice(0, 4).join('; '));
    const lone = await widows(page);
    check(`${label} no one-word last line in headings and leads`, !lone.length, lone.join(' | '));
    check(`${label} console and network clean, no broken image`, !problems.length && !broken.length, [...problems, ...broken].join(' | '));
    const preloads = await page.evaluate(() => [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => new URL(l.href).pathname));
    check(`${label} each font fetched once, every preloaded one among them`, preloads.length > 0 && new Set(fonts).size === fonts.length && preloads.every((f) => fonts.includes(f)), `${preloads.length} preloaded, ${fonts.length} requests`);
    (chrome[name] ||= {})[path] = await masthead(page);
    await (path === 'cua-hang' ? shopLayout : craftLayout)(page, label, size[0]);
    if (SHOTS.includes(name)) await page.screenshot({ path: `${out}/${path}-${name}.jpg`, fullPage: true, type: 'jpeg', quality: 82, scale: 'css' });
    await context.close();
  }
  const home = await open('/', size);
  await home.page.waitForSelector('html.ready', { timeout: 60000 });
  await tools(home.page);
  chrome[name].home = await masthead(home.page);
  await home.context.close();
}

// ---- the masthead
for (const [name, set] of Object.entries(chrome)) {
  const all = [set.home, set['cua-hang'], set['nghe-tra']];
  const spread = Math.max(...['left', 'top', 'width', 'height'].map((k) => Math.max(...all.map((m) => m.logo[k])) - Math.min(...all.map((m) => m.logo[k]))));
  const navSpread = Math.max(...all.flatMap((m) => m.links.flatMap((l, i) => [Math.abs(l.left - all[0].links[i].left), Math.abs(l.top - all[0].links[i].top)])));
  const b = set.home.logo;
  check(`${name} logo and links identical on the three pages`, spread <= 0.5 && navSpread <= 0.5,
    `logo ${fmt(b.left)},${fmt(b.top)} ${fmt(b.width)}×${fmt(b.height)}; spread ${spread.toFixed(2)}, links ${navSpread.toFixed(2)} px`);
  const m = set['cua-hang'];
  const lettering = m.logo.top + m.logo.height * 0.69;
  const right = m.width - m.links.at(-1).right;
  const gap = m.links[0].left - m.logo.right;
  check(`${name} links on one line, capitals centred on the logo lettering, right margin mirrors the left`,
    same(m.baselines) && close(m.capMiddle, lettering, 0.75) && close(right, m.logo.left) && gap >= 8,
    `cap middle ${fmt(m.capMiddle)} vs lettering ${fmt(lettering)}, right ${fmt(right)} vs left ${fmt(m.logo.left)}, gap to logo ${fmt(gap)}`);
  check(`${name} aria-current marks the page`, set.home.current.join() === '/' && set['cua-hang'].current.join() === '/cua-hang/' && set['nghe-tra'].current.join() === '/nghe-tra/');
}

// ---- content against the data
{
  const { page, context } = await open('/cua-hang/', SIZES[0]);
  const rows = await page.evaluate(() => [...document.querySelectorAll('.tea')].flatMap((tea) => [...tea.querySelectorAll('.product')].map((row) => {
    const q = (s) => row.querySelector(s)?.textContent ?? null;
    return {
      section: tea.id, id: row.id, name: q('h3'), kind: q('.kind'), summary: q('.summary'), taste: q('.taste'),
      packs: [...row.querySelectorAll('.packs li')].map((li) => [li.querySelector('.pack').textContent, li.querySelector('s')?.textContent ?? null, li.querySelector('.price').textContent]),
      from: q('.price-from'), names: q('.pack-names'), link: row.querySelector('.action a').getAttribute('href'), action: q('.action'),
      photo: row.querySelector('.print img')?.getAttribute('src') ?? null,
    };
  })));
  const carried = teas.types.filter((t) => {
    const [p, more] = products.filter((q) => q.type === t.id);
    return p && !more && !p.photos.length && p.priceFrom == null && p.packs.every((k) => k.price == null);
  });
  const expected = teas.types.filter((t) => !carried.includes(t)).flatMap((t) => products.filter((p) => p.type === t.id).map((p) => {
    const priced = p.packs.filter((k) => k.price != null);
    const from = !priced.length && p.priceFrom != null;
    return {
      section: t.slug, id: p.id === t.slug ? '' : p.id, name: p.name, kind: [p.kind, p.pluck].filter(Boolean).join(' · '), summary: p.summary,
      taste: p.taste ? `Hương vị ${p.taste}` : null,
      packs: priced.map((k) => [k.name, k.regular > k.price ? `giá gốc ${dong(k.regular)}` : null, dong(k.price)]),
      from: from ? dong(p.priceFrom) : null,
      names: from && p.packs.length ? `Quy cách: ${p.packs.map((k) => k.name).join(' · ')}` : null,
      link: p.url ?? contact.contactPage, action: p.url ? 'Xem và đặt mua trên shanvi.vn' : 'Liên hệ Shanvi',
      photo: p.photos[0]?.src ?? null,
    };
  }));
  const norm = (v) => (typeof v === 'string' ? flat(v) : Array.isArray(v) ? v.map(norm) : v);
  const wrong = expected.flatMap((e, i) => Object.keys(e).filter((k) => !equal(norm(rows[i]?.[k]), norm(e[k]))).map((k) => `${e.name}.${k}: ${JSON.stringify(rows[i]?.[k])}`));
  check(`shop: ${expected.length} product rows with their names, packs and prices as in the data`, rows.length === expected.length && !wrong.length, wrong.slice(0, 3).join('; '));
  for (const t of carried) {
    const [p] = products.filter((q) => q.type === t.id);
    const head = await page.evaluate(([slug, id]) => {
      const section = document.getElementById(slug);
      const [how, contact] = [...section.querySelectorAll('.how a')].map((a) => ({ href: a.getAttribute('href'), box: a.getBoundingClientRect() }));
      return { rows: section.querySelectorAll('.products, .product').length, anchor: section.contains(document.getElementById(id)), how: how?.href, contact: contact?.href, level: how && contact ? contact.box.top - how.box.top : NaN, gap: how && contact ? contact.box.left - how.box.right : NaN };
    }, [t.slug, p.id]);
    check(`shop: ${t.name} is carried by its type head: no product row, anchor kept, both links side by side`,
      !head.rows && head.anchor && head.how === `/nghe-tra/#${t.slug}` && head.contact === contact.contactPage && close(head.level, 0) && head.gap >= 16, `gap ${fmt(head.gap)} px`);
  }
  const air = await page.evaluate(() => [...document.querySelectorAll('.tea')].map((tea) => {
    const last = tea.querySelector('.products > :last-child') ?? tea.querySelector('.tea-head');
    return tea.getBoundingClientRect().bottom - Math.max(...[...last.querySelectorAll('.print, .about, .buy, .tea-art, .tea-text')].map((e) => e.getBoundingClientRect().bottom));
  }));
  check('shop: every type section closes with the same air under its last words', same(air, 1), `${uniq(air)} px`);
  const struck = expected.flatMap((e) => e.packs).filter((k) => k[1]).length;
  check('shop: regular price struck through only where it is higher', (await page.locator('.packs s').count()) === struck, `${struck} struck`);
  const intro = flat(await page.locator('.intro').textContent());
  check('shop: lead is the catalogue origin, collection named', intro.includes(flat(catalog.brand.origin)) && intro.includes(`Bộ sưu tập ${catalog.brand.collection}`));
  const order = await page.evaluate(() => [...document.querySelectorAll('.order a')].map((a) => a.getAttribute('href')));
  check('shop: ordering note from the catalogue', equal(order, [`tel:${contact.phone.replace(/\D/g, '')}`, `mailto:${contact.email}`, '/nghe-tra/']) && flat(await page.locator('.order').textContent()).includes(contact.address), order.join(' '));
  await context.close();
}
{
  const { page, context } = await open('/nghe-tra/', SIZES[0]);
  const ways = await page.evaluate(() => [...document.querySelectorAll('.way')].map((w) => ({
    id: w.id,
    path: w.querySelector('.way-path').textContent,
    craft: w.querySelector('.way-craft').textContent,
    steps: [...w.querySelectorAll('.step')].map((s) => [s.querySelector('.step-num').textContent, s.querySelector('h3').textContent, s.querySelector('.step-note').textContent]),
    links: [...w.querySelectorAll('.way-more a')].map((a) => [a.textContent, a.getAttribute('href')]),
    mentions: [...w.querySelectorAll('.way-craft a')].map((a) => [a.textContent, a.getAttribute('href')]),
  })));
  const wrong = teas.types.filter((t, i) => {
    const w = ways[i];
    const steps = t.path.map((s, k) => [String(k + 1), s.name ?? teas.steps[s.step].name, s.note ?? teas.steps[s.step].caption]);
    return !w || w.id !== t.slug || flat(w.craft) !== t.craft || flat(w.path) !== steps.map((s) => s[1]).join(' · ')
      || !equal(w.steps.map((s) => s.map(flat)), steps)
      || !equal(w.links, products.filter((p) => p.type === t.id).map((p) => [p.name, `/cua-hang/#${p.id}`]));
  });
  check('craft: every step of every path in order, with its name override, and the type\'s products', ways.length === teas.types.length && !wrong.length, wrong.map((t) => t.name).join(', '));
  const mentions = ways.flatMap((w) => w.mentions.map(([text, href]) => `${w.id}: ${flat(text)} → ${href}`));
  check('craft: the quýt sentence links hồng trà', equal(mentions, ['hong-tra-quyt: hồng trà → #hong-tra']), mentions.join(', '));
  await context.close();
}

// ---- links, headings, ids, CJK, palette, the paintings' crop
{
  const docs = {};
  const read = async (path) => {
    if (!docs[path]) {
      const { page, context } = await open(path, SIZES[0]);
      if (path === '/') await page.waitForSelector('html.ready', { timeout: 60000 });
      docs[path] = await page.evaluate(() => ({
        ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
        hrefs: [...document.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')),
        text: document.title + document.documentElement.outerHTML.replace(/<(script|style)[\s\S]*?<\/\1>/g, ''),
        h: [...document.querySelectorAll('h1, h2, h3')].map((e) => +e.tagName[1]),
        lang: document.documentElement.lang,
        title: document.title,
        description: document.querySelector('meta[name="description"]').content,
      }));
      await context.close();
    }
    return docs[path];
  };
  const local = ['/', '/cua-hang/', '/nghe-tra/'];
  const external = new Set([...products.map((p) => p.url).filter(Boolean), contact.contactPage, `tel:${contact.phone.replace(/\D/g, '')}`, `mailto:${contact.email}`]);
  const dead = [];
  let total = 0;
  for (const path of local) {
    for (const href of (await read(path)).hrefs) {
      total++;
      if (external.has(href)) continue;
      const url = new URL(href, at(path));
      if (url.origin !== base.origin || !local.includes(url.pathname)) dead.push(`${path} → ${href}`);
      else if (url.hash && !(await read(url.pathname)).ids.includes(url.hash.slice(1))) dead.push(`${path} → ${href}`);
    }
  }
  check('every link is a page of the site (anchors included) or exactly a catalogue URL / tel: / mailto:', !dead.length, `${total} links ${dead.join(', ')}`);
  for (const path of local) {
    const d = await read(path);
    check(`${path} unique ids, no CJK ideograph`, new Set(d.ids).size === d.ids.length && !CJK.test(d.text), d.text.match(CJK)?.[0] ?? '');
  }
  for (const [path, title] of [['/cua-hang/', 'Cửa hàng — Shanvi'], ['/nghe-tra/', 'Nghề trà — Shanvi']]) {
    const d = await read(path);
    check(`${path} lang vi, own title and description, one h1, no skipped heading level`,
      d.lang === 'vi' && d.title === title && d.description.length > 20 && d.h.filter((n) => n === 1).length === 1 && d.h.every((n, i) => !i || n - d.h[i - 1] <= 1), d.title);
  }

  const tokens = readFileSync('src/styles/tokens.css', 'utf8');
  check('tokens.css palette matches shared/world.json', Object.entries(world.palette).every(([k, v]) => tokens.includes(`--${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}: ${v};`)));

  const cut = [];
  for (const t of teas.types) {
    const { data, info } = await sharp(`public/shop/tea-${t.id}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let x0 = info.width, y0 = info.height, x1 = 0, y1 = 0;
    for (let y = 0; y < info.height; y++) for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] <= 16) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x0 < 128 || x1 > 543 || y0 < 146 || y1 > 357) cut.push(`${t.id} x ${x0}–${x1} y ${y0}–${y1}`);
  }
  check('the crop of the tea paintings keeps all their ink', !cut.length, cut.join('; '));
  const clipped = [];
  for (const step of Object.keys(teas.steps).filter((s) => existsSync(`public/craft/${s}.webp`))) {
    const { data, info } = await sharp(`public/craft/${step}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    for (let k = 3; k < data.length; k += 4) {
      const x = ((k - 3) / 4) % info.width, y = Math.floor((k - 3) / 4 / info.width);
      if (data[k] > 16 && (x < 50 || x > 314 || y < 34 || y > 269)) {
        clipped.push(step);
        break;
      }
    }
  }
  check('the crop of the step paintings keeps all their ink', !clipped.length, clipped.join(' '));
  const missing = Object.keys(teas.steps).filter((s) => !existsSync(`public/craft/${s}.webp`) || !existsSync(`public/craft/${s}@2x.webp`));
  console.log(`      vignettes missing from public/craft (empty box on the page): ${missing.join(', ') || 'none'}`);
}

// ---- motion: layout shift, ink soaking in once, reduced motion, no JavaScript
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('[data-reveal] .ink, [data-reveal] .line')].filter((e) => getComputedStyle(e).opacity !== '1').length);
const watchShift = (page) => page.addInitScript(() => {
  window.__cls = 0;
  new PerformanceObserver((list) => list.getEntries().forEach((e) => (window.__cls += e.value))).observe({ type: 'layout-shift', buffered: true });
});
for (const size of SIZES) {
  for (const path of PAGES) {
    const label = `${size.join('x')} /${path}/`;
    const { page, context, problems } = await open(`/${path}/`, size, { setup: layoutShift ? watchShift : undefined });
    const hidden = await shown(page);
    await scrollThrough(page);
    const after = await shown(page);
    await page.evaluate(() => scrollTo(0, 0));
    await sleep(300);
    const back = await shown(page);
    if (layoutShift) {
      const cls = await page.evaluate(() => window.__cls);
      check(`${label} CLS 0`, cls === 0, cls.toFixed(4));
    } else skip(`${label} CLS 0`, `${engine} has no layout-shift performance entries`);
    check(`${label} blocks soak in on arrival and stay`, hidden > 0 && !after && !back, `hidden at load ${hidden}, after scrolling ${after}, back at top ${back}`);
    check(`${label} console and network clean while scrolling`, !problems.length, problems.join(' | '));
    await context.close();
  }
}
for (const path of PAGES) {
  const still = await open(`/${path}/`, SIZES[0], { reducedMotion: 'reduce' });
  const moving = await still.page.evaluate(() => document.getAnimations().length);
  check(`/${path}/ reduced motion: nothing hidden, nothing animating`, !(await shown(still.page)) && !moving, `${moving} animations`);
  await still.context.close();
  const plain = await open(`/${path}/`, SIZES[0], { javaScriptEnabled: false });
  const sections = await plain.page.locator('main section').count();
  check(`/${path}/ without JavaScript: all content there and visible`, sections === teas.types.length && !(await shown(plain.page)), `${sections} sections`);
  await plain.context.close();
}

// ---- what each page downloads
{
  const sizes = {};
  for (const path of ['/', '/cua-hang/', '/nghe-tra/']) {
    const { page, context, scripts } = await open(path, SIZES[0]);
    if (path === '/') await page.waitForSelector('html.ready', { timeout: 60000 });
    const styles = await page.evaluate(() => performance.getEntriesByType('resource').filter((e) => /\.css(\?|$)/.test(e.name)).map((e) => [new URL(e.name).pathname, e.decodedBodySize]));
    sizes[path] = await Promise.all(scripts.map(async (r) => ({ file: new URL(r.url()).pathname, text: await r.text() })));
    console.log(`      ${path} JS: ${sizes[path].map((s) => `${s.file} ${Buffer.byteLength(s.text)} B`).join(', ')}`);
    if (styles.length) console.log(`      ${path} CSS: ${styles.map(([f, n]) => `${f} ${n} B`).join(', ')}`);
    await context.close();
  }
  const engineCode = (s) => /\/src\/(engine|story|main)|gsap|lenis/i.test(s.file) || /webgl2|ScrollTrigger/.test(s.file.includes('@vite') ? '' : s.text);
  for (const path of ['/cua-hang/', '/nghe-tra/']) {
    check(`${path} loads none of the painting's code`, !sizes[path].some(engineCode) && sizes['/'].some(engineCode));
  }
}

// ---- the strokes are painted as the ending arrives; with less motion, or no live painting, they are simply there
for (const [mode, reducedMotion] of [['motion', 'no-preference'], ['less motion', 'reduce'], ['no WebGL', 'no-preference']]) {
  const { page, context } = await open('/', [1440, 900], { reducedMotion });
  if (mode === 'no WebGL') {
    await context.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest); };
    });
    await page.reload();
  }
  await page.waitForFunction(() => !document.querySelector('.loader') || getComputedStyle(document.querySelector('.loader')).visibility === 'hidden', null, { timeout: 30000 });
  // in every frame that shows the ending: how much of each stroke is still to be painted, and is the lettering there
  await page.evaluate(() => {
    window.__drawn = [];
    const buttons = [...document.querySelectorAll('.ending .btn')];
    const tick = () => {
      if (getComputedStyle(buttons[0]).visibility === 'visible') {
        window.__drawn.push(buttons.map((b) => ({
          left: Number(getComputedStyle(b, '::after').clipPath.match(/inset\(\S+ ([\d.]+)/)?.[1] ?? 0),
          blank: /, 0\)$|transparent/.test(getComputedStyle(b).color),
        })));
      }
      requestAnimationFrame(tick);
    };
    tick();
    scrollTo(0, document.documentElement.scrollHeight);
  });
  await page.waitForFunction(() => window.__drawn.at(-1)?.every((b) => !b.left && !b.blank), null, { timeout: 30000 });
  await page.waitForTimeout(1500);
  const drawn = await page.evaluate(() => window.__drawn);
  const between = drawn.filter(([a]) => a.left > 0 && a.left < 100).length, held = drawn.filter((f) => f.some((b) => b.left || b.blank)).length;
  const done = drawn.at(-1).every((b) => !b.left && !b.blank);
  if (mode === 'motion') check('home buttons: the strokes are drawn as the ending arrives, left to right, and finish', done && between >= 5, `${between} frames part-painted`);
  else check(`home buttons: with ${mode} the strokes and lettering are there in every frame of the ending`, done && !held, `${held} of ${drawn.length} frames held back`);
  await context.close();
}

// ---- the lettering on a dense screen, against the pixels of the @2x strokes
for (const size of [[1440, 900], [390, 844], [320, 568]]) {
  const { page, context } = await open('/?capture', size, { deviceScaleFactor: 2 });
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  await page.evaluate(() => window.__cine.seek(1, 6));
  await tools(page);
  const paint = await painted(page, '.ending .btn', 'device');
  check(`${size.join('x')} at 2x: lettering at least 4.5:1 against every pixel behind each letter`, Math.min(...paint.contrasts) >= 4.5,
    `shop ${paint.contrasts[0].toFixed(1)}:1, craft ${paint.contrasts[1].toFixed(1)}:1; ${paint.strokes[0].name}`);
  await context.close();
}

// ---- the home page without JavaScript: the name and both buttons, nothing over them
for (const size of [[1440, 900], [320, 568]]) {
  const { page, context } = await open('/', size, { javaScriptEnabled: false });
  // a real click on each (WebKit with scripts off carries out even a trial one)
  const bare = !(await page.locator('.loader').isVisible()) && !(await page.locator('.masthead').isVisible());
  const reached = [];
  for (const i of [0, 1]) {
    if (i) await page.goBack();
    await page.locator('.ending .btn').nth(i).click({ timeout: 5000 }).then(() => page.waitForURL(/\/(cua-hang|nghe-tra)\/$/, { timeout: 5000 })).catch(() => {});
    reached.push(new URL(page.url()).pathname);
  }
  check(`${size.join('x')} home without JavaScript: both buttons there and clickable`, bare && reached.join() === '/cua-hang/,/nghe-tra/', reached.join(' '));
  await context.close();
}

// ---- over the painting: the logo and links through the whole scroll, and the lockup on clear paper
const hex = (s) => luminance([1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)));
const INK = hex(world.palette.ink), INK_SOFT = hex(world.palette.inkSoft), BRONZE = hex(world.palette.bronze);
// contrast of a colour against the darkest pixel behind a box
async function against(page, clip, colour) {
  const { data, info } = await sharp(await page.screenshot({ clip, scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let darkest = 1;
  for (let k = 0; k < data.length; k += info.channels) darkest = Math.min(darkest, luminance([data[k], data[k + 1], data[k + 2]]));
  return (darkest + 0.05) / (colour + 0.05);
}
const HOME = [[1440, 900], [2560, 1080], [1920, 1080], [1024, 768], [768, 1024], [390, 844], [360, 640], [320, 568], [667, 375]];
for (const size of HOME) {
  const name = size.join('x');
  const { page, context, problems } = await open('/?capture', size);
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  // the colophon is part of the live ending: capture mode hides it
  await page.addStyleTag({ content: '.capture .foot { display: block !important; }' });
  const seek = (p) => page.evaluate((p) => window.__cine.seek(p, 6), p);
  const holds = await page.evaluate(() => window.__cine.chapters);
  const hits = [];
  for (const p of [...holds, ...holds.slice(1).map((h, i) => (h + holds[i]) / 2), 1]) {
    await seek(p);
    hits.push(...(await page.evaluate((p) => {
      const visible = (e) => getComputedStyle(e).visibility === 'visible' && e.getClientRects().length;
      const mine = [...document.querySelectorAll('.brand-logo, .nav a, .foot')].filter(visible);
      const others = [...document.querySelectorAll('.ch-meta, .ch-title, .ch-body, .rail button, .ending > *')].filter((e) => visible(e) && +getComputedStyle(e.closest('.ch') ?? e).getPropertyValue('--v') !== 0 && +getComputedStyle(e).opacity > 0.05);
      return mine.flatMap((a) => others.filter((b) => {
        const x = a.getBoundingClientRect(), y = b.getBoundingClientRect();
        return x.left < y.right && y.left < x.right && x.top < y.bottom && y.top < x.bottom;
      }).map((b) => `p=${p.toFixed(3)} ${a.className || a.textContent} × ${b.className || b.tagName}`));
    }, p)));
  }
  check(`${name} home: logo, links and colophon clear of chapter text, lockup and rail`, !hits.length && !problems.length, [...hits.slice(0, 3), ...problems].join('; '));

  // the lockup: each line made invisible, what is darkest under it against its own colour
  await seek(1);
  const lines = await page.evaluate(() => [...document.querySelectorAll('.ending-logo, .ending-en, .ending-vi, .ending-links a, .foot')].map((e) => {
    // a button counts with its whole box and is taken away entirely: paper, not its own fill, must be under it
    const whole = e.tagName === 'IMG' || e.matches('.btn');
    const range = document.createRange();
    if (whole) range.selectNode(e);
    else range.selectNodeContents(e);
    const r = range.getBoundingClientRect();
    // otherwise the letters only: the element's own veil stays
    if (whole) e.style.opacity = 0;
    else Object.assign(e.style, { color: 'transparent', textDecorationColor: 'transparent' });
    return { x: r.left, y: r.top, width: r.width - (whole ? 0 : parseFloat(getComputedStyle(e).letterSpacing) || 0), height: r.height, ink: e.tagName === 'IMG' ? 'bronze' : e.matches('.btn') ? 'ink' : 'soft' };
  }));
  const paper = [];
  for (const { ink, ...clip } of lines) paper.push(await against(page, clip, { bronze: BRONZE, ink: INK, soft: INK_SOFT }[ink]));
  check(`${name} home ending: lockup and colophon on clear paper (4.5:1 under every line and button)`, lines.length === 6 && Math.min(...paper) >= 4.5, `lowest ${Math.min(...paper).toFixed(2)}:1; logo, en, vi, shop, craft, colophon ${paper.map((v) => v.toFixed(1)).join(' ')}`);
  // and with every wash taken away: no ink of the painting itself runs under the lockup
  // (the colophon lies on the ground strokes, which is what its own wash is for)
  const bare = await page.addStyleTag({ content: '.ending::before, .foot::before { display: none; }' });
  const inked = [];
  for (const { ink, ...clip } of lines.slice(0, -1)) {
    const { data, info } = await sharp(await page.screenshot({ clip, scale: 'css' })).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    let dark = 0;
    for (let k = 0; k < data.length; k += info.channels) if (0.2126 * data[k] + 0.7152 * data[k + 1] + 0.0722 * data[k + 2] < 205) dark++;
    inked.push(dark / (info.width * info.height));
  }
  check(`${name} home ending: no painted stroke under the lockup, washes off`, Math.max(...inked) <= 0.01, `darker than paper: ${inked.map((v) => `${(v * 100).toFixed(1)}%`).join(' ')}`);
  await bare.evaluate((e) => e.remove());
  await page.evaluate(() => document.querySelectorAll('.ending-logo, .ending-en, .ending-vi, .ending-links a, .foot').forEach((e) => Object.assign(e.style, { opacity: '', color: '', textDecorationColor: '' })));
  await seek(0);
  const early = await page.evaluate(() => [...document.querySelectorAll('.ending .btn')].map((b) => {
    b.focus();
    const r = b.getBoundingClientRect();
    const reached = document.activeElement === b || b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    return getComputedStyle(b).visibility + (reached ? ' but reachable' : '');
  }));
  await seek(1);

  // the two buttons
  await tools(page);
  const pair = await buttons(page, '.ending .btn');
  const around = await page.evaluate(() => {
    const [logo, en, vi] = ['.ending-logo', '.ending-en', '.ending-vi'].map((s) => document.querySelector(s));
    const box = window.__box(logo), ctx = document.createElement('canvas').getContext('2d');
    // the gaps as they are seen: from the baseline of one line to the top of the capitals of the next
    const capitals = (el) => {
      const s = getComputedStyle(el);
      ctx.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      return ctx.measureText('H').actualBoundingBoxAscent;
    };
    return { axis: (box.left + box.right) / 2, between: window.__baseline(vi) - capitals(vi) - window.__baseline(en), last: window.__baseline(vi) };
  });
  const [a, b] = pair;
  // the loaded stroke's own ink begins about a seventh of the way down its box
  const above = a.top + a.height / 7 - around.last;
  const axis = (Math.min(a.left, b.left) + Math.max(a.right, b.right)) / 2;
  const together = close(a.top, b.top) && close(a.bottom, b.bottom) && close(a.capMiddle, b.capMiddle, 0.75) && b.left - a.right >= 3.9;
  check(`${name} home ending: two equal buttons on one row, centred under the logo, capitals in the middle of each`,
    together && close(a.width, b.width) && close(a.height, b.height) && pair.every(centred) && close(axis, around.axis),
    `${fmt(a.width)}×${fmt(a.height)} and ${fmt(b.width)}×${fmt(b.height)}, tops ${fmt(a.top)}/${fmt(b.top)}, axis off ${(axis - around.axis).toFixed(2)}, capitals off ${capOff(pair)} px`);
  check(`${name} home ending: buttons big enough to tap, labels inside, set apart from the name, absent before the ending`,
    pair.every((p) => p.height >= 48 && p.width >= 140 && p.spill <= 0) && above >= 1.5 * around.between && early.join() === 'hidden,hidden',
    `${fmt(above)} px of paper above the strokes, ${fmt(around.between)} px between the lines`);
  const paint = await painted(page, '.ending .btn');
  check(`${name} home ending: lettering at least 4.5:1 against every pixel behind each letter, strokes within 8% of their proportions`,
    Math.min(...paint.contrasts) >= 4.5 && paint.worstStretch <= 0.08,
    `shop ${paint.contrasts[0].toFixed(1)}:1, craft ${paint.contrasts[1].toFixed(1)}:1, stretch ${(paint.worstStretch * 100).toFixed(1)}%`);
  if (name === '1440x900' || name === '390x844') {
    // hover lays another pass of the brush, keyboard focus adds a bronze stroke under the box (3:1 on the paper)
    const still = await page.addStyleTag({ content: '.btn, .btn * , .btn span::before, .btn span::after { transition: none !important; }' });
    const seen = [];
    for (const i of [0, 1]) {
      const button = page.locator('.ending .btn').nth(i), box = pair[i], scroll = await page.evaluate(() => scrollY);
      const body = { x: box.left, y: box.top - scroll, width: box.width, height: box.height };
      const under = { x: box.left, y: box.bottom - scroll - 3, width: box.width, height: 12 };
      await page.mouse.move(0, 0);
      const rest = await pixels(page, body), bare = await pixels(page, under);
      await button.hover();
      const over = await pixels(page, body);
      await page.mouse.move(0, 0);
      // a key press first, so that the focus that follows counts as the keyboard's
      await page.keyboard.press('Shift');
      await button.focus();
      const mark = await pixels(page, under);
      await page.evaluate(() => document.activeElement.blur());
      seen.push({ hover: darkened(rest, over, 1.3), focus: darkened(bare, mark, 3) });
    }
    await still.evaluate((e) => e.remove());
    check(`${name} home buttons: another pass on hover, a bronze brush mark on keyboard focus`, seen.every((s) => s.hover >= 0.1 && s.focus >= 0.6),
      seen.map((s) => `hover ${(s.hover * 100).toFixed(0)}% of the width, focus ${(s.focus * 100).toFixed(0)}%`).join('; '));
  }

  if (['1440x900', '2560x1080', '390x844'].includes(name)) {
    for (const [shot, p] of [['home-first', 0], ['home-ch1', holds[0]], ['home-ending', 1]]) {
      await seek(p);
      await page.screenshot({ path: `${out}/${shot}-${name}.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
    }
    // the logo and letters made invisible, their paper left behind
    await page.addStyleTag({ content: '.nav a { color: transparent !important; } .nav a::after, .brand-logo { opacity: 0; }' });
    const worst = { logo: [99, 0], links: [99, 0] };
    let measured = 0;
    for (let i = 0; i <= 50; i++) {
      await seek(i / 50);
      const boxes = await page.evaluate(() => {
        const head = document.querySelector('.masthead');
        if (getComputedStyle(head).visibility !== 'visible') return null;
        const opacity = +getComputedStyle(head).opacity;
        if (opacity !== 1) return null; // fading out with the ending
        return [...document.querySelectorAll('.brand-logo, .nav a')].map((e) => {
          const r = document.createRange();
          if (e.tagName === 'IMG') r.selectNode(e);
          else r.selectNodeContents(e);
          const b = r.getBoundingClientRect();
          return { x: b.left, y: b.top, width: b.width - (parseFloat(getComputedStyle(e).letterSpacing) || 0), height: b.height, logo: e.tagName === 'IMG' };
        });
      });
      if (!boxes) continue;
      measured++;
      for (const { logo, ...clip } of boxes) {
        const key = logo ? 'logo' : 'links';
        const ratio = await against(page, clip, logo ? BRONZE : INK);
        if (ratio < worst[key][0]) worst[key] = [ratio, i / 50];
      }
    }
    for (const [key, [ratio, p]] of Object.entries(worst)) {
      check(`${name} home: ${key} at least 4.5:1 against the darkest pixel behind`, ratio >= 4.5, `worst ${ratio.toFixed(2)}:1 at p=${p}, ${measured} of 51 positions with the masthead fully shown`);
    }
  }
  if (name === '360x640') {
    for (const [shot, p] of [['home-first', 0], ['home-ch1', holds[0]], ['home-ending', 1]]) {
      await seek(p);
      await page.screenshot({ path: `${out}/${shot}-${name}.jpg`, type: 'jpeg', quality: 86, scale: 'css' });
    }
  }
  await context.close();
}

// ---- phones on their side: the rail stands on the right edge, clear of the cup and of every word
for (const size of [[667, 375], [740, 360], [844, 390], [932, 430]]) {
  const name = size.join('x');
  const { page, context, problems } = await open('/?capture', size);
  await page.waitForFunction(() => window.__cine);
  await page.evaluate(() => window.__cine.ready);
  await page.addStyleTag({ content: '.capture .foot { display: block !important; }' });
  const holds = await page.evaluate(() => window.__cine.chapters);
  const hits = [];
  let cups = 0;
  for (const p of [...holds, 1]) {
    await page.evaluate((p) => window.__cine.seek(p, 6), p);
    const found = await page.evaluate((p) => {
      const canvas = document.querySelector('.paint');
      const parts = window.__cine.boxes(p, 'essence.cup');
      const k = canvas.clientWidth / parts[0].W;
      const cup = {
        left: Math.min(...parts.map((b) => b.left)) * k, right: Math.max(...parts.map((b) => b.right)) * k,
        top: Math.min(...parts.map((b) => b.top)) * k, bottom: Math.max(...parts.map((b) => b.bottom)) * k,
      };
      const meet = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const shown = (e) => getComputedStyle(e).visibility === 'visible' && +getComputedStyle(e).opacity > 0.05 && +getComputedStyle(e.closest('.ch') ?? e).getPropertyValue('--v') !== 0;
      const words = [...document.querySelectorAll('.brand-logo, .nav a, .foot, .ch-meta, .ch-title, .ch-body, .ending > *')].filter(shown);
      // the ticks and, where it is drawn, the progress line
      const rail = [...document.querySelectorAll('.rail button, .rail-line')].filter((e) => getComputedStyle(e).display !== 'none')
        .map((e) => ({ part: e.matches('button') ? `tick ${[...document.querySelectorAll('.rail button')].indexOf(e) + 1}` : 'line', box: e.getBoundingClientRect() }));
      // the cup is in the frame for the last chapter and the ending
      const inFrame = meet(cup, { left: 0, top: 0, right: innerWidth, bottom: innerHeight });
      return {
        inFrame,
        hits: rail.flatMap(({ part, box }) => [
          ...(inFrame && meet(box, cup) ? [`p=${p.toFixed(3)} ${part} × cup`] : []),
          ...words.filter((w) => meet(box, w.getBoundingClientRect())).map((w) => `p=${p.toFixed(3)} ${part} × ${w.className || w.textContent}`),
        ]),
      };
    }, p);
    cups += found.inFrame;
    hits.push(...found.hits);
  }
  check(`${name} home: rail clear of the cup, the chapter text, the lockup and the chrome at every hold and the ending`, !hits.length && cups >= 2 && !problems.length, [...hits.slice(0, 3), `cup in ${cups} frames`, ...problems].join('; '));

  const g = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.rail button')], boxes = buttons.map((b) => b.getBoundingClientRect());
    const brand = document.querySelector('.brand').getBoundingClientRect(), foot = document.querySelector('.foot').getBoundingClientRect();
    return {
      w: boxes.map((b) => b.width), h: boxes.map((b) => b.height), pitch: boxes.slice(1).map((b, i) => b.top - boxes[i].top),
      bottom: boxes.at(-1).bottom, H: innerHeight,
      tick: buttons.map((b, i) => innerWidth - (boxes[i].right - parseFloat(getComputedStyle(b).paddingRight))),
      margin: innerWidth - document.querySelector('.nav').getBoundingClientRect().right,
      line: getComputedStyle(document.querySelector('.rail-line')).display,
      foot: [foot.left - brand.left, innerHeight - foot.bottom - brand.top],
    };
  });
  const span = (values) => [...new Set(values.map((v) => +v.toFixed(2)))].join('/');
  check(`${name} home: seven upright ticks, 44px targets, evenly spaced, on the nav's margin`,
    g.line === 'none' && Math.min(...g.w, ...g.h) >= 44 && g.pitch.every((d, i) => Math.abs(d - g.h[i]) < 0.01) && Math.max(...g.pitch) - Math.min(...g.pitch) < 0.01 && g.bottom <= g.H && g.tick.every((t) => Math.abs(t - g.margin) <= 0.5),
    `target ${span(g.w)}x${span(g.h)}, pitch ${span(g.pitch)}, tick ${span(g.tick)} vs nav ${span([g.margin])}`);
  check(`${name} home: colophon aligned with the logo`, g.foot.every((d) => Math.abs(d) <= 0.5), `off by ${span(g.foot)}px`);
  await context.close();
}

await browser.close();
const failed = results.filter((ok) => !ok).length;
console.log(`${engine}: ${results.length - failed} passed, ${skipped} skipped, ${failed} failed`);
process.exit(failed ? 1 : 0);
