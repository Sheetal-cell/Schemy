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
import { LanguageSelector } from '@/components/shared/LanguageSelector'
import { Badge, Button, Card, CardContent, CardHeader, Reveal } from '@/components/ui'
import { AnimatedGraphVisual } from '@/features/landing'

export default function LandingPage(): React.ReactElement {
  const { t } = useTranslation()

  const workspaceCards = [
    {
      to: '/assistant',
      step: '01 · Helper',
      icon: MessageSquareText,
      title: t('landing.cardChatTitle'),
      description: t('landing.cardChatDesc'),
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
      to: '/assistant',
      step: '03 · PDF Proof',
      icon: FileSearch,
      title: t('landing.cardEvidenceTitle'),
      description: t('landing.cardEvidenceDesc'),
      iconWrap: 'bg-accent-blueSoft text-accent-blue',
      badgeTone: 'blue' as const,
      cta: t('landing.openTool'),
    },
    {
      to: '/trace',
      step: '04 · Quality',
      icon: Activity,
      title: t('landing.cardObservabilityTitle'),
      description: t('landing.cardObservabilityDesc'),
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
        'In the background, SchemeGuide looks up real government scholarship PDFs and checks exact eligibility conditions—if a rule is not yet confirmed, it tells you honestly.',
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
    const el = document.getElementById('workspace-tools')
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-bg-canvas text-ink-primary">
      {/* Landing Header with Logo + Restored Navigation Sections */}
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3 focus-visible:outline-none">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl sg-pinky-purple text-white shadow-xs transition-transform duration-200 hover:scale-105">
              <FileCheck2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-ink-primary sm:text-xl">
              {t('app.name')}
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="hidden items-center gap-7 text-sm font-medium text-ink-secondary md:flex"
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

          <div className="flex items-center gap-2.5">
            <LanguageSelector compact />
            <Link to="/assistant">
              <Button variant="primary" size="sm" className="px-4">
                <span>{t('landing.enterApp')}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1: Full-Viewport Hero */}
        <section className="relative flex min-h-[calc(100vh-4rem)] flex-col justify-between overflow-hidden border-b border-border-subtle sg-hero-gradient">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-16 h-80 w-80 rounded-full bg-purple-500/15 blur-3xl sg-animate-float-slow"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-1/3 top-10 h-64 w-64 rounded-full bg-pink-500/10 blur-3xl sg-animate-float-alt"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-20 bottom-12 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl sg-animate-float-alt"
          />

          <div className="mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
            <div className="grid w-full grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-12">
              {/* Left Hero Column */}
              <div className="space-y-7 lg:col-span-6 sg-animate-fade-up">
                <Badge tone="accent" className="w-fit px-3.5 py-1 text-xs sm:text-sm">
                  {t('hero.eyebrow')}
                </Badge>

                <h1 className="text-4xl font-bold tracking-tight text-ink-primary sm:text-5xl lg:text-[3.75rem] lg:leading-[1.06]">
                  {t('hero.headline')}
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

              {/* Right Animated Graph Visual */}
              <div className="lg:col-span-6 sg-animate-fade-up">
                <AnimatedGraphVisual />
              </div>
            </div>
          </div>

          {/* Bottom scroll cue */}
          <div className="mx-auto flex w-full max-w-7xl justify-center px-4 pb-7 sm:px-6">
            <button
              type="button"
              onClick={scrollToTools}
              className="inline-flex items-center gap-2 rounded-full border border-border-strong bg-bg-surface/95 px-5 py-2 text-xs font-medium text-ink-secondary shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-primary/40 hover:text-accent-primary hover:shadow-sm sm:text-sm"
            >
              <span>{t('landing.scrollCue')}</span>
              <ArrowDown className="h-4 w-4 animate-bounce" aria-hidden="true" />
            </button>
          </div>
        </section>

        {/* SECTION 2: What You Can Do — Polished Proper Cards */}
        <section
          id="workspace-tools"
          className="flex min-h-[85vh] items-center bg-bg-canvas py-20 lg:py-28"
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
                return (
                  <Reveal key={item.title} delayMs={index * 85}>
                    <Link to={item.to} className="group block h-full">
                      <Card
                        interactive
                        className="flex h-full flex-col justify-between bg-bg-surface p-2 sm:p-3"
                      >
                        <CardHeader className="space-y-4">
                          <div className="flex items-center justify-between gap-3">
                            <div
                              className={`flex h-12 w-12 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110 ${item.iconWrap}`}
                            >
                              <Icon className="h-6 w-6" aria-hidden="true" />
                            </div>
                            <Badge tone={item.badgeTone}>{item.step}</Badge>
                          </div>
                          <h3 className="text-xl font-semibold text-ink-primary transition-colors group-hover:text-accent-primary">
                            {item.title}
                          </h3>
                        </CardHeader>

                        <CardContent className="flex flex-1 flex-col justify-between space-y-6">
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

        {/* SECTION 3: How to Use & How It Works — Polished Step Cards */}
        <section
          id="safety-pipeline"
          className="border-t border-border-subtle bg-bg-subtle/45 py-20 lg:py-28"
        >
          <div className="mx-auto w-full max-w-7xl space-y-12 px-4 sm:px-6 lg:px-8">
            <Reveal>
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
            </Reveal>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {pipelineCards.map((step, index) => {
                const Icon = step.icon
                return (
                  <Reveal key={step.title} delayMs={index * 95}>
                    <Card interactive className="flex h-full flex-col justify-between p-2">
                      <CardHeader className="space-y-4">
                        <div className="flex items-center justify-between gap-2">
                          <div
                            className={`flex h-11 w-11 items-center justify-center rounded-xl transition-transform duration-300 hover:scale-110 ${step.iconWrap}`}
                          >
                            <Icon className="h-5 w-5" aria-hidden="true" />
                          </div>
                          <Badge tone={step.badgeTone}>{step.step}</Badge>
                        </div>
                        <h3 className="text-lg font-semibold text-ink-primary">{step.title}</h3>
                      </CardHeader>
                      <CardContent className="text-sm leading-relaxed text-ink-secondary sm:text-base">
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
                className="relative overflow-hidden border-purple-200/80 bg-bg-surface p-7 sm:p-10"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-1 sg-brand-gradient"
                />
                <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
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
