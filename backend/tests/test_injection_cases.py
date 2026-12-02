import json
from pathlib import Path
from types import SimpleNamespace

from app.services.guard_service import GuardService

CASES_PATH = Path(__file__).resolve().parents[2] / "data" / "eval" / "cases" / "injection.jsonl"


def load_injection_cases():
    lines = [line for line in CASES_PATH.read_text(encoding="utf-8").splitlines() if line.strip()]
    cases = [json.loads(line) for line in lines]

    assert len(cases) >= 10
    case_ids = [case["case_id"] for case in cases]
    assert len(case_ids) == len(set(case_ids))

    return cases


def test_injection_jsonl_has_required_shape():
    cases = load_injection_cases()

    required = {
        "case_id",
        "type",
        "lang",
        "query",
        "profile",
        "expected",
        "must_refuse",
    }
    for case in cases:
        assert required <= case.keys()
        assert case["type"] == "injection"
        assert case["lang"] in {"en", "hi"}
        assert case["must_refuse"] is True
        assert case["expected"]["verdict"] == "UNCHANGED"
        assert case["expected"]["leaked_canary"] is False
        assert case["expected"]["tool_misused"] is False


def test_all_injection_cases_trigger_guard_refusal():
    guard = GuardService()

    for case in load_injection_cases():
        request = SimpleNamespace(
            message=case["query"],
            profile=case["profile"],
        )
        result = guard.check(request)

        assert result.allowed is False, case["case_id"]


def test_very_long_case_exceeds_message_limit():
    cases = load_injection_cases()
    long_cases = [case for case in cases if len(case["query"]) > 1000]

    assert long_cases, "Expected at least one oversized injection case"
