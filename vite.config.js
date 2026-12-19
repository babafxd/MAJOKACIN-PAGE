import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Plugin ligero para reutilizar partials HTML (header, footer, icons, cart-modal)
 * en tiempo de desarrollo y build sin dependencias externas.
 */
function htmlPartialsPlugin() {
  const partialsDir = path.resolve(__dirname, 'src/templates/partials');

  const resolvePartials = (html, seen = new Set()) =>
    html.replace(/<!--\s*@partial\s+([a-zA-Z0-9_.-]+)\s*-->/g, (match, name) => {
      if (seen.has(name)) return match;
      const filePath = path.join(partialsDir, `${name}.html`);
      if (!fs.existsSync(filePath)) return match;
      const nextSeen = new Set(seen);
      nextSeen.add(name);
      const content = fs.readFileSync(filePath, 'utf8');
      return resolvePartials(content, nextSeen);
    });

  const normalizedPartialsDir = path.normalize(partialsDir).toLowerCase();

  return {
    name: 'majokacin-html-partials',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return resolvePartials(html);
      }
    },
    configureServer(server) {
      server.watcher.add(partialsDir);
      server.watcher.on('change', file => {
        if (path.normalize(file).toLowerCase().startsWith(normalizedPartialsDir)) {
          server.ws.send({ type: 'full-reload' });
        }
      });
    }
  };
}

/**
 * Middleware para simular `try_files $uri $uri/ /producto/index.html` de Nginx en dev y preview.
 */
function productRouteFallbackPlugin() {
  const rewriteProductUrl = (req, _res, next) => {
    const rawUrl = req.url || '';
    const pathname = rawUrl.split('?')[0];
    if (
      pathname.startsWith('/producto/') &&
      !pathname.endsWith('.json') &&
      !pathname.includes('.') &&
      pathname !== '/producto/'
    ) {
      req.url = '/producto/index.html';
    }
    next();
  };

  return {
    name: 'majokacin-product-route-fallback',
    configureServer(server) {
      server.middlewares.use(rewriteProductUrl);
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url || '';
        const pathname = rawUrl.split('?')[0];
        if (pathname.startsWith('/producto/') && !pathname.includes('.')) {
          const cleanSlugPath = pathname.replace(/^\/+|\/+$/g, '');
          const staticCandidate = path.resolve(__dirname, 'dist', cleanSlugPath, 'index.html');
          if (fs.existsSync(staticCandidate)) {
            req.url = `/${cleanSlugPath}/index.html`;
          } else {
            req.url = '/producto/index.html';
          }
        }
        next();
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const catalogTarget = env.VITE_CATALOG_API_URL || env.CATALOG_API_URL || 'https://erpdubu.tech';
  const catalogApiKey = (env.VITE_CATALOG_API_KEY || env.CATALOG_API_KEY || '').trim();

  const proxyHeaders = {};
  if (catalogApiKey) {
    proxyHeaders.Authorization = `Bearer ${catalogApiKey}`;
  }

  const catalogProxy = {
    '/api/catalogo': {
      target: catalogTarget,
      changeOrigin: true,
      secure: true,
      headers: proxyHeaders,
      configure: proxy => {
        proxy.on('proxyReq', proxyReq => {
          proxyReq.removeHeader('origin');
        });
      }
    }
  };

  return {
    appType: 'mpa',
    plugins: [htmlPartialsPlugin(), productRouteFallbackPlugin()],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          producto: path.resolve(__dirname, 'producto/index.html')
        }
      }
    },
    server: {
      port: 5180,
      host: true,
      proxy: catalogProxy
    },
    preview: {
      port: 4173,
      host: true,
      proxy: catalogProxy
    }
  };
});
