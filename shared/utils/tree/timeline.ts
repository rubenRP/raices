/**
 * Timeline and map helpers: which events belong to a person's history, grouped by century and year,
 * and aggregated per place for the map.
 */
import type { EventType } from '../../constants/domain'
import type { EventView } from '../../types/api'
import { fuzzyDateYear } from '../dates'
import { getDisplayLocale, type Locale } from '../locale'
import { allAncestors, allDescendants, type TreeIndex } from './graph'

export const TIMELINE_SCOPES = ['person', 'ancestors', 'descendants', 'all'] as const
export type TimelineScope = (typeof TIMELINE_SCOPES)[number]

/** People whose events are shown; null means everybody. */
export function scopePeople(index: TreeIndex, personId: string | null, scope: TimelineScope): Set<string> | null {
  if (scope === 'all' || !personId) return null
  if (scope === 'person') return new Set([personId])
  const relatives = scope === 'ancestors' ? allAncestors(index, personId) : allDescendants(index, personId)
  relatives.add(personId)
  return relatives
}

/**
 * Events about the given people: those where one of them is a protagonist or a partner of the
 * couple. With `anyRoleFor`, also events where that person was a godparent, witness…
 */
export function filterEvents(events: EventView[], people: Set<string> | null, options: { types?: EventType[], anyRoleFor?: string | null } = {}): EventView[] {
  const types = options.types?.length ? new Set(options.types) : null
  return events.filter((event) => {
    if (types && !types.has(event.type)) return false
    if (!people) return true
    if (event.familyPartnerIds.some(id => people.has(id))) return true
    return event.participants.some(p => people.has(p.personId) && (p.role === 'principal' || p.personId === options.anyRoleFor))
  })
}

const ROMAN: Array<[number, string]> = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]

export function toRoman(n: number): string {
  let rest = Math.max(1, Math.floor(n))
  let out = ''
  for (const [value, symbol] of ROMAN) {
    while (rest >= value) {
      out += symbol
      rest -= value
    }
  }
  return out
}

/** 1701–1800 is the 18th century. */
export function centuryOf(year: number): number {
  return Math.floor((year - 1) / 100) + 1
}

export interface YearGroup {
  year: number
  events: EventView[]
}

export interface CenturyGroup {
  /** Null for undated events. */
  century: number | null
  label: string
  years: YearGroup[]
  undated: EventView[]
}

/** «Siglo XIX» / "19th century". */
function centuryLabel(century: number, locale: Locale): string {
  if (locale === 'es') return `Siglo ${toRoman(century)}`
  const tens = century % 100
  const suffix = tens >= 11 && tens <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[century % 10] ?? 'th'
  return `${century}${suffix} century`
}

/** Groups events (already sorted by date) by century and year; undated events go last. */
export function groupByCentury(events: EventView[], locale: Locale = getDisplayLocale()): CenturyGroup[] {
  const groups: CenturyGroup[] = []
  const undated: EventView[] = []
  const sorted = [...events].sort((a, b) => (a.dateSort ?? Number.POSITIVE_INFINITY) - (b.dateSort ?? Number.POSITIVE_INFINITY))
  for (const event of sorted) {
    const year = fuzzyDateYear(event.date)
    if (year === null) {
      undated.push(event)
      continue
    }
    const century = centuryOf(year)
    let group = groups[groups.length - 1]
    if (!group || group.century !== century) {
      group = { century, label: centuryLabel(century, locale), years: [], undated: [] }
      groups.push(group)
    }
    const last = group.years[group.years.length - 1]
    if (last && last.year === year) last.events.push(event)
    else group.years.push({ year, events: [event] })
  }
  if (undated.length) groups.push({ century: null, label: locale === 'es' ? 'Sin fecha' : 'Undated', years: [], undated })
  return groups
}

export interface PlaceMarker {
  placeId: string
  name: string
  latitude: number
  longitude: number
  events: EventView[]
  earliestYear: number | null
}

/**
 * One marker per place with coordinates. Also counts the events that cannot be mapped: `unmapped`
 * have a place without coordinates (fixable in Lugares), `placeless` have no place at all.
 */
export function placeMarkers(events: EventView[]): { markers: PlaceMarker[], unmapped: number, placeless: number } {
  const byPlace = new Map<string, PlaceMarker>()
  let unmapped = 0
  let placeless = 0
  for (const event of events) {
    const place = event.place
    if (!place) {
      placeless++
      continue
    }
    if (place.latitude === null || place.longitude === null) {
      unmapped++
      continue
    }
    let marker = byPlace.get(place.id)
    if (!marker) {
      marker = { placeId: place.id, name: place.name, latitude: place.latitude, longitude: place.longitude, events: [], earliestYear: null }
      byPlace.set(place.id, marker)
    }
    marker.events.push(event)
    const year = fuzzyDateYear(event.date)
    if (year !== null && (marker.earliestYear === null || year < marker.earliestYear)) marker.earliestYear = year
  }
  return { markers: [...byPlace.values()], unmapped, placeless }
}

/** Equal-width year bins between the oldest and newest year; returns each bin's start year. */
export function yearBins(years: number[], count: number): number[] {
  if (!years.length) return []
  const min = Math.min(...years)
  const max = Math.max(...years)
  if (min === max) return [min]
  const step = (max - min) / count
  return Array.from({ length: count }, (_, i) => Math.round(min + i * step))
}

/** Index of the bin a year falls into (0 = oldest). */
export function binOf(year: number, bins: number[]): number {
  let index = 0
  for (let i = 0; i < bins.length; i++) if (year >= bins[i]!) index = i
  return index
}
