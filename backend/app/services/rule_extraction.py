import time
from collections.abc import Callable
from typing import Any, Literal

from pydantic import BaseModel

from app.services.quote_lookup import find_quote_chunk
from app.services.rule_engine import Condition, RuleGroup, SchemeRules

FIELDS = Literal[
    "annual_family_income_inr",
    "category",
    "gender",
    "state_of_domicile",
    "class_level",
    "course_type",
    "marks_percent",
    "institution_type",
    "disability",
    "age",
    "class_12_above_80th_percentile",
    "study_mode",
    "institution_recognized",
    "availing_other_scholarship",
]
BOOL_FIELDS = {
    "institution_recognized",
    "availing_other_scholarship",
    "class_12_above_80th_percentile",
    "disability",
}
NUMBER_OPS = {"lte", "lt", "gte", "gt"}

SYSTEM = """You turn scholarship guideline text into a checklist of eligibility conditions.
Use ONLY the text you are given. Never use your own memory.
Include only conditions that decide whether a FIRST-TIME applicant is eligible.
Ignore renewal rules, how to apply, reservation and allocation of slots.
If one sentence contains several requirements, write a separate condition for each requirement.
Each condition needs: a field, an operator, a value written as text,
and a short quote copied exactly from the text.

Fields:
- annual_family_income_inr: yearly family income in rupees, value is a number like 450000
- class_level: one of class_10, class_12, ug, pg, diploma
  (degree courses means ug and pg, so use in with ug, pg)
- study_mode: one of regular, distance, correspondence
- institution_recognized: true or false
- availing_other_scholarship: true or false
- class_12_above_80th_percentile: true or false
- category, gender, state_of_domicile, course_type, marks_percent, institution_type, disability, age

Operators: lte means at most, lt less than, gte at least, gt more than, eq equals,
in means one of a list (write the list separated by commas), not_in means none of a list."""


class ExtractedCondition(BaseModel):
    field: FIELDS
    op: Literal["lte", "lt", "gte", "gt", "eq", "in", "not_in"]
    value: str
    quote: str


class Extraction(BaseModel):
    conditions: list[ExtractedCondition]


class ExtractionResult(BaseModel):
    rules: SchemeRules
    dropped: list[dict[str, str]]
    seconds: float


def _convert_value(field: str, op: str, text: str) -> tuple[Any, str | None]:
    text = text.strip()
    if field in BOOL_FIELDS:
        if text.lower() in ("true", "false"):
            return text.lower() == "true", None
        return None, f"{field} needs true or false but got {text!r}"
    if op in NUMBER_OPS:
        try:
            return float(text.replace(",", "")), None
        except ValueError:
            return None, f"{op} needs a number but got {text!r}"
    if op in ("in", "not_in"):
        return [part.strip() for part in text.split(",") if part.strip()], None
    return text, None


def extract_rules(
    chunks: list[dict[str, str]],
    scheme_id: str,
    academic_year: str,
    chat: Callable[..., Any] | None = None,
    model: str = "qwen2.5:3b",
) -> ExtractionResult:
    if chat is None:
        from ollama import chat as ollama_chat

        chat = ollama_chat
    pieces = "\n\n".join(f"[{c['chunk_id']}]\n{c['text']}" for c in chunks)
    start = time.time()
    response = chat(
        model=model,
        messages=[
            {"role": "system", "content": SYSTEM},
            {"role": "user", "content": pieces},
        ],
        format=Extraction.model_json_schema(),
        options={"temperature": 0},
    )
    seconds = time.time() - start
    extraction = Extraction.model_validate_json(response.message.content)

    items: list[Condition] = []
    dropped: list[dict[str, str]] = []
    seen: dict[str, int] = {}
    for found in extraction.conditions:
        chunk_id = find_quote_chunk(found.quote, chunks)
        if chunk_id is None:
            dropped.append({"field": found.field, "reason": "quote not found in the PDF text"})
            continue
        value, problem = _convert_value(found.field, found.op, found.value)
        if problem:
            dropped.append({"field": found.field, "reason": problem})
            continue
        seen[found.field] = seen.get(found.field, 0) + 1
        rule_id = found.field if seen[found.field] == 1 else f"{found.field}_{seen[found.field]}"
        items.append(
            Condition(
                id=rule_id, field=found.field, op=found.op, value=value, source_chunk_id=chunk_id
            )
        )
    rules = SchemeRules(
        scheme_id=scheme_id,
        academic_year=academic_year,
        rules=RuleGroup(logic="ALL", items=items),
        verified=False,
    )
    return ExtractionResult(rules=rules, dropped=dropped, seconds=seconds)
