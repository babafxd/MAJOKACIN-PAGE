import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SITE_CONFIG } from '../src/config/site.config.js';
import { buildProductSeoData } from '../src/seo/productSeo.js';
import { mapCatalogResponse } from '../src/services/catalog/catalog.mapper.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const templatePath = path.join(distDir, 'producto', 'index.html');

function loadLocalEnvFile() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function safeJsonForScriptTag(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c').replace(/>/g, '\\u003e');
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function fetchAllCatalogProducts({ apiUrl, apiKey, origin }) {
  const allItems = [];
  let offset = 0;
  const limit = 100;
  let total = Infinity;

  while (offset < total) {
    const url = `${apiUrl.replace(/\/+$/, '')}/api/catalogo/productos?limit=${limit}&offset=${offset}`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${apiKey}`,
        Origin: origin
      }
    });

    if (response.status === 429) {
      await sleep(1500);
      continue;
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status} al consultar catálogo para SSG`);
    }

    const payload = await response.json();
    const mapped = mapCatalogResponse(payload);
    if (!mapped.items || mapped.items.length === 0) break;

    allItems.push(...mapped.items);
    total = Number(mapped.total) || allItems.length;
    offset += mapped.items.length;

    if (mapped.items.length < limit) break;
    await sleep(150);
  }

  return allItems;
}

function ensureUniqueSlugs(products) {
  const used = new Map();
  return products.map(product => {
    const baseSlug = product.slug || 'producto-majokacin';
    const count = used.get(baseSlug) || 0;
    used.set(baseSlug, count + 1);
    if (count === 0) return product;
    const uniqueSlug = `${baseSlug}-${count + 1}`;
    return Object.freeze({
      ...product,
      slug: uniqueSlug,
      url: `/producto/${uniqueSlug}`
    });
  });
}

function injectSeoIntoTemplate(templateHtml, product) {
  const seo = buildProductSeoData(product, { siteUrl: SITE_CONFIG.siteUrl });

  let html = templateHtml;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlText(seo.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`
  );
  html = html.replace(
    /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="robots" content="${escapeHtmlAttr(seo.robots)}" />`
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
    `<link rel="canonical" href="${escapeHtmlAttr(seo.canonical)}" />`
  );

  const ogReplacements = [
    ['og:type', seo.ogType],
    ['og:url', seo.canonical],
    ['og:title', seo.title],
    ['og:description', seo.description],
    ['og:image', seo.ogImage],
    ['og:image:alt', seo.ogImageAlt]
  ];

  ogReplacements.forEach(([prop, val]) => {
    const regex = new RegExp(`<meta\\s+property="${prop}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
    html = html.replace(regex, `<meta property="${prop}" content="${escapeHtmlAttr(val)}" />`);
  });

  const twitterReplacements = [
    ['twitter:title', seo.title],
    ['twitter:description', seo.description],
    ['twitter:image', seo.ogImage]
  ];

  twitterReplacements.forEach(([name, val]) => {
    const regex = new RegExp(`<meta\\s+name="${name}"\\s+content="[^"]*"\\s*\\/?>`, 'i');
    html = html.replace(regex, `<meta name="${name}" content="${escapeHtmlAttr(val)}" />`);
  });

  const extraHeadTags = [
    `<meta property="og:image:width" content="${escapeHtmlAttr(seo.ogImageWidth)}" />`,
    `<meta property="og:image:height" content="${escapeHtmlAttr(seo.ogImageHeight)}" />`,
    `<meta property="product:brand" content="${escapeHtmlAttr(seo.brand)}" />`,
    `<meta property="product:price:amount" content="${escapeHtmlAttr(seo.priceAmount)}" />`,
    `<meta property="product:price:currency" content="${escapeHtmlAttr(seo.priceCurrency)}" />`,
    `<meta property="product:availability" content="in stock" />`,
    ...seo.jsonLd.map(
      schema =>
        `<script type="application/ld+json" data-seo-jsonld="product">${safeJsonForScriptTag(schema)}</script>`
    ),
    `<script type="application/json" id="initial-product-data">${safeJsonForScriptTag(product)}</script>`
  ].join('\n    ');

  html = html.replace('</head>', `    ${extraHeadTags}\n  </head>`);
  return html;
}

function writeSitemap(products) {
  const today = new Date().toISOString().split('T')[0];
  const base = SITE_CONFIG.siteUrl.replace(/\/+$/, '');
  const urls = [
    `  <url>\n    <loc>${base}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>1.0</priority>\n  </url>`,
    ...products.map(
      p =>
        `  <url>\n    <loc>${escapeHtmlText(`${base}${p.url}`)}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    )
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), xml, 'utf8');
}

async function main() {
  loadLocalEnvFile();

  if (!fs.existsSync(templatePath)) {
    console.warn('[SSG] No se encontró dist/producto/index.html. Omitiendo pre-generación.');
    return;
  }

  const templateHtml = fs.readFileSync(templatePath, 'utf8');
  const apiUrl = (process.env.CATALOG_API_URL || 'https://erpdubu.tech').trim();
  const origin = (process.env.CATALOG_ORIGIN || SITE_CONFIG.siteUrl).trim();
  const apiKey = (process.env.CATALOG_API_KEY || '').trim();

  let products = [];

  if (!apiKey || apiKey === 'tu_api_key_erpdubu_aqui') {
    console.warn('[SSG] CATALOG_API_KEY no configurada. Se mantiene el fallback dinámico CSR.');
  } else {
    try {
      const rawProducts = await fetchAllCatalogProducts({ apiUrl, apiKey, origin });
      products = ensureUniqueSlugs(rawProducts);
      console.log(`[SSG] Productos obtenidos del ERP: ${products.length}`);
    } catch (err) {
      console.warn(`[SSG] No se pudieron obtener productos en build (${err.message}). Se mantiene fallback dinámico.`);
    }
  }

  const slugIndex = {};
  for (const product of products) {
    slugIndex[product.slug] = product.lookupKey;
    const productOutDir = path.join(distDir, 'producto', product.slug);
    fs.mkdirSync(productOutDir, { recursive: true });
    const pageHtml = injectSeoIntoTemplate(templateHtml, product);
    fs.writeFileSync(path.join(productOutDir, 'index.html'), pageHtml, 'utf8');
  }

  fs.writeFileSync(path.join(distDir, 'producto', 'slug-index.json'), JSON.stringify(slugIndex, null, 2), 'utf8');
  writeSitemap(products);
  console.log(`[SSG] Generados ${products.length} HTML estáticos, slug-index.json y sitemap.xml.`);
}

main();
