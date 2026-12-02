import csv
import json
import statistics
import sys
from pathlib import Path
from typing import Any

from app.services.rule_engine import RuleEngine, SchemeRules

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "data" / "eval" / "cases" / "study"
GOLD = ROOT / "data" / "gold" / "csss.json"
TESTERS = 8

BASE: dict[str, Any] = {
    "class_12_above_80th_percentile": True,
    "class_level": "ug",
    "study_mode": "regular",
    "institution_recognized": True,
    "availing_other_scholarship": False,
    "annual_family_income_inr": 300000,
}

PERSONAS: list[tuple[str, dict[str, Any]]] = [
    ("Asha", {"annual_family_income_inr": 320000}),
    ("Rohan", {"annual_family_income_inr": 520000}),
    ("Meera", {"class_level": "pg", "annual_family_income_inr": 440000}),
    ("Imran", {"study_mode": "distance"}),
    ("Sneha", {"class_level": "diploma"}),
    ("Arjun", {"availing_other_scholarship": True}),
    ("Priya", {"institution_recognized": False}),
    ("Kabir", {"class_12_above_80th_percentile": False}),
    ("Divya", {"annual_family_income_inr": 450000}),
    ("Ankit", {"annual_family_income_inr": 450001}),
    ("Neha", {"study_mode": "correspondence"}),
    ("Vikram", {"class_level": "pg", "annual_family_income_inr": 100000}),
    ("Pooja", {"annual_family_income_inr": 275000}),
    ("Sana", {"availing_other_scholarship": True, "annual_family_income_inr": 200000}),
    ("Rahul", {"study_mode": "distance", "annual_family_income_inr": 600000}),
    ("Tanvi", {"annual_family_income_inr": 449000}),
    ("Mohan", {"class_level": "diploma", "annual_family_income_inr": 200000}),
    ("Lata", {"class_level": "pg", "annual_family_income_inr": 380000}),
    ("Dev", {"class_12_above_80th_percentile": False, "annual_family_income_inr": 300000}),
    ("Zoya", {"annual_family_income_inr": 150000}),
]

LEVELS = {
    "ug": "an undergraduate degree",
    "pg": "a postgraduate degree",
    "diploma": "a diploma course",
}
MODES = {
    "regular": "regular (full-time) mode",
    "distance": "distance mode",
    "correspondence": "correspondence mode",
}


def describe(name: str, profile: dict[str, Any]) -> str:
    college = (
        "recognised by AICTE or the relevant regulator"
        if profile["institution_recognized"]
        else "that is not recognised by any regulator"
    )
    marks = (
        "scored above the 80th percentile in the Class 12 board exam (for the stream)"
        if profile["class_12_above_80th_percentile"]
        else "scored below the 80th percentile in the Class 12 board exam"
    )
    other = (
        "also receives another scholarship"
        if profile["availing_other_scholarship"]
        else "receives no other scholarship, fee waiver or reimbursement"
    )
    return (
        f"{name} is studying {LEVELS[profile['class_level']]} in {MODES[profile['study_mode']]} "
        f"at a college {college}. {name} {marks} and {other}. "
        f"The family's income is Rs {profile['annual_family_income_inr']:,} per year."
    )


def _write_csv(path: Path, header: list[str], rows: list[list[Any]]) -> None:
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(header)
        writer.writerows(rows)


def make(out_dir: Path = OUT) -> dict[str, Any]:
    out_dir.mkdir(parents=True, exist_ok=True)
    rules = SchemeRules.model_validate_json(GOLD.read_text(encoding="utf-8"))
    cards: list[str] = []
    key_rows: list[list[Any]] = []
    eligible = 0
    for number, (name, changes) in enumerate(PERSONAS, start=1):
        profile = {**BASE, **changes}
        verdict = RuleEngine().evaluate(profile, [rules], allow_unverified=True)[0]
        failed = [c.condition_id for c in verdict.conditions if c.status == "FAIL"]
        eligible += verdict.verdict == "ELIGIBLE"
        cards.append(f"### Card {number}\n{describe(name, profile)}\n")
        key_rows.append([number, name, verdict.verdict, "; ".join(failed)])
    (out_dir / "study_cards.md").write_text(
        "# CSSS cards (made-up students)\n\n" + "\n".join(cards), encoding="utf-8"
    )
    _write_csv(out_dir / "study_key.csv", ["card", "name", "expected", "failed_rules"], key_rows)

    plan: list[list[Any]] = []
    for tester in range(1, TESTERS + 1):
        for number in range(1, len(PERSONAS) + 1):
            first_half = number <= len(PERSONAS) // 2
            uses_pdf = first_half if tester % 2 == 1 else not first_half
            plan.append([f"T{tester}", number, "pdf" if uses_pdf else "app", "", ""])
    _write_csv(
        out_dir / "study_results_template.csv",
        ["tester", "card", "arm", "verdict_given", "minutes"],
        plan,
    )
    (out_dir / "study_instructions.md").write_text(
        "# New-user study: instructions\n\n"
        "For each card, decide whether the student is eligible for the CSSS scholarship.\n"
        "- Arm pdf: use only the official CSSS guidelines PDF.\n"
        "- Arm app: use SchemeGuide (pick CSSS and answer its questions).\n"
        "Write your answer (eligible or not eligible) and the minutes you took, "
        "from reading the card to deciding. Do not discuss answers. All students are made up.\n",
        encoding="utf-8",
    )
    return {"cards": len(PERSONAS), "eligible": eligible, "folder": str(out_dir)}


def _normalise_verdict(text: str) -> str:
    lowered = text.strip().lower()
    if lowered.startswith("not") or lowered in {"no", "n"}:
        return "NOT_ELIGIBLE"
    return "ELIGIBLE" if lowered in {"eligible", "yes", "y"} else "UNKNOWN"


def score(results_path: Path, key_path: Path = OUT / "study_key.csv") -> dict[str, Any]:
    with key_path.open(encoding="utf-8") as handle:
        key = {row["card"]: row["expected"] for row in csv.DictReader(handle)}
    with results_path.open(encoding="utf-8") as handle:
        rows = [row for row in csv.DictReader(handle) if row["verdict_given"].strip()]
    summary: dict[str, Any] = {}
    for arm in ("pdf", "app"):
        mine = [row for row in rows if row["arm"] == arm]
        correct = sum(_normalise_verdict(r["verdict_given"]) == key[r["card"]] for r in mine)
        minutes = [float(r["minutes"]) for r in mine if r["minutes"].strip()]
        summary[arm] = {
            "answered": len(mine),
            "correct": correct,
            "accuracy": correct / len(mine) if mine else 0.0,
            "median_minutes": statistics.median(minutes) if minutes else None,
        }
    return summary


def main() -> None:
    if len(sys.argv) == 3 and sys.argv[1] == "score":
        print(json.dumps(score(Path(sys.argv[2])), indent=2))
    else:
        print(make())


if __name__ == "__main__":
    main()
