/**
 * Generador centralizado de metadatos SEO, Open Graph, Twitter Cards y JSON-LD
 * para páginas de detalle de producto. Reutilizable en navegador (CSR) y build (SSG).
 */

import { SITE_CONFIG } from '../config/site.config.js';
import { buildProductCanonicalUrl } from './slug.js';

function truncateDescription(text, maxLength = 155) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (clean.length <= maxLength) return clean;
  const sliced = clean.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trimEnd()}…`;
}

function toAbsoluteUrl(urlOrPath, siteUrl = SITE_CONFIG.siteUrl) {
  const raw = String(urlOrPath || '').trim();
  if (!raw) return SITE_CONFIG.defaultImage;
  if (/^https?:\/\//i.test(raw)) return raw;
  const base = String(siteUrl || SITE_CONFIG.siteUrl).replace(/\/+$/, '');
  return `${base}${raw.startsWith('/') ? raw : `/${raw}`}`;
}

export function buildProductSeoData(product, { siteUrl = SITE_CONFIG.siteUrl } = {}) {
  if (!product) {
    return {
      title: `Producto no disponible — ${SITE_CONFIG.shortName}`,
      description: 'Este producto no se encuentra disponible actualmente en nuestro catálogo. Explora más opciones de belleza, cuidado personal y hogar en Majokacin.',
      canonical: `${siteUrl}/`,
      robots: 'noindex, follow',
      ogType: 'website',
      ogImage: SITE_CONFIG.defaultImage,
      ogImageAlt: SITE_CONFIG.brandName,
      jsonLd: []
    };
  }

  const brand = product.brand || SITE_CONFIG.shortName;
  const title = `${product.name} | ${brand} — ${SITE_CONFIG.shortName}`;
  const baseDesc =
    product.description ||
    `Compra ${product.name} (${brand}) en ${SITE_CONFIG.brandName}. ${product.categoryLabel}. Envíos y asesoría personalizada por WhatsApp.`;
  const description = truncateDescription(baseDesc, 155);
  const canonical = buildProductCanonicalUrl(product.slug, siteUrl);
  const ogImage = toAbsoluteUrl(product.images?.lg || product.images?.md, siteUrl);
  const priceNumber = Number.isFinite(Number(product.price)) ? Number(product.price).toFixed(2) : '0.00';
  const currency = product.pricing?.activeCurrency || 'PEN';

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    image: [ogImage],
    description: truncateDescription(product.description || baseDesc, 300),
    sku: product.sku || product.id,
    brand: {
      '@type': 'Brand',
      name: brand
    },
    category: product.subcategoryLabel
      ? `${product.categoryLabel} > ${product.subcategoryLabel}`
      : product.categoryLabel,
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: currency,
      price: priceNumber,
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: SITE_CONFIG.brandName
      }
    }
  };

  const breadcrumbItems = [
    {
      '@type': 'ListItem',
      position: 1,
      name: 'Inicio',
      item: `${siteUrl}/`
    },
    {
      '@type': 'ListItem',
      position: 2,
      name: product.categoryLabel || 'Catálogo',
      item: `${siteUrl}/#productos`
    },
    {
      '@type': 'ListItem',
      position: 3,
      name: product.name,
      item: canonical
    }
  ];

  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: breadcrumbItems
  };

  return {
    title,
    description,
    canonical,
    robots: 'index, follow, max-image-preview:large',
    ogType: 'product',
    ogImage,
    ogImageWidth: String(product.images?.width || 1080),
    ogImageHeight: String(product.images?.height || 1080),
    ogImageAlt: `${product.name} — ${SITE_CONFIG.brandName}`,
    brand,
    priceAmount: priceNumber,
    priceCurrency: currency,
    jsonLd: [productSchema, breadcrumbSchema]
  };
}
