import type es from '../es/tree'

export default {
  views: 'Tree views',
  interactive: 'Interactive',
  pedigree: 'Pedigree',
  fan: 'Fan chart',
  focusPerson: 'central person',
  focusPersonTitle: 'Central person',
  partner: 'partner',
  generations: 'Generations',
  generationsCount: '{n} generations',
  unspecifiedSex: 'Not specified',
  repeated: 'Appears more than once',
  options: 'Options',
  avatars: 'Photos and initials',
  notBiological: 'Not biological',
  empty: {
    title: 'There is nobody in the tree yet',
    description: 'Add the first person (you, for example) and from their profile keep adding parents, grandparents and children.',
    action: 'Go to People'
  },
  interactivePage: {
    titleOf: 'Tree of {name}',
    unnamed: 'unnamed',
    centerOn: 'Center on…',
    ancestorGenerations: 'Generations of ancestors',
    descendantGenerations: 'Generations of descendants',
    canvasLabel: 'Interactive family tree. Drag to move around and use the wheel to zoom.',
    centerFocus: 'Center on the central person',
    showAll: 'Show everything',
    hint: 'Click: center · Double-click or ↗: open profile',
    hintSelect: 'Click: center'
  },
  fullPage: {
    title: 'Full tree',
    canvasLabel: 'Full family tree, with everyone and all their families. Drag to move around and use the wheel to zoom.'
  },
  pedigreePage: {
    pickerPlaceholder: 'Pedigree of…',
    print: 'Print',
    canvasLabel: 'Pedigree chart: ancestors by generation, from left to right',
    addFatherTo: 'Add a father to {name}',
    addMotherTo: 'Add a mother to {name}',
    openToAdd: 'Open the profile of {name} to add this',
    addFather: '+ Add father',
    addMother: '+ Add mother'
  },
  fanPage: {
    pickerPlaceholder: 'Fan chart of…',
    sweep: 'Fan spread',
    colorMeaning: 'Color meaning',
    colorBySex: 'Color by sex',
    colorByBranch: 'Color by branch',
    colorByData: 'Color by data',
    noBirthData: 'No birth date or place',
    birthDateOrPlace: 'Only the date or only the place',
    birthDateAndPlace: 'Birth date and place',
    branchOf: 'Branch of {name} ({relation})',
    branchOfUnknownMale: 'Branch of the {relation} (unidentified)',
    branchOfUnknownFemale: 'Branch of the {relation} (unidentified)',
    unknownFather: 'Unidentified father',
    unknownMother: 'Unidentified mother',
    gapOf: 'of {name}. A gap to research.',
    gap: 'A gap to research.',
    clickToAdd: 'Click to open the profile and add them.',
    birthUnknown: 'Birth: no data',
    alsoAs: 'Also appears as no. {n} (common ancestor)',
    canvasLabel: 'Fan chart of ancestors. The list below the chart has the same data.',
    undiscovered: 'Ancestor yet to be found',
    showList: 'Show the ancestors as a list',
    generationN: 'Generation {n}',
    repeatedShort: 'repeated'
  },
  kin: {
    title: 'Relatives',
    actionCount: 'Relatives: {n}',
    hintShow: 'The tree shows only the ones you choose and whoever links them to {name}.',
    hintHighlight: 'The ones you choose stand out from the rest of the tree.',
    clear: 'Clear the filter',
    faded: 'Faded: not chosen',
    none: 'None of the chosen relatives of {name} are in the tree.'
  },
  card: {
    repeated: 'appears more than once in the tree',
    keyboardHint: 'Enter opens the profile, space centers the tree on this person',
    keyboardHintSelect: 'Enter or space centers the tree on this person',
    repeatedTitle: 'Appears more than once: common ancestor through several lines',
    openProfileOf: 'Open the profile of {name}',
    openProfile: 'Open profile',
    baptismShort: 'bap.',
    birthShort: 'b.',
    burialShort: 'bur.',
    living: 'Living'
  },
  homePedigree: {
    toResearchLabel: '{relation}: to research. Add them on the profile of {name}',
    toResearch: 'to research',
    coverage: '{label}: {found} of {total}'
  }
} satisfies typeof es
