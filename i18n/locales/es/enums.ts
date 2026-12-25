import type {
  ChildRelation, CitationQuality, CompletenessCheck, EventType, FamilyKind, KinGroup, KinSection, MediaKind, NameKind,
  ParticipantRole, Sex, SourceKind, TaskPriority, TaskStatus
} from '../../../shared/constants/domain'
import type { PlaceSuggestionKind } from '../../../shared/types/api'
import type { TimelineScope } from '../../../shared/utils/tree/timeline'

/**
 * Labels of the domain enums. Plain strings (no message syntax): the server reads them too, for
 * GEDCOM files and labels it builds. Use `enumLabel()` / `enumItems()` from shared/utils/labels.ts.
 */
export default {
  sex: { male: 'Hombre', female: 'Mujer', unknown: 'Desconocido' } satisfies Record<Sex, string>,
  nameKind: {
    variant: 'Variante ortográfica',
    religious: 'Nombre de bautismo',
    married: 'Nombre de casada',
    alias: 'Apodo o alias'
  } satisfies Record<NameKind, string>,
  familyKind: { marriage: 'Matrimonio', partnership: 'Pareja', unknown: 'Desconocido' } satisfies Record<FamilyKind, string>,
  childRelation: {
    biological: 'Biológico',
    adopted: 'Adoptivo',
    foster: 'De crianza',
    step: 'Hijastro',
    unknown: 'Desconocido'
  } satisfies Record<ChildRelation, string>,
  eventType: {
    birth: 'Nacimiento',
    baptism: 'Bautismo',
    confirmation: 'Confirmación',
    marriage_banns: 'Amonestaciones',
    marriage: 'Matrimonio',
    divorce: 'Divorcio o separación',
    death: 'Defunción',
    burial: 'Entierro',
    occupation: 'Profesión',
    residence: 'Residencia',
    education: 'Estudios',
    military: 'Servicio militar',
    emigration: 'Emigración',
    census: 'Padrón o censo',
    will: 'Testamento',
    other: 'Otro'
  } satisfies Record<EventType, string>,
  /** Label of the `value` field, for the event types that use it. */
  eventValue: {
    occupation: 'Profesión u oficio',
    education: 'Estudios',
    military: 'Unidad o destino',
    other: 'Título'
  } satisfies Partial<Record<EventType, string>>,
  participantRole: {
    principal: 'Protagonista',
    father: 'Padre',
    mother: 'Madre',
    godparent: 'Padrino o madrina',
    witness: 'Testigo',
    officiant: 'Oficiante',
    informant: 'Declarante',
    other: 'Otro'
  } satisfies Record<ParticipantRole, string>,
  sourceKind: {
    civil_registry: 'Registro Civil',
    parish_register: 'Libro parroquial',
    census: 'Padrón o censo',
    cadastre: 'Catastro',
    notarial: 'Protocolo notarial',
    military: 'Archivo militar',
    judicial: 'Archivo judicial',
    newspaper: 'Prensa',
    book: 'Libro o publicación',
    oral: 'Testimonio oral',
    website: 'Web',
    other: 'Otro'
  } satisfies Record<SourceKind, string>,
  citationQuality: {
    primary: 'Original (primaria)',
    secondary: 'Derivada (secundaria)',
    questionable: 'Dudosa',
    unknown: 'Sin valorar'
  } satisfies Record<CitationQuality, string>,
  mediaKind: {
    photo: 'Foto',
    certificate: 'Certificado o partida',
    document: 'Documento',
    other: 'Otro'
  } satisfies Record<MediaKind, string>,
  taskStatus: {
    todo: 'Pendiente',
    in_progress: 'En curso',
    waiting: 'Esperando respuesta',
    done: 'Hecha',
    cancelled: 'Descartada'
  } satisfies Record<TaskStatus, string>,
  taskPriority: { low: 'Baja', normal: 'Normal', high: 'Alta' } satisfies Record<TaskPriority, string>,
  completenessCheck: {
    birth: 'Nacimiento',
    birthPlace: 'Lugar de nacimiento',
    father: 'Padre',
    mother: 'Madre',
    death: 'Defunción',
    deathPlace: 'Lugar de defunción',
    occupation: 'Profesión',
    source: 'Fuente'
  } satisfies Record<CompletenessCheck, string>,
  timelineScope: {
    person: 'Solo esta persona',
    ancestors: 'Sus antepasados',
    descendants: 'Sus descendientes',
    all: 'Todo el árbol'
  } satisfies Record<TimelineScope, string>,
  placeKind: {
    village: 'Población',
    municipality: 'Municipio',
    province: 'Provincia',
    locality: 'Localidad',
    district: 'Barrio o pedanía',
    county: 'Comarca o partido',
    region: 'Región',
    country: 'País',
    place: 'Lugar'
  } satisfies Record<PlaceSuggestionKind, string>,
  kinSection: {
    first: '1.er grado',
    second: '2.º grado',
    third: '3.er grado',
    fourth: '4.º grado',
    distant: 'Más lejanos',
    marriage: 'Pareja y familia política'
  } satisfies Record<KinSection, string>,
  kinGroup: {
    parents: 'Padres',
    children: 'Hijos',
    siblings: 'Hermanos',
    grandparents: 'Abuelos',
    grandchildren: 'Nietos',
    unclesAunts: 'Tíos',
    niecesNephews: 'Sobrinos',
    greatGrandparents: 'Bisabuelos',
    greatGrandchildren: 'Bisnietos',
    cousins: 'Primos',
    greatUnclesAunts: 'Tíos abuelos',
    greatNiecesNephews: 'Sobrinos nietos',
    greatGreatGrandparents: 'Tatarabuelos',
    greatGreatGrandchildren: 'Tataranietos',
    parentsCousins: 'Tíos segundos',
    cousinsChildren: 'Sobrinos segundos',
    secondCousins: 'Primos segundos',
    partners: 'Parejas',
    parentsInLaw: 'Suegros',
    siblingsInLaw: 'Cuñados',
    childrenInLaw: 'Yernos y nueras'
  } satisfies Record<KinGroup, string>
}
