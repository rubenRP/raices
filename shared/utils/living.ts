import type { PersonSummary } from '../types/api'
import { fuzzyDateYear } from './dates'

/** Born in the last hundred years with no death on record: nobody said so, but they may be alive. */
export function mayBeLiving(birthYear: number | null | undefined, died: boolean, now: Date): boolean {
  return birthYear !== null && birthYear !== undefined && !died && birthYear > now.getUTCFullYear() - 100
}

/** Whoever a share link hides unless told otherwise: people flagged as living, and those who may be. */
export function countsAsLiving(person: Pick<PersonSummary, 'living' | 'birth' | 'death'>, now = new Date()): boolean {
  return person.living || mayBeLiving(fuzzyDateYear(person.birth?.date), !!person.death, now)
}
