import csv
from pathlib import Path

from app.study_kit import make, score


def test_kit_has_twenty_cards_and_a_balanced_plan(tmp_path: Path) -> None:
    summary = make(tmp_path)
    assert summary["cards"] == 20
    assert summary["eligible"] == 8
    with (tmp_path / "study_results_template.csv").open(encoding="utf-8") as handle:
        rows = list(csv.DictReader(handle))
    assert len(rows) == 160
    for tester in {r["tester"] for r in rows}:
        arms = [r["arm"] for r in rows if r["tester"] == tester]
        assert arms.count("pdf") == 10 and arms.count("app") == 10
    for card in range(1, 21):
        arms = [r["arm"] for r in rows if r["card"] == str(card)]
        assert arms.count("pdf") == 4 and arms.count("app") == 4
    assert "ELIGIBLE" not in (tmp_path / "study_cards.md").read_text(encoding="utf-8")


def test_scoring_compares_the_two_ways_of_working(tmp_path: Path) -> None:
    make(tmp_path)
    results = tmp_path / "results.csv"
    with results.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle)
        writer.writerow(["tester", "card", "arm", "verdict_given", "minutes"])
        writer.writerow(["T1", "1", "pdf", "yes", "6"])
        writer.writerow(["T1", "2", "pdf", "yes", "8"])
        writer.writerow(["T2", "1", "app", "eligible", "1"])
        writer.writerow(["T2", "2", "app", "not eligible", "2"])
    result = score(results, tmp_path / "study_key.csv")
    assert result["pdf"]["answered"] == 2 and result["pdf"]["correct"] == 1
    assert result["app"]["correct"] == 2
    assert result["app"]["median_minutes"] == 1.5
    assert result["pdf"]["median_minutes"] == 7
