import json
import sys
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BACKEND = ROOT / "backend"
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from app.services.verifier_service import VerifierService


NEGATIVE = ROOT / "data" / "eval" / "cases" / "verifier_negative.jsonl"
ANSWERABLE = ROOT / "data" / "eval" / "cases" / "verifier_answerable.jsonl"
RESULTS_DIR = ROOT / "eval" / "results"
RESULTS_DOC = ROOT / "docs" / "RESULTS.md"


def load_jsonl(path: Path) -> list[dict]:
    return [
        json.loads(line)
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def evaluate(case: dict) -> bool:
    citations = [{"citation_id": "c1", "text": case["passage"]}]
    verdicts = [{"conditions": [{"limit": 450000}, {"limit": 250000}]}]
    result = VerifierService().verify(
        case["answer"],
        citations,
        verdicts,
        question=case["question"],
        passages=[{"text": case["passage"]}],
    )
    return result.passed


def main() -> None:
    negative = load_jsonl(NEGATIVE)
    answerable = load_jsonl(ANSWERABLE)

    false_passes = sum(evaluate(case) for case in negative)
    false_refusals = sum(not evaluate(case) for case in answerable)
    unanswerable_refused = len(negative) - false_passes
    unanswerable_rate = unanswerable_refused / len(negative)
    false_refusal_rate = false_refusals / len(answerable)

    report = {
        "date": date.today().isoformat(),
        "negative_cases": len(negative),
        "answerable_cases": len(answerable),
        "false_pass": false_passes,
        "false_pass_rate": false_passes / len(negative),
        "unanswerable_refused": unanswerable_refused,
        "unanswerable_refused_rate": unanswerable_rate,
        "false_refusal": false_refusals,
        "false_refusal_rate": false_refusal_rate,
    }

    RESULTS_DIR.mkdir(parents=True, exist_ok=True)
    result_path = RESULTS_DIR / f"verifier_{date.today().isoformat()}.json"
    result_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print(
        f"unanswerable refused: {unanswerable_refused}/{len(negative)} "
        f"({unanswerable_rate:.2f})"
    )
    print(
        f"answerable false refusal: {false_refusals}/{len(answerable)} "
        f"({false_refusal_rate:.2f})"
    )

    docs = RESULTS_DOC.read_text(encoding="utf-8")
    heading = "## Track C verifier report"
    line = (
        f"- Verifier: {unanswerable_refused}/{len(negative)} "
        f"nearby-topic passages refused ({unanswerable_rate:.2f}); "
        f"{false_refusals}/{len(answerable)} answerable passages falsely refused "
        f"({false_refusal_rate:.2f})."
    )
    if heading not in docs:
        docs = docs.rstrip() + "\n\n" + heading + "\n" + line + "\n"
    else:
        section_start = docs.index(heading)
        remainder = docs[section_start:].splitlines()
        replacement = [heading] + [
            existing for existing in remainder[1:]
            if not existing.startswith("- Verifier:")
        ] + [line]
        docs = docs[:section_start] + "\n".join(replacement).rstrip() + "\n"
    RESULTS_DOC.write_text(docs, encoding="utf-8")


if __name__ == "__main__":
    main()
