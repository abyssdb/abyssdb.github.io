/* ================================================================
   LÍNEA TEMPORAL DE LA EXPLORACIÓN — datos
   Para añadir un hito: copia un bloque de "events", cambia el año y
   los textos es / en. Mantén el orden cronológico. Los puntos del
   eje se generan solos a partir de los años (js/data-loader.js).
   ================================================================ */
window.TIMELINE_DATA = {
  ui: {
    es: {
      tlTitle: "Línea temporal de la exploración",
      tlLead: "Selecciona un año para consultar cada hito, desde los primeros dragados hasta la cartografía actual.",
      tlGroupLabel: "Años de la línea temporal",
      tlPrevLabel: "Hito anterior",
      tlNextLabel: "Hito siguiente",
      tlSubLabel: "Hitos de este año"
    },
    en: {
      tlTitle: "Exploration timeline",
      tlLead: "Select a year to see each milestone, from the first dredgings to present-day mapping.",
      tlGroupLabel: "Timeline years",
      tlPrevLabel: "Previous milestone",
      tlNextLabel: "Next milestone",
      tlSubLabel: "Milestones of this year"
    }
  },
  events: [
    {
      year: 1521,
      es: { title: "Magallanes intenta sondear el Pacífico",
            text: "Fernando de Magallanes intenta medir la profundidad del océano Pacífico con una cuerda de más de 700 m, sin lograr tocar el fondo." },
      en: { title: "Magellan tries to sound the Pacific",
            text: "Ferdinand Magellan tries to measure the depth of the Pacific Ocean with a line of more than 700 m, without managing to touch the bottom." }
    },
    {
      year: 1818,
      es: { title: "Muestras de fondo en la bahía de Baffin",
            text: "John Ross obtiene en la bahía de Baffin sedimento de unos 1.800 m de profundidad con un instrumento de su diseño, el deep-sea clamm." },
      en: { title: "Seafloor samples in Baffin Bay",
            text: "John Ross obtains sediment from about 1,800 m deep in Baffin Bay using an instrument of his own design, the deep-sea clamm." }
    },
    {
      year: 1818,
      es: { title: "Primeras pruebas de vida profunda",
            text: "Entre lo recuperado figuran gusanos y una estrella canasto enredada en el cabo de sonda, una de las primeras pruebas de vida en aguas profundas." },
      en: { title: "First evidence of deep life",
            text: "Among the material recovered are worms and a basket star entangled in the sounding line, one of the first pieces of evidence of life in deep water." }
    },
    {
      year: 1843,
      es: { title: "Las regiones de profundidad de Forbes",
            text: "Tras dragar el mar Egeo (1841-1842), el naturalista Edward Forbes describe ocho regiones de profundidad y observa que el número de especies disminuye al aumentar la profundidad." },
      en: { title: "Forbes’s depth regions",
            text: "After dredging the Aegean Sea (1841–1842), naturalist Edward Forbes describes eight depth regions and observes that the number of species decreases with depth." }
    },
    {
      year: 1843,
      es: { title: "La teoría azoica",
            text: "Forbes extrapola esa tendencia y propone que no existe vida marina por debajo de unos 550 m. Esta hipótesis será posteriormente refutada." },
      en: { title: "The azoic theory",
            text: "Forbes extrapolates that trend and proposes that no marine life exists below about 550 m. This hypothesis will later be refuted." }
    },
    {
      year: 1850,
      es: { title: "El catálogo de Michael Sars",
            text: "El científico noruego Michael Sars publica un catálogo de 19 especies halladas a más de 550 m, con nuevas pruebas de que los fondos profundos albergan vida." },
      en: { title: "The Michael Sars catalogue",
            text: "Norwegian scientist Michael Sars publishes a catalogue of 19 species found below 550 m, with new evidence that the deep seafloor harbours life." }
    },
    {
      year: 1860,
      es: { title: "Ofiuras vivas a 2.300 m",
            text: "Durante un sondeo del HMS Bulldog en el Atlántico norte, George Wallich recupera ofiuras vivas adheridas a la sonda desde unos 2.300 m, un indicio claro de vida en el fondo abisal." },
      en: { title: "Living brittle stars at 2,300 m",
            text: "During a sounding by HMS Bulldog in the North Atlantic, George Wallich recovers live brittle stars clinging to the line from about 2,300 m, a clear sign of life on the abyssal floor." }
    },
    {
      year: 1860,
      es: { title: "El cable telegráfico del Mediterráneo",
            text: "Un cable telegráfico recuperado para su reparación entre Cerdeña y el norte de África aparece cubierto de corales y moluscos que habían vivido adheridos a él a gran profundidad." },
      en: { title: "The Mediterranean telegraph cable",
            text: "A telegraph cable raised for repair between Sardinia and North Africa comes up covered in corals and molluscs that had lived attached to it at great depth." }
    },
    {
      year: 1868,
      es: { title: "Las campañas del Lightning y del Porcupine",
            text: "Las expediciones de Charles Wyville Thomson y William Carpenter (1868-1870) dragan fauna abundante hasta unos 4.400 m y detectan masas de agua de temperaturas distintas, refutando definitivamente la teoría azoica." },
      en: { title: "The Lightning and Porcupine cruises",
            text: "The expeditions of Charles Wyville Thomson and William Carpenter (1868–1870) dredge abundant fauna down to about 4,400 m and detect water masses of different temperatures, definitively refuting the azoic theory." }
    },
    {
      year: 1868,
      es: { title: "El falso Bathybius",
            text: "Thomas Huxley describe Bathybius haeckelii, un supuesto limo vivo que cubriría el fondo oceánico. Se demostrará en 1875 que no era un organismo, un temprano ejemplo de corrección científica." },
      en: { title: "The false Bathybius",
            text: "Thomas Huxley describes Bathybius haeckelii, a supposed living slime covering the ocean floor. In 1875 it will be shown not to be an organism, an early example of scientific self-correction." }
    },
    {
      year: 1868,
      es: { title: "Un fósil viviente: Rhizocrinus",
            text: "Michael Sars describe Rhizocrinus lofotensis, un crinoideo con tallo hallado vivo por su hijo Georg Ossian Sars en las islas Lofoten, un grupo que hasta entonces solo se conocía como fósil." },
      en: { title: "A living fossil: Rhizocrinus",
            text: "Michael Sars describes Rhizocrinus lofotensis, a stalked crinoid found alive by his son Georg Ossian Sars in the Lofoten Islands, a group previously known only as fossils." }
    },
    {
      year: 1872,
      es: { title: "El Challenger se convierte en buque científico",
            text: "El Almirantazgo británico cede la corbeta HMS Challenger a la Royal Society, que sustituye la mayor parte de su artillería por laboratorios y equipo de sondeo y dragado." },
      en: { title: "Challenger becomes a research ship",
            text: "The British Admiralty lends the corvette HMS Challenger to the Royal Society, which replaces most of its armament with laboratories and sounding and dredging equipment." }
    },
    {
      year: 1872,
      es: { title: "Expedición del HMS Challenger",
            text: "El Challenger zarpa en diciembre de 1872 y durante casi cuatro años recorre los océanos del planeta. Descubre unas 4.700 especies nuevas y documenta montañas submarinas y grandes fosas, sentando las bases de la oceanografía moderna." },
      en: { title: "HMS Challenger expedition",
            text: "Challenger sets sail in December 1872 and spends almost four years crossing the world’s oceans. It discovers some 4,700 new species and documents seamounts and great trenches, laying the foundations of modern oceanography." }
    },
    {
      year: 1873,
      es: { title: "Nódulos polimetálicos",
            text: "El Challenger draga nódulos de manganeso en varias cuencas y muestra que cubren extensas áreas del fondo abisal. Siglo y medio después son el centro del debate sobre la minería submarina." },
      en: { title: "Polymetallic nodules",
            text: "Challenger dredges manganese nodules in several basins and shows that they cover extensive areas of the abyssal floor. A century and a half later they are at the centre of the debate on deep-sea mining." }
    },
    {
      year: 1873,
      es: { title: "The Depths of the Sea",
            text: "Charles Wyville Thomson publica esta obra, que da a conocer al público y a la comunidad científica los resultados de las campañas del Lightning y del Porcupine." },
      en: { title: "The Depths of the Sea",
            text: "Charles Wyville Thomson publishes this book, which presents the results of the Lightning and Porcupine cruises to the public and the scientific community." }
    },
    {
      year: 1875,
      es: { title: "Primer sondeo en la fosa de las Marianas",
            text: "El Challenger mide más de 8.100 m en un punto que más tarde se conocerá como Abismo Challenger." },
      en: { title: "First sounding in the Mariana Trench",
            text: "Challenger measures over 8,100 m at a point later known as Challenger Deep." }
    },
    {
      year: 1875,
      es: { title: "El fin del Bathybius",
            text: "El químico John Young Buchanan, del Challenger, demuestra que el supuesto protoplasma era sulfato cálcico precipitado por el alcohol usado como conservante, y Huxley reconoce el error." },
      en: { title: "The end of Bathybius",
            text: "Challenger chemist John Young Buchanan shows that the supposed protoplasm was calcium sulphate precipitated by the alcohol used as a preservative, and Huxley acknowledges the error." }
    },
    {
      year: 1930,
      es: { title: "Primer descenso de la batisfera",
            text: "William Beebe y Otis Barton descienden en una batisfera de acero hasta unos 435 m y observan directamente animales marinos, como medusas y crustáceos, en su hábitat natural." },
      en: { title: "First bathysphere dive",
            text: "William Beebe and Otis Barton descend in a steel bathysphere to about 435 m and directly observe marine animals, such as jellyfish and crustaceans, in their natural habitat." }
    },
    {
      year: 1934,
      es: { title: "Récord de la batisfera",
            text: "La batisfera de Beebe y Barton alcanza aproximadamente 923 m de profundidad, un nuevo récord de inmersión tripulada." },
      en: { title: "Bathysphere record",
            text: "The Beebe and Barton bathysphere reaches approximately 923 m, a new crewed-dive record." }
    },
    {
      year: 1934,
      es: { title: "Half Mile Down",
            text: "Beebe publica este relato de sus inmersiones, con las primeras descripciones de fauna profunda bioluminiscente observada directamente en su medio." },
      en: { title: "Half Mile Down",
            text: "Beebe publishes this account of his dives, with the first descriptions of bioluminescent deep-sea fauna observed directly in its natural environment." }
    },
    {
      year: 1951,
      es: { title: "El HMS Challenger II mide el Abismo Challenger",
            text: "Un sondeo con ecosonda registra cerca de 10.900 m, la mayor profundidad conocida hasta entonces." },
      en: { title: "HMS Challenger II measures Challenger Deep",
            text: "An echo-sounding survey records close to 10,900 m, the greatest depth known until then." }
    },
    {
      year: 1951,
      es: { title: "La expedición Galathea",
            text: "La expedición danesa Galathea recoge animales vivos, como anémonas, bivalvos y holoturias, a 10.190 m en la fosa de Filipinas, una de las primeras pruebas de vida en las fosas hadales." },
      en: { title: "The Galathea expedition",
            text: "The Danish Galathea expedition collects live animals, such as anemones, bivalves and sea cucumbers, at 10,190 m in the Philippine Trench, one of the first pieces of evidence of life in the hadal trenches." }
    },
    {
      year: 1960,
      es: { title: "El batiscafo Trieste",
            text: "Jacques Piccard y Don Walsh realizan la primera inmersión tripulada al Abismo Challenger, en la fosa de las Marianas, y alcanzan aproximadamente 10.916 m." },
      en: { title: "The bathyscaphe Trieste",
            text: "Jacques Piccard and Don Walsh make the first crewed dive to Challenger Deep, in the Mariana Trench, reaching approximately 10,916 m." }
    },
    {
      year: 1960,
      es: { title: "Primeras observaciones en el fondo",
            text: "Tras unos veinte minutos en el fondo, informan de un pez plano y un camarón; la identificación del pez se ha puesto en duda desde entonces." },
      en: { title: "First observations on the bottom",
            text: "After about twenty minutes on the bottom, they report a flatfish and a shrimp; the identification of the fish has been questioned ever since." }
    },
    {
      year: 1964,
      es: { title: "El sumergible Alvin",
            text: "Entra en servicio el Alvin, que revolucionará la investigación submarina al permitir explorar las profundidades oceánicas y estudiar directamente sus ecosistemas." },
      en: { title: "The submersible Alvin",
            text: "Alvin enters service and will revolutionise underwater research by allowing the ocean depths to be explored and their ecosystems studied directly." }
    },
    {
      year: 1977,
      es: { title: "Chimeneas hidrotermales",
            text: "El Alvin descubre en la dorsal de Galápagos ecosistemas que prosperan sin luz solar, basados en la quimiosíntesis." },
      en: { title: "Hydrothermal vents",
            text: "Alvin discovers ecosystems on the Galápagos Rift that thrive without sunlight, based on chemosynthesis." }
    },
    {
      year: 1977,
      es: { title: "Una fauna inesperada",
            text: "En torno a las fuentes termales aparecen grandes almejas, mejillones y gusanos tubulares, y surge la pregunta de cómo se sostiene tanta vida sin luz solar." },
      en: { title: "An unexpected fauna",
            text: "Large clams, mussels and tube worms appear around the thermal springs, raising the question of how so much life is sustained without sunlight." }
    },
    {
      year: 1979,
      es: { title: "Fumarolas negras",
            text: "La expedición RISE descubre en la dorsal del Pacífico Oriental, a 21° N, chimeneas que expulsan agua a unos 350 °C: las fumarolas negras." },
      en: { title: "Black smokers",
            text: "The RISE expedition discovers, on the East Pacific Rise at 21° N, chimneys venting water at about 350 °C: the black smokers." }
    },
    {
      year: 1979,
      es: { title: "Primera publicación científica",
            text: "Corliss y sus colaboradores publican en Science los resultados del hallazgo en el rift de Galápagos: «Submarine thermal springs on the Galápagos Rift»." },
      en: { title: "First scientific publication",
            text: "Corliss and colleagues publish in Science the results of the Galápagos Rift discovery: “Submarine thermal springs on the Galápagos Rift”." }
    },
    {
      year: 1979,
      es: { title: "Producción quimiosintética",
            text: "Holger Jannasch y Carl Wirsen proponen que las bacterias que oxidan compuestos de azufre sostienen la producción primaria en las dorsales oceánicas, donde no llega la luz solar." },
      en: { title: "Chemosynthetic production",
            text: "Holger Jannasch and Carl Wirsen propose that bacteria oxidising sulphur compounds sustain primary production on the mid-ocean ridges, where sunlight does not reach." }
    },
    {
      year: 1981,
      es: { title: "Simbiosis quimiosintética",
            text: "Colleen Cavanaugh y sus colaboradores proponen que los gusanos tubulares viven en simbiosis con bacterias que obtienen energía de compuestos de azufre." },
      en: { title: "Chemosynthetic symbiosis",
            text: "Colleen Cavanaugh and colleagues propose that tube worms live in symbiosis with bacteria that obtain energy from sulphur compounds." }
    },
    {
      year: 1981,
      es: { title: "Se describe Riftia pachyptila",
            text: "Meredith Jones describe formalmente el gusano tubular gigante de las chimeneas del Pacífico, el animal emblemático de estos ecosistemas." },
      en: { title: "Riftia pachyptila is described",
            text: "Meredith Jones formally describes the giant tube worm of the Pacific vents, the emblematic animal of these ecosystems." }
    },
    {
      year: 1985,
      es: { title: "Hallazgo del Titanic",
            text: "Robert Ballard localiza los restos a unos 3.800 m de profundidad con el vehículo remolcado Argo." },
      en: { title: "Discovery of the Titanic",
            text: "Robert Ballard locates the wreck at a depth of about 3,800 m using the towed vehicle Argo." }
    },
    {
      year: 1985,
      es: { title: "Fumarolas negras en el Atlántico",
            text: "El equipo de Peter Rona observa en la dorsal mesoatlántica, en el campo hidrotermal TAG, fumarolas negras y su fauna, hasta entonces conocidas solo en el Pacífico." },
      en: { title: "Black smokers in the Atlantic",
            text: "Peter Rona’s team observes black smokers and their fauna in the TAG hydrothermal field on the Mid-Atlantic Ridge, until then known only in the Pacific." }
    },
    {
      year: 1995,
      es: { title: "El vehículo Kaiko",
            text: "El robot japonés no tripulado alcanza el fondo de la fosa de las Marianas, a unos 10.900 m." },
      en: { title: "The vehicle Kaiko",
            text: "The Japanese uncrewed robot reaches the floor of the Mariana Trench, at about 10,900 m." }
    },
    {
      year: 2000,
      es: { title: "Lost City",
            text: "Se descubre en el macizo de Atlantis, en el Atlántico, un campo hidrotermal alcalino cuyas chimeneas de carbonato alcanzan decenas de metros y se sostienen por reacciones con el manto, sin calor volcánico." },
      en: { title: "Lost City",
            text: "An alkaline hydrothermal field is discovered on the Atlantis Massif in the Atlantic, with carbonate chimneys tens of metres tall, driven by reactions with the mantle rather than volcanic heat." }
    },
    {
      year: 2000,
      es: { title: "Comienza el Censo de la Vida Marina",
            text: "Se inicia este programa internacional de diez años para evaluar la diversidad, la distribución y la abundancia de la vida en los océanos." },
      en: { title: "The Census of Marine Life begins",
            text: "This ten-year international programme begins, to assess the diversity, distribution and abundance of life in the oceans." }
    },
    {
      year: 2009,
      es: { title: "El vehículo híbrido Nereus",
            text: "Llega a unos 10.900 m en el Abismo Challenger y recoge muestras del fondo." },
      en: { title: "The hybrid vehicle Nereus",
            text: "It reaches about 10,900 m in Challenger Deep and collects samples from the bottom." }
    },
    {
      year: 2009,
      es: { title: "Monumento Nacional Marino de las Marianas",
            text: "Estados Unidos protege más de 240.000 km² de fondos marinos que incluyen parte de la fosa de las Marianas y campos hidrotermales y volcanes submarinos." },
      en: { title: "Marianas Trench Marine National Monument",
            text: "The United States protects more than 240,000 km² of seabed that includes part of the Mariana Trench and hydrothermal fields and submarine volcanoes." }
    },
    {
      year: 2010,
      es: { title: "Concluye el Censo de la Vida Marina",
            text: "Tras diez años y miles de científicos de más de 80 países, el Censo publica sus resultados: más de 1.200 especies nuevas descritas y miles más pendientes de describir." },
      en: { title: "The Census of Marine Life concludes",
            text: "After ten years and thousands of scientists from more than 80 countries, the Census publishes its results: more than 1,200 new species described and thousands more awaiting description." }
    },
    {
      year: 2010,
      es: { title: "Deepwater Horizon",
            text: "El vertido de petróleo a unos 1.500 m de profundidad en el golfo de México impulsa los primeros estudios del impacto de un vertido a esa profundidad, incluidos los daños en comunidades de corales profundos." },
      en: { title: "Deepwater Horizon",
            text: "The oil spill at about 1,500 m depth in the Gulf of Mexico prompts the first studies of the impact of a spill at that depth, including damage to deep-sea coral communities." }
    },
    {
      year: 2012,
      es: { title: "Descenso en solitario",
            text: "El cineasta James Cameron desciende en solitario en el sumergible Deepsea Challenger hasta el fondo del Abismo Challenger, a casi 10.900 m." },
      en: { title: "A solo dive",
            text: "Filmmaker James Cameron descends alone in the submersible Deepsea Challenger to the floor of Challenger Deep, at almost 10,900 m." }
    },
    {
      year: 2012,
      es: { title: "Calamar gigante en su hábitat",
            text: "Un equipo japonés y estadounidense graba por primera vez un calamar gigante vivo en su entorno natural, a unos 630 m de profundidad, frente a las islas Ogasawara." },
      en: { title: "Giant squid in its habitat",
            text: "A Japanese and American team films a living giant squid in its natural environment for the first time, at about 630 m deep off the Ogasawara Islands." }
    },
    {
      year: 2017,
      es: { title: "Proyecto Seabed 2030",
            text: "Se lanza la iniciativa internacional para cartografiar todo el lecho oceánico antes de 2030, cuando apenas el 6 % estaba cartografiado con estándares modernos." },
      en: { title: "Seabed 2030 project",
            text: "The international initiative to map the entire ocean floor by 2030 is launched, when only about 6% had been mapped to modern standards." }
    },
    {
      year: 2017,
      es: { title: "Contaminantes en las fosas",
            text: "Un estudio de Alan Jamieson y su equipo detecta contaminantes orgánicos persistentes en anfípodos de las fosas de las Marianas y de Kermadec, lo que prueba que la contaminación llega a las mayores profundidades." },
      en: { title: "Pollutants in the trenches",
            text: "A study by Alan Jamieson and his team detects persistent organic pollutants in amphipods from the Mariana and Kermadec trenches, showing that pollution reaches the greatest depths." }
    },
    {
      year: 2017,
      es: { title: "El pez babosa de las Marianas",
            text: "Se describe Pseudoliparis swirei, el pez de las Marianas observado y capturado a unos 8.000 m, uno de los vertebrados más profundos conocidos." },
      en: { title: "The Mariana snailfish",
            text: "Pseudoliparis swirei is described, the Mariana fish observed and captured at about 8,000 m, one of the deepest vertebrates known." }
    },
    {
      year: 2019,
      es: { title: "Expedición Five Deeps",
            text: "Victor Vescovo completa la expedición Five Deeps: visita los puntos más profundos de los cinco océanos a bordo del sumergible Limiting Factor y alcanza unos 10.925 m en la fosa de las Marianas." },
      en: { title: "The Five Deeps expedition",
            text: "Victor Vescovo completes the Five Deeps expedition, visiting the deepest points of the five oceans aboard the submersible Limiting Factor and reaching about 10,925 m in the Mariana Trench." }
    },
    {
      year: 2019,
      es: { title: "El sumergible Limiting Factor",
            text: "La empresa Triton Submarines diseña y bota el Limiting Factor (Triton 36000/2), el primer sumergible tripulado de la historia certificado comercialmente para realizar inmersiones repetidas a cualquier profundidad oceánica." },
      en: { title: "The submersible Limiting Factor",
            text: "The company Triton Submarines designs and launches the Limiting Factor (Triton 36000/2), the first crewed submersible in history commercially certified for repeated dives to any ocean depth." }
    },
    {
      year: 2020,
      es: { title: "Primeras mujeres en el Abismo Challenger",
            text: "Kathryn Sullivan se convierte en la primera mujer en alcanzar el fondo del Abismo Challenger y poco después lo hace Vanessa O’Brien, ambas a bordo del Limiting Factor." },
      en: { title: "First women at Challenger Deep",
            text: "Kathryn Sullivan becomes the first woman to reach the floor of Challenger Deep, followed shortly after by Vanessa O’Brien, both aboard the Limiting Factor." }
    },
    {
      year: 2020,
      es: { title: "Peces ultranegros",
            text: "Se describe en 16 especies de peces de aguas profundas una piel que refleja menos del 0,5 % de la luz, uno de los camuflajes más eficaces conocidos." },
      en: { title: "Ultra-black fishes",
            text: "A skin reflecting less than 0.5% of light is described in 16 species of deep-water fish, one of the most effective camouflages known." }
    },
    {
      year: 2020,
      es: { title: "Un arrecife de 500 m de altura",
            text: "El Schmidt Ocean Institute cartografía y explora un arrecife de coral aislado de unos 500 m de altura en el extremo norte de la Gran Barrera de Coral, el primero de este tipo hallado en más de un siglo." },
      en: { title: "A 500 m tall reef",
            text: "The Schmidt Ocean Institute maps and explores an isolated coral reef about 500 m tall at the northern end of the Great Barrier Reef, the first of its kind found in over a century." }
    },
    {
      year: 2022,
      es: { title: "ADN ambiental (eDNA)",
            text: "Las investigaciones internacionales amplían el uso del ADN ambiental para identificar organismos marinos a partir de muestras de agua y sedimentos, y detectar biodiversidad difícil de observar con métodos tradicionales." },
      en: { title: "Environmental DNA (eDNA)",
            text: "International research expands the use of environmental DNA to identify marine organisms from water and sediment samples, detecting biodiversity that is hard to observe by traditional methods." }
    },
    {
      year: 2022,
      es: { title: "Un pez a más de 8.300 m",
            text: "Una expedición japonesa filma un pez babosa a unos 8.336 m, la mayor profundidad en la que se ha grabado un pez." },
      en: { title: "A fish below 8,300 m",
            text: "A Japanese expedition films a snailfish at about 8,336 m, the greatest depth at which a fish has been recorded." }
    },
    {
      year: 2022,
      es: { title: "Erupción del Hunga Tonga-Hunga Ha’apai",
            text: "La erupción de este volcán submarino, en enero, genera corrientes de densidad que cortan cables submarinos y remodelan el fondo, y es una de las mayores erupciones registradas." },
      en: { title: "Hunga Tonga-Hunga Ha’apai eruption",
            text: "The January eruption of this submarine volcano generates density currents that cut submarine cables and reshape the seafloor, and is one of the largest eruptions on record." }
    },
    {
      year: 2023,
      es: { title: "Biodiversidad de la zona Clarion-Clipperton",
            text: "Un estudio contabiliza más de 5.500 especies de animales en esta región del Pacífico con interés minero; entre el 88 % y el 92 % son desconocidas para la ciencia." },
      en: { title: "Clarion-Clipperton Zone biodiversity",
            text: "A study counts more than 5,500 animal species in this mining-relevant region of the Pacific; between 88% and 92% are unknown to science." }
    },
    {
      year: 2023,
      es: { title: "Se adopta el Acuerdo BBNJ",
            text: "El 19 de junio, la ONU adopta el tratado sobre biodiversidad marina en zonas fuera de la jurisdicción nacional, que permite crear áreas protegidas en alta mar y exige evaluar el impacto ambiental de las actividades." },
      en: { title: "The BBNJ Agreement is adopted",
            text: "On 19 June, the UN adopts the treaty on marine biodiversity in areas beyond national jurisdiction, which allows protected areas to be created on the high seas and requires environmental impact assessments of activities." }
    },
    {
      year: 2023,
      es: { title: "Implosión del sumergible Titan",
            text: "El 18 de junio, el sumergible Titan implosiona cerca de los restos del Titanic, a unos 3.800 m, y mueren sus cinco ocupantes. Las investigaciones posteriores subrayan la importancia de la certificación independiente de los sumergibles." },
      en: { title: "Implosion of the submersible Titan",
            text: "On 18 June, the submersible Titan implodes near the wreck of the Titanic, at about 3,800 m, killing all five on board. Later investigations stress the importance of independent certification of submersibles." }
    },
    {
      year: 2024,
      es: { title: "Expedición a la fosa de Atacama",
            text: "Una expedición internacional explora la fosa de Atacama, en Chile, con el buque Falkor (too) y el robot SuBastian, y registra unas 150 unidades taxonómicas y posibles nuevas especies a hasta 4.450 m." },
      en: { title: "Atacama Trench expedition",
            text: "An international expedition explores the Atacama Trench, in Chile, with the vessel Falkor (too) and the robot SuBastian, recording around 150 taxonomic units and possible new species at depths of up to 4,450 m." }
    },
    {
      year: 2024,
      es: { title: "¿Oxígeno oscuro?",
            text: "Un estudio en Nature Geoscience propone que los nódulos polimetálicos podrían producir oxígeno a unos 4.000 m, sin luz. La hipótesis es objeto de debate científico y de nuevos estudios." },
      en: { title: "“Dark oxygen”?",
            text: "A study in Nature Geoscience proposes that polymetallic nodules could produce oxygen at about 4,000 m, without light. The hypothesis is the subject of scientific debate and further study." }
    },
    {
      year: 2025,
      es: { title: "Seabed 2030: el 27,3 % cartografiado",
            text: "El proyecto anuncia que el 27,3 % del fondo oceánico está cartografiado con estándares modernos, tras añadir más de cuatro millones de km² en un año." },
      en: { title: "Seabed 2030: 27.3% mapped",
            text: "The project announces that 27.3% of the ocean floor has been mapped to modern standards, after adding more than four million km² in a year." }
    },
    {
      year: 2025,
      es: { title: "Sexagésima ratificación del tratado de Alta Mar",
            text: "El 19 de septiembre, Marruecos deposita la ratificación número 60, que activa la cuenta atrás de 120 días para la entrada en vigor del Acuerdo BBNJ." },
      en: { title: "Sixtieth ratification of the High Seas Treaty",
            text: "On 19 September, Morocco deposits the 60th ratification, triggering the 120-day countdown to the entry into force of the BBNJ Agreement." }
    },
    {
      year: 2026,
      es: { title: "Entra en vigor el tratado de Alta Mar",
            text: "El 17 de enero entra en vigor el Acuerdo BBNJ, el primer marco jurídico vinculante para conservar la biodiversidad de la alta mar. La primera Conferencia de las Partes debe celebrarse antes del 17 de enero de 2027." },
      en: { title: "The High Seas Treaty enters into force",
            text: "On 17 January the BBNJ Agreement enters into force, the first binding legal framework for conserving high-seas biodiversity. The first Conference of the Parties must take place before 17 January 2027." }
    },
    {
      year: 2026,
      es: { title: "Seabed 2030: el 28,7 % cartografiado",
            text: "En abril, el proyecto informa de que el 28,7 % del fondo oceánico está cartografiado, con casi cinco millones de km² añadidos en un año." },
      en: { title: "Seabed 2030: 28.7% mapped",
            text: "In April the project reports that 28.7% of the ocean floor has been mapped, with almost five million km² added in a year." }
    },
    {
      year: 2026,
      es: { title: "Comisión Preparatoria del tratado de Alta Mar",
            text: "Entre marzo y abril, la Comisión Preparatoria del Acuerdo BBNJ celebra su tercera y última sesión para preparar las recomendaciones de la primera Conferencia de las Partes." },
      en: { title: "High Seas Treaty Preparatory Commission",
            text: "Between March and April, the BBNJ Agreement Preparatory Commission holds its third and final session to prepare recommendations for the first Conference of the Parties." }
    }
  ]
};
