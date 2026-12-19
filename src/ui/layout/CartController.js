/**
 * Controlador global de la Bolsa de Compras (modal, badges, WhatsApp y eventos).
 * Reutilizable en Portada, Página de Detalle y futuras vistas de tienda.
 */

import { SITE_CONFIG } from '../../config/site.config.js';
import { cartStore } from '../../state/cartStore.js';
import { showToast } from './Toast.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function initCartController({ onContinueShopping } = {}) {
  const cartBadge = document.getElementById('cartBadge');
  const floatingCartBadge = document.getElementById('floatingCartBadge');
  const headerCartBtn = document.getElementById('headerCartBtn');
  const floatingCartBtn = document.getElementById('floatingCartBtn');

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

  function updateCartBadges() {
    const count = cartStore.getTotalCount();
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

  function renderCartModal() {
    const cart = cartStore.getItems();
    const totalCount = cartStore.getTotalCount();
    const totalPrice = cartStore.getTotalPrice();

    if (cartModalTitle) {
      const label = totalCount === 1 ? '1 artículo' : `${totalCount} artículos`;
      cartModalTitle.textContent = `BOLSA DE COMPRAS (${label})`;
    }

    if (cartTotalAmount) {
      cartTotalAmount.textContent = `${totalPrice.toFixed(2)} S/.`;
    }

    if (cart.length === 0) {
      if (cartEmptyState) cartEmptyState.style.display = 'flex';
      if (cartItemsList) cartItemsList.style.display = 'none';
      if (btnCartWhatsApp) btnCartWhatsApp.disabled = true;
      return;
    }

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
        const rawImg =
          !item.image || item.image === '/src/image/logo-majokacin-cabecera.png'
            ? '/logo-majokacin-cabecera.png'
            : item.image;
        const safeImg = escapeHtml(rawImg);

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

      cartItemsList.querySelectorAll('.btn-cart-minus').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-index'), 10);
          cartStore.updateQuantity(idx, -1);
        });
      });

      cartItemsList.querySelectorAll('.btn-cart-plus').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-index'), 10);
          cartStore.updateQuantity(idx, 1);
        });
      });

      cartItemsList.querySelectorAll('.btn-remove-item').forEach(btn => {
        btn.addEventListener('click', () => {
          const idx = parseInt(btn.getAttribute('data-index'), 10);
          const removed = cartStore.removeItem(idx);
          if (removed) {
            showToast(`🗑️ «${removed.name}» eliminado de tu bolsa.`);
          }
        });
      });
    }

    if (btnCartWhatsApp) btnCartWhatsApp.disabled = false;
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

  function handleContinueShopping() {
    closeCartModal();
    if (typeof onContinueShopping === 'function') {
      onContinueShopping();
      return;
    }
    const productsSection = document.getElementById('productos');
    if (productsSection) {
      productsSection.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.location.href = '/#productos';
    }
  }

  function buildWhatsAppMessage() {
    const cart = cartStore.getItems();
    if (cart.length === 0) return '';

    const lines = cart.map(item => {
      const unitLabel = item.qty === 1 ? '1 unidad' : `${item.qty} unidades`;
      const symbol = item.currencySymbol || 'S/';
      const subtotalFormatted = ((Number(item.price) || 0) * item.qty).toFixed(2);
      const offerTag = item.hasOffer ? ' (Oferta)' : '';
      return `${unitLabel} x ${item.name}${offerTag} - ${symbol} ${subtotalFormatted}`;
    });

    const totalSymbol = cart[0]?.currencySymbol || 'S/';
    const total = cartStore.getTotalPrice().toFixed(2);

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
    if (cartStore.getItems().length === 0) {
      showToast('🌸 Tu bolsa está vacía. Selecciona un producto para consultar.');
      return;
    }
    const message = buildWhatsAppMessage();
    const phone = SITE_CONFIG.whatsapp.advisorPhone;
    const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
  }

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
  if (btnCartContinue) btnCartContinue.addEventListener('click', handleContinueShopping);
  if (btnEmptyShop) btnEmptyShop.addEventListener('click', handleContinueShopping);
  if (btnCartWhatsApp) btnCartWhatsApp.addEventListener('click', sendCartToWhatsApp);

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && cartModal && !cartModal.hasAttribute('hidden')) {
      closeCartModal();
    }
  });

  cartStore.subscribe(() => {
    updateCartBadges();
    if (cartModal && !cartModal.hasAttribute('hidden')) {
      renderCartModal();
    }
  });

  updateCartBadges();

  return {
    addItem(itemData, qty = 1) {
      cartStore.addItem(itemData, qty);
      showToast(`✨ ${qty > 1 ? `${qty}x ` : ''}«${itemData.name}» añadido a tu bolsa.`);
    },
    openCartModal,
    closeCartModal
  };
}
