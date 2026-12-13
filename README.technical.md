<a id="español"></a>
<div align="center">
  <img src="public/logo/logos/logo.png" alt="ABYSSDB Logo" width="100" height="100">
  <h1>ABYSSDB — Documentación Técnica</h1>
  <p><strong>Arquitectura interna, módulos JS/CSS, esquema de datos y pipeline FAO/OBIS</strong></p>
  <p>
    <a href="#español"><img src="https://img.shields.io/badge/Idioma-Español-0284c7?style=for-the-badge" alt="Español"></a>
    <a href="#english"><img src="https://img.shields.io/badge/Language-English-1e293b?style=for-the-badge" alt="English"></a>
  </p>
  <p>
    <a href="README.md">README principal</a> ·
    <a href="#arquitectura-general">Arquitectura</a> ·
    <a href="#orden-de-carga-y-módulos-js">Módulos JS</a> ·
    <a href="#pipeline-de-presencia-fao-build-fao-presencemjs">Script FAO / OBIS</a> ·
    <a href="#esquema-de-datos">Esquema de datos</a> ·
    <a href="#despliegue-y-desarrollo-local">Despliegue</a>
  </p>
</div>

---

## Acerca del proyecto

**ABYSSDB** (*Fondo Abisal*) es una **aplicación web estática de página única (SPA) sin paso de compilación (*zero-build*) ni frameworks**, escrita en HTML5, CSS3 modular y JavaScript vanilla (ES5/ES6+), diseñada para funcionar tanto bajo `http(s)://` (GitHub Pages o servidor local) como directamente desde el sistema de archivos mediante **`file://`**.

---

## Arquitectura general

### Principios de diseño técnico
- **Cero dependencias en tiempo de compilación**: no utiliza `webpack`, `vite` ni `node_modules`. El único recurso externo cargado bajo demanda en el navegador es **MapLibre GL `4.7.1`** (`unpkg.com`) junto con las teselas vectoriales y fuentes de **OpenFreeMap** (`tiles.openfreemap.org`) al abrir la vista de datos extra (`⇄`) de una ficha.
- **Compatibilidad total con `file://`**: todos los conjuntos de datos de `public/data/*.js` exponen sus objetos directamente sobre `window` (`window.ABYSS_DATA`, `window.TRANSLATIONS`, `window.TIMELINE_DATA`, `window.FAO_PRESENCE`, `window.ARCHIVE_DATA`, `window.COLLECTION_DESCRIPTIONS`), evitando bloqueos CORS al abrir `index.html` sin servidor.
  - Cuando la web corre sobre `http://` o `https://`, `js/i18n.js` realiza además un `fetch` opcional de `public/data/translations.json` (`cache: 'no-store'`) para refrescar traducciones.
- **Desacoplamiento por eventos y `MutationObserver`**: los módulos complementarios (`species-head-more.js`, `fao-presence.js`, `collection-info.js`, `image-viewer.js`, `search-toggle-fx.js`) no modifican `app.js`; observan el DOM con `MutationObserver` / `ResizeObserver` y escuchan eventos personalizados globales.

### Vistas de la SPA (`data-view`)
Declaradas en [index.html](index.html) dentro de `#stageBody`:
1. `info`: portada interactiva, línea temporal histórica (`#tline`), diagrama interactivo de zonas oceánicas (`#zdive`) y carrusel «¿Sabías que…?».
2. `zone`: cuadrícula de colecciones/especies filtrada por capa oceánica (`mesopelagic`, `upper-bathypelagic`, `lower-bathypelagic`, `abyssal`, `hadal`) con selector de densidad.
3. `collection-detail`: ficha de lámina/colección agrupada por imagen compartida, paginador entre colecciones de la zona y descripción extendida plegable.
4. `species-detail`: ficha individual con imagen, botones de cabecera (`sd-copy`, `sd-more`, `species-detail-notes-btn`), dos sub-vistas (`.sd-view-main` y `.sd-view-info`), medidor de profundidad, distribución y escala UICN.
5. `species-index`: índice completo ordenable (común / latín), filtro alfabético (`A–Z`) y selector modal de familia.
6. `archive`: archivo/blog técnico con buscador de texto, filtro por etiquetas (`tags`), orden cronológico, barra de progreso de lectura y soporte de imágenes y vídeos.
7. `about` / `soon`: biografía del autor con reproductor de vídeo integrado sobre el retrato (`about-video.js`) y vista de marcador en construcción.

### Bus de eventos personalizados (`window`)
| Evento | Emisor | Consumidores | Propósito |
| --- | --- | --- | --- |
| `abyss:languagechange` | `js/i18n.js` | `app.js`, `species-head-more.js`, `fao-presence.js`, `collection-info.js`, `archive-view.js`, `image-viewer.js`, `info.js`, `zones-diagram.js` | Re-renderiza textos dinámicos, etiquetas de mapa y controles al cambiar entre `es` y `en` |
| `abyss:open-species` | `js/i18n.js` | `js/app.js` | Abre la ficha de una especie seleccionada desde el buscador global |
| `menu:sync` | `js/app.js` | `js/app.js` (control del menú) | Sincroniza el estado activo del menú lateral flotante con la vista actual |
| `menu:deselect` | `js/app.js` | `js/app.js` (control del menú) | Limpia la selección del menú al entrar en vistas secundarias |

---

## Orden de carga y módulos JS

Los scripts se cargan de forma síncrona al final de [index.html](index.html) en el siguiente orden estricto:

1. `public/data/species.js` → `window.ABYSS_DATA` (catálogo de 75 especies, zonas, medidas, profundidad, UICN, bioluminiscencia y coordenadas de lámina).
2. `public/data/translations.js` → `window.TRANSLATIONS` (diccionario UI `es`/`en`).
3. `public/data/timeline.js` → `window.TIMELINE_DATA` (hitos históricos de exploración abisal).
4. `js/data-loader.js` → unifica `TRANSLATIONS` + `TIMELINE_DATA` en `<script type="application/json" id="translation-data">` y genera el HTML de la línea temporal (`#tline`).
5. `js/i18n.js` → motor bilingüe (`data-i18n*`, animación *scramble*, persistencia en `localStorage`), normalización sin diacríticos (`NFD`) y buscador instantáneo (`#futureSearch`, `#searchModeToggle`, `#searchSuggestions`). Al pulsar una sugerencia, limpia el campo de búsqueda y despacha `abyss:open-species`.
6. `js/sea-canvas.js` → renderizado `<canvas id="sea">` con partículas irregulares, halo luminoso del cursor, luces bioluminiscentes y pulsos de agua (~36 FPS; se detiene automáticamente cuando el visor `.iv` cubre la pantalla y respeta `prefers-reduced-motion`).
7. `js/app.js` → controlador principal de la SPA: agrupación de colecciones por ruta de lámina (`image`), paginadores (`speciesDetailPager`, `collectionDetailPager`), medidor de profundidad (`createDepthGauge`), escala UICN (`createIucnBlock`), gestor de vistas, atajos de teclado (`←` / `→` / `Esc`) y modal de familias.
8. `js/species-head-more.js` → mejora cada `.species-detail-head` añadiendo `.sd-head-actions` (`.sd-copy`, `.sd-more` y, si hay notas, `.species-detail-notes-btn`), alterna entre `.sd-view-main` y `.sd-view-info`, y ejecuta `fit(head)` (`data-sd-fit`: `small`, `latin2`) para que el nombre en latín nunca se recorte con `…`.
9. `public/data/fao-presence.js` → `window.FAO_PRESENCE` (datos precalculados por especie: celdas geohash, conteos, código de zona FAO y marca de aislamiento).
10. `js/fao-presence.js` → inserta `<section class="fp">` debajo de la bioluminiscencia en `.sd-view-info`. Carga MapLibre GL bajo demanda mediante `ResizeObserver` cuando `.sd-view-info` se muestra por primera vez. Pinta un mapa de calor continuo (`heatmap`) sobre estilo limpio de OpenFreeMap (`#E4E2DE` tierra / `#5BA8D6` océano / etiquetas `label-country` y `label-city`), puntos aislados (`#7A8794` con borde `#ffffff`), tooltips al pasar el cursor, interruptor de aislados, lista interactiva por zona FAO (hover resalta, clic hace `fitBounds`), botón de pantalla completa (`requestFullscreen` con fallback `.fp-fs-overlay` y salida con `Esc`) y botón compacto de atribución discreto.
11. `js/info.js` → observador de entrada (`IntersectionObserver`), carrusel «¿Sabías que…?» y accesos rápidos a zonas/búsqueda.
12. `js/about-video.js` → reproducción al vuelo de `public/logo/aboutme/about.mp4` al pulsar el retrato.
13. `public/data/archive.js` + `js/archive-view.js` → carga y renderiza las entradas del archivo con búsqueda, filtro de temas, ordenación persistida en `localStorage` (`abyssal-archive-order`), barra de progreso y vídeo/imagen.
14. `js/zones-diagram.js` → diagrama interactivo `#zdive` de las 5 zonas de profundidad con pulso de sonar.
15. `js/image-viewer.js` → visor modal de láminas y fotos con zoom (`MAX_ZOOM = 5`), arrastre, gestos táctiles, teclado (`+`, `-`, `0`, `Esc`) y capa de marcadores interactivos (`.iv-pins`) con algoritmo antisolapamiento de etiquetas.
16. `js/search-toggle-fx.js` → animación Canvas *Glow Trail* con física de muelle para `#searchModeToggle` y `.species-sort-toggle`.
17. `public/data/collection-descriptions.js` + `js/collection-info.js` → descripciones extendidas bilingües por colección.

---

## Arquitectura CSS

Las hojas de [css/](css/) se aplican en cascada modular sin preprocesador:
- **Núcleo y tema**: `variables.css` (paleta `--sea-*`, `--neon`, `--font-display: 'Lora'`, `--font-ui: 'Space Grotesk'`), `animations.css`, `base.css`.
- **Navegación y buscador**: `topbar.css`, `search.css`, `search-toggle-fx.css`, `menu.css`, `stage.css`, `cards.css`.
- **Vistas y componentes**: `species-zone.css`, `species-collection.css`, `species-detail.css`, `fao-presence.css`, `species-index.css`, `info-about.css`, `archive.css`, `species-hover.css`, `zones-diagram.css`, `image-viewer.css`.
- **Adaptación móvil / tablet**: `responsive.css` (cargada después de las vistas; define puntos de corte en `1199px`, `900px`, `768px`, `640px`, `600px`, `400px` y `max-height: 560px`).

---

## Pipeline de presencia FAO (`build-fao-presence.mjs`)

El script [js/build-fao-presence.mjs](js/build-fao-presence.mjs) precalcula fuera del navegador los datos geográficos de presencia marina siguiendo la lógica de Halios, de modo que la web solo pinta datos ya cruzados y sigue funcionando bajo `file://`.

### Requisitos
- **Node.js 18 o superior** (usa `fetch` nativo y módulos integrados `node:fs`, `node:path`, `node:vm`, **sin `npm install`**).
- Conexión a internet para consultar OBIS / GBIF y (la primera vez) descargar los límites FAO.

### Cómo funciona internamente
1. **Lectura del catálogo**: evalúa [public/data/species.js](public/data/species.js) en un contexto aislado (`vm.runInNewContext`) y extrae `window.ABYSS_DATA.species`.
2. **Carga de las 19 grandes zonas FAO (`loadFaoAreas`)**:
   - Si existe [tools/cache/fao_major.json](tools/cache/fao_major.json) (o se pasa `--fao`), lo lee de disco sin descargar nada.
   - Si no existe caché, descarga la capa `FAO_AREAS_ERASE_LOWRES` (`F_LEVEL='MAJOR'`) del GeoServer de la FAO; si el servidor de la FAO falla (p. ej. `HTTP 502`), realiza respaldo automático contra `MarineRegions:fao` (`geo.vliz.be/geoserver/MarineRegions/ows`) y guarda la caché en `tools/cache/fao_major.json`.
3. **Consulta de ocurrencias (`obisCells` y `gbifAdd`)**:
   - Consulta el endpoint de rejilla de OBIS v3 (`https://api.obis.org/v3/occurrence/grid/3?scientificname=...`) con **geohash de precisión 3** (celdas de ≈ 156 × 156 km).
   - Opcionalmente (`--gbif`), pagina el API de GBIF (`https://api.gbif.org/v1/occurrence/search?hasCoordinate=true&hasGeospatialIssue=false`) hasta `--gbif-max` registros (por defecto `3000`) y los agrega a la misma rejilla geohash.
4. **Asignación espacial a zona FAO (`areaOfCell`)**:
   - Realiza una votación en 9 puntos interiores de cada celda geohash (`0.2`, `0.5`, `0.8` en X e Y) mediante algoritmo *point-in-polygon* con soporte de anillos interiores (agujeros).
   - Si los 9 puntos caen sobre tierra firme, calcula la distancia mínima segmento a segmento al borde del polígono FAO más cercano.
5. **Detección de registros aislados (`markIsolated`)**:
   - **Por zonas citadas**: si la especie tiene en `public/data/species.js` el campo opcional `"fao_areas": [27, 34, 37]`, toda celda fuera de esas zonas se marca como aislada (`iso = 1`).
   - **Por distancia geográfica**: sobre las celdas restantes aplica agrupamiento por enlace simple (*single-linkage clustering*) con distancia Haversine (`ISOLATION_KM = 1500` km). El grupo con mayor suma de registros es el principal; cualquier otro grupo con `<= 3` celdas **o** `< 1 %` del total de registros se marca como aislado (`iso = 1`).
6. **Escritura de salida**: genera [public/data/fao-presence.js](public/data/fao-presence.js) con estructura:
   ```js
   window.FAO_PRESENCE = {
     generated: "YYYY-MM-DD",
     source: "OBIS", // o "OBIS + GBIF"
     precision: 3,
     species: {
       "nombre latino en minúsculas": {
         total: 123,
         cells: [
           ["xn4", 5, 61, 0] // [geohash, registros, zonaFAO, aislada(0|1)]
         ]
       }
     }
   };
   ```

### Comandos del script
Ejecutar siempre desde la **raíz del proyecto**:

```bash
# 1. Regenerar TODAS las especies (OBIS)
node js/build-fao-presence.mjs

# 2. Procesar o actualizar SOLO una especie (conserva todas las demás existentes)
node js/build-fao-presence.mjs --only "Eptatretus atami"

# 3. Incluir muestra de registros de GBIF además de OBIS
node js/build-fao-presence.mjs --gbif

# 4. Combinar --only y --gbif con límite personalizado de registros GBIF
node js/build-fao-presence.mjs --only "Macroramphosus scolopax" --gbif --gbif-max 5000

# 5. Usar un GeoJSON local de zonas FAO en lugar de caché/descarga
node js/build-fao-presence.mjs --fao ruta/a/fao_major.json
```

### Añadir datos para especies futuras
1. Añade la nueva ficha en [public/data/species.js](public/data/species.js) asegurando el campo `"latin": "Genero especie"` (y opcionalmente `"fao_areas": [61, 71]` si deseas fijar sus áreas FAO válidas).
2. Ejecuta `node js/build-fao-presence.mjs --only "Genero especie"` (o añade `--gbif` si quieres complementar OBIS).
3. Recarga la web: [public/data/fao-presence.js](public/data/fao-presence.js) quedará actualizado sin tocar ningún otro archivo.

---

## Esquema de datos

| Archivo | Variable global | Contenido principal |
| --- | --- | --- |
| [public/data/species.js](public/data/species.js) | `window.ABYSS_DATA` | `{ species: [...] }` con `id`, `nombre`, `name`, `latin`, `family`, `zone`, `range`/`range_en`, `habitat`/`habitat_en`, `length`, `weight`, `depth`, `dieta`/`diet_en`, `distribucion`/`distribucion_en`, `IUCN`, `bioluminescence`, `notes_es`/`notes_en`, `image`, `img_specie`, `marker: { x, y }`, opcional `fao_areas`. |
| [public/data/fao-presence.js](public/data/fao-presence.js) | `window.FAO_PRESENCE` | Celdas `[geohash, n, faoCode, iso]` indexadas por `latin.toLowerCase()`. |
| [public/data/translations.js](public/data/translations.js) / [translations.json](public/data/translations.json) | `window.TRANSLATIONS` | Diccionario `es` / `en` de toda la interfaz. |
| [public/data/timeline.js](public/data/timeline.js) | `window.TIMELINE_DATA` | Hitos cronológicos de exploración profunda (`year`, `es`, `en`). |
| [public/data/collection-descriptions.js](public/data/collection-descriptions.js) | `window.COLLECTION_DESCRIPTIONS` | Textos descriptivos bilingües por lámina de colección. |
| [public/data/archive.js](public/data/archive.js) | `window.ARCHIVE_DATA` | Etiquetas y artículos del archivo (texto, imágenes y vídeos). |

---

## Estructura del proyecto

```text
.
├── index.html                        # Punto de entrada SPA, vistas y orden de scripts
├── README.md                         # Presentación general del proyecto
├── README.technical.md               # Este documento técnico
├── .github/workflows/pages.yml       # Pipeline CI/CD a GitHub Pages
├── css/                              # Hojas de estilo modulares (sin preprocesador)
│   ├── variables.css / base.css / animations.css
│   ├── topbar.css / search.css / search-toggle-fx.css / menu.css / stage.css / cards.css
│   ├── species-zone.css / species-collection.css / species-detail.css / species-index.css
│   ├── fao-presence.css              # Estilos del mapa MapLibre, leyenda, listas y pantalla completa
│   ├── info-about.css / archive.css / species-hover.css / zones-diagram.css / image-viewer.css
│   └── responsive.css                # Reglas adaptativas (tableta, móvil y altura reducida)
├── js/
│   ├── data-loader.js                # Unificación de traducciones y timeline
│   ├── i18n.js                       # Traducción en vivo, scramble y buscador global
│   ├── sea-canvas.js                 # Fondo marino animado en Canvas
│   ├── app.js                        # Enrutado SPA, colecciones, fichas, paginadores y teclados
│   ├── species-head-more.js          # Acciones de cabecera (copiar, alternar vista, ajuste latín)
│   ├── fao-presence.js               # Mapa FAO MapLibre + heatmap + aislados + pantalla completa
│   ├── build-fao-presence.mjs        # CLI Node.js generadora de public/data/fao-presence.js
│   ├── info.js / about-video.js / zones-diagram.js / archive-view.js
│   ├── image-viewer.js / search-toggle-fx.js / collection-info.js
├── tools/
│   └── cache/fao_major.json          # Caché local GeoJSON de las 19 zonas FAO MAJOR
└── public/
    ├── cursor/                       # Cursores personalizados (.cur)
    ├── data/                         # Datasets JS/JSON cargables con <script> y file://
    ├── galleries/                    # Láminas de colecciones por zona
    ├── species_galleries/            # Ilustraciones y fotografías por ID de especie
    ├── article_img/ & article_video/ # Multimedia del archivo
    └── logo/                         # Logotipos, favicons y multimedia de Acerca de / Grafish
```

---

## Despliegue y desarrollo local

### Validación rápida de sintaxis JS
```bash
node --check js/app.js && node --check js/i18n.js && node --check js/fao-presence.js && node --check js/species-head-more.js && node --check js/build-fao-presence.mjs
```

### Ejecución local
- **Modo archivo directo**: abrir `index.html` en el navegador (`file://`).
- **Servidor estático local** *(recomendado para probar `fetch` de `translations.json`)*:
  ```bash
  python3 -m http.server 8080
  ```
  Abrir `http://localhost:8080`.

### Producción (GitHub Pages)
Definido en [.github/workflows/pages.yml](.github/workflows/pages.yml): cada `push` a `main` (o `workflow_dispatch`) empaqueta todo el directorio raíz (`.`) con `actions/upload-pages-artifact@v3` y lo despliega mediante `actions/deploy-pages@v4` en [abyssdb.github.io](https://abyssdb.github.io).

---

<a id="english"></a>
<div align="center">
  <img src="public/logo/logos/logo.png" alt="ABYSSDB Logo" width="100" height="100">
  <h1>ABYSSDB — Technical Documentation</h1>
  <p><strong>Internal Architecture, JS/CSS Modules, Data Schema, and FAO/OBIS Pipeline</strong></p>
  <p>
    <a href="#español"><img src="https://img.shields.io/badge/Idioma-Español-1e293b?style=for-the-badge" alt="Español"></a>
    <a href="#english"><img src="https://img.shields.io/badge/Language-English-0284c7?style=for-the-badge" alt="English"></a>
  </p>
  <p>
    <a href="README.md">Main README</a> ·
    <a href="#system-architecture">Architecture</a> ·
    <a href="#script-load-order--js-modules">JS Modules</a> ·
    <a href="#fao-presence-data-pipeline-build-fao-presencemjs">FAO / OBIS Script</a> ·
    <a href="#data-schema">Data Schema</a> ·
    <a href="#deployment--local-development">Deployment</a>
  </p>
</div>

---

## About the Project

**ABYSSDB** (*Fondo Abisal*) is a **zero-build, framework-free static Single-Page Application (SPA)** built with HTML5, modular CSS3, and vanilla JavaScript (ES5/ES6+). It is engineered to run identically over `http(s)://` (GitHub Pages or local HTTP server) and directly from disk via **`file://`**.

---

## System Architecture

### Core Technical Principles
- **Zero build dependencies**: no bundler, no transpiler, no `node_modules`. The only external browser dependency is **MapLibre GL `4.7.1`** (`unpkg.com`) paired with **OpenFreeMap** vector tiles and glyphs (`tiles.openfreemap.org`), lazy-loaded exclusively when opening a species profile's extra-info view (`⇄`).
- **Full `file://` compatibility**: all datasets in `public/data/*.js` attach their payloads to `window` (`window.ABYSS_DATA`, `window.TRANSLATIONS`, `window.TIMELINE_DATA`, `window.FAO_PRESENCE`, `window.ARCHIVE_DATA`, `window.COLLECTION_DESCRIPTIONS`), avoiding CORS restrictions when opening `index.html` directly from the filesystem.
  - When served over `http://` or `https://`, `js/i18n.js` optionally performs a `fetch('public/data/translations.json', { cache: 'no-store' })` to pick up live translation updates.
- **Event & Observer decoupling**: enhancement modules (`species-head-more.js`, `fao-presence.js`, `collection-info.js`, `image-viewer.js`, `search-toggle-fx.js`) do not patch `app.js` internals; they attach via `MutationObserver` / `ResizeObserver` and global custom events.

### SPA Views (`data-view`)
Defined inside `#stageBody` in [index.html](index.html):
1. `info`: landing view, historical exploration timeline (`#tline`), interactive depth-zone diagram (`#zdive`), and "Did you know…?" fact carousel.
2. `zone`: species/collection grid filtered by ocean depth layer (`mesopelagic`, `upper-bathypelagic`, `lower-bathypelagic`, `abyssal`, `hadal`) with layout density toggle.
3. `collection-detail`: illustrated plate view grouping species sharing a plate image, zone collection pager, and collapsible collection description.
4. `species-detail`: species profile featuring media frame, header action bar (`sd-copy`, `sd-more`, `species-detail-notes-btn`), two sub-views (`.sd-view-main` and `.sd-view-info`), animated depth gauge, distribution card, and IUCN scale.
5. `species-index`: full species directory sortable by common or scientific name, A–Z letter filter, and family filter modal.
6. `archive`: technical blog/archive with full-text search, tag filters, chronological sort toggle, reading progress bar, and image/video embeds.
7. `about` / `soon`: author bio with interactive portrait video (`about-video.js`) and placeholder view.

### Custom Event Bus (`window`)
| Event | Emitter | Listeners | Purpose |
| --- | --- | --- | --- |
| `abyss:languagechange` | `js/i18n.js` | `app.js`, `species-head-more.js`, `fao-presence.js`, `collection-info.js`, `archive-view.js`, `image-viewer.js`, `info.js`, `zones-diagram.js` | Re-renders dynamic UI text, map place labels (`name:es` / `name:en`), and tooltips on language switch |
| `abyss:open-species` | `js/i18n.js` | `js/app.js` | Navigates directly to a species detail card selected from search suggestions |
| `menu:sync` | `js/app.js` | `js/app.js` (menu controller) | Keeps the floating side menu synchronized with the active view |
| `menu:deselect` | `js/app.js` | `js/app.js` (menu controller) | Clears active menu selection when entering sub-views |

---

## Script Load Order & JS Modules

Scripts are loaded synchronously at the bottom of [index.html](index.html) in strict dependency order:

1. `public/data/species.js` → `window.ABYSS_DATA` (75 species catalog with depth, measurements, IUCN status, bioluminescence, and plate marker coordinates).
2. `public/data/translations.js` → `window.TRANSLATIONS` (`es`/`en` UI dictionary).
3. `public/data/timeline.js` → `window.TIMELINE_DATA` (deep-sea exploration milestones).
4. `js/data-loader.js` → merges `TRANSLATIONS` + `TIMELINE_DATA` into `<script type="application/json" id="translation-data">` and builds the `#tline` DOM.
5. `js/i18n.js` → bilingual engine (`data-i18n*`, text-scramble transition, `localStorage` persistence), diacritic-stripping (`NFD`) normalization, and live search (`#futureSearch`, `#searchModeToggle`, `#searchSuggestions`). Clicking a suggestion clears the input and dispatches `abyss:open-species`.
6. `js/sea-canvas.js` → animated `<canvas id="sea">` backdrop with irregular marine snow particles, cursor light radius, bioluminescent glows, and water pulses (~36 FPS; pauses automatically while `.iv` image viewer is open, and honors `prefers-reduced-motion`).
7. `js/app.js` → core SPA router, collection grouping by `image`, pagers (`speciesDetailPager`, `collectionDetailPager`), depth gauge (`createDepthGauge`), IUCN widget (`createIucnBlock`), keyboard navigation (`←` / `→` / `Esc`), and family filter modal.
8. `js/species-head-more.js` → enhances `.species-detail-head` by placing `.sd-head-actions` (`.sd-copy`, `.sd-more`, and `.species-detail-notes-btn` when notes exist) pinned on the right, toggles `.sd-view-main` / `.sd-view-info`, and runs `fit(head)` (`data-sd-fit`: `small`, `latin2`) so Latin names never truncate with ellipses.
9. `public/data/fao-presence.js` → `window.FAO_PRESENCE` (precomputed per-species geohash cell arrays, counts, FAO area codes, and isolation flags).
10. `js/fao-presence.js` → appends `<section class="fp">` below the bioluminescence card in `.sd-view-info`. Uses `ResizeObserver` to lazy-load MapLibre GL on first reveal. Renders a continuous `heatmap` over a clean OpenFreeMap vector style (`#E4E2DE` land / `#5BA8D6` ocean / localized `label-country` & `label-city`), isolated record markers (`#7A8794` circles with `#ffffff` stroke), hover popups, isolated visibility switch, interactive FAO area breakdown (hover highlights, click fits bounds), fullscreen control (`requestFullscreen` with `.fp-fs-overlay` fallback and `Esc` exit), and a subtle compact attribution button.
11. `js/info.js` → scroll reveal (`IntersectionObserver`), "Did you know…?" carousel, and shortcut buttons.
12. `js/about-video.js` → plays `public/logo/aboutme/about.mp4` on portrait click/activation.
13. `public/data/archive.js` + `js/archive-view.js` → archive list and article reader with search, tag filtering, persisted sort order (`abyssal-archive-order`), reading progress bar, and video/image support.
14. `js/zones-diagram.js` → interactive 5-zone oceanic cross-section (`#zdive`) with sonar ping effect.
15. `js/image-viewer.js` → fullscreen plate/photo viewer with zoom (`MAX_ZOOM = 5`), pan, touch pinch, keyboard controls (`+`, `-`, `0`, `Esc`), and interactive species pin overlay (`.iv-pins`) with collision-avoiding label layout.
16. `js/search-toggle-fx.js` → spring-physics Canvas *Glow Trail* effect for `#searchModeToggle` and `.species-sort-toggle`.
17. `public/data/collection-descriptions.js` + `js/collection-info.js` → bilingual expandable collection descriptions.

---

## CSS Architecture

Stylesheets under [css/](css/) load in cascade order without any CSS preprocessor:
- **Core & Theme**: `variables.css` (`--sea-*`, `--neon`, `--font-display: 'Lora'`, `--font-ui: 'Space Grotesk'`), `animations.css`, `base.css`.
- **Shell & Search**: `topbar.css`, `search.css`, `search-toggle-fx.css`, `menu.css`, `stage.css`, `cards.css`.
- **Views & Components**: `species-zone.css`, `species-collection.css`, `species-detail.css`, `fao-presence.css`, `species-index.css`, `info-about.css`, `archive.css`, `species-hover.css`, `zones-diagram.css`, `image-viewer.css`.
- **Responsive Layer**: `responsive.css` (loaded after view stylesheets; breakpoints at `1199px`, `900px`, `768px`, `640px`, `600px`, `400px`, and `max-height: 560px`).

---

## FAO Presence Data Pipeline (`build-fao-presence.mjs`)

[js/build-fao-presence.mjs](js/build-fao-presence.mjs) precomputes marine occurrence cells and FAO Major Fishing Area assignments offline so the browser renders pre-joined data instantaneously and works over `file://`.

### Requirements
- **Node.js 18+** (uses built-in `fetch`, `node:fs`, `node:path`, `node:vm` — **no `npm install` required**).
- Network access to query OBIS / GBIF and (on first run) fetch FAO boundary polygons.

### Internal Pipeline
1. **Catalog ingestion**: evaluates [public/data/species.js](public/data/species.js) via `vm.runInNewContext` to read `window.ABYSS_DATA.species`.
2. **FAO Major Fishing Areas (`loadFaoAreas`)**:
   - Reads cached GeoJSON from [tools/cache/fao_major.json](tools/cache/fao_major.json) if present (or local path via `--fao`).
   - Otherwise downloads `FAO_AREAS_ERASE_LOWRES` (`F_LEVEL='MAJOR'`) from the FAO Fisheries GeoServer WFS; if FAO GeoServer fails (e.g., `HTTP 502`), automatically falls back to `MarineRegions:fao` (`geo.vliz.be/geoserver/MarineRegions/ows`) and writes the cache file.
3. **Occurrence aggregation (`obisCells` / `gbifAdd`)**:
   - Queries OBIS v3 grid endpoint (`https://api.obis.org/v3/occurrence/grid/3?scientificname=...`) at **geohash precision 3** (≈ 156 × 156 km cells).
   - With `--gbif`, paginates GBIF Occurrence Search API (`hasCoordinate=true&hasGeospatialIssue=false`, up to `--gbif-max`, default `3000`) and bins coordinates into the same precision-3 geohash grid.
4. **Spatial join (`areaOfCell`)**:
   - Samples 9 interior points (`0.2`, `0.5`, `0.8` on X/Y) per geohash cell using ray-casting point-in-polygon (supporting polygon holes) and picks the majority FAO area.
   - If all 9 sample points fall on land, assigns the FAO polygon with minimum segment-to-center distance.
5. **Isolated record classification (`markIsolated`)**:
   - **Cited-area filter**: if a species object in `public/data/species.js` defines `"fao_areas": [27, 34, 37]`, cells outside those areas are flagged `iso = 1`.
   - **Spatial outlier clustering**: runs single-linkage clustering with Haversine distance (`ISOLATION_KM = 1500` km) on remaining cells. Any cluster other than the primary cluster (largest record sum) with `<= 3` cells **or** `< 1%` of total records is flagged `iso = 1`.
6. **Output emission**: writes [public/data/fao-presence.js](public/data/fao-presence.js):
   ```js
   window.FAO_PRESENCE = {
     generated: "YYYY-MM-DD",
     source: "OBIS", // or "OBIS + GBIF"
     precision: 3,
     species: {
       "lowercase scientific name": {
         total: 123,
         cells: [
           ["xn4", 5, 61, 0] // [geohash, records, faoAreaCode, isolated(0|1)]
         ]
       }
     }
   };
   ```

### CLI Commands
Run from the **project root**:

```bash
# 1. Rebuild ALL species (OBIS)
node js/build-fao-presence.mjs

# 2. Build or update ONLY one species (preserves all existing species)
node js/build-fao-presence.mjs --only "Eptatretus atami"

# 3. Include GBIF occurrence sample alongside OBIS
node js/build-fao-presence.mjs --gbif

# 4. Combine --only and --gbif with a custom GBIF record cap
node js/build-fao-presence.mjs --only "Macroramphosus scolopax" --gbif --gbif-max 5000

# 5. Load FAO Major Areas from a local GeoJSON file
node js/build-fao-presence.mjs --fao path/to/fao_major.json
```

### Adding Data for Future Species
1. Add the new species entry to [public/data/species.js](public/data/species.js) with a valid `"latin": "Genus species"` field (and optional `"fao_areas": [61, 71]` if you want strict FAO range validation).
2. Run `node js/build-fao-presence.mjs --only "Genus species"` (append `--gbif` if desired).
3. Reload the app — [public/data/fao-presence.js](public/data/fao-presence.js) is updated in place without modifying HTML or runtime JS.

---

## Data Schema

| File | Global Variable | Contents |
| --- | --- | --- |
| [public/data/species.js](public/data/species.js) | `window.ABYSS_DATA` | `{ species: [...] }` (`id`, `nombre`, `name`, `latin`, `family`, `zone`, `range`/`range_en`, `habitat`/`habitat_en`, `length`, `weight`, `depth`, `dieta`/`diet_en`, `distribucion`/`distribucion_en`, `IUCN`, `bioluminescence`, `notes_es`/`notes_en`, `image`, `img_specie`, `marker: { x, y }`, optional `fao_areas`). |
| [public/data/fao-presence.js](public/data/fao-presence.js) | `window.FAO_PRESENCE` | `[geohash, n, faoCode, iso]` cell tuples keyed by `latin.toLowerCase()`. |
| [public/data/translations.js](public/data/translations.js) / [translations.json](public/data/translations.json) | `window.TRANSLATIONS` | Bilingual `es` / `en` UI translation tables. |
| [public/data/timeline.js](public/data/timeline.js) | `window.TIMELINE_DATA` | Deep-sea exploration timeline items (`year`, `es`, `en`). |
| [public/data/collection-descriptions.js](public/data/collection-descriptions.js) | `window.COLLECTION_DESCRIPTIONS` | Bilingual extended text per collection plate. |
| [public/data/archive.js](public/data/archive.js) | `window.ARCHIVE_DATA` | Archive tags and entries (prose, images, videos). |

---

## Project Structure

```text
.
├── index.html                        # SPA entry point, views, and script load order
├── README.md                         # General project overview
├── README.technical.md               # This technical document
├── .github/workflows/pages.yml       # GitHub Pages CI/CD workflow
├── css/                              # Modular stylesheets (no preprocessor)
│   ├── variables.css / base.css / animations.css
│   ├── topbar.css / search.css / search-toggle-fx.css / menu.css / stage.css / cards.css
│   ├── species-zone.css / species-collection.css / species-detail.css / species-index.css
│   ├── fao-presence.css              # MapLibre container, legend, lists, and fullscreen overlay
│   ├── info-about.css / archive.css / species-hover.css / zones-diagram.css / image-viewer.css
│   └── responsive.css                # Tablet, mobile, and short-viewport overrides
├── js/
│   ├── data-loader.js                # Translation & timeline bootstrapper
│   ├── i18n.js                       # Live i18n, scramble FX, and global search
│   ├── sea-canvas.js                 # Animated Canvas background
│   ├── app.js                        # SPA router, collections, profiles, pagers, keyboard nav
│   ├── species-head-more.js          # Header action buttons & Latin name fitting
│   ├── fao-presence.js               # On-demand MapLibre FAO map + heatmap + isolated records + FS
│   ├── build-fao-presence.mjs        # Node.js CLI to build public/data/fao-presence.js
│   ├── info.js / about-video.js / zones-diagram.js / archive-view.js
│   ├── image-viewer.js / search-toggle-fx.js / collection-info.js
├── tools/
│   └── cache/fao_major.json          # Cached GeoJSON of the 19 FAO Major Fishing Areas
└── public/
    ├── cursor/                       # Custom cursors (.cur)
    ├── data/                         # Script-loaded datasets compatible with file://
    ├── galleries/                    # Zone illustration plates
    ├── species_galleries/            # Per-species illustrations/photos
    ├── article_img/ & article_video/ # Archive media assets
    └── logo/                         # Brand logos, favicons, About & Grafish media
```

---

## Deployment & Local Development

### JS Syntax Check
```bash
node --check js/app.js && node --check js/i18n.js && node --check js/fao-presence.js && node --check js/species-head-more.js && node --check js/build-fao-presence.mjs
```

### Local Execution
- **Direct file mode**: open `index.html` in a browser (`file://`).
- **Local static HTTP server** *(recommended when testing `translations.json` live fetch)*:
  ```bash
  python3 -m http.server 8080
  ```
  Then open `http://localhost:8080`.

### Production (GitHub Pages)
Configured in [.github/workflows/pages.yml](.github/workflows/pages.yml): every push to `main` (or manual `workflow_dispatch`) packages the repository root (`.`) via `actions/upload-pages-artifact@v3` and deploys with `actions/deploy-pages@v4` to [abyssdb.github.io](https://abyssdb.github.io).
