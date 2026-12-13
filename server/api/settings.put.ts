import { settingsSchema } from '#shared/utils/schemas'
import { updateSettings } from '~~/server/services/places'

export default defineEventHandler(async (event) => {
  const input = await readValidated(event, settingsSchema)
  return updateSettings(await useDb(), input)
})
