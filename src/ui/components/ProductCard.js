/**
 * Componente de tarjeta de producto para la fila de "Productos en Tendencia".
 * Construye nodos DOM seguros (sin interpolación HTML sin escapar), destaca ofertas
 * con precio regular tachado, chip de ahorro real, género y aprovecha srcset WebP.
 */

const CARD_IMAGE_SIZES =
  '(max-width: 639px) 46vw, (max-width: 1023px) 31vw, (max-width: 1279px) 23vw, 16vw';

const FALLBACK_IMAGE = '/src/image/logo-majokacin-cabecera.png';

function createFormattedPriceNode(pricing, { isOffer = false } = {}) {
  const symbol = pricing?.activeCurrencySymbol || 'S/';
  const parts = pricing?.activePriceParts || { integer: '0', decimals: '00' };
  const formattedFull = pricing?.formattedActivePrice || `${symbol} ${parts.integer}.${parts.decimals}`;

  const priceEl = document.createElement('span');
  priceEl.className = isOffer ? 'product-price product-price--offer' : 'product-price';

  const srText = document.createElement('span');
  srText.className = 'sr-only';
  srText.textContent = isOffer
    ? `Precio de oferta: ${formattedFull}`
    : `Precio: ${formattedFull}`;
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

export function createProductCardElement(product, { index = 0, total = 6 } = {}) {
  const pricing = product.pricing || {};
  const hasOffer = Boolean(pricing.hasOffer);
  const hasDiscount = Boolean(pricing.hasDiscount);
  const showStrikethrough = Boolean(pricing.showStrikethrough);
  const gender = product.gender || null;

  const article = document.createElement('article');
  article.className = `product-card product-card--trending product-card--enter${hasOffer ? ' product-card--offer' : ''}`;
  article.style.setProperty('--enter-delay', `${index * 60}ms`);
  article.setAttribute('role', 'group');
  article.setAttribute('aria-roledescription', 'slide');
  article.setAttribute('aria-label', `${index + 1} de ${total}: ${product.name}`);
  article.dataset.productId = product.id;
  article.dataset.category = product.categorySlug;
  article.dataset.hasOffer = String(hasOffer);
  if (gender?.slug) {
    article.dataset.gender = gender.slug;
  }

  // Bloque visual (imagen cuadrada + badge de oferta o marca + vista rápida)
  const visual = document.createElement('div');
  visual.className = 'product-visual';

  if (hasOffer) {
    const offerBadge = document.createElement('span');
    offerBadge.className = 'product-offer-badge';

    if (hasDiscount && pricing.discountPercent > 0) {
      const fullLabel = document.createElement('span');
      fullLabel.className = 'offer-badge-full';
      fullLabel.textContent = `OFERTA · -${pricing.discountPercent}%`;

      const compactLabel = document.createElement('span');
      compactLabel.className = 'offer-badge-compact';
      compactLabel.textContent = `-${pricing.discountPercent}% OFF`;

      offerBadge.append(fullLabel, compactLabel);
    } else {
      offerBadge.textContent = 'OFERTA';
    }

    visual.appendChild(offerBadge);
  } else if (product.brand) {
    const badge = document.createElement('span');
    badge.className = 'product-badge';
    badge.textContent = product.brand;
    visual.appendChild(badge);
  }

  // Loader visible mientras la imagen se descarga (lazy load nativo)
  visual.classList.add('is-loading');
  const loader = document.createElement('span');
  loader.className = 'product-img-loader';
  loader.setAttribute('aria-hidden', 'true');
  visual.appendChild(loader);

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
  visual.appendChild(img);

  // Imagen ya en caché: no mostrar el loader
  if (img.complete && img.naturalWidth > 0) {
    markLoaded();
  }

  const quickViewBtn = document.createElement('button');
  quickViewBtn.type = 'button';
  quickViewBtn.className = 'btn-quick-view';
  quickViewBtn.dataset.action = 'quick-view';
  quickViewBtn.setAttribute('aria-label', `Ver detalles de ${product.name}`);
  const quickViewSpan = document.createElement('span');
  quickViewSpan.textContent = '🔍 Ver detalles';
  quickViewBtn.appendChild(quickViewSpan);
  visual.appendChild(quickViewBtn);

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
  titleEl.textContent = product.name;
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
