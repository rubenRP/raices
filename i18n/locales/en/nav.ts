import type es from '../es/nav'

export default {
  sectionRecords: 'Records',
  sectionResearch: 'Research',
  home: 'Home',
  people: 'People',
  tree: 'Tree',
  timeline: 'Timeline and map',
  places: 'Places',
  sources: 'Sources',
  media: 'Documents and photos',
  tasks: 'Tasks',
  settings: 'Settings',
  goTo: 'Go to',
  search: {
    button: 'Search…',
    placeholder: 'Search people, places, sources, transcriptions…',
    citations: 'Citations and transcriptions',
    groupCount: '{label} · {shown} of {total}',
    searching: 'Searching…',
    noMatches: 'Nothing matches “{query}”.',
    failed: 'Could not search places, sources and citations. Try again.'
  }
} satisfies typeof es
