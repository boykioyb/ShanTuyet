// Data → HTML for the shared chrome and the two content pages. Pure functions: the Vite plugin
// calls them at build / dev-serve time.
import { realpathSync } from 'node:fs';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// running text: the last two words stay together (no one-word last line), and a dash never opens a line
const prose = (s) => esc(s).replace(/ –/g, '&nbsp;–').replace(/ (?=[^ ]+$)/, '&nbsp;');

const NAV = [
  { href: '/', label: 'Bức tranh', page: 'home' },
  { href: '/nghe-tra/', label: 'Nghề trà', page: 'nghe-tra' },
  { href: '/cua-hang/', label: 'Cửa hàng', page: 'cua-hang' },
];
const links = (current) => NAV.map((n) => `<a href="${n.href}"${n.page === current ? ' aria-current="page"' : ''}>${n.label}</a>`).join('\n        ');

const logo = (cls, one, two, w, h) => `<img class="${cls}" src="/brand/shanvi-bronze-${one}.webp" srcset="/brand/shanvi-bronze-${one}.webp 1x, /brand/shanvi-bronze-${two}.webp 2x" width="${w}" height="${h}" alt="Shanvi">`;

const header = (current) => `<header class="masthead">
      <a class="brand" href="/">${logo('brand-logo', 64, 128, 84, 40)}</a>
      <nav class="nav" aria-label="Trang">
        ${links(current)}
      </nav>
    </header>`;

const COPYRIGHT = '© 2026 Shanvi';
// the painting keeps its one-line colophon; the reading pages close with a full footer
const footer = (current) => current === 'home'
  ? `<footer class="foot">${COPYRIGHT}</footer>`
  : `<footer class="site-foot">
      <a class="site-foot-logo" href="/">${logo('', 64, 128, 67, 32)}</a>
      <p>${COPYRIGHT}<br>Bản quyền thuộc HTX Trà Thác&nbsp;Thuý.</p>
      <nav aria-label="Cuối trang">
        ${links(current)}
      </nav>
    </footer>`;

// The type arrives with the first paint, so nothing reflows. The URL must be the one the
// stylesheet asks for, which is the real path behind pnpm's link.
const ROOT = fileURLToPath(new URL('../../', import.meta.url));
function fontPreloads() {
  return [['cormorant-garamond', 500], ['eb-garamond', 400]]
    .flatMap(([family, weight]) => ['latin', 'vietnamese'].map((subset) => `${ROOT}node_modules/@fontsource/${family}/files/${family}-${subset}-${weight}-normal.woff2`))
    .map((file) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="/${relative(ROOT, realpathSync(file))}" />`)
    .join('\n    ');
}

// `has(path)`: is that file in public/? A missing painting leaves its box empty.
function picture(name, w, h, alt, has, lazy = true, sizes = '') {
  const one = `/${name}.webp`, two = `/${name}@2x.webp`;
  if (!has(one) || !has(two)) return '';
  // a painting shown larger than its box (cropped to its ink) picks its file by the width it really gets
  const set = sizes ? `${one} ${w}w, ${two} ${2 * w}w" sizes="${sizes}` : `${one} 1x, ${two} 2x`;
  return `<img src="${one}" srcset="${set}" width="${w}" height="${h}" alt="${esc(alt)}"${lazy ? ' loading="lazy"' : ''} decoding="async">`;
}

// the drawn width of a step painting: 360/265 of its column (see .step-art img), one, three and six columns
const STEP_SIZES = '(max-width: 359px) 147px, (max-width: 699px) 180px, (max-width: 1099px) 42vw, 234px';

// lines of one block settle one after another
const lines = (...items) => items.filter(Boolean)
  .map((html, i) => html.replace(/^<(\w+)( class="([^"]*)")?/, (_, tag, __, cls) => `<${tag} class="line${cls ? ` ${cls}` : ''}" style="--i:${i}"`))
  .join('\n          ');

const dong = (n) => `${n.toLocaleString('vi-VN')}&nbsp;₫`;

function prices({ packs, priceFrom }) {
  const priced = packs.filter((p) => p.price != null);
  if (priced.length) {
    return `<ul class="packs">${priced.map((p) => `<li><span class="pack">${esc(p.name)}</span>${
      p.regular > p.price ? `<s><span class="sr">giá gốc </span>${dong(p.regular)}</s>` : ''}<span class="price">${dong(p.price)}</span></li>`).join('')}</ul>`;
  }
  if (priceFrom == null) return '';
  const names = packs.map((p) => esc(p.name)).join(' · ');
  return `<p class="price-from price">${dong(priceFrom)}</p>${names ? `<p class="pack-names">Quy cách: ${names}</p>` : ''}`;
}

const contactLink = (contactPage) => `<a class="more" href="${esc(contactPage)}" rel="noopener">Liên hệ Shanvi</a>`;

// a type's only product, with nothing to show or price: the type's head stands for it
const headOnly = (list) => list.length === 1 && !list[0].photos.length && list[0].priceFrom == null && list[0].packs.every((k) => k.price == null);

// a product that bears its type's name already has the section's anchor
const anchor = (p, slug) => (p.id === slug ? '' : ` id="${esc(p.id)}"`);

function product(p, slug, contactPage) {
  const [photo] = p.photos;
  const action = p.url ? `<a class="more" href="${esc(p.url)}" rel="noopener">Xem và đặt mua trên shanvi.vn</a>` : contactLink(contactPage);
  const kind = [p.kind, p.pluck].filter(Boolean).map((v) => `<span>${esc(v)}</span>`).join(' · ');
  return `<li class="product"${anchor(p, slug)} data-reveal>${photo ? `
          <div class="print ink"><img src="${esc(photo.src)}" srcset="${esc(photo.src)} 1x, ${esc(photo.src2x)} 2x" width="${photo.w}" height="${photo.h}" alt="${esc(photo.alt)}" loading="lazy" decoding="async"></div>` : ''}
          <div class="about">
            ${lines(
              `<h3>${prose(p.name)}</h3>`,
              `<p class="kind">${kind}</p>`,
              `<p class="summary">${prose(p.summary)}</p>`,
              p.taste && `<p class="taste"><span class="label">Hương vị</span> ${prose(p.taste)}</p>`,
            )}
          </div>
          <div class="buy">
            ${lines(prices(p), `<p class="action">${action}</p>`)}
          </div>
        </li>`;
}

function shop({ teas, catalog }, has) {
  const { brand } = catalog;
  const { contact } = brand;
  const products = [...catalog.products, ...teas.localProducts];

  const flight = teas.types.map((t) => `<li>
          <a href="#${t.slug}">
            <span class="flight-cup">${picture(`shop/cup-${t.id}`, 200, 150, '', has, false)}</span>
            <span class="flight-name">${esc(t.name)}</span>
            <span class="flight-tagline">${prose(t.tagline)}</span>
          </a>
        </li>`).join('\n        ');

  const sections = teas.types.map((t, i) => {
    const own = products.filter((p) => p.type === t.id);
    const only = headOnly(own) ? own[0] : null;
    const rows = only ? '' : `
        <ul class="products">
        ${own.map((p) => product(p, t.slug, contact.contactPage)).join('\n        ')}
        </ul>`;
    return `<section class="tea" id="${t.slug}" aria-labelledby="h-${t.slug}">
        <div class="tea-head"${only ? anchor(only, t.slug) : ''} data-reveal>
          <div class="tea-art ink">${picture(`shop/tea-${t.id}`, 640, 520, `Tranh mực: chén ${t.name.toLowerCase()} và lá trà`, has)}</div>
          <div class="tea-text">
            ${lines(
              `<p class="num">${String(i + 1).padStart(2, '0')}</p>`,
              `<h2 id="h-${t.slug}">${esc(t.name)}</h2>`,
              `<p class="tagline">${prose(t.tagline)}</p>`,
              `<p class="desc">${prose(t.description)}</p>`,
              `<p class="how"><a class="more" href="/nghe-tra/#${t.slug}">Xem cách làm ${prose(t.name)}</a>${only ? contactLink(contact.contactPage) : ''}</p>`,
            )}
          </div>
        </div>${rows}
      </section>`;
  }).join('\n      ');

  return `<div class="intro" data-reveal>
        ${lines(
          '<p class="eyebrow">Cửa hàng</p>',
          '<h1>Phẩm trà Shanvi</h1>',
          `<p class="lead">${prose(brand.origin)}</p>`,
          `<p class="collection">Bộ sưu tập ${prose(brand.collection)}</p>`,
        )}
      </div>
      <nav class="flight" aria-label="Các dòng trà" data-reveal>
        <ul class="ink">
        ${flight}
        </ul>
      </nav>
      ${sections}
      <div class="order" data-reveal>
        ${lines(
          '<h2>Đặt mua trực tiếp</h2>',
          `<p>Hotline <a class="more" href="tel:${contact.phone.replace(/\D/g, '')}">${esc(contact.phone)}</a></p>`,
          `<p><a class="more" href="mailto:${esc(contact.email)}">${esc(contact.email)}</a></p>`,
          `<p>Cửa hàng giới thiệu sản phẩm: ${prose(contact.address)}</p>`,
          '<p class="next"><a class="more" href="/nghe-tra/">Xem nghề làm trà</a></p>',
        )}
      </div>`;
}

const step = (teas, { step: id, name, note }) => ({ id, name: name ?? teas.steps[id].name, note: note ?? teas.steps[id].caption });

// another tea named in a sentence links to that tea's way
function mention(html, types, own) {
  for (const other of types.filter((t) => t !== own)) {
    const found = new RegExp(esc(other.name).replace(/ /g, '(?: |&nbsp;)'), 'iu');
    if (found.test(html)) return html.replace(found, (words) => `<a class="more" href="#${other.slug}">${words}</a>`);
  }
  return html;
}

function craft({ teas, catalog }, has) {
  const products = [...catalog.products, ...teas.localProducts];
  const sections = teas.types.map((t) => {
    const path = t.path.map((s) => step(teas, s));
    const list = path.map(({ id, name, note }, i) => `<li class="step" data-reveal>
            <div class="step-art ink">${picture(`craft/${id}`, 360, 300, '', has, true, STEP_SIZES)}</div>
            <div class="step-text">
              ${lines(
                `<p class="step-num" aria-hidden="true">${i + 1}</p>`,
                `<h3>${esc(name)}</h3>`,
                `<p class="step-note">${prose(note)}</p>`,
              )}
            </div>
          </li>`).join('\n          ');
    const teasOfType = products.filter((p) => p.type === t.id)
      .map((p) => `<a class="more" href="/cua-hang/#${esc(p.id)}">${esc(p.name)}</a>`).join(', ');
    return `<section class="way" id="${t.slug}" aria-labelledby="h-${t.slug}">
        <div class="way-head" data-reveal>
          <div class="way-cup ink">${picture(`shop/cup-${t.id}`, 200, 150, '', has)}</div>
          ${lines(
            `<h2 id="h-${t.slug}">${esc(t.name)}</h2>`,
            `<p class="way-craft">${mention(prose(t.craft), teas.types, t)}</p>`,
            `<p class="way-path">${path.map(({ name }) => `<span>${esc(name)}</span>`).join('&nbsp;· ')}</p>`,
          )}
        </div>
        <ol class="steps">
          ${list}
        </ol>
        ${teasOfType ? `<p class="way-more" data-reveal><span class="line">Phẩm trà: ${teasOfType}</span></p>` : ''}
      </section>`;
  }).join('\n      ');

  return `<div class="intro intro--craft" data-reveal>
        <div class="intro-text">
          ${lines(
            '<p class="eyebrow">Nghề trà</p>',
            `<h1>${prose('Một búp trà, nhiều con đường')}</h1>`,
            `<p class="lead">${prose('Cùng một cây trà Shan Tuyết cổ thụ. Hái búp nào, héo bao lâu, có sao hay không, để lá chuyển màu đến đâu: mỗi lựa chọn dẫn về một phẩm trà.')}</p>`,
          )}
        </div>
        <div class="sprig ink">${picture('shop/sprig', 760, 560, 'Một búp trà vẽ bằng mực', has, false)}</div>
      </div>
      ${sections}
      <div class="closing" data-reveal>
        ${lines(
          '<p>Phần còn lại là thời&nbsp;gian.</p>',
          '<p class="action"><a class="btn btn--ink" href="/cua-hang/"><span>Ghé cửa hàng</span></a></p>',
          '<p><a class="more" href="/">Trở lại bức tranh</a></p>',
        )}
      </div>`;
}

const CONTENT = { 'cua-hang': shop, 'nghe-tra': craft };

// every page gets the chrome; the two content pages also get their body
export function renderPage(page, html, data, has) {
  return html
    .replace('<!-- page:fonts -->', fontPreloads)
    .replace('<!-- chrome:header -->', () => header(page))
    .replace('<!-- page:content -->', () => CONTENT[page]?.(data, has) ?? '')
    .replace('<!-- chrome:footer -->', () => footer(page));
}
