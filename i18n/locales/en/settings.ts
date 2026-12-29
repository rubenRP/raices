import type es from '../es/settings'

export default {
  rootPerson: {
    title: 'Root person',
    description: 'The trees, the fan chart and the map start from this person.',
    updated: 'Root person updated'
  },
  language: {
    title: 'Language',
    description: 'The language of the app in this browser. Changing it reloads the page.'
  },
  defaultCountry: {
    title: 'Default country',
    description: 'The country of places that name no other, also when importing a GEDCOM file. Lists leave it out. Leave it empty if your places are spread over several countries.',
    placeholder: 'None',
    updated: 'Default country updated'
  },
  backup: {
    title: 'Backup',
    description: 'Download all the data as a JSON file. Photos and documents are not included; they stay in private storage.',
    download: 'Download backup (JSON)'
  },
  gedcom: {
    title: 'GEDCOM',
    description: 'The format almost every genealogy program understands: Gramps, MyHeritage, FamilySearch, Ancestry, Geneanet… Use it to move your tree to another program or bring one in, not as a backup: some Raíces data does not fit in it.',
    includeLiving: 'Include the data of living people',
    includeLivingHelp: 'Otherwise they appear as “Private”: still in the tree, without names, dates or notes.',
    export: 'Export GEDCOM',
    importHelp: 'Import a .ged file from another program. Before saving anything, I show you what will be added.',
    import: 'Import GEDCOM'
  },
  account: {
    title: 'Account',
    description: 'Raíces only accepts the accounts on the server’s list of authorized emails.',
    descriptionPassword: 'You sign in with the server’s password (NUXT_PASSWORD). Changing it closes every session.'
  },
  gedcomImport: {
    title: 'Import GEDCOM',
    description: 'Adds the people, families, events and sources of a .ged file to your tree.',
    dropLabel: 'Drop the GEDCOM file here',
    dropDescription: 'Gramps, MyHeritage, FamilySearch, Ancestry, Geneanet… all export it.',
    reading: 'Reading the file…',
    willAdd: 'This will add:',
    persons: '{n} person | {n} people',
    personsLiving: '{persons} ({living})',
    living: '{n} marked as living | {n} marked as living',
    families: '{n} family | {n} families',
    events: '{n} event | {n} events',
    sourcesAndCitations: '{sources} and {citations}',
    sources: '{n} source | {n} sources',
    citations: '{n} citation | {n} citations',
    repositories: '{n} archive or institution | {n} archives or institutions',
    newPlaces: '{n} new place | {n} new places',
    newAndReusedPlaces: '{new}; {reused}',
    reusedPlaces: '{n} already saved | {n} already saved',
    tasks: '{n} task | {n} tasks',
    mediaLinks: '{n} link to a file already uploaded | {n} links to files already uploaded',
    allNew: 'Everything comes in as new: anyone already in your tree will be duplicated. Places you already have are reused.',
    warningsTitle: 'What is not imported as is',
    warningCount: '{warning} ({count})',
    readFailed: 'Could not read the file',
    importFailed: 'Could not import',
    imported: 'Imported {n} person | Imported {n} people',
    importButton: 'Import',
    importPersons: 'Import {n} person | Import {n} people'
  },
  gedcomWarnings: {
    unreadableLines: 'Lines that could not be read: {lines}',
    recordsSkipped: '{tag} records not imported',
    mediaWithoutPath: 'Media objects without a file path, not imported',
    citationsToMissingSources: 'Citations of sources that are not in the file, not imported',
    unparsedDates: 'Dates that could not be interpreted, kept in the notes',
    personDataSkipped: '{tag} data on people not imported',
    familyDataSkipped: '{tag} data on families not imported',
    emptyFamilies: 'Empty families, not imported',
    cyclicLinks: 'Parent–child links that would form a loop, not imported',
    relationsWithoutEvent: 'Associations with no event to attach them to, kept in the person’s notes',
    mediaNotImported: 'A photo or document file was not imported: GEDCOM only carries its name. Upload it from each person’s page. | {n} photo or document files were not imported: GEDCOM only carries their names. Upload them from each person’s page.'
  }
} satisfies typeof es
