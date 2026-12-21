import type es from '../es/events'

export default {
  form: {
    type: 'Type of event',
    occupationPlaceholder: 'Farmer, laborer, blacksmith…',
    partner: 'Partner',
    withPartner: 'With {name}',
    unknownPartner: 'Unknown partner',
    addPartnerFirst: 'Add a partner to this person first.',
    participants: 'People in this record',
    addPerson: 'Add person',
    participantsHint: 'Godparents, witnesses, the officiating priest… They help tell apart people with the same name.',
    removePerson: 'Remove person',
    principalMissing: 'Say who the event is about.',
    descriptionHelp: 'A short summary: “Baptized by the parish priest, Father John Miller”.',
    addEvent: 'Add event',
    personAdded: '{name} added to the tree',
    createPersonFailed: 'Could not create the person'
  },
  timeline: {
    event: 'Event',
    undated: 'n.d.',
    atAge: 'aged {age}',
    withValue: '{type}: {value}',
    withPartner: '{event} with {partner}',
    aCouple: 'a couple',
    asParticipant: '{role} · {event}',
    asParticipantOf: '{role} · {event} of {who}',
    godmother: 'Godmother',
    godfather: 'Godfather',
    addSource: 'Add source'
  }
} satisfies typeof es
