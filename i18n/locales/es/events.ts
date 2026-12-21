/** Events (facts in a person's life): the event form and the person's timeline of facts. */
export default {
  form: {
    type: 'Tipo de hecho',
    occupationPlaceholder: 'Labrador, jornalero, herrero…',
    partner: 'Pareja',
    withPartner: 'Con {name}',
    unknownPartner: 'Pareja desconocida',
    addPartnerFirst: 'Primero añade una pareja a esta persona.',
    participants: 'Personas que aparecen',
    addPerson: 'Añadir persona',
    participantsHint: 'Padrinos, testigos, el cura que ofició… Ayudan a distinguir a personas con el mismo nombre.',
    removePerson: 'Quitar persona',
    principalMissing: 'Indica quién es el protagonista del hecho.',
    descriptionHelp: 'Un resumen corto: «Bautizado por el cura D. Pedro Álvarez».',
    addEvent: 'Añadir hecho',
    personAdded: '{name} añadido al árbol',
    createPersonFailed: 'No se ha podido crear la persona'
  },
  timeline: {
    event: 'Hecho',
    undated: 's. f.',
    atAge: 'a los {age} años',
    withValue: '{type}: {value}',
    withPartner: '{event} con {partner}',
    aCouple: 'una pareja',
    asParticipant: '{role} · {event}',
    asParticipantOf: '{role} · {event} de {who}',
    godmother: 'Madrina',
    godfather: 'Padrino',
    addSource: 'Añadir fuente'
  }
}
