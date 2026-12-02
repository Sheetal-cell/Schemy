import importlib.util
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location(
    "schemeguide_cost_ablation", ROOT / "eval" / "cost_ablation.py"
)
cost_ablation = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(cost_ablation)


def test_summarize_calculates_accuracy_and_cost():
    rows = [
        {"model": "small-model", "input_tokens": 1000, "output_tokens": 200, "correct": True},
        {"model": "small-model", "input_tokens": 500, "output_tokens": 100, "correct": False},
    ]

    result = cost_ablation.summarize(rows, input_price=2.0, output_price=4.0)

    assert result["model"] == "small-model"
    assert result["cases"] == 2
    assert result["correct_verdicts"] == 1
    assert result["accuracy"] == 0.5
    assert result["input_tokens"] == 1500
    assert result["output_tokens"] == 300
    assert result["estimated_cost_usd"] == 0.0042
    assert result["cost_per_correct_verdict_usd"] == 0.0042
    assert result["pricing_basis"] == "caller-supplied USD per 1M tokens"


def test_summarize_handles_empty_and_zero_correct_rows():
    assert cost_ablation.summarize([], 1.0, 1.0)["accuracy"] == 0.0

    result = cost_ablation.summarize(
        [{"input_tokens": 100, "output_tokens": 50, "correct": False}],
        input_price=1.0,
        output_price=1.0,
    )
    assert result["correct_verdicts"] == 0
    assert result["cost_per_correct_verdict_usd"] is None


def test_cli_compares_two_jsonl_runs_and_uses_explicit_prices(tmp_path, monkeypatch, capsys):
    small = tmp_path / "small.jsonl"
    large = tmp_path / "large.jsonl"
    config = tmp_path / "runs.json"
    small.write_text(
        json.dumps({"model": "small", "input_tokens": 1000, "output_tokens": 100, "correct": True})
        + "\n",
        encoding="utf-8",
    )
    large.write_text(
        json.dumps({"model": "large", "input_tokens": 1200, "output_tokens": 150, "correct": True})
        + "\n",
        encoding="utf-8",
    )
    config.write_text(json.dumps({"small": str(small), "large": str(large)}), encoding="utf-8")
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "cost_ablation.py",
            str(config),
            "--small-input-usd-per-million",
            "1",
            "--small-output-usd-per-million",
            "2",
            "--large-input-usd-per-million",
            "3",
            "--large-output-usd-per-million",
            "4",
        ],
    )

    cost_ablation.main()
    reports = json.loads(capsys.readouterr().out)

    assert reports["small"]["estimated_cost_usd"] == 0.0012
    assert reports["large"]["estimated_cost_usd"] == 0.0042
    assert reports["small"]["accuracy"] == reports["large"]["accuracy"] == 1.0
