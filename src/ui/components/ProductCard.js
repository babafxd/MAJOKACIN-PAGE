/**
 * Componente de tarjeta de producto reutilizable (Portada y Relacionados).
 * Usa enlaces semánticos reales (<a href="/producto/{slug}">) para SEO y navegación directa.
 */

import { buildProductPath } from '../../seo/slug.js';

const CARD_IMAGE_SIZES =
  '(max-width: 639px) 46vw, (max-width: 1023px) 31vw, (max-width: 1279px) 23vw, 16vw';

const FALLBACK_IMAGE = '/src/image/logo-majokacin-cabecera.png';

export function createFormattedPriceNode(pricing, { isOffer = false, baseClass = 'product-price' } = {}) {
  const symbol = pricing?.activeCurrencySymbol || 'S/';
  const parts = pricing?.activePriceParts || { integer: '0', decimals: '00' };
  const formattedFull = pricing?.formattedActivePrice || `${symbol} ${parts.integer}.${parts.decimals}`;

  const priceEl = document.createElement('span');
  priceEl.className = isOffer ? `${baseClass} ${baseClass}--offer` : baseClass;

  const srText = document.createElement('span');
  srText.className = 'sr-only';
  srText.textContent = isOffer ? `Precio de oferta: ${formattedFull}` : `Precio: ${formattedFull}`;
  priceEl.appendChild(srText);

  const visualWrap = document.createElement('span');
  visualWrap.className = 'price-visual';
  visualWrap.setAttribute('aria-hidden', 'true');

  const currencyEl = document.createElement('span');
  currencyEl.className = 'price-currency';
  currencyEl.textContent = symbol;

  const integerEl = document.createElement('span');
  integerEl.className = 'price-integer';
  integerEl.textContent = parts.integer;

  const decimalsEl = document.createElement('sup');
  decimalsEl.className = 'price-decimals';
  decimalsEl.textContent = parts.decimals;

  visualWrap.append(currencyEl, integerEl, decimalsEl);
  priceEl.appendChild(visualWrap);

  return priceEl;
}

export function createProductCardElement(product, { index = 0, total = 6, variant = 'trending' } = {}) {
  const pricing = product.pricing || {};
  const hasOffer = Boolean(pricing.hasOffer);
  const hasDiscount = Boolean(pricing.hasDiscount);
  const showStrikethrough = Boolean(pricing.showStrikethrough);
  const gender = product.gender || null;
  const productUrl = product.url || buildProductPath(product.slug || product.name);

  const article = document.createElement('article');
  const variantClass = variant === 'trending' ? 'product-card--trending ' : '';
  article.className = `product-card ${variantClass}product-card--enter${hasOffer ? ' product-card--offer' : ''}`;
  article.style.setProperty('--enter-delay', `${index * 60}ms`);
  if (variant === 'trending') {
    article.setAttribute('role', 'group');
    article.setAttribute('aria-roledescription', 'slide');
    article.setAttribute('aria-label', `${index + 1} de ${total}: ${product.name}`);
  }
  article.dataset.productId = product.id;
  article.dataset.productSlug = product.slug || '';
  article.dataset.category = product.categorySlug;
  article.dataset.hasOffer = String(hasOffer);
  if (gender?.slug) {
    article.dataset.gender = gender.slug;
  }

  // Bloque visual (imagen cuadrada + badge de oferta o marca + enlace a detalle)
  const visual = document.createElement('div');
  visual.className = 'product-visual';

  if (hasOffer) {
    const offerBadge = document.createElement('span');
    offerBadge.className = 'product-offer-badge';
    offerBadge.textContent = 'OFERTA';
    visual.appendChild(offerBadge);
  } else if (product.brand) {
    const badge = document.createElement('span');
    badge.className = 'product-badge';
    badge.textContent = product.brand;
    visual.appendChild(badge);
  }

  visual.classList.add('is-loading');
  const loader = document.createElement('span');
  loader.className = 'product-img-loader';
  loader.setAttribute('aria-hidden', 'true');
  visual.appendChild(loader);

  const imgLink = document.createElement('a');
  imgLink.href = productUrl;
  imgLink.className = 'product-visual-link';
  imgLink.setAttribute('aria-label', `Ver detalle de ${product.name}`);

  const img = document.createElement('img');
  img.className = 'product-img';
  img.width = product.images.width;
  img.height = product.images.height;
  img.alt = product.name;
  img.loading = 'lazy';
  img.decoding = 'async';

  const markLoaded = () => {
    visual.classList.remove('is-loading');
    visual.classList.add('is-loaded');
  };
  img.addEventListener('load', markLoaded, { once: true });
  img.addEventListener('error', () => {
    if (img.dataset.fallbackApplied) {
      markLoaded();
      return;
    }
    img.dataset.fallbackApplied = 'true';
    img.removeAttribute('srcset');
    img.src = FALLBACK_IMAGE;
    visual.classList.add('is-fallback');
  });

  if (product.images.srcSet) {
    img.sizes = CARD_IMAGE_SIZES;
    img.srcset = product.images.srcSet;
  }
  img.src = product.images.md;
  imgLink.appendChild(img);
  visual.appendChild(imgLink);

  if (img.complete && img.naturalWidth > 0) {
    markLoaded();
  }

  const detailLinkBtn = document.createElement('a');
  detailLinkBtn.href = productUrl;
  detailLinkBtn.className = 'btn-quick-view';
  detailLinkBtn.setAttribute('aria-label', `Ver detalles de ${product.name}`);
  const detailSpan = document.createElement('span');
  detailSpan.textContent = '🔍 Ver detalles';
  detailLinkBtn.appendChild(detailSpan);
  visual.appendChild(detailLinkBtn);

  // Contenido textual y pie de compra
  const content = document.createElement('div');
  content.className = 'product-content';

  const meta = document.createElement('div');
  meta.className = 'product-meta';

  const brandEl = document.createElement('span');
  brandEl.className = 'product-brand';
  brandEl.textContent = product.brand || product.categoryLabel || 'General';
  meta.appendChild(brandEl);

  if (gender?.label) {
    const genderChip = document.createElement('span');
    genderChip.className = `product-gender-chip product-gender-chip--${gender.slug}`;
    genderChip.textContent = gender.label;
    meta.appendChild(genderChip);
  }

  content.appendChild(meta);

  if (hasDiscount && pricing.formattedSavings) {
    const savingsEl = document.createElement('div');
    savingsEl.className = 'product-savings-chip';
    savingsEl.textContent = `Ahorras ${pricing.formattedSavings}`;
    content.appendChild(savingsEl);
  }

  const titleEl = document.createElement('h3');
  titleEl.className = 'product-name';
  titleEl.title = product.name;

  const titleLink = document.createElement('a');
  titleLink.href = productUrl;
  titleLink.className = 'product-name-link';
  titleLink.textContent = product.name;
  titleEl.appendChild(titleLink);
  content.appendChild(titleEl);

  if (product.shortSummary) {
    const descEl = document.createElement('p');
    descEl.className = 'product-benefits';
    descEl.textContent = product.shortSummary;
    content.appendChild(descEl);
  }

  const footer = document.createElement('div');
  footer.className = 'product-footer';

  const priceWrap = document.createElement('div');
  priceWrap.className = hasOffer ? 'product-price-group product-price-group--offer' : 'product-price-group';

  const priceEl = createFormattedPriceNode(pricing, { isOffer: hasOffer });
  priceWrap.appendChild(priceEl);

  if (showStrikethrough && pricing.formattedUnitPrice) {
    const originalEl = document.createElement('del');
    originalEl.className = 'product-price-original';

    const originalSr = document.createElement('span');
    originalSr.className = 'sr-only';
    originalSr.textContent = 'Precio regular: ';

    const originalVal = document.createElement('span');
    originalVal.textContent = pricing.formattedUnitPrice;

    originalEl.append(originalSr, originalVal);
    priceWrap.appendChild(originalEl);
  }

  footer.appendChild(priceWrap);

  const addBtn = document.createElement('button');
  addBtn.type = 'button';
  addBtn.className = 'btn-add-cart';
  addBtn.dataset.action = 'add-cart';
  addBtn.setAttribute('aria-label', `Añadir ${product.name} a la bolsa`);
  addBtn.textContent = 'Añadir a la bolsa';
  footer.appendChild(addBtn);

  content.appendChild(footer);

  article.appendChild(visual);
  article.appendChild(content);

  return article;
}
