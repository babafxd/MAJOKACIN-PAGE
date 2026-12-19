/**
 * Configuración global del sitio Majokacin Multi Store.
 * Fuente única para cabecera, pie de página, metadatos SEO y canales de contacto.
 */

export const SITE_CONFIG = Object.freeze({
  brandName: 'Majokacin Multi Store',
  shortName: 'Majokacin',
  version: '1.0.3',
  siteUrl: 'https://majokacin.com',
  defaultLocale: 'es_PE',
  defaultImage: 'https://majokacin.com/majokacin-social.jpg',
  whatsapp: Object.freeze({
    advisorPhone: '51991943716',
    contactPhone: '51918346202'
  }),
  email: 'msaavedra.4595@gmail.com',
  social: Object.freeze({
    tiktok: 'https://www.tiktok.com/@majokacinmultistore?_r=1&_t=ZS-9BIf9GAZXoU'
  }),
  navItems: Object.freeze([
    { id: 'hero', label: 'Inicio', icon: 'icon-home', hash: '#hero' },
    { id: 'productos', label: 'Tendencias', icon: 'icon-tag', hash: '#productos' },
    { id: 'catalogos', label: 'Catálogos', icon: 'icon-layers', hash: '#catalogos' },
    { id: 'novedades', label: 'Novedades', icon: 'icon-sparkles', hash: '#novedades' },
    { id: 'contacto', label: 'Contacto', icon: 'icon-mail', hash: '#contacto' }
  ])
});
