/**
 * Controlador ligero del Pie de Página global.
 * Mantiene sincronizada la versión de la app desde site.config.js.
 */

import { SITE_CONFIG } from '../../config/site.config.js';

export function initSiteFooter() {
  const versionEl = document.getElementById('footerAppVersion');
  if (versionEl) {
    versionEl.textContent = `Versión ${SITE_CONFIG.version}`;
  }
}
