#!/usr/bin/env node
/* Elimina idiomas de ABYSSDB de forma limpia y segura.

   Uso, desde la raíz del proyecto:
     node tools/remove-language.mjs --ja
     node tools/remove-language.mjs --es
     node tools/remove-language.mjs ja
     node tools/remove-language.mjs --ja --fr

   Opciones:
     --dry-run     Muestra qué se eliminaría sin borrar ni modificar nada
     --keep-seo    No borra la carpeta SEO generada en la raíz (p. ej. ja/)
     --build-seo   Ejecuta node tools/build-seo.mjs al terminar
     --help, -h    Muestra esta ayuda */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LANGUAGES_FILE = path.join(ROOT, 'public/data/languages.js');
const LOCALES_DIR = path.join(ROOT, 'public/data/locales');
const ADD_SCRIPT = path.join(ROOT, 'tools/add-language.mjs');
const SEO_SCRIPT = path.join(ROOT, 'tools/build-seo.mjs');

const RESERVED_FLAGS = new Set(['dry-run', 'keep-seo', 'build-seo', 'help']);
const rawArgs = process.argv.slice(2);

let dryRun = false;
let keepSeo = false;
let buildSeo = false;
let showHelp = false;
const targetCodes = [];

for (const arg of rawArgs) {
  if (arg === '--help' || arg === '-h') {
    showHelp = true;
  } else if (arg === '--dry-run') {
    dryRun = true;
  } else if (arg === '--keep-seo') {
    keepSeo = true;
  } else if (arg === '--build-seo') {
    buildSeo = true;
  } else if (arg.startsWith('--')) {
    const candidate = arg.slice(2).trim().toLowerCase();
    if (!candidate || RESERVED_FLAGS.has(candidate)) continue;
    targetCodes.push(candidate);
  } else {
    const candidate = arg.trim().toLowerCase();
    if (candidate) targetCodes.push(candidate);
  }
}

function loadWin(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(filePath, 'utf8'), ctx, { filename: filePath });
  return ctx.window;
}

const registry = loadWin(LANGUAGES_FILE).ABYSS_LANGUAGES;
if (!registry || !Array.isArray(registry.languages)) {
  console.error(`No se pudo cargar window.ABYSS_LANGUAGES desde ${LANGUAGES_FILE}.`);
  process.exit(1);
}

const uniqueTargets = [...new Set(targetCodes)];

if (showHelp || !uniqueTargets.length) {
  const registered = registry.languages.map((l) => `${l.code} (${l.name})`).join(', ') || '(ninguno)';
  console.log([
    'ABYSSDB — Eliminador de idiomas',
    '',
    'Uso:',
    '  node tools/remove-language.mjs --<codigo> [opciones]',
    '  node tools/remove-language.mjs --ja',
    '  node tools/remove-language.mjs --es --dry-run',
    '',
    'Opciones:',
    '  --dry-run     Muestra qué se eliminaría sin modificar archivos',
    '  --keep-seo    Conserva la carpeta SEO generada en la raíz (p. ej. ja/)',
    '  --build-seo   Regenera el SEO al terminar (node tools/build-seo.mjs)',
    '  --help, -h    Muestra esta ayuda',
    '',
    `Idiomas registrados actualmente: ${registered}`
  ].join('\n'));
  process.exit(showHelp ? 0 : 1);
}

for (const code of uniqueTargets) {
  if (!/^[a-z]{2,8}(?:-[a-z0-9]{2,8})*$/.test(code)) {
    console.error(`Código de idioma no válido: "${code}". Usa códigos como --ja, --es, --fr o --pt-br.`);
    process.exit(1);
  }
}

const existingByCode = new Map(registry.languages.map((l) => [l.code, l]));
const remaining = registry.languages.filter((l) => !uniqueTargets.includes(l.code));

if (remaining.length === 0) {
  console.error('No puedes eliminar todos los idiomas; debe quedar al menos uno registrado.');
  process.exit(1);
}

const missing = uniqueTargets.filter((code) => {
  const inRegistry = existingByCode.has(code);
  const hasLocaleDir = fs.existsSync(path.join(LOCALES_DIR, code));
  const hasRootDir = fs.existsSync(path.join(ROOT, code));
  return !inRegistry && !hasLocaleDir && !hasRootDir;
});

if (missing.length === uniqueTargets.length) {
  console.error(`No se encontró ninguno de los idiomas indicados: ${missing.join(', ')}.`);
  console.error(`Idiomas registrados: ${registry.languages.map((l) => l.code).join(', ')}`);
  process.exit(1);
}

const actions = [];
const seoDirsToRemove = new Set();

for (const code of uniqueTargets) {
  const entry = existingByCode.get(code);
  if (entry) {
    actions.push(`Quitar "${code}" (${entry.name}) de public/data/languages.js`);
  }
  const localeDir = path.join(LOCALES_DIR, code);
  if (fs.existsSync(localeDir)) {
    actions.push(`Eliminar carpeta public/data/locales/${code}/`);
  }
  if (!keepSeo) {
    const seoDirName = (entry && entry.seo && entry.seo.dir) || code;
    if (seoDirName && !['public', 'js', 'css', 'tools', 'lt'].includes(seoDirName)) {
      const seoDirPath = path.join(ROOT, seoDirName);
      if (fs.existsSync(seoDirPath) && fs.statSync(seoDirPath).isDirectory()) {
        seoDirsToRemove.add(seoDirName);
        actions.push(`Eliminar carpeta SEO ${seoDirName}/`);
      }
    }
  }
}

const pickReplacement = (preferred) => {
  for (const cand of preferred) {
    if (remaining.some((l) => l.code === cand)) return cand;
  }
  return remaining[0].code;
};

const prevDefault = registry.defaultLanguage;
const prevFallback = registry.fallbackLanguage;
const prevXDefault = registry.xDefaultLanguage;

const nextRegistry = {
  ...registry,
  languages: remaining
};

if (!remaining.some((l) => l.code === nextRegistry.defaultLanguage)) {
  nextRegistry.defaultLanguage = pickReplacement(['es', 'en']);
  actions.push(`Cambiar defaultLanguage: ${prevDefault} -> ${nextRegistry.defaultLanguage}`);
}
if (!remaining.some((l) => l.code === nextRegistry.fallbackLanguage)) {
  nextRegistry.fallbackLanguage = pickReplacement(['en', 'es']);
  actions.push(`Cambiar fallbackLanguage: ${prevFallback} -> ${nextRegistry.fallbackLanguage}`);
}
if (nextRegistry.xDefaultLanguage && !remaining.some((l) => l.code === nextRegistry.xDefaultLanguage)) {
  nextRegistry.xDefaultLanguage = pickReplacement(['en', 'es']);
  actions.push(`Cambiar xDefaultLanguage: ${prevXDefault} -> ${nextRegistry.xDefaultLanguage}`);
}

actions.push('Sincronizar index.html (node tools/add-language.mjs --sync)');
if (buildSeo) {
  actions.push('Regenerar SEO (node tools/build-seo.mjs)');
}

if (dryRun) {
  console.log('Modo --dry-run (no se ha modificado nada). Acciones previstas:');
  for (const a of actions) console.log(`  - ${a}`);
  process.exit(0);
}

// 1. Actualizar public/data/languages.js
fs.writeFileSync(
  LANGUAGES_FILE,
  '/* Registro de idiomas de ABYSSDB.\n' +
  '   Para añadir un idioma nuevo ejecuta: node tools/add-language.mjs <codigo> --name "Nombre" --code XX */\n' +
  'window.ABYSS_LANGUAGES = ' + JSON.stringify(nextRegistry, null, 2) + ';\n',
  'utf8'
);

// 2. Eliminar carpetas de locales
for (const code of uniqueTargets) {
  const localeDir = path.join(LOCALES_DIR, code);
  if (fs.existsSync(localeDir)) {
    fs.rmSync(localeDir, { recursive: true, force: true });
    console.log(`Eliminado: public/data/locales/${code}/`);
  }
}

// 3. Eliminar carpetas SEO generadas en la raíz
for (const dirName of seoDirsToRemove) {
  const full = path.join(ROOT, dirName);
  if (fs.existsSync(full)) {
    fs.rmSync(full, { recursive: true, force: true });
    console.log(`Eliminado: ${dirName}/`);
  }
}

// 4. Sincronizar index.html usando add-language.mjs --sync
if (fs.existsSync(ADD_SCRIPT)) {
  execFileSync(process.execPath, [ADD_SCRIPT, '--sync'], { stdio: 'inherit', cwd: ROOT });
}

// 5. Regenerar SEO si se pidió --build-seo
if (buildSeo && fs.existsSync(SEO_SCRIPT)) {
  execFileSync(process.execPath, [SEO_SCRIPT], { stdio: 'inherit', cwd: ROOT });
}

console.log(`Listo. Idiomas restantes (${remaining.length}): ${remaining.map((l) => l.code).join(', ')}`);
if (!buildSeo && seoDirsToRemove.size > 0) {
  console.log('Consejo: ejecuta "node tools/build-seo.mjs" para actualizar sitemap y enlaces hreflang.');
}
