import uuid
from collections.abc import Generator, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

from app.clients.llm import LLMClient, get_llm_client
from app.core.caps import (
    CappedLLMClient,
    Caps,
    DailyTokenBudget,
    LLMCallLimitExceeded,
    WallTimeExceeded,
)
from app.core.config import settings
from app.schemas.chat import ChatFinal, ChatMode, ChatRequest, Language, UsageStats
from app.services.answer_parser import parse_answer
from app.services.confidence_gate import ConfidenceGate
from app.services.explainer_service import ExplainerService
from app.services.guard_service import GuardService
from app.services.router_service import RouterService
from app.services.rule_engine import RuleEngine, SchemeRules, _flatten, evaluate_scheme
from app.services.rule_loader import load_schemes
from app.services.slot_questions import QUESTIONS, next_question
from app.services.trace_service import TraceService
from app.services.verifier_service import VerifierService

DISCLAIMER = {
    "en": "This is informational. Confirm on the official site.",
    "hi": "यह जानकारी केवल मार्गदर्शन के लिए है। आधिकारिक वेबसाइट पर पुष्टि करें।",
}


@dataclass(frozen=True)
class ChatEvent:
    event: str
    data: dict[str, object]


class FakeRetrievalService:
    def search(self, query: str, mode: ChatMode, k: int) -> list[dict[str, object]]:
        return [
            {
                "chunk_id": "demo-p1",
                "text": "The demo scholarship requires a completed application.",
                "rerank_score": 0.82,
            }
        ][:k]


class RealRetrievalService:
    def search(self, query: str, mode: ChatMode, k: int) -> list[dict[str, object]]:
        from app.api.routers.retrieval import get_retriever

        return get_retriever().search(query, top_k=k)


class FakeConfidenceGate:
    def check(self, hits: Sequence[dict[str, object]], lang: Language) -> bool:
        return True


class FakeSlotAgent:
    def run(
        self,
        profile: dict[str, object],
        message: str,
        history: list[dict[str, str]],
        lang: Language,
    ) -> dict[str, object] | None:
        if profile.get("annual_family_income_inr") is not None:
            return None
        question = (
            "What is your annual family income in INR?"
            if lang == "en"
            else "आपकी वार्षिक पारिवारिक आय कितनी है?"
        )
        return {"slot": "annual_family_income_inr", "question": question}


class FakeRuleEngine:
    def evaluate(
        self,
        profile: dict[str, object],
        schemes: Sequence[dict[str, object]],
        lang: Language,
    ) -> list[dict[str, object]]:
        return [
            {
                "scheme_id": "demo-scholarship",
                "status": "ELIGIBLE",
                "conditions": [{"source_chunk_id": "demo-p1", "result": "MET"}],
            }
        ]


class RealSlotAgent:
    def __init__(self, schemes: Sequence[SchemeRules]) -> None:
        self.schemes = list(schemes)

    def run(
        self,
        profile: dict[str, object],
        message: str,
        history: list[dict[str, str]],
        lang: Language,
    ) -> dict[str, object] | None:
        if any(
            scheme.verified
            and evaluate_scheme(scheme, profile) in {"ELIGIBLE", "NOT_ELIGIBLE"}
            for scheme in self.schemes
        ):
            return None
        missing_slots = _missing_slots(profile, self.schemes)
        question = next_question(missing_slots, lang)
        if question is None:
            return None
        return question.model_dump(mode="json")


class FakeCitationService:
    def build(self, chunk_ids: Sequence[str]) -> list[dict[str, object]]:
        return [
            {
                "citation_id": f"c{index}",
                "source_chunk_id": chunk_id,
                "title": "Demo scholarship guidelines",
                "page": 1,
                "url": "https://scholarships.gov.in/All-Scholarships",
            }
            for index, chunk_id in enumerate(chunk_ids, start=1)
        ]


class _Task4FakeLLMClient:
    def generate(self, prompt: str, *, system: str | None = None) -> str:
        if system is not None and "Classify" in system:
            return '{"lang":"en","mode":"ELIGIBILITY","scheme_hints":[]}'
        if system is not None and "Hindi" in system:
            return "दिए गए सत्यापित नियमों के अनुसार, यह प्रोफ़ाइल पात्र है [1]।"
        return "Based on the verified rules, this demo profile meets the listed conditions [1]."


class ChatOrchestrator:
    def __init__(
        self,
        *,
        guard: GuardService | None = None,
        router: RouterService | None = None,
        retrieval: FakeRetrievalService | None = None,
        confidence_gate: ConfidenceGate | FakeConfidenceGate | None = None,
        slot_agent: FakeSlotAgent | None = None,
        rule_engine: RuleEngine | FakeRuleEngine | None = None,
        citation_service: FakeCitationService | None = None,
        explainer: ExplainerService | None = None,
        router_llm_client: LLMClient | None = None,
        llm_client: LLMClient | None = None,
        verifier: VerifierService | None = None,
        llm_call_client: CappedLLMClient | None = None,
        trace_service: TraceService | None = None,
        schemes: Sequence[SchemeRules] | None = None,
    ) -> None:
        self.guard = guard or GuardService()
        self.trace = trace_service or TraceService()
        base_llm = (
            llm_client
            or router_llm_client
            or (_Task4FakeLLMClient() if settings.llm_provider == "fake" else get_llm_client())
        )
        self.llm_client = llm_call_client.client if llm_call_client else base_llm
        self.llm_caps = (
            llm_call_client.caps
            if llm_call_client
            else Caps(
                max_llm_calls=settings.max_llm_calls,
                max_output_tokens=settings.max_output_tokens,
                wall_time_seconds=settings.request_wall_time_seconds,
                slot_turn_limit=settings.slot_turn_limit,
            )
        )
        self.daily_budget = (
            llm_call_client.daily_budget
            if llm_call_client
            else DailyTokenBudget(settings.daily_token_budget)
        )
        self.router = router
        self.retrieval = retrieval or (
            FakeRetrievalService() if settings.mock_mode else RealRetrievalService()
        )
        self.confidence_gate = confidence_gate or ConfidenceGate()
        self.schemes = list(schemes or _load_schemes())
        self.slot_agent = slot_agent or RealSlotAgent(self.schemes)
        self.rule_engine = rule_engine or RuleEngine()
        self.citation_service = citation_service or FakeCitationService()
        self.explainer = explainer
        self.verifier = verifier or VerifierService()

    def run(self, req: ChatRequest) -> Generator[ChatEvent, None, None]:
        request_llm = CappedLLMClient(
            self.llm_client,
            caps=self.llm_caps,
            daily_budget=self.daily_budget,
        )
        router = self.router or RouterService(request_llm)
        explainer = self.explainer or ExplainerService(request_llm)
        trace_id = str(uuid.uuid4())
        profile = req.profile.model_dump(exclude_none=True)
        slots_filled = list(profile.keys())
        self.trace.start_record(
            trace_id,
            req.message,
            slots_filled=slots_filled,
        )
        with self.trace.span(
            "guard",
            trace_id=trace_id,
            metadata={"slots_filled": len(slots_filled)},
        ):
            guard_result = self.guard.check(req)
        if not guard_result.allowed:
            refusal_reason = guard_result.refusal_reason or "INJECTION_SUSPECTED"
            final = ChatFinal(
                trace_id=trace_id,
                mode="REFUSAL",
                lang=req.lang_hint,
                answer_text="I cannot help with that request.",
                refusal_reason=refusal_reason,
                disclaimer=DISCLAIMER[req.lang_hint],
            )
            yield ChatEvent(
                "meta",
                {"trace_id": trace_id, "lang": req.lang_hint, "mode": "REFUSAL"},
            )
            yield ChatEvent("final", final.model_dump(mode="json"))
            return

        try:
            with self.trace.span("router", trace_id=trace_id):
                decision = router.route(req)
        except (LLMCallLimitExceeded, WallTimeExceeded, RuntimeError):
            yield ChatEvent(
                "error",
                {"code": "LLM_UNAVAILABLE", "message": "The language model is unavailable."},
            )
            return
        yield ChatEvent(
            "meta",
            {"trace_id": trace_id, "lang": decision.lang, "mode": decision.mode},
        )

        if decision.mode == "REFUSAL":
            final = ChatFinal(
                trace_id=trace_id,
                mode="REFUSAL",
                lang=decision.lang,
                answer_text=(
                    "I could not safely determine how to route this request."
                    if decision.fallback_used
                    else (
                        "This request is outside scholarship guidance. "
                        "Please confirm on the official site."
                    )
                ),
                refusal_reason=(None if decision.fallback_used else "OUT_OF_SCOPE"),
                disclaimer=DISCLAIMER[decision.lang],
            )
            yield ChatEvent("final", final.model_dump(mode="json"))
            return

        history = [turn.model_dump() for turn in req.history]
        pending_slot = _pending_slot(history, decision.lang)
        if pending_slot is not None:
            if pending_slot in {"annual_family_income_inr", "marks_percent", "age"}:
                stripped_message = req.message.strip()
                if stripped_message.startswith("-") or stripped_message.startswith("−"):
                    yield ChatEvent(
                        "error",
                        {
                            "code": "VALIDATION_ERROR",
                            "message": "Numeric slot answers cannot be negative.",
                        },
                    )
                    return
            parsed = parse_answer(pending_slot, req.message)
            if parsed is None:
                yield ChatEvent(
                    "error",
                    {
                        "code": "VALIDATION_ERROR",
                        "message": (
                            "The answer did not provide a valid value "
                            "for the requested slot."
                        ),
                    },
                )
                return
            validation_error = _validate_slot_value(pending_slot, parsed)
            if validation_error is not None:
                yield ChatEvent(
                    "error",
                    {
                        "code": "VALIDATION_ERROR",
                        "message": validation_error,
                    },
                )
                return
            profile[pending_slot] = parsed
            slots_filled = list(profile.keys())

        try:
            with self.trace.span("retrieve", trace_id=trace_id, metadata={"k": 5}):
                hits = self.retrieval.search(req.message, decision.mode, 5)
        except Exception:
            yield ChatEvent(
                "error",
                {
                    "code": "RETRIEVAL_UNAVAILABLE",
                    "message": "Retrieval is unavailable.",
                },
            )
            return
        with self.trace.span("rerank", trace_id=trace_id, metadata={"hit_count": len(hits)}):
            confidence_passed = self.confidence_gate.check(hits, decision.lang)
        if not confidence_passed:
            final = ChatFinal(
                trace_id=trace_id,
                mode="REFUSAL",
                lang=decision.lang,
                answer_text="I cannot verify this from the available official documents.",
                refusal_reason="LOW_CONFIDENCE",
                disclaimer=DISCLAIMER[decision.lang],
            )
            yield ChatEvent("final", final.model_dump(mode="json"))
            return

        slot_question = self.slot_agent.run(profile, req.message, history, decision.lang)
        if slot_question is not None:
            if _slot_turn_count(history) < settings.slot_turn_limit:
                question = str(slot_question["question"])
                final = ChatFinal(
                    trace_id=trace_id,
                    mode=decision.mode,
                    lang=decision.lang,
                    answer_text=question,
                    slot_question=slot_question,
                    disclaimer=DISCLAIMER[decision.lang],
                )
                yield ChatEvent("slot_request", slot_question)
                yield ChatEvent("final", final.model_dump(mode="json"))
                return

        with self.trace.span("engine", trace_id=trace_id, metadata={"mode": decision.mode}):
            verdicts = (
                self.rule_engine.evaluate(profile, self.schemes, decision.lang)
                if isinstance(self.rule_engine, RuleEngine)
                else self.rule_engine.evaluate(profile, hits, decision.lang)
            )
            verdicts = [
                verdict.model_dump(mode="json") if hasattr(verdict, "model_dump") else dict(verdict)
                for verdict in verdicts
            ]
        source_chunk_ids = []
        for verdict in verdicts:
            conditions = verdict.get("conditions")
            if not isinstance(conditions, list):
                continue
            for condition in conditions:
                if not isinstance(condition, dict):
                    continue
                source_chunk_id = condition.get("source_chunk_id")
                if source_chunk_id is not None:
                    source_chunk_ids.append(str(source_chunk_id))
        source_chunk_ids.extend(
            str(hit["chunk_id"])
            for hit in hits
            if hit.get("chunk_id") is not None
        )
        citations = self.citation_service.build(list(dict.fromkeys(source_chunk_ids)))
        verdicts = _map_verdict_citations(verdicts, citations)
        yield ChatEvent("verdicts", {"verdicts": verdicts})

        try:
            with self.trace.span("llm", trace_id=trace_id):
                answer_text = explainer.explain(decision.lang, hits, verdicts)
        except (LLMCallLimitExceeded, WallTimeExceeded, RuntimeError):
            yield ChatEvent(
                "error",
                {"code": "LLM_UNAVAILABLE", "message": "The language model is unavailable."},
            )
            return
        with self.trace.span("verify", trace_id=trace_id):
            verification = self.verifier.verify(answer_text, citations, verdicts)
        if not verification.passed:
            try:
                with self.trace.span("llm", trace_id=trace_id):
                    answer_text = explainer.explain(decision.lang, hits, verdicts)
            except (LLMCallLimitExceeded, WallTimeExceeded, RuntimeError):
                yield ChatEvent(
                    "error",
                    {"code": "LLM_UNAVAILABLE", "message": "The language model is unavailable."},
                )
                return
            with self.trace.span("verify", trace_id=trace_id):
                verification = self.verifier.verify(answer_text, citations, verdicts)
        if not verification.passed:
            final = ChatFinal(
                trace_id=trace_id,
                mode="REFUSAL",
                lang=decision.lang,
                answer_text="I could not verify this answer against the rule engine.",
                refusal_reason="LOW_CONFIDENCE",
                disclaimer=DISCLAIMER[decision.lang],
            )
            yield ChatEvent("final", final.model_dump(mode="json"))
            return

        for delta in _token_deltas(answer_text):
            yield ChatEvent("token", {"delta": delta})

        yield ChatEvent("citations", {"citations": citations})
        final = ChatFinal(
            trace_id=trace_id,
            mode=decision.mode,
            lang=decision.lang,
            answer_text=answer_text,
            verdicts=verdicts,
            citations=citations,
            disclaimer=DISCLAIMER[decision.lang],
            usage=UsageStats(),
        )
        self.trace.add_usage(
            trace_id,
            prompt_tokens=0,
            completion_tokens=min(len(answer_text.split()), settings.max_output_tokens),
        )
        self.trace.finish(trace_id)
        yield ChatEvent("final", final.model_dump(mode="json"))


def _map_verdict_citations(
    verdicts: list[dict[str, object]],
    citations: list[dict[str, object]],
) -> list[dict[str, object]]:
    citation_ids = {
        str(citation["source_chunk_id"]): str(citation["citation_id"])
        for citation in citations
        if citation.get("source_chunk_id") is not None and citation.get("citation_id") is not None
    }
    mapped_verdicts = []
    for verdict in verdicts:
        mapped_verdict = dict(verdict)
        conditions = verdict.get("conditions")
        if isinstance(conditions, list):
            mapped_conditions = []
            for condition in conditions:
                if not isinstance(condition, dict):
                    mapped_conditions.append(condition)
                    continue
                mapped_condition = dict(condition)
                source_chunk_id = mapped_condition.get("source_chunk_id")
                if source_chunk_id is not None:
                    citation_id = citation_ids.get(str(source_chunk_id))
                    if citation_id is not None:
                        mapped_condition["citation_id"] = citation_id
                mapped_conditions.append(mapped_condition)
            mapped_verdict["conditions"] = mapped_conditions
        if not mapped_verdict.get("official_url"):
            mapped_verdict["official_url"] = next(
                (str(citation.get("url")) for citation in citations if citation.get("url")),
                "https://scholarships.gov.in/All-Scholarships",
            )
        mapped_verdicts.append(mapped_verdict)
    return mapped_verdicts


def _token_deltas(answer_text: str) -> list[str]:
    words = answer_text.split()
    if not words:
        return []
    return [f"{word} " for word in words[:-1]] + [words[-1]]


def _load_schemes() -> list[SchemeRules]:
    root = Path(__file__).resolve().parents[3]
    return load_schemes(root / "data" / "gold")


def _missing_slots(profile: dict[str, object], schemes: Sequence[SchemeRules]) -> list[str]:
    missing: set[str] = set()
    for scheme in schemes:
        for condition in _flatten(scheme.rules):
            if profile.get(condition.field) is None:
                missing.add(condition.field)
    return list(missing)


def _pending_slot(history: list[dict[str, str]], lang: Language) -> str | None:
    for turn in reversed(history):
        if turn.get("role") != "assistant":
            continue
        content = str(turn.get("content", "")).strip()
        for slot, entry in QUESTIONS.items():
            question = entry["hi" if lang == "hi" else "en"]
            if content == question:
                return slot
            normalized_content = "".join(
                character.lower()
                for character in content
                if character.isalnum()
            )
            normalized_question = "".join(
                character.lower() for character in question if character.isalnum()
            )
            if normalized_content == normalized_question:
                return slot
        return None
    return None


def _slot_turn_count(history: list[dict[str, str]]) -> int:
    count = 0
    for turn in history:
        if turn.get("role") != "assistant":
            continue
        content = str(turn.get("content", "")).strip()
        if any(
            content == entry["en"] or content == entry["hi"]
            for entry in QUESTIONS.values()
        ):
            count += 1
    return count


def _validate_slot_value(slot: str, value: Any) -> str | None:
    ranges = {
        "annual_family_income_inr": (0, 100_000_000),
        "marks_percent": (0, 100),
        "age": (0, 120),
    }
    if slot not in ranges:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return f"The value for {slot} must be numeric."
    minimum, maximum = ranges[slot]
    if value < minimum or value > maximum:
        return f"The value for {slot} must be between {minimum} and {maximum}."
    return None
