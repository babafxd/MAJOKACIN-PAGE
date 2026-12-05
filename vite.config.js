import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const catalogTarget = env.VITE_CATALOG_API_URL || 'https://erpdubu.tech';
  const catalogOrigin = env.VITE_CATALOG_ORIGIN || 'https://majokacin.com';

  const catalogProxy = {
    '/api/catalogo': {
      target: catalogTarget,
      changeOrigin: true,
      secure: true,
      headers: {
        Origin: catalogOrigin
      }
    }
  };

  return {
    appType: 'mpa',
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
