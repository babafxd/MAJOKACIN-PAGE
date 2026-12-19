import './style.css';
import { initCartController } from './src/ui/layout/CartController.js';
import { initSiteFooter } from './src/ui/layout/SiteFooter.js';
import { initSiteHeader } from './src/ui/layout/SiteHeader.js';
import { initTrendingProductsSection } from './src/ui/sections/trendingProducts.js';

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

  // 2. Componentes globales independientes (Cabecera, Pie de página y Bolsa de Compras)
  initSiteHeader({
    mode: 'hero',
    scrollSpySectionIds: ['hero', 'productos', 'catalogos', 'novedades', 'contacto']
  });
  initSiteFooter();
  const cartController = initCartController();

  // 3. Sección asíncrona "Productos en Tendencia" con enlaces SEO a página de detalle
  initTrendingProductsSection({
    onAddToCart: cartController.addItem
  });

  // 4. Modal de Novedades (Videos & Tips)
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

    isPlaying = true;
    currentProgressPercent = 20;
    updatePlayBtnState();
    startProgressSimulation();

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

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape' && videoModal && !videoModal.hasAttribute('hidden')) {
      closeVideoModal();
    }
  });

  const btnModalCta = document.getElementById('btnModalCta');
  if (btnModalCta) {
    btnModalCta.addEventListener('click', () => {
      closeVideoModal();
    });
  }

  // 5. Transiciones de Entrada Relajantes (Scroll Reveal)
  const isReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealElements = document.querySelectorAll(
    '.section-header, .novedades-intro, .trending-carousel, .catalogo-card, .video-card, .channel-item, .contact-info, .relax-zen-divider'
  );

  if (!isReducedMotion && 'IntersectionObserver' in window) {
    document.body.classList.add('js-animate');

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      {
        root: null,
        threshold: 0.08,
        rootMargin: '0px 0px -30px 0px'
      }
    );

    revealElements.forEach(el => {
      el.classList.add('reveal-on-scroll');
      revealObserver.observe(el);
    });
  } else {
    revealElements.forEach(el => el.classList.add('is-revealed'));
  }
}

initApp();
