import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { AppSidebar } from '@/components/navigation/AppSidebar'
import { ScrollProgressBar } from '@/components/shared/ScrollProgressBar'
import { Drawer } from '@/components/ui'
import { EvidencePanel } from '@/features/evidence'
import { useUiStore } from '@/store/uiStore'
import { Footer } from './Footer'
import { TopBar } from './TopBar'

export interface AppShellProps {
  children: React.ReactNode
}

export function AppShell({ children }: AppShellProps): React.ReactElement {
  const { t } = useTranslation()
  const mainRef = React.useRef<HTMLElement>(null)
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen)
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen)
  const evidenceOpen = useUiStore((s) => s.evidenceOpen)
  const setEvidenceOpen = useUiStore((s) => s.setEvidenceOpen)
  const evidenceExpanded = useUiStore((s) => s.evidenceExpanded)

  return (
    <div className="relative flex min-h-screen w-full overflow-x-hidden bg-transparent text-ink-primary lg:h-screen lg:overflow-hidden">
      {/* Atmospheric subtle dot-grid + noise surface */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 sg-dot-grid opacity-40" />
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 sg-noise-overlay" />

      {/* Static desktop sidebar */}
      <aside className="relative z-20 hidden lg:block lg:h-screen lg:shrink-0">
        <AppSidebar />
      </aside>

      {/* Mobile navigation drawer */}
      <Drawer
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        title={t('app.name')}
        subtitle={t('app.tagline')}
        side="left"
        widthClassName="max-w-[280px]"
      >
        <div className="-m-5 h-[calc(100%+2.5rem)]">
          <AppSidebar isMobileDrawer onNavigate={() => setMobileNavOpen(false)} />
        </div>
      </Drawer>

      {/* Right workspace column: TopBar stays fixed, only content area scrolls */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col lg:h-screen lg:overflow-hidden">
        <ScrollProgressBar scrollContainerRef={mainRef} />
        <TopBar />

        <div className="flex min-h-0 min-w-0 flex-1">
          <main
            ref={mainRef}
            className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto sg-scrollbar-thin"
          >
            <div className="flex-1">{children}</div>
            <Footer />
          </main>

          {/* Desktop persistent evidence side panel when open */}
          {evidenceOpen && (
            <aside
              aria-label={t('evidence.title')}
              className={`hidden shrink-0 border-l border-border-subtle sg-glass-surface transition-[width] duration-200 xl:flex xl:h-full xl:flex-col xl:overflow-hidden ${
                evidenceExpanded ? 'w-[560px] 2xl:w-[680px]' : 'w-[380px] 2xl:w-[420px]'
              }`}
            >
              <EvidencePanel onClose={() => setEvidenceOpen(false)} />
            </aside>
          )}
        </div>
      </div>

      {/* Mobile / tablet / laptop evidence drawer (< xl) */}
      <div className="xl:hidden">
        <Drawer
          open={evidenceOpen}
          onClose={() => setEvidenceOpen(false)}
          title={t('evidence.title')}
          side="right"
          widthClassName={evidenceExpanded ? 'max-w-3xl' : 'max-w-md'}
        >
          <EvidencePanel onClose={() => setEvidenceOpen(false)} embeddedInDrawer />
        </Drawer>
      </div>
    </div>
  )
}
