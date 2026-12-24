import type { CitationView, EventView } from '../types/api'

/**
 * Footnote numbering of a person's page: citations of events in ledger order first, then those about
 * the person or a union. Each fact shows the numbers of its citations; the sources list uses the
 * same numbers.
 */
export function numberCitations(citations: CitationView[], events: EventView[]) {
  const eventOrder = new Map(events.map((e, i) => [e.id, i]))
  const rank = (c: CitationView) =>
    c.eventId && eventOrder.has(c.eventId) ? eventOrder.get(c.eventId)! : c.personId ? 100_000 : 200_000
  const ordered = [...citations].sort((a, b) => rank(a) - rank(b))
  const byEvent: Record<string, number[]> = {}
  const byCitation: Record<string, number> = {}
  ordered.forEach((c, i) => {
    byCitation[c.id] = i + 1
    if (c.eventId) (byEvent[c.eventId] ??= []).push(i + 1)
  })
  return { ordered, byEvent, byCitation }
}
