import json
import sys
from pathlib import Path

from app.services.rule_extraction import extract_rules
from app.services.rule_metrics import score_extraction
from app.services.verdict_metrics import verdict_accuracy

MODEL = sys.argv[1] if len(sys.argv) > 1 else "qwen2.5:3b"
ROOT = Path("..")
SOURCE = "csss_college_university_guidelines"
WANTED = {f"{SOURCE}:p1:c5", f"{SOURCE}:p2:c1"}

rows = (ROOT / "data" / "processed" / "chunks.jsonl").read_text(encoding="utf-8").splitlines()
chunks = [row for row in map(json.loads, rows) if row["chunk_id"] in WANTED]
gold_file = ROOT / "data" / "gold" / "csss.json"
gold = json.loads(gold_file.read_text(encoding="utf-8"))["rules"]["items"]
case_lines = (ROOT / "data" / "eval" / "cases" / "verdict.jsonl").read_text(encoding="utf-8").splitlines()
cases = [json.loads(line) for line in case_lines if line.strip()]

result = extract_rules(chunks, SOURCE, "2022-23 onwards", model=MODEL)
drafted = [item.model_dump() for item in result.rules.rules.items]
for item in drafted:
    print(item["id"], item["op"], item["value"], item["source_chunk_id"])
print("dropped:", result.dropped)
print("model:", MODEL)
print("extraction score:", score_extraction(gold, drafted))
print("verdict accuracy:", verdict_accuracy(result.rules, cases))
print(f"{result.seconds:.1f} seconds")
Path(f"scratch_draft_{MODEL.replace(':', '_')}.json").write_text(
    result.rules.model_dump_json(indent=2), encoding="utf-8"
)