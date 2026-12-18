/* ================================================================
   Genera public/data/fao-presence.js — «Presencia por zona FAO» de cada especie.

   Uso (desde la raíz de ABYSS WEB, Node 18 o superior, sin dependencias):
     node tools/build-fao-presence.mjs
     node tools/build-fao-presence.mjs --only "Eptatretus atami"   (solo una especie)
     node tools/build-fao-presence.mjs --gbif                       (añade una muestra de GBIF)
     node tools/build-fao-presence.mjs --fao ruta/fao_major.json   (zonas FAO desde archivo local)

   Qué hace:
     1. Lee public/data/species.js (los nombres en latín).
     2. Descarga una vez las 19 grandes zonas de pesca de la FAO (GeoServer de la FAO,
        capa FAO_AREAS_ERASE_LOWRES, nivel MAJOR) y la guarda en tools/cache/.
     3. Por especie, pide a OBIS los registros agrupados en celdas geohash de precisión 3
        (≈ 156 × 156 km) y asigna cada celda a su zona FAO.
     4. Marca las celdas «aisladas» (por verificar), con los mismos criterios que Halios:
          · fuera de las zonas FAO citadas para la especie, si la especie tiene en
            species.js el campo opcional  "fao_areas": [27, 34, 37]  (p. ej. las de FishBase);
          · o en un grupo de celdas separado más de 1500 km del grupo principal y con
            muy pocos registros (≤ 3 celdas o < 1 % del total).
     5. Escribe public/data/fao-presence.js (se carga con <script>, funciona en file://).

   Formato de cada celda: [geohash, registros, zonaFAO, aislada (0/1)]
   ================================================================ */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SPECIES_FILE = path.join(ROOT, 'public/data/species.js');
const OUT_FILE = path.join(ROOT, 'public/data/fao-presence.js');
const CACHE_DIR = path.join(ROOT, 'tools/cache');
const FAO_CACHE = path.join(CACHE_DIR, 'fao_major.json');
const FAO_URL = 'https://www.fao.org/fishery/geoserver/fifao/ows?service=WFS&request=GetFeature&version=1.0.0' +
  '&typeName=FAO_AREAS_ERASE_LOWRES&outputFormat=json&CQL_FILTER=' + encodeURIComponent("F_LEVEL='MAJOR'");
const FAO_FALLBACK_URL = 'https://geo.vliz.be/geoserver/MarineRegions/ows?service=WFS&request=GetFeature&version=1.0.0' +
  '&typeName=MarineRegions:fao&outputFormat=application/json';
const PRECISION = 3;
const ISOLATION_KM = 1500;

const args = process.argv.slice(2);
const arg = (name) => { const i = args.indexOf(name); return i < 0 ? null : (args[i + 1] || ''); };
const ONLY = arg('--only');
const USE_GBIF = args.includes('--gbif');
const GBIF_MAX = Number(arg('--gbif-max')) || 3000;
const FAO_LOCAL = arg('--fao');
if (ONLY === '' || FAO_LOCAL === '') { console.error('Falta el valor de --only o --fao.'); process.exit(1); }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function getJSON(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'ABYSSDB build-fao-presence' }, signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) {
      if (i >= tries) throw new Error(url + ' → ' + e.message);
      await sleep(800 * i);
    }
  }
}

/* ---------- Geohash ---------- */
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';
function geohashEncode(lat, lon, precision) {
  let latR = [-90, 90], lonR = [-180, 180], hash = '', bit = 0, ch = 0, even = true;
  while (hash.length < precision) {
    const r = even ? lonR : latR, v = even ? lon : lat, mid = (r[0] + r[1]) / 2;
    if (v >= mid) { ch = (ch << 1) | 1; r[0] = mid; } else { ch <<= 1; r[1] = mid; }
    even = !even;
    if (++bit === 5) { hash += B32[ch]; bit = 0; ch = 0; }
  }
  return hash;
}
function geohashBounds(hash) {
  let latR = [-90, 90], lonR = [-180, 180], even = true;
  for (const c of hash) {
    const d = B32.indexOf(c);
    for (let b = 4; b >= 0; b--) {
      const r = even ? lonR : latR, mid = (r[0] + r[1]) / 2;
      if ((d >> b) & 1) r[0] = mid; else r[1] = mid;
      even = !even;
    }
  }
  return { s: latR[0], n: latR[1], w: lonR[0], e: lonR[1] };
}

/* ---------- Geometría ---------- */
function ringContains(ring, x, y) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1], xj = ring[j][0], yj = ring[j][1];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function polyContains(poly, x, y) {
  if (!ringContains(poly[0], x, y)) return false;
  for (let k = 1; k < poly.length; k++) if (ringContains(poly[k], x, y)) return false;
  return true;
}
function segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
  let t = len ? ((px - ax) * dx + (py - ay) * dy) / len : 0;
  t = Math.max(0, Math.min(1, t));
  const x = ax + t * dx - px, y = ay + t * dy - py;
  return x * x + y * y;
}
function haversineKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b[1] - a[1]) * rad, dLon = (b[0] - a[0]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* ---------- Zonas FAO ---------- */
async function loadFaoAreas() {
  let gj;
  if (FAO_LOCAL) gj = JSON.parse(fs.readFileSync(FAO_LOCAL, 'utf8'));
  else if (fs.existsSync(FAO_CACHE)) gj = JSON.parse(fs.readFileSync(FAO_CACHE, 'utf8'));
  else {
    console.log('Descargando zonas FAO…');
    try {
      gj = await getJSON(FAO_URL, 2);
    } catch (e) {
      console.warn('FAO GeoServer no disponible (' + e.message + '), usando MarineRegions…');
      gj = await getJSON(FAO_FALLBACK_URL);
    }
    fs.mkdirSync(CACHE_DIR, { recursive: true });
    fs.writeFileSync(FAO_CACHE, JSON.stringify(gj));
  }
  const areas = [];
  for (const f of gj.features || []) {
    const p = f.properties || {};
    if (p.F_LEVEL && String(p.F_LEVEL).toUpperCase() !== 'MAJOR') continue;
    const code = Number(p.F_AREA || p.F_CODE || p.zone);
    if (!code || !f.geometry) continue;
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const poly of polys) {
      let w = 180, e = -180, s = 90, n = -90;
      for (const [x, y] of poly[0]) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
      areas.push({ code, poly, bbox: [w, s, e, n] });
    }
  }
  if (!areas.length) throw new Error('No se encontraron zonas FAO de nivel MAJOR en el GeoJSON.');
  console.log('Zonas FAO cargadas:', new Set(areas.map((a) => a.code)).size);
  return areas;
}

function areaAt(areas, x, y) {
  for (const a of areas) {
    const b = a.bbox;
    if (x < b[0] || x > b[2] || y < b[1] || y > b[3]) continue;
    if (polyContains(a.poly, x, y)) return a.code;
  }
  return 0;
}

/* Zona de una celda: votación entre 9 puntos de la celda; si todos caen en tierra,
   la zona cuyo borde esté más cerca del centro. */
function areaOfCell(areas, hash) {
  const b = geohashBounds(hash), votes = new Map();
  for (const fy of [0.5, 0.2, 0.8]) for (const fx of [0.5, 0.2, 0.8]) {
    const code = areaAt(areas, b.w + (b.e - b.w) * fx, b.s + (b.n - b.s) * fy);
    if (code) votes.set(code, (votes.get(code) || 0) + 1);
  }
  if (votes.size) return [...votes].sort((p, q) => q[1] - p[1])[0][0];
  const cx = (b.w + b.e) / 2, cy = (b.s + b.n) / 2;
  let best = 0, bestD = Infinity;
  for (const a of areas) {
    const bb = a.bbox;
    const bx = Math.max(bb[0] - cx, 0, cx - bb[2]), by = Math.max(bb[1] - cy, 0, cy - bb[3]);
    if (bx * bx + by * by > Math.min(bestD, 100)) continue;           // más de ~10° de la caja
    for (const ring of a.poly) for (let i = 1; i < ring.length; i++) {
      const d = segDist2(cx, cy, ring[i - 1][0], ring[i - 1][1], ring[i][0], ring[i][1]);
      if (d < bestD) { bestD = d; best = a.code; }
    }
  }
  return best;
}

/* ---------- Registros ---------- */
async function obisCells(name) {
  const url = `https://api.obis.org/v3/occurrence/grid/${PRECISION}?scientificname=${encodeURIComponent(name)}`;
  const gj = await getJSON(url);
  const cells = new Map();
  for (const f of gj.features || []) {
    const p = f.properties || {};
    const n = Number(p.n ?? p.count ?? p.records ?? 1) || 1;
    const ring = f.geometry && (f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0]);
    if (!ring) continue;
    let w = 180, e = -180, s = 90, nn = -90;
    for (const [x, y] of ring) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > nn) nn = y; }
    const hash = geohashEncode((s + nn) / 2, (w + e) / 2, PRECISION);
    cells.set(hash, (cells.get(hash) || 0) + n);
  }
  return cells;
}

async function gbifAdd(name, cells) {
  let offset = 0, added = 0;
  while (offset < GBIF_MAX) {
    const url = 'https://api.gbif.org/v1/occurrence/search?hasCoordinate=true&hasGeospatialIssue=false&limit=300' +
      `&offset=${offset}&scientificName=${encodeURIComponent(name)}`;
    const data = await getJSON(url);
    for (const r of data.results || []) {
      if (typeof r.decimalLatitude !== 'number' || typeof r.decimalLongitude !== 'number') continue;
      const hash = geohashEncode(r.decimalLatitude, r.decimalLongitude, PRECISION);
      cells.set(hash, (cells.get(hash) || 0) + 1);
      added++;
    }
    if (data.endOfRecords || !(data.results || []).length) break;
    offset += 300;
    await sleep(150);
  }
  return added;
}

/* ---------- Registros aislados ---------- */
function markIsolated(list, allowed) {
  const total = list.reduce((s, c) => s + c.n, 0) || 1;
  // 1) fuera de las zonas citadas
  if (allowed && allowed.length) list.forEach((c) => { if (!allowed.includes(c.fao)) c.iso = 1; });
  // 2) grupos separados más de 1500 km (enlace simple) entre las celdas restantes
  const rest = list.filter((c) => !c.iso);
  const group = new Array(rest.length).fill(-1);
  let g = 0;
  for (let i = 0; i < rest.length; i++) {
    if (group[i] >= 0) continue;
    group[i] = g;
    const stack = [i];
    while (stack.length) {
      const k = stack.pop();
      for (let j = 0; j < rest.length; j++) {
        if (group[j] < 0 && haversineKm(rest[k].c, rest[j].c) <= ISOLATION_KM) { group[j] = g; stack.push(j); }
      }
    }
    g++;
  }
  if (g > 1) {
    const sums = new Array(g).fill(0), counts = new Array(g).fill(0);
    rest.forEach((c, i) => { sums[group[i]] += c.n; counts[group[i]]++; });
    const main = sums.indexOf(Math.max(...sums));
    rest.forEach((c, i) => {
      const k = group[i];
      if (k !== main && (counts[k] <= 3 || sums[k] / total < 0.01)) c.iso = 1;
    });
  }
}

/* ---------- Principal ---------- */
async function main() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(SPECIES_FILE, 'utf8'), ctx);
  let species = (ctx.window.ABYSS_DATA && ctx.window.ABYSS_DATA.species) || [];
  if (ONLY) species = species.filter((s) => (s.latin || '').toLowerCase() === ONLY.toLowerCase());
  if (!species.length) throw new Error('No hay especies que procesar.');

  const areas = await loadFaoAreas();
  let out = { generated: new Date().toISOString().slice(0, 10), source: USE_GBIF ? 'OBIS + GBIF' : 'OBIS', precision: PRECISION, species: {} };
  // Datos anteriores: se conservan las especies que no se procesen o cuya descarga falle.
  const prev = { window: {} };
  if (fs.existsSync(OUT_FILE)) vm.runInNewContext(fs.readFileSync(OUT_FILE, 'utf8'), prev);
  const old = (prev.window.FAO_PRESENCE && prev.window.FAO_PRESENCE.species) || {};
  if (ONLY && prev.window.FAO_PRESENCE) out = Object.assign(prev.window.FAO_PRESENCE, { generated: out.generated });
  const failed = [];

  for (const sp of species) {
    const name = String(sp.latin || '').trim();
    if (!name) continue;
    process.stdout.write(name.padEnd(36));
    try {
      const cells = await obisCells(name);
      const fromGbif = USE_GBIF ? await gbifAdd(name, cells) : 0;
      const allowed = Array.isArray(sp.fao_areas) ? sp.fao_areas.map(Number) : null;
      const list = [...cells].map(([hash, n]) => {
        const b = geohashBounds(hash);
        return { hash, n, fao: areaOfCell(areas, hash), iso: 0, c: [(b.w + b.e) / 2, (b.s + b.n) / 2] };
      });
      markIsolated(list, allowed);
      list.sort((a, b) => b.n - a.n);
      out.species[name.toLowerCase()] = {
        total: list.reduce((s, c) => s + c.n, 0),
        cells: list.map((c) => [c.hash, c.n, c.fao, c.iso])
      };
      const iso = list.filter((c) => c.iso).length;
      console.log(`${list.length} celdas, ${iso} aisladas${USE_GBIF ? `, ${fromGbif} de GBIF` : ''}`);
    } catch (e) {
      const key = name.toLowerCase();
      if (old[key]) out.species[key] = old[key];
      failed.push(name);
      console.log('ERROR: ' + e.message + (old[key] ? ' (se conservan los datos anteriores)' : ''));
    }
    await sleep(250);
  }

  const header = '/* Generado por tools/build-fao-presence.mjs — no editar a mano.\n' +
    '   Celdas: [geohash, registros, zona FAO, aislada (0/1)]. Fuente: ' + out.source + '. */\n';
  // Escritura en dos pasos: si se interrumpe, el archivo anterior sigue entero.
  fs.writeFileSync(OUT_FILE + '.tmp', header + 'window.FAO_PRESENCE = ' + JSON.stringify(out) + ';\n');
  fs.renameSync(OUT_FILE + '.tmp', OUT_FILE);
  if (failed.length) { console.warn(`\n${failed.length} especies con error: ${failed.join(', ')}`); process.exitCode = 1; }
  console.log('\nEscrito', path.relative(ROOT, OUT_FILE));
}

main().catch((e) => { console.error(e.message); process.exit(1); });
