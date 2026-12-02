import * as React from 'react'
import { ExternalLink, FileCheck2, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { OFFICIAL_PORTAL_URL, REPOSITORY_URL } from '@/utils/constants'

interface DeveloperProfile {
  readonly id: string
  readonly name: string
  readonly username: string
  readonly initials: string
  readonly githubUrl: string
  readonly avatarUrl: string
}

function GithubIcon({ className }: { className?: string }): React.ReactElement {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z" />
    </svg>
  )
}

const TEAM_GITHUB_PROFILES: readonly DeveloperProfile[] = [
  {
    id: 'shreyaushi-Das',
    name: 'Shreyaushi Das',
    username: 'shreyaushi-Das',
    initials: 'SD',
    githubUrl: 'https://github.com/shreyaushi-Das',
    avatarUrl: 'https://avatars.githubusercontent.com/u/185457484?v=4',
  },
  {
    id: 'Prasanjit7485',
    name: 'Prasanjit Mishra',
    username: 'Prasanjit7485',
    initials: 'PM',
    githubUrl: 'https://github.com/Prasanjit7485',
    avatarUrl: 'https://avatars.githubusercontent.com/u/185937778?v=4',
  },
  {
    id: 'Sheetal-cell',
    name: 'Sheetal Bajaj',
    username: 'Sheetal-cell',
    initials: 'SB',
    githubUrl: 'https://github.com/Sheetal-cell',
    avatarUrl: 'https://avatars.githubusercontent.com/u/183822317?v=4',
  },
  {
    id: 'roychowdhury-arghya',
    name: 'Arghya Roy Chowdhury',
    username: 'roychowdhury-arghya',
    initials: 'AR',
    githubUrl: 'https://github.com/roychowdhury-arghya',
    avatarUrl: 'https://avatars.githubusercontent.com/u/183939897?v=4',
  },
]

function DeveloperProfileLink({ person }: { person: DeveloperProfile }): React.ReactElement {
  const [imgFailed, setImgFailed] = React.useState(false)

  return (
    <a
      href={person.githubUrl}
      target="_blank"
      rel="noreferrer"
      aria-label={`${person.name} (@${person.username}) GitHub profile`}
      title={`${person.name} (@${person.username}) · GitHub`}
      className="group relative inline-flex max-w-full items-center gap-2 rounded-full border border-border-subtle bg-bg-canvas p-1 pr-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-primary/40 hover:shadow-xs"
    >
      {!imgFailed ? (
        <img
          src={person.avatarUrl}
          alt={person.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="h-8 w-8 shrink-0 rounded-full border border-border-subtle object-cover"
        />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full sg-pinky-purple text-xs font-semibold text-white">
          {person.initials}
        </span>
      )}
      <span className="truncate text-xs font-medium text-ink-primary transition-colors group-hover:text-accent-primary">
        {person.name}
      </span>
      <GithubIcon className="h-3.5 w-3.5 shrink-0 text-ink-secondary transition-colors group-hover:text-accent-primary" />
    </a>
  )
}

export function Footer(): React.ReactElement {
  const { t } = useTranslation()

  return (
    <footer className="relative z-10 mt-auto border-t border-border-subtle bg-bg-surface px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-12">
          {/* Identity & Disclaimer */}
          <div className="space-y-4 lg:col-span-5">
            <Link to="/" className="inline-flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl sg-pinky-purple text-white shadow-xs">
                <FileCheck2 className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-base font-semibold tracking-tight text-ink-primary">
                {t('app.name')}
              </span>
            </Link>
            <p className="max-w-md text-sm leading-relaxed text-ink-secondary">
              {t('footer.description')}
            </p>
            <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-bg-canvas p-3.5 text-xs leading-relaxed text-ink-secondary">
              <ShieldCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-accent-primary"
                aria-hidden="true"
              />
              <div className="space-y-0.5">
                <p className="font-medium text-ink-primary">{t('footer.disclaimer')}</p>
                <p className="text-ink-muted">{t('footer.privacy')}</p>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t('footer.navigation')}
            </h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <Link to="/assistant" className="hover:text-accent-primary">
                  {t('nav.chat')}
                </Link>
              </li>
              <li>
                <Link to="/pdf" className="hover:text-accent-primary">
                  {t('nav.pdfReview')}
                </Link>
              </li>
              <li>
                <Link to="/schemes" className="hover:text-accent-primary">
                  {t('nav.schemes')}
                </Link>
              </li>
              <li>
                <Link to="/trace" className="hover:text-accent-primary">
                  {t('nav.traces')}
                </Link>
              </li>
              <li>
                <Link to="/eval" className="hover:text-accent-primary">
                  {t('nav.eval')}
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-accent-primary">
                  {t('nav.about')}
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Resources */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              {t('footer.resources')}
            </h3>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <a
                  href={OFFICIAL_PORTAL_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-accent-primary"
                >
                  National Portal
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={REPOSITORY_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 hover:text-accent-primary"
                >
                  GitHub Repo
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>

          {/* Team Photos + GitHub Links Only (Upper Section) */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Meet the Developers
            </h3>
            <div className="flex flex-wrap items-center gap-2.5">
              {TEAM_GITHUB_PROFILES.map((person) => (
                <DeveloperProfileLink key={person.id} person={person} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
