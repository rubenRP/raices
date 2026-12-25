import { describe, expect, it } from 'vitest'
import { addRelativeSchema, eventInputSchema, mediaLinkTargetSchema, personInputSchema, placePatchSchema } from './schemas'

const uuid = '0b6f4f3a-5a7e-4c1e-9a4b-2f1d3c4b5a6e'

describe('personInputSchema', () => {
  it('requires some name', () => {
    expect(personInputSchema.safeParse({ givenNames: '  ' }).success).toBe(false)
    expect(personInputSchema.safeParse({ surname1: 'García' }).success).toBe(true)
  })

  it('turns empty optional text into null', () => {
    const parsed = personInputSchema.parse({ givenNames: 'Manuel', notes: '  ' })
    expect(parsed.notes).toBeNull()
  })
})

describe('patch schemas', () => {
  it('leave absent fields undefined', () => {
    const parsed = placePatchSchema.parse({ name: 'Astorga' })
    expect(parsed).toEqual({ name: 'Astorga' })
    expect('notes' in parsed && parsed.notes !== undefined).toBe(false)
  })
})

describe('addRelativeSchema', () => {
  it('needs exactly one of existing or new person', () => {
    expect(addRelativeSchema.safeParse({ kind: 'father' }).success).toBe(false)
    expect(addRelativeSchema.safeParse({ kind: 'father', existingPersonId: uuid }).success).toBe(true)
    expect(addRelativeSchema.safeParse({ kind: 'father', existingPersonId: uuid, newPerson: { givenNames: 'X' } }).success).toBe(false)
  })
})

describe('eventInputSchema', () => {
  it('needs a principal or a family', () => {
    expect(eventInputSchema.safeParse({ type: 'birth' }).success).toBe(false)
    expect(eventInputSchema.safeParse({ type: 'birth', participants: [{ personId: uuid }] }).success).toBe(true)
    expect(eventInputSchema.safeParse({ type: 'marriage', familyId: uuid }).success).toBe(true)
  })

  it('validates fuzzy dates', () => {
    const base = { type: 'birth', participants: [{ personId: uuid }] }
    expect(eventInputSchema.safeParse({ ...base, date: { qualifier: 'about', start: { year: 1750 } } }).success).toBe(true)
    expect(eventInputSchema.safeParse({ ...base, date: { qualifier: 'about', start: { year: 1750, month: 13 } } }).success).toBe(false)
  })
})

describe('taskPatchSchema', () => {
  it('does not reset status or priority', async () => {
    const { taskPatchSchema } = await import('./schemas')
    expect(taskPatchSchema.parse({ title: 'Pedir partida' })).toEqual({ title: 'Pedir partida' })
  })
})

describe('mediaLinkTargetSchema', () => {
  const region = { x: 0.5, y: 0.5, width: 0.5, height: 0.25 }
  const problem = (input: unknown) => mediaLinkTargetSchema.safeParse(input).error?.issues[0]?.message

  it('takes a square inside the photo, for a person', () => {
    expect(problem({ personId: uuid, region })).toBeUndefined()
    expect(problem({ personId: uuid, region: null })).toBeUndefined()
    expect(problem({ personId: uuid, region: { ...region, x: 0.6 } })).toBe('invalidRegion')
    expect(problem({ personId: uuid, region: { ...region, width: 0 } })).toBe('invalidRegion')
    expect(problem({ eventId: uuid, region })).toBe('invalidRegion')
  })
})
