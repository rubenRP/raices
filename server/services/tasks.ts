import { asc, eq, sql } from 'drizzle-orm'
import { createError } from 'h3'
import type { z } from 'zod'
import type { ResearchTask } from '../../shared/types/api'
import { displayName } from '../../shared/utils/names'
import type { taskInputSchema, taskPatchSchema } from '../../shared/utils/schemas'
import { persons, repositories, researchTasks, sources } from '../db/schema'
import type { Db } from '../utils/db'

const select = {
  task: researchTasks,
  person: persons,
  repositoryName: repositories.name,
  sourceTitle: sources.title
}

type Row = { task: typeof researchTasks.$inferSelect, person: typeof persons.$inferSelect | null, repositoryName: string | null, sourceTitle: string | null }

function toTask({ task, person, repositoryName, sourceTitle }: Row): ResearchTask {
  return {
    ...task,
    personName: person ? displayName(person) : null,
    repositoryName,
    sourceTitle,
    completedAt: task.completedAt?.toISOString() ?? null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString()
  }
}

function query(db: Db) {
  return db.select(select).from(researchTasks)
    .leftJoin(persons, eq(persons.id, researchTasks.personId))
    .leftJoin(repositories, eq(repositories.id, researchTasks.repositoryId))
    .leftJoin(sources, eq(sources.id, researchTasks.sourceId))
}

const PRIORITY_ORDER = sql`case ${researchTasks.priority} when 'high' then 0 when 'normal' then 1 else 2 end`

export async function listTasks(db: Db, filter: { personId?: string } = {}): Promise<ResearchTask[]> {
  const rows = await query(db)
    .where(filter.personId ? eq(researchTasks.personId, filter.personId) : undefined)
    .orderBy(PRIORITY_ORDER, sql`${researchTasks.dueDate} asc nulls last`, asc(researchTasks.createdAt))
  return rows.map(toTask)
}

async function getTask(db: Db, id: string): Promise<ResearchTask> {
  const [row] = await query(db).where(eq(researchTasks.id, id))
  if (!row) throw createError({ statusCode: 404, statusMessage: 'La tarea no existe.' })
  return toTask(row)
}

function completion(status: string | undefined, current?: Date | null) {
  if (status === undefined) return {}
  return { completedAt: status === 'done' ? current ?? new Date() : null }
}

export async function createTask(db: Db, input: z.output<typeof taskInputSchema>): Promise<ResearchTask> {
  const [row] = await db.insert(researchTasks).values({ ...input, ...completion(input.status) }).returning({ id: researchTasks.id })
  return getTask(db, row!.id)
}

export async function updateTask(db: Db, id: string, input: z.output<typeof taskPatchSchema>): Promise<ResearchTask> {
  const [current] = await db.select().from(researchTasks).where(eq(researchTasks.id, id))
  if (!current) throw createError({ statusCode: 404, statusMessage: 'La tarea no existe.' })
  await db.update(researchTasks).set({ ...input, ...completion(input.status, current.completedAt) }).where(eq(researchTasks.id, id))
  return getTask(db, id)
}

export async function deleteTask(db: Db, id: string): Promise<void> {
  await db.delete(researchTasks).where(eq(researchTasks.id, id))
}
