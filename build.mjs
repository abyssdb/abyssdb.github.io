// Genera dist/ optimizada. Uso (en la raíz del sitio): npm i -D esbuild sharp && node build.mjs
import { promises as fs } from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { transform } from 'esbuild';
import sharp from 'sharp';
import ffmpeg from 'ffmpeg-static';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';

const ROOT = process.cwd(), DIST = path.join(ROOT, 'dist');
const SKIP = new Set([
  'dist',
  '.cache-video',
  'node_modules',
  '.git',
  '.github',
  '.gitignore',
  '.DS_Store',
  'build.mjs',
  'package.json',
  'package-lock.json',
  'README.md',
  'README.technical.md',
  'tools',
  'data.json',
]);

async function walk(dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    if (e.name === '.DS_Store') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await walk(p)); else out.push(p);
  }
  return out;
}

await fs.rm(DIST, { recursive: true, force: true });
await fs.mkdir(DIST);
for (const name of await fs.readdir(ROOT)) {
  if (!SKIP.has(name)) {
    await fs.cp(path.join(ROOT, name), path.join(DIST, name), {
      recursive: true,
      filter: src => path.basename(src) !== '.DS_Store',
    });
  }
}

const files = await walk(DIST);

// 1) Minificar JS y CSS
for (const f of files.filter(f => /\.(js|css)$/.test(f) && !/\.min\./.test(f))) {
  const loader = f.endsWith('.js') ? 'js' : 'css';
  const { code } = await transform(await fs.readFile(f, 'utf8'), { loader, minify: true, charset: 'utf8' });
  await fs.writeFile(f, code);
}

// 2) Recomprimir imágenes (mismo nombre y formato; solo si pesan menos)
for (const f of files.filter(f => /\.(png|jpe?g|webp)$/i.test(f) && !f.includes('favicon'))) {
  const input = await fs.readFile(f);
  const width = f.includes(path.join('logo', 'logos')) ? 360 : f.includes('aboutme') ? 640 : 1600;
  let img = sharp(input).rotate().resize({ width, height: 1600, fit: 'inside', withoutEnlargement: true });
  if (/png$/i.test(f)) img = img.png({ palette: true, quality: 85, compressionLevel: 9 });
  else if (/webp$/i.test(f)) img = img.webp({ quality: 80 });
  else img = img.jpeg({ quality: 80, mozjpeg: true });
  const output = await img.toBuffer();
  if (output.length < input.length) await fs.writeFile(f, output);
}

// Vídeos: H.264, máx. 1280 px de ancho y arranque rápido. El resultado se guarda en
// .cache-video/ para no recodificar lo que no ha cambiado.
const run = promisify(execFile), CACHE = path.join(ROOT, '.cache-video');
await fs.mkdir(CACHE, { recursive: true });
// Varios a la vez: cada «trabajador» toma el siguiente vídeo de la lista al terminar
const videos = files.filter(f => /\.mp4$/i.test(f));
async function encode(f) {
  const input = await fs.readFile(f);
  // Los vídeos de especie van sin sonido y máx. 960 px para fluidez en móviles modestos; el resto conserva audio y 1280 px
  const isSpeciesVideo = f.includes('species_videos');
  const maxWidth = isSpeciesVideo ? 960 : 1280;
  const audio = isSpeciesVideo ? ['-an'] : ['-c:a', 'aac', '-b:a', '96k'];
  const args = ['-c:v', 'libx264', '-preset', 'slow', '-crf', '28',
    '-profile:v', 'main', '-level', '3.1', '-pix_fmt', 'yuv420p',
    '-vf', `scale='trunc(min(${maxWidth},iw)/2)*2':-2`, ...audio, '-movflags', '+faststart'];
  const key = createHash('sha1').update(input).update(args.join(' ')).digest('hex');
  const cached = path.join(CACHE, key + '.mp4');
  if (!await fs.access(cached).then(() => true, () => false)) {
    const tmp = `${cached}.${videos.length}.tmp.mp4`;
    await run(ffmpeg, ['-y', '-v', 'error', '-i', f, ...args, tmp]);
    await fs.rename(tmp, cached);
  }
  const { size } = await fs.stat(cached);
  if (size < input.length) await fs.copyFile(cached, f);
  console.log(path.relative(DIST, f), (input.length / 1e6).toFixed(1), '→', (Math.min(size, input.length) / 1e6).toFixed(1), 'MB');
}
await Promise.all(Array.from({ length: os.availableParallelism() }, async () => {
  while (videos.length) await encode(videos.shift());
}));

// Lista de vídeos y escalas disponibles, para que el visor no tenga que pedirlos
const listOf = (dir, ext) => fs.readdir(path.join(DIST, 'public', dir))
  .then(names => names.filter(n => n.toLowerCase().endsWith(ext)), () => []);
const media = JSON.stringify({ video: await listOf('species_videos', '.mp4'), scale: await listOf('species_scale', '.png') });

// 3) HTML: un solo CSS, fuentes sin bloquear, perf.js en línea, logo con medidas
const local = (page, ref) => ref.startsWith('/') ? path.join(DIST, ref) : path.join(path.dirname(page), ref);
const exists = p => fs.access(p).then(() => true, () => false);

for (const page of files.filter(f => f.endsWith('.html'))) {
  let html = await fs.readFile(page, 'utf8');

  const links = [...html.matchAll(/<link rel="stylesheet" href="((?!https?:)[^"]+\.css)">\s*/g)];
  if (links.length > 1) {
    let css = '';
    for (const [, href] of links) css += await fs.readFile(local(page, href), 'utf8');
    const bundle = links[0][1].replace(/[^/]+$/, 'app.min.css');
    await fs.writeFile(local(page, bundle), css);
    links.forEach(([tag], i) => { html = html.replace(tag, () => i ? '' : `<link rel="stylesheet" href="${bundle}">\n  `); });
  }

  html = html.replace(/<link\b[^>]*fonts\.googleapis\.com\/css[^>]*>/g, tag => {
    if (!/rel="stylesheet"/.test(tag)) return tag;
    const t = tag.replace('display=swap', 'display=optional');
    return t.replace('<link', '<link media="print" onload="this.media=\'all\'"') + `<noscript>${t}</noscript>`;
  });

  const perf = html.match(/<script src="([^"]*perf\.js)"><\/script>/);
  if (perf) {
    const code = await fs.readFile(local(page, perf[1]), 'utf8');
    html = html.replace(perf[0], () => `<script>${code}</script>`);
  }

  const logo = html.match(/<img class="menu-logo" src="([^"]+)"/);
  if (logo && await exists(local(page, logo[1]))) {
    const { width, height } = await sharp(local(page, logo[1])).metadata();
    html = html.replace(logo[0], () => `${logo[0]} width="${width}" height="${height}" fetchpriority="high"`);
  }
  // En móvil el menú nace oculto y el botón visible: evita el CLS antes de ejecutar app.js
  const early = `<script>if(matchMedia('(max-width: 900px), (max-height: 560px)').matches){document.getElementById('menuWrap').classList.add('hidden');var _mb=document.getElementById('openMenuBtn');if(_mb)_mb.classList.add('visible');}</script>`;
  html = html.replace(/<div class="menu-wrap" id="menuWrap">/, tag => tag + early);

  // La foto de «Acerca de» y la imagen del homenaje no se ven al entrar: se piden solo cuando hace falta
  html = html.replace('<img class="about-photo"', '<img class="about-photo" loading="lazy"');
  html = html.replace('<img class="tribute-image"', '<img class="tribute-image" loading="lazy" decoding="async"');
  // Los scripts no detienen la lectura del HTML y conservan su orden
  html = html.replace(/<script src="(?!https?:)/g, '<script defer src="');

  // Carga en calma (móvil): sin animaciones hasta el primer gesto; la de entrada, hasta navegar
  const calm = `<style>html.calm *,html.calm *::before,html.calm *::after{animation:none!important}html.still .view.active,html.still .info-reveal{animation:none!important;transition:none!important;opacity:1!important;transform:none!important;filter:none!important}</style><script>(function(){var d=document.documentElement;if(!matchMedia('(max-width: 900px)').matches)return;d.classList.add('calm','still');addEventListener('pointerdown',function(){d.classList.remove('calm')},{once:true,passive:true});addEventListener('click',function f(e){if(e.target.closest('.menu button')){d.classList.remove('still');removeEventListener('click',f,true)}},true)})()</script>`;
  html = html.replace('</head>', () => calm + '</head>');

  // Las páginas sin el botón de escala o la analítica los reciben aquí
  if (!html.includes('viewer-scale.js'))
    html = html.replace(/<script defer src="([^"]*)viewer-video\.js"><\/script>/, (tag, dir) => `${tag}\n  <script defer src="${dir}viewer-scale.js"></script>`);
  if (!html.includes('analytics.js'))
    html = html.replace(/<script defer src="([^"]*)i18n\.js"><\/script>/, (tag, dir) => `<script defer src="${dir}analytics.js"></script>\n  ${tag}`);

  html = html.replace('</head>', () => `<script>window.ABYSS_MEDIA=${media}</script></head>`);

  // Google Analytics 4 directo (no toca google*.html porque no tiene <head>)
  if (!html.includes('G-00T5NP9EC4')) {
    const ga = `<script async src="https://www.googletagmanager.com/gtag/js?id=G-00T5NP9EC4"></script>\n<script>\n  window.dataLayer = window.dataLayer || [];\n  function gtag(){dataLayer.push(arguments);}\n  gtag('js', new Date());\n  gtag('config', 'G-00T5NP9EC4', { send_page_view: false });\n</script>`;
    html = html.replace('<head>', () => `<head>\n${ga}`);
  }

  // Microsoft Clarity directo en todas las páginas con <head>
  if (!html.includes('101b9cdror5')) {
    const clarity = `<script type="text/javascript">\n  (function(c,l,a,r,i,t,y){\n    c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};\n    t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;\n    y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);\n  })(window, document, "clarity", "script", "101b9cdror5");\n</script>`;
    html = html.replace('<head>', () => `<head>\n${clarity}`);
  }

  // Cada archivo lleva la huella de su contenido (?v=…): el móvil no puede usar una copia vieja
  for (const [ref] of [...html.matchAll(/(?<=(?:src|href)=")(?!https?:)[^"?]+\.(?:js|css)(?=")/g)]) {
    if (!await exists(local(page, ref))) continue;
    const v = createHash('sha1').update(await fs.readFile(local(page, ref))).digest('hex').slice(0, 8);
    html = html.split(`="${ref}"`).join(`="${ref}?v=${v}"`);
  }

  await fs.writeFile(page, html);
}
console.log('Listo: sube el contenido de dist/');
