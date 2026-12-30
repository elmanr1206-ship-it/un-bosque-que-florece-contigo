import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const REGALO_DIR = path.join(ROOT, 'regalo');
const DIST_DIR = path.join(ROOT, 'dist');

type MinifyFn = (filename: string, code: string) => { code: string };

async function loadMinifier(): Promise<MinifyFn | null> {
  try {
    const mod = (await import('rolldown/experimental')) as { minifySync?: MinifyFn };
    return typeof mod.minifySync === 'function' ? mod.minifySync : null;
  } catch {
    return null;
  }
}

/**
 * Minifica y copia los scripts clásicos (.js) de `regalo/` a `dist/` para que
 * el build de producción sea ligero y 100 % autónomo en GitHub Pages, Netlify
 * o `vite preview` (Vite ya empaqueta imágenes, CSS y fuentes en `dist/assets/`).
 */
function copyRegaloStatic(): Plugin {
  return {
    name: 'copy-regalo-static',
    apply: 'build',
    async writeBundle() {
      const minify = await loadMinifier();
      for (const entry of fs.readdirSync(REGALO_DIR, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.endsWith('.js')) continue;
        const srcPath = path.join(REGALO_DIR, entry.name);
        const dstPath = path.join(DIST_DIR, entry.name);
        const code = fs.readFileSync(srcPath, 'utf8');
        if (minify) {
          const out = minify(entry.name, code);
          fs.writeFileSync(dstPath, out.code, 'utf8');
        } else {
          fs.writeFileSync(dstPath, code, 'utf8');
        }
      }
    },
  };
}

/**
 * Redirige `/regalo` o `/regalo/` hacia `/` en desarrollo y preview para
 * mantener compatibilidad con marcadores y guiones de QA previos.
 */
function redirectLegacyRegalo(): Plugin {
  const middleware = (
    req: { url?: string },
    res: { statusCode: number; setHeader: (k: string, v: string) => void; end: () => void },
    next: () => void,
  ) => {
    const url = req.url || '';
    if (url === '/regalo' || url === '/regalo/' || url.startsWith('/regalo/?')) {
      const qs = url.includes('?') ? url.slice(url.indexOf('?')) : '';
      res.statusCode = 302;
      res.setHeader('Location', '/' + qs);
      res.end();
      return;
    }
    next();
  };
  return {
    name: 'redirect-legacy-regalo',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig({
  root: 'regalo',
  publicDir: '../public',
  // Rutas relativas: funciona en GitHub Pages, Netlify o abriendo dist/ localmente.
  base: './',
  plugins: [copyRegaloStatic(), redirectLegacyRegalo()],
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',
    assetsInlineLimit: 0,
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
});
