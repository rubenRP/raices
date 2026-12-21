import type es from '../es/places'

export default {
  newPlace: 'New place',
  editPlace: 'Edit place',
  deleted: 'Place deleted',
  saved: 'Place saved',
  confirmDelete: 'Delete “{name}”?',
  deleteKeepsEvents: 'It has {n} event. The events are kept, but they will have no place. | It has {n} events. The events are kept, but they will have no place.',
  eventsCount: '{n} event | {n} events',
  parish: 'Parish',
  municipality: 'Municipality',
  province: 'Province or state',
  country: 'Country',
  coordinates: 'Coordinates',
  list: {
    searchPlaceholder: 'Search by place, municipality or province…',
    missingCoordinates: 'One place has no coordinates and will not appear on the map. Edit it and press “Find on map”. | {n} places have no coordinates and will not appear on the map. Edit them and press “Find on map”.',
    emptyTitle: 'No places yet',
    emptyDescription: 'Places are created when you record births, marriages or deaths, or right here: a parish, a village, a town…',
    addPlace: 'Add a place',
    noMatches: 'No place matches your search.',
    withCoordinates: 'Has coordinates',
    withoutCoordinates: 'No coordinates',
    parishOf: 'Parish of {name}'
  },
  detail: {
    deletePlace: 'Delete place',
    notFound: 'Place not found',
    backToPlaces: 'Back to places',
    noCoordinates: 'No coordinates: {find}',
    findThem: 'find them',
    eventsHere: 'Events in this place',
    noEvents: 'No births, marriages or other events recorded here yet.',
    century: '{ordinal} century',
    undated: 'Undated',
    of: 'of',
    and: 'and'
  },
  form: {
    namePlaceholder: 'Riverside',
    municipalityPlaceholder: 'Springfield',
    provincePlaceholder: 'Illinois',
    parishHelp: 'If it differs from the place (e.g. for hamlets).',
    latitude: 'Latitude',
    longitude: 'Longitude',
    findOnMap: 'Find on map',
    save: 'Save place',
    notFoundOnMap: 'I couldn’t find that place on the map.',
    noResults: 'No results',
    searchFailed: 'The search failed',
    coordinatesFailed: 'Could not get the coordinates'
  },
  picker: {
    placeholder: 'Choose a place…',
    yourPlaces: 'Your places',
    mapSuggestions: 'Map suggestions',
    searchPlaceholder: 'Type a village, a parish, a town…',
    createByHand: 'Create “{name}” by hand',
    searchingMap: 'Searching the map…',
    noPlaces: 'No places',
    saveFailed: 'Could not save the place'
  }
} satisfies typeof es
