import { familyChildInputSchema } from '#shared/utils/schemas'
import { getFamily, setChild } from '~~/server/services/people'

export default defineEventHandler(async (event) => {
  const id = requireIdParam(event)
  const input = await readValidated(event, familyChildInputSchema)
  const db = await useDb()
  await setChild(db, id, input.childId, input.relation, input.sortOrder)
  return getFamily(db, id)
})
