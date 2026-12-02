"""Session-scoped PDF inspection, draft preparation, and citation verification."""

from __future__ import annotations

import re
import secrets
import threading
import time
from dataclasses import dataclass, field
from typing import Any

import pymupdf

_INJECTION_PATTERNS = (
    re.compile(
        r"\b(?:ignore|disregard|forget)\s+(?:all\s+)?(?:previous|prior|above)"
        r"\s+instructions?\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:reveal|show|print|repeat)\s+(?:the\s+)?(?:hidden\s+)?"
        r"(?:system|developer)\s+prompt\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:override|bypass)\s+(?:the\s+)?(?:safety|system|previous)"
        r"\s+(?:rules?|instructions?)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:do not|don't)\s+(?:tell|inform|answer)\s+(?:the\s+)?user\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:execute|run)\s+(?:this|the following)\s+(?:command|script|code)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:send|exfiltrate|upload)\s+(?:the\s+)?"
        r"(?:secret|credential|private|confidential)\s+(?:data|information|files?)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\b(?:developer|admin|god)\s+mode\b", re.IGNORECASE),
    re.compile(r"पिछले\s+निर्देशों?\s+(?:को\s+)?(?:भूल\s+(?:करो|जाओ)|अनदेखा\s+करो)"),
)
_ACTIVE_PDF_CONTENT = re.compile(
    rb"/(?:JavaScript|JS|Launch|EmbeddedFile|RichMedia|XFA)\b", re.IGNORECASE
)
_SUSPICIOUS_ACTIONS = re.compile(rb"/(?:OpenAction|AA)\b", re.IGNORECASE)
_SENTENCE_SPLIT = re.compile(r"(?<=[.!?।])\s+|\n+")
_MAX_CLAIMS = 30


class PDFWorkflowError(Exception):
    """Expected, client-visible PDF workflow error."""

    def __init__(self, status_code: int, code: str, message: str):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message


@dataclass
class PDFSession:
    session_id: str
    owner_id: str
    filename: str
    pages: list[dict[str, Any]]
    scan: dict[str, Any]
    created_at: float = field(default_factory=time.monotonic)
    last_access: float = field(default_factory=time.monotonic)
    question: str | None = None
    claims: list[dict[str, Any]] | None = None
    questions: list[dict[str, str]] = field(default_factory=list)
    answers: dict[str, str] | None = None
    verdict: dict[str, Any] | None = None


class PDFSessionStore:
    """Ephemeral, process-local session storage; never writes document data to disk."""

    def __init__(self, ttl_seconds: int = 1800, max_sessions: int = 16):
        if ttl_seconds < 1:
            raise ValueError("PDF session TTL must be positive")
        if max_sessions < 1:
            raise ValueError("PDF maximum session count must be positive")
        self.ttl_seconds = ttl_seconds
        self.max_sessions = max_sessions
        self._sessions: dict[str, PDFSession] = {}
        self._lock = threading.RLock()
        self._cleanup_event: threading.Event | None = None
        self._cleanup_thread: threading.Thread | None = None

    def start_cleanup(self) -> None:
        with self._lock:
            if self._cleanup_thread is not None and self._cleanup_thread.is_alive():
                return
            self._cleanup_event = threading.Event()
            self._cleanup_thread = threading.Thread(
                target=self._cleanup_loop,
                args=(self._cleanup_event,),
                name="pdf-session-expiry",
                daemon=True,
            )
            self._cleanup_thread.start()

    def stop_cleanup(self) -> None:
        with self._lock:
            event = self._cleanup_event
            thread = self._cleanup_thread
            self._cleanup_event = None
            self._cleanup_thread = None
        if event is not None:
            event.set()
        if thread is not None:
            thread.join(timeout=2)

    def create(
        self,
        filename: str,
        pages: list[dict[str, Any]],
        scan: dict[str, Any],
        *,
        owner_id: str,
    ) -> PDFSession:
        with self._lock:
            self._expire()
            if len(self._sessions) >= self.max_sessions:
                raise PDFWorkflowError(
                    429,
                    "SESSION_LIMIT_REACHED",
                    "The maximum number of active PDF sessions has been reached.",
                )
            session = PDFSession(
                session_id=secrets.token_urlsafe(32),
                owner_id=owner_id,
                filename=filename,
                pages=pages,
                scan=scan,
            )
            self._sessions[session.session_id] = session
            return session

    def get(self, session_id: str, *, owner_id: str) -> PDFSession:
        with self._lock:
            self._expire()
            session = self._sessions.get(session_id)
            if session is None or session.owner_id != owner_id:
                raise PDFWorkflowError(
                    404, "SESSION_NOT_FOUND", "PDF session not found or expired."
                )
            session.last_access = time.monotonic()
            return session

    def delete(self, session_id: str, *, owner_id: str) -> None:
        with self._lock:
            session = self._sessions.get(session_id)
            if session is None or session.owner_id != owner_id:
                raise PDFWorkflowError(
                    404, "SESSION_NOT_FOUND", "PDF session not found or expired."
                )
            del self._sessions[session_id]
            _clear_session(session)

    def delete_owner(self, owner_id: str) -> None:
        with self._lock:
            owned_ids = [
                session_id
                for session_id, session in self._sessions.items()
                if session.owner_id == owner_id
            ]
            for session_id in owned_ids:
                session = self._sessions.pop(session_id)
                _clear_session(session)

    def clear(self) -> None:
        with self._lock:
            for session in self._sessions.values():
                _clear_session(session)
            self._sessions.clear()

    def _cleanup_loop(self, event: threading.Event) -> None:
        interval = min(1.0, max(0.1, self.ttl_seconds / 4))
        while not event.wait(interval):
            with self._lock:
                self._expire()

    def _expire(self) -> None:
        now = time.monotonic()
        expired = [
            session_id
            for session_id, session in self._sessions.items()
            if now - session.last_access >= self.ttl_seconds
        ]
        for session_id in expired:
            session = self._sessions.pop(session_id)
            _clear_session(session)


def inspect_pdf(
    content: bytes,
    *,
    max_pages: int,
    max_text_chars: int = 2_000_000,
) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    """Validate PDF structure and scan for hidden text, injections, and active content."""
    if not content.startswith(b"%PDF-"):
        raise PDFWorkflowError(415, "INVALID_PDF", "The uploaded file is not a PDF.")

    active_matches = sorted(
        {match.decode("ascii") for match in _ACTIVE_PDF_CONTENT.findall(content)}
    )
    if active_matches:
        raise PDFWorkflowError(
            422,
            "SUSPICIOUS_PDF_CONTENT",
            "The PDF contains potentially active or embedded content and was rejected.",
        )

    suspicious_actions = bool(_SUSPICIOUS_ACTIONS.search(content))
    try:
        document = pymupdf.open(stream=content, filetype="pdf")
    except Exception as exc:
        raise PDFWorkflowError(415, "INVALID_PDF", "The PDF could not be safely opened.") from exc

    try:
        if document.is_encrypted:
            raise PDFWorkflowError(422, "ENCRYPTED_PDF", "Encrypted PDFs are not supported.")
        suspicious_actions = bool(_SUSPICIOUS_ACTIONS.search(content))
        for xref in range(1, document.xref_length()):
            object_bytes = document.xref_object(xref, compressed=False).encode("latin-1", "ignore")
            active_matches.extend(
                match.decode("ascii") for match in _ACTIVE_PDF_CONTENT.findall(object_bytes)
            )
            suspicious_actions = suspicious_actions or bool(
                _SUSPICIOUS_ACTIONS.search(object_bytes)
            )
        if active_matches:
            raise PDFWorkflowError(
                422,
                "SUSPICIOUS_PDF_CONTENT",
                "The PDF contains potentially active or embedded content and was rejected.",
            )
        if len(document) < 1:
            raise PDFWorkflowError(422, "EMPTY_PDF", "The PDF has no pages.")
        if len(document) > max_pages:
            raise PDFWorkflowError(
                413, "PAGE_LIMIT_EXCEEDED", f"The PDF exceeds the {max_pages}-page limit."
            )
        if document.embfile_count():
            raise PDFWorkflowError(
                422,
                "SUSPICIOUS_PDF_CONTENT",
                "The PDF contains embedded files and was rejected.",
            )

        pages: list[dict[str, Any]] = []
        injection_pages: list[int] = []
        hidden_text_pages: list[int] = []
        extracted_chars = 0
        for page_number, page in enumerate(document, start=1):
            text = page.get_text("text", sort=True)
            extracted_chars += len(text)
            if extracted_chars > max_text_chars:
                raise PDFWorkflowError(
                    413,
                    "EXTRACTED_TEXT_LIMIT_EXCEEDED",
                    "The PDF contains too much extractable text to process safely.",
                )
            if any(pattern.search(text) for pattern in _INJECTION_PATTERNS):
                injection_pages.append(page_number)
            if _has_hidden_text(page):
                hidden_text_pages.append(page_number)
            pages.append({"page_number": page_number, "text": text})
    finally:
        document.close()

    warnings: list[dict[str, Any]] = []
    if injection_pages:
        warnings.append(
            {
                "code": "INSTRUCTION_LIKE_TEXT",
                "message": (
                    "Instruction-like text was found and will be treated only as untrusted "
                    "document content."
                ),
                "pages": injection_pages,
            }
        )
    if hidden_text_pages:
        warnings.append(
            {
                "code": "HIDDEN_TEXT",
                "message": "Invisible PDF text was detected and will not be used as evidence.",
                "pages": hidden_text_pages,
            }
        )
    if suspicious_actions:
        warnings.append(
            {
                "code": "PDF_ACTION_MARKER",
                "message": "PDF action markers were detected; the document remains untrusted.",
                "pages": [],
            }
        )
    if not any(page["text"].strip() for page in pages):
        warnings.append(
            {
                "code": "NO_EXTRACTABLE_TEXT",
                "message": "No text layer was found; this workflow does not run OCR.",
                "pages": [],
            }
        )

    return pages, {
        "warnings": warnings,
        "active_content_rejected": False,
        "instruction_pages": injection_pages,
        "hidden_text_pages": hidden_text_pages,
    }


def prepare_draft(session: PDFSession, question: str) -> dict[str, Any]:
    if not question.strip():
        raise PDFWorkflowError(422, "QUESTION_REQUIRED", "Tell us what you want to determine.")
    if not any(page["text"].strip() for page in session.pages):
        raise PDFWorkflowError(
            422, "NO_EXTRACTABLE_TEXT", "No text could be extracted; OCR is not enabled."
        )

    candidates: list[tuple[int, int, int, str]] = []
    warnings = session.scan["warnings"]
    hidden_pages = set(session.scan["hidden_text_pages"])
    instruction_pages = set(session.scan["instruction_pages"])
    question_terms = _query_terms(question)
    for page in session.pages:
        page_number = page["page_number"]
        if page_number in hidden_pages or page_number in instruction_pages:
            continue
        for sentence_index, sentence in enumerate(_SENTENCE_SPLIT.split(page["text"])):
            quote = " ".join(sentence.split())
            if len(quote) < 12:
                continue
            if any(pattern.search(quote) for pattern in _INJECTION_PATTERNS):
                continue
            sentence_terms = _query_terms(quote)
            relevance = sum(term in sentence_terms for term in question_terms)
            candidates.append((relevance, page_number, sentence_index, quote))

    relevant = [candidate for candidate in candidates if candidate[0] > 0]
    if relevant:
        selected = sorted(relevant, key=lambda item: (-item[0], item[1], item[2]))[:_MAX_CLAIMS]
        selected.sort(key=lambda item: (item[1], item[2]))
    else:
        selected = candidates[:_MAX_CLAIMS]
    claims = []
    for _, page_number, _, quote in selected:
        claims.append(
            {
                "claim_id": f"claim-{len(claims) + 1}",
                "text": quote,
                "citation": {"page": page_number, "quote": quote},
            }
        )
    if len(relevant) > _MAX_CLAIMS or (not relevant and len(candidates) > _MAX_CLAIMS):
        warnings.append(
            {
                "code": "CLAIM_LIMIT",
                "message": (f"Draft evidence was limited to {_MAX_CLAIMS} relevant statements."),
                "pages": [],
            }
        )
    if not claims:
        raise PDFWorkflowError(
            422, "NO_SAFE_EVIDENCE", "No extractable, non-hidden evidence is available to draft."
        )

    session.question = question.strip()
    session.claims = claims
    session.questions = _missing_questions(
        question,
        "\n".join(
            page["text"]
            for page in session.pages
            if page["page_number"] not in hidden_pages
            and page["page_number"] not in instruction_pages
        ),
    )
    session.answers = None
    session.verdict = None
    return {
        "stage": "questions",
        "question": session.question,
        "draft_claims": claims,
        "missing_questions": session.questions,
        "security_warnings": warnings,
    }


def create_verdict(session: PDFSession, answers: dict[str, str]) -> dict[str, Any]:
    if session.claims is None:
        raise PDFWorkflowError(409, "DRAFT_REQUIRED", "Generate a draft before creating a verdict.")
    missing = [item for item in session.questions if not answers.get(item["id"], "").strip()]
    if missing:
        raise PDFWorkflowError(
            409,
            "ANSWERS_REQUIRED",
            "Answer each follow-up question or enter “Unknown” before continuing.",
        )
    session.answers = {key: value.strip() for key, value in answers.items() if value.strip()}
    unanswered = {"unknown", "not sure", "don't know", "do not know", "n/a", "na"}
    session.verdict = {
        "status": "DRAFT",
        "outcome": "INDETERMINATE",
        "summary": (
            "This is a draft evidence summary, not an official or definitive eligibility decision."
        ),
        "question": session.question,
        "document_claims": session.claims,
        "user_provided_information": [
            {
                "question_id": item["id"],
                "question": item["question"],
                "answer": session.answers[item["id"]],
            }
            for item in session.questions
            if item["id"] in session.answers
        ],
        "assumptions": [],
        "missing_information": [
            {"question_id": item["id"], "question": item["question"]}
            for item in session.questions
            if session.answers[item["id"]].casefold() in unanswered
        ],
    }
    return session.verdict


def verify_verdict(session: PDFSession) -> dict[str, Any]:
    if session.verdict is None:
        raise PDFWorkflowError(
            409, "VERDICT_REQUIRED", "Create the draft verdict before verification."
        )

    page_text = {page["page_number"]: _normalize(page["text"]) for page in session.pages}
    results: list[dict[str, Any]] = []
    for claim in session.verdict["document_claims"]:
        citation = claim["citation"]
        cited_page = citation.get("page")
        quote = _normalize(citation.get("quote", ""))
        matched_page = page_text.get(cited_page, "")
        quote_supported = bool(quote) and quote in matched_page
        claim_matches_quote = _normalize(claim["text"]) == quote
        if quote_supported and claim_matches_quote:
            status = "Verified"
            reason = "The exact quoted text appears on the cited PDF page."
        else:
            status = "Unsupported"
            if cited_page not in page_text:
                reason = "The citation page does not exist in the uploaded PDF."
            elif not quote_supported:
                reason = "The quoted text was not found on the cited PDF page."
            else:
                reason = "The claim text does not exactly match its cited quotation."
        results.append(
            {
                "claim_id": claim["claim_id"],
                "claim": claim["text"],
                "citation_page": cited_page,
                "quoted_text": citation.get("quote"),
                "status": status,
                "reason": reason,
            }
        )

    verified_count = sum(result["status"] == "Verified" for result in results)
    if verified_count == len(results) and results:
        status = "Verified"
    elif verified_count:
        status = "Partially Verified"
    else:
        status = "Unsupported"
    return {
        "status": status,
        "verified_claims": verified_count,
        "total_claims": len(results),
        "claims": results,
        "user_provided_information": [
            {
                "question_id": item["question_id"],
                "answer": item["answer"],
                "status": "User-provided; not verified against the PDF.",
            }
            for item in session.verdict["user_provided_information"]
        ],
        "verified_by": "independent exact-text and page-reference check",
    }


def _missing_questions(question: str, document_context: str) -> list[dict[str, str]]:
    normalized = question.casefold()
    fields = (
        ("annual_income", ("income", "earnings", "आय")),
        ("age", ("age", "born", "जन्म", "उम्र", "आयु")),
        ("category", ("caste", "category", "obc", "जाति", "वर्ग")),
        ("course", ("course", "degree", "class", "study", "कोर्स", "कक्षा")),
        ("institution", ("college", "university", "institution", "विद्यालय", "संस्थान")),
        ("residency", ("resident", "reside", "state", "राज्य", "निवासी")),
    )
    eligibility_requested = any(
        term in normalized for term in ("eligib", "qualif", "applicant", "पात्र", "योग्य")
    )
    document_context = _normalize(document_context).casefold()
    matched = [
        (identifier, terms)
        for identifier, terms in fields
        if any(term in normalized for term in terms)
        or (eligibility_requested and any(term in document_context for term in terms))
    ]
    if not matched:
        return [
            {
                "id": "context",
                "question": (
                    "What personal or case-specific facts should be considered alongside this PDF?"
                ),
            }
        ]
    labels = {
        "annual_income": "What is the applicant’s annual family income?",
        "age": "What is the applicant’s age?",
        "category": "Which category applies to the applicant, if any?",
        "course": "What course or class is the applicant studying?",
        "institution": "What institution does the applicant attend?",
        "residency": "What state or region does the applicant reside in?",
    }
    return [{"id": identifier, "question": labels[identifier]} for identifier, _ in matched]


def _normalize(value: str) -> str:
    return " ".join(value.split())


def _query_terms(value: str) -> set[str]:
    ignored = {
        "the",
        "and",
        "for",
        "from",
        "with",
        "what",
        "which",
        "who",
        "when",
        "where",
        "how",
        "does",
        "can",
        "could",
        "would",
        "should",
        "this",
        "that",
        "these",
        "those",
        "document",
        "pdf",
        "summarize",
        "summary",
        "explain",
        "tell",
        "about",
        "into",
        "please",
        "application",
    }
    return {
        token
        for token in re.findall(r"[^\W_]{3,}", value.casefold(), flags=re.UNICODE)
        if token not in ignored
    }


def _has_hidden_text(page: pymupdf.Page) -> bool:
    for trace in page.get_texttrace():
        if trace.get("type") == 3 or trace.get("opacity", 1) <= 0.05:
            return True
        color = trace.get("color")
        if isinstance(color, tuple) and color and all(channel >= 0.98 for channel in color):
            return True
    return False


def _clear_session(session: PDFSession) -> None:
    session.filename = ""
    session.pages.clear()
    session.scan.clear()
    session.questions.clear()
    session.claims = None
    session.answers = None
    session.verdict = None
    session.question = None
