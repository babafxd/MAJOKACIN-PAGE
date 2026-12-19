/**
 * Utilidades SEO para generar y parsear URLs limpias de producto
 * sin exponer códigos internos en la URL: /producto/{nombre-del-producto}
 */

export function slugifyProductName(value, maxLength = 80) {
  const normalized = String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  if (!normalized) return 'producto-majokacin';
  if (normalized.length <= maxLength) return normalized;

  const trimmed = normalized.slice(0, maxLength);
  const lastDash = trimmed.lastIndexOf('-');
  return (lastDash > 24 ? trimmed.slice(0, lastDash) : trimmed).replace(/-+$/g, '') || 'producto-majokacin';
}

export function buildProductPath(slug) {
  const cleanSlug = slugifyProductName(slug);
  return `/producto/${cleanSlug}`;
}

export function buildProductCanonicalUrl(slug, siteUrl = 'https://majokacin.com') {
  const base = String(siteUrl || 'https://majokacin.com').replace(/\/+$/, '');
  return `${base}${buildProductPath(slug)}`;
}

export function extractProductSlugFromPathname(pathname = '') {
  const cleanPath = String(pathname || '').split('?')[0].split('#')[0];
  const match = cleanPath.match(/^\/producto\/([^/]+)\/?$/i);
  if (!match || !match[1]) return '';
  const candidate = decodeURIComponent(match[1]).trim().toLowerCase();
  if (!candidate || candidate === 'index.html') return '';
  return candidate;
}

export function slugToSearchQuery(slug) {
  return String(slug || '')
    .replace(/-/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
