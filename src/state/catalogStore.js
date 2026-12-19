/**
 * Almacén ligero en memoria y sessionStorage para mantener los productos cargados
 * y resolver internamente slugs SEO -> SKU/UUID sin exponer códigos en la URL.
 */

const SLUG_MAP_STORAGE_KEY = 'majokacin_slug_lookup_v1';

const productsById = new Map();
const productsBySlug = new Map();
let trendingProducts = [];
let catalogCompany = null;

function readSessionSlugMap() {
  if (typeof window === 'undefined' || !window.sessionStorage) return {};
  try {
    const raw = window.sessionStorage.getItem(SLUG_MAP_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeSessionSlugEntries(items) {
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    const current = readSessionSlugMap();
    let changed = false;
    items.forEach(product => {
      if (product?.slug && product?.lookupKey && current[product.slug] !== product.lookupKey) {
        current[product.slug] = product.lookupKey;
        changed = true;
      }
    });
    if (changed) {
      window.sessionStorage.setItem(SLUG_MAP_STORAGE_KEY, JSON.stringify(current));
    }
  } catch {
    // Ignorar errores de cuota de sessionStorage
  }
}

export const catalogStore = {
  registerProducts(items = []) {
    if (!Array.isArray(items) || items.length === 0) return;
    items.forEach(product => {
      if (!product) return;
      if (product.id) {
        productsById.set(product.id, product);
      }
      if (product.slug) {
        productsBySlug.set(product.slug, product);
      }
    });
    writeSessionSlugEntries(items);
  },

  setTrendingData({ items = [], company = null } = {}) {
    trendingProducts = Array.isArray(items) ? [...items] : [];
    if (company) {
      catalogCompany = company;
    }
    this.registerProducts(trendingProducts);
  },

  getTrendingProducts() {
    return trendingProducts;
  },

  getProductById(productId) {
    if (!productId) return null;
    return productsById.get(productId) || null;
  },

  getProductBySlug(slug) {
    if (!slug) return null;
    return productsBySlug.get(slug) || null;
  },

  getLookupKeyForSlug(slug) {
    if (!slug) return null;
    const cached = productsBySlug.get(slug);
    if (cached?.lookupKey) return cached.lookupKey;
    const sessionMap = readSessionSlugMap();
    return sessionMap[slug] || null;
  },

  getCompany() {
    return catalogCompany;
  }
};
