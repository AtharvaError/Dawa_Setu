import path from 'node:path';
import { loadEnv } from 'vite';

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

export default ({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''));
  return { root: 'web', build: { outDir: '../dist', emptyOutDir: true, rollupOptions: { input: { main: 'web/index.html', impact: 'web/impact.html' } } }, plugins: [api] };
};
