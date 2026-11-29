import * as React from 'react'
import { ArrowRight, BookOpen, CheckCircle2, FileSearch, Lock, Scale, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, CardContent, CardHeader, Reveal } from '@/components/ui'

const HOW_TO_USE_STEPS = [
  {
    icon: CheckCircle2,
    title: '1. Enter simple study & family details',
    description:
      'Fill in your state, category, course level, marks, and annual family income in the profile panel or reply when the assistant asks a quick follow-up question.',
  },
  {
    icon: Scale,
    title: '2. Automatic check against official rules',
    description:
      'Behind the scenes, SchemeGuide compares your details with verified conditions from Ministry guidelines—never guessing when rules are missing or unconfirmed.',
  },
  {
    icon: FileSearch,
    title: '3. Review the proof and required documents',
    description:
      'Every result explains why a condition passed or failed, lists required documents, and lets you open the exact official PDF page before applying on the portal.',
  },
] as const

const PRIVACY_PROMISES = [
  {
    icon: Lock,
    title: 'Nothing Is Stored',
    text: 'No login, no roll number, no email, and no cookies. Your eligibility details stay only in this open browser tab and disappear when you refresh or start a new case.',
  },
  {
    icon: ShieldCheck,
    title: 'Honest When Rules Are Unclear',
    text: 'If a scholarship guideline is outdated or not yet verified for the current year, SchemeGuide marks it Uncertain instead of giving a false Yes or No.',
  },
  {
    icon: BookOpen,
    title: 'Always Linked to Official Sources',
    text: 'Every answer points back to official government documents and reminds you to confirm final dates and forms on scholarships.gov.in.',
  },
] as const

export default function AboutPage(): React.ReactElement {
  const { t } = useTranslation()

  return (
    <div className="mx-auto w-full max-w-5xl space-y-10 px-4 py-6 sm:px-6 lg:py-8">
      <Reveal>
        <div className="space-y-2.5 border-b border-border-subtle pb-6">
          <Badge tone="accent" className="px-3 py-1 text-xs sm:text-sm">
            {t('landing.pipelineBadge')}
          </Badge>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
            {t('about.title')}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-ink-secondary sm:text-base">
            {t('landing.pipelineSubheading')}
          </p>
        </div>
      </Reveal>

      {/* How to use */}
      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted sm:text-sm">
          {t('landing.pipelineHeading')}
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {HOW_TO_USE_STEPS.map((step, index) => {
            const Icon = step.icon
            return (
              <Reveal key={step.title} delayMs={index * 90}>
                <Card interactive className="h-full">
                  <CardHeader>
                    <div className="mb-1.5 flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-ink-primary">{step.title}</h3>
                  </CardHeader>
                  <CardContent className="text-sm leading-relaxed text-ink-secondary">
                    {step.description}
                  </CardContent>
                </Card>
              </Reveal>
            )
          })}
        </div>
      </section>

      {/* Safety & Privacy */}
      <section className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted sm:text-sm">
          {t('about.safetyTitle')}
        </h2>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
          {PRIVACY_PROMISES.map((item, index) => {
            const Icon = item.icon
            return (
              <Reveal key={item.title} delayMs={index * 90}>
                <Card interactive className="h-full space-y-2.5 p-6">
                  <div className="flex items-center gap-2.5 text-base font-semibold text-ink-primary">
                    <Icon className="h-5 w-5 shrink-0 text-status-eligible" aria-hidden="true" />
                    <span>{item.title}</span>
                  </div>
                  <p className="text-sm leading-relaxed text-ink-secondary">{item.text}</p>
                </Card>
              </Reveal>
            )
          })}
        </div>
      </section>

      <Reveal delayMs={120}>
        <Card
          elevated
          className="flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center sm:p-8"
        >
          <div className="space-y-1.5">
            <h3 className="text-lg font-semibold text-ink-primary sm:text-xl">
              {t('landing.ctaBannerTitle')}
            </h3>
            <p className="text-sm text-ink-secondary sm:text-base">
              {t('landing.ctaBannerDesc')}
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/assistant">
              <Button variant="primary" size="lg">
                <span>{t('hero.primaryCta')}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <Link to="/schemes">
              <Button variant="outline" size="lg">
                {t('hero.browseSchemesCta')}
              </Button>
            </Link>
          </div>
        </Card>
      </Reveal>
    </div>
  )
}
