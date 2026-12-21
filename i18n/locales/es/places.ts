/** Places: list, detail page, form and picker. */
export default {
  newPlace: 'Nuevo lugar',
  editPlace: 'Editar lugar',
  deleted: 'Lugar eliminado',
  saved: 'Lugar guardado',
  confirmDelete: '¿Eliminar «{name}»?',
  deleteKeepsEvents: 'Tiene {n} evento. Los eventos se conservan, pero quedarán sin lugar. | Tiene {n} eventos. Los eventos se conservan, pero quedarán sin lugar.',
  eventsCount: '{n} evento | {n} eventos',
  parish: 'Parroquia',
  municipality: 'Municipio',
  province: 'Provincia',
  country: 'País',
  coordinates: 'Coordenadas',
  list: {
    searchPlaceholder: 'Busca por lugar, municipio o provincia…',
    missingCoordinates: 'Un lugar no tiene coordenadas y no saldrá en el mapa. Edítalo y pulsa «Buscar». | {n} lugares no tienen coordenadas y no saldrán en el mapa. Edítalos y pulsa «Buscar».',
    emptyTitle: 'Aún no hay lugares',
    emptyDescription: 'Los lugares se crean al registrar nacimientos, bodas o defunciones, o aquí directamente: San Andrés de las Puentes, Torre del Bierzo, Astorga…',
    addPlace: 'Añadir un lugar',
    noMatches: 'Ningún lugar coincide con la búsqueda.',
    withCoordinates: 'Con coordenadas',
    withoutCoordinates: 'Sin coordenadas',
    parishOf: 'Parroquia de {name}'
  },
  detail: {
    deletePlace: 'Eliminar lugar',
    notFound: 'No encuentro este lugar',
    backToPlaces: 'Volver a lugares',
    noCoordinates: 'Sin coordenadas: {find}',
    findThem: 'búscalas',
    eventsHere: 'Eventos en este lugar',
    noEvents: 'Todavía no hay nacimientos, bodas ni otros eventos registrados aquí.',
    century: 'Siglo {roman}',
    undated: 'Sin fecha',
    of: 'de',
    and: 'y'
  },
  form: {
    namePlaceholder: 'San Andrés de las Puentes',
    municipalityPlaceholder: 'Torre del Bierzo',
    provincePlaceholder: 'León',
    parishHelp: 'Si es distinta del lugar (anejos).',
    latitude: 'Latitud',
    longitude: 'Longitud',
    findOnMap: 'Buscar en el mapa',
    save: 'Guardar lugar',
    notFoundOnMap: 'No he encontrado ese lugar en el mapa.',
    noResults: 'Sin resultados',
    searchFailed: 'No se pudo buscar',
    coordinatesFailed: 'No se pudieron obtener las coordenadas'
  },
  picker: {
    placeholder: 'Elige un lugar…',
    yourPlaces: 'Tus lugares',
    mapSuggestions: 'Sugerencias del mapa',
    searchPlaceholder: 'Escribe un pueblo, una parroquia, una ciudad…',
    createByHand: 'Crear «{name}» a mano',
    searchingMap: 'Buscando en el mapa…',
    noPlaces: 'No hay lugares',
    saveFailed: 'No se ha podido guardar el lugar'
  }
}
