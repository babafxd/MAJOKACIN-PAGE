/**
 * Configuración centralizada para el consumo del API de Catálogo (ERP Dubu).
 * En desarrollo/preview local usa el proxy de Vite (/api/catalogo) para evitar CORS con localhost.
 * En producción consume directamente https://erpdubu.tech enviando Authorization: Bearer <API_KEY>,
 * y el navegador adjunta automáticamente Origin para que el ERP valide el dominio autorizado.
 */

function isPrivateOrLocalHostname(hostname) {
  if (!hostname) return false;
  return (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]' ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
  );
}

const isLocalRuntime =
  import.meta.env.DEV ||
  (typeof window !== 'undefined' && isPrivateOrLocalHostname(window.location.hostname));

const rawBaseUrl = (import.meta.env.VITE_CATALOG_API_URL || 'https://erpdubu.tech').replace(/\/+$/, '');

export const CATALOG_CONFIG = Object.freeze({
  baseUrl: isLocalRuntime ? '' : rawBaseUrl,
  isLocalRuntime,
  productsPath: '/api/catalogo/productos',
  apiKey: (import.meta.env.VITE_CATALOG_API_KEY || '').trim(),
  timeoutMs: 8500,
  maxLimit: 100,
  trending: Object.freeze({
    limit: 6,
    offset: 0
  })
});
