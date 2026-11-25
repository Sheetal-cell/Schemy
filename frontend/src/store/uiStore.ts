import { create } from 'zustand'
import i18n from '@/i18n'
import type { SupportedLanguage } from '@/utils/constants'

interface UiStoreState {
  sidebarCollapsed: boolean
  mobileNavOpen: boolean
  evidenceOpen: boolean
  profileDrawerOpen: boolean
  language: SupportedLanguage
  toggleSidebar: () => void
  setMobileNavOpen: (open: boolean) => void
  setEvidenceOpen: (open: boolean) => void
  setProfileDrawerOpen: (open: boolean) => void
  setLanguage: (lang: SupportedLanguage) => void
}

export const useUiStore = create<UiStoreState>((set) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  evidenceOpen: false,
  profileDrawerOpen: false,
  language: 'en',
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setEvidenceOpen: (evidenceOpen) => set({ evidenceOpen }),
  setProfileDrawerOpen: (profileDrawerOpen) => set({ profileDrawerOpen }),
  setLanguage: (language) => {
    void i18n.changeLanguage(language)
    set({ language })
  },
}))
