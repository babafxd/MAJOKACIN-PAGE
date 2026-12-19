/**
 * Orquestador de la sección "Productos en Tendencia":
 * - Consume siempre los 6 primeros productos de Majokacin desde el servicio de catálogo
 * - Gestiona estados de carga (skeletons), vacío y error con reintento
 * - Conecta píldoras de categorías, carrusel con flechas, enlaces SEO a PDP y bolsa de compras
 */

import { fetchTrendingProducts } from '../../services/catalog/catalog.service.js';
import { catalogStore } from '../../state/catalogStore.js';
import { createProductCardElement } from '../components/ProductCard.js';
import { TrendingCarousel } from '../components/TrendingCarousel.js';
import { createFeedbackBanner, renderTrendingSkeletons } from '../components/TrendingStateViews.js';

export function initTrendingProductsSection({ onAddToCart } = {}) {
  const carouselRoot = document.getElementById('trendingCarousel');
  const trackEl = document.getElementById('productsTrack');
  const prevBtn = document.getElementById('trendingPrevBtn');
  const nextBtn = document.getElementById('trendingNextBtn');
  const statusEl = document.getElementById('trendingCarouselStatus');
  const feedbackEl = document.getElementById('trendingFeedback');
  const filterButtons = Array.from(document.querySelectorAll('.category-filters .filter-pill'));

  if (!carouselRoot || !trackEl) return;

  let activeFilter = 'all';
  let isLoading = false;

  const carousel = new TrendingCarousel({
    rootEl: carouselRoot,
    trackEl,
    prevBtn,
    nextBtn,
    statusEl
  });

  function clearFeedback() {
    if (!feedbackEl) return;
    feedbackEl.innerHTML = '';
    feedbackEl.setAttribute('hidden', '');
  }

  function showFeedback(bannerNode) {
    if (!feedbackEl) return;
    feedbackEl.innerHTML = '';
    feedbackEl.appendChild(bannerNode);
    feedbackEl.removeAttribute('hidden');
  }

  function setFilterPillVisualState(targetFilter) {
    filterButtons.forEach(btn => {
      const isMatch = (btn.getAttribute('data-filter') || 'all') === targetFilter;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
  }

  function applyCategoryFilter(filterKey, { resetScroll = true } = {}) {
    activeFilter = filterKey || 'all';
    setFilterPillVisualState(activeFilter);

    const cards = Array.from(trackEl.querySelectorAll('.product-card[data-product-id]'));
    if (cards.length === 0) return;

    let visibleCount = 0;
    cards.forEach(card => {
      const cardCat = card.dataset.category || 'general';
      const shouldShow = activeFilter === 'all' || cardCat === activeFilter;
      card.classList.toggle('hidden', !shouldShow);
      if (shouldShow) visibleCount++;
    });

    if (visibleCount === 0 && activeFilter !== 'all') {
      trackEl.setAttribute('hidden', '');
      showFeedback(
        createFeedbackBanner({
          title: 'Sin productos en esta categoría por ahora',
          message: 'Actualmente nuestros productos en tendencia se encuentran agrupados en la vista general.',
          actionLabel: 'Ver todos los productos',
          onAction: () => applyCategoryFilter('all', { resetScroll: true })
        })
      );
    } else {
      trackEl.removeAttribute('hidden');
      clearFeedback();
    }

    carousel.refresh({ resetScroll });
  }

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      if (isLoading) return;
      const selectedFilter = btn.getAttribute('data-filter') || 'all';
      applyCategoryFilter(selectedFilter, { resetScroll: true });
    });
  });

  // Delegación para botón añadir a bolsa (el clic en imagen/título/ver detalles navega vía <a href>)
  trackEl.addEventListener('click', event => {
    const addCartTrigger = event.target.closest('[data-action="add-cart"]');
    if (!addCartTrigger) return;

    const card = addCartTrigger.closest('.product-card[data-product-id]');
    if (!card) return;

    const product = catalogStore.getProductById(card.dataset.productId);
    if (!product) return;

    event.preventDefault();
    event.stopPropagation();
    if (typeof onAddToCart === 'function') {
      onAddToCart(
        {
          id: product.id,
          sku: product.sku,
          name: product.name,
          url: product.url,
          price: product.price,
          originalPrice: product.pricing?.showStrikethrough ? product.pricing.unitPrice : null,
          hasOffer: Boolean(product.pricing?.hasOffer),
          currencySymbol: product.pricing?.activeCurrencySymbol || 'S/',
          image: product.images.sm || product.images.md,
          category: product.brand || product.categoryLabel
        },
        1
      );
    }
  });

  async function loadTrendingProducts({ showSkeletons = false } = {}) {
    if (isLoading) return;
    isLoading = true;
    carouselRoot.classList.add('is-loading');

    clearFeedback();
    trackEl.removeAttribute('hidden');
    trackEl.setAttribute('aria-busy', 'true');

    if (showSkeletons) {
      renderTrendingSkeletons(trackEl, 6);
      carousel.refresh({ resetScroll: true });
    }

    try {
      const result = await fetchTrendingProducts();
      catalogStore.setTrendingData(result);

      trackEl.innerHTML = '';
      trackEl.setAttribute('aria-busy', 'false');

      if (!result.items || result.items.length === 0) {
        trackEl.setAttribute('hidden', '');
        showFeedback(
          createFeedbackBanner({
            title: 'Catálogo en actualización',
            message: 'En este momento estamos renovando nuestra selección de productos en tendencia.',
            actionLabel: 'Actualizar',
            onAction: () => loadTrendingProducts({ showSkeletons: true })
          })
        );
        carousel.refresh({ resetScroll: true });
        return;
      }

      const fragment = document.createDocumentFragment();
      const total = result.items.length;

      result.items.forEach((product, idx) => {
        const cardEl = createProductCardElement(product, { index: idx, total, variant: 'trending' });
        fragment.appendChild(cardEl);
      });

      trackEl.appendChild(fragment);
      applyCategoryFilter(activeFilter, { resetScroll: true });
    } catch (error) {
      console.error('[Majokacin Catalog]', error);
      trackEl.innerHTML = '';
      trackEl.setAttribute('aria-busy', 'false');
      trackEl.setAttribute('hidden', '');

      showFeedback(
        createFeedbackBanner({
          title: 'No pudimos cargar los productos en tendencia',
          message: error?.message || 'Ocurrió un inconveniente temporal al consultar el catálogo.',
          actionLabel: 'Reintentar carga',
          onAction: () => loadTrendingProducts({ showSkeletons: true })
        })
      );
      carousel.refresh({ resetScroll: true });
    } finally {
      isLoading = false;
      carouselRoot.classList.remove('is-loading');
    }
  }

  loadTrendingProducts({ showSkeletons: false });
}
