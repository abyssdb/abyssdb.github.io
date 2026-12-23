/* Registro de idiomas de ABYSSDB.
   Para añadir un idioma nuevo ejecuta: node tools/add-language.mjs <codigo> --name "Nombre" --code XX */
window.ABYSS_LANGUAGES = {
  "defaultLanguage": "es",
  "fallbackLanguage": "en",
  "xDefaultLanguage": "en",
  "languages": [
    {
      "code": "es",
      "name": "Español",
      "shortCode": "ES",
      "locale": "es_ES",
      "intl": "es",
      "fallback": "en",
      "match": [
        "^es\\b"
      ],
      "dateFormat": "dmy",
      "thousandsSep": ".",
      "percentSpace": true,
      "seo": {
        "dir": "es",
        "species": "especies",
        "zones": "zonas",
        "archive": "archivo",
        "about": "acerca-de",
        "support": "apoyar",
        "zoneSlugs": {
          "mesopelagic": "mesopelagica",
          "upper-bathypelagic": "batipelagica-alta",
          "lower-bathypelagic": "batipelagica-baja",
          "abyssal": "abisal",
          "hadal": "hadal"
        }
      }
    },
    {
      "code": "en",
      "name": "English",
      "shortCode": "EN",
      "locale": "en_US",
      "intl": "en",
      "fallback": "es",
      "match": [
        "^en\\b"
      ],
      "dateFormat": "mdy",
      "thousandsSep": ",",
      "percentSpace": false,
      "seo": {
        "dir": "en",
        "species": "species",
        "zones": "zones",
        "archive": "archive",
        "about": "about",
        "support": "support",
        "zoneSlugs": {
          "mesopelagic": "mesopelagic",
          "upper-bathypelagic": "upper-bathypelagic",
          "lower-bathypelagic": "lower-bathypelagic",
          "abyssal": "abyssal",
          "hadal": "hadal"
        }
      }
    }
  ]
};
