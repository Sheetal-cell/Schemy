import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '@/app/App'
import { AppProviders } from '@/app/providers'
import { queryClient } from '@/app/queryClient'
import i18n from '@/i18n'
import { useChatStore } from '@/store/chatStore'
import { usePdfStore } from '@/store/pdfStore'
import { SAMPLE_FAMILIES, useProfileStore } from '@/store/profileStore'
import { useUiStore } from '@/store/uiStore'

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
      const nav = screen.getByRole('navigation', { name: /Primary navigation/i })
      expect(nav).toBeInTheDocument()
      expect(within(nav).queryByText(/PDF Review/i)).not.toBeInTheDocument()
      expect(screen.getByText(/Eligibility Checker \(Deterministic Rule Engine\)/i)).toBeInTheDocument()
      expect(screen.queryByPlaceholderText(/Ask about scholarship eligibility/i)).not.toBeInTheDocument()
    })
  })

  it('runs no-LLM rule-engine evaluation, shows Quote found on page in EN/HI, opens PDF citation, and clears results', async () => {
    window.history.pushState({}, '', '/assistant')
    useProfileStore.getState().loadSampleFamily(SAMPLE_FAMILIES[0].id)

    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/eligibility/evaluate')) {
        return new Response(
          JSON.stringify({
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
                    citation_id: null,
                    source_chunk_id: 'csss_college_university_guidelines:p2:c1',
                  },
                ],
                missing_slots: [],
                required_documents: ['Income certificate'],
                official_url: 'https://scholarships.gov.in/',
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      if (url.includes('/citations/csss_college_university_guidelines%3Ap2%3Ac1')) {
        return new Response(
          JSON.stringify({
            chunk_id: 'csss_college_university_guidelines:p2:c1',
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
      if (url.endsWith('/documents/csss_college_university_guidelines/pdf')) {
        return new Response('%PDF-1.4 fake pdf', {
          status: 200,
          headers: { 'Content-Type': 'application/pdf' },
        })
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

    await waitFor(() => {
      expect(screen.getByText('PM-USP CSSS')).toBeInTheDocument()
      expect(screen.getByText(/Quote found on page/i)).toBeInTheDocument()
      expect(screen.getByText(/Annual Family Income Up to ₹4,50,000/i)).toBeInTheDocument()
    })

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/eligibility/evaluate'),
      expect.objectContaining({ method: 'POST' }),
    )

    // Switch to Hindi and confirm translated label
    await i18n.changeLanguage('hi')
    expect(await screen.findByText(/पृष्ठ पर उद्धरण मिला/i)).toBeInTheDocument()
    await i18n.changeLanguage('en')

    // Click citation to open PDF Evidence drawer
    fireEvent.click(screen.getByRole('button', { name: /Open citation 1/i }))
    const excerpts = await screen.findAllByText(
      /Annual family income shall not exceed Rs\. 4\.5 lakh\./i,
    )
    expect(excerpts.length).toBeGreaterThanOrEqual(1)

    // Verify Evidence PDF Zoom + Open Page Fullscreen + Widen Drawer controls
    const zoomInBtns = await screen.findAllByRole('button', { name: /Zoom in PDF/i })
    expect(screen.getAllByText('100%').length).toBeGreaterThanOrEqual(1)
    fireEvent.click(zoomInBtns[0])
    expect(screen.getAllByText('125%').length).toBeGreaterThanOrEqual(1)
    expect(
      screen.getAllByRole('link', { name: /Open Page 2 Fullscreen/i })[0],
    ).toHaveAttribute('href', expect.stringContaining('#page=2'))
    const widenBtn = screen.getByRole('button', { name: /Widen evidence panel/i })
    fireEvent.click(widenBtn)
    expect(useUiStore.getState().evidenceExpanded).toBe(true)

    // Reset via Clear Results button
    fireEvent.click(screen.getByRole('button', { name: /Clear Results/i }))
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

  it('hides /pdf upload route in no-LLM demo mode and renders real evaluation metrics on /eval', async () => {
    window.history.pushState({}, '', '/pdf')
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

    // /pdf redirects to the no-LLM Eligibility Checker
    expect(
      await screen.findByText(/Eligibility Checker \(Deterministic Rule Engine\)/i),
    ).toBeInTheDocument()

    // Navigate to /eval and verify recorded benchmark metrics appear
    const primaryNav = within(screen.getByRole('navigation', { name: /Primary navigation/i }))
    fireEvent.click(primaryNav.getByRole('link', { name: /Evaluation/i }))

    expect(await screen.findByText(/CSSS Extraction & Verdict Runs/i)).toBeInTheDocument()
    expect(screen.getByText(/Qwen 2\.5 7B \(Run 5\)/i)).toBeInTheDocument()
    expect(screen.getByText(/63\.2 s/i)).toBeInTheDocument()
    expect(screen.getAllByText(/9\/30/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText(/p50 0\.164 ms/i).length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/Track C Security, Verifier & Pipeline Latency/i)).toBeInTheDocument()
    expect(screen.getByText(/Track A Live Multilingual Retrieval Benchmark/i)).toBeInTheDocument()
    expect(screen.getByText('0.2556')).toBeInTheDocument()
    expect(screen.getByText('26 / 26')).toBeInTheDocument()
    expect(screen.getByText('10 / 10')).toBeInTheDocument()
    expect(screen.getByText(/AMD Ryzen 7 7735HS/i)).toBeInTheDocument()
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

  it('evaluates newly added ST Fellowship course_type (phd) with translated rule labels', async () => {
    window.history.pushState({}, '', '/assistant')
    useProfileStore.getState().loadSampleFamily('st_fellowship_eligible')

    let submittedCourseType: string | null = null
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.endsWith('/eligibility/evaluate')) {
        const body = JSON.parse(String(init?.body ?? '{}'))
        submittedCourseType = body?.profile?.course_type ?? null
        return new Response(
          JSON.stringify({
            verdicts: [
              {
                scheme_id: 'st_national_fellowship_scholarship',
                scheme_name: 'National Fellowship and Scholarship for Higher Education of ST Students',
                authority: 'Ministry of Tribal Affairs, Government of India',
                verdict: 'ELIGIBLE',
                rules_verified: true,
                conditions: [
                  {
                    condition_id: 'research_course',
                    label: 'research_course',
                    status: 'PASS',
                    required: "in ['mphil', 'phd', 'mphil_phd']",
                    user_value: 'phd',
                    source_chunk_id: 'st_national_fellowship_scholarship:todo',
                  },
                  {
                    condition_id: 'pg_marks',
                    label: 'pg_marks',
                    status: 'PASS',
                    required: '>= 55',
                    user_value: 62,
                    source_chunk_id: 'st_national_fellowship_scholarship:todo',
                  },
                ],
                missing_slots: [],
                required_documents: [],
                official_url: 'https://tribal.nic.in/KnowledgeHub.aspx',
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

    expect(
      await screen.findByText(/M\.Phil\. \/ Ph\.D\. Research Course/i),
    ).toBeInTheDocument()
    expect(screen.getByText(/Postgraduate Marks ≥ 55%/i)).toBeInTheDocument()
    expect(submittedCourseType).toBe('phd')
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

  it('renders backend string[] slot options as labeled dropdown choices and submits parser-safe values', async () => {
    const { SlotPrompt } = await import('@/features/chat/components/SlotPrompt')
    const onApply = vi.fn()

    render(
      <AppProviders>
        <SlotPrompt
          slot={{
            slot: 'class_level',
            question: 'Which level are you studying at?',
            input_type: 'select',
            options: ['class_10', 'class_12', 'ug', 'pg', 'diploma'],
          }}
          onApplyAndRecheck={onApply}
        />
      </AppProviders>,
    )

    const select = screen.getByRole('combobox', {
      name: /Which level are you studying at/i,
    })
    expect(within(select).getByRole('option', { name: /Undergraduate \(UG\)/i })).toHaveValue('ug')
    expect(within(select).getByRole('option', { name: /Class 10/i })).toHaveValue('class_10')

    fireEvent.change(select, { target: { value: 'ug' } })
    fireEvent.click(screen.getByRole('button', { name: /Apply & Check/i }))

    expect(onApply).toHaveBeenCalledWith('Class / Course Level: Undergraduate (UG)')
  })
})
