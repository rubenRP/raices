/** Sources, archives (repositories) and citations. */
export default {
  fields: {
    repository: 'Archivo',
    callNumber: 'Signatura',
    author: 'Autor o institución',
    link: 'Enlace',
    coverage: 'Años que cubre'
  },
  list: {
    repositories: 'Archivos',
    allKinds: 'Todos los tipos',
    newSource: 'Nueva fuente',
    newRepository: 'Nuevo archivo',
    editRepository: 'Editar archivo',
    searchPlaceholder: 'Busca por título, archivo, signatura…',
    emptyTitle: 'Aún no hay fuentes',
    emptyDescription: 'Una fuente es cada documento de donde sacas datos: un libro parroquial, una inscripción del Registro Civil, el Catastro de Ensenada…',
    addFirstSource: 'Añadir la primera fuente',
    noMatches: 'Ninguna fuente coincide con la búsqueda.',
    callNumberShort: 'Sig. {callNumber}',
    noRepository: 'Sin archivo',
    citationCount: '{n} cita | {n} citas',
    repositoriesEmptyTitle: 'Aún no hay archivos',
    repositoriesEmptyDescription: 'Apunta aquí los archivos y registros donde se guardan los originales, con su dirección, teléfono y horario: el Archivo Histórico Diocesano de Astorga, el Registro Civil de Torre del Bierzo…',
    addRepository: 'Añadir un archivo',
    sourceCount: '{n} fuente | {n} fuentes',
    deleteRepositoryTitle: '¿Eliminar «{name}»?',
    deleteRepositoryWithSources: 'Tiene {n} fuente. Las fuentes se conservan, pero quedarán sin archivo. | Tiene {n} fuentes. Las fuentes se conservan, pero quedarán sin archivo.',
    repositoryDeleted: 'Archivo eliminado',
    repositorySaved: 'Archivo guardado'
  },
  detail: {
    notFound: 'No encuentro esta fuente',
    backToSources: 'Volver a fuentes',
    deleteSource: 'Eliminar fuente',
    deleteSourceTitle: '¿Eliminar «{title}»?',
    deleteSourceWithCitations: 'También se eliminarán sus {n} cita. Los documentos subidos se conservan. | También se eliminarán sus {n} citas. Los documentos subidos se conservan.',
    sourceDeleted: 'Fuente eliminada',
    sourceSaved: 'Fuente guardada',
    editSource: 'Editar fuente',
    citations: 'Citas',
    citationsHint: 'Las citas se añaden desde la ficha de cada persona o evento, eligiendo esta fuente.',
    noCitations: 'Todavía no hay datos apoyados en esta fuente.',
    deleteCitationTitle: '¿Eliminar esta cita?',
    citationDeleted: 'Cita eliminada',
    citationSaved: 'Cita guardada',
    editCitation: 'Editar cita',
    media: 'Imágenes y documentos',
    noMedia: 'Sube aquí el escaneo de las páginas del libro o el certificado.',
    uploadHeading: 'Subir a esta fuente'
  },
  citation: {
    about: 'Sobre: {target}',
    edit: 'Editar cita',
    delete: 'Eliminar cita',
    showTranscription: 'Ver transcripción',
    hideTranscription: 'Ocultar transcripción'
  },
  citationForm: {
    where: 'Dónde',
    whereHelp: 'Folio, página, número de acta…',
    wherePlaceholder: 'Folio 45v, nº 12',
    quality: 'Fiabilidad',
    transcription: 'Transcripción',
    transcriptionPlaceholder: 'En el lugar de San Andrés de las Puentes, a dos días del mes de marzo…',
    save: 'Guardar cita'
  },
  repositoryForm: {
    namePlaceholder: 'Archivo Histórico Diocesano de Astorga',
    address: 'Dirección',
    addressPlaceholder: 'C/ Doctor Mérida Pérez, 1, Astorga',
    phone: 'Teléfono',
    phonePlaceholder: '987 61 58 20',
    email: 'Correo electrónico',
    web: 'Web',
    urlPlaceholder: 'https://…',
    notesHelp: 'Horario, cita previa, tarifas, si hacen búsquedas por encargo…',
    save: 'Guardar archivo'
  },
  sourceForm: {
    titlePlaceholder: 'Libro 2 de bautismos de San Andrés de las Puentes',
    repositoryHelp: 'Dónde se guarda el original.',
    repositoryPlaceholder: 'Archivo Diocesano de Astorga…',
    createRepository: 'Crear archivo «{name}»',
    callNumberHelp: 'Referencia en el archivo.',
    coveragePlaceholder: '1730–1851',
    urlPlaceholder: 'https://pares.mcu.es/…',
    save: 'Guardar fuente'
  },
  picker: {
    placeholder: 'Elige una fuente…',
    searchPlaceholder: 'Busca o crea una fuente…',
    create: 'Crear fuente «{name}»',
    empty: 'No hay fuentes',
    newSource: 'Nueva fuente'
  }
}
