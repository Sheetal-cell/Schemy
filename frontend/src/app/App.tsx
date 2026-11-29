import * as React from 'react'
import { AmbientCursorAura } from '@/components/shared/AmbientCursorAura'
import { InteractiveParticleWeb } from '@/components/shared/InteractiveParticleWeb'
import { WelcomeSplash } from '@/features/auth'
import { applyThemeToDom, useUiStore } from '@/store/uiStore'
import { AppRouter } from './router'

export default function App(): React.ReactElement {
  const themeMode = useUiStore((s) => s.themeMode)

  React.useEffect(() => {
    applyThemeToDom(themeMode)
    if (
      themeMode !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return
    }
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => applyThemeToDom('system')
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [themeMode])

  return (
    <>
      <InteractiveParticleWeb />
      <AmbientCursorAura />
      <WelcomeSplash />
      <AppRouter />
    </>
  )
}
