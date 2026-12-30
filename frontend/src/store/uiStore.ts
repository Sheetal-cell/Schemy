import { create } from 'zustand'
import i18n from '@/i18n'
import type { SupportedLanguage } from '@/utils/constants'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ResolvedTheme = 'light' | 'dark'

export function resolveThemeMode(mode: ThemeMode): ResolvedTheme {
  if (mode === 'dark' || mode === 'light') return mode
  if (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark'
  }
  return 'light'
}

export function applyThemeToDom(mode: ThemeMode): ResolvedTheme {
  const resolved = resolveThemeMode(mode)
  if (typeof document !== 'undefined') {
    const root = document.documentElement
    root.dataset.theme = resolved
    root.style.colorScheme = resolved

    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    if (favicon) {
      favicon.href = resolved === 'dark' ? '/schemy_logo_dark.svg' : '/schemy_logo_light.svg'
    }
  }
  return resolved
}

interface UiStoreState {
  sidebarCollapsed: boolean
  mobileNavOpen: boolean
  evidenceOpen: boolean
  evidenceExpanded: boolean
  profileDrawerOpen: boolean
  language: SupportedLanguage
  themeMode: ThemeMode
  soundEnabled: boolean
  toggleSidebar: () => void
  setMobileNavOpen: (open: boolean) => void
  setEvidenceOpen: (open: boolean) => void
  toggleEvidenceExpanded: () => void
  setProfileDrawerOpen: (open: boolean) => void
  setLanguage: (lang: SupportedLanguage) => void
  setThemeMode: (mode: ThemeMode) => void
  toggleSound: () => void
}

export const useUiStore = create<UiStoreState>((set) => ({
  sidebarCollapsed: false,
  mobileNavOpen: false,
  evidenceOpen: false,
  evidenceExpanded: false,
  profileDrawerOpen: false,
  language: 'en',
  themeMode: 'dark',
  soundEnabled: true,
  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setMobileNavOpen: (mobileNavOpen) => set({ mobileNavOpen }),
  setEvidenceOpen: (evidenceOpen) => set({ evidenceOpen }),
  toggleEvidenceExpanded: () =>
    set((state) => ({ evidenceExpanded: !state.evidenceExpanded })),
  setProfileDrawerOpen: (profileDrawerOpen) => set({ profileDrawerOpen }),
  setLanguage: (language) => {
    void i18n.changeLanguage(language)
    set({ language })
  },
  setThemeMode: (themeMode) => {
    applyThemeToDom(themeMode)
    set({ themeMode })
  },
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
}))
