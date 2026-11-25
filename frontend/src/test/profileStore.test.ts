import { beforeEach, describe, expect, it } from 'vitest'
import {
  countFilledProfileFields,
  EMPTY_PROFILE,
  useProfileStore,
} from '@/store/profileStore'
import { parseBoundedNumber } from '@/utils/validators'

describe('profileStore (memory-only privacy & bounds)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useProfileStore.getState().resetProfile()
  })

  it('starts empty with all 10 schema fields and writes nothing to localStorage', () => {
    const state = useProfileStore.getState()
    expect(state.profile).toEqual(EMPTY_PROFILE)
    expect(Object.keys(state.profile)).toHaveLength(10)
    expect(countFilledProfileFields(state.profile)).toBe(0)

    state.setField('category', 'SC')
    state.setField('annual_family_income_inr', 240000)

    expect(useProfileStore.getState().profile.category).toBe('SC')
    expect(countFilledProfileFields(useProfileStore.getState().profile)).toBe(2)
    expect(window.localStorage.length).toBe(0)
    expect(document.cookie).toBe('')
  })

  it('clamps numeric profile inputs to Pydantic bounds', () => {
    expect(parseBoundedNumber('-50', 0, 100, true)).toBe(0)
    expect(parseBoundedNumber('150', 0, 100, true)).toBe(100)
    expect(parseBoundedNumber('84.5', 0, 100, true)).toBe(84.5)
    expect(parseBoundedNumber('', 0, 120, false)).toBeNull()
  })
})
