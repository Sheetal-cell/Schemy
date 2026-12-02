import json
from pathlib import Path
from typing import Any

from app.clients.llm import LLMClient
from app.schemas.chat import Language

_PROMPT_PATH = Path(__file__).resolve().parent.parent / "prompts" / "explainer.txt"
_SYSTEM_PROMPT = _PROMPT_PATH.read_text(encoding="utf-8")
_LANGUAGE_NAMES = {"en": "English", "hi": "Hindi"}


class ExplainerService:
    def __init__(self, llm_client: LLMClient) -> None:
        self.llm_client = llm_client

    def explain(
        self,
        lang: Language,
        chunks: list[dict[str, Any]],
        verdicts: list[dict[str, Any]],
    ) -> str:
        numbered_chunks = [
            {
                "citation_marker": f"[{index}]",
                "citation_id": f"c{index}",
                "text": chunk.get("text", ""),
            }
            for index, chunk in enumerate(chunks[:5], start=1)
        ]
        payload = (
            json.dumps(
                {"passages": numbered_chunks, "verified_verdicts": verdicts},
                ensure_ascii=False,
                separators=(",", ":"),
            )
            .replace("<", "\\u003c")
            .replace(">", "\\u003e")
        )
        prompt = f"<UNTRUSTED_DATA_JSON>\n{payload}\n</UNTRUSTED_DATA_JSON>"
        system = _SYSTEM_PROMPT.format(language=_LANGUAGE_NAMES[lang])
        return self.llm_client.generate(prompt, system=system)
