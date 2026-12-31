import { create } from 'zustand'
import type { UserProfile } from '@/api/schema'

/**
 * Strict in-memory eligibility profile store.
 * Matches all 14 fields in `backend/app/schemas/profile.py` (UserProfile).
 * Never persisted to localStorage, sessionStorage, or cookies.
 */
export const EMPTY_PROFILE: UserProfile = {
  annual_family_income_inr: null,
  category: null,
  gender: null,
  state_of_domicile: null,
  class_level: null,
  course_type: null,
  marks_percent: null,
  institution_type: null,
  disability: null,
  age: null,
  class_12_above_80th_percentile: null,
  study_mode: null,
  institution_recognized: null,
  availing_other_scholarship: null,
}

export interface SampleFamilyPreset {
  id: string
  labelKey: string
  descriptionKey: string
  profile: UserProfile
}

/**
 * Pre-filled sample family inputs for judge & demo testing.
 * These populate form inputs only; eligibility is always computed by the backend.
 */
export const SAMPLE_FAMILIES: readonly SampleFamilyPreset[] = [
  {
    id: 'csss_eligible',
    labelKey: 'profile.samples.csssEligibleLabel',
    descriptionKey: 'profile.samples.csssEligibleDesc',
    profile: {
      ...EMPTY_PROFILE,
      annual_family_income_inr: 400000,
      category: 'OBC',
      gender: 'female',
      state_of_domicile: 'Jharkhand',
      class_level: 'ug',
      course_type: 'other',
      marks_percent: 86,
      institution_type: 'government',
      disability: false,
      age: 19,
      class_12_above_80th_percentile: true,
      study_mode: 'regular',
      institution_recognized: true,
      availing_other_scholarship: false,
    },
  },
  {
    id: 'csss_high_income',
    labelKey: 'profile.samples.csssHighIncomeLabel',
    descriptionKey: 'profile.samples.csssHighIncomeDesc',
    profile: {
      ...EMPTY_PROFILE,
      annual_family_income_inr: 600000,
      category: 'GEN',
      gender: 'male',
      state_of_domicile: 'Bihar',
      class_level: 'ug',
      course_type: 'other',
      marks_percent: 88,
      institution_type: 'government',
      disability: false,
      age: 19,
      class_12_above_80th_percentile: true,
      study_mode: 'regular',
      institution_recognized: true,
      availing_other_scholarship: false,
    },
  },
  {
    id: 'csss_distance',
    labelKey: 'profile.samples.csssDistanceLabel',
    descriptionKey: 'profile.samples.csssDistanceDesc',
    profile: {
      ...EMPTY_PROFILE,
      annual_family_income_inr: 350000,
      category: 'EWS',
      gender: 'female',
      state_of_domicile: 'Uttar Pradesh',
      class_level: 'ug',
      marks_percent: 83,
      institution_type: 'aided',
      disability: false,
      age: 20,
      class_12_above_80th_percentile: true,
      study_mode: 'distance',
      institution_recognized: true,
      availing_other_scholarship: false,
    },
  },
  {
    id: 'incomplete_profile',
    labelKey: 'profile.samples.incompleteLabel',
    descriptionKey: 'profile.samples.incompleteDesc',
    profile: {
      ...EMPTY_PROFILE,
      class_level: 'ug',
      state_of_domicile: 'Jharkhand',
    },
  },
  {
    id: 'pms_st_eligible',
    labelKey: 'profile.samples.pmsStEligibleLabel',
    descriptionKey: 'profile.samples.pmsStEligibleDesc',
    profile: {
      ...EMPTY_PROFILE,
      annual_family_income_inr: 200000,
      category: 'ST',
      gender: 'female',
      state_of_domicile: 'Jharkhand',
      class_level: 'ug',
      course_type: 'other',
      institution_type: 'government',
      study_mode: 'regular',
      institution_recognized: true,
      availing_other_scholarship: false,
    },
  },
  {
    id: 'st_fellowship_eligible',
    labelKey: 'profile.samples.stFellowshipEligibleLabel',
    descriptionKey: 'profile.samples.stFellowshipEligibleDesc',
    profile: {
      ...EMPTY_PROFILE,
      annual_family_income_inr: 500000,
      category: 'ST',
      gender: 'male',
      state_of_domicile: 'Odisha',
      class_level: 'pg',
      course_type: 'phd',
      marks_percent: 62,
      age: 29,
      institution_type: 'government',
      study_mode: 'regular',
      institution_recognized: true,
      availing_other_scholarship: false,
    },
  },
]

interface ProfileStoreState {
  profile: UserProfile
  activeSampleId: string | null
  setField: <K extends keyof UserProfile>(field: K, value: UserProfile[K]) => void
  patchProfile: (partial: Partial<UserProfile>) => void
  loadSampleFamily: (sampleId: string) => void
  resetProfile: () => void
}

export const useProfileStore = create<ProfileStoreState>((set) => ({
  profile: { ...EMPTY_PROFILE },
  activeSampleId: null,
  setField: (field, value) =>
    set((state) => ({
      profile: {
        ...state.profile,
        [field]: value,
      },
    })),
  patchProfile: (partial) =>
    set((state) => ({
      profile: {
        ...state.profile,
        ...partial,
      },
    })),
  loadSampleFamily: (sampleId) => {
    const preset = SAMPLE_FAMILIES.find((item) => item.id === sampleId)
    if (!preset) return
    set({
      profile: { ...preset.profile },
      activeSampleId: preset.id,
    })
  },
  resetProfile: () => set({ profile: { ...EMPTY_PROFILE }, activeSampleId: null }),
}))

export function countFilledProfileFields(profile: UserProfile): number {
  return Object.values(profile).filter((v) => v !== null && v !== '').length
}
