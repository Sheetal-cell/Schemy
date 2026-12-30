import * as React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { Skeleton } from '@/components/ui'
import LandingPage from '@/pages/LandingPage'
import { IS_NO_LLM_DEMO } from '@/utils/constants'

const ChatPage = React.lazy(() => import('@/pages/ChatPage'))
const PdfReviewPage = React.lazy(() => import('@/pages/PdfReviewPage'))
const SchemesPage = React.lazy(() => import('@/pages/SchemesPage'))
const SchemeDetailPage = React.lazy(() => import('@/pages/SchemeDetailPage'))
const TraceDashboardPage = React.lazy(() => import('@/pages/TraceDashboardPage'))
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
          <Route path="/eligibility" element={<ChatPage />} />
          <Route path="/chat" element={IS_NO_LLM_DEMO ? <Navigate to="/assistant" replace /> : <ChatPage />} />
          <Route path="/pdf" element={IS_NO_LLM_DEMO ? <Navigate to="/assistant" replace /> : <PdfReviewPage />} />
          <Route path="/schemes" element={<SchemesPage />} />
          <Route path="/schemes/:schemeId" element={<SchemeDetailPage />} />
          <Route path="/trace" element={<TraceDashboardPage />} />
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
