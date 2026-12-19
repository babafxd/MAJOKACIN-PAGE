/**
 * Sincroniza dinámicamente <title>, meta tags SEO, Open Graph, Twitter Cards,
 * <link rel="canonical"> y JSON-LD en el navegador (para fallback CSR o hidratación).
 */

import { SITE_CONFIG } from '../config/site.config.js';
import { buildProductSeoData } from './productSeo.js';

function upsertMeta(attrName, attrValue, content) {
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content || '');
}

function upsertCanonical(href) {
  let el = document.head.querySelector('link[rel="canonical"]');
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

function upsertJsonLd(schemas = []) {
  document.head.querySelectorAll('script[data-seo-jsonld="product"]').forEach(node => node.remove());
  schemas.forEach(schema => {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.setAttribute('data-seo-jsonld', 'product');
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
  });
}

export function applyProductHeadSeo(product) {
  const seo = buildProductSeoData(product);

  document.title = seo.title;
  upsertMeta('name', 'description', seo.description);
  upsertMeta('name', 'robots', seo.robots);
  upsertCanonical(seo.canonical);

  upsertMeta('property', 'og:type', seo.ogType);
  upsertMeta('property', 'og:locale', SITE_CONFIG.defaultLocale);
  upsertMeta('property', 'og:site_name', SITE_CONFIG.brandName);
  upsertMeta('property', 'og:url', seo.canonical);
  upsertMeta('property', 'og:title', seo.title);
  upsertMeta('property', 'og:description', seo.description);
  upsertMeta('property', 'og:image', seo.ogImage);
  upsertMeta('property', 'og:image:alt', seo.ogImageAlt);

  if (product) {
    upsertMeta('property', 'og:image:width', seo.ogImageWidth);
    upsertMeta('property', 'og:image:height', seo.ogImageHeight);
    upsertMeta('property', 'product:brand', seo.brand);
    upsertMeta('property', 'product:price:amount', seo.priceAmount);
    upsertMeta('property', 'product:price:currency', seo.priceCurrency);
    upsertMeta('property', 'product:availability', 'in stock');
  }

  upsertMeta('name', 'twitter:card', 'summary_large_image');
  upsertMeta('name', 'twitter:title', seo.title);
  upsertMeta('name', 'twitter:description', seo.description);
  upsertMeta('name', 'twitter:image', seo.ogImage);
  upsertMeta('name', 'twitter:image:alt', seo.ogImageAlt);

  upsertJsonLd(seo.jsonLd);
}
