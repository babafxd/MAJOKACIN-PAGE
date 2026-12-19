import './style.css';
import { formatCurrency } from './src/services/catalog/catalog.mapper.js';
import { initTrendingProductsSection } from './src/ui/sections/trendingProducts.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Flag de configuración: 'true' para activar Mimo (Three.js), 'false' para máxima velocidad
const MIMO_ENABLED = import.meta.env.VITE_MIMO_ENABLED === 'true';

async function initApp() {
  // 1. Control de Mimo 3D según flag de configuración
  if (MIMO_ENABLED) {
    document.body.classList.remove('mimo-off');
    try {
      const { mountScene } = await import('./scenes.js');
      mountScene('mimo');
    } catch (err) {
      console.warn('No se pudo cargar la escena 3D:', err);
    }
  } else {
    document.body.classList.add('mimo-off');
    const hero = document.getElementById('hero');
    if (hero) hero.classList.remove('mimo');
    const visual = document.getElementById('visual');
    if (visual) visual.style.display = 'none';
  }

  // 2. Sistema Completo de Carrito y Bolsa de Compras con Persistencia
  const CART_STORAGE_KEY = 'majokacin_cart_items_v1';
  let cart = [];

  try {
    const saved = localStorage.getItem(CART_STORAGE_KEY);
    if (saved) {
      cart = JSON.parse(saved);
    }
  } catch (err) {
    console.warn('No se pudo restaurar el carrito desde localStorage:', err);
    cart = [];
  }

  const cartBadge = document.getElementById('cartBadge');
  const floatingCartBadge = document.getElementById('floatingCartBadge');
  const headerCartBtn = document.getElementById('headerCartBtn');
  const floatingCartBtn = document.getElementById('floatingCartBtn');
  const toast = document.getElementById('toast');
  let toastTimer = null;

  // Elementos del Modal de Bolsa de Compras
  const cartModal = document.getElementById('cartModal');
  const btnCloseCartModal = document.getElementById('btnCloseCartModal');
  const cartModalBackdrop = document.getElementById('cartModalBackdrop');
  const cartModalTitle = document.getElementById('cartModalTitle');
  const cartEmptyState = document.getElementById('cartEmptyState');
  const cartItemsList = document.getElementById('cartItemsList');
  const cartTotalAmount = document.getElementById('cartTotalAmount');
  const btnEmptyShop = document.getElementById('btnEmptyShop');
  const btnCartContinue = document.getElementById('btnCartContinue');
  const btnCartWhatsApp = document.getElementById('btnCartWhatsApp');

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('show');

    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('show');
    }, 3200);
  }

  function getCartTotalCount() {
    return cart.reduce((total, item) => total + (item.qty || 0), 0);
  }

  function getCartTotalPrice() {
    return cart.reduce((total, item) => total + (item.price * (item.qty || 1)), 0);
  }

  function updateCartBadges() {
    const count = getCartTotalCount();
    [cartBadge, floatingCartBadge].forEach(badge => {
      if (badge) {
        badge.textContent = count;
        badge.style.transform = 'scale(1.35)';
        setTimeout(() => {
          badge.style.transform = 'scale(1)';
        }, 220);
      }
    });
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (err) {
      console.warn('Error al guardar en localStorage:', err);
    }
    updateCartBadges();
  }

  function addItemToCart(itemData, qty = 1) {
    const safePrice = Number.isFinite(Number(itemData.price)) ? Number(itemData.price) : 0;
    const safeOriginalPrice =
      itemData.originalPrice != null &&
      Number.isFinite(Number(itemData.originalPrice)) &&
      Number(itemData.originalPrice) > safePrice
        ? Number(itemData.originalPrice)
        : null;
    const safeCurrencySymbol = itemData.currencySymbol || 'S/';
    const existingIndex = cart.findIndex(i =>
      (itemData.id && i.id === itemData.id) || (!itemData.id && i.name === itemData.name)
    );
    if (existingIndex > -1) {
      cart[existingIndex].qty += qty;
      cart[existingIndex].price = safePrice;
      cart[existingIndex].originalPrice = safeOriginalPrice;
      cart[existingIndex].hasOffer = Boolean(itemData.hasOffer);
      cart[existingIndex].currencySymbol = safeCurrencySymbol;
      if (itemData.image) cart[existingIndex].image = itemData.image;
    } else {
      cart.push({
        id: itemData.id || null,
        sku: itemData.sku || '',
        name: itemData.name,
        price: safePrice,
        originalPrice: safeOriginalPrice,
        hasOffer: Boolean(itemData.hasOffer),
        currencySymbol: safeCurrencySymbol,
        image: itemData.image || '',
        category: itemData.category || '',
        qty: qty
      });
    }
    saveCart();
    showToast(`✨ ${qty > 1 ? qty + 'x ' : ''}«${itemData.name}» añadido a tu bolsa.`);
    if (cartModal && !cartModal.hasAttribute('hidden')) {
      renderCartModal();
    }
  }

  function updateItemQuantity(index, delta) {
    if (!cart[index]) return;
    cart[index].qty += delta;
    if (cart[index].qty <= 0) {
      cart.splice(index, 1);
    }
    saveCart();
    renderCartModal();
  }

  function removeItemFromCart(index) {
    if (!cart[index]) return;
    const removedName = cart[index].name;
    cart.splice(index, 1);
    saveCart();
    renderCartModal();
    showToast(`🗑️ «${removedName}» eliminado de tu bolsa.`);
  }

  // Renderizado dinámico del modal de bolsa
  function renderCartModal() {
    const totalCount = getCartTotalCount();
    const totalPrice = getCartTotalPrice();

    // Título según requerimiento: BOLSA DE COMPRAS ( # artículos)
    if (cartModalTitle) {
      const label = totalCount === 1 ? '1 artículo' : `${totalCount} artículos`;
      cartModalTitle.textContent = `BOLSA DE COMPRAS (${label})`;
    }

    // Precio total según requerimiento: formato 0.00 S/.
    if (cartTotalAmount) {
      cartTotalAmount.textContent = `${totalPrice.toFixed(2)} S/.`;
    }

    // Estado vacío o listado
    if (cart.length === 0) {
      if (cartEmptyState) cartEmptyState.style.display = 'flex';
      if (cartItemsList) cartItemsList.style.display = 'none';
      if (btnCartWhatsApp) {
        btnCartWhatsApp.disabled = true;
      }
    } else {
      if (cartEmptyState) cartEmptyState.style.display = 'none';
      if (cartItemsList) {
        cartItemsList.style.display = 'flex';
        cartItemsList.innerHTML = '';

        cart.forEach((item, index) => {
          const unitPrice = Number(item.price) || 0;
          const symbol = escapeHtml(item.currencySymbol || 'S/');
          const hasOriginal =
            item.originalPrice != null &&
            Number.isFinite(Number(item.originalPrice)) &&
            Number(item.originalPrice) > unitPrice;
          const originalMarkup = hasOriginal
            ? `<del class="cart-item-original-price">${symbol} ${Number(item.originalPrice).toFixed(2)}</del>`
            : '';
          const safeName = escapeHtml(item.name);
          const safeImg = escapeHtml(item.image || '/src/image/logo-majokacin-cabecera.png');
          const itemEl = document.createElement('div');
          itemEl.className = 'cart-item';
          itemEl.innerHTML = `
            <img src="${safeImg}" alt="${safeName}" class="cart-item-img" loading="lazy" />
            <div class="cart-item-details">
              <div class="cart-item-header">
                <h4 class="cart-item-name">${safeName}</h4>
                <button type="button" class="btn-remove-item" data-index="${index}" aria-label="Eliminar ${safeName} de la bolsa">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                </button>
              </div>
              <div class="cart-item-pricing">
                <span class="cart-item-unit-price${hasOriginal ? ' is-offer' : ''}">${symbol} ${unitPrice.toFixed(2)} c/u</span>
                ${originalMarkup}
              </div>
              <div class="cart-item-footer">
                <div class="cart-qty-stepper" aria-label="Selector de cantidad para ${safeName}">
                  <button type="button" class="btn-cart-qty btn-cart-minus" data-index="${index}" aria-label="Restar una unidad">−</button>
                  <span class="cart-qty-value">${item.qty}</span>
                  <button type="button" class="btn-cart-qty btn-cart-plus" data-index="${index}" aria-label="Sumar una unidad">+</button>
                </div>
                <div class="cart-item-subtotal">
                  <span class="cart-subtotal-label">Subtotal:</span>
                  <span class="cart-subtotal-val">${symbol} ${(unitPrice * item.qty).toFixed(2)}</span>
                </div>
              </div>
            </div>
          `;
          cartItemsList.appendChild(itemEl);
        });

        // Eventos en los controles de cada artículo
        cartItemsList.querySelectorAll('.btn-cart-minus').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-index'), 10);
            updateItemQuantity(idx, -1);
          });
        });

        cartItemsList.querySelectorAll('.btn-cart-plus').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-index'), 10);
            updateItemQuantity(idx, 1);
          });
        });

        cartItemsList.querySelectorAll('.btn-remove-item').forEach(btn => {
          btn.addEventListener('click', () => {
            const idx = parseInt(btn.getAttribute('data-index'), 10);
            removeItemFromCart(idx);
          });
        });
      }

      if (btnCartWhatsApp) {
        btnCartWhatsApp.disabled = false;
      }
    }
  }

  function openCartModal() {
    if (!cartModal) return;
    renderCartModal();
    cartModal.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeCartModal() {
    if (!cartModal) return;
    cartModal.setAttribute('hidden', '');
    document.body.style.overflow = '';
  }

  function continueShopping() {
    closeCartModal();
    const productsSection = document.getElementById('productos');
    if (productsSection) {
      productsSection.scrollIntoView({ behavior: 'smooth' });
    }
  }

  // Generación del mensaje WhatsApp con formato cálido, íntimo y altamente efectivo
  function buildWhatsAppMessage() {
    if (cart.length === 0) return '';

    const lines = cart.map(item => {
      const unitLabel = item.qty === 1 ? '1 unidad' : `${item.qty} unidades`;
      const symbol = item.currencySymbol || 'S/';
      const subtotalFormatted = (item.price * item.qty).toFixed(2);
      const offerTag = item.hasOffer ? ' (Oferta)' : '';
      return `${unitLabel} x ${item.name}${offerTag} - ${symbol} ${subtotalFormatted}`;
    });

    const totalSymbol = cart[0]?.currencySymbol || 'S/';
    const total = getCartTotalPrice().toFixed(2);

    return [
      'Hola,',
      'Estos son los productos del catálogo majokacin que me gustaría solicitar:',
      '',
      ...lines,
      '',
      `Monto total aproximado: ${totalSymbol} ${total}`,
      '',
      '¿Me confirmas si puedes realizar el pedido?',
      'Muchas gracias'
    ].join('\n');
  }

  function sendCartToWhatsApp() {
    if (cart.length === 0) {
      showToast('🌸 Tu bolsa está vacía. Selecciona un producto para consultar.');
      return;
    }
    const message = buildWhatsAppMessage();
    const phone = '51991943716';
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  }

  // Escuchadores de apertura de la bolsa de compras
  if (headerCartBtn) {
    headerCartBtn.addEventListener('click', e => {
      e.preventDefault();
      openCartModal();
    });
  }

  if (floatingCartBtn) {
    floatingCartBtn.addEventListener('click', e => {
      e.preventDefault();
      openCartModal();
    });
  }

  if (btnCloseCartModal) btnCloseCartModal.addEventListener('click', closeCartModal);
  if (cartModalBackdrop) cartModalBackdrop.addEventListener('click', closeCartModal);
  if (btnCartContinue) btnCartContinue.addEventListener('click', continueShopping);
  if (btnEmptyShop) btnEmptyShop.addEventListener('click', continueShopping);
  if (btnCartWhatsApp) btnCartWhatsApp.addEventListener('click', sendCartToWhatsApp);

  // Inicializar badges desde datos guardados
  updateCartBadges();

  // 3. Modal de Detalle de Producto conectado al modelo de dominio del Catálogo
  const productModal = document.getElementById('productModal');
  const btnCloseProductModal = document.getElementById('btnCloseProductModal');
  const productModalBackdrop = document.getElementById('productModalBackdrop');
  const modalMainImg = document.getElementById('modalMainImg');
  const modalThumbsRow = document.getElementById('modalThumbsRow');
  const modalProductBadge = document.getElementById('modalProductBadge');
  const modalProductCategory = document.getElementById('modalProductCategory');
  const modalProductGender = document.getElementById('modalProductGender');
  const modalProductRating = document.getElementById('modalProductRating');
  const modalProductName = document.getElementById('modalProductName');
  const modalProductPrice = document.getElementById('modalProductPrice');
  const modalProductOriginalPrice = document.getElementById('modalProductOriginalPrice');
  const modalProductDiscount = document.getElementById('modalProductDiscount');
  const modalProductDesc = document.getElementById('modalProductDesc');
  const modalAccordion = document.getElementById('modalAccordion');
  const modalHighlightsItem = document.getElementById('modalHighlightsItem');
  const modalIdealForItem = document.getElementById('modalIdealForItem');
  const modalProductUsage = document.getElementById('modalProductUsage');
  const modalProductSkinType = document.getElementById('modalProductSkinType');
  const modalSizeGroup = document.getElementById('modalSizeGroup');
  const modalSizePills = document.getElementById('modalSizePills');
  const modalQtyDisplay = document.getElementById('modalQtyDisplay');
  const btnQtyMinus = document.getElementById('btnQtyMinus');
  const btnQtyPlus = document.getElementById('btnQtyPlus');
  const btnModalAddBag = document.getElementById('btnModalAddBag');
  const modalAddPrice = document.getElementById('modalAddPrice');

  let currentModalProduct = null;
  let currentQty = 1;
  let currentUnitPrice = 0;
  let currentCurrencySymbol = 'S/';

  function updateModalTotalPrice() {
    if (modalAddPrice) {
      modalAddPrice.textContent = formatCurrency(currentUnitPrice * currentQty, currentCurrencySymbol);
    }
  }

  function openProductModal(product) {
    if (!productModal || !product) return;

    currentModalProduct = product;
    currentQty = 1;
    currentUnitPrice = Number.isFinite(Number(product.price)) ? Number(product.price) : 0;
    currentCurrencySymbol = product.pricing?.currencySymbol || 'S/';

    if (modalQtyDisplay) modalQtyDisplay.textContent = currentQty;

    if (modalProductName) modalProductName.textContent = product.name;
    if (modalProductCategory) {
      modalProductCategory.textContent = product.brand || product.categoryLabel || 'General';
    }

    if (modalProductGender) {
      if (product.gender?.label) {
        modalProductGender.textContent = product.gender.label;
        modalProductGender.className = `product-gender-chip product-gender-chip--${product.gender.slug}`;
        modalProductGender.removeAttribute('hidden');
      } else {
        modalProductGender.textContent = '';
        modalProductGender.setAttribute('hidden', '');
      }
    }

    const pricing = product.pricing || {};
    const hasOffer = Boolean(pricing.hasOffer);
    const hasDiscount = Boolean(pricing.hasDiscount);
    const showStrikethrough = Boolean(pricing.showStrikethrough);

    if (modalProductBadge) {
      if (hasOffer) {
        modalProductBadge.textContent =
          hasDiscount && pricing.discountPercent > 0
            ? `OFERTA · -${pricing.discountPercent}%`
            : 'OFERTA';
        modalProductBadge.classList.add('modal-product-badge--offer');
        modalProductBadge.style.display = 'inline-block';
      } else if (product.brand) {
        modalProductBadge.textContent = product.brand;
        modalProductBadge.classList.remove('modal-product-badge--offer');
        modalProductBadge.style.display = 'inline-block';
      } else {
        modalProductBadge.classList.remove('modal-product-badge--offer');
        modalProductBadge.style.display = 'none';
      }
    }

    if (modalProductRating) {
      if (product.sku) {
        modalProductRating.textContent = `Cód: ${product.sku}`;
        modalProductRating.style.display = 'inline';
      } else {
        modalProductRating.style.display = 'none';
      }
    }

    if (modalProductPrice) {
      const symbol = pricing.activeCurrencySymbol || currentCurrencySymbol;
      const parts = pricing.activePriceParts;
      const formattedFull = product.formattedPrice || formatCurrency(currentUnitPrice, symbol);

      modalProductPrice.classList.toggle('modal-current-price--offer', hasOffer);
      modalProductPrice.innerHTML = '';

      if (parts) {
        const srText = document.createElement('span');
        srText.className = 'sr-only';
        srText.textContent = hasOffer ? `Precio de oferta: ${formattedFull}` : `Precio: ${formattedFull}`;

        const visualWrap = document.createElement('span');
        visualWrap.className = 'price-visual';
        visualWrap.setAttribute('aria-hidden', 'true');

        const currEl = document.createElement('span');
        currEl.className = 'price-currency';
        currEl.textContent = symbol;

        const intEl = document.createElement('span');
        intEl.className = 'price-integer';
        intEl.textContent = parts.integer;

        const decEl = document.createElement('sup');
        decEl.className = 'price-decimals';
        decEl.textContent = parts.decimals;

        visualWrap.append(currEl, intEl, decEl);
        modalProductPrice.append(srText, visualWrap);
      } else {
        modalProductPrice.textContent = formattedFull;
      }
    }

    if (modalProductOriginalPrice) {
      if (showStrikethrough && pricing.formattedUnitPrice) {
        modalProductOriginalPrice.innerHTML = '';
        const srOrig = document.createElement('span');
        srOrig.className = 'sr-only';
        srOrig.textContent = 'Precio regular: ';
        const valOrig = document.createElement('span');
        valOrig.textContent = pricing.formattedUnitPrice;
        modalProductOriginalPrice.append(srOrig, valOrig);
        modalProductOriginalPrice.style.display = 'inline';
      } else {
        modalProductOriginalPrice.style.display = 'none';
      }
    }

    if (modalProductDiscount) {
      if (hasDiscount && pricing.discountPercent > 0) {
        modalProductDiscount.textContent = pricing.formattedSavings
          ? `-${pricing.discountPercent}% · Ahorras ${pricing.formattedSavings}`
          : `-${pricing.discountPercent}%`;
        modalProductDiscount.style.display = 'inline-flex';
      } else {
        modalProductDiscount.style.display = 'none';
      }
    }

    if (modalProductDesc) {
      modalProductDesc.textContent = product.description || '';
    }

    const hasNotes = Boolean(product.notes);
    const hasIdealFor = Boolean(product.idealFor);

    if (modalHighlightsItem && modalProductUsage) {
      if (hasNotes) {
        modalProductUsage.textContent = product.notes;
        modalHighlightsItem.removeAttribute('hidden');
      } else {
        modalHighlightsItem.setAttribute('hidden', '');
      }
    }

    if (modalIdealForItem && modalProductSkinType) {
      if (hasIdealFor) {
        modalProductSkinType.textContent = product.idealFor;
        modalIdealForItem.removeAttribute('hidden');
      } else {
        modalIdealForItem.setAttribute('hidden', '');
      }
    }

    if (modalAccordion) {
      if (hasNotes || hasIdealFor) {
        modalAccordion.removeAttribute('hidden');
      } else {
        modalAccordion.setAttribute('hidden', '');
      }
    }

    // Galería de alta resolución (usa variante lg 1080w)
    const galleryImages = Array.isArray(product.images?.gallery) && product.images.gallery.length > 0
      ? product.images.gallery
      : [product.images?.lg || product.images?.md || ''].filter(Boolean);

    if (modalMainImg && galleryImages[0]) {
      modalMainImg.src = galleryImages[0];
      modalMainImg.alt = product.name;
    }

    if (modalThumbsRow) {
      modalThumbsRow.innerHTML = '';
      if (galleryImages.length > 1) {
        modalThumbsRow.style.display = 'flex';
        galleryImages.forEach((imgUrl, index) => {
          const thumbBtn = document.createElement('button');
          thumbBtn.type = 'button';
          thumbBtn.className = `modal-thumb-btn ${index === 0 ? 'active' : ''}`;
          thumbBtn.setAttribute('aria-label', `Ver imagen ${index + 1}`);

          const thumbImg = document.createElement('img');
          thumbImg.src = imgUrl;
          thumbImg.alt = `${product.name} vista ${index + 1}`;
          thumbBtn.appendChild(thumbImg);

          thumbBtn.addEventListener('click', () => {
            modalThumbsRow.querySelectorAll('.modal-thumb-btn').forEach(b => b.classList.remove('active'));
            thumbBtn.classList.add('active');
            if (modalMainImg) {
              modalMainImg.style.opacity = '0.5';
              setTimeout(() => {
                modalMainImg.src = imgUrl;
                modalMainImg.style.opacity = '1';
              }, 120);
            }
          });

          modalThumbsRow.appendChild(thumbBtn);
        });
      } else {
        modalThumbsRow.style.display = 'none';
      }
    }

    // Ocultar selector de variantes cuando el producto tiene unidad estándar única
    if (modalSizeGroup && modalSizePills) {
      modalSizePills.innerHTML = '';
      modalSizeGroup.style.display = 'none';
    }

    updateModalTotalPrice();

    productModal.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeProductModal() {
    if (!productModal) return;
    productModal.setAttribute('hidden', '');
    document.body.style.overflow = '';
  }

  if (btnQtyMinus) {
    btnQtyMinus.addEventListener('click', () => {
      if (currentQty > 1) {
        currentQty--;
        if (modalQtyDisplay) modalQtyDisplay.textContent = currentQty;
        updateModalTotalPrice();
      }
    });
  }

  if (btnQtyPlus) {
    btnQtyPlus.addEventListener('click', () => {
      if (currentQty < 20) {
        currentQty++;
        if (modalQtyDisplay) modalQtyDisplay.textContent = currentQty;
        updateModalTotalPrice();
      }
    });
  }

  if (btnModalAddBag) {
    btnModalAddBag.addEventListener('click', () => {
      if (!currentModalProduct) return;
      addItemToCart({
        id: currentModalProduct.id,
        sku: currentModalProduct.sku,
        name: currentModalProduct.name,
        price: currentModalProduct.price,
        originalPrice: currentModalProduct.pricing?.showStrikethrough
          ? currentModalProduct.pricing.unitPrice
          : null,
        hasOffer: Boolean(currentModalProduct.pricing?.hasOffer),
        currencySymbol: currentModalProduct.pricing?.activeCurrencySymbol || 'S/',
        image: currentModalProduct.images?.sm || currentModalProduct.images?.md || '',
        category: currentModalProduct.brand || currentModalProduct.categoryLabel
      }, currentQty);
      closeProductModal();
    });
  }

  if (btnCloseProductModal) btnCloseProductModal.addEventListener('click', closeProductModal);
  if (productModalBackdrop) productModalBackdrop.addEventListener('click', closeProductModal);

  // 4. Inicializar sección asíncrona "Productos en Tendencia" consumiendo los primeros 6 productos del ERP
  initTrendingProductsSection({
    onOpenProductModal: openProductModal,
    onAddToCart: addItemToCart
  });

  // 5. Modal de Novedades (Videos & Tips)
  const videoModal = document.getElementById('videoModal');
  const btnCloseModal = document.getElementById('btnCloseModal');
  const videoModalBackdrop = document.getElementById('videoModalBackdrop');
  const modalVideoPoster = document.getElementById('modalVideoPoster');
  const modalVideoCategory = document.getElementById('modalVideoCategory');
  const modalVideoDuration = document.getElementById('modalVideoDuration');
  const modalVideoTitle = document.getElementById('modalVideoTitle');
  const modalVideoDesc = document.getElementById('modalVideoDesc');
  const modalTipsList = document.getElementById('modalTipsList');
  const playerPlayBtn = document.getElementById('playerPlayBtn');
  const timelineProgress = document.getElementById('timelineProgress');
  const totalTimeEl = document.getElementById('totalTime');
  const currentTimeEl = document.getElementById('currentTime');

  let isPlaying = false;
  let playbackTimer = null;
  let currentProgressPercent = 30;

  function openVideoModal(card) {
    if (!videoModal || !card) return;

    const title = card.getAttribute('data-title') || '';
    const tag = card.getAttribute('data-tag') || '';
    const duration = card.getAttribute('data-duration') || '2:30 min';
    const desc = card.getAttribute('data-desc') || '';
    const tipsRaw = card.getAttribute('data-tips') || '';
    const imgEl = card.querySelector('.video-thumb');
    const imgSrc = imgEl ? imgEl.src : '';

    if (modalVideoTitle) modalVideoTitle.textContent = title;
    if (modalVideoCategory) modalVideoCategory.textContent = tag;
    if (modalVideoDuration) modalVideoDuration.textContent = duration;
    if (totalTimeEl) totalTimeEl.textContent = duration.replace(' min', '');
    if (modalVideoDesc) modalVideoDesc.textContent = desc;
    if (modalVideoPoster) modalVideoPoster.src = imgSrc;

    // Renderizar lista de tips
    if (modalTipsList) {
      modalTipsList.innerHTML = '';
      if (tipsRaw) {
        const tips = tipsRaw.split('|');
        tips.forEach(tip => {
          const li = document.createElement('li');
          li.textContent = tip;
          modalTipsList.appendChild(li);
        });
      }
    }

    // Resetear reproductor simulado
    isPlaying = true;
    currentProgressPercent = 20;
    updatePlayBtnState();
    startProgressSimulation();

    // Mostrar modal
    videoModal.removeAttribute('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeVideoModal() {
    if (!videoModal) return;
    videoModal.setAttribute('hidden', '');
    document.body.style.overflow = '';
    stopProgressSimulation();
  }

  function updatePlayBtnState() {
    if (!playerPlayBtn) return;
    playerPlayBtn.innerHTML = isPlaying
      ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`
      : `<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
  }

  function startProgressSimulation() {
    stopProgressSimulation();
    playbackTimer = setInterval(() => {
      if (!isPlaying) return;
      currentProgressPercent += 0.8;
      if (currentProgressPercent >= 100) {
        currentProgressPercent = 0;
      }
      if (timelineProgress) {
        timelineProgress.style.width = `${currentProgressPercent}%`;
      }
      if (currentTimeEl) {
        const totalSeconds = 160;
        const currentSec = Math.floor((currentProgressPercent / 100) * totalSeconds);
        const mins = Math.floor(currentSec / 60);
        const secs = currentSec % 60;
        currentTimeEl.textContent = `${mins}:${secs < 10 ? '0' : ''}${secs}`;
      }
    }, 300);
  }

  function stopProgressSimulation() {
    if (playbackTimer) {
      clearInterval(playbackTimer);
      playbackTimer = null;
    }
  }

  if (playerPlayBtn) {
    playerPlayBtn.addEventListener('click', () => {
      isPlaying = !isPlaying;
      updatePlayBtnState();
    });
  }

  // Asignar eventos de apertura de modal a las tarjetas de video
  const videoCards = document.querySelectorAll('.video-card');
  videoCards.forEach(card => {
    const playTrigger = card.querySelector('.btn-play-trigger');
    const viewBtn = card.querySelector('.btn-view-video');

    if (playTrigger) {
      playTrigger.addEventListener('click', e => {
        e.stopPropagation();
        openVideoModal(card);
      });
    }

    if (viewBtn) {
      viewBtn.addEventListener('click', e => {
        e.stopPropagation();
        openVideoModal(card);
      });
    }

    card.addEventListener('click', () => {
      openVideoModal(card);
    });
  });

  if (btnCloseModal) btnCloseModal.addEventListener('click', closeVideoModal);
  if (videoModalBackdrop) videoModalBackdrop.addEventListener('click', closeVideoModal);

  // Cerrar con Escape cualquiera de los modales abiertos
  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (cartModal && !cartModal.hasAttribute('hidden')) {
        closeCartModal();
      }
      if (productModal && !productModal.hasAttribute('hidden')) {
        closeProductModal();
      }
      if (videoModal && !videoModal.hasAttribute('hidden')) {
        closeVideoModal();
      }
    }
  });

  // Cerrar modal de video al hacer clic en el enlace interno de recomendados
  const btnModalCta = document.getElementById('btnModalCta');
  if (btnModalCta) {
    btnModalCta.addEventListener('click', () => {
      closeVideoModal();
    });
  }

  // 7. Navegación Flotante Elegante, ScrollSpy y Volver Arriba
  const floatingNav = document.getElementById('floatingNav');
  const floatingMenuToggle = document.getElementById('floatingMenuToggle');
  const floatingDrawer = document.getElementById('floatingDrawer');
  const btnBackToTop = document.getElementById('btnBackToTop');

  const sectionMenuToggle = document.getElementById('sectionMenuToggle');
  const sectionLinks = document.getElementById('sectionLinks');

  function setupMobileMenu(toggle, menu) {
    function setOpen(open) {
      toggle.classList.toggle('is-open', open);
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'false';
      setOpen(open);
      if (open) menu.querySelector('a').focus();
    });
    menu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setOpen(false));
    });
    toggle.closest('header').addEventListener('keydown', event => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        toggle.focus();
      }
    });

    return () => setOpen(false);
  }

  const closeFloatingMenu = setupMobileMenu(floatingMenuToggle, floatingDrawer);
  const closeSectionMenu = setupMobileMenu(sectionMenuToggle, sectionLinks);
  window.matchMedia('(max-width: 1024px)').addEventListener('change', () => {
    closeFloatingMenu();
    closeSectionMenu();
  });

  // ScrollSpy: Detección elegante de sección activa
  const trackedSections = [
    { id: 'hero', element: document.getElementById('hero') },
    { id: 'productos', element: document.getElementById('productos') },
    { id: 'catalogos', element: document.getElementById('catalogos') },
    { id: 'novedades', element: document.getElementById('novedades') },
    { id: 'contacto', element: document.getElementById('contacto') }
  ].filter(item => item.element !== null);

  const navigationLinks = document.querySelectorAll('.section-links a, .floating-link, .drawer-link');

  function updateActiveNav(activeId) {
    navigationLinks.forEach(link => {
      const isActive = link.hash === `#${activeId}`;
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  updateActiveNav('hero');

  // Control suave al hacer scroll
  let isTicking = false;
  window.addEventListener('scroll', () => {
    if (!isTicking) {
      window.requestAnimationFrame(() => {
        const scrollY = window.scrollY || window.pageYOffset;

        // Mostrar / ocultar barra flotante
        if (floatingNav) {
          if (scrollY > 140) {
            floatingNav.classList.add('is-visible');
            closeSectionMenu();
          } else {
            floatingNav.classList.remove('is-visible');
            closeFloatingMenu();
          }
        }

        // Mostrar / ocultar botón "Volver arriba"
        if (btnBackToTop) {
          if (scrollY > 380) {
            btnBackToTop.classList.add('is-visible');
          } else {
            btnBackToTop.classList.remove('is-visible');
          }
        }

        // Detectar sección visible para ScrollSpy
        const scrollPosition = scrollY + 160;
        let currentSectionId = '';
        for (let i = trackedSections.length - 1; i >= 0; i--) {
          const item = trackedSections[i];
          if (item.element.offsetTop <= scrollPosition) {
            currentSectionId = item.id;
            break;
          }
        }
        if (currentSectionId) {
          updateActiveNav(currentSectionId);
        }

        isTicking = false;
      });
      isTicking = true;
    }
  }, { passive: true });

  // Botón Volver arriba con transición suave
  if (btnBackToTop) {
    btnBackToTop.addEventListener('click', () => {
      window.scrollTo({
        top: 0,
        behavior: 'smooth'
      });
    });
  }

  // 8. Transiciones de Entrada Relajantes (Scroll Reveal)
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealElements = document.querySelectorAll(
    '.section-header, .novedades-intro, .trending-carousel, .catalogo-card, .video-card, .channel-item, .contact-info, .relax-zen-divider'
  );

  if (!isReducedMotion && 'IntersectionObserver' in window) {
    document.body.classList.add('js-animate');

    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      });
    }, {
      root: null,
      threshold: 0.1,
      rootMargin: '0px 0px -30px 0px'
    });

    revealElements.forEach((el, index) => {
      el.classList.add('reveal-on-scroll');
      if (el.classList.contains('product-card') || el.classList.contains('catalogo-card') || el.classList.contains('video-card')) {
        el.style.transitionDelay = `${(index % 4) * 0.08}s`;
      }
      revealObserver.observe(el);
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initApp);
} else {
  initApp();
}
