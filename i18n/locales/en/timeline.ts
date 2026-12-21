import type es from '../es/timeline'

export default {
  pickerPlaceholder: 'Timeline of…',
  scopeLabel: 'Which people to include',
  allEvents: 'All events',
  filterByType: 'Filter by event type',
  firstEvent: 'First event:',
  sizeLegend: '· size = number of events',
  unmapped: '{n} event without coordinates | {n} events without coordinates',
  addCoordinates: 'add coordinates in Places',
  placeless: '{n} without a place',
  emptyTitle: 'No events to show',
  emptyFiltered: 'Try another person or scope, or clear the type filter.',
  emptyNone: 'Add births, baptisms, marriages… from each person’s profile.',
  eventsCount: '{n} event | {n} events',
  mapPlacesCount: '{n} place on the map | {n} places on the map',
  summary: '{events} in {places}.',
  and: 'and',
  viewPlaceOnMap: 'View {place} on the map',
  map: {
    label: 'Map of the places in the timeline',
    more: 'and {n} more',
    tooltip: '{place} · {events}'
  }
} satisfies typeof es
