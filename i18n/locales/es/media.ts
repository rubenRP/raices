/** Documents and photos: the library page, the upload modal and the detail panel. */
export default {
  all: 'Todo',
  searchPlaceholder: 'Busca por título, descripción, lugar o persona enlazada…',
  emptyTitle: 'Aún no hay documentos ni fotos',
  emptyDescription: 'Sube fotos de familia, escaneos de partidas de bautismo, certificados literales del Registro Civil o cualquier documento. Luego podrás enlazarlos con cada persona.',
  uploadFirst: 'Subir el primero',
  noMatches: 'No hay archivos que coincidan.',
  upload: {
    heading: 'Subir documentos o fotos',
    dropLabel: 'Arrastra aquí los archivos',
    dropDescription: 'Fotos, escaneos de partidas y certificados, PDF…',
    kindHelp: 'Si lo dejas vacío lo deduzco del archivo.',
    automatic: 'Automático',
    titlePlaceholder: 'Automático («Foto de …»)',
    dateLabel: 'Fecha del documento o la foto',
    progress: 'Subiendo {current} de {total}…',
    submitMany: 'Subir {n} archivos',
    allDuplicates: 'Ese archivo ya estaba subido: lo he enlazado | Esos archivos ya estaban subidos: los he enlazado',
    uploaded: 'Archivo subido | {n} archivos subidos',
    duplicatesLinked: '{n} ya estaba subido y se ha enlazado | {n} ya estaban subidos y se han enlazado',
    failed: 'No se ha podido subir'
  },
  detail: {
    file: 'Archivo',
    pdf: 'PDF',
    image: 'Imagen {format}',
    noPreview: 'No hay vista previa para este tipo de archivo.',
    saved: 'Cambios guardados',
    linkedWith: 'Enlazado con',
    noLinks: 'Este archivo no está enlazado con ninguna persona ni fuente.',
    useAsPortraitOf: 'Usar como foto de {name}',
    useAsPortrait: 'Usar como foto de la ficha',
    portraitSet: 'Ahora es la foto de {name}',
    removeLink: 'Quitar enlace',
    removeLinkFailed: 'No se ha podido quitar el enlace',
    link: 'Enlazar',
    linkFailed: 'No se ha podido enlazar',
    deleteTitle: '¿Eliminar «{title}»?',
    deleteDescription: 'Se borrará el archivo y sus enlaces. Esta acción no se puede deshacer.',
    deleted: 'Archivo eliminado',
    deleteFile: 'Eliminar archivo'
  },
  tags: {
    start: 'Etiquetar personas',
    hint: 'Arrastra un cuadrado sobre la cara de una persona, o pulsa un recuadro para cambiarlo. Si es su foto de perfil, solo se verá ese recuadro.',
    surface: 'Foto para etiquetar. Intro pone un recuadro, las flechas lo mueven, y más y menos cambian su tamaño.',
    who: '¿Quién es?',
    edit: 'Cambiar el recuadro de {name}',
    remove: 'Quitar recuadro',
    done: 'Terminar'
  }
}
