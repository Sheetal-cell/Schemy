import json
import time
from pathlib import Path

import pymupdf

from app.services.rule_engine import _flatten
from app.services.rule_extraction import extract_rules
from app.services.rule_loader import load_schemes

DATA = Path(__file__).resolve().parents[2] / "data"
MODEL = "qwen2.5:3b"


def rule_key(rule):
    value = rule["value"]
    if isinstance(value, list):
        value = tuple(sorted(str(v).strip().lower() for v in value))
    elif isinstance(value, (int, float)) and not isinstance(value, bool):
        value = float(value)
    else:
        value = str(value).strip().lower()
    return (rule["field"], rule["op"], value)


def score(gold, predicted):
    gold_keys = {rule_key(r) for r in gold}
    found_keys = {rule_key(r) for r in predicted}
    return counts(len(gold_keys & found_keys), len(gold_keys), len(found_keys))


def counts(correct, gold, predicted):
    return {
        "correct": correct,
        "gold": gold,
        "predicted": predicted,
        "precision": correct / predicted if predicted else 0.0,
        "recall": correct / gold if gold else 0.0,
    }


def likely_pages(document):
    words = ("eligib", "income", "age limit", "marks")
    return [
        number
        for number, page in enumerate(document, start=1)
        if sum(word in page.get_text().lower() for word in words) >= 2
    ]


def main():
    config = json.loads((DATA / "eval" / "extraction_pages.json").read_text(encoding="utf-8"))
    gold = {s.scheme_id: s for s in load_schemes(DATA / "gold")}
    results = {}
    for scheme_id, entry in config.items():
        document = pymupdf.open(DATA / "raw" / entry["file"])
        if not entry["pages"]:
            print(scheme_id, "has no pages yet. Look at:", likely_pages(document))
            continue
        chunks = [
            {"chunk_id": f"{scheme_id}:p{n}", "text": document[n - 1].get_text()}
            for n in entry["pages"]
        ]
        start = time.perf_counter()
        outcome = extract_rules(chunks, scheme_id, gold[scheme_id].academic_year)
        seconds = round(time.perf_counter() - start, 1)
        predicted = [c.model_dump() for c in _flatten(outcome.rules.rules)]
        truth = [c.model_dump() for c in _flatten(gold[scheme_id].rules)]
        results[scheme_id] = {
            **score(truth, predicted),
            "dropped": len(outcome.dropped),
            "seconds": seconds,
            "predicted_rules": predicted,
        }
        row = results[scheme_id]
        print(
            f"{scheme_id}: {row['correct']}/{row['gold']} found, "
            f"precision {row['precision']:.0%}, recall {row['recall']:.0%}, {seconds}s"
        )
    total = counts(*(sum(r[k] for r in results.values()) for k in ("correct", "gold", "predicted")))
    print(
        f"TOTAL ({MODEL}): precision {total['precision']:.0%}, "
        f"recall {total['recall']:.0%} on {total['gold']} rules"
    )
    output = DATA / "eval" / "extraction_results.json"
    output.write_text(
        json.dumps({"model": MODEL, "total": total, "schemes": results}, indent=2),
        encoding="utf-8",
    )


if __name__ == "__main__":
    main()