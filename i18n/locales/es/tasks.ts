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
  emptyDescription: 'Apunta aquí lo que tienes que pedir, consultar o comprobar. Para empezar con la rama de San Andrés de las Puentes:',
  addSuggested: 'Añadir estas tareas',
  createAnother: 'Crear otra',
  suggestedAdded: 'Tareas añadidas',
  suggested: {
    certificates: {
      title: 'Pedir certificados literales de nacimiento de los bisabuelos al Registro Civil',
      details: 'Sede electrónica del Ministerio de Justicia. Las actas de finales del XIX suelen indicar también los abuelos paternos y maternos.'
    },
    archive: {
      title: 'Llamar al Archivo Diocesano de Astorga (987 61 58 20)',
      details: 'Confirmar horario, cita previa, tarifas y si hacen búsquedas por encargo en los libros de San Andrés de las Puentes (bautismos desde 1730, matrimonios desde 1715).'
    },
    survey: {
      title: 'Consultar el Catastro de Ensenada (1752) de San Andrés de las Puentes en PARES',
      details: 'Respuestas generales en PARES; los memoriales por familia, en el Archivo Histórico Provincial de León.'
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
