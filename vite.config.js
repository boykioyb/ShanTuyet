import { createReadStream, readdirSync, rmSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { defineConfig } from 'vite';
import { pages } from './src/pages/plugin.js';

// placeholder art and frozen development snapshots (art-stub, art-r2, …) never ship
const dropDevArt = {
  name: 'drop-dev-art',
  apply: 'build',
  closeBundle() {
    for (const dir of readdirSync('dist')) if (dir.startsWith('art-')) rmSync(`dist/${dir}`, { recursive: true, force: true });
  },
};

// Vite lists public/ once and then relies on the watcher, which ignores the art folders:
// without this a newly baked file is answered with index.html until the server restarts.
const TYPES = { '.webp': 'image/webp', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const serveDevArt = {
  name: 'serve-dev-art',
  apply: 'serve',
  configureServer(server) {
    const { publicDir } = server.config;
    server.middlewares.use((req, res, next) => {
      let path;
      try {
        path = decodeURIComponent(req.url.split('?')[0]);
      } catch {
        res.statusCode = 400;
        return res.end();
      }
      const dir = /^\/(art(?:-[\w-]+)?)\//.exec(path)?.[1];
      if (!dir || (req.method !== 'GET' && req.method !== 'HEAD')) return next();
      const file = resolve(publicDir, `.${path}`);
      let stat;
      // never outside the art folder, whatever the path spells
      if (file.startsWith(resolve(publicDir, dir) + sep)) stat = statSync(file, { throwIfNoEntry: false });
      if (!stat?.isFile()) {
        res.statusCode = 404;
        return res.end();
      }
      res.setHeader('Content-Type', TYPES[extname(file)] ?? 'application/octet-stream');
      res.setHeader('Content-Length', stat.size);
      res.setHeader('Cache-Control', 'no-cache');
      if (req.method === 'HEAD') return res.end();
      createReadStream(file).on('error', () => res.destroy()).pipe(res);
    });
  },
};

export default defineConfig({
  plugins: [pages(), dropDevArt, serveDevArt],
  build: {
    rolldownOptions: { input: { home: 'index.html', shop: 'cua-hang/index.html', craft: 'nghe-tra/index.html' } },
  },
  server: {
    // the art engine writes here while we work; don't reload on every file
    watch: { ignored: ['**/art/**', '**/public/art/**', '**/public/art-*/**', '**/shots/**'] },
  },
});
