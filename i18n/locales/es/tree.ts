/** Tree charts: interactive tree, pedigree, fan chart, their cards and the home pedigree. */
export default {
  views: 'Vistas del árbol',
  interactive: 'Interactivo',
  pedigree: 'Pedigrí',
  fan: 'Abanico',
  focusPerson: 'persona central',
  focusPersonTitle: 'Persona central',
  partner: 'pareja',
  generations: 'Generaciones',
  generationsCount: '{n} generaciones',
  unspecifiedSex: 'Sin indicar',
  repeated: 'Aparece más de una vez',
  options: 'Opciones',
  avatars: 'Fotos e iniciales',
  notBiological: 'No biológico',
  empty: {
    title: 'Todavía no hay nadie en el árbol',
    description: 'Añade la primera persona (por ejemplo, tú) y desde su ficha ve sumando padres, abuelos e hijos.',
    action: 'Ir a Personas'
  },
  interactivePage: {
    titleOf: 'Árbol de {name}',
    unnamed: 'sin nombre',
    centerOn: 'Centrar en…',
    ancestorGenerations: 'Generaciones de antepasados',
    descendantGenerations: 'Generaciones de descendientes',
    canvasLabel: 'Árbol genealógico interactivo. Arrastra para moverte y usa la rueda para acercar.',
    centerFocus: 'Centrar en la persona central',
    showAll: 'Ver todo',
    hint: 'Clic: centrar · Doble clic o ↗: abrir ficha',
    hintSelect: 'Clic: centrar'
  },
  fullPage: {
    title: 'Árbol completo',
    canvasLabel: 'Árbol completo, con todas las personas y familias. Arrastra para moverte y usa la rueda para acercar.'
  },
  pedigreePage: {
    pickerPlaceholder: 'Pedigrí de…',
    print: 'Imprimir',
    canvasLabel: 'Pedigrí: antepasados por generaciones, de izquierda a derecha',
    addFatherTo: 'Añadir padre a {name}',
    addMotherTo: 'Añadir madre a {name}',
    openToAdd: 'Abre la ficha de {name} para añadir este dato',
    addFather: '+ Añadir padre',
    addMother: '+ Añadir madre'
  },
  fanPage: {
    pickerPlaceholder: 'Abanico de…',
    sweep: 'Apertura del abanico',
    colorMeaning: 'Significado del color',
    colorBySex: 'Color por sexo',
    colorByBranch: 'Color por rama',
    colorByData: 'Color por datos',
    noBirthData: 'Sin fecha ni lugar de nacimiento',
    birthDateOrPlace: 'Solo fecha o solo lugar',
    birthDateAndPlace: 'Fecha y lugar de nacimiento',
    branchOf: 'Rama de {name} ({relation})',
    branchOfUnknownMale: 'Rama del {relation} (sin identificar)',
    branchOfUnknownFemale: 'Rama de la {relation} (sin identificar)',
    unknownFather: 'Padre sin identificar',
    unknownMother: 'Madre sin identificar',
    gapOf: 'de {name}. Un hueco por investigar.',
    gap: 'Un hueco por investigar.',
    clickToAdd: 'Clic para abrir la ficha y añadirlo.',
    birthUnknown: 'Nacimiento: sin datos',
    alsoAs: 'Aparece también como nº {n} (antepasado común)',
    canvasLabel: 'Abanico de antepasados. La lista bajo el gráfico tiene los mismos datos.',
    undiscovered: 'Antepasado por descubrir',
    showList: 'Ver los antepasados como lista',
    generationN: 'Generación {n}',
    repeatedShort: 'repetido'
  },
  kin: {
    title: 'Parientes',
    actionCount: 'Parientes: {n}',
    hintShow: 'El árbol muestra solo a los que elijas y a quienes los unen con {name}.',
    hintHighlight: 'Los que elijas destacan sobre el resto del árbol.',
    clear: 'Quitar el filtro',
    faded: 'Atenuado: no elegido',
    none: 'En el árbol no hay ninguno de los parientes elegidos de {name}.'
  },
  card: {
    repeated: 'aparece más de una vez en el árbol',
    keyboardHint: 'Intro abre la ficha, espacio centra el árbol en esta persona',
    keyboardHintSelect: 'Intro o espacio centra el árbol en esta persona',
    repeatedTitle: 'Aparece más de una vez: antepasado común por varias líneas',
    openProfileOf: 'Abrir la ficha de {name}',
    openProfile: 'Abrir ficha',
    baptismShort: 'bau.',
    birthShort: 'n.',
    burialShort: 'ent.',
    living: 'Vive'
  },
  homePedigree: {
    toResearchLabel: '{relation}: por investigar. Añadir en la ficha de {name}',
    toResearch: 'por investigar',
    coverage: '{label}: {found} de {total}'
  }
}
