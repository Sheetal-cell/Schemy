import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App'
import { AppProviders } from '@/app/providers'
import { queryClient } from '@/app/queryClient'
import { useChatStore } from '@/store/chatStore'
import { usePdfStore } from '@/store/pdfStore'
import { SAMPLE_FAMILIES, useProfileStore } from '@/store/profileStore'
import { useUiStore } from '@/store/uiStore'

function createSseStream(events: Array<{ event: string; data: unknown }>): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder()
  const payload = events
    .map((item) => `event: ${item.event}\ndata: ${JSON.stringify(item.data)}\n\n`)
    .join('')
  return new ReadableStream({
    start(controller) {
      controller.enqueue(encoder.encode(payload))
      controller.close()
    },
  })
}

describe('SchemeGuide Integrated Frontend Journeys', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/')
    sessionStorage.clear()
    queryClient.clear()
    useChatStore.getState().resetConversation()
    usePdfStore.getState().resetPdfWorkflow()
    useProfileStore.getState().resetProfile()
    useUiStore.getState().setLanguage('en')
    useUiStore.getState().setThemeMode('dark')
    useUiStore.getState().setEvidenceOpen(false)
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders dedicated landing page at / without sidebar, then enters workspace on CTA click', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok', db: 'ok', models_loaded: false, corpus_version: null, mock_mode: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(screen.getByText('Every Student Deserves a Chance.')).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: /Primary navigation/i })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }))
    expect(screen.getByText('हर छात्र को अवसर मिलना चाहिए।')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'EN' }))
    fireEvent.click(screen.getAllByRole('button', { name: /Find Scholarships/i })[0])

    await waitFor(() => {
      expect(screen.getByRole('navigation', { name: /Primary navigation/i })).toBeInTheDocument()
      expect(screen.getByPlaceholderText(/Ask about scholarship eligibility/i)).toBeInTheDocument()
    })
  })

  it('streams real backend SSE chat response, renders verdict + citation, and resets on New Case', async () => {
    window.history.pushState({}, '', '/assistant')
    useProfileStore.getState().loadSampleFamily(SAMPLE_FAMILIES[0].id)

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/chat/stream')) {
        return new Response(
          createSseStream([
            { event: 'meta', data: { trace_id: 'trace-123', mode: 'ELIGIBILITY', lang: 'en' } },
            {
              event: 'verdicts',
              data: {
                verdicts: [
                  {
                    scheme_id: 'csss_college_university_guidelines',
                    scheme_name: 'PM-USP CSSS',
                    authority: 'Ministry of Education',
                    verdict: 'ELIGIBLE',
                    rules_verified: true,
                    conditions: [
                      {
                        condition_id: 'family_income_up_to_4_5_lakh',
                        label: 'family_income_up_to_4_5_lakh',
                        status: 'PASS',
                        required: '<= 450000',
                        user_value: 400000,
                        citation_id: 'c1',
                        source_chunk_id: 'csss:p2:c1',
                      },
                    ],
                    missing_slots: [],
                    required_documents: ['Income certificate'],
                    official_url: 'https://scholarships.gov.in/',
                  },
                ],
              },
            },
            { event: 'token', data: { delta: 'Verified eligible [1].' } },
            {
              event: 'citations',
              data: {
                citations: [
                  {
                    citation_id: 'c1',
                    source_chunk_id: 'csss:p2:c1',
                    title: 'CSSS Guidelines',
                    page: 2,
                    url: 'https://scholarships.gov.in/',
                  },
                ],
              },
            },
            {
              event: 'final',
              data: {
                trace_id: 'trace-123',
                mode: 'ELIGIBILITY',
                lang: 'en',
                answer_text: 'Verified eligible [1].',
                verdicts: [
                  {
                    scheme_id: 'csss_college_university_guidelines',
                    scheme_name: 'PM-USP CSSS',
                    authority: 'Ministry of Education',
                    verdict: 'ELIGIBLE',
                    rules_verified: true,
                    conditions: [
                      {
                        condition_id: 'family_income_up_to_4_5_lakh',
                        label: 'family_income_up_to_4_5_lakh',
                        status: 'PASS',
                        required: '<= 450000',
                        user_value: 400000,
                        citation_id: 'c1',
                        source_chunk_id: 'csss:p2:c1',
                      },
                    ],
                    missing_slots: [],
                    required_documents: ['Income certificate'],
                    official_url: 'https://scholarships.gov.in/',
                  },
                ],
                citations: [
                  {
                    citation_id: 'c1',
                    source_chunk_id: 'csss:p2:c1',
                    title: 'CSSS Guidelines',
                    page: 2,
                    url: 'https://scholarships.gov.in/',
                  },
                ],
                disclaimer: 'This is informational. Confirm on the official site.',
                usage: {
                  prompt_tokens: 120,
                  completion_tokens: 24,
                  latency_ms: 240,
                  ttft_ms: 80,
                  est_cost_usd: 0,
                },
              },
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
        )
      }
      if (url.includes('/citations/csss%3Ap2%3Ac1')) {
        return new Response(
          JSON.stringify({
            chunk_id: 'csss:p2:c1',
            source_id: 'csss_college_university_guidelines',
            scheme_name: 'PM-USP CSSS',
            authority: 'Ministry of Education',
            filename: 'csss.pdf',
            page_number: 2,
            section_title: 'Eligibility',
            section_path: ['Eligibility'],
            review_status: 'review_required',
            document_year_or_period: '2022-23 onwards',
            source_url: 'https://scholarships.gov.in/',
            source_page_url: 'https://scholarships.gov.in/',
            pdf_url: '/api/v1/documents/csss_college_university_guidelines/pdf',
            page_reference: 'csss.pdf — page 2',
            text: 'Annual family income shall not exceed Rs. 4.5 lakh.',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ status: 'ok', db: 'ok', models_loaded: false, corpus_version: null, mock_mode: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const composer = await screen.findByPlaceholderText(/Ask about scholarship eligibility/i)
    fireEvent.change(composer, { target: { value: 'Am I eligible for CSSS?' } })
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }))

    await waitFor(() => {
      expect(screen.getByText('PM-USP CSSS')).toBeInTheDocument()
      expect(screen.getByText(/Annual Family Income Up to ₹4,50,000/i)).toBeInTheDocument()
    })

    expect(fetchMock).toHaveBeenCalled()

    // Reset via New Case button
    fireEvent.click(screen.getByRole('button', { name: /New Case/i }))
    await waitFor(() => {
      expect(screen.queryByText('PM-USP CSSS')).not.toBeInTheDocument()
    })
  })

  it('shows honest backend connection error when /api/v1/documents fails (no silent fake fallback)', async () => {
    window.history.pushState({}, '', '/assistant')
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'))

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
      expect(screen.getByText(/Unable to load official documents/i)).toBeInTheDocument()
    })
  })

  it('toggles sidebar collapse without duplicating brand', async () => {
    window.history.pushState({}, '', '/assistant')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ authenticated: false, login_available: false, user: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const collapseBtn = await screen.findByRole('button', { name: /Collapse sidebar/i })
    fireEvent.click(collapseBtn)

    const expandBtn = screen.getByRole('button', { name: /Expand sidebar/i })
    expect(expandBtn).toBeInTheDocument()
    expect(screen.getByRole('banner')).toHaveTextContent('Schemy')

    fireEvent.click(expandBtn)
    expect(screen.getByRole('button', { name: /Collapse sidebar/i })).toBeInTheDocument()
  })

  it('prompts Google sign-in when unauthenticated on /pdf and executes 5-step PDF workflow when authenticated', async () => {
    window.history.pushState({}, '', '/pdf')

    let authed = false
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      const method = (init?.method ?? 'GET').toUpperCase()

      if (url.endsWith('/auth/me')) {
        return new Response(
          JSON.stringify(
            authed
              ? {
                authenticated: true,
                login_available: true,
                user: {
                  sub: 'user-1',
                  email: 'student@example.com',
                  name: 'Test Student',
                  picture: null,
                },
              }
              : { authenticated: false, login_available: false, user: null },
          ),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.endsWith('/pdf-sessions') && method === 'POST') {
        return new Response(
          JSON.stringify({
            session_id: 'pdf-sess-1',
            filename: 'scholarship.pdf',
            page_count: 3,
            extracted_text_chars: 1200,
            max_file_size_bytes: 15 * 1024 * 1024,
            max_pages: 100,
            expires_after_seconds: 1800,
            security_scan: { has_warnings: false, warnings: [] },
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.endsWith('/pdf-sessions/pdf-sess-1/draft') && method === 'POST') {
        return new Response(
          JSON.stringify({
            stage: 'questions',
            question: 'What is the income limit?',
            draft_claims: [
              {
                claim_id: 'claim-1',
                text: 'Annual income limit is Rs. 4.5 lakh.',
                citation: { page: 2, quote: 'Annual income limit is Rs. 4.5 lakh.' },
              },
            ],
            missing_questions: [{ id: 'q1', question: 'What is your family income?' }],
            security_warnings: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.endsWith('/pdf-sessions/pdf-sess-1/verdict') && method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'DRAFT',
            outcome: 'INDETERMINATE',
            summary: 'Income appears within Rs. 4.5 lakh based on user input.',
            question: 'What is the income limit?',
            document_claims: [
              {
                claim_id: 'claim-1',
                text: 'Annual income limit is Rs. 4.5 lakh.',
                citation: { page: 2, quote: 'Annual income limit is Rs. 4.5 lakh.' },
              },
            ],
            user_provided_information: [
              { question_id: 'q1', question: 'What is your family income?', answer: '350000' },
            ],
            assumptions: [],
            missing_information: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.endsWith('/pdf-sessions/pdf-sess-1/verify') && method === 'POST') {
        return new Response(
          JSON.stringify({
            status: 'Verified',
            verified_claims: 1,
            total_claims: 1,
            claims: [
              {
                claim_id: 'claim-1',
                claim: 'Annual income limit is Rs. 4.5 lakh.',
                citation_page: 2,
                quoted_text: 'Annual income limit is Rs. 4.5 lakh.',
                status: 'Verified',
                reason: 'Exact quote matched on page 2',
              },
            ],
            user_provided_information: [
              { question_id: 'q1', answer: '350000', status: 'USER_SUPPLIED_UNVERIFIED' },
            ],
            verified_by: 'separate_verifier_call',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (url.endsWith('/pdf-sessions/pdf-sess-1') && method === 'DELETE') {
        return new Response(null, { status: 204 })
      }

      return new Response(JSON.stringify({ status: 'ok', db: 'ok', models_loaded: false, corpus_version: null, mock_mode: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    const { unmount } = render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(
      await screen.findByText(/Sign in with Google for Ephemeral PDF Review/i),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Sign in with Google/i })).toBeDisabled()

    unmount()
    queryClient.clear()
    authed = true

    const { container } = render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(await screen.findByText(/Welcome to Schemy/i, {}, { timeout: 4000 })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Continue/i }))
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })
    expect(await screen.findByText(/1\. Upload PDF Document/i, {}, { timeout: 4000 })).toBeInTheDocument()
    const fileInput = container.querySelector('input[type="file"]') as HTMLInputElement
    const pdfFile = new File(['%PDF-1.4 fake'], 'scholarship.pdf', { type: 'application/pdf' })
    fireEvent.change(fileInput, { target: { files: [pdfFile] } })

    fireEvent.click(await screen.findByRole('button', { name: /Upload & Start Session/i }))
    expect(await screen.findByText(/Session Active/i)).toBeInTheDocument()
    expect(screen.getByText('scholarship.pdf')).toBeInTheDocument()

    const qInput = screen.getByPlaceholderText(/What would you like to check or summarize/i)
    fireEvent.change(qInput, { target: { value: 'What is the income limit?' } })
    fireEvent.click(screen.getByRole('button', { name: /Extract Draft/i }))

    expect(await screen.findByText(/Annual income limit is Rs\. 4\.5 lakh\./i)).toBeInTheDocument()

    const answerInput = screen.getByPlaceholderText(/Type your answer/i)
    fireEvent.change(answerInput, { target: { value: '350000' } })
    fireEvent.click(screen.getByRole('button', { name: /Generate Draft Summary/i }))

    expect(
      await screen.findByText(/Income appears within Rs\. 4\.5 lakh based on user input\./i),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Verify Quotes & Pages/i }))
    expect(await screen.findByText(/1\/1 verified/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /Clear Session/i }))
    await waitFor(() => {
      expect(screen.getByText(/1\. Upload PDF Document/i)).toBeInTheDocument()
    })
  })

  it('renders trace metrics from /api/v1/traces/report and shows router-not-mounted message on 404', async () => {
    window.history.pushState({}, '', '/trace')

    let return404 = false
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/traces/report')) {
        if (return404) {
          return new Response(JSON.stringify({ detail: 'Not Found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' },
          })
        }
        return new Response(
          JSON.stringify({
            prompt_tokens: 420,
            completion_tokens: 180,
            est_cost_usd: 0.0025,
            stage_metrics: [
              { stage: 'retrieve', count: 4, p50_latency_ms: 45, p95_latency_ms: 92 },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ authenticated: false, login_available: false, user: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    const { unmount } = render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(await screen.findByText('420', {}, { timeout: 10000 })).toBeInTheDocument()
    expect(screen.getByText('retrieve')).toBeInTheDocument()

    unmount()
    queryClient.clear()
    return404 = true

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(
      await screen.findByText(/Scheduled for Future Upgrade/i, {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByText(/planned for a future update/i)).toBeInTheDocument()
  })

  it('renders single missing-info slot_request prompt in chat and submits answer for recheck', async () => {
    window.history.pushState({}, '', '/assistant')
    let callCount = 0

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/chat/stream')) {
        callCount += 1
        if (callCount === 1) {
          return new Response(
            createSseStream([
              { event: 'meta', data: { trace_id: 'trace-slot-1', mode: 'ELIGIBILITY', lang: 'en' } },
              {
                event: 'slot_request',
                data: {
                  slot: 'annual_family_income_inr',
                  question: 'What is your annual family income in INR?',
                  input_type: 'number',
                },
              },
              {
                event: 'final',
                data: {
                  mode: 'ELIGIBILITY',
                  lang: 'en',
                  answer_text: 'Please share your annual family income so I can check eligibility.',
                  verdicts: [],
                  citations: [],
                  slot_question: {
                    slot: 'annual_family_income_inr',
                    question: 'What is your annual family income in INR?',
                    input_type: 'number',
                  },
                  disclaimer: 'Verify on official portal.',
                  usage: {
                    prompt_tokens: 100,
                    completion_tokens: 40,
                    est_cost_usd: 0.0004,
                    latency_ms: 85,
                  },
                  trace_id: 'trace-slot-1',
                },
              },
            ]),
            { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
          )
        }
        return new Response(
          createSseStream([
            {
              event: 'final',
              data: {
                mode: 'ELIGIBILITY',
                lang: 'en',
                answer_text: 'Thank you. Rechecking your eligibility now.',
                verdicts: [],
                citations: [],
                disclaimer: 'Verify on official portal.',
                usage: {
                  prompt_tokens: 90,
                  completion_tokens: 30,
                  est_cost_usd: 0.0003,
                  latency_ms: 70,
                },
                trace_id: 'trace-slot-2',
              },
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
        )
      }
      return new Response(JSON.stringify({ status: 'ok', db: 'ok', models_loaded: false, corpus_version: null, mock_mode: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const composer = await screen.findByPlaceholderText(/Ask about scholarship eligibility/i)
    fireEvent.change(composer, { target: { value: 'Check my eligibility' } })
    fireEvent.click(screen.getByRole('button', { name: /^Send$/i }))

    const slotInput = await screen.findByLabelText('What is your annual family income in INR?')
    fireEvent.change(slotInput, { target: { value: '300000' } })
    fireEvent.click(screen.getByRole('button', { name: /Apply & Check/i }))

    await waitFor(() => {
      expect(callCount).toBe(2)
      expect(useProfileStore.getState().profile.annual_family_income_inr).toBe(300000)
    })
  })

  it('switches light/dark theme and sound mute toggle cleanly on landing header', () => {
    window.history.pushState({}, '', '/')
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ status: 'ok' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    )

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    // Starts in dark mode by default
    expect(document.documentElement.dataset.theme).toBe('dark')

    const lightBtn = screen.getByRole('button', { name: /^Light$/i })
    fireEvent.click(lightBtn)
    expect(document.documentElement.dataset.theme).toBe('light')

    const darkBtn = screen.getByRole('button', { name: /^Dark$/i })
    fireEvent.click(darkBtn)
    expect(document.documentElement.dataset.theme).toBe('dark')

    const soundBtn = screen.getByRole('button', { name: /UI sound effects/i })
    expect(soundBtn).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(soundBtn)
    expect(soundBtn).toHaveAttribute('aria-pressed', 'false')
  })

  it('evaluates profile directly via POST /api/v1/eligibility/evaluate and renders RuleEngine verdicts + clickable source_chunk_id citations', async () => {
    window.history.pushState({}, '', '/assistant')
    useProfileStore.getState().loadSampleFamily(SAMPLE_FAMILIES[0].id)

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/eligibility/evaluate')) {
        return new Response(
          JSON.stringify({
            verdicts: [
              {
                scheme_id: 'csss_college_university_guidelines',
                scheme_name: 'PM-USP Central Sector Scheme of Scholarship for College and University Students (CSSS)',
                authority: 'Department of Higher Education, Ministry of Education, Government of India',
                verdict: 'NOT_ELIGIBLE',
                conditions: [
                  {
                    condition_id: 'family_income_up_to_4_5_lakh',
                    label: 'family_income_up_to_4_5_lakh',
                    status: 'FAIL',
                    required: '<= 450000',
                    user_value: 600000,
                    margin: 150000,
                    citation_id: null,
                    source_chunk_id: 'csss_college_university_guidelines:p2:c1',
                  },
                ],
                missing_slots: [],
                required_documents: ['Income certificate (fresh applicants only)'],
                near_miss: 'Only one rule fails (family_income_up_to_4_5_lakh): it must be <= 450000 but is 600000, off by 150000.',
                rules_verified: true,
                rules_effective_from: '2022-04-01',
                may_be_outdated: true,
                official_url: 'https://scholarships.gov.in/All-Scholarships',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ status: 'ok', db: 'ok', models_loaded: false, corpus_version: null, mock_mode: false }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const evalBtns = await screen.findAllByRole('button', { name: /Evaluate Eligibility \(Rule Engine\)/i })
    fireEvent.click(evalBtns[0])

    expect(await screen.findByText(/Annual Family Income Up to ₹4,50,000/i)).toBeInTheDocument()
    expect(screen.getByText(/may be outdated/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Open citation 1/i })).toBeInTheDocument()
  })

  it('renders live rules and clickable citations on /schemes/:schemeId from GET /api/v1/schemes/:id', async () => {
    window.history.pushState({}, '', '/schemes/csss_college_university_guidelines')

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/documents/csss_college_university_guidelines')) {
        return new Response(
          JSON.stringify({
            source_id: 'csss_college_university_guidelines',
            scheme_name: 'PM-USP CSSS',
            authority: 'Ministry of Education',
            filename: 'csss.pdf',
            source_url: 'https://scholarships.gov.in/csss.pdf',
            source_page_url: 'https://scholarships.gov.in/',
            document_year_or_period: '2022-23 onwards',
            review_status: 'review_required',
            chunk_count: 16,
            page_count: 4,
            first_page: 1,
            last_page: 4,
            pdf_available: true,
            download_url: 'https://scholarships.gov.in/csss.pdf',
            notes: null,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/schemes/csss_college_university_guidelines')) {
        return new Response(
          JSON.stringify({
            scheme_id: 'csss_college_university_guidelines',
            name: 'PM-USP CSSS',
            authority: 'Ministry of Education',
            level: 'central',
            benefit_summary: '',
            rules_verified: false,
            official_url: 'https://scholarships.gov.in/',
            source_status: 'review_required',
            may_be_outdated: false,
            rules_effective_from: '2022-04-01',
            rules: [
              {
                condition_id: 'regular_mode',
                label: 'regular_mode',
                field: 'study_mode',
                op: 'eq',
                value: 'regular',
                source_chunk_id: 'csss_college_university_guidelines:p2:c1',
              },
            ],
            required_documents: ['Income certificate (fresh applicants only)'],
            source_doc_id: 'csss_college_university_guidelines',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ authenticated: false, login_available: false, user: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    expect(await screen.findByText(/Regular Full-Time Study Mode/i)).toBeInTheDocument()
    expect(screen.getByText(/1 deterministic rule conditions/i)).toBeInTheDocument()
    expect(screen.getByText(/Income certificate \(fresh applicants only\)/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Open citation 1/i })).toBeInTheDocument()
  })

  it('calls POST /api/v1/retrieval/search on /schemes and shows rerank vs RRF fallback status', async () => {
    window.history.pushState({}, '', '/schemes')

    let callCount = 0
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/documents')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.includes('/schemes')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.endsWith('/retrieval/search')) {
        callCount += 1
        const isFallback = callCount > 1
        return new Response(
          JSON.stringify({
            query: 'CSSS income limit',
            retrieval_method: isFallback ? 'bm25+pgvector+rrf' : 'bm25+pgvector+rrf+rerank',
            results: [
              {
                chunk_id: 'csss:p2:c1',
                source_id: 'csss_college_university_guidelines',
                scheme_name: 'PM-USP CSSS',
                authority: 'Ministry of Education',
                source_url: 'https://scholarships.gov.in/csss.pdf',
                source_page_url: 'https://scholarships.gov.in/',
                document_year_or_period: '2022-23 onwards',
                review_status: 'review_required',
                filename: 'csss.pdf',
                page_number: 2,
                chunk_index: 1,
                section_index: 1,
                section_title: 'Income Ceiling',
                section_path: ['Eligibility', 'Income Ceiling'],
                extraction_method: 'text',
                text: 'Parental/family income from all sources should not exceed Rs. 4.5 lakh per annum.',
                lexical_rank: 1,
                lexical_score: 2.3,
                semantic_rank: 1,
                semantic_score: 0.89,
                rrf_score: 0.033,
                rerank_rank: isFallback ? null : 1,
                rerank_score: isFallback ? null : 0.91,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ authenticated: false, login_available: false, user: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    render(
      <AppProviders>
        <App />
      </AppProviders>,
    )

    const searchInput = await screen.findByPlaceholderText(/Search in English or Hindi/i)
    fireEvent.change(searchInput, { target: { value: 'CSSS income limit' } })
    fireEvent.click(screen.getByRole('button', { name: /Search Passages/i }))

    expect(await screen.findByText(/Reranked · BGE Cross-Encoder/i)).toBeInTheDocument()
    expect(screen.getByText(/· Income Ceiling/i)).toBeInTheDocument()
    expect(screen.getByText(/Page 2/i)).toBeInTheDocument()

    // Second query exercises backend RRF-only CPU fallback (`bm25+pgvector+rrf`)
    fireEvent.click(screen.getByRole('button', { name: /Search Passages/i }))
    expect(await screen.findByText(/RRF Fallback · Reranker Skipped/i)).toBeInTheDocument()
  })

  it('converts speech to text via voice search button and submits passage retrieval on /schemes', async () => {
    window.history.pushState({}, '', '/schemes')

    const instances: Array<{
      lang: string
      onstart: (() => void) | null
      onresult: ((ev: unknown) => void) | null
      onend: (() => void) | null
      start: () => void
      stop: () => void
      abort: () => void
    }> = []

    class MockSpeechRecognition {
      lang = ''
      continuous = false
      interimResults = false
      onstart: (() => void) | null = null
      onend: (() => void) | null = null
      onerror: ((ev: unknown) => void) | null = null
      onresult: ((ev: unknown) => void) | null = null
      start = () => {
        this.onstart?.()
      }
      stop = () => {
        this.onend?.()
      }
      abort = () => {
        this.onend?.()
      }
      constructor() {
        instances.push(this)
      }
    }

    ;(window as unknown as { SpeechRecognition?: typeof MockSpeechRecognition }).SpeechRecognition =
      MockSpeechRecognition

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/documents') || url.includes('/schemes')) {
        return new Response(JSON.stringify([]), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      if (url.endsWith('/retrieval/search')) {
        return new Response(
          JSON.stringify({
            query: 'CSSS family income ceiling',
            retrieval_method: 'bm25+pgvector+rrf+rerank',
            results: [],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ authenticated: false, login_available: false, user: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    })

    try {
      render(
        <AppProviders>
          <App />
        </AppProviders>,
      )

      const voiceBtn = await screen.findByRole('button', {
        name: /Search Official Guidelines/i,
      })
      fireEvent.click(voiceBtn)

      expect(instances).toHaveLength(1)
      expect(instances[0].lang).toBe('en-IN')

      instances[0].onresult?.({
        results: [
          Object.assign([{ transcript: 'CSSS family income ceiling' }], { isFinal: true }),
        ],
      })
      instances[0].onend?.()

      await waitFor(() => {
        expect(screen.getByPlaceholderText(/Search in English or Hindi/i)).toHaveValue(
          'CSSS family income ceiling',
        )
        expect(fetchMock).toHaveBeenCalledWith(
          expect.stringContaining('/retrieval/search'),
          expect.objectContaining({ method: 'POST' }),
        )
      })
    } finally {
      delete (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition
    }
  })
})
