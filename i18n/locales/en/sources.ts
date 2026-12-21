import type es from '../es/sources'

export default {
  fields: {
    repository: 'Archive',
    callNumber: 'Call number',
    author: 'Author or institution',
    link: 'Link',
    coverage: 'Years covered'
  },
  list: {
    repositories: 'Archives',
    allKinds: 'All types',
    newSource: 'New source',
    newRepository: 'New archive',
    editRepository: 'Edit archive',
    searchPlaceholder: 'Search by title, archive, call number…',
    emptyTitle: 'No sources yet',
    emptyDescription: 'A source is any document you take information from: a parish register, a civil registration entry, a census…',
    addFirstSource: 'Add the first source',
    noMatches: 'No source matches the search.',
    callNumberShort: 'Ref. {callNumber}',
    noRepository: 'No archive',
    citationCount: '{n} citation | {n} citations',
    repositoriesEmptyTitle: 'No archives yet',
    repositoriesEmptyDescription: 'Note here the archives and registry offices that keep the originals, with their address, phone number and opening hours: a diocesan archive, a county record office…',
    addRepository: 'Add an archive',
    sourceCount: '{n} source | {n} sources',
    deleteRepositoryTitle: 'Delete “{name}”?',
    deleteRepositoryWithSources: 'It has {n} source. The sources are kept, but will have no archive. | It has {n} sources. The sources are kept, but will have no archive.',
    repositoryDeleted: 'Archive deleted',
    repositorySaved: 'Archive saved'
  },
  detail: {
    notFound: 'This source could not be found',
    backToSources: 'Back to sources',
    deleteSource: 'Delete source',
    deleteSourceTitle: 'Delete “{title}”?',
    deleteSourceWithCitations: 'Its citation will be deleted too. Uploaded documents are kept. | Its {n} citations will be deleted too. Uploaded documents are kept.',
    sourceDeleted: 'Source deleted',
    sourceSaved: 'Source saved',
    editSource: 'Edit source',
    citations: 'Citations',
    citationsHint: 'Citations are added from each person’s or event’s page, by choosing this source.',
    noCitations: 'No information is backed by this source yet.',
    deleteCitationTitle: 'Delete this citation?',
    citationDeleted: 'Citation deleted',
    citationSaved: 'Citation saved',
    editCitation: 'Edit citation',
    media: 'Images and documents',
    noMedia: 'Upload the scans of the register pages or the certificate here.',
    uploadHeading: 'Upload to this source'
  },
  citation: {
    about: 'About: {target}',
    edit: 'Edit citation',
    delete: 'Delete citation',
    showTranscription: 'Show transcription',
    hideTranscription: 'Hide transcription'
  },
  citationForm: {
    where: 'Where',
    whereHelp: 'Folio, page, entry number…',
    wherePlaceholder: 'Folio 45v, no. 12',
    quality: 'Reliability',
    transcription: 'Transcription',
    transcriptionPlaceholder: 'In the parish of St. Mary, on the second day of March…',
    save: 'Save citation'
  },
  repositoryForm: {
    namePlaceholder: 'Diocesan Archives of Springfield',
    address: 'Address',
    addressPlaceholder: '123 Main Street, Springfield',
    phone: 'Phone',
    phonePlaceholder: '(555) 123-4567',
    email: 'Email',
    web: 'Website',
    urlPlaceholder: 'https://…',
    notesHelp: 'Opening hours, appointments, fees, whether they do research on request…',
    save: 'Save archive'
  },
  sourceForm: {
    titlePlaceholder: 'Baptisms, book 2, St. Mary’s Parish',
    repositoryHelp: 'Where the original is kept.',
    repositoryPlaceholder: 'Diocesan Archives…',
    createRepository: 'Create archive “{name}”',
    callNumberHelp: 'Reference at the archive.',
    coveragePlaceholder: '1730–1851',
    urlPlaceholder: 'https://www.familysearch.org/…',
    save: 'Save source'
  },
  picker: {
    placeholder: 'Choose a source…',
    searchPlaceholder: 'Search or create a source…',
    create: 'Create source “{name}”',
    empty: 'No sources',
    newSource: 'New source'
  }
} satisfies typeof es
