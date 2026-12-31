import { beforeEach, describe, expect, it } from 'vitest'
import {
  countFilledProfileFields,
  EMPTY_PROFILE,
  SAMPLE_FAMILIES,
  useProfileStore,
} from '@/store/profileStore'
import { PROFILE_CATEGORIES } from '@/utils/constants'
import { parseBoundedNumber } from '@/utils/validators'

describe('profileStore (14 fields, sample families, memory-only privacy)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useProfileStore.getState().resetProfile()
  })

  it('starts empty with all 14 schema fields including the 4 CSSS fields and writes nothing to storage', () => {
    const state = useProfileStore.getState()
    expect(state.profile).toEqual(EMPTY_PROFILE)
    expect(Object.keys(state.profile)).toHaveLength(14)
    expect(state.profile).toHaveProperty('class_12_above_80th_percentile', null)
    expect(state.profile).toHaveProperty('study_mode', null)
    expect(state.profile).toHaveProperty('institution_recognized', null)
    expect(state.profile).toHaveProperty('availing_other_scholarship', null)
    expect(countFilledProfileFields(state.profile)).toBe(0)

    state.setField('category', 'SC')
    state.setField('annual_family_income_inr', 240000)
    state.setField('study_mode', 'regular')
    state.setField('class_12_above_80th_percentile', true)

    expect(PROFILE_CATEGORIES).toContain('EBC')
    expect(PROFILE_CATEGORIES).toContain('DNT')
    state.setField('category', 'EBC')
    expect(useProfileStore.getState().profile.category).toBe('EBC')

    expect(useProfileStore.getState().profile.study_mode).toBe('regular')
    expect(countFilledProfileFields(useProfileStore.getState().profile)).toBe(4)
    expect(window.localStorage.length).toBe(0)
    expect(document.cookie).toBe('')
  })

  it('loads and resets sample family presets cleanly without persisting to storage', () => {
    const sample = SAMPLE_FAMILIES[0]
    useProfileStore.getState().loadSampleFamily(sample.id)

    expect(useProfileStore.getState().activeSampleId).toBe(sample.id)
    expect(useProfileStore.getState().profile.annual_family_income_inr).toBe(400000)
    expect(useProfileStore.getState().profile.study_mode).toBe('regular')

    useProfileStore.getState().resetProfile()
    expect(useProfileStore.getState().activeSampleId).toBeNull()
    expect(useProfileStore.getState().profile).toEqual(EMPTY_PROFILE)
  })

  it('clamps numeric profile inputs to Pydantic bounds', () => {
    expect(parseBoundedNumber('-50', 0, 100, true)).toBe(0)
    expect(parseBoundedNumber('150', 0, 100, true)).toBe(100)
    expect(parseBoundedNumber('84.5', 0, 100, true)).toBe(84.5)
    expect(parseBoundedNumber('', 0, 120, false)).toBeNull()
  })
})
