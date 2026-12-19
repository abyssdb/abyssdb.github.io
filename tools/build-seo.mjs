#!/usr/bin/env node
/**
 * tools/build-seo.mjs
 * Generates static bilingual SEO-ready HTML entry pages (Spanish & English)
 * plus a Latin-names version of the species pages (/lt/species/)
 * and a valid hreflang XML sitemap for GitHub Pages (https://abyssdb.github.io/),
 * using index.html as the single source template and public/data/* as data.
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
loadScriptWindow('public/data/translations.js', win);
loadScriptWindow('public/data/timeline.js', win);
loadScriptWindow('public/data/archive.js', win);
loadScriptWindow('public/data/collection-descriptions.js', win);
if (fs.existsSync(path.join(ROOT, 'public/data/social.js'))) loadScriptWindow('public/data/social.js', win);

/* Versión a la que van los visitantes cuyo idioma no es ni castellano ni inglés (hreflang="x-default").
   Para un público internacional lo habitual es el inglés; cambia a 'es' si prefieres el castellano. */
const X_DEFAULT_LANG = 'en';
function xDefaultHref(esUrl, enUrl) { return X_DEFAULT_LANG === 'es' ? esUrl : enUrl; }

/* Perfiles de las redes (public/data/social.js) para el dato estructurado «sameAs».
   Las invitaciones de Discord caducan y no son un perfil, así que no se incluyen. */
const SAME_AS = Object.values(win.ABYSS_SOCIAL || {})
  .filter((u) => typeof u === 'string' && u.startsWith('https://') && !/^https:\/\/(discord\.gg|(www\.)?discord(app)?\.com)\//i.test(u));

const speciesList = (win.ABYSS_DATA && win.ABYSS_DATA.species) || [];
const translations = (win.TRANSLATIONS && win.TRANSLATIONS.languages) || { es: {}, en: {} };

/* translations.json es la fuente de textos de la web: si existe, sus claves mandan sobre
   las de translations.js (que solo rellena las que falten, p. ej. uiTaxonomy). */
for (const rel of ['public/data/translations.json', 'translations.json']) {
  const full = path.join(ROOT, rel);
  if (!fs.existsSync(full)) continue;
  const json = JSON.parse(fs.readFileSync(full, 'utf8')).languages || {};
  for (const lg of ['es', 'en']) translations[lg] = Object.assign({}, translations[lg], json[lg] || {});
  break;
}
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

/* Avisa de las claves data-i18n de index.html que no tienen texto en inglés (o es igual al español). */
{
  const rootSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const keys = new Set([...rootSrc.matchAll(/data-i18n(?:-[a-z-]+)?="([^"]+)"/g)].map((m) => m[1]));
  const missing = [...keys].filter((k) => !(k in translations.en));
  if (missing.length) console.warn(`AVISO: ${missing.length} claves de index.html sin texto en inglés: ${missing.join(', ')}`);
}

/* Avisos que afectan a cómo se ve cada versión en el buscador. */
{
  const rootSrc = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const rootCanon = (rootSrc.match(/<link rel="canonical" href="([^"]+)"/i) || [])[1];
  if (rootCanon && rootCanon !== xDefaultHref(`${SITE_ORIGIN}/es/`, `${SITE_ORIGIN}/en/`)) console.warn(`AVISO: el canonical de index.html (${rootCanon}) no coincide con la versión x-default; las señales se contradicen.`);
  if (!/abyss-root-redirect/.test(rootSrc)) console.warn('AVISO: index.html no tiene el bloque abyss-root-redirect; la raíz «/» no enviará a /es/ o /en/ según el idioma.');
  if (/<meta[^>]+name="robots"[^>]+noindex/i.test(rootSrc)) console.warn('AVISO: index.html (raíz) tiene noindex: la puerta de entrada no se indexará.');
  if (!/<link rel="canonical"/i.test(rootSrc)) console.warn('AVISO: index.html no tiene <link rel="canonical">; las páginas generadas no podrán sustituirlo.');
  const blank = (v) => { const s = String(v ?? '').trim(); return !s || s === '-'; };
  const sample = (list) => list.slice(0, 8).map((s) => s.latin || s.id).join(', ') + (list.length > 8 ? '…' : '');
  const noEnName = speciesList.filter((s) => isBlankName(s.name));
  const noEsName = speciesList.filter((s) => isBlankName(s.nombre));
  const noEnText = speciesList.filter((s) => blank(s.notes_en) && blank(s.distribucion_en));
  const noEsText = speciesList.filter((s) => blank(s.notes_es) && blank(s.distribucion));
  if (noEnName.length) console.warn(`AVISO: ${noEnName.length} especies sin nombre común en inglés (name): en título, descripción y textos alternativos de /en/ se usará solo el nombre científico. ${sample(noEnName)}`);
  if (noEsName.length) console.warn(`AVISO: ${noEsName.length} especies sin nombre común en castellano (nombre): en título, descripción y textos alternativos de /es/ se usará solo el nombre científico. ${sample(noEsName)}`);
  if (noEnText.length) console.warn(`AVISO: ${noEnText.length} especies sin notes_en ni distribucion_en: su meta description en inglés quedará solo con la plantilla. ${sample(noEnText)}`);
  if (noEsText.length) console.warn(`AVISO: ${noEsText.length} especies sin notes_es ni distribucion: su meta description en castellano quedará solo con la plantilla. ${sample(noEsText)}`);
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
/* Carpeta de cada especie según el idioma de la ruta:
   /es/especies/ → «nombre», /en/species/ → «name», /lt/species/ → «latin» (species.js).
   Si el nombre de ese idioma está vacío se usa el científico; si dos especies dan el mismo slug,
   se desambigua añadiendo el científico (y, si aún coincidiera, un número). */
const SLUG_LANGS = { es: 'nombre', en: 'name', lt: 'latin' };
const slugMaps = {};
function buildSlugMap(lang) {
  const field = SLUG_LANGS[lang];
  const latinSlug = (it) => slugify(it.latin || it.nombre || it.name || it.id);
  const base = speciesList.map((it) => (isBlankName(it[field]) ? latinSlug(it) : slugify(it[field])) || latinSlug(it));
  const count = {};
  base.forEach((b) => { count[b] = (count[b] || 0) + 1; });
  const used = new Set();
  const map = new Map();
  speciesList.forEach((it, i) => {
    let slug = base[i];
    if (count[slug] > 1 && latinSlug(it) !== slug) slug = `${slug}-${latinSlug(it)}`;
    let out = slug, n = 2;
    while (used.has(out)) out = `${slug}-${n++}`;
    if (out !== base[i]) console.warn(`AVISO: slug repetido en ${lang}: «${base[i]}» → «${out}»`);
    used.add(out);
    map.set(it, out);
  });
  return map;
}
function speciesSlug(item, lang = 'lt') {
  if (!slugMaps[lang]) slugMaps[lang] = buildSlugMap(lang);
  return slugMaps[lang].get(item) || slugify(item.latin || item.nombre || item.name || item.id);
}
function ownCommonName(item, lang) {
  const v = lang === 'en' ? item.name : item.nombre;
  return isBlankName(v) ? '' : String(v).trim();
}
/* «Nombre común (Nombre científico)»; si no hay nombre común en ese idioma, solo el científico.
   Es lo que se usa en títulos, descripciones, textos alternativos y palabras clave: así la página
   aparece tanto al buscar por el nombre común como por el científico. */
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
/* Cadena taxonómica anidada (especie → género → familia → orden → clase) a partir del campo taxonomy. */
const TAXON_RANKS = ['kingdom', 'phylum', 'class', 'order', 'family', 'genus'];
function parentTaxonChain(item) {
  const parts = taxonomyParts(item);
  let node = null;
  for (let i = 0; i < Math.min(parts.length, TAXON_RANKS.length); i++) {
    if (!parts[i]) continue;
    if (TAXON_RANKS[i] === 'kingdom' || TAXON_RANKS[i] === 'phylum') continue;   /* demasiado general: no aporta */
    const next = { '@type': 'Taxon', name: capitalize(parts[i]), taxonRank: TAXON_RANKS[i] };
    if (node) next.parentTaxon = node;
    node = next;
  }
  return node;
}
function commonName(item, lang) {
  const own = ownCommonName(item, lang);
  const alt = ownCommonName(item, lang === 'en' ? 'es' : 'en');
  return own || alt || item.latin || '';
}
/* Fila de especie: misma estructura que createSpeciesRowButton() de app.js, para que la maqueta
   estática use exactamente el CSS de species-collection.css / species-index.css
   (rejilla «número · nombre · flecha»). Es un <a> para que los buscadores sigan el enlace. */
/* Texto de la interfaz como tx() de app.js: idioma activo y, si falta, castellano; {n} se sustituye. */
function tx(lang, key, vars) {
  let t = (translations[lang] || {})[key];
  if (t == null) t = (translations.es || {})[key];
  t = t == null ? '' : String(t);
  if (vars) for (const k of Object.keys(vars)) t = t.split(`{${k}}`).join(vars[k]);
  return t;
}
function speciesCountText(lang, n) { return tx(lang, n === 1 ? 'uiSpeciesOne' : 'uiSpeciesMany', { n }); }
/* Capa de partículas de cada fila (la misma que createSpeciesRowButton de app.js), con valores
   deterministas para que el HTML generado no cambie en cada ejecución. */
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
  if (!raw.includes('/')) raw = `public/species_galleries/${raw}`;   /* como app.js: nombre suelto = carpeta de galerías */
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
  const names = group.items.slice(0, 4).map((it) => nameWithLatin(it, lang)).filter(Boolean).join(', ');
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

/* Las páginas se generan en subcarpetas (/en/zones/abyssal/…): toda ruta relativa de la plantilla
   (css/, js/, public/…, img/…, enlaces internos) debe subir hasta la raíz. Se reescribe cualquier
   valor relativo de href / src / poster / data-src, no solo unas carpetas concretas, para que no se
   pierda ninguna imagen, vídeo, hoja de estilos o script. Quedan intactos: URLs absolutas, rutas que
   empiezan por «/», anclas (#), data:, mailto:, rutas ya subidas (../) y plantillas ({…}). */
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

  // Replace existing hreflang links cleanly
  out = out.replace(/\s*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '');
  const altLinks = [
    meta.altEs ? `\n  <link rel="alternate" hreflang="es" href="${escAttr(meta.altEs)}">` : '',
    meta.altEn ? `\n  <link rel="alternate" hreflang="en" href="${escAttr(meta.altEn)}">` : '',
    meta.altLt ? `\n  <link rel="alternate" hreflang="la" href="${escAttr(meta.altLt)}">` : '',
    meta.altEs && meta.altEn ? `\n  <link rel="alternate" hreflang="x-default" href="${escAttr(xDefaultHref(meta.altEs, meta.altEn))}">` : '',
    meta.routeMeta ? `\n  ${meta.routeMeta}` : ''
  ].join('');
  out = out.replace(/(<link rel="canonical"[^>]*>)/, (tag) => tag + altLinks);

  out = out.replace(/<meta property="og:site_name"[^>]*>/, () => `<meta property="og:site_name" content="ABYSSDB">`);
  out = out.replace(/<meta property="og:url"[^>]*>/, () => `<meta property="og:url" content="${escAttr(meta.canonical)}">`);
  out = out.replace(/<meta property="og:type"[^>]*>/, () => `<meta property="og:type" content="${escAttr(meta.ogType || 'website')}">`);
  out = out.replace(/<meta property="og:locale"[^>]*>/, () => `<meta property="og:locale" content="${meta.lang === 'en' ? 'en_US' : 'es_ES'}">`);
  out = out.replace(/<meta property="og:locale:alternate"[^>]*>/, () => `<meta property="og:locale:alternate" content="${meta.lang === 'en' ? 'es_ES' : 'en_US'}">`);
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
  // Si la plantilla no trae el bloque de datos estructurados, se añade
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

/* La plantilla no tiene ningún <a href>: el menú son botones y los buscadores no los siguen.
   Este bloque añade enlaces reales a las secciones principales (y a la otra versión de idioma) en cada
   página. Usa el patrón estándar «solo para lectores de pantalla» (no display:none), así que también
   sirve a la navegación con teclado y con lector de pantalla. Textos: translations.json. */
function seoNavHtml(lang, prefix, meta) {
  const w = translations[lang] || {};
  const en = lang === 'en';
  const base = en ? 'en/' : 'es/';
  const links = [
    [`${prefix}${base}`, 'ABYSSDB'],
    [`${prefix}${base}${en ? 'species/' : 'especies/'}`, w.speciesIndexTitle || w.species],
    ...ZONE_ORDER.map((key) => {
      const z = ZONE_CONFIG[key];
      return [`${prefix}${base}${en ? 'zones/' + z.slugEn : 'zonas/' + z.slugEs}/`, w[z.labelKey]];
    }),
    [`${prefix}lt/species/`, en ? 'Scientific names (Latin)' : 'Nombres científicos (latín)'],
    [`${prefix}${base}${en ? 'archive/' : 'archivo/'}`, w.archiveTitle],
    [`${prefix}${base}${en ? 'about/' : 'acerca-de/'}`, w.aboutTitle]
  ].filter(([, text]) => text);
  const otherLang = en ? 'es' : 'en';
  const otherHref = en ? meta.altEs : meta.altEn;
  const otherText = (translations[otherLang] || {}).pageTitle;
  const items = links.map(([href, text]) => `<li><a href="${escAttr(href)}">${escHtml(text)}</a></li>`);
  if (otherHref && otherText) items.push(`<li><a href="${escAttr(otherHref)}" hreflang="${otherLang}" lang="${otherLang}">${escHtml(otherText)}</a></li>`);
  const hide = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0,0,0,0);clip-path:inset(50%);white-space:nowrap;border:0';
  return `<nav class="seo-nav" aria-label="${escAttr(w.mainMenu || 'ABYSSDB')}" style="${hide}"><ul>${items.join('')}</ul></nav>\n`;
}

function writePage(relOutPath, config) {
  const depth = relOutPath.split('/').length - 1;
  const prefix = '../'.repeat(depth);
  const uiLang = config.uiLang || config.lang;   /* /lt/: textos de interfaz en inglés */
  let html = translateHtmlAttributes(rootHtml, uiLang);
  html = setActiveView(html, config.view, config.preRendered || {});
  if (config.view === 'zone') html = html.replace(/(<div class="species-grid" id="zoneSpeciesGrid")(?![^>]*data-density)/, '$1 data-density="comfortable"');
  html = replaceHeadBlock(html, config.meta);
  /* La redirección por idioma es solo de la raíz «/»: las páginas /es/, /en/ y /lt/ no la llevan. */
  html = html.replace(/\s*<!-- abyss-root-redirect -->[\s\S]*?<!-- \/abyss-root-redirect -->/, '');
  html = rewriteRelativePaths(html, depth);
  if (html.includes('</body>')) html = html.replace('</body>', () => seoNavHtml(uiLang, prefix, config.meta) + '</body>');
  if (uiLang === 'en') {
    html = html.replace(/<noscript>\s*<nav\b[\s\S]*?<\/nav>\s*<\/noscript>/i, `<noscript>
    <nav aria-label="Navigation without JavaScript">
      <ul>
        <li><a href="${prefix}es/">ABYSSDB en Español</a></li>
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
  if (written.has(relOutPath)) console.warn(`AVISO: dos contenidos generan ${relOutPath} (slug repetido).`);
  written.add(relOutPath);
}

/* ---------- Sitemap & Page Definitions ---------- */
const sitemapEntries = [];
const written = new Set();

function registerSitemap(esPath, enPath, ltPath) {
  const lt = ltPath ? `${SITE_ORIGIN}${ltPath}` : null;
  if (esPath) {
    sitemapEntries.push({
      loc: `${SITE_ORIGIN}${esPath}`,
      es: `${SITE_ORIGIN}${esPath}`,
      en: enPath ? `${SITE_ORIGIN}${enPath}` : null,
      lt
    });
  }
  if (enPath) {
    sitemapEntries.push({
      loc: `${SITE_ORIGIN}${enPath}`,
      es: esPath ? `${SITE_ORIGIN}${esPath}` : null,
      en: `${SITE_ORIGIN}${enPath}`,
      lt
    });
  }
  if (lt) {
    sitemapEntries.push({
      loc: lt,
      es: esPath ? `${SITE_ORIGIN}${esPath}` : null,
      en: enPath ? `${SITE_ORIGIN}${enPath}` : null,
      lt
    });
  }
}

/* 1) Home: /es/ and /en/ (el index.html de la raíz es solo la plantilla y la puerta de entrada) */
registerSitemap('/es/', '/en/');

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
    altEs: `${SITE_ORIGIN}/es/`,
    altEn: `${SITE_ORIGIN}/en/`,
    routeMeta: '<meta name="abyss-route" data-view="info" data-lang="en">',
    image: DEFAULT_OG_IMAGE,
    imageAlt: 'ABYSSDB — Visual encyclopedia of deep-sea fish',
    twitterCard: 'summary',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`,
          name: 'ABYSSDB', alternateName: ['AbyssDB', 'Fondo abisal', 'Abyssal Depth'], url: `${SITE_ORIGIN}/`,
          description: translations.en.metaDescription, inLanguage: ['es', 'en'],
          ...(SAME_AS.length ? { sameAs: SAME_AS } : {})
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

writePage('es/index.html', {
  lang: 'es',
  view: 'info',
  meta: {
    lang: 'es',
    title: translations.es.pageTitle,
    description: translations.es.metaDescription,
    keywords: 'peces abisales, fauna abisal, zonas del océano, océano profundo, zona abisopelágica, zona batipelágica, mar profundo, enciclopedia marina, especies marinas, pez pescador, enciclopedia abisal',
    robots: 'index, follow, max-image-preview:large',
    canonical: `${SITE_ORIGIN}/es/`,
    altEs: `${SITE_ORIGIN}/es/`,
    altEn: `${SITE_ORIGIN}/en/`,
    routeMeta: '<meta name="abyss-route" data-view="info" data-lang="es">',
    image: DEFAULT_OG_IMAGE,
    imageAlt: 'ABYSSDB — Enciclopedia visual de peces abisales',
    twitterCard: 'summary',
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'WebSite', '@id': `${SITE_ORIGIN}/#website`,
          name: 'ABYSSDB', alternateName: ['AbyssDB', 'Fondo abisal', 'Abyssal Depth'], url: `${SITE_ORIGIN}/`,
          description: translations.es.metaDescription, inLanguage: ['es', 'en'],
          ...(SAME_AS.length ? { sameAs: SAME_AS } : {})
        },
        {
          '@type': 'WebPage', '@id': `${SITE_ORIGIN}/es/`,
          url: `${SITE_ORIGIN}/es/`, name: translations.es.pageTitle,
          description: translations.es.metaDescription, inLanguage: 'es',
          isPartOf: { '@id': `${SITE_ORIGIN}/#website` }
        }
      ]
    }
  }
});

/* 2) Zones & Collections */
{
  const orphan = speciesList.filter((s) => !ZONE_CONFIG[normalizeZone(s.zone)]);
  if (orphan.length) console.warn(`AVISO: ${orphan.length} especies con zona no reconocida (no saldrán en ninguna página de zona): ${orphan.slice(0, 12).map((s) => `${s.latin || s.id} [${s.zone}]`).join('; ')}${orphan.length > 12 ? '…' : ''}`);
}
for (const zKey of ZONE_ORDER) {
  const zc = ZONE_CONFIG[zKey];
  const matching = speciesList.filter((s) => normalizeZone(s.zone) === zKey);
  const groups = groupSpeciesByImage(matching);
  const hasSpecies = matching.length > 0;
  const pathEs = `/es/zonas/${zc.slugEs}/`;
  const pathEn = `/en/zones/${zc.slugEn}/`;

  if (hasSpecies) registerSitemap(pathEs, pathEn);

  for (const lang of ['es', 'en']) {
    const w = translations[lang];
    const zLabel = w[zc.labelKey] || zKey;
    const zDesc = w[zc.descriptionKey] || '';
    const depthTxt = lang === 'en' ? zc.depthEn : zc.depthEs;
    const prefix = '../'.repeat(3);
    const title = lang === 'en'
      ? `${zLabel} zone (${depthTxt}) | Deep-sea fish — ABYSSDB`
      : `Zona ${zLabel.toLowerCase()} (${depthTxt}) | Peces abisales — ABYSSDB`;
    const description = truncateDesc(lang === 'en'
      ? `${zLabel} (${depthTxt}): ${zDesc} Browse illustrated deep-sea species collections and biological profiles.`
      : `Zona ${zLabel.toLowerCase()} (${depthTxt}): ${zDesc} Explora láminas y fichas de especies marinas abisales.`);
    const canonical = `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}`;

    const gridHtml = hasSpecies
      ? groups.map((g, gi) => {
          const cSlug = collectionSlug(g);
          const imgPath = cleanPublicPath(g.image);
          const firstSpHref = `${prefix}${lang === 'en' ? 'en/species' : 'es/especies'}/${speciesSlug(g.items[0], lang)}/`;
          /* Una lámina sin imagen no tiene página de colección: el enlace va a su primera especie. */
          const targetHref = imgPath ? `${prefix}${lang === 'en' ? `en/zones/${zc.slugEn}` : `es/zonas/${zc.slugEs}`}/${cSlug}/` : firstSpHref;
          const rows = g.items.map((sp, si) => {
            const spHref = `${prefix}${lang === 'en' ? 'en/species' : 'es/especies'}/${speciesSlug(sp, lang)}/`;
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
      : `<p class="species-empty">${escHtml(w.uiZoneEmpty || '')}</p>`;

    writePage(`${lang === 'en' ? 'en/zones/' + zc.slugEn : 'es/zonas/' + zc.slugEs}/index.html`, {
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
        keywords: [lang === 'en' ? `${zLabel.toLowerCase()} zone, deep-sea fish, abyssal fauna, marine species` : `zona ${zLabel.toLowerCase()}, peces abisales, fauna abisal, especies marinas`,
          ...matching.slice(0, 40).map((sp) => sp.latin)].filter(Boolean).join(', '),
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
            ...(hasSpecies ? [{
              '@type': 'ItemList', numberOfItems: matching.length,
              itemListElement: matching.map((sp, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_ORIGIN}/${lang === 'en' ? 'en/species' : 'es/especies'}/${speciesSlug(sp, lang)}/`, name: capitalize(sp.latin || commonName(sp, lang)), ...(ownCommonName(sp, lang) ? { alternateName: capitalize(ownCommonName(sp, lang)) } : {}) }))
            }] : []),
            breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` }, { name: zLabel, url: canonical }])
          ]
        }
      }
    });

    /* Collections inside this zone */
    for (const g of groups) {
      if (!cleanPublicPath(g.image)) continue;   /* sin imagen no hay página de colección (ni URL en el sitemap) */
      const cSlug = collectionSlug(g);
      const cPathEs = `/es/zonas/${zc.slugEs}/${cSlug}/`;
      const cPathEn = `/en/zones/${zc.slugEn}/${cSlug}/`;
      if (lang === 'es') registerSitemap(cPathEs, cPathEn);

      const cPrefix = '../'.repeat(4);
      const namesStr = g.items.slice(0, 4).map((it) => nameWithLatin(it, lang)).filter(Boolean).join(', ');
      /* El título lleva los nombres de las especies: así cada lámina de una zona tiene un título distinto. */
      const titleSuffix = lang === 'en' ? ` — ${zLabel} zone plate | ABYSSDB` : ` — lámina de la zona ${zLabel.toLowerCase()} | ABYSSDB`;
      /* Se añaden especies (nombre común + científico) mientras el título no pase de ~100 caracteres;
         la primera siempre entra, así cada lámina conserva un título distinto. */
      let titleNames = '';
      for (const it of g.items.slice(0, 3)) {
        const n = nameWithLatin(it, lang);
        if (!n) continue;
        const next = titleNames ? `${titleNames}, ${n}` : n;
        if (titleNames && (next + titleSuffix).length > 100) break;
        titleNames = next;
      }
      const cTitle = `${titleNames || (lang === 'en' ? 'Species plate' : 'Lámina de especies')}${titleSuffix}`;
      const cDesc = truncateDesc(lang === 'en'
        ? `Illustrated deep-sea plate of the ${zLabel.toLowerCase()} zone featuring ${namesStr}. Explore interactive species markers and profiles.`
        : `Lámina ilustrada de fauna abisal en la zona ${zLabel.toLowerCase()} con ${namesStr}. Explora los marcadores y fichas biológicas.`);
      const cCanon = `${SITE_ORIGIN}${lang === 'en' ? cPathEn : cPathEs}`;
      const imgRel = cleanPublicPath(g.image);
      const ogImg = `${SITE_ORIGIN}/${imgRel}`;

      const stem = imgRel.split('/').pop().replace(/\.[^.]+$/, '');
      const descEntry = collDescs.collections && collDescs.collections[stem];
      const descParas = descEntry && (descEntry[lang] || descEntry.es) ? (descEntry[lang] || descEntry.es) : [];
      /* La descripción NO va en el HTML estático: la crea collection-info.js (botón .ci-toggle «Leer descripción»).
         Para los buscadores se deja como texto en los datos estructurados. */
      const descText = descParas.join(' ');

      const listHtml = g.items.map((sp, si) => {
        const spHref = `${cPrefix}${lang === 'en' ? 'en/species' : 'es/especies'}/${speciesSlug(sp, lang)}/`;
        return speciesRowHtml(spHref, si, capitalize(commonName(sp, lang)), capitalize(sp.latin));
      }).join('');

      const collHtml = `<article class="species-collection-detail-card"><div class="species-collection-detail-media"><img src="${escAttr(cPrefix + imgRel)}" alt="${escAttr(collectionAltText(g, zKey, lang))}" decoding="async"></div><div class="species-collection-detail-copy"><div class="species-collection-detail-heading"><strong>${escHtml(tx(lang, 'uiSpeciesIncluded'))}</strong><span>${escHtml(speciesCountText(lang, g.items.length))}</span></div><div class="species-collection-detail-list">${listHtml}</div><span class="species-collection-detail-more" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"></path></svg></span></div></article>`;

      writePage(`${lang === 'en' ? 'en/zones/' + zc.slugEn : 'es/zonas/' + zc.slugEs}/${cSlug}/index.html`, {
        lang,
        view: 'collection-detail',
        preRendered: {
          collectionDetailKicker: escHtml(w.uiSpeciesCollection || ''),
          collectionDetailTitle: escHtml(zLabel),
          collectionDetailContent: collHtml
        },
        meta: {
          lang, title: cTitle, description: cDesc,
          keywords: [zLabel, ...g.items.map((it) => it.latin), ...g.items.map((it) => ownCommonName(it, lang)),
            lang === 'en' ? 'deep-sea fish plate, scientific names' : 'lámina peces abisales, nombres científicos'].filter(Boolean).join(', '),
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
              { '@type': 'CollectionPage', '@id': cCanon, url: cCanon, name: cTitle, description: cDesc, ...(descText ? { text: descText } : {}), inLanguage: lang, image: ogImg, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
              breadcrumbSchema([
                { name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` },
                { name: zLabel, url: `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}` },
                { name: cTitle.split(' | ')[0], url: cCanon }
              ])
            ]
          }
        }
      });
    }
  }
}

/* 3) Species Index (/es/especies/ and /en/species/) */
registerSitemap('/es/especies/', '/en/species/', '/lt/species/');
for (const lang of ['es', 'en']) {
  const w = translations[lang];
  const prefix = '../'.repeat(2);
  /* Misma lógica que renderSpeciesIndex() de app.js (orden por nombre común): grupos por letra,
     y al final el grupo «-» con las especies sin nombre común en este idioma (por nombre latino). */
  const NONAME = '-';
  const noNameLabel = w.speciesNoName || (lang === 'en' ? 'No common name' : 'Sin nombre común');
  const collator = new Intl.Collator(lang, { sensitivity: 'base', numeric: true });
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
      alt: capitalize(own || ownCommonName(sp, lang === 'en' ? 'es' : 'en')),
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
      const href = `${prefix}${lang === 'en' ? 'en/species' : 'es/especies'}/${speciesSlug(e.sp, lang)}/`;
      const row = e.noName
        ? speciesRowHtml(href, counter, (e.latin || e.common).toUpperCase(), e.alt, { nameLatin: true, subCommon: true })
        : speciesRowHtml(href, counter, (e.common || e.latin).toUpperCase(), e.latin);
      counter++;
      return row;
    }).join('');
    return `<section class="species-index-group" data-letter="${escAttr(g.letter)}">${heading}<div class="species-index-list">${rows}</div></section>`;
  }).join('');

  /* Barra de letras: mismos botones que dibuja app.js (# = todas; solo activas las que tienen especies). */
  const lettersHtml = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''), NONAME].map((letter) => {
    const cls = [letter === '#' ? 'is-current' : '', letter === NONAME ? 'is-noname' : ''].filter(Boolean).join(' ');
    const attrs = `type="button" data-letter="${escAttr(letter)}"${cls ? ` class="${cls}"` : ''}`;
    if (letter === '#') return `<button ${attrs} aria-label="${escAttr((w.familyAll || '#') + ' · ' + entries.length)}">#</button>`;
    const n = groupMap[letter] ? groupMap[letter].entries.length : 0;
    if (letter === NONAME) return n
      ? `<button ${attrs} title="${escAttr(noNameLabel)}" aria-label="${escAttr(noNameLabel + ' · ' + n)}">${NONAME}</button>`
      : `<button ${attrs} title="${escAttr(noNameLabel)}" disabled>${NONAME}</button>`;
    return n ? `<button ${attrs} aria-label="${letter} · ${n}">${letter}</button>` : `<button ${attrs} disabled>${letter}</button>`;
  }).join('');

  const title = lang === 'en'
    ? `Deep-sea species index (${speciesList.length}) | Scientific & common fish names — ABYSSDB`
    : `Índice de especies abisales (${speciesList.length}) | Nombres científicos y comunes — ABYSSDB`;
  const description = lang === 'en'
    ? `Alphabetical index of ${speciesList.length} abyssal and deep-sea fish species. Search by scientific (Latin) or common name and filter by taxonomic family.`
    : `Índice alfabético de ${speciesList.length} especies de peces abisales y de aguas profundas. Búscalas por nombre científico (latín) o común y filtra por familia.`;
  const canonical = `${SITE_ORIGIN}${lang === 'en' ? '/en/species/' : '/es/especies/'}`;

  writePage(`${lang === 'en' ? 'en/species' : 'es/especies'}/index.html`, {
    lang,
    view: 'species-index',
    preRendered: {
      speciesIndexCount: escHtml(String(w.speciesCountMany || '{n}').replace('{n}', speciesList.length)),
      speciesLetters: lettersHtml,
      speciesIndexList: listHtml
    },
    meta: {
      lang, title, description,
      keywords: lang === 'en'
        ? 'scientific fish names, deep-sea species index, abyssal fish list, marine taxonomy'
        : 'nombres científicos de peces, índice de especies abisales, lista de peces de aguas profundas, taxonomía marina',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      altEs: `${SITE_ORIGIN}/es/especies/`,
      altEn: `${SITE_ORIGIN}/en/species/`,
      altLt: `${SITE_ORIGIN}/lt/species/`,
      routeMeta: `<meta name="abyss-route" data-view="species-index" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE,
      imageAlt: title,
      twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang, isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` }, { name: w.speciesIndexTitle || 'Species', url: canonical }])
        ]
      }
    }
  });
}

/* 4) Individual Species Profiles (75 ES + 75 EN = 150 pages) */
for (const sp of speciesList) {
  const slugs = { es: speciesSlug(sp, 'es'), en: speciesSlug(sp, 'en'), lt: speciesSlug(sp, 'lt') };
  const sSlug = slugs.lt;
  const pathEs = `/es/especies/${slugs.es}/`;
  const pathEn = `/en/species/${slugs.en}/`;
  const hasLt = !!(sp.latin && !isBlankName(sp.latin));
  const pathLt = hasLt ? `/lt/species/${sSlug}/` : null;
  registerSitemap(pathEs, pathEn, pathLt);

  const zKey = normalizeZone(sp.zone);
  const zc = ZONE_CONFIG[zKey];
  const spImgRel = existingSpeciesImage(sp) || cleanPublicPath(sp.image);
  const ogImg = spImgRel ? `${SITE_ORIGIN}/${spImgRel}` : DEFAULT_OG_IMAGE;

  for (const lang of ['es', 'en']) {
    const w = translations[lang];
    const prefix = '../'.repeat(3);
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
    const depthTxt = String((lang === 'en' ? (sp.depth_en || sp.depth) : sp.depth) || '').trim();

    /* Para el meta description y el dato estructurado (lo que se ve en Google) no se usa el texto del otro idioma:
       una página /en/ con descripción en castellano posiciona peor y confunde al buscador. */
    const ownField = (v) => { const s = String(v || '').trim(); return s === '-' ? '' : s; };
    const notesOwn = ownField(lang === 'en' ? sp.notes_en : sp.notes_es);
    const distOwn = ownField(lang === 'en' ? sp.distribucion_en : sp.distribucion);
    const extraFacts = (notesOwn || distOwn) ? '' : [
      sp.length ? `${w.uiLength || ''}: ${sp.length}` : '',
      sp.IUCN ? `IUCN: ${sp.IUCN}` : ''
    ].filter(Boolean).join('. ');
    const title = lang === 'en'
      ? `${displayName} | Deep-sea fish — ABYSSDB`
      : `${displayName} | Pez abisal — ABYSSDB`;
    const description = truncateDesc(lang === 'en'
      ? `${displayName}: deep-sea fish${fam ? ' of family ' + fam : ''}${zName ? ' in the ' + zName.toLowerCase() + ' zone' : ''}${depthTxt ? ' (' + depthTxt + ')' : ''}. ${notesOwn || distOwn || extraFacts}`
      : `${displayName}: pez abisal${fam ? ' de la familia ' + fam : ''}${zName ? ' en la zona ' + zName.toLowerCase() : ''}${depthTxt ? ' (' + depthTxt + ')' : ''}. ${notesOwn || distOwn || extraFacts}`, 160);
    const canonical = `${SITE_ORIGIN}${lang === 'en' ? pathEn : pathEs}`;
    const altText = speciesAltText(sp, lang);

    const sameFamLinks = speciesList
      .filter((o) => o !== sp && familyNameOf(o) && familyNameOf(o) === familyNameOf(sp))
      .slice(0, 8)
      .map((o) => `<a href="${escAttr(`${prefix}${lang === 'en' ? 'en/species' : 'es/especies'}/${speciesSlug(o, lang)}/`)}">${escHtml(capitalize(commonName(o, lang)))} (<em>${escHtml(capitalize(o.latin))}</em>)</a>`)
      .join(' · ');

    const zoneLink = zc ? `<a href="${escAttr(`${prefix}${lang === 'en' ? 'en/zones/' + zc.slugEn : 'es/zonas/' + zc.slugEs}/`)}">${escHtml(zName)}</a>` : escHtml(zName);

    const detailHtml = [
      `<article class="species-detail-card">`,
      `<div class="species-detail-media">${spImgRel ? `<img src="${escAttr(prefix + spImgRel)}" alt="${escAttr(altText)}" decoding="async">` : ''}</div>`,
      `<div class="species-detail-copy">`,
      `<div class="species-detail-head"><div class="species-detail-title-row"><p class="species-detail-latin">${escHtml(latin)}</p></div></div>`,
      `<div class="species-detail-meta">`,
      zName ? `<div class="species-meta-item"><span>${escHtml(w.uiZone || 'Zona')}</span><strong>${zoneLink}</strong></div>` : '',
      depthTxt ? `<div class="species-meta-item"><span>${escHtml(w.uiDepth || 'Profundidad')}</span><strong>${escHtml(depthTxt)}</strong></div>` : '',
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
    if (notesOwn) taxon.description = notesOwn;
    else if (distOwn) taxon.description = distOwn;
    if (spImgRel) taxon.image = ogImg;
    const chain = parentTaxonChain(sp);
    if (chain) taxon.parentTaxon = chain;
    else if (fam) taxon.parentTaxon = { '@type': 'Taxon', name: fam, taxonRank: 'family' };
    /* Mismo nombre científico en los dos idiomas: ayuda a los buscadores a unir /es/ y /en/ como la misma especie. */
    taxon.identifier = { '@type': 'PropertyValue', propertyID: 'scientificName', value: latin };

    const crumbs = [{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` }];
    if (zc) crumbs.push({ name: zName, url: `${SITE_ORIGIN}${lang === 'en' ? `/en/zones/${zc.slugEn}/` : `/es/zonas/${zc.slugEs}/`}` });
    crumbs.push({ name: displayName, url: canonical });

    writePage(`${lang === 'en' ? 'en/species' : 'es/especies'}/${slugs[lang]}/index.html`, {
      lang,
      view: 'species-detail',
      preRendered: {
        speciesDetailKicker: escHtml(w.uiSpeciesProfile || ''),
        speciesDetailTitle: escHtml(capitalize(commonName(sp, lang))),
        speciesDetailContent: detailHtml
      },
      meta: {
        lang, title, description,
        keywords: [latin, genusOf(sp), own, other, fam, lang === 'en' ? 'deep-sea fish, abyssal fish, scientific name' : 'pez abisal, peces de aguas profundas, nombre científico'].filter((v, i, a) => v && a.indexOf(v) === i).join(', '),
        robots: 'index, follow, max-image-preview:large',
        canonical,
        altEs: `${SITE_ORIGIN}${pathEs}`,
        altEn: `${SITE_ORIGIN}${pathEn}`,
        altLt: pathLt ? `${SITE_ORIGIN}${pathLt}` : null,
        routeMeta: `<meta name="abyss-route" data-view="species-detail" data-lang="${lang}" data-species="${slugs[lang]}">`,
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

  /* Versión en latín: /lt/species/<slug>/ con solo el nombre científico. Las páginas /es/ y /en/
     mantienen cada una los nombres de su idioma; esta es la que se encuentra buscando en latín. */
  if (hasLt) {
    const w = translations.en;
    const prefix = '../'.repeat(3);
    const latin = capitalize(sp.latin);
    const fam = capitalize(familyNameOf(sp));
    const zName = zc ? (w[zc.labelKey] || '') : '';
    const clean = (v) => { const t = String(v || '').trim(); return t === '-' ? '' : t; };
    const notes = clean(sp.notes_en);
    const dist = clean(sp.distribucion_en);
    const habitat = clean(sp.habitat_en);
    const diet = clean(sp.diet_en);
    const depthTxt = clean(sp.depth_en || sp.depth);
    const canonical = `${SITE_ORIGIN}${pathLt}`;
    const title = `${latin} | Scientific name — ABYSSDB`;
    const description = truncateDesc(`${latin}: deep-sea fish${fam ? ' of family ' + fam : ''}${zName ? ' in the ' + zName.toLowerCase() + ' zone' : ''}${depthTxt ? ' (' + depthTxt + ')' : ''}. ${notes || dist}`, 160);
    const altText = `${latin} — deep-sea fish${zName ? ' of the ' + zName.toLowerCase() + ' zone' : ''}`;
    const sameFamLinks = speciesList
      .filter((o) => o !== sp && o.latin && !isBlankName(o.latin) && familyNameOf(o) && familyNameOf(o) === familyNameOf(sp))
      .slice(0, 8)
      .map((o) => `<a href="${escAttr(`${prefix}lt/species/${speciesSlug(o)}/`)}"><em lang="la">${escHtml(capitalize(o.latin))}</em></a>`)
      .join(' · ');
    const zoneLink = zc ? `<a href="${escAttr(`${prefix}en/zones/${zc.slugEn}/`)}">${escHtml(zName)}</a>` : escHtml(zName);
    const detailHtml = [
      `<article class="species-detail-card">`,
      `<div class="species-detail-media">${spImgRel ? `<img src="${escAttr(prefix + spImgRel)}" alt="${escAttr(altText)}" decoding="async">` : ''}</div>`,
      `<div class="species-detail-copy">`,
      `<div class="species-detail-head"><div class="species-detail-title-row"><p class="species-detail-latin" lang="la">${escHtml(latin)}</p></div></div>`,
      `<div class="species-detail-meta">`,
      zName ? `<div class="species-meta-item"><span>${escHtml(w.uiZone || 'Zone')}</span><strong>${zoneLink}</strong></div>` : '',
      depthTxt ? `<div class="species-meta-item"><span>${escHtml(w.uiDepth || 'Depth')}</span><strong>${escHtml(depthTxt)}</strong></div>` : '',
      sp.length ? `<div class="species-meta-item"><span>${escHtml(w.uiLength || 'Length')}</span><strong>${escHtml(sp.length)}</strong></div>` : '',
      sp.weight ? `<div class="species-meta-item"><span>${escHtml(w.uiWeight || 'Weight')}</span><strong>${escHtml(sp.weight)}</strong></div>` : '',
      habitat ? `<div class="species-meta-item"><span>${escHtml(w.uiHabitat || 'Habitat')}</span><strong>${escHtml(habitat)}</strong></div>` : '',
      diet ? `<div class="species-meta-item"><span>${escHtml(w.uiDiet || 'Diet')}</span><strong>${escHtml(diet)}</strong></div>` : '',
      dist ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiDistribution || 'Distribution')}</span><strong>${escHtml(dist)}</strong></div>` : '',
      sp.IUCN ? `<div class="species-meta-item"><span>IUCN</span><strong>${escHtml(sp.IUCN)}</strong></div>` : '',
      sp.taxonomy ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiTaxonomy || 'Taxonomy')}</span><strong>${escHtml(sp.taxonomy)}</strong></div>` : '',
      notes ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiNotes || 'Notes')}</span><strong>${escHtml(notes)}</strong></div>` : '',
      sameFamLinks ? `<div class="species-meta-item is-wide"><span>${escHtml(w.uiSameFamily || fam)}</span><strong>${sameFamLinks}</strong></div>` : '',
      `</div></div></article>`
    ].join('');
    const taxon = {
      '@type': 'Taxon', '@id': `${canonical}#taxon`, name: latin, taxonRank: 'species',
      url: canonical, mainEntityOfPage: canonical,
      sameAs: [`${SITE_ORIGIN}${pathEs}`, `${SITE_ORIGIN}${pathEn}`]
    };
    if (notes) taxon.description = notes;
    else if (dist) taxon.description = dist;
    if (spImgRel) taxon.image = ogImg;
    const chain = parentTaxonChain(sp);
    if (chain) taxon.parentTaxon = chain;
    else if (fam) taxon.parentTaxon = { '@type': 'Taxon', name: fam, taxonRank: 'family' };
    taxon.identifier = { '@type': 'PropertyValue', propertyID: 'scientificName', value: latin };
    const crumbs = [
      { name: 'ABYSSDB', url: `${SITE_ORIGIN}/en/` },
      { name: 'Scientific names (Latin)', url: `${SITE_ORIGIN}/lt/species/` },
      { name: latin, url: canonical }
    ];
    writePage(`lt/species/${sSlug}/index.html`, {
      lang: 'en', uiLang: 'en',
      view: 'species-detail',
      preRendered: {
        speciesDetailKicker: escHtml(w.uiSpeciesProfile || ''),
        speciesDetailTitle: escHtml(latin),
        speciesDetailContent: detailHtml
      },
      meta: {
        lang: 'en', title, description,
        keywords: [latin, genusOf(sp), fam, 'scientific name, nomen, deep-sea fish, abyssal fish, pez abisal'].filter((v, i, a) => v && a.indexOf(v) === i).join(', '),
        robots: 'index, follow, max-image-preview:large',
        canonical,
        altEs: `${SITE_ORIGIN}${pathEs}`,
        altEn: `${SITE_ORIGIN}${pathEn}`,
        altLt: canonical,
        routeMeta: `<meta name="abyss-route" data-view="species-detail" data-lang="en" data-names="latin" data-species="${sSlug}">`,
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

/* 4b) Índice de especies en latín: /lt/species/ */
{
  const w = translations.en;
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
    if (letter === '#') return `<button ${attrs} aria-label="${escAttr((w.familyAll || '#') + ' · ' + items.length)}">#</button>`;
    const n = groupMap[letter] ? groupMap[letter].entries.length : 0;
    return n ? `<button ${attrs} aria-label="${letter} · ${n}">${letter}</button>` : `<button ${attrs} disabled>${letter}</button>`;
  }).join('');
  const title = `Species in Latin (${items.length}) | Scientific names of deep-sea fish — ABYSSDB`;
  const description = `Alphabetical index of ${items.length} abyssal and deep-sea fish species by scientific (Latin) name: genus and species, with links to the Spanish and English versions.`;
  const canonical = `${SITE_ORIGIN}/lt/species/`;
  writePage('lt/species/index.html', {
    lang: 'en', uiLang: 'en',
    view: 'species-index',
    preRendered: {
      speciesIndexCount: escHtml(String(w.speciesCountMany || '{n}').replace('{n}', items.length)),
      speciesLetters: lettersHtml,
      speciesIndexList: listHtml
    },
    meta: {
      lang: 'en', title, description,
      keywords: ['scientific fish names, nomina piscium, deep-sea species index, abyssal fish list, binomial nomenclature', ...items.slice(0, 60).map((e) => e.latin)].join(', '),
      robots: 'index, follow, max-image-preview:large',
      canonical,
      altEs: `${SITE_ORIGIN}/es/especies/`,
      altEn: `${SITE_ORIGIN}/en/species/`,
      altLt: canonical,
      routeMeta: `<meta name="abyss-route" data-view="species-index" data-lang="en" data-names="latin">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: 'la', isPartOf: { '@id': `${SITE_ORIGIN}/#website` } },
          { '@type': 'ItemList', name: title, numberOfItems: items.length, itemListElement: items.map((e, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE_ORIGIN}/lt/species/${speciesSlug(e.sp)}/`, name: e.latin })) },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}/en/` }, { name: 'Scientific names (Latin)', url: canonical }])
        ]
      }
    }
  });
}

/* 5) Archive Index & Entries */
registerSitemap('/es/archivo/', '/en/archive/');
for (const lang of ['es', 'en']) {
  const w = translations[lang];
  const prefix = '../'.repeat(2);
  const listHtml = (archive.entries || []).map((e) => {
    const et = e[lang] || e.es || {};
    const href = `${prefix}${lang === 'en' ? 'en/archive' : 'es/archivo'}/${archiveSlug(e, lang)}/`;
    return `<article class="arc-card"><div class="arc-card-body"><h2 class="arc-card-title"><a href="${escAttr(href)}">${escHtml(et.title || '')}</a></h2><p class="arc-card-text">${escHtml(et.excerpt || '')}</p></div></article>`;
  }).join('');
  const title = `${w.archiveTitle || (lang === 'en' ? 'Archive' : 'Archivo')} | ABYSSDB`;
  const description = w.archiveLead || '';
  const canonical = `${SITE_ORIGIN}${lang === 'en' ? '/en/archive/' : '/es/archivo/'}`;
  writePage(`${lang === 'en' ? 'en/archive' : 'es/archivo'}/index.html`, {
    lang,
    view: 'archive',
    preRendered: { archiveList: listHtml },
    meta: {
      lang, title, description,
      keywords: lang === 'en' ? 'deep-sea articles, abyssal exploration, marine biology' : 'artículos océano profundo, exploración abisal, biología marina',
      robots: 'index, follow, max-image-preview:large',
      canonical,
      altEs: `${SITE_ORIGIN}/es/archivo/`,
      altEn: `${SITE_ORIGIN}/en/archive/`,
      routeMeta: `<meta name="abyss-route" data-view="archive" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'CollectionPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` }, { name: w.archiveTitle || 'Archive', url: canonical }])
        ]
      }
    }
  });
}

/* Por defecto la URL usa el id de la entrada en los dos idiomas. Si la entrada trae `slugEn`,
   la versión inglesa usa ese slug (p. ej. slugEn: 'about-abyssdb'); el enrutador de la web debe conocerlo. */
function archiveSlug(entry, lang) { return lang === 'en' ? (entry.slugEn || entry.id) : entry.id; }

for (const entry of (archive.entries || [])) {
  const hasEs = !!entry.es;
  const hasEn = !!entry.en;
  if (!hasEn) console.warn(`AVISO: la entrada de archivo «${entry.id}» no tiene versión en inglés (en: {...}); /en/archive/${entry.id}/ saldrá en castellano.`);
  const pathEs = `/es/archivo/${entry.id}/`;
  const pathEn = `/en/archive/${archiveSlug(entry, 'en')}/`;
  if (hasEs && hasEn) registerSitemap(pathEs, pathEn);
  else if (hasEs) registerSitemap(pathEs, null);
  else if (hasEn) registerSitemap(null, pathEn);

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

    writePage(`${lang === 'en' ? 'en/archive' : 'es/archivo'}/${archiveSlug(entry, lang)}/index.html`, {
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
              { name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` },
              { name: translations[lang].archiveTitle || 'Archive', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/archive/' : '/es/archivo/'}` },
              { name: et.title || entry.id, url: canonical }
            ])
          ]
        }
      }
    });
  }
}

/* 6) About (/es/acerca-de/ & /en/about/) and Support (/es/apoyar/ & /en/support/) */
registerSitemap('/es/acerca-de/', '/en/about/');
for (const lang of ['es', 'en']) {
  const w = translations[lang];
  const title = `${w.aboutTitle || (lang === 'en' ? 'About' : 'Acerca de')} | ABYSSDB`;
  const description = w.aboutLead || '';
  const canonical = `${SITE_ORIGIN}${lang === 'en' ? '/en/about/' : '/es/acerca-de/'}`;
  writePage(`${lang === 'en' ? 'en/about' : 'es/acerca-de'}/index.html`, {
    lang, view: 'about',
    meta: {
      lang, title, description,
      keywords: lang === 'en' ? 'ABYSSDB, IMC89, deep-sea encyclopedia, Grafish' : 'ABYSSDB, IMC89, enciclopedia abisal, Grafish',
      robots: 'index, follow, max-image-preview:large',
      canonical, altEs: `${SITE_ORIGIN}/es/acerca-de/`, altEn: `${SITE_ORIGIN}/en/about/`,
      routeMeta: `<meta name="abyss-route" data-view="about" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: title, twitterCard: 'summary',
      jsonLd: {
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'AboutPage', '@id': canonical, url: canonical, name: title, description, inLanguage: lang },
          breadcrumbSchema([{ name: 'ABYSSDB', url: `${SITE_ORIGIN}${lang === 'en' ? '/en/' : '/es/'}` }, { name: w.about || 'About', url: canonical }])
        ]
      }
    }
  });

  const sTitle = `${w.supportTitle || (lang === 'en' ? 'Support' : 'Apoyar')} | ABYSSDB`;
  const sDesc = w.supportLead || '';
  const sCanon = `${SITE_ORIGIN}${lang === 'en' ? '/en/support/' : '/es/apoyar/'}`;
  writePage(`${lang === 'en' ? 'en/support' : 'es/apoyar'}/index.html`, {
    lang, view: 'support',
    meta: {
      lang, title: sTitle, description: sDesc,
      keywords: 'ABYSSDB',
      robots: 'noindex, follow',
      canonical: sCanon, altEs: `${SITE_ORIGIN}/es/apoyar/`, altEn: `${SITE_ORIGIN}/en/support/`,
      routeMeta: `<meta name="abyss-route" data-view="support" data-lang="${lang}">`,
      image: DEFAULT_OG_IMAGE, imageAlt: sTitle, twitterCard: 'summary',
      jsonLd: { '@context': 'https://schema.org', '@type': 'WebPage', '@id': sCanon, url: sCanon, name: sTitle, description: sDesc, inLanguage: lang }
    }
  });
}

/* ---------- Limpieza de páginas obsoletas ---------- */
/* Solo se borra lo que este script generó antes (según el manifiesto) y ya no genera. */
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
/* lastmod solo cambia cuando cambia el contenido de la página (huellas en tools/seo-hashes.json). */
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
    const lines = [
      '  <url>',
      `    <loc>${escHtml(u.loc)}</loc>`,
      `    <lastmod>${lastmodOf(u.loc)}</lastmod>`
    ];
    if (u.es) lines.push(`    <xhtml:link rel="alternate" hreflang="es" href="${escAttr(u.es)}" />`);
    if (u.en) lines.push(`    <xhtml:link rel="alternate" hreflang="en" href="${escAttr(u.en)}" />`);
    if (u.lt) lines.push(`    <xhtml:link rel="alternate" hreflang="la" href="${escAttr(u.lt)}" />`);
    if (u.es && u.en) lines.push(`    <xhtml:link rel="alternate" hreflang="x-default" href="${escAttr(xDefaultHref(u.es, u.en))}" />`);
    lines.push('  </url>');
    return lines.join('\n');
  }),
  '</urlset>\n'
].join('\n');

fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

/* robots.txt: se crea si no existe; si ya existe solo se le añade la línea Sitemap cuando falta
   (nunca se tocan las reglas que ya tenga). */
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
console.log(`Generated ${written.size} static bilingual SEO pages and ${sitemapEntries.length} sitemap URLs; removed ${removed} obsolete pages.`);
