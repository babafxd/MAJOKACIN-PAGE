/**
 * Adaptador (Anti-Corruption Layer) para transformar los DTOs del ERP Dubu
 * en entidades consistentes del dominio visual y SEO de Majokacin.
 */

import { buildProductPath, slugifyProductName } from '../../seo/slug.js';

const FALLBACK_PRODUCT_IMAGE = '/src/image/logo-majokacin-cabecera.png';

function collapseSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export function resolveCurrencySymbol(currencyCode = 'PEN') {
  const normalized = collapseSpaces(currencyCode || 'PEN').toUpperCase();
  if (normalized === 'PEN') return 'S/';
  if (normalized === 'USD') return '$';
  if (normalized === 'EUR') return '€';
  return normalized || 'S/';
}

export function formatCurrency(amount, currencySymbol = 'S/') {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  return `${currencySymbol} ${safeAmount.toFixed(2)}`;
}

export function splitPriceParts(amount) {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  const [integer, decimals] = safeAmount.toFixed(2).split('.');
  return Object.freeze({ integer, decimals });
}

function formatSavingsValue(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) return '0.00';
  return numeric.toFixed(2);
}

const GENDER_MAP = Object.freeze({
  HOMBRE: Object.freeze({ code: 'HOMBRE', slug: 'hombre', label: 'Hombre' }),
  MUJER: Object.freeze({ code: 'MUJER', slug: 'mujer', label: 'Mujer' }),
  UNISEX: Object.freeze({ code: 'UNISEX', slug: 'unisex', label: 'Unisex' })
});

function normalizeGender(rawGender) {
  const code = collapseSpaces(rawGender).toUpperCase();
  if (!code) return null;
  if (GENDER_MAP[code]) return GENDER_MAP[code];
  return Object.freeze({
    code,
    slug: slugifyCategory(code),
    label: formatHumanLabel(code)
  });
}

function slugifyCategory(value) {
  return (
    collapseSpaces(value)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'general'
  );
}

function formatHumanLabel(value) {
  const clean = collapseSpaces(value);
  if (!clean) return 'General';
  return clean.toLowerCase().replace(/\b\w/g, char => char.toUpperCase());
}

/**
 * Extrae el texto principal, las "Notas destacadas" y el bloque "Ideal para:"
 * cuando vienen estructurados dentro de `descripcion`.
 */
function parseProductDescription(rawDescription) {
  const raw = String(rawDescription || '').replace(/\r\n/g, '\n').trim();
  if (!raw) {
    return {
      mainDescription: '',
      shortSummary: '',
      notes: '',
      idealFor: ''
    };
  }

  let working = raw;
  let idealFor = '';
  let notes = '';

  const idealMatch = working.match(/(?:^|\n)\s*Ideal para:\s*([\s\S]*?)$/i);
  if (idealMatch) {
    idealFor = collapseSpaces(idealMatch[1]);
    working = working.slice(0, idealMatch.index).trim();
  }

  const notesMatch = working.match(/(?:^|\n)\s*Notas destacadas:\s*([\s\S]*?)$/i);
  if (notesMatch) {
    notes = notesMatch[1]
      .split('\n')
      .map(line => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean)
      .join(' · ');
    working = working.slice(0, notesMatch.index).trim();
  }

  const mainDescription = collapseSpaces(working) || collapseSpaces(raw);
  const shortSummary =
    mainDescription.length > 115 ? `${mainDescription.slice(0, 112).trimEnd()}…` : mainDescription;

  return {
    mainDescription,
    shortSummary,
    notes,
    idealFor
  };
}

function normalizeImages(dto) {
  const imgObj = dto?.imagenes || {};
  const primary = imgObj.md || dto?.imagenUrl || imgObj.sm || imgObj.lg || FALLBACK_PRODUCT_IMAGE;
  const sm = imgObj.sm || primary;
  const md = imgObj.md || primary;
  const lg = imgObj.lg || md;
  const srcSet = typeof imgObj.srcSet === 'string' ? imgObj.srcSet.trim() : '';
  const width = Number(imgObj.width) > 0 ? Number(imgObj.width) : 1080;
  const height = Number(imgObj.height) > 0 ? Number(imgObj.height) : 1080;

  const extraGallery = Array.isArray(imgObj.gallery) ? imgObj.gallery.filter(Boolean) : [];
  const gallery = extraGallery.length > 0 ? Array.from(new Set([lg, ...extraGallery])) : [lg];

  return {
    sm,
    md,
    lg,
    srcSet,
    width,
    height,
    gallery
  };
}

/**
 * Normaliza la estructura de precios incluyendo ofertas (`precioOferta`, `monedaOferta`).
 * Regla de negocio: cuando `precioOferta` es distinto de null y mayor a 0, pasa a ser el
 * precio activo; si además es menor que `precioUnitario`, habilita tachado y ahorro.
 */
function normalizePricing(dto) {
  const rawUnit = Number(dto?.precioUnitario);
  const unitPrice = Number.isFinite(rawUnit) && rawUnit >= 0 ? rawUnit : 0;
  const currency = collapseSpaces(dto?.moneda || 'PEN').toUpperCase();
  const currencySymbol = resolveCurrencySymbol(currency);

  const rawOffer = dto?.precioOferta;
  const parsedOffer =
    rawOffer !== null && rawOffer !== undefined && String(rawOffer).trim() !== '' ? Number(rawOffer) : NaN;
  const hasOffer = Number.isFinite(parsedOffer) && parsedOffer > 0;
  const offerPrice = hasOffer ? parsedOffer : null;

  const offerCurrency = collapseSpaces(dto?.monedaOferta || currency || 'PEN').toUpperCase();
  const offerCurrencySymbol = resolveCurrencySymbol(offerCurrency);

  const activePrice = hasOffer ? offerPrice : unitPrice;
  const activeCurrency = hasOffer ? offerCurrency : currency;
  const activeCurrencySymbol = hasOffer ? offerCurrencySymbol : currencySymbol;

  const hasDiscount = hasOffer && unitPrice > 0 && offerPrice < unitPrice;
  const showStrikethrough = hasDiscount;
  const discountPercent = hasDiscount ? Math.round(((unitPrice - offerPrice) / unitPrice) * 100) : 0;
  const savingsAmount = hasDiscount ? Number((unitPrice - offerPrice).toFixed(2)) : 0;
  const formattedSavings = hasDiscount ? `${activeCurrencySymbol} ${formatSavingsValue(savingsAmount)}` : '';

  const priceTier2 =
    dto?.precioDos != null && Number.isFinite(Number(dto.precioDos)) ? Number(dto.precioDos) : null;
  const priceTier3 =
    dto?.precioTres != null && Number.isFinite(Number(dto.precioTres)) ? Number(dto.precioTres) : null;

  return {
    unitPrice,
    unitCurrency: currency,
    unitCurrencySymbol: currencySymbol,
    formattedUnitPrice: formatCurrency(unitPrice, currencySymbol),
    offerPrice,
    offerCurrency,
    offerCurrencySymbol,
    formattedOfferPrice: hasOffer ? formatCurrency(offerPrice, offerCurrencySymbol) : '',
    hasOffer,
    hasDiscount,
    showStrikethrough,
    discountPercent,
    savingsAmount,
    formattedSavings,
    priceTier2,
    priceTier3,
    activePrice,
    activeCurrency,
    activeCurrencySymbol,
    activePriceParts: splitPriceParts(activePrice),
    currency: activeCurrency,
    currencySymbol: activeCurrencySymbol,
    formattedActivePrice: formatCurrency(activePrice, activeCurrencySymbol)
  };
}

export function mapProductDtoToDomain(dto, index = 0) {
  const id = collapseSpaces(dto?.id) || collapseSpaces(dto?.codigo) || `mjk-prod-${index}`;
  const sku = collapseSpaces(dto?.codigo);
  const lookupKey = sku || id;
  const name = collapseSpaces(dto?.nombre) || 'Producto Majokacin';
  const slug = slugifyProductName(name);
  const url = buildProductPath(slug);
  const brand = collapseSpaces(dto?.marca) || 'Majokacin';
  const gender = normalizeGender(dto?.genero);
  const rawCategory = collapseSpaces(dto?.categoria) || 'GENERAL';
  const categorySlug = slugifyCategory(rawCategory);
  const categoryLabel = formatHumanLabel(rawCategory);
  const rawSubcategory = collapseSpaces(dto?.subcategoria);
  const subcategorySlug = rawSubcategory ? slugifyCategory(rawSubcategory) : '';
  const subcategoryLabel = rawSubcategory ? formatHumanLabel(rawSubcategory) : '';
  const unit = collapseSpaces(dto?.unidad) || 'UND';

  const pricing = normalizePricing(dto);
  const parsedDesc = parseProductDescription(dto?.descripcion);
  const images = normalizeImages(dto);

  return Object.freeze({
    id,
    sku,
    lookupKey,
    name,
    slug,
    url,
    brand,
    gender,
    unit,
    rawCategory,
    categorySlug,
    categoryLabel,
    rawSubcategory,
    subcategorySlug,
    subcategoryLabel,
    price: pricing.activePrice,
    formattedPrice: pricing.formattedActivePrice,
    pricing: Object.freeze(pricing),
    description: parsedDesc.mainDescription,
    shortSummary: parsedDesc.shortSummary,
    notes: parsedDesc.notes,
    idealFor: parsedDesc.idealFor,
    images: Object.freeze(images)
  });
}

export function mapSingleProductResponse(payload) {
  const dto = payload?.data && !Array.isArray(payload.data) ? payload.data : payload;
  if (!dto || typeof dto !== 'object' || (!dto.id && !dto.codigo && !dto.nombre)) {
    return null;
  }
  return mapProductDtoToDomain(dto, 0);
}

export function mapCatalogResponse(payload) {
  const rawItems = Array.isArray(payload?.data) ? payload.data : [];
  const items = rawItems.map((dto, index) => mapProductDtoToDomain(dto, index));

  const company = payload?.company
    ? Object.freeze({
        code: collapseSpaces(payload.company.codigo),
        name: collapseSpaces(payload.company.nombre),
        ruc: collapseSpaces(payload.company.ruc),
        logoUrl: collapseSpaces(payload.company.logoUrl)
      })
    : null;

  return {
    company,
    items,
    total: Number(payload?.total) || items.length,
    limit: Number(payload?.limit) || items.length,
    offset: Number(payload?.offset) || 0
  };
}
