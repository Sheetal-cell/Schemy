import json
from pathlib import Path

import pytest

from app.services.rule_engine import evaluate_scheme
from app.services.rule_loader import load_schemes

DATA = Path(__file__).resolve().parents[2] / "data"
SCHEMES = {s.scheme_id: s for s in load_schemes(DATA / "gold")}
CASES = [
    json.loads(line)
    for name in ("verdict.jsonl", "verdict_more.jsonl")
    for line in (DATA / "eval" / "cases" / name).read_text(encoding="utf-8").splitlines()
    if line.strip()
]


@pytest.mark.parametrize("case", CASES, ids=[c["case_id"] for c in CASES])
def test_family(case):
    rules = SCHEMES[case["scheme_id"]].model_copy(update={"verified": True})
    assert evaluate_scheme(rules, case["profile"]) == case["expected"]