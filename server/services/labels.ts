import type { EventType } from '../../shared/constants/domain'
import { joinList } from '../../shared/utils/format'
import { enumLabel } from '../../shared/utils/labels'
import type { Locale } from '../../shared/utils/locale'

/**
 * Short descriptions of what a citation or a document is about, in the request's language:
 * a person's name, "Bautismo de Juan Pérez" / "Baptism of Juan Pérez", a couple's names…
 */
const WORDS: Record<Locale, { of: string, fallback: Record<'person' | 'event' | 'family' | 'source' | 'citation', string> }> = {
  es: { of: 'de', fallback: { person: 'Persona', event: 'Evento', family: 'Familia', source: 'Fuente', citation: 'Cita' } },
  en: { of: 'of', fallback: { person: 'Person', event: 'Event', family: 'Family', source: 'Source', citation: 'Citation' } }
}

export type TargetKind = keyof (typeof WORDS)['es']['fallback']

export function eventTargetLabel(type: EventType, names: string[], locale: Locale): string {
  const label = enumLabel('eventType', type, locale)
  return names.length ? `${label} ${WORDS[locale].of} ${joinList(names, locale)}` : label
}

export function coupleTargetLabel(names: string[], locale: Locale): string {
  return joinList(names, locale) || WORDS[locale].fallback.family
}

/** Generic label when the linked row is gone. */
export function fallbackTargetLabel(kind: TargetKind, locale: Locale): string {
  return WORDS[locale].fallback[kind]
}

/** Name shown instead of a living person's, in GEDCOM files and share links. */
export function hiddenPersonName(locale: Locale): string {
  return locale === 'es' ? 'Privado' : 'Private'
}
