import { create } from 'zustand'
import type { UserProfile } from '@/api/schema'

/**
 * Strict in-memory eligibility profile store.
 * Matches `backend/app/schemas/profile.py` (UserProfile) fields only.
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
}

export const DEMO_ELIGIBLE_PROFILE: UserProfile = {
  annual_family_income_inr: 320000,
  category: 'OBC',
  gender: 'female',
  state_of_domicile: 'Jharkhand',
  class_level: 'ug',
  course_type: 'Engineering / Technology',
  marks_percent: 84.5,
  institution_type: 'government',
  disability: false,
  age: 19,
}

interface ProfileStoreState {
  profile: UserProfile
  setField: <K extends keyof UserProfile>(field: K, value: UserProfile[K]) => void
  patchProfile: (partial: Partial<UserProfile>) => void
  loadDemoProfile: () => void
  resetProfile: () => void
}

export const useProfileStore = create<ProfileStoreState>((set) => ({
  profile: { ...EMPTY_PROFILE },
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
  loadDemoProfile: () => set({ profile: { ...DEMO_ELIGIBLE_PROFILE } }),
  resetProfile: () => set({ profile: { ...EMPTY_PROFILE } }),
}))

export function countFilledProfileFields(profile: UserProfile): number {
  return Object.values(profile).filter((v) => v !== null && v !== '').length
}
