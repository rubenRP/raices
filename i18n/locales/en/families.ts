import type es from '../es/families'

export default {
  addFather: 'Add father',
  addMother: 'Add mother',
  addParent: 'Add father or mother',
  addPartner: 'Add partner',
  card: {
    deleteUnion: 'Delete this union',
    unknownPartner: 'Unknown partner',
    setPartner: 'Set',
    married: 'Married',
    marriedDate: 'Married {date}',
    marriedPlace: 'Married in {place}',
    marriedDatePlace: 'Married {date} in {place}',
    addMarriage: 'Add marriage',
    separation: 'Separation {date}',
    banns: 'Banns {date}',
    children: 'Children',
    addChild: 'Add child',
    removeChild: 'Remove from the children of this union',
    noChildren: 'No children recorded.'
  },
  parents: {
    biologicalParents: 'Biological parents',
    parentage: 'Parentage: {relation}',
    unlink: 'Remove the link with these parents',
    otherParentage: 'Other parents (adoption, fostering…)',
    siblings: 'Siblings'
  },
  relative: {
    addChild: 'Add son or daughter',
    setPartner: 'Set the partner',
    newPerson: 'New person',
    existingPerson: 'Already in the tree',
    surnamesHint: 'Surnames are prefilled following the Spanish custom; correct them if the records say otherwise.',
    parentageType: 'Type of parentage',
    unionType: 'Type of union',
    added: 'Relative added'
  }
} satisfies typeof es
