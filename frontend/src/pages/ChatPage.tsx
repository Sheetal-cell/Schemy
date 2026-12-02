import * as React from 'react'
import { FileSearch, FileUp, RotateCcw, ShieldCheck, UserCheck } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Drawer } from '@/components/ui'
import { Composer, MessageList, useChatStream } from '@/features/chat'
import { ProfilePanel } from '@/features/profile'
import { useChatStore } from '@/store/chatStore'
import { usePdfStore } from '@/store/pdfStore'
import { countFilledProfileFields, useProfileStore } from '@/store/profileStore'
import { useUiStore } from '@/store/uiStore'

export default function ChatPage(): React.ReactElement {
  const { t } = useTranslation()
  const [searchParams, setSearchParams] = useSearchParams()
  const composerRef = React.useRef<HTMLTextAreaElement>(null)
  const handledQueryRef = React.useRef<string | null>(null)

  const profileDrawerOpen = useUiStore((s) => s.profileDrawerOpen)
  const setProfileDrawerOpen = useUiStore((s) => s.setProfileDrawerOpen)
  const evidenceOpen = useUiStore((s) => s.evidenceOpen)
  const setEvidenceOpen = useUiStore((s) => s.setEvidenceOpen)
  const activeCitation = useChatStore((s) => s.activeCitation)
  const activePdfSession = usePdfStore((s) => s.session)
  const profile = useProfileStore((s) => s.profile)
  const filledCount = countFilledProfileFields(profile)

  const {
    messages,
    isSending,
    sendMessage,
    evaluateProfile,
    cancelActiveStream,
    retryFromAssistant,
    startNewCase,
  } = useChatStream()

  // Support deep-linking from Documents / Schemes Browser ("Check Eligibility" or Rule Engine evaluate)
  React.useEffect(() => {
    const evalSchemeId = searchParams.get('evaluate')
    const evalName = searchParams.get('name')
    const schemeQuery = searchParams.get('check')

    if (evalSchemeId && handledQueryRef.current !== `eval:${evalSchemeId}`) {
      handledQueryRef.current = `eval:${evalSchemeId}`
      void evaluateProfile([evalSchemeId], evalName ?? evalSchemeId)
      setSearchParams({}, { replace: true })
    } else if (schemeQuery && handledQueryRef.current !== `check:${schemeQuery}`) {
      handledQueryRef.current = `check:${schemeQuery}`
      void sendMessage(`Check my eligibility for ${schemeQuery}`)
      setSearchParams({}, { replace: true })
    }
  }, [evaluateProfile, searchParams, sendMessage, setSearchParams])

  const handleFocusComposer = () => {
    composerRef.current?.focus()
    if (typeof composerRef.current?.scrollIntoView === 'function') {
      composerRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  const canResetCase =
    messages.length > 0 || filledCount > 0 || activePdfSession !== null

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 lg:py-8">
      {/* Clean Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-ink-primary sm:text-2xl">
              {t('nav.chat')}
            </h1>
            <Badge tone="eligible">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('hero.trustPrivacy')}</span>
            </Badge>
          </div>
          <p className="text-sm text-ink-secondary">{t('chat.welcomeSubtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/pdf">
            <Button variant="outline" size="sm">
              <FileUp className="h-4 w-4 text-accent-primary" aria-hidden="true" />
              <span>{t('nav.pdfReview')}</span>
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => setProfileDrawerOpen(true)}
            className="xl:hidden"
            aria-label={t('nav.openProfile')}
          >
            <UserCheck className="h-4 w-4 text-accent-primary" />
            <span>{t('nav.openProfile')}</span>
            <span className="rounded-full bg-accent-soft px-1.5 py-0.5 text-[11px] font-semibold text-accent-primary">
              {filledCount}
            </span>
          </Button>

          <Button
            variant={evidenceOpen ? 'secondary' : 'outline'}
            size="sm"
            onClick={() => setEvidenceOpen(!evidenceOpen)}
            aria-pressed={evidenceOpen}
            aria-label={t('nav.openEvidence')}
          >
            <FileSearch className="h-4 w-4 text-accent-pink" />
            <span className="hidden sm:inline">{t('nav.openEvidence')}</span>
            {activeCitation && (
              <span className="rounded bg-accent-pinkSoft px-1.5 py-0.5 text-[11px] font-semibold text-accent-pink">
                [{activeCitation.index}]
              </span>
            )}
          </Button>

          {canResetCase && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void startNewCase()}
              disabled={isSending}
              aria-label={t('chat.newCase')}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('chat.newCase')}</span>
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Main conversation workspace */}
        <section
          aria-label="Scholarship eligibility conversation"
          className="flex min-w-0 flex-col justify-between gap-5 xl:col-span-8"
        >
          <MessageList
            messages={messages}
            isSending={isSending}
            onSelectPrompt={(prompt) => void sendMessage(prompt)}
            onRetry={retryFromAssistant}
            onFocusComposer={handleFocusComposer}
          />

          <div className="sticky bottom-3 z-10 rounded-2xl bg-bg-canvas/90 pt-2 backdrop-blur-sm">
            <Composer
              textareaRef={composerRef}
              onSend={(text) => void sendMessage(text)}
              onStop={cancelActiveStream}
              isSending={isSending}
            />
          </div>
        </section>

        {/* Desktop persistent memory-only profile panel */}
        <aside
          aria-label={t('profile.title')}
          className="hidden xl:col-span-4 xl:block"
        >
          <div className="sticky top-[5rem] rounded-2xl border border-border-subtle bg-bg-surface p-6 shadow-xs">
            <ProfilePanel
              onEvaluate={() => void evaluateProfile()}
              isEvaluating={isSending}
            />
          </div>
        </aside>
      </div>

      {/* Mobile / tablet / laptop profile drawer */}
      <div className="xl:hidden">
        <Drawer
          open={profileDrawerOpen}
          onClose={() => setProfileDrawerOpen(false)}
          title={t('profile.title')}
          subtitle={t('profile.subtitle')}
          side="right"
          widthClassName="max-w-md"
        >
          <ProfilePanel
            onEvaluate={() => {
              setProfileDrawerOpen(false)
              void evaluateProfile()
            }}
            isEvaluating={isSending}
          />
        </Drawer>
      </div>
    </div>
  )
}
