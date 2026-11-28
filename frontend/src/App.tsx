import { useEffect, useState } from 'react'

type UploadResult = {
  session_id: string
  filename: string
  page_count: number
  expires_after_seconds: number
  max_file_size_bytes: number
  max_pages: number
  security_scan: { warnings: { code: string; message: string; pages: number[] }[] }
}

type FollowUp = { id: string; question: string }
type Claim = {
  claim_id: string
  text: string
  citation: { page: number; quote: string }
}
type DraftResult = {
  stage: string
  question: string
  draft_claims: Claim[]
  missing_questions: FollowUp[]
  security_warnings: { code: string; message: string; pages: number[] }[]
}
type VerdictResult = {
  status: string
  outcome: string
  summary: string
  question: string
  document_claims: Claim[]
  user_provided_information: { question: string; answer: string }[]
  assumptions: string[]
  missing_information: { question_id: string; question: string }[]
}
type VerificationResult = {
  status: string
  verified_claims: number
  total_claims: number
  claims: {
    claim_id: string
    claim: string
    citation_page: number
    quoted_text: string
    status: string
    reason: string
  }[]
  user_provided_information: { answer: string; status: string }[]
}
type AuthUser = { user_id: string; email: string; name: string | null; picture: string | null }

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json()
  if (!response.ok) {
    throw new Error(
      data?.error?.message ?? data?.detail?.message ?? data?.detail ?? 'The request could not be completed.',
    )
  }
  return data as T
}

export default function App() {
  const [apiStatus, setApiStatus] = useState('checking')
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const [authChecked, setAuthChecked] = useState(false)
  const [loginAvailable, setLoginAvailable] = useState(false)
  const [authError, setAuthError] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [upload, setUpload] = useState<UploadResult | null>(null)
  const [question, setQuestion] = useState('')
  const [draft, setDraft] = useState<DraftResult | null>(null)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [verdict, setVerdict] = useState<VerdictResult | null>(null)
  const [verification, setVerification] = useState<VerificationResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/v1/health').then(r => r.json()).then(d => setApiStatus(d.status)).catch(() => setApiStatus('offline'))
  }, [])

  useEffect(() => {
    fetch('/api/v1/auth/me', { credentials: 'include' })
      .then(async response => {
        const result = await readResponse<{
          authenticated: boolean
          login_available: boolean
          user: AuthUser | null
        }>(response)
        setAuthUser(result.user)
        setLoginAvailable(result.login_available)
      })
      .catch(reason => setAuthError(reason instanceof Error ? reason.message : 'Sign-in status is unavailable.'))
      .finally(() => setAuthChecked(true))
  }, [])

  async function uploadPdf() {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const body = new FormData()
      body.append('file', file)
      const result = await readResponse<UploadResult>(
        await fetch('/api/v1/pdf-sessions', { method: 'POST', body }),
      )
      setUpload(result)
      setDraft(null)
      setVerdict(null)
      setVerification(null)
      setAnswers({})
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'PDF upload failed.')
    } finally {
      setBusy(false)
    }
  }

  async function generateDraft() {
    if (!upload) return
    setBusy(true)
    setError('')
    try {
      const result = await readResponse<DraftResult>(
        await fetch(`/api/v1/pdf-sessions/${upload.session_id}/draft`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question }),
        }),
      )
      setDraft(result)
      setAnswers({})
      setVerdict(null)
      setVerification(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Draft generation failed.')
    } finally {
      setBusy(false)
    }
  }

  async function createVerdict() {
    if (!upload) return
    setBusy(true)
    setError('')
    try {
      const result = await readResponse<VerdictResult>(
        await fetch(`/api/v1/pdf-sessions/${upload.session_id}/verdict`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ answers }),
        }),
      )
      setVerdict(result)
      setVerification(null)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Draft verdict failed.')
    } finally {
      setBusy(false)
    }
  }

  async function verifyCitations() {
    if (!upload) return
    setBusy(true)
    setError('')
    try {
      setVerification(await readResponse<VerificationResult>(
        await fetch(`/api/v1/pdf-sessions/${upload.session_id}/verify`, { method: 'POST' }),
      ))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Citation verification failed.')
    } finally {
      setBusy(false)
    }
  }

  async function endSession() {
    if (upload) {
      try {
        const response = await fetch(`/api/v1/pdf-sessions/${upload.session_id}`, { method: 'DELETE' })
        if (!response.ok && response.status !== 404) {
          throw new Error('The server could not clear this PDF session.')
        }
        setUpload(null)
        setDraft(null)
        setVerdict(null)
        setVerification(null)
        setAnswers({})
        setQuestion('')
        setFile(null)
        setError(response.status === 404 ? 'The PDF session had already expired.' : '')
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : 'Session cleanup failed.')
      }
    } else {
      setFile(null)
    }
  }

  function signIn() {
    window.location.assign('/api/v1/auth/google/login')
  }

  async function signOut() {
    setBusy(true)
    setAuthError('')
    try {
      await readResponse<{ logged_out: boolean }>(
        await fetch('/api/v1/auth/logout', { method: 'POST', credentials: 'include' }),
      )
      setAuthUser(null)
      setUpload(null)
      setDraft(null)
      setVerdict(null)
      setVerification(null)
      setAnswers({})
      setQuestion('')
      setFile(null)
    } catch (reason) {
      setAuthError(reason instanceof Error ? reason.message : 'Sign-out failed.')
    } finally {
      setBusy(false)
    }
  }

  if (!authChecked) {
    return <main className="app-shell"><p className="subtle">Checking your sign-in…</p></main>
  }

  if (!authUser) {
    return <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/">SchemeGuide <span>PDF workspace</span></a>
        <div className="api-state"><i /> API {apiStatus}</div>
      </header>
      <section className="intro auth-intro">
        <p className="eyebrow">SECURE SIGN-IN REQUIRED</p>
        <h1>Your documents.<br /><span>Your private workspace.</span></h1>
        <p>Sign in with Google to upload documents. Your identity is used to protect your session; PDF content remains temporary and is cleared when you sign out or the session expires.</p>
        <button className="primary" disabled={!loginAvailable} onClick={signIn}>Continue with Google</button>
        {!loginAvailable && <p className="warning">Google sign-in is not configured yet. Add the OAuth values from the setup guide to the backend environment.</p>}
        {authError && <p className="error-banner" role="alert">{authError}</p>}
      </section>
    </main>
  }

  return <main className="app-shell">
    <header className="topbar">
      <a className="brand" href="/">SchemeGuide <span>PDF workspace</span></a>
      <div className="topbar-actions"><span>{authUser.name || authUser.email}</span><button className="quiet" disabled={busy} onClick={signOut}>Sign out</button><div className="api-state"><i /> API {apiStatus}</div></div>
    </header>

    <section className="intro">
      <p className="eyebrow">PRIVATE, SESSION-ONLY DOCUMENT REVIEW</p>
      <h1>Make a careful decision.<br /><span>Show the evidence.</span></h1>
      <p>Upload a PDF to draft a source-grounded assessment, answer follow-up questions, and independently verify every citation.</p>
    </section>

    <div className="workflow">
      <section className="panel upload-panel">
        <div className="panel-heading"><span className="step">01</span><div><h2>Upload a document</h2><p>PDF only · checked before processing</p></div></div>
        <label className="dropzone">
          <input type="file" accept="application/pdf,.pdf" disabled={Boolean(upload)} onChange={event => setFile(event.target.files?.[0] ?? null)} />
          <span className="upload-icon">↑</span>
          <strong>{file?.name ?? 'Choose a PDF to get started'}</strong>
          <span>Maximum {fileSize(upload?.max_file_size_bytes ?? 15 * 1024 * 1024)} · up to {upload?.max_pages ?? 100} pages</span>
        </label>
        <div className="button-row">
          <button className="primary" disabled={!file || busy} onClick={uploadPdf}>{busy ? 'Working…' : 'Validate PDF'}</button>
          {upload && <button className="quiet" disabled={busy} onClick={endSession}>End session &amp; clear</button>}
        </div>
        {upload && <div className="session-note"><strong>{upload.filename}</strong> · {upload.page_count} pages · session data expires after {Math.round(upload.expires_after_seconds / 60)} minutes of inactivity.</div>}
        {upload?.security_scan.warnings.map(warning => <div className="warning" key={warning.code}><strong>{warning.code.replace(/_/g, ' ')}</strong><p>{warning.message}{warning.pages.length > 0 ? ` Page(s): ${warning.pages.join(', ')}.` : ''}</p></div>)}
      </section>

      <section className={`panel ${upload ? '' : 'muted-panel'}`}>
        <div className="panel-heading"><span className="step">02</span><div><h2>Generate a draft</h2><p>Only visible, extracted PDF text becomes evidence</p></div></div>
        <label className="field-label" htmlFor="question">What should this document help you determine?</label>
        <textarea id="question" value={question} onChange={event => setQuestion(event.target.value)} maxLength={1000} placeholder="For example: What are the eligibility requirements for this scholarship?" disabled={!upload} />
        <button className="primary" disabled={!upload || !question.trim() || busy} onClick={generateDraft}>Extract evidence &amp; ask questions</button>
      </section>

      {draft && <section className="panel wide-panel">
        <div className="panel-heading"><span className="step">03</span><div><h2>Review evidence &amp; answer questions</h2><p>Quoted statements below are traceable to their original PDF pages.</p></div></div>
        <div className="claim-list">{draft.draft_claims.map(claim => <article className="claim" key={claim.claim_id}><p>{claim.text}</p><span>PDF · page {claim.citation.page}</span></article>)}</div>
        {draft.missing_questions.length > 0 && <div className="questions">
          <h3>Follow-up questions</h3>
          {draft.missing_questions.map(item => <label className="field-label" key={item.id}>{item.question}<input value={answers[item.id] ?? ''} onChange={event => setAnswers(current => ({ ...current, [item.id]: event.target.value }))} placeholder="Your answer, or “Unknown”" /></label>)}
        </div>}
        <button className="primary" disabled={busy} onClick={createVerdict}>Create DRAFT verdict</button>
      </section>}

      {verdict && <section className="panel wide-panel">
        <div className="panel-heading"><span className="step">04</span><div><h2>DRAFT verdict</h2><p>Not an official or definitive eligibility decision</p></div><span className="status-pill">DRAFT · {verdict.outcome}</span></div>
        <p className="verdict-summary">{verdict.summary}</p>
        <h3>Document-supported statements</h3>
        <div className="claim-list">{verdict.document_claims.map(claim => <article className="claim" key={claim.claim_id}><p>{claim.text}</p><span>PDF · page {claim.citation.page}</span></article>)}</div>
        <h3>User-provided information</h3>
        {verdict.user_provided_information.length ? <ul>{verdict.user_provided_information.map(item => <li key={item.question}>{item.question} <strong>{item.answer}</strong></li>)}</ul> : <p className="subtle">None</p>}
        <h3>Assumptions</h3><p className="subtle">{verdict.assumptions.length ? verdict.assumptions.join('; ') : 'None'}</p>
        <h3>Missing information</h3>{verdict.missing_information.length ? <ul>{verdict.missing_information.map(item => <li key={item.question_id}>{item.question}</li>)}</ul> : <p className="subtle">None</p>}
        <button className="primary" disabled={busy} onClick={verifyCitations}>Independently verify citations</button>
      </section>}

      {verification && <section className="panel wide-panel verification">
        <div className="panel-heading"><span className="step">05</span><div><h2>Citation verification</h2><p>Checked independently against extracted PDF page text</p></div><span className={`status-pill ${verification.status === 'Verified' ? 'verified' : 'unverified'}`}>{verification.status}</span></div>
        <p className="verification-count">{verification.verified_claims} of {verification.total_claims} document claims verified</p>
        {verification.claims.map(item => <article className="verification-item" key={item.claim_id}><div><strong>{item.status}</strong><span>Page {item.citation_page}</span></div><p>{item.claim}</p><small>{item.reason}</small></article>)}
        {verification.user_provided_information.map((item, index) => <p className="subtle" key={index}>{item.answer} — {item.status}</p>)}
      </section>}
    </div>
    {authError && <div className="error-banner" role="alert">{authError}</div>}
    {error && <div className="error-banner" role="alert">{error}</div>}
    <footer>Uploaded files and extracted text are held in temporary session memory. End the session to clear them sooner.</footer>
  </main>
}

function fileSize(bytes: number) {
  return `${Math.round(bytes / (1024 * 1024))} MB`
}
