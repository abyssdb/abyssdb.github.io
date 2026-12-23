#!/usr/bin/env node
/**
 * tools/build-seo.mjs
 * Generates static multilingual SEO-ready HTML entry pages for every language
 * registered in public/data/languages.json, plus a Latin-names version of the
 * species pages (/lt/species/) and a valid hreflang XML sitemap for GitHub Pages
 * (https://abyssdb.github.io/), using index.html as template and public/data/* as data.
 *
 * Zero external dependencies (Node.js 18+ built-ins only).
 * Usage: node tools/build-seo.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createHash } from 'node:crypto';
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
if (fs.existsSync(path.join(ROOT, 'public/data/languages.js'))) loadScriptWindow('public/data/languages.js', win);
loadScriptWindow('public/data/timeline.js', win);
loadScriptWindow('public/data/archive.js', win);
loadScriptWindow('public/data/collection-descriptions.js', win);
if (fs.existsSync(path.join(ROOT, 'public/data/social.js'))) loadScriptWindow('public/data/social.js', win);

const registry = win.ABYSS_LANGUAGES || { defaultLanguage: 'es', fallbackLanguage: 'en', xDefaultLanguage: 'en', languages: [] };

const X_DEFAULT_LANG = registry.xDefaultLanguage || registry.fallbackLanguage || 'en';
const DEFAULT_LANG = registry.defaultLanguage || 'es';
const FALLBACK_LANG = registry.fallbackLanguage || 'en';

/* Perfiles de las redes (public/data/social.js) para el dato estructurado «sameAs». */
const SAME_AS = Object.values(win.ABYSS_SOCIAL || {})
  .filter((u) => typeof u === 'string' && u.startsWith('https://') && !/^https:\/\/(discord\.gg|(www\.)?discord(app)?\.com)\//i.test(u));

const speciesList = (win.ABYSS_DATA && win.ABYSS_DATA.species) || [];
const translations = {};
const trContent = {};

const langMetaMap = {};
for (const entry of (registry.languages || [])) {
  if (entry && entry.code) langMetaMap[entry.code] = Object.assign({}, entry);
}

/* Carga directa desde public/data/locales/<lang>.js (+ <lang>.content.js opcional). */
function pruneEmptyContent(value) {
  if (typeof value === 'string') return value.trim() ? value : undefined;
  if (Array.isArray(value)) {
    const arr = value.map(pruneEmptyContent).filter((item) => item !== undefined);
    return arr.length ? arr : undefined;
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('_')) continue;
      const cleaned = pruneEmptyContent(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return Object.keys(out).length ? out : undefined;
  }
  return value === undefined || value === null ? undefined : value;
}

const LOCALES_DIR = path.join(ROOT, 'public/data/locales');
if (fs.existsSync(LOCALES_DIR)) {
  win.ABYSS_LOCALES = {};
  win.ABYSS_LOCALE_CONTENT = {};
  const entries = fs.readdirSync(LOCALES_DIR, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    if (entry.isDirectory()) {
      const subDir = path.join(LOCALES_DIR, entry.name);
      const subFiles = fs.readdirSync(subDir).filter((f) => f.endsWith('.js')).sort();
      for (const file of subFiles) {
        loadScriptWindow(path.join('public/data/locales', entry.name, file), win);
      }
    } else if (entry.name.endsWith('.js')) {
      loadScriptWindow(path.join('public/data/locales', entry.name), win);
    }
  }
  for (const [lg, dict] of Object.entries(win.ABYSS_LOCALES)) {
    if (dict && typeof dict === 'object') translations[lg] = Object.assign({}, dict);
  }
  for (const [lg, raw] of Object.entries(win.ABYSS_LOCALE_CONTENT)) {
    const cleaned = pruneEmptyContent(raw);
    if (cleaned) trContent[lg] = cleaned;
  }
}

const LANG_CODES = (registry.languages && registry.languages.length)
  ? registry.languages.map((l) => l.code).filter((c) => !!translations[c])
  : Object.keys(translations);

function metaOf(lang) {
  return langMetaMap[lang] || {
    code: lang,
    name: lang.toUpperCase(),
    shortCode: lang.toUpperCase(),
    locale: lang === 'en' ? 'en_US' : (lang === 'es' ? 'es_ES' : `${lang}_${lang.toUpperCase()}`),
    intl: lang,
    fallback: FALLBACK_LANG,
    thousandsSep: lang === 'en' ? ',' : '.',
    seo: { dir: lang, species: 'species', zones: 'zones', archive: 'archive', about: 'about', support: 'support', zoneSlugs: {} }
  };
}

function fallbackChain(lang) {
  const out = [];
  const push = (c) => { if (c && translations[c] && !out.includes(c)) out.push(c); };
  push(lang);
  push(metaOf(lang).fallback);
  push(FALLBACK_LANG);
  push(DEFAULT_LANG);
  push('en');
  push('es');
  for (const c of LANG_CODES) push(c);
  return out;
}

function seoDir(lang) { return (metaOf(lang).seo && metaOf(lang).seo.dir) || lang; }
function seoSeg(lang, section) { return (metaOf(lang).seo && metaOf(lang).seo[section]) || section; }
function seoBase(lang) { return `${seoDir(lang)}/`; }
function seoUrlPath(lang, subPath = '') {
  const clean = subPath.replace(/^\/+/, '');
  return `/${seoBase(lang)}${clean}`;
}
function xDefaultFromMap(alternates) {
  return alternates[X_DEFAULT_LANG] || alternates[FALLBACK_LANG] || alternates.en || alternates.es || Object.values(alternates)[0];
}

const timeline = win.TIMELINE_DATA || { ui: {}, events: [] };
const archive = win.ARCHIVE_DATA || { tags: {}, entries: [] };
const collDescs = win.COLLECTION_DESCRIPTIONS || { ui: {}, collections: {} };

// Merge species overlays from content.<lang>.species
if (Object.keys(trContent).length) {
  const byId = new Map();
  const byLatin = new Map();
  for (const sp of speciesList) {
    if (sp.id) byId.set(String(sp.id).trim(), sp);
    if (sp.latin) byLatin.set(String(sp.latin).trim().toLowerCase(), sp);
  }
  for (const lg of LANG_CODES) {
    const spMap = trContent[lg] && trContent[lg].species;
    if (!spMap) continue;
    for (const [k, tr] of Object.entries(spMap)) {
      if (!tr || typeof tr !== 'object') continue;
      const target = byId.get(k) || byLatin.get(k.toLowerCase());
      if (!target) continue;
      target.i18n = target.i18n || {};
      target.i18n[lg] = Object.assign({}, target.i18n[lg] || {}, tr);
    }
  }
}

// Merge timeline UI into translations for pre-rendering
for (const lg of LANG_CODES) {
  const tlOv = trContent[lg] && trContent[lg].timeline;
  if (tlOv && tlOv.ui) Object.assign(translations[lg], tlOv.ui);
  Object.assign(translations[lg], (timeline.ui && timeline.ui[lg]) || {});
  timeline.events.forEach((ev, i) => {
    const ovEv = tlOv && tlOv.events && tlOv.events[String(i)];
    let t = (ovEv && (ovEv.title || ovEv.text)) ? ovEv : ev[lg];
    if (!t) {
      for (const fb of fallbackChain(lg)) {
        if (ev[fb]) { t = ev[fb]; break; }
      }
    }
    if (!t) return;
    translations[lg][`tl${i + 1}Title`] = t.title;
    translations[lg][`tl${i + 1}Text`] = t.text;
  });
}

/* Avisos de claves faltantes y señales SEO */
{
  const rootSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const keys = new Set([...rootSrc.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)].map((m) => m[1]));
  for (const lg of LANG_CODES) {
    const missing = [...keys].filter((k) => !(k in translations[lg]));
    if (missing.length) console.warn(`AVISO (${lg}): ${missing.length} claves de index.html faltantes: ${missing.join(', ')}`);
  }
  const rootCanon = (rootSrc.match(/<link rel="canonical" href="([^"]+)"/i) || [])[1];
  const expectedRootCanon = `${SITE_ORIGIN}${seoUrlPath(X_DEFAULT_LANG)}`;
  if (rootCanon && rootCanon !== expectedRootCanon) console.warn(`AVISO: el canonical de index.html (${rootCanon}) no coincide con x-default (${expectedRootCanon}).`);
  if (!/abyss-root-redirect/.test(rootSrc)) console.warn('AVISO: index.html no tiene el bloque abyss-root-redirect.');
  if (/<meta[^>]+name="robots"[^>]+noindex/i.test(rootSrc)) console.warn('AVISO: index.html (raíz) tiene noindex.');
  if (!/<link rel="canonical"/i.test(rootSrc)) console.warn('AVISO: index.html no tiene <link rel="canonical">.');
}

/* ---------- Shared Helpers ---------- */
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
  return fold(str).replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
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
function fmtNum(n, lang) {
  const sep = metaOf(lang).thousandsSep ?? ',';
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, sep);
}

const ZONE_ORDER = ['mesopelagic', 'upper-bathypelagic', 'lower-bathypelagic', 'abyssal', 'hadal'];
const ZONE_CONFIG = {
  'mesopelagic': { key: 'mesopelagic', labelKey: 'mesopelagic', descriptionKey: 'zoneMesoText', min: 200, max: 1000 },
  'upper-bathypelagic': { key: 'upper-bathypelagic', labelKey: 'upperBathypelagic', descriptionKey: 'zoneUpperText', min: 1000, max: 2500 },
  'lower-bathypelagic': { key: 'lower-bathypelagic', labelKey: 'lowerBathypelagic', descriptionKey: 'zoneLowerText', min: 2500, max: 4000 },
  'abyssal': { key: 'abyssal', labelKey: 'abyssal', descriptionKey: 'zoneAbyssalText', min: 4000, max: 6000 },
  'hadal': { key: 'hadal', labelKey: 'hadal', descriptionKey: 'zoneHadalText', min: 6000, max: 10900, approxMax: true }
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
function zoneSlug(zKey, lang) {
  const zs = metaOf(lang).seo && metaOf(lang).seo.zoneSlugs;
  return (zs && zs[zKey]) || zKey;
}
function zoneDepth(zc, lang) {
  const maxStr = (zc.approxMax ? '≈ ' : '') + fmtNum(zc.max, lang);
  return `${fmtNum(zc.min, lang)} – ${maxStr} m`;
}

function rawOwnField(item, field, lang) {
  const nested = item.i18n && item.i18n[lang];
  let v = '';
  switch (field) {
    case 'name':
      v = lang === 'es' ? (item.nombre || item.name_es || (nested && nested.name))
        : (lang === 'en' ? (item.name || item.name_en || (nested && nested.name))
          : (item[`name_${lang}`] || item[`nombre_${lang}`] || (nested && nested.name)));
      return isBlankName(v) ? '' : String(v).trim();
    case 'notes':
      v = item[`notes_${lang}`] || (nested && nested.notes);
      return isBlankName(v) ? '' : String(v).trim();
    case 'habitat':
      v = lang === 'es' ? item.habitat : (lang === 'en' ? item.habitat_en : (item[`habitat_${lang}`] || (nested && nested.habitat)));
      return String(v || '').trim();
    case 'diet':
      v = lang === 'es' ? (item.dieta || item.diet) : (lang === 'en' ? item.diet_en : (item[`diet_${lang}`] || item[`dieta_${lang}`] || (nested && nested.diet)));
      return String(v || '').trim();
    case 'distribution':
      v = lang === 'es' ? (item.distribucion || item.distribution) : (lang === 'en' ? (item.distribucion_en || item.distribution_en) : (item[`distribucion_${lang}`] || item[`distribution_${lang}`] || (nested && nested.distribution)));
      return String(v || '').trim();
    case 'depth':
      v = lang === 'es' ? (item.depth || item.profundidad) : (lang === 'en' ? item.depth_en : (item[`depth_${lang}`] || (nested && nested.depth)));
      return String(v || '').trim();
    default:
      return '';
  }
}

function speciesFieldWithFallback(item, field, lang) {
  for (const c of fallbackChain(lang)) {
    const val = rawOwnField(item, field, c);
    if (val) return val;
  }
  if (field === 'diet') return String(item.diet || '').trim();
  if (field === 'distribution') return String(item.distribution || '').trim();
  if (field === 'depth') return String(item.depth || '').trim();
  return '';
}

function ownCommonName(item, lang) { return rawOwnField(item, 'name', lang); }
function commonName(item, lang) { return speciesFieldWithFallback(item, 'name', lang) || item.latin || ''; }
function otherCommonName(item, lang) {
  for (const c of fallbackChain(lang)) {
    if (c === lang) continue;
    const v = ownCommonName(item, c);
    if (v) return v;
  }
  return '';
}

const slugMaps = {};
function buildSlugMap(lang) {
  const latinSlug = (it) => slugify(it.latin || it.nombre || it.name || it.id);
  const base = speciesList.map((it) => {
    if (lang === 'lt') return latinSlug(it);
    const own = ownCommonName(it, lang);
    return (own ? slugify(own) : '') || latinSlug(it);
  });
  const count = {};
  base.forEach((b) => { count[b] = (count[b] || 0) + 1; });
  const used = new Set();
  const map = new Map();
  speciesList.forEach((it, i) => {
    let slug = base[i];
    if (count[slug] > 1 && latinSlug(it) !== slug) slug = `${slug}-${latinSlug(it)}`;
    let out = slug, n = 2;
    while (used.has(out)) out = `${slug}-${n++}`;
    used.add(out);
    map.set(it, out);
  });
  return map;
}
function speciesSlug(item, lang = 'lt') {
  if (!slugMaps[lang]) slugMaps[lang] = buildSlugMap(lang);
  return slugMaps[lang].get(item) || slugify(item.latin || item.nombre || item.name || item.id);
}

function nameWithLatin(item, lang) {
  const own = capitalize(ownCommonName(item, lang));
  const latin = capitalize(item.latin || '');
  if (!latin) return own;
  return own && own.toLowerCase() !== latin.toLowerCase() ? `${own} (${latin})` : latin;
}
function genusOf(item) {
  const g = String(item.latin || '').trim().split(/\s+/)[0] || '';
  return /^[A-Za-z-]{3,}$/.test(g) ? capitalize(g) : '';
}

const TAXON_RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus'];
function parentTaxonChain(item) {
  const parts = taxonomyParts(item);
  let node = null;
  for (let i = 0; i < Math.min(parts.length, TAXON_RANKS.length); i++) {
    if (!parts[i]) continue;
    if (TAXON_RANKS[i] === 'kingdom' || TAXON_RANKS[i] === 'phylum') continue;
    const next = { '@type': 'Taxon', name: capitalize(parts[i]), taxonRank: TAXON_RANKS[i] };
    if (node) next.parentTaxon = node;
    node = next;
  }
  return node;
}

function tx(lang, key, vars) {
  let t = null;
  for (const c of fallbackChain(lang)) {
    const val = translations[c] && translations[c][key];
    if (val != null && val !== '') { t = val; break; }
  }
  t = t == null ? '' : String(t);
  if (vars) for (const k of Object.keys(vars)) t = t.split(`{${k}}`).join(vars[k]);
  return t;
}
function speciesCountText(lang, n) { return tx(lang, n === 1 ? 'uiSpeciesOne' : 'uiSpeciesMany', { n }); }

function rowParticlesHtml(seed) {
  const h = (n) => { const x = Math.sin(127.1 * n + 311.7) * 43758.5453; return x - Math.floor(x); };
  let out = '<span class="suggestion-particles" aria-hidden="true">';
  for (let i = 0; i < 8; i++) {
    const k = seed * 8 + i;
    out += `<i style="--x:${(7 + h(k) * 86).toFixed(1)}%;--size:${(1 + h(k + 100) * 1.5).toFixed(2)}px;--delay:${(-h(k + 200) * 4).toFixed(2)}s;--duration:${(3.2 + h(k + 300) * 2.2).toFixed(2)}s;--drift:${((h(k + 400) - .5) * 22).toFixed(1)}px"></i>`;
  }
  return out + '</span>';
}
function speciesRowHtml(href, index, name, sub, opts = {}) {
  const nameCls = 'species-list-name' + (opts.nameLatin ? ' is-latin' : '');
  const subCls = 'species-list-latin' + (opts.subCommon ? ' is-common' : '');
  return `<a class="species-list-item" href="${escAttr(href)}" style="--i:${Math.min(index, 12)}">`
    + rowParticlesHtml(index)
    + `<span class="species-list-index">${String(index + 1).padStart(2, '0')}</span>`
    + `<span class="species-list-copy"><span class="${nameCls}">${escHtml(name)}</span>`
    + (sub ? `<span class="${subCls}">${escHtml(sub)}</span>` : '')
    + `</span><span class="species-list-arrow" aria-hidden="true">›</span></a>`;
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
  let raw = cleanPublicPath(item.img_specie || '').replace(/\\/g, '/');
  if (!raw) return '';
  if (!raw.includes('/')) raw = `public/species_galleries/${raw}`;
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
  const zName = zCfg ? tx(lang, zCfg.labelKey) : '';
  const prefix = own && latin && own.toLowerCase() !== latin.toLowerCase() ? `${own} (${latin})` : (own || latin);
  return zName
    ? tx(lang, 'seoSpeciesAlt', { name: prefix, zone: zName.toLowerCase() })
    : tx(lang, 'seoSpeciesAltNoZone', { name: prefix });
}

function collectionAltText(group, zoneKey, lang) {
  const zCfg = ZONE_CONFIG[zoneKey];
  const zName = zCfg ? tx(lang, zCfg.labelKey) : '';
  const names = group.items.slice(0, 4).map((it) => nameWithLatin(it, lang)).filter(Boolean).join(', ');
  if (zName) return tx(lang, 'seoCollectionAlt', { zone: zName.toLowerCase(), names });
  return tx(lang, 'seoCollectionAltShort', { names });
}

/* ---------- Template Transformer ---------- */
const rootHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

function translateHtmlAttributes(html, lang) {
  let out = html;
  const resolve = (key) => {
    for (const c of fallbackChain(lang)) {
      if (translations[c] && Object.prototype.hasOwnProperty.call(translations[c], key)) {
        const val = translations[c][key];
        if (val != null && val !== '') return val;
      }
    }
    return undefined;
  };

  for (const [dataAttr, targetAttr] of [
    ['data-i18n-placeholder', 'placeholder'],
    ['data-i18n-title', 'title'],
    ['data-i18n-aria-label', 'aria-label'],
    ['data-i18n-alt', 'alt']
  ]) {
    const reAttr = new RegExp(`<([a-z0-9-]+)\\b([^>]*${dataAttr}="([^"]+)"[^>]*)>`, 'gi');
    out = out.replace(reAttr, (full, tag, attrs, key) => {
      const raw = resolve(key);
      if (raw === undefined) return full;
      const val = escAttr(raw);
      const targetRe = new RegExp(`\\b${targetAttr}="[^"]*"`, 'i');
      const nextAttrs = targetRe.test(attrs)
        ? attrs.replace(targetRe, `${targetAttr}="${val}"`)
        : `${attrs} ${targetAttr}="${val}"`;
      return `<${tag}${nextAttrs}>`;
    });
  }

  out = out.replace(/<([a-z0-9-]+)\b([^>]*\bdata-i18n="([^"]+)"[^>]*)>([^<]*)<\/\1>/gi, (full, tag, attrs, key, _inner) => {
    const raw = resolve(key);
    if (raw === undefined) return full;
    return `<${tag}${attrs}>${escHtml(raw)}</${tag}>`;
  });

  return out;
}

function rewriteRelativePaths(html, depth) {
  const prefix = '../'.repeat(depth);
  if (!prefix) return html;
  return html.replace(
    /(<[a-z][a-z0-9-]*\b[^>]*?\s(?:href|src|poster|data-src)=")(?![a-z][a-z0-9+.-]*:|\/|#|\.\.\/|\{|")([^"]+)"/gi,
    (_m, before, url) => `${before}${prefix}${url.replace(/^\.\//, '')}"`
  );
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
      out = out.replace(/(<div class="arc-article-body">)(<\/div>)/i, (_m, open, close) => open + innerHtml + close);
      continue;
    }
    const re = new RegExp(`(<[a-z0-9-]+\\b[^>]*id="${elId}"[^>]*>)([\\s\\S]*?)(<\\/[a-z0-9-]+>)`, 'i');
    out = out.replace(re, (_m, open, _old, close) => open + innerHtml + close);
  }
  return out;
}

function replaceHeadBlock(html, meta) {
  let out = html.replace(/<html lang="[^"]*">/, () => `<html lang="${meta.lang}">`);
  out = out.replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escHtml(meta.title)}</title>`);
  out = out.replace(/<meta name="description"[\s\S]*?>/, () => `<meta name="description" content="${escAttr(meta.description)}">`);
  out = out.replace(/<meta name="keywords"[\s\S]*?>/, () => `<meta name="keywords" content="${escAttr(meta.keywords)}">`);
  out = out.replace(/<meta name="robots"[^>]*>/, () => `<meta name="robots" content="${escAttr(meta.robots)}">`);
  out = out.replace(/<link rel="canonical"[^>]*>/, () => `<link rel="canonical" href="${escAttr(meta.canonical)}">`);

  out = out.replace(/\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '');
  const alts = meta.alternates || {};
  const altLines = [];
  for (const code of LANG_CODES) {
    if (alts[code]) altLines.push(`\n  <link rel="alternate" hreflang="${escAttr(code)}" href="${escAttr(alts[code])}">`);
  }
  if (meta.altLt) altLines.push(`\n  <link rel="alternate" hreflang="la" href="${escAttr(meta.altLt)}">`);
  const xDef = xDefaultFromMap(alts);
  if (xDef && Object.keys(alts).length > 1) {
    altLines.push(`\n  <link rel="alternate" hreflang="x-default" href="${escAttr(xDef)}">`);
  }
  if (meta.routeMeta) altLines.push(`\n  ${meta.routeMeta}`);
  out = out.replace(/(<link rel="canonical"[^>]*>)/, (tag) => tag + altLines.join(''));

  out = out.replace(/<meta property="og:site_name"[^>]*>/, () => `<meta property="og:site_name" content="ABYSSDB">`);
  out = out.replace(/<meta property="og:url"[^>]*>/, () => `<meta property="og:url" content="${escAttr(meta.canonical)}">`);
  out = out.replace(/<meta property="og:type"[^>]*>/, () => `<meta property="og:type" content="${escAttr(meta.ogType || 'website')}">`);
  const primaryLocale = metaOf(meta.lang).locale || meta.lang;
  const altLocales = LANG_CODES.filter((c) => c !== meta.lang).map((c) => metaOf(c).locale).filter(Boolean);
  out = out.replace(/<meta property="og:locale"[^>]*>/, () => `<meta property="og:locale" content="${escAttr(primaryLocale)}">`);
  out = out.replace(/\s*<meta property="og:locale:alternate"[^>]*>/g, () =>
    altLocales.map((loc) => `\n  <meta property="og:locale:alternate" content="${escAttr(loc)}">`).join('')
  );
  out = out.replace(/<meta property="og:title"[^>]*>/, () => `<meta property="og:title" content="${escAttr(meta.title)}">`);
  out = out.replace(/<meta property="og:description"[\s\S]*?>/, () => `<meta property="og:description" content="${escAttr(meta.description)}">`);
  out = out.replace(/<meta property="og:image"[^>]*>/, () => `<meta property="og:image" content="${escAttr(meta.image)}">`);
  out = out.replace(/<meta property="og:image:alt"[^>]*>/, () => `<meta property="og:image:alt" content="${escAttr(meta.imageAlt)}">`);
  if (meta.image !== DEFAULT_OG_IMAGE) {
    out = out.replace(/\s*<meta property="og:image:width"[^>]*>/, '');
    out = out.replace(/\s*<meta property="og:image:height"[^>]*>/, '');
  }
  out = out.replace(/<meta name="twitter:card"[^>]*>/, () => `<meta name="twitter:card" content="${escAttr(meta.twitterCard || 'summary')}">`);
  out = out.replace(/<meta name="twitter:title"[^>]*>/, () => `<meta name="twitter:title" content="${escAttr(meta.title)}">`);
  out = out.replace(/<meta name="twitter:description"[\s\S]*?>/, () => `<meta name="twitter:description" content="${escAttr(meta.description)}">`);
  out = out.replace(/<meta name="twitter:image"[^>]*>/, () => `<meta name="twitter:image" content="${escAttr(meta.image)}">`);
  out = out.replace(/<meta name="twitter:image:alt"[^>]*>/, () => `<meta name="twitter:image:alt" content="${escAttr(meta.imageAlt)}">`);

  out = out.replace(
    /<script type="application\/ld\+json" id="abyss-ld-json">[\s\S]*?<\/script>/,
    () => `<script type="application/ld+json" id="abyss-ld-json">\n  ${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}\n  </script>`
  );
  if (!out.includes('id="abyss-ld-json"')) {
    out = out.replace('</head>', () => `  <script type="application/ld+json" id="abyss-ld-json">${JSON.stringify(meta.jsonLd).replace(/</g, '\\u003c')}</script>\n</head>`);
  }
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

function pageFile(url) {
  return path.join(ROOT, url.slice(SITE_ORIGIN.length), 'index.html');
}

function seoNavHtml(lang, prefix, meta) {
  const base = seoBase(lang);
  const links = [
    [`${prefix}${base}`, 'ABYSSDB'],
    [`${prefix}${base}${seoSeg(lang, 'species')}/`, tx(lang, 'speciesIndexTitle') || tx(lang, 'species')],
    ...ZONE_ORDER.map((key) => [`${prefix}${base}${seoSeg(lang, 'zones')}/${zoneSlug(key, lang)}/`, tx(lang, ZONE_CONFIG[key].labelKey)]),
    [`${prefix}lt/species/`, tx(lang, 'seoLatinLabel') || 'Scientific names (Latin)'],
    [`${prefix}${base}${seoSeg(lang, 'archive')}/`, tx(lang, 'archiveTitle')],
    [`${prefix}${base}${seoSeg(lang, 'about')}/`, tx(lang, 'aboutTitle')]
  ].filter(([, text]) => text);

  const items = links.map(([href, text]) => `<li><a href="${escAttr(href)}">${escHtml(text)}</a></li>`);
  const alts = meta.alternates || {};
  for (const other of LANG_CODES) {
    if (other === lang || !alts[other]) continue;
    const otherTitle = (translations[other] && translations[other].pageTitle) || metaOf(other).name;
    items.push(`<li><a href="${escAttr(alts[other])}" hreflang="${escAttr(other)}" lang="${escAttr(other)}">${escHtml(otherTitle)}</a></li>`);
  }
  const hide = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0';
  return `<nav class="seo-nav" aria-label="${escAttr(tx(lang, 'mainMenu') || 'ABYSSDB')}" style="${hide}"><ul>${items.join('')}</ul></nav>\n`;
}

function buildNoScriptNav(uiLang, prefix) {
  const base = seoBase(uiLang);
  const items = [];
  for (const other of LANG_CODES) {
    if (other === uiLang) continue;
    items.push(`        <li><a href="${prefix}${seoBase(other)}">ABYSSDB (${escHtml(metaOf(other).name)})</a></li>`);
  }
  items.push(`        <li><a href="${prefix}${base}${seoSeg(uiLang, 'species')}/">${escHtml(tx(uiLang, 'speciesIndexTitle') || tx(uiLang, 'species'))}</a></li>`);
  for (const key of ZONE_ORDER) {
    items.push(`        <li><a href="${prefix}${base}${seoSeg(uiLang, 'zones')}/${zoneSlug(key, uiLang)}/">${escHtml(tx(uiLang, ZONE_CONFIG[key].labelKey))}</a></li>`);
  }
  items.push(`        <li><a href="${prefix}${base}${seoSeg(uiLang, 'archive')}/">${escHtml(tx(uiLang, 'archiveTitle'))}</a></li>`);
  items.push(`        <li><a href="${prefix}${base}${seoSeg(uiLang, 'about')}/">${escHtml(tx(uiLang, 'aboutTitle'))}</a></li>`);
  return `<noscript>\n    <nav aria-label="${escAttr(tx(uiLang, 'seoNoJsNavLabel') || 'Navigation')}">\n      <ul>\n${items.join('\n')}\n      </ul>\n    </nav>\n  </noscript>`;
}

function writePage(relOutPath, config) {
  const depth = relOutPath.split('/').length - 1;
  const prefix = '../'.repeat(depth);
  const uiLang = config.uiLang || config.lang;
  let html = translateHtmlAttributes(rootHtml, uiLang);
  html = setActiveView(html, config.view, config.preRendered || {});
  if (config.view === 'zone') html = html.replace(/(<div class="species-grid" id="zoneSpeciesGrid")(?![^>]*data-density)/, '$1 data-density="comfortable"');
  html = replaceHeadBlock(html, config.meta);
  html = html.replace(/\s*<!-- abyss-root-redirect -->[\s\S]*?<!-- \/abyss-root-redirect -->/, '');
  html = rewriteRelativePaths(html, depth);
  if (html.includes('</body>')) html = html.replace('</body>', () => seoNavHtml(uiLang, prefix, config.meta) + '</body>');
  html = html.replace(/<noscript>\s*<nav\b[\s\S]*?<\/nav>\s*<\/noscript>/i, () => buildNoScriptNav(uiLang, prefix));
  const fullOut = path.join(ROOT, relOutPath);
  fs.mkdirSync(path.dirname(fullOut), { recursive: true });
  fs.writeFileSync(fullOut, html, 'utf8');
  if (written.has(relOutPath)) console.warn(`AVISO: dos contenidos generan ${relOutPath} (slug repetido).`);
  written.add(relOutPath);
}

/* ---------- Sitemap & Page Definitions ---------- */
const sitemapEntries = [];
const written = new Set();

function registerSitemap(pathsByLang, ltPath = null) {
  const alternates = {};
  for (const [code, p] of Object.entries(pathsByLang)) {
    if (p) alternates[code] = `${SITE_ORIGIN}${p}`;
  }
  const lt = ltPath ? `${SITE_ORIGIN}${ltPath}` : null;
  for (const code of Object.keys(alternates)) {
    sitemapEntries.push({ loc: alternates[code], alternates, lt });
  }
  if (lt) {
    sitemapEntries.push({ loc: lt, alternates, lt });
  }
}

/* 1) Home per language */
const homeAlternates = {};
const homePaths = {};
for (const lang of LANG_CODES) {
  homePaths[lang] = seoUrlPath(lang);
  homeAlternates[lang] = `${SITE_ORIGIN}${homePaths[lang]}`;
}
registerSitemap(homePaths);

for (const lang of LANG_CODES) {
  const canonical = homeAlternates[lang];
  const title = tx(lang, 'pageTitle');
  const description = tx(lang, 'metaDescription');
  writePage(`${seoBase(lang)}index.html`, {
    lang,
    view: 'info',
    meta: {
      lang,
      title,
      description,
      keywords: tx(lang, 'seoIndexKeywords') || 'abyssal fish encyclopedia, deep-sea fish',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      alternates: homeAlternates,
      routeMeta: `<meta name="abyss-route" data-view="info" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE,
      imageAlt: title,
      twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`,
            name: 'ABYSSDB', alternateName: ['AbyssDB', 'Fondo abisal', 'Abyssal Depth'], url: `${SITE_ORIGIN}/`,
            description, inLanguage: LANG_CODES,
            ...(SAME_AS.length ? { sameAs: SAME_AS } : {})
          },
          {
            '@type': 'WebPage', '@id': canonical,
            url: canonical, name: title,
            description, inLanguage: lang,
            isPartOf: { '@id': `${SITE_ORIGIN}/#website` }
          }
        ]
      }
    }
  });
}

/* 2) Zones & Collections */
for (const zKey of ZONE_ORDER) {
  const zc = ZONE_CONFIG[zKey];
  const matching = speciesList.filter((s) => normalizeZone(s.zone) === zKey);
  const groups = groupSpeciesByImage(matching);
  const hasSpecies = matching.length > 0;

  const zonePaths = {};
  const zoneAlternates = {};
  for (const lg of LANG_CODES) {
    zonePaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'zones')}/${zoneSlug(zKey, lg)}/`);
    zoneAlternates[lg] = `${SITE_ORIGIN}${zonePaths[lg]}`;
  }
  if (hasSpecies) registerSitemap(zonePaths);

  for (const lang of LANG_CODES) {
    const zLabel = tx(lang, zc.labelKey) || zKey;
    const zDesc = tx(lang, zc.descriptionKey) || '';
    const depthTxt = zoneDepth(zc, lang);
    const prefix = '../'.repeat(3);
    const title = tx(lang, 'seoZoneTitle', { zone: zLabel, depth: depthTxt }) || `${zLabel} (${depthTxt}) | ABYSSDB`;
    const description = truncateDesc(
      tx(lang, 'seoZoneDesc', { count: speciesCountText(lang, matching.length), zone: zLabel.toLowerCase(), depth: depthTxt }) || zDesc
    );
    const canonical = zoneAlternates[lang];

    const gridHtml = hasSpecies
      ? groups.map((g, gi) => {
          const cSlug = collectionSlug(g);
          const imgPath = cleanPublicPath(g.image);
          const firstSpHref = `${prefix}${seoBase(lang)}${seoSeg(lang, 'species')}/${speciesSlug(g.items[0], lang)}/`;
          const targetHref = imgPath
            ? `${prefix}${seoBase(lang)}${seoSeg(lang, 'zones')}/${zoneSlug(zKey, lang)}/${cSlug}/`
            : firstSpHref;
          const rows = g.items.map((sp, si) => {
            const spHref = `${prefix}${seoBase(lang)}${seoSeg(lang, 'species')}/${speciesSlug(sp, lang)}/`;
            return speciesRowHtml(spHref, si, capitalize(commonName(sp, lang)), capitalize(sp.latin));
          }).join('');
          const headNames = g.items.slice(0, 2).map((it) => capitalize(ownCommonName(it, lang) || it.latin || '')).filter(Boolean).join(' · ');
          const visual = imgPath
            ? `<img src="${escAttr(prefix + imgPath)}" alt="${escAttr(collectionAltText(g, zKey, lang))}" loading="${gi < 3 ? 'eager' : 'lazy'}" decoding="async">`
            : '<span class="species-image-placeholder" aria-hidden="true"></span>';
          const listId = `species-collection-list-${gi + 1}`;
          const headLabel = tx(lang, 'uiSpeciesHeading') || headNames;
          return `<article class="species-collection-card sc-reveal" style="--i:${Math.min(gi, 12)}"><a class="species-collection-visual" href="${escAttr(targetHref)}"${imgPath ? '' : ` aria-label="${escAttr(headNames)}"`}>${visual}</a>`
            + `<div class="species-collection-body"><a class="species-collection-heading" style="text-decoration:none" href="${escAttr(targetHref)}" aria-controls="${listId}"><strong>${escHtml(headLabel)}</strong><span class="species-collection-count">${escHtml(speciesCountText(lang, g.items.length))}</span><span class="species-collection-chevron" aria-hidden="true">⌄</span></a>`
            + `<div class="species-collection-list" id="${listId}" aria-hidden="true">${rows}</div></div></article>`;
        }).join('')
      : `<p class="species-empty">${escHtml(tx(lang, 'uiZoneEmpty'))}</p>`;

    writePage(`${seoBase(lang)}${seoSeg(lang, 'zones')}/${zoneSlug(zKey, lang)}/index.html`, {
      lang,
      view: 'zone',
      preRendered: {
        zoneKicker: escHtml(tx(lang, 'uiDepthZone')),
        zoneTitle: escHtml(zLabel),
        zoneDescription: escHtml(zDesc),
        zoneSpeciesCount: escHtml(tx(lang, matching.length === 1 ? 'uiRegisteredOne' : 'uiRegisteredMany', { n: matching.length })),
        zoneSpeciesGrid: gridHtml
      },
      meta: {
        lang, title, description,
        keywords: [tx(lang, 'seoZoneKeywords', { zone: zLabel.toLowerCase() }), ...matching.slice(0, 40).map((sp) => sp.latin)].filter(Boolean).join(', '),
        robots: hasSpecies ? 'index, follow, max-image-preview:large' : 'noindex, follow',
        canonical,
        alternates: zoneAlternates,
        routeMeta: `<meta name="abyss-route" data-view="zone" data-lang="${lang}" data-zone="${zKey}">`,
        image: DEFAULT_OG_IMAGE,
        imageAlt: title,
        twitterCard: 'summary',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
            ...(hasSpecies ? [{
              '@type': 'ItemList', numberOfItems: matching.length,
              itemListElement: matching.map((sp, i) => ({
                '@type': 'ListItem', position: i + 1,
                url: `${SITE_ORIGIN}${seoUrlPath(lang, `${seoSeg(lang, 'species')}/${speciesSlug(sp, lang)}/`)}`,
                name: capitalize(sp.latin || commonName(sp, lang)),
                ...(ownCommonName(sp, lang) ? { alternateName: capitalize(ownCommonName(sp, lang)) } : {})
              }))
            }] : []),
            breadcrumbSchema([{ name: 'ABYSSDB', url: homeAlternates[lang] }, { name: zLabel, url: canonical }])
          ]
        }
      }
    });

    /* Collections inside this zone */
    for (const g of groups) {
      if (!cleanPublicPath(g.image)) continue;
      const cSlug = collectionSlug(g);
      const cPaths = {};
      const cAlts = {};
      for (const lg of LANG_CODES) {
        cPaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'zones')}/${zoneSlug(zKey, lg)}/${cSlug}/`);
        cAlts[lg] = `${SITE_ORIGIN}${cPaths[lg]}`;
      }
      if (lang === DEFAULT_LANG) registerSitemap(cPaths);

      const cPrefix = '../'.repeat(4);
      const namesStr = g.items.slice(0, 4).map((it) => nameWithLatin(it, lang)).filter(Boolean).join(', ');
      const titleSuffix = tx(lang, 'seoCollectionTitleSuffix', { zone: zLabel.toLowerCase() }) || ` — ${zLabel} | ABYSSDB`;
      let titleNames = '';
      for (const it of g.items.slice(0, 3)) {
        const n = nameWithLatin(it, lang);
        if (!n) continue;
        const next = titleNames ? `${titleNames}, ${n}` : n;
        if (titleNames && (next + titleSuffix).length > 100) break;
        titleNames = next;
      }
      const cTitle = `${titleNames || tx(lang, 'seoCollectionTitleFallback') || 'Species plate'}${titleSuffix}`;
      const cDesc = truncateDesc(`${zLabel}: ${namesStr}.`);
      const cCanon = cAlts[lang];
      const imgRel = cleanPublicPath(g.image);
      const ogImg = `${SITE_ORIGIN}/${imgRel}`;

      const stem = imgRel.split('/').pop().replace(/\.[^.]+$/, '');
      const descEntry = collDescs.collections && collDescs.collections[stem];
      let descParas = [];
      for (const c of fallbackChain(lang)) {
        const ov = trContent[c] && trContent[c].collections && trContent[c].collections.items && trContent[c].collections.items[stem];
        const raw = (ov && ov.length) ? ov : (descEntry && descEntry[c]);
        if (raw && raw.length) { descParas = Array.isArray(raw) ? raw : [String(raw)]; break; }
      }
      const descText = descParas.join(' ');

      const listHtml = g.items.map((sp, si) => {
        const spHref = `${cPrefix}${seoBase(lang)}${seoSeg(lang, 'species')}/${speciesSlug(sp, lang)}/`;
        return speciesRowHtml(spHref, si, capitalize(commonName(sp, lang)), capitalize(sp.latin));
      }).join('');

      const collHtml = `<article class="species-collection-detail-card"><div class="species-collection-detail-media"><img src="${escAttr(cPrefix + imgRel)}" alt="${escAttr(collectionAltText(g, zKey, lang))}" decoding="async"></div><div class="species-collection-detail-copy"><div class="species-collection-detail-heading"><strong>${escHtml(tx(lang, 'uiSpeciesIncluded'))}</strong><span>${escHtml(speciesCountText(lang, g.items.length))}</span></div><div class="species-collection-detail-list">${listHtml}</div><span class="species-collection-detail-more" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"></path></svg></span></div></article>`;

      writePage(`${seoBase(lang)}${seoSeg(lang, 'zones')}/${zoneSlug(zKey, lang)}/${cSlug}/index.html`, {
        lang,
        view: 'collection-detail',
        preRendered: {
          collectionDetailKicker: escHtml(tx(lang, 'uiSpeciesCollection')),
          collectionDetailTitle: escHtml(zLabel),
          collectionDetailContent: collHtml
        },
        meta: {
          lang, title: cTitle, description: cDesc,
          keywords: [zLabel, ...g.items.map((it) => it.latin), ...g.items.map((it) => ownCommonName(it, lang)), tx(lang, 'seoCollectionKeywords')].filter(Boolean).join(', '),
          robots: 'index, follow, max-image-preview:large',
          canonical: cCanon,
          alternates: cAlts,
          routeMeta: `<meta name="abyss-route" data-view="collection-detail" data-lang="${lang}" data-zone="${zKey}" data-collection="${cSlug}">`,
          image: ogImg,
          imageAlt: collectionAltText(g, zKey, lang),
          twitterCard: 'summary_large_image',
          jsonLd: {
            '@context': 'https://schema.org',
            '@graph': [
              { '@type': 'CollectionPage', '@id': cCanon, url: cCanon, name: cTitle, description: cDesc, ...(descText ? { text: descText } : {}), inLanguage: lang, image: ogImg, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
              breadcrumbSchema([
                { name: 'ABYSSDB', url: homeAlternates[lang] },
                { name: zLabel, url: zoneAlternates[lang] },
                { name: cTitle.split(' | ')[0], url: cCanon }
              ])
            ]
          }
        }
      });
    }
  }
}

/* 3) Species Index per language */
const indexPaths = {};
const indexAlternates = {};
for (const lg of LANG_CODES) {
  indexPaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'species')}/`);
  indexAlternates[lg] = `${SITE_ORIGIN}${indexPaths[lg]}`;
}
registerSitemap(indexPaths, '/lt/species/');

for (const lang of LANG_CODES) {
  const prefix = '../'.repeat(2);
  const NONAME = '-';
  const noNameLabel = tx(lang, 'speciesNoName') || 'No common name';
  const collator = new Intl.Collator(metaOf(lang).intl || lang, { sensitivity: 'base', numeric: true });
  const letterOf = (text) => {
    const c = fold(text).charAt(0).toUpperCase();
    return /[A-Z]/.test(c) ? c : '0-9';
  };
  const entries = speciesList.map((sp) => {
    const own = ownCommonName(sp, lang);
    const latin = capitalize(sp.latin || '');
    const common = capitalize(commonName(sp, lang));
    return {
      sp, latin, common, noName: !own && !!latin,
      alt: capitalize(own || otherCommonName(sp, lang)),
      key: common || latin
    };
  });
  entries.sort((a, b) => {
    if (a.noName !== b.noName) return a.noName ? 1 : -1;
    if (a.noName) return collator.compare(a.latin, b.latin);
    return collator.compare(a.key, b.key) || collator.compare(a.latin, b.latin);
  });
  const groups = [];
  const groupMap = Object.create(null);
  entries.forEach((e) => {
    const letter = e.noName ? NONAME : letterOf(e.key);
    if (!groupMap[letter]) { groupMap[letter] = { letter, entries: [] }; groups.push(groupMap[letter]); }
    groupMap[letter].entries.push(e);
  });
  let counter = 0;
  const listHtml = groups.map((g) => {
    const heading = g.letter === NONAME
      ? `<h2 class="species-index-letter is-noname"><span>${escHtml(noNameLabel)}</span><i aria-hidden="true"></i><small>${g.entries.length}</small></h2>`
      : `<h2 class="species-index-letter"><span>${escHtml(g.letter)}</span><i aria-hidden="true"></i><small>${g.entries.length}</small></h2>`;
    const rows = g.entries.map((e) => {
      const href = `${prefix}${seoBase(lang)}${seoSeg(lang, 'species')}/${speciesSlug(e.sp, lang)}/`;
      const row = e.noName
        ? speciesRowHtml(href, counter, (e.latin || e.common).toUpperCase(), e.alt, { nameLatin: true, subCommon: true })
        : speciesRowHtml(href, counter, (e.common || e.latin).toUpperCase(), e.latin);
      counter++;
      return row;
    }).join('');
    return `<section class="species-index-group" data-letter="${escAttr(g.letter)}">${heading}<div class="species-index-list">${rows}</div></section>`;
  }).join('');

  const alphaList = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')];
  if (groupMap['0-9']) alphaList.push('0-9');
  alphaList.push(NONAME);
  const lettersHtml = alphaList.map((letter) => {
    const cls = [letter === '#' ? 'is-current' : '', letter === NONAME ? 'is-noname' : ''].filter(Boolean).join(' ');
    const attrs = `type="button" data-letter="${escAttr(letter)}"${cls ? ` class="${cls}"` : ''}`;
    if (letter === '#') return `<button ${attrs} aria-label="${escAttr((tx(lang, 'familyAll') || '#') + ' · ' + entries.length)}">#</button>`;
    const n = groupMap[letter] ? groupMap[letter].entries.length : 0;
    if (letter === NONAME) return n
      ? `<button ${attrs} title="${escAttr(noNameLabel)}" aria-label="${escAttr(noNameLabel + ' · ' + n)}">${NONAME}</button>`
      : `<button ${attrs} title="${escAttr(noNameLabel)}" disabled>${NONAME}</button>`;
    return n ? `<button ${attrs} aria-label="${letter} · ${n}">${letter}</button>` : `<button ${attrs} disabled>${letter}</button>`;
  }).join('');

  const title = tx(lang, 'seoIndexTitle') || `${tx(lang, 'speciesIndexTitle')} (${speciesList.length}) | ABYSSDB`;
  const description = tx(lang, 'seoIndexDesc') || tx(lang, 'speciesIndexLead');
  const canonical = indexAlternates[lang];

  writePage(`${seoBase(lang)}${seoSeg(lang, 'species')}/index.html`, {
    lang,
    view: 'species-index',
    preRendered: {
      speciesIndexCount: escHtml(tx(lang, 'speciesCountMany', { n: speciesList.length })),
      speciesLetters: lettersHtml,
      speciesIndexList: listHtml
    },
    meta: {
      lang, title, description,
      keywords: tx(lang, 'seoIndexKeywords') || 'deep-sea species index, scientific fish names',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      alternates: indexAlternates,
      altLt: `${SITE_ORIGIN}/lt/species/`,
      routeMeta: `<meta name="abyss-route" data-view="species-index" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE,
      imageAlt: title,
      twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
          breadcrumbSchema([{ name: 'ABYSSDB', url: homeAlternates[lang] }, { name: tx(lang, 'speciesIndexTitle') || 'Species', url: canonical }])
        ]
      }
    }
  });
}

/* 4) Individual Species Profiles per language + /lt/ */
for (const sp of speciesList) {
  const sSlug = speciesSlug(sp, 'lt');
  const hasLt = !!(sp.latin && !isBlankName(sp.latin));
  const pathLt = hasLt ? `/lt/species/${sSlug}/` : null;

  const spPaths = {};
  const spAlts = {};
  for (const lg of LANG_CODES) {
    spPaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'species')}/${speciesSlug(sp, lg)}/`);
    spAlts[lg] = `${SITE_ORIGIN}${spPaths[lg]}`;
  }
  registerSitemap(spPaths, pathLt);

  const zKey = normalizeZone(sp.zone);
  const zc = ZONE_CONFIG[zKey];
  const spImgRel = existingSpeciesImage(sp) || cleanPublicPath(sp.image);
  const ogImg = spImgRel ? `${SITE_ORIGIN}/${spImgRel}` : DEFAULT_OG_IMAGE;

  for (const lang of LANG_CODES) {
    const prefix = '../'.repeat(3);
    const own = capitalize(ownCommonName(sp, lang));
    const other = capitalize(otherCommonName(sp, lang));
    const latin = capitalize(sp.latin || '');
    const fam = capitalize(familyNameOf(sp));
    const zName = zc ? tx(lang, zc.labelKey) : '';
    const displayName = own && own.toLowerCase() !== latin.toLowerCase() ? `${own} (${latin})` : latin;
    const notes = speciesFieldWithFallback(sp, 'notes', lang);
    const dist = speciesFieldWithFallback(sp, 'distribution', lang);
    const habitat = speciesFieldWithFallback(sp, 'habitat', lang);
    const diet = speciesFieldWithFallback(sp, 'diet', lang);
    const depthTxt = speciesFieldWithFallback(sp, 'depth', lang);

    const notesOwn = rawOwnField(sp, 'notes', lang);
    const distOwn = rawOwnField(sp, 'distribution', lang);
    const extraFacts = (notesOwn || distOwn) ? '' : [
      sp.length ? `${tx(lang, 'uiLength')}: ${sp.length}` : '',
      sp.IUCN ? `IUCN: ${sp.IUCN}` : ''
    ].filter(Boolean).join('. ');
    const title = `${displayName} | ${tx(lang, 'uiSpeciesProfile') || 'ABYSSDB'} — ABYSSDB`;
    const description = truncateDesc(
      (notesOwn || distOwn || extraFacts)
        ? `${displayName}${zName ? ' · ' + zName : ''}${depthTxt ? ' (' + depthTxt + ')' : ''}. ${notesOwn || distOwn || extraFacts}`
        : tx(lang, 'seoSpeciesDescFallback', { name: own || latin, latin }),
      160
    );
    const canonical = spAlts[lang];
    const altText = speciesAltText(sp, lang);

    const sameFamLinks = speciesList
      .filter((o) => o !== sp && familyNameOf(o) && familyNameOf(o) === familyNameOf(sp))
      .slice(0, 8)
      .map((o) => `<a href="${escAttr(`${prefix}${seoBase(lang)}${seoSeg(lang, 'species')}/${speciesSlug(o, lang)}/`)}">${escHtml(capitalize(commonName(o, lang)))} (<em>${escHtml(capitalize(o.latin))}</em>)</a>`)
      .join(' · ');

    const zoneLink = zc ? `<a href="${escAttr(`${prefix}${seoBase(lang)}${seoSeg(lang, 'zones')}/${zoneSlug(zKey, lang)}/`)}">${escHtml(zName)}</a>` : escHtml(zName);

    const detailHtml = [
      `<article class="species-detail-card">`,
      `<div class="species-detail-media">${spImgRel ? `<img src="${escAttr(prefix + spImgRel)}" alt="${escAttr(altText)}" decoding="async">` : ''}</div>`,
      `<div class="species-detail-copy">`,
      `<div class="species-detail-head"><div class="species-detail-title-row"><p class="species-detail-latin">${escHtml(latin)}</p></div></div>`,
      `<div class="species-detail-meta">`,
      zName ? `<div class="species-meta-item"><span>${escHtml(tx(lang, 'uiZone') || 'Zone')}</span><strong>${zoneLink}</strong></div>` : '',
      depthTxt ? `<div class="species-meta-item"><span>${escHtml(tx(lang, 'uiDepth') || 'Depth')}</span><strong>${escHtml(depthTxt)}</strong></div>` : '',
      sp.length ? `<div class="species-meta-item"><span>${escHtml(tx(lang, 'uiLength') || 'Length')}</span><strong>${escHtml(sp.length)}</strong></div>` : '',
      sp.weight ? `<div class="species-meta-item"><span>${escHtml(tx(lang, 'uiWeight') || 'Weight')}</span><strong>${escHtml(sp.weight)}</strong></div>` : '',
      habitat ? `<div class="species-meta-item"><span>${escHtml(tx(lang, 'uiHabitat') || 'Habitat')}</span><strong>${escHtml(habitat)}</strong></div>` : '',
      diet ? `<div class="species-meta-item"><span>${escHtml(tx(lang, 'uiDiet') || 'Diet')}</span><strong>${escHtml(diet)}</strong></div>` : '',
      dist ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(lang, 'uiDistribution') || 'Distribution')}</span><strong>${escHtml(dist)}</strong></div>` : '',
      sp.IUCN ? `<div class="species-meta-item"><span>IUCN</span><strong>${escHtml(sp.IUCN)}</strong></div>` : '',
      sp.taxonomy ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(lang, 'uiTaxonomy') || 'Taxonomy')}</span><strong>${escHtml(sp.taxonomy)}</strong></div>` : '',
      notes && notes !== '-' ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(lang, 'uiNotes') || 'Notes')}</span><strong>${escHtml(notes)}</strong></div>` : '',
      sameFamLinks ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(lang, 'uiSameFamily') || fam)}</span><strong>${sameFamLinks}</strong></div>` : '',
      `</div></div></article>`
    ].join('');

    const alts = LANG_CODES.map((c) => capitalize(ownCommonName(sp, c))).filter((v, i, a) => v && !isBlankName(v) && a.indexOf(v) === i);
    const taxon = {
      '@type': 'Taxon',
      '@id': `${canonical}#taxon`,
      name: latin,
      taxonRank: 'species',
      url: canonical,
      mainEntityOfPage: canonical
    };
    if (alts.length) taxon.alternateName = alts.length === 1 ? alts[0] : alts;
    if (notesOwn) taxon.description = notesOwn;
    else if (distOwn) taxon.description = distOwn;
    if (spImgRel) taxon.image = ogImg;
    const chain = parentTaxonChain(sp);
    if (chain) taxon.parentTaxon = chain;
    else if (fam) taxon.parentTaxon = { '@type': 'Taxon', name: fam, taxonRank: 'family' };
    taxon.identifier = { '@type': 'PropertyValue', propertyID: 'scientificName', value: latin };

    const crumbs = [{ name: 'ABYSSDB', url: homeAlternates[lang] }];
    if (zc) crumbs.push({ name: zName, url: `${SITE_ORIGIN}${seoUrlPath(lang, `${seoSeg(lang, 'zones')}/${zoneSlug(zKey, lang)}/`)}` });
    crumbs.push({ name: displayName, url: canonical });

    writePage(`${seoBase(lang)}${seoSeg(lang, 'species')}/${speciesSlug(sp, lang)}/index.html`, {
      lang,
      view: 'species-detail',
      preRendered: {
        speciesDetailKicker: escHtml(tx(lang, 'uiSpeciesProfile')),
        speciesDetailTitle: escHtml(capitalize(commonName(sp, lang))),
        speciesDetailContent: detailHtml
      },
      meta: {
        lang, title, description,
        keywords: [latin, genusOf(sp), own, other, fam, tx(lang, 'seoSpeciesKeywords')].filter((v, i, a) => v && a.indexOf(v) === i).join(', '),
        robots: 'index, follow, max-image-preview:large',
        canonical,
        alternates: spAlts,
        altLt: pathLt ? `${SITE_ORIGIN}${pathLt}` : null,
        routeMeta: `<meta name="abyss-route" data-view="species-detail" data-lang="${lang}" data-species="${speciesSlug(sp, lang)}">`,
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
  }

  /* Latin version: /lt/species/<slug>/ */
  if (hasLt) {
    const ltUi = translations.en ? 'en' : DEFAULT_LANG;
    const prefix = '../'.repeat(3);
    const latin = capitalize(sp.latin);
    const fam = capitalize(familyNameOf(sp));
    const zName = zc ? tx(ltUi, zc.labelKey) : '';
    const notes = speciesFieldWithFallback(sp, 'notes', ltUi);
    const dist = speciesFieldWithFallback(sp, 'distribution', ltUi);
    const habitat = speciesFieldWithFallback(sp, 'habitat', ltUi);
    const diet = speciesFieldWithFallback(sp, 'diet', ltUi);
    const depthTxt = speciesFieldWithFallback(sp, 'depth', ltUi);
    const canonical = `${SITE_ORIGIN}${pathLt}`;
    const title = `${latin} | Scientific name — ABYSSDB`;
    const description = truncateDesc(`${latin}: deep-sea fish${fam ? ' of family ' + fam : ''}${zName ? ' in the ' + zName.toLowerCase() + ' zone' : ''}${depthTxt ? ' (' + depthTxt + ')' : ''}. ${notes || dist}`, 160);
    const altText = `${latin} — deep-sea fish${zName ? ' of the ' + zName.toLowerCase() + ' zone' : ''}`;
    const sameFamLinks = speciesList
      .filter((o) => o !== sp && o.latin && !isBlankName(o.latin) && familyNameOf(o) && familyNameOf(o) === familyNameOf(sp))
      .slice(0, 8)
      .map((o) => `<a href="${escAttr(`${prefix}lt/species/${speciesSlug(o)}/`)}"><em lang="la">${escHtml(capitalize(o.latin))}</em></a>`)
      .join(' · ');
    const zoneLink = zc ? `<a href="${escAttr(`${prefix}${seoBase(ltUi)}${seoSeg(ltUi, 'zones')}/${zoneSlug(zKey, ltUi)}/`)}">${escHtml(zName)}</a>` : escHtml(zName);
    const detailHtml = [
      `<article class="species-detail-card">`,
      `<div class="species-detail-media">${spImgRel ? `<img src="${escAttr(prefix + spImgRel)}" alt="${escAttr(altText)}" decoding="async">` : ''}</div>`,
      `<div class="species-detail-copy">`,
      `<div class="species-detail-head"><div class="species-detail-title-row"><p class="species-detail-latin" lang="la">${escHtml(latin)}</p></div></div>`,
      `<div class="species-detail-meta">`,
      zName ? `<div class="species-meta-item"><span>${escHtml(tx(ltUi, 'uiZone') || 'Zone')}</span><strong>${zoneLink}</strong></div>` : '',
      depthTxt ? `<div class="species-meta-item"><span>${escHtml(tx(ltUi, 'uiDepth') || 'Depth')}</span><strong>${escHtml(depthTxt)}</strong></div>` : '',
      sp.length ? `<div class="species-meta-item"><span>${escHtml(tx(ltUi, 'uiLength') || 'Length')}</span><strong>${escHtml(sp.length)}</strong></div>` : '',
      sp.weight ? `<div class="species-meta-item"><span>${escHtml(tx(ltUi, 'uiWeight') || 'Weight')}</span><strong>${escHtml(sp.weight)}</strong></div>` : '',
      habitat ? `<div class="species-meta-item"><span>${escHtml(tx(ltUi, 'uiHabitat') || 'Habitat')}</span><strong>${escHtml(habitat)}</strong></div>` : '',
      diet ? `<div class="species-meta-item"><span>${escHtml(tx(ltUi, 'uiDiet') || 'Diet')}</span><strong>${escHtml(diet)}</strong></div>` : '',
      dist ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(ltUi, 'uiDistribution') || 'Distribution')}</span><strong>${escHtml(dist)}</strong></div>` : '',
      sp.IUCN ? `<div class="species-meta-item"><span>IUCN</span><strong>${escHtml(sp.IUCN)}</strong></div>` : '',
      sp.taxonomy ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(ltUi, 'uiTaxonomy') || 'Taxonomy')}</span><strong>${escHtml(sp.taxonomy)}</strong></div>` : '',
      notes ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(ltUi, 'uiNotes') || 'Notes')}</span><strong>${escHtml(notes)}</strong></div>` : '',
      sameFamLinks ? `<div class="species-meta-item is-wide"><span>${escHtml(tx(ltUi, 'uiSameFamily') || fam)}</span><strong>${sameFamLinks}</strong></div>` : '',
      `</div></div></article>`
    ].join('');
    const taxon = {
      '@type': 'Taxon', '@id': `${canonical}#taxon`, name: latin, taxonRank: 'species',
      url: canonical, mainEntityOfPage: canonical,
      sameAs: Object.values(spAlts)
    };
    if (notes) taxon.description = notes;
    else if (dist) taxon.description = dist;
    if (spImgRel) taxon.image = ogImg;
    const chain = parentTaxonChain(sp);
    if (chain) taxon.parentTaxon = chain;
    else if (fam) taxon.parentTaxon = { '@type': 'Taxon', name: fam, taxonRank: 'family' };
    taxon.identifier = { '@type': 'PropertyValue', propertyID: 'scientificName', value: latin };
    const crumbs = [
      { name: 'ABYSSDB', url: homeAlternates[ltUi] },
      { name: 'Scientific names (Latin)', url: `${SITE_ORIGIN}/lt/species/` },
      { name: latin, url: canonical }
    ];
    writePage(`lt/species/${sSlug}/index.html`, {
      lang: ltUi, uiLang: ltUi,
      view: 'species-detail',
      preRendered: {
        speciesDetailKicker: escHtml(tx(ltUi, 'uiSpeciesProfile')),
        speciesDetailTitle: escHtml(latin),
        speciesDetailContent: detailHtml
      },
      meta: {
        lang: ltUi, title, description,
        keywords: [latin, genusOf(sp), fam, 'scientific name, nomina, deep-sea fish, abyssal fish'].filter((v, i, a) => v && a.indexOf(v) === i).join(', '),
        robots: 'index, follow, max-image-preview:large',
        canonical,
        alternates: spAlts,
        altLt: canonical,
        routeMeta: `<meta name="abyss-route" data-view="species-detail" data-lang="${ltUi}" data-names="latin" data-species="${sSlug}">`,
        image: ogImg,
        imageAlt: altText,
        twitterCard: spImgRel ? 'summary_large_image' : 'summary',
        jsonLd: {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description, inLanguage: 'la', isPartOf: { '@id': `${SITE_ORIGIN}/#website` }, mainEntity: { '@id': `${canonical}#taxon` } },
            taxon,
            breadcrumbSchema(crumbs)
          ]
        }
      }
    });
  }
}

/* 4b) Latin Species Index: /lt/species/ */
{
  const ltUi = translations.en ? 'en' : DEFAULT_LANG;
  const prefix = '../'.repeat(2);
  const collator = new Intl.Collator('la', { sensitivity: 'base' });
  const items = speciesList.filter((sp) => sp.latin && !isBlankName(sp.latin))
    .map((sp) => ({ sp, latin: capitalize(sp.latin) }))
    .sort((a, b) => collator.compare(a.latin, b.latin));
  const groups = [];
  const groupMap = Object.create(null);
  items.forEach((e) => {
    const letter = fold(e.latin).charAt(0).toUpperCase();
    if (!groupMap[letter]) { groupMap[letter] = { letter, entries: [] }; groups.push(groupMap[letter]); }
    groupMap[letter].entries.push(e);
  });
  let counter = 0;
  const listHtml = groups.map((g) => {
    const rows = g.entries.map((e) => speciesRowHtml(`${prefix}lt/species/${speciesSlug(e.sp)}/`, counter++, e.latin.toUpperCase(), '', { nameLatin: true })).join('');
    return `<section class="species-index-group" data-letter="${escAttr(g.letter)}"><h2 class="species-index-letter"><span>${escHtml(g.letter)}</span><i aria-hidden="true"></i><small>${g.entries.length}</small></h2><div class="species-index-list">${rows}</div></section>`;
  }).join('');
  const lettersHtml = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')].map((letter) => {
    const attrs = `type="button" data-letter="${escAttr(letter)}"${letter === '#' ? ' class="is-current"' : ''}`;
    if (letter === '#') return `<button ${attrs} aria-label="${escAttr((tx(ltUi, 'familyAll') || '#') + ' · ' + items.length)}">#</button>`;
    const n = groupMap[letter] ? groupMap[letter].entries.length : 0;
    return n ? `<button ${attrs} aria-label="${letter} · ${n}">${letter}</button>` : `<button ${attrs} disabled>${letter}</button>`;
  }).join('');
  const title = `Species in Latin (${items.length}) | Scientific names of deep-sea fish — ABYSSDB`;
  const description = `Alphabetical index of ${items.length} abyssal and deep-sea fish species by scientific (Latin) name.`;
  const canonical = `${SITE_ORIGIN}/lt/species/`;
  writePage('lt/species/index.html', {
    lang: ltUi, uiLang: ltUi,
    view: 'species-index',
    preRendered: {
      speciesIndexCount: escHtml(tx(ltUi, 'speciesCountMany', { n: items.length })),
      speciesLetters: lettersHtml,
      speciesIndexList: listHtml
    },
    meta: {
      lang: ltUi, title, description,
      keywords: ['scientific fish names, nomina piscium, deep-sea species index, abyssal fish list', ...items.slice(0, 60).map((e) => e.latin)].join(', '),
      robots: 'index, follow, max-image-preview:large',
      canonical,
      alternates: indexAlternates,
      altLt: canonical,
      routeMeta: `<meta name="abyss-route" data-view="species-index" data-lang="${ltUi}" data-names="latin">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: 'la', isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
          { '@type': 'ItemList', name: title, numberOfItems: items.length, itemListElement: items.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_ORIGIN}/lt/species/${speciesSlug(e.sp)}/`, name: e.latin })) },
          breadcrumbSchema([{ name: 'ABYSSDB', url: homeAlternates[ltUi] }, { name: 'Scientific names (Latin)', url: canonical }])
        ]
      }
    }
  });
}

/* 5) Archive Index & Entries */
function archiveSlug(entry, lang) {
  if (lang === 'en') return entry.slugEn || entry.id;
  if (entry[`slug_${lang}`]) return entry[`slug_${lang}`];
  return entry.id;
}
function archiveEntryText(entry, lang) {
  const out = {};
  const chain = fallbackChain(lang);
  for (let i = chain.length - 1; i >= 0; i--) {
    const c = chain[i];
    if (entry[c]) Object.assign(out, entry[c]);
    const ov = trContent[c] && trContent[c].archive && trContent[c].archive.entries && trContent[c].archive.entries[entry.id];
    if (ov) Object.assign(out, ov);
  }
  return out;
}
function hasOwnArchiveEntry(entry, lang) {
  const ov = trContent[lang] && trContent[lang].archive && trContent[lang].archive.entries && trContent[lang].archive.entries[entry.id];
  return !!(entry[lang] || (ov && (ov.title || (ov.body && ov.body.length))));
}

const arcIndexPaths = {};
const arcIndexAlts = {};
for (const lg of LANG_CODES) {
  arcIndexPaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'archive')}/`);
  arcIndexAlts[lg] = `${SITE_ORIGIN}${arcIndexPaths[lg]}`;
}
registerSitemap(arcIndexPaths);

for (const lang of LANG_CODES) {
  const prefix = '../'.repeat(2);
  const listHtml = (archive.entries || []).map((e) => {
    const et = archiveEntryText(e, lang);
    const href = `${prefix}${seoBase(lang)}${seoSeg(lang, 'archive')}/${archiveSlug(e, lang)}/`;
    return `<article class="arc-card"><div class="arc-card-body"><h2 class="arc-card-title"><a href="${escAttr(href)}">${escHtml(et.title || '')}</a></h2><p class="arc-card-text">${escHtml(et.excerpt || '')}</p></div></article>`;
  }).join('');
  const title = `${tx(lang, 'archiveTitle') || 'Archive'} | ABYSSDB`;
  const description = tx(lang, 'archiveLead') || '';
  const canonical = arcIndexAlts[lang];
  writePage(`${seoBase(lang)}${seoSeg(lang, 'archive')}/index.html`, {
    lang,
    view: 'archive',
    preRendered: { archiveList: listHtml },
    meta: {
      lang, title, description,
      keywords: tx(lang, 'seoArchiveKeywords') || 'deep-sea articles, abyssal exploration',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      alternates: arcIndexAlts,
      routeMeta: `<meta name="abyss-route" data-view="archive" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          breadcrumbSchema([{ name: 'ABYSSDB', url: homeAlternates[lang] }, { name: tx(lang, 'archiveTitle') || 'Archive', url: canonical }])
        ]
      }
    }
  });
}

for (const entry of (archive.entries || [])) {
  const entryPaths = {};
  const entryAlts = {};
  const sitemapPaths = {};
  for (const lg of LANG_CODES) {
    entryPaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'archive')}/${archiveSlug(entry, lg)}/`);
    entryAlts[lg] = `${SITE_ORIGIN}${entryPaths[lg]}`;
    if (hasOwnArchiveEntry(entry, lg)) sitemapPaths[lg] = entryPaths[lg];
  }
  if (Object.keys(sitemapPaths).length) registerSitemap(sitemapPaths);

  for (const lang of LANG_CODES) {
    const hasOwn = hasOwnArchiveEntry(entry, lang);
    const et = archiveEntryText(entry, lang);
    const title = `${et.title || 'ABYSSDB'} | ABYSSDB`;
    const description = et.excerpt || tx(lang, 'archiveLead') || '';
    const canonical = entryAlts[lang];
    const bodyHtml = (et.body || []).map((b) => {
      if (typeof b === 'string') return `<p>${escHtml(b)}</p>`;
      if (b && b.heading) return `<h2>${escHtml(b.heading)}</h2>`;
      return '';
    }).join('');
    const articleHtml = `<h1 class="arc-article-title">${escHtml(et.title || '')}</h1><div class="arc-prose">${bodyHtml}</div>`;

    const ownAlts = {};
    for (const lg of LANG_CODES) {
      if (hasOwnArchiveEntry(entry, lg)) ownAlts[lg] = entryAlts[lg];
    }

    writePage(`${seoBase(lang)}${seoSeg(lang, 'archive')}/${archiveSlug(entry, lang)}/index.html`, {
      lang,
      view: 'archive',
      preRendered: { archiveArticleBody: articleHtml },
      meta: {
        lang, title, description,
        keywords: tx(lang, 'seoArchiveKeywords') || 'abyssal fish encyclopedia, deep-sea guide',
        robots: hasOwn ? 'index, follow, max-image-preview:large' : 'noindex, follow',
        canonical,
        alternates: ownAlts,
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
              { name: 'ABYSSDB', url: homeAlternates[lang] },
              { name: tx(lang, 'archiveTitle') || 'Archive', url: arcIndexAlts[lang] },
              { name: et.title || entry.id, url: canonical }
            ])
          ]
        }
      }
    });
  }
}

/* 6) About & Support per language */
const aboutPaths = {};
const aboutAlts = {};
const supportAlts = {};
for (const lg of LANG_CODES) {
  aboutPaths[lg] = seoUrlPath(lg, `${seoSeg(lg, 'about')}/`);
  aboutAlts[lg] = `${SITE_ORIGIN}${aboutPaths[lg]}`;
  supportAlts[lg] = `${SITE_ORIGIN}${seoUrlPath(lg, `${seoSeg(lg, 'support')}/`)}`;
}
registerSitemap(aboutPaths);

for (const lang of LANG_CODES) {
  const title = `${tx(lang, 'aboutTitle') || 'About'} | ABYSSDB`;
  const description = tx(lang, 'aboutLead') || '';
  const canonical = aboutAlts[lang];
  writePage(`${seoBase(lang)}${seoSeg(lang, 'about')}/index.html`, {
    lang, view: 'about',
    meta: {
      lang, title, description,
      keywords: 'ABYSSDB, IMC89, deep-sea encyclopedia, Grafish',
      robots: 'index, follow, max-image-preview:large',
      canonical, alternates: aboutAlts,
      routeMeta: `<meta name="abyss-route" data-view="about" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'AboutPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          breadcrumbSchema([{ name: 'ABYSSDB', url: homeAlternates[lang] }, { name: tx(lang, 'about') || 'About', url: canonical }])
        ]
      }
    }
  });

  const sTitle = `${tx(lang, 'supportTitle') || 'Support'} | ABYSSDB`;
  const sDesc = tx(lang, 'supportLead') || '';
  const sCanon = supportAlts[lang];
  writePage(`${seoBase(lang)}${seoSeg(lang, 'support')}/index.html`, {
    lang, view: 'support',
    meta: {
      lang, title: sTitle, description: sDesc,
      keywords: 'ABYSSDB',
      robots: 'noindex, follow',
      canonical: sCanon, alternates: supportAlts,
      routeMeta: `<meta name="abyss-route" data-view="support" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: sTitle, twitterCard: 'summary',
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', '@id': sCanon, url: sCanon, name: sTitle, description: sDesc, inLanguage: lang }
    }
  });
}

/* ---------- Limpieza de páginas obsoletas ---------- */
const MANIFEST = path.join(ROOT, 'tools/seo-manifest.json');
const previous = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];
let removed = 0;
for (const rel of previous) {
  const file = path.resolve(ROOT, rel);
  if (written.has(rel) || !file.startsWith(ROOT + path.sep) || path.basename(file) !== 'index.html') continue;
  if (file === path.join(ROOT, 'index.html') || !fs.existsSync(file)) continue;
  fs.rmSync(file);
  removed++;
  for (let dir = path.dirname(file); dir !== ROOT && !fs.readdirSync(dir).length; dir = path.dirname(dir)) fs.rmdirSync(dir);
}
fs.mkdirSync(path.dirname(MANIFEST), { recursive: true });
fs.writeFileSync(MANIFEST, JSON.stringify([...written].sort(), null, 1) + '\n', 'utf8');

/* ---------- Write sitemap.xml with xhtml:link hreflang ---------- */
const HASHES = path.join(ROOT, 'tools/seo-hashes.json');
const hashes = fs.existsSync(HASHES) ? JSON.parse(fs.readFileSync(HASHES, 'utf8')) : {};
const nextHashes = {};
const today = new Date().toISOString().slice(0, 10);
function lastmodOf(url) {
  const file = pageFile(url);
  if (!fs.existsSync(file)) return today;
  const hash = createHash('sha1').update(fs.readFileSync(file)).digest('hex');
  const date = hashes[url] && hashes[url].hash === hash ? hashes[url].date : today;
  nextHashes[url] = { hash, date };
  return date;
}
const sitemapXml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
  '        xmlns:xhtml="http://www.w3.org/1999/xhtml">',
  ...sitemapEntries.map((u) => {
    const alts = u.alternates || {};
    const lines = [
      '  <url>',
      `    <loc>${escHtml(u.loc)}</loc>`,
      `    <lastmod>${lastmodOf(u.loc)}</lastmod>`
    ];
    for (const code of LANG_CODES) {
      if (alts[code]) lines.push(`    <xhtml:link rel="alternate" hreflang="${escAttr(code)}" href="${escAttr(alts[code])}" />`);
    }
    if (u.lt) lines.push(`    <xhtml:link rel="alternate" hreflang="la" href="${escAttr(u.lt)}" />`);
    const xDef = xDefaultFromMap(alts);
    if (xDef && Object.keys(alts).length > 1) lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escAttr(xDef)}" />`);
    lines.push('  </url>');
    return lines.join('\n');
  }),
  '</urlset>\n'
].join('\n');

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

{
  const robotsPath = path.join(ROOT, 'robots.txt');
  const sitemapLine = `Sitemap: ${SITE_ORIGIN}/sitemap.xml`;
  if (!fs.existsSync(robotsPath)) {
    fs.writeFileSync(robotsPath, `User-agent: *\nAllow: /\n\n${sitemapLine}\n`, 'utf8');
    console.log('robots.txt creado.');
  } else {
    const current = fs.readFileSync(robotsPath, 'utf8');
    if (!/^\s*Sitemap:/im.test(current)) {
      fs.writeFileSync(robotsPath, current.replace(/\s*$/, '\n') + `\n${sitemapLine}\n`, 'utf8');
      console.log('robots.txt: añadida la línea Sitemap.');
    }
  }
}
fs.writeFileSync(HASHES, JSON.stringify(nextHashes, null, 1) + '\n', 'utf8');
console.log(`Generated ${written.size} static multilingual SEO pages (${LANG_CODES.join(', ')}) and ${sitemapEntries.length} sitemap URLs; removed ${removed} obsolete pages.`);
