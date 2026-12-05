/**
 * Configuración centralizada para el consumo del API de Catálogo (ERP Dubu).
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
  // En desarrollo/preview local usa el proxy de Vite (mismo origen) para sortear CORS/Origin;
  // en producción (majokacin.com en VPS) consume directamente el dominio del ERP.
  baseUrl: isLocalRuntime ? '' : rawBaseUrl,
  productsPath: '/api/catalogo/productos',
  company: (import.meta.env.VITE_CATALOG_COMPANY || 'MAJOKACIN').trim(),
  token: (import.meta.env.VITE_CATALOG_TOKEN || '').trim(),
  timeoutMs: 8500,
  trending: Object.freeze({
    limit: 6,
    offset: 0
  })
});
