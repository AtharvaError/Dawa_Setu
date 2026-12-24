import fs from 'node:fs';
import path from 'node:path';
import { loadEnv } from 'vite';
import { transformHtml, llms, dataDates } from './scripts/build/seo.mjs';

// Dev only: serve api/*.js (Vercel web handlers) from the Vite server, reading keys from .env.local (never committed).
const api = {
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api', async (req, res) => {
      const name = req.url.split('?')[0].replace(/^\//, '');
      const mod = /^[a-z-]+$/.test(name) ? await server.ssrLoadModule(path.resolve('api', name + '.js')).catch(() => null) : null;
      const handler = mod?.[req.method];
      if (!handler) { res.statusCode = 404; return res.end(); }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const r = await handler(new Request('http://localhost' + req.originalUrl, {
        method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
      }));
      res.statusCode = r.status;
      r.headers.forEach((v, k) => res.setHeader(k, v));
      res.end(Buffer.from(await r.arrayBuffer()));
    });
  },
};

// Marathi text, FAQ and structured data written into index.html at build, so the page reads before its script runs
// (slow 3G, link previews, AI crawlers); llms.txt is generated from the same FAQ.
const seo = {
  name: 'seo',
  transformIndexHtml: (html, ctx) => (ctx.filename.endsWith('index.html') ? transformHtml(html) : html),
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llms() }); },
};

// `vite preview` sends the same security headers as Vercel, so the policy is tested before it ships.
const headers = Object.fromEntries(JSON.parse(fs.readFileSync('vercel.json', 'utf8')).headers[0].headers.map(h => [h.key, h.value]));

export default ({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return { root: 'frontend', build: { outDir: '../dist', emptyOutDir: true, rollupOptions: { input: { main: 'frontend/index.html', impact: 'frontend/impact.html' } } }, server: { headers }, preview: { headers }, plugins: [api, seo], define: { __DATA_DATES__: JSON.stringify(dataDates()) } };
};
