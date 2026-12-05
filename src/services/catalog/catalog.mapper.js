/**
 * Adaptador (Anti-Corruption Layer) para transformar los DTOs del ERP Dubu
 * en entidades consistentes del dominio visual de Majokacin.
 */

const FALLBACK_PRODUCT_IMAGE = '/src/image/logo-majokacin-cabecera.png';

function collapseSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

export function formatCurrency(amount, currencySymbol = 'S/') {
  const numeric = Number(amount);
  const safeAmount = Number.isFinite(numeric) ? numeric : 0;
  return `${currencySymbol} ${safeAmount.toFixed(2)}`;
}

function slugifyCategory(value) {
  return collapseSpaces(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'general';
}

function formatHumanLabel(value) {
  const clean = collapseSpaces(value);
  if (!clean) return 'General';
  return clean
    .toLowerCase()
    .replace(/\b\w/g, char => char.toUpperCase());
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
    mainDescription.length > 115
      ? `${mainDescription.slice(0, 112).trimEnd()}…`
      : mainDescription;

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

  return {
    sm,
    md,
    lg,
    srcSet,
    width,
    height,
    gallery: [lg]
  };
}

/**
 * Normaliza la estructura de precios.
 * Preparado para soportar los 3 precios planeados por negocio; actualmente expone `precioUnitario` tal cual.
 */
function normalizePricing(dto) {
  const rawUnit = Number(dto?.precioUnitario);
  const unitPrice = Number.isFinite(rawUnit) ? rawUnit : 0;
  const currency = collapseSpaces(dto?.moneda || 'PEN').toUpperCase();
  const currencySymbol = currency === 'PEN' ? 'S/' : currency;

  const priceTier2 = dto?.precioDos != null && Number.isFinite(Number(dto.precioDos))
    ? Number(dto.precioDos)
    : null;
  const priceTier3 = dto?.precioTres != null && Number.isFinite(Number(dto.precioTres))
    ? Number(dto.precioTres)
    : null;

  return {
    unitPrice,
    priceTier2,
    priceTier3,
    activePrice: unitPrice,
    currency,
    currencySymbol,
    formattedActivePrice: formatCurrency(unitPrice, currencySymbol)
  };
}

export function mapProductDtoToDomain(dto, index = 0) {
  const id = collapseSpaces(dto?.id) || collapseSpaces(dto?.codigo) || `mjk-prod-${index}`;
  const sku = collapseSpaces(dto?.codigo);
  const name = collapseSpaces(dto?.nombre) || 'Producto Majokacin';
  const brand = collapseSpaces(dto?.marca) || 'Majokacin';
  const rawCategory = collapseSpaces(dto?.categoria) || 'GENERAL';
  const categorySlug = slugifyCategory(rawCategory);
  const categoryLabel = formatHumanLabel(rawCategory);
  const unit = collapseSpaces(dto?.unidad) || 'UND';

  const pricing = normalizePricing(dto);
  const parsedDesc = parseProductDescription(dto?.descripcion);
  const images = normalizeImages(dto);

  return Object.freeze({
    id,
    sku,
    name,
    brand,
    unit,
    rawCategory,
    categorySlug,
    categoryLabel,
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
