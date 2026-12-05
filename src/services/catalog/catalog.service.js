/**
 * Servicio de dominio para consultar productos del catálogo de Majokacin.
 */

import { CATALOG_CONFIG } from '../../config/catalog.config.js';
import { httpGet } from '../http/httpClient.js';
import { mapCatalogResponse } from './catalog.mapper.js';

function getCatalogHeaders() {
  const headers = {};
  if (CATALOG_CONFIG.token) {
    headers['X-Catalog-Token'] = CATALOG_CONFIG.token;
  }
  return headers;
}

/**
 * Consulta paginada general del catálogo (reutilizable en futuras vistas o buscadores).
 */
export async function fetchCatalogProducts({
  compania = CATALOG_CONFIG.company,
  limit = CATALOG_CONFIG.trending.limit,
  offset = CATALOG_CONFIG.trending.offset,
  signal
} = {}) {
  const payload = await httpGet(CATALOG_CONFIG.productsPath, {
    baseUrl: CATALOG_CONFIG.baseUrl,
    params: {
      compania,
      limit,
      offset
    },
    headers: getCatalogHeaders(),
    timeoutMs: CATALOG_CONFIG.timeoutMs,
    signal
  });

  return mapCatalogResponse(payload);
}

/**
 * Obtiene siempre los 6 primeros productos de Majokacin para la sección "Productos en Tendencia".
 */
export async function fetchTrendingProducts({ signal } = {}) {
  const response = await fetchCatalogProducts({
    compania: CATALOG_CONFIG.company,
    limit: CATALOG_CONFIG.trending.limit,
    offset: CATALOG_CONFIG.trending.offset,
    signal
  });

  return {
    ...response,
    items: response.items.slice(0, CATALOG_CONFIG.trending.limit)
  };
}
