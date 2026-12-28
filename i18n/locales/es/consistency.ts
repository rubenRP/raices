import type { ConsistencyCheck, Sex } from '../../../shared/constants/domain'

/**
 * "Datos que no cuadran" block of the home page and of people's pages (components/consistency).
 * In the messages, {event} and {against} are facts with their date, as in «nacimiento (h. 1880)»,
 * and {Event} is the same with a capital, to start with.
 */
export default {
  title: 'Datos que no cuadran',
  allRight: 'No queda ningún aviso.',
  showDismissed: 'Descartados · {n}',
  hideDismissed: 'Ocultar descartados',
  dismissedHeading: 'Descartados',
  showMore: 'Mostrar más · {n} persona | Mostrar más · {n} personas',
  dismissHint: 'Es correcto: no volver a avisar',
  dismissItem: 'Es correcto: descartar el aviso sobre {name}',
  restoreHint: 'Volver a avisar',
  restoreItem: 'Volver a avisar sobre {name}',
  editHint: 'Editar el hecho',
  editItem: 'Editar {event} de {name}',
  dismissed: 'Aviso descartado',
  undo: 'Deshacer',
  dismissFailed: 'No se ha podido descartar',
  restoreFailed: 'No se ha podido recuperar',
  fact: '{event} ({date})',
  child: { male: 'hijo', female: 'hija', unknown: 'hijo o hija' } satisfies Record<Sex, string>,
  sibling: { male: 'hermano', female: 'hermana', unknown: 'hermano o hermana' } satisfies Record<Sex, string>,
  messages: {
    beforeBirth: '{Event}, antes de su {against}',
    afterDeath: '{Event}, después de su {against}',
    burialBeforeDeath: '{Event}, antes de su {against}',
    bornAfterChild: '{Event}, después del {against} de su {child} {name}',
    childAfterDeath: '{Event}, antes del {against} de su {child} {name}',
    childAfterFathersDeath: '{Event}, más de nueve meses antes del {against} de su {child} {name}',
    livingWithDeath: 'Figura como «Vive», pero consta su {event}',
    futureDate: '{Event}, en el futuro',
    parentTooYoung: 'Tendría como mucho {n} año en el {against} de su {child} {name} | Tendría como mucho {n} años en el {against} de su {child} {name}',
    parentTooOld: 'Tendría al menos {n} año en el {against} de su {child} {name} | Tendría al menos {n} años en el {against} de su {child} {name}',
    siblingsTooClose: '{Event}, menos de ocho meses después del {against} de su {sibling} {name}',
    marriedTooYoung: 'Tendría como mucho {n} año en su {event} | Tendría como mucho {n} años en su {event}',
    diedTooOld: 'Habría vivido al menos {n} año, hasta su {event} | Habría vivido al menos {n} años, hasta su {event}',
    livingTooOld: 'Figura como «Vive», pero tendría al menos {n} año | Figura como «Vive», pero tendría al menos {n} años'
  } satisfies Record<ConsistencyCheck | 'childAfterFathersDeath', string>
}
