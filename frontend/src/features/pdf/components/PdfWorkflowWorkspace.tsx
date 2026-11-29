import * as React from 'react'
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileText,
  FileUp,
  HelpCircle,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { normalizeApiError } from '@/api/errors'
import {
  createPdfDraft,
  createPdfSession,
  createPdfVerdict,
  deletePdfSession,
  verifyPdfSession,
} from '@/api/pdf/pdfWorkflowApi'
import { Badge, Button, Card, CardContent, CardHeader, Input } from '@/components/ui'
import { usePdfStore } from '@/store/pdfStore'
import { cn } from '@/utils/cn'
import { PDF_MAX_FILE_SIZE_BYTES_DEFAULT } from '@/utils/constants'
import { playUiSound } from '@/utils/soundFx'

export function PdfWorkflowWorkspace(): React.ReactElement {
  const { t } = useTranslation()
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const session = usePdfStore((s) => s.session)
  const draft = usePdfStore((s) => s.draft)
  const verdict = usePdfStore((s) => s.verdict)
  const verification = usePdfStore((s) => s.verification)
  const setSession = usePdfStore((s) => s.setSession)
  const setDraft = usePdfStore((s) => s.setDraft)
  const setVerdict = usePdfStore((s) => s.setVerdict)
  const setVerification = usePdfStore((s) => s.setVerification)
  const resetPdfWorkflow = usePdfStore((s) => s.resetPdfWorkflow)

  const [selectedFile, setSelectedFile] = React.useState<File | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)
  const [question, setQuestion] = React.useState('')
  const [answers, setAnswers] = React.useState<Record<string, string>>({})
  const [busyStage, setBusyStage] = React.useState<string | null>(null)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const validateAndSelectFile = (file: File | null) => {
    setErrorMessage(null)
    if (!file) return
    const isPdfMime =
      file.type === 'application/pdf' ||
      file.type === 'application/octet-stream' ||
      file.name.toLowerCase().endsWith('.pdf')
    if (!isPdfMime) {
      setErrorMessage(t('pdf.errors.invalidType'))
      return
    }
    const maxBytes = session?.max_file_size_bytes ?? PDF_MAX_FILE_SIZE_BYTES_DEFAULT
    if (file.size > maxBytes) {
      setErrorMessage(
        t('pdf.errors.fileTooLarge', {
          maxMb: Math.round(maxBytes / (1024 * 1024)),
        }),
      )
      return
    }
    setSelectedFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile || busyStage) return
    setErrorMessage(null)
    setBusyStage('upload')
    try {
      const created = await createPdfSession(selectedFile)
      playUiSound('upload')
      setSession(created)
      setDraft(null)
      setVerdict(null)
      setVerification(null)
      setAnswers({})
    } catch (err) {
      const normalized = normalizeApiError(err)
      setErrorMessage(normalized.message)
    } finally {
      setBusyStage(null)
    }
  }

  const handleDraft = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session || !question.trim() || busyStage) return
    setErrorMessage(null)
    setBusyStage('draft')
    try {
      const res = await createPdfDraft(session.session_id, question.trim())
      setDraft(res)
      setVerdict(null)
      setVerification(null)
      const initialAnswers: Record<string, string> = {}
      for (const q of res.missing_questions) {
        initialAnswers[q.id] = ''
      }
      setAnswers(initialAnswers)
    } catch (err) {
      const normalized = normalizeApiError(err)
      if (normalized.code === 'NOT_FOUND') {
        resetPdfWorkflow()
      }
      setErrorMessage(normalized.message)
    } finally {
      setBusyStage(null)
    }
  }

  const handleCreateVerdict = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!session || !draft || busyStage) return
    setErrorMessage(null)
    setBusyStage('verdict')
    try {
      const res = await createPdfVerdict(session.session_id, answers)
      setVerdict(res)
      setVerification(null)
    } catch (err) {
      const normalized = normalizeApiError(err)
      if (normalized.code === 'NOT_FOUND') {
        resetPdfWorkflow()
      }
      setErrorMessage(normalized.message)
    } finally {
      setBusyStage(null)
    }
  }

  const handleVerify = async () => {
    if (!session || !verdict || busyStage) return
    setErrorMessage(null)
    setBusyStage('verify')
    try {
      const res = await verifyPdfSession(session.session_id)
      setVerification(res)
      if (res.status === 'Verified') {
        playUiSound('success')
      }
    } catch (err) {
      const normalized = normalizeApiError(err)
      if (normalized.code === 'NOT_FOUND') {
        resetPdfWorkflow()
      }
      setErrorMessage(normalized.message)
    } finally {
      setBusyStage(null)
    }
  }

  const handleDeleteSession = async () => {
    if (!session || busyStage) return
    setErrorMessage(null)
    setBusyStage('delete')
    try {
      await deletePdfSession(session.session_id)
      playUiSound('reset')
    } catch {
      // Clear local state even if backend session already expired
    } finally {
      resetPdfWorkflow()
      setSelectedFile(null)
      setQuestion('')
      setAnswers({})
      setBusyStage(null)
    }
  }

  const allWarnings = draft?.security_warnings ?? session?.security_scan.warnings ?? []
  const currentStep = verification ? 4 : verdict ? 3 : draft ? 2 : session ? 2 : 1
  const stepLabels = ['1. Upload', '2. Extract', '3. Answer', '4. Verify']

  return (
    <div className="space-y-6">
      {/* 4-step live PDF workflow progress pill bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border-subtle sg-glass-surface p-2.5 shadow-xs">
        {stepLabels.map((label, idx) => {
          const stepNumber = idx + 1
          const done = stepNumber < currentStep || (stepNumber === 4 && Boolean(verification))
          const active = stepNumber === currentStep && !(stepNumber === 4 && Boolean(verification))
          return (
            <div
              key={label}
              className={cn(
                'flex flex-1 min-w-[110px] items-center justify-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all duration-200',
                done && 'bg-status-eligibleBg text-status-eligible border border-status-eligibleBorder',
                active && 'sg-pinky-purple text-white shadow-xs',
                !done && !active && 'bg-bg-subtle text-ink-muted',
              )}
            >
              {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span className="truncate">{label}</span>
            </div>
          )
        })}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-status-ineligibleBorder bg-status-ineligibleBg p-4 text-sm text-status-ineligible"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Step 1: Upload PDF & Create Session */}
      {!session ? (
        <Card className="p-2">
          <CardHeader>
            <h2 className="text-base font-semibold text-ink-primary">{t('pdf.uploadTitle')}</h2>
            <p className="text-sm text-ink-secondary">{t('pdf.uploadSubtitle')}</p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setIsDragging(false)
                validateAndSelectFile(e.dataTransfer.files?.[0] ?? null)
              }}
              className={cn(
                'flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition-all duration-200',
                isDragging
                  ? 'scale-[1.01] border-accent-pink bg-accent-soft/60 shadow-glow'
                  : 'border-border-strong bg-bg-canvas/70 hover:border-accent-primary/50 hover:bg-bg-subtle/40',
              )}
            >
              <FileUp
                className={cn(
                  'mb-3 h-8 w-8 text-accent-primary transition-transform duration-300',
                  isDragging && '-translate-y-1 scale-110 text-accent-pink',
                )}
                aria-hidden="true"
              />
              <p className="text-sm font-medium text-ink-primary">{t('pdf.dropzoneText')}</p>
              <p className="mt-1 text-xs text-ink-muted">{t('pdf.limitsNote')}</p>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(e) => validateAndSelectFile(e.target.files?.[0] ?? null)}
              />

              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => fileInputRef.current?.click()}
              >
                {t('pdf.chooseFile')}
              </Button>
            </div>

            {selectedFile && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-bg-subtle/60 p-3.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <FileText className="h-5 w-5 shrink-0 text-accent-primary" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-primary">
                      {selectedFile.name}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                </div>
                <Button
                  variant="primary"
                  onClick={() => void handleUpload()}
                  isLoading={busyStage === 'upload'}
                >
                  {t('pdf.startSession')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Active Session Summary */}
          <Card className="p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="eligible">{t('pdf.sessionActive')}</Badge>
                  <span className="text-xs text-ink-muted">
                    {t('pdf.pageCountLabel', { count: session.page_count })} ·{' '}
                    {t('pdf.expiresLabel', {
                      minutes: Math.round(session.expires_after_seconds / 60),
                    })}
                  </span>
                </div>
                <p className="text-sm font-semibold text-ink-primary">{session.filename}</p>
              </div>

              <Button
                variant="danger"
                size="sm"
                onClick={() => void handleDeleteSession()}
                isLoading={busyStage === 'delete'}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('pdf.endSession')}</span>
              </Button>
            </div>

            {allWarnings.length > 0 && (
              <div className="mt-4 space-y-2">
                {allWarnings.map((warning, idx) => (
                  <div
                    key={`${warning.code}-${idx}`}
                    className="flex items-start gap-2 rounded-lg border border-status-needsInfoBorder bg-status-needsInfoBg/70 p-3 text-xs text-ink-primary"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-status-needsInfo"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">{warning.code}</p>
                      <p>{warning.message}</p>
                      {warning.pages.length > 0 && (
                        <p className="mt-0.5 text-ink-muted">
                          Pages: {warning.pages.join(', ')}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Step 2: Question -> Draft Claims */}
          <Card className="p-2">
            <CardHeader>
              <h3 className="text-base font-semibold text-ink-primary">{t('pdf.stepDraftTitle')}</h3>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleDraft} className="flex flex-col gap-2.5 sm:flex-row">
                <div className="flex-1">
                  <Input
                    aria-label={t('pdf.questionPlaceholder')}
                    placeholder={t('pdf.questionPlaceholder')}
                    value={question}
                    onChange={(e) => setQuestion(e.target.value)}
                  />
                </div>
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!question.trim()}
                  isLoading={busyStage === 'draft'}
                >
                  {t('pdf.generateDraft')}
                </Button>
              </form>

              {draft && (
                <div className="space-y-3 pt-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                    {t('pdf.extractedClaims', { count: draft.draft_claims.length })}
                  </p>
                  <div className="space-y-2">
                    {draft.draft_claims.map((claim) => (
                      <div
                        key={claim.claim_id}
                        className="rounded-xl border border-border-subtle bg-bg-canvas p-3 text-xs"
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-accent-primary">
                            {claim.claim_id}
                          </span>
                          <Badge tone="blue">Page {claim.citation.page}</Badge>
                        </div>
                        <p className="text-sm text-ink-primary">{claim.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Step 3: Follow-Up Questions -> Draft Verdict */}
          {draft && (
            <Card className="p-2">
              <CardHeader>
                <h3 className="text-base font-semibold text-ink-primary">
                  {t('pdf.stepQuestionsTitle')}
                </h3>
                <p className="text-xs text-ink-secondary">{t('pdf.stepQuestionsSubtitle')}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <form onSubmit={handleCreateVerdict} className="space-y-3">
                  {draft.missing_questions.map((q) => (
                    <div
                      key={q.id}
                      className="space-y-1.5 rounded-xl border border-border-subtle bg-bg-canvas p-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <label
                          htmlFor={`pdf-q-${q.id}`}
                          className="flex items-center gap-1.5 text-xs font-semibold text-ink-primary"
                        >
                          <HelpCircle className="h-3.5 w-3.5 text-status-needsInfo" />
                          <span>{q.question}</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: 'Unknown' }))
                          }
                          className="text-[11px] font-medium text-accent-primary hover:underline"
                        >
                          {t('pdf.markUnknown')}
                        </button>
                      </div>
                      <Input
                        id={`pdf-q-${q.id}`}
                        value={answers[q.id] ?? ''}
                        placeholder={t('pdf.answerPlaceholder')}
                        onChange={(e) =>
                          setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                        }
                      />
                    </div>
                  ))}

                  <Button
                    type="submit"
                    variant="primary"
                    isLoading={busyStage === 'verdict'}
                    disabled={draft.missing_questions.some(
                      (q) => !(answers[q.id] ?? '').trim(),
                    )}
                  >
                    {t('pdf.createDraftVerdict')}
                  </Button>
                </form>

                {verdict && (
                  <div className="space-y-3 rounded-xl border border-status-needsInfoBorder bg-status-needsInfoBg/40 p-4 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="needsInfo">{verdict.status}</Badge>
                      <Badge tone="uncertain">{verdict.outcome}</Badge>
                    </div>
                    <p className="text-sm font-medium text-ink-primary">{verdict.summary}</p>
                    {verdict.missing_information.length > 0 && (
                      <div>
                        <p className="font-semibold text-ink-secondary">
                          {t('verdict.missingInfoHeading')}:
                        </p>
                        <ul className="mt-1 list-disc pl-5 text-ink-secondary">
                          {verdict.missing_information.map((m) => (
                            <li key={m.question_id}>{m.question}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Step 4: Independent Citation Verification */}
          {verdict && (
            <Card className="p-2">
              <CardHeader>
                <h3 className="text-base font-semibold text-ink-primary">
                  {t('pdf.stepVerifyTitle')}
                </h3>
                <p className="text-xs text-ink-secondary">{t('pdf.stepVerifySubtitle')}</p>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button
                  variant="primary"
                  onClick={() => void handleVerify()}
                  isLoading={busyStage === 'verify'}
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{t('pdf.verifyCitations')}</span>
                </Button>

                {verification && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          verification.status === 'Verified'
                            ? 'eligible'
                            : verification.status === 'Partially Verified'
                              ? 'needsInfo'
                              : 'ineligible'
                        }
                      >
                        {verification.status}
                      </Badge>
                      <span className="text-xs text-ink-secondary">
                        {verification.verified_claims}/{verification.total_claims} verified ·{' '}
                        {verification.verified_by}
                      </span>
                    </div>

                    <div className="space-y-2">
                      {verification.claims.map((claim) => (
                        <div
                          key={claim.claim_id}
                          className="rounded-xl border border-border-subtle bg-bg-canvas p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge tone={claim.status === 'Verified' ? 'eligible' : 'ineligible'}>
                              {claim.status === 'Verified' ? (
                                <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <XCircle className="h-3 w-3" aria-hidden="true" />
                              )}
                              <span>{claim.status}</span>
                            </Badge>
                            <span className="text-ink-muted">Page {claim.citation_page}</span>
                          </div>
                          <p className="mt-1.5 font-medium text-ink-primary">{claim.claim}</p>
                          <p className="mt-1 text-ink-muted">{claim.reason}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  )
}
