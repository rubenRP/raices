import * as schema from '~~/server/db/schema'

/**
 * Full JSON backup of the data, for safekeeping. Files are not included, only their metadata, and
 * neither are the share links: whoever got hold of a copy could open them.
 */
export default defineEventHandler(async (event) => {
  const db = await useDb()
  const tables = {
    persons: schema.persons,
    personNames: schema.personNames,
    places: schema.places,
    families: schema.families,
    familyChildren: schema.familyChildren,
    events: schema.events,
    eventParticipants: schema.eventParticipants,
    repositories: schema.repositories,
    sources: schema.sources,
    citations: schema.citations,
    media: schema.media,
    mediaLinks: schema.mediaLinks,
    researchTasks: schema.researchTasks,
    settings: schema.settings,
    skippedChecks: schema.skippedChecks,
    dismissedWarnings: schema.dismissedWarnings
  }
  const data: Record<string, unknown[]> = {}
  for (const [name, table] of Object.entries(tables)) {
    data[name] = await db.select().from(table)
  }
  const date = new Date().toISOString().slice(0, 10)
  setResponseHeader(event, 'content-disposition', `attachment; filename="raices-${date}.json"`)
  return { app: 'raices', version: 1, exportedAt: new Date().toISOString(), data }
})
