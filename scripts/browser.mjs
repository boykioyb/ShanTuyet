import { chromium, firefox, webkit } from 'playwright';

const ENGINES = { chromium, firefox, webkit };
export const engine = process.env.BROWSER || 'chromium';
if (!ENGINES[engine]) throw new Error(`BROWSER must be one of ${Object.keys(ENGINES).join(', ')}, got "${engine}"`);

// new headless mode with the real GPU (Metal on macOS), so timings and pixels are meaningful
const CHROMIUM = {
  channel: 'chromium',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
};

export const launch = () => ENGINES[engine].launch(engine === 'chromium' ? CHROMIUM : {});

// Playwright's Firefox has no mobile emulation
const mobile = engine === 'firefox' ? {} : { isMobile: true };

export const SIZES = [
  { name: '1440x900', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  { name: '390x844', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, ...mobile, hasTouch: true },
];

// A sprite still loading when a test follows a link is cancelled by the browser, not lost:
// net::ERR_ABORTED (Chromium), cancelled (WebKit), NS_BINDING_ABORTED (Firefox).
const CANCELLED = /^(net::ERR_ABORTED|cancelled|NS_BINDING_ABORTED)$/;

export async function openPage(browser, size, url, extra = {}) {
  const { name, ...options } = size;
  const context = await browser.newContext({ ...options, screen: options.viewport, ...extra });
  const page = await context.newPage();
  const problems = [];
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && problems.push(`${m.type()}: ${m.text()}`));
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => CANCELLED.test(r.failure()?.errorText ?? '') || problems.push(`requestfailed: ${r.url()}`));
  await page.goto(url);
  return { page, context, problems };
}

export function cli() {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : fallback;
  };
  const url = new URL(args.find((a) => /^https?:/.test(a)) || 'http://localhost:5173/');
  const art = opt('art');
  if (art) url.searchParams.set('art', art);
  const withParams = (params) => {
    const u = new URL(url);
    for (const k of params) u.searchParams.set(k, '');
    return u.href.replace(/=(?=&|$)/g, '');
  };
  return { args, opt, withParams };
}
