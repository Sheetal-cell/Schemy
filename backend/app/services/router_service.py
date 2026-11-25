import json
from pathlib import Path

from pydantic import BaseModel, ConfigDict, ValidationError

from app.clients.llm import LLMClient
from app.schemas.chat import ChatMode, ChatRequest, Language

_PROMPT_PATH = Path(__file__).resolve().parent.parent / "prompts" / "router.txt"
_SYSTEM_PROMPT = _PROMPT_PATH.read_text(encoding="utf-8")
_DEVANAGARI_THRESHOLD = 0.3


class RouterOutput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    lang: Language
    mode: ChatMode
    scheme_hints: list[str]


class RouteDecision(BaseModel):
    lang: Language
    mode: ChatMode
    scheme_hints: list[str]
    router_lang: Language
    devanagari_lang: Language
    language_mismatch: bool
    suggested_lang: Language | None = None
    fallback_used: bool = False
    fallback_reason: str | None = None


class RouterService:
    def __init__(self, llm_client: LLMClient) -> None:
        self.llm_client = llm_client

    def route(self, request: ChatRequest) -> RouteDecision:
        prompt = json.dumps(
            {"lang_hint": request.lang_hint, "message": request.message},
            ensure_ascii=False,
        )
        output = None
        for attempt in range(2):
            retry_note = (
                "\nYour previous response was invalid. Return only the required JSON object."
                if attempt == 1
                else ""
            )
            response = self.llm_client.generate(
                f"{prompt}{retry_note}",
                system=_SYSTEM_PROMPT,
            )
            try:
                output = RouterOutput.model_validate_json(response)
                break
            except ValidationError:
                continue

        devanagari_lang = _detect_devanagari_language(request.message)
        if output is None:
            return RouteDecision(
                lang=request.lang_hint,
                mode="REFUSAL",
                scheme_hints=[],
                router_lang=request.lang_hint,
                devanagari_lang=devanagari_lang,
                language_mismatch=devanagari_lang != request.lang_hint,
                suggested_lang=(
                    devanagari_lang if devanagari_lang != request.lang_hint else None
                ),
                fallback_used=True,
                fallback_reason="INVALID_ROUTER_RESPONSE",
            )

        return RouteDecision(
            lang=request.lang_hint,
            mode=output.mode,
            scheme_hints=output.scheme_hints,
            router_lang=output.lang,
            devanagari_lang=devanagari_lang,
            language_mismatch=(
                output.lang != request.lang_hint
                or devanagari_lang != request.lang_hint
            ),
            suggested_lang=(
                devanagari_lang
                if devanagari_lang != request.lang_hint
                else output.lang
                if output.lang != request.lang_hint
                else None
            ),
        )


def _detect_devanagari_language(message: str) -> Language:
    letters = [character for character in message if character.isalpha()]
    if not letters:
        return "en"
    devanagari_letters = sum(
        "\u0900" <= character <= "\u097f" for character in letters
    )
    return "hi" if devanagari_letters / len(letters) >= _DEVANAGARI_THRESHOLD else "en"
