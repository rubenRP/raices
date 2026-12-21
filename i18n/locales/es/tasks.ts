/** Research tasks: the task board, the task card and the task form. */
export default {
  title: 'Tareas de investigación',
  newTask: 'Nueva tarea',
  editTask: 'Editar tarea',
  anyPriority: 'Cualquier prioridad',
  anyPerson: 'Cualquier persona',
  searchPlaceholder: 'Busca en las tareas…',
  clearFilters: 'Quitar filtros',
  overdue: 'Tienes una tarea vencida | Tienes {n} tareas vencidas',
  noMatches: 'Ninguna coincide.',
  activeHints: {
    todo: 'Nada en marcha.',
    in_progress: 'Nada en curso.',
    waiting: 'No esperas respuesta de nadie.'
  },
  markedAs: 'Marcada como «{status}»',
  deleteTitle: '¿Eliminar esta tarea?',
  deleted: 'Tarea eliminada',
  saved: 'Tarea guardada',
  emptyTitle: 'No tienes tareas pendientes',
  emptyDescription: 'Apunta aquí lo que tienes que pedir, consultar o comprobar. Algunas ideas para empezar:',
  addSuggested: 'Añadir estas tareas',
  createAnother: 'Crear otra',
  suggestedAdded: 'Tareas añadidas',
  suggested: {
    certificates: {
      title: 'Pedir los certificados literales de nacimiento de los bisabuelos',
      details: 'Al Registro Civil del lugar donde nacieron, por la sede electrónica del Ministerio de Justicia. Las actas de finales del XIX suelen indicar también los abuelos paternos y maternos.'
    },
    archive: {
      title: 'Llamar al archivo diocesano',
      details: 'Confirmar horario, cita previa y tarifas, y si hacen búsquedas por encargo en los libros parroquiales (bautismos, matrimonios y defunciones).'
    },
    survey: {
      title: 'Buscar a la familia en el Catastro de Ensenada (1752)',
      details: 'Las respuestas generales de cada pueblo están en PARES; los memoriales por familia, en el archivo histórico provincial.'
    }
  },
  card: {
    status: 'Estado: {status}',
    overdueOn: 'Vencida: {date}'
  },
  form: {
    what: 'Qué hay que hacer',
    whatPlaceholder: 'Pedir el certificado literal de nacimiento de…',
    details: 'Detalles',
    status: 'Estado',
    priority: 'Prioridad',
    dueDate: 'Fecha límite',
    noRepository: 'Ninguno',
    noRepositories: 'Añade archivos en Fuentes → Archivos',
    result: 'Resultado',
    resultHelp: 'Qué encontraste, o por qué la descartas.',
    save: 'Guardar tarea',
    create: 'Crear tarea'
  }
}
