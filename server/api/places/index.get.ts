import { listPlaces } from '~~/server/services/places'

export default defineEventHandler(async () => listPlaces(await useDb()))
