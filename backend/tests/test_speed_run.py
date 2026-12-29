from app.speed_run import summary


def test_summary_finds_the_usual_and_slow_times():
    result = summary(list(range(1, 101)))
    assert result["p50"] == 50.5
    assert round(result["p95"], 2) == 95.05
    assert result["runs"] == 100
    