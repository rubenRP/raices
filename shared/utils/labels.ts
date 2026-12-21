import en from '../../i18n/locales/en/enums'
import es from '../../i18n/locales/es/enums'
import { getDisplayLocale, type Locale } from './locale'

const ENUM_LABELS: Record<Locale, typeof es> = { es, en }

type EnumLabels = typeof es
export type EnumGroup = keyof EnumLabels
export type EnumValue<G extends EnumGroup> = keyof EnumLabels[G] & string

/** Label of a domain enum value: `enumLabel('eventType', 'baptism')` → «Bautismo» / "Baptism". */
export function enumLabel<G extends EnumGroup>(group: G, value: EnumValue<G>, locale: Locale = getDisplayLocale()): string {
  return (ENUM_LABELS[locale][group] as Record<string, string>)[value] ?? value
}

/** Label of an event's `value` field («Profesión u oficio»…), or undefined when the type has none. */
export function eventValueLabel(type: string, locale: Locale = getDisplayLocale()): string | undefined {
  return (ENUM_LABELS[locale].eventValue as Record<string, string>)[type]
}

/** `{ value, label }` items for a select, in the order of `values`. */
export function enumItems<G extends EnumGroup, V extends EnumValue<G>>(group: G, values: readonly V[], locale: Locale = getDisplayLocale()): Array<{ value: V, label: string }> {
  return values.map(value => ({ value, label: enumLabel(group, value, locale) }))
}

/** Every label of a group in every language, to recognise them in imported files. */
export function enumLabelsInAllLocales<G extends EnumGroup>(group: G): Array<{ value: EnumValue<G>, label: string }> {
  return Object.values(ENUM_LABELS).flatMap(labels =>
    Object.entries(labels[group]).map(([value, label]) => ({ value: value as EnumValue<G>, label: label as string })))
}
