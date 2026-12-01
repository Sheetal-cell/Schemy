# Cost ablation inputs

Create two JSONL files with one record per evaluated request:
`{"model":"small-model-id","input_tokens":123,"output_tokens":45,"correct":true}`.
Create a JSON config containing their paths: `{"small":"small.jsonl","large":"large.jsonl"}`.
Run `python eval/cost_ablation.py config.json --small-input-usd-per-million ... --small-output-usd-per-million ... --large-input-usd-per-million ... --large-output-usd-per-million ...`.

Prices must come from the provider's current published pricing or the actual paid contract. The script deliberately does not invent prices or claim that token counts are measured unless the caller supplies measured run records.
