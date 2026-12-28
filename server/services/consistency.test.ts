import { readFileSync } from 'node:fs'
import { beforeEach, describe, expect, it } from 'vitest'
import { warningSubject } from '../../shared/utils/consistency'
import { addRelativeSchema, eventInputSchema, personInputSchema } from '../../shared/utils/schemas'
import { createLocalDb } from '../db/local'
import type { Db } from '../utils/db'
import { dismissWarning, getConsistency, restoreWarning } from './consistency'
import { createEvent } from './events'
import { importGedcom } from './gedcom'
import { addRelative, createPerson, deletePerson } from './people'

let db: Db

beforeEach(async () => {
  db = await createLocalDb()
}, 30_000)

const born = (personId: string, year: number) => createEvent(db, eventInputSchema.parse({
  type: 'birth', date: { qualifier: 'exact', start: { year } }, participants: [{ personId }]
}))

/** A mother of eight. */
async function youngMother() {
  const mother = await createPerson(db, personInputSchema.parse({ givenNames: 'Ana', sex: 'female' }))
  const { relativeId } = await addRelative(db, mother.id, addRelativeSchema.parse({ kind: 'child', newPerson: { givenNames: 'Luis' } }))
  await born(mother.id, 1880)
  await born(relativeId, 1888)
  return { motherId: mother.id, childId: relativeId }
}

describe('consistency', () => {
  it('finds nothing wrong in the example family', async () => {
    await importGedcom(db, readFileSync('examples/varela-family.ged'), { dryRun: false, locale: 'es' })
    expect(await getConsistency(db)).toEqual({ warnings: [], dismissed: [] })
  })

  it('dismisses a warning and brings it back', async () => {
    const { motherId, childId } = await youngMother()
    const { warnings: [warning] } = await getConsistency(db)
    expect(warning).toMatchObject({ check: 'parentTooYoung', age: 8, person: { id: motherId }, other: { id: childId } })

    const reference = { personId: motherId, check: warning!.check, subjectId: warningSubject(warning!) }
    await dismissWarning(db, reference)
    await dismissWarning(db, reference)
    expect(await getConsistency(db)).toEqual({ warnings: [], dismissed: [warning] })

    await restoreWarning(db, reference)
    expect(await getConsistency(db)).toEqual({ warnings: [warning], dismissed: [] })
  })

  it('forgets what was dismissed with the person, and refuses unknown people', async () => {
    const { motherId, childId } = await youngMother()
    const reference = { personId: motherId, check: 'parentTooYoung' as const, subjectId: childId }
    await dismissWarning(db, reference)
    await deletePerson(db, motherId)
    expect(await getConsistency(db)).toEqual({ warnings: [], dismissed: [] })
    await expect(dismissWarning(db, reference)).rejects.toMatchObject({ statusCode: 404 })
  })
})
