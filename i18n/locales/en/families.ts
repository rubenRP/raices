import type es from '../es/families'

export default {
  addFather: 'Add father',
  addMother: 'Add mother',
  addParent: 'Add father or mother',
  addPartner: 'Add partner',
  addSibling: 'Add brother or sister',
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
    unlinkSiblings: 'Remove the link with these siblings',
    otherParentage: 'Other parents (adoption, fostering…)',
    siblings: 'Siblings'
  },
  relative: {
    addChild: 'Add son or daughter',
    setPartner: 'Set the partner',
    newPerson: 'New person',
    existingPerson: 'Already in the tree',
    surnamesHint: 'Surnames are prefilled following the Spanish custom; correct them if the records say otherwise.',
    siblingHint: 'They will share both parents: if this person already has parents in the tree, they will be listed here too.',
    parentageType: 'Type of parentage',
    unionType: 'Type of union',
    added: 'Relative added'
  }
} satisfies typeof es
