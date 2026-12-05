/**
 * Almacén ligero en memoria para mantener los productos cargados del catálogo
 * desacoplados del DOM (evita serializar estructuras complejas en atributos data-*).
 */

const productsById = new Map();
let trendingProducts = [];
let catalogCompany = null;

export const catalogStore = {
  setTrendingData({ items = [], company = null } = {}) {
    trendingProducts = Array.isArray(items) ? [...items] : [];
    if (company) {
      catalogCompany = company;
    }
    trendingProducts.forEach(product => {
      if (product?.id) {
        productsById.set(product.id, product);
      }
    });
  },

  getTrendingProducts() {
    return trendingProducts;
  },

  getProductById(productId) {
    if (!productId) return null;
    return productsById.get(productId) || null;
  },

  getCompany() {
    return catalogCompany;
  }
};
