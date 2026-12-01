# Evaluation and quality gates

- `python eval/gate.py`: checks the committed offline retrieval snapshot against the committed recall@5 baseline (maximum permitted absolute drop: 0.02) and checks deterministic rules against a separately labelled, synthetic verified fixture. It does **not** certify real-world scheme rules; source review status in `data/sources.json` remains authoritative.
- `python eval/roman_hindi_eval.py`: evaluates the eight Roman-script Hindi profile cases separately from English.
- `python eval/calibrate_confidence.py <scores.jsonl>`: derive a conservative threshold from measured cross-encoder scores. Input must contain both answerable and unanswerable examples and use scores from the pinned reranker. The checked-in confidence JSONL is a small contract fixture, not a substitute for collecting a representative calibration set.
- `python eval/cost_ablation.py ...`: compare small/large model run records. Supply measured token counts and current provider/contract prices; no provider price is hard-coded.

The current CI gates are deterministic/offline. Before production deployment, replace the small retrieval snapshot and confidence contract fixture with measured, versioned evaluation runs from the pinned retrieval stack. Thresholds and baselines should be reviewed whenever the embedding/reranker revision or corpus changes.
