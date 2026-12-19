/**
 * Vistas auxiliares de estado para Productos en Tendencia:
 * - Skeletons en una sola fila durante la carga inicial
 * - Mensaje vacío (sin productos o filtro de categoría sin coincidencias aún)
 * - Mensaje de error con botón de reintento
 */

export function renderTrendingSkeletons(trackEl, count = 6) {
  if (!trackEl) return;
  trackEl.innerHTML = '';

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const card = document.createElement('div');
    card.className = 'product-card product-card--trending product-card--skeleton';
    card.setAttribute('aria-hidden', 'true');

    const visual = document.createElement('div');
    visual.className = 'product-visual skeleton-shimmer';

    const content = document.createElement('div');
    content.className = 'product-content';

    const metaRow = document.createElement('div');
    metaRow.className = 'skeleton-meta-row';

    const lineSm = document.createElement('span');
    lineSm.className = 'skeleton-line skeleton-line--sm skeleton-shimmer';

    const lineChip = document.createElement('span');
    lineChip.className = 'skeleton-line skeleton-line--chip skeleton-shimmer';

    metaRow.append(lineSm, lineChip);

    const lineTitle = document.createElement('span');
    lineTitle.className = 'skeleton-line skeleton-line--title skeleton-shimmer';

    const lineTitleShort = document.createElement('span');
    lineTitleShort.className = 'skeleton-line skeleton-line--title-short skeleton-shimmer';

    const footer = document.createElement('div');
    footer.className = 'product-footer';

    const linePrice = document.createElement('span');
    linePrice.className = 'skeleton-line skeleton-line--price skeleton-shimmer';

    const btn = document.createElement('span');
    btn.className = 'skeleton-btn skeleton-shimmer';

    footer.append(linePrice, btn);
    content.append(metaRow, lineTitle, lineTitleShort, footer);
    card.append(visual, content);
    fragment.appendChild(card);
  }

  trackEl.appendChild(fragment);
}

export function createFeedbackBanner({ title, message, actionLabel, onAction }) {
  const wrapper = document.createElement('div');
  wrapper.className = 'trending-feedback-box';

  const titleEl = document.createElement('h3');
  titleEl.className = 'trending-feedback-title';
  titleEl.textContent = title;
  wrapper.appendChild(titleEl);

  const msgEl = document.createElement('p');
  msgEl.className = 'trending-feedback-text';
  msgEl.textContent = message;
  wrapper.appendChild(msgEl);

  if (actionLabel && typeof onAction === 'function') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-trending-feedback';
    btn.textContent = actionLabel;
    btn.addEventListener('click', onAction);
    wrapper.appendChild(btn);
  }

  return wrapper;
}
