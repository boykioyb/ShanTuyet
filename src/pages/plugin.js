// Renders shared/*.json into the pages (dev and build). In dev the renderer is loaded through
// Vite itself, so editing it or the data only reloads the browser, never the server.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

export function pages() {
  let root, publicDir, server;
  const json = (name) => JSON.parse(readFileSync(resolve(root, 'shared', name), 'utf8'));
  return {
    name: 'shanvi-pages',
    // A same-origin site needs no CORS headers, and `Vary: Origin` on a font makes WebKit discard the preload
    // and fetch it again. A production host must not send it on the fonts either.
    config: () => ({ preview: { cors: false } }),
    configResolved(config) {
      ({ root, publicDir } = config);
    },
    configureServer(s) {
      server = s;
      const sources = ['shared/teas.json', 'shared/catalog.json', 'src/pages/render.js'].map((f) => resolve(root, f));
      const paintings = ['shop', 'craft'].map((d) => resolve(publicDir, d) + sep);
      s.watcher.add([...sources, ...paintings]);
      const reload = (file) => sources.includes(file) || paintings.some((d) => file.startsWith(d));
      s.watcher.on('all', (event, file) => {
        if (['add', 'change', 'unlink'].includes(event) && reload(file)) s.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html, ctx) {
        const { renderPage } = server ? await server.ssrLoadModule('/src/pages/render.js') : await import('./render.js');
        const page = dirname(relative(root, ctx.filename));
        return renderPage(page === '.' ? 'home' : page, html, { teas: json('teas.json'), catalog: json('catalog.json') }, (path) => existsSync(publicDir + path));
      },
    },
  };
}
