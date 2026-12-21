import type es from '../es/enums'

export default {
  sex: { male: 'Male', female: 'Female', unknown: 'Unknown' },
  nameKind: {
    variant: 'Spelling variant',
    religious: 'Baptismal name',
    married: 'Married name',
    alias: 'Nickname or alias'
  },
  familyKind: { marriage: 'Marriage', partnership: 'Partnership', unknown: 'Unknown' },
  childRelation: {
    biological: 'Biological',
    adopted: 'Adopted',
    foster: 'Foster',
    step: 'Stepchild',
    unknown: 'Unknown'
  },
  eventType: {
    birth: 'Birth',
    baptism: 'Baptism',
    confirmation: 'Confirmation',
    marriage_banns: 'Marriage banns',
    marriage: 'Marriage',
    divorce: 'Divorce or separation',
    death: 'Death',
    burial: 'Burial',
    occupation: 'Occupation',
    residence: 'Residence',
    education: 'Education',
    military: 'Military service',
    emigration: 'Emigration',
    census: 'Census',
    will: 'Will',
    other: 'Other'
  },
  eventValue: {
    occupation: 'Occupation or trade',
    education: 'Education',
    military: 'Unit or posting',
    other: 'Title'
  },
  participantRole: {
    principal: 'Principal',
    father: 'Father',
    mother: 'Mother',
    godparent: 'Godparent',
    witness: 'Witness',
    officiant: 'Officiant',
    informant: 'Informant',
    other: 'Other'
  },
  sourceKind: {
    civil_registry: 'Civil registry',
    parish_register: 'Parish register',
    census: 'Census',
    cadastre: 'Land survey',
    notarial: 'Notarial record',
    military: 'Military archive',
    judicial: 'Court archive',
    newspaper: 'Newspaper',
    book: 'Book or publication',
    oral: 'Oral testimony',
    website: 'Website',
    other: 'Other'
  },
  citationQuality: {
    primary: 'Original (primary)',
    secondary: 'Derivative (secondary)',
    questionable: 'Questionable',
    unknown: 'Not assessed'
  },
  mediaKind: {
    photo: 'Photo',
    certificate: 'Certificate or record',
    document: 'Document',
    other: 'Other'
  },
  taskStatus: {
    todo: 'To do',
    in_progress: 'In progress',
    waiting: 'Awaiting reply',
    done: 'Done',
    cancelled: 'Dropped'
  },
  taskPriority: { low: 'Low', normal: 'Normal', high: 'High' },
  completenessCheck: {
    birth: 'Birth',
    birthPlace: 'Birthplace',
    father: 'Father',
    mother: 'Mother',
    death: 'Death',
    deathPlace: 'Place of death',
    occupation: 'Occupation',
    source: 'Source'
  },
  timelineScope: {
    person: 'Only this person',
    ancestors: 'Their ancestors',
    descendants: 'Their descendants',
    all: 'The whole tree'
  },
  placeKind: {
    village: 'Village or town',
    municipality: 'Municipality',
    province: 'Province',
    locality: 'Town or city',
    district: 'District or hamlet',
    county: 'County',
    region: 'Region',
    country: 'Country',
    place: 'Place'
  }
} satisfies typeof es
