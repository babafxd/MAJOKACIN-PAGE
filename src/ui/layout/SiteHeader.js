/**
 * Controlador independiente de Cabecera, Navegación Flotante, Menú Móvil,
 * ScrollSpy (en portada) y Botón Volver Arriba.
 */

export function initSiteHeader({ mode = 'inner', scrollSpySectionIds = [] } = {}) {
  const isHome = mode === 'hero';
  const floatingNav = document.getElementById('floatingNav');
  const floatingMenuToggle = document.getElementById('floatingMenuToggle');
  const floatingDrawer = document.getElementById('floatingDrawer');
  const btnBackToTop = document.getElementById('btnBackToTop');

  const sectionMenuToggle = document.getElementById('sectionMenuToggle');
  const sectionLinks = document.getElementById('sectionLinks');

  // Ajustar enlaces contextuales: en portada usan #hash directo para scroll suave; en subpáginas /#hash
  document.querySelectorAll('[data-nav-target]').forEach(link => {
    const target = link.getAttribute('data-nav-target');
    if (!target) return;
    if (isHome) {
      link.setAttribute('href', `#${target}`);
    } else {
      link.setAttribute('href', target === 'hero' ? '/' : `/#${target}`);
    }
  });

  function setupMobileMenu(toggle, menu) {
    if (!toggle || !menu) return () => {};
    function setOpen(open) {
      toggle.classList.toggle('is-open', open);
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
    }

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') === 'false';
      setOpen(open);
      if (open) {
        const firstLink = menu.querySelector('a');
        if (firstLink) firstLink.focus();
      }
    });

    menu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setOpen(false));
    });

    const parentHeader = toggle.closest('header');
    if (parentHeader) {
      parentHeader.addEventListener('keydown', event => {
        if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
          setOpen(false);
          toggle.focus();
        }
      });
    }

    return () => setOpen(false);
  }

  const closeFloatingMenu = setupMobileMenu(floatingMenuToggle, floatingDrawer);
  const closeSectionMenu = setupMobileMenu(sectionMenuToggle, sectionLinks);

  window.matchMedia('(max-width: 1024px)').addEventListener('change', () => {
    closeFloatingMenu();
    closeSectionMenu();
  });

  const navigationLinks = document.querySelectorAll('.section-links a, .floating-link, .drawer-link');
  const trackedSections = scrollSpySectionIds
    .map(id => ({ id, element: document.getElementById(id) }))
    .filter(item => item.element !== null);

  function updateActiveNav(activeId) {
    navigationLinks.forEach(link => {
      const target = link.getAttribute('data-nav-target');
      const isActive = Boolean(activeId && target === activeId);
      link.classList.toggle('active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  if (isHome) {
    updateActiveNav('hero');
  } else {
    updateActiveNav('productos');
  }

  let isTicking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (isTicking) return;
      window.requestAnimationFrame(() => {
        const scrollY = window.scrollY || window.pageYOffset;

        if (floatingNav) {
          if (scrollY > 140) {
            floatingNav.classList.add('is-visible');
            closeSectionMenu();
          } else {
            floatingNav.classList.remove('is-visible');
            closeFloatingMenu();
          }
        }

        if (btnBackToTop) {
          btnBackToTop.classList.toggle('is-visible', scrollY > 380);
        }

        if (isHome && trackedSections.length > 0) {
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
        }

        isTicking = false;
      });
      isTicking = true;
    },
    { passive: true }
  );

  if (btnBackToTop) {
    btnBackToTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }
}
