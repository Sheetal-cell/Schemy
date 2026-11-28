import * as React from 'react'
import { ArrowLeft, Compass } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, EmptyState } from '@/components/ui'

export default function NotFoundPage(): React.ReactElement {
  const { t } = useTranslation()

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-16 sm:px-6">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title={t('notFound.title')}
        description={t('notFound.description')}
        action={
          <div className="flex flex-wrap justify-center gap-2.5">
            <Link to="/assistant">
              <Button variant="primary">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>{t('notFound.goHome')}</span>
              </Button>
            </Link>
            <Link to="/">
              <Button variant="outline">{t('app.name')}</Button>
            </Link>
          </div>
        }
      />
    </div>
  )
}
