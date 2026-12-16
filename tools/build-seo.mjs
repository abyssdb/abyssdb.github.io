#!/usr/bin/env node
/**
 * tools/build-seo.mjs
 * Generates static bilingual SEO-ready HTML entry pages (Spanish & English)
 * and a valid hreflang XML sitemap for GitHub Pages (https://abyssdb.github.io/),
 * using index.html as the single source template and public/data/* as data.
 *
 * Zero external dependencies (Node.js 18+ built-ins only).
 * Usage: node tools/build-seo.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE_ORIGIN = 'https://abyssdb.github.io';
const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/public/logo/favicon/android-chrome-512x512.png`;

/* ---------- Load Data Safely via VM ---------- */
function loadScriptWindow(relPath, initialWindow = {}) {
  const full = path.join(ROOT, relPath);
  const code = fs.readFileSync(full, 'utf8');
  const ctx = { window: initialWindow };
  vm.runInNewContext(code, ctx, { filename: relPath });
  return ctx.window;
}

const win = {};
loadScriptWindow('public/data/species.js', win);
loadScriptWindow('public/data/translations.js', win);
loadScriptWindow('public/data/timeline.js', win);
loadScriptWindow('public/data/archive.js', win);
loadScriptWindow('public/data/collection-descriptions.js', win);

const speciesList = (win.ABYSS_DATA && win.ABYSS_DATA.species) || [];
const translations = (win.TRANSLATIONS && win.TRANSLATIONS.languages) || { es: {}, en: {} };
const timeline = win.TIMELINE_DATA || { ui: {}, events: [] };
const archive = win.ARCHIVE_DATA || { tags: {}, entries: [] };
const collDescs = win.COLLECTION_DESCRIPTIONS || { ui: {}, collections: {} };

// Merge timeline UI into translations for pre-rendering
for (const lg of ['es', 'en']) {
  Object.assign(translations[lg], (timeline.ui && timeline.ui[lg]) || {});
  timeline.events.forEach((ev, i) => {
    const t = ev[lg] || ev.es;
    if (!t) return;
    translations[lg][`tl${i + 1}Title`] = t.title;
    translations[lg][`tl${i + 1}Text`] = t.text;
  });
}

/* ---------- Shared Helpers (mirroring js/core.js) ---------- */
function fold(str) {
  const s = String(str ?? '').trim().toLowerCase();
  return s.normalize ? s.normalize('NFD').replace(/[\u0300-\u036f]/g, '') : s;
}
function capitalize(str) {
  const s = String(str ?? '').trim();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}
function isBlankName(v) {
  const t = String(v ?? '').trim();
  return !t || /^[-\u2010-\u2015\u2212]+$/.test(t);
}
function slugify(str) {
  return fold(str).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}
function truncateDesc(str, max = 160) {
  const s = String(str ?? '').replace(/\s+/g, ' ').trim();
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[.,;:]+$/, '') + '…';
}
function escHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
function escAttr(s) {
  return escHtml(s).replace(/'/g, '&#39;');
}

const ZONE_ORDER = ['mesopelagic', 'upper-bathypelagic', 'lower-bathypelagic', 'abyssal', 'hadal'];
const ZONE_CONFIG = {
  'mesopelagic': { key: 'mesopelagic', labelKey: 'mesopelagic', descriptionKey: 'zoneMesoText', slugEs: 'mesopelagica', slugEn: 'mesopelagic', depthEs: '200 – 1.000 m', depthEn: '200 – 1,000 m' },
  'upper-bathypelagic': { key: 'upper-bathypelagic', labelKey: 'upperBathypelagic', descriptionKey: 'zoneUpperText', slugEs: 'batipelagica-alta', slugEn: 'upper-bathypelagic', depthEs: '1.000 – 2.500 m', depthEn: '1,000 – 2,500 m' },
  'lower-bathypelagic': { key: 'lower-bathypelagic', labelKey: 'lowerBathypelagic', descriptionKey: 'zoneLowerText', slugEs: 'batipelagica-baja', slugEn: 'lower-bathypelagic', depthEs: '2.500 – 4.000 m', depthEn: '2,500 – 4,000 m' },
  'abyssal': { key: 'abyssal', labelKey: 'abyssal', descriptionKey: 'zoneAbyssalText', slugEs: 'abisal', slugEn: 'abyssal', depthEs: '4.000 – 6.000 m', depthEn: '4,000 – 6,000 m' },
  'hadal': { key: 'hadal', labelKey: 'hadal', descriptionKey: 'zoneHadalText', slugEs: 'hadal', slugEn: 'hadal', depthEs: '6.000 – ≈ 10.900 m', depthEn: '6,000 – ≈ 10,900 m' }
};
const ZONE_ALIASES = {
  'mesopelagica': 'mesopelagic', 'mesopelagic': 'mesopelagic',
  'batipelagica alta': 'upper-bathypelagic', 'upper bathypelagic': 'upper-bathypelagic',
  'batipelagica baja': 'lower-bathypelagic', 'lower bathypelagic': 'lower-bathypelagic',
  'abisal': 'abyssal', 'abyssal': 'abyssal',
  'hadal': 'hadal'
};
function normalizeZone(v) {
  const n = fold(v).replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return ZONE_ALIASES[n] || n;
}
function speciesSlug(item) {
  return slugify(item.latin || item.nombre || item.name || item.id);
}
function ownCommonName(item, lang) {
  const v = lang === 'en' ? item.name : item.nombre;
  return isBlankName(v) ? '' : String(v).trim();
}
function commonName(item, lang) {
  const own = ownCommonName(item, lang);
  const alt = ownCommonName(item, lang === 'en' ? 'es' : 'en');
  return own || alt || item.latin || '';
}
function taxonomyParts(item) {
  return String(item.taxonomy || '').trim().split(/\s*[›>]\s*/).filter(Boolean);
}
function familyNameOf(item) {
  const parts = taxonomyParts(item);
  return (parts.length >= 5 ? parts[4] : String(item.family || '')).trim().toUpperCase();
}
function groupSpeciesByImage(items) {
  const groups = [];
  const index = Object.create(null);
  items.forEach((item) => {
    const image = String(item.image || '').trim();
    const explicit = String(item.collection || item.collection_id || '').trim();
    const key = explicit ? `collection:${explicit}` : (image ? `image:${image}` : '__pending_image__');
    if (!index[key]) {
      index[key] = { key, image, items: [], representative: item };
      groups.push(index[key]);
    }
    index[key].items.push(item);
  });
  return groups;
}
function collectionSlug(group) {
  const img = group.image || '';
  const stem = img.split(/[?#]/)[0].split('/').pop().replace(/\.[^.]+$/, '');
  return slugify(stem || group.key);
}
function cleanPublicPath(raw) {
  return String(raw || '').trim().replace(/^\.\//, '').replace(/^\/+/, '');
}
function existingSpeciesImage(item) {
  const raw = cleanPublicPath(item.img_specie || '');
  if (!raw) return '';
  if (fs.existsSync(path.join(ROOT, raw))) return raw;
  const base = raw.replace(/\.[^.]+$/, '');
  for (const ext of ['jpeg', 'jpg', 'png', 'webp', 'avif']) {
    if (fs.existsSync(path.join(ROOT, `${base}.${ext}`))) return `${base}.${ext}`;
  }
  return '';
}

function speciesAltText(item, lang) {
  const own = capitalize(ownCommonName(item, lang));
  const latin = capitalize(item.latin || '');
  const zCfg = ZONE_CONFIG[normalizeZone(item.zone)];
  const zName = zCfg ? (translations[lang][zCfg.labelKey] || '') : '';
  const prefix = own && latin && own.toLowerCase() !== latin.toLowerCase() ? `${own} (${latin})` : (own || latin);
  if (lang === 'en') {
    return zName ? `${prefix} — deep-sea fish of the ${zName.toLowerCase()} zone` : `${prefix} — deep-sea fish`;
  }
  return zName ? `${prefix} — pez abisal de la zona ${zName.toLowerCase()}` : `${prefix} — pez abisal`;
}

function collectionAltText(group, zoneKey, lang) {
  const zCfg = ZONE_CONFIG[zoneKey];
  const zName = zCfg ? (translations[lang][zCfg.labelKey] || '') : '';
  const names = group.items.slice(0, 4).map((it) => capitalize(ownCommonName(it, lang) || it.latin || '')).filter(Boolean).join(', ');
  if (lang === 'en') {
    return `Illustrated plate of ${zName ? zName.toLowerCase() + ' ' : ''}species${names ? ': ' + names : ''}`;
  }
  return `Lámina ilustrada de especies${zName ? ' de la zona ' + zName.toLowerCase() : ''}${names ? ': ' + names : ''}`;
}

/* ---------- Template Transformer ---------- */
const rootHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function translateHtmlAttributes(html, lang) {
  if (lang === 'es') return html;
  const dict = translations[lang] || {};
  let out = html;

  // Replace attribute values where data-i18n-<attr>="key" is present on the same tag
  for (const [dataAttr, targetAttr] of [
    ['data-i18n-placeholder', 'placeholder'],
    ['data-i18n-title', 'title'],
    ['data-i18n-aria-label', 'aria-label'],
    ['data-i18n-alt', 'alt']
  ]) {
    const reAttr = new RegExp(`<([a-z0-9-]+)\\b([^>]*${dataAttr}="([^"]+)"[^>]*)>`, 'gi');
    out = out.replace(reAttr, (full, tag, attrs, key) => {
      if (!Object.prototype.hasOwnProperty.call(dict, key)) return full;
      const val = escAttr(dict[key]);
      const targetRe = new RegExp(`\\b${targetAttr}="[^"]*"`, 'i');
      const nextAttrs = targetRe.test(attrs)
        ? attrs.replace(targetRe, `${targetAttr}="${val}"`)
        : `${attrs} ${targetAttr}="${val}"`;
      return `<${tag}${nextAttrs}>`;
    });
  }

  // Replace inner text of simple leaf elements having data-i18n="key"
  out = out.replace(/<([a-z0-9-]+)\b([^>]*\bdata-i18n="([^"]+)"[^>]*)>([^<]*)<\/\1>/gi, (full, tag, attrs, key, _inner) => {
    if (!Object.prototype.hasOwnProperty.call(dict, key)) return full;
    return `<${tag}${attrs}>${escHtml(dict[key])}</${tag}>`;
  });

  return out;
}

function rewriteRelativePaths(html, depth) {
  const prefix = '../'.repeat(depth);
  if (!prefix) return html;
  return html
    .replace(/(href|src)="(css\/|js\/|public\/)/g, `$1="${prefix}$2`)
    .replace(/href="(en\/|especies\/|zonas\/|archivo\/|acerca-de\/)/g, `href="${prefix}$1`);
}

function setActiveView(html, activeViewName, preRenderedMap = {}) {
  let out = html.replace(
    /<section class="view([^"]*)"([^>]*data-view="([^"]+)"[^>]*)>/gi,
    (_full, cls, rest, viewName) => {
      const isAct = viewName === activeViewName;
      let cleanCls = cls.replace(/\s*\bactive\b/g, '');
      if (isAct) cleanCls += ' active';
      let cleanRest = rest.replace(/\s*aria-hidden="(?:true|false)"/gi, '');
      cleanRest += ` aria-hidden="${isAct ? 'false' : 'true'}"`;
      return `<section class="view${cleanCls}"${cleanRest}>`;
    }
  );
  for (const [elId, innerHtml] of Object.entries(preRenderedMap)) {
    if (elId === 'archiveArticleBody') {
      out = out.replace(/(<article class="arc-article" id="archiveArticle")\s+hidden(>)/i, '$1$2');
      out = out.replace(/(<div class="arc-list" id="archiveList"[^>]*)(>)/i, '$1 hidden$2');
      out = out.replace(/(<div class="arc-article-body">)(<\/div>)/i, `$1${innerHtml}$2`);
      continue;
    }
    const re = new RegExp(`(<[a-z0-9-]+\\b[^>]*id="${elId}"[^>]*>)([\\s\\S]*?)(<\\/[a-z0-9-]+>)`, 'i');
    out = out.replace(re, `$1${innerHtml}$3`);
  }
  return out;
}

function replaceHeadBlock(html, meta) {
  let out = html.replace(/<html lang="[^"]*">/, `<html lang="${meta.lang}">`);
  out = out.replace(/<title>[\s\S]*?<\/title>/, `<title>${escHtml(meta.title)}</title>`);
  out = out.replace(/<meta name="description"[\s\S]*?>/, `<meta name="description" content="${escAttr(meta.description)}">`);
  out = out.replace(/<meta name="keywords"[\s\S]*?>/, `<meta name="keywords" content="${escAttr(meta.keywords)}">`);
  out = out.replace(/<meta name="robots"[^>]*>/, `<meta name="robots" content="${escAttr(meta.robots)}">`);
  out = out.replace(/<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${escAttr(meta.canonical)}">`);

  // Replace existing hreflang links cleanly
  out = out.replace(/\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '');
  const altLinks = [
    meta.altEs ? `\n  <link rel="alternate" hreflang="es" href="${escAttr(meta.altEs)}">` : '',
    meta.altEn ? `\n  <link rel="alternate" hreflang="en" href="${escAttr(meta.altEn)}">` : '',
    meta.altDefault ? `\n  <link rel="alternate" hreflang="x-default" href="${escAttr(meta.altDefault)}">` : '',
    meta.routeMeta ? `\n  ${meta.routeMeta}` : ''
  ].join('');
  out = out.replace(/(<link rel="canonical"[^>]*>)/, `$1${altLinks}`);

  out = out.replace(/<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${escAttr(meta.canonical)}">`);
  out = out.replace(/<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${escAttr(meta.ogType || 'website')}">`);
  out = out.replace(/<meta property="og:locale"[^>]*>/, `<meta property="og:locale" content="${meta.lang === 'en' ? 'en_US' : 'es_ES'}">`);
  out = out.replace(/<meta property="og:locale:alternate"[^>]*>/, `<meta property="og:locale:alternate" content="${meta.lang === 'en' ? 'es_ES' : 'en_US'}">`);
  out = out.replace(/<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${escAttr(meta.title)}">`);
  out = out.replace(/<meta property="og:description"[\s\S]*?>/, `<meta property="og:description" content="${escAttr(meta.description)}">`);
  out = out.replace(/<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${escAttr(meta.image)}">`);
  out = out.replace(/<meta property="og:image:alt"[^>]*>/, `<meta property="og:image:alt" content="${escAttr(meta.imageAlt)}">`);
  if (meta.image !== DEFAULT_OG_IMAGE) {
    out = out.replace(/\s*<meta property="og:image:width"[^>]*>/, '');
    out = out.replace(/\s*<meta property="og:image:height"[^>]*>/, '');
  }
  out = out.replace(/<meta name="twitter:card"[^>]*>/, `<meta name="twitter:card" content="${escAttr(meta.twitterCard || 'summary')}">`);
  out = out.replace(/<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${escAttr(meta.title)}">`);
  out = out.replace(/<meta name="twitter:description"[\s\S]*?>/, `<meta name="twitter:description" content="${escAttr(meta.description)}">`);
  out = out.replace(/<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${escAttr(meta.image)}">`);
  out = out.replace(/<meta name="twitter:image:alt"[^>]*>/, `<meta name="twitter:image:alt" content="${escAttr(meta.imageAlt)}">`);

  out = out.replace(
    /<script type="application\/ld\+json" id="abyss-ld-json">[\s\S]*?<\/script>/,
    `<script type="application/ld+json" id="abyss-ld-json">\n  ${JSON.stringify(meta.jsonLd)}\n  </script>`
  );
  return out;
}

function breadcrumbSchema(crumbs) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem', position: i + 1, name: c.name, item: c.url
    }))
  };
}

function writePage(relOutPath, config) {
  const depth = relOutPath.split('/').length - 1;
  const prefix = '../'.repeat(depth);
  let html = translateHtmlAttributes(rootHtml, config.lang);
  html = setActiveView(html, config.view, config.preRendered || {});
  html = replaceHeadBlock(html, config.meta);
  html = rewriteRelativePaths(html, depth);
  if (config.lang === 'en') {
    html = html.replace(/<noscript>\s*<nav\b[\s\S]*?<\/nav>\s*<\/noscript>/i, `<noscript>
    <nav aria-label="Navigation without JavaScript">
      <ul>
        <li><a href="${prefix}">ABYSSDB en Español</a></li>
        <li><a href="${prefix}en/species/">Deep-sea species index</a></li>
        <li><a href="${prefix}en/zones/mesopelagic/">Mesopelagic zone</a></li>
        <li><a href="${prefix}en/zones/upper-bathypelagic/">Upper bathypelagic zone</a></li>
        <li><a href="${prefix}en/zones/lower-bathypelagic/">Lower bathypelagic zone</a></li>
        <li><a href="${prefix}en/zones/abyssal/">Abyssal zone</a></li>
        <li><a href="${prefix}en/zones/hadal/">Hadal zone</a></li>
        <li><a href="${prefix}en/archive/">Archive</a></li>
        <li><a href="${prefix}en/about/">About</a></li>
      </ul>
    </nav>
  </noscript>`);
  }
  const fullOut = path.join(ROOT, relOutPath);
  fs.mkdirSync(path.dirname(fullOut), { recursive: true });
  fs.writeFileSync(fullOut, html, 'utf8');
}

/* ---------- Sitemap & Page Definitions ---------- */
const sitemapEntries = [];
let generatedCount = 0;

function registerSitemap(esPath, enPath, priority = '0.7', changefreq = 'monthly') {
  if (esPath) {
    sitemapEntries.push({
      loc: `${SITE_ORIGIN}${esPath}`,
      es: `${SITE_ORIGIN}${esPath}`,
      en: enPath ? `${SITE_ORIGIN}${enPath}` : null,
      priority, changefreq
    });
  }
  if (enPath) {
    sitemapEntries.push({
      loc: `${SITE_ORIGIN}${enPath}`,
      es: esPath ? `${SITE_ORIGIN}${esPath}` : null,
      en: `${SITE_ORIGIN}${enPath}`,
      priority, changefreq
    });
  }
}

/* 1) Home: / (index.html already exists) and /en/ */
registerSitemap('/', '/en/', '1.0', 'weekly');
sitemapEntries[0].xDefault = `${SITE_ORIGIN}/`;
sitemapEntries[1].xDefault = `${SITE_ORIGIN}/`;

writePage('en/index.html', {
  lang: 'en',
  view: 'info',
  meta: {
    lang: 'en',
    title: translations.en.pageTitle,
    description: translations.en.metaDescription,
    keywords: 'abyssal fish encyclopedia, deep-sea fish, deep-sea marine life, abyssal fauna, deep-sea species, scientific fish names, abyssal marine biodiversity, deep-ocean fish',
    robots: 'index, follow, max-image-preview:large',
    canonical: `${SITE_ORIGIN}/en/`,
    altEs: `${SITE_ORIGIN}/`,
    altEn: `${SITE_ORIGIN}/en/`,
    altDefault: `${SITE_ORIGIN}/`,
    routeMeta: '<meta name="abyss-route" data-view="info" data-lang="en">',
    image: DEFAULT_OG_IMAGE,
    imageAlt: 'ABYSSDB — Visual encyclopedia of deep-sea fish',
    twitterCard: 'summary',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`,
          name: 'ABYSSDB', alternateName: 'Abyssal Depth', url: `${SITE_ORIGIN}/`,
          description: translations.en.metaDescription, inLanguage: ['es', 'en']
        },
        {
          '@type': 'WebPage', '@id': `${SITE_ORIGIN}/en/`,
          url: `${SITE_ORIGIN}/en/`, name: translations.en.pageTitle,
          description: translations.en.metaDescription, inLanguage: 'en',
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` }
        }
      ]
    }
  }
});
generatedCount++;

/* 2) Zones & Collections */
for (const zKey of ZONE_ORDER) {
  const zc = ZONE_CONFIG[zKey];
  const matching = speciesList.filter((s) => normalizeZone(s.zone) === zKey);
  const groups = groupSpeciesByImage(matching);
  const hasSpecies = matching.length > 0;
  const pathEs = `/zonas/${zc.slugEs}/`;
  const pathEn = `/en/zones/${zc.slugEn}/`;

  if (hasSpecies) registerSitemap(pathEs, pathEn, '0.85', 'weekly');

  for (const lang of ['es', 'en']) {
    const w = translations[lang];
    const zLabel = w[zc.labelKey] || zKey;
    const zDesc = w[zc.descriptionKey] || '';
    const depthTxt = lang === 'en' ? zc.depthEn : zc.depthEs;
    const prefix = '../'.repeat(lang === 'en' ? 3 : 2);
    const title = lang === 'en'
      ? `${zLabel} zone (${depthTxt}) | Deep-sea fish — ABYSSDB`
      : `Zona ${zLabel.toLowerCase()} (${depthTxt}) | Peces abisales — ABYSSDB`;
    const description = lang === 'en'
      ? `${zLabel} (${depthTxt}): ${zDesc} Browse illustrated deep-sea species collections and biological profiles.`
      : `Zona ${zLabel.toLowerCase()} (${depthTxt}): ${zDesc} Explora láminas y fichas de especies marinas abisales.`;
    const canonical = `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}`;

    const gridHtml = hasSpecies
      ? groups.map((g, gi) => {
          const cSlug = collectionSlug(g);
          const collHref = `${prefix}${lang === 'en' ? `en/zones/${zc.slugEn}` : `zonas/${zc.slugEs}`}/${cSlug}/`;
          const imgPath = cleanPublicPath(g.image);
          const rows = g.items.map((sp) => {
            const spHref = `${prefix}${lang === 'en' ? 'en/species' : 'especies'}/${speciesSlug(sp)}/`;
            const cname = capitalize(commonName(sp, lang));
            return `<a class="species-list-item" href="${escAttr(spHref)}"><span class="species-list-copy"><span class="species-list-name">${escHtml(cname)}</span> <span class="species-list-latin">${escHtml(capitalize(sp.latin))}</span></span></a>`;
          }).join('');
          return `<article class="species-collection-card"><a class="species-collection-visual" href="${escAttr(collHref)}"><img src="${escAttr(prefix + imgPath)}" alt="${escAttr(collectionAltText(g, zKey, lang))}" loading="${gi < 3 ? 'eager' : 'lazy'}" decoding="async"></a><div class="species-collection-body">${rows}</div></article>`;
        }).join('')
      : `<p class="species-empty">${escHtml(w.uiZoneEmpty || '')}</p>`;

    writePage(`${lang === 'en' ? 'en/zones/' + zc.slugEn : 'zonas/' + zc.slugEs}/index.html`, {
      lang,
      view: 'zone',
      preRendered: {
        zoneKicker: escHtml(w.uiDepthZone || ''),
        zoneTitle: escHtml(zLabel),
        zoneDescription: escHtml(zDesc),
        zoneSpeciesCount: escHtml(String(matching.length === 1 ? w.uiRegisteredOne : w.uiRegisteredMany).replace('{n}', matching.length)),
        zoneSpeciesGrid: gridHtml
      },
      meta: {
        lang, title, description,
        keywords: lang === 'en' ? `${zLabel.toLowerCase()} zone, deep-sea fish, abyssal fauna, marine species` : `zona ${zLabel.toLowerCase()}, peces abisales, fauna abisal, especies marinas`,
        robots: hasSpecies ? 'index, follow, max-image-preview:large' : 'noindex, follow',
        canonical,
        altEs: `${SITE_ORIGIN}${pathEs}`,
        altEn: `${SITE_ORIGIN}${pathEn}`,
        routeMeta: `<meta name="abyss-route" data-view="zone" data-lang="${lang}" data-zone="${zKey}">`,
        image: DEFAULT_OG_IMAGE,
        imageAlt: title,
        twitterCard: 'summary',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
            breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` }, { name: zLabel, url: canonical }])
          ]
        }
      }
    });
    generatedCount++;

    /* Collections inside this zone */
    for (const g of groups) {
      const cSlug = collectionSlug(g);
      const cPathEs = `/zonas/${zc.slugEs}/${cSlug}/`;
      const cPathEn = `/en/zones/${zc.slugEn}/${cSlug}/`;
      if (lang === 'es') registerSitemap(cPathEs, cPathEn, '0.75', 'monthly');

      const cPrefix = '../'.repeat(lang === 'en' ? 4 : 3);
      const namesStr = g.items.slice(0, 4).map((it) => capitalize(ownCommonName(it, lang) || it.latin)).filter(Boolean).join(', ');
      const cTitle = lang === 'en'
        ? `${zLabel} species plate (${g.items.length}) | Deep-sea collection — ABYSSDB`
        : `Lámina de especies: ${zLabel} (${g.items.length}) | Colección abisal — ABYSSDB`;
      const cDesc = lang === 'en'
        ? `Illustrated deep-sea plate of the ${zLabel.toLowerCase()} zone featuring ${namesStr}. Explore interactive species markers and profiles.`
        : `Lámina ilustrada de fauna abisal en la zona ${zLabel.toLowerCase()} con ${namesStr}. Explora los marcadores y fichas biológicas.`;
      const cCanon = `${SITE_ORIGIN}${lang === 'en' ? cPathEn : cPathEs}`;
      const imgRel = cleanPublicPath(g.image);
      const ogImg = imgRel ? `${SITE_ORIGIN}/${imgRel}` : DEFAULT_OG_IMAGE;

      const stem = imgRel.split('/').pop().replace(/\.[^.]+$/, '');
      const descEntry = collDescs.collections && collDescs.collections[stem];
      const descParas = descEntry && (descEntry[lang] || descEntry.es) ? (descEntry[lang] || descEntry.es) : [];
      const descHtml = descParas.length ? `<div class="ci-static-desc">${descParas.map((p) => `<p>${escHtml(p)}</p>`).join('')}</div>` : '';

      const listHtml = g.items.map((sp) => {
        const spHref = `${cPrefix}${lang === 'en' ? 'en/species' : 'especies'}/${speciesSlug(sp)}/`;
        return `<a class="species-list-item" href="${escAttr(spHref)}"><span class="species-list-copy"><span class="species-list-name">${escHtml(capitalize(commonName(sp, lang)))}</span> <span class="species-list-latin">${escHtml(capitalize(sp.latin))}</span></span></a>`;
      }).join('');

      const collHtml = `<article class="species-collection-detail-card"><div class="species-collection-detail-media"><img src="${escAttr(cPrefix + imgRel)}" alt="${escAttr(collectionAltText(g, zKey, lang))}" decoding="async"></div><div class="species-collection-detail-copy"><div class="species-collection-detail-list">${listHtml}</div>${descHtml}</div></article>`;

      writePage(`${lang === 'en' ? 'en/zones/' + zc.slugEn : 'zonas/' + zc.slugEs}/${cSlug}/index.html`, {
        lang,
        view: 'collection-detail',
        preRendered: {
          collectionDetailKicker: escHtml(w.uiSpeciesCollection || ''),
          collectionDetailTitle: escHtml(zLabel),
          collectionDetailContent: collHtml
        },
        meta: {
          lang, title: cTitle, description: cDesc,
          keywords: [zLabel, namesStr, lang === 'en' ? 'deep-sea fish plate' : 'lámina peces abisales'].filter(Boolean).join(', '),
          robots: 'index, follow, max-image-preview:large',
          canonical: cCanon,
          altEs: `${SITE_ORIGIN}${cPathEs}`,
          altEn: `${SITE_ORIGIN}${cPathEn}`,
          routeMeta: `<meta name="abyss-route" data-view="collection-detail" data-lang="${lang}" data-zone="${zKey}" data-collection="${cSlug}">`,
          image: ogImg,
          imageAlt: collectionAltText(g, zKey, lang),
          twitterCard: 'summary_large_image',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              { '@type': 'CollectionPage', '@id': cCanon, url: cCanon, name: cTitle, description: cDesc, inLanguage: lang, image: ogImg, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
              breadcrumbSchema([
                { name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` },
                { name: zLabel, url: `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}` },
                { name: cTitle.split(' | ')[0], url: cCanon }
              ])
            ]
          }
        }
      });
      generatedCount++;
    }
  }
}

/* 3) Species Index (/especies/ and /en/species/) */
registerSitemap('/especies/', '/en/species/', '0.9', 'weekly');
for (const lang of ['es', 'en']) {
  const w = translations[lang];
  const prefix = '../'.repeat(lang === 'en' ? 2 : 1);
  const sorted = [...speciesList].sort((a, b) => commonName(a, lang).localeCompare(commonName(b, lang), lang));
  const listHtml = `<div class="species-index-list">${sorted.map((sp) => {
    const href = `${prefix}${lang === 'en' ? 'en/species' : 'especies'}/${speciesSlug(sp)}/`;
    return `<a class="species-list-item" href="${escAttr(href)}"><span class="species-list-copy"><span class="species-list-name">${escHtml(capitalize(commonName(sp, lang)))}</span> <span class="species-list-latin">${escHtml(capitalize(sp.latin))}</span></span></a>`;
  }).join('')}</div>`;

  const title = lang === 'en'
    ? `Deep-sea species index (${speciesList.length}) | Scientific & common fish names — ABYSSDB`
    : `Índice de especies abisales (${speciesList.length}) | Nombres científicos y comunes — ABYSSDB`;
  const description = lang === 'en'
    ? `Alphabetical encyclopedia index of ${speciesList.length} abyssal and deep-sea marine species. Sort by scientific name or common name and filter by taxonomic family.`
    : `Índice alfabético de ${speciesList.length} especies marinas y peces de aguas profundas. Ordena por nombre científico o común y filtra por familia taxonómica.`;
  const canonical = `${SITE_ORIGIN}${lang === 'en' ? '/en/species/' : '/especies/'}`;

  writePage(`${lang === 'en' ? 'en/species' : 'especies'}/index.html`, {
    lang,
    view: 'species-index',
    preRendered: {
      speciesIndexCount: escHtml(String(w.speciesCountMany || '{n}').replace('{n}', speciesList.length)),
      speciesIndexList: listHtml
    },
    meta: {
      lang, title, description,
      keywords: lang === 'en'
        ? 'scientific fish names, deep-sea species index, abyssal fish list, marine taxonomy'
        : 'nombres científicos de peces, índice de especies abisales, lista de peces de aguas profundas, taxonomía marina',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      altEs: `${SITE_ORIGIN}/especies/`,
      altEn: `${SITE_ORIGIN}/en/species/`,
      routeMeta: `<meta name="abyss-route" data-view="species-index" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE,
      imageAlt: title,
      twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` }, { name: w.speciesIndexTitle || 'Species', url: canonical }])
        ]
      }
    }
  });
  generatedCount++;
}

/* 4) Individual Species Profiles (75 ES + 75 EN = 150 pages) */
for (const sp of speciesList) {
  const sSlug = speciesSlug(sp);
  const pathEs = `/especies/${sSlug}/`;
  const pathEn = `/en/species/${sSlug}/`;
  registerSitemap(pathEs, pathEn, '0.8', 'monthly');

  const zKey = normalizeZone(sp.zone);
  const zc = ZONE_CONFIG[zKey];
  const spImgRel = existingSpeciesImage(sp) || cleanPublicPath(sp.image);
  const ogImg = spImgRel ? `${SITE_ORIGIN}/${spImgRel}` : DEFAULT_OG_IMAGE;

  for (const lang of ['es', 'en']) {
    const w = translations[lang];
    const prefix = '../'.repeat(lang === 'en' ? 3 : 2);
    const own = capitalize(ownCommonName(sp, lang));
    const other = capitalize(ownCommonName(sp, lang === 'en' ? 'es' : 'en'));
    const latin = capitalize(sp.latin || '');
    const fam = capitalize(familyNameOf(sp));
    const zName = zc ? (w[zc.labelKey] || '') : '';
    const displayName = own && own.toLowerCase() !== latin.toLowerCase() ? `${own} (${latin})` : latin;
    const notes = String((lang === 'en' ? (sp.notes_en || sp.notes_es) : (sp.notes_es || sp.notes_en)) || '').trim();
    const dist = String((lang === 'en' ? (sp.distribucion_en || sp.distribucion) : (sp.distribucion || sp.distribucion_en)) || '').trim();
    const habitat = String((lang === 'en' ? (sp.habitat_en || sp.habitat) : (sp.habitat || sp.habitat_en)) || '').trim();
    const diet = String((lang === 'en' ? (sp.diet_en || sp.dieta) : (sp.dieta || sp.diet_en)) || '').trim();

    const title = lang === 'en'
      ? `${displayName} | Deep-sea fish — ABYSSDB`
      : `${displayName} | Pez abisal — ABYSSDB`;
    const description = truncateDesc(lang === 'en'
      ? `${displayName}: deep-sea fish${fam ? ' of family ' + fam : ''}${zName ? ' in the ' + zName.toLowerCase() + ' zone' : ''}${sp.depth ? ' (' + sp.depth + ')' : ''}. ${notes && notes !== '-' ? notes : dist}`
      : `${displayName}: pez abisal${fam ? ' de la familia ' + fam : ''}${zName ? ' en la zona ' + zName.toLowerCase() : ''}${sp.depth ? ' (' + sp.depth + ')' : ''}. ${notes && notes !== '-' ? notes : dist}`, 160);
    const canonical = `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}`;
    const altText = speciesAltText(sp, lang);

    const sameFamLinks = speciesList
      .filter((o) => o !== sp && familyNameOf(o) && familyNameOf(o) === familyNameOf(sp))
      .slice(0, 8)
      .map((o) => `<a href="${escAttr(`${prefix}${lang === 'en' ? 'en/species' : 'especies'}/${speciesSlug(o)}/`)}">${escHtml(capitalize(commonName(o, lang)))} (<em>${escHtml(capitalize(o.latin))}</em>)</a>`)
      .join(' · ');

    const zoneLink = zc ? `<a href="${escAttr(`${prefix}${lang === 'en' ? 'en/zones/' + zc.slugEn : 'zonas/' + zc.slugEs}/`)}">${escHtml(zName)}</a>` : escHtml(zName);

    const detailHtml = [
      `<article class="species-detail-card">`,
      `<div class="species-detail-media">${spImgRel ? `<img src="${escAttr(prefix + spImgRel)}" alt="${escAttr(altText)}" decoding="async">` : ''}</div>`,
      `<div class="species-detail-copy">`,
      `<div class="species-detail-head"><div class="species-detail-title-row"><p class="species-detail-latin">${escHtml(latin)}</p></div></div>`,
      `<div class="species-detail-meta">`,
      zName ? `<div class="species-meta-item"><span>${escHtml(w.uiZone || 'Zona')}</span><strong>${zoneLink}</strong></div>` : '',
      sp.depth ? `<div class="species-meta-item"><span>${escHtml(w.uiDepth || 'Profundidad')}</span><strong>${escHtml(sp.depth)}</strong></div>` : '',
      sp.length ? `<div class="species-meta-item"><span>${escHtml(w.uiLength || 'Longitud')}</span><strong>${escHtml(sp.length)}</strong></div>` : '',
      sp.weight ? `<div class="species-meta-item"><span>${escHtml(w.uiWeight || 'Peso')}</span><strong>${escHtml(sp.weight)}</strong></div>` : '',
      habitat ? `<div class="species-meta-item"><span>${escHtml(w.uiHabitat || 'Hábitat')}</span><strong>${escHtml(habitat)}</strong></div>` : '',
      diet ? `<div class="species-meta-item"><span>${escHtml(w.uiDiet || 'Dieta')}</span><strong>${escHtml(diet)}</strong></div>` : '',
      dist ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiDistribution || 'Distribución')}</span><strong>${escHtml(dist)}</strong></div>` : '',
      sp.IUCN ? `<div class="species-meta-item"><span>IUCN</span><strong>${escHtml(sp.IUCN)}</strong></div>` : '',
      sp.taxonomy ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiTaxonomy || 'Taxonomía')}</span><strong>${escHtml(sp.taxonomy)}</strong></div>` : '',
      notes && notes !== '-' ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiNotes || 'Notas')}</span><strong>${escHtml(notes)}</strong></div>` : '',
      sameFamLinks ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiSameFamily || fam)}</span><strong>${sameFamLinks}</strong></div>` : '',
      `</div></div></article>`
    ].join('');

    const alts = [capitalize(sp.nombre), capitalize(sp.name)].filter((v, i, a) => v && !isBlankName(v) && a.indexOf(v) === i);
    const taxon = {
      '@type': 'Taxon',
      '@id': `${canonical}#taxon`,
      name: latin,
      taxonRank: 'species',
      url: canonical,
      mainEntityOfPage: canonical
    };
    if (alts.length) taxon.alternateName = alts.length === 1 ? alts[0] : alts;
    if (notes && notes !== '-') taxon.description = notes;
    else if (dist) taxon.description = dist;
    if (spImgRel) taxon.image = ogImg;
    if (fam) taxon.parentTaxon = { '@type': 'Taxon', name: fam, taxonRank: 'family' };

    const crumbs = [{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` }];
    if (zc) crumbs.push({ name: zName, url: `${SITE_ORIGIN}${lang === 'en' ? `/en/zones/${zc.slugEn}/` : `/zonas/${zc.slugEs}/`}` });
    crumbs.push({ name: displayName, url: canonical });

    writePage(`${lang === 'en' ? 'en/species' : 'especies'}/${sSlug}/index.html`, {
      lang,
      view: 'species-detail',
      preRendered: {
        speciesDetailKicker: escHtml(w.uiSpeciesProfile || ''),
        speciesDetailTitle: escHtml(capitalize(commonName(sp, lang))),
        speciesDetailContent: detailHtml
      },
      meta: {
        lang, title, description,
        keywords: [latin, own, other, fam, lang === 'en' ? 'deep-sea fish, abyssal fish' : 'pez abisal, peces de aguas profundas'].filter(Boolean).join(', '),
        robots: 'index, follow, max-image-preview:large',
        canonical,
        altEs: `${SITE_ORIGIN}${pathEs}`,
        altEn: `${SITE_ORIGIN}${pathEn}`,
        routeMeta: `<meta name="abyss-route" data-view="species-detail" data-lang="${lang}" data-species="${sSlug}">`,
        image: ogImg,
        imageAlt: altText,
        twitterCard: spImgRel ? 'summary_large_image' : 'summary',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description,
              inLanguage: lang, isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
              mainEntity: { '@id': `${canonical}#taxon` }
            },
            taxon,
            breadcrumbSchema(crumbs)
          ]
        }
      }
    });
    generatedCount++;
  }
}

/* 5) Archive Index & Entries */
registerSitemap('/archivo/', '/en/archive/', '0.7', 'weekly');
for (const lang of ['es', 'en']) {
  const w = translations[lang];
  const prefix = '../'.repeat(lang === 'en' ? 2 : 1);
  const listHtml = (archive.entries || []).map((e) => {
    const et = e[lang] || e.es || {};
    const href = `${prefix}${lang === 'en' ? 'en/archive' : 'archivo'}/${e.id}/`;
    return `<article class="arc-card"><div class="arc-card-body"><h2 class="arc-card-title"><a href="${escAttr(href)}">${escHtml(et.title || '')}</a></h2><p class="arc-card-text">${escHtml(et.excerpt || '')}</p></div></article>`;
  }).join('');
  const title = `${w.archiveTitle || (lang === 'en' ? 'Archive' : 'Archivo')} | ABYSSDB`;
  const description = w.archiveLead || '';
  const canonical = `${SITE_ORIGIN}${lang === 'en' ? '/en/archive/' : '/archivo/'}`;
  writePage(`${lang === 'en' ? 'en/archive' : 'archivo'}/index.html`, {
    lang,
    view: 'archive',
    preRendered: { archiveList: listHtml },
    meta: {
      lang, title, description,
      keywords: lang === 'en' ? 'deep-sea articles, abyssal exploration, marine biology' : 'artículos océano profundo, exploración abisal, biología marina',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      altEs: `${SITE_ORIGIN}/archivo/`,
      altEn: `${SITE_ORIGIN}/en/archive/`,
      routeMeta: `<meta name="abyss-route" data-view="archive" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` }, { name: w.archiveTitle || 'Archive', url: canonical }])
        ]
      }
    }
  });
  generatedCount++;
}

for (const entry of (archive.entries || [])) {
  const hasEs = !!entry.es;
  const hasEn = !!entry.en;
  const pathEs = `/archivo/${entry.id}/`;
  const pathEn = `/en/archive/${entry.id}/`;
  if (hasEs && hasEn) registerSitemap(pathEs, pathEn, '0.7', 'monthly');
  else if (hasEs) registerSitemap(pathEs, null, '0.7', 'monthly');
  else if (hasEn) registerSitemap(null, pathEn, '0.7', 'monthly');

  for (const lang of ['es', 'en']) {
    const hasOwn = !!entry[lang];
    const et = entry[lang] || entry.es || entry.en || {};
    const title = `${et.title || 'ABYSSDB'} | ABYSSDB`;
    const description = et.excerpt || (translations[lang].archiveLead || '');
    const canonical = `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}`;
    const bodyHtml = (et.body || []).map((b) => {
      if (typeof b === 'string') return `<p>${escHtml(b)}</p>`;
      if (b && b.heading) return `<h2>${escHtml(b.heading)}</h2>`;
      return '';
    }).join('');
    const articleHtml = `<h1 class="arc-article-title">${escHtml(et.title || '')}</h1><div class="arc-prose">${bodyHtml}</div>`;

    writePage(`${lang === 'en' ? 'en/archive' : 'archivo'}/${entry.id}/index.html`, {
      lang,
      view: 'archive',
      preRendered: { archiveArticleBody: articleHtml },
      meta: {
        lang, title, description,
        keywords: lang === 'en' ? 'abyssal fish encyclopedia, deep-sea guide' : 'enciclopedia de peces abisales, guía submarina',
        robots: hasOwn ? 'index, follow, max-image-preview:large' : 'noindex, follow',
        canonical,
        altEs: hasEs ? `${SITE_ORIGIN}${pathEs}` : null,
        altEn: hasEn ? `${SITE_ORIGIN}${pathEn}` : null,
        routeMeta: `<meta name="abyss-route" data-view="archive" data-lang="${lang}" data-article="${escAttr(entry.id)}">`,
        ogType: 'article',
        image: entry.cover ? `${SITE_ORIGIN}/${cleanPublicPath(entry.cover)}` : DEFAULT_OG_IMAGE,
        imageAlt: et.title || 'ABYSSDB',
        twitterCard: 'summary',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            {
              '@type': 'Article', '@id': canonical, headline: et.title || '', description, inLanguage: lang,
              mainEntityOfPage: canonical, author: { '@type': 'Person', name: 'IMC89' },
              publisher: { '@type': 'Organization', name: 'ABYSSDB', url: `${SITE_ORIGIN}/` }
            },
            breadcrumbSchema([
              { name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` },
              { name: translations[lang].archiveTitle || 'Archive', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/archive/' : '/archivo/'}` },
              { name: et.title || entry.id, url: canonical }
            ])
          ]
        }
      }
    });
    generatedCount++;
  }
}

/* 6) About (/acerca-de/ & /en/about/) and Support (/apoyar/ & /en/support/) */
registerSitemap('/acerca-de/', '/en/about/', '0.6', 'monthly');
for (const lang of ['es', 'en']) {
  const w = translations[lang];
  const title = `${w.aboutTitle || (lang === 'en' ? 'About' : 'Acerca de')} | ABYSSDB`;
  const description = w.aboutLead || '';
  const canonical = `${SITE_ORIGIN}${lang === 'en' ? '/en/about/' : '/acerca-de/'}`;
  writePage(`${lang === 'en' ? 'en/about' : 'acerca-de'}/index.html`, {
    lang, view: 'about',
    meta: {
      lang, title, description,
      keywords: lang === 'en' ? 'ABYSSDB, IMC89, deep-sea encyclopedia, Grafish' : 'ABYSSDB, IMC89, enciclopedia abisal, Grafish',
      robots: 'index, follow, max-image-preview:large',
      canonical, altEs: `${SITE_ORIGIN}/acerca-de/`, altEn: `${SITE_ORIGIN}/en/about/`,
      routeMeta: `<meta name="abyss-route" data-view="about" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'AboutPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/'}` }, { name: w.about || 'About', url: canonical }])
        ]
      }
    }
  });
  generatedCount++;

  const sTitle = `${w.supportTitle || (lang === 'en' ? 'Support' : 'Apoyar')} | ABYSSDB`;
  const sDesc = w.supportLead || '';
  const sCanon = `${SITE_ORIGIN}${lang === 'en' ? '/en/support/' : '/apoyar/'}`;
  writePage(`${lang === 'en' ? 'en/support' : 'apoyar'}/index.html`, {
    lang, view: 'support',
    meta: {
      lang, title: sTitle, description: sDesc,
      keywords: 'ABYSSDB',
      robots: 'noindex, follow',
      canonical: sCanon, altEs: `${SITE_ORIGIN}/apoyar/`, altEn: `${SITE_ORIGIN}/en/support/`,
      routeMeta: `<meta name="abyss-route" data-view="support" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: sTitle, twitterCard: 'summary',
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', '@id': sCanon, url: sCanon, name: sTitle, description: sDesc, inLanguage: lang }
    }
  });
  generatedCount++;
}

/* ---------- Write sitemap.xml with xhtml:link hreflang ---------- */
const today = new Date().toISOString().slice(0, 10);
const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
  '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...sitemapEntries.map((u) => {
    const lines = [
      '  <url>',
      `    <loc>${escHtml(u.loc)}</loc>`,
      `    <lastmod>${today}</lastmod>`,
      `    <changefreq>${u.changefreq}</changefreq>`,
      `    <priority>${u.priority}</priority>`
    ];
    if (u.es) lines.push(`    <xhtml:link rel="alternate" hreflang="es" href="${escAttr(u.es)}" />`);
    if (u.en) lines.push(`    <xhtml:link rel="alternate" hreflang="en" href="${escAttr(u.en)}" />`);
    if (u.xDefault) lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escAttr(u.xDefault)}" />`);
    lines.push('  </url>');
    return lines.join('\n');
  }),
  '</urlset>\n'
].join('\n');

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');
console.log(`Generated ${generatedCount} static bilingual SEO pages and ${sitemapEntries.length} sitemap URLs.`);
