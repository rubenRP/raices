import { asc, desc, eq, type SQL, sql } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'
import type { CitationHit, PlaceHit, SearchHits, SearchResults, SourceHit } from '../../shared/types/api'
import type { Locale } from '../../shared/utils/locale'
import { matchesText, SEARCH_LIMIT, searchExcerpt, searchWords } from '../../shared/utils/search'
import { citations, places, repositories, sources } from '../db/schema'
import type { Db } from '../utils/db'
import { citationSelect, citationViews } from './sources'

/** The accents that normalizing to NFD splits from their letters, as in `foldText()`. */
const ACCENTS = '[\u0300-\u036f]'

/**
 * SQL for `matchesText()`: every word is in some of the columns, accents aside. Written with
 * functions Postgres always has, so it needs no extension (`unaccent`) in Neon nor in PGlite.
 */
function columnsMatch(columns: PgColumn[], words: string[]): SQL {
  const text = sql`concat_ws(' ', ${sql.join(columns, sql`, `)})`
  const patterns = words.map(word => sql`${`%${word.replace(/[\\%_]/g, '\\$&')}%`}`)
  return sql`lower(regexp_replace(normalize(${text}, NFD), ${ACCENTS}, '', 'g')) like all (array[${sql.join(patterns, sql`, `)}]::text[])`
}

const total = sql<number>`(count(*) over ())::int`

function hits<Row extends { total: number }, T>(rows: Row[], items: T[]): SearchHits<T> {
  return { items, total: rows[0]?.total ?? 0 }
}

async function searchPlaces(db: Db, query: string, words: string[]): Promise<SearchHits<PlaceHit>> {
  const { id, name, parish, municipality, province, country, notes } = places
  const rows = await db.select({ id, name, parish, municipality, province, country, notes, total })
    .from(places)
    .where(columnsMatch([name, parish, municipality, province, country, notes], words))
    .orderBy(desc(columnsMatch([name], words)), asc(name), asc(id))
    .limit(SEARCH_LIMIT)
  return hits(rows, rows.map(({ total: _, notes, ...place }) => ({
    ...place,
    excerpt: matchesText([place.name, place.parish, place.municipality, place.province, place.country], query) ? null : searchExcerpt(notes, query)
  })))
}

async function searchSources(db: Db, query: string, words: string[]): Promise<SearchHits<SourceHit>> {
  const { id, title, kind, author, callNumber, coverage, notes } = sources
  const rows = await db.select({ id, title, kind, author, callNumber, coverage, notes, repositoryName: repositories.name, total })
    .from(sources)
    .leftJoin(repositories, eq(repositories.id, sources.repositoryId))
    .where(columnsMatch([title, author, callNumber, coverage, notes, repositories.name], words))
    .orderBy(desc(columnsMatch([title], words)), asc(title), asc(id))
    .limit(SEARCH_LIMIT)
  return hits(rows, rows.map(({ total: _, notes, ...source }) => ({
    ...source,
    excerpt: matchesText([source.title, source.author, source.callNumber, source.coverage, source.repositoryName], query) ? null : searchExcerpt(notes, query)
  })))
}

/** By what the citation itself says, not by its source or whom it is about: those have their own results. */
async function searchCitations(db: Db, query: string, words: string[], locale: Locale): Promise<SearchHits<CitationHit>> {
  const rows = await db.select({ ...citationSelect, total })
    .from(citations)
    .innerJoin(sources, eq(sources.id, citations.sourceId))
    .where(columnsMatch([citations.detail, citations.transcription, citations.notes], words))
    .orderBy(desc(citations.createdAt), asc(citations.id))
    .limit(SEARCH_LIMIT)
  const views = await citationViews(db, rows, locale)
  return hits(rows, views.map(({ id, sourceId, sourceTitle, detail, targetLabel, transcription, notes }) => ({
    id,
    sourceId,
    sourceTitle,
    detail,
    targetLabel,
    excerpt: searchExcerpt([transcription, notes].filter(Boolean).join(' · '), query)
  })))
}

/** Places, sources and citations that have every word of the query, with or without accents. */
export async function search(db: Db, query: string, locale: Locale): Promise<SearchResults> {
  const words = searchWords(query)
  const nothing = { items: [], total: 0 }
  if (!words.length) return { places: nothing, sources: nothing, citations: nothing }
  const [placeHits, sourceHits, citationHits] = await Promise.all([
    searchPlaces(db, query, words),
    searchSources(db, query, words),
    searchCitations(db, query, words, locale)
  ])
  return { places: placeHits, sources: sourceHits, citations: citationHits }
}
