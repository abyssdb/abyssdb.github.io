/* ================================================================
   ARCHIVO — entradas del blog (es / en)  ·  PLANTILLA COMPLETA
   ----------------------------------------------------------------
   Ubicación: public/data/archive.js

   CÓMO AÑADIR UNA ENTRADA
   1. Copia la «PLANTILLA VACÍA» del final del archivo.
   2. Pégala dentro de "entries" (separada por comas de las demás).
   3. Rellena fecha, portada y los textos en español e inglés.
   El orden en el archivo da igual: se ordenan por "date" (por defecto
   de la más antigua a la más reciente; el visitante puede invertirlo).

   CAMPOS DE UNA ENTRADA
     id       Identificador único, sin espacios ni tildes (opcional).
     date     Fecha como "DD/MM/AAAA", p. ej. "09/12/2026".
     cover    Miniatura de la tarjeta de la lista, común a los dos idiomas. Se ve
              ENTERA (encaja dentro del cuadro sin recortarse), así que sirve
              cualquier forma: logos, fotos apaisadas o verticales…
              Si falta o no carga se muestra el icono del pez.
     header   Cabecera propia de la entrada (opcional y distinta de la portada).
              Va arriba del todo, antes de la fecha y del título. Puede ser:
                header: 'public/archive/foto.jpg'          → imagen
                header: 'public/archive/clip.mp4'          → vídeo (por la extensión)
                header: 'https://youtu.be/XXXXXXXXXXX'     → vídeo de YouTube/Vimeo
                header: { video: 'clip.mp4', poster: 'foto.jpg', autoplay: true }
              Si no se indica, la entrada empieza directamente con la fecha y el título.
              Para una cabecera distinta en cada idioma, pon "header" dentro de es / en.
     tags     Temas de la entrada, por clave (ver «tags» más abajo). Opcional.
     es / en  Contenido en cada idioma (si falta uno se usa el otro):
       title         Título.
       excerpt       Resumen de la tarjeta (opcional).
       headerCaption Pie de la cabecera (imagen o vídeo), en el idioma de ese bloque.
                     Se muestra debajo en cursiva y sirve también de texto alternativo
                     para lectores de pantalla. Opcional; solo se usa si hay header.
       body          Lista en orden de lo que se ve en la entrada:
         'Texto…'                                   → párrafo
         { heading: 'Subtítulo',                    → subtítulo
           align: 'center' }                          (align: 'left' | 'center' | 'right'; opcional)
         { img: 'ruta.jpg', caption: 'Pie',         → imagen con pie
           alt: 'Descripción accesible' }             (alt es opcional)
         { video: 'ruta.mp4', caption: 'Pie' }      → vídeo con controles
           · poster: 'imagen.jpg'   imagen antes de reproducir (opcional)
           · controls: false        sin barra de controles: botón de play en el centro,
                                    con sonido y sin bucle (pulsar el vídeo lo pausa)
           · loop: true             repetir en bucle (opcional)
           · autoplay: true         sin sonido, en bucle y se reproduce solo
                                    (con controls: false no se fuerza el bucle)
           · varias fuentes:        video: ['a.webm', 'a.mp4']
           · YouTube / Vimeo:       video: 'https://youtu.be/XXXXXXXXXXX'
         Alineación (en imágenes, vídeos y en header):
           · align: 'left' | 'center' | 'right'   posición de la imagen/vídeo (antes «position»).
                                    En el texto left/right flotan y el texto los rodea;
                                    en la cabecera solo se alinean. width: 50 o '50%' cambia el ancho.
           · captionAlign: 'left' | 'center' | 'right'   alineación del pie (caption).

           Los vídeos MP4 deben ir en H.264 (H.265/HEVC no funciona en todos
           los navegadores). Requiere js/archive-view.js actualizado.

   NOTAS
   · Las rutas de imagen de esta plantilla son de ejemplo: cámbialas por
     las tuyas (p. ej. public/archive/nombre.jpg). Mientras no existan,
     la portada muestra el icono del pez y la imagen del texto se oculta.
   · Usa comillas simples para el texto; si el texto lleva un apóstrofo,
     escríbelo así:  'It\'s a fact'  o usa comillas dobles "It's a fact".
   · No olvides la coma entre propiedades y entre entradas.
   ================================================================ */
window.ARCHIVE_DATA = {

  /* Temas disponibles (clave → nombre en cada idioma). Cada entrada elige los suyos con
     tags: ['clave1', 'clave2']. Si solo hay un tema distinto, el filtro no se muestra. */
  tags: {
    biologia: { es: 'Biología', en: 'Biology' },
    exploracion: { es: 'Exploración', en: 'Exploration' },
    web: { es: 'Web', en: 'Web' }
  },

  entries: [

    /* ───────────── ENTRADA 1 · Artículo sobre la propia web ───────────── */
    {
      id: 'sobre-abyssdb',
      date: '15/12/2026',
      cover: 'public/logo/logos/logo_square.png',
      header: { video: 'public/article_video/video.mp4', autoplay: false, controls: false, caption: 'ABYSSDB: una guía visual de la vida en las profundidades' },

      tags: ['web'],

      es: {
        title: 'ABYSSDB: una guía visual de la vida en las profundidades',
        excerpt: 'Qué es ABYSSDB, cómo está organizada y cómo sacarle partido: un recorrido por las secciones de la guía.',
        headerCaption: '',
        body: [
          'ABYSSDB es una enciclopedia visual dedicada a la vida en las profundidades oceánicas. Está concebida como una guía de consulta rigurosa y ordenada por zonas de profundidad, para que cualquiera pueda descender, capa a capa, hasta los rincones menos conocidos del planeta.',

          { heading: '¿Por qué existe?' },
          'El océano profundo es el hábitat más grande de la Tierra y, a la vez, uno de los menos explorados. La información sobre sus habitantes está repartida entre artículos científicos, expediciones y archivos dispersos. La guía nace con una idea sencilla: reunir en un único lugar la vida de cada zona de profundidad y presentarla de forma visual y clara.',

          { heading: '¿Cómo está organizada?' },
          'El menú lateral da acceso a todas las secciones. En Información encontrarás los datos clave, la escala de profundidad, una veintena de curiosidades en el apartado «¿Sabías que…?» y una línea temporal con los hitos de la exploración, desde los primeros dragados hasta la cartografía actual.',
          'En Zonas se recorre el océano de arriba abajo: la mesopelágica, las dos capas de la batipelágica, la abisal y las fosas hadales. Cada zona reúne sus especies y sus colecciones. El Índice de especies las lista todas por orden alfabético, y puedes ordenarlas por nombre común, en el idioma elegido, o por nombre en latín.',

          { heading: '¿Cómo consultar una especie?' },
          'El buscador acepta tanto el nombre común como el científico: basta con cambiar el selector entre COMÚN y LATÍN. Cada ficha recoge la zona y la profundidad en que vive el animal, además de su estado de conservación según la UICN.',
          'Las colecciones agrupan especies por familia y las muestran sobre una imagen. Al pasar el ratón por ella se señala la especie más cercana, y su nombre te lleva directamente a su ficha. Si pulsas en cualquier otro punto, la imagen se amplía para verla con detalle.',

          { heading: 'En dos idiomas y para cualquier pantalla' },
          'Toda la guía está disponible en español y en inglés, y se puede cambiar de idioma en cualquier momento; la web recuerda tu elección para la próxima visita. Es una única página ligera, sin dependencias externas, adaptada a ordenador, tableta y móvil.',
        ]
      },

    //   en: {
    //     title: 'ABYSSDB: a visual guide to life in the deep',
    //     excerpt: 'What ABYSSDB is, how it is organised and how to get the most out of it: a tour of the sections of the guide.',
    //     headerCaption: '',
    //     body: [
    //       'ABYSSDB is a visual encyclopedia dedicated to life in the ocean depths. It is designed as a rigorous reference guide organised by depth zone, so that anyone can descend, layer by layer, into the least-known corners of the planet.',

    //       { heading: 'Why it exists' },
    //       { video: 'public/download.mp4', caption: 'ROV dive' },
    //       'The deep ocean is the largest habitat on Earth and, at the same time, one of the least explored. Information about its inhabitants is scattered across scientific papers, expeditions and separate archives. The guide was born from a simple idea: to bring the life of each depth zone together in one place and present it in a clear, visual way.',

    //       { heading: 'How it is organised' },
    //       'The side menu gives access to every section. Under Information you will find the key facts, the depth scale, around twenty curiosities in the “Did you know…?” section and a timeline of milestones in exploration, from the first dredgings to present-day mapping.',
    //       { img: 'public/archive/sobre-abyssdb/menu.jpg', caption: 'The side menu: Information, Zones, Species index, Archive and About.', alt: 'Screenshot of the ABYSSDB side menu' },
    //       'Zones takes you through the ocean from top to bottom: the mesopelagic, the two layers of the bathypelagic, the abyssal and the hadal trenches. Each zone gathers its species and its collections. The Species index lists them all alphabetically, and you can sort them by common name, in the chosen language, or by Latin name.',

    //       { heading: 'How to look up a species' },
    //       'The search box accepts both common and scientific names: just switch the selector between COMMON and LATIN. Each entry records the zone and depth where the animal lives, as well as its IUCN conservation status.',
    //       'Collections group species by family and show them over an image. Hover over it and the nearest species is highlighted; its name takes you straight to its entry. Click anywhere else and the image is enlarged so you can see it in detail.',
    //       { img: 'public/archive/sobre-abyssdb/coleccion.jpg', caption: 'A collection with the species marked on the image and its row highlighted in the list.', alt: 'Screenshot of a collection entry with a dot over a fish' },

    //       { heading: 'In two languages and on any screen' },
    //       'The whole guide is available in Spanish and English, and you can switch language at any time; the site remembers your choice for your next visit. It is a single lightweight page with no external dependencies, adapted to desktop, tablet and mobile.',

    //       { heading: 'Who is behind it' },
    //       'The project is the work of IMC89, an independent developer with a passion for unexplored depths.',
    //       'This Archive is where we will publish the guide’s news: new species and collections, articles about life in each zone and changes to the site itself. Thank you for descending this far.'
    //     ]
    //   }
    // },

    // /* ───────────── ENTRADA · Guía de uso de la web ───────────── */
    // {
    //   id: 'guia-de-uso',
    //   date: '16/12/2026',
    //   cover: 'public/logo/logos/logo_square.png',
    //   tags: ['web'],

    //   es: {
    //     title: 'Guía de uso: cómo sacarle todo el partido a ABYSSDB',
    //     excerpt: 'Buscador, menú, zonas, índice, fichas, mapa de presencia, visor de imágenes y más: un manual paso a paso para moverte por la guía sin perderte nada.',
    //     body: [
    //       'ABYSSDB tiene muchas funciones, y algunas no se ven a simple vista. Esta guía recorre la web en el orden en que se suele usar: primero cómo moverte, luego cómo encontrar una especie y, por último, cómo leer una ficha completa. Si tienes prisa, lee solo los subtítulos: cada apartado se entiende por separado.',

    //       { heading: '1. Moverte por la web' },
    //       'El menú lateral es el punto de partida. Contiene las secciones principales: Información, Zonas, Índice de especies, Archivo (donde estás ahora) y Acerca de. Zonas es un grupo desplegable: al pulsarlo se abren las zonas de profundidad, de la más superficial a la más honda.',
    //       'El menú se puede ocultar con el botón de su esquina para dejar más sitio al contenido, y se vuelve a abrir con el botón circular que aparece en su lugar. En el móvil y la tableta el menú ocupa toda la pantalla: ábrelo con el botón de las tres rayas, situado bajo el selector de idioma, y ciérralo con la X.',
    //       'En la esquina superior derecha está el selector de idioma, ES / EN. El cambio es inmediato, afecta a toda la guía y la web recuerda tu elección la próxima vez que vuelvas.',

    //       { heading: '2. Encontrar una especie' },
    //       'Tienes tres caminos, según lo que sepas del animal.',
    //       { heading: 'Con el buscador', align: 'left' },
    //       'La barra superior busca mientras escribes y te va sugiriendo resultados. A su derecha hay un selector con dos opciones: COMÚN busca por el nombre popular en el idioma elegido y LATÍN por el nombre científico. Si no aparece lo que esperas, comprueba que el selector está en el modo correcto: es la causa más habitual.',
    //       { heading: 'Con el índice de especies', align: 'left' },
    //       'Es la lista completa en orden alfabético. Puedes ordenarla por nombre común o por nombre en latín, saltar a una letra con la barra de letras (se queda fija al desplazarte; las letras sin especies aparecen atenuadas) y filtrar por familia con el desplegable, que incluye su propio buscador y el número de especies de cada familia.',
    //       { heading: 'Por zonas y colecciones', align: 'left' },
    //       'Si prefieres explorar, entra en una zona y verás sus colecciones: grupos de especies emparentadas mostrados sobre una imagen. Al pasar el ratón por la imagen se señala la especie más cercana y se resalta su fila en la lista; pulsa su nombre para abrir la ficha. Si pulsas en otro punto de la imagen, esta se amplía.',

    //       { heading: '3. Leer una ficha de especie' },
    //       'La ficha tiene dos vistas y, junto al nombre en latín, una flecha para alternar entre ellas.',
    //       { heading: 'Vista principal', align: 'left' },
    //       'Reúne lo esencial: familia, zona, tipo y hábitat, longitud y peso, el medidor de profundidad y la distribución geográfica. El medidor de profundidad se anima al abrir la ficha, y puedes volver a verlo pulsando sobre él. Debajo, la escala de conservación de la UICN marca la categoría de la especie junto con el año de su última revisión.',
    //       { heading: 'Vista de datos extra', align: 'left' },
    //       'Pulsa la flecha del encabezado para pasar a ella. Muestra el rango de temperatura del hábitat en un termómetro y el mapa de presencia por zonas de pesca de la FAO. En el mapa puedes acercar, alejar y verlo a pantalla completa; las listas desplegables de zonas permiten pulsar una para localizarla, y un interruptor muestra u oculta los registros aislados, que se distinguen en gris.',
    //       { heading: 'Otros detalles útiles', align: 'left' },
    //       'El botón con el icono de copiar guarda el nombre científico en el portapapeles. Si la especie tiene notas adicionales, aparece un botón de documento que las despliega en la cabecera. Pulsar la casilla de Familia abre una ventana con las demás especies de esa familia, para saltar de una a otra. Y las flechas de la parte superior permiten pasar a la especie anterior o siguiente de la colección sin volver a la lista.',

    //       { heading: '4. Ver las imágenes en grande' },
    //       'Pulsa la foto de cualquier ficha o colección para ampliarla. Se abre un visor con zoom: usa la rueda del ratón, el gesto de pellizco en pantallas táctiles o los botones de la barra inferior. Con la imagen ampliada puedes arrastrarla para recorrerla. Para cerrar, usa la X de la esquina.',

    //       { heading: '5. Aprender sin buscar nada' },
    //       'La sección Información está pensada para curiosear. Incluye una escala de profundidad con barras animadas, una línea temporal de hitos de la exploración (elige un año o avanza con las flechas; si un año tiene varios hitos, aparecen pequeños botones numerados para moverte entre ellos) y el apartado «¿Sabías que…?», un carrusel de curiosidades que avanza solo. Puedes pausarlo, retroceder, adelantar o saltar a un dato concreto con las barras de progreso.',

    //       { heading: '6. Leer el Archivo' },
    //       'Estás en él. En la parte superior puedes buscar entradas por texto, filtrarlas por tema y cambiar el orden por fecha con el botón de la flecha. Al abrir una entrada, una barra fina indica cuánto llevas leído, y el botón de volver te devuelve a la lista.',

    //       { heading: 'Trucos finales' },
    //       'En las fichas, la tecla Esc te devuelve a la pantalla anterior. En el móvil casi todo se maneja con un toque, y la ficha completa se recorre desplazándose hacia abajo.',
    //       'Si algo no se comporta como esperas, recarga la página: la guía es ligera y no necesita cuenta ni instalación. Y si encuentras un error o echas en falta una especie, cuéntalo: este proyecto crece con cada aportación.'
    //     ]
    //   },

    //   en: {
    //     title: 'How to use ABYSSDB: a step-by-step guide',
    //     excerpt: 'Search, menu, zones, index, species pages, presence map, image viewer and more: a walkthrough to move around the guide without missing anything.',
    //     body: [
    //       'ABYSSDB has plenty of features, and some are not obvious at first glance. This guide walks through the site in the order you would normally use it: first how to get around, then how to find a species, and finally how to read a full species page. If you are in a hurry, just read the headings: each section stands on its own.',

    //       { heading: '1. Getting around' },
    //       'The side menu is your starting point. It holds the main sections: Information, Zones, Species index, Archive (where you are now) and About. Zones is a collapsible group: click it to open the depth zones, from the shallowest to the deepest.',
    //       'You can hide the menu with the button in its corner to give the content more room, and bring it back with the round button that appears in its place. On phones and tablets the menu fills the screen: open it with the three-line button just below the language selector, and close it with the X.',
    //       'In the top right corner is the language selector, ES / EN. The change is instant, affects the whole guide, and the site remembers your choice next time.',

    //       { heading: '2. Finding a species' },
    //       'There are three routes, depending on what you know about the animal.',
    //       { heading: 'With the search box', align: 'left' },
    //       'The top bar searches as you type and suggests results. To its right is a two-way selector: COMMON searches by the popular name in your chosen language and LATIN by scientific name. If what you expect does not show up, check the selector is in the right mode: it is the most common cause.',
    //       { heading: 'With the species index', align: 'left' },
    //       'The full list in alphabetical order. Sort it by common name or by Latin name, jump to a letter with the letter bar (it stays fixed as you scroll; letters with no species are dimmed) and filter by family with the dropdown, which has its own search box and shows how many species each family has.',
    //       { heading: 'By zones and collections', align: 'left' },
    //       'If you would rather explore, open a zone and you will see its collections: groups of related species shown over an image. Hover over the image and the nearest species is highlighted, with its row marked in the list; click its name to open its page. Click elsewhere on the image and it is enlarged.',

    //       { heading: '3. Reading a species page' },
    //       'Each page has two views and, next to the Latin name, an arrow to switch between them.',
    //       { heading: 'Main view', align: 'left' },
    //       'It gathers the essentials: family, zone, type and habitat, length and weight, the depth gauge and the geographic distribution. The depth gauge animates when the page opens, and you can replay it by clicking it. Below it, the IUCN conservation scale marks the species’ category together with the year of its latest review.',
    //       { heading: 'Extra data view', align: 'left' },
    //       'Click the arrow in the header to switch to it. It shows the habitat temperature range on a thermometer and the presence map by FAO fishing area. On the map you can zoom in and out and go full screen; the dropdown lists of areas let you click one to locate it, and a switch shows or hides isolated records, which appear in grey.',
    //       { heading: 'Other handy details', align: 'left' },
    //       'The copy-icon button puts the scientific name on your clipboard. If the species has additional notes, a document button opens them in the header. Clicking the Family box opens a window with the other species of that family, so you can jump from one to another. And the arrows at the top take you to the previous or next species in the collection without going back to the list.',

    //       { heading: '4. Viewing images large' },
    //       'Click the photo on any species or collection page to enlarge it. A viewer with zoom opens: use the mouse wheel, a pinch gesture on touch screens, or the buttons on the bottom bar. When zoomed in you can drag the image around. To close, use the X in the corner.',

    //       { heading: '5. Learning without searching' },
    //       'The Information section is made for browsing. It includes a depth scale with animated bars, a timeline of exploration milestones (pick a year or move with the arrows; if a year has several milestones, small numbered buttons let you switch between them) and the “Did you know…?” section, a carousel of curiosities that advances on its own. You can pause it, go back, skip ahead or jump to a specific fact using the progress bars.',

    //       { heading: '6. Reading the Archive' },
    //       'You are in it. At the top you can search entries by text, filter them by topic and reverse the date order with the arrow button. When you open an entry, a thin bar shows how far you have read, and the back button returns you to the list.',

    //       { heading: 'Final tips' },
    //       'On species pages, the Esc key takes you back to the previous screen. On mobile, almost everything works with a tap, and a full species page is read by scrolling down.',
    //       'If something does not behave as expected, reload the page: the guide is lightweight and needs no account or installation. And if you find a mistake or miss a species, let us know: this project grows with every contribution.'
    //     ]
    //   }
    // },

    // /* ───────────── ENTRADA 2 · Noticia larga con varias imágenes ───────────── */
    // {
    //   id: 'luz-en-la-oscuridad',
    //   date: '09/12/2027',
    //   cover: 'public/logo/logos/fdsf.png',
    //   header: 'public/archive/luz-en-la-oscuridad/cabecera.jpg',
    //   tags: ['biologia'],

    //   es: {
    //     title: 'La luz que nace en la oscuridad: bioluminiscencia abisal',
    //     excerpt: 'Por debajo de los primeros cientos de metros la luz del sol desaparece, pero el océano profundo no está a oscuras: gran parte de sus habitantes fabrica la suya.',
    //     headerCaption: 'Un pez del grupo de los rapes abisales con su señuelo luminoso desplegado.',
    //     body: [
    //       'A medida que se desciende en el océano, la luz solar se va apagando hasta desaparecer por completo. En las zonas profundas la oscuridad es total, y sin embargo muchos de los animales que allí viven emiten luz propia. Este fenómeno se llama bioluminiscencia.',

    //       { heading: 'Qué es y cómo se produce' },
    //       'La bioluminiscencia es la emisión de luz por parte de un ser vivo a través de una reacción química. Según el grupo, la luz la produce el propio animal o bacterias luminosas con las que convive en órganos especializados llamados fotóforos.',
    //       { img: 'public/archive/luz-en-la-oscuridad/fotoforos.jpg', caption: 'Hileras de fotóforos a lo largo del cuerpo de un pez linterna.', alt: 'Pez de pequeño tamaño con filas de puntos luminosos en los costados' },
    //       'La mayoría de estas emisiones son de color azul o verdoso, porque son las longitudes de onda que mejor se transmiten en el agua marina y las que muchos ojos de las profundidades están adaptados a detectar.',

    //       { heading: 'Para qué sirve la luz' },
    //       'La luz cumple funciones muy distintas según la especie: atraer presas, localizar pareja, confundir a un depredador o camuflarse. En este último caso, algunos animales iluminan su vientre para igualar el tenue resplandor que llega desde la superficie y así borrar su silueta vista desde abajo.',
    //       { img: 'public/archive/luz-en-la-oscuridad/senuelo.jpg', caption: 'Señuelo luminoso (esca) de un rape abisal, utilizado para atraer presas.', alt: 'Cabeza de un rape abisal con un apéndice luminoso sobre la boca' },
    //       'Otros recurren a la luz como defensa: algunos calamares y camarones expulsan una nube luminosa que desorienta al agresor mientras ellos escapan.',

    //       { heading: 'Un recurso extendido' },
    //       'Se estima que una proporción muy elevada de los organismos que habitan la columna de agua profunda es capaz de producir luz, lo que convierte a la bioluminiscencia en una de las formas de comunicación visual más extendidas del planeta.',
    //       { img: 'public/archive/luz-en-la-oscuridad/medusa.jpg', caption: 'Medusa fotografiada con luz artificial; en su hábitat, su resplandor es la única fuente de luz.', alt: 'Medusa translúcida sobre fondo negro' },
    //       'Seguiremos incorporando a la guía las especies luminosas más llamativas de cada zona.'
    //     ]
    //   },

    //   en: {
    //     title: 'Light born in the dark: abyssal bioluminescence',
    //     excerpt: 'Below the first few hundred metres sunlight disappears, yet the deep ocean is not in the dark: much of its life makes its own light.',
    //     headerCaption: 'A deep-sea anglerfish with its luminous lure extended.',
    //     body: [
    //       'As you descend through the ocean, sunlight fades until it vanishes completely. In the deep zones the darkness is total, and yet many of the animals living there give off their own light. This phenomenon is called bioluminescence.',

    //       { heading: 'What it is and how it works' },
    //       'Bioluminescence is the emission of light by a living organism through a chemical reaction. Depending on the group, the light is produced by the animal itself or by luminous bacteria that live with it in specialised organs called photophores.',
    //       { img: 'public/archive/luz-en-la-oscuridad/fotoforos.jpg', caption: 'Rows of photophores along the body of a lanternfish.', alt: 'Small fish with rows of glowing dots along its sides' },
    //       'Most of these emissions are blue or greenish, because those wavelengths travel best through seawater and are the ones many deep-sea eyes are adapted to detect.',

    //       { heading: 'What the light is for' },
    //       'The light serves very different purposes depending on the species: attracting prey, finding a mate, confusing a predator or hiding. In the last case, some animals light up their bellies to match the faint glow coming from the surface, erasing their silhouette when seen from below.',
    //       { img: 'public/archive/luz-en-la-oscuridad/senuelo.jpg', caption: 'Luminous lure (esca) of a deep-sea anglerfish, used to attract prey.', alt: 'Head of an anglerfish with a glowing appendage above its mouth' },
    //       'Others use light as a defence: some squid and shrimp release a luminous cloud that disorients the attacker while they escape.',

    //       { heading: 'A widespread resource' },
    //       'A very high proportion of the organisms living in the deep water column is estimated to be able to produce light, making bioluminescence one of the most widespread forms of visual communication on the planet.',
    //       { img: 'public/archive/luz-en-la-oscuridad/medusa.jpg', caption: 'Jellyfish photographed with artificial light; in its habitat, its own glow is the only source of light.', alt: 'Translucent jellyfish against a black background' },
    //       'We will keep adding the most striking luminous species of each zone to the guide.'
    //     ]
    //   }
    // },

    // /* ───────────── ENTRADA 3 · Noticia media, una imagen ───────────── */
    // {
    //   id: 'zona-hadal',
    //   date: '28/11/2027',
    //   cover: 'public/archive/zona-hadal/portada.jpg',
    //   header: 'public/archive/zona-hadal/cabecera.jpg',
    //   tags: ['exploracion', 'biologia'],

    //   es: {
    //     title: 'La zona hadal: las fosas más profundas del planeta',
    //     excerpt: 'Más allá de los 6.000 metros el fondo marino se hunde en fosas estrechas donde la presión es inmensa y la vida sigue encontrando su camino.',
    //     headerCaption: '',
    //     body: [
    //       'La zona hadal comprende las partes más profundas del océano, que se encuentran en las fosas oceánicas, generalmente a partir de unos 6.000 metros de profundidad. Debe su nombre a Hades, el reino de los muertos en la mitología griega.',
    //       { img: 'public/archive/zona-hadal/fosa.jpg', caption: 'Esquema de una fosa oceánica en el límite entre dos placas tectónicas.', alt: 'Diagrama del perfil de una fosa oceánica' },
    //       { heading: 'Presión y frío' },
    //       'A estas profundidades la presión es más de mil veces superior a la de la superficie y la temperatura ronda unos pocos grados por encima de cero. Aun así, se han observado peces, crustáceos y otros invertebrados adaptados a vivir en estas condiciones.',
    //       'Cada nueva expedición a una fosa aporta datos sobre su fauna, y esta guía los irá recogiendo a medida que se publiquen.'
    //     ]
    //   },

    //   en: {
    //     title: 'The hadal zone: the deepest trenches on the planet',
    //     excerpt: 'Beyond 6,000 metres the seabed drops into narrow trenches where the pressure is immense and life still finds a way.',
    //     headerCaption: '',
    //     body: [
    //       'The hadal zone covers the deepest parts of the ocean, found in oceanic trenches, generally from around 6,000 metres down. It is named after Hades, the realm of the dead in Greek mythology.',
    //       { img: 'public/archive/zona-hadal/fosa.jpg', caption: 'Diagram of an oceanic trench at the boundary between two tectonic plates.', alt: 'Diagram of the profile of an oceanic trench' },
    //       { heading: 'Pressure and cold' },
    //       'At these depths the pressure is over a thousand times that at the surface and the temperature hovers a few degrees above freezing. Even so, fish, crustaceans and other invertebrates adapted to these conditions have been observed.',
    //       'Each new expedition to a trench brings data about its fauna, and this guide will gather it as it is published.'
    //     ]
    //   }
    },

    /* ───────────── PLANTILLA VACÍA (copia, pega arriba y rellena) ─────────────
    ,{
      id: 'mi-entrada',
      date: 'DD/MM/AAAA',
      cover: 'public/archive/mi-entrada/portada.jpg',
      header: 'public/archive/mi-entrada/cabecera.jpg',   // opcional: borra la línea si no la quieres
      tags: ['biologia'],

      es: {
        title: '',
        excerpt: '',
        headerCaption: '',
        body: [
          '',
          { heading: '' },
          '',
          { img: 'public/archive/mi-entrada/imagen1.jpg', caption: '', alt: '' },
          ''
        ]
      },

      en: {
        title: '',
        excerpt: '',
        headerCaption: '',
        body: [
          '',
          { heading: '' },
          '',
          { img: 'public/archive/mi-entrada/imagen1.jpg', caption: '', alt: '' },
          ''
        ]
      }
    }
    ─────────────────────────────────────────────────────────────────────────── */

  ]
};
