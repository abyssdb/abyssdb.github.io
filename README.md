<a id="español"></a>
<div align="center">
  <img src="public/logo/logos/logo.png" alt="ABYSSDB Logo" width="100" height="100">
  <h1>ABYSSDB — Fondo Abisal</h1>
  <p><strong>Enciclopedia visual interactiva dedicada a la vida en las profundidades oceánicas</strong></p>
  <p>
    <a href="#español"><img src="https://img.shields.io/badge/Idioma-Español-0284c7?style=for-the-badge" alt="Español"></a>
    <a href="#english"><img src="https://img.shields.io/badge/Language-English-1e293b?style=for-the-badge" alt="English"></a>
  </p>
  <p>
    <a href="https://abyssdb.github.io">Explorar la web en vivo</a> ·
    <a href="#características">Características</a> ·
    <a href="#estado-actual-del-catálogo">Catálogo</a> ·
    <a href="#estructura-del-proyecto">Estructura</a> ·
    <a href="README.technical.md">Documentación técnica</a>
  </p>
</div>

---

## Acerca del proyecto

**ABYSSDB** (*Fondo Abisal*) es una guía visual y bilingüe (Español / Inglés) sobre las especies marinas que habitan las profundidades oceánicas. Está construida en HTML5, CSS3 modular y JavaScript vanilla sin frameworks en el navegador, funciona tanto servida por HTTP como abierta directamente desde disco (`file://`), y cuenta con un pipeline de optimización (`build.mjs`) para su publicación en **GitHub Pages**.

> *En memoria de **Grafish** (`www7a.biglobe.ne.jp/~grafish/index.html`, octubre de 2004 – noviembre de 2026), web de referencia sobre la vida abisal que inspiró este proyecto.*

---

## Características

- **Buscador inteligente**: búsqueda instantánea por **nombre común** o **nombre científico (latín)**, insensible a mayúsculas y **acentos/diacríticos**.
- **Navegación por zonas de profundidad**: exploración estructurada por capas oceánicas con diagrama interactivo y línea temporal histórica.
- **Colecciones ilustradas y visor ampliado**: láminas de especies con marcadores interactivos, zoom, arrastre, vista de **vídeo en bucle** (57 especies) y vista comparativa de **escala** (13 especies).
- **Fichas detalladas de especies**: taxonomía completa, zona de profundidad, rango/hábitat, longitud, peso, temperatura, bioluminiscencia, distribución geográfica, notas y estado de conservación (**IUCN**).
- **Mapa interactivo de presencia FAO / OBIS**: mapa de calor bajo demanda con MapLibre GL y desglose por grandes zonas pesqueras FAO, incluyendo registros aislados.
- **Índice alfabético completo**: filtrable por letra (`A–Z`) y familia, y ordenable por nombre común o científico.
- **Archivo y secciones complementarias**: blog técnico con buscador y etiquetas, sección «Acerca de» con vídeo integrado, contacto y apoyo al proyecto.
- **Multilingüe (ES / EN y extensible)**: cambio de idioma en tiempo real con efecto *scramble*, persistencia en `localStorage` y utilidades CLI para añadir o eliminar idiomas (`tools/add-language.mjs`, `tools/remove-language.mjs`).
- **Rendimiento adaptativo**: detección automática de modo ligero (`html.perf-lite`), pausa de animaciones cuando el visor está abierto y respeto a `prefers-reduced-motion`.
- **Diseño adaptable**: interfaz responsiva para escritorio, tableta y móvil, con navegación por teclado (`←` / `→` / `Esc`) y aviso de orientación cuando aplica.

---

## Estado actual del catálogo

| Métrica | Valor actual |
| --- | --- |
| Especies catalogadas | **75** (zona mesopelágica) |
| Láminas de colección | **20** |
| Vídeos de especie | **57** |
| Gráficos de escala | **13** |
| Idiomas activos | **2** (`es`, `en`) |
| Datos FAO / OBIS | **74 / 75** especies (actualizado: `2026-12-11`) |

### Zonas de profundidad contempladas

1. **Mesopelágica** *(200 m – 1.000 m)* — *zona con catálogo activo*
2. **Batipelágica superior** *(1.000 m – 2.500 m)*
3. **Batipelágica inferior** *(2.500 m – 4.000 m)*
4. **Abisopelágica / Abisal** *(4.000 m – 6.000 m)*
5. **Hadopelágica / Hadal** *(> 6.000 m)*

---

## Estructura del proyecto

```text
.
├── index.html                  # Documento principal y vistas de la SPA
├── build.mjs                   # Optimización de producción hacia dist/ (JS, CSS, imágenes, vídeos)
├── package.json                # Dependencias de desarrollo del build (esbuild, sharp, ffmpeg-static)
├── css/                        # 22 hojas de estilo modulares (tema, vistas, visor, responsive, perf)
├── js/                         # 18 módulos JavaScript vanilla sin frameworks
├── tools/                      # CLIs de mantenimiento (FAO/OBIS, idiomas, SEO)
├── en/ · es/ · lt/             # Páginas estáticas SEO generadas por idioma y rutas latinas
├── sitemap.xml · robots.txt    # Metadatos de indexación SEO
└── public/
    ├── data/                   # Catálogo de especies, locales/<lang>/, FAO, archivo y social
    ├── galleries/              # Láminas por zona
    ├── species_galleries/      # Fotografías e ilustraciones por ID de especie
    ├── species_videos/         # Vídeos cortos en bucle por ID de especie
    ├── species_scale/          # Imágenes de escala comparativa por ID de especie
    ├── article_img/            # Imágenes del archivo
    ├── article_video/          # Vídeos del archivo
    ├── cursor/                 # Cursores personalizados
    └── logo/                   # Logotipos, favicons y multimedia de Acerca de / Grafish
```

Para consultar la arquitectura interna, el orden de carga de scripts, el esquema de datos y los comandos de mantenimiento, consulta [README.technical.md](README.technical.md).

---

## Desarrollo local y despliegue

### Ejecución rápida (sin build)
Puedes abrir `index.html` directamente en el navegador (`file://`) o servir la carpeta con un servidor estático:

```bash
python3 -m http.server 8080
```

### Build de producción (`dist/`)
Requiere Node.js 18+ (GitHub Actions usa Node 24):

```bash
npm ci
node build.mjs
```

El sitio se despliega automáticamente en **GitHub Pages** desde la rama `main` mediante [.github/workflows/pages.yml](.github/workflows/pages.yml): [abyssdb.github.io](https://abyssdb.github.io).

---

## Autor

Desarrollado por **IMC89**.

---

<a id="english"></a>
<div align="center">
  <img src="public/logo/logos/logo.png" alt="ABYSSDB Logo" width="100" height="100">
  <h1>ABYSSDB — Abyssal Depth</h1>
  <p><strong>Interactive visual encyclopedia dedicated to life in the ocean depths</strong></p>
  <p>
    <a href="#español"><img src="https://img.shields.io/badge/Idioma-Español-1e293b?style=for-the-badge" alt="Español"></a>
    <a href="#english"><img src="https://img.shields.io/badge/Language-English-0284c7?style=for-the-badge" alt="English"></a>
  </p>
  <p>
    <a href="https://abyssdb.github.io">Explore Live Website</a> ·
    <a href="#features">Features</a> ·
    <a href="#current-catalog-status">Catalog</a> ·
    <a href="#project-structure">Project Structure</a> ·
    <a href="README.technical.md">Technical Docs</a>
  </p>
</div>

---

## About the Project

**ABYSSDB** (*Fondo Abisal*) is a visual, bilingual (Spanish / English) reference guide to the marine species inhabiting the deep ocean. Built with HTML5, modular CSS3, and framework-free vanilla JavaScript, it runs cleanly both over HTTP and directly from disk (`file://`), and ships with a production optimization pipeline (`build.mjs`) for **GitHub Pages**.

> *In memory of **Grafish** (`www7a.biglobe.ne.jp/~grafish/index.html`, October 2004 – November 2026), a landmark website about deep-sea life that inspired this project.*

---

## Features

- **Smart Search**: instant search by **common name** or **scientific (Latin) name**, case-insensitive and **accent/diacritic-insensitive**.
- **Depth Zone Navigation**: organized exploration across ocean layers with an interactive diagram and historical timeline.
- **Illustrated Collections & Expanded Viewer**: species plates with interactive markers, zoom, pan, **looping video** toggle (57 species), and comparative **scale** overlay (13 species).
- **Detailed Species Profiles**: full taxonomy, depth zone, range/habitat, length, weight, temperature, bioluminescence, geographic distribution, notes, and **IUCN** conservation status.
- **Interactive FAO / OBIS Presence Map**: on-demand MapLibre GL heatmap with breakdown by FAO Major Fishing Areas and isolated record toggles.
- **Complete Alphabetical Index**: filterable by letter (`A–Z`) and family, and sortable by common or scientific name.
- **Archive & Supporting Views**: technical blog with search and tags, interactive "About" video portrait, contact, and project support.
- **Multilingual (ES / EN & extensible)**: real-time language switcher with a *scramble* effect, `localStorage` persistence, and CLI tools to add or remove languages (`tools/add-language.mjs`, `tools/remove-language.mjs`).
- **Adaptive Performance**: automatic light mode (`html.perf-lite`), animation pausing while the viewer is open, and `prefers-reduced-motion` support.
- **Responsive Design**: adaptive layout for desktop, tablet, and mobile, with keyboard navigation (`←` / `→` / `Esc`) and device-rotation prompt where applicable.

---

## Current Catalog Status

| Metric | Current Value |
| --- | --- |
| Cataloged species | **75** (mesopelagic zone) |
| Collection plates | **20** |
| Species videos | **57** |
| Scale graphics | **13** |
| Active languages | **2** (`es`, `en`) |
| FAO / OBIS coverage | **74 / 75** species (generated: `2026-12-11`) |

### Depth Zones

1. **Mesopelagic** *(200 m – 1,000 m)* — *active catalog*
2. **Upper Bathypelagic** *(1,000 m – 2,500 m)*
3. **Lower Bathypelagic** *(2,500 m – 4,000 m)*
4. **Abyssopelagic / Abyssal** *(4,000 m – 6,000 m)*
5. **Hadopelagic / Hadal** *(> 6,000 m)*

---

## Project Structure

```text
.
├── index.html                  # Main SPA document and views
├── build.mjs                   # Production optimizer outputting dist/ (JS, CSS, images, videos)
├── package.json                # Build devDependencies (esbuild, sharp, ffmpeg-static)
├── css/                        # 22 modular stylesheets (theme, views, viewer, responsive, perf)
├── js/                         # 18 framework-free vanilla JavaScript modules
├── tools/                      # Maintenance CLIs (FAO/OBIS, languages, SEO)
├── en/ · es/ · lt/             # Generated static SEO pages by language and Latin routes
├── sitemap.xml · robots.txt    # SEO indexing metadata
└── public/
    ├── data/                   # Species catalog, locales/<lang>/, FAO, archive, and social data
    ├── galleries/              # Zone illustration plates
    ├── species_galleries/      # Per-species photos and illustrations
    ├── species_videos/         # Per-species looping videos
    ├── species_scale/          # Per-species comparative scale images
    ├── article_img/            # Archive images
    ├── article_video/          # Archive videos
    ├── cursor/                 # Custom cursors
    └── logo/                   # Logos, favicons, About & Grafish media
```

For internal architecture, script load order, data schemas, and maintenance commands, see [README.technical.md](README.technical.md).

---

## Local Development & Deployment

### Quick Run (no build required)
Open `index.html` directly in your browser (`file://`) or serve the directory with any static HTTP server:

```bash
python3 -m http.server 8080
```

### Production Build (`dist/`)
Requires Node.js 18+ (GitHub Actions runs Node 24):

```bash
npm ci
node build.mjs
```

The site is automatically deployed to **GitHub Pages** from `main` via [.github/workflows/pages.yml](.github/workflows/pages.yml): [abyssdb.github.io](https://abyssdb.github.io).

---

## Author

Developed by **IMC89**.
