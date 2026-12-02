from typing import Any


def _normalise(value: Any) -> Any:
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, list):
        return sorted(str(item).strip().lower() for item in value)
    text = str(value).strip().lower()
    if text in ("true", "false"):
        return text == "true"
    if "," in text:
        return sorted(part.strip() for part in text.split(","))
    try:
        return float(text)
    except ValueError:
        return text


def _same_rule(gold: dict[str, Any], predicted: dict[str, Any]) -> bool:
    return gold["op"] == predicted["op"] and _normalise(gold["value"]) == _normalise(
        predicted["value"]
    )


def score_extraction(
    gold: list[dict[str, Any]], predicted: list[dict[str, Any]]
) -> dict[str, float]:
    used: set[int] = set()
    fields_found = 0
    exact = 0
    for wanted in gold:
        candidates = [
            i for i, p in enumerate(predicted) if i not in used and p["field"] == wanted["field"]
        ]
        if not candidates:
            continue
        fields_found += 1
        exact_hits = [i for i in candidates if _same_rule(wanted, predicted[i])]
        used.add(exact_hits[0] if exact_hits else candidates[0])
        if exact_hits:
            exact += 1
    return {
        "gold": len(gold),
        "predicted": len(predicted),
        "fields_found": fields_found,
        "exact": exact,
        "recall": exact / len(gold) if gold else 0.0,
        "precision": exact / len(predicted) if predicted else 0.0,
    }
