#!/usr/bin/env node
/* Añade o sincroniza idiomas en ABYSSDB (estructura en carpetas por idioma).
   Estructura:
     public/data/locales/<lang>/
       ui.js           (textos de interfaz)
       timeline.js     (línea temporal)
       collections.js  (descripciones de colecciones)
       archive.js      (etiquetas y artículos del archivo)

   Uso, desde la raíz del proyecto:
     node tools/add-language.mjs ja --name "日本語" --code JA --locale ja_JP --date ymd
     node tools/add-language.mjs fr --name "Français" --code FR --locale fr_FR --date dmy
     node tools/add-language.mjs --sync   (actualiza etiquetas de index.html desde languages.js)

   Opciones:
     --name <texto>     Nombre nativo mostrado en el selector (p. ej. "日本語")
     --code <texto>     Etiqueta corta del botón superior (p. ej. "JA")
     --locale <locale>  Locale Open Graph (p. ej. "ja_JP")
     --intl <tag>       Etiqueta BCP 47 para Intl.Collator (por defecto, el código)
     --fallback <lang>  Idioma de respaldo si falta alguna clave (por defecto, "en")
     --from <lang>      Idioma plantilla para los textos (por defecto, "en")
     --date <formato>   dmy | mdy | ymd (por defecto, "dmy")
     --sep <char>       Separador de miles: "," o "." (por defecto, ",")
     --no-content       No generar timeline.js, collections.js ni archive.js
     --force            Sobrescribir si el idioma ya existe
     --sync             Solo sincroniza los bloques de index.html sin crear archivos */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGUAGES_FILE = path.join(ROOT, 'public/data/languages.js');
const LOCALES_DIR = path.join(ROOT, 'public/data/locales');
const CONTENT_FILES = ['ui.js', 'timeline.js', 'collections.js', 'archive.js'];
const INDEX_HTML = path.join(ROOT, 'index.html');

const args = process.argv.slice(2);
const hasFlag = (name) => args.includes('--' + name);
const SYNC_ONLY = hasFlag('sync');

function loadWin(relPath) {
  if (!fs.existsSync(relPath)) return {};
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(relPath, 'utf8'), ctx, { filename: relPath });
  return ctx.window;
}

function loadLocaleFolder(langCode) {
  const dir = path.join(LOCALES_DIR, langCode);
  const ctx = { window: { ABYSS_LOCALES: {}, ABYSS_LOCALE_CONTENT: {} } };
  if (!fs.existsSync(dir)) return ctx.window;
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort()) {
    const full = path.join(dir, file);
    vm.runInNewContext(fs.readFileSync(full, 'utf8'), ctx, { filename: full });
  }
  return ctx.window;
}

function syncIndexHtml(registry) {
  if (!fs.existsSync(INDEX_HTML)) return;
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  const registeredList = Array.isArray(registry.languages) ? registry.languages : [];
  const xDefaultLanguage = registry.xDefaultLanguage || registry.fallbackLanguage || 'en';
  const metaByCode = Object.fromEntries(registeredList.map((m) => [m.code, m]));

  const redirectList = registeredList.map((m) => ({
    code: m.code,
    dir: (m.seo && m.seo.dir) || m.code,
    match: Array.isArray(m.match) ? m.match : ['^' + m.code + '\\b']
  }));
  const fallbackDir = (metaByCode[xDefaultLanguage] && metaByCode[xDefaultLanguage].seo && metaByCode[xDefaultLanguage].seo.dir) || xDefaultLanguage;
  const redirectBlock = [
    '<!-- abyss-root-redirect -->',
    '  <script>',
    '    /* Solo en la raíz «/»: redirige al idioma guardado o al del navegador según public/data/languages.js. */',
    '    (function () {',
    '      var p = location.pathname;',
    '      if (p !== \'/\' && p !== \'/index.html\') return;',
    `      var LANGS = ${JSON.stringify(redirectList)};`,
    `      var DEFAULT_LANG = ${JSON.stringify(xDefaultLanguage)};`,
    '      var byCode = {};',
    '      for (var i = 0; i < LANGS.length; i++) byCode[LANGS[i].code] = LANGS[i];',
    '      var lang = \'\';',
    '      try { lang = localStorage.getItem(\'abyssal-language\') || \'\'; } catch (e) { }',
    '      if (!byCode[lang]) {',
    '        var navList = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || DEFAULT_LANG];',
    '        lang = \'\';',
    '        for (var n = 0; n < navList.length && !lang; n++) {',
    '          var cand = String(navList[n] || \'\');',
    '          for (var j = 0; j < LANGS.length && !lang; j++) {',
    '            var patterns = LANGS[j].match || [];',
    '            for (var k = 0; k < patterns.length; k++) {',
    '              if (new RegExp(patterns[k], \'i\').test(cand)) { lang = LANGS[j].code; break; }',
    '            }',
    '          }',
    '        }',
    '        if (!byCode[lang]) lang = DEFAULT_LANG;',
    '      }',
    '      var dir = (byCode[lang] && byCode[lang].dir) || lang;',
    '      location.replace(\'/\' + dir + \'/\' + location.search + location.hash);',
    '    })();',
    '  </script>',
    `  <noscript><meta http-equiv="refresh" content="0;url=/${fallbackDir}/"></noscript>`,
    '  <!-- /abyss-root-redirect -->'
  ].join('\n');

  const scriptLines = ['<!-- abyss-locales -->'];
  for (const m of registeredList) {
    const dir = path.join(LOCALES_DIR, m.code);
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js')).sort((a, b) => {
      const ia = CONTENT_FILES.indexOf(a);
      const ib = CONTENT_FILES.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    for (const file of files) {
      scriptLines.push(`  <script src="public/data/locales/${m.code}/${file}"></script>`);
    }
  }
  scriptLines.push('  <!-- /abyss-locales -->');

  let updated = html.replace(
    /<!-- abyss-root-redirect -->[\s\S]*?<!-- \/abyss-root-redirect -->/,
    () => redirectBlock
  );
  updated = updated.replace(
    /<!-- abyss-locales -->[\s\S]*?<!-- \/abyss-locales -->/,
    () => scriptLines.join('\n')
  );
  if (updated !== html) {
    fs.writeFileSync(INDEX_HTML, updated, 'utf8');
    console.log(`index.html actualizado con ${registeredList.length} idiomas (${registeredList.map((m) => m.code).join(', ')}).`);
  }
}

const registry = loadWin(LANGUAGES_FILE).ABYSS_LANGUAGES;
if (!registry) {
  console.error(`No se pudo cargar window.ABYSS_LANGUAGES desde ${LANGUAGES_FILE}.`);
  process.exit(1);
}

const VALUE_FLAGS = ['name', 'code', 'locale', 'intl', 'fallback', 'from', 'date', 'sep'];
const BOOL_FLAGS = ['no-content', 'force', 'sync', 'help'];
const VALID_DATE_FORMATS = ['dmy', 'mdy', 'ymd'];

function printHelp(registry, errorMessage = '') {
  const registered = (registry && Array.isArray(registry.languages))
    ? registry.languages.map((l) => `${l.code} (${l.name})`).join(', ')
    : '(no detectados)';
  const out = errorMessage ? console.error : console.log;
  if (errorMessage) {
    out(`\nError: ${errorMessage}\n`);
  }
  out([
    'ABYSSDB — Gestor de idiomas (public/data/locales/<codigo>/)',
    '',
    'Uso:',
    '  node tools/add-language.mjs <codigo> [opciones]',
    '  node tools/add-language.mjs --sync',
    '  node tools/add-language.mjs --help',
    '',
    'Idiomas ya registrados:',
    `  ${registered}`,
    '',
    'Argumento obligatorio (salvo con --sync o --help):',
    '  <codigo>              Código ISO del idioma en minúsculas (p. ej. ja, fr, pt-br).',
    '                        Nota: para japonés usa "ja" (no "jp", que es el país).',
    '',
    'Opciones:',
    '  --name "<texto>"      Nombre nativo mostrado en el menú desplegable (p. ej. "日本語")',
    '  --code <XX>           Etiqueta corta del botón superior (por defecto: el código en mayúsculas)',
    '  --locale <xx_XX>      Locale Open Graph para compartir enlaces (p. ej. ja_JP)',
    '  --date <dmy|mdy|ymd>  Formato de fechas en el archivo (por defecto: dmy)',
    '                        dmy = DD/MM/AAAA · mdy = MM/DD/AAAA · ymd = AAAA/MM/DD',
    '  --intl <tag>          Etiqueta BCP 47 para ordenar listas (por defecto: <codigo>)',
    '  --fallback <lang>     Idioma de respaldo si falta una clave (por defecto: en)',
    '  --from <lang>         Idioma plantilla para copiar los textos (por defecto: en)',
    '  --sep <char>          Separador de miles: "." o "," (por defecto: según --date)',
    '  --no-content          Crear solo ui.js (sin timeline.js, collections.js ni archive.js)',
    '  --force               Regenerar los archivos si el idioma ya existe',
    '  --sync                Solo sincronizar los bloques de idiomas en index.html',
    '  -h, --help            Mostrar esta ayuda',
    '',
    'Ejemplos:',
    '  node tools/add-language.mjs ja --name "日本語" --code JA --locale ja_JP --date ymd',
    '  node tools/add-language.mjs fr --name "Français" --code FR --locale fr_FR --date dmy',
    '  node tools/add-language.mjs --sync',
    '',
    'Después de añadir y traducir public/data/locales/<codigo>/:',
    '  node tools/build-seo.mjs   (genera las páginas estáticas SEO y sitemap.xml)',
    ''
  ].join('\n'));
}

if (args.includes('--help') || args.includes('-h')) {
  printHelp(registry);
  process.exit(0);
}

if (args.length === 0) {
  printHelp(registry);
  process.exit(1);
}

// Validar flags desconocidas o sin valor
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (!a.startsWith('-')) continue;
  if (!a.startsWith('--')) {
    printHelp(registry, `Opción desconocida: "${a}".`);
    process.exit(1);
  }
  const name = a.slice(2);
  if (BOOL_FLAGS.includes(name)) continue;
  if (VALUE_FLAGS.includes(name)) {
    const next = args[i + 1];
    if (!next || next.startsWith('--')) {
      printHelp(registry, `La opción "${a}" necesita un valor.`);
      process.exit(1);
    }
    i++;
    continue;
  }
  printHelp(registry, `Opción desconocida: "${a}".`);
  process.exit(1);
}

if (SYNC_ONLY) {
  syncIndexHtml(registry);
  process.exit(0);
}

const code = (args[0] && !args[0].startsWith('--') ? args[0] : '').trim().toLowerCase();
if (!code) {
  printHelp(registry, 'Falta el código del idioma (por ejemplo: ja, fr, de).');
  process.exit(1);
}
if (!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(code)) {
  printHelp(registry, `Código de idioma no válido: "${code}". Usa formato ISO como "ja", "fr" o "pt-br".`);
  process.exit(1);
}

function flag(name, fallback = '') {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
}

const shortCode = (flag('code') || code.split('-')[0]).toUpperCase();
const nativeName = flag('name') || shortCode;
const locale = flag('locale') || `${code.split('-')[0]}_${shortCode}`;
const intl = flag('intl') || code;
const fallback = flag('fallback') || registry.fallbackLanguage || 'en';
const fromLang = flag('from') || fallback;
const dateFormat = flag('date') || 'dmy';
if (!VALID_DATE_FORMATS.includes(dateFormat)) {
  printHelp(registry, `Formato de fecha no válido: "${dateFormat}". Usa "dmy", "mdy" o "ymd".`);
  process.exit(1);
}
const thousandsSep = flag('sep') || (dateFormat === 'dmy' ? '.' : ',');
const force = hasFlag('force');
const withContent = !hasFlag('no-content');

const existingIdx = registry.languages.findIndex((l) => l.code === code);
if (existingIdx >= 0 && !force) {
  printHelp(registry, `El idioma "${code}" ya existe en ${LANGUAGES_FILE}. Usa --force para regenerarlo.`);
  process.exit(1);
}

const langEntry = {
  code,
  name: nativeName,
  shortCode,
  locale,
  intl,
  fallback,
  match: [`^${code.split('-')[0]}\\b`],
  dateFormat,
  thousandsSep,
  percentSpace: dateFormat === 'dmy',
  seo: {
    dir: code,
    species: 'species',
    zones: 'zones',
    archive: 'archive',
    about: 'about',
    support: 'support',
    zoneSlugs: {
      'mesopelagic': 'mesopelagic',
      'upper-bathypelagic': 'upper-bathypelagic',
      'lower-bathypelagic': 'lower-bathypelagic',
      'abyssal': 'abyssal',
      'hadal': 'hadal'
    }
  }
};

if (existingIdx >= 0) registry.languages[existingIdx] = langEntry;
else registry.languages.push(langEntry);

fs.writeFileSync(
  LANGUAGES_FILE,
  '/* Registro de idiomas de ABYSSDB.\n' +
  '   Para añadir un idioma nuevo ejecuta: node tools/add-language.mjs <codigo> --name "Nombre" --code XX */\n' +
  'window.ABYSS_LANGUAGES = ' + JSON.stringify(registry, null, 2) + ';\n',
  'utf8'
);

const langDir = path.join(LOCALES_DIR, code);
fs.mkdirSync(langDir, { recursive: true });

const refData = loadLocaleFolder(fromLang);
const refUi = (refData.ABYSS_LOCALES && refData.ABYSS_LOCALES[fromLang]) || {};
const refContent = (refData.ABYSS_LOCALE_CONTENT && refData.ABYSS_LOCALE_CONTENT[fromLang]) || {};

// 1) ui.js (solo las claves con valor vacío; los campos vacíos usan el idioma de respaldo)
const uiOutPath = path.join(langDir, 'ui.js');
if (!fs.existsSync(uiOutPath) || force) {
  const template = {};
  for (const k of Object.keys(refUi)) {
    template[k] = k === 'languageToggleCode' ? shortCode : '';
  }
  if (!('languageToggleCode' in template)) template.languageToggleCode = shortCode;
  fs.writeFileSync(
    uiOutPath,
    `/* Textos de interfaz (UI) para "${code}" (${nativeName}). Los valores vacíos ("") usan el idioma de respaldo. */\n` +
    'window.ABYSS_LOCALES = window.ABYSS_LOCALES || {};\n' +
    `window.ABYSS_LOCALES[${JSON.stringify(code)}] = ` + JSON.stringify(template, null, 2) + ';\n',
    'utf8'
  );
  console.log(`Creado ${uiOutPath} (claves vacías desde ${fromLang}).`);
}

if (withContent) {
  const tlWin = loadWin(path.join(ROOT, 'public/data/timeline.js'));
  const cdWin = loadWin(path.join(ROOT, 'public/data/collection-descriptions.js'));
  const arWin = loadWin(path.join(ROOT, 'public/data/archive.js'));

  // 2) timeline.js
  const tlOutPath = path.join(langDir, 'timeline.js');
  if (!fs.existsSync(tlOutPath) || force) {
    const timelineUiSrc = (refContent.timeline && refContent.timeline.ui) || {};
    const timelineUi = {};
    for (const k of Object.keys(timelineUiSrc)) timelineUi[k] = '';
    const timelineEvents = {};
    ((tlWin.TIMELINE_DATA && tlWin.TIMELINE_DATA.events) || []).forEach((ev, idx) => {
      const ref = (refContent.timeline && refContent.timeline.events && refContent.timeline.events[String(idx)]) || {};
      timelineEvents[String(idx)] = {
        _year: ev.year,
        _refTitle: ref.title || '',
        title: '',
        text: ''
      };
    });
    fs.writeFileSync(
      tlOutPath,
      `/* Línea temporal para "${code}" (${nativeName}). Los campos vacíos usan el idioma de respaldo. */\n` +
      'window.ABYSS_LOCALE_CONTENT = window.ABYSS_LOCALE_CONTENT || {};\n' +
      `window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}] = window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}] || {};\n` +
      `window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}].timeline = ` + JSON.stringify({ ui: timelineUi, events: timelineEvents }, null, 2) + ';\n',
      'utf8'
    );
    console.log(`Creado ${tlOutPath}`);
  }

  // 3) collections.js
  const colOutPath = path.join(langDir, 'collections.js');
  if (!fs.existsSync(colOutPath) || force) {
    const collUiSrc = (refContent.collections && refContent.collections.ui) || {};
    const collUi = {};
    for (const k of Object.keys(collUiSrc)) collUi[k] = '';
    const collItems = {};
    for (const k of Object.keys((cdWin.COLLECTION_DESCRIPTIONS && cdWin.COLLECTION_DESCRIPTIONS.collections) || {})) {
      const refArr = (refContent.collections && refContent.collections.items && refContent.collections.items[k]) || [];
      collItems[k] = Array.isArray(refArr) ? refArr.map(() => '') : [''];
    }
    fs.writeFileSync(
      colOutPath,
      `/* Descripciones de colecciones para "${code}" (${nativeName}). Los campos vacíos usan el idioma de respaldo. */\n` +
      'window.ABYSS_LOCALE_CONTENT = window.ABYSS_LOCALE_CONTENT || {};\n' +
      `window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}] = window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}] || {};\n` +
      `window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}].collections = ` + JSON.stringify({ ui: collUi, items: collItems }, null, 2) + ';\n',
      'utf8'
    );
    console.log(`Creado ${colOutPath}`);
  }

  // 4) archive.js
  const arOutPath = path.join(langDir, 'archive.js');
  if (!fs.existsSync(arOutPath) || force) {
    const arTags = {};
    for (const k of Object.keys((arWin.ARCHIVE_DATA && arWin.ARCHIVE_DATA.tags) || {})) {
      arTags[k] = '';
    }
    const arEntries = {};
    for (const entry of (arWin.ARCHIVE_DATA && arWin.ARCHIVE_DATA.entries) || []) {
      const ref = (refContent.archive && refContent.archive.entries && refContent.archive.entries[entry.id]) || {};
      arEntries[entry.id] = {
        _refTitle: ref.title || '',
        title: '',
        excerpt: '',
        headerCaption: '',
        body: []
      };
    }
    fs.writeFileSync(
      arOutPath,
      `/* Etiquetas y artículos del archivo para "${code}" (${nativeName}). Los campos vacíos usan el idioma de respaldo. */\n` +
      'window.ABYSS_LOCALE_CONTENT = window.ABYSS_LOCALE_CONTENT || {};\n' +
      `window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}] = window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}] || {};\n` +
      `window.ABYSS_LOCALE_CONTENT[${JSON.stringify(code)}].archive = ` + JSON.stringify({ tags: arTags, entries: arEntries }, null, 2) + ';\n',
      'utf8'
    );
    console.log(`Creado ${arOutPath}`);
  }
}

syncIndexHtml(registry);
console.log(`\nIdioma "${code}" (${nativeName}) listo en ${langDir}/. No hace falta compilar nada.`);
