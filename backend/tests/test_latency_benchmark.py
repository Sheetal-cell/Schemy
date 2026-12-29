import importlib.util
from pathlib import Path


SCRIPT = Path(__file__).with_name("run_latency_benchmark.py")
SPEC = importlib.util.spec_from_file_location("run_latency_benchmark", SCRIPT)
module = importlib.util.module_from_spec(SPEC)
assert SPEC.loader is not None
SPEC.loader.exec_module(module)


def test_latency_percentile_calculation():
    assert module.percentile([10, 30], 50) == 20
    assert module.percentile([10, 30], 95) == 29
