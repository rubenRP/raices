import { exportGedcom } from '~~/server/services/gedcom'

/**
 * The tree as a GEDCOM 5.5.1 file. Living people are redacted unless `?living=1`: a GEDCOM file
 * is meant to leave Raíces, so it must not carry their data by default.
 */
export default defineEventHandler(async (event) => {
  const includeLiving = getQuery(event).living === '1'
  const locale = requestLocale(event)
  const text = await exportGedcom(await useDb(), { includeLiving, locale })
  const date = new Date().toISOString().slice(0, 10)
  const suffix = includeLiving ? (locale === 'es' ? '-completo' : '-full') : ''
  setResponseHeader(event, 'content-type', 'text/vnd.familysearch.gedcom; charset=utf-8')
  setResponseHeader(event, 'content-disposition', `attachment; filename="raices-${date}${suffix}.ged"`)
  return text
})
