import '../../../style.css';
import '../../styles/product-detail.css';

import { SITE_CONFIG } from '../../config/site.config.js';
import { applyProductHeadSeo } from '../../seo/headManager.js';
import { buildProductCanonicalUrl, extractProductSlugFromPathname } from '../../seo/slug.js';
import { formatCurrency } from '../../services/catalog/catalog.mapper.js';
import {
  fetchProductByKey,
  fetchRelatedProducts,
  resolveProductBySlug
} from '../../services/catalog/catalog.service.js';
import { catalogStore } from '../../state/catalogStore.js';
import { createFormattedPriceNode, createProductCardElement } from '../components/ProductCard.js';
import { initCartController } from '../layout/CartController.js';
import { initSiteFooter } from '../layout/SiteFooter.js';
import { initSiteHeader } from '../layout/SiteHeader.js';
import { showToast } from '../layout/Toast.js';

const FALLBACK_IMAGE = '/src/image/logo-majokacin-cabecera.png';

function readInitialSsgProduct() {
  const dataEl = document.getElementById('initial-product-data');
  if (!dataEl) return null;
  try {
    return JSON.parse(dataEl.textContent || 'null');
  } catch {
    return null;
  }
}

function renderSkeleton(root) {
  root.innerHTML = `
    <div class="pdp-card">
      <div class="pdp-skeleton-grid" aria-hidden="true">
        <div class="pdp-skeleton-media skeleton-shimmer"></div>
        <div class="pdp-skeleton-col">
          <span class="pdp-skeleton-line skeleton-shimmer" style="width: 40%"></span>
          <span class="pdp-skeleton-line pdp-skeleton-line--title skeleton-shimmer"></span>
          <span class="pdp-skeleton-line pdp-skeleton-line--price skeleton-shimmer"></span>
          <span class="pdp-skeleton-line skeleton-shimmer"></span>
          <span class="pdp-skeleton-line skeleton-shimmer" style="width: 75%"></span>
          <span class="pdp-skeleton-line pdp-skeleton-line--btn skeleton-shimmer"></span>
        </div>
      </div>
    </div>
  `;
}

function renderNotFoundState(root, { isError = false, message = '', onRetry } = {}) {
  if (!isError) {
    applyProductHeadSeo(null);
  }

  root.innerHTML = '';
  const card = document.createElement('section');
  card.className = 'pdp-state-card';

  const emoji = document.createElement('div');
  emoji.className = 'pdp-state-emoji';
  emoji.setAttribute('aria-hidden', 'true');
  emoji.textContent = isError ? '⚠️' : '🌸';

  const title = document.createElement('h1');
  title.className = 'pdp-state-title';
  title.textContent = isError ? 'No pudimos cargar este producto' : 'Producto no encontrado';

  const text = document.createElement('p');
  text.className = 'pdp-state-text';
  text.textContent = isError
    ? message || 'Ocurrió un inconveniente temporal al consultar el catálogo. Intenta nuevamente en unos segundos.'
    : 'Es posible que este producto ya no esté disponible o que el enlace haya cambiado. Te invitamos a explorar nuestras novedades y tendencias.';

  const actions = document.createElement('div');
  actions.className = 'pdp-state-actions';

  if (isError && typeof onRetry === 'function') {
    const retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'hero-cta-btn';
    retryBtn.textContent = 'Reintentar';
    retryBtn.addEventListener('click', onRetry);
    actions.appendChild(retryBtn);
  }

  const homeLink = document.createElement('a');
  homeLink.href = '/#productos';
  homeLink.className = 'hero-cta-btn';
  homeLink.textContent = 'Explorar Tendencias';
  actions.appendChild(homeLink);

  card.append(emoji, title, text, actions);
  root.appendChild(card);
}

function buildBreadcrumbs(product) {
  const nav = document.createElement('nav');
  nav.className = 'pdp-breadcrumbs';
  nav.setAttribute('aria-label', 'Ruta de navegación');

  const ol = document.createElement('ol');
  ol.className = 'pdp-breadcrumbs-list';

  const items = [
    { label: 'Inicio', href: '/' },
    { label: product.categoryLabel || 'Tendencias', href: '/#productos' }
  ];
  if (product.subcategoryLabel) {
    items.push({ label: product.subcategoryLabel, href: '/#productos' });
  }

  items.forEach(item => {
    const li = document.createElement('li');
    const a = document.createElement('a');
    a.href = item.href;
    a.textContent = item.label;
    li.appendChild(a);
    ol.appendChild(li);
  });

  const currentLi = document.createElement('li');
  const currentSpan = document.createElement('span');
  currentSpan.setAttribute('aria-current', 'page');
  currentSpan.textContent = product.name;
  currentLi.appendChild(currentSpan);
  ol.appendChild(currentLi);

  nav.appendChild(ol);
  return nav;
}

function buildWhatsAppDirectUrl(product, qty, canonicalUrl) {
  const unitLabel = qty === 1 ? '1 unidad' : `${qty} unidades`;
  const symbol = product.pricing?.activeCurrencySymbol || 'S/';
  const subtotal = ((Number(product.price) || 0) * qty).toFixed(2);
  const skuLine = product.sku ? ` (Cód: ${product.sku})` : '';
  const msg = [
    'Hola, equipo de Majokacin.',
    `Me gustaría consultar por ${unitLabel} de:`,
    `• ${product.name}${skuLine}`,
    `• Monto aproximado: ${symbol} ${subtotal}`,
    `• Enlace: ${canonicalUrl}`,
    '',
    '¿Me confirmas disponibilidad para coordinar mi pedido?'
  ].join('\n');

  return `https://wa.me/${SITE_CONFIG.whatsapp.advisorPhone}?text=${encodeURIComponent(msg)}`;
}

function renderProductDetail(root, product, cartController) {
  root.innerHTML = '';

  const pricing = product.pricing || {};
  const hasOffer = Boolean(pricing.hasOffer);
  const hasDiscount = Boolean(pricing.hasDiscount);
  const showStrikethrough = Boolean(pricing.showStrikethrough);
  const canonicalUrl = buildProductCanonicalUrl(product.slug, SITE_CONFIG.siteUrl);

  root.appendChild(buildBreadcrumbs(product));

  const card = document.createElement('article');
  card.className = 'pdp-card';

  const grid = document.createElement('div');
  grid.className = 'pdp-grid';

  // --- Columna Izquierda: Galería HD ---
  const galleryCol = document.createElement('div');
  galleryCol.className = 'pdp-gallery';

  const mainImageWrap = document.createElement('div');
  mainImageWrap.className = 'pdp-main-image-wrap';

  if (hasOffer) {
    const badge = document.createElement('span');
    badge.className = 'pdp-badge pdp-badge--offer';
    badge.textContent = pricing.discountPercent > 0 ? `OFERTA -${pricing.discountPercent}%` : 'OFERTA';
    mainImageWrap.appendChild(badge);
  } else if (product.brand) {
    const badge = document.createElement('span');
    badge.className = 'pdp-badge';
    badge.textContent = product.brand;
    mainImageWrap.appendChild(badge);
  }

  const galleryImages =
    Array.isArray(product.images?.gallery) && product.images.gallery.length > 0
      ? product.images.gallery
      : [product.images?.lg || product.images?.md || FALLBACK_IMAGE];

  const mainImg = document.createElement('img');
  mainImg.className = 'pdp-main-img';
  mainImg.src = galleryImages[0] || FALLBACK_IMAGE;
  mainImg.alt = product.name;
  mainImg.width = product.images?.width || 1080;
  mainImg.height = product.images?.height || 1080;
  mainImg.loading = 'eager';
  mainImg.setAttribute('fetchpriority', 'high');
  if (product.images?.srcSet) {
    mainImg.srcset = product.images.srcSet;
    mainImg.sizes = '(max-width: 900px) 92vw, 45vw';
  }
  mainImg.addEventListener('error', () => {
    if (mainImg.dataset.fallbackApplied) return;
    mainImg.dataset.fallbackApplied = 'true';
    mainImg.removeAttribute('srcset');
    mainImg.src = FALLBACK_IMAGE;
  });
  mainImageWrap.appendChild(mainImg);
  galleryCol.appendChild(mainImageWrap);

  if (galleryImages.length > 1) {
    const thumbsRow = document.createElement('div');
    thumbsRow.className = 'pdp-thumbs-row';
    thumbsRow.setAttribute('role', 'tablist');
    thumbsRow.setAttribute('aria-label', 'Vistas del producto');

    galleryImages.forEach((imgUrl, idx) => {
      const thumbBtn = document.createElement('button');
      thumbBtn.type = 'button';
      thumbBtn.className = `pdp-thumb-btn${idx === 0 ? ' active' : ''}`;
      thumbBtn.setAttribute('aria-label', `Ver imagen ${idx + 1} de ${product.name}`);

      const thumbImg = document.createElement('img');
      thumbImg.src = imgUrl;
      thumbImg.alt = `${product.name} vista ${idx + 1}`;
      thumbImg.loading = 'lazy';
      thumbBtn.appendChild(thumbImg);

      thumbBtn.addEventListener('click', () => {
        thumbsRow.querySelectorAll('.pdp-thumb-btn').forEach(b => b.classList.remove('active'));
        thumbBtn.classList.add('active');
        mainImg.style.opacity = '0.5';
        setTimeout(() => {
          mainImg.removeAttribute('srcset');
          mainImg.src = imgUrl;
          mainImg.style.opacity = '1';
        }, 120);
      });

      thumbsRow.appendChild(thumbBtn);
    });

    galleryCol.appendChild(thumbsRow);
  }

  // --- Columna Derecha: Buy Box ---
  const detailsCol = document.createElement('div');
  detailsCol.className = 'pdp-details';

  const metaTop = document.createElement('div');
  metaTop.className = 'pdp-meta-top';

  const metaBadges = document.createElement('div');
  metaBadges.className = 'pdp-meta-badges';

  const brandPill = document.createElement('span');
  brandPill.className = 'pdp-brand-pill';
  brandPill.textContent = product.brand || product.categoryLabel || 'Majokacin';
  metaBadges.appendChild(brandPill);

  if (product.gender?.label) {
    const genderChip = document.createElement('span');
    genderChip.className = `product-gender-chip product-gender-chip--${product.gender.slug}`;
    genderChip.textContent = product.gender.label;
    metaBadges.appendChild(genderChip);
  }

  metaTop.appendChild(metaBadges);

  if (product.sku) {
    const skuEl = document.createElement('span');
    skuEl.className = 'pdp-sku-label';
    skuEl.textContent = `Cód: ${product.sku}`;
    metaTop.appendChild(skuEl);
  }

  detailsCol.appendChild(metaTop);

  const titleEl = document.createElement('h1');
  titleEl.className = 'pdp-title';
  titleEl.textContent = product.name;
  detailsCol.appendChild(titleEl);

  const priceBox = document.createElement('div');
  priceBox.className = `pdp-price-box${hasOffer ? ' pdp-price-box--offer' : ''}`;

  const currentPriceNode = createFormattedPriceNode(pricing, {
    isOffer: hasOffer,
    baseClass: 'pdp-current-price'
  });
  priceBox.appendChild(currentPriceNode);

  if (showStrikethrough && pricing.formattedUnitPrice) {
    const origEl = document.createElement('del');
    origEl.className = 'pdp-original-price';
    origEl.textContent = pricing.formattedUnitPrice;
    priceBox.appendChild(origEl);
  }

  if (hasDiscount && pricing.formattedSavings) {
    const savingsEl = document.createElement('span');
    savingsEl.className = 'pdp-savings-pill';
    savingsEl.textContent = `Ahorras ${pricing.formattedSavings}`;
    priceBox.appendChild(savingsEl);
  }

  detailsCol.appendChild(priceBox);

  if (product.unit) {
    const unitEl = document.createElement('div');
    unitEl.className = 'pdp-unit-meta';
    unitEl.innerHTML = 'Presentación: ';
    const unitStrong = document.createElement('strong');
    unitStrong.textContent = product.unit;
    unitEl.appendChild(unitStrong);
    detailsCol.appendChild(unitEl);
  }

  if (product.description) {
    const descEl = document.createElement('p');
    descEl.className = 'pdp-description';
    descEl.textContent = product.description;
    detailsCol.appendChild(descEl);
  }

  // Panel de compra
  let currentQty = 1;
  const currencySymbol = pricing.activeCurrencySymbol || 'S/';
  const unitPrice = Number.isFinite(Number(product.price)) ? Number(product.price) : 0;

  const purchasePanel = document.createElement('div');
  purchasePanel.className = 'pdp-purchase-panel';

  const purchaseRow = document.createElement('div');
  purchaseRow.className = 'pdp-purchase-row';

  const stepper = document.createElement('div');
  stepper.className = 'quantity-stepper';
  stepper.setAttribute('aria-label', 'Selector de cantidad');

  const btnMinus = document.createElement('button');
  btnMinus.type = 'button';
  btnMinus.className = 'btn-qty';
  btnMinus.setAttribute('aria-label', 'Restar una unidad');
  btnMinus.textContent = '−';

  const qtyDisplay = document.createElement('span');
  qtyDisplay.className = 'qty-display';
  qtyDisplay.textContent = '1';

  const btnPlus = document.createElement('button');
  btnPlus.type = 'button';
  btnPlus.className = 'btn-qty';
  btnPlus.setAttribute('aria-label', 'Sumar una unidad');
  btnPlus.textContent = '+';

  stepper.append(btnMinus, qtyDisplay, btnPlus);

  const btnAddBag = document.createElement('button');
  btnAddBag.type = 'button';
  btnAddBag.className = 'pdp-btn-add-bag';
  const addTextSpan = document.createElement('span');
  addTextSpan.textContent = 'Añadir a la Bolsa';
  const addPriceSpan = document.createElement('span');
  addPriceSpan.textContent = formatCurrency(unitPrice * currentQty, currencySymbol);
  btnAddBag.append(addTextSpan, addPriceSpan);

  purchaseRow.append(stepper, btnAddBag);
  purchasePanel.appendChild(purchaseRow);

  const secondaryActions = document.createElement('div');
  secondaryActions.className = 'pdp-secondary-actions';

  const whatsappLink = document.createElement('a');
  whatsappLink.className = 'pdp-btn-whatsapp';
  whatsappLink.target = '_blank';
  whatsappLink.rel = 'noopener noreferrer';
  whatsappLink.href = buildWhatsAppDirectUrl(product, currentQty, canonicalUrl);
  whatsappLink.textContent = 'Pedir por WhatsApp';

  const shareBtn = document.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'pdp-btn-share';
  shareBtn.textContent = 'Compartir';
  shareBtn.addEventListener('click', async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: `${product.name} en Majokacin`,
          url: shareUrl
        });
        return;
      } catch {
        // Fallback a copiar enlace
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('🔗 Enlace del producto copiado.');
    } catch {
      showToast('Copia la URL desde tu navegador para compartir.');
    }
  });

  secondaryActions.append(whatsappLink, shareBtn);
  purchasePanel.appendChild(secondaryActions);
  detailsCol.appendChild(purchasePanel);

  const syncQuantity = () => {
    qtyDisplay.textContent = String(currentQty);
    addPriceSpan.textContent = formatCurrency(unitPrice * currentQty, currencySymbol);
    whatsappLink.href = buildWhatsAppDirectUrl(product, currentQty, canonicalUrl);
  };

  btnMinus.addEventListener('click', () => {
    if (currentQty > 1) {
      currentQty--;
      syncQuantity();
    }
  });

  btnPlus.addEventListener('click', () => {
    if (currentQty < 20) {
      currentQty++;
      syncQuantity();
    }
  });

  btnAddBag.addEventListener('click', () => {
    cartController.addItem(
      {
        id: product.id,
        sku: product.sku,
        name: product.name,
        url: product.url,
        price: product.price,
        originalPrice: showStrikethrough ? pricing.unitPrice : null,
        hasOffer,
        currencySymbol,
        image: product.images?.sm || product.images?.md || '',
        category: product.brand || product.categoryLabel
      },
      currentQty
    );
  });

  // Bloques informativos estructurados
  if (product.notes || product.idealFor) {
    const infoBlocks = document.createElement('div');
    infoBlocks.className = 'pdp-info-blocks';

    if (product.notes) {
      const notesCard = document.createElement('div');
      notesCard.className = 'pdp-info-card';
      const h = document.createElement('h2');
      h.className = 'pdp-info-title';
      h.textContent = '✨ Notas Destacadas';
      const p = document.createElement('p');
      p.className = 'pdp-info-body';
      p.textContent = product.notes;
      notesCard.append(h, p);
      infoBlocks.appendChild(notesCard);
    }

    if (product.idealFor) {
      const idealCard = document.createElement('div');
      idealCard.className = 'pdp-info-card';
      const h = document.createElement('h2');
      h.className = 'pdp-info-title';
      h.textContent = '🌸 Ideal para';
      const p = document.createElement('p');
      p.className = 'pdp-info-body';
      p.textContent = product.idealFor;
      idealCard.append(h, p);
      infoBlocks.appendChild(idealCard);
    }

    detailsCol.appendChild(infoBlocks);
  }

  const trust = document.createElement('div');
  trust.className = 'pdp-trust-badges';
  trust.innerHTML = `
    <span>🌿 Productos Originales</span>
    <span>💬 Asesoría Personalizada</span>
    <span>🔒 Envío Coordinado</span>
  `;
  detailsCol.appendChild(trust);

  grid.append(galleryCol, detailsCol);
  card.appendChild(grid);
  root.appendChild(card);

  // Contenedor para productos relacionados
  const relatedSection = document.createElement('section');
  relatedSection.className = 'pdp-related-section';
  relatedSection.id = 'pdpRelatedSection';
  relatedSection.hidden = true;
  root.appendChild(relatedSection);

  loadRelatedProducts(relatedSection, product, cartController);
}

async function loadRelatedProducts(container, product, cartController) {
  try {
    const related = await fetchRelatedProducts(product, { limit: 4 });
    if (!related || related.length === 0) return;

    container.innerHTML = '';
    const header = document.createElement('div');
    header.className = 'pdp-related-header';

    const titleWrap = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.className = 'section-eyebrow';
    eyebrow.textContent = 'Completa tu Ritual';
    const title = document.createElement('h2');
    title.className = 'pdp-related-title';
    title.textContent = 'También te puede interesar';
    titleWrap.append(eyebrow, title);

    const backLink = document.createElement('a');
    backLink.href = '/#productos';
    backLink.className = 'pdp-related-back';
    backLink.textContent = 'Ver todo el catálogo →';

    header.append(titleWrap, backLink);

    const grid = document.createElement('div');
    grid.className = 'pdp-related-grid';

    related.forEach((relProduct, idx) => {
      const cardEl = createProductCardElement(relProduct, {
        index: idx,
        total: related.length,
        variant: 'grid'
      });
      grid.appendChild(cardEl);
    });

    grid.addEventListener('click', event => {
      const addCartTrigger = event.target.closest('[data-action="add-cart"]');
      if (!addCartTrigger) return;
      const card = addCartTrigger.closest('.product-card[data-product-id]');
      if (!card) return;
      const rel = catalogStore.getProductById(card.dataset.productId);
      if (!rel) return;

      event.preventDefault();
      event.stopPropagation();
      cartController.addItem(
        {
          id: rel.id,
          sku: rel.sku,
          name: rel.name,
          url: rel.url,
          price: rel.price,
          originalPrice: rel.pricing?.showStrikethrough ? rel.pricing.unitPrice : null,
          hasOffer: Boolean(rel.pricing?.hasOffer),
          currencySymbol: rel.pricing?.activeCurrencySymbol || 'S/',
          image: rel.images?.sm || rel.images?.md || '',
          category: rel.brand || rel.categoryLabel
        },
        1
      );
    });

    container.append(header, grid);
    container.hidden = false;
  } catch {
    // Si falla relacionados no interrumpimos la ficha principal
  }
}

async function initProductDetailPage() {
  initSiteHeader({ mode: 'inner' });
  initSiteFooter();
  const cartController = initCartController({
    onContinueShopping: () => {
      window.location.href = '/#productos';
    }
  });

  const root = document.getElementById('productDetailRoot');
  if (!root) return;

  const ssgProduct = readInitialSsgProduct();
  if (ssgProduct) {
    catalogStore.registerProducts([ssgProduct]);
    applyProductHeadSeo(ssgProduct);
    renderProductDetail(root, ssgProduct, cartController);

    // Revalidación silenciosa en segundo plano (ETag / 304) para precios/ofertas en vivo
    if (ssgProduct.lookupKey) {
      fetchProductByKey(ssgProduct.lookupKey)
        .then(fresh => {
          if (fresh) {
            applyProductHeadSeo(fresh);
            renderProductDetail(root, fresh, cartController);
          }
        })
        .catch(err => {
          if (err?.isNotFound) {
            renderNotFoundState(root, { isError: false });
          }
        });
    }
    return;
  }

  const slug = extractProductSlugFromPathname(window.location.pathname);
  if (!slug) {
    renderNotFoundState(root, { isError: false });
    return;
  }

  const loadDynamic = async () => {
    renderSkeleton(root);
    try {
      const product = await resolveProductBySlug(slug);
      if (!product) {
        renderNotFoundState(root, { isError: false });
        return;
      }
      applyProductHeadSeo(product);
      renderProductDetail(root, product, cartController);
    } catch (error) {
      if (error?.isNotFound) {
        renderNotFoundState(root, { isError: false });
        return;
      }
      console.error('[Majokacin PDP]', error);
      renderNotFoundState(root, {
        isError: true,
        message: error?.message,
        onRetry: loadDynamic
      });
    }
  };

  await loadDynamic();
}

initProductDetailPage();
