/**
 * Controlador de carrusel horizontal en una sola fila con CSS Scroll Snap,
 * flechas de navegación accesibles, preservación de foco y anuncio ARIA.
 */

export class TrendingCarousel {
  constructor({ rootEl, trackEl, prevBtn, nextBtn, statusEl } = {}) {
    this.rootEl = rootEl;
    this.trackEl = trackEl;
    this.prevBtn = prevBtn;
    this.nextBtn = nextBtn;
    this.statusEl = statusEl;

    this.pendingTargetLeft = null;
    this.lastSettledIndex = -1;
    this.scrollSettleTimer = null;
    this.resizeObserver = null;
    this.reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');

    this.handlePrevClick = () => this.scrollByCard(-1);
    this.handleNextClick = () => this.scrollByCard(1);
    this.handleScrollEnd = () => this.onScrollSettled({ announce: true });
    this.handleDebouncedScroll = () => {
      if (this.scrollSettleTimer) clearTimeout(this.scrollSettleTimer);
      this.scrollSettleTimer = setTimeout(() => {
        this.onScrollSettled({ announce: true });
      }, 140);
    };

    this.bindEvents();
  }

  bindEvents() {
    if (!this.trackEl) return;

    if (this.prevBtn) {
      this.prevBtn.addEventListener('click', this.handlePrevClick);
    }
    if (this.nextBtn) {
      this.nextBtn.addEventListener('click', this.handleNextClick);
    }

    if ('onscrollend' in window) {
      this.trackEl.addEventListener('scrollend', this.handleScrollEnd, { passive: true });
    } else {
      this.trackEl.addEventListener('scroll', this.handleDebouncedScroll, { passive: true });
    }

    if ('ResizeObserver' in window) {
      this.resizeObserver = new ResizeObserver(() => {
        this.syncControls({ announce: false });
      });
      this.resizeObserver.observe(this.trackEl);
    } else {
      window.addEventListener('resize', () => this.syncControls({ announce: false }), { passive: true });
    }

    this.syncControls({ announce: false });
  }

  getVisibleCards() {
    if (!this.trackEl) return [];
    return Array.from(this.trackEl.querySelectorAll('.product-card:not(.hidden)'));
  }

  getStepWidth() {
    const cards = this.getVisibleCards();
    if (cards.length === 0) {
      return this.trackEl ? this.trackEl.clientWidth * 0.8 : 220;
    }

    if (cards.length >= 2) {
      const firstRect = cards[0].getBoundingClientRect();
      const secondRect = cards[1].getBoundingClientRect();
      const delta = secondRect.left - firstRect.left;
      if (delta > 0) return delta;
    }

    const styles = window.getComputedStyle(this.trackEl);
    const gap = parseFloat(styles.columnGap || styles.gap || '14') || 14;
    return cards[0].getBoundingClientRect().width + gap;
  }

  scrollByCard(direction) {
    if (!this.trackEl) return;

    const maxScrollLeft = Math.max(0, this.trackEl.scrollWidth - this.trackEl.clientWidth);
    if (maxScrollLeft <= 1) return;

    const step = this.getStepWidth();
    const baseLeft = this.pendingTargetLeft !== null ? this.pendingTargetLeft : this.trackEl.scrollLeft;
    const rawTarget = baseLeft + direction * step;
    const clampedTarget = Math.max(0, Math.min(maxScrollLeft, Math.round(rawTarget)));

    this.pendingTargetLeft = clampedTarget;

    this.trackEl.scrollTo({
      left: clampedTarget,
      behavior: this.reducedMotionQuery.matches ? 'auto' : 'smooth'
    });

    if (this.reducedMotionQuery.matches) {
      this.onScrollSettled({ announce: true });
    }
  }

  getNearestCardIndex() {
    const cards = this.getVisibleCards();
    if (cards.length === 0 || !this.trackEl) return -1;

    const trackRect = this.trackEl.getBoundingClientRect();
    let bestIndex = 0;
    let bestDist = Infinity;

    cards.forEach((card, idx) => {
      const dist = Math.abs(card.getBoundingClientRect().left - trackRect.left);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = idx;
      }
    });

    return bestIndex;
  }

  onScrollSettled({ announce = false } = {}) {
    this.pendingTargetLeft = null;
    this.syncControls({ announce });
  }

  syncControls({ announce = false } = {}) {
    if (!this.trackEl) return;

    const { scrollLeft, clientWidth, scrollWidth } = this.trackEl;
    const maxScroll = Math.max(0, scrollWidth - clientWidth);
    const canPrev = scrollLeft > 2;
    const canNext = maxScroll - scrollLeft > 2;
    const hasOverflow = maxScroll > 2;

    if (this.rootEl) {
      this.rootEl.classList.toggle('has-overflow', hasOverflow);
    }

    // Preservar foco accesible si el botón activo llega al extremo y se deshabilita
    const activeEl = document.activeElement;
    if (activeEl === this.prevBtn && !canPrev && canNext && this.nextBtn) {
      this.nextBtn.focus();
    } else if (activeEl === this.nextBtn && !canNext && canPrev && this.prevBtn) {
      this.prevBtn.focus();
    }

    if (this.prevBtn) {
      this.prevBtn.disabled = !canPrev;
    }
    if (this.nextBtn) {
      this.nextBtn.disabled = !canNext;
    }

    const cards = this.getVisibleCards();
    const nearestIdx = this.getNearestCardIndex();

    if (announce && this.statusEl && cards.length > 0 && nearestIdx >= 0 && nearestIdx !== this.lastSettledIndex) {
      this.lastSettledIndex = nearestIdx;
      const cardName = cards[nearestIdx].querySelector('.product-name')?.textContent || '';
      this.statusEl.textContent = `Producto ${nearestIdx + 1} de ${cards.length}${cardName ? `: ${cardName}` : ''}`;
    } else if (!announce && nearestIdx >= 0) {
      this.lastSettledIndex = nearestIdx;
    }
  }

  refresh({ resetScroll = false } = {}) {
    if (!this.trackEl) return;
    this.pendingTargetLeft = null;
    if (resetScroll) {
      this.trackEl.scrollTo({ left: 0, behavior: 'auto' });
      this.lastSettledIndex = 0;
    }
    requestAnimationFrame(() => {
      this.syncControls({ announce: false });
    });
  }
}
