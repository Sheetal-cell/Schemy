import * as React from 'react'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  BookOpen,
  Compass,
  Cpu,
  FileCheck2,
  FileSearch,
  Lock,
  MessageSquareText,
  Scale,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Footer } from '@/components/layout/Footer'
import { BrandLogo } from '@/components/shared/BrandLogo'
import { LanguageSelector } from '@/components/shared/LanguageSelector'
import { ScrollProgressBar } from '@/components/shared/ScrollProgressBar'
import { SoundToggle } from '@/components/shared/SoundToggle'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { Badge, Button, Card, CardContent, CardHeader, Reveal, TypewriterText } from '@/components/ui'
import { AnimatedGraphVisual } from '@/features/landing'
import { useReducedMotion } from '@/hooks/useReducedMotion'
import { resolveThemeMode, useUiStore } from '@/store/uiStore'
import { cn } from '@/utils/cn'
import { IS_NO_LLM_DEMO } from '@/utils/constants'
import { playUiSound } from '@/utils/soundFx'

export default function LandingPage(): React.ReactElement {
  const { t } = useTranslation()
  const reducedMotion = useReducedMotion()
  const themeMode = useUiStore((s) => s.themeMode)
  const isDark = resolveThemeMode(themeMode) === 'dark'
  const [scrollY, setScrollY] = React.useState(0)
  const [activePipelineStep, setActivePipelineStep] = React.useState(0)
  const [cardHoverCounts, setCardHoverCounts] = React.useState<Record<string, number>>({})
  const pipelineSectionRef = React.useRef<HTMLElement>(null)

  const triggerCardHover = React.useCallback((id: string) => {
    setCardHoverCounts((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }))
  }, [])

  React.useEffect(() => {
    if (typeof window === 'undefined') return
    let rafId = 0

    const updateOnScroll = () => {
      rafId = 0
      if (!reducedMotion) {
        setScrollY(Math.min(window.scrollY, 900))
      }
      const section = pipelineSectionRef.current
      if (section) {
        const rect = section.getBoundingClientRect()
        const triggerLine = window.innerHeight * 0.52
        const rel = triggerLine - rect.top
        if (rel > 0 && rect.height > 0) {
          const idx = Math.min(2, Math.max(0, Math.floor((rel / rect.height) * 3.1)))
          setActivePipelineStep(idx)
        }
      }
    }

    const onScroll = () => {
      if (rafId) return
      rafId = window.requestAnimationFrame(updateOnScroll)
    }

    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      window.removeEventListener('scroll', onScroll)
    }
  }, [reducedMotion])

  const workspaceCards = [
    {
      to: '/assistant',
      step: IS_NO_LLM_DEMO ? '01 · Rule Engine' : '01 · Helper',
      icon: IS_NO_LLM_DEMO ? Scale : MessageSquareText,
      title: IS_NO_LLM_DEMO ? t('nav.eligibilityChecker') : t('landing.cardChatTitle'),
      description: IS_NO_LLM_DEMO ? t('demo.subtitle') : t('landing.cardChatDesc'),
      iconWrap: 'bg-accent-soft text-accent-primary',
      badgeTone: 'accent' as const,
      cta: t('landing.openTool'),
    },
    {
      to: '/schemes',
      step: '02 · Directory',
      icon: BookOpen,
      title: t('landing.cardSchemesTitle'),
      description: t('landing.cardSchemesDesc'),
      iconWrap: 'bg-accent-pinkSoft text-accent-pink',
      badgeTone: 'pink' as const,
      cta: t('landing.openTool'),
    },
    {
      to: IS_NO_LLM_DEMO ? '/eval' : '/assistant',
      step: IS_NO_LLM_DEMO ? '03 · Benchmarks' : '03 · PDF Proof',
      icon: FileSearch,
      title: IS_NO_LLM_DEMO ? t('eval.title') : t('landing.cardEvidenceTitle'),
      description: IS_NO_LLM_DEMO ? t('eval.subtitle') : t('landing.cardEvidenceDesc'),
      iconWrap: 'bg-accent-blueSoft text-accent-blue',
      badgeTone: 'blue' as const,
      cta: t('landing.openTool'),
    },
    {
      to: IS_NO_LLM_DEMO ? '/about' : '/trace',
      step: IS_NO_LLM_DEMO ? '04 · Safety' : '04 · Quality',
      icon: Activity,
      title: IS_NO_LLM_DEMO ? t('about.title') : t('landing.cardObservabilityTitle'),
      description: IS_NO_LLM_DEMO
        ? t('landing.pipelineSubheading')
        : t('landing.cardObservabilityDesc'),
      iconWrap: 'bg-status-eligibleBg text-status-eligible',
      badgeTone: 'eligible' as const,
      cta: t('landing.openTool'),
    },
  ] as const

  const pipelineCards = [
    {
      step: 'Step 01',
      icon: FileSearch,
      iconWrap: 'bg-accent-soft text-accent-primary',
      badgeTone: 'accent' as const,
      title: '1. Share a few basic details',
      description:
        'Pick your state, category, course level, and family income. You never need to enter a name, phone number, email, or create an account.',
    },
    {
      step: 'Step 02',
      icon: Scale,
      iconWrap: 'bg-accent-pinkSoft text-accent-pink',
      badgeTone: 'pink' as const,
      title: '2. Official documents are checked',
      description:
        'In the background, Schemy looks up real government scholarship PDFs and checks exact eligibility conditions—if a rule is not yet confirmed, it tells you honestly.',
    },
    {
      step: 'Step 03',
      icon: Cpu,
      iconWrap: 'bg-accent-blueSoft text-accent-blue',
      badgeTone: 'blue' as const,
      title: '3. Get a clear answer with PDF proof',
      description:
        'See whether you qualify, what documents you will need, and click any citation to read the exact page from the official government guideline.',
    },
  ] as const

  const scrollToTools = () => {
    playUiSound('click')
    const el = document.getElementById('workspace-tools')
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-transparent text-ink-primary">
      <ScrollProgressBar />

      {/* Atmospheric noise overlay */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 sg-noise-overlay" />

      {/* Landing Header with Frosted Glass */}
      <header className="sticky top-0 z-30 border-b border-border-subtle sg-glass-surface">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="group focus-visible:outline-none">
            <BrandLogo size="lg" iconWrapClassName="group-hover:scale-105" />
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-7 text-sm font-medium text-ink-secondary lg:flex"
          >
            <a href="#workspace-tools" className="transition-colors hover:text-accent-primary">
              {t('landing.navTools')}
            </a>
            <Link to="/schemes" className="transition-colors hover:text-accent-primary">
              {t('landing.navSchemes')}
            </Link>
            <a href="#safety-pipeline" className="transition-colors hover:text-accent-primary">
              {t('landing.navHowItWorks')}
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <ThemeToggle compact />
            <SoundToggle compact />
            <LanguageSelector compact />
            <Link to="/assistant" className="hidden sm:inline-flex">
              <Button variant="primary" size="sm" className="px-4">
                <span>{t('landing.enterApp')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 flex-1">
        {/* SECTION 1: Full-Viewport Hero with Aurora + Parallax Orbs + Dot Grid */}
        <section className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-between overflow-hidden border-b border-border-subtle sg-hero-gradient">
          <div
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-0 sg-dot-grid',
              isDark ? 'opacity-100' : 'opacity-45',
            )}
          />
          <div
            aria-hidden="true"
            style={{ transform: `translate3d(0, ${(scrollY * 0.12).toFixed(1)}px, 0)` }}
            className={cn(
              'pointer-events-none absolute -left-24 top-12 h-96 w-96 rounded-full blur-3xl sg-animate-aurora',
              isDark ? 'bg-amber-600/12' : 'bg-purple-500/8',
            )}
          />
          <div
            aria-hidden="true"
            style={{ transform: `translate3d(0, ${(-scrollY * 0.08).toFixed(1)}px, 0)` }}
            className={cn(
              'pointer-events-none absolute left-1/3 top-8 h-72 w-72 rounded-full blur-3xl sg-animate-float-alt',
              isDark ? 'bg-zinc-400/8' : 'bg-pink-500/6',
            )}
          />
          <div
            aria-hidden="true"
            style={{ transform: `translate3d(0, ${(scrollY * 0.16).toFixed(1)}px, 0)` }}
            className={cn(
              'pointer-events-none absolute -right-20 bottom-10 h-96 w-96 rounded-full blur-3xl sg-animate-float-slow',
              isDark ? 'bg-orange-500/10' : 'bg-blue-500/6',
            )}
          />

          <div className="relative mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
              {/* Left Hero Column */}
              <div className="space-y-7 lg:col-span-6 sg-animate-fade-up">
                <Badge tone="accent" className="w-fit px-3.5 py-1 text-xs shadow-xs sm:text-sm">
                  {t('hero.eyebrow')}
                </Badge>

                <h1 className="text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl lg:text-[3.75rem] lg:leading-[1.06]">
                  <TypewriterText
                    mode="viewport"
                    speedMs={36}
                    scatterOnHover
                    text={t('hero.headline')}
                  />
                </h1>

                <p className="max-w-xl text-base leading-relaxed text-ink-secondary sm:text-lg lg:text-xl">
                  {t('hero.subtitle')}
                </p>

                <div className="flex flex-wrap items-center gap-4 pt-2">
                  <Link to="/assistant">
                    <Button variant="primary" size="lg" className="h-12 px-7 text-base shadow-md">
                      <span>{t('hero.primaryCta')}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>

                  <Link to="/about">
                    <Button variant="outline" size="lg" className="h-12 px-7 text-base">
                      <Compass className="h-4 w-4 text-accent-pink" aria-hidden="true" />
                      <span>{t('hero.secondaryCta')}</span>
                    </Button>
                  </Link>
                </div>

                {/* Trust Bar */}
                <div className="grid grid-cols-1 gap-4 border-t border-border-subtle pt-7 text-sm font-medium text-ink-secondary sm:grid-cols-3">
                  <span className="inline-flex items-center gap-2">
                    <Scale className="h-4 w-4 shrink-0 text-accent-primary" aria-hidden="true" />
                    <span>{t('hero.trustDeterministic')}</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <FileCheck2 className="h-4 w-4 shrink-0 text-accent-pink" aria-hidden="true" />
                    <span>{t('hero.trustCitations')}</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <Lock className="h-4 w-4 shrink-0 text-accent-blue" aria-hidden="true" />
                    <span>{t('hero.trustPrivacy')}</span>
                  </span>
                </div>
              </div>

              {/* Right Animated Graph Visual with 3D Cursor Tilt */}
              <div className="lg:col-span-6 sg-animate-fade-up">
                <Card elevated spotlight tilt className="border-border-strong/70 p-1.5 sg-glass-surface">
                  <AnimatedGraphVisual />
                </Card>
              </div>
            </div>
          </div>

          {/* Bottom scroll cue */}
          <div className="relative mx-auto flex w-full max-w-7xl justify-center px-4 pb-7 sm:px-6">
            <button
              type="button"
              onClick={scrollToTools}
              className="inline-flex items-center gap-2 rounded-full border border-border-strong sg-glass-surface px-5 py-2 text-xs font-medium text-ink-secondary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-primary/50 hover:text-accent-primary hover:shadow-md sm:text-sm"
            >
              <span>{t('landing.scrollCue')}</span>
              <ArrowDown className="h-4 w-4 animate-bounce" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* SECTION 2: What You Can Do — Cursor Spotlight & 3D Tilt Cards */}
        <section
          id="workspace-tools"
          className={cn(
            'flex min-h-[85vh] items-center py-20 lg:py-28',
            isDark ? 'bg-bg-canvas/55' : 'bg-bg-canvas/82',
          )}
        >
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
                <div className="space-y-3">
                  <Badge tone="pink" className="w-fit px-3.5 py-1 text-xs sm:text-sm">
                    {t('landing.toolsBadge')}
                  </Badge>
                  <h2 className="text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
                    {t('landing.toolsHeading')}
                  </h2>
                  <p className="max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                    {t('landing.toolsSubheading')}
                  </p>
                </div>

                <Link to="/schemes" className="shrink-0">
                  <Button variant="outline" size="lg">
                    <span>{t('hero.browseSchemesCta')}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </Link>
              </div>
            </Reveal>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {workspaceCards.map((item, index) => {
                const Icon = item.icon
                const hoverId = `ws-${item.step}`
                return (
                  <Reveal key={item.title} delayMs={index * 85}>
                    <Link
                      to={item.to}
                      onClick={() => playUiSound('tab')}
                      className="group block h-full"
                    >
                      <Card
                        interactive
                        spotlight
                        tilt
                        onMouseEnter={() => triggerCardHover(hoverId)}
                        className="flex h-full flex-col justify-between bg-bg-surface p-2 sm:p-3"
                      >
                        <CardHeader className="relative z-10 space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div
                              className={`flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${item.iconWrap}`}
                            >
                              <Icon className="h-6 w-6" aria-hidden="true" />
                            </div>
                            <Badge tone={item.badgeTone}>{item.step}</Badge>
                          </div>
                          <h3 className="text-xl font-semibold text-ink-primary transition-colors group-hover:text-accent-primary">
                            <TypewriterText
                              mode="hover"
                              speedMs={18}
                              triggerKey={cardHoverCounts[hoverId] ?? 0}
                              text={item.title}
                            />
                          </h3>
                        </CardHeader>

                        <CardContent className="relative z-10 flex flex-1 flex-col justify-between space-y-6">
                          <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                            {item.description}
                          </p>
                          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
                            <span className="text-sm font-semibold text-accent-primary">
                              {item.cta}
                            </span>
                            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-bg-subtle text-ink-secondary transition-all duration-200 group-hover:sg-brand-gradient group-hover:text-white">
                              <ArrowRight
                                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
                                aria-hidden="true"
                              />
                            </span>
                          </div>
                        </CardContent>
                      </Card>
                    </Link>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>

        {/* SECTION 3: Scroll-Synced 3-Step Pipeline */}
        <section
          ref={pipelineSectionRef}
          id="safety-pipeline"
          className={cn(
            'relative border-t border-border-subtle py-20 lg:py-28',
            isDark ? 'bg-bg-subtle/35' : 'bg-bg-subtle/60',
          )}
        >
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <Reveal>
              <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
                <div className="space-y-3">
                  <Badge tone="accent" className="w-fit px-3.5 py-1 text-xs sm:text-sm">
                    {t('landing.pipelineBadge')}
                  </Badge>
                  <h2 className="text-3xl font-bold tracking-tight text-ink-primary sm:text-4xl">
                    {t('landing.pipelineHeading')}
                  </h2>
                  <p className="max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
                    {t('landing.pipelineSubheading')}
                  </p>
                </div>

                {/* Live step indicator track */}
                <div className="flex items-center gap-2 rounded-full border border-border-subtle bg-bg-surface px-3 py-1.5 shadow-xs">
                  {pipelineCards.map((s, idx) => (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => {
                        playUiSound('tab')
                        setActivePipelineStep(idx)
                      }}
                      className={cn(
                        'rounded-full px-3 py-1 text-xs font-semibold transition-all duration-200',
                        activePipelineStep === idx
                          ? 'sg-pinky-purple text-white shadow-xs'
                          : 'text-ink-muted hover:text-ink-primary',
                      )}
                    >
                      {s.step}
                    </button>
                  ))}
                </div>
              </div>
            </Reveal>

            <div className="relative grid grid-cols-1 gap-6 md:grid-cols-3">
              {pipelineCards.map((step, index) => {
                const Icon = step.icon
                const isActive = activePipelineStep === index
                const hoverId = `pipe-${step.step}`
                return (
                  <Reveal key={step.title} delayMs={index * 95}>
                    <Card
                      interactive
                      spotlight
                      tilt
                      onMouseEnter={() => {
                        setActivePipelineStep(index)
                        triggerCardHover(hoverId)
                      }}
                      onClick={() => {
                        playUiSound('click')
                        setActivePipelineStep(index)
                      }}
                      className={cn(
                        'flex h-full cursor-pointer flex-col justify-between p-2 transition-all duration-300',
                        isActive && 'border-accent-primary/60 shadow-lg ring-1 ring-purple-500/20',
                      )}
                    >
                      <CardHeader className="relative z-10 space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 hover:scale-110 ${step.iconWrap}`}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <Badge tone={step.badgeTone}>{step.step}</Badge>
                        </div>
                        <h3 className="text-lg font-semibold text-ink-primary">
                          <TypewriterText
                            mode="hover"
                            speedMs={18}
                            triggerKey={cardHoverCounts[hoverId] ?? 0}
                            text={step.title}
                          />
                        </h3>
                      </CardHeader>
                      <CardContent className="relative z-10 text-sm leading-relaxed text-ink-secondary sm:text-base">
                        {step.description}
                      </CardContent>
                    </Card>
                  </Reveal>
                )
              })}
            </div>

            <Reveal delayMs={120}>
              <Card
                elevated
                spotlight
                className="relative overflow-hidden border-border-strong bg-bg-surface p-7 sm:p-10"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 sg-brand-gradient"
                />
                <div className="relative z-10 flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
                  <div className="space-y-2">
                    <h3 className="text-xl font-semibold text-ink-primary sm:text-2xl">
                      {t('landing.ctaBannerTitle')}
                    </h3>
                    <p className="text-sm text-ink-secondary sm:text-base">
                      {t('landing.ctaBannerDesc')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <Link to="/assistant">
                      <Button variant="primary" size="lg" className="h-12 px-6 text-base">
                        <span>{t('hero.primaryCta')}</span>
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </Link>
                    <Link to="/schemes">
                      <Button variant="outline" size="lg" className="h-12 px-6 text-base">
                        <span>{t('hero.browseSchemesCta')}</span>
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            </Reveal>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
