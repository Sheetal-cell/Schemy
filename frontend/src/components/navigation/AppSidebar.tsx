import * as React from 'react'
import {
  Activity,
  BarChart3,
  BookOpen,
  Compass,
  FileCheck2,
  FileSearch,
  FileUp,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { BackendStatusPill } from '@/components/shared/BackendStatusPill'
import { LanguageSelector } from '@/components/shared/LanguageSelector'
import { SoundToggle } from '@/components/shared/SoundToggle'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { Button } from '@/components/ui'
import { SidebarAuthStatus } from '@/features/auth'
import { useChatStore } from '@/store/chatStore'
import { useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import { playUiSound } from '@/utils/soundFx'

interface NavItem {
  to: string
  labelKey: string
  icon: React.ComponentType<{ className?: string }>
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/assistant', labelKey: 'nav.chat', icon: MessageSquareText },
  { to: '/pdf', labelKey: 'nav.pdfReview', icon: FileUp },
  { to: '/schemes', labelKey: 'nav.schemes', icon: BookOpen },
  { to: '/trace', labelKey: 'nav.traces', icon: Activity },
  { to: '/eval', labelKey: 'nav.eval', icon: BarChart3 },
  { to: '/about', labelKey: 'nav.about', icon: Compass },
]

export interface AppSidebarProps {
  onNavigate?: () => void
  isMobileDrawer?: boolean
}

export function AppSidebar({
  onNavigate,
  isMobileDrawer = false,
}: AppSidebarProps): React.ReactElement {
  const { t } = useTranslation()
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const toggleSidebar = useUiStore((s) => s.toggleSidebar)
  const evidenceOpen = useUiStore((s) => s.evidenceOpen)
  const setEvidenceOpen = useUiStore((s) => s.setEvidenceOpen)
  const activeCitation = useChatStore((s) => s.activeCitation)

  const collapsed = !isMobileDrawer && sidebarCollapsed

  return (
    <div
      className={cn(
        'flex h-full flex-col border-r border-border-subtle sg-glass-surface transition-[width] duration-200',
        collapsed ? 'w-[72px]' : 'w-64',
      )}
    >
      {/* Sidebar header: Logo + close button when open; only reopen button when collapsed */}
      <div
        className={cn(
          'flex h-16 shrink-0 items-center border-b border-border-subtle px-3.5',
          collapsed ? 'justify-center' : 'justify-between',
        )}
      >
        {collapsed ? (
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            aria-label={t('nav.expandSidebar')}
            title={t('nav.expandSidebar')}
            className="h-9 w-9 text-ink-secondary hover:text-ink-primary"
          >
            <PanelLeftOpen className="h-5 w-5" />
          </Button>
        ) : (
          <>
            <NavLink
              to="/"
              onClick={onNavigate}
              className="flex items-center gap-2.5 overflow-hidden rounded-md py-1 focus-visible:outline-none"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sg-pinky-purple text-white shadow-xs">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="truncate text-base font-semibold tracking-tight text-ink-primary">
                {t('app.name')}
              </span>
            </NavLink>

            {!isMobileDrawer && (
              <Button
                variant="ghost"
                size="icon"
                onClick={toggleSidebar}
                aria-label={t('nav.collapseSidebar')}
                title={t('nav.collapseSidebar')}
                className="h-8 w-8 shrink-0 text-ink-muted"
              >
                <PanelLeftClose className="h-4 w-4" />
              </Button>
            )}
          </>
        )}
      </div>

      {/* Navigation list */}
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 overflow-y-auto px-2.5 py-3 sg-scrollbar-thin">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => {
                playUiSound('tab')
                onNavigate?.()
              }}
              title={collapsed ? t(item.labelKey) : undefined}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150',
                  collapsed && 'justify-center px-0',
                  isActive
                    ? 'bg-accent-soft text-accent-primary shadow-xs'
                    : 'text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
            </NavLink>
          )
        })}

        <button
          type="button"
          onClick={() => {
            setEvidenceOpen(!evidenceOpen)
            onNavigate?.()
          }}
          title={collapsed ? t('nav.openEvidence') : undefined}
          className={cn(
            'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
            collapsed && 'justify-center px-0',
            evidenceOpen
              ? 'bg-accent-pinkSoft text-accent-pink'
              : 'text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary',
          )}
        >
          <FileSearch className="h-4 w-4 shrink-0" aria-hidden="true" />
          {!collapsed && (
            <span className="flex flex-1 items-center justify-between truncate">
              <span>{t('nav.openEvidence')}</span>
              {activeCitation && (
                <span className="rounded bg-accent-pinkSoft px-1.5 py-0.5 text-[11px] font-semibold text-accent-pink">
                  [{activeCitation.index}]
                </span>
              )}
            </span>
          )}
        </button>
      </nav>

      {/* Bottom utilities when expanded */}
      {!collapsed && (
        <div className="shrink-0 space-y-2.5 border-t border-border-subtle p-3">
          <SidebarAuthStatus />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <LanguageSelector compact />
            <div className="flex items-center gap-1.5">
              <ThemeToggle compact />
              <SoundToggle compact />
            </div>
          </div>
          <BackendStatusPill />
        </div>
      )}
    </div>
  )
}
