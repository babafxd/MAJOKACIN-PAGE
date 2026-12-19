/**
 * Configuración centralizada para el consumo del API de Catálogo (ERP Dubu).
 * En desarrollo y producción el navegador consume siempre el mismo origen (/api/catalogo/*),
 * delegando la autenticación Bearer al proxy de Vite (dev/preview) o Nginx (producción).
 */

export const CATALOG_CONFIG = Object.freeze({
  baseUrl: '',
  productsPath: '/api/catalogo/productos',
  timeoutMs: 8500,
  maxLimit: 100,
  trending: Object.freeze({
    limit: 6,
    offset: 0
  })
});
