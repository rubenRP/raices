import { getSharedView } from '~~/server/services/shares'

/** What a share link shows. Public: the token is the permission (server/middleware/02.access.ts). */
export default defineEventHandler(async event => getSharedView(await useDb(), getRouterParam(event, 'token') ?? '', requestLocale(event)))
