/**
 * Domain enums shared by the database schema, API validation and the UI.
 * Labels are Spanish because they are user-facing.
 */

export const SEXES = ['male', 'female', 'unknown'] as const
export type Sex = (typeof SEXES)[number]
export const SEX_LABELS: Record<Sex, string> = { male: 'Hombre', female: 'Mujer', unknown: 'Desconocido' }

export const NAME_KINDS = ['variant', 'religious', 'married', 'alias'] as const
export type NameKind = (typeof NAME_KINDS)[number]
export const NAME_KIND_LABELS: Record<NameKind, string> = {
  variant: 'Variante ortográfica',
  religious: 'Nombre de bautismo',
  married: 'Nombre de casada',
  alias: 'Apodo o alias'
}

export const FAMILY_KINDS = ['marriage', 'partnership', 'unknown'] as const
export type FamilyKind = (typeof FAMILY_KINDS)[number]
export const FAMILY_KIND_LABELS: Record<FamilyKind, string> = {
  marriage: 'Matrimonio',
  partnership: 'Pareja',
  unknown: 'Desconocido'
}

export const CHILD_RELATIONS = ['biological', 'adopted', 'foster', 'step', 'unknown'] as const
export type ChildRelation = (typeof CHILD_RELATIONS)[number]
export const CHILD_RELATION_LABELS: Record<ChildRelation, string> = {
  biological: 'Biológico',
  adopted: 'Adoptivo',
  foster: 'De crianza',
  step: 'Hijastro',
  unknown: 'Desconocido'
}

export const EVENT_TYPES = [
  'birth', 'baptism', 'confirmation', 'marriage_banns', 'marriage', 'divorce',
  'death', 'burial', 'occupation', 'residence', 'education', 'military',
  'emigration', 'census', 'will', 'other'
] as const
export type EventType = (typeof EVENT_TYPES)[number]
export const EVENT_TYPE_LABELS: Record<EventType, string> = {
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
}
export const EVENT_TYPE_ICONS: Record<EventType, string> = {
  birth: 'i-lucide-baby',
  baptism: 'i-lucide-droplets',
  confirmation: 'i-lucide-church',
  marriage_banns: 'i-lucide-megaphone',
  marriage: 'i-lucide-heart-handshake',
  divorce: 'i-lucide-heart-crack',
  death: 'i-lucide-cross',
  burial: 'i-lucide-flower-2',
  occupation: 'i-lucide-hammer',
  residence: 'i-lucide-house',
  education: 'i-lucide-graduation-cap',
  military: 'i-lucide-shield',
  emigration: 'i-lucide-ship',
  census: 'i-lucide-clipboard-list',
  will: 'i-lucide-scroll-text',
  other: 'i-lucide-calendar'
}
/** Events that belong to a couple (stored with a family id) rather than to one person. */
export const FAMILY_EVENT_TYPES: readonly EventType[] = ['marriage_banns', 'marriage', 'divorce']
/** Events that use the `value` field, with the label shown for it. */
export const EVENT_VALUE_LABELS: Partial<Record<EventType, string>> = {
  occupation: 'Profesión u oficio',
  education: 'Estudios',
  military: 'Unidad o destino',
  other: 'Título'
}

export const PARTICIPANT_ROLES = ['principal', 'father', 'mother', 'godparent', 'witness', 'officiant', 'informant', 'other'] as const
export type ParticipantRole = (typeof PARTICIPANT_ROLES)[number]
export const PARTICIPANT_ROLE_LABELS: Record<ParticipantRole, string> = {
  principal: 'Protagonista',
  father: 'Padre',
  mother: 'Madre',
  godparent: 'Padrino o madrina',
  witness: 'Testigo',
  officiant: 'Oficiante',
  informant: 'Declarante',
  other: 'Otro'
}

export const SOURCE_KINDS = [
  'civil_registry', 'parish_register', 'census', 'cadastre', 'notarial', 'military',
  'judicial', 'newspaper', 'book', 'oral', 'website', 'other'
] as const
export type SourceKind = (typeof SOURCE_KINDS)[number]
export const SOURCE_KIND_LABELS: Record<SourceKind, string> = {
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
}

export const CITATION_QUALITIES = ['primary', 'secondary', 'questionable', 'unknown'] as const
export type CitationQuality = (typeof CITATION_QUALITIES)[number]
export const CITATION_QUALITY_LABELS: Record<CitationQuality, string> = {
  primary: 'Original (primaria)',
  secondary: 'Derivada (secundaria)',
  questionable: 'Dudosa',
  unknown: 'Sin valorar'
}

export const MEDIA_KINDS = ['photo', 'certificate', 'document', 'other'] as const
export type MediaKind = (typeof MEDIA_KINDS)[number]
export const MEDIA_KIND_LABELS: Record<MediaKind, string> = {
  photo: 'Foto',
  certificate: 'Certificado o partida',
  document: 'Documento',
  other: 'Otro'
}

export const TASK_STATUSES = ['todo', 'in_progress', 'waiting', 'done', 'cancelled'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'Pendiente',
  in_progress: 'En curso',
  waiting: 'Esperando respuesta',
  done: 'Hecha',
  cancelled: 'Descartada'
}

export const TASK_PRIORITIES = ['low', 'normal', 'high'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = { low: 'Baja', normal: 'Normal', high: 'Alta' }

/** Data the home page suggests completing for each person. Order is the suggestion order. */
export const COMPLETENESS_CHECKS = ['birth', 'birthPlace', 'father', 'mother', 'death', 'deathPlace', 'occupation', 'source'] as const
export type CompletenessCheck = (typeof COMPLETENESS_CHECKS)[number]
export const COMPLETENESS_CHECK_LABELS: Record<CompletenessCheck, string> = {
  birth: 'Nacimiento',
  birthPlace: 'Lugar de nacimiento',
  father: 'Padre',
  mother: 'Madre',
  death: 'Defunción',
  deathPlace: 'Lugar de defunción',
  occupation: 'Profesión',
  source: 'Fuente'
}
