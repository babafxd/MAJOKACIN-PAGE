/**
 * Servicio de dominio para consultar productos del catálogo de Majokacin (ERP Dubu v2).
 * La autenticación Bearer se inyecta en el proxy (Vite en local / Nginx en producción).
 */

import { CATALOG_CONFIG } from '../../config/catalog.config.js';
import { slugToSearchQuery } from '../../seo/slug.js';
import { catalogStore } from '../../state/catalogStore.js';
import { httpGet, httpHead } from '../http/httpClient.js';
import { mapCatalogResponse, mapSingleProductResponse } from './catalog.mapper.js';

let staticSlugIndexPromise = null;

function getCatalogHeaders() {
  const headers = {};
  if (!CATALOG_CONFIG.isLocalRuntime && CATALOG_CONFIG.apiKey) {
    headers.Authorization = `Bearer ${CATALOG_CONFIG.apiKey}`;
  }
  return headers;
}

async function fetchStaticSlugIndex() {
  if (staticSlugIndexPromise) return staticSlugIndexPromise;
  staticSlugIndexPromise = fetch('/producto/slug-index.json', {
    headers: { Accept: 'application/json' }
  })
    .then(res => (res.ok ? res.json() : {}))
    .catch(() => ({}));
  return staticSlugIndexPromise;
}

/**
 * Consulta paginada general del catálogo con filtros nativos del ERP.
 */
export async function fetchCatalogProducts({
  search = '',
  categoria = '',
  subcategoria = '',
  limit = CATALOG_CONFIG.trending.limit,
  offset = CATALOG_CONFIG.trending.offset,
  signal
} = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), CATALOG_CONFIG.maxLimit);
  const payload = await httpGet(CATALOG_CONFIG.productsPath, {
    baseUrl: CATALOG_CONFIG.baseUrl,
    params: {
      search,
      categoria,
      subcategoria,
      limit: safeLimit,
      offset
    },
    headers: getCatalogHeaders(),
    timeoutMs: CATALOG_CONFIG.timeoutMs,
    signal
  });

  const mapped = mapCatalogResponse(payload);
  catalogStore.registerProducts(mapped.items);
  return mapped;
}

/**
 * Obtiene siempre los 6 primeros productos de Majokacin para la sección "Productos en Tendencia".
 */
export async function fetchTrendingProducts({ signal } = {}) {
  const response = await fetchCatalogProducts({
    limit: CATALOG_CONFIG.trending.limit,
    offset: CATALOG_CONFIG.trending.offset,
    signal
  });

  return {
    ...response,
    items: response.items.slice(0, CATALOG_CONFIG.trending.limit)
  };
}

/**
 * Consulta directa de un producto por su SKU o UUID (/api/catalogo/productos/{key}).
 */
export async function fetchProductByKey(skuOrUuid, { signal } = {}) {
  const cleanKey = String(skuOrUuid || '').trim();
  if (!cleanKey) return null;

  const payload = await httpGet(`${CATALOG_CONFIG.productsPath}/${encodeURIComponent(cleanKey)}`, {
    baseUrl: CATALOG_CONFIG.baseUrl,
    headers: getCatalogHeaders(),
    timeoutMs: CATALOG_CONFIG.timeoutMs,
    signal
  });

  const product = mapSingleProductResponse(payload);
  if (product) {
    catalogStore.registerProducts([product]);
  }
  return product;
}

/**
 * Verifica existencia de un producto sin descargar cuerpo (HEAD).
 */
export async function checkProductExists(skuOrUuid, { signal } = {}) {
  const cleanKey = String(skuOrUuid || '').trim();
  if (!cleanKey) return false;
  return httpHead(`${CATALOG_CONFIG.productsPath}/${encodeURIComponent(cleanKey)}`, {
    baseUrl: CATALOG_CONFIG.baseUrl,
    headers: getCatalogHeaders(),
    signal
  });
}

/**
 * Resuelve internamente un producto a partir de su slug SEO limpio (/producto/{nombre-del-producto})
 * sin exponer el código en la URL.
 */
export async function resolveProductBySlug(slug, { signal } = {}) {
  const cleanSlug = String(slug || '').trim().toLowerCase();
  if (!cleanSlug) return null;

  // Nivel 1: clave conocida en memoria o sessionStorage (clic interno)
  let lookupKey = catalogStore.getLookupKeyForSlug(cleanSlug);

  // Nivel 2: mapa estático generado en build (/producto/slug-index.json)
  if (!lookupKey) {
    const slugIndex = await fetchStaticSlugIndex();
    if (slugIndex && typeof slugIndex[cleanSlug] === 'string') {
      lookupKey = slugIndex[cleanSlug];
    }
  }

  if (lookupKey) {
    return fetchProductByKey(lookupKey, { signal });
  }

  // Nivel 3: búsqueda en vivo en el ERP por nombre (para productos recién creados antes del build)
  const searchQuery = slugToSearchQuery(cleanSlug);
  const searchResult = await fetchCatalogProducts({
    search: searchQuery,
    limit: 20,
    offset: 0,
    signal
  });

  const exactMatch = searchResult.items.find(item => item.slug === cleanSlug);
  if (exactMatch) {
    return fetchProductByKey(exactMatch.lookupKey, { signal }).catch(() => exactMatch);
  }

  return null;
}

/**
 * Obtiene productos relacionados priorizando la misma categoría.
 */
export async function fetchRelatedProducts(product, { limit = 6, signal } = {}) {
  if (!product) return [];
  const response = await fetchCatalogProducts({
    categoria: product.rawCategory && product.rawCategory !== 'GENERAL' ? product.rawCategory : '',
    limit: limit + 4,
    offset: 0,
    signal
  });

  return response.items
    .filter(item => item.id !== product.id && item.slug !== product.slug)
    .slice(0, limit);
}
