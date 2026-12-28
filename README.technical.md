<a id="español"></a>
<div align="center">
  <img src="public/logo/logos/logo.png" alt="ABYSSDB Logo" width="100" height="100">
  <h1>ABYSSDB — Documentación Técnica</h1>
  <p><strong>Arquitectura interna, módulos JS/CSS, esquema de datos, build de producción y pipeline FAO/OBIS</strong></p>
  <p>
    <a href="#español"><img src="https://img.shields.io/badge/Idioma-Español-0284c7?style=for-the-badge" alt="Español"></a>
    <a href="#english"><img src="https://img.shields.io/badge/Language-English-1e293b?style=for-the-badge" alt="English"></a>
  </p>
  <p>
    <a href="README.md">README principal</a> ·
    <a href="#arquitectura-general">Arquitectura</a> ·
    <a href="#orden-de-carga-y-módulos-js">Módulos JS</a> ·
    <a href="#pipeline-de-build-buildmjs">Build</a> ·
    <a href="#pipeline-de-presencia-fao-build-fao-presencemjs">FAO / OBIS</a> ·
    <a href="#esquema-de-datos">Datos</a> ·
    <a href="#desarrollo-local-y-despliegue">Despliegue</a>
  </p>
</div>

---

## Acerca del proyecto

**ABYSSDB** (*Fondo Abisal*) es una **aplicación web estática de página única (SPA)** escrita en HTML5, CSS3 modular y JavaScript vanilla sin frameworks en tiempo de ejecución.

Funciona en **dos modos**:
- **Desarrollo directo (`file://` o servidor estático)**: los archivos fuente en la raíz se ejecutan sin compilación previa ni `node_modules`.
- **Producción optimizada (`dist/`)**: [build.mjs](build.mjs) minifica JS/CSS, agrupa hojas CSS, recomprime imágenes y vídeos (con caché en `.cache-video/`), inserta `perf.js` y `window.ABYSS_MEDIA` en línea, y añade hashes `?v=` para evitar caché obsoleta. Este es el artefacto que despliega GitHub Pages.

---

## Arquitectura general

### Principios de diseño técnico
- **Cero frameworks en el navegador**: la única librería externa en runtime es **MapLibre GL `4.7.1`** (`unpkg.com`) junto con teselas vectoriales y fuentes de **OpenFreeMap** (`tiles.openfreemap.org`), cargadas bajo demanda únicamente al abrir la sub-vista de datos extra (`⇄`) de una ficha de especie.
- **Compatibilidad con `file://`**: todos los datos de `public/data/*.js` se exponen sobre `window` (`window.ABYSS_DATA`, `window.ABYSS_LANGUAGES`, `window.ABYSS_LOCALES`, `window.ABYSS_LOCALE_CONTENT`, `window.TIMELINE_DATA`, `window.FAO_PRESENCE`, `window.ARCHIVE_DATA`, `window.COLLECTION_DESCRIPTIONS`, `window.ABYSS_SOCIAL`), evitando errores CORS al abrir `index.html` desde disco.
- **Fuente de verdad de traducciones**: [public/data/languages.js](public/data/languages.js) y [public/data/locales/](public/data/locales/) (`<lang>/ui.js`, `timeline.js`, `collections.js`, `archive.js`). Cargados directamente con `<script>` y consumidos por `tools/build-seo.mjs`.
- **Desacoplamiento por eventos y observadores**: módulos complementarios (`species-head-more.js`, `fao-presence.js`, `collection-info.js`, `image-viewer.js`, `viewer-video.js`, `viewer-scale.js`, `search-toggle-fx.js`) se enganchan al DOM con `MutationObserver` / `ResizeObserver` y eventos globales, sin parchear los internos de `app.js`.

### Vistas de la SPA (`data-view`)
Declaradas dentro de `#stageBody` en [index.html](index.html):
1. `info`: portada interactiva, línea temporal (`#tline`), diagrama interactivo de zonas oceánicas (`#zdive`) y carrusel «¿Sabías que…?».
2. `archive`: archivo/blog técnico con búsqueda, filtro por etiquetas, orden cronológico persistido, barra de progreso de lectura y multimedia.
3. `about`: biografía del autor con reproductor de vídeo integrado (`about-video.js`) y enlaces de contacto (`contact.js`).
4. `support`: sección de apoyo externo (`support.js`, configurable con `SUPPORT_URL`).
5. `zone`: cuadrícula de colecciones/especies filtrada por capa oceánica con selector de densidad.
6. `collection-detail`: lámina/colección agrupada por imagen compartida, paginador entre colecciones y descripción extendida plegable.
7. `species-detail`: ficha individual con cabecera de acciones (`sd-copy`, `sd-more`, notas), dos sub-vistas (`.sd-view-main` / `.sd-view-info`), medidor de profundidad, distribución, escala UICN y mapa FAO.
8. `species-index`: índice completo ordenable (común / latín), filtro alfabético (`A–Z`) y selector modal de familia.
9. `soon`: vista marcador para secciones futuras.

### Bus de eventos personalizados (`window`)
| Evento | Emisor | Consumidores | Propósito |
| --- | --- | --- | --- |
| `abyss:languagechange` | `js/i18n.js` | `app.js`, `species-head-more.js`, `fao-presence.js`, `collection-info.js`, `archive-view.js`, `image-viewer.js`, `info.js`, `zones-diagram.js` | Re-renderiza textos dinámicos, etiquetas del mapa y controles al cambiar de idioma |
| `abyss:open-species` | `js/i18n.js` | `js/app.js` | Abre la ficha de una especie seleccionada desde el buscador global |
| `menu:sync` | `js/app.js` | `js/app.js` | Sincroniza el estado activo del menú lateral flotante con la vista actual |
| `menu:deselect` | `js/app.js` | `js/app.js` | Limpia la selección del menú al entrar en vistas secundarias |

---

## Orden de carga y módulos JS

Scripts cargados en el `<head>` / al final de [index.html](index.html) (en orden estricto de dependencia):

- **`js/perf.js`** *(en `<head>`, e inline en `dist/`)* → activa automáticamente el modo ligero `html.perf-lite` si detecta equipo/conexión limitada (`saveData`, memoria/núcleos bajos, `prefers-reduced-motion`, renderizado por software WebGL) o fotogramas lentos sostenidos. Admite `?lite=true` / `?lite=false` para pruebas.
1. `public/data/species.js` → `window.ABYSS_DATA` (75 especies actualmente en `mesopelágica`, agrupadas en 20 láminas).
2. `public/data/languages.js` → `window.ABYSS_LANGUAGES` (registro central de idiomas y configuración SEO/formato).
3. `public/data/locales/<lang>/{ui,timeline,collections,archive}.js` → bloque gestionado automáticamente (`<!-- abyss-locales -->`).
4. `public/data/timeline.js` → `window.TIMELINE_DATA` (índice cronológico de años).
5. `js/data-loader.js` → consolida locales + `TIMELINE_DATA` en `#translation-data` y construye `#tline`.
6. `js/i18n.js` → motor multilingüe (`data-i18n*`, animación *scramble*, persistencia en `localStorage`), normalización `NFD` sin diacríticos y buscador instantáneo (`#futureSearch`, `#searchModeToggle`, `#searchSuggestions`).
7. `js/sea-canvas.js` → fondo animado `<canvas id="sea">` (~36 FPS; pausa cuando `.iv` está abierto y respeta `prefers-reduced-motion` / `perf-lite`).
8. `js/app.js` → enrutador SPA, agrupación de colecciones por `image`, paginadores, medidor de profundidad, escala UICN, atajos de teclado (`←` / `→` / `Esc`), modal de familias y herramienta `?speciecoord` para obtener coordenadas de marcadores sobre láminas.
9. `js/species-head-more.js` → añade `.sd-head-actions` (`.sd-copy`, `.sd-more`, `.species-detail-notes-btn`), alterna `.sd-view-main` / `.sd-view-info` y ajusta el tamaño del nombre en latín (`data-sd-fit`).
10. `public/data/fao-presence.js` → `window.FAO_PRESENCE` (celdas geohash precalculadas por especie).
11. `js/fao-presence.js` → carga MapLibre GL bajo demanda mediante `ResizeObserver` cuando se muestra `.sd-view-info`; pinta heatmap continuo, puntos aislados con filtro, lista interactiva por zona FAO, tooltips y pantalla completa.
12. `js/info.js` → observador de entrada (`IntersectionObserver`), carrusel «¿Sabías que…?» y accesos rápidos.
13. `js/support.js` → enlaza `#supportLink` a la URL externa configurada en `SUPPORT_URL` (actualmente vacío).
14. `js/about-video.js` → reproducción al vuelo de `public/logo/aboutme/about.mp4` al pulsar el retrato.
15. `public/data/social.js` + `js/contact.js` → enlaces sociales y composición bajo demanda del correo electrónico para evitar raspado automatizado.
16. `public/data/archive.js` + `js/archive-view.js` → listado y lector del archivo con buscador, filtro de etiquetas, orden cronológico persistido (`abyssal-archive-order`), barra de progreso y multimedia.
17. `js/zones-diagram.js` → diagrama interactivo `#zdive` de las zonas de profundidad con pulso de sonar.
18. `js/image-viewer.js` → visor modal de láminas y fotos con zoom (`MAX_ZOOM = 5`), arrastre, gestos táctiles, teclado (`+`, `-`, `0`, `Esc`) y marcadores antisolapamiento (`.iv-pins`).
19. `js/viewer-video.js` → añade el botón «Ver vídeo / Ver imagen» al visor `.iv` usando `public/species_videos/<id>.mp4` (mudo y en bucle sobre el mismo marco).
20. `js/viewer-scale.js` → añade el botón «Ver escala / Ver imagen» a la derecha del botón de vídeo usando `public/species_scale/<id>.png`.
21. `js/search-toggle-fx.js` → animación Canvas *Glow Trail* con física de muelle para `#searchModeToggle` y `.species-sort-toggle`.
22. `public/data/collection-descriptions.js` + `js/collection-info.js` → descripciones extendidas bilingües por colección.

---

## Arquitectura CSS

22 hojas modulares en [css/](css/) cargadas en cascada en [index.html](index.html):
- **Núcleo y tema**: `variables.css`, `animations.css`, `base.css`.
- **Navegación y buscador**: `topbar.css`, `search.css`, `search-toggle-fx.css`, `menu.css`, `stage.css`, `cards.css`.
- **Vistas y componentes**: `species-zone.css`, `species-collection.css`, `species-detail.css`, `fao-presence.css`, `species-index.css`, `info-about.css`, `support.css`, `archive.css`, `zones-diagram.css`.
- **Adaptación y utilidades**: `responsive.css`, `image-viewer.css`, `perf.css`, `turn-device.css`.

En producción, `build.mjs` concatena y minifica las hojas locales en un único `app.min.css` por página.

---

## Pipeline de build (`build.mjs`)

[build.mjs](build.mjs) requiere `esbuild`, `sharp` y `ffmpeg-static` (definidos en `package.json`). Al ejecutar `node build.mjs`:
1. Limpia `dist/` y copia los archivos publicables omitiendo metadatos y tooling (`dist`, `.cache-video`, `node_modules`, `.git`, `.github`, `.gitignore`, `.DS_Store`, `build.mjs`, `package.json`, `package-lock.json`, `README.md`, `README.technical.md`, `tools`, `data.json`).
2. Minifica todos los `.js` y `.css` con `esbuild` (`charset: 'utf8'`).
3. Recomprime imágenes (`.png`, `.jpg`/`.jpeg`, `.webp`, excluyendo favicons) con `sharp`, sustituyéndolas solo si ocupan menos.
4. Recodifica vídeos `.mp4` en paralelo a H.264 (`crf 28`, máx. `1280px` de ancho, `+faststart`; sin audio en `species_videos/`), guardando caché por SHA-1 en `.cache-video/`.
5. Construye `window.ABYSS_MEDIA` con las listas de vídeos y escalas disponibles para evitar peticiones innecesarias.
6. Reescribe cada `.html`: empaqueta CSS en `app.min.css`, carga Google Fonts de forma no bloqueante, incrusta `perf.js`, añade `width`/`height` y `fetchpriority="high"` al logo, oculta el menú móvil antes del primer pintado, marca `loading="lazy"` en la foto de «Acerca de», añade `defer` a los scripts locales, inyecta el script de carga en calma en móvil y añade hashes `?v=<sha1>` a cada asset JS/CSS.

---

## Pipeline de presencia FAO (`tools/build-fao-presence.mjs`)

Precalcula fuera del navegador los datos geográficos de presencia marina (OBIS y opcionalmente GBIF) cruzados con las 19 grandes zonas FAO.

### Requisitos
- **Node.js 18+** (usa `fetch` nativo y módulos integrados — **sin `npm install`**).
- Conexión a internet para consultar OBIS / GBIF y (la primera vez) descargar los límites FAO.

### Resumen del proceso
1. Evalúa `public/data/species.js` con `vm.runInNewContext`.
2. Carga los polígonos FAO desde [tools/cache/fao_major.json](tools/cache/fao_major.json) o los descarga del GeoServer FAO (con respaldo en `MarineRegions:fao`).
3. Consulta la rejilla geohash precisión 3 en OBIS v3 (`https://api.obis.org/v3/occurrence/grid/3?scientificname=...`) y, con `--gbif`, agrega registros de GBIF.
4. Asigna cada celda a una zona FAO mediante votación en 9 puntos interiores (*point-in-polygon*) o distancia mínima al borde.
5. Marca registros aislados (`iso = 1`) por campo opcional `fao_areas` o mediante *single-linkage clustering* (`ISOLATION_KM = 1500` km).
6. Escribe [public/data/fao-presence.js](public/data/fao-presence.js).

### Comandos habituales
```bash
# Regenerar todas las especies (OBIS)
node tools/build-fao-presence.mjs

# Actualizar solo una especie (conserva el resto)
node tools/build-fao-presence.mjs --only "Chaunax penicillatus"

# Combinar OBIS + GBIF con límite personalizado
node tools/build-fao-presence.mjs --only "Macroramphosus scolopax" --gbif --gbif-max 5000

# Usar un GeoJSON local de zonas FAO
node tools/build-fao-presence.mjs --fao ruta/a/fao_major.json
```

---

## Esquema de datos

| Archivo | Variable global | Campos / estructura real |
| --- | --- | --- |
| [public/data/species.js](public/data/species.js) | `window.ABYSS_DATA` | `{ species: [...] }` con `id`, `nombre`, `name`, `latin`, `taxonomy`, `zone`, `range`/`range_en`, `habitat`/`habitat_en`, `length`, `weight`, `depth` (+ `depth_en` opcional), `temperature`/`temperature_en`, `bioluminescence`, `distribucion`/`distribucion_en`, `IUCN`, `IUCN_date`, `notes_es`/`notes_en`, `image`, `img_specie`, `marker: { x, y }`. |
| [public/data/fao-presence.js](public/data/fao-presence.js) | `window.FAO_PRESENCE` | `{ generated, source, precision, species }` con celdas `[geohash, n, faoCode, iso]` indexadas por `latin.toLowerCase()`. |
| [public/data/languages.js](public/data/languages.js) | `window.ABYSS_LANGUAGES` | `defaultLanguage`, `fallbackLanguage`, `xDefaultLanguage`, `languages` (`code`, `name`, `shortCode`, `locale`, `intl`, `fallback`, `match`, `dateFormat`, `thousandsSep`, `percentSpace`, `seo`). |
| [public/data/locales/](public/data/locales/) (`<lang>/`) | `window.ABYSS_LOCALES` / `window.ABYSS_LOCALE_CONTENT` | Carpeta por idioma con `ui.js`, `timeline.js`, `collections.js` y `archive.js`. |
| [public/data/timeline.js](public/data/timeline.js) | `window.TIMELINE_DATA` | Índice cronológico de años (`events: [{ year }]`). |
| [public/data/collection-descriptions.js](public/data/collection-descriptions.js) | `window.COLLECTION_DESCRIPTIONS` | Claves de colecciones con descripción extendida. |
| [public/data/archive.js](public/data/archive.js) | `window.ARCHIVE_DATA` | Metadatos neutros (`tags`, `entries`). Actualmente: 1 entrada. |
| [public/data/social.js](public/data/social.js) | `window.ABYSS_SOCIAL` | Enlaces de contacto y redes sociales consumidos por `js/contact.js`. |

---

## Gestión de idiomas y SEO (`tools/`)

### Añadir o sincronizar idiomas (`tools/add-language.mjs`)
```bash
# Añadir un idioma nuevo
node tools/add-language.mjs ja --name "日本語" --code JA --locale ja_JP --date ymd

# Solo sincronizar bloques <!-- abyss-locales --> y redirección en index.html
node tools/add-language.mjs --sync
```
Opciones principales: `--name`, `--code`, `--locale`, `--intl`, `--fallback`, `--from`, `--date` (`dmy`|`mdy`|`ymd`), `--sep` (`,`|`.`), `--no-content`, `--force`, `--sync`.

### Eliminar idiomas (`tools/remove-language.mjs`)
```bash
# Simular sin modificar archivos
node tools/remove-language.mjs --ja --dry-run

# Eliminar idioma y regenerar SEO
node tools/remove-language.mjs ja --build-seo
```
Opciones: `--dry-run`, `--keep-seo`, `--build-seo`, `--help`.

### Generar páginas estáticas SEO (`tools/build-seo.mjs`)
```bash
node tools/build-seo.mjs
```
Genera las rutas estáticas en `en/`, `es/` y `lt/`, actualiza `sitemap.xml`, `tools/seo-hashes.json` y `tools/seo-manifest.json`.

---

## Estructura del proyecto

```text
.
├── index.html                        # Punto de entrada SPA y vistas
├── build.mjs                         # Build de producción hacia dist/
├── package.json / package-lock.json  # devDependencies (esbuild, sharp, ffmpeg-static)
├── README.md / README.technical.md   # Documentación general y técnica
├── sitemap.xml / robots.txt          # Indexación SEO
├── en/ · es/ · lt/                   # Páginas estáticas SEO generadas
├── .github/workflows/pages.yml       # CI/CD a GitHub Pages (Node 24 + build.mjs + dist/)
├── css/                              # 22 hojas modulares (+ perf, support, turn-device)
├── js/                               # 18 módulos vanilla (+ perf, support, contact, viewer-video, viewer-scale)
├── tools/
│   ├── add-language.mjs              # Crear/sincronizar idiomas en public/data/locales/<lang>/
│   ├── remove-language.mjs           # Eliminar idiomas de forma segura
│   ├── build-seo.mjs                 # Generador de páginas SEO y sitemap.xml
│   ├── build-fao-presence.mjs        # Generador de public/data/fao-presence.js
│   ├── seo-hashes.json / seo-manifest.json
│   └── cache/fao_major.json          # Caché GeoJSON de las 19 zonas FAO MAJOR
└── public/
    ├── cursor/                       # Cursores personalizados
    ├── data/                         # Catálogo, locales, FAO, archivo, social
    ├── galleries/                    # Láminas por zona
    ├── species_galleries/            # Ilustraciones y fotografías por ID de especie
    ├── species_videos/               # Vídeos MP4 por ID de especie (57)
    ├── species_scale/                # Imágenes PNG de escala por ID de especie (13)
    ├── article_img/ & article_video/ # Multimedia del archivo
    └── logo/                         # Logotipos, favicons y multimedia de Acerca de / Grafish
```

---

## Desarrollo local y despliegue

### Validación rápida de sintaxis JS
```bash
for f in js/*.js tools/*.mjs build.mjs; do node --check "$f" || exit 1; done
```

### Ejecución local
- **Modo archivo directo**: abrir `index.html` (`file://`).
- **Servidor estático**: `python3 -m http.server 8080` → `http://localhost:8080`.
- **Simulación de producción**: `npm ci && node build.mjs` y servir `dist/`.

### Producción (GitHub Pages)
Definido en [.github/workflows/pages.yml](.github/workflows/pages.yml): cada `push` a `main` (o `workflow_dispatch`) ejecuta `npm ci`, restaura la caché de `.cache-video`, corre `node build.mjs` en Node 24 y despliega únicamente la carpeta **`dist`** con `actions/upload-pages-artifact@v3` y `actions/deploy-pages@v4` en [abyssdb.github.io](https://abyssdb.github.io).

---

<a id="english"></a>
<div align="center">
  <img src="public/logo/logos/logo.png" alt="ABYSSDB Logo" width="100" height="100">
  <h1>ABYSSDB — Technical Documentation</h1>
  <p><strong>Internal Architecture, JS/CSS Modules, Data Schema, Production Build, and FAO/OBIS Pipeline</strong></p>
  <p>
    <a href="#español"><img src="https://img.shields.io/badge/Idioma-Español-1e293b?style=for-the-badge" alt="Español"></a>
    <a href="#english"><img src="https://img.shields.io/badge/Language-English-0284c7?style=for-the-badge" alt="English"></a>
  </p>
  <p>
    <a href="README.md">Main README</a> ·
    <a href="#system-architecture">Architecture</a> ·
    <a href="#script-load-order--js-modules">JS Modules</a> ·
    <a href="#build-pipeline-buildmjs">Build</a> ·
    <a href="#fao-presence-pipeline-toolsbuild-fao-presencemjs">FAO / OBIS</a> ·
    <a href="#data-schema">Data</a> ·
    <a href="#local-development--deployment">Deployment</a>
  </p>
</div>

---

## About the Project

**ABYSSDB** (*Fondo Abisal*) is a **static Single-Page Application (SPA)** built with HTML5, modular CSS3, and framework-free vanilla JavaScript.

It supports **two modes**:
- **Direct mode (`file://` or static server)**: source files at the repository root run with no build step and no `node_modules`.
- **Optimized production build (`dist/`)**: [build.mjs](build.mjs) minifies JS/CSS, bundles stylesheets, recompresses images and videos (cached in `.cache-video/`), inlines `perf.js` and `window.ABYSS_MEDIA`, and appends `?v=` content hashes for cache busting. This is the artifact deployed to GitHub Pages.

---

## System Architecture

### Core Technical Principles
- **Zero runtime frameworks**: the only external browser dependency is **MapLibre GL `4.7.1`** (`unpkg.com`) with **OpenFreeMap** vector tiles and glyphs (`tiles.openfreemap.org`), lazy-loaded strictly when opening a species profile's extra-info view (`⇄`).
- **`file://` compatibility**: all datasets in `public/data/*.js` attach payloads to `window` (`window.ABYSS_DATA`, `window.ABYSS_LANGUAGES`, `window.ABYSS_LOCALES`, `window.ABYSS_LOCALE_CONTENT`, `window.TIMELINE_DATA`, `window.FAO_PRESENCE`, `window.ARCHIVE_DATA`, `window.COLLECTION_DESCRIPTIONS`, `window.ABYSS_SOCIAL`), avoiding CORS issues when opening `index.html` from disk.
- **Single source of truth for translations**: [public/data/languages.js](public/data/languages.js) and [public/data/locales/](public/data/locales/) (`<lang>/ui.js`, `timeline.js`, `collections.js`, `archive.js`), loaded directly via `<script>` tags and read by `tools/build-seo.mjs`.
- **Event & Observer decoupling**: enhancement modules (`species-head-more.js`, `fao-presence.js`, `collection-info.js`, `image-viewer.js`, `viewer-video.js`, `viewer-scale.js`, `search-toggle-fx.js`) attach via `MutationObserver` / `ResizeObserver` and global events without modifying `app.js` internals.

### SPA Views (`data-view`)
Defined inside `#stageBody` in [index.html](index.html):
1. `info`: landing view, timeline (`#tline`), interactive depth-zone diagram (`#zdive`), and "Did you know…?" carousel.
2. `archive`: technical blog/archive with search, tag filters, persisted sort order, reading progress bar, and media embeds.
3. `about`: author bio with interactive portrait video (`about-video.js`) and contact links (`contact.js`).
4. `support`: external support link view (`support.js`, configured via `SUPPORT_URL`).
5. `zone`: collection/species grid filtered by ocean depth layer with density toggle.
6. `collection-detail`: plate view grouping species sharing an image, collection pager, and collapsible description.
7. `species-detail`: individual species profile with header actions (`sd-copy`, `sd-more`, notes), two sub-views (`.sd-view-main` / `.sd-view-info`), depth gauge, distribution, IUCN scale, and FAO map.
8. `species-index`: full directory sortable by common or scientific name, A–Z filter, and family modal.
9. `soon`: placeholder view for upcoming sections.

### Custom Event Bus (`window`)
| Event | Emitter | Listeners | Purpose |
| --- | --- | --- | --- |
| `abyss:languagechange` | `js/i18n.js` | `app.js`, `species-head-more.js`, `fao-presence.js`, `collection-info.js`, `archive-view.js`, `image-viewer.js`, `info.js`, `zones-diagram.js` | Re-renders dynamic UI text, map labels, and controls on language switch |
| `abyss:open-species` | `js/i18n.js` | `js/app.js` | Opens a species profile selected from global search |
| `menu:sync` | `js/app.js` | `js/app.js` | Syncs active floating side-menu state with the current view |
| `menu:deselect` | `js/app.js` | `js/app.js` | Clears active menu selection on sub-views |

---

## Script Load Order & JS Modules

Scripts loaded in `<head>` and at the bottom of [index.html](index.html) (strict dependency order):

- **`js/perf.js`** *(in `<head>`, inlined in `dist/`)* → enables `html.perf-lite` automatically on constrained devices/networks (`saveData`, low memory/cores, `prefers-reduced-motion`, software WebGL) or sustained slow frames. Supports `?lite=true` / `?lite=false` for testing.
1. `public/data/species.js` → `window.ABYSS_DATA` (75 species currently in `mesopelágica`, grouped into 20 plates).
2. `public/data/languages.js` → `window.ABYSS_LANGUAGES` (central language registry and SEO/formatting config).
3. `public/data/locales/<lang>/{ui,timeline,collections,archive}.js` → managed block (`<!-- abyss-locales -->`).
4. `public/data/timeline.js` → `window.TIMELINE_DATA` (chronological year index).
5. `js/data-loader.js` → merges locales + `TIMELINE_DATA` into `#translation-data` and renders `#tline`.
6. `js/i18n.js` → multilingual engine (`data-i18n*`, *scramble* FX, `localStorage` persistence), diacritic-stripping `NFD` normalization, and live search (`#futureSearch`, `#searchModeToggle`, `#searchSuggestions`).
7. `js/sea-canvas.js` → animated `<canvas id="sea">` backdrop (~36 FPS; pauses while `.iv` is open and honors `prefers-reduced-motion` / `perf-lite`).
8. `js/app.js` → SPA router, plate grouping by `image`, pagers, depth gauge, IUCN widget, keyboard nav (`←` / `→` / `Esc`), family modal, and `?speciecoord` marker-coordinate helper.
9. `js/species-head-more.js` → adds `.sd-head-actions` (`.sd-copy`, `.sd-more`, `.species-detail-notes-btn`), toggles `.sd-view-main` / `.sd-view-info`, and fits Latin names (`data-sd-fit`).
10. `public/data/fao-presence.js` → `window.FAO_PRESENCE` (precomputed per-species geohash cells).
11. `js/fao-presence.js` → lazy-loads MapLibre GL via `ResizeObserver` when `.sd-view-info` is first revealed; renders continuous heatmap, isolated-record toggle, interactive FAO area list, hover popups, and fullscreen mode.
12. `js/info.js` → scroll reveal (`IntersectionObserver`), "Did you know…?" carousel, and quick links.
13. `js/support.js` → wires `#supportLink` to `SUPPORT_URL` (currently empty).
14. `js/about-video.js` → plays `public/logo/aboutme/about.mp4` on portrait click.
15. `public/data/social.js` + `js/contact.js` → social links and on-demand email assembly to deter scraping.
16. `public/data/archive.js` + `js/archive-view.js` → archive list and reader with search, tag filtering, persisted sort order (`abyssal-archive-order`), progress bar, and media embeds.
17. `js/zones-diagram.js` → interactive depth-zone diagram (`#zdive`) with sonar ping.
18. `js/image-viewer.js` → modal plate/photo viewer with zoom (`MAX_ZOOM = 5`), pan, touch pinch, keyboard controls (`+`, `-`, `0`, `Esc`), and collision-avoiding species pins (`.iv-pins`).
19. `js/viewer-video.js` → adds "View video / View image" toggle to `.iv` using `public/species_videos/<id>.mp4` (muted, looping overlay).
20. `js/viewer-scale.js` → adds "View scale / View image" toggle next to the video button using `public/species_scale/<id>.png`.
21. `js/search-toggle-fx.js` → spring-physics Canvas *Glow Trail* FX for `#searchModeToggle` and `.species-sort-toggle`.
22. `public/data/collection-descriptions.js` + `js/collection-info.js` → bilingual expandable collection descriptions.

---

## CSS Architecture

22 modular stylesheets under [css/](css/) loaded in cascade order in [index.html](index.html):
- **Core & Theme**: `variables.css`, `animations.css`, `base.css`.
- **Navigation & Search**: `topbar.css`, `search.css`, `search-toggle-fx.css`, `menu.css`, `stage.css`, `cards.css`.
- **Views & Components**: `species-zone.css`, `species-collection.css`, `species-detail.css`, `fao-presence.css`, `species-index.css`, `info-about.css`, `support.css`, `archive.css`, `zones-diagram.css`.
- **Responsive & Utilities**: `responsive.css`, `image-viewer.css`, `perf.css`, `turn-device.css`.

In production, `build.mjs` concatenates and minifies local stylesheets into a single `app.min.css` per HTML page.

---

## Build Pipeline (`build.mjs`)

[build.mjs](build.mjs) uses `esbuild`, `sharp`, and `ffmpeg-static` (`devDependencies` in `package.json`). Running `node build.mjs`:
1. Cleans `dist/` and copies publishable files, skipping metadata and tooling (`dist`, `.cache-video`, `node_modules`, `.git`, `.github`, `.gitignore`, `.DS_Store`, `build.mjs`, `package.json`, `package-lock.json`, `README.md`, `README.technical.md`, `tools`, `data.json`).
2. Minifies all `.js` and `.css` files with `esbuild` (`charset: 'utf8'`).
3. Recompresses images (`.png`, `.jpg`/`.jpeg`, `.webp`, excluding favicons) with `sharp`, replacing only when smaller.
4. Transcodes `.mp4` videos in parallel to H.264 (`crf 28`, max `1280px` wide, `+faststart`; audio stripped in `species_videos/`), caching outputs by SHA-1 in `.cache-video/`.
5. Embeds `window.ABYSS_MEDIA` with available videos and scale images so the viewer avoids unnecessary probes.
6. Rewrites every HTML page: bundles CSS into `app.min.css`, defers Google Fonts loading, inlines `perf.js`, adds `width`/`height` + `fetchpriority="high"` to the logo, hides the mobile menu pre-paint, sets `loading="lazy"` on the About photo, adds `defer` to local scripts, injects mobile calm-loading CSS/JS, and appends `?v=<sha1>` hashes to local JS/CSS references.

---

## FAO Presence Pipeline (`tools/build-fao-presence.mjs`)

Precomputes marine occurrence data (OBIS and optionally GBIF) joined against the 19 FAO Major Fishing Areas offline.

### Requirements
- **Node.js 18+** (uses built-in `fetch` and core modules — **no `npm install` required**).
- Network access to query OBIS / GBIF and (on first run) fetch FAO boundary polygons.

### Summary
1. Evaluates `public/data/species.js` via `vm.runInNewContext`.
2. Loads FAO polygons from [tools/cache/fao_major.json](tools/cache/fao_major.json) or downloads them from FAO GeoServer (falling back to `MarineRegions:fao`).
3. Queries OBIS v3 precision-3 geohash grid (`https://api.obis.org/v3/occurrence/grid/3?scientificname=...`) and optionally appends GBIF records (`--gbif`).
4. Assigns each cell to an FAO area via 9-point interior ray-casting vote or nearest boundary distance.
5. Flags isolated records (`iso = 1`) via optional `fao_areas` or single-linkage Haversine clustering (`ISOLATION_KM = 1500` km).
6. Emits [public/data/fao-presence.js](public/data/fao-presence.js).

### Common Commands
```bash
# Rebuild all species (OBIS)
node tools/build-fao-presence.mjs

# Update a single species (preserves existing data)
node tools/build-fao-presence.mjs --only "Chaunax penicillatus"

# Combine OBIS + GBIF with a custom cap
node tools/build-fao-presence.mjs --only "Macroramphosus scolopax" --gbif --gbif-max 5000

# Use a local FAO GeoJSON file
node tools/build-fao-presence.mjs --fao path/to/fao_major.json
```

---

## Data Schema

| File | Global Variable | Actual Fields / Structure |
| --- | --- | --- |
| [public/data/species.js](public/data/species.js) | `window.ABYSS_DATA` | `{ species: [...] }` with `id`, `nombre`, `name`, `latin`, `taxonomy`, `zone`, `range`/`range_en`, `habitat`/`habitat_en`, `length`, `weight`, `depth` (optional `depth_en`), `temperature`/`temperature_en`, `bioluminescence`, `distribucion`/`distribucion_en`, `IUCN`, `IUCN_date`, `notes_es`/`notes_en`, `image`, `img_specie`, `marker: { x, y }`. |
| [public/data/fao-presence.js](public/data/fao-presence.js) | `window.FAO_PRESENCE` | `{ generated, source, precision, species }` with `[geohash, n, faoCode, iso]` tuples keyed by `latin.toLowerCase()`. |
| [public/data/languages.js](public/data/languages.js) | `window.ABYSS_LANGUAGES` | `defaultLanguage`, `fallbackLanguage`, `xDefaultLanguage`, `languages` (`code`, `name`, `shortCode`, `locale`, `intl`, `fallback`, `match`, `dateFormat`, `thousandsSep`, `percentSpace`, `seo`). |
| [public/data/locales/](public/data/locales/) (`<lang>/`) | `window.ABYSS_LOCALES` / `window.ABYSS_LOCALE_CONTENT` | Per-language folder containing `ui.js`, `timeline.js`, `collections.js`, and `archive.js`. |
| [public/data/timeline.js](public/data/timeline.js) | `window.TIMELINE_DATA` | Chronological year index (`events: [{ year }]`). |
| [public/data/collection-descriptions.js](public/data/collection-descriptions.js) | `window.COLLECTION_DESCRIPTIONS` | Keys for collections with extended descriptions. |
| [public/data/archive.js](public/data/archive.js) | `window.ARCHIVE_DATA` | Language-neutral metadata (`tags`, `entries`). Currently: 1 entry. |
| [public/data/social.js](public/data/social.js) | `window.ABYSS_SOCIAL` | Contact and social links consumed by `js/contact.js`. |

---

## Language & SEO Management (`tools/`)

### Add or Sync Languages (`tools/add-language.mjs`)
```bash
# Add a new language
node tools/add-language.mjs ja --name "日本語" --code JA --locale ja_JP --date ymd

# Sync <!-- abyss-locales --> and root redirect blocks in index.html only
node tools/add-language.mjs --sync
```
Flags: `--name`, `--code`, `--locale`, `--intl`, `--fallback`, `--from`, `--date` (`dmy`|`mdy`|`ymd`), `--sep` (`,`|`.`), `--no-content`, `--force`, `--sync`.

### Remove Languages (`tools/remove-language.mjs`)
```bash
# Preview changes without deleting anything
node tools/remove-language.mjs --ja --dry-run

# Remove a language and rebuild SEO pages
node tools/remove-language.mjs ja --build-seo
```
Flags: `--dry-run`, `--keep-seo`, `--build-seo`, `--help`.

### Build Static SEO Pages (`tools/build-seo.mjs`)
```bash
node tools/build-seo.mjs
```
Generates static pages under `en/`, `es/`, and `lt/`, and updates `sitemap.xml`, `tools/seo-hashes.json`, and `tools/seo-manifest.json`.

---

## Project Structure

```text
.
├── index.html                        # SPA entry point and views
├── build.mjs                         # Production build outputting dist/
├── package.json / package-lock.json  # devDependencies (esbuild, sharp, ffmpeg-static)
├── README.md / README.technical.md   # General and technical docs
├── sitemap.xml / robots.txt          # SEO indexing
├── en/ · es/ · lt/                   # Generated static SEO pages
├── .github/workflows/pages.yml       # GitHub Pages CI/CD (Node 24 + build.mjs + dist/)
├── css/                              # 22 modular stylesheets (+ perf, support, turn-device)
├── js/                               # 18 vanilla modules (+ perf, support, contact, viewer-video, viewer-scale)
├── tools/
│   ├── add-language.mjs              # Scaffold/sync languages in public/data/locales/<lang>/
│   ├── remove-language.mjs           # Safely remove languages
│   ├── build-seo.mjs                 # Static SEO page & sitemap.xml generator
│   ├── build-fao-presence.mjs        # Generator for public/data/fao-presence.js
│   ├── seo-hashes.json / seo-manifest.json
│   └── cache/fao_major.json          # Cached GeoJSON of the 19 FAO Major Fishing Areas
└── public/
    ├── cursor/                       # Custom cursors
    ├── data/                         # Catalog, locales, FAO, archive, social
    ├── galleries/                    # Zone illustration plates
    ├── species_galleries/            # Per-species photos and illustrations
    ├── species_videos/               # Per-species MP4 videos (57)
    ├── species_scale/                # Per-species PNG scale images (13)
    ├── article_img/ & article_video/ # Archive media
    └── logo/                         # Brand logos, favicons, About & Grafish media
```

---

## Local Development & Deployment

### JS Syntax Validation
```bash
for f in js/*.js tools/*.mjs build.mjs; do node --check "$f" || exit 1; done
```

### Local Execution
- **Direct file mode**: open `index.html` (`file://`).
- **Static server**: `python3 -m http.server 8080` → `http://localhost:8080`.
- **Production simulation**: `npm ci && node build.mjs` and serve `dist/`.

### Production (GitHub Pages)
Defined in [.github/workflows/pages.yml](.github/workflows/pages.yml): every push to `main` (or manual `workflow_dispatch`) runs `npm ci`, restores the `.cache-video` cache, runs `node build.mjs` on Node 24, and deploys only **`dist`** via `actions/upload-pages-artifact@v3` and `actions/deploy-pages@v4` to [abyssdb.github.io](https://abyssdb.github.io).
