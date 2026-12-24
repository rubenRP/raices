/** Share links: the dialog that makes them, their list (also in Settings) and the page they open. */
export default {
  action: 'Compartir',
  dialog: {
    treeTitle: 'Compartir el árbol de {name}',
    personTitle: 'Compartir la ficha de {name}',
    description: 'Quien tenga el enlace podrá verlo sin iniciar sesión, pero no cambiar nada. Siempre muestra los datos del momento, y puedes retirarlo cuando quieras.',
    treeScope: 'Se ven las personas del árbol tal como lo tienes ahora, con sus fechas y lugares. Generaciones: {up} hacia arriba y {down} hacia abajo.',
    personScope: 'Se ven sus datos, hechos, familia, otros nombres y fuentes. Las tareas de investigación, no.',
    includeLiving: 'Mostrar a las personas vivas',
    includeLivingHelp: 'Si no, salen como «Privado». Cuentan como vivas las marcadas con «Vive» y las nacidas hace menos de cien años sin defunción ni entierro anotados.',
    includeMedia: 'Incluir fotos y documentos',
    includePhotos: 'Incluir las fotos',
    includeMediaHelp: 'Menos las que tengan que ver con alguna persona viva.',
    includeNotes: 'Incluir las notas',
    livingBlocked: '{name} cuenta como persona viva. Para compartir su ficha, activa «Mostrar a las personas vivas».',
    create: 'Crear enlace',
    created: 'Enlace creado',
    createFailed: 'No se ha podido crear el enlace'
  },
  links: {
    title: 'Enlaces compartidos',
    description: 'Lo que puede ver sin iniciar sesión quien tenga el enlace. Se crean desde el árbol y desde la ficha de cada persona.',
    empty: 'No hay nada compartido.',
    active: 'Enlaces activos',
    treeOf: 'Árbol de {name}',
    personOf: 'Ficha de {name}',
    generations: '{up} ↑ {down} ↓',
    withLiving: 'con personas vivas',
    withoutLiving: 'personas vivas ocultas',
    withMedia: 'con fotos y documentos',
    withPhotos: 'con fotos',
    withNotes: 'con notas',
    copy: 'Copiar enlace',
    copied: 'Enlace copiado',
    copyFailed: 'No se ha podido copiar el enlace',
    withdraw: 'Retirar enlace',
    withdrawTitle: '¿Retirar este enlace?',
    withdrawDescription: 'Dejará de funcionar para todos los que lo tengan.',
    withdrawn: 'Enlace retirado',
    withdrawAll: 'Retirar todos',
    withdrawAllTitle: '¿Retirar todos los enlaces?',
    withdrawAllDescription: 'Hay {n} enlace activo. Dejará de funcionar para todos los que lo tengan. | Hay {n} enlaces activos. Dejarán de funcionar para todos los que los tengan.',
    allWithdrawn: 'Enlaces retirados'
  },
  page: {
    tree: 'Árbol genealógico',
    readOnly: 'Compartido contigo · solo lectura',
    backToStart: 'Volver al inicio',
    goneTitle: 'Este enlace ya no funciona',
    goneDescription: 'Puede que lo hayan retirado. Pide otro a quien te lo envió.'
  }
}
