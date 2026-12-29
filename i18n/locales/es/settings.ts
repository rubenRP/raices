/** Settings page and the GEDCOM import dialog. */
export default {
  rootPerson: {
    title: 'Persona raíz',
    description: 'Los árboles, el abanico y el mapa empiezan desde esta persona.',
    updated: 'Persona raíz actualizada'
  },
  language: {
    title: 'Idioma',
    description: 'El idioma de la aplicación en este navegador. Al cambiarlo, la página se recarga.'
  },
  defaultCountry: {
    title: 'País por defecto',
    description: 'El de los lugares que no indican otro, también al importar un GEDCOM. En las listas no se muestra. Déjalo vacío si tus lugares están repartidos por varios países.',
    placeholder: 'Ninguno',
    updated: 'País por defecto actualizado'
  },
  backup: {
    title: 'Copia de seguridad',
    description: 'Descarga todos los datos en un archivo JSON. Las fotos y documentos no se incluyen; siguen en el almacenamiento privado.',
    download: 'Descargar copia (JSON)'
  },
  gedcom: {
    title: 'GEDCOM',
    description: 'El formato que entienden casi todos los programas de genealogía: Gramps, MyHeritage, FamilySearch, Ancestry, Geneanet… Sirve para llevar el árbol a otro sitio o traerlo de allí, no como copia de seguridad: algunos datos de Raíces no caben en él.',
    includeLiving: 'Incluir los datos de las personas vivas',
    includeLivingHelp: 'Si no, salen como «Privado»: siguen en el árbol, sin nombre, fechas ni notas.',
    export: 'Exportar GEDCOM',
    importHelp: 'Importa un archivo .ged de otro programa. Antes de guardar nada te enseño lo que se va a añadir.',
    import: 'Importar GEDCOM'
  },
  account: {
    title: 'Cuenta',
    description: 'Raíces solo admite las cuentas de la lista de emails autorizados del servidor.',
    descriptionPassword: 'Se entra con la contraseña del servidor (NUXT_PASSWORD). Al cambiarla se cierran todas las sesiones.'
  },
  gedcomImport: {
    title: 'Importar GEDCOM',
    description: 'Añade a tu árbol las personas, familias, eventos y fuentes de un archivo .ged.',
    dropLabel: 'Arrastra aquí el archivo GEDCOM',
    dropDescription: 'Lo exportan Gramps, MyHeritage, FamilySearch, Ancestry, Geneanet…',
    reading: 'Leyendo el archivo…',
    willAdd: 'Se añadirá:',
    persons: '{n} persona | {n} personas',
    personsLiving: '{persons} ({living})',
    living: '{n} marcada como viva | {n} marcadas como vivas',
    families: '{n} familia | {n} familias',
    events: '{n} evento | {n} eventos',
    sourcesAndCitations: '{sources} y {citations}',
    sources: '{n} fuente | {n} fuentes',
    citations: '{n} cita | {n} citas',
    repositories: '{n} archivo o institución | {n} archivos o instituciones',
    newPlaces: '{n} lugar nuevo | {n} lugares nuevos',
    newAndReusedPlaces: '{new}; {reused}',
    reusedPlaces: '{n} ya estaba guardado | {n} ya estaban guardados',
    tasks: '{n} tarea | {n} tareas',
    mediaLinks: '{n} enlace a un archivo ya subido | {n} enlaces a archivos ya subidos',
    allNew: 'Todo entra como nuevo: quien ya esté en tu árbol quedará repetido. Los lugares que ya tienes se reutilizan.',
    warningsTitle: 'Lo que no se importa tal cual',
    warningCount: '{warning} ({count})',
    readFailed: 'No se ha podido leer el archivo',
    importFailed: 'No se ha podido importar',
    imported: 'Importada {n} persona | Importadas {n} personas',
    importButton: 'Importar',
    importPersons: 'Importar {n} persona | Importar {n} personas'
  },
  /** Warnings of the GEDCOM import (shared/types/api.ts GedcomWarningCode). */
  gedcomWarnings: {
    unreadableLines: 'Líneas que no se han podido leer: {lines}',
    recordsSkipped: 'Registros {tag} no importados',
    mediaWithoutPath: 'Archivos multimedia sin ruta, no importados',
    citationsToMissingSources: 'Citas a fuentes que no están en el archivo, no importadas',
    unparsedDates: 'Fechas que no se han podido interpretar, guardadas en las notas',
    personDataSkipped: 'Datos {tag} de personas no importados',
    familyDataSkipped: 'Datos {tag} de familias no importados',
    emptyFamilies: 'Familias vacías, no importadas',
    cyclicLinks: 'Vínculos de filiación que formarían un ciclo, no importados',
    relationsWithoutEvent: 'Relaciones sin un evento al que unirlas, guardadas en las notas de la persona',
    mediaNotImported: 'Un archivo de fotos o documentos no se ha importado: GEDCOM solo trae su nombre. Súbelo desde la ficha de cada persona. | {n} archivos de fotos o documentos no se han importado: GEDCOM solo trae su nombre. Súbelos desde la ficha de cada persona.'
  }
}
