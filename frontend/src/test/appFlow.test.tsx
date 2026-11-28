import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '@/app/App'
import { AppProviders } from '@/app/providers'
import { useChatStore } from '@/store/chatStore'
import { DEMO_ELIGIBLE_PROFILE, useProfileStore } from '@/store/profileStore'
import { useUiStore } from '@/store/uiStore'

describe('SchemeGuide Landing Page, Workspace Tools, SSE & Evidence Flow', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    useChatStore.getState().resetConversation()
    useProfileStore.getState().resetProfile()
    useUiStore.getState().setLanguage('en')
    useUiStore.getState().setEvidenceOpen(false)
  })

  it('renders dedicated landing page at / without sidebar, then enters workspace on CTA click', async () => {
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(screen.getByText('Every Student Deserves a Chance.')).toBeInTheDocument()
    expect(screen.getByText(/How Your Eligibility Check Works/i)).toBeInTheDocument()
    expect(screen.getByText(/Simple ways to find the right scholarship/i)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /Find Scholarships/i }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /See How It Works/i })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: /Primary navigation/i })).not.toBeInTheDocument()

    // Switch language to Hindi on landing page
    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }))
    expect(screen.getByText('हर छात्र को अवसर मिलना चाहिए।')).toBeInTheDocument()

    // Switch back to English and click into tools workspace
    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    fireEvent.click(screen.getAllByRole('button', { name: /Find Scholarships/i })[0])

    await waitFor(() => {
      expect(screen.getByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument()
      expect(screen.getByPlaceholderText(/Ask about scholarship eligibility/i)).toBeInTheDocument()
    })
  })

  it('navigates across Schemes, Traces, Evaluation, About, and Not Found routes inside workspace', async () => {
    window.history.pushState({}, '', '/assistant')
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const primaryNav = within(
      await screen.findByRole('navigation', { name: /Primary navigation/i }),
    )

    fireEvent.click(primaryNav.getByRole('link', { name: /Schemes Browser/i }))
    await waitFor(() => {
      expect(screen.getByText(/Scholarship Schemes & Official Sources/i)).toBeInTheDocument()
    })

    fireEvent.click(primaryNav.getByRole('link', { name: /Trace Dashboard/i }))
    await waitFor(() => {
      expect(screen.getByText(/Trace Observability Dashboard/i)).toBeInTheDocument()
    })

    fireEvent.click(primaryNav.getByRole('link', { name: /Evaluation/i }))
    await waitFor(() => {
      expect(screen.getByText(/Evaluation & Safety Benchmarks/i)).toBeInTheDocument()
    })

    fireEvent.click(primaryNav.getByRole('link', { name: /How It Works/i }))
    await waitFor(() => {
      expect(screen.getByText(/Three simple steps from question to answer/i)).toBeInTheDocument()
    })
  })

  it('streams a mock eligibility verdict at /assistant and opens citation evidence drawer', async () => {
    window.history.pushState({}, '', '/assistant')
    useProfileStore.getState().patchProfile(DEMO_ELIGIBLE_PROFILE)

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const composer = await screen.findByPlaceholderText(/Ask about scholarship eligibility/i)
    fireEvent.change(composer, { target: { value: 'Am I eligible for CSSS?' } })
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }))

    await waitFor(
      () => {
        expect(
          screen.getByText(/PM-USP Central Sector Scheme of Scholarship \(Fixture Demo\)/i),
        ).toBeInTheDocument()
      },
      { timeout: 3000 },
    )

    const citationButtons = await waitFor(
      () => screen.getAllByRole('button', { name: /Open citation 1/i }),
      { timeout: 3000 },
    )
    fireEvent.click(citationButtons[0])

    await waitFor(() => {
      expect(screen.getAllByText(/Verbatim Quotation/i).length).toBeGreaterThan(0)
    })
  })

  it('toggles sidebar collapse without showing collapsed logo and keeps New Case removed', async () => {
    window.history.pushState({}, '', '/assistant')
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(screen.queryByRole('button', { name: /New Case/i })).not.toBeInTheDocument()

    const collapseBtn = await screen.findByRole('button', { name: /Collapse sidebar/i })
    fireEvent.click(collapseBtn)

    const expandBtn = screen.getByRole('button', { name: /Expand sidebar/i })
    expect(expandBtn).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('SchemeGuide')

    fireEvent.click(expandBtn)
    expect(screen.getByRole('button', { name: /Collapse sidebar/i })).toBeInTheDocument()
  })

  it('renders NotFoundPage for unknown routes', async () => {
    window.history.pushState({}, '', '/non-existent-route')
    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    await waitFor(() => {
      expect(screen.getByText(/Page not found/i)).toBeInTheDocument()
    })
  })
})
