import { getSettings } from '~~/server/services/places'

export default defineEventHandler(async () => getSettings(await useDb()))
