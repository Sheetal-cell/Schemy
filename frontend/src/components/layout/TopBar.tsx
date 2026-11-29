import * as React from 'react'
import { FileCheck2, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'

export function TopBar(): React.ReactElement {
  const { t } = useTranslation()
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen)
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const isDesktop = useMediaQuery('(min-width: 1024px)')

  // Show logo + name in TopBar on mobile/tablet or when desktop sidebar is collapsed
  const showBrandInTopBar = !isDesktop || sidebarCollapsed

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center border-b border-border-subtle bg-bg-surface/95 px-4 backdrop-blur-md sm:px-6">
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setMobileNavOpen(true)}
          aria-label={t('nav.openMenu')}
          className="lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </Button>

        <Link
          to="/"
          aria-hidden={!showBrandInTopBar}
          tabIndex={showBrandInTopBar ? undefined : -1}
          className={cn(
            'flex items-center gap-2.5 focus-visible:outline-none',
            'transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
            showBrandInTopBar
              ? 'translate-x-0 scale-100 opacity-100'
              : 'pointer-events-none -translate-x-3 scale-95 select-none opacity-0',
          )}
        >
          <span
            className={cn(
              'flex h-9 w-9 items-center justify-center rounded-xl sg-pinky-purple text-white shadow-xs transition-transform duration-300',
              showBrandInTopBar ? 'rotate-0 scale-100' : '-rotate-6 scale-90',
            )}
          >
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-semibold tracking-tight text-ink-primary">
            {t('app.name')}
          </span>
        </Link>
      </div>
    </header>
  )
}
