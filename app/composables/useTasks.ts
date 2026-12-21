import { getDisplayLocale } from '#shared/utils/locale'
import type { ResearchTask } from '#shared/types/api'
import type { TaskStatus } from '#shared/constants/domain'

/** Research tasks, shared under the `tasks` key. */
export function useTasks() {
  const { data, pending, refresh } = useApiData<ResearchTask[]>('tasks', '/api/tasks', () => [])
  return { tasks: data, pending, refresh }
}

/** Local calendar date as YYYY-MM-DD (not UTC), to compare with task due dates. */
export function todayIso(): string {
  return new Date().toLocaleDateString('sv-SE')
}

const OPEN_STATUSES: TaskStatus[] = ['todo', 'in_progress', 'waiting']

export function isTaskOpen(task: Pick<ResearchTask, 'status'>): boolean {
  return OPEN_STATUSES.includes(task.status)
}

export function isTaskOverdue(task: Pick<ResearchTask, 'status' | 'dueDate'>): boolean {
  return !!task.dueDate && isTaskOpen(task) && task.dueDate < todayIso()
}

/** "12 mar 2027" from "2027-03-12". */
export function formatDueDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  return new Date(y, m - 1, d).toLocaleDateString(getDisplayLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).replace('.', '')
}
