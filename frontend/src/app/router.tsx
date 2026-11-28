import * as React from 'react'
import { Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui'
import LandingPage from '@/pages/LandingPage'

const ChatPage = React.lazy(() => import('@/pages/ChatPage'))
const SchemesPage = React.lazy(() => import('@/pages/SchemesPage'))
const SchemeDetailPage = React.lazy(() => import('@/pages/SchemeDetailPage'))
const TraceDashboardPage = React.lazy(() => import('@/pages/TraceDashboardPage'))
const TraceDetailPage = React.lazy(() => import('@/pages/TraceDetailPage'))
const EvaluationPage = React.lazy(() => import('@/pages/EvaluationPage'))
const AboutPage = React.lazy(() => import('@/pages/AboutPage'))
const NotFoundPage = React.lazy(() => import('@/pages/NotFoundPage'))

function PageFallback(): React.ReactElement {
  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 px-4 py-6 sm:px-6">
      <Skeleton className="h-8 w-52" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  )
}

function WorkspaceRoutes(): React.ReactElement {
  return (
    <AppShell>
      <React.Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/assistant" element={<ChatPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/schemes" element={<SchemesPage />} />
          <Route path="/schemes/:schemeId" element={<SchemeDetailPage />} />
          <Route path="/trace" element={<TraceDashboardPage />} />
          <Route path="/trace/:traceId" element={<TraceDetailPage />} />
          <Route path="/eval" element={<EvaluationPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </React.Suspense>
    </AppShell>
  )
}

export function AppRouter(): React.ReactElement {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/*" element={<WorkspaceRoutes />} />
    </Routes>
  )
}
